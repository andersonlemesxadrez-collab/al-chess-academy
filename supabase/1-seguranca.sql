-- =====================================================================
-- AL Chess Academy: proteção dos dados
--
-- O que muda:
--   * as senhas deixam de ficar legíveis no banco (viram um código que não volta);
--   * o login passa a ser conferido dentro do banco;
--   * cada aluno só enxerga os próprios dados; só o professor vê todos.
--
-- Como usar:
--   1. Antes, faça uma cópia: Supabase > Table Editor > students > Export > CSV.
--   2. Troque TROQUE-ESTA-SENHA, logo abaixo, pela senha nova do professor.
--   3. Cole o arquivo inteiro em Supabase > SQL Editor e clique em Run.
--   4. Saia do app e entre de novo. As senhas dos alunos continuam as mesmas.
--
-- Pode ser executado mais de uma vez. Se algo falhar, nada é alterado.
-- =====================================================================
begin;

create temporary table al_config on commit drop as
select 'Anderson'::text as nome, 'TROQUE-ESTA-SENHA'::text as senha;

do $$
begin
  if (select senha from al_config) = 'TROQUE-ESTA-SENHA' or length((select senha from al_config)) < 6 then
    raise exception 'Escolha a senha do professor no começo do arquivo (6 letras ou mais) e rode de novo.';
  end if;
end $$;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Uma tarefa pode ter várias tentativas, e todas ficam guardadas.
drop index if exists public.games_one_per_assignment;

-- ---------- tabelas internas (ninguém lê pela internet) ----------
create table if not exists public.al_teacher (id int primary key default 1 check (id = 1), name text not null, hash text not null);
create table if not exists public.al_credentials (student_id text primary key, hash text not null);
create table if not exists public.al_sessions (token_hash text primary key, role text not null, student_id text, expires_at timestamptz not null);
create table if not exists public.al_attempts (name text not null, at timestamptz not null default now());
alter table public.al_teacher enable row level security;
alter table public.al_credentials enable row level security;
alter table public.al_sessions enable row level security;
alter table public.al_attempts enable row level security;
revoke all on public.al_teacher, public.al_credentials, public.al_sessions, public.al_attempts from public, anon, authenticated;

insert into public.al_teacher (id, name, hash)
select 1, nome, extensions.crypt(senha, extensions.gen_salt('bf')) from al_config
on conflict (id) do update set name = excluded.name, hash = excluded.hash;

-- Embaralha as senhas atuais e apaga o texto original.
insert into public.al_credentials (student_id, hash)
select id::text, extensions.crypt(password, extensions.gen_salt('bf')) from public.students where coalesce(password, '') <> ''
on conflict (student_id) do update set hash = excluded.hash;
alter table public.students alter column password drop not null;
update public.students set password = null where password is not null;

-- ---------- quem está pedindo? ----------
create or replace function public.al_token() returns text language sql stable set search_path = public, extensions as $$
  select encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-al-token', ''), 'sha256'), 'hex')
$$;
create or replace function public.al_role() returns text language sql stable security definer set search_path = public, extensions as $$
  select role from public.al_sessions where token_hash = public.al_token() and expires_at > now()
$$;
create or replace function public.al_student() returns text language sql stable security definer set search_path = public, extensions as $$
  select student_id from public.al_sessions where token_hash = public.al_token() and expires_at > now() and role = 'student'
$$;
create or replace function public.al_can_read(p_content text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.assignments where content_id::text = p_content and student_id::text = public.al_student())
$$;
create or replace function public.al_me() returns text language sql stable as $$ select public.al_role() $$;

-- ---------- entrar, sair e trocar senha ----------
create or replace function public.al_login(p_name text, p_password text) returns table (token text, role text, student_id text)
language plpgsql volatile security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  v_name text := lower(trim(p_name));
  v_token text;
  v_role text;
  v_sid text;
begin
  delete from public.al_attempts where at < now() - interval '10 minutes';
  if (select count(*) from public.al_attempts a where a.name = v_name) >= 8 then
    raise exception 'Muitas tentativas. Espere dez minutos.';
  end if;
  if exists (select 1 from public.al_teacher t where lower(t.name) = v_name and t.hash = extensions.crypt(p_password, t.hash)) then
    v_role := 'teacher';
  else
    select s.id::text into v_sid from public.students s join public.al_credentials c on c.student_id = s.id::text
      where lower(trim(s.name)) = v_name and c.hash = extensions.crypt(p_password, c.hash) limit 1;
    if v_sid is not null then v_role := 'student'; end if;
  end if;
  if v_role is null then
    insert into public.al_attempts (name) values (v_name);
    return;
  end if;
  delete from public.al_attempts a where a.name = v_name;
  delete from public.al_sessions x where x.expires_at < now();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.al_sessions values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_role, v_sid, now() + interval '60 days');
  return query select v_token, v_role, v_sid;
end $$;

create or replace function public.al_logout() returns void language sql volatile security definer set search_path = public, extensions as $$
  delete from public.al_sessions where token_hash = public.al_token()
$$;
create or replace function public.al_set_password(p_student text, p_password text) returns void language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if public.al_role() is distinct from 'teacher' then raise exception 'Só o professor pode trocar senhas.'; end if;
  insert into public.al_credentials values (p_student, extensions.crypt(p_password, extensions.gen_salt('bf')))
  on conflict (student_id) do update set hash = excluded.hash;
  delete from public.al_sessions where student_id = p_student;
end $$;
create or replace function public.al_set_teacher_password(p_old text, p_new text) returns boolean language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if public.al_role() is distinct from 'teacher' then raise exception 'Só o professor pode fazer isso.'; end if;
  if length(p_new) < 6 then raise exception 'Use 6 letras ou mais.'; end if;
  update public.al_teacher set hash = extensions.crypt(p_new, extensions.gen_salt('bf')) where hash = extensions.crypt(p_old, hash);
  if not found then return false; end if;
  delete from public.al_sessions where role = 'teacher' and token_hash <> public.al_token();
  return true;
end $$;

-- O aluno atualiza o boneco e o progresso, mas não nome, nível, idade ou anotações.
create or replace function public.al_guard_student() returns trigger language plpgsql set search_path = public as $$
begin
  if public.al_role() = 'student' then
    new.id := old.id; new.name := old.name; new.level := old.level; new.age := old.age; new.notes := old.notes; new.kids_mode := old.kids_mode;
  end if;
  new.password := null; -- a senha nunca mais é gravada aqui
  return new;
end $$;
drop trigger if exists al_guard_student on public.students;
create trigger al_guard_student before update on public.students for each row execute function public.al_guard_student();

create or replace function public.al_cleanup_student() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.al_credentials where student_id = old.id::text;
  delete from public.al_sessions where student_id = old.id::text;
  return old;
end $$;
drop trigger if exists al_cleanup_student on public.students;
create trigger al_cleanup_student after delete on public.students for each row execute function public.al_cleanup_student();

-- ---------- regras de acesso ----------
do $$
declare r record;
begin
  -- Remove as regras antigas, que deixavam tudo aberto.
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in ('students', 'contents', 'assignments', 'games', 'game_pgns') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
alter table public.students enable row level security;
alter table public.contents enable row level security;
alter table public.assignments enable row level security;
alter table public.games enable row level security;
alter table public.game_pgns enable row level security;

create policy al_teacher_all on public.students for all using ((select public.al_role()) = 'teacher') with check ((select public.al_role()) = 'teacher');
create policy al_teacher_all on public.contents for all using ((select public.al_role()) = 'teacher') with check ((select public.al_role()) = 'teacher');
create policy al_teacher_all on public.assignments for all using ((select public.al_role()) = 'teacher') with check ((select public.al_role()) = 'teacher');
create policy al_teacher_all on public.games for all using ((select public.al_role()) = 'teacher') with check ((select public.al_role()) = 'teacher');
create policy al_teacher_all on public.game_pgns for all using ((select public.al_role()) = 'teacher') with check ((select public.al_role()) = 'teacher');

create policy al_student_read on public.students for select using (id::text = (select public.al_student()));
create policy al_student_update on public.students for update using (id::text = (select public.al_student())) with check (id::text = (select public.al_student()));
create policy al_student_read on public.contents for select using ((select public.al_student()) is not null and (type in ('_settings', '_path') or public.al_can_read(id::text)));
create policy al_student_read on public.assignments for select using (student_id::text = (select public.al_student()));
create policy al_student_update on public.assignments for update using (student_id::text = (select public.al_student())) with check (student_id::text = (select public.al_student()));
create policy al_student_read on public.games for select using (student_id::text = (select public.al_student()));
create policy al_student_insert on public.games for insert with check (student_id::text = (select public.al_student()));
create policy al_student_update on public.games for update using (student_id::text = (select public.al_student())) with check (student_id::text = (select public.al_student()));
create policy al_student_insert on public.game_pgns for insert with check (exists (select 1 from public.games g where g.id::text = game_id::text and g.student_id::text = (select public.al_student())));

grant execute on function public.al_login(text, text), public.al_logout(), public.al_me(), public.al_role(), public.al_student(), public.al_token(), public.al_can_read(text), public.al_set_password(text, text), public.al_set_teacher_password(text, text) to anon, authenticated;

commit;

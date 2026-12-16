-- Prepara o banco para guardar todas as partidas, inclusive várias tentativas da mesma tarefa.
-- Não apaga nem altera nenhuma partida. Pode ser executado mais de uma vez.
create table if not exists public.games (
  id               text primary key,
  assignment_id    text,
  student_id       text not null,
  content_id       text,
  level            text,
  player_color     text not null check (player_color in ('w', 'b')),
  result           text not null check (result in ('win', 'loss', 'draw')),
  reason           text,
  start_fen        text,
  moves            jsonb not null default '[]'::jsonb,
  diagnostics      jsonb,
  duration_seconds integer,
  finished_at      timestamptz not null default now()
);
create table if not exists public.game_pgns (
  game_id text primary key references public.games (id) on delete cascade,
  pgn     text not null
);
create index if not exists games_student_idx on public.games (student_id, finished_at desc);

-- Antes: só uma partida por tarefa. Agora: todas as tentativas.
drop index if exists public.games_one_per_assignment;
create index if not exists games_assignment_idx on public.games (assignment_id);

select count(*) as partidas_no_banco, max(finished_at) as ultima from public.games;

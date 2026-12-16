import { lazy, Suspense, useState } from 'react';
import { AlertTriangle, ArrowRight, GraduationCap, Loader2, X } from 'lucide-react';
import { AppProvider, useApp } from './lib/app';
import { ConfirmHost } from './ui/kit';
import { Toasts } from './ui/toast';
import { Knight, StudentApp } from './student/StudentApp';
import { Live, studentSubject } from './avatar/Figure';
import { normalizeAvatar } from './lib/progress';

const TeacherApp = lazy(() => import('./teacher/TeacherApp').then((m) => ({ default: m.TeacherApp })));
const DEMO = import.meta.env.VITE_DEMO === '1';
const HERO = normalizeAvatar({ gender: 'f', skin: 3, hairColor: 0, face: 'grin', color: '#e0559a', equipped: { hair: 'J', outfit: 'L6', item: 'N', companion: 'F', stage: 'T', shoes: 'W' } }, 0);

function Login() {
  const { login } = useApp();
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (n: string, p: string) => {
    setBusy(true);
    setErr('');
    try { if (!(await login(n, p))) setErr('Nome ou senha não conferem. Confira as letras e tente de novo.'); } catch (e) { setErr(/tentativas/i.test((e as Error).message) ? (e as Error).message : 'Não consegui falar com o servidor. Confira a internet.'); }
    setBusy(false);
  };
  return (
    <div className="relative min-h-full overflow-hidden bg-ink text-white">
      <div className="floor" aria-hidden="true" />
      <div className="relative mx-auto grid min-h-dvh max-w-[1080px] items-center gap-2 px-5 py-8 md:grid-cols-2 md:gap-10">
        <div className="relative h-[250px] md:h-[560px]"><Live subject={studentSubject(HERO)} emote="wave" className="absolute inset-0" label="Personagem do aplicativo acenando sobre um tabuleiro" /></div>
        <div className="w-full max-w-md justify-self-center">
          <p className="flex items-center gap-3 text-lg font-semibold"><Knight size={38} />AL Chess Academy</p>
          <h1 className="mb-6 mt-3 text-3xl font-semibold leading-tight md:text-[40px]">Pronto para o próximo lance?</h1>
          {DEMO ? (
            <div className="space-y-3">
              <p className="text-white/80">Versão de demonstração, com alunos inventados. O que você fizer fica só neste navegador.</p>
              <button className="btn btn-gold min-h-14 w-full justify-between px-5 text-lg" disabled={busy} onClick={() => go('Professor', 'demo')}>Entrar como professor<ArrowRight className="size-5" /></button>
              <button className="btn min-h-14 w-full justify-between bg-white px-5 text-lg text-ink hover:bg-[#e7edfd]" disabled={busy} onClick={() => go('Alice Prado', 'demo')}>Entrar como aluna<ArrowRight className="size-5" /></button>
              <button className="btn btn-sm text-white/70 hover:text-white" onClick={async () => { (await import('./lib/db.demo')).resetDemo(); location.reload(); }}>Recomeçar a demonstração</button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); go(name.trim(), pass); }}>
              <label className="block"><span className="mb-1 block text-sm font-medium">Nome</span><input className="field min-h-12 !text-base" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="words" required /></label>
              <label className="block"><span className="mb-1 block text-sm font-medium">Senha</span><input type="password" className="field min-h-12 !text-base" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" required /></label>
              {err && <p className="flex items-center gap-2 rounded-xl bg-badbg px-4 py-3 text-sm font-medium text-bad" role="alert"><AlertTriangle className="size-4 shrink-0" />{err}</p>}
              <button className="btn btn-gold min-h-14 w-full text-lg" disabled={busy}>{busy ? <Loader2 className="size-5 animate-spin" /> : 'Entrar'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

const Wait = () => <div className="grid min-h-dvh place-items-center bg-ink text-white"><div className="flex flex-col items-center gap-3"><Knight size={56} /><Loader2 className="size-6 animate-spin text-white/70" aria-label="Carregando" /></div></div>;
function Root() {
  const { ready, loading, session, preview, setPreview, me, isTeacher } = useApp();
  if (!ready || (loading && !session)) return <Wait />;
  if (!session) return <Login />;
  if (preview && isTeacher) return (
    <><div className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-gold px-3 py-1.5 text-sm font-semibold text-ink"><GraduationCap className="size-4" />Vendo como {me?.name}. Nada é gravado.<button className="btn btn-sm bg-ink text-white" onClick={() => setPreview(null)}><X className="size-4" />Voltar ao painel</button></div><StudentApp /></>
  );
  return isTeacher ? <Suspense fallback={<Wait />}><TeacherApp /></Suspense> : <StudentApp />;
}
export default function App() {
  return <AppProvider><Root /><Toasts /><ConfirmHost /></AppProvider>;
}

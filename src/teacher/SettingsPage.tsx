import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { PRACTICE_CAP, useApp } from '../lib/app';
import { SHOP, priceOf } from '../avatar/catalog';
import { Field, Seg, Switch, confirmBox } from '../ui/kit';
import { PrefsPanel } from '../ui/Prefs';
import { toast } from '../ui/toast';

export function SettingsPage() {
  const { settings, saveSettings, secure, demo, setTeacherPassword, students, resetShop } = useApp();
  const acts = (c: number) => Math.ceil(priceOf(c, settings.shop) / 60);
  const clear = async () => {
    if (!(await confirmBox('Zerar os itens de todos os alunos?', `Os ${students.length} alunos ficam sem nenhum item e com 0 moedas. O XP, a patente e o rosto do boneco continuam. Não dá para desfazer.`, 'Zerar itens', true))) return;
    resetShop(students.map((s) => s.id), false);
    toast('Todos os bonecos voltaram ao começo');
  };
  const [o, setO] = useState('');
  const [n, setN] = useState('');
  return (
    <div className="mx-auto max-w-[900px] space-y-10">
      <h1 className="text-2xl font-semibold">Ajustes</h1>
      <section><h2 className="mb-2 text-lg font-semibold">O que os alunos podem fazer sozinhos</h2><div className="max-w-xl divide-y divide-line">
        <Switch on={settings.freeBot} onChange={(freeBot) => saveSettings({ freeBot })} label="Jogar contra os robôs quando quiser" />
        <Switch on={settings.freeTraining} onChange={(freeTraining) => saveSettings({ freeTraining })} label="Treinos livres" hint="Corrida de táticas, coordenadas, memória e análise" />
        <label className="flex items-center justify-between gap-4 py-3"><span><span className="block text-sm font-semibold">Robô mais forte liberado</span><span className="block text-[13px] text-mute">Vale só para as partidas livres</span></span><select className="field !w-auto" value={settings.maxFreeElo} onChange={(e) => saveSettings({ maxFreeElo: Number(e.target.value) })}>{[1000, 1500, 1900, 2300, 3200].map((x) => <option key={x} value={x}>até {x}</option>)}</select></label></div></section>
      <section><h2 className="mb-1 text-lg font-semibold">Loja do boneco</h2><p className="mb-3 max-w-xl text-sm text-mute">Cada ponto de XP ganho em atividade vale uma moeda. Gastar moedas não diminui o XP. Nos treinos livres, o aluno ganha no máximo {PRACTICE_CAP} moedas por dia.</p>
        <div className="max-w-xl"><p className="label">Dificuldade para comprar</p><Seg className="w-full" label="Dificuldade para comprar" value={settings.shop} onChange={(shop) => saveSettings({ shop })} options={(Object.keys(SHOP) as (keyof typeof SHOP)[]).map((id) => ({ id, label: SHOP[id].name }))} />
          <ul className="mt-3 space-y-1 rounded-xl bg-wash p-4 text-sm">{([['Item simples', 'boné', 70], ['Item comum', 'guitarra', 250], ['Item raro', 'dragãozinho', 500]] as const).map(([t, ex, c]) => <li key={t} className="flex justify-between gap-3"><span>{t} ({ex})</span><b className="text-right font-semibold tabular-nums">{priceOf(c, settings.shop).toLocaleString('pt-BR')} moedas, umas {acts(c)} atividades</b></li>)}</ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="max-w-xs text-sm text-mute">Alunos novos já começam sem itens e sem moedas.</p><button className="btn btn-line text-bad" onClick={clear}>Zerar itens de todos</button></div></div></section>
      <section><h2 className="mb-3 text-lg font-semibold">Seu tabuleiro</h2><PrefsPanel /></section>
      <section><h2 className="mb-2 text-lg font-semibold">Segurança</h2>
        {demo ? <p className="text-mute">Na demonstração os dados ficam só neste navegador.</p> : secure ? <div className="max-w-md space-y-3"><p className="flex items-center gap-2 font-medium text-ok"><ShieldCheck className="size-5" />Proteção ativa: senhas embaralhadas e cada aluno só vê o que é dele.</p><Field label="Senha atual"><input type="password" className="field" value={o} onChange={(e) => setO(e.target.value)} autoComplete="current-password" /></Field><Field label="Nova senha do professor"><input type="password" className="field" value={n} onChange={(e) => setN(e.target.value)} autoComplete="new-password" /></Field><button className="btn btn-main" disabled={n.length < 6 || !o} onClick={() => setTeacherPassword(o, n).then(() => { toast('Senha trocada'); setO(''); setN(''); }).catch((e) => toast((e as Error).message, 'error'))}>Trocar senha</button></div>
          : <div className="max-w-2xl rounded-2xl bg-warnbg p-5 text-[#5a3800]"><p className="flex items-center gap-2 font-semibold"><ShieldAlert className="size-5" />O banco ainda aceita leitura por qualquer pessoa</p><p className="mt-1 text-sm">Hoje, quem abrir o código do site consegue ler nomes e senhas dos alunos. Para fechar isso:</p><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm"><li>No painel do Supabase, abra o projeto e entre em SQL Editor.</li><li>Abra o arquivo <code>supabase/1-seguranca.sql</code>, troque a senha do professor na primeira linha indicada e cole tudo lá.</li><li>Clique em Run. As senhas atuais dos alunos continuam valendo.</li><li>Saia do app e entre de novo com a senha nova.</li></ol></div>}
      </section>
    </div>
  );
}

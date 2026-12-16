import { BookOpen, BookOpenCheck, Bot, Brain, Eye, Grid3X3, HelpCircle, MessageSquareText, PenLine, Puzzle, Route, Send, Star, Swords } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ContentItem, ContentType } from '../types';
import { botConfig, botName, goalText } from '../lib/bot';

export interface TypeMeta { id: ContentType; name: string; kid: string; about: string; icon: LucideIcon; color: string; bg: string; group: 'Praticar' | 'Estudar' | 'Escrever e comentar' | 'Jogar'; xp: number; category: string; review?: boolean }
const t = (id: ContentType, name: string, kid: string, about: string, icon: LucideIcon, color: string, bg: string, group: TypeMeta['group'], xp: number, category: string, review = false): TypeMeta => ({ id, name, kid, about, icon, color, bg, group, xp, category, review });
export const TYPES: TypeMeta[] = [
  t('puzzle', 'Exercícios', 'Exercícios', 'Uma ou várias posições com solução. Aceita PGN, FEN e listas.', Puzzle, '#2348c4', '#e7edfd', 'Praticar', 50, 'Tática'),
  t('vision', 'Treino de visão', 'Olho de águia', 'O aluno marca xeques, capturas ou peças sem defesa. O gabarito é automático.', Eye, '#0b7285', '#ddf3f7', 'Praticar', 40, 'Fundamentos'),
  t('opening', 'Treino de abertura', 'Treino de abertura', 'O aluno joga as linhas de memória, com repetição dos erros.', Route, '#8a5200', '#fdf0d5', 'Praticar', 70, 'Aberturas'),
  t('memory', 'Memória de tabuleiro', 'Memória', 'Vê a posição por alguns segundos e monta de novo.', Brain, '#9c2f6f', '#fbe6f1', 'Praticar', 40, 'Fundamentos'),
  t('coords', 'Coordenadas', 'Caça às casas', 'Achar casas pelo nome, contra o relógio.', Grid3X3, '#47506e', '#e9ecf5', 'Praticar', 30, 'Fundamentos'),
  t('lesson', 'Lição', 'Lição', 'Telas com texto, tabuleiro, setas, vídeo e “faça o lance”.', BookOpen, '#1e7a4b', '#e0f4e9', 'Estudar', 60, 'Fundamentos'),
  t('game', 'Partida comentada', 'Partida comentada', 'Seus comentários, setas e variantes, com perguntas no meio da partida.', BookOpenCheck, '#4b3fb8', '#eae8fd', 'Estudar', 100, 'Análise'),
  t('guess', 'Adivinhe o lance', 'Jogue como mestre', 'O aluno tenta achar cada lance do vencedor e ganha pontos.', Star, '#8a5200', '#fdf0d5', 'Estudar', 80, 'Análise'),
  t('quiz', 'Questionário', 'Perguntas', 'Múltipla escolha, verdadeiro ou falso, resposta aberta e “qual é o lance?”.', HelpCircle, '#b3372b', '#fde9e6', 'Estudar', 50, 'Geral', true),
  t('analysis', 'Partida para comentar', 'Comente a partida', 'O aluno escreve sobre os lances, dá símbolos e desenha setas. Você corrige.', PenLine, '#9c2f6f', '#fbe6f1', 'Escrever e comentar', 90, 'Análise', true),
  t('send_game', 'Enviar a própria partida', 'Mande sua partida', 'O aluno registra uma partida dele (torneio, escola, internet) e comenta.', Send, '#0b7285', '#ddf3f7', 'Escrever e comentar', 90, 'Análise', true),
  t('bot_match', 'Partida contra o robô', 'Desafie o robô', 'Você escolhe posição, aberturas, estilo, força, objetivo e ajudas.', Bot, '#2348c4', '#e7edfd', 'Jogar', 80, 'Partidas'),
  t('piece_capture', 'Caça às estrelas', 'Caça às estrelas', 'Uma peça precisa pegar todas as estrelas. Ideal para quem está começando.', Star, '#8a5200', '#fdf0d5', 'Jogar', 40, 'Fundamentos'),
  t('pawn_battle', 'Batalha de peões', 'Batalha de peões', 'Só peões: ganha quem promover primeiro.', Swords, '#1e7a4b', '#e0f4e9', 'Jogar', 40, 'Fundamentos'),
];
export const typeMeta = (id: string): TypeMeta => TYPES.find((x) => x.id === id) ?? { ...TYPES[0], icon: MessageSquareText, name: id, kid: id };
export const GROUPS = ['Praticar', 'Estudar', 'Escrever e comentar', 'Jogar'] as const;

export const STARTS = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/** Posição para ilustrar o cartão da atividade. */
export function coverFen(c: ContentItem): string | null {
  const d = c.data ?? {};
  switch (c.type) {
    case 'puzzle': return d.items?.[0]?.fen ?? d.fen ?? null;
    case 'bot_match': return d.bot?.startFen ?? d.startFen ?? d.initialFen ?? STARTS;
    case 'lesson': return d.sections?.find((s: any) => s.fen)?.fen ?? null;
    case 'quiz': return d.questions?.find((q: any) => q.fen)?.fen ?? null;
    case 'vision': return d.items?.[0]?.fen ?? null;
    case 'piece_capture': return d.fen ?? d.initialFen ?? null;
    case 'pawn_battle': return d.fen ?? d.initialFen ?? '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1';
    case 'game': case 'analysis': case 'guess': return d.startFen ?? d.initialFen ?? STARTS;
    default: return null;
  }
}
export function summary(c: ContentItem): string {
  const d = c.data ?? {};
  const n = (k: number, a: string, b: string) => `${k} ${k === 1 ? a : b}`;
  switch (c.type) {
    case 'puzzle': return n(d.items?.length ?? 1, 'posição', 'posições');
    case 'bot_match': { const b = botConfig(d); return `${botName(b)}, ${b.adaptive === 'student' ? 'nível do aluno' : b.elo}. ${goalText(b)}`; }
    case 'lesson': return n(d.sections?.length ?? 0, 'tela', 'telas');
    case 'quiz': return n(d.questions?.length ?? 0, 'pergunta', 'perguntas');
    case 'vision': return n(d.items?.length ?? 0, 'posição', 'posições');
    case 'opening': return n(d.lines?.length ?? 0, 'linha', 'linhas');
    case 'game': case 'analysis': case 'guess': return [d.white && d.black ? `${d.white} x ${d.black}` : '', n(Math.ceil((d.moves?.length ?? 0) / 2), 'lance', 'lances')].filter(Boolean).join(', ');
    case 'piece_capture': return n((d.stars ?? d.targetPieces ?? []).length, 'estrela', 'estrelas');
    case 'memory': return `${n(d.rounds ?? 3, 'rodada', 'rodadas')} com ${d.pieces ?? 5} peças`;
    case 'coords': return `${d.seconds ?? 60} segundos`;
    default: return '';
  }
}

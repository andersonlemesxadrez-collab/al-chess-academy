import { mk, tryMove } from './pgn';
import type { Side } from '../types';

export interface Opening {
  id: string;
  name: string;
  /** quem escolhe esta abertura */
  side: Side;
  group: 'e4' | 'd4' | 'outras' | 'vs-e4' | 'vs-d4' | 'armadilhas';
  about: string;
  lines: string[];
}

const o = (id: string, name: string, side: Side, group: Opening['group'], about: string, ...lines: string[]): Opening => ({ id, name, side, group, about, lines });

/** Repertório pronto. Cada linha é a sequência completa, dos dois lados. */
export const OPENINGS: Opening[] = [
  o('italiana', 'Italiana', 'w', 'e4', 'Bispo em c4 mirando f7. A primeira abertura de muita gente.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6'),
  o('espanhola', 'Espanhola (Ruy López)', 'w', 'e4', 'Pressão no cavalo que defende e5.',
    'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
    'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5',
    'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4'),
  o('escocesa', 'Escocesa', 'w', 'e4', 'Abre o centro já no terceiro lance.',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4'),
  o('gambito-rei', 'Gambito do Rei', 'w', 'e4', 'Entrega o peão f para atacar.',
    'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6',
    'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Bc4 Nxd5 O-O Be7',
    'e4 e5 f4 Bc5 Nf3 d6 c3 Nf6 d4 exd4 cxd4 Bb6'),
  o('evans', 'Gambito Evans', 'w', 'e4', 'Italiana com sacrifício de peão em b4.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O Nge7 cxd4 d5'),
  o('viena', 'Viena', 'w', 'e4', 'Cavalo em c3 e plano com f4.',
    'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3',
    'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bc5 f4 d6 Nf3'),
  o('quatro-cavalos', 'Quatro Cavalos', 'w', 'e4', 'Desenvolvimento simétrico e seguro, boa para iniciantes.',
    'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5'),
  o('aberta-siciliana', 'Contra a Siciliana (aberta)', 'w', 'e4', 'Cavalo e d4: a linha principal contra 1...c5.',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3',
    'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bg5 e6 Qd2',
    'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6 O-O Qc7'),
  o('avanco-francesa', 'Contra a Francesa (avanço)', 'w', 'e4', 'Ganha espaço com e5.',
    'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2',
    'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 O-O'),
  o('avanco-caro', 'Contra a Caro-Kann (avanço)', 'w', 'e4', 'Espaço e desenvolvimento simples.',
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7'),
  o('gambito-dama', 'Gambito da Dama', 'w', 'd4', 'Disputa o centro com c4.',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
    'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6',
    'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4'),
  o('londres', 'Sistema Londres', 'w', 'd4', 'Mesmo esquema contra quase tudo: Bf4, e3, c3.',
    'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3',
    'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5 c3',
    'd4 Nf6 Bf4 e6 e3 c5 c3 d5 Nd2 Nc6 Ngf3 Bd6'),
  o('catala', 'Catalã', 'w', 'd4', 'Bispo em g2 pressionando a grande diagonal.',
    'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6'),
  o('inglesa', 'Inglesa', 'w', 'outras', 'Controla o centro pela lateral com c4.',
    'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7',
    'c4 c5 Nf3 Nf6 Nc3 Nc6 g3 g6 Bg2 Bg7 O-O O-O'),
  o('reti', 'Réti', 'w', 'outras', 'Começa com o cavalo e ataca o centro depois.',
    'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4'),
  o('bird', 'Bird', 'w', 'outras', 'Primeiro lance f4. Surpreende quem só estudou e4 e d4.',
    'f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O d3 c5'),

  o('e5-classica', 'Responder 1...e5', 'b', 'vs-e4', 'Simétrica e clássica contra e4.',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7',
    'e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 Bb3 Bd6'),
  o('siciliana-dragao', 'Siciliana Dragão', 'b', 'vs-e4', 'Bispo em g7 e jogo afiado.',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6',
    'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6'),
  o('siciliana-najdorf', 'Siciliana Najdorf', 'b', 'vs-e4', 'A preferida de muitos campeões, com ...a6.',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Be7',
    'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6'),
  o('francesa', 'Francesa', 'b', 'vs-e4', 'Sólida, com ...e6 e ...d5.',
    'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O',
    'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6',
    'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O',
    'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6'),
  o('caro-kann', 'Caro-Kann', 'b', 'vs-e4', 'Estrutura firme, com ...c6 e ...d5.',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7',
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6',
    'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4'),
  o('escandinava', 'Escandinava', 'b', 'vs-e4', 'Ataca e4 no primeiro lance.',
    'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5',
    'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7'),
  o('pirc', 'Pirc', 'b', 'vs-e4', 'Deixa o centro para as brancas e contra-ataca.',
    'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6'),
  o('philidor', 'Philidor', 'b', 'vs-e4', 'Defende e5 com ...d6.',
    'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O'),
  o('petrov', 'Petrov (Russa)', 'b', 'vs-e4', 'Responde ao ataque com outro ataque.',
    'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7'),
  o('gdr', 'Gambito da Dama Recusado', 'b', 'vs-d4', 'Muro no centro com ...d5 e ...e6.',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6',
    'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O'),
  o('eslava', 'Eslava', 'b', 'vs-d4', 'Apoia d5 sem prender o bispo de c8.',
    'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4',
    'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5'),
  o('india-rei', 'Índia do Rei', 'b', 'vs-d4', 'Roque rápido e ataque com ...e5 e ...f5.',
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    'd4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O Be2 d6'),
  o('nimzo', 'Nimzo-Índia', 'b', 'vs-d4', 'Crava o cavalo de c3 e joga contra o centro.',
    'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6',
    'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6',
    'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+'),
  o('holandesa', 'Holandesa', 'b', 'vs-d4', 'Luta por e4 com ...f5.',
    'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6'),
  o('grunfeld', 'Grünfeld', 'b', 'vs-d4', 'Dá o centro e ataca com as peças.',
    'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5'),

  o('mate-pastor', 'Mate do Pastor', 'w', 'armadilhas', 'Tenta dar mate em f7 no quarto lance. Ótimo para ensinar a defesa.',
    'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'e4 e5 Qh5 Nc6 Bc4 d6 Qxf7#',
    'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7', 'e4 e5 Bc4 Nf6 Qf3 Nc6 Ne2 Bc5', 'e4 e5 Bc4 Bc5 Qh5 Nf6 Qxf7#', 'e4 c5 Bc4 e6 Qh5 Nf6 Qf3'),
  o('ataque-figado', 'Ataque Fígado Frito', 'w', 'armadilhas', 'Cavalo em g5 e sacrifício em f7.',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2'),
  o('legal', 'Mate de Légal', 'w', 'armadilhas', 'Prepara o sacrifício da dama que termina em mate.',
    'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',
    'e4 e5 Nf3 d6 Bc4 Nc6 Nc3 Bg4 h3 Bh5 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#'),
  o('gambito-danes', 'Gambito Dinamarquês', 'w', 'armadilhas', 'Entrega dois peões por ataque com os bispos.',
    'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 Bxd5 Nf6'),
  o('englund', 'Gambito Englund', 'b', 'armadilhas', 'Armadilha com dama em b4 contra d4.',
    'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4',
    'd4 e5 dxe5 Nc6 Nf3 Qe7 Nc3 Nxe5 e4 Nf6'),
  o('budapeste', 'Gambito Budapeste', 'b', 'armadilhas', 'Cuidado com o mate em d3.',
    'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4 Nd3#',
    'd4 Nf6 c4 e5 dxe5 Ng4 Nf3 Bc5 e3 Nc6 Be2 O-O'),
  o('stafford', 'Gambito Stafford', 'b', 'armadilhas', 'Entrega um peão e arma várias ciladas.',
    'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Be2 h5'),
];

export const OPENING_GROUPS: { id: Opening['group']; label: string }[] = [
  { id: 'e4', label: 'De brancas com e4' },
  { id: 'd4', label: 'De brancas com d4' },
  { id: 'outras', label: 'Outras de brancas' },
  { id: 'vs-e4', label: 'De pretas contra e4' },
  { id: 'vs-d4', label: 'De pretas contra d4' },
  { id: 'armadilhas', label: 'Armadilhas e gambitos' },
];

/** Chave da posição sem os contadores: reconhece transposições. */
export const posKey = (fen: string) => fen.split(' ').slice(0, 3).join(' ');

/** Posição → lances do livro. */
export type Book = Map<string, string[]>;
export function buildBook(lines: string[][], startFen?: string): Book {
  const b: Book = new Map();
  for (const l of lines) {
    const g = mk(startFen);
    for (const san of l) {
      const k = posKey(g.fen());
      const m = tryMove(g, san);
      if (!m) break;
      const a = b.get(k) ?? [];
      a.push(m.san);
      b.set(k, a);
    }
  }
  return b;
}
export const linesOf = (ids: string[]) => OPENINGS.filter((x) => ids.includes(x.id)).flatMap((x) => x.lines.map((l) => l.split(' ')));

/** Nome da abertura jogada, pela linha mais longa reconhecida. */
export function openingName(moves: string[]): string | null {
  let best: { n: number; name: string } | null = null;
  for (const op of OPENINGS) {
    if (op.group === 'armadilhas') continue;
    for (const l of op.lines) {
      const a = l.split(' ');
      let i = 0;
      while (i < a.length && i < moves.length && a[i] === moves[i]) i++;
      if (i >= 4 && (!best || i > best.n)) best = { n: i, name: op.name };
    }
  }
  return best?.name ?? null;
}

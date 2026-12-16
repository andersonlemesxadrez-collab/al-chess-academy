import type { GameDoc, MoveItem, PuzzleItem } from '../types';
import { DEFAULT_BOT } from '../lib/bot';
import { BANK } from './puzzles';
import { OPENINGS } from '../lib/openings';

const mv = (s: string, notes: Record<number, Partial<MoveItem>> = {}): MoveItem[] => s.split(' ').map((san, i) => ({ san, ...(notes[i] ?? {}) }));
const pick = (theme: string, n: number, from = 0): PuzzleItem[] => BANK.filter((b) => b[2] === theme).slice(from, from + n).map((b) => ({ fen: b[0], solutionMoves: b[1].split(' ') }));
const line = (id: string) => { const o = OPENINGS.find((x) => x.id === id)!; return o.lines.map((l, k) => ({ name: `${o.name} ${k + 1}`, moves: l.split(' ') })); };

const opera: GameDoc = {
  white: 'Paul Morphy', black: 'Duque de Brunswick e Conde Isouard', event: 'Ópera de Paris', date: '1858', result: '1-0',
  intro: 'Morphy jogou esta partida durante uma ópera, em Paris, contra dois adversários que decidiam juntos. Repare como cada lance dele coloca uma peça nova em jogo.',
  moves: mv('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#', {
    0: { comment: 'Peão no centro e caminho aberto para a dama e o bispo.', arrows: [['e2', 'e4', 'g']] },
    2: { comment: 'Desenvolve atacando: o cavalo já mira o peão de e5.', arrows: [['f3', 'e5', 'r']] },
    3: { comment: 'Defesa Philidor. Segura, mas prende o bispo de f8.' },
    5: { nag: '?!', comment: 'Crava o cavalo cedo demais. Daqui a pouco as pretas vão trocar o bispo e perder tempo.' },
    8: { comment: 'A dama retoma e já aponta para f7.', arrows: [['f3', 'f7', 'r']] },
    10: { comment: 'Ameaça mate em f7. Qual é a defesa mais natural?', arrows: [['c4', 'f7', 'r'], ['f3', 'f7', 'r']] },
    12: { nag: '!', comment: 'Ataque duplo: em f7 e em b7.', arrows: [['b3', 'f7', 'r'], ['b3', 'b7', 'r']], question: { kind: 'choice', text: 'O que as brancas ameaçam com este lance?', options: ['Só o peão de b7', 'Só o peão de f7', 'Os peões de b7 e f7 ao mesmo tempo', 'Trocar as damas'], answer: 2, explain: 'É um ataque duplo. Não dá para defender as duas casas bem.' } },
    14: { nag: '!', comment: 'Podia tomar em b7, mas prefere trazer mais uma peça. Desenvolvimento vale mais que um peão.' },
    17: { nag: '?', comment: 'Tenta expulsar o bispo, mas abre linhas contra o próprio rei.', question: { kind: 'move', text: 'O rei preto ainda está no centro. Como as brancas continuam?', explain: 'Sacrifício de cavalo para abrir o caminho do bispo até o rei.' } },
    18: { nag: '!!', comment: 'Entrega o cavalo para abrir a diagonal.' },
    22: { nag: '!', comment: 'O roque grande coloca a torre direto na coluna aberta, contra o cavalo cravado.', arrows: [['d1', 'd7', 'r']] },
    24: { nag: '!', comment: 'Elimina o defensor.' },
    26: { comment: 'A última peça entra na partida. As pretas têm o bispo de f8 e a torre de h8 parados até hoje.', circles: [['f8', 'y'], ['h8', 'y']] },
    29: { comment: 'Agora vem um dos finais mais famosos do xadrez.', question: { kind: 'move', text: 'Ache o lance que Morphy jogou. Dica: ele entrega a peça mais valiosa.', explain: 'A dama é sacrificada para tirar o cavalo de d7 e liberar d8 para a torre.' } },
    32: { nag: '!!', comment: 'Mate com a torre e o bispo. As brancas terminam com muito menos material, e vencem.' },
  }),
};
const reti: GameDoc = { white: 'Richard Réti', black: 'Savielly Tartakower', event: 'Viena', date: '1910', result: '1-0', intro: 'Uma partida curta com um final surpreendente. Comente os lances que você achar mais importantes e responda às perguntas.',
  moves: mv('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#', { 9: { question: { kind: 'text', text: 'As pretas abriram o centro com o rei ainda em e8. Isso é bom ou perigoso? Por quê?' } }, 15: { question: { kind: 'text', text: 'As pretas ganharam um cavalo. Você tomaria também? O que está faltando no desenvolvimento delas?' } } }) };
const immortal: GameDoc = { white: 'Adolf Anderssen', black: 'Lionel Kieseritzky', event: 'Londres', date: '1851', result: '1-0', moves: mv('e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#', { 38: { comment: 'Anderssen já entregou as duas torres e um bispo. As peças que restam bastam.' }, 44: { comment: 'Mate com três peças leves, contra quase o exército inteiro das pretas. Por isso ganhou o nome de Partida Imortal.' } }) };

export interface Starter { key: string; type: string; title: string; description: string; category: string; difficulty: number; xpReward: number; data: any }
const s = (key: string, type: string, title: string, description: string, category: string, difficulty: number, xpReward: number, data: any): Starter => ({ key, type, title, description, category, difficulty, xpReward, data });

/** Biblioteca inicial: um bom exemplo de cada tipo de atividade. */
export const STARTER: Starter[] = [
  s('coords', 'coords', 'Conhecendo as casas', 'Toque na casa que o app pedir. Capricho antes de velocidade!', 'Fundamentos', 1, 30, { seconds: 60, goal: 10, side: 'w' }),
  s('knight', 'piece_capture', 'O salto do cavalo', 'Leve o cavalo até as quatro estrelas. Lembre: ele anda em L.', 'Fundamentos', 1, 40, { fen: '8/8/8/8/8/8/8/1N6 w - - 0 1', stars: ['c3', 'e4', 'f6', 'g8'], maxMoves: 6 }),
  s('pawns', 'pawn_battle', 'Batalha de peões', 'Só peões no tabuleiro. Quem chegar primeiro do outro lado vence.', 'Fundamentos', 1, 40, { fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1', side: 'w', level: 1 }),
  s('mate1', 'puzzle', 'Mate em um: primeira série', 'Ache o xeque-mate em um lance.', 'Mates', 1, 50, { items: pick('Mate em 1', 6) }),
  s('mate2', 'puzzle', 'Mate em dois', 'Dois lances seus até o mate. Procure os xeques primeiro.', 'Mates', 3, 70, { items: pick('Mate em 2', 5, 4) }),
  s('fork', 'puzzle', 'Garfos e ataques duplos', 'Uma peça atacando duas de uma vez.', 'Tática', 2, 60, { items: pick('Garfo e ataque duplo', 6) }),
  s('hang', 'puzzle', 'Peças sem defesa', 'Alguém esqueceu uma peça. Aproveite!', 'Tática', 2, 50, { items: pick('Peça sem defesa', 6) }),
  s('lesson', 'lesson', 'As três regras da abertura', 'O que fazer nos primeiros lances.', 'Aberturas', 1, 60, { sections: [
    { title: 'Domine o centro', text: 'O centro é o alto do morro: de lá as peças alcançam o tabuleiro inteiro. Por isso o primeiro lance costuma ser um peão de duas casas no meio.\n\nJogue o peão do rei duas casas.', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', circles: [['e4', 'y'], ['d4', 'y'], ['e5', 'y'], ['d5', 'y']], tryMoves: ['e4'] },
    { title: 'Traga os cavalos e os bispos', text: 'Cada lance na abertura deve colocar uma peça nova em jogo. O cavalo vai melhor para f3, de onde ajuda no centro.\n\nDesenvolva o cavalo atacando o peão de e5.', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', arrows: [['f3', 'e5', 'r']], tryMoves: ['Nf3'] },
    { title: 'Guarde o rei', text: 'O roque tira o rei do centro e ainda traz a torre. Procure fazer antes do décimo lance.\n\nFaça o roque.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', tryMoves: ['O-O'] },
    { title: 'Para lembrar', text: 'Centro, desenvolvimento, rei seguro. Se você não souber o que jogar na abertura, pergunte: qual dessas três coisas ainda falta?' }] }),
  s('italiana', 'opening', 'Italiana: as primeiras linhas', 'Aprenda três caminhos da abertura Italiana.', 'Aberturas', 2, 70, { side: 'w', learn: true, lines: line('italiana') }),
  s('opera', 'game', 'A partida da Ópera', 'Morphy mostra como castigar quem não desenvolve as peças.', 'Análise', 2, 100, opera),
  s('reti', 'analysis', 'Comente: Réti x Tartakower', 'Escreva o que você entendeu. Não precisa usar computador.', 'Análise', 2, 90, { ...reti, minComments: 4 }),
  s('immortal', 'guess', 'Jogue como Anderssen', 'Tente achar os lances da Partida Imortal.', 'Análise', 4, 80, { ...immortal, side: 'w', fromPly: 28 }),
  s('vision', 'vision', 'Todas as capturas', 'Antes de escolher o lance, veja tudo o que dá para capturar.', 'Fundamentos', 2, 40, { mode: 'captures', items: BANK.filter((b) => b[3] >= 2).slice(20, 25).map((b) => ({ fen: b[0] })) }),
  s('memory', 'memory', 'Memória de mestre', 'Veja, feche os olhos e monte.', 'Fundamentos', 2, 40, { rounds: 3, pieces: 5, seconds: 8 }),
  s('quiz', 'quiz', 'Você conhece as regras?', 'Quatro perguntas rápidas e uma para pensar.', 'Fundamentos', 1, 50, { questions: [
    { kind: 'choice', text: 'Quantas casas o rei anda no roque?', options: ['Uma', 'Duas', 'Três', 'Depende do lado'], answer: 1, explain: 'O rei sempre anda duas casas, para qualquer lado. A torre pula para o outro lado dele.' },
    { kind: 'truefalse', text: 'Se o rei não está em xeque e o jogador não tem nenhum lance possível, ele perde.', answer: 1, explain: 'Isso é afogamento, e a partida termina empatada.' },
    { kind: 'move', text: 'As pretas acabaram de jogar d5. Capture o peão en passant.', fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', moves: ['exd6'], explain: 'En passant só vale no lance logo depois do avanço de duas casas.' },
    { kind: 'choice', text: 'O que fazer quando a sua peça está atacada?', options: ['Sempre fugir', 'Ver se dá para fugir, defender, bloquear ou capturar', 'Atacar outra peça sem olhar', 'Trocar as damas'], answer: 1, explain: 'São quatro saídas. Compare antes de escolher.' },
    { kind: 'open', text: 'Escolha uma regra da abertura e explique com as suas palavras por que ela é importante.' }] }),
  s('pastor', 'bot_match', 'Defenda-se do Mate do Pastor', 'O Faísca vai tentar dar mate em f7 logo no começo. Defenda e desenvolva suas peças atacando a dama dele.', 'Aberturas', 2, 80, { bot: { ...DEFAULT_BOT, persona: 'faisca', elo: 700, style: 'early_queen', openings: ['mate-pastor'], playerColor: 'b', goal: 'survive', goalN: 15, blunderGuard: true, hints: 3, undo: 3, attempts: 0 } }),
  s('rook', 'bot_match', 'Mate com torre e rei', 'O robô joga com força máxima. Use a torre para cercar e traga o rei.', 'Finais', 3, 90, { bot: { ...DEFAULT_BOT, persona: 'titan', elo: 3200, startFen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'win', attempts: 0, undo: -1, hints: 3 } }),
  s('level', 'bot_match', 'Partida do seu nível', 'O robô joga na mesma força que você. Pense antes de mover!', 'Partidas', 3, 80, { bot: { ...DEFAULT_BOT, persona: 'balanca', adaptive: 'student', playerColor: 'random' } }),
  s('send', 'send_game', 'Mande uma partida sua', 'Pode ser do torneio, da escola ou da internet. Comente pelo menos três momentos: onde você ficou em dúvida, onde errou e do que se orgulha.', 'Análise', 2, 90, {}),
];
export const STARTER_PATHS = [
  { title: 'Primeiros passos', description: 'Para quem está começando do zero', keys: ['coords', 'knight', 'pawns', 'mate1', 'quiz'] },
  { title: 'Aberturas sem mistério', description: 'Das três regras até jogar a Italiana', keys: ['lesson', 'opera', 'italiana', 'pastor'] },
];

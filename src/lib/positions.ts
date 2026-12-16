/** Posições prontas para começar a partida com o bot. */
export interface Preset { id: string; name: string; fen: string; group: string; goal?: 'win' | 'draw'; tip: string }
const p = (id: string, name: string, group: string, fen: string, tip: string, goal?: 'win' | 'draw'): Preset => ({ id, name, group, fen, tip, goal });
export const PRESETS: Preset[] = [
  p('kq', 'Dama e rei contra rei', 'Mates básicos', '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', 'Use a dama para diminuir a área do rei e traga o seu rei. Cuidado com o afogamento.', 'win'),
  p('kr', 'Torre e rei contra rei', 'Mates básicos', '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'Corte o rei com a torre e use a oposição.', 'win'),
  p('krr', 'Duas torres contra rei', 'Mates básicos', '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', 'Mate da escada: uma torre corta, a outra dá xeque.', 'win'),
  p('kbb', 'Dois bispos contra rei', 'Mates básicos', '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', 'Os bispos lado a lado formam um muro. Leve o rei para o canto.', 'win'),
  p('kbn', 'Bispo e cavalo contra rei', 'Mates básicos', '8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1', 'O mate sai no canto da cor do bispo. É difícil!', 'win'),
  p('kp-op', 'Rei e peão: ganhe a oposição', 'Finais de peões', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'O rei vai na frente do peão.', 'win'),
  p('kp-draw', 'Rei contra rei e peão: segure o empate', 'Finais de peões', '8/8/4k3/8/4P3/4K3/8/8 b - - 0 1', 'Mantenha a oposição e fique na frente do peão.', 'draw'),
  p('pass', 'Peão passado distante', 'Finais de peões', '8/5pk1/6p1/7p/P6P/6P1/5PK1/8 w - - 0 1', 'O peão da ala da dama distrai o rei adversário.', 'win'),
  p('maioria', 'Três peões contra três, com ruptura', 'Finais de peões', '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', 'Procure o sacrifício que abre caminho para um peão.', 'win'),
  p('lucena', 'Posição de Lucena', 'Finais de torre', '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'Construa a ponte com a torre na quarta fileira.', 'win'),
  p('philidor', 'Posição de Philidor', 'Finais de torre', '4k3/7R/8/3KP3/8/8/r7/8 b - - 0 1', 'Torre na sexta fileira até o peão avançar; depois, xeques por trás.', 'draw'),
  p('torre-peao', 'Torre e quatro peões contra três', 'Finais de torre', '8/r4pk1/6p1/7p/7P/4P1P1/R4P1K/8 w - - 0 1', 'Vantagem pequena: avance com cuidado.', 'win'),
  p('dama-peao', 'Dama contra peão na sétima', 'Finais de dama', '8/8/8/8/8/1K6/3pk3/7Q w - - 0 1', 'Aproxime o rei quando o adversário bloquear o próprio peão.', 'win'),
  p('bispo-bom', 'Cavalo bom contra bispo ruim', 'Estratégia', '6k1/pp3ppp/2b1p3/3pP3/3N4/2P5/PP3PPP/6K1 w - - 0 1', 'O cavalo em d4 domina. Use o rei e avance.', 'win'),
  p('isolado', 'Jogando contra o peão isolado', 'Estratégia', 'r1bq1rk1/pp2bppp/2n2n2/3p4/3N4/2N1B3/PPQ1BPPP/R4RK1 w - - 0 11', 'Bloqueie d5 e troque peças leves.'),
  p('minoria', 'Ataque da minoria', 'Estratégia', 'r1bqrnk1/pp2bppp/2p2n2/3p2B1/3P4/2NBPN2/PPQ2PPP/1R3RK1 w - - 0 11', 'Prepare b4 e b5 para criar uma fraqueza.'),
  p('roques', 'Roques opostos: ataque ao rei', 'Ataque', 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/2KR1B1R b - - 0 9', 'Quem chegar primeiro ao rei vence.'),
  p('dama-mais', 'Vença com uma dama a mais', 'Vantagem', 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1', 'Troque peças e não perca a dama de volta.', 'win'),
  p('torre-mais', 'Vença com uma torre a mais', 'Vantagem', '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1', 'Com vantagem, simplifique.', 'win'),
  p('cavalo-mais', 'Vença com um cavalo a mais', 'Vantagem', 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Desenvolva, troque e entre no final.', 'win'),
  p('so-peoes', 'Só reis e peões', 'Minijogos', '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', 'Crie um peão passado.'),
  p('cavalos-peoes', 'Cavalos e peões', 'Minijogos', '1n2k1n1/pppppppp/8/8/8/8/PPPPPPPP/1N2K1N1 w - - 0 1', 'Procure garfos.'),
  p('torres-peoes', 'Torres e peões', 'Minijogos', 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', 'Abra uma coluna para as torres.'),
  p('dama-x-torres', 'Dama contra duas torres', 'Minijogos', 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/3QK3 w kq - 0 1', 'Material parecido, jogo bem diferente.'),
];

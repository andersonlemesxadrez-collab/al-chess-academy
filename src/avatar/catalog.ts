import type { Category } from '../types';

export interface Item { cat: Category; id: string; name: string; cost: number; rank?: number }
export const CATS: { id: Category; name: string; icon: string }[] = [
  { id: 'outfit', name: 'Roupas', icon: 'shirt' }, { id: 'hat', name: 'Chapéus', icon: 'crown' }, { id: 'hair', name: 'Cabelos', icon: 'scissors' },
  { id: 'accessory', name: 'Rosto', icon: 'glasses' }, { id: 'shoes', name: 'Calçados', icon: 'footprints' }, { id: 'neck', name: 'Pescoço', icon: 'medal' },
  { id: 'back', name: 'Costas', icon: 'backpack' }, { id: 'item', name: 'Na mão', icon: 'sword' }, { id: 'companion', name: 'Mascotes', icon: 'paw' },
  { id: 'aura', name: 'Efeitos', icon: 'sparkles' }, { id: 'stage', name: 'Cenários', icon: 'mountain' },
];
const c = (cat: Category, l: [string, string, number, number?][]): Item[] => l.map(([id, name, cost, rank]) => ({ cat, id, name, cost, rank }));

/** Os códigos A, B, C… das primeiras linhas são os mesmos da versão antiga: quem já tinha o item continua com ele. */
export const ITEMS: Item[] = [
  ...c('outfit', [
    ['A', 'Casaco esportivo', 100], ['B', 'Jaqueta de rock', 150], ['C', 'Terno de grande mestre', 300, 3], ['D', 'Camisa de futebol', 120], ['E', 'Super-herói', 180],
    ['F', 'Armadura de cavaleiro', 220, 2], ['G', 'Fantasia de dinossauro', 150], ['H', 'Astronauta', 200], ['I', 'Pijama de patinho', 120], ['J', 'Pirata', 160],
    ['T1', 'Time vermelho e preto', 120], ['T2', 'Time azul e branco', 120], ['T3', 'Time amarelo e verde', 120], ['T4', 'Time branco com faixa', 120], ['T5', 'Time preto e branco', 120],
    ['K1', 'Moletom xadrez', 110], ['K2', 'Quimono', 140], ['K3', 'Jardineira', 110], ['K4', 'Ninja', 200], ['K5', 'Mago', 220, 2], ['K6', 'Vestido real', 260, 3], ['K7', 'Bailarina', 180],
    ['K8', 'Cientista', 150], ['K9', 'Chef', 130], ['L1', 'Surfista', 110], ['L2', 'Pelúcia de urso', 190], ['L3', 'Bombeiro', 170], ['L4', 'Robô de combate', 350, 4], ['L5', 'Manto de rei', 500, 6], ['L6', 'Uniforme da academia', 60],
  ]),
  ...c('shoes', [['W', 'Tênis brancos', 60], ['R', 'Tênis cano alto', 90], ['N', 'Tênis neon', 100], ['K', 'Botas gamer', 120], ['B', 'Botas de couro', 90], ['S', 'Sandálias', 40], ['P', 'Pantufas de coelho', 110], ['G', 'Tênis de ouro', 280, 4], ['F', 'Patins', 160]]),
  ...c('hair', [
    ['A', 'Espetado', 80], ['B', 'Degradê com fita', 60], ['C', 'Coroa de rei', 300, 3], ['D', 'Black power', 80], ['E', 'Rabo de cavalo', 70], ['F', 'Tranças', 80], ['G', 'Moicano', 90],
    ['H', 'Curtinho', 0], ['I', 'Liso comprido', 0], ['J', 'Coques', 70], ['K', 'Cacheado', 70], ['L', 'Franja chanel', 60], ['M', 'Tigelinha', 50], ['N', 'Dreads', 100], ['O', 'Topete', 70], ['Z', 'Careca', 0],
  ]),
  ...c('hat', [
    ['C', 'Boné', 70], ['B', 'Gorro', 70], ['T', 'Cartola', 120], ['W', 'Chapéu de mago', 200], ['Y', 'Orelhas de gato', 100], ['U', 'Unicórnio', 150], ['P', 'Chapéu de pirata', 130],
    ['K', 'Coroa de dama', 320, 5], ['R', 'Chapéu-torre', 180], ['N', 'Elmo de cavalo', 260, 3], ['A', 'Capacete de astronauta', 220], ['V', 'Elmo viking', 180], ['H', 'Chapéu de palha', 80], ['F', 'Chapéu de chef', 90],
    ['G', 'Boina', 80], ['L', 'Coroa de louros', 240, 4], ['X', 'Cogumelo', 130], ['S', 'Sombreiro', 140], ['E', 'Orelhas de coelho', 100], ['D', 'Capuz de dragão', 280, 4],
  ]),
  ...c('accessory', [
    ['S', 'Óculos escuros', 80], ['H', 'Headphones gamer', 150], ['R', 'Óculos redondos', 60], ['M', 'Máscara de herói', 100], ['C', 'Nariz de palhaço', 40], ['B', 'Bigode', 40],
    ['V', 'Visor futurista', 180, 2], ['P', 'Tapa-olho', 60], ['E', 'Óculos de estrela', 110], ['F', 'Sardas', 30], ['N', 'Máscara ninja', 120], ['O', 'Monóculo', 130], ['T', 'Pintura de guerra', 50],
  ]),
  ...c('neck', [['G', 'Corrente de ouro', 150], ['S', 'Corrente de prata', 100], ['M', 'Medalha de campeão', 120], ['C', 'Cachecol', 70], ['B', 'Gravata-borboleta', 60], ['T', 'Colar de tubarão', 80], ['P', 'Pingente de peão', 90], ['H', 'Colar havaiano', 70]]),
  ...c('back', [['M', 'Mochila', 90], ['C', 'Capa vermelha', 140], ['R', 'Capa real', 320, 5], ['A', 'Asas de anjo', 300, 3], ['D', 'Asas de dragão', 360, 4], ['B', 'Asas de borboleta', 260], ['J', 'Jetpack', 300, 3], ['E', 'Espada e escudo', 240, 2], ['T', 'Casco de tartaruga', 120]]),
  ...c('item', [
    ['G', 'Guitarra', 250], ['P', 'Peão', 100], ['K', 'Rei', 200], ['S', 'Skate', 180], ['O', 'Bola de futebol', 80], ['L', 'Balão', 50],
    ['N', 'Cavalo', 150], ['Q', 'Dama', 260, 3], ['W', 'Varinha mágica', 160], ['E', 'Espada de luz', 280, 3], ['T', 'Troféu', 300, 4], ['B', 'Livro de aberturas', 90], ['R', 'Relógio de xadrez', 140], ['I', 'Sorvete', 50], ['Z', 'Pizza', 60], ['F', 'Flor', 40], ['V', 'Violão', 220], ['M', 'Bandeira xadrez', 80],
  ]),
  ...c('companion', [
    ['D', 'Cachorro', 300], ['G', 'Gato', 300], ['C', 'Capivara', 400], ['P', 'Patinho', 200], ['R', 'Dragãozinho', 500, 3],
    ['O', 'Coruja', 280], ['B', 'Coelho', 240], ['U', 'Panda', 380], ['F', 'Raposa', 320], ['N', 'Pinguim', 280], ['T', 'Tartaruga', 220], ['K', 'Cavalinho de xadrez', 420, 4], ['X', 'Robozinho', 360, 2],
  ]),
  ...c('aura', [['S', 'Estrelas', 180], ['H', 'Corações', 150], ['F', 'Chamas', 280, 3], ['N', 'Neve', 160], ['M', 'Notas musicais', 150], ['X', 'Peças em órbita', 400, 5], ['R', 'Raios', 300, 4], ['B', 'Bolhas', 120]]),
  ...c('stage', [['T', 'Tabuleiro', 80], ['G', 'Jardim', 120], ['C', 'Torre do castelo', 240, 3], ['E', 'Planeta', 220], ['I', 'Gelo', 140], ['P', 'Pódio de campeão', 320, 5], ['N', 'Nuvem', 160], ['L', 'Vulcão', 300, 4]]),
];
/** Cada XP ganho em atividade vale uma moeda. O preço da tabela é multiplicado pela dificuldade que o professor escolhe. */
export const SHOP = {
  easy: { name: 'Fácil', x: 1 },
  normal: { name: 'Média', x: 3 },
  hard: { name: 'Difícil', x: 6 },
  max: { name: 'Muito difícil', x: 12 },
} as const;
export const priceOf = (cost: number, shop: keyof typeof SHOP) => Math.round((cost * (SHOP[shop] ?? SHOP.hard).x) / 10) * 10;
export const key = (i: Item) => `${i.cat}:${i.id}`;
export const isFree = (i: Item) => i.cost === 0;
export const SKINS = ['#ffe0cc', '#f5c6a0', '#e3a97f', '#c68650', '#9a6239', '#6f4427', '#4a2c1a', '#a7d8c0'];
export const HAIR_COLORS = ['#1d1512', '#4a3021', '#8a5a2f', '#d9a441', '#f2dc9b', '#b5402a', '#e8e8ee', '#2f6fe0', '#d6438a', '#7a4fd0', '#2aa876'];
export const EYE_COLORS = ['#5b3a22', '#2c1a12', '#3f7fbf', '#3c9a62', '#8a8f98', '#8a5bd0', '#d08a1e'];
export const FACES: { id: string; name: string }[] = [
  { id: 'happy', name: 'Feliz' }, { id: 'calm', name: 'Tranquilo' }, { id: 'grin', name: 'Sorrisão' }, { id: 'cool', name: 'Confiante' }, { id: 'focus', name: 'Concentrado' }, { id: 'wow', name: 'Surpreso' }, { id: 'wink', name: 'Piscadinha' }, { id: 'tongue', name: 'Brincalhão' },
];
export const EMOTES: { id: string; name: string; cost: number }[] = [
  { id: 'wave', name: 'Acenar', cost: 0 }, { id: 'cheer', name: 'Comemorar', cost: 0 }, { id: 'think', name: 'Pensar', cost: 60 }, { id: 'dance', name: 'Dança do peão', cost: 120 }, { id: 'robot', name: 'Dança do robô', cost: 150 }, { id: 'spin', name: 'Giro da vitória', cost: 100 }, { id: 'bow', name: 'Reverência', cost: 80 }, { id: 'flex', name: 'Força', cost: 80 },
];

export type Side = 'w' | 'b';

/* ------------------------------------------------------------------ */
/* Partidas e posições                                                  */
/* ------------------------------------------------------------------ */
export type DrawColor = 'g' | 'r' | 'b' | 'y';
export type Arrow = [from: string, to: string, color?: DrawColor];
export type Circle = [sq: string, color?: DrawColor];
export type Nag = '' | '!!' | '!' | '!?' | '?!' | '?' | '??';

export interface MoveQuestion {
  kind: 'text' | 'choice' | 'move';
  text: string;
  options?: string[];
  /** índice da opção correta (choice) */
  answer?: number;
  /** lances aceitos (move) */
  moves?: string[];
  explain?: string;
}

export interface MoveItem {
  san: string;
  comment?: string;
  nag?: Nag;
  arrows?: Arrow[];
  circles?: Circle[];
  /** Alternativas a ESTE lance (começam na posição anterior a ele). */
  vars?: MoveItem[][];
  /** Pergunta feita depois deste lance (na modalidade "move", o aluno acha o lance seguinte). */
  question?: MoveQuestion;
}

export interface GameDoc {
  startFen?: string;
  white?: string;
  black?: string;
  event?: string;
  date?: string;
  result?: string;
  intro?: string;
  moves: MoveItem[];
}

/* ------------------------------------------------------------------ */
/* Bot                                                                  */
/* ------------------------------------------------------------------ */
export type StyleId =
  | 'neutral' | 'aggressive' | 'defensive' | 'positional' | 'trader' | 'complicator'
  | 'gambit' | 'early_queen' | 'pawn_storm' | 'knights';

export type GoalType = 'win' | 'draw' | 'survive' | 'mate_in' | 'promote' | 'play';

export interface BotConfig {
  persona: string;
  name?: string;
  elo: number;
  adaptive: 'off' | 'game' | 'student';
  style: StyleId;
  styleForce: number; // 0–100
  /** ids do repertório pronto */
  openings: string[];
  /** linhas próprias: cada uma é uma lista de SAN a partir da posição inicial da atividade */
  lines: string[][];
  /** se o aluno sai das linhas, o bot avisa e oferece voltar */
  strict: boolean;
  startFen?: string;
  playerColor: Side | 'random';
  goal: GoalType;
  goalN: number;
  undo: number; // -1 = livre
  hints: number; // -1 = livre
  evalBar: boolean;
  blunderGuard: boolean;
  clock: { min: number; inc: number } | null;
  /** 0 = pode tentar quantas vezes quiser até cumprir o objetivo */
  attempts: number;
}

/* ------------------------------------------------------------------ */
/* Conteúdos                                                            */
/* ------------------------------------------------------------------ */
export type ContentType =
  | 'puzzle' | 'game' | 'analysis' | 'bot_match' | 'lesson' | 'quiz' | 'opening' | 'guess'
  | 'vision' | 'piece_capture' | 'pawn_battle' | 'memory' | 'coords' | 'send_game';

export interface PuzzleItem {
  fen: string;
  solutionMoves: string[];
  /** outros primeiros lances aceitos */
  alt?: string[];
  hint?: string;
  explanation?: string;
}

export interface QuizQuestion {
  kind: 'choice' | 'open' | 'truefalse' | 'move';
  text: string;
  fen?: string;
  arrows?: Arrow[];
  circles?: Circle[];
  options?: string[];
  answer?: number;
  moves?: string[];
  explain?: string;
}

export interface LessonSection {
  title: string;
  text: string;
  fen?: string;
  flip?: boolean;
  arrows?: Arrow[];
  circles?: Circle[];
  video?: string;
  /** "Faça o lance": a seção só avança quando o aluno acha */
  tryMoves?: string[];
}

export interface ContentItem {
  id: string;
  type: ContentType | string;
  title: string;
  description: string;
  difficulty: number;
  category?: string;
  tags?: string[];
  xpReward: number;
  author?: string;
  data: any;
  createdAt?: string;
}

/** Trilha: sequência de atividades. Guardada na própria tabela de conteúdos. */
export interface PathDoc {
  id: string;
  title: string;
  description: string;
  items: string[];
  sequential: boolean;
}
export interface ClassDoc {
  id: string;
  title: string;
  studentIds: string[];
  color?: string;
}
export interface SchoolSettings {
  freeBot: boolean;
  freeTraining: boolean;
  maxFreeElo: number;
  /** dificuldade para comprar itens do boneco */
  shop: 'easy' | 'normal' | 'hard' | 'max';
  welcome?: string;
}

/* ------------------------------------------------------------------ */
/* Alunos, tarefas e partidas                                           */
/* ------------------------------------------------------------------ */
export type Category =
  | 'outfit' | 'shoes' | 'hair' | 'hat' | 'accessory' | 'neck' | 'item' | 'companion'
  | 'back' | 'aura' | 'stage';

export interface AvatarData {
  gender: 'm' | 'f';
  color: string;
  skin: number;
  eyes: number;
  hairColor: number;
  face: string;
  equipped: Partial<Record<Category, string>>;
  inventory: string[];
  coins: number;
  emotes: string[];
  stats?: Record<string, number>;
  /** ids de conquistas já comemoradas */
  seen?: string[];
}

export interface Student {
  id: string;
  name: string;
  password?: string;
  age?: number;
  level: string;
  kidsMode: boolean;
  avatar: AvatarData;
  rating: number;
  streak: number;
  maxStreak: number;
  xp: number;
  levelRank: number;
  rankName: string;
  lastActiveDate?: string;
  enrolledSince?: string;
  notes?: string;
  weaknesses: string[];
}

export interface PlyNote {
  text?: string;
  nag?: Nag;
  arrows?: Arrow[];
  circles?: Circle[];
}

export interface Submission {
  v: 2;
  due?: string;
  note?: string;
  pathId?: string;
  seq?: number;
  /** progresso parcial, para continuar em outro aparelho */
  progress?: any;
  /** comentários do aluno por lance (id do nó) */
  comments?: Record<string, PlyNote>;
  /** respostas do aluno */
  answers?: Record<string, any>;
  /** partida enviada pelo aluno */
  game?: GameDoc;
  /** detalhes do resultado (acertos, etc.) */
  detail?: any;
  needsReview?: boolean;
  feedback?: { text?: string; stars?: number; byId?: Record<string, string>; at: string };
  feedbackSeen?: boolean;
}

export interface Assignment {
  id: string;
  studentId: string;
  contentId: string;
  assignedAt?: string;
  completedAt?: string;
  status: 'pending' | 'completed';
  score?: number;
  attempts: number;
  timeSpentSeconds: number;
  firstTrySuccess?: boolean;
  sub: Submission;
}

export interface GameRecord {
  id: string;
  assignmentId?: string;
  studentId: string;
  contentId?: string;
  level?: string;
  playerColor: Side;
  result: 'win' | 'loss' | 'draw';
  reason?: string;
  startFen?: string;
  moves: string[];
  diagnostics?: any;
  durationSeconds?: number;
  finishedAt: string;
}

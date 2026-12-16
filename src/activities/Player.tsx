import { lazy, Suspense } from 'react';
import type { PlayProps } from './Shell';
import { PuzzlePlayer } from './Puzzle';
import { AnalysisPlayer, GamePlayer, GuessPlayer, SendGamePlayer } from './GameStudy';
import { LessonPlayer, QuizPlayer } from './Learn';
import { CapturePlayer, CoordsPlayer, MemoryPlayer, OpeningPlayer, PawnPlayer, VisionPlayer } from './Mini';

const BotPlayer = lazy(() => import('./BotMatch').then((m) => ({ default: m.BotPlayer })));
/** Escolhe a tela certa para cada tipo de atividade. */
export function Player(p: PlayProps) {
  switch (p.content.type) {
    case 'puzzle': return <PuzzlePlayer {...p} />;
    case 'game': return <GamePlayer {...p} />;
    case 'analysis': return <AnalysisPlayer {...p} />;
    case 'guess': return <GuessPlayer {...p} />;
    case 'send_game': return <SendGamePlayer {...p} />;
    case 'quiz': return <QuizPlayer {...p} />;
    case 'lesson': return <LessonPlayer {...p} />;
    case 'vision': return <VisionPlayer {...p} />;
    case 'piece_capture': return <CapturePlayer {...p} />;
    case 'pawn_battle': return <PawnPlayer {...p} />;
    case 'memory': return <MemoryPlayer {...p} />;
    case 'coords': return <CoordsPlayer {...p} />;
    case 'opening': return <OpeningPlayer {...p} />;
    case 'bot_match': return <Suspense fallback={null}><BotPlayer {...p} /></Suspense>;
    default: return <p className="p-10 text-center text-mute">Este tipo de atividade não é reconhecido.</p>;
  }
}

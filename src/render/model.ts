import type { GamePhase } from '../game/flow';
import type { RaceSession } from '../game/race';

export interface RenderModel {
  phase: GamePhase;
  session: RaceSession;
  countdown: number;
  visualTime: number;
  bestTime: number | null;
  newBest: boolean;
  muted: boolean;
  gateFlash: number;
  penaltyFlash: number;
  passedGateIndex: number | null;
  shakeX: number;
  shakeY: number;
}

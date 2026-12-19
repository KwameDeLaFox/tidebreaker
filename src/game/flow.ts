export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'finished';

export type FlowEvent = 'start' | 'ready' | 'pause' | 'restart' | 'finish';

export function transitionPhase(phase: GamePhase, event: FlowEvent): GamePhase {
  switch (phase) {
    case 'title':
      return event === 'start' ? 'countdown' : phase;
    case 'countdown':
      if (event === 'ready') return 'racing';
      if (event === 'restart' || event === 'pause') return 'countdown';
      return phase;
    case 'racing':
      if (event === 'pause') return 'paused';
      if (event === 'restart') return 'countdown';
      if (event === 'finish') return 'finished';
      return phase;
    case 'paused':
      if (event === 'pause') return 'racing';
      if (event === 'restart') return 'countdown';
      return phase;
    case 'finished':
      if (event === 'start' || event === 'restart') return 'countdown';
      return phase;
  }
}

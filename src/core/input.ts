import type { Controls } from '../game/player';

export type Action = 'throttle' | 'brake' | 'left' | 'right' | 'start' | 'pause' | 'restart' | 'mute';

const KEY_ACTIONS: Record<string, Action> = {
  KeyW: 'throttle',
  ArrowUp: 'throttle',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Enter: 'start',
  NumpadEnter: 'start',
  Space: 'start',
  KeyP: 'pause',
  Escape: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
};

export class Input {
  private down = new Set<string>();
  private pressed = new Set<Action>();
  private anyKeyHandler: (() => void) | null = null;

  attach(target: Window, onAnyKey?: () => void): void {
    this.anyKeyHandler = onAnyKey ?? null;

    target.addEventListener('keydown', (event) => {
      const action = KEY_ACTIONS[event.code];
      if (!action) return;
      event.preventDefault();
      this.down.add(event.code);
      if (!event.repeat) {
        this.pressed.add(action);
        this.anyKeyHandler?.();
      }
    });

    target.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });

    target.addEventListener('blur', () => {
      this.down.clear();
    });
  }

  isDown(action: Action): boolean {
    for (const code of this.down) {
      if (KEY_ACTIONS[code] === action) return true;
    }
    return false;
  }

  consume(action: Action): boolean {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  endTick(): void {
    this.pressed.clear();
  }

  controls(): Controls {
    return {
      throttle: this.isDown('throttle'),
      brake: this.isDown('brake'),
      left: this.isDown('left'),
      right: this.isDown('right'),
    };
  }
}

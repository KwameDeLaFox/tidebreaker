export const FIXED_DT = 1 / 60;

export interface LoopHandle {
  stop(): void;
}

export function startLoop(
  update: (dt: number) => void,
  render: (alpha: number) => void,
): LoopHandle {
  let last = performance.now();
  let accumulator = 0;
  let stopped = false;
  let raf = 0;

  const frame = (now: number) => {
    if (stopped) return;
    const elapsed = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    accumulator += elapsed;

    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 5) {
      update(FIXED_DT);
      accumulator -= FIXED_DT;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;

    render(accumulator / FIXED_DT);
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
    },
  };
}

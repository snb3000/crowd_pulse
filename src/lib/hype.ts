export const HYPE_WINDOW_MS = 10_000;
export const HYPE_REACTIONS_FOR_FULL = 10;

export function pushHypeSample(samples: number[], now = Date.now()): number {
  samples.push(now);
  return hypeLevel(samples, now);
}

export function hypeLevel(samples: number[], now = Date.now()): number {
  const recent = samples.filter((sample) => now - sample < HYPE_WINDOW_MS);
  samples.splice(0, samples.length, ...recent);
  return Math.min(1, recent.length / HYPE_REACTIONS_FOR_FULL);
}

// A tiny seeded PRNG (mulberry32) so AI shot noise and ice pebbling are reproducible
// from a ?seed= in the URL, which is also how the screenshots stay deterministic.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roughly bell-shaped noise in [-1, 1], for human-ish AI aiming error.
export function bellNoise(rng) {
  return (rng() + rng() + rng()) / 1.5 - 1;
}

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20261228;
}

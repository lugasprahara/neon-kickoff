// A tiny seeded random source (mulberry32): the same seed always deals the same match, which is
// what makes the screenshot scenes reproducible. Nothing in the game uses Math.random.

/** Create a generator from a 32-bit seed. Returns values in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max) from a generator made by createRandom. */
export function range(next, min, max) {
  return min + next() * (max - min);
}

/** A random integer in [min, max] from a generator made by createRandom. */
export function intRange(next, min, max) {
  return min + Math.floor(next() * (max - min + 1));
}

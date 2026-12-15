/**
 * save.js — which levels are open, which are finished, and each level's best
 * score (at the bottom of the file).
 *
 * The storage is handed in rather than reached for, so this file never touches
 * `localStorage` at import time and Node can test every failure: main.js passes
 * the real one, the suite passes fakes. Every read and write is in try/catch
 * and gives the defaults on any failure — a private-mode browser gets a
 * playable game with no memory, never an error. That is a hub rule.
 *
 * `unlocked` counts levels from the start that may be played, so 1 means only
 * the first. `finished` holds level ids, not indexes, so a level moved in the
 * list keeps its star.
 */
export const SAVE_KEY = 'pushkar-ball-save';

export function freshProgress() {
  return { unlocked: 1, finished: [] };
}

/** Progress from `storage`, cleaned against `levels`. Never throws. */
export function loadProgress(storage, levels) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return freshProgress();
    return clean(JSON.parse(raw), levels);
  } catch (_) {
    return freshProgress();
  }
}

/** Write `progress`. True if it was stored, false if storage refused. */
export function saveProgress(storage, progress) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(progress));
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Progress after winning the level at `index`: that level finished, and the
 * next one open. A new object — the one given is left alone. Never lowers
 * `unlocked`, so replaying level one does not lock level five again, and never
 * raises it past the last level.
 */
export function markWon(progress, index, levels) {
  const id = levels[index].id;
  return {
    unlocked: Math.min(levels.length, Math.max(progress.unlocked, index + 2)),
    finished: progress.finished.includes(id) ? [...progress.finished] : [...progress.finished, id],
  };
}

/**
 * Whatever was stored, made safe. A value typed in by hand or left by an older
 * version must not open a level that does not exist or crash the tiles.
 */
function clean(data, levels) {
  const n = levels.length;
  let unlocked = Number.isInteger(data?.unlocked) ? Math.min(n, Math.max(1, data.unlocked)) : 1;
  const ids = new Set(levels.map((l) => l.id));
  const finished = Array.isArray(data?.finished) ? [...new Set(data.finished.filter((id) => ids.has(id)))] : [];
  // Every finished level opens the one after it, as winning it did. This is
  // what lets a player who finished the last level before new ones were added
  // find the first new one open: their save says `unlocked` 15 from back when
  // 15 was all there was.
  for (const id of finished) {
    const i = levels.findIndex((l) => l.id === id);
    unlocked = Math.min(n, Math.max(unlocked, i + 2));
  }
  return { unlocked, finished };
}

// ---------------------------------------------------------------------------
// Best scores
// ---------------------------------------------------------------------------
// Each level's best score and the most stars it has earned, by level id. Kept
// under a key of its own rather than inside the progress above, so a save
// from before scoring existed loads exactly as it always did, and a broken
// best-score record can never cost anyone an unlocked level.

export const BEST_KEY = 'pushkar-ball-best';

/** Best scores from `storage`, cleaned against `levels`. Never throws. */
export function loadBest(storage, levels) {
  try {
    const raw = storage.getItem(BEST_KEY);
    if (!raw) return {};
    return cleanBest(JSON.parse(raw), levels);
  } catch (_) {
    return {};
  }
}

/** Write `best`. True if it was stored, false if storage refused. */
export function saveBest(storage, best) {
  try {
    storage.setItem(BEST_KEY, JSON.stringify(best));
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Best scores after a finish on level `id` with `result` ({ score, stars },
 * as flow.js makes it). The higher score and the most stars are each kept,
 * separately: a fast run and a careful run can each earn a star, and both
 * stay earned. A new object; the one given is left alone.
 */
export function recordBest(best, id, result) {
  if (!result) return { ...best };
  const old = best[id];
  return {
    ...best,
    [id]: {
      score: Math.max(old ? old.score : 0, result.score),
      stars: Math.max(old ? old.stars : 0, result.stars),
    },
  };
}

function cleanBest(data, levels) {
  const out = {};
  if (!data || typeof data !== 'object') return out;
  for (const l of levels) {
    const e = data[l.id];
    if (!e) continue;
    const score = Number.isInteger(e.score) && e.score > 0 ? e.score : 0;
    const stars = Number.isInteger(e.stars) ? Math.min(3, Math.max(0, e.stars)) : 0;
    if (score || stars) out[l.id] = { score, stars };
  }
  return out;
}

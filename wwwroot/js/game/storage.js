const KEY = 'lakeside-duck.best';

export function loadBest() {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
}

export function saveBest(score) {
  try { localStorage.setItem(KEY, String(score)); } catch { /* 隱私模式下忽略 */ }
}

// Best scores, kept in the visitor's own browser. Storage can be blocked, in
// which case a best score lasts until the page is reloaded.
export function loadBest(key) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(key, best) {
  try {
    localStorage.setItem(key, best);
  } catch {}
}

// One safe wrapper around localStorage. Hosts that show the page in a sandboxed iframe (opaque
// origin), private modes and full quotas throw on any access; every value is then kept in memory
// for this page view so favourites, feedback, progress and language keep working without persisting.
const memory = new Map();
let native;

function store() {
  if (native !== undefined) return native;
  try {
    const s = window.localStorage;
    s.getItem('__kpn_probe__');
    native = s;
  } catch {
    native = null;
  }
  return native;
}

export const storage = {
  get(key) {
    if (memory.has(key)) return memory.get(key);
    const s = store();
    if (!s) return null;
    try {
      return s.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    const s = store();
    try {
      if (!s) throw new Error('no storage');
      s.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value);
    }
  },
  remove(key) {
    memory.delete(key);
    const s = store();
    if (!s) {
      memory.set(key, null);
      return;
    }
    try {
      s.removeItem(key);
    } catch {
      memory.set(key, null);
    }
  },
  getJSON(key, fallback) {
    try {
      const v = JSON.parse(this.get(key));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, value) {
    this.set(key, JSON.stringify(value));
  },
  // False when nothing can persist beyond this page view.
  get persistent() {
    return !!store();
  },
};

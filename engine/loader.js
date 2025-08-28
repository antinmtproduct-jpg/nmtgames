// engine/loader.js
// Спільні утиліти + завантаження даних + інтеграція з MathJax
(function () {
  // Глобальний неймспейс
  if (!window.nmt) window.nmt = {};
  const nmt = window.nmt;

  // Прапорець: ми в /modes/ ?
  const inModes = location.pathname.indexOf("/modes/") !== -1;
  const ROOT = inModes ? ".." : ".";

  console.log("loader.js loaded ✓", { inModes, ROOT, path: location.pathname });

  async function fetchJSON(path) {
    const r = await fetch(path, { cache: "no-store" });
    if (!r.ok) throw new Error(`Fetch failed: ${path} (${r.status})`);
    return r.json();
  }

  // ---- Paths
  nmt.paths = {
    root: ROOT,
    manifest: `${ROOT}/data/index.json`,
  };

  // ---- Data API
  nmt.fetchManifest = async function (url) {
    return fetchJSON(url || nmt.paths.manifest);
  };

  nmt.loadTask = async function (relativePath) {
    return fetchJSON(`${ROOT}/${relativePath}`);
  };

  nmt.loadAllTasks = async function (manifest) {
    const out = [];
    for (const p of manifest.files) {
      out.push(await nmt.loadTask(p));
    }
    return out;
  };

  // ---- Utils
  nmt.shuffle = function (arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  nmt.pickVariantKey = function (task, wants) {
    const v = (task && task.variants) || {};
    return wants.find((k) => v[k]) || null;
  };

  nmt.filterByVariant = function (tasks, key) {
    return tasks.filter((t) => t.variants && t.variants[key]);
  };

  nmt.html = (strings, ...vals) =>
    strings.map((s, i) => s + (vals[i] ?? "")).join("");

  // ---- MathJax
  nmt.typesetMath = function (root) {
    if (window.MathJax && typeof MathJax.typesetPromise === "function") {
      return MathJax.typesetPromise(root ? [root] : undefined).catch(() => {});
    }
    return Promise.resolve();
  };

  nmt.typesetOnMutation = function (root) {
    if (!root || !("MutationObserver" in window)) return null;
    let t = null;
    const obs = new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => nmt.typesetMath(root), 30);
    });
    obs.observe(root, { childList: true, subtree: true });
    nmt.typesetMath(root);
    return obs;
  };
})();

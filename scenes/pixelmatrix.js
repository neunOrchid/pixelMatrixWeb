const PHASES = ["PACK", "DUPLEX", "COMMIT"];

export function createMatrixStage(trackEl, gridEl, metaEl) {
  const total = 24;
  const cells = Array.from({ length: total }, () => {
    const div = document.createElement("div");
    div.className = "cell";
    gridEl.appendChild(div);
    return div;
  });

  let lastPhase = "";

  function renderProgress(p) {
    const clamped = Math.max(0, Math.min(1, p));
    let phase = "hero";
    if (clamped >= 0.42) phase = "logic";
    else if (clamped >= 0.22) phase = "dark";

    if (phase !== lastPhase) {
      document.body.dataset.phase = phase;
      lastPhase = phase;
    }

    const logicP = clamped <= 0.42 ? 0 : (clamped - 0.42) / 0.58;
    const stepIdx = Math.min(2, Math.floor(logicP * 3));
    const litCount = Math.round(logicP * total);

    cells.forEach((cell, i) => cell.classList.toggle("on", i < litCount));
    metaEl.textContent = `p=${clamped.toFixed(2)} | ${PHASES[stepIdx]} | bits=${Math.min(12, 9 + stepIdx)}`;
  }

  function onScroll() {
    const rect = trackEl.getBoundingClientRect();
    const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    const p = (-rect.top) / scrollable;
    renderProgress(p);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  window.__neunDebug = { setProgress: renderProgress };
  return () => window.removeEventListener("scroll", onScroll);
}
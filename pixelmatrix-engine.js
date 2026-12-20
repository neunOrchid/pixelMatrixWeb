(() => {
  const urlMode = new URLSearchParams(location.search).get("mode") === "image" ? "image" : "text";

  // 约定好的 DOM 挂载点（只要 HTML 里保留这些 id，随便你把它们挪到哪）
  const el = {
    srcWrap: document.getElementById("srcWrap"),
    vramWrap: document.getElementById("vramWrap"),
    srcCanvas: document.getElementById("pmSrcCanvas"),
    vramCanvas: document.getElementById("pmVramCanvas"),
    heading: document.getElementById("pmHeading"),
    meta: document.getElementById("pmMeta"),
    srcTitle: document.getElementById("pmSrcTitle"),
    modeTag: document.getElementById("pmModeTag"),
    cursor: document.getElementById("pmCursor"),
    regFloat: document.getElementById("regFloat"),
    regSeq: document.getElementById("regSeq"),
    regCode: document.getElementById("regCode"),
    regMask: document.getElementById("regMask"),
    maskR: document.getElementById("maskR"),
    maskG: document.getElementById("maskG"),
    maskB: document.getElementById("maskB"),
    txTrack: document.getElementById("txTrack"),
    ackTrack: document.getElementById("ackTrack"),
    speedSlider: document.getElementById("speedSlider"),
    speedVal: document.getElementById("speedVal")
  };

  if (!el.srcCanvas || !el.vramCanvas) return;

  const srcCtx = el.srcCanvas.getContext("2d");
  const vramCtx = el.vramCanvas.getContext("2d");

  if (urlMode === "image") {
    el.srcWrap?.classList.add("is-image");
    el.vramWrap?.classList.add("is-image");
  }

  if (el.heading) {
    el.heading.textContent = urlMode === "image"
      ? "// PIXELMATRIX v2.3 · IMAGE FILL (126)"
      : "// PIXELMATRIX v2.3 · TEXT SCROLL (127)";
  }

  const q1to20 = (lv) => Math.round((lv - 1) * 255 / 19);
  const cssRgb = (c) => `rgb(${q1to20(c.r)}, ${q1to20(c.g)}, ${q1to20(c.b)})`;
  const fmt3 = (n) => String(n).padStart(3, "0");
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  function hslTo20(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r1 = 0, g1 = 0, b1 = 0;
    if (h < 60) { r1 = c; g1 = x; }
    else if (h < 120) { r1 = x; g1 = c; }
    else if (h < 180) { g1 = c; b1 = x; }
    else if (h < 240) { g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return {
      r: Math.round((r1 + m) * 19) + 1,
      g: Math.round((g1 + m) * 19) + 1,
      b: Math.round((b1 + m) * 19) + 1
    };
  }

  function codeColor(code) {
    if (code >= 1 && code <= 20) return "#ef4444";
    if (code >= 21 && code <= 40) return "#22c55e";
    if (code >= 41 && code <= 60) return "#38bdf8";
    if (code >= 61 && code <= 80) return "#e4e4e7";
    if (code >= 81 && code <= 85) return "#c084fc";
    if (code === 127) return "#facc15";
    return "#38bdf8";
  }

  function getSpeedParams() {
    const v = el.speedSlider ? Number(el.speedSlider.value) : 90;
    const t = (v - 1) / 99;
    const pps = 1.8 * Math.pow(135, t);
    const pulseDurMs = Math.round(320 - t * 170);
    if (el.speedVal) {
      if (v >= 85) el.speedVal.textContent = "ULTRA";
      else if (v >= 55) el.speedVal.textContent = "FAST";
      else if (v >= 25) el.speedVal.textContent = "MID";
      else el.speedVal.textContent = "SLOW";
    }
    return { pps, pulseDurMs };
  }

  el.speedSlider?.addEventListener("input", getSpeedParams);
  getSpeedParams();

  const activePulses = [];
  const MAX_VISUAL_PULSES = 10;

  function spawnPulse(type, color, durMs) {
    const track = type === "tx" ? el.txTrack : el.ackTrack;
    if (!track || activePulses.length >= MAX_VISUAL_PULSES * 2) return;
    const pEl = document.createElement("div");
    pEl.className = "pm-pulse";
    if (type === "tx") {
      pEl.style.background = `linear-gradient(90deg, transparent, ${color})`;
      pEl.style.boxShadow = `0 0 10px ${color}`;
    } else {
      pEl.style.background = "linear-gradient(270deg, transparent, #4ade80)";
      pEl.style.boxShadow = "0 0 10px #4ade80";
    }
    track.appendChild(pEl);
    activePulses.push({ type, el: pEl, t: 0, dur: durMs });
  }

  function updatePulses(dt) {
    const trackW = el.txTrack ? el.txTrack.clientWidth : 200;
    const maxX = Math.max(0, trackW - 28);
    for (let i = activePulses.length - 1; i >= 0; i--) {
      const p = activePulses[i];
      p.t += dt / p.dur;
      if (p.t >= 1) {
        p.el.remove();
        activePulses.splice(i, 1);
        continue;
      }
      const e = easeInOutSine(p.t);
      const x = p.type === "tx" ? e * maxX : (1 - e) * maxX;
      p.el.style.transform = `translate3d(${x}px, -50%, 0)`;
      p.el.style.opacity = `${Math.sin(p.t * Math.PI)}`;
    }
  }

  const FALLBACK = {
    textPresets: [
      { name: "PIXELMATRIX · INTRO", sw: 48, sh: 16, mode: 127, type: "text", text: "pixelMatrix · VRChat OSC Duplex Display · 8,000 Colors · " }
    ],
    imagePresets: [
      { name: "NEON PRISM", sw: 12, sh: 10, mode: 126, type: "image", pattern: "prism" },
      { name: "PIXEL HEART", sw: 12, sh: 10, mode: 126, type: "image", pattern: "heart" }
    ]
  };

  let presets = urlMode === "image" ? FALLBACK.imagePresets : FALLBACK.textPresets;
  let presetIdx = 0;

  let sw = urlMode === "image" ? 12 : 48;
  let sh = urlMode === "image" ? 10 : 16;
  let writeMode = urlMode === "image" ? 126 : 127;
  let vramStrip = [];
  let cursor = 0;
  let dirtyMask = { r: false, g: false, b: false };
  let txPendingMask = { r: false, g: false, b: false };
  let sourceMatrix = [];
  let sourceWidth = 0;
  let fedColumnsCount = 0;
  let lastFedColIndex = 0;
  let packetQueue = [];
  let txSeq = 0;

  let phase = "FADE_IN"; // FADE_IN | RUN | HOLD | FADE_OUT
  let phaseTimer = 0;
  let fadeAlpha = 0;
  const FADE_DUR_MS = 420;

  let pktAcc = 0;
  let lastPulseTime = 0;
  let lastTime = performance.now();

  function initVram() {
    vramStrip = Array.from({ length: sw * sh }, () => ({ r: 1, g: 1, b: 1 }));
    cursor = 0;
    dirtyMask = { r: false, g: false, b: false };
    txPendingMask = { r: false, g: false, b: false };
    packetQueue = [];
    fedColumnsCount = 0;
    lastFedColIndex = (writeMode === 127) ? 0 : (sw - 1);
  }

  function buildSource(preset) {
    sw = preset.sw || (urlMode === "image" ? 12 : 48);
    sh = preset.sh || (urlMode === "image" ? 10 : 16);
    writeMode = urlMode === "image" ? 126 : 127;

    if (writeMode === 127) {
      const SS = 4;
      const hiH = sh * SS;
      const fontSize = Math.max(8, Math.round((sh - 1) * SS * 0.88));
      const mc = document.createElement("canvas");
      const mctx = mc.getContext("2d");
      mctx.font = `700 ${fontSize}px Consolas, "Microsoft YaHei", sans-serif`;
      const textW = mctx.measureText(preset.text || "pixelMatrix").width;
      const contentCols = Math.max(1, Math.ceil(textW / SS));
      sourceWidth = contentCols + sw;

      const hc = document.createElement("canvas");
      hc.width = sourceWidth * SS;
      hc.height = hiH;
      const hctx = hc.getContext("2d");
      hctx.fillStyle = "#000";
      hctx.fillRect(0, 0, hc.width, hiH);
      hctx.fillStyle = "#fff";
      hctx.font = `700 ${fontSize}px Consolas, "Microsoft YaHei", sans-serif`;
      hctx.textBaseline = "middle";
      hctx.fillText(preset.text || "pixelMatrix", 0, hiH / 2 + SS * 0.15);

      const data = hctx.getImageData(0, 0, hc.width, hiH).data;
      sourceMatrix = new Array(sourceWidth);
      for (let x = 0; x < sourceWidth; x++) {
        const col = new Array(sh);
        const tx = x / Math.max(1, contentCols);
        for (let y = 0; y < sh; y++) {
          let sum = 0;
          for (let sy = 0; sy < SS; sy++) {
            for (let sx = 0; sx < SS; sx++) {
              sum += data[((y * SS + sy) * hc.width + (x * SS + sx)) * 4] / 255;
            }
          }
          const alpha = Math.pow(sum / (SS * SS), 0.85);
          const hue = 250 - tx * 70 + (y / sh) * 28;
          const fg = hslTo20((hue + 360) % 360, 0.88, 0.64);
          col[y] = {
            r: Math.round(1 + (fg.r - 1) * alpha),
            g: Math.round(1 + (fg.g - 1) * alpha),
            b: Math.round(1 + (fg.b - 1) * alpha)
          };
        }
        sourceMatrix[x] = col;
      }
    } else {
      sourceWidth = sw;
      const cx = (sw - 1) / 2;
      const cy = (sh - 1) / 2;
      sourceMatrix = Array.from({ length: sw }, (_, x) =>
        Array.from({ length: sh }, (_, y) => {
          if (preset.pattern === "heart") {
            const nx = (x - cx) / (sw * 0.42);
            const ny = -(y - cy) / (sh * 0.46) + 0.1;
            const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
            if (eq > 0) return { r: 1, g: 1, b: 1 };
            return hslTo20(338 + (y / sh) * 24, 0.9, 0.58);
          }
          if (preset.pattern === "wave") {
            const w = Math.sin((x / sw) * Math.PI * 2) * (sh * 0.28) + cy;
            const d = Math.abs(y - w);
            if (d > 2.1) return { r: 1, g: 1, b: 1 };
            return hslTo20(190 + (x / sw) * 110, 0.92, 0.56);
          }
          const dist = Math.abs(x - cx) / (sw * 0.5) + Math.abs(y - cy) / (sh * 0.5);
          if (dist > 1.02) return { r: 1, g: 1, b: 1 };
          return hslTo20((210 + dist * 130 + x * 6) % 360, 0.92, 0.58);
        })
      );
    }

    initVram();
    phase = "FADE_IN";
    phaseTimer = 0;
    fadeAlpha = 0;
    if (el.meta) el.meta.textContent = `${preset.name || "PRESET"} · ${sw}×${sh} · MODE ${writeMode}`;
    if (el.srcTitle) el.srcTitle.textContent = writeMode === 127 ? "SOURCE (左→右喂入 c=0)" : "SOURCE (静态目标图像)";
    if (el.modeTag) el.modeTag.textContent = writeMode === 127 ? "127 SCROLL" : "126 RASTER";
  }

  function enqueueNextColumn() {
    if (fedColumnsCount >= sourceWidth) return false;
    let colIdx = 0, targetC = 0;

    if (writeMode === 127) {
      colIdx = fedColumnsCount;
      targetC = 0;
      packetQueue.push({ code: 127 });
      txPendingMask = { r: false, g: false, b: false };
    } else {
      targetC = fedColumnsCount % sw;
      colIdx = (sw - 1) - targetC;
      if (targetC === 0 && fedColumnsCount === 0) {
        packetQueue.push({ code: 126 });
        txPendingMask = { r: false, g: false, b: false };
      }
    }

    lastFedColIndex = colIdx;
    fedColumnsCount++;

    const dstCol = sourceMatrix[colIdx];
    const baseCol = (writeMode === 127)
      ? Array.from({ length: sh }, () => ({ r: 1, g: 1, b: 1 }))
      : Array.from({ length: sh }, (_, r) => ({ ...vramStrip[targetC * sh + r] }));

    const steps = [[10, 85], [5, 84], [3, 83], [2, 82], [1, 81]];
    const hasPending = () => txPendingMask.r || txPendingMask.g || txPendingMask.b;

    let r = 0;
    while (r < sh) {
      let skip = 0;
      while (r + skip < sh) {
        const d = dstCol[r + skip], b = baseCol[r + skip];
        if (d.r === b.r && d.g === b.g && d.b === b.b) skip++;
        else break;
      }
      if (skip > 0) {
        if (writeMode === 127 && r + skip === sh) break;
        let rem = skip;
        for (const [st, code] of steps) {
          while (rem >= st) {
            packetQueue.push({ code });
            txPendingMask = { r: false, g: false, b: false };
            rem -= st;
          }
        }
        r += skip;
        continue;
      }

      const d = dstCol[r], b = baseCol[r];
      if (d.r === d.g && d.g === d.b) {
        packetQueue.push({ code: 60 + d.r });
        txPendingMask = { r: false, g: false, b: false };
        r++;
      } else {
        const chs = [];
        if (d.r !== b.r) chs.push({ k: "r", code: d.r });
        if (d.g !== b.g) chs.push({ k: "g", code: 20 + d.g });
        if (d.b !== b.b) chs.push({ k: "b", code: 40 + d.b });

        if (hasPending()) {
          const ci = chs.findIndex(c => txPendingMask[c.k]);
          if (ci > 0) {
            const [hit] = chs.splice(ci, 1);
            chs.unshift(hit);
          } else if (ci === -1) {
            if (txPendingMask.r) chs.unshift({ k: "r", code: d.r });
            else if (txPendingMask.g) chs.unshift({ k: "g", code: 20 + d.g });
            else if (txPendingMask.b) chs.unshift({ k: "b", code: 40 + d.b });
          }
        }

        const newMask = { r: false, g: false, b: false };
        for (const c of chs) {
          packetQueue.push({ code: c.code });
          newMask[c.k] = true;
        }
        txPendingMask = newMask;
        r++;
      }
    }
    return true;
  }

  function applyRxCode(code) {
    const total = sw * sh;
    const adv = (n) => { cursor = ((cursor + n) % total + total) % total; };
    const settle = () => {
      if (dirtyMask.r || dirtyMask.g || dirtyMask.b) {
        adv(1);
        dirtyMask = { r: false, g: false, b: false };
      }
    };

    if (code === 0) initVram();
    else if (code >= 1 && code <= 20) {
      if (dirtyMask.r) { adv(1); dirtyMask = { r: false, g: false, b: false }; }
      vramStrip[cursor].r = code;
      dirtyMask.r = true;
    } else if (code >= 21 && code <= 40) {
      if (dirtyMask.g) { adv(1); dirtyMask = { r: false, g: false, b: false }; }
      vramStrip[cursor].g = code - 20;
      dirtyMask.g = true;
    } else if (code >= 41 && code <= 60) {
      if (dirtyMask.b) { adv(1); dirtyMask = { r: false, g: false, b: false }; }
      vramStrip[cursor].b = code - 40;
      dirtyMask.b = true;
    } else if (code >= 61 && code <= 80) {
      settle();
      const g = code - 60;
      vramStrip[cursor] = { r: g, g, b: g };
      adv(1);
    } else if (code >= 81 && code <= 85) {
      settle();
      adv({ 81: 1, 82: 2, 83: 3, 84: 5, 85: 10 }[code]);
    } else if (code === 126) {
      settle();
    } else if (code === 127) {
      settle();
      for (let c = sw - 1; c >= 1; c--) {
        for (let r = 0; r < sh; r++) {
          vramStrip[c * sh + r] = { ...vramStrip[(c - 1) * sh + r] };
        }
      }
      for (let r = 0; r < sh; r++) vramStrip[r] = { r: 1, g: 1, b: 1 };
      cursor = 0;
      dirtyMask = { r: false, g: false, b: false };
    }
  }

  function drawDotPixel(ctx, x, y, size, cellObj) {
    const isOff = cellObj.r === 1 && cellObj.g === 1 && cellObj.b === 1;
    const radius = Math.max(1, size * 0.42);
    ctx.fillStyle = isOff ? "rgba(255,255,255,0.045)" : cssRgb(cellObj);
    ctx.beginPath();
    ctx.arc(x + size * 0.5, y + size * 0.5, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    const sRect = el.srcCanvas.getBoundingClientRect();
    const sW = Math.max(200, Math.round(sRect.width || 400));
    const sH = Math.max(100, Math.round(sRect.height || 134));
    el.srcCanvas.width = sW;
    el.srcCanvas.height = sH;
    srcCtx.clearRect(0, 0, sW, sH);

    const alpha = easeInOutSine(Math.max(0, Math.min(1, fadeAlpha)));
    srcCtx.globalAlpha = alpha;
    if (el.meta) el.meta.style.opacity = `${0.2 + 0.8 * alpha}`;

    const viewCols = Math.min(sourceWidth, sw);
    const startX = writeMode === 127 ? Math.max(0, lastFedColIndex - sw + 1) : 0;
    const sc = Math.min(sW / viewCols, sH / sh);
    const ox = (sW - viewCols * sc) / 2;
    const oy = (sH - sh * sc) / 2;

    for (let vx = 0; vx < viewCols; vx++) {
      const sx = startX + vx;
      if (sx >= sourceWidth) break;
      for (let y = 0; y < sh; y++) {
        drawDotPixel(srcCtx, ox + vx * sc, oy + y * sc, sc, sourceMatrix[sx][y]);
      }
      if (sx === lastFedColIndex) {
        srcCtx.strokeStyle = "rgba(249, 115, 22, 0.85)";
        srcCtx.lineWidth = 1;
        srcCtx.strokeRect(ox + vx * sc + 0.5, oy + 0.5, sc - 1, sh * sc - 1);
      }
    }
    srcCtx.globalAlpha = 1;

    const vRect = el.vramCanvas.getBoundingClientRect();
    const vW = Math.max(200, Math.round(vRect.width || 400));
    const vH = Math.max(100, Math.round(vRect.height || 134));
    el.vramCanvas.width = vW;
    el.vramCanvas.height = vH;
    vramCtx.clearRect(0, 0, vW, vH);

    vramCtx.globalAlpha = alpha;
    const vc = Math.min(vW / sw, vH / sh);
    const vx0 = (vW - sw * vc) / 2;
    const vy0 = (vH - sh * vc) / 2;

    for (let c = 0; c < sw; c++) {
      const screenX = (sw - 1) - c;
      for (let r = 0; r < sh; r++) {
        drawDotPixel(vramCtx, vx0 + screenX * vc, vy0 + r * vc, vc, vramStrip[c * sh + r]);
      }
    }

    const curC = Math.floor(cursor / sh);
    const curR = cursor % sh;
    const curSX = (sw - 1) - curC;
    vramCtx.strokeStyle = "#facc15";
    vramCtx.lineWidth = 1.5;
    vramCtx.strokeRect(vx0 + curSX * vc + 0.5, vy0 + curR * vc + 0.5, vc - 1, vc - 1);

    vramCtx.fillStyle = "#4ade80";
    vramCtx.fillRect(vx0 + sw * vc - 4, vy0, 4, 4);
    vramCtx.globalAlpha = 1;

    if (el.cursor) el.cursor.textContent = `Idx=${cursor} (c=${curC},r=${curR})`;
    if (el.regMask) el.regMask.textContent = `(${+dirtyMask.r}, ${+dirtyMask.g}, ${+dirtyMask.b})`;
    if (el.maskR) el.maskR.className = "pm-mask-pill" + (dirtyMask.r ? " on-r" : "");
    if (el.maskG) el.maskG.className = "pm-mask-pill" + (dirtyMask.g ? " on-g" : "");
    if (el.maskB) el.maskB.className = "pm-mask-pill" + (dirtyMask.b ? " on-b" : "");
  }

  function tick(now) {
    const dt = Math.min(64, now - lastTime);
    lastTime = now;

    const { pps, pulseDurMs } = getSpeedParams();

    if (phase === "FADE_IN") {
      phaseTimer += dt;
      fadeAlpha = Math.min(1, phaseTimer / FADE_DUR_MS);
      if (phaseTimer >= FADE_DUR_MS) {
        fadeAlpha = 1;
        phase = "RUN";
      }
    } else if (phase === "RUN") {
      pktAcc += (dt / 1000) * pps;
      const maxStepsPerFrame = 12;
      let steps = 0;
      let lastPkt = null;

      while (pktAcc >= 1 && steps < maxStepsPerFrame) {
        if (packetQueue.length === 0) {
          if (!enqueueNextColumn()) {
            phase = "HOLD";
            phaseTimer = 1400;
            break;
          }
        }
        const pkt = packetQueue.shift();
        if (!pkt) break;
        txSeq++;
        applyRxCode(pkt.code);
        lastPkt = pkt;
        pktAcc -= 1;
        steps++;
      }

      if (lastPkt) {
        const pol = (txSeq % 2 === 1) ? 1 : -1;
        const busFloat = pol * (lastPkt.code / 127.0);
        if (el.regFloat) el.regFloat.textContent = `${busFloat >= 0 ? "+" : ""}${busFloat.toFixed(4)}f`;
        if (el.regSeq) el.regSeq.textContent = `#${txSeq} (${pol > 0 ? "+" : "-"})`;
        if (el.regCode) {
          el.regCode.textContent = fmt3(lastPkt.code);
          el.regCode.style.color = codeColor(lastPkt.code);
        }

        if (now - lastPulseTime >= Math.max(48, pulseDurMs * 0.34)) {
          lastPulseTime = now;
          spawnPulse("tx", codeColor(lastPkt.code), pulseDurMs);
          setTimeout(() => spawnPulse("ack", "#4ade80", Math.round(pulseDurMs * 0.85)), Math.round(pulseDurMs * 0.45));
        }
      }
    } else if (phase === "HOLD") {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        phase = "FADE_OUT";
        phaseTimer = 0;
      }
    } else if (phase === "FADE_OUT") {
      phaseTimer += dt;
      fadeAlpha = Math.max(0, 1 - phaseTimer / FADE_DUR_MS);
      if (phaseTimer >= FADE_DUR_MS) {
        presetIdx = (presetIdx + 1) % presets.length;
        buildSource(presets[presetIdx]);
      }
    }

    updatePulses(dt);
    render();
    requestAnimationFrame(tick);
  }

  async function init() {
    try {
      const res = await fetch(`./pixelmatrix-presets.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const list = urlMode === "image" ? json.imagePresets : json.textPresets;
        if (Array.isArray(list) && list.length) presets = list;
      }
    } catch (_) {}
    buildSource(presets[0]);
    requestAnimationFrame(tick);
  }

  init();
})();
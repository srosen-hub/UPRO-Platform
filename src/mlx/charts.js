/* ---------- ML Intelligence Explorer · visualization components ---------- */
const MLViz = (() => {
  const { PER, DAYS, N } = MLData, KW = MLStats.KW;
  const hexRgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  /* run fn(t) from 0 to 1; returns a function that stops it and jumps to the end */
  function animate(ms, fn, done) {
    let raf = 0, over = false, t0 = 0;
    const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); fn(1); if (done) done(); };
    if (reduced() || document.hidden) { end(); return end; }
    const step = (now) => { if (over) return; if (!t0) t0 = now; const t = (now - t0) / ms; if (t >= 1) return end(); fn(Math.max(0, t)); raf = requestAnimationFrame(step); };
    fn(0); raf = requestAnimationFrame(step);
    return end;
  }

  /* Color transformation, documented in the specification drawer.
     Position = (kW / top) ^ 0.5, clamped at the top: 12 kW for the meter, see TOP for appliances. */
  const VMAX = 12, GAMMA = 0.5;
  /* top of the scale for each appliance, so small loads such as lighting are visible */
  const TOP = { ao: 1, ref: 0.6, light: 1, pool: 3, other: 4, wh: 6, cool: 6, solar: 8, heat: 10, ev: 10 }, maxOf = (id) => TOP[id] || VMAX;
  const BASE = "#f0f2f6", RAMP = [BASE, "#fff0a8", "#ffd24a", "#ff9a2e", "#f4512c", "#c4166b", "#5b1187"], EXPORT = [BASE, "#cfe4fb", "#8dc0f5", "#3f8fe6", "#1b5cb8", "#0d2f70"];
  const MISSING = "#b4bcc8", INK = "#0a0f16", GRAY = "#6b7480";
  const hexOf = (a) => "#" + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const blend = (a, b, w) => { const x = hexRgb(a), y = hexRgb(b); return hexOf(x.map((v, i) => v + (y[i] - v) * w)); };
  const deep = (c, w) => hexOf(hexRgb(c).map(v => 255 * Math.pow(v / 255, 1 + (1 - w) * 2.4) * w)); // darker and more saturated, same hue
  const lum = (c) => { const l = hexRgb(c).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
  /* an appliance color dark enough to draw as a thin line on white (3:1); the fill color itself is never changed */
  const lines = {}, lineOf = (c) => { if (!lines[c]) { let w = 1, x = c; while (1.05 / (lum(x) + 0.05) < 3 && w > 0.3) x = deep(c, w -= 0.02); lines[c] = x; } return lines[c]; };
  const appRamp = (c) => [BASE, blend(BASE, c, 0.45), blend(BASE, c, 0.85), c, deep(c, 0.88), deep(c, 0.72), deep(c, 0.48)];
  const LN = 1024, luts = {};
  function lut(stops) {
    const k = stops.join(); if (luts[k]) return luts[k];
    const out = new Uint32Array(LN), S = stops.map(hexRgb);
    for (let i = 0; i < LN; i++) { const x = i / (LN - 1) * (S.length - 1), j = Math.min(S.length - 2, Math.floor(x)), f = x - j, c = S[j].map((v, q) => Math.round(v + (S[j + 1][q] - v) * f)); out[i] = 0xff000000 | c[2] << 16 | c[1] << 8 | c[0]; }
    return luts[k] = out;
  }
  const pos = (kw, top = VMAX) => Math.pow(clamp(Math.abs(kw) / top, 0, 1), GAMMA);
  const packed = (h) => { const c = hexRgb(h); return (0xff000000 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; };
  /* color functions: interval index -> packed RGBA */
  const missP = packed(MISSING), ix = (kw, top) => (pos(kw, top) * (LN - 1)) | 0;
  const shadeOne = (D, a, stops, top) => { const L = lut(stops), X = lut(EXPORT); return (i) => D.missing[i] ? missP : a[i] >= 0 ? L[ix(a[i] * KW, top)] : X[ix(a[i] * KW)]; };
  function shader(D, id) {
    if (id === "net" || id === "gross") return shadeOne(D, MLStats.at(D, id), RAMP);
    return shadeOne(D, MLStats.at(D, id), appRamp(MLData.app(id).color), maxOf(id));
  }
  const css = (u) => `rgb(${u & 255},${u >> 8 & 255},${u >> 16 & 255})`;
  /* paint day rows × 96 columns straight to device pixels: no gaps, no interpolation */
  function paint(cv, w, h, shade, i0 = 0, rows = DAYS, cols = PER) {
    const dpr = Math.max(1, window.devicePixelRatio || 1), W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    cv.width = W; cv.height = H; cv.style.width = w + "px"; cv.style.height = h + "px";
    const g = cv.getContext("2d"), img = g.createImageData(W, H), px = new Uint32Array(img.data.buffer), cx = new Uint16Array(W);
    for (let x = 0; x < W; x++) cx[x] = Math.floor(x * cols / W);
    let last = -1, start = 0;
    for (let y = 0; y < H; y++) {
      const r = Math.floor(y * rows / H), o = y * W;
      if (r === last) { px.copyWithin(o, start, start + W); continue; }
      last = r; start = o; const b = i0 + r * PER; let pc = -1, col = 0;
      for (let x = 0; x < W; x++) { if (cx[x] !== pc) { pc = cx[x]; const i = b + pc; col = i < N ? shade(i) : 0; } px[o + x] = col; }
    }
    g.putImageData(img, 0, 0);
  }
  const clock = (h) => { const x = ((h % 24) + 24) % 24; return `${x % 12 || 12} ${x < 12 ? "AM" : "PM"}`; };
  const G = (tag, a, p) => svgEl(tag, a, p);
  const T = (p, x, y, s, c = "", anchor = "start") => { const t = G("text", { x, y, class: "t " + c, "text-anchor": anchor }, p); t.textContent = s; return t; };

  /* ---- AnnualHeatmap: time of day × 365 days ---- */
  function AnnualHeatmap(host, o) {
    host.innerHTML = "";
    const box = host.getBoundingClientRect(), W = Math.floor(box.width), Hh = Math.floor(box.height), big = !o.compact, k = o.k || 1;
    const M = big ? { l: 64 * k, r: 10, t: 6, b: 46 * k } : { l: 34 * k, r: 8, t: 2, b: 24 * k };
    const w = Math.max(40, W - M.l - M.r), h = Math.max(80, Hh - M.t - M.b);
    const cv = el("canvas", { class: "hm-cv", role: "img", "aria-label": o.label || "Annual energy consumption heatmap, 365 days by 96 intervals" });
    cv.style.left = M.l + "px"; cv.style.top = M.t + "px"; host.append(cv);
    paint(cv, w, h, o.shade);
    const s = svgEl("svg", { width: W, height: Hh, class: "ov" }, host), rowY = (d) => M.t + d / DAYS * h, rowH = h / DAYS;
    const cid = "hc" + Math.random().toString(36).slice(2, 8), clip = G("clipPath", { id: cid }, s), inside = `url(#${cid})`; // keeps lines inside the rounded corners
    G("rect", { x: M.l, y: M.t, width: w, height: h, rx: big ? 4 : 3 }, clip);
    const seps = G("g", { "clip-path": inside }, s);
    MON.forEach((m, i) => {
      const a = MLData.doy(i + 1, 1), b = i < 11 ? MLData.doy(i + 2, 1) : DAYS;
      if (i) G("line", { x1: M.l, x2: M.l + w, y1: rowY(a), y2: rowY(a), class: "sep" }, seps);
      T(s, M.l - 9, rowY((a + b) / 2) + 4, m, big ? "axl" : "axs", "end");
    });
    const tk = big ? (w > 560 * k ? [0, 3, 6, 9, 12, 15, 18, 21, 24] : [0, 6, 12, 18, 24]) : [6, 18];
    if (big) { T(s, M.l + w / 2, M.t + h + 39 * k, "Hour of day", "axt", "middle"); const x = 16 * k, y = M.t + h / 2, t = T(s, x, y, "Month", "axt", "middle"); t.setAttribute("transform", `rotate(-90 ${x} ${y})`); }
    tk.forEach(t => { const x = M.l + t / 24 * w; G("line", { x1: x, x2: x, y1: M.t + h, y2: M.t + h + 4, class: "tick" }, s); T(s, x, M.t + h + 18 * k, clock(t), big ? "axl" : "axs", t === 0 ? "start" : t === 24 ? "end" : "middle"); });
    const marks = G("g", {}, s), dimG = G("g", { "clip-path": inside }, s), selG = G("g", {}, s), hovG = G("g", { opacity: 0, class: "hov" }, s);
    G("rect", { x: M.l - 1, width: w + 2, height: Math.max(3, rowH + 2), class: "hov-row" }, hovG);
    const cell = G("rect", { width: Math.max(4, w / PER + 2), height: Math.max(4, rowH + 3), class: "hov-cell" }, hovG);
    let sel = null;
    const api = {
      rect: { x: M.l, y: M.t, w, h }, cv, host,
      rowRect: (d) => ({ x: M.l, y: rowY(d), w, h: rowH }),
      select(d) {
        sel = d; selG.innerHTML = dimG.innerHTML = ""; if (d == null) return;
        const y = rowY(d) + rowH / 2;
        if (o.compact) { G("rect", { x: M.l, y: M.t, width: w, height: Math.max(0, y - M.t - 3), class: "dim" }, dimG); G("rect", { x: M.l, y: y + 3, width: w, height: Math.max(0, M.t + h - y - 3), class: "dim" }, dimG); }
        ["sel-o", "sel-l"].forEach(c => G("rect", { x: M.l - 3, y: y - 3.5, width: w + 6, height: 7, rx: 2, class: c }, selG));
      },
      hover(i) { // synchronized hover from a sibling heatmap
        if (i == null) { hovG.setAttribute("opacity", 0); return; }
        const d = Math.floor(i / PER), q = i % PER; hovG.setAttribute("opacity", 1);
        hovG.firstChild.setAttribute("y", rowY(d) - 1); cell.setAttribute("x", M.l + q / PER * w - 1); cell.setAttribute("y", rowY(d) - 1.5);
      },
      mark(d, text) { const y = rowY(d); G("line", { x1: M.l, x2: M.l + w, y1: y, y2: y, class: "mark-l" }, marks); const t = T(marks, M.l + 8, y - 6, text, "halo"); if (y < 24) t.setAttribute("y", y + 15); const b = t.getBBox(); marks.insertBefore(G("rect", { x: b.x - 5, y: b.y - 2, width: b.width + 10, height: b.height + 4, class: "mark-b" }), t); },
    };
    const hit = G("rect", { x: M.l, y: M.t, width: w, height: h, class: "hit" }, s);
    const idx = (e) => { const b = hit.getBoundingClientRect(); return clamp(Math.floor((e.clientY - b.top) / b.height * DAYS), 0, DAYS - 1) * PER + clamp(Math.floor((e.clientX - b.left) / b.width * PER), 0, PER - 1); };
    hit.addEventListener("mousemove", e => { const i = idx(e); api.hover(i); if (o.onHover) o.onHover(i, e); });
    hit.addEventListener("mouseleave", () => { api.hover(null); hideTip(); if (o.onHover) o.onHover(null); });
    hit.addEventListener("click", e => { hideTip(); if (o.onSelect) o.onSelect(Math.floor(idx(e) / PER)); });
    if (o.sel != null) api.select(o.sel);
    return api;
  }

  /* vertical color scale, drawn to the right of a heatmap, with ticks at their true positions.
     items: [{ stops, title, neg, max }]; neg adds the net export scale below zero */
  function legend(items) {
    const ticksOf = (m) => ({ 0.6: [0, 0.1, 0.3, 0.6], 1: [0, 0.1, 0.25, 0.5, 1], 3: [0, 0.5, 1, 2, 3], 4: [0, 0.5, 1, 2, 4], 6: [0, 1, 2, 4, 6], 8: [0, 1, 2, 4, 8], 10: [0, 1, 2, 4, 7, 10], 12: [0, 1, 2, 4, 8, 12] }[m]), grad = (a, dir) => `linear-gradient(${dir},${a.join(",")})`;
    const seg = (a, neg, top = VMAX) => `<span class="lg-seg${neg ? " neg" : ""}"><i style="background:${grad(a, neg ? "180deg" : "0deg")}"></i>${(neg ? [2, 8] : ticksOf(top)).map(t => `<em style="top:${(neg ? pos(t) : 1 - pos(t, top)) * 100}%">${neg ? "−" + t : t === top ? t + "+" : t}</em>`).join("")}</span>`;
    return `<div class="lg">${items.map(z => `<div class="lg-b"><span class="lg-t">${z.title}</span>${seg(z.stops, false, z.max)}${z.neg ? seg(EXPORT, true) + '<span class="lg-t x">Sent to the grid</span>' : ""}</div>`).join("")}<span class="lg-m"><b style="background:${MISSING}"></b>No data</span></div>`;
  }

  /* ---- DayChart: SVG chart on a shared 24-hour axis ---- */
  const niceMax = (v) => [2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20, 24].find(n => n >= v * 1.06) || Math.ceil(v * 1.1);
  function stepPath(v, x, y) { let d = ""; for (let i = 0; i < v.length; i++) d += `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v[i]).toFixed(1)}H${x(i + 1).toFixed(1)}`; return d; }
  function bandPath(lo, hi, x, y) { let d = "", e = ""; for (let i = 0; i < hi.length; i++) { d += `${i ? "L" : "M"}${x(i).toFixed(1)},${y(hi[i]).toFixed(1)}H${x(i + 1).toFixed(1)}`; e = `L${x(i + 1).toFixed(1)},${y(lo[i]).toFixed(1)}H${x(i).toFixed(1)}` + e; } return d + e + "Z"; }
  function Frame(host, o) {
    host.innerHTML = "";
    const b = host.getBoundingClientRect(), W = Math.floor(b.width), H = Math.floor(b.height), k = o.k || 1, M = { l: 56 * k, r: 14, t: o.t ?? 16, b: 24 * k, ...(o.m || {}) };
    const n = o.n || PER, w = W - M.l - M.r, h = H - M.t - M.b, s = svgEl("svg", { width: W, height: H, class: "ch", role: "img", "aria-label": o.label || "" }, host);
    const F = { s, W, H, M, w, h, n, y0: o.y0 || 0, y1: o.y1, host };
    F.x = (i) => M.l + i / n * w; F.y = (v) => M.t + (F.y1 - v) / (F.y1 - F.y0) * h;
    F.grid = G("g", {}, s); F.body = G("g", {}, s); F.over = G("g", {}, s);
    const span = F.y1 - F.y0, tick = o.tick || (span <= 3 ? 0.5 : span <= 6 ? 1 : span <= 14 ? 2 : 4), px = h / (span / tick), tt = px < 20 ? tick * 2 : tick;
    for (let v = Math.ceil(F.y0 / tt) * tt; v <= F.y1 + 1e-6; v += tt) { const yy = F.y(v); G("line", { x1: M.l, x2: M.l + w, y1: yy, y2: yy, class: Math.abs(v) < 1e-9 ? "ax" : "gr" }, F.grid); T(F.grid, M.l - 8, yy + 4, (o.fy || (z => String(+z.toFixed(1)).replace("-", "−")))(v), "", "end"); }
    if (o.unit) T(F.grid, M.l - 8, M.t - 13 * (o.k || 1), o.unit, "", "end");
    if (o.hours !== false) { const st = n / PER * 24 > 26 ? 3 : w > 520 ? 3 : 6; for (let t = 0; t <= n / 4; t += st) { const x = F.x(t * 4); G("line", { x1: x, x2: x, y1: M.t + h, y2: M.t + h + 4, class: "tick" }, F.grid); T(F.grid, x, M.t + h + 17 * k, clock(t), "", t === 0 ? "start" : t * 4 >= n ? "end" : "middle"); } }
    F.hover = (fn) => {
      const l = G("line", { y1: M.t, y2: M.t + h, class: "cross", opacity: 0 }, F.over), c = G("circle", { r: 4, class: "dot", opacity: 0 }, F.over), r = G("rect", { x: M.l, y: M.t, width: w, height: h, class: "hit" }, F.over);
      r.addEventListener("mousemove", e => { const q = clamp(Math.floor((e.clientX - r.getBoundingClientRect().left) / w * n), 0, n - 1), res = fn(q, e); l.setAttribute("x1", F.x(q + 0.5)); l.setAttribute("x2", F.x(q + 0.5)); l.setAttribute("opacity", 1); if (res && res.v != null) { c.setAttribute("cx", F.x(q + 0.5)); c.setAttribute("cy", F.y(res.v)); c.setAttribute("opacity", 1); } if (res) showTip(res.html, e.clientX, e.clientY); });
      r.addEventListener("mouseleave", () => { l.setAttribute("opacity", 0); c.setAttribute("opacity", 0); hideTip(); });
      return r;
    };
    return F;
  }
  const slice = (a, d, n = PER) => { const o = new Array(n); for (let q = 0; q < n; q++) o[q] = d * PER + q < N ? a[d * PER + q] * KW : 0; return o; };

  /* Annual heatmap <-> daily curve. The 96 cells of the selected row become the 96 intervals of the curve. */
  function morph(stage, { img, img2, from, to, row, chart, vals, cols, y, back, ms }, done) {
    const cv = el("canvas", { class: "morph" }), b = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = b.width * dpr; cv.height = b.height * dpr; cv.style.width = b.width + "px"; cv.style.height = b.height + "px"; stage.append(cv);
    const g = cv.getContext("2d"); g.scale(dpr, dpr); g.imageSmoothingQuality = "high";
    const box = (x, y, w, h, rad) => { g.beginPath(); g.roundRect(x, y, w, h, rad); };
    const L = (a, z, t) => a + (z - a) * t, seg = (t, a, z) => ease(clamp((t - a) / (z - a), 0, 1));
    const C = cols.map(c => [c & 255, c >> 8 & 255, c >> 16 & 255]), fill = [255, 176, 32], base = y(0), n = vals.length;
    const stop = animate(ms, (raw) => {
      const t = back ? 1 - raw : raw; g.clearRect(0, 0, b.width, b.height);
      const a = seg(t, 0.05, 0.62), R = { x: L(from.x, to.x, a), y: L(from.y, to.y, a), w: L(from.w, to.w, a), h: L(from.h, to.h, a) };
// the heatmap keeps its rounded corners, border and shadow at every size, and ends exactly as the next stage draws it
      const rad = L(4, 3, a); g.save(); g.shadowColor = "rgba(0,0,0,.09)"; g.shadowBlur = 22 * dpr; g.shadowOffsetY = 8 * dpr; g.fillStyle = "#fff"; box(R.x, R.y, R.w, R.h, rad); g.fill(); g.restore();
      g.save(); box(R.x, R.y, R.w, R.h, rad); g.clip(); g.drawImage(img, R.x, R.y, R.w, R.h);
      const x2 = img2 ? seg(a, 0.55, 1) : 0; if (x2 > 0) { g.imageSmoothingEnabled = a < 1; g.globalAlpha = x2; g.drawImage(img2, R.x, R.y, R.w, R.h); g.imageSmoothingEnabled = true; }
      g.globalAlpha = 0.45 * a; g.fillStyle = "#fff"; g.fillRect(R.x, R.y, R.w, R.h); g.restore();
      g.lineWidth = 1; g.strokeStyle = "rgba(0,0,0,.07)"; box(R.x - 0.5, R.y - 0.5, R.w + 1, R.h + 1, rad + 0.5); g.stroke();
      const my = R.y + R.h * row; [["rgba(255,255,255,.95)", 4], [INK, 1.5]].forEach(([c, lw]) => { g.strokeStyle = c; g.lineWidth = lw; box(R.x - 3, my - 3.5, R.w + 6, 7, 2); g.stroke(); });
      const m = seg(t, 0.08, 0.6), up = seg(t, 0.5, 0.96), ry = L(from.y, from.y + from.h, row), strip = 16;
      const sx = L(from.x, chart.x, m), sw = L(from.w, chart.w, m), cw = sw / n, hy = L(ry, base - strip, m), hh = L(Math.max(1.5, from.h / 365), strip, m);
      for (let i = 0; i < n; i++) {
        const top = Math.min(base, y(vals[i])), bot = Math.max(base, y(vals[i])), c = C[i], q = up;
        const yy = L(hy, top, q), h2 = L(hh, Math.max(1, bot - top), q);
        g.fillStyle = `rgba(${Math.round(L(c[0], fill[0], q))},${Math.round(L(c[1], fill[1], q))},${Math.round(L(c[2], fill[2], q))},${L(1, 0.22, q)})`;
        g.fillRect(sx + i * cw, yy, cw + 0.4, h2);
      }
      if (up > 0) { g.globalAlpha = up; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < n; i++) { const yy = L(base - strip, y(vals[i]), up); if (i) g.lineTo(sx + i * cw, yy); else g.moveTo(sx, yy); g.lineTo(sx + (i + 1) * cw, yy); } g.stroke(); g.globalAlpha = 1; }
    }, () => { cv.remove(); done && done(); });
    return stop;
  }

  return { maxOf, INK, GRAY, lineOf, animate, ease, reduced, RAMP, EXPORT, MISSING, VMAX, GAMMA, appRamp, shader, css, paint, pos, AnnualHeatmap, legend, Frame, stepPath, bandPath, niceMax, slice, morph, G, T, clock };
})();

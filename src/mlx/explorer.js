/* ---------- Load Disaggregation · page, state and the five stages ---------- */
const MLExplorer = (() => {
  const { PER, DAYS, N } = MLData, S = MLStats, V = MLViz, G = V.G, T = V.T, KW = S.KW;
  const STAGES = [
    { nav: "Annual usage", h: "One year of meter data", p: (D) => `Each row is a day and each column is a 15-minute reading. Darker colors mean more power.${D.solar ? " Blue means the home sent power back to the grid." : ""}` },
    { nav: "Daily signal", h: "One day of meter data", p: () => "This is the home's total use through the day. The meter does not say which appliances were on." },
    { nav: "Features", h: "Appliance signatures", p: () => "Every appliance uses power in its own way. The model looks for these signatures in the meter total." },
    { nav: "Disaggregation", h: "The same day, split by appliance", p: () => "Each color is one appliance. Together they add up to the meter total. Click one to see it alone." },
    { nav: "Attributes", h: "One appliance over the year", p: () => "" },
  ];
  /* company figures and ground truth sources: Bidgely company overview (Dec 2026), disaggregation white paper, accuracy verification report (Nov 2026).
     The 38M+ meters are meters on the platform. Do not describe them as training data. */
  const PROOF = [["38M+", "meters on platform"], ["45+", "utility customers"], ["29", "patents"]];
  const TRUTH = [
    ["clamp", "Direct measurement", "CT clamps and plug sensors record what each appliance really uses.", ["25,000+ homes, read every 1 to 10 seconds", "50,000 homes of heating and cooling data from a thermostat partner", "Charging data from EVs"], "What is in the home and how much it uses"],
    ["survey", "Customer surveys", "Customers tell us which appliances they have.", ["Hundreds of thousands of home profiles", "Collected in the utility's web portal", "Still growing"], "What is in the home"],
    ["records", "Utility records", "Utilities share what they already know about their customers' homes.", ["Known EVs and equipment lists", "Rebate and program participants", "Used to tune models for each territory"], "What is in the home"],
  ];
  /* published accuracy, residential: webdocs "Disaggregation Technology". Each cell is value, or [value, plus or minus] in percent.
     Order: precision, recall, accuracy, false positive rate, energy estimate (100 - MAPE), days of data */
  const ACC = {
    15: [["ao", "Always on", 100, 100, 100, "0%", [95, 2], 30], ["cool", "Cooling", [96, 2], [92, 4], [97, 2], "1%", [88, 5], 30], ["heat", "Heating", [94, 2], [90, 4], [95, 2], "2%", [82, 5], 30],
      ["ev", "EV, Level 2 and 3", [85, 5], [92, 2], [98, 1], "Under 1%", [90, 5], 180], ["ev", "EV, Level 1", [65, 3], [75, 3], [92, 3], "Under 2%", [75, 5], 180], ["pool", "Pool pump", [88, 3], [92, 2], [96, 2], "Under 1%", [85, 5], 150],
      ["wh", "Water heating", [90, 5], [85, 5], [92, 2], "3%", [85, 5], 200], ["solar", "Solar", 99, 98, 99, "0.1%", [87, 3], 90], ["light", "Lighting", 100, 100, 100, "0%", [75, 5], 30], ["ref", "Refrigeration", 99, 99, 99, "0%", [75, 5], 270]],
    30: [["ao", "Always on", 100, 100, 100, "0%", [94, 2], 30], ["cool", "Cooling", [95, 2], [90, 2], [95, 2], "1%", [85, 5], 30], ["heat", "Heating", [93, 2], [89, 2], [94, 2], "2%", [80, 5], 30],
      ["ev", "EV, Level 2 and 3", [82, 5], [90, 2], [97, 2], "0.75 to 1.25%", [85, 5], 180], ["ev", "EV, Level 1", [62, 3], [72, 3], [90, 3], "Under 2.5%", [72, 5], 180], ["pool", "Pool pump", [82, 3], [90, 3], [95, 2], "1 to 1.5%", [83, 5], 150],
      ["wh", "Water heating", [88, 5], [85, 5], [90, 2], "3%", [80, 5], 200], ["solar", "Solar", 99, 98, 99, "0.1%", [85, 5], 90], ["light", "Lighting", 100, 100, 100, "0%", [73, 5], 30], ["ref", "Refrigeration", 99, 99, 99, "0%", [75, 5], 270]],
    60: [["ao", "Always on", 100, 100, 100, "0%", [90, 2], 30], ["cool", "Cooling", [90, 5], [88, 5], [94, 2], "2%", [83, 5], 30], ["heat", "Heating", [88, 5], [85, 5], [93, 2], "2%", [78, 5], 30],
      ["ev", "EV, Level 2 and 3", [82, 5], [88, 5], [96, 2], "1 to 1.5%", [82, 5], 180], ["ev", "EV, Level 1", [60, 3], [68, 3], [85, 3], "Under 2.5%", [70, 5], 180], ["pool", "Pool pump", [72, 5], [85, 5], [90, 5], "1.5 to 2%", [75, 5], 150],
      ["wh", "Water heating", [80, 5], [72, 5], [85, 5], "5%", [75, 5], 200], ["solar", "Solar", 98, 98, 98, "0.1%", [80, 5], 90], ["light", "Lighting", 100, 100, 100, "0%", [70, 10], 30]],
  };
  const ACC_H = [["Accuracy", "How often it is right overall"], ["Precision", "When it says yes, how often it is right"], ["Recall", "Of the homes that have it, how many it finds"], ["False positives", "Homes without it that it flags"], ["Energy estimate", "How close the kWh is"], ["Data needed", "Days of history"]];
  /* typical signature of each appliance: short name, outline on a 48 x 20 grid, description */
  const SIG = {
    heat: ["Heating", "M0 18H4V6H9V18H12V5H18V18H21V6H26V18H31V8H35V18H40V9H43V18H48", "Turns on and off, more when it is cold"],
    cool: ["Cooling", "M0 18H8V10H11V18H16V7H20V18H23V5H29V18H32V7H36V18H40V11H43V18H48", "Turns on and off, more when it is hot"],
    wh: ["Water", "M0 18H9V5H12V18H14V8H16V18H34V6H37V18H39V9H41V18H48", "Short bursts, grouped around showers"],
    pool: ["Pool", "M0 18H12V9H36V18H48", "Same power at the same hours each day"],
    ev: ["EV", "M0 18H14V3H33V8H35V13H37V18H48", "High power, held for hours"],
    solar: ["Solar", "M0 7H10C15 7 17 18 24 18S33 7 38 7H48", "Use drops in the middle of the day"],
    ref: ["Fridge", "M0 18H3V13H7V18H11V13H15V18H19V13H23V18H27V13H31V18H35V13H39V18H43V13H47V18H48", "Small, even cycles all day and night"],
    light: ["Lighting", "M0 18H7V14H13V18H31V15H34V11H43V15H45V18H48", "Low power, morning and evening"],
  };
  const st = { premise: MLData.PREMISES[0].id, day: null, stage: 0, ev: null, hidden: new Set(), iso: null, app: null, mode: "single", temp: false };
  let root = null, stop = null, ctx = {};
  const D = () => MLData.get(st.premise), k = () => 1 + (clamp(Math.min(innerWidth / 1366, innerHeight / 690), 1, 1.8) - 1) / 2, q$ = (s) => $(s, root);
  const row = (a, b) => `<div class="r"><span>${a}</span><b>${b}</b></div>`;
  const att = (icon, a, b, cls = "") => `<div class="at ${cls}">${MLIcons(icon)}<span>${a}</span><b>${b}</b></div>`;
  const grp = (t, rows) => `<div class="grp">${t}</div>${rows}`;
  const f1 = (v) => v.toFixed(1), n0 = (v) => Math.round(v).toLocaleString("en-US"), kwT = (v) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)} kW`;
  const dateY = (d) => `${S.dLong(d)} 2025`, dm = (d) => S.dLong(d).split(" ").slice(1).join(" ");

  /* ---------- page ---------- */
  function build() {
    root = el("div", { id: "mlx", class: "mlx" });
    root.innerHTML = `
      <header class="mx-top"><img class="mx-logo" src="${BIDGELY_LOGO}" alt="Bidgely"><nav class="mx-steps" aria-label="Stages">${STAGES.map((s, i) => `<button type="button" data-s="${i}">${s.nav}</button>`).join("")}</nav><div class="pop end-r"><button type="button" class="mb" id="mx-prem" aria-haspopup="true" aria-expanded="false"></button><div class="pop-m wide" id="mx-prem-m" hidden></div></div></header>
      <div class="mx-proof"><dl>${PROOF.map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join("")}</dl>
        <div class="mx-pb">${[["gt", "check", "Ground truth sources"], ["ac", "target", "Published accuracy"]].map(([id, ic, t]) => `<button type="button" class="mb" id="mx-${id}" data-o="${id}" aria-expanded="false" aria-controls="mx-${id}-p">${MLIcons(ic)}${t}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg></button>`).join("")}</div>
        <section class="gt" id="mx-gt-p" aria-label="Ground truth sources" hidden><div class="gt-h"><div><h2>Ground truth sources</h2><p>Ground truth is a verified record of what was in a home and what it used. We use it to train the models and check their results.</p></div><button type="button" class="mb" data-c="gt">Close</button></div>
          <div class="gt-g">${TRUTH.map(([ic, t, d, l, c]) => `<article>${MLIcons(ic)}<h3>${t}</h3><p>${d}</p><ul>${l.map(x => `<li>${x}</li>`).join("")}</ul><div class="gt-c"><span>Checks</span><b>${c}</b></div></article>`).join("")}</div>
          <p class="gt-f">Every model is tested again every 6 to 8 months. A new version is released only if it meets our published accuracy.</p></section>
        <section class="gt" id="mx-ac-p" aria-label="Published accuracy" hidden><div class="gt-h"><div><h2>Published accuracy</h2><p>Model results compared with ground truth, by appliance and meter reading interval.</p></div><div class="gt-t"><div class="chs" role="group" aria-label="Meter reading interval">${[15, 30, 60].map(m => `<button type="button" data-m="${m}">${m} minute</button>`).join("")}</div><button type="button" class="mb" data-c="ac">Close</button></div></div>
          <table class="ct ac"></table><p class="gt-n"></p></section></div>
      <main class="mx-main"><div class="mx-viz" id="mx-viz"></div><aside class="mx-side" id="mx-side" aria-live="polite"></aside></main>
      <footer class="mx-foot">
        <span class="mx-date" id="mx-date"></span>
        <button type="button" class="mb q" id="mx-reset">Reset</button><button type="button" class="mb q" id="mx-replay">Replay</button><span class="mx-sp"></span>
        <button type="button" class="mb" id="mx-prev">Previous</button><button type="button" class="mb pri" id="mx-next">Next →</button>
      </footer>
      <div class="mx-drawer" id="mx-drawer" role="region" aria-label="Meter readings" hidden></div>`;
    document.body.append(root); tip.classList.add("mlx-tip");
    root.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => go(+b.dataset.s)));
    q$("#mx-prev").addEventListener("click", () => go(st.stage - 1)); q$("#mx-next").addEventListener("click", () => go(st.stage + 1));
    q$("#mx-replay").addEventListener("click", () => ctx.replay && ctx.replay());
    q$("#mx-reset").addEventListener("click", reset);
    menu("#mx-prem", "#mx-prem-m");
    root.querySelectorAll("[data-o]").forEach(b => b.addEventListener("click", () => panel(q$(`#mx-${b.dataset.o}-p`).hidden ? b.dataset.o : null)));
    root.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { panel(null); q$("#mx-" + b.dataset.c).focus(); }));
    root.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => accuracy(+b.dataset.m))); accuracy(15);
    document.addEventListener("click", e => { if (!e.target.closest(".pop")) closeMenus(); if (!e.target.closest(".mx-proof")) panel(null); });
    document.addEventListener("keydown", key);
    let z; addEventListener("resize", () => { clearTimeout(z); z = setTimeout(() => render(), 120); });
  }
  function menu(b, m) { q$(b).addEventListener("click", () => { const o = q$(m).hidden; closeMenus(); q$(m).hidden = !o; q$(b).setAttribute("aria-expanded", o); }); }
  /* the two panels behind the top bar: ground truth sources (gt) and published accuracy (ac), one open at a time */
  function panel(id) { root.querySelectorAll("[data-o]").forEach(b => { const on = b.dataset.o === id; b.setAttribute("aria-expanded", on); q$(`#mx-${b.dataset.o}-p`).hidden = !on; }); }
  function accuracy(m) {
    const c = (v, k = "") => `<td class="${k}">${Array.isArray(v) ? `${v[0]}%<i>± ${v[1]}</i>` : typeof v === "number" ? `${v}%<i></i>` : v}</td>`;
    root.querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === m));
    q$(".ac").innerHTML = `<thead><tr><th>Appliance</th>${ACC_H.map(([t, d]) => `<th>${t}<span>${d}</span></th>`).join("")}</tr></thead><tbody>${ACC[m].map(([id, n, p, rc, a, fp, e, days]) => `<tr><td><i class="sq" style="background:${MLData.app(id).color}"></i>${n}</td>${c(a, "k")}${c(p)}${c(rc)}${c(fp)}${c(e)}<td>${days}</td></tr>`).join("")}</tbody>`;
    q$(".gt-n").textContent = `${m === 15 ? "With a customer survey, precision for Level 2 and 3 EVs and pool pumps is 95% or higher. " : ""}Level 1 EV detection is only turned on for homes with survey information. Cooking, laundry and entertainment${m === 60 ? ", and refrigeration at 60 minutes," : ""} are estimated, so they are not listed. Results are for homes, not businesses.`;
  }
  function closeMenus() { if (!root) return; root.querySelectorAll(".pop-m").forEach(m => m.hidden = true); root.querySelectorAll("[aria-haspopup]").forEach(b => b.setAttribute("aria-expanded", "false")); }
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") { table(false); panel(null); return closeMenus(); }
    if (!q$("#mx-drawer").hidden) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(st.stage + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(st.stage - 1); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setDay(st.day + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "r" || e.key === "R") ctx.replay && ctx.replay();
  }
  function open() { build(); defaults(); render(); }
  function defaults() { st.day = (S.examples(D()).find(x => x.main) || S.examples(D())[0]).d; st.ev = null; st.hidden = new Set(); st.iso = null; st.app = S.present(D()).includes("ev") ? "ev" : D().solar ? "solar" : "cool"; st.mode = "single"; }
  function reset() { st.premise = MLData.PREMISES[0].id; st.temp = false; defaults(); st.stage = 0; render(); }
  function setPremise(id) { st.premise = id; defaults(); closeMenus(); render(); }
  function setDay(d) { st.day = clamp(d, 0, DAYS - 1); st.ev = null; render(); }
  function clear() { if (stop) { const s = stop; stop = null; s(); } }

  /* move between stages, carrying the annual heatmap into the daily curve and back */
  function go(i) {
    i = clamp(i, 0, 4); if (i === st.stage) return;
    clear(); panel(null);
    const kind = (s) => s === 0 || s === 4 ? "year" : "day", from = kind(st.stage), viz = q$("#mx-viz"), vb = viz.getBoundingClientRect();
    const abs = (h, r) => { const b = h.getBoundingClientRect(); return { x: b.left - vb.left + r.x, y: b.top - vb.top + r.y, w: r.w, h: r.h }; };
    let img = null, img2 = null, a = null, chart = null;
    if (from === "year" && ctx.heat) { img = ctx.heat.cv; a = abs(ctx.heat.host, ctx.heat.rect); }
    if (from === "day" && ctx.frame && ctx.nav) { const F = ctx.frame; chart = { ...abs(F.host, { x: F.M.l, y: F.M.t, w: F.w * PER / F.n, h: F.h }), F }; a = abs(ctx.nav.host, ctx.nav.rect); img2 = ctx.nav.cv; }
    const settle = () => { viz.classList.remove("moving"); viz.classList.add("settle"); setTimeout(() => viz.classList.remove("settle"), 320); if (ctx.enter) ctx.enter(); };
    st.stage = i;
    const to = kind(i), day = st.day, Dt = D(), vals = V.slice(Dt.net, day), sh = V.shader(Dt, "net"), cols = vals.map((_, q) => sh(day * PER + q)), rowPos = (day + 0.5) / DAYS;
    render();
    if (a && from === "year" && to === "day" && ctx.frame) {
      const F = ctx.frame, c = abs(F.host, { x: F.M.l, y: F.M.t, w: F.w * PER / F.n, h: F.h }), oy = F.host.getBoundingClientRect().top - vb.top, nv = abs(ctx.nav.host, ctx.nav.rect);
      viz.classList.add("moving"); stop = V.morph(viz, { img, img2: ctx.nav.cv, from: a, to: nv, row: rowPos, chart: c, vals, cols, y: v => oy + F.y(v), back: false, ms: 1100 }, settle);
    } else if (chart && to === "year" && ctx.heat) {
      const F = chart.F, h = abs(ctx.heat.host, ctx.heat.rect), oy = chart.y - F.M.t;
      viz.classList.add("moving"); stop = V.morph(viz, { img: ctx.heat.cv, img2, from: h, to: a, row: rowPos, chart, vals, cols, y: v => oy + F.y(v), back: true, ms: 900 }, settle);
    } else if (ctx.enter) ctx.enter();
  }
  /* scale the page with the window: text, spacing and icons are in rem. Height breakpoints move with the scale. */
  let tall = null;
  function scale() {
    document.documentElement.style.fontSize = 16 * k() + "px";
    tall = tall || [...document.styleSheets].flatMap(z => { try { return [...z.cssRules]; } catch { return []; } }).filter(z => z.media && /max-height/.test(z.media.mediaText)).map(z => [z, parseFloat(z.media.mediaText.match(/max-height:\s*([\d.]+)/)[1])]);
    tall.forEach(([z, h]) => { z.media.mediaText = `(max-height:${Math.round(h * k())}px)`; });
  }
  function render() {
    scale(); let q = 1; const side = q$("#mx-side"), min = 1 / k(); draw(q);
    for (let i = 0; i < 6 && q > min && side.scrollHeight > side.clientHeight; i++) { q = Math.max(min, q * Math.min(0.97, side.clientHeight / side.scrollHeight + 0.01)); draw(q); }
  }
  function draw(q) {
    clear(); hideTip(); ctx = {}; q$("#mx-side").style.setProperty("--q", q);
    const s = STAGES[st.stage], P = D().premise, viz = q$("#mx-viz");
    viz.className = "mx-viz"; viz.innerHTML = "";
    q$("#mx-side").innerHTML = `<div class="side-h"><h2>${s.h}</h2><p>${s.p(D())}</p></div><div class="side-b" id="mx-sb"></div>`;
    root.querySelectorAll("[data-s]").forEach((b, i) => { b.classList.toggle("done", i < st.stage); if (i === st.stage) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    q$("#mx-prev").disabled = st.stage === 0; q$("#mx-next").disabled = st.stage === STAGES.length - 1;
    q$("#mx-prem").innerHTML = `<span>${P.code}</span><em>${esc(P.name)}</em><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>`;
    q$("#mx-prem-m").innerHTML = MLData.PREMISES.map(p => `<button type="button" data-p="${p.id}"${p.id === st.premise ? ' aria-current="true"' : ""}><b>${p.code} · ${esc(p.name)}</b><span>${esc(p.desc)}</span></button>`).join("");
    q$("#mx-prem-m").querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => setPremise(b.dataset.p)));
    q$("#mx-date").textContent = dateY(st.day);
    [stageYear, stageDay, stageFeatures, stageDisagg, stageAttributes][st.stage](viz, q$("#mx-sb"));
    q$("#mx-replay").hidden = !ctx.replay;
  }

  /* ---------- Stage 1: annual consumption ---------- */
  function heatTip(D1, i, e, extra) {
    if (i == null) return hideTip();
    const d = Math.floor(i / PER), m = D1.missing[i];
    showTip(`<b>${dateY(d)}</b><div class="mono">${S.hhmm(i)} to ${S.hhmm(i + 1)}</div>${m ? "<div>No data received</div>" : extra ? extra(i) : `<div>${kwT(D1.net[i] * KW)}${D1.net[i] < 0 ? " sent to the grid" : ""}</div>`}`, e.clientX, e.clientY);
  }
  function stageYear(viz, sb) {
    const d0 = D();
    viz.innerHTML = `<div class="hmr"><div class="hm-host"></div>${V.legend([{ stops: V.RAMP, title: "Average demand, kW", neg: !!d0.solar }])}</div>`;
    ctx.heat = V.AnnualHeatmap($(".hm-host", viz), { shade: V.shader(d0, "net"), sel: st.day, k: k(), onHover: (i, e) => heatTip(d0, i, e), onSelect: (d) => { st.day = d; st.ev = null; go(1); } });
    sb.innerHTML = `<div class="grp">Example days</div><div class="recs">${S.examples(d0).map(r => `<button type="button" data-d="${r.d}" aria-pressed="${r.d === st.day}"><b>${r.label}</b><span>${S.dLong(r.d)}</span></button>`).join("")}</div>
      <p class="note">Click an example or any row in the chart to open that day. Gray means no reading was received.</p>`;
    sb.querySelectorAll("[data-d]").forEach(b => {
      b.addEventListener("click", () => { st.day = +b.dataset.d; st.ev = null; ctx.heat.select(st.day); go(1); });
      b.addEventListener("mouseenter", () => ctx.heat.hover(+b.dataset.d * PER)); b.addEventListener("mouseleave", () => ctx.heat.hover(null));
    });
  }

  /* ---------- shared layout for the day stages ---------- */
  function dayLayout(viz, toolsHtml, stripTitle) {
    const d0 = D();
    viz.innerHTML = `<div class="dy"><div class="dy-nav"><div class="hm-host"></div></div><div class="dy-r${stripTitle ? "" : " solo"}"><div class="dy-t"><div class="dn"><button type="button" class="ib" data-n="-1" aria-label="Previous day">‹</button><b>${dateY(st.day)}</b><button type="button" class="ib" data-n="1" aria-label="Next day">›</button></div><div class="dy-x">${toolsHtml || ""}</div></div><div class="dy-c"></div>${stripTitle ? `<div class="dy-st">${stripTitle}</div><div class="dy-s"></div>` : ""}</div></div>`;
    ctx.nav = V.AnnualHeatmap($(".hm-host", viz), { compact: true, shade: V.shader(d0, "net"), sel: st.day, k: k(), label: "Year overview and date selector", onHover: (i, e) => { if (i == null) hideTip(); else showTip(dateY(Math.floor(i / PER)), e.clientX, e.clientY); }, onSelect: setDay });
    viz.querySelectorAll("[data-n]").forEach(b => { b.disabled = b.dataset.n < 0 ? st.day === 0 : st.day === DAYS - 1; b.addEventListener("click", () => setDay(st.day + +b.dataset.n)); });
    return { c: $(".dy-c", viz), s: $(".dy-s", viz), x: $(".dy-x", viz) };
  }
  function domain(n = PER) {
    const d0 = D(), g = V.slice(d0.gross, st.day, n), t = V.slice(d0.net, st.day, n), hi = Math.max(...g, 1.5) * 1.1, sol = d0.solar ? Math.max(...V.slice(d0.solar, st.day, n)) : 0;
    return { y1: V.niceMax(hi), y0: sol > 0.2 ? -Math.ceil(sol * 1.05) : 0 };
  }
  function missingBand(F) {
    const m = D().missing; let s = -1;
    for (let q = 0; q <= F.n; q++) { const on = q < F.n && m[st.day * PER + q]; if (on && s < 0) s = q; if (!on && s >= 0) { G("rect", { x: F.x(s), y: F.M.t, width: F.x(q) - F.x(s), height: F.h, class: "miss" }, F.over); if (F.x(q) - F.x(s) > 50) T(F.over, (F.x(s) + F.x(q)) / 2, F.M.t + F.h / 2, "No data", "halo", "middle"); s = -1; } }
  }
  function curve(F, v, cls = "agg") {
    const zero = v.map(() => 0);
    G("path", { d: V.bandPath(zero, v.map(x => Math.max(0, x)), F.x, F.y), class: "agg-f" }, F.body);
    if (Math.min(...v) < 0) G("path", { d: V.bandPath(v.map(x => Math.min(0, x)), zero, F.x, F.y), class: "exp-f" }, F.body);
    return G("path", { d: V.stepPath(v, F.x, F.y), class: cls }, F.body);
  }

  /* ---------- Stage 2: one day ---------- */
  function stageDay(viz, sb) {
    const d0 = D(), v = V.slice(d0.net, st.day), t = V.slice(d0.temp, st.day).map(x => x / KW);
    const L = dayLayout(viz, `<button type="button" class="mb ov-t" id="mx-temp" aria-pressed="${st.temp}"><i></i>Outdoor temperature</button>`);
    $("#mx-temp", viz).addEventListener("click", () => { st.temp = !st.temp; render(); q$("#mx-temp").focus({ preventScroll: true }); });
    const F = ctx.frame = V.Frame(L.c, { ...domain(), k: k(), t: Math.round(24 * k()), unit: "kW", m: { r: st.temp ? 52 * k() : 14 }, label: `Daily load curve for ${dateY(st.day)}` });
    curve(F, v); missingBand(F);
    if (F.y0 < 0) T(F.over, F.M.l + 8, F.y(0) + 16, "Sent to the grid", "halo dimt");
    if (st.temp) tempLine(F, t);
    F.hover(q => { const i = st.day * PER + q; return d0.missing[i] ? { html: `<b class="mono">${S.hhmm(q)}</b><div>No data received</div>` } : { v: v[q], html: `<b class="mono">${S.hhmm(q)} to ${S.hhmm(q + 1)}</b><div>${kwT(v[q])}${v[q] < 0 ? " sent to the grid" : ""}</div><div>${(v[q] / 4).toFixed(3).replace("-", "−")} kWh in the interval</div>${st.temp ? `<div>${Math.round(t[q])}°F outdoors</div>` : ""}` }; });
    const ok = v.map((x, q) => [x, q]).filter(([, q]) => !d0.missing[st.day * PER + q]);
    if (ok.length) {
      const mx = ok.reduce((a, b) => b[0] > a[0] ? b : a), mn = ok.reduce((a, b) => b[0] < a[0] ? b : a), e = ok.reduce((a, b) => a + b[0], 0) / 4;
      sb.innerHTML = `${row(d0.solar ? "Net use for the day" : "Used that day", f1(e).replace("-", "−") + " kWh")}${row("Highest use", `${kwT(mx[0])} at ${S.hhmm(mx[1])}`)}${row("Lowest use", `${kwT(mn[0])} at ${S.hhmm(mn[1])}`)}${row("Outdoor temperature", `${Math.round(Math.min(...t))} to ${Math.round(Math.max(...t))}°F`)}
        <p class="note"><button type="button" class="lk" id="mx-tbl">See the readings in a table</button></p>`;
      $("#mx-tbl", sb).addEventListener("click", () => table(true));
    } else sb.innerHTML = `<p class="note">No readings were received for this day.</p>`;
  }

  /* outdoor temperature over a day chart, with its own axis on the right in the color of the line */
  function tempLine(F, t) {
    const lo = Math.floor(Math.min(...t) / 10) * 10, hi = Math.max(Math.ceil(Math.max(...t) / 10) * 10, lo + 20), x1 = F.M.l + F.w, ty = (z) => F.M.t + (hi - z) / (hi - lo) * F.h, step = hi - lo > 40 ? 10 : 5;
    G("path", { d: t.map((z, i) => `${i ? "L" : "M"}${F.x(i + 0.5).toFixed(1)},${ty(z).toFixed(1)}`).join(""), class: "tmp" }, F.over);
    G("line", { x1, x2: x1, y1: F.M.t, y2: F.M.t + F.h, class: "tmp-x" }, F.grid);
    for (let z = lo; z <= hi; z += step) { G("line", { x1, x2: x1 + 4, y1: ty(z), y2: ty(z), class: "tmp-x" }, F.grid); T(F.grid, x1 + 8, ty(z) + 4, String(z), "tmp-t"); }
    T(F.grid, x1 + 8, F.M.t - 13 * k(), "°F", "tmp-t");
    return ty;
  }

  /* ---------- Stage 3: patterns in the meter signal, the clues in each one, and where else they show up ----------
     The chart stays in the meter's own color here. Appliance colors belong to stage 4. */
  function stageFeatures(viz, sb) {
    viz.classList.add("sig");
    const d0 = D(), lo = st.day * PER, dip = S.dip(d0, st.day), evs = S.events(d0, st.day).filter(e => e.app !== "other").concat(dip ? [dip] : []).sort((a, b) => a.a - b.a);
    const cur = evs.find(e => e.id === st.ev) || evs.filter(e => e.app === "ev").sort((a, b) => b.e - a.e)[0] || [...evs].sort((a, b) => b.e - a.e)[0];
    const n = Math.min(PER + 36, Math.max(PER, Math.ceil((Math.max(PER, ...evs.map(e => e.b - lo)) + (evs.some(e => e.b - lo > PER - 4) ? 8 : 0)) / 12) * 12));
    const pick = (id) => { st.ev = id; render(); q$(`[data-v="${id}"]`).focus({ preventScroll: true }); };
    const L = dayLayout(viz, evs.length ? `<span class="cap">Signatures found</span><div class="chs">${evs.map(e => `<button type="button" data-v="${e.id}" aria-pressed="${e === cur}">${S.hhmm(e.a)}${evs.some(o => o !== e && o.a === e.a) ? " to " + S.hhmm(e.b) : ""}</button>`).join("")}</div>` : "", cur ? '<i class="bdg"><u>4</u></i><span>Same signature, previous 30 days</span>' : "Previous 30 days");
    L.x.querySelectorAll("[data-v]").forEach(b => b.addEventListener("click", () => pick(b.dataset.v)));
    const wx = !!cur && (cur.app === "cool" || cur.app === "heat"), tp = wx ? V.slice(d0.temp, st.day, n).map(x => x / KW) : null; // heating and cooling also show the weather
    const v = V.slice(d0.net, st.day, n), F = ctx.frame = V.Frame(L.c, { ...domain(n), y1: V.niceMax(Math.max(...v, 1.5) * 1.2), n, k: k(), t: Math.round(30 * k()), m: { r: wx ? 52 * k() : 14 }, unit: "kW", label: "Daily load curve with one pattern highlighted" });
    const line = curve(F, v); missingBand(F);
    if (n > PER) { G("line", { x1: F.x(PER), x2: F.x(PER), y1: F.M.t, y2: F.M.t + F.h, class: "mid" }, F.grid); T(F.over, F.x(PER) + 6, F.M.t + 12, S.dLong(st.day + 1).split(" ")[0], "halo dimt"); }
    const at = (q) => evs.filter(e => q >= e.a - lo && q < e.b - lo).sort((a, b) => a.len - b.len)[0];
    F.hover(q => ({ v: v[q], html: `<b class="mono">${S.hhmm(q)}</b><div>${kwT(v[q])}</div>${wx ? `<div>${Math.round(tp[q])}°F outdoors</div>` : ""}${at(q) && at(q) !== cur ? "<div>Click to see this signature</div>" : ""}` }));
    $(".ch .hit", L.c).addEventListener("click", e => { const b = e.target.getBoundingClientRect(), z = at(clamp(Math.floor((e.clientX - b.left) / b.width * n), 0, n - 1)); if (z && z !== cur) pick(z.id); });

    // previous 30 days on the same time axis, with look-alikes outlined
    const span = Math.min(30, st.day), sm = cur ? cur.dip ? S.dips(d0, st.day) : S.similar(d0, cur) : null, rh = Math.floor(L.s.getBoundingClientRect().height) - 6; let rec = null;
    if (span > 0) {
      const cv = el("canvas", { class: "hm-cv", role: "img", "aria-label": "Previous 30 days" }); cv.style.left = F.M.l + "px"; cv.style.top = "2px"; L.s.append(cv); V.paint(cv, F.w, rh, V.shader(d0, "net"), (st.day - span) * PER, span, n);
      const os = svgEl("svg", { width: F.W, height: rh + 6, class: "ov" }, L.s); T(os, F.M.l - 8, 12 * k(), dm(st.day - span), "", "end"); if (span > 3) T(os, F.M.l - 8, rh, dm(st.day - 1), "", "end");
      rec = G("g", { class: "an" }, os);
      const yd = (d) => 2 + (d - (st.day - span)) / span * rh, xe = (a, b) => [F.x(a % PER), Math.min(F.x(a % PER) + F.x(b - a) - F.x(0), F.M.l + F.w)];
      if (sm && sm.list.length) { // fade everything else and draw one outline around the matches
        const id = "ms" + Math.random().toString(36).slice(2, 8), bx = sm.list.map(([a, b]) => { const [x, z] = xe(a, b), d = Math.floor(a / PER); return [x, yd(d), z - x, yd(d + 1) - yd(d)]; });
        const mk = G("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: F.W, height: rh + 6 }, rec); G("rect", { x: 0, y: 0, width: F.W, height: rh + 6, fill: "#fff" }, mk);
        bx.forEach(([x, y, w, h]) => G("rect", { x, y, width: w, height: h, fill: "#000" }, mk));
        const g = G("g", { mask: `url(#${id})` }, rec); G("rect", { x: F.M.l, y: 2, width: F.w, height: rh, class: "rec-v" }, g);
        [["rec-w", 3.5], ["rec-o", 2]].forEach(([c, o]) => bx.forEach(([x, y, w, h]) => G("rect", { x: x - o, y: y - o, width: w + 2 * o, height: h + 2 * o, rx: 1.5, class: c }, g)));
        $(".dy-st span", viz).textContent = `Same signature on ${sm.on} of the previous ${span} days`;
      }
      if (sm && !sm.list.length) $(".dy-st span", viz).textContent = `Not seen in the previous ${span} days`;
    } else L.s.innerHTML = `<p class="note pad">There are no earlier days to compare with.</p>`;
    if (!cur) { sb.innerHTML = `<p class="note">Nothing stands out on this day. Try another one.</p>`; return; }

    // the selected pattern, then a numbered mark for each clue
    const a = cur.a - lo, b = Math.min(cur.b - lo, n), seg = v.slice(a, b), base = seg.map((x, i) => cur.dip ? 0 : Math.min(x, cur.bg(cur.a + i))), xa = F.x(a), xb = F.x(b);
    F.body.insertBefore(G("path", { d: V.bandPath(cur.dip ? seg.map(x => Math.min(0, x)) : base, cur.dip ? base : seg, i => F.x(a + i), F.y), class: cur.dip ? "pt-d" : "pt-f" }), line);
    const bg = cur.dip ? 0 : (cur.bgA + cur.bgB) / 2, lvl = bg + cur.inc, r = 8.5 * k(), A = {}, R = F.M.l + F.w;
    const grp = (id) => A[id] = G("g", { class: "an" }, F.over), badge = (g, x, y, t) => { G("circle", { cx: x, cy: y, r, class: "bd" }, g); T(g, x, y + 3.9 * k(), t, "bd-t", "middle"); };
    const left = xa - r - 9 > F.M.l, x1 = left ? xa - 6 : xb + 6, d1 = left ? -1 : 1, right = xb + 2 * r + 12 < R;
    const C = cur.dip ? null : S.shape(d0, cur);
    let g = grp(1); G("path", { d: `M${x1 - 4},${F.y(bg)}h8M${x1},${F.y(bg)}V${F.y(lvl)}M${x1 - 4},${F.y(lvl)}h8`, class: "dim-l" }, g); badge(g, x1 + d1 * (r + 5), F.y(bg + cur.inc * 0.45), 1);
    g = grp(2); if (cur.dip) { const q = v.indexOf(Math.min(...seg)); badge(g, F.x(q + 0.5), Math.min(F.y(v[q]) + r + 5, F.M.t + F.h - r), 2); }
    else { const e2 = Math.max(0.06, cur.sd); if (cur.len > 3 && C.cycles < 2) G("rect", { x: xa, y: F.y(lvl + e2), width: xb - xa, height: Math.max(2, F.y(lvl - e2) - F.y(lvl + e2)), class: "var" }, g); badge(g, right ? xb + r + 5 : xa + (xb - xa) * 0.7, F.y(cur.taper || C.cycles > 1 ? bg + cur.inc * 0.6 : lvl), 2); }
    g = grp(3); const yT = Math.max(F.M.t - r, F.y(Math.max(0, ...seg)) - r - 6); G("path", { d: `M${xa},${yT - 4}v8M${xa},${yT}H${xb}M${xb},${yT - 4}v8`, class: "dim-l" }, g); badge(g, (xa + xb) / 2, yT, 3);
    if (rec) A[4] = rec;
    if (wx) { // clue 5: outdoor temperature, marked on the line where it is most extreme during the pattern
      const ty = tempLine(F, tp), w = tp.slice(a, b), q = a + w.indexOf(cur.app === "cool" ? Math.max(...w) : Math.min(...w));
      g = grp(5); F.over.querySelectorAll(".tmp").forEach(z => g.append(z)); const y0 = ty(tp[q]), y = y0 - r - 6 < F.M.t ? y0 + r + 6 : y0 - r - 6;
      badge(g, clamp(F.x(q + 0.5), F.M.l + r, R - r), y, 5);
    }

    const near = sm.list.filter(([z]) => Math.abs(((z - cur.a) % PER + PER + 48) % PER - 48) <= 8).length / Math.max(1, sm.list.length);
    // what the model looks at: one line each
    const often = sm.days ? sm.on ? `${sm.on === sm.days ? "Every day" : `${sm.on} of ${sm.days} days`}, ${near >= 0.6 ? "same time" : "varied times"}` : `New, not in the last ${sm.days} days` : "First day of data";
    const short = cur.app === "cool" && S.hvacAttr(d0).cyc.short, long = `${S.dur(cur.len)}, from ${S.hhmm(cur.a)}`;
    const clues = cur.dip ? [["Power", `Down to ${kwT(cur.inc)}`], ["Shape", "Dips below zero"], ["Length", long], ["Repeats", often]]
      : [["Power", `${C.rise > 2 ? "Climbs" : "Jumps"} ${f1(cur.inc)} kW in ${S.dur(C.rise)}`],
        ["Shape", C.cycles > 1 ? `${short && C.cycles / (cur.len / 4) >= 0.8 ? "Cycles too often" : "Cycles"}, ${C.cycles} times` : cur.len <= 3 ? "One short burst" : cur.taper ? "Flat, then eases off" : cur.sd / cur.inc < 0.1 ? "Holds steady" : "Level varies"],
        ["Length", long], ["Repeats", often]];
    if (wx) { const w = tp.slice(a, b), lo = Math.round(Math.min(...w)), hi = Math.round(Math.max(...w)); clues.push(["Weather", `${cur.app === "cool" ? hi >= 80 ? "Hot" : "Warm" : hi <= 45 ? "Cold" : "Cool"}, ${lo === hi ? `${lo}°F` : `${lo} to ${hi}°F`}`]); }
    const P = MLData.app(cur.app);
    sb.innerHTML = `<div class="grp">What the model looks at</div><div class="clu">${clues.map(([t, d], i) => `<button type="button" data-k="${i + 1}" aria-pressed="false"><i class="bdg"><u>${i + 1}</u></i><b>${t}</b><em>${d}</em></button>`).join("")}</div>
      <div class="end" style="--c:${P.color}">${MLIcons(cur.app)}<div><span>Likely end use</span><b>${P.name}</b><em>${SIG[cur.app][2]}</em></div></div>
      <div class="grp">Signatures it compares</div><div class="sigs" style="--c:${P.color}">${Object.entries(SIG).map(([id, [n, d]]) => `<button type="button" data-g="${id}" aria-label="${MLData.app(id).name}: ${SIG[id][2]}"${id === cur.app ? ' class="hit-s"' : ""}><svg viewBox="-1 0 50 20" aria-hidden="true"><path class="f" d="${d}${id === "solar" ? "V20H0Z" : "Z"}"/><path d="${d}"/></svg>${n}</button>`).join("")}</div><p class="sig-d"></p>
      ${sm.list.length ? '<div class="mini big"></div>' : ""}`;
    const say = (id) => { $(".sig-d", sb).innerHTML = id === cur.app ? "Point to a signature to see how it behaves." : `<b>${MLData.app(id).name}:</b> ${SIG[id][2].charAt(0).toLowerCase() + SIG[id][2].slice(1)}`; }; say(cur.app);
    sb.querySelectorAll("[data-g]").forEach(z => { ["mouseenter", "focus", "click"].forEach(e => z.addEventListener(e, () => say(z.dataset.g))); ["mouseleave", "blur"].forEach(e => z.addEventListener(e, () => say(cur.app))); });
    // the overlay of similar ones is extra: shown only where the panel has room for it
    if (sm.list.length) { const m = $(".mini", sb), sd = q$("#mx-side"); lineup(m, d0, cur, sm.list); if (sd.scrollHeight > sd.clientHeight) m.remove(); }
    let on = null; const focus = (id) => { for (const z in A) A[z].classList.toggle("mute", id != null && +z !== +id); };
    sb.querySelectorAll("[data-k]").forEach(z => { const id = z.dataset.k;
      z.addEventListener("click", () => { on = on === id ? null : id; focus(on); sb.querySelectorAll("[data-k]").forEach(y => y.setAttribute("aria-pressed", y.dataset.k === on)); });
      z.addEventListener("mouseenter", () => focus(id)); z.addEventListener("mouseleave", () => focus(on)); });
    requestAnimationFrame(() => Object.values(A).forEach(z => z.classList.add("on")));
  }
  /* this pattern drawn over its look-alikes, lined up at the start (or by time of day for the solar dip) */
  function lineup(h, d0, cur, list) {
    const pad = 4, near = list.slice(-20), len = cur.dip ? PER : Math.min(PER, Math.max(cur.len, S.quant(near.map(([a, b]) => b - a), 0.9)) + pad * 2);
    const cut = (a) => { const i0 = cur.dip ? Math.floor(a / PER) * PER : a - pad, z = cur.dip ? 0 : S.median([1, 2, 3, 4].map(q => d0.net[Math.max(0, a - q)])); return Array.from({ length: Math.min(len, MLData.N - i0) }, (_, i) => (d0.net[Math.max(0, i0 + i)] - z) * KW); };
    const me = cut(cur.a), all = near.map(([a]) => cut(a)), hi = Math.max(1, ...me, S.quant(all.flat(), 0.995)), low = Math.min(0, ...me, S.quant(all.flat(), 0.005));
    h.innerHTML = `<div class="mk"><span><i class="ln" style="background:#0a0f16"></i>This one</span><span><i class="ln" style="background:#f0a020"></i>Similar ones${list.length > 20 ? ", latest 20" : ""}</span></div><div class="mc"></div>`;
    const F = V.Frame($(".mc", h), { y0: Math.floor(low), y1: V.niceMax(hi), tick: hi - low > 9 ? 5 : hi - low > 4 ? 2 : 1, n: len, hours: false, k: k(), t: Math.round(10 * k()), m: { l: 36 * k(), r: 6 }, label: "This pattern over similar ones" });
    const id = "lc" + Math.random().toString(36).slice(2, 7), c = G("clipPath", { id }, F.s); G("rect", { x: F.M.l, y: F.M.t, width: F.w, height: F.h }, c); F.body.setAttribute("clip-path", `url(#${id})`);
    all.forEach(z => G("path", { d: V.stepPath(z, F.x, F.y), class: "lu" }, F.body)); G("path", { d: V.stepPath(me, F.x, F.y), class: "lu-me" }, F.body);
    const y = F.M.t + F.h + 16 * k(); if (cur.dip) [0, 12, 24].forEach(t => T(F.grid, F.x(t * 4), y, V.clock(t), "", t === 0 ? "start" : t === 24 ? "end" : "middle")); else { T(F.grid, F.x(pad), y, "Start", "", "middle"); const e = Math.max(1, Math.floor((len - pad) / 4)); if (e * 4 + pad <= len) T(F.grid, F.x(e * 4 + pad), y, `+${e}h`, "", F.x(e * 4 + pad) > F.M.l + F.w - 14 ? "end" : "middle"); }
  }

  /* ---------- Stage 4: disaggregation ---------- */
  function stageDisagg(viz, sb) {
    const d0 = D(), day = st.day, ids = MLData.APPS.filter(a => S.present(d0).includes(a.id)), v = Object.fromEntries(ids.map(a => [a.id, V.slice(d0.wh[a.id], day)])), gross = V.slice(d0.gross, day), net = V.slice(d0.net, day), sol = d0.solar ? V.slice(d0.solar, day) : null, zero = net.map(() => 0);
    const L = dayLayout(viz, `<span class="ky"><i class="k-l"></i>Meter total</span>${sol ? `<span class="ky"><i class="k-g"></i>Total used in the home</span>` : ""}`, "When each one ran. Darker means more power.");
    const F = ctx.frame = V.Frame(L.c, { ...domain(), k: k(), t: Math.round(24 * k()), unit: "kW", label: "Appliance-level disaggregation" });
    const under = curve(F, net).parentNode, unders = [...under.children], paths = {}, lbl = G("g", { class: "lb" }, F.over);
    ids.forEach(a => paths[a.id] = G("path", { fill: a.color, class: "ly", stroke: V.lineOf(a.color), "stroke-width": 0.75 }, F.body));
    if (sol) paths.solar = G("path", { fill: MLData.SOLAR.color, class: "ly", stroke: V.lineOf(MLData.SOLAR.color), "stroke-width": 0.75, d: V.bandPath(sol.map(x => -x), zero, F.x, F.y) }, F.body);
    if (sol) G("path", { d: V.stepPath(gross, F.x, F.y), class: "gross" }, F.body);
    F.body.append(unders[unders.length - 1]); // the meter signal stays on top throughout
    missingBand(F);
    const target = () => { let base = zero; const o = {}; ids.forEach(a => { const h = st.hidden.has(a.id), hi = h ? base : base.map((x, q) => x + v[a.id][q]); o[a.id] = st.iso === a.id ? [zero, v[a.id]] : [base, hi]; base = hi; }); return o; };
    let cur = target(), hov = null;
    const put = (o) => ids.forEach(a => paths[a.id].setAttribute("d", V.bandPath(o[a.id][0], o[a.id][1], F.x, F.y)));
    const tone = () => { for (const id in paths) paths[id].style.opacity = st.hidden.has(id) ? 0 : st.iso ? (st.iso === id ? 1 : 0.07) : hov && hov !== id ? 0.35 : 0.88; };
    const labels = () => {
      lbl.innerHTML = ""; if (st.iso) return; const o = cur;
      ids.forEach(a => { if (st.hidden.has(a.id)) return; const wpx = a.name.length * 6.6 * k() + 12, w = Math.ceil(wpx / F.w * PER / 2); let best = 0, bq = 0, by = 0; for (let q = w; q < PER - w; q++) { let top = -1e9, bot = 1e9; for (let z = q - w; z <= q + w; z++) { const y0 = F.y(o[a.id][1][z]), y1 = F.y(o[a.id][0][z]); top = Math.max(top, y0); bot = Math.min(bot, y1); } if (bot - top > best) { best = bot - top; bq = q; by = (top + bot) / 2; } } if (best > 15 * k()) T(lbl, F.x(bq + 0.5), by + 4, a.name, "in", "middle"); });
      if (sol) { const q = sol.indexOf(Math.max(...sol)); if (sol[q] > 1.5) T(lbl, F.x(q), Math.min(F.y(-sol[q]) + 16, F.M.t + F.h - 4), "Solar generation", "halo dimt", "middle"); }
    };
    const move = () => { if (stop) stop(); const a = cur, b = target(); lbl.style.opacity = 0; tone(); stop = V.animate(300, (t) => { const e = V.ease(t), o = {}; ids.forEach(({ id }) => o[id] = [0, 1].map(j => a[id][j].map((x, q) => x + (b[id][j][q] - x) * e))); put(o); if (t === 1) cur = b; }, () => { cur = b; put(b); labels(); lbl.style.opacity = 1; }); panel(); strip(); };
    const iso = (id) => { st.iso = st.iso === id ? null : id; move(); }, tog = (id) => { st.hidden.has(id) ? st.hidden.delete(id) : st.hidden.add(id); if (st.iso === id) st.iso = null; move(); };
    const pick = (q, e) => { const y = F.y1 - (e.clientY - r.getBoundingClientRect().top) / F.h * (F.y1 - F.y0); if (st.iso) return null; if (y < 0) return sol && -y < sol[q] ? "solar" : null; const a = ids.find(z => !st.hidden.has(z.id) && y >= cur[z.id][0][q] && y < cur[z.id][1][q]); return a ? a.id : null; };
    const r = F.hover((q, e) => { const h = pick(q, e); if (h !== hov) { hov = h; tone(); } const i = day * PER + q; if (d0.missing[i]) return { html: `<b class="mono">${S.hhmm(q)}</b><div>No data received</div>` }; return { v: net[q], html: `<b class="mono">${S.hhmm(q)}</b><table class="tt">${[...ids].reverse().filter(a => v[a.id][q] > 0.004).map(a => `<tr${a.id === hov || a.id === st.iso ? ' class="on"' : ""}><td><i style="background:${a.color}"></i>${a.name}</td><td>${v[a.id][q].toFixed(2)}</td></tr>`).join("")}${sol ? `<tr class="sum"><td>Total used</td><td>${gross[q].toFixed(2)}</td></tr><tr><td><i style="background:${MLData.SOLAR.color}"></i>Solar generation</td><td>−${sol[q].toFixed(2)}</td></tr>` : ""}<tr class="sum"><td>Meter total, kW</td><td>${net[q].toFixed(2).replace("-", "−")}</td></tr></table>` }; });
    r.addEventListener("mouseleave", () => { hov = null; tone(); }); r.addEventListener("click", e => { const q = clamp(Math.floor((e.clientX - r.getBoundingClientRect().left) / F.w * PER), 0, PER - 1), h = pick(q, e); if (st.iso) iso(st.iso); else if (h && h !== "solar") iso(h); });
    // operation strip: one row per appliance on the same time axis
    const rows = [...ids].reverse().concat(sol ? [MLData.SOLAR] : []);
    const cvs = []; const strip = () => { cvs.forEach(([id, c, t]) => { const off = st.hidden.has(id) || (st.iso && st.iso !== id); c.style.opacity = off ? 0.2 : 1; t.style.opacity = off ? 0.4 : 1; }); };
    { const b = L.s.getBoundingClientRect(), H = Math.floor(b.height) - 4, rh = H / rows.length, os = svgEl("svg", { width: Math.floor(b.width), height: H + 4, class: "ov" });
      rows.forEach((a, j) => { const c = el("canvas", { class: "hm-cv", "aria-hidden": "true" }); c.style.left = F.M.l + "px"; c.style.top = 2 + j * rh + "px"; L.s.append(c); V.paint(c, F.w, Math.max(4, Math.floor(rh - 3)), V.shader(d0, a.id), day * PER, 1); const g = G("g", {}, os); cvs.push([a.id, c, g]); G("rect", { x: F.M.l - 12, y: 2 + j * rh, width: 4, height: Math.max(4, Math.floor(rh - 3)), fill: a.color }, g); const h = G("rect", { x: 0, y: 2 + j * rh, width: F.W, height: rh, class: "hit" }, g); hoverable(h, `<b>${a.name}</b><div>${f1(S.kwh(S.at(d0, a.id), day))} kWh</div>`); if (a.id !== "solar") h.addEventListener("click", () => iso(a.id)); });
      L.s.append(os); }
    const gE = S.kwh(d0.gross, day), nE = S.kwh(d0.net, day);
    function panel() {
      const I = st.iso, iv = I && v[I], on = I && iv.filter(x => x > Math.max(0.05, Math.max(...iv) * 0.15)).length;
      sb.innerHTML = `<div class="grp cols"><span>Appliance</span><span>kWh</span><span>Share</span></div><div class="lys">${[...ids].reverse().map(a => { const e = S.kwh(d0.wh[a.id], day), off = st.hidden.has(a.id), idle = e < 0.05; return `<div class="ly-r${off || idle ? " off" : ""}${I === a.id ? " on" : ""}"><button type="button" class="sw" data-t="${a.id}" aria-pressed="${!off}" aria-label="Show ${a.name}" style="--c:${a.color}"></button><button type="button" class="nm" data-i="${a.id}" aria-pressed="${I === a.id}"${idle ? " disabled" : ""}>${a.name}</button><b>${idle ? "0" : f1(e)}</b><b>${idle ? "Off" : Math.round(e / gE * 100) + "%"}</b></div>`; }).join("")}</div>
        <div class="grp">${I ? MLData.app(I).name : "Total"}</div>${I ? row("Highest use", `${kwT(Math.max(...iv))} at ${S.hhmm(iv.indexOf(Math.max(...iv)))}`) + row("Time running", S.dur(on)) + `<p class="note">Click it again to see everything.</p>`
          : sol ? row("Used in the home", f1(gE) + " kWh") + row(`<i class="sq" style="background:${MLData.SOLAR.color}"></i>Solar generation`, `−${f1(S.kwh(d0.solar, day))} kWh`) + row("Meter total", f1(nE).replace("-", "−") + " kWh") : row("Meter total", f1(nE) + " kWh")}`;
      sb.querySelectorAll("[data-t]").forEach(b => b.addEventListener("click", () => tog(b.dataset.t))); sb.querySelectorAll("[data-i]").forEach(b => { b.addEventListener("click", () => { st.hidden.delete(b.dataset.i); iso(b.dataset.i); }); b.addEventListener("mouseenter", () => { hov = b.dataset.i; tone(); }); b.addEventListener("mouseleave", () => { hov = null; tone(); }); });
    }
    put(cur); tone(); labels(); panel(); strip();
    const fills = unders.slice(0, -1); fills.forEach(f => f.style.opacity = 0);
    // reveal: each load takes its color in place, inside the original signal
    ctx.enter = ctx.replay = () => {
      if (stop) { const s0 = stop; stop = null; s0(); } st.iso = null; st.hidden = new Set(); cur = target(); put(cur); panel(); strip(); lbl.style.opacity = 0;
      const seq = [...ids.map(a => a.id), ...(sol ? ["solar"] : [])], nS = seq.length, z = 0.4; root.classList.add("no-tr");
      stop = V.animate(1400, (t) => { seq.forEach((id, i) => { const s = (1 - z) * i / Math.max(1, nS - 1); paths[id].style.opacity = 0.88 * V.ease(clamp((t - s) / z, 0, 1)); }); fills.forEach(f => f.style.opacity = 1 - V.ease(clamp((t - 0.3) / 0.7, 0, 1))); }, () => { root.classList.remove("no-tr"); tone(); labels(); lbl.style.opacity = 1; });
    };
  }

  /* ---------- Stage 5: one appliance over the year ---------- */
  function stageAttributes(viz, sb) {
    const d0 = D(), ids = MLData.APPS.map(a => a.id).filter(id => id !== "other" && S.present(d0).includes(id)).concat(d0.solar ? ["solar"] : []); if (!ids.includes(st.app)) st.app = ids[0];
    const a = st.app, A = MLData.app(a), both = st.mode === "compare";
    const lg = (id) => V.legend([id === "net" ? { stops: V.RAMP, title: "Meter total, kW", neg: !!d0.solar } : { stops: V.appRamp(A.color), title: A.name + ", kW", max: V.maxOf(id) }]);
    viz.innerHTML = `<div class="yr"><div class="dy-t"><div class="chs" role="group" aria-label="Appliance">${ids.map(z => `<button type="button" data-a="${z}" aria-pressed="${z === a}"><i class="sq" style="background:${MLData.app(z).color}"></i>${MLData.app(z).name}</button>`).join("")}</div><button type="button" class="mb" id="mx-both" aria-pressed="${both}">${both ? "Hide meter total" : "Show next to meter total"}</button></div>
      <div class="hms${both ? " two" : ""}">${both ? `<div><div class="cm-t"><b>Meter total</b></div><div class="hmr"><div class="hm-host"></div>${lg("net")}</div></div><div><div class="cm-t"><b>${A.name}</b></div><div class="hmr"><div class="hm-host"></div>${lg(a)}</div></div>` : `<div class="hmr"><div class="hm-host"></div>${lg(a)}</div>`}</div></div>`;
    viz.querySelectorAll("[data-a]").forEach(b => b.addEventListener("click", () => { st.app = b.dataset.a; render(); q$(`[data-a="${st.app}"]`).focus({ preventScroll: true }); }));
    $("#mx-both", viz).addEventListener("click", () => { st.mode = both ? "single" : "compare"; render(); q$("#mx-both").focus({ preventScroll: true }); });
    const hosts = viz.querySelectorAll(".hm-host"), hs = [], ap = S.at(d0, a);
    const tipX = (i) => `<table class="tt"><tr class="on"><td>${A.name}</td><td>${(ap[i] * KW).toFixed(2)} kW</td></tr><tr><td>Meter total</td><td>${(d0.net[i] * KW).toFixed(2).replace("-", "−")} kW</td></tr></table>`;
    const mk = (h, id) => { const z = V.AnnualHeatmap(h, { shade: V.shader(d0, id), sel: st.day, k: k(), label: `Annual heatmap, ${id === "net" ? "meter total" : A.name}`, onHover: (i, e) => { hs.forEach(o => o !== z && o.hover(i)); heatTip(d0, i, e, tipX); }, onSelect: (d) => { st.day = d; st.ev = null; hs.forEach(o => o.select(d)); q$("#mx-date").textContent = dateY(d); } }); hs.push(z); return z; };
    if (both) mk(hosts[0], "net"); const H = mk(hosts[both ? 1 : 0], a); ctx.heat = hs[0];

    const e = S.kwh(ap, 0, DAYS), tot = S.kwh(d0.gross, 0, DAYS), used = att("energy", "Used in the year", n0(e) + " kWh"), share = att("share", "Share of the home's use", Math.round(e / tot * 100) + "%"), perDay = (x, y) => S.kwh(ap, x, y) / (y - x), jja = perDay(151, 243), win = (S.kwh(ap, 0, 59) + S.kwh(ap, 334, DAYS)) / 90;
    let p = "", html = "", mini = (h) => prof(h, [["Use by hour of day", S.profile24(d0, a), A.color]]);
    if (a === "ev") {
      const E = S.evAttr(d0), c = E.changed;
      if (E.first > 1) H.mark(E.first, `First charge at home, ${dm(E.first)}`); if (c) H.mark(c.d, `Charging time changes, ${dm(c.d)}`);
      p = `Each line is a charging session.${E.first > 1 ? ` The first one is on ${dm(E.first)}.` : ""}${c ? ` From ${dm(c.d)}, it usually runs ${E.win} instead of ${E.winBefore}.` : ""}`;
      html = grp("Equipment", att("type", "Charger type", E.type === "L2" ? "Level 2" : "Level 1") + att("power", "Charger amplitude", f1(E.kw) + " kW") + (E.first > 1 ? att("count", "First charge at home", dm(E.first)) : ""))
        + grp("Use", used + share + att("cycle", "Charging sessions per week", E.perWeek) + att("length", "Charging time per week", S.dur(E.hrsWeek)) + att("length", "Average session", S.dur(E.dur)) + att("time", "Usual time", E.win));
      if (c) mini = (h) => prof(h, [["Before " + dm(c.d), S.profile24(d0, "ev", E.first, c.d), V.GRAY], ["After", S.profile24(d0, "ev", c.d), A.color]]);
    } else if (a === "cool" || a === "heat") {
      const Z = S.hvacAttr(d0), M = Z[a], warm = a === "cool", hp = !!d0.premise.hp, X = S.effAttr(d0, a), bad = X.eff !== "High";
      p = X.range && warm ? "This air conditioner turns on and off too often. Each start uses full power before much cooling happens, so it takes more energy to cool the home."
        : hp ? warm ? "The heat pump cools the home when it is warm outside." : "The heat pump heats the home when it is cold outside. Backup heat helps on the coldest days." : warm ? "Cooling runs when it is warm outside." : "Heating runs when it is cold outside.";
      html = grp("Efficiency", att(bad ? "alert" : "check", `${A.name} efficiency`, X.eff, bad ? "warn" : "") + att("cycle", "Short cycling", X.range ? `${X.range}, ${X.sc} of 12 months` : "None", X.range ? "warn" : "")
          + (X.range ? att("lost", "Energy lost at start-up", `${n0(Z.cyc.lost)} kWh`, "warn") : "") + att("sat", "Saturation", X.temp == null ? "None" : `At ${X.temp}°F`) + att("trend", "Degradation", "Needs 3 years of data", "na"))
        + grp("Equipment", (hp ? att("pump", "Heat pump", "Detected", "key") : "") + (warm ? "" : att("fuel", "Heating fuel type", "Electric")) + att("thermo", "Smart thermostat", d0.premise.smart ? "Detected" : "Not detected"))
        + grp("Use", used + share + (M ? att("power", "Power when running", f1(M.kw) + " kW") + (hp && !warm ? att("heat", "Backup heat", `${n0(Z.aux)} kWh`) : "") + att("weather", `Each 1°F ${warm ? "warmer" : "colder"} adds`, `${f1(Math.abs(M.fit.b))} kWh a day`) : ""));
      mini = (h) => scatter(h, Z.pts, a);
    } else if (a === "wh") {
      const W = S.whAttr(d0);
      p = "The tank reheats in short bursts, mostly in the morning and evening.";
      html = grp("Equipment", att("wh", "Water heater type", "Thermostat") + att("power", "Water heater rating", f1(W.kw) + " kW"))
        + grp("Use", used + share + att("cycle", "Runs per day", f1(W.runs)) + att("time", "Usual morning start", S.hhmm(W.am)) + att("time", "Usual evening start", S.hhmm(W.pm)));
    } else if (a === "pool") {
      const O = S.poolAttr(d0), closed = S.kwh(ap, 0, 59) < 1;
      p = closed ? "The pump runs on a daily schedule while the pool is open and is off in winter." : "The pump runs on a daily schedule, with longer hours in summer.";
      html = grp("Equipment", att("pool", "Pool pump type", "Single speed") + att("power", "Pool pump amplitude", f1(O.kw) + " kW"))
        + grp("Use", used + share + att("cycle", "Runs per day", f1(O.runs)) + att("time", "Usual start", S.hhmm(O.start)) + att("length", "Hours per day in summer", f1(O.summer)));
    } else if (a === "solar") {
      const O = S.solarAttr(d0);
      p = "The panels generate during daylight. What the home does not use goes back to the grid.";
      html = grp("Equipment", att("solar", "Generation capacity", f1(d0.premise.solar.kwp) + " kW") + att("power", "Highest output", f1(O.peak) + " kW"))
        + grp("Use", att("energy", "Generated in the year", n0(O.kwh) + " kWh") + att("home", "Used in the home", `${n0(O.self)} kWh`) + att("grid", "Sent to the grid", `${n0(O.exp)} kWh`));
      mini = (h) => prof(h, [["June", S.profile24(d0, "solar", 151, 181), A.color], ["December", S.profile24(d0, "solar", 334, 365), V.GRAY]]);
    } else if (a === "ao") {
      p = "This is power the home uses all the time, such as routers, clocks and devices on standby.";
      html = used + share + att("power", "Average power", Math.round(e / DAYS / 24 * 1000) + " W"); mini = null;
    } else if (a === "ref") {
      p = "The refrigerator cycles on and off all day, every day.";
      html = used + share + att("power", "Average power", Math.round(e / DAYS / 24 * 1000) + " W") + att("summer", "Per day in summer", jja.toFixed(2) + " kWh") + att("winter", "Per day in winter", win.toFixed(2) + " kWh");
    } else if (a === "light") {
      p = "Lights are on in the morning and evening, and for longer in winter.";
      html = used + share + att("summer", "Per day in summer", jja.toFixed(2) + " kWh") + att("winter", "Per day in winter", win.toFixed(2) + " kWh");
    }
    q$(".side-h h2").textContent = `${A.name} attributes`; q$(".side-h p").textContent = p;
    sb.innerHTML = `<div class="ats">${html}</div>${mini ? '<div class="mini"></div>' : ""}`; if (mini) mini($(".mini", sb));
  }
  const miniKey = (h, l) => h.insertAdjacentHTML("beforeend", `<div class="mk">${l.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div><div class="mc"></div>`);
  function prof(h, series) {
    miniKey(h, series.map(s => [s[0], s[2]])); const mx = Math.max(...series.flatMap(s => s[1])), F = V.Frame($(".mc", h), { y1: Math.max(0.1, Math.ceil(mx * 20) / 20), tick: mx > 0.25 ? 0.2 : 0.1, n: 24, hours: false, k: k(), t: Math.round(10 * k()), m: { l: 36 * k(), r: 4 }, fy: v => Math.round(v * 100) + "%", label: "24-hour profile" });
    [0, 6, 12, 18, 24].forEach(t => T(F.grid, F.x(t), F.M.t + F.h + 16 * k(), V.clock(t), "", t === 0 ? "start" : t === 24 ? "end" : "middle"));
    series.forEach(([, v, c]) => { G("path", { d: V.bandPath(v.map(() => 0), v, F.x, F.y), fill: c, opacity: series.length > 1 ? 0.4 : 0.6 }, F.body); G("path", { d: V.stepPath(v, F.x, F.y), fill: "none", stroke: V.lineOf(c), "stroke-width": 1.5 }, F.body); });
    F.hover(q => ({ html: `<b class="mono">${V.clock(q)}</b>${series.map(s => `<div>${series.length > 1 ? s[0] + ": " : ""}${(s[1][q] * 100).toFixed(1)}%</div>`).join("")}` }));
  }
  function scatter(h, all, id) {
    const c = MLData.app(id).color, y = (p) => id === "cool" ? p.c : p.h, pts = all.filter(p => !p.away && y(p) > 0.5), mx = Math.max(...pts.map(y)), t0 = Math.floor(Math.min(...pts.map(p => p.t)) / 10) * 10, t1 = Math.ceil(Math.max(...pts.map(p => p.t)) / 10) * 10;
    miniKey(h, [["kWh per day, by outdoor temperature", c]]);
    const F = V.Frame($(".mc", h), { y1: Math.ceil(mx / 20) * 20, tick: mx > 100 ? 50 : 20, n: t1 - t0, hours: false, k: k(), t: Math.round(10 * k()), m: { l: 36 * k(), r: 6 }, label: "Daily energy against mean outdoor temperature" });
    for (let t = t0; t <= t1; t += 20) T(F.grid, F.x(t - t0), F.M.t + F.h + 16 * k(), t + "°F", "", t === t0 ? "start" : t === t1 ? "end" : "middle");
    pts.forEach(p => hoverable(G("circle", { cx: F.x(p.t - t0), cy: F.y(y(p)), r: 2.6, fill: c, opacity: 0.72 }, F.body), `<b>${S.dLong(p.d)}</b><div>${Math.round(p.t)}°F, ${f1(y(p))} kWh</div>`));
  }

  /* ---------- the day's readings as a table ---------- */
  function table(show) {
    const d = q$("#mx-drawer"); if (!show) { d.hidden = true; return; }
    const d0 = D(), i0 = st.day * PER;
    d.hidden = false;
    d.innerHTML = `<div class="dr-h"><h3>${dateY(st.day)}</h3><button type="button" class="mb" id="dr-x">Close</button></div><div class="dr-b"><table class="ct"><thead><tr><th>Time</th><th>Average kW</th><th>Outdoor °F</th></tr></thead><tbody>${Array.from({ length: PER }, (_, q) => `<tr><td>${S.hhmm(q)}</td><td>${d0.missing[i0 + q] ? "No reading" : (d0.net[i0 + q] * KW).toFixed(2).replace("-", "−")}</td><td>${d0.temp[i0 + q].toFixed(0)}</td></tr>`).join("")}</tbody></table></div>`;
    $("#dr-x", d).addEventListener("click", () => table(false)); $("#dr-x", d).focus({ preventScroll: true });
  }
  return { open, state: st, go, setPremise, setDay };
})();

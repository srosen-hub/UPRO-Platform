/* ---------- ML Intelligence Explorer · shell, state and the six stages ---------- */
const MLExplorer = (() => {
  const PORTAL = typeof openEngine === "function"; // false on the standalone page, which has nothing to link out to
  const { PER, DAYS, N } = MLData, S = MLStats, V = MLViz, G = V.G, T = V.T, KW = S.KW;
  const STAGES = [
    { nav: "Annual usage", h: "A year of energy consumption", p: "Every interval tells part of the story. Together, they reveal how energy is consumed across a home, throughout the day and across seasons." },
    { nav: "Daily signal", h: "Inside a single day", p: "A smart meter records the combined consumption of every electrical load operating within the home." },
    { nav: "Features", h: "Recognizing energy signatures", p: "Bidgely's models analyze electrical, temporal and behavioral patterns to distinguish individual loads within aggregate consumption." },
    { nav: "Disaggregation", h: "From one meter to individual appliances", p: "Bidgely estimates the contribution of individual appliances and distributed energy resources from aggregate meter data." },
    { nav: "Appliance intelligence", h: "Beyond energy consumption", p: "Individual appliance signatures reveal how equipment operates, when it is used and how consumption changes over time." },
    { nav: "Outcomes", h: "One foundation of intelligence. Multiple utility decisions.", p: "Engines translate appliance estimates into use case-ready insights. APIs and MCPs deliver them to every channel and agent." },
  ];
  const PAIRS = [["evwh", "EV charging vs. water heating"], ["hvpool", "HVAC cycling vs. pool pump"], ["evmix", "EV charging alone vs. overlapping loads"]];
  const st = { premise: "ev", day: null, stage: 0, ev: null, cmp: null, hidden: new Set(), iso: null, app: null, view: "app", mode: "single", eng: "bill", present: false, temp: false };
  let root = null, stop = null, ctx = {}, opener = null, timers = [];
  const D = () => MLData.get(st.premise), big = () => innerWidth >= 1700 && innerHeight >= 940, k = () => (st.present ? 1.14 : 1) * (big() ? 1.14 : 1), q$ = (s) => $(s, root);
  const row = (a, b, x = "") => `<div class="r"${x}><span>${a}</span><b>${b}</b></div>`;
  const f1 = (v) => v.toFixed(1), kwT = (v) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)} kW`;
  const dateY = (d) => `${S.dLong(d)} 2025`;

  /* ---------- shell ---------- */
  function build() {
    root = el("div", { id: "mlx", class: "mlx", role: "dialog", "aria-modal": "true", "aria-label": "Load Disaggregation explorer", hidden: "" });
    root.innerHTML = `
      <header class="mx-top">
        <img class="mx-logo" src="${BIDGELY_LOGO}" alt="Bidgely"><span class="mx-prod">UtilityAI Pro</span><i class="mx-sep"></i>
        <div class="mx-title"><span class="mx-eye">Core Machine Learning Models</span>
          ${!PORTAL ? '<b class="mx-model">Load Disaggregation</b>' : `<div class="pop"><button type="button" class="mx-model" id="mx-model" aria-haspopup="true" aria-expanded="false">Load Disaggregation<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg></button>
          <div class="pop-m" id="mx-model-m" hidden>${MODEL_TABS.map(t => `<button type="button" data-tab="${t.id}"${t.id === "disagg" ? ' aria-current="true"' : ""}>${esc(NODES["m-" + t.id].name)}</button>`).join("")}</div></div>`}</div>
        <span class="mx-sp"></span>
        <button type="button" class="mb" id="mx-spec">Model specification</button>
        <button type="button" class="mb" id="mx-present" aria-pressed="false">Present</button>
        ${PORTAL ? '<button type="button" class="mb" id="mx-back">← Back to Platform</button>' : ""}
      </header>
      <nav class="mx-steps" aria-label="Stages">${STAGES.map((s, i) => `<button type="button" data-s="${i}">${s.nav}</button>`).join("")}</nav>
      <main class="mx-main"><div class="mx-viz" id="mx-viz"></div><aside class="mx-side" id="mx-side" aria-live="polite"></aside></main>
      <footer class="mx-foot">
        <div class="pop up"><button type="button" class="mb" id="mx-prem" aria-haspopup="true" aria-expanded="false"></button><div class="pop-m wide" id="mx-prem-m" hidden></div></div>
        <span class="mx-date" id="mx-date"></span>
        <button type="button" class="mb q" id="mx-reset">Reset</button><button type="button" class="mb q" id="mx-replay">Replay</button>
        <span class="mx-syn">Synthetic demonstration data</span><span class="mx-sp"></span>
        <button type="button" class="mb q" id="mx-exit" hidden>Exit presentation</button>
        <button type="button" class="mb" id="mx-prev">Previous</button><button type="button" class="mb pri" id="mx-next">Next →</button>
      </footer>
      <div class="mx-drawer" id="mx-drawer" role="region" aria-label="Model specification" hidden></div>`;
    document.body.append(root);
    root.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => go(+b.dataset.s)));
    q$("#mx-prev").addEventListener("click", () => go(st.stage - 1)); q$("#mx-next").addEventListener("click", () => go(st.stage + 1));
    if (PORTAL) { q$("#mx-back").addEventListener("click", close); menu("#mx-model", "#mx-model-m"); }
    q$("#mx-present").addEventListener("click", () => present(true)); q$("#mx-exit").addEventListener("click", () => present(false));
    q$("#mx-spec").addEventListener("click", () => drawer("spec"));
    q$("#mx-replay").addEventListener("click", () => ctx.replay && ctx.replay());
    q$("#mx-reset").addEventListener("click", reset);
    menu("#mx-prem", "#mx-prem-m");
    root.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { closeMenus(); if (b.dataset.tab !== "disagg") openModel(b.dataset.tab); }));
    document.addEventListener("click", e => { if (!e.target.closest(".pop")) closeMenus(); });
    document.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && st.present) present(false); });
    let z; addEventListener("resize", () => { if (root.hidden) return; clearTimeout(z); z = setTimeout(() => render(false), 120); });
  }
  function menu(b, m) { q$(b).addEventListener("click", () => { const o = q$(m).hidden; closeMenus(); q$(m).hidden = !o; q$(b).setAttribute("aria-expanded", o); }); }
  function closeMenus() { if (!root) return; root.querySelectorAll(".pop-m").forEach(m => m.hidden = true); root.querySelectorAll("[aria-haspopup]").forEach(b => b.setAttribute("aria-expanded", "false")); }
  function key(e) {
    if (!root || root.hidden || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target.tagName;
    if (e.key === "Escape") { if (!q$("#mx-drawer").hidden) return drawer(null); if (root.querySelector(".pop-m:not([hidden])")) return closeMenus(); if (st.present) return present(false); return PORTAL ? close() : undefined; }
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || !q$("#mx-drawer").hidden) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(st.stage + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(st.stage - 1); }
    else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && st.stage < 5) { e.preventDefault(); setDay(st.day + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "p" || e.key === "P") present(!st.present);
    else if (e.key === "r" || e.key === "R") ctx.replay && ctx.replay();
  }
  const others = () => [...document.body.children].filter(n => n !== root && !["DIALOG", "SCRIPT", "STYLE"].includes(n.tagName) && n.id !== "tip");
  function open(stage) {
    if (!root) build();
    opener = document.activeElement; root.hidden = false; document.body.classList.add("mlx-open"); others().forEach(n => n.inert = true); tip.classList.add("mlx-tip");
    if (st.day == null) defaults();
    if (stage != null) st.stage = stage;
    render(false); if (PORTAL) root.querySelector("[aria-current=step]").focus({ preventScroll: true });
  }
  function close() {
    if (!root || root.hidden) return;
    if (st.present) present(false);
    clear(); drawer(null); hideTip(); root.hidden = true; document.body.classList.remove("mlx-open"); others().forEach(n => n.inert = false); tip.classList.remove("mlx-tip");
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }
  function present(on) {
    st.present = on; root.classList.toggle("present", on); q$("#mx-exit").hidden = !on; q$("#mx-present").setAttribute("aria-pressed", on); drawer(null);
    try { if (on && root.requestFullscreen) root.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (_) {}
    render(false);
  }
  function defaults() { st.day = (S.examples(D()).find(x => x.main) || S.examples(D())[0]).d; st.ev = null; st.cmp = null; st.hidden = new Set(); st.iso = null; st.app = D().solar ? "solar" : MLEngines.apps(D())[0]; st.view = "app"; st.mode = "single"; }
  function reset() { st.premise = "ev"; st.eng = "bill"; defaults(); st.stage = 0; render(false); }
  function setPremise(id) { st.premise = id; defaults(); closeMenus(); render(false); }
  function setDay(d) { st.day = clamp(d, 0, DAYS - 1); st.ev = null; render(false, true); }
  function clear() { if (stop) { const s = stop; stop = null; s(); } timers.forEach(clearTimeout); timers = []; }

  /* move between stages, carrying the annual heatmap into the daily curve and back */
  function go(i) {
    i = clamp(i, 0, 5); if (i === st.stage) return;
    clear();
    const kind = (s) => s === 0 || s === 4 ? "year" : s === 5 ? "eng" : "day", from = kind(st.stage), viz = q$("#mx-viz"), vb = viz.getBoundingClientRect();
    const abs = (h, r) => { const b = h.getBoundingClientRect(); return { x: b.left - vb.left + r.x, y: b.top - vb.top + r.y, w: r.w, h: r.h }; };
    let img = null, a = null, chart = null;
    if (from === "year" && ctx.heat) { img = ctx.heat.cv; a = abs(ctx.heat.host, ctx.heat.rect); }
    if (from === "day" && ctx.frame && ctx.nav && !st.cmp) { const F = ctx.frame; chart = { ...abs(F.host, { x: F.M.l, y: F.M.t, w: F.w * PER / F.n, h: F.h }), F }; a = abs(ctx.nav.host, ctx.nav.rect); }
    st.stage = i; if (i !== 2) st.cmp = null;
    const to = kind(i), day = st.day, Dt = D(), vals = V.slice(Dt.net, day), sh = V.shader(Dt, "net"), cols = vals.map((_, q) => sh(day * PER + q)), rowPos = (day + 0.5) / DAYS;
    render(false);
    if (a && from === "year" && to === "day" && ctx.frame) {
      const F = ctx.frame, c = abs(F.host, { x: F.M.l, y: F.M.t, w: F.w * PER / F.n, h: F.h }), oy = F.host.getBoundingClientRect().top - vb.top, nv = abs(ctx.nav.host, ctx.nav.rect);
      viz.classList.add("moving"); stop = V.morph(viz, { img, from: a, to: nv, row: rowPos, chart: c, vals, cols, y: v => oy + F.y(v), back: false, ms: 1100 }, () => { viz.classList.remove("moving"); if (ctx.enter) ctx.enter(); });
    } else if (chart && to === "year" && ctx.heat) {
      const F = chart.F, h = abs(ctx.heat.host, ctx.heat.rect), oy = chart.y - F.M.t;
      viz.classList.add("moving"); stop = V.morph(viz, { img: ctx.heat.cv, from: h, to: a, row: rowPos, chart, vals, cols, y: v => oy + F.y(v), back: true, ms: 900 }, () => { viz.classList.remove("moving"); if (ctx.enter) ctx.enter(); });
    } else if (ctx.enter) ctx.enter();
  }
  function render(enter, dayOnly) {
    clear(); hideTip(); ctx = {};
    const s = STAGES[st.stage], P = D().premise, side = q$("#mx-side"), viz = q$("#mx-viz");
    viz.className = "mx-viz"; viz.innerHTML = "";
    side.innerHTML = `<div class="side-h"><h2>${s.h}</h2><p>${s.p}</p></div><div class="side-b" id="mx-sb"></div>`;
    root.querySelectorAll("[data-s]").forEach((b, i) => { b.classList.toggle("done", i < st.stage); if (i === st.stage) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    q$("#mx-prev").disabled = st.stage === 0; q$("#mx-next").disabled = st.stage === 5;
    // the profile name would reveal the appliances, so it appears from stage 3 onward
    q$("#mx-prem").innerHTML = `<span>${P.code}</span>${st.stage > 1 ? `<em>${esc(P.name)}</em>` : ""}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 7.5 6 4.5 9 7.5"/></svg>`;
    q$("#mx-prem-m").innerHTML = MLData.PREMISES.map(p => `<button type="button" data-p="${p.id}"${p.id === st.premise ? ' aria-current="true"' : ""}><b>${p.code} · ${esc(p.name)}</b><span>${esc(p.desc)}</span></button>`).join("");
    q$("#mx-prem-m").querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => setPremise(b.dataset.p)));
    q$("#mx-date").textContent = dateY(st.day);
    [stageYear, stageDay, stageFeatures, stageDisagg, stageAttributes, stageEngines][st.stage](viz, q$("#mx-sb"));
    q$("#mx-replay").disabled = !ctx.replay;
    if (dayOnly && ctx.day) ctx.day();
  }

  /* ---------- Stage 1: annual consumption ---------- */
  function heatTip(D1, i, e, extra) {
    if (i == null) return hideTip();
    const d = Math.floor(i / PER), m = D1.missing[i];
    showTip(`<b>${dateY(d)}</b><div class="mono">${S.hhmm(i)} to ${S.hhmm(i + 1)}</div>${m ? "<div>No data received</div>" : extra ? extra(i) : `<div>${kwT(D1.net[i] * KW)}${D1.net[i] < 0 ? " exported" : ""}</div>`}`, e.clientX, e.clientY);
  }
  function stageYear(viz, sb) {
    const d0 = D();
    viz.innerHTML = `<div class="hmr"><div class="hm-host"></div>${V.legend([{ stops: V.RAMP, title: "Average demand, kW", neg: !!d0.solar }])}</div>`;
    ctx.heat = V.AnnualHeatmap($(".hm-host", viz), { shade: V.shader(d0, "net"), sel: st.day, k: k(), onHover: (i, e) => heatTip(d0, i, e), onSelect: (d) => { st.day = d; st.ev = null; go(1); } });
    const rec = S.examples(d0);
    let miss = 0; d0.missing.forEach(m => miss += m);
    sb.innerHTML = `<div class="grp">Dataset</div>${row("Interval observations", N.toLocaleString("en-US"))}${row("Resolution", "15 minutes")}${row("Intervals without data", miss.toLocaleString("en-US"))}
      <div class="grp">Example days</div><div class="recs">${rec.map(r => `<button type="button" data-d="${r.d}" aria-pressed="${r.d === st.day}"><b>${r.label}</b><span>${S.dLong(r.d)}</span></button>`).join("")}</div>
      <p class="note">Highest and lowest are among days with complete data. You can also select any row in the chart.</p>`;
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
    const L = dayLayout(viz, `<span class="cap">Average power demand, 15-minute intervals</span><button type="button" class="mb ov-t" id="mx-temp" aria-pressed="${st.temp}"><i></i>Outdoor temperature</button>`);
    $("#mx-temp", viz).addEventListener("click", () => { st.temp = !st.temp; render(false); q$("#mx-temp").focus({ preventScroll: true }); });
    const F = ctx.frame = V.Frame(L.c, { ...domain(), k: k(), t: Math.round(24 * k()), unit: "kW", m: { r: st.temp ? 52 * k() : 14 }, label: `Daily load curve for ${dateY(st.day)}` });
    curve(F, v); missingBand(F);
    if (F.y0 < 0) T(F.over, F.M.l + 8, F.y(0) + 16, "Net export", "halo dimt");
    if (st.temp) { // second axis on the right, in the color of the line
      const lo = Math.floor(Math.min(...t) / 10) * 10, hi = Math.max(Math.ceil(Math.max(...t) / 10) * 10, lo + 20), x1 = F.M.l + F.w, ty = (z) => F.M.t + (hi - z) / (hi - lo) * F.h, step = hi - lo > 40 ? 10 : 5;
      G("path", { d: t.map((z, i) => `${i ? "L" : "M"}${F.x(i + 0.5).toFixed(1)},${ty(z).toFixed(1)}`).join(""), class: "tmp" }, F.over);
      G("line", { x1, x2: x1, y1: F.M.t, y2: F.M.t + F.h, class: "tmp-x" }, F.grid);
      for (let z = lo; z <= hi; z += step) { G("line", { x1, x2: x1 + 4, y1: ty(z), y2: ty(z), class: "tmp-x" }, F.grid); T(F.grid, x1 + 8, ty(z) + 4, String(z), "tmp-t"); }
      T(F.grid, x1 + 8, F.M.t - 13 * k(), "°F", "tmp-t");
    }
    F.hover(q => { const i = st.day * PER + q; return d0.missing[i] ? { html: `<b class="mono">${S.hhmm(q)}</b><div>No data received</div>` } : { v: v[q], html: `<b class="mono">${S.hhmm(q)} to ${S.hhmm(q + 1)}</b><div>${kwT(v[q])}${v[q] < 0 ? " exported" : ""}</div><div>${(v[q] / 4).toFixed(3).replace("-", "−")} kWh in the interval</div>${st.temp ? `<div>${Math.round(t[q])}°F outdoors</div>` : ""}` }; });
    const ok = v.map((x, q) => [x, q]).filter(([, q]) => !d0.missing[st.day * PER + q]);
    if (ok.length) {
      const mx = ok.reduce((a, b) => b[0] > a[0] ? b : a), mn = ok.reduce((a, b) => b[0] < a[0] ? b : a), e = ok.reduce((a, b) => a + b[0], 0) / 4;
      sb.innerHTML = `<div class="grp">Selected day</div>${row(d0.solar ? "Net energy" : "Energy", f1(e).replace("-", "−") + " kWh")}${row("Highest demand", `${kwT(mx[0])} at ${S.hhmm(mx[1])}`)}${row("Lowest demand", `${kwT(mn[0])} at ${S.hhmm(mn[1])}`)}
        <div class="grp">Context</div>${row("Day type", MLData.isWE(st.day) ? "Weekend" : "Weekday")}${row("Outdoor temperature", `${Math.round(Math.min(...t))} to ${Math.round(Math.max(...t))}°F`)}${S.gaps(d0, st.day) ? row("Intervals without data", S.gaps(d0, st.day)) : ""}
        <p class="note">One value every 15 minutes, with no record of what was running. <button type="button" class="lk" id="mx-tbl">View interval data</button></p>`;
      $("#mx-tbl", sb).addEventListener("click", () => drawer("data"));
    } else sb.innerHTML = `<p class="note">No interval data was received for this day.</p>`;
  }

  /* ---------- Stage 3: signal features ---------- */
  function stageFeatures(viz, sb) {
    const d0 = D(), tg = `<div class="tg" role="group" aria-label="View"><button type="button" data-c="" aria-pressed="${!st.cmp}">Examine event</button><button type="button" data-c="evwh" aria-pressed="${!!st.cmp}">Compare signatures</button></div>`;
    if (st.cmp) return compare(viz, sb, tg);
    const evs = S.events(d0, st.day), lo = st.day * PER;
    const pref = evs.filter(e => e.app === "ev").sort((a, b) => b.e - a.e)[0] || [...evs].sort((a, b) => b.inc / (1 + b.sd) * Math.sqrt(b.len) - a.inc / (1 + a.sd) * Math.sqrt(a.len))[0], cur = evs.find(e => e.id === st.ev) || pref;
    const n = Math.min(PER + 36, Math.max(PER, Math.ceil((Math.max(PER, ...evs.map(e => e.b - lo)) + (evs.some(e => e.b - lo > PER - 4) ? 8 : 0)) / 12) * 12));
    const L = dayLayout(viz, tg, cur ? `Preceding 30 days, same time axis. Outlined: comparable events` : "Preceding 30 days, same time axis");
    L.x.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { st.cmp = b.dataset.c || null; render(false); }));
    const v = V.slice(d0.net, st.day, n), dm = domain(n), F = ctx.frame = V.Frame(L.c, { ...dm, y1: V.niceMax(Math.max(...v, 1.5) * 1.26), n, k: k(), t: 50, unit: "kW", label: "Daily load curve with event measurements" });
    curve(F, v); missingBand(F);
    if (n > PER) { G("line", { x1: F.x(PER), x2: F.x(PER), y1: F.M.t, y2: F.M.t + F.h, class: "mid" }, F.grid); T(F.over, F.x(PER) + 6, F.M.t + 12, S.dLong(st.day + 1).split(" ")[0], "halo dimt"); }
    F.hover(q => ({ v: v[q], html: `<b class="mono">${S.hhmm(q)}</b><div>${kwT(v[q])}</div>` }));
    // event handles above the plot
    const lanes = []; T(F.over, F.M.l - 8, 15, "Events", "dimt", "end");
    evs.forEach(e => {
      const x0 = F.x(e.a - lo), x1 = Math.max(x0 + 8, F.x(e.b - lo)); let l = lanes.findIndex(z => z < x0 - 3); if (l < 0) { l = lanes.length < 3 ? lanes.length : 2; } lanes[l] = x1;
      const g = G("g", { class: "eh" + (cur && e.id === cur.id ? " on" : ""), tabindex: 0, role: "button", "aria-label": `${e.title}, ${S.hhmm(e.a)}` }, F.over), y = 8 + l * 10;
      G("rect", { x: x0, y, width: x1 - x0, height: 5, class: "eh-b" }, g); G("rect", { x: x0 - 5, y: y - 4, width: x1 - x0 + 10, height: 12, class: "hit" }, g);
      const pick = () => { st.ev = e.id; render(false); if (ctx.enter) ctx.enter(); };
      g.addEventListener("click", pick); g.addEventListener("keydown", z => { if (z.key === "Enter" || z.key === " ") { z.preventDefault(); pick(); } });
      hoverable(g, `<b>${e.title}</b><div class="mono">${S.hhmm(e.a)} to ${S.hhmm(e.b)}</div>`);
    });
    // preceding 30 days
    const span = Math.min(30, st.day), sm = cur ? S.similar(d0, cur) : null, sb0 = L.s.getBoundingClientRect(), rh = Math.floor(sb0.height) - 6;
    if (span > 0) {
      const cv = el("canvas", { class: "hm-cv", role: "img", "aria-label": "Preceding 30 days" }); cv.style.left = F.M.l + "px"; cv.style.top = "2px"; L.s.append(cv); V.paint(cv, F.w, rh, V.shader(d0, "net"), (st.day - span) * PER, span, n);
      const os = svgEl("svg", { width: F.W, height: rh + 6, class: "ov" }, L.s); T(os, F.M.l - 8, 12 * k(), S.dLong(st.day - span).split(" ").slice(1).join(" "), "", "end"); T(os, F.M.l - 8, rh, S.dLong(st.day - 1).split(" ").slice(1).join(" "), "", "end");
      ctx.recG = G("g", { class: "an" }, os);
      if (sm) sm.list.forEach(([a, b]) => { const d = Math.floor(a / PER), y = 2 + (d - (st.day - span)) / span * rh; G("rect", { x: F.x(a % PER), y: y - 0.5, width: Math.min(F.x(b - a) - F.x(0), F.M.l + F.w - F.x(a % PER)), height: rh / span + 1, class: "rec" }, ctx.recG); });
    } else L.s.innerHTML = `<p class="note pad">No earlier days in this dataset.</p>`;
    if (!cur) { sb.innerHTML = `<p class="note">No event on this day stands clearly above background demand. Try an adjacent day.</p>`; return; }
    // annotations, attached to the measured values
    const a = cur.a - lo, b = cur.b - lo, xa = F.x(a), xb = F.x(b), wide = xb - xa > 92, seg = v.slice(a, b), base = Array.from({ length: b - a }, (_, i) => cur.bg(cur.a + i)), bgM = (cur.bgA + cur.bgB) / 2;
    const lvl = bgM + cur.inc, yT = Math.max(F.M.t + 12, F.y(Math.max(...seg)) - 16), A = {}, grp = (id) => A[id] = G("g", { class: "an", "data-a": id }, F.over);
    let g = grp("bg"); G("path", { d: V.bandPath(base.map((x, i) => Math.min(x, seg[i])), seg.map((s, i) => Math.max(s, base[i])), F.x, F.y).replace(/([ML])/g, "$1"), transform: `translate(${xa - F.x(0)},0)`, class: "ex-f" }, g);
    G("line", { x1: Math.max(F.M.l, xa - 34), x2: Math.min(F.M.l + F.w, xb + 34), y1: F.y(cur.bgA), y2: F.y(cur.bgB), class: "bgl" }, g);
    const early = xa - 40 < F.M.l + 130 * k(), inside = early && xb + 40 + 130 * k() > F.M.l + F.w; T(g, inside ? xa + (xb - xa) * 0.4 : early ? xb + 40 : xa - 40, Math.min(F.M.t + F.h - 12, (inside ? F.y(cur.bgA + (cur.bgB - cur.bgA) * 0.4) - 5 : F.y(early ? cur.bgB : cur.bgA)) - 7), `Background ${inside ? `${f1(cur.bgA)} to ${f1(cur.bgB)}` : f1(early ? cur.bgB : cur.bgA)} kW`.replace("-", "−"), "halo", early ? "start" : "end");
    g = grp("inc"); const left = !wide && xb + 100 > F.M.l + F.w, xi = wide ? xa + clamp((xb - xa) * 0.17, 12, 90) : left ? xa - 12 : xb + 12; G("path", { d: `M${xi - 4},${F.y(bgM)}h8M${xi},${F.y(bgM)}V${F.y(lvl)}M${xi - 4},${F.y(lvl)}h8`, class: "dim-l" }, g); T(g, xi + (left ? -10 : 10), (F.y(bgM) + F.y(lvl)) / 2 + 5, `+ ${f1(cur.inc)} kW`, "halo strong", left ? "end" : "start");
    g = grp("time"); [xa, xb].forEach(x => G("line", { x1: x, x2: x, y1: yT - 5, y2: F.M.t + F.h, class: "ev-l" }, g));
    if (xb - xa > 150 * k()) { T(g, xa + 6, F.M.t + F.h - 8, S.hhmm(cur.a), "halo mono"); T(g, xb - 6, F.M.t + F.h - 8, S.hhmm(cur.b), "halo mono", "end"); }
    else { const h = 62 * k(); T(g, clamp((xa + xb) / 2, F.M.l + h, F.M.l + F.w - h), yT - 23 * k(), `${S.hhmm(cur.a)} to ${S.hhmm(cur.b)}`, "halo mono", "middle"); }
    g = grp("dur"); G("path", { d: `M${xa},${yT}H${xb}`, class: "dim-l" }, g); T(g, (xa + xb) / 2, yT - 7, S.dur(cur.len), "halo strong", "middle");
    if (cur.len > 3) { g = grp("var"); const e2 = Math.max(0.06, cur.sd); G("rect", { x: xa, y: F.y(lvl + e2), width: xb - xa, height: Math.max(2, F.y(lvl - e2) - F.y(lvl + e2)), class: "var" }, g); }
    if (cur.taper) { g = grp("tap"); const x0 = F.x(b - cur.taper - 1), yA = F.y(v[b - cur.taper - 1]) - 6, yB = Math.max(yA + 16, F.y(v[b - 1]) - 6); G("path", { d: `M${x0},${yA}L${xb + 6},${yB}`, class: "tap" }, g); T(g, xb + 12, F.y(cur.bgB + cur.inc * 0.76), "Taper", "halo"); }
    const ORDER = ["bg", "inc", "time", "dur", "var", "tap", "rec"].filter(x => A[x] || x === "rec"); if (ctx.recG) A.rec = ctx.recG;
    const cand = MLData.app(cur.app), ov = evs.filter(e => e.id !== cur.id && e.a < cur.b && e.b > cur.a).length;
    const R = (id, x, y) => row(x, y, ` data-a="${id}"`);
    sb.innerHTML = `<div class="grp">Selected event</div><h3 class="evt">${cur.title}</h3>
      <div class="grp s">Electrical</div>${R("bg", "Background demand", `${f1(cur.bgA)} to ${f1(cur.bgB)} kW`.replace(/-/g, "−"))}${R("inc", "Incremental demand", f1(cur.inc) + " kW")}${R("var", "Power variation", cur.len > 3 ? `±${cur.sd.toFixed(2)} kW` : "Too short to measure")}${cur.app === "ev" ? R("tap", "Taper", cur.taper ? `Final ${S.dur(cur.taper)}` : "Not observable") : ""}
      <div class="grp s">Temporal</div>${R("time", "Start and end", `${S.hhmm(cur.a)} to ${S.hhmm(cur.b)}`)}${R("dur", "Duration", S.dur(cur.len))}
      <div class="grp s">Historical and environmental</div>${R("rec", "Comparable events", sm.days ? `${sm.list.length}, on ${sm.on} of ${sm.days} days` : "No history")}${row("Outdoor temperature", Math.round(cur.temp) + "°F")}${row("Overlapping events", ov || "None")}
      <div class="cand"><span>Candidate appliance</span><b><i style="background:${cand.color}"></i>${cur.app === "other" ? "Not a major appliance" : cand.name}</b></div>
      <p class="note">Observable characteristics, measured on the meter signal. They are not a list of model inputs. <button type="button" class="lk" id="mx-prov">What is shown here</button></p>`;
    $("#mx-prov", sb).addEventListener("click", () => drawer("method"));
    const all = () => ORDER.forEach(id => A[id] && A[id].classList.add("on"));
    sb.querySelectorAll(".r[data-a]").forEach(r => { const id = r.dataset.a, f = (o) => { ORDER.forEach(z => A[z] && A[z].classList.toggle("mute", o && z !== id)); }; r.addEventListener("mouseenter", () => A[id] && f(true)); r.addEventListener("mouseleave", () => f(false)); });
    ctx.enter = ctx.replay = () => { timers.forEach(clearTimeout); timers = []; if (V.reduced()) return all(); const rows = sb.querySelectorAll(".r[data-a]"); ORDER.forEach(id => A[id] && A[id].classList.remove("on")); rows.forEach(r => r.classList.add("wait")); ORDER.forEach((id, i) => timers.push(setTimeout(() => { if (A[id]) A[id].classList.add("on"); rows.forEach(r => { if (r.dataset.a === id) r.classList.remove("wait"); }); }, 150 + i * 380))); timers.push(setTimeout(() => rows.forEach(r => r.classList.remove("wait")), 150 + ORDER.length * 380)); };
    ctx.day = all; all();
  }

  /* signature comparison: two aggregate windows on identical axes */
  let exCache = null;
  function examples() {
    if (exCache) return exCache;
    const E = MLData.get("ev"), C = MLData.get("cooling"), X = MLData.get("elec"), list = (d0, app) => { const o = []; for (let d = 2; d < DAYS - 2; d++) if (!S.gaps(d0, d)) S.events(d0, d).forEach(e => { if (e.app === app) o.push(e); }); return o; };
    const best = (l, f) => l.reduce((a, b) => f(b) > f(a) ? b : a), oth = (d0, e, me) => { let s = 0; for (let i = e.a; i < e.b; i++) s += d0.gross[i] - d0.wh[me][i]; return s / e.len / 250; };
    const ev = list(E, "ev"), len = (e, h) => -Math.abs(e.len / 4 - h);
    const clean = best(ev, e => len(e, 3.25) * 2 - e.sd * 6 - oth(E, e, "ev") * 2 + (e.taper ? 1 : 0));
    const wh = best(list(E, "wh"), e => Math.min(e.len, 5) * 0.5 - Math.abs(e.inc - 4.5) * 2 - e.sd * 3 - Math.abs(e.bgA - e.bgB) * 2);
    const pool = best(list(C, "pool"), e => len(e, 4.2) - e.sd * 14 - Math.abs(e.inc - 1.6) * 8 - Math.abs(e.bgA - e.bgB) * 3);
    let cyc = null, bc = -1; for (let d = 100; d < 300; d++) { if (S.gaps(C, d)) continue; const s = d * PER + 72; let c = 0, m = 0; for (let i = s; i < s + 24; i++) { const x = C.wh.cool[i], y = C.wh.cool[i - 1]; if (Math.abs(x - y) > 420) c++; m += C.wh.pool[i]; } if (!m && c > bc) { bc = c; cyc = s; } }
    const mix = best(list(X, "ev"), e => len(e, 3.25) + (() => { let s = 0; for (let i = e.a; i < e.b; i++) s += X.wh.wh[i] * 1.5 + X.wh.heat[i] * 0.6 + X.wh.other[i]; return Math.min(4, s / e.len / 250 * 1.6); })());
    const W = (d0, e, app, t) => ({ D: d0, s: e.a - 4, e, app, t }), H = { D: C, s: cyc - 2, app: "cool", t: "HVAC cycling" };
    return exCache = { evwh: [W(E, clean, "ev", "EV charging"), W(E, wh, "wh", "Electric water heating")], hvpool: [H, W(C, pool, "pool", "Pool pump")], evmix: [W(E, clean, "ev", "EV charging, little else running"), W(X, mix, "ev", "EV charging with overlapping loads")] };
  }
  function compare(viz, sb, tg) {
    const pair = examples()[st.cmp], n = st.cmp === "hvpool" ? 24 : 22, k0 = k();
    viz.innerHTML = `<div class="cm"><div class="dy-t">${tg}<div class="tg sub" role="group" aria-label="Pair">${PAIRS.map(([id, t]) => `<button type="button" data-p="${id}" aria-pressed="${id === st.cmp}">${t}</button>`).join("")}</div></div>${pair.map(p => `<div class="cm-t"><b>${p.t}</b><span>${p.D.premise.code}, ${dateY(Math.floor((p.s + 6) / PER))}, from ${S.hhmm(p.s)}</span></div><div class="cm-c"></div>`).join("")}</div>`;
    viz.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { st.cmp = b.dataset.c || null; render(false); if (ctx.enter) ctx.enter(); })); viz.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => { st.cmp = b.dataset.p; render(false); }));
    const val = (p) => Array.from({ length: n }, (_, i) => p.D.net[p.s + i] * KW), y1 = V.niceMax(Math.max(...pair.flatMap(val)) * 1.08), thr = st.cmp === "hvpool" ? 1.2 : 3.5, stats = [];
    pair.forEach((p, j) => {
      const F = V.Frame(viz.querySelectorAll(".cm-c")[j], { y1, n, hours: false, k: k0, t: 20, unit: "kW", label: p.t }), v = val(p), col = MLData.app(p.app).color;
      const comp = v.map((x, i) => p.D.wh[p.app][p.s + i] * KW), rest = v.map((x, i) => Math.max(0, x - comp[i]));
      G("path", { d: V.bandPath(v.map(() => 0), rest, F.x, F.y), class: "rest-f" }, F.body); G("path", { d: V.bandPath(rest, v.map((x, i) => Math.max(x, rest[i])), F.x, F.y), fill: col, opacity: 0.62 }, F.body); G("path", { d: V.stepPath(v, F.x, F.y), class: "agg" }, F.body);
      for (let h = 0; h * 4 <= n; h++) { G("line", { x1: F.x(h * 4), x2: F.x(h * 4), y1: F.M.t + F.h, y2: F.M.t + F.h + 4, class: "tick" }, F.grid); T(F.grid, F.x(h * 4), F.M.t + F.h + 17 * k0, h ? `+${h} h` : "0", "", h ? "middle" : "start"); }
      G("line", { x1: F.M.l, x2: F.M.l + F.w, y1: F.y(thr), y2: F.y(thr), class: "lim" }, F.over); T(F.over, F.M.l + F.w - 6, F.y(thr) - 6, `${thr} kW`, "halo dimt", "end");
      F.hover(q => ({ v: v[q], html: `<b class="mono">${S.hhmm(p.s + q)}</b><div>Meter ${kwT(v[q])}</div><div>${MLData.app(p.app).name} ${kwT(comp[q])}</div>` }));
      const on = comp.filter(x => x > 0.6), m = S.avg(on), sd = Math.sqrt(S.avg(on.map(x => (x - m) ** 2)));
      stats.push([f1(p.e ? p.e.inc : S.quant(on, 0.8)) + " kW", p.e ? S.dur(p.e.len) : `${S.runs(comp, 0.8).length} runs`, `±${(p.e ? p.e.sd : sd).toFixed(2)} kW`, v.filter((x, i) => i && Math.abs(x - v[i - 1]) > 1).length, S.hhmm(p.e ? p.e.a : p.s)]);
    });
    const lab = ["Incremental demand", "Duration", "Power variation", "Changes above 1 kW", "Start"];
    const why = { evwh: "Both cross the same power threshold. Duration, steadiness and taper separate them, not magnitude alone.", hvpool: "Cooling cycles with the thermostat, while the pump holds one level for hours. The pattern over time distinguishes them as much as the power level.", evmix: "The same type of charging session looks different when other loads start and stop on top of it. Its step and duration are still present in the signal." }[st.cmp];
    sb.innerHTML = `<div class="grp">Measured on the meter signal</div><table class="ct"><thead><tr><th></th>${pair.map(p => `<th><i style="background:${MLData.app(p.app).color}"></i>${st.cmp === "evmix" ? ["Alone", "Overlapping"][pair.indexOf(p)] : p.t.replace("Electric water heating", "Water heating")}</th>`).join("")}</tr></thead><tbody>${lab.map((l, i) => `<tr><td>${l}</td><td>${stats[0][i]}</td><td>${stats[1][i]}</td></tr>`).join("")}</tbody></table>
      <p class="say">${why}</p><p class="note">Colored area: the simulated appliance load. Gray: everything else on the meter at that moment. Dashed line: a single fixed threshold, for reference. Both charts share the same axes.</p>`;
  }

  /* ---------- Stage 4: disaggregation ---------- */
  function stageDisagg(viz, sb) {
    const d0 = D(), day = st.day, ids = MLData.APPS.filter(a => S.kwh(d0.wh[a.id], day) > 0.05), v = Object.fromEntries(ids.map(a => [a.id, V.slice(d0.wh[a.id], day)])), gross = V.slice(d0.gross, day), net = V.slice(d0.net, day), sol = d0.solar ? V.slice(d0.solar, day) : null, zero = net.map(() => 0);
    const L = dayLayout(viz, `<span class="ky"><i class="k-l"></i>${sol ? "Net meter signal" : "Meter signal"}</span>${sol ? `<span class="ky"><i class="k-g"></i>Gross consumption</span>` : ""}`, "Appliance operation over the day, shaded by power");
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
    const r = F.hover((q, e) => { const h = pick(q, e); if (h !== hov) { hov = h; tone(); } const i = day * PER + q; if (d0.missing[i]) return { html: `<b class="mono">${S.hhmm(q)}</b><div>No data received</div>` }; return { v: net[q], html: `<b class="mono">${S.hhmm(q)}</b><table class="tt">${[...ids].reverse().filter(a => v[a.id][q] > 0.004).map(a => `<tr${a.id === hov || a.id === st.iso ? ' class="on"' : ""}><td><i style="background:${a.color}"></i>${a.name}</td><td>${v[a.id][q].toFixed(2)}</td></tr>`).join("")}${sol ? `<tr class="sum"><td>Gross consumption</td><td>${gross[q].toFixed(2)}</td></tr><tr><td><i style="background:${MLData.SOLAR.color}"></i>Solar generation</td><td>−${sol[q].toFixed(2)}</td></tr>` : ""}<tr class="sum"><td>${sol ? "Net meter" : "Meter"}, kW</td><td>${net[q].toFixed(2).replace("-", "−")}</td></tr></table>` }; });
    r.addEventListener("mouseleave", () => { hov = null; tone(); }); r.addEventListener("click", e => { const q = clamp(Math.floor((e.clientX - r.getBoundingClientRect().left) / F.w * PER), 0, PER - 1), h = pick(q, e); if (st.iso) iso(st.iso); else if (h && h !== "solar") iso(h); });
    // operation strip: one row per appliance on the same time axis
    const rows = [...ids].reverse().concat(sol ? [MLData.SOLAR] : []);
    const cvs = []; const strip = () => { cvs.forEach(([id, c, t]) => { const off = st.hidden.has(id) || (st.iso && st.iso !== id); c.style.opacity = off ? 0.2 : 1; t.style.opacity = off ? 0.4 : 1; }); };
    { const b = L.s.getBoundingClientRect(), H = Math.floor(b.height) - 4, rh = H / rows.length, os = svgEl("svg", { width: Math.floor(b.width), height: H + 4, class: "ov" });
      rows.forEach((a, j) => { const c = el("canvas", { class: "hm-cv", "aria-hidden": "true" }); c.style.left = F.M.l + "px"; c.style.top = 2 + j * rh + "px"; L.s.append(c); V.paint(c, F.w, Math.max(4, Math.floor(rh - 3)), V.shader(d0, a.id), day * PER, 1); const g = G("g", {}, os); cvs.push([a.id, c, g]); G("rect", { x: F.M.l - 12, y: 2 + j * rh, width: 4, height: Math.max(4, Math.floor(rh - 3)), fill: a.color }, g); const h = G("rect", { x: 0, y: 2 + j * rh, width: F.W, height: rh, class: "hit" }, g); hoverable(h, `<b>${a.name}</b><div>${f1(S.kwh(S.at(d0, a.id), day))} kWh</div>`); if (a.id !== "solar") h.addEventListener("click", () => iso(a.id)); });
      L.s.append(os); }
    const gE = S.kwh(d0.gross, day), nE = S.kwh(d0.net, day);
    function panel() {
      let mxd = 0; for (let q = 0; q < PER; q++) { let s = 0; ids.forEach(a => s += d0.wh[a.id][day * PER + q]); if (sol) s -= d0.solar[day * PER + q]; mxd = Math.max(mxd, Math.abs(s - d0.net[day * PER + q])); }
      const I = st.iso, iv = I && v[I], on = I && iv.filter(x => x > Math.max(0.05, Math.max(...iv) * 0.15)).length;
      sb.innerHTML = `<div class="grp cols"><span>Estimated contribution</span><span>kWh</span><span>Share</span></div><div class="lys">${[...ids].reverse().map(a => { const e = S.kwh(d0.wh[a.id], day), off = st.hidden.has(a.id); return `<div class="ly-r${off ? " off" : ""}${I === a.id ? " on" : ""}"><button type="button" class="sw" data-t="${a.id}" aria-pressed="${!off}" aria-label="Show ${a.name}" style="--c:${a.color}"></button><button type="button" class="nm" data-i="${a.id}" aria-pressed="${I === a.id}">${a.name}</button><b>${f1(e)}</b><b>${Math.round(e / gE * 100)}%</b></div>`; }).join("")}</div>
        <div class="grp">${I ? MLData.app(I).name : "Reconciliation"}</div>${I ? row("Highest demand", `${kwT(Math.max(...iv))} at ${S.hhmm(iv.indexOf(Math.max(...iv)))}`) + row("Time in operation", S.dur(on)) + `<p class="note">Select it again to restore the full breakdown.</p>`
          : `${row("Sum of components", f1(gE) + " kWh")}${sol ? row("Less solar generation", `−${f1(S.kwh(d0.solar, day))} kWh`) : ""}${row(sol ? "Net meter consumption" : "Metered consumption", f1(nE).replace("-", "−") + " kWh")}${row("Largest interval difference", (mxd * KW).toFixed(3) + " kW")}<p class="note">Component loads are simulated for this demonstration. They illustrate the output format and are not model predictions.</p>`}`;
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

  /* ---------- Stage 5: appliance intelligence ---------- */
  function stageAttributes(viz, sb) {
    const d0 = D(), ids = MLEngines.apps(d0).concat(d0.solar ? ["solar"] : []); if (!ids.includes(st.app)) st.app = ids[0];
    const nm = (a) => a === "hvac" ? "HVAC" : MLData.app(a).name, a = st.app, both = st.mode === "compare", showNet = !both && st.view === "net";
    const lg = (id) => V.legend(id === "net" ? [{ stops: V.RAMP, title: "Meter signal, kW", neg: !!d0.solar }] : id === "hvac" ? [["cool", "Cooling, kW"], ["heat", "Heating, kW"]].filter(([z]) => S.present(d0).includes(z)).map(([z, title]) => ({ stops: V.appRamp(MLData.app(z).color), title })) : [{ stops: V.appRamp(MLData.app(id).color), title: nm(id) + ", kW" }]);
    viz.innerHTML = `<div class="yr"><div class="dy-t"><div class="tg" role="group" aria-label="Appliance">${ids.map(z => `<button type="button" data-a="${z}" aria-pressed="${z === a}"><i style="background:${z === "hvac" ? MLEngines.colorOf("hvac", d0) : MLData.app(z).color}"></i>${nm(z)}</button>`).join("")}</div><span class="mx-sp"></span>${both ? "" : `<div class="tg" role="group" aria-label="Signal"><button type="button" data-v="net" aria-pressed="${showNet}">Meter signal</button><button type="button" data-v="app" aria-pressed="${!showNet}">Appliance estimate</button></div>`}<div class="tg" role="group" aria-label="Layout"><button type="button" data-m="single" aria-pressed="${!both}">Single</button><button type="button" data-m="compare" aria-pressed="${both}">Comparison</button></div></div>
      <div class="hms${both ? " two" : ""}">${both ? `<div><div class="cm-t"><b>Meter signal</b></div><div class="hmr"><div class="hm-host"></div>${lg("net")}</div></div><div><div class="cm-t"><b>${nm(a)}, estimated</b></div><div class="hmr"><div class="hm-host"></div>${lg(a)}</div></div>` : `<div class="hmr"><div class="hm-host"></div>${lg(showNet ? "net" : a)}</div>`}</div></div>`;
    viz.querySelectorAll("[data-a]").forEach(b => b.addEventListener("click", () => { st.app = b.dataset.a; st.view = "app"; render(false); }));
    viz.querySelectorAll("[data-v]").forEach(b => b.addEventListener("click", () => { st.view = b.dataset.v; render(false); })); viz.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => { st.mode = b.dataset.m; render(false); }));
    const hosts = viz.querySelectorAll(".hm-host"), hs = [], ap = S.at(d0, a);
    const tipX = (i) => `<table class="tt"><tr><td>Meter signal</td><td>${(d0.net[i] * KW).toFixed(2).replace("-", "−")} kW</td></tr><tr class="on"><td>${nm(a)}</td><td>${(ap[i] * KW).toFixed(2)} kW</td></tr></table>`;
    const mk = (h, id, extra) => { const z = V.AnnualHeatmap(h, { shade: V.shader(d0, id), sel: st.day, k: k(), label: `Annual heatmap, ${id === "net" ? "meter signal" : nm(id)}`, ...extra, onHover: (i, e) => { hs.forEach(o => o !== z && o.hover(i)); heatTip(d0, i, e, tipX); }, onSelect: (d) => { st.day = d; st.ev = null; hs.forEach(o => o.select(d)); q$("#mx-date").textContent = dateY(d); dayRow(); } }); hs.push(z); return z; };
    if (both) { mk(hosts[0], "net"); mk(hosts[1], a); } else mk(hosts[0], showNet ? "net" : a);
    ctx.heat = hs[0]; const H = hs[hs.length - 1];
    let html = "", mini = null; const pct = (x) => Math.round(x * 100) + "%";
    if (a === "ev") {
      const A = S.evAttr(d0), first = A.first > 1;
      if (!showNet) { if (first) H.mark(A.first, `First charging session, ${S.dLong(A.first).split(" ").slice(1).join(" ")}`); if (A.changed) H.mark(A.changed.d, `Charging window changes, ${S.dLong(A.changed.d).split(" ").slice(1).join(" ")}`); }
      html = `<div class="grp">Detected attributes</div>${row("Charging events", A.S.length)}${row("Charging power", f1(A.kw) + " kW")}${row("Charger type", A.type)}${row("Average session", S.dur(A.dur))}${row("Charging frequency", f1(A.freq) + " per week")}${row("Estimated energy", Math.round(A.e).toLocaleString("en-US") + " kWh")}<div class="grp">Charging behavior</div>${row("Typical window", A.win)}${A.changed ? row("Previous window", A.winBefore) + row("On-peak share", `${pct(A.changed.x)} → ${pct(A.changed.y)}`) : row("On-peak share", pct(A.peak)) + row("Change in behavior", "None observed")}`;
      mini = (h) => A.changed ? prof(h, [["Before change", S.profile24(d0, "ev", A.first, A.changed.d), V.GRAY], ["After change", S.profile24(d0, "ev", A.changed.d), MLData.app("ev").color]]) : prof(h, [["Share of energy by hour", S.profile24(d0, "ev"), MLData.app("ev").color]]);
    } else if (a === "hvac") {
      const A = S.hvacAttr(d0), C = A.cool, Q = A.heat, c = A.cmp, chg = c && Math.abs(c.pct) >= 0.1;
      if (chg && !showNet && d0.id === "cooling") H.mark(c.mid, "Comparison point for similar-weather days");
      html = `<div class="grp">Detected attributes</div>${C ? row("Cooling energy", Math.round(C.kwh).toLocaleString("en-US") + " kWh") : ""}${Q ? row("Heating energy", Math.round(Q.kwh).toLocaleString("en-US") + " kWh") : ""}${row("Operating power", [C && f1(C.kw) + " kW cooling", Q && f1(Q.kw) + " kW heating"].filter(Boolean).join(", "))}${row("Operating time", [C && f1(C.hours) + " h", Q && f1(Q.hours) + " h"].filter(Boolean).join(" / ") + " per day in use")}<div class="grp">Weather response</div>${C ? row("Cooling, per °F warmer", `+${f1(C.fit.b)} kWh/day`) : ""}${Q ? row("Heating, per °F colder", `+${f1(-Q.fit.b)} kWh/day`) : ""}${c ? row("Late vs. early season, similar weather", `${c.pct > 0 ? "+" : "−"}${Math.abs(Math.round(c.pct * 100))}%`) + row("Potential inefficiency", chg && c.pct > 0 ? "Review suggested" : "None indicated") : ""}`;
      mini = (h) => scatter(h, A);
    } else if (a === "wh") {
      const A = S.whAttr(d0);
      html = `<div class="grp">Detected attributes</div>${row("Estimated demand", f1(A.kw) + " kW")}${row("Typical heating time", S.dur(Math.round(A.dur * 3) / 3))}${row("Main heating events", f1(A.n) + " per day in use")}${row("Equipment type", "Thermostat")}${row("Estimated energy", Math.round(A.kwh).toLocaleString("en-US") + " kWh")}<div class="grp">Recurrence</div>${row("Morning, typically", `${S.hhmm(A.am)}, ${pct(A.amDays)} of days`)}${row("Evening, typically", `${S.hhmm(A.pm)}, ${pct(A.pmDays)} of days`)}${row("Short standby events", A.standby.toLocaleString("en-US"))}`;
      mini = (h) => prof(h, [["Share of energy by hour", S.profile24(d0, "wh"), MLData.app("wh").color]]);
    } else if (a === "pool") {
      const A = S.poolAttr(d0);
      html = `<div class="grp">Detected attributes</div>${row("Operating power", f1(A.kw) + " kW")}${row("Pump type", "Single speed")}${row("Runs per day", f1(A.runs))}${row("Typical start", S.hhmm(A.start))}${row("Estimated energy", Math.round(A.kwh).toLocaleString("en-US") + " kWh")}<div class="grp">Seasonal schedule</div>${row("June to August", f1(A.summer) + " h per day")}${row("January to February", f1(A.winter) + " h per day")}`;
      mini = (h) => prof(h, [["Share of energy by hour", S.profile24(d0, "pool"), MLData.app("pool").color]]);
    } else {
      const A = S.solarAttr(d0);
      html = `<div class="grp">Detected attributes</div>${row("Highest output", f1(A.peak) + " kW")}${row("Estimated generation", Math.round(A.kwh).toLocaleString("en-US") + " kWh")}<div class="grp">Interaction with the grid</div>${row("Used in the home", `${Math.round(A.self).toLocaleString("en-US")} kWh, ${pct(A.self / A.kwh)}`)}${row("Exported", `${Math.round(A.exp).toLocaleString("en-US")} kWh, ${pct(A.exp / A.kwh)}`)}${row("Days with net export", A.expDays)}`;
      mini = (h) => prof(h, [["June", S.profile24(d0, "solar", 151, 181), MLData.SOLAR.color], ["December", S.profile24(d0, "solar", 334, 365), V.GRAY]]);
    }
    sb.innerHTML = `${html}<div class="mini"></div><div class="r" id="mx-dr"></div><p class="note">Derived after detection, computed from simulated loads.${PORTAL ? ' <button type="button" class="lk" id="mx-attr">Appliance &amp; DER Attributes model</button>' : ""}</p>`;
    const dayRow = () => { $("#mx-dr", sb).innerHTML = `<span>${S.dLong(st.day)}</span><b>${f1(S.kwh(ap, st.day))} kWh</b>`; }; dayRow();
    if (PORTAL) $("#mx-attr", sb).addEventListener("click", () => openModel("attr")); mini($(".mini", sb));
  }
  const miniKey = (h, l) => h.insertAdjacentHTML("beforeend", `<div class="mk">${l.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}</div><div class="mc"></div>`);
  function prof(h, series) {
    miniKey(h, series.map(s => [s[0], s[2]])); const mx = Math.max(...series.flatMap(s => s[1])), F = V.Frame($(".mc", h), { y1: Math.max(0.1, Math.ceil(mx * 20) / 20), tick: mx > 0.25 ? 0.2 : 0.1, n: 24, hours: false, k: k(), t: 6, m: { l: 36 * k(), r: 4 }, fy: v => Math.round(v * 100) + "%", label: "24-hour profile" });
    [0, 6, 12, 18, 24].forEach(t => T(F.grid, F.x(t), F.M.t + F.h + 16 * k(), V.clock(t), "", t === 0 ? "start" : t === 24 ? "end" : "middle"));
    series.forEach(([, v, c]) => { G("path", { d: V.bandPath(v.map(() => 0), v, F.x, F.y), fill: c, opacity: series.length > 1 ? 0.4 : 0.6 }, F.body); G("path", { d: V.stepPath(v, F.x, F.y), fill: "none", stroke: V.lineOf(c), "stroke-width": 1.5 }, F.body); });
    F.hover(q => ({ html: `<b class="mono">${V.clock(q)}</b>${series.map(s => `<div>${series.length > 1 ? s[0] + ": " : ""}${(s[1][q] * 100).toFixed(1)}%</div>`).join("")}` }));
  }
  function scatter(h, A) {
    const cc = MLData.app("cool").color, hc = MLData.app("heat").color, pts = A.pts.filter(p => !p.away), hv = A.heat, split = A.cmp && Math.abs(A.cmp.pct) >= 0.1 && !hv, y = (p) => p.c + p.h, mx = Math.max(...pts.map(y)), t0 = Math.floor(Math.min(...pts.map(p => p.t)) / 10) * 10, t1 = Math.ceil(Math.max(...pts.map(p => p.t)) / 10) * 10;
    miniKey(h, split ? [["Before 28 Jul", V.GRAY], ["After 28 Jul", cc]] : [["Cooling days", cc], ...(hv ? [["Heating days", hc]] : [])]);
    const F = V.Frame($(".mc", h), { y1: Math.ceil(mx / 20) * 20, tick: mx > 100 ? 50 : 20, n: t1 - t0, hours: false, k: k(), t: 6, m: { l: 36 * k(), r: 6 }, label: "Daily energy against mean outdoor temperature" });
    for (let t = t0; t <= t1; t += 20) T(F.grid, F.x(t - t0), F.M.t + F.h + 16 * k(), t + "°F", "", t === t0 ? "start" : t === t1 ? "end" : "middle");
    pts.forEach(p => { if (y(p) < 0.5) return; const c = G("circle", { cx: F.x(p.t - t0), cy: F.y(y(p)), r: 2.6, fill: split ? (p.d < A.cmp.mid ? V.GRAY : cc) : p.c > p.h ? cc : hc, opacity: 0.72 }, F.body); hoverable(c, `<b>${S.dLong(p.d)}</b><div>${Math.round(p.t)}°F mean, ${f1(y(p))} kWh</div>`); });
  }

  /* ---------- Stage 6: engine connections ---------- */
  function stageEngines(viz, sb) {
    const d0 = D(), apps = MLEngines.apps(d0); let a = apps.includes(st.app) ? st.app : apps[0]; const E = MLEngines.LIST.find(x => x.id === st.eng), col = MLEngines.colorOf(a, d0);
    viz.innerHTML = `<div class="en"><div class="en-src"><span class="cap">Context</span><b>${d0.premise.code}</b><div class="tg" role="group" aria-label="Appliance">${apps.map(z => `<button type="button" data-a="${z}" aria-pressed="${z === a}"><i style="background:${MLEngines.colorOf(z, d0)}"></i>${z === "hvac" ? "HVAC" : MLData.app(z).name}</button>`).join("")}</div></div>
      <svg class="en-w" aria-hidden="true"></svg><div class="en-l" role="tablist" aria-label="Engines">${MLEngines.LIST.map(x => `<button type="button" role="tab" data-e="${x.id}" aria-selected="${x.id === st.eng}"><b>${x.name}</b><span>${x.q}</span></button>`).join("")}</div>
      <div class="en-h"><h3></h3><div class="en-c"></div></div><div class="en-v"></div></div>`;
    viz.querySelectorAll("[data-a]").forEach(b => b.addEventListener("click", () => { st.app = b.dataset.a; render(false); })); viz.querySelectorAll("[data-e]").forEach(b => b.addEventListener("click", () => { st.eng = b.dataset.e; render(false); q$(`[data-e="${st.eng}"]`).focus({ preventScroll: true }); }));
    { const w = $(".en-w", viz), b = w.getBoundingClientRect(), W = b.width, H = b.height, x0 = 24; w.setAttribute("viewBox", `0 0 ${W} ${H}`); MLEngines.LIST.forEach((x, i) => { const cx = (i + 0.5) * W / 6, on = x.id === st.eng; G("path", { d: `M${x0},0V${H / 2}H${cx}V${H}`, fill: "none", stroke: on ? V.lineOf(col) : "#cfd4da", "stroke-width": on ? 2 : 1 }, w); }); const on = w.querySelector('[stroke-width="2"]'); w.append(on); }
    const body = el("div", { class: "side-e" }); sb.append(body);
    MLEngines.draw(st.eng, { D: d0, app: a, day: st.day, k: k(), chart: $(".en-v", viz), side: body, ctl: $(".en-c", viz), title: $(".en-h h3", viz) });
    const links = el("div", { class: "en-lk" }, `<span class="ref">Illustrative reference experience</span>${PORTAL ? `<button type="button" class="mb" id="mx-eng">Open ${esc(NODES[E.node].name)}</button><button type="button" class="mb" id="mx-uc">Use case: ${esc(USE_CASES.find(u => u.id === E.uc).short)}</button>` : ""}`); sb.append(links);
    if (!PORTAL) return;
    $("#mx-eng", links).addEventListener("click", () => openEngine(E.node, `${d0.premise.code}, ${d0.premise.name} · ${MLEngines.nameOf(a)}`));
    $("#mx-uc", links).addEventListener("click", () => { close(); if (document.body.classList.contains("plat-full")) $("#full-btn").click(); openUC(E.uc); });
  }

  /* ---------- drawer: specification, method, interval data ---------- */
  function drawer(tab) {
    const d = q$("#mx-drawer"); if (!tab) { if (!d.hidden) { d.hidden = true; q$("#mx-spec").focus({ preventScroll: true }); } return; }
    d.hidden = false;
    d.innerHTML = `<div class="dr-h"><div class="tg" role="group" aria-label="Section">${[["spec", "Specification"], ["method", "Method and provenance"], ["data", "Interval data"]].map(([i, n]) => `<button type="button" data-d="${i}" aria-pressed="${i === tab}">${n}</button>`).join("")}</div><button type="button" class="mb" id="dr-x">Close</button></div><div class="dr-b"></div>`;
    d.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => drawer(b.dataset.d))); $("#dr-x", d).addEventListener("click", () => drawer(null)); const b = $(".dr-b", d);
    if (tab === "spec") {
      const M = DISAGG_SPEC, n = NODES["m-disagg"];
      b.innerHTML = `<h3>${esc(n.name)}</h3><p>${esc(n.desc)}</p><div class="grp">Key capabilities</div><ul>${M.caps.map(c => `<li>${esc(c)}</li>`).join("")}</ul><div class="grp">Data inputs</div><ul>${M.inputs.map(c => `<li>${esc(c)}</li>`).join("")}</ul><div class="grp">Output</div><p>${esc(M.out)}</p><div class="grp">Sub-models</div><table class="ct"><thead><tr><th>Model</th><th>Mode</th><th>Status</th></tr></thead><tbody>${M.subs.map(([x, y, z]) => `<tr><td>${esc(x)}</td><td>${esc(y)}</td><td>${z ? "Available" : "Roadmap"}</td></tr>`).join("")}</tbody></table>`;
      b.append(jsonBlock(M.json));
    } else if (tab === "method") {
      b.innerHTML = `<h3>What is shown here</h3><table class="ct prov"><tbody>
        <tr><td>Observable signal characteristics</td><td>Stage 3. Background, incremental demand, timing, duration, variation, taper and recurrence. Measured on the meter signal with simple arithmetic, for explanation.</td></tr>
        <tr><td>Model inputs</td><td>The documented datasets: ${DISAGG_SPEC.inputs.map(x => esc(x.replace(" (opt.)", " (optional)"))).join(", ")}. The characteristics in stage 3 are not presented as model features.</td></tr>
        <tr><td>Learned internal representations</td><td>Proprietary to Bidgely and not shown or implied.</td></tr>
        <tr><td>Derived attributes</td><td>Stage 5. Computed after an appliance has been identified, following the categories of the Appliance &amp; DER Attributes model.</td></tr></tbody></table>
        <div class="grp">Demonstration data</div><p>Four synthetic premises, calendar year 2025, generated with fixed random seeds. Thermostats, water tanks, vehicle charging, schedules, occupancy and weather are simulated in continuous time, then metered into 15-minute intervals. Appliance values are the simulated loads, not Bidgely model predictions or validated ground truth.</p>
        <div class="grp">Measurement rules</div><ul><li>Background demand: median of the four intervals before and after the event, joined by a straight line.</li><li>Incremental demand: median height above background during the event's steady portion.</li><li>Comparable events: periods in the preceding 30 days within about 30% of the same height above background and of similar duration. Events under two hours must also start within 2.5 hours of the same time of day.</li><li>Similar-weather comparison: cooling days grouped into 2°F bins by mean temperature, before and after 28 July. Differences under 10% are reported as none indicated.</li><li>Charger type: L2 at or above 3.5 kW, otherwise L1.</li></ul>
        <div class="grp">Color scale</div><p>Every heatmap uses the same transformation for every premise and appliance: position on the scale is the square root of demand divided by ${V.VMAX} kW, limited at ${V.VMAX} kW. This keeps low demand visible without flattening peaks. The meter signal runs from yellow through red to purple. Each appliance runs from a pale tint through its own color to a darker shade of it, so darker always means more demand. Net export uses a separate green scale, and intervals without data are gray.</p>
        <div class="grp">Rates and engine examples</div><p>${S.RATE.label}. All engine examples are illustrative reference experiences.</p>`;
    } else {
      const d0 = D(), i0 = st.day * PER, ap = MLData.APPS.filter(a => S.kwh(d0.wh[a.id], st.day) > 0.05), early = st.stage < 3, head = ["Start", "Meter kW", ...(early ? [] : [...ap.map(a => a.name), ...(d0.solar ? ["Solar"] : [])]), "°F"];
      const rows = Array.from({ length: PER }, (_, q) => { const i = i0 + q, m = d0.missing[i], z = (x) => m ? "" : (x * KW).toFixed(3); return [S.hhmm(q), z(d0.net[i]), ...(early ? [] : [...ap.map(a => z(d0.wh[a.id][i])), ...(d0.solar ? [z(d0.solar[i])] : [])]), d0.temp[i].toFixed(0)]; });
      b.innerHTML = `<h3>${dateY(st.day)}</h3><p>${d0.premise.code}. Interval-average kW. <button type="button" class="lk" id="dr-c">Copy as CSV</button></p><div class="dt"><table class="ct"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      $("#dr-c", b).addEventListener("click", (e) => { const t = e.currentTarget, done = () => { t.textContent = "Copied"; setTimeout(() => t.textContent = "Copy as CSV", 1400); }; try { navigator.clipboard.writeText([head, ...rows].map(r => r.join(",")).join("\n")).then(done, () => { t.textContent = "Copy not available here"; }); } catch (_) { t.textContent = "Copy not available here"; } });
    }
    $("#dr-x", d).focus({ preventScroll: true });
  }
  return { open, close, isOpen: () => !!root && !root.hidden, state: st, go, setPremise, setDay, present };
})();

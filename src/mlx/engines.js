/* ---------- ML Intelligence Explorer · intelligence engine connections ----------
   Six illustrative reference experiences, computed from the selected premise and appliance. */
const MLEngines = (() => {
  const { PER, DAYS } = MLData, S = MLStats, V = MLViz, G = V.G, T = V.T;
  const LIST = [
    { id: "bill", name: "Bill projection", node: "e-bp", uc: "alert", q: "How much will it add to this bill?" },
    { id: "rate", name: "Rate engine", node: "e-rate", uc: "rates", q: "What would a different schedule cost?" },
    { id: "cx", name: "Dynamic CX", node: "e-hi", uc: "rates", q: "What should this customer hear?" },
    { id: "agg", name: "Meter-to-asset aggregation", node: "e-agg", uc: "nws", q: "What does the transformer see?" },
    { id: "flex", name: "Flexible load calculation", node: "e-flex", uc: "flex", q: "How much could move?" },
    { id: "fc", name: "Load forecasting", node: "e-fc", uc: "forecast", q: "What happens as adoption grows?" },
  ];
  // Assumptions, shown on screen wherever they are used
  const SHIFT = { ev: { share: 100, to: [23, 5], label: "23:00 to 05:00" }, hvac: { share: 30, to: [12, 16], label: "12:00 to 16:00 (pre-conditioning)" }, wh: { share: 70, to: [10, 15], label: "10:00 to 15:00" }, pool: { share: 100, to: [8, 15], label: "08:00 to 15:00" } };
  const st = { share: null, homes: 5, win: 17, chan: "email", managed: false };
  const usd = (v) => `${v < 0 ? "−" : ""}$${Math.abs(v).toFixed(Math.abs(v) < 100 ? 2 : 0)}`;
  const nameOf = (a) => a === "hvac" ? "Heating and cooling" : MLData.app(a).name, lower = (a) => a === "ev" ? "EV charging" : nameOf(a).toLowerCase();
  const colorOf = (a, D) => a === "hvac" ? MLData.app(S.kwh(D.wh.heat, 0, DAYS) > S.kwh(D.wh.cool, 0, DAYS) ? "heat" : "cool").color : MLData.app(a).color;
  const apps = (D) => { const p = S.present(D), out = []; if (p.includes("ev")) out.push("ev"); if (p.includes("cool") || p.includes("heat")) out.push("hvac"); if (p.includes("wh")) out.push("wh"); if (p.includes("pool")) out.push("pool"); return out; };

  /* calendar month of the selected day, or the appliance's highest month if it was idle then */
  function month(D, app, day) {
    const a = S.at(D, app), b = (m) => [MLData.doy(m + 1, 1), m < 11 ? MLData.doy(m + 2, 1) : DAYS], own = MLData.date(day).getUTCMonth(), e = Array.from({ length: 12 }, (_, m) => S.kwh(a, ...b(m)));
    const m = e[own] >= Math.max(20, Math.max(...e) * 0.15) ? own : e.indexOf(Math.max(...e));
    return { m, d0: b(m)[0], d1: b(m)[1], n: b(m)[1] - b(m)[0], name: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m], moved: m !== own };
  }
  const slider = (id, label, min, max, val, step, out) => `<label class="sl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${out}</output></label>`;
  const row = (k, v) => `<div class="r"><span>${k}</span><b>${v}</b></div>`;
  const band = (F, h0, h1, label, cls = "band") => { G("rect", { x: F.x(h0 * 4), y: F.M.t, width: F.x(h1 * 4) - F.x(h0 * 4), height: F.h, class: cls }, F.grid); T(F.over, F.x(h0 * 4) + 7, F.M.t + 15, label, "halo dimt"); };
  const line = (F, v, color, extra = {}) => G("path", { d: V.stepPath(v, F.x, F.y), fill: "none", stroke: V.lineOf(color), "stroke-width": 2, ...extra }, F.body);
  const area = (F, lo, hi, color, op) => G("path", { d: V.bandPath(lo, hi, F.x, F.y), fill: color, opacity: op }, F.body);

  function draw(id, ctx) {
    const { D, app, day, k, chart, side, ctl, title } = ctx, a = S.at(D, app), A = nameOf(app), col = colorOf(app, D), M = month(D, app, day), wk = (d) => !MLData.isWE(d) && !D.occ[d].away;
    const again = () => draw(id, ctx), input = (sel, fn) => { const n = $(sel, ctl); if (n) n.addEventListener("input", () => { fn(n); update(); }); };
    let update = () => {};
    ctl.innerHTML = "";
    const moved = M.moved ? ` ${A} was largely idle in the selected month, so ${M.name} is shown.` : "";

    if (id === "bill") {
      title.innerHTML = `Projected bill, ${M.name} 2025 <span>cycle day 15 of ${M.n}</span>`;
      const tot = [0], ap = [0], asOf = 15;
      for (let d = 0; d < M.n; d++) {
        const src = d < asOf ? null : [...Array(asOf).keys()].filter(x => MLData.isWE(M.d0 + x) === MLData.isWE(M.d0 + d));
        const c = (s) => src ? S.avg(src.map(x => S.cost(D, s, M.d0 + x, M.d0 + x + 1))) : S.cost(D, s, M.d0 + d, M.d0 + d + 1);
        tot.push(tot[d] + c("net")); ap.push(ap[d] + c(app));
      }
      const lo = Math.min(0, ...tot), hi = Math.max(...tot, ...ap), tick = [2, 5, 10, 20, 25, 50, 100].find(t => (hi - lo) / t <= 7) || 200;
      const F = V.Frame(chart, { y0: Math.floor(lo / tick) * tick, y1: Math.ceil(hi * 1.12 / tick) * tick, n: M.n, tick, hours: false, k, t: 22, fy: v => "$" + v, m: { r: 190 * k }, label: "Cumulative cost and projection" });
      for (let d = 0; d <= M.n; d += 5) T(F.grid, F.x(d), F.M.t + F.h + 17 * k, d ? `Day ${d}` : MON[M.m] + " 1", "", d ? "middle" : "start");
      G("rect", { x: F.x(asOf), y: F.M.t, width: F.x(M.n) - F.x(asOf), height: F.h, class: "band" }, F.grid); T(F.over, F.x(asOf) + 7, F.M.t + 15, "Projected", "halo dimt");
      const P = (v, a0, b0) => v.slice(a0, b0 + 1).map((y, i) => `${i ? "L" : "M"}${F.x(a0 + i).toFixed(1)},${F.y(y).toFixed(1)}`).join("");
      [[tot, V.INK, "Projected bill"], [ap, col, `From ${lower(app)}`]].forEach(([v, c, n]) => {
        G("path", { d: `${P(v, 0, M.n)}L${F.x(M.n)},${F.y(0)}L${F.x(0)},${F.y(0)}Z`, fill: c, opacity: c === col ? 0.55 : 0.05 }, F.body);
        G("path", { d: P(v, 0, asOf), fill: "none", stroke: V.lineOf(c), "stroke-width": 2 }, F.body); G("path", { d: P(v, asOf, M.n), fill: "none", stroke: V.lineOf(c), "stroke-width": 2, "stroke-dasharray": "5 4" }, F.body);
        G("circle", { cx: F.x(M.n), cy: F.y(v[M.n]), r: 4, fill: V.lineOf(c) }, F.body);
      });
      const yT = F.y(tot[M.n]), yA = F.y(ap[M.n]), sep = Math.abs(yT - yA) < 44 ? 24 : 0, up = yT <= yA ? -1 : 1;
      [[tot, "Projected bill", yT + up * sep], [ap, `From ${lower(app)}`, yA - up * sep]].forEach(([v, n, y]) => { T(F.over, F.x(M.n) + 12, y - 2, usd(v[M.n]), "strong"); T(F.over, F.x(M.n) + 12, y + 14 * k, n, "dimt"); });
      F.hover((q) => ({ html: `<b>${MON[M.m]} ${q + 1}</b><div>Bill to date ${usd(tot[q + 1])}</div><div>${A} ${usd(ap[q + 1])}</div>${q >= asOf ? "<div>Projected</div>" : ""}` }));
      side.innerHTML = `<div class="grp">Bill projection</div>${row("Cost through day 15", usd(tot[15]))}${row("Projected bill", usd(tot[M.n]))}${row(`Projected ${lower(app)}`, usd(ap[M.n]))}${tot[M.n] > ap[M.n] ? row("Share of projected bill", Math.round(ap[M.n] / tot[M.n] * 100) + "%") : ""}<p class="note">Remaining days use the average cost of matching weekdays or weekend days so far. Energy charges only.${D.solar ? " The bill is net of solar. Appliance cost is shown before solar, so it can exceed the bill." : ""}${moved}</p>`;
    }

    if (id === "rate") {
      const X = SHIFT[app]; if (st.share == null || st.shareApp !== app) { st.share = X.share; st.shareApp = app; }
      title.innerHTML = `${A}, average weekday <span>${M.name} 2025</span>`;
      ctl.innerHTML = slider("sl-share", "On-peak use moved to " + X.label, 0, 100, st.share, 5, "");
      const base = S.meanDay(a, M.d0, M.d1, wk);
      let pkE = 0, all = 0; for (let i = M.d0 * PER; i < M.d1 * PER; i++) { all += a[i]; if (S.onPeak(i)) pkE += a[i]; } pkE /= 1000; all /= 1000;
      const slots = [...Array(PER).keys()].filter(q => X.to[0] > X.to[1] ? q / 4 >= X.to[0] || q / 4 < X.to[1] : q / 4 >= X.to[0] && q / 4 < X.to[1]);
      const alt = (s) => { const v = [...base]; let m = 0; for (let q = 64; q < 84; q++) { m += base[q] * s; v[q] -= base[q] * s; } slots.forEach(q => v[q] += m / slots.length); return v; };
      const y1 = V.niceMax(Math.max(...base, ...alt(1)));
      const F = V.Frame(chart, { y1, k, t: 22, unit: "kW", label: "Average weekday profile, current and alternative" });
      band(F, 16, 21, `On-peak $${S.RATE.on.toFixed(2)}/kWh`);
      area(F, base.map(() => 0), base, V.GRAY, 0.12); line(F, base, V.GRAY, { "stroke-width": 1.5 });
      const p1 = area(F, base.map(() => 0), base, col, 0.3), p2 = line(F, base, col), lg = G("g", {}, F.over);
      const cur = S.cost(D, app, M.d0, M.d1), zero = base.map(() => 0); let v = base;
      F.hover(q => ({ html: `<b>${S.hhmm(q)}</b><div>Current ${base[q].toFixed(2)} kW</div><div>Alternative ${v[q].toFixed(2)} kW</div>` }));
      update = () => {
        const s = st.share / 100, save = pkE * s * (S.RATE.on - S.RATE.off); v = alt(s);
        p1.setAttribute("d", V.bandPath(zero, v, F.x, F.y)); p2.setAttribute("d", V.stepPath(v, F.x, F.y)); $("output", ctl).textContent = st.share + "%";
        side.innerHTML = `<div class="grp">Monthly cost of ${lower(app)}</div><div class="r"><span><i class="ln" style="background:${V.GRAY}"></i>Current schedule</span><b>${usd(cur)}</b></div><div class="r"><span><i class="ln" style="background:${col}"></i>Alternative schedule</span><b>${usd(cur - save)}</b></div>${row("Difference", usd(-save))}<div class="grp">Basis</div>${row("Energy in the month", Math.round(all) + " kWh")}${row("Used on-peak", Math.round(pkE / all * 100) + "%")}<p class="note">${S.RATE.label}. Total energy is unchanged; only timing moves.${moved}</p>`;
      };
      input("#sl-share", n => st.share = +n.value); update();
    }

    if (id === "cx") {
      title.innerHTML = `Personalized communication <span>${M.name} 2025</span>`;
      ctl.innerHTML = `<div class="tg" role="group" aria-label="Channel">${[["email", "Email"], ["app", "App notification"], ["csr", "Agent guidance"]].map(([c, n]) => `<button type="button" data-c="${c}" aria-pressed="${st.chan === c}">${n}</button>`).join("")}</div>`;
      ctl.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { st.chan = b.dataset.c; again(); }));
      let pk = 0, e = 0; for (let i = M.d0 * PER; i < M.d1 * PER; i++) { e += a[i]; if (S.onPeak(i)) pk += a[i]; } pk /= 1000; e /= 1000;
      const sh = Math.round(pk / e * 100), c = S.cost(D, app, M.d0, M.d1), save = pk * SHIFT[app].share / 100 * (S.RATE.on - S.RATE.off), F = (x) => `<mark>${x}</mark>`;
      const good = sh < 15, act = { ev: "Setting your car or charger to start after 11 PM", hvac: "Pre-cooling or pre-heating before 4 PM on weekdays", wh: "Running your water heater between 10 AM and 3 PM", pool: "Scheduling your pool pump to finish before 4 PM" }[app];
      const who = { ev: "Your EV charging", hvac: "Your heating and cooling", wh: "Your water heater", pool: "Your pool pump" }[app];
      const l1 = good ? `${who} is mostly off-peak. Only ${F(sh + "%")} of it fell in the 4 to 9 PM window.` : `${F(sh + "%")} of ${who.replace("Your", "your")} use fell between 4 and 9 PM on weekdays, when electricity costs more.`;
      const l2 = good ? `That timing is already keeping your costs down. No change is needed.` : `${act} could lower your bill by about ${F(usd(save))} a month.`;
      const body = st.chan === "email" ? `<div class="em"><div class="em-h"><span>Your Utility</span><em>Monthly energy summary</em></div><h4>${good ? `${who} is well timed` : `${who} cost ${F(usd(c))} in ${M.name}`}</h4><p>${l1}</p><p>${l2}</p><div class="em-b"></div><span class="em-c">${good ? "See your usage" : "See how to change it"}</span></div>`
        : st.chan === "app" ? `<div class="ph"><div class="nt"><span>Your Utility · now</span><b>${good ? "Nice timing" : "A lower-cost time to run it"}</b><p>${l1}</p><p>${l2}</p></div></div>`
          : `<div class="em"><div class="em-h"><span>Agent desktop</span><em>Suggested talking points</em></div><h4>What changed on this bill</h4><p>${who} used ${F(Math.round(e) + " kWh")} in ${M.name}, about ${F(usd(c))}.</p><p>${l1}</p><p>${good ? "No rate or schedule recommendation applies." : `Offer: ${act.charAt(0).toLowerCase() + act.slice(1)}. Estimated effect ${F(usd(save))} a month.`}</p></div>`;
      chart.innerHTML = `<div class="cx"><div class="cx-l"><div class="grp">Detected behavior</div>${[["Appliance", A], ["Energy in month", Math.round(e) + " kWh"], ["On-peak share", sh + "%"], ["Estimated cost", usd(c)], ["Opportunity", good ? "None identified" : usd(save) + " / month"]].map(([x, y]) => `<div class="r"><span>${x}</span><b>${y}</b></div>`).join("")}</div><div class="cx-a" aria-hidden="true"></div><div class="cx-r">${body}</div></div>`;
      const eb = $(".em-b", chart); if (eb) { const f = S.meanDay(a, M.d0, M.d1), h = Array.from({ length: 24 }, (_, i) => S.avg(f.slice(i * 4, i * 4 + 4))), mx = Math.max(...h); eb.innerHTML = h.map((v, i) => `<i style="height:${Math.max(2, v / mx * 100)}%;background:${i >= 16 && i < 21 ? "#c9671f" : "#29abe2"}"></i>`).join("") + `<u><span>12 AM</span><span>On-peak 4 to 9 PM</span><span>12 AM</span></u>`; }
      side.innerHTML = `<div class="grp">Message inputs</div><p class="note">Underlined values are filled from this premise's appliance estimates. The same record can feed email, app, web, IVR or an agent desktop.</p>${row("Behavior detected", good ? "Mostly off-peak use" : "On-peak use")}${row("Recommended action", good ? "None" : "Shift timing")}<p class="note">Message copy is illustrative.${moved}</p>`;
    }

    if (id === "agg") {
      const H = 12, RATING = 50, src = MLData.PREMISES.map(p => MLData.get(p.id)), has = src.filter(d => apps(d).includes(app));
      st.homes = Math.min(st.homes, H);
      title.innerHTML = `Transformer load, 12 homes <span>${S.dLong(day)} and similar days</span>`;
      ctl.innerHTML = slider("sl-homes", `Homes with ${lower(app)}`, 0, H, st.homes, 1, "");
      const base = new Array(PER).fill(0), units = [];
      for (let j = 0; j < H; j++) {
        const P = src[j % 4], d = clamp(day + 7 * ((j % 3) - 1), 0, DAYS - 1), g = V.slice(P.gross, d), x = apps(P).includes(app) ? V.slice(S.at(P, app), d) : null; g.forEach((v, q) => base[q] += v - (x ? x[q] : 0));
        const Q = has[j % has.length], b = S.at(Q, app), use = []; for (let r = 0; r < DAYS && use.length < 14; r++) [day - r, day + r].forEach(c => { if (c >= 0 && c < DAYS && S.kwh(b, c) > (app === "ev" ? 8 : 0.5)) use.push(c); });
        units.push(V.slice(b, use[(j * 5) % Math.max(1, use.length)] ?? day));
      }
      const sum = (n) => { const v = [...base]; for (let j = 0; j < n; j++) units[j].forEach((x, q) => v[q] += x); return v; };
      const F = V.Frame(chart, { y1: V.niceMax(1) && Math.ceil(Math.max(RATING * 1.1, Math.max(...sum(H)) * 1.05) / 10) * 10, tick: 10, k, t: 22, unit: "kW", label: "Transformer load" });
      const zero = base.map(() => 0); area(F, zero, base, V.GRAY, 0.24); const p = area(F, base, base, col, 0.8), l = line(F, base, V.INK, { "stroke-width": 1.5 });
      G("line", { x1: F.M.l, x2: F.M.l + F.w, y1: F.y(RATING), y2: F.y(RATING), class: "lim" }, F.over); T(F.over, F.M.l + 8, F.y(RATING) - 7, "Nameplate rating 50 kVA (illustrative, unity power factor)", "halo");
      let v = base; F.hover(q => ({ v: v[q], html: `<b>${S.hhmm(q)}</b><div>Transformer ${v[q].toFixed(1)} kW</div><div>${A} ${(v[q] - base[q]).toFixed(1)} kW</div>` }));
      update = () => {
        v = sum(st.homes); p.setAttribute("d", V.bandPath(base, v, F.x, F.y)); l.setAttribute("d", V.stepPath(v, F.x, F.y)); $("output", ctl).textContent = `${st.homes} of ${H}`;
        const pk = Math.max(...v), at = v.indexOf(pk), over = v.filter(x => x > RATING).length;
        side.innerHTML = `<div class="grp">Transformer</div><div class="r"><span><i class="ln" style="background:${col}"></i>${A} at peak</span><b>${(v[at] - base[at]).toFixed(1)} kW</b></div>${row("Peak load", pk.toFixed(1) + " kW")}${row("Peak time", S.hhmm(at))}${row("Peak vs. rating", Math.round(pk / RATING * 100) + "%")}${row("Time above rating", over ? S.dur(over) : "None")}<p class="note">Homes are drawn from the four demonstration premises on similar days. Every home counted here uses the appliance on the day shown.</p>`;
      };
      input("#sl-homes", n => st.homes = +n.value); update();
    }

    if (id === "flex") {
      const X = SHIFT[app], len = 3;
      title.innerHTML = `${A} available in a constrained period <span>weekdays, ${M.name} 2025</span>`;
      ctl.innerHTML = slider("sl-win", "Constrained period start", 12, 21, st.win, 1, "");
      const days = []; for (let d = M.d0; d < M.d1; d++) if (wk(d)) days.push(d);
      const mean = S.meanDay(a, M.d0, M.d1, wk), zero = mean.map(() => 0);
      const F = V.Frame(chart, { y1: Math.ceil(Math.max(...mean, 0.4) * 1.25 * 2) / 2, k, t: 22, unit: "kW", label: "Average demand" });
      const b = G("rect", { y: F.M.t, height: F.h, class: "band" }, F.grid), bt = T(F.over, 0, F.M.t + 15, "Constrained period", "halo dimt");
      area(F, zero, mean, col, 0.22); const p = G("path", { fill: col, opacity: 0.85 }, F.body); line(F, mean, col);
      F.hover(q => ({ html: `<b>${S.hhmm(q)}</b><div>Average ${mean[q].toFixed(2)} kW</div>` }));
      update = () => {
        const q0 = st.win * 4, q1 = Math.min(PER, q0 + len * 4), clip = mean.map((v, q) => q >= q0 && q < q1 ? v * X.share / 100 : 0);
        b.setAttribute("x", F.x(q0)); b.setAttribute("width", F.x(q1) - F.x(q0)); bt.setAttribute("x", F.x(q0) + 7); p.setAttribute("d", V.bandPath(zero, clip, F.x, F.y));
        $("output", ctl).textContent = `${V.clock(st.win)} to ${V.clock(st.win + len)}`;
        const inW = days.map(d => { let e = 0; for (let q = q0; q < q1; q++) e += a[d * PER + q]; return e / 1000; }), used = inW.filter(e => e > 0.3);
        side.innerHTML = `<div class="grp">Flexible load</div>${row("Average shiftable demand", (S.avg(inW) / len * X.share / 100).toFixed(2) + " kW")}${row("On days in use", used.length ? (S.avg(used) / len * X.share / 100).toFixed(2) + " kW" : "None")}${row("In use during period", `${used.length} of ${days.length} weekdays`)}${row("Energy per day in use", used.length ? (S.avg(used) * X.share / 100).toFixed(1) + " kWh" : "None")}<div class="grp">Assumption</div>${row("Shiftable share", X.share + "%")}<p class="note">The curve averages every weekday, including days without use. The shiftable share is an illustrative planning assumption, not a measured response.${moved}</p>`;
      };
      input("#sl-win", n => st.win = +n.value); update();
    }

    if (id === "fc") {
      const E = MLData.get("ev"), L = MLData.get("elec"), all = MLData.PREMISES.map(p => MLData.get(p.id)), own = MLData.date(day).getUTCMonth(), d0 = MLData.doy(own + 1, 1), d1 = own < 11 ? MLData.doy(own + 2, 1) : DAYS, w2 = (d) => !MLData.isWE(d);
      title.innerHTML = `Neighborhood demand by EV adoption <span>1,000 homes, average weekday, ${MON[own]}</span>`;
      ctl.innerHTML = `<div class="tg" role="group" aria-label="Charging behavior">${[[false, "Evening charging"], [true, "Overnight charging"]].map(([v, n]) => `<button type="button" data-m="${v}" aria-pressed="${st.managed === v}">${n}</button>`).join("")}</div>`;
      ctl.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => { st.managed = b.dataset.m === "true"; again(); }));
      const parts = all.map(P => { const g = S.meanDay(P.gross, d0, d1, w2), e = S.meanDay(P.wh.ev, d0, d1, w2); return g.map((v, q) => v - e[q]); }), base = parts[0].map((_, q) => S.avg(parts.map(p => p[q]))); // MW per 1,000 homes
      const c = S.evAttr(E).changed, evP = st.managed ? S.meanDay(E.wh.ev, c.d, DAYS, w2) : S.meanDay(L.wh.ev, 0, DAYS, w2), sc = [[0, "No EVs", V.GRAY], [15, "15% adoption", "#74bfe3"], [30, "30% adoption", "#1a86ba"], [50, "50% adoption", "#0b3f60"]];
      const smooth = (v) => v.map((_, q) => S.avg([-2, -1, 0, 1, 2].map(o => v[(q + o + PER) % PER]))), B = smooth(base), EV = smooth(evP), scen = sc.map(([p]) => B.map((v, q) => v + EV[q] * p / 100));
      const top = V.niceMax(Math.max(...B.map((v, q) => v + Math.max(...EV) * 0.5)));
      const F = V.Frame(chart, { y1: top, k, t: 22, unit: "MW", m: { r: 116 * k }, label: "Forecast load shapes" });
      area(F, B.map(() => 0), B, V.GRAY, 0.14); scen.forEach((v, i) => line(F, v, sc[i][2], { "stroke-width": i ? 2 : 1.5 }));
      let ys = scen.map(v => Math.max(...v)); const ord = scen.map((v, i) => [F.y(v[PER - 1]), i]).sort((x, y) => x[0] - y[0]); let last = -99; ord.forEach(o => { o[0] = Math.max(o[0], last + 15 * k); last = o[0]; }); ord.forEach(([y, i]) => { G("line", { x1: F.M.l + F.w + 4, x2: F.M.l + F.w + 12, y1: y, y2: y, stroke: sc[i][2], "stroke-width": 2 }, F.over); T(F.over, F.M.l + F.w + 17, y + 4, sc[i][1]); });
      F.hover(q => ({ html: `<b>${S.hhmm(q)}</b>${sc.map((s, i) => `<div>${s[1]} ${scen[i][q].toFixed(2)} MW</div>`).join("")}` }));
      side.innerHTML = `<div class="grp">Peak demand</div>${sc.map((s, i) => `<div class="r"><span><i class="ln" style="background:${s[2]}"></i>${s[1]}</span><b>${ys[i].toFixed(2)} MW at ${S.hhmm(scen[i].indexOf(ys[i]))}</b></div>`).join("")}<p class="note">Base load averages the four demonstration premises without EV charging. EV shapes average many days, so they reflect diversity between homes. Adoption levels are scenarios, not forecasts.</p>`;
    }
  }
  return { LIST, apps, draw, nameOf, colorOf };
})();

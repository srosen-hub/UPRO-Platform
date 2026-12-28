/* ---------- ML Intelligence Explorer · analysis ----------
   Everything shown as a number in the explorer is computed here from the premise dataset.
   measure() and similar() use only the aggregate meter signal, as an analyst would. */
const MLStats = (() => {
  const { PER, N, DAYS } = MLData, KW = 1 / 250;
  const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[clamp(Math.floor(q * s.length), 0, s.length - 1)] : 0; };
  const hhmm = (i) => { const m = ((Math.round(i * 15) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const dur = (iv) => { const m = Math.round(iv * 15); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}m` : ""}`; };
  const dLong = (d) => { const t = MLData.date(d); return `${DOW[t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; };
  const memo = new Map(), once = (k, fn) => { if (!memo.has(k)) memo.set(k, fn()); return memo.get(k); };

  const at = (D, id) => id === "solar" ? D.solar : id === "net" ? D.net : id === "gross" ? D.gross : id === "hvac" ? once(D.id + "hvac", () => D.wh.cool.map((v, i) => v + D.wh.heat[i])) : D.wh[id];
  const kwh = (a, d0, d1 = d0 + 1, D) => { let s = 0; for (let i = d0 * PER; i < d1 * PER; i++) if (!D || !D.missing[i]) s += a[i]; return s / 1000; };
  const present = (D) => once(D.id + "present", () => MLData.APPS.filter(a => kwh(D.wh[a.id], 0, DAYS) > 1).map(a => a.id));
  const gaps = (D, d) => { let n = 0; for (let i = d * PER; i < (d + 1) * PER; i++) n += D.missing[i]; return n; };

  /* contiguous periods in which a series exceeds a threshold */
  function runs(a, thr, i0 = 0, i1 = N, gap = 0) {
    const out = []; let s = -1, last = -1;
    for (let i = i0; i < i1; i++) if (a[i] > thr) { if (s < 0) s = i; last = i; } else if (s >= 0 && i - last > gap) { out.push([s, last + 1]); s = -1; }
    if (s >= 0) out.push([s, last + 1]);
    return out;
  }

  /* slowly varying background of the meter signal: 20th percentile over a centered 11-hour window */
  const background = (D) => once(D.id + "bg", () => {
    const b = new Float32Array(N), half = 22;
    for (let i = 0; i < N; i++) { const w = []; for (let j = Math.max(0, i - half); j <= Math.min(N - 1, i + half); j += 2) w.push(D.net[j]); w.sort((x, y) => x - y); b[i] = w[Math.floor(w.length * 0.2)]; }
    return b;
  });

  const SPEC = { ev: [500, 1, 3], wh: [260, 1, 2], pool: [150, 1, 4], cool: [170, 2, 3], heat: [260, 2, 3], other: [360, 1, 2] };
  /* candidate events for a day: periods worth examining, ranked by energy */
  function events(D, d) {
    return once(`${D.id}ev${d}`, () => {
      const lo = d * PER, hi = lo + PER, all = [];
      for (const id in SPEC) {
        const [thr, gap, min] = SPEC[id];
        runs(D.wh[id], thr, Math.max(0, lo - 2), Math.min(N, hi + 40), gap).forEach(([a, b]) => {
          if (a < lo || a >= hi - 2 || b - a < min) return;
          let e = 0; for (let i = a; i < b; i++) e += D.wh[id][i];
          if (e > 900) all.push({ id: `${id}-${a}`, app: id, a, b, e });
        });
      }
      return all.sort((x, y) => y.e - x.e).slice(0, 6).sort((x, y) => x.a - y.a).map(ev => measure(D, ev)).filter(m => m.inc > 0.7);
    });
  }
  const PART = (i) => { const h = (i % PER) / 4; return h < 5 ? "Overnight" : h < 11 ? "Morning" : h < 14 ? "Midday" : h < 17 ? "Afternoon" : h < 21 ? "Evening" : "Late-evening"; };

  /* characteristics of one event, measured on the aggregate signal */
  function measure(D, ev) {
    const s = D.net, { a, b } = ev;
    const pre = [], post = []; for (let k = 1; k <= 4; k++) { if (a - k >= 0) pre.push(s[a - k]); if (b + k < N) post.push(s[b + k]); }
    const bgA = median(pre), bgB = median(post.length ? post : pre), mid0 = (a + b) / 2;
    const slope = (bgB - bgA) / Math.max(1, b - a), bg = (i) => bgA + slope * clamp(i + 0.5 - a, 0, b - a);
    const ex = []; for (let i = a; i < b; i++) ex.push(s[i] - bg(i));
    const inner = ex.length > 4 ? ex.slice(1, -1) : ex, top = quant(inner, 0.6);
    const plate = inner.filter(v => v > top * 0.75), inc = median(plate.length ? plate : inner);
    let t = 0; for (let k = ex.length - 2; k > 0 && ex[k] < inc * 0.9 && ex[k] <= ex[k - 1] + 12; k--) t++;
    const m = avg(plate), sd = Math.sqrt(avg(plate.map(v => (v - m) ** 2)));
    return { ...ev, bgA: bgA * KW, bgB: bgB * KW, bg: (i) => bg(i) * KW, inc: inc * KW, sd: sd * KW, len: b - a, taper: t >= 2 && ev.app === "ev" && ex[ex.length - 1] < inc * 0.75 ? t + 1 : 0,
      taperTo: ex[Math.max(0, ex.length - 2)] * KW, energy: ex.reduce((x, y) => x + y, 0) / 1000, temp: D.temp[Math.floor(mid0)], title: `${PART(a)} load event` };
  }

  /* comparable events in the preceding 30 days, matched on aggregate signal magnitude and duration */
  function similar(D, m, span = 30) {
    const bg = background(D), d1 = Math.floor(m.a / PER), d0 = Math.max(0, d1 - span), out = [], ex = new Float32Array(N);
    for (let i = d0 * PER; i < m.b; i++) ex[i] = D.net[i] - bg[i];
    const short = m.len < 7, q0 = m.a % PER;
    runs(ex, m.inc * 250 * 0.7, d0 * PER, m.a, 1).forEach(([a, b]) => {
      let e = 0; for (let i = a; i < b; i++) e += ex[i];
      const lvl = e / (b - a) * KW, L = b - a;
      const off = Math.abs(((a % PER) - q0 + 144) % PER - 48);
      if (lvl < m.inc * 1.35 && L >= Math.max(1, m.len * 0.4) && L <= m.len * 2.4 && (!short || off <= 10)) out.push([a, b]);
    });
    return { list: out, d0, d1, days: d1 - d0, on: new Set(out.map(o => Math.floor(o[0] / PER))).size };
  }

  /* appliance attributes, derived after detection */
  const onPeak = (i) => { const h = (i % PER) / 4; return h >= 16 && h < 21 && !MLData.isWE(Math.floor(i / PER)); };
  const sessions = (D, id) => once(D.id + "ses" + id, () => { const [thr, gap, min] = SPEC[id]; return runs(D.wh[id], id === "wh" ? 200 : thr, 0, N, gap).filter(([a, b]) => b - a >= (id === "wh" ? 1 : min)).map(([a, b]) => { let e = 0, pk = 0, mx = 0; for (let i = a; i < b; i++) { e += D.wh[id][i]; if (onPeak(i)) pk += D.wh[id][i]; mx = Math.max(mx, D.wh[id][i]); } return { a, b, e: e / 1000, pk: pk / 1000, mx: mx * KW, d: Math.floor(a / PER) }; }); });
  const profile24 = (D, id, d0 = 0, d1 = DAYS) => { const a = at(D, id), h = new Array(24).fill(0); let t = 0; for (let i = d0 * PER; i < d1 * PER; i++) { h[Math.floor((i % PER) / 4)] += a[i]; t += a[i]; } return h.map(v => t ? v / t : 0); };
  /* narrowest window of the day that holds a share of energy */
  function window24(p, share = 0.6) { let best = [0, 24]; for (let s = 0; s < 24; s++) { let e = 0, k = 0; while (e < share && k < 24) { e += p[(s + k) % 24]; k++; } if (k < best[1]) best = [s, k]; } return `${String(best[0]).padStart(2, "0")}:00 to ${String((best[0] + best[1]) % 24).padStart(2, "0")}:00`; }

  function evAttr(D) {
    return once(D.id + "evA", () => {
      const S = sessions(D, "ev"), first = S[0].d, weeks = (DAYS - first) / 7, kw = median(S.map(s => s.mx));
      const share = (l) => { const e = avg(l.map(s => s.e)); return e ? avg(l.map(s => s.pk)) / e : 0; };
      let best = null; // single change point that maximizes the difference in on-peak share
      for (let k = 15; k < S.length - 15; k++) { const x = share(S.slice(0, k)), y = share(S.slice(k)), g = Math.abs(x - y) * Math.sqrt(k * (S.length - k)) / S.length; if (!best || g > best.g) best = { g, k, x, y, d: S[k].d }; }
      while (best && best.k < S.length - 5 && S[best.k].pk / S[best.k].e > 0.25) { best.k++; best.d = S[best.k].d; }
      const changed = best && Math.abs(best.x - best.y) > 0.2 ? best : null;
      return { S, first, kw, type: kw < 3.5 ? "L1" : "L2", dur: avg(S.map(s => s.b - s.a)), freq: S.length / weeks, peak: share(S), e: S.reduce((x, s) => x + s.e, 0), changed,
        win: window24(profile24(D, "ev", changed ? changed.d : 0)), winBefore: changed ? window24(profile24(D, "ev", first, changed.d)) : null };
    });
  }
  const dailyT = (D) => once(D.id + "dT", () => Array.from({ length: DAYS }, (_, d) => { let s = 0; for (let i = d * PER; i < (d + 1) * PER; i++) s += D.temp[i]; return s / PER; }));
  function hvacAttr(D) {
    return once(D.id + "hv", () => {
      const T = dailyT(D), pts = T.map((t, d) => ({ d, t, c: kwh(D.wh.cool, d), h: kwh(D.wh.heat, d), away: D.occ[d].away })), ok = pts.filter(p => !p.away);
      const fit = (l, x, y) => { const mx = avg(l.map(x)), my = avg(l.map(y)); let n = 0, q = 0; l.forEach(p => { n += (x(p) - mx) * (y(p) - my); q += (x(p) - mx) ** 2; }); return { b: n / q, a: my - n / q * mx }; };
      const mode = (id, f) => {
        const on = ok.filter(f); if (on.length < 25) return null;
        const y = id === "cool" ? (p) => p.c : (p) => p.h, a = D.wh[id], iv = []; let hrs = 0;
        on.forEach(p => { for (let i = p.d * PER; i < (p.d + 1) * PER; i++) if (a[i] > 60) { iv.push(a[i] * KW); hrs += 0.25; } });
        return { days: on.length, fit: fit(on, p => p.t, y), kw: quant(iv, 0.9), hours: hrs / on.length, kwh: kwh(a, 0, DAYS) };
      };
      const cool = mode("cool", p => p.c > 1), heat = mode("heat", p => p.h > 1);
      // like-for-like: days with similar mean temperature, first vs second half of the cooling season
      let cmp = null; const cd = ok.filter(p => p.c > 2 && p.t > 68);
      if (cd.length > 40) {
        const mid = MLData.doy(7, 28), A = cd.filter(p => p.d < mid), B = cd.filter(p => p.d >= mid); let wa = 0, wb = 0, n = 0;
        for (let t = 68; t < 100; t += 2) { const x = A.filter(p => p.t >= t && p.t < t + 2), y = B.filter(p => p.t >= t && p.t < t + 2); if (x.length > 1 && y.length > 1) { const w = Math.min(x.length, y.length); wa += avg(x.map(p => p.c)) * w; wb += avg(y.map(p => p.c)) * w; n += w; } }
        if (n > 8) cmp = { pct: wb / wa - 1, n, mid };
      }
      return { pts, cool, heat, cmp };
    });
  }
  function whAttr(D) {
    return once(D.id + "whA", () => {
      const S = sessions(D, "wh"), big = S.filter(s => s.e > 0.7), hr = (s) => (s.a % PER) / 4, act = new Set(big.map(s => s.d)).size;
      const am = big.filter(s => hr(s) >= 4 && hr(s) < 11), pm = big.filter(s => hr(s) >= 17);
      return { S, n: big.length / act, dur: median(big.map(s => s.e / quant(S.map(x => x.mx), 0.9) * 4)), kw: quant(S.map(s => s.mx), 0.95), am: median(am.map(s => s.a % PER)), pm: median(pm.map(s => s.a % PER)), amDays: new Set(am.map(s => s.d)).size / act, pmDays: new Set(pm.map(s => s.d)).size / act, standby: S.length - big.length, kwh: kwh(D.wh.wh, 0, DAYS) };
    });
  }
  function poolAttr(D) {
    const S = sessions(D, "pool"), days = new Set(S.map(s => s.d)).size, hrs = (a, b) => { const l = S.filter(s => s.d >= a && s.d < b); return l.reduce((x, s) => x + s.b - s.a, 0) / 4 / new Set(l.map(s => s.d)).size; };
    return { kw: median(S.map(s => s.mx)), runs: S.length / days, summer: hrs(152, 244), winter: hrs(0, 60), days, kwh: kwh(D.wh.pool, 0, DAYS), start: median(S.map(s => s.a % PER)) };
  }
  function solarAttr(D) {
    let ex = 0, self = 0, hrs = new Set(), mx = 0; for (let i = 0; i < N; i++) { if (D.net[i] < 0) { ex -= D.net[i]; hrs.add(Math.floor(i / PER)); } self += Math.min(D.solar[i], D.gross[i]); mx = Math.max(mx, D.solar[i]); }
    return { kwh: kwh(D.solar, 0, DAYS), exp: ex / 1000, self: self / 1000, expDays: hrs.size, peak: mx * KW };
  }

  /* recommended days: chosen by rule from the dataset, never on days with missing intervals */
  function recommended(D) {
    return once(D.id + "rec", () => {
      const used = [], full = Array.from({ length: DAYS - 2 }, (_, d) => d + 1).filter(d => !gaps(D, d) && !gaps(D, d + 1));
      const pick = (label, hint, score, f = () => true) => { let b = -1, bs = -Infinity; full.forEach(d => { if (used.some(u => Math.abs(u.d - d) < 5) || !f(d)) return; const s = score(d); if (s > bs) { bs = s; b = d; } }); if (b >= 0 && bs > -1e8) used.push({ d: b, label, hint }); };
      const E = (id, d) => kwh(D.wh[id], d), top = (d, id) => events(D, d).filter(e => e.app === id).sort((x, y) => y.e - x.e)[0];
      const evScore = (d, h0, h1, len, ov) => { const e = top(d, "ev"); if (!e) return -1e9; const h = (e.a % PER) / 4; if (h < h0 || h > h1) return -1e9; return -Math.abs(e.len / 4 - len) * 2 + (e.taper ? 14 : 0) - Math.abs(e.inc - D.premise.ev.kw) * 2.5 - e.sd * 5 + ov(d); };
      if (D.premise.ev) {
        const A = D.premise.ev, sh = A.shift > 0 ? A.shift : DAYS;
        pick("Sustained evening demand", "A long, steady step in the evening", d => (top(d, "ev") && top(d, "ev").b % PER < 60 ? -40 : 0) + evScore(d, 17.4, 19.4, 3.5, x => Math.min(3, E("cool", x) * 0.2) + (E("wh", x) > 3 ? 1 : 0)), d => d < sh && d > Math.max(130, A.from + 34));
        pick("Demand across midnight", "Continues into the following morning", d => evScore(d, 21, 24, 4.2, () => 0) + (events(D, d).some(e => e.app === "ev" && e.b > (d + 1) * PER + 5) ? 3 : -4), d => A.shift < 0 || d > sh);
        pick("Weekend daytime load", "A comparable step at a different hour", d => evScore(d, 9.5, 14.8, 2.8, () => 0), d => MLData.isWE(d) && d < sh && d > 60);
      }
      if (D.premise.hp) pick("Coldest weather", "High demand from early morning", d => E("heat", d));
      if (D.solar) {
        pick("Clear spring day", "Net demand falls below zero at midday", d => kwh(D.solar, d) - E("cool", d) * 0.5 + (events(D, d).some(e => e.app === "wh") ? 1 : 0), d => d > 80 && d < 150);
        pick("Hot day, high evening demand", "Demand rises as the daytime dip ends", d => { let s = 0; for (let i = d * PER + 72; i < d * PER + 88; i++) s += D.net[i]; return s / 1000; }, d => d > 150 && d < 260);
        pick("Broken cloud", "Irregular interval-to-interval variation", d => { let s = 0; for (let i = d * PER + 36; i < d * PER + 64; i++) s += Math.abs(D.solar[i] - D.solar[i - 1]); return s; });
      }
      if (D.premise.pool) {
        pick("Hot weekday", "Demand climbs through the afternoon", d => E("cool", d) + E("pool", d), d => !MLData.isWE(d));
        pick("Mild spring day", "One flat daytime block, little else", d => -E("cool", d) * 3 + E("pool", d) - E("other", d) * 0.2, d => d > 85 && d < 140);
        pick("Hot day, late season", "Compare with similar weather in June", d => E("cool", d), d => d > 238 && d < 275);
      } else pick("Hottest weather", "Demand follows outdoor temperature", d => E("cool", d));
      pick("Low occupancy", "Little variation beyond the background", d => -kwh(D.gross, d), d => D.occ[d].away && D.occ[d - 1].away);
      return used.slice(0, 5);
    });
  }

  /* illustrative tariff used by the rate, bill and CX examples */
  const RATE = { off: 0.13, on: 0.36, exp: 0.06, label: "Illustrative time-of-use rate: $0.36/kWh weekdays 16:00 to 21:00, $0.13/kWh otherwise, $0.06/kWh export credit" };
  const price = (i) => onPeak(i) ? RATE.on : RATE.off;
  const cost = (D, id, d0, d1) => { const a = at(D, id); let c = 0; for (let i = d0 * PER; i < d1 * PER; i++) c += (a[i] < 0 ? a[i] * RATE.exp : a[i] * price(i)) / 1000; return c; };
  /* mean kW by interval of day */
  const meanDay = (a, d0, d1, f = () => true) => { const s = new Float64Array(PER); let n = 0; for (let d = d0; d < d1; d++) { if (!f(d)) continue; n++; for (let q = 0; q < PER; q++) s[q] += a[d * PER + q] * KW; } return s.map(v => n ? v / n : 0); };

  return { KW, hhmm, dur, dLong, at, kwh, present, gaps, runs, events, similar, median, avg, quant, evAttr, hvacAttr, whAttr, poolAttr, solarAttr, recommended, profile24, window24, RATE, price, cost, meanDay, onPeak, dailyT, sessions };
})();

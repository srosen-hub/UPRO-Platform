/* ---------- ML Intelligence Explorer · demonstration data ----------
   Deterministic synthetic premises, one calendar year at 15-minute resolution.
   Loads are simulated in continuous time (thermostat, tank, battery and schedule behavior), then metered
   into 15-minute intervals as integer watt-hours, so appliance values sum to the meter exactly.

   To use production model outputs instead, return the same object from MLData.get(id):
     { id, wh: { <appliance>: Int32Array(35040) }, solar, gross, net: Int32Array, temp: Float32Array, missing: Uint8Array }
   Values are Wh per interval; interval-average kW = Wh / 250. */
const MLData = (() => {
  const DAYS = 365, PER = 96, N = DAYS * PER, T0 = Date.UTC(2025, 0, 1);
  const date = (d) => new Date(T0 + d * 864e5);
  const doy = (m, day) => Math.round((Date.UTC(2025, m - 1, day) - T0) / 864e5);
  const isWE = (d) => { const w = date(d).getUTCDay(); return w === 0 || w === 6; };

  // Stack order, bottom to top.
  // Colors are the AWB design library values (Chart/Appliance/*), listed in AWB's stacking order.
  // AWB has no solar variable, so solar uses the Bidgely web appliance palette.
  const APPS = [
    { id: "ao",    name: "Always on",         color: "#a9a9f5" },
    { id: "ref",   name: "Refrigeration",     color: "#7af3f3" },
    { id: "ev",    name: "EV charging",       color: "#72ffb8" },
    { id: "pool",  name: "Pool pump",         color: "#ff6d9f" },
    { id: "wh",    name: "Water heating",     color: "#ff7a00" },
    { id: "light", name: "Lighting",          color: "#efef42" },
    { id: "other", name: "Other",             color: "#606f89" },
    { id: "cool",  name: "Cooling",           color: "#009af8" },
    { id: "heat",  name: "Heating",           color: "#f83e16" },
  ];
  const SOLAR = { id: "solar", name: "Solar generation", color: "#ffb84f" };

  const PREMISES = [
    { id: "elec", code: "Premise 01", name: "All-electric home", desc: "Heat pump, EV, electric water heating and a pool pump", seed: 2773,
      lat: 41.5, wx: { mean: 51, amp: 23, diurnal: 15.5, front: 7 }, workday: [6.2, 7.9, 17.6, 22.6], wfh: 0.3, base: 0.2,
      ac: { kw: 2.7, cap: 2.7, tau: 15, sp: 75 }, hp: { kw: 2.9, cap: 2.9, aux: 4.8, sp: 69 }, wh: { kw: 4.5, showers: 3 },
      smart: true, pool: { kw: 1.4, open: [doy(4, 24), doy(10, 5)] },
      ev: { from: doy(3, 20), shift: -1, kw: 7.4, drive: 11 }, dryer: 3, vac: [[doy(2, 15), 6], [doy(7, 26), 8]] },
    { id: "ev", code: "Premise 02", name: "New EV owner", desc: "EV charging begins in spring, then changes in early autumn", seed: 4107,
      lat: 39, wx: { mean: 56, amp: 21.5, diurnal: 17, front: 6.2 }, workday: [6.4, 8.1, 17.9, 22.9], wfh: 0.16, base: 0.17,
      ac: { kw: 3.1, cap: 1.3, tau: 13, sp: 75, small: true }, gas: true, smart: true, wh: { kw: 4.5, showers: 2 }, ev: { from: doy(4, 11), shift: doy(9, 16), kw: 6.9, drive: 9.5 },
      dryer: 2.6, vac: [[doy(3, 8), 7], [doy(8, 2), 9]] },
    { id: "cooling", code: "Premise 03", name: "High summer cooling demand", desc: "Air conditioner that short cycles, and a scheduled pool pump", seed: 9219,
      lat: 32.5, wx: { mean: 69, amp: 20, diurnal: 21, front: 4.6 }, workday: [6.1, 7.7, 17.3, 22.4], wfh: 0.38, base: 0.26,
      ac: { kw: 5.4, cap: 5.2, tau: 11.5, sp: 75, short: { band: 0.08, loss: 0.5 } }, gas: true, pool: { kw: 1.62 },
      dryer: 3.1, vac: [[doy(6, 18), 6], [doy(11, 25), 5]] },
    { id: "solar", code: "Premise 04", name: "Solar household", desc: "Daytime generation, net exports and evening demand", seed: 6331,
      lat: 36, wx: { mean: 62, amp: 17.5, diurnal: 20, front: 5 }, workday: [6.6, 8.4, 17.6, 23.2], wfh: 0.2, base: 0.21,
      ac: { kw: 3.4, cap: 3, tau: 13, sp: 76 }, gas: true, wh: { kw: 4.4, showers: 3 }, solar: { kwp: 7.4, inv: 6 },
      dryer: 3.4, vac: [[doy(7, 9), 11]] },
  ];

  function simulate(p) {
    const r = rng(p.seed);
    const gauss = () => { let u = 0; while (u < 1e-9) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * r()); };
    const U = (a, b) => a + (b - a) * r();
    const kw = {}; APPS.forEach(a => kw[a.id] = new Float64Array(N));
    const pv = new Float64Array(N);
    // Meter a constant load over [startMin, startMin + dur), splitting energy across the intervals it touches.
    const add = (arr, start, dur, load) => {
      let t = start; const end = start + dur;
      while (t < end) { const i = Math.floor(t / 15), stop = Math.min(end, (i + 1) * 15); if (i >= 0 && i < N) arr[i] += load * (stop - t) / 15; t = stop; }
    };

    /* weather: seasonal mean, persistent fronts, cloud-dependent diurnal range, short-term noise */
    const temp = new Float32Array(N), mean = new Float64Array(DAYS + 2), rngD = new Float64Array(DAYS + 2), cloud = new Float64Array(DAYS + 2);
    let f = 0, c = 0.3;
    for (let d = 0; d < DAYS + 2; d++) {
      const winter = 0.5 + 0.5 * Math.cos(2 * Math.PI * (d - 18) / 365);
      f = 0.74 * f + gauss() * p.wx.front * (0.45 + 0.55 * winter) * 0.72;
      { const u = r(); c = clamp(0.34 * c + 0.66 * (r() < 0.56 ? u * 0.32 : 0.3 + u * 0.7) + 0.07 * winter, 0, 1); }
      cloud[d] = c; mean[d] = p.wx.mean - p.wx.amp * Math.cos(2 * Math.PI * (d - 21) / 365) + f - (c - 0.35) * 5 * (1 - winter);
      rngD[d] = p.wx.diurnal * (1.18 - 0.75 * c);
    }
    let wn = 0;
    for (let i = 0; i < N; i++) {
      const d = Math.floor(i / PER), h = (i % PER) / 4, x = h / 24 - 0.5;
      const m = x < 0 ? mean[Math.max(0, d - 1)] * -x + mean[d] * (1 + x) : mean[d] * (1 - x) + mean[d + 1] * x;
      wn = 0.93 * wn + gauss() * 0.32;
      temp[i] = m + rngD[d] / 2 * (0.93 * Math.cos(2 * Math.PI * (h - 15.6) / 24) + 0.12 * Math.cos(4 * Math.PI * (h - 14) / 24)) + wn;
    }

    /* solar geometry, used for generation, lighting and heat gain */
    const sun = new Float64Array(N), poa = new Float64Array(N), rad = Math.PI / 180, lat = p.lat * rad, tilt = 24 * rad;
    for (let i = 0; i < N; i++) {
      const d = Math.floor(i / PER), h = (i % PER) / 4 + 0.125, dec = 23.45 * rad * Math.sin(2 * Math.PI * (d - 80) / 365), H = (h - 12.25) * 15 * rad;
      const s = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
      sun[i] = Math.max(0, s);
      const inc = Math.sin(lat - tilt) * Math.sin(dec) + Math.cos(lat - tilt) * Math.cos(dec) * Math.cos(H - 0.16);
      poa[i] = s > 0.02 ? Math.max(0, inc) * Math.exp(-0.13 / Math.max(0.05, s)) * 1.12 : 0;
    }

    /* occupancy */
    const vac = (d) => p.vac.some(([a, n]) => d >= a && d < a + n);
    const occ = [];
    for (let d = 0; d <= DAYS; d++) {
      const we = isWE(d), away = vac(d), hol = [0, doy(5, 26), doy(7, 4), doy(9, 1), doy(11, 27), doy(11, 28), doy(12, 25), doy(12, 26)].includes(d);
      const home = !away && (we || hol || r() < p.wfh);
      const wake = (we || hol ? U(7.2, 9.3) : p.workday[0] + gauss() * 0.28), sleep = p.workday[3] + (we ? 0.6 : 0) + gauss() * 0.5;
      const out = home ? (r() < 0.6 ? [U(10, 14), 0] : null) : [p.workday[1] + gauss() * 0.22, 0];
      if (out) out[1] = home ? out[0] + U(0.8, 3.6) : p.workday[2] + gauss() * 0.55 + (r() < 0.13 ? U(1, 2.8) : 0);
      occ.push({ we, away, home, hol, wake, sleep, out });
    }
    const present = (d, h) => { const o = occ[d]; return !o.away && !(o.out && h >= o.out[0] && h < o.out[1]); };
    const awake = (d, h) => present(d, h) && h >= occ[d].wake && h < occ[d].sleep;

    /* always on: step changes over the year plus slow drift */
    let lvl = p.base, drift = 0, next = 0;
    for (let i = 0; i < N; i++) {
      if (i >= next) { if (i) lvl = clamp(lvl + (r() < 0.5 ? -1 : 1) * U(0.012, 0.055), p.base * 0.75, p.base * 1.7); next = i + Math.floor(U(18, 62) * PER); }
      drift = 0.985 * drift + gauss() * 0.0022;
      kw.ao[i] = Math.max(0.06, lvl + drift);
    }

    /* refrigeration: compressor cycles that lengthen with room temperature, plus defrost */
    for (let t = 0, defrost = U(600, 2400); t < N * 15;) {
      const warm = clamp((temp[Math.min(N - 1, Math.floor(t / 15))] - 50) / 45, 0, 1), on = U(15, 27) * (1 + 0.45 * warm) * (r() < 0.08 ? 1.8 : 1), off = U(24, 47) * (1 - 0.3 * warm);
      add(kw.ref, t, on, 0.135 + 0.03 * warm + gauss() * 0.006);
      if (t > defrost) { add(kw.ref, t + on, U(14, 24), 0.36); defrost = t + U(1500, 3100); }
      t += on + off;
    }

    /* A short-cycling unit has a tight on/off band and too much capacity, so it stops before it runs efficiently:
       during the first 6 minutes of every run it draws full power but delivers little cooling. */
    // on: minutes per day the unit runs, used for saturation (a unit that runs nonstop and cannot keep up)
    const hv = { starts: new Uint16Array(DAYS), longest: new Uint16Array(DAYS), // longest: minutes of the longest unbroken cooling run that day
      on: { cool: new Uint16Array(DAYS), heat: new Uint16Array(DAYS) }, runMin: 0, lost: 0, aux: 0 };
    /* space conditioning: one-node thermal model with a deadband thermostat, 3-minute steps */
    {
      let Tin = p.gas || p.hp ? 68 : 74, cool = false, heat = false, spD = 0, ran = 0, blower = false, aux = false;
      for (let s = 0; s < N * 5; s++) {
        const i = Math.floor(s / 5), d = Math.floor(i / PER), h = (s % 480) / 20, To = temp[i];
        if (s % 480 === 0) { if (r() < 0.16) spD = U(-1.8, 1.8); else if (r() < 0.3) spD *= 0.4; }
        const here = present(d, h), asleep = h < occ[d].wake - 0.4 || h > occ[d].sleep;
        const gain = sun[i] * (1 - 0.7 * cloud[d]) * 1.05 + (here ? 0.28 : 0.1);
        let dT = (To - Tin) / p.ac.tau + gain;
        const m3 = (mean[d] + mean[Math.max(0, d - 1)] + mean[Math.max(0, d - 2)]) / 3;
        if (m3 > 55 && To < Tin - 2 && Tin > 71 && here && m3 < 70) dT += (To - Tin) * 0.35; // open windows
        // cooling
        const spC = p.ac.sp + spD + (occ[d].away ? 8 : here ? (asleep ? -1 : 0) : 3.2);
        if (m3 > 63) { const bd = p.ac.short ? p.ac.short.band : 0.35; if (Tin > spC + bd && !cool) { cool = true; ran = 0; hv.starts[d]++; } if (Tin < spC - bd) cool = false; } else cool = false;
        if (cool) {
          const eff = p.ac.short && ran < 2 ? 1 - p.ac.short.loss : 1, w = p.ac.kw * (1 + 0.0105 * (To - 88)) * (1 + gauss() * 0.012) / 5;
          dT -= p.ac.cap * eff * (1 - 0.007 * (To - 85)); kw.cool[i] += w; ran++; hv.longest[d] = Math.max(hv.longest[d], ran * 3); hv.on.cool[d] += 3; hv.runMin += 3; hv.lost += w * (1 - eff) / 4;
        }
        // heating
        const spH = (p.hp ? p.hp.sp : 69) + spD * 0.6 + (occ[d].away ? -9 : asleep ? -3 : here ? 0 : -3.5);
        if (m3 < 60) {
          if (p.hp) {
            if (Tin < spH - 0.35) heat = true; if (Tin > spH + 0.35) { heat = false; aux = false; }
            if (heat) {
              hv.on.heat[d] += 3;
              if (Tin < spH - 2.3 || To < 14) aux = true; if (Tin > spH - 0.9 && To > 16) aux = false;
              dT += p.hp.cap * (1 + 0.0125 * (To - 40)); kw.heat[i] += p.hp.kw * (1 - 0.004 * (To - 40)) * (1 + gauss() * 0.015) / 5;
              if (aux) { dT += 2.4; kw.heat[i] += p.hp.aux / 5; hv.aux += p.hp.aux / 20; }
              else if (To < 38 && To > 18 && s % 1480 < 3) kw.heat[i] += p.hp.aux * 0.5 / 5; // defrost
            }
          } else {
            if (Tin < spH - 0.4) blower = true; if (Tin > spH + 0.4) blower = false;
            if (blower) { dT += 5.2; kw.other[i] += 0.43 / 5; } // gas furnace blower: not electric heating
          }
        } else { heat = blower = aux = false; }
        Tin += dT * 0.05;
      }
    }

    /* electric water heating: draws create tank recovery events; recoveries queue on one element */
    if (p.wh) {
      let busy = 0;
      const recover = (t, kwh) => { const st = Math.max(busy, t), dur = kwh / p.wh.kw * 60; add(kw.wh, st, dur, p.wh.kw * (1 + gauss() * 0.008)); busy = st + dur; };
      let standby = 200;
      for (let d = 0; d < DAYS; d++) {
        const o = occ[d], b = d * 1440, inlet = 1 + 0.24 * Math.cos(2 * Math.PI * (d - 35) / 365), ev = [];
        if (!o.away) {
          for (let k = 0; k < p.wh.showers; k++) if (r() < (k ? 0.72 : 0.93)) ev.push([o.wake * 60 + 8 + k * U(12, 34), U(0.9, 2.1)]);
          if (r() < 0.62) ev.push([U(18.6, 20.6) * 60, U(0.4, 1.3)]);
          if (r() < 0.38) ev.push([U(20.4, 22.4) * 60, U(0.9, 2.2)]);
          if (o.home && r() < 0.5) ev.push([U(10, 16) * 60, U(0.3, 1.5)]);
        }
        while (standby < 1440) { ev.push([standby, U(0.18, 0.34)]); standby += U(420, 900); } standby -= 1440;
        ev.sort((a, z) => a[0] - z[0]).forEach(([t, e]) => recover(b + t + 4, e * inlet));
      }
    }

    /* EV: energy deficit from driving, plug-in behavior, session taper */
    if (p.ev) {
      let need = 6, busy = 0;
      for (let d = Math.max(0, p.ev.from); d < DAYS; d++) {
        const o = occ[d], b = d * 1440; if (o.away) continue;
        need += o.home ? (r() < 0.75 ? U(1.5, 9) : 0) : p.ev.drive * (0.75 + r() * 0.55); if (r() < 0.045) need += U(12, 26);
        need = Math.min(need, 58);
        const night = p.ev.shift >= 0 && d >= p.ev.shift, first = d === p.ev.from;
        if (first) need = 24;
        if (!first && need < U(7, 21)) continue;
        if (!first && r() < 0.13) continue;
        const ret = o.out ? o.out[1] : U(15, 19);
        let st = ret * 60 + U(4, 48), k = r();
        if (night) st = k < 0.74 ? 23 * 60 + U(0, 9) : k < 0.88 ? U(23.4, 25.6) * 60 : st;
        else if (o.home && k < 0.36) st = U(9.6, 14.5) * 60;
        else if (k > 0.86) st = Math.max(st, U(20.5, 23) * 60);
        st = Math.max(b + st, busy + 60);
        const P = p.ev.kw * (1 + gauss() * 0.012), partial = r() < 0.16 ? U(0.4, 0.75) : 1, E = need * 1.1 * partial, taper = partial === 1 && r() < 0.72 ? U(24, 62) : 0;
        let left = E, t = st, ph = 0;
        while (left > 0 && t < st + 660) {
          const mainEnd = taper ? taper / 60 * P * 0.52 : 0, hot = left <= mainEnd;
          if (hot && !ph) ph = t;
          const load = hot ? Math.max(P * 0.16, P * Math.exp(-1.75 * (t - ph) / taper)) : P * (1 + gauss() * 0.006);
          add(kw.ev, t, 3, load); left -= load / 20; t += 3;
        }
        busy = t; need *= 1 - partial;
      }
    }

    /* pool pump: run time follows season and water temperature, with irregular starts, split runs and off days */
    if (p.pool) {
      let filt = 0, off = 0, water = mean[0], js = 0, jl = 0;
      for (let d = 0; d < DAYS; d++) {
        water += (mean[d] - water) * 0.07; js = 0.7 * js + gauss() * 0.24; jl = 0.72 * jl + gauss() * 0.36;
        const warm = clamp((water - 50) / 36, 0, 1), S = [0, 9.9 - 1.9 * warm + js, Math.max(1.6, 3 + 4.9 * Math.pow(warm, 1.4) + jl)]; filt = filt > U(26, 44) ? 0 : filt + 1;
        if (p.pool.open && (d < p.pool.open[0] || d >= p.pool.open[1])) continue;
        if (off > 0) { off--; continue; } if (r() < 0.012) off = Math.floor(U(1, 4));
        const st = S[1] * 60 + U(-6, 6), split = r() < 0.12 ? U(0.35, 0.65) : 2, rest = split < 1 ? U(45, 170) : 0, load = p.pool.kw * (1 - 0.0022 * filt + gauss() * 0.008);
        const cut = r() < 0.05 ? U(0.4, 0.8) : 1;
        for (let t = 0; t < S[2] * 60 * cut; t += 15) add(kw.pool, d * 1440 + st + t + (t > S[2] * 60 * split ? rest : 0), Math.min(15, S[2] * 60 * cut - t), load * (t < 15 ? 1.05 : 1) * (1 + gauss() * 0.006));
        if (!occ[d].away && r() < 0.06) add(kw.pool, d * 1440 + U(17, 20) * 60, U(40, 130), load);
      }
    }

    /* everything else: lighting, cooking, laundry, electronics, irregular background */
    // sub: kWh per month inside "other" for the categories Bidgely estimates with rules rather than detects
    const sub = { cook: new Float64Array(12), laundry: new Float64Array(12), ent: new Float64Array(12) }, mon = (d) => date(d).getUTCMonth();
    let tv = 0;
    for (let i = 0; i < N; i++) {
      const d = Math.floor(i / PER), h = (i % PER) / 4, a = awake(d, h), dark = sun[i] < 0.12;
      tv = 0.82 * tv + 0.18 * r();
      let o = 0;
      if (a) kw.light[i] += dark ? 0.2 + 0.16 * r() : 0.02;
      else if (occ[d].away && dark && h > 18 && h < 22.7) kw.light[i] += 0.045;
      if (a) o += 0.05 + tv * 0.17 + (h > 18 ? 0.09 : 0) + (occ[d].home && h > 9 && h < 17 && !occ[d].we ? 0.11 : 0);
      kw.other[i] += o + Math.abs(gauss()) * 0.006; sub.ent[mon(d)] += o / 4;
      if (p.id !== "cooling" && temp[i] > 66 && r() < 0.24) kw.other[i] += 0.16; // dehumidifier
    }
    let hamper = 1;
    for (let d = 0; d < DAYS; d++) {
      const o = occ[d], b = d * 1440, X = kw.other, put = (id, t, m, load) => { add(X, t, m, load); sub[id][mon(d)] += load * m / 60; }; if (o.away) continue;
      if (r() < 0.86) put("cook", b + o.wake * 60 + U(6, 26), U(4, 9), U(0.9, 1.4));
      if (r() < 0.55) put("cook", b + o.wake * 60 + U(12, 40), U(2, 5), U(1, 1.5));
      if (r() < 0.45) add(X, b + o.wake * 60 + U(18, 50), U(4, 10), U(1.2, 1.7));
      if (o.home && r() < 0.6) put("cook", b + U(11.6, 13.4) * 60, U(5, 22), U(0.8, 1.7));
      const din = (o.we ? U(17, 19.6) : (o.out ? Math.max(17.2, o.out[1]) : 17.5) + U(0.2, 1.3)) * 60, big = o.hol ? 1 : r();
      if (big < 0.7) { put("cook", b + din, U(10, 27), U(1.1, 2)); if (r() < 0.6) put("cook", b + din + U(4, 16), U(5, 14), U(0.8, 1.4)); }
      if (big < 0.3 || o.hol) { put("cook", b + din - 14, U(10, 14), 2.5); for (let k = 0, t = din; k < (o.hol ? 14 : U(3, 8)); k++) { put("cook", b + t, U(2.5, 4.5), 2.5); t += U(6.5, 9); } }
      if (r() < 0.6) { const t = b + U(19.6, 22.4) * 60; put("laundry", t + 6, U(12, 18), 1.15); put("laundry", t + 48, U(10, 20), 1.1); put("laundry", t, 85, 0.09); }
      hamper += o.we ? 0.75 : 0.2;
      if (hamper > U(0.5, 1.6)) { hamper = 0; let t = b + (o.home ? U(9, 16) : U(18.4, 20.3)) * 60; for (let k = 0; k < (o.we ? 1 + Math.floor(r() * 3) : 1); k++) { put("laundry", t, 38, 0.35); for (let q = 0, m = U(34, 56); q < m; q += 7) put("laundry", t + 44 + q, q < m * 0.6 ? 7 : U(2.5, 5.5), p.dryer); t += U(52, 74); } }
      if (o.we && r() < 0.35) add(X, b + U(9.5, 16) * 60, U(9, 26), U(0.9, 1.3));
      if (r() < 0.1) add(X, b + U(9, 21) * 60, U(12, 90), U(0.3, 1.3));
    }

    /* PV: plane-of-array irradiance, moving cloud, inverter limit */
    if (p.solar) {
      let k = 1;
      for (let i = 0; i < N; i++) {
        const c0 = cloud[Math.floor(i / PER)], swing = c0 * (1 - c0) * 4;
        k = 0.62 * k + 0.38 * clamp(1 - 0.95 * Math.pow(c0, 1.25) + gauss() * 0.4 * swing, 0.05, 1.04);
        pv[i] = Math.min(p.solar.inv * (0.985 + r() * 0.012), p.solar.kwp * 0.83 * poa[i] * k * (1 - 0.0021 * Math.max(0, temp[i] - 60)));
        if (pv[i] < 0.012) pv[i] = 0;
      }
    }

    /* meter: integer Wh per interval, then short communication gaps */
    const wh = {}, gross = new Int32Array(N), net = new Int32Array(N), solar = new Int32Array(N), missing = new Uint8Array(N);
    APPS.forEach(({ id }) => { const a = wh[id] = new Int32Array(N), k = kw[id]; for (let i = 0; i < N; i++) { a[i] = Math.round(k[i] * 250); gross[i] += a[i]; } });
    for (let i = 0; i < N; i++) { solar[i] = Math.round(pv[i] * 250); net[i] = gross[i] - solar[i]; }
    for (let g = 0; g < 6; g++) { const st = Math.floor(U(6, 350) * PER), len = g === 0 ? Math.floor(U(100, 170)) : Math.floor(U(3, 22)); for (let i = st; i < st + len; i++) missing[i] = 1; }
    return { ...p, premise: p, wh, gross, net, solar: p.solar ? solar : null, temp, missing, occ, cloud, hv, sub };
  }

  const cache = {};
  const get = (id) => cache[id] || (cache[id] = simulate(PREMISES.find(p => p.id === id)));
  return { DAYS, PER, N, APPS, SOLAR, PREMISES, get, date, doy, isWE, app: (id) => id === "solar" ? SOLAR : APPS.find(a => a.id === id) };
})();

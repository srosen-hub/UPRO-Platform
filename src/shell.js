/* ---------- page shell: helpers and model specification the explorer needs ---------- */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, html) => {
  const n = document.createElement(tag);
  for (const k in attrs) {
    if (k === "class") n.className = attrs[k];
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), attrs[k]);
    else n.setAttribute(k, attrs[k]);
  }
  if (html != null) n.innerHTML = html;
  return n;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const NS = "http://www.w3.org/2000/svg";
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

const tip = $("#tip");
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 14, top = y + 14;
  if (left + w > innerWidth - 8) left = x - w - 14;
  if (top + h > innerHeight - 8) top = y - h - 14;
  tip.style.left = Math.max(8, left) + "px"; tip.style.top = Math.max(8, top) + "px";
}
const hideTip = () => { tip.hidden = true; };

function svgEl(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.append(n); return n; }
function hoverable(node, html) {
  node.addEventListener("mousemove", (e) => showTip(typeof html === "function" ? html() : html, e.clientX, e.clientY));
  node.addEventListener("mouseleave", hideTip);
}

function jsonBlock(samples) {
  const d = el("details", { class: "json-x" });
  const tabs = samples.length > 1 ? `<span class="json-tabs">${samples.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join("")}</span>` : "";
  d.innerHTML = `<summary><span class="chev" aria-hidden="true">+</span>Sample output JSON<span class="muted"> · ${esc(samples[0].note || "illustrative values")}</span></summary>
    <div class="json-body"><div class="json-bar">${tabs}<button type="button" class="btn sm json-copy">Copy</button></div><pre><code></code></pre></div>`;
  let cur = 0;
  const show = () => { d.querySelector("code").innerHTML = hlJson(JSON.stringify(samples[cur].data, null, 2)); };
  show();
  d.querySelectorAll(".json-tabs button").forEach(b => b.addEventListener("click", () => { cur = +b.dataset.i; d.querySelectorAll(".json-tabs button").forEach(x => x.setAttribute("aria-pressed", x === b)); show(); }));
  d.querySelector(".json-copy").addEventListener("click", (e) => {
    const t = JSON.stringify(samples[cur].data, null, 2), btn = e.currentTarget;
    const done = () => { btn.textContent = "Copied"; setTimeout(() => btn.textContent = "Copy", 1400); };
    try { navigator.clipboard.writeText(t).then(done, done); } catch (_) { done(); }
  });
  return d;
}
function hlJson(s) {
  return esc(s).replace(/(&quot;[^&]*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+\.?\d*(?:e[+-]?\d+)?)/g, (m, str, colon, lit, num) => {
    if (str) return colon ? `<span class="jk">${str}</span>${colon}` : `<span class="js">${str}</span>`;
    if (lit) return `<span class="jl">${lit}</span>`;
    return `<span class="jn">${num}</span>`;
  });
}

const ALL_INPUTS = ["Premise enrollment", "AMI usage (15, 30 or 60 min)", "Premise information (opt.)", "Bill cycle schedule (opt.)"];
const NODES = { "m-disagg": { name: "Appliance & DER disaggregation", desc: "Detect appliance ownership and usage at AMI interval frequency for the following categories: Always On, Heating, Cooling, Water Heating, Refrigeration, Lighting, Pool pumps, EV charging, Solar Generation." } };
const DISAGG_SPEC = {
  caps: ["CORE categories: Always On, Space Heating, Cooling, Water Heating, Refrigeration, Lighting, Pool pumps, plus Laundry, Entertainment and Cooking monthly", "DER categories: Electric Vehicle charging, Solar Generation", "Delivered at monthly (or billing cycle) and timestamp-level granularity", "Supports 15, 30 and 60 minute AMI"],
  inputs: [...ALL_INPUTS, "Weather data"],
  out: "Appliance-level usage per premise, per billing cycle or per AMI interval, with appliance attributes.",
  subs: [["RESI AMI Disaggregation, CORE", "Batch export", true], ["RESI AMI Disaggregation, DERs", "Batch export", true], ["RESI NSM Disaggregation", "Batch export", false], ["SMB AMI Disaggregation", "Batch export", false]],
  json: [
    { label: "Monthly", note: "record format from the model spec", data: { event_id: "78fb2f9a-6627-4e6c-8b1b-d9c5ded69e60", combined_id: "123456_78910_111213", start_date: "2023-11-30", end_date: "2023-12-30", last_updated_timestamp: 1704412832763, appliance_categories: [
      { name: "alwaysOn", id: 8, appliance_type: "ELECTRIC", usage: 62.0 },
      { name: "spaceHeating", id: 3, appliance_type: "ELECTRIC", usage: 165.0 },
      { name: "electricVehicle", id: 18, appliance_type: "ELECTRIC", usage: 1092.0, attributes: { detectionConfidence: 0.94, chargerType: "L2", amplitude: 11590.0, chargingInstanceCount: 27, averageChargingDuration: 3.38 } },
      { name: "refrigeration", id: 9, appliance_type: "ELECTRIC", usage: 45.0, attributes: { amplitude: 1235.0, multipleRef: false } },
      { name: "total", id: 17, appliance_type: "ELECTRIC", usage: 1364.0 }] } },
    { label: "Timestamp-level", note: "record format from the model spec", data: { event_id: "78fb2f9a-6627-4e6c-8b1b-d9c5ded69e60", combined_id: "123456_78910_111213", start_timestamp: 1701334800, end_timestamp: 1701340200, granularity: 1800, last_updated_timestamp: 1704412832763, appliance_usage: [
      { name: "lighting", id: 71, appliance_type: "ELECTRIC", usage: [{ timestamp: 1701334800, value: 16.0 }, { timestamp: 1701336600, value: 14.0 }, { timestamp: 1701338400, value: 9.0 }, { timestamp: 1701340200, value: 3.0 }] },
      { name: "spaceHeating", id: 3, appliance_type: "ELECTRIC", usage: [{ timestamp: 1701334800, value: 92.0 }, { timestamp: 1701336600, value: 115.0 }, { timestamp: 1701338400, value: 112.0 }, { timestamp: 1701340200, value: 118.0 }] }] } },
  ],
};


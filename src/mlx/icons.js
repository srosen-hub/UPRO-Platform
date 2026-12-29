/* ---------- line icons: one per attribute type and one per end use (24 x 24, stroke) ---------- */
const MLIcons = (() => {
  const P = {
    // attribute types
    energy: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
    share: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>',
    power: '<path d="M4 17a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.4"/>',
    time: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    length: '<path d="M7 3h10M7 21h10M8 3v3.5l4 5.5 4-5.5V3M8 21v-3.5l4-5.5 4 5.5V21"/>',
    count: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 15l2 2 4-4"/>',
    type: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/>',
    weather: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0zM12 9v8M17 6h3M17 10h3"/>',
    summer: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    winter: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    home: '<path d="M4 11.5 12 4l8 7.5M6 10v10h12V10M10 20v-5.5h4V20"/>',
    grid: '<path d="M8 21 11 3h2l3 18M5 8h14M6 12.5h12M9 16l6 5M15 16l-6 5"/>',
    alert: '<path d="M12 4 3 19.5h18zM12 10v4.5M12 17v.2"/>',
    cycle: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
    lost: '<path d="M4 6l6 6 3-3 7 8M20 12v5h-5"/>',
    pump: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="10" cy="12" r="4.5"/><path d="M10 7.5v9M5.5 12h9M17.5 9v6"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.2l2.8 2.8L16 9.5"/>',
    sat: '<path d="M3 19h18M4 16c3 0 4-9 8-9h8M12 4v.2M16 4v.2M20 4v.2"/>',
    trend: '<path d="M4 5v15h16M7.5 9l4 3 3 0 4.5 4"/>',
    fuel: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/>',
    thermo: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2M12 3.5v1.5M19 12h1.5M3.5 12H5"/><circle cx="12" cy="12" r="5.5"/>',
    clamp: '<path d="M12 21a6 6 0 0 1-6-6V9a6 6 0 0 1 5-5.9M12 21a6 6 0 0 0 6-6V9a6 6 0 0 0-5-5.9M13.5 8l-3 4.5h3l-3 4.5"/>',
    survey: '<path d="M6 4h12v17H6zM9.5 2.5h5V5.5h-5zM9 10.5l1 1 1.8-2M14 10.5h1.5M9 15.5l1 1 1.8-2M14 15.5h1.5"/>',
    records: '<path d="M4 21V9l8-5 8 5v12zM8 21v-6h8v6M8 11.5h8"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    // end uses
    ev: '<path d="M4 16v-3.5l2-5A2 2 0 0 1 7.9 6h8.2A2 2 0 0 1 18 7.5l2 5V16M4 16h16v2.5h-3V16M4 16v2.5h3V16M13 8l-2.5 3.5h3L11 15"/>',
    cool: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    heat: '<path d="M12 3c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 2 2.5C10 9 10.5 6 12 3z"/>',
    wh: '<rect x="6.5" y="3" width="11" height="16" rx="3"/><path d="M9 19v2M15 19v2M12 7.5c1.5 2 2.5 3 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.5 1-2.5 2.5-4.5z"/>',
    pool: '<path d="M3 16c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M3 20c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M8 14V6a2 2 0 0 1 4 0M16 14V6a2 2 0 0 1 4 0M8 10h8"/>',
    solar: '<path d="M6 9h12l3 10H3zM4.5 14h15M10 9l-1 10M14 9l1 10M12 3v2.5M6.5 4.5 8 6M17.5 4.5 16 6"/>',
  };
  return (id) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[id]}</svg>`;
})();

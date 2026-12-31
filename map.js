// The map of levels: one river, painted once, running from pond to pond. Everything comes from LEVELS and PONDS, so a new
// chapter needs only a line in LAND. Classic script, loaded before game.js, whose helpers it uses when the map is opened.
"use strict";
// each pond's countryside: ground, darker ground, grass, what grows there and how much, by weight
const LAND = [
  { ground: "#86bf63", shade: "#6fa951", grass: ["#4f9140", "#a4d67a"], leaf: ["#3f8a45", "#58a855", "#7cc56c"], grow: { tuft: 9, flower: 5, tree: 4, bush: 3, reed: 3 } },
  { ground: "#c9a75a", shade: "#b18d43", grass: ["#94742f", "#e6cc83"], leaf: ["#b9582a", "#dc8136", "#efb04c"], grow: { tuft: 10, leaves: 6, tree: 4, bush: 2, reed: 2 } },
  { ground: "#93a878", shade: "#7b9163", grass: ["#5b7748", "#b8cb98"], leaf: ["#4d7a4b", "#66955c", "#86b076"], grow: { tuft: 6, rock: 8, bush: 3, tree: 2 } },
  { ground: "#6fae63", shade: "#589650", grass: ["#357a3d", "#95d07f"], leaf: ["#2c7350", "#3f9163", "#5fb27c"], grow: { tuft: 6, fern: 5, pine: 5, rock: 3, tree: 2 } },
  { ground: "#dfeaf0", shade: "#c5d6e0", grass: ["#93adbb", "#ffffff"], leaf: ["#4d7f83", "#e8f3f7", "#ffffff"], grow: { drift: 8, pine: 6, rock: 2, tuft: 2 } },
  { ground: "#27484a", shade: "#1d3a3f", grass: ["#15302f", "#477a68"], leaf: ["#17383c", "#22504c", "#33695c"], grow: { tuft: 6, pine: 7, glow: 6, bush: 2 } },
  { ground: "#63875a", shade: "#4d6f49", grass: ["#34533a", "#8fae72"], leaf: ["#39593f", "#4d7150", "#6b8c60"], grow: { reed: 8, tuft: 6, rock: 3, bush: 3, bare: 3 } },
];
const RIVER = { pond: 520, run: 210, mist: 230, foot: 120 };       // heights: a pond, the river between two, the mist, below the first
let mapPicture = null;

function mapShape(wide) {                             // where the water is: a middle line and two banks for every height
  const chapters = [...new Set(LEVELS.map(l => l.pond))], tall = RIVER.mist + chapters.length * (RIVER.pond + RIVER.run) - RIVER.run + RIVER.foot;
  const lakes = chapters.map((p, i) => ({ p, y: tall - RIVER.foot - RIVER.pond / 2 - i * (RIVER.pond + RIVER.run) })), big = min(152, wide / 2 - 40);
  const wob = (y, k) => sin(y / 37 + k) * 5 + sin(y / 17 + k * 2.3) * 2.6 + sin(y / 71 + k * 5) * 7;
  const bulge = y => { let b = 0; for (const l of lakes) { const q = abs(y - l.y) / (RIVER.pond / 2 + 14); if (q < 1) b = max(b, (1 - q ** 3.2) ** .55); } return b; };
  const near = y => { let b = 0; for (const l of lakes) { const q = clamp((1.32 - abs(y - l.y) / (RIVER.pond / 2)) / .55, 0, 1); b = max(b, q * q * (3 - 2 * q)); } return b; };      // the river straightens before it reaches a pond
  const mid = y => wide / 2 + (1 - near(y)) * min(98, wide * .25) * sin(y / 62 + 1) + near(y) * 7 * sin(y / 90);
  const half = y => { const s = (mid(y + 3) - mid(y - 3)) / 6; return hypot(19 * Math.sqrt(1 + min(4, s * s)), bulge(y) * big); };
  const left = y => mid(y) - half(y) - wob(y, 1) * (.35 + bulge(y) * .9), right = y => mid(y) + half(y) + wob(y, 4) * (.35 + bulge(y) * .9);
  const stops = LEVELS.map(l => { const k = LEVELS.filter(q => q.pond === l.pond).indexOf(l), lake = lakes.find(q => q.p === l.pond); return { l, x: mid(lake.y) + [-.42, .36, -.3, .44, -.4, .26][k % 6] * big * 1.05, y: lake.y + RIVER.pond * .345 - k * RIVER.pond * .143 }; });
  return { tall, wide, lakes, left, right, mid, bulge, stops };
}

function paintMap(m) {
  const { tall, wide, lakes, left, right, bulge } = m, cvs = document.createElement("canvas"), d = min(2, devicePixelRatio || 1); cvs.width = wide * d; cvs.height = tall * d; cvs.style.width = wide + "px"; cvs.style.height = tall + "px";
  const x = cvs.getContext("2d"), was = g2; g2 = x; x.scale(d, d); const r = seeded(20261231), R = (a, b) => a + r() * (b - a), one = a => a[floor(r() * a.length)];
  const landAt = y => { let best = lakes[0]; for (const l of lakes) if (abs(l.y - y) < abs(best.y - y)) best = l; return LAND[best.p]; };
  const grad = f => { const g = x.createLinearGradient(0, 0, 0, tall); for (const l of [...lakes].reverse()) { const h = RIVER.pond / 2 + 40; g.addColorStop(clamp((l.y - h) / tall, 0, 1), f(l.p, 0)); g.addColorStop(clamp((l.y + h) / tall, 0, 1), f(l.p, 1)); } return g; };
  // the ground: each pond's own, running into the next, with soft patches so it is never flat
  x.fillStyle = grad(p => LAND[p].ground); x.fillRect(0, 0, wide, tall);
  for (let i = 0; i < tall / 9; i++) { const y = R(0, tall), L = landAt(y); x.globalAlpha = R(.1, .28); oval(R(-20, wide + 20), y, R(18, 62), R(9, 26), R(-.3, .3), r() < .6 ? L.shade : L.grass[1]); } x.globalAlpha = 1;
  // the water
  const water = new Path2D(); water.moveTo(left(-30), -30); for (let y = -30; y <= tall + 30; y += 4) water.lineTo(left(y), y); for (let y = tall + 30; y >= -30; y -= 4) water.lineTo(right(y), y); water.closePath();
  x.lineJoin = "round"; const line = (col, w) => { x.strokeStyle = col; x.lineWidth = w; x.stroke(water); };
  x.save(); x.translate(0, 4); line("#00000024", 32); x.restore(); line(grad(p => LAND[p].shade), 30); line(grad(p => p === 5 ? "#46605a" : p === 4 ? "#ffffff" : p === 2 ? "#b9b69a" : "#d9c48c"), 18); line(grad(p => p === 5 ? "#2f4a4a" : p === 4 ? "#cfe4ee" : "#b79c62"), 6);
  x.fillStyle = grad((p, k) => PONDS[p].sky[k ? 1 : 0]); x.fill(water);
  x.save(); x.clip(water); for (const [w, a] of [[46, .1], [28, .13], [12, .2]]) line(`rgba(255,255,255,${a})`, w);       // shallow and pale by the bank
  for (const l of lakes) { const g = x.createRadialGradient(wide / 2, l.y, 20, wide / 2, l.y, RIVER.pond * .46); g.addColorStop(0, "#04283a40"); g.addColorStop(1, "#04283a00"); x.fillStyle = g; x.fillRect(0, l.y - RIVER.pond / 2, wide, RIVER.pond); }
  x.lineCap = "round"; for (let y = 0; y < tall; y += 9) {                                        // the current: threads along the river, slow curls on the ponds
    const b = bulge(y), f = R(.12, .88), at0 = q => lerp(left(q), right(q), f); x.strokeStyle = `rgba(255,255,255,${R(.12, .34)})`; x.lineWidth = R(1, 2.2); x.beginPath();
    if (b < .25) { const n = R(16, 38); x.moveTo(at0(y), y); for (let q = 4; q < n; q += 4) x.lineTo(at0(y + q), y + q); } else { const X = at0(y); x.moveTo(X - 9, y); x.quadraticCurveTo(X, y - 5, X + 9, y); } x.stroke();
  }
  for (const l of lakes) if (l.p === 3) for (let i = 0; i < 46; i++) { const y = l.y + R(-.46, .46) * RIVER.pond, X = lerp(left(y), right(y), R(.1, .9)); x.strokeStyle = "#ffffff4a"; x.lineWidth = 2; x.beginPath(); x.moveTo(X, y); x.lineTo(X + R(-2, 2), y + R(14, 30)); x.stroke(); }
  const clear = (X, y, n) => m.stops.every(s => hypot(s.x - X, s.y - y) > 44 + n);
  for (const l of lakes) for (let i = 0; i < 26; i++) {                                              // what floats or stands in each pond
    const y = l.y + R(-.44, .44) * RIVER.pond, X = lerp(left(y), right(y), R(.08, .92)), n = R(8, 15); if (!clear(X, y, n) || X - n < left(y) || X + n > right(y)) continue; const P = PONDS[l.p];
    if (l.p === 2) { if (i % 2) stone(X, y, n); } else if (l.p === 4) at(X, y, R(0, 6), 1, () => poly([[-n, -n * .3], [-n * .3, -n * .8], [n * .8, -n * .5], [n, n * .4], [0, n * .8]], "#ffffffc8"));
    else if (l.p !== 3) at(X, y, R(0, 6), 1, () => { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, n, .3, TAU - .3); x.fillStyle = P.pad[0]; x.fill(); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, n * .7, .35, TAU - .35); x.fillStyle = P.pad[1]; x.fill(); if (l.p === 0 && i % 3 === 0) { for (let k = 0; k < 6; k++) oval(cos(k) * 4, sin(k) * 4, 4.4, 2.4, k, "#ffc2dc"); circ(0, 0, 2.6, "#ffe58a"); } });
  }
  x.restore();
  function stone(X, y, n) { oval(X + 2, y + n * .3, n * 1.12, n * .8, 0, "#00000026"); oval(X, y, n, n * .8, .2, "#828c90"); oval(X - n * .12, y - n * .16, n * .8, n * .58, .2, "#a5afb1"); oval(X - n * .3, y - n * .32, n * .32, n * .17, -.3, "#cdd5d5"); if (r() < .5) oval(X + n * .3, y + n * .1, n * .3, n * .18, .4, "#7fa56a"); }
  const blades = (X, y, L, n, h, lean = 0) => { for (let k = 0; k < n; k++) { const q = (k / (n - 1) - .5) * 2, H = h * (1.1 - abs(q) * .45) * R(.8, 1.1); x.strokeStyle = L.grass[k % 3 ? 0 : 1]; x.lineWidth = 1.9; x.beginPath(); x.moveTo(X + q * 4, y); x.quadraticCurveTo(X + q * 6, y - H * .6, X + q * 10 + lean, y - H); x.stroke(); } };
  const DRAW = {
    tuft: (X, y, L) => { oval(X, y, 9, 2.6, 0, "#0000001f"); blades(X, y, L, 6, R(9, 15), L === LAND[1] ? 7 : 0); },
    flower: (X, y, L) => { blades(X, y, L, 4, 8); const col = one(["#ffffff", "#ffd84d", "#ff9fc0", "#c6a6ff"]); for (let k = 0; k < 4; k++) { const a = X + R(-10, 10), b = y - R(3, 12); circ(a, b, 2.4, col); circ(a, b, 1, "#e0922a"); } },
    leaves: X_ => { }, 
    tree: (X, y, L) => { const n = R(15, 23); oval(X + 6, y + 8, n * 1.05, n * .85, 0, "#0000002e"); for (let k = 0; k < 8; k++) { const a = k * TAU / 8; circ(X + cos(a) * n * .55, y + sin(a) * n * .5, n * .5, L.leaf[0]); } for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + .4; circ(X - 2 + cos(a) * n * .38, y - 3 + sin(a) * n * .34, n * .4, L.leaf[1]); } for (let k = 0; k < 6; k++) circ(X - 5 + R(-.35, .35) * n, y - 6 + R(-.35, .3) * n, n * R(.12, .22), L.leaf[2]); },
    bush: (X, y, L) => { const n = R(7, 11); oval(X + 3, y + 5, n * 1.4, n * .8, 0, "#00000026"); for (const [a, b, q] of [[-.7, .1, .8], [.7, .1, .8], [0, -.25, 1]]) circ(X + a * n, y + b * n, n * q, L.leaf[0]); for (const [a, b, q] of [[-.6, -.15, .5], [.5, -.15, .5], [0, -.5, .6]]) circ(X + a * n, y + b * n, n * q, L.leaf[1]); },
    pine: (X, y, L) => { const n = R(15, 22), s = L === LAND[4]; oval(X + 6, y + 6, n, n * .8, 0, "#0000002e"); for (const [q, col] of [[1, L.leaf[0]], [.72, s ? L.leaf[1] : L.leaf[1]], [.42, L.leaf[2]]]) { const p = []; for (let k = 0; k < 18; k++) { const a = k * TAU / 18 + q, z = n * q * (k % 2 ? .66 : 1); p.push([X + cos(a) * z - (1 - q) * 3, y + sin(a) * z - (1 - q) * 5]); } poly(p, col); } },
    fern: (X, y, L) => { for (let k = 0; k < 7; k++) { const a = -PI + k * PI / 6 + R(-.1, .1), n = R(11, 16); x.strokeStyle = L.leaf[k % 2 ? 1 : 2]; x.lineWidth = 3; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + cos(a) * n * .6, y + sin(a) * n * .9 - 3, X + cos(a) * n, y + sin(a) * n * .55); x.stroke(); } },
    rock: (X, y) => stone(X, y, R(6, 15)),
    drift: (X, y) => { const n = R(12, 26); oval(X, y + 3, n, n * .36, 0, "#a9c0ce66"); oval(X, y, n, n * .34, 0, "#ffffff"); },
    glow: (X, y) => { const g = x.createRadialGradient(X, y, 0, X, y, 13); g.addColorStop(0, "#fff3a0cc"); g.addColorStop(1, "#fff3a000"); x.fillStyle = g; x.fillRect(X - 13, y - 13, 26, 26); circ(X, y, 1.7, "#fffbd6"); },
    reed: (X, y, L) => { blades(X, y, L, 5, 20); for (const k of [-3, 4]) { const h = R(19, 26); x.strokeStyle = L.grass[0]; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X + k, y); x.lineTo(X + k * 1.4, y - h); x.stroke(); x.strokeStyle = "#7a4a2a"; x.lineWidth = 4; x.beginPath(); x.moveTo(X + k * 1.4, y - h); x.lineTo(X + k * 1.45, y - h - 6); x.stroke(); } },
    bare: (X, y) => { x.strokeStyle = "#5b4a3a"; x.lineWidth = 3.4; const h = R(24, 34); oval(X + 4, y + 1, 10, 3, 0, "#00000026"); x.beginPath(); x.moveTo(X, y); x.lineTo(X + 1, y - h); x.stroke(); x.lineWidth = 2; for (const [q, a] of [[.45, 11], [.6, -12], [.8, 8]]) { x.beginPath(); x.moveTo(X + .5, y - h * q); x.lineTo(X + a, y - h * q - 9); x.stroke(); } },
  };
  DRAW.leaves = (X, y, L) => { for (let k = 0; k < 6; k++) oval(X + R(-13, 13), y + R(-7, 7), 3.2, 1.7, R(0, 3), one(L.leaf)); };
  // plants, back to front; low things may stand at the water's edge, trees keep off it
  const EDGE = { tree: 26, pine: 24, bush: 15, rock: 14, drift: 22, bare: 14, fern: 14, reed: 2, tuft: 7, flower: 12, leaves: 12, glow: -20 }, things = [];
  for (let i = 0, n = tall * wide / 620; i < n; i++) {
    const X = R(4, wide - 4), y = R(20, tall - 4), L = landAt(y), all = Object.entries(L.grow); let q = r() * all.reduce((a, [, w]) => a + w, 0), what = "tuft"; for (const [k, w] of all) if ((q -= w) <= 0) { what = k; break; }
    const e = EDGE[what], off = max(left(y) - X, X - right(y), -99), near = min(...[-e, 0, e].map(k => max(left(y + k) - X, X - right(y + k)))); if (off < e || near < e * .8 || what === "reed" && off > 14) continue;
    const room = { tree: 25, pine: 21, bush: 16, rock: 15, bare: 20, drift: 18, glow: 26 }[what] || 11; if (things.some(t => hypot(t.X - X, t.y - y) < (room + t.room) * .62)) continue;
    things.push({ X, y, what, L, room });
  }
  things.sort((a, b) => a.y - b.y).forEach(o => DRAW[o.what](o.X, o.y, o.L));
  const g = x.createLinearGradient(0, 0, 0, RIVER.mist + 40); g.addColorStop(0, "#eef5f5"); g.addColorStop(.5, "#eef5f5ee"); g.addColorStop(1, "#eef5f500"); x.fillStyle = g; x.fillRect(0, 0, wide, RIVER.mist + 40);
  g2 = was; return cvs;
}

function map() {
  if (mode !== "demo") home(S.pond); show("map"); const box = $("mapbox"), wide = min(560, $("map").clientWidth), next = nextLevel(), m = mapShape(wide);
  if (!mapPicture || mapPicture.wide !== wide) mapPicture = { wide, cvs: paintMap(m) };
  box.style.width = wide + "px"; box.style.height = m.tall + "px"; box.innerHTML = ""; box.append(mapPicture.cvs);
  // the way Mum has swum: a wake from the first level to the next one
  const upTo = m.stops.findIndex(s => s.l === next), way = m.stops.map((s, i) => { if (!i) return `M${s.x} ${s.y}`; const p = m.stops[i - 1]; if (p.l.pond === s.l.pond) return `C${p.x} ${(p.y + s.y) / 2} ${s.x} ${(p.y + s.y) / 2} ${s.x} ${s.y}`; let o = ""; for (let y = p.y - 50; y > s.y + 40; y -= 12) o += `L${m.mid(y).toFixed(1)} ${y}`; return o + `L${s.x} ${s.y}`; });
  box.insertAdjacentHTML("beforeend", `<svg width="${wide}" height="${m.tall}" aria-hidden="true"><path d="${way.slice(0, upTo + 1).join("")}"/></svg>`);
  for (const l of m.lakes) { const a = LEVELS.filter(q => q.pond === l.p), s = document.createElement("div"); s.className = "sign"; s.style.top = l.y + RIVER.pond / 2 + 12 + "px"; s.innerHTML = `<b>${PONDS[l.p].name}</b>★ ${a.reduce((n, q) => n + nStars(q), 0)} of ${a.length * 3}`; box.append(s); }
  m.stops.forEach((s, i) => {
    const l = s.l, k = nStars(l), b = document.createElement("button"); b.className = "stop" + (l === next ? " next" : ""); b.style.left = s.x + "px"; b.style.top = s.y + "px"; b.disabled = !reached(i);
    b.innerHTML = `${l.id.split("-")[1]}<small>${"★".repeat(k)}<i>${"★".repeat(3 - k)}</i></small>`; b.setAttribute("aria-label", `${levelName(l)}: ${goalText(l)}. ${b.disabled ? "Locked" : k + " of 3 stars"}`); b.onclick = () => playLevel(l); box.append(b);
    if (l === next) { const v = document.createElement("canvas"); v.className = "mum"; v.width = v.height = 180; const was = g2; g2 = v.getContext("2d"); g2.setTransform(3, 0, 0, 3, 90, 90); g2.rotate(-PI / 2 + (s.x < wide / 2 ? .5 : -.5)); drawMum(); g2 = was; v.style.left = s.x + (s.x < wide / 2 ? 56 : -56) + "px"; v.style.top = s.y + "px"; box.append(v); }
  });
  const mist = document.createElement("div"); mist.className = "mist"; mist.textContent = "More ponds upstream"; box.append(mist);
  box.querySelector(".next").scrollIntoView({ block: "center" });
}

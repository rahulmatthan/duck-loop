// The picture a player can share: their own family behind Mum, on the pond they were in, under the best thing they did.
// Drawn when the results appear, because an iPhone opens the share sheet only straight from a tap. Nothing is sent anywhere by the game.
"use strict";
let cardFile = null;
// o: { pond number, head, sub, stars (0-3, or null for Endless), points, ids of the ducklings in line }
function drawCard(o) {
  const v = document.createElement("canvas"), P = PONDS[o.pond]; v.width = 1080; v.height = 1350; const x = v.getContext("2d"), was = g2, was2 = c, keep = [glad, t], r = seeded(o.pond * 99 + 5), R = (a, b) => a + r() * (b - a); g2 = c = x; glad = 1; t = 0;
  const box = (m, f) => { x.beginPath(); x.roundRect(34 - m, 34 - m, 1012 + 2 * m, 1282 + 2 * m, 110 + m); x.fillStyle = f; x.fill(); };
  x.fillStyle = P.bank; x.fillRect(0, 0, 1080, 1350); box(16, "#00000022"); box(9, P.night ? "#3a4a4a" : P.turn ? "#ffffff" : "#e8d6a4");
  const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]); box(0, g); x.save(); x.clip();
  // the way she swam: a long bend, walked at an even pace so the ducklings are evenly spaced
  const way = [], n = o.ids.length; for (let u = 0; u <= 1; u += .001) { const X = 535 + 305 * cos(u * PI * 3.75 + .4), Y = 430 + u * 585, q = way.at(-1); way.push({ x: X, y: Y, s: q ? q.s + hypot(X - q.x, Y - q.y) : 0 }); }
  const big = min(6, (way.at(-1).s - 20) / (45 + n * 25)), gap = 25 * big;      // as large as the whole family can be
  { const last = way.find(q => q.s >= 45 * big + n * gap) || way.at(-1), dy = 715 - (440 + last.y) / 2; for (const q of way) q.y += dy; }      // a small family sits in the middle
  const spot = s => { const i = clamp(way.findIndex(q => q.s >= s), 1, way.length - 1), a = way[i - 1], b = way[i]; return { x: b.x, y: b.y, a: atan2(a.y - b.y, a.x - b.x) }; };
  const clear = (X, Y, z) => way.every(q => hypot(q.x - X, q.y - Y) > z);
  for (let i = 0; i < 40; i++) { const X = R(90, 990), Y = R(400, 1040); x.strokeStyle = "#ffffff2e"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); if (P.stream) { x.moveTo(X, Y); x.lineTo(X, Y + 60); } else x.arc(X, Y, 46, .3 * PI, .7 * PI); x.stroke(); }
  const put = []; for (let i = 0, k = 0; i < 200 && k < 6; i++) { const X = R(60, 1020), Y = R(380, 1050), z = R(44, 74); if (!clear(X, Y, z + 50) || put.some(q => hypot(q[0] - X, q[1] - Y) < q[2] + z + 24)) continue; k++; put.push([X, Y, z]); at(X, Y, R(0, 6), 1, () => {
    if (P.stones) { oval(6, 12, z, z * .86, 0, "#00283a33"); circ(0, 0, z * .84, "#8d979c"); circ(-5, -7, z * .72, "#a9b3b6"); return; } if (P.turn) { poly([[-z, -z * .3], [-z * .3, -z * .8], [z * .8, -z * .5], [z, z * .4], [0, z * .8]], "#ffffffc0"); return; }
    x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, z, .25, TAU - .25); x.fillStyle = P.pad[0]; x.fill(); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, z * .72, .3, TAU - .3); x.fillStyle = P.pad[1]; x.fill();
    if (k % 3 === 0 && !P.wind) { for (let q = 0; q < 6; q++) oval(cos(q * TAU / 6) * 17, sin(q * TAU / 6) * 17, 18, 9, q * TAU / 6, "#ffc2dc"); circ(0, 0, 10, "#ffe58a"); } }); }
  if (P.night) { const l = x.createRadialGradient(700, 560, 60, 700, 560, 760); l.addColorStop(0, "#9fb6ff30"); l.addColorStop(.45, "#5f7fd018"); l.addColorStop(1, "#060d2488"); x.fillStyle = l; x.fillRect(0, 0, 1080, 1350); }
  const end = 40 * big + n * gap; x.lineCap = "round"; for (let s = 70; s < min(end + 90, way.at(-1).s); s += 9) { const a = spot(s), b = spot(s + 9); x.strokeStyle = `rgba(255,255,255,${.6 * (1 - s / (end + 90))})`; x.lineWidth = 15; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
  for (let i = n - 1; i >= 0; i--) { const q = spot(37 * big + i * gap); at(q.x, q.y, q.a, big, () => duckling(o.ids[i])); } { const q = spot(2); at(q.x, q.y, q.a, big * 1.15, drawMum); }
  x.restore();
  const say = (s, y, z, f = "#fff", w = 850, wide = 900) => { x.font = `${w} ${z}px ${FONT}`; const m = x.measureText(s).width; if (m > wide) x.font = `${w} ${z * wide / m}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = f; x.fillText(s, 540, y); };
  x.shadowColor = "#0b2f3c66"; x.shadowOffsetY = 6; x.shadowBlur = 14; say(o.head, 165, 118); say(o.sub, 268, 46, "#ffffff", 700); x.shadowColor = "transparent"; x.shadowOffsetY = x.shadowBlur = 0;
  // the foot: stars or points, and whose game it is
  x.fillStyle = "#fffdf6"; x.beginPath(); x.roundRect(110, 1082, 860, 170, 60); x.fill(); x.textBaseline = "middle"; x.textAlign = "left"; x.font = `850 58px ${FONT}`; x.fillStyle = "#17384a"; x.fillText("Duck Loop", 160, 1169);
  x.textAlign = "right"; if (o.stars !== null) for (let i = 0; i < 3; i++) { x.font = `800 96px ${FONT}`; x.fillStyle = i < o.stars ? "#ffc61a" : "#dfe8e6"; x.fillText("★", 740 + i * 92, 1166); } else { x.font = `850 76px ${FONT}`; x.fillStyle = "#d2691e"; x.fillText(`${o.points} points`, 922, 1169); }
  g2 = was; c = was2; [glad, t] = keep; v.fits = 37 * big + (n - 1) * gap <= way.at(-1).s; return v;
}
// The one thing worth saying, best first
function brag(q) {
  return q.last && `I finished ${q.last}!` || q.all && "All three stars!" || q.longest > 2 && `My longest line: ${q.longest}` || q.killer && "I trapped the killer pike!" || q.found && `I found ${q.found}!` || q.days > 2 && `${q.days} days running!` || q.best && "My best yet!" || q.done && "Everyone’s home!" || "Look at my family!";
}
function makeCard(o) { cardFile = null; const v = drawCard(o); v.toBlob(b => { cardFile = b && new File([b], "duck-loop.png", { type: "image/png" }); }, "image/png"); }
async function shareCard() {
  if (!cardFile) return; try { if (navigator.canShare && navigator.canShare({ files: [cardFile] })) return await navigator.share({ files: [cardFile] }); } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(cardFile); a.download = cardFile.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);      // nowhere to share a picture: save it
}

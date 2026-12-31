// Duck Loop. A thumb on the right turns her right, on the left turns her left (neither: straight; both: she drifts). Crossing your own wake closes a loop, and every lost
// duckling inside it joins the line. Rules are in step(), ponds in PONDS, the ducklings to collect in KINDS.
"use strict";
const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign } = Math;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, pick = a => a[floor(rnd(a.length))];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ tuning: the numbers worth arguing about
const SPEED = 2.15, PACE = { from: .64, per: .0075, most: 1.2 }, TURN = .043, GAP = 9, FAMILY = 8, MAXMULT = 4;
const PIKE = { first: 10, after: 3000, every: 45, most: 4, speed: .5, top: 1.45, turn: .0105, lungeFrom: 40, bounty: 5 };

// The level pike. Each does one kind of harm; only the killer, from Ice Pond on, can end a try (kills). loses: it can cost her ducklings (then the third star is for losing none).
const PIKES = {
  green: { name: "Green pike", does: "scatters the line", say: "A pike! It scatters her line", col: "#2f6b3a", tired: "#6c9a5e", eye: "#ffe14d", loses: 1 },
  thief: { name: "Thief pike", does: "steals the last duckling. Loop it to get it back", say: "A thief! It steals the last duckling", col: "#c4591f", tired: "#d98a5c", eye: "#fff3c4", loses: 1 },
  mud: { name: "Mud pike", does: "clouds the water and slows Mum down", say: "A mud pike! It clouds the water", col: "#6e5136", tired: "#94795c", eye: "#ffd9a0" },
  razor: { name: "Razor pike", does: "cuts her wake, so the loop won’t close", say: "A razor pike! It cuts her wake", col: "#1d5fae", tired: "#6b97c9", eye: "#ffffff" },
  shadow: { name: "Shadow pike", does: "dims the lantern", say: "A shadow pike! It dims the lantern", col: "#5b3a91", tired: "#8d76b5", eye: "#e3b8ff" },
  killer: { name: "Killer pike", does: "catches Mum herself, and the level starts again", say: "The killer pike! Keep Mum away from it", col: "#161b26", tired: "#6b7280", eye: "#ff4b3a", loses: 1, kills: 1, big: 1.4 },
};
const pikeKind = d => PIKES[d.k || "green"], loses = l => (l.pikes || []).some(d => pikeKind(d).loses), deadly = l => (l.pikes || []).some(d => pikeKind(d).kills);

const BED = { r: 56, low: 16, thin: 480, grow: 900 };      // the reeds: size, smallest, steps to thin out, steps to grow back

const DRIFT = .45, EASE = 30, SETTLE = 5;                  // idle speed, steps to slow down or pick up, steps to wait between one thumb and two
const HOW = "Hold a side to turn. Let go to swim straight.";
const HOP = 20;                                            // steps a rescued duckling is in the air on its way to the line
const NEST = { r: 27, hop: 9 };                            // its size, and the steps between one duckling hopping in and the next

// ------------------------------------------------------------------ the levels: one entry each, no code of their own. Ids are permanent.
// w pond width | nest [0 left, 1 right; how far down] | ducks kept in the water | mates: how often they turn up in pairs
// wind: how strong the gusts are | from: the side the ducklings turn up on | group: how many gather | fly: a dragonfly visits
// rocks [across, down, size] | by: how many ducklings sit by a stone | rushes [across, down] | shy: how many hide in them | stream: how strong
// pikes: k which of PIKES (green if not said), v speed, at: seconds before it comes, guard: circles the nest, lunge: winds up and darts | thin: how much faster the rushes thin, and slower they grow | light: how far the lantern reaches
// goal {home, chain, loop, fly, by, shy, trap, killer: trap that one, withShy: that many shy ones in the chain} | star: the chain for the second star | time: seconds for the third; without it, the third is for losing no ducklings | hint: said at the start
const LEVELS = [
  { id: "lily-1", pond: 0, w: 300, nest: [0, .5], ducks: 1, mates: 0, goal: { home: 1 }, star: 2, time: 45, teach: 1 },
  { id: "lily-2", pond: 0, w: 330, pikes: [{ v: .26, at: 14 }], nest: [1, .42], ducks: 3, mates: .2, goal: { home: 3 }, star: 3, hint: "Take them home before it reaches the line" },
  { id: "lily-3", pond: 0, w: 330, pikes: [{ v: .28, at: 10 }], nest: [0, .36], ducks: 4, mates: .2, goal: { chain: 3 }, star: 5, hint: "3 in one trip. Keep the line away from the pike" },
  { id: "lily-4", pond: 0, w: 365, nest: [1, .6], ducks: 5, mates: .8, group: 2, goal: { loop: 2, home: 4 }, star: 5, time: 110, hint: "Look for two close together" },
  { id: "lily-5", pond: 0, w: 365, pikes: [{ v: .31, at: 9 }], nest: [0, .62], ducks: 5, mates: .4, goal: { chain: 5 }, star: 7, hint: "Swim a loop round the pike to be rid of it for a while" },
  { id: "lily-6", pond: 0, w: 365, pikes: [{ v: .33, at: 8 }], nest: [1, .34], ducks: 6, mates: .5, goal: { chain: 8 }, star: 10, hint: "The big one: 8 in one trip" },
  { id: "windy-1", pond: 1, w: 400, wind: .55, nest: [0, .45], ducks: 5, mates: .4, goal: { home: 4 }, star: 4, time: 80, hint: "Watch the leaves: they show the gusts" },
  { id: "windy-2", pond: 1, w: 400, wind: .6, pikes: [{ k: "thief", v: .4, at: 7 }], nest: [1, .4], from: 0, ducks: 5, mates: .4, goal: { chain: 4 }, star: 6, hint: "The nest is on the far bank" },
  { id: "windy-3", pond: 1, w: 400, wind: .6, nest: [0, .6], ducks: 5, mates: .4, fly: 1, goal: { fly: 1, home: 6 }, star: 6, time: 110, hint: "Loop the dragonfly before it flies off" },
  { id: "windy-4", pond: 1, w: 400, wind: .7, nest: [1, .58], ducks: 6, mates: .9, group: 3, goal: { loop: 3, home: 6 }, star: 7, time: 120, hint: "Find three together and swim wide" },
  { id: "windy-5", pond: 1, w: 400, wind: 1, pikes: [{ k: "thief", v: .44, at: 7 }], nest: [0, .34], ducks: 6, mates: .5, goal: { chain: 7 }, star: 9, hint: "The gusts are stronger now" },
  { id: "windy-6", pond: 1, w: 400, wind: 1, pikes: [{ k: "thief", v: .42, at: 7 }], nest: [1, .5], from: 0, ducks: 8, mates: .5, goal: { chain: 9, home: 12 }, star: 11, hint: "9 in one trip, and 12 in all" },
  { id: "stone-1", pond: 2, w: 400, rocks: [[.28, .3, 24], [.72, .4, 28], [.34, .76, 22]], nest: [1, .6], ducks: 5, mates: .4, goal: { home: 5 }, star: 5, time: 110, hint: "She swims round the stones by herself" },
  { id: "stone-2", pond: 2, w: 400, rocks: [[.23, .365, 26], [.23, .535, 26], [.7, .3, 24], [.68, .74, 26]], pikes: [{ k: "mud", v: .45, at: 6 }], nest: [0, .45], ducks: 6, mates: .4, goal: { chain: 5 }, star: 7, time: 100, hint: "The nest is behind a gap in the stones" },
  { id: "stone-3", pond: 2, w: 400, rocks: [[.3, .36, 22], [.7, .5, 24], [.34, .7, 22]], by: 2, nest: [1, .32], ducks: 6, mates: .4, goal: { home: 6, by: 2 }, star: 6, time: 115, hint: "Some sit right by a stone: loop the stone too" },
  { id: "stone-4", pond: 2, w: 400, rocks: [[.72, .3, 24], [.7, .74, 24]], rushes: [.3, .38], shy: 1, nest: [1, .52], ducks: 4, mates: .4, goal: { shy: 2 }, star: 5, time: 60, hint: "They hide in the rushes. Swim in, then hold both sides to stop and wait" },
  { id: "stone-5", pond: 2, w: 400, rocks: [[.28, .28, 24], [.3, .72, 26]], rushes: [.68, .66], shy: 1, pikes: [{ k: "mud", v: .5, at: 6 }], nest: [1, .36], ducks: 6, mates: .5, goal: { chain: 7, withShy: 1 }, star: 9, time: 130, hint: "Seven in one trip, and one of them shy" },
  { id: "stone-6", pond: 2, w: 400, rocks: [[.23, .4, 26], [.23, .57, 26], [.6, .26, 22], [.76, .42, 24], [.52, .74, 24], [.8, .7, 20]], pikes: [{ k: "mud", v: .5, at: 6 }, { k: "thief", v: .32, at: 30 }], nest: [0, .485], ducks: 8, mates: .5, goal: { chain: 10 }, star: 12, hint: "Mind the gaps with a long line" },
  { id: "brook-1", pond: 3, w: 400, stream: .6, nest: [0, .55], ducks: 6, mates: .4, goal: { home: 6 }, star: 6, time: 95, hint: "The current carries everyone down" },
  { id: "brook-2", pond: 3, w: 400, stream: .8, nest: [1, .3], ducks: 6, mates: .4, goal: { chain: 5 }, star: 8, time: 80, hint: "The nest is upstream" },
  { id: "brook-3", pond: 3, w: 400, stream: .7, pikes: [{ k: "razor", v: .6, at: 6 }], nest: [0, .42], ducks: 6, mates: .4, goal: { home: 5 }, star: 6, time: 110, hint: "Make your loops small and quick" },
  { id: "brook-4", pond: 3, w: 400, stream: .7, rushes: [.32, .62], pikes: [{ k: "razor", v: .65, at: 5 }, { v: .38, at: 20 }], nest: [1, .4], ducks: 6, mates: .4, goal: { chain: 6 }, star: 8, hint: "Hide in the rushes: hold both sides to stop there" },
  { id: "brook-5", pond: 3, w: 400, stream: .8, rushes: [.3, .66], pikes: [{ v: .52, at: 4, guard: 1 }], nest: [1, .36], ducks: 7, mates: .5, goal: { chain: 8 }, star: 10, hint: "It guards the nest. Draw it away, or trap it in a loop" },
  { id: "brook-6", pond: 3, w: 400, stream: .6, rushes: [.7, .66], pikes: [{ k: "razor", v: .6, at: 5 }, { v: .36, at: 18 }], nest: [0, .34], ducks: 8, mates: .6, goal: { chain: 10, home: 14 }, star: 12, hint: "Two pike, and 14 to bring home" },
  { id: "night-1", pond: 5, w: 400, light: 150, nest: [1, .48], ducks: 6, mates: .4, goal: { home: 6 }, star: 6, time: 90, hint: "Ducklings glow faintly in the dark" },
  { id: "night-2", pond: 5, w: 400, light: 145, rushes: [.32, .66], pikes: [{ k: "shadow", v: .6, at: 6 }], nest: [0, .36], ducks: 6, mates: .4, goal: { chain: 6 }, star: 8, time: 100, hint: "Watch for a pair of yellow eyes" },
  { id: "night-3", pond: 5, w: 400, light: 145, pikes: [{ v: .44, at: 5 }], nest: [1, .58], ducks: 6, mates: .4, goal: { trap: 1, home: 5 }, star: 6, hint: "Swim a loop right round the pike" },
  { id: "night-4", pond: 5, w: 400, light: 118, rushes: [.68, .64], pikes: [{ k: "shadow", v: .6, at: 5 }, { v: .42, at: 18 }], nest: [0, .5], ducks: 7, mates: .5, goal: { chain: 8 }, star: 10, hint: "A smaller light, and two pike" },
  { id: "night-5", pond: 5, w: 400, light: 125, rushes: [.3, .36], pikes: [{ k: "thief", v: .46, at: 5 }, { k: "shadow", v: .55, at: 14 }], nest: [1, .5], ducks: 7, mates: .5, goal: { trap: 2, chain: 7 }, star: 9, hint: "Trap one, and another will come" },
  { id: "night-6", pond: 5, w: 400, light: 112, rushes: [.7, .62], pikes: [{ k: "shadow", v: .6, at: 5 }, { v: .52, at: 14, guard: 1 }], nest: [0, .38], ducks: 8, mates: .5, goal: { chain: 11 }, star: 14, hint: "The longest line yet, in the dark" },
  { id: "ice-1", pond: 4, w: 400, nest: [1, .42], ducks: 6, mates: .5, goal: { chain: 5 }, star: 7, time: 85, hint: "Slippery! Her turns are wider here, so start them early" },
  { id: "ice-2", pond: 4, w: 400, pikes: [{ k: "killer", v: .42, at: 9 }], nest: [0, .5], ducks: 6, mates: .4, goal: { home: 5 }, star: 6, hint: "This one hunts Mum. It is slow, so keep moving" },
  { id: "ice-3", pond: 4, w: 400, rushes: [.68, .62], pikes: [{ k: "killer", v: .47, at: 8 }], nest: [1, .34], ducks: 7, mates: .5, goal: { chain: 7 }, star: 9, hint: "It can’t see her in the rushes. They won’t last for ever" },
  { id: "ice-4", pond: 4, w: 400, pikes: [{ k: "killer", v: .48, at: 5 }], nest: [0, .4], ducks: 6, mates: .4, goal: { killer: 1, home: 6 }, star: 7, hint: "Swim wide round it, and close the loop behind you" },
  { id: "ice-5", pond: 4, w: 400, rushes: [.32, .64], pikes: [{ k: "killer", v: .5, at: 6 }, { v: .46, at: 18 }], nest: [1, .5], ducks: 8, mates: .5, goal: { chain: 9 }, star: 11, hint: "One is after Mum, the other is after the line" },
  { id: "ice-6", pond: 4, w: 400, rushes: [.68, .64], pikes: [{ k: "killer", v: .54, at: 5 }, { k: "thief", v: .42, at: 20 }], nest: [0, .36], ducks: 9, mates: .6, goal: { chain: 12 }, star: 14, hint: "12 in one trip, on the ice" },
  { id: "pike-1", pond: 6, w: 440, rushes: [.3, .64], pikes: [{ k: "killer", v: .58, at: 6 }, { k: "razor", v: .6, at: 14 }], nest: [1, .4], ducks: 8, mates: .5, goal: { chain: 8 }, star: 10, hint: "A bigger pond, and it belongs to the pike" },
  { id: "pike-2", pond: 6, w: 440, rushes: [.7, .6], pikes: [{ k: "killer", v: .6, at: 5, lunge: 1 }], nest: [0, .46], ducks: 8, mates: .5, goal: { chain: 10 }, star: 12, hint: "When it shivers, it is about to dart. Turn out of its way" },
  { id: "pike-3", pond: 6, w: 440, pikes: [{ k: "killer", v: .46, at: 14, lunge: 1 }, { v: .44, at: 5 }, { k: "mud", v: .45, at: 24 }], nest: [1, .56], ducks: 7, mates: .5, goal: { trap: 3, home: 8 }, star: 8, hint: "Any three will do" },
  { id: "pike-4", pond: 6, w: 440, rushes: [.32, .6], thin: 2, pikes: [{ k: "killer", v: .62, at: 5, lunge: 1 }, { k: "thief", v: .44, at: 18 }], nest: [0, .38], ducks: 9, mates: .6, goal: { chain: 12 }, star: 14, hint: "The rushes are thin here, and slow to grow back" },
  { id: "pike-5", pond: 6, w: 440, rushes: [.7, .64], pikes: [{ k: "killer", v: .5, at: 5, lunge: 1 }, { v: .45, at: 14, guard: 1 }, { k: "razor", v: .55, at: 24 }], nest: [1, .4], ducks: 9, mates: .6, goal: { chain: 12, home: 20 }, star: 15, hint: "One hunts, one guards, one cuts" },
  { id: "pike-6", pond: 6, w: 440, rocks: [[.3, .32, 24], [.72, .72, 26]], rushes: [.3, .64], pikes: [{ k: "killer", v: .5, at: 7, lunge: 1 }, { k: "killer", v: .32, at: 45 }, { v: .36, at: 26 }], nest: [1, .44], ducks: 10, mates: .6, goal: { chain: 15 }, star: 17, hint: "The last pond. Two killers, and 15 to bring home" },
];

const PONDS = [
  { name: "Lily Pond", about: "Still water. A good place to learn.", need: 0, bank: "#7dbb62", sky: ["#5cc6c9", "#2a8fa6"], pad: ["#3fae6d", "#54c27d"] },
  { name: "Windy Pond", about: "Gusts push everything sideways. Watch the leaves.", need: 25, bank: "#c2a04f", sky: ["#8cc4a8", "#3f8a86"], pad: ["#c77a35", "#dd9447"], wind: 1 },
  { name: "Stone Pond", about: "Big round stones to find a way between.", need: 60, bank: "#8aa86a", sky: ["#8fcf9d", "#3b9179"], pad: ["#4e9e4a", "#6bb85f"], stones: 5 },
  { name: "The Brook", about: "The current never stops pulling you down.", need: 120, bank: "#74b565", sky: ["#6fd0ea", "#2e86c1"], pad: ["#3a9a6b", "#50b27f"], stream: .34 },
  { name: "Ice Pond", about: "Slippery. You turn more slowly here.", need: 200, bank: "#8fb0c4", sky: ["#86bcdc", "#4d8fbd"], pad: ["#eaf7fc", "#ffffff"], turn: .036 },
  { name: "Night Pond", about: "You can see only as far as your lantern.", need: 320, bank: "#1d3b3a", sky: ["#2b4a78", "#172b52"], pad: ["#22604f", "#2c735c"], night: 1 },
  { name: "Pike Hole", about: "Two pike, and soon. Trap one for double.", need: 500, bank: "#5d8a55", sky: ["#4d9a97", "#1f5563"], pad: ["#2f7d5b", "#3c9069"], pikes: 1 },
];
const KINDS = [
  { id: "sunny", name: "Sunny", where: "Everywhere", c: ["#ffd84d", "#f7c531", "#ffe06b"] },
  { id: "cocoa", name: "Cocoa", where: "Any pond", w: 10, c: ["#b98255", "#9a673e", "#cc9869"] },
  { id: "blossom", name: "Blossom", where: "Any pond", w: 8, c: ["#ffb3d1", "#f78fb8", "#ffc8de"], x: "bow" },
  { id: "ash", name: "Ash", where: "Any pond", w: 6, c: ["#aab4c0", "#8b97a6", "#bfc8d2"] },
  { id: "dot", name: "Dot", where: "Any pond", w: 5, c: ["#fff4d6", "#efdfb4", "#fffaea"], x: "spots" },
  { id: "bumble", name: "Bumble", where: "Any pond", w: 4, c: ["#ffcf33", "#f2b90f", "#ffdf6b"], x: "stripes" },
  { id: "king", name: "The King", where: "Any pond, rarely", w: 1.2, c: ["#ffc21a", "#e8a300", "#ffd95c"], x: "crown" },
  { id: "sprout", name: "Sprout", where: "Lily Pond", w: 6, pond: 0, c: ["#a6dd78", "#83c653", "#bfe99a"], x: "leaf" },
  { id: "russet", name: "Russet", where: "Windy Pond", w: 6, pond: 1, c: ["#f39355", "#dc7535", "#ffad78"], x: "scarf" },
  { id: "hush", name: "Hush", where: "Stone Pond", w: 6, pond: 2, c: ["#cdbb7a", "#ad9a58", "#ddcf98"], x: "stripes" },
  { id: "skipper", name: "Skipper", where: "The Brook", w: 6, pond: 3, c: ["#fff3cf", "#ecd999", "#fff8e2"], x: "hat" },
  { id: "snowball", name: "Snowball", where: "Ice Pond", w: 6, pond: 4, c: ["#ffffff", "#dcebf3", "#ffffff"], x: "scarf" },
  { id: "moonbeam", name: "Moonbeam", where: "Night Pond", w: 6, pond: 5, c: ["#bcd0ff", "#94aef0", "#d5e1ff"], x: "glow" },
  { id: "finn", name: "Finn", where: "Pike Hole", w: 6, pond: 6, c: ["#ffd84d", "#f7c531", "#ffe06b"], x: "fin" },
];
const kind = id => KINDS.find(k => k.id === id) || KINDS[0];

// ------------------------------------------------------------------ what is remembered (names must never change)
const KEY = "duck1.save", BLANK = { best: {}, saved: 0, album: {}, streak: 0, last: "", dayBest: 0, muted: false, seen: false, pond: 0, stars: {}, tries: {}, wins: {}, chain: 0 };      // stars: 1 finished, 2 bigger chain, 4 in time, added together
let S = { ...BLANK };
try { S = { ...BLANK, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
const todaysPond = () => (new Date().getDay() + 6) % 7;                  // Monday is the Lily Pond, Sunday the Pike Hole
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261), daySeed = () => hash(dayKey());
const TRYING = location.search === "?open";      // for trying levels out: every one is open
const stars = l => S.stars[l.id] || 0, nStars = l => [1, 2, 4].filter(b => stars(l) & b).length, reached = i => i === 0 || TRYING || !!(stars(LEVELS[i - 1]) & 1);
const ORDER = [0, 1, 2, 3, 5, 4, 6];                      // the ponds as the chapters meet them: Night before Ice
const chapterDone = p => { const a = LEVELS.filter(l => l.pond === p); return a.length > 0 && a.every(l => stars(l) & 1); };
const nextLevel = () => { let i = LEVELS.findIndex(l => !(stars(l) & 1)); if (i < 0) i = LEVELS.findIndex(l => stars(l) !== 7); return LEVELS[max(0, i)]; };
const levelName = l => `${PONDS[l.pond].name} ${l.id.split("-")[1]}`;
const goalParts = g => [g.fly && ["Catch a dragonfly", tally.fly >= g.fly], g.loop && [`Catch ${g.loop} in one loop`, tally.big >= g.loop], g.trap && [g.trap > 1 ? `Trap ${g.trap} pike` : "Trap a pike", tally.trapped >= g.trap], g.killer && ["Trap the killer pike", tally.killers >= g.killer], g.chain && [`Chain of ${g.chain}`, (g.withShy ? tally.fit : tally.chain) >= g.chain], g.withShy && [`${g.withShy} of them shy`, tally.fit >= g.chain], g.shy && [`Bring ${g.shy} shy ones home`, tally.shy >= g.shy], g.home && [`Bring ${g.home} home`, tally.home >= g.home], g.by && [`${g.by} of them from the stones`, tally.by >= g.by]].filter(Boolean);
const goalText = l => goalParts(l.goal).map((q, i) => i ? q[0].toLowerCase() : q[0]).join(", ");
const open = i => S.saved >= PONDS[i].need || i > 0 && chapterDone(ORDER[ORDER.indexOf(i) - 1]);

// ------------------------------------------------------------------ sound: made here, nothing to load
let ac, noiseBuf;
function wake_audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); } catch { } }
function note(f, d = .12, type = "sine", v = .12, to, when = 0) {
  if (S.muted || mode === "demo" || !ac || ac.state !== "running") return;
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + d);
  g.gain.setValueAtTime(.0001, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + d);
  o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d + .02);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const chime = (i, when = 0) => { const f = 440 * 2 ** (SCALE[min(i, 10)] / 12); note(f, .28, "sine", .13, 0, when); note(f * 2, .2, "triangle", .04, 0, when); };
function quack(f = 420, v = .06) { note(f, .09, "sawtooth", v, f * .72); note(f * 1.02, .11, "square", v * .5, f * .6, .1); }
const buzz = ms => { try { navigator.vibrate && !S.muted && mode === "play" && navigator.vibrate(ms); } catch { } };

// ------------------------------------------------------------------ the world
let W = 400, H = 720, K = 1, D = 1, TOP = 0, BOT = 0;
let mode = "demo", t = 0, score = 0, pond = PONDS[0], pondNo = 0, isDaily = false, rand = Math.random, spawnNo = 0, seed = 0;
let duck, trail, line, lost, pikes, pads, stones, bed, loops, parts, floats, leaves, fly, shake = 0, freeze = 0, dying = 0, tally, steer = 0, lastSteer = -1, gas = 1, speed = 1, lead = 0, tutor = 0, say = null, lv = null, nest = null, homing = [], taught = 0, glad = 0, still = 0, clouds = [], dim = 0, lamp = 1;
const cv = $("game"); let c = cv.getContext("2d");
const pace = () => min(PACE.most, PACE.from + pondNo * .02 + (lv ? .02 : level() * PACE.per)) * W / 400;      // slower in a small pond, which is drawn larger
const gap = () => GAP / pace(), wakeLen = () => floor((200 + min(line.length, 30) * 5) / pace());      // both are distances, so they stretch when she is slow
const mult = () => lv ? 1 : min(MAXMULT, 1 + floor(line.length / FAMILY));
const level = () => tally.got + t / 260;            // how hard it is by now: ducklings rescued, plus one every four seconds or so
const far = (p, q, d) => hypot(p.x - q.x, p.y - q.y) > d;

function flow() {                                   // how the water itself is moving
  if (pond.stream) return { x: 0, y: pond.stream * (lv ? lv.stream : 1) };
  if (pond.wind) { const p = t % 560, w = floor(t / 560) % 2 ? -1 : 1; return { x: p > 330 ? w * .62 * (lv ? lv.wind : 1) * sin((p - 330) / 230 * PI) : 0, y: 0 }; }
  return { x: 0, y: 0 };
}
// The pond is a rounded box. shore() says how far inside it a point is, and which way the nearest bank lies.
const edges = () => ({ x0: 9, x1: W - 9, y0: 9, y1: H - 9, r: 60 });
function shore(x, y) {
  const e = edges(), px = x - (e.x0 + e.x1) / 2, py = y - (e.y0 + e.y1) / 2, qx = abs(px) - ((e.x1 - e.x0) / 2 - e.r), qy = abs(py) - ((e.y1 - e.y0) / 2 - e.r), sx = px < 0 ? -1 : 1, sy = py < 0 ? -1 : 1;
  if (qx > 0 && qy > 0) { const q = hypot(qx, qy); return { d: e.r - q, nx: qx / q * sx, ny: qy / q * sy }; }
  return qx > qy ? { d: e.r - qx, nx: sx, ny: 0 } : { d: e.r - qy, nx: 0, ny: sy };
}
function keepIn(o, m) { const b = shore(o.x, o.y); if (b.d < m) { o.x -= b.nx * (m - b.d); o.y -= b.ny * (m - b.d); return true; } }
// Mum never bounces: near a bank or a stone she is turned to swim along it, and leaves when the player curls away.
function glide(d, nx, ny, T) {
  if (d > 54) return false;
  if (lv && line.length && !far(duck, nest, 85) && abs(angDiff(atan2(nest.y - duck.y, nest.x - duck.x), duck.a)) < 1) return false;      // the bank lets her in to the nest
  const off = angDiff(duck.a, atan2(ny, nx)); if (abs(off) >= PI / 2) return false;
  const s = abs(off) < .12 ? lastSteer : sign(off); duck.a += s * min(PI / 2 - abs(off), T * (1.02 + 2.6 * (1 - max(0, d - 13) / 41))); return true;
}
const hidden = () => bed && !bed.spent && hypot(duck.x - bed.x, duck.y - bed.y) < bed.r + 5;
function place(r, m, ok) { let p, n = 0; do p = { x: r() * W, y: TOP + 84 + r() * (H - TOP - BOT - 84) }; while (n++ < 60 && !(shore(p.x, p.y).d > m && ok(p))); keepIn(p, m); return p; }
function newLost() {
  const r = (isDaily || lv) && mode === "play" ? seeded(seed + spawnNo * 7919) : Math.random; spawnNo++;
  const mate = r() < (lv ? lv.mates : .4) && lost.find(l => l.s >= 0 && far(l, duck, 110) && lost.filter(o => o !== l && !far(o, l, 60)).length < (lv && lv.group || 2) - 1);      // siblings turn up together: worth one good loop
  const clear = p => far(p, duck, 105) && stones.every(q => far(q, p, q.r + 42)) && far(bed, p, BED.r + 24) && (!lv || far(nest, p, 75) && (lv.from === undefined || (lv.from ? W - p.x : p.x) < W * .55) && p.y < H - BOT - 60 && (p.y < H - BOT - 130 || abs(p.x - W / 2) < W * .2)), a = r() * TAU;
  const p = mate ? { x: mate.x + cos(a) * 38, y: mate.y + sin(a) * 38 } : place(r, 46, p => clear(p) && lost.every(l => far(l, p, 46)));
  let id = "sunny";
  if (!lv && r() < .15 && tally.got > 1) { const can = KINDS.filter(k => k.w && (k.pond === undefined || k.pond === pondNo)); let x = r() * can.reduce((a, k) => a + k.w, 0); for (const k of can) if ((x -= k.w) <= 0) { id = k.id; break; } }
  if (lv && lv.by && lost.filter(l => l.by).length < lv.by) { const free = stones.filter(q => !lost.some(l => l.by === q)); const q = free[floor(r() * free.length)]; lost.push({ x: q.x, y: q.y, by: q, ang: a, a, s: 0, ph: r() * 9, id: "sunny" }); return; }
  keepIn(p, 34); p.y = max(p.y, TOP + 34); lost.push({ ...p, a: r() * TAU, s: 0, ph: r() * 9, id, pal: lv && lv.group ? mate : null });
}
function newPike(def) {                                // it rises out of the deep, well away from her, with a warning
  const fair = p => far(p, duck, def ? W / 2 : 230) && (!nest || far(p, nest, 110)) && line.every(d => far(p, d, 80)) && stones.every(q => far(q, p, q.r + 30)) && far(bed, p, BED.r + 30), p = place(Math.random, 50, fair);
  if (def && !fair(p)) return;                    // nowhere fair to come up just now: it waits
  pikes.push({ ...p, a: atan2(duck.y - p.y, duck.x - p.x), wait: def ? def.k === "killer" ? 210 : 150 : 100, cool: 0, lunge: 0, def });
  note(110, .5, "triangle", .12, 80); const kd = def && pikeKind(def); if (kd && kd.kills) note(55, 1.1, "sawtooth", .1, 42); if (mode === "play" && (tally.pikes++ === 0 || kd && !tally.met.includes(kd))) tell(kd ? kd.say : "A pike! Hide in the reeds, or loop it", 260); if (kd) tally.met.push(kd);
}
function tell(s, n = 150) { say = { s, n, of: n }; }
function start(m, no = 0, daily = false, l = null) {
  lv = l; nest = null; homing = []; taught = glad = 0;
  setWidth(lv ? lv.w : 400); mode = m; pondNo = no; pond = PONDS[no]; isDaily = daily; seed = lv ? hash(lv.id) : daySeed(); spawnNo = 0;
  lastEmpty = -99; spin = 0; reeling = false; due = []; t = score = shake = freeze = dying = 0; loops = []; parts = []; floats = []; leaves = []; pikes = []; line = []; lost = []; trail = []; fly = null; say = null;
  tally = { got: 0, big: 0, most: 0, pikes: 0, trapped: 0, found: [], home: 0, chain: 0, fly: 0, shy: 0, by: 0, fit: 0, gone: 0, killers: 0, met: [], fam: [] }; still = dim = 0; lamp = 1; clouds = [];
  duck = { x: W / 2, y: H * .55, a: -PI / 2 }; steer = lead = 0; gas = speed = 1; tutor = m === "play" && !S.seen && !lv ? 1 : 0;
  if (lv) { nest = { x: lv.nest[0] ? W - 27 : 27, y: H * lv.nest[1], got: 0 }; }
  const r = daily || lv ? seeded(seed ^ 77) : Math.random;
  bed = null; stones = []; bed = lv && lv.rushes ? { x: lv.rushes[0] * W, y: lv.rushes[1] * H, r: BED.r, ph: 2, shy: lv.shy || 0 } : lv ? { x: -999, y: -999, r: 0, ph: 0 } : { ...place(r, 74, p => far(p, duck, 135)), r: BED.r, ph: r() * 9 };
  if (lv) stones = (lv.rocks || []).map(([x, y, r], i) => ({ x: x * W, y: y * H, r, ph: i })); else for (let i = 0; i < (pond.stones || 0); i++) stones.push({ ...place(r, 62, p => far(p, duck, 100) && far(p, bed, 112) && stones.every(q => far(p, q, 112))), r: 19 + r() * 10, ph: r() * 9 });
  pads = Array.from({ length: 9 }, (_, i) => ({ ...place(r, 16, p => far(p, bed, 80) && (!nest || far(p, nest, 60))), r: rnd(15, 27), a: rnd(TAU), f: i % 3 === 0 }));
  if (tutor || lv && lv.teach) lost.push({ x: W / 2 + 62, y: H * .42, a: 1, s: 0, ph: 1, id: "sunny" }); else for (let i = 0; i < (lv ? lv.ducks : 4); i++) newLost();
  paintWater();
}

function inside(p, poly) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r; } return r; }
const side = (u, v, w) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
const crosses = (a, b, p, q) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
const area = r => abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2);
function burst(x, y, col, n = 12, sp = 3) { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.3, 1) * sp; parts.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, r: rnd(2, 4.5), col, l: 1 }); } }
function points(n, x, y, col = "#fff6c4") { score += n; floats.push({ x, y, s: "+" + n, col, l: 1, z: min(34, 19 + n * .7) }); }

let due = [];                                        // when each of a level's pike may come (back)
let lastEmpty = -99, spin = 0, reeling = false;      // spin: how far she has turned the same way; swimming straight unwinds it, turning back clears it
const dizzy = () => reeling;
function closeLoop(ring) {
  if (dizzy()) return false;
  const got = lost.filter(l => l.s > .5 && inside(l, ring)), caught = pikes.filter(p => !p.wait && inside(p, ring)), m = mult(), before = m;
  const any = got.length + caught.length + (fly && inside(fly, ring) ? 1 : 0);
  if (any || t - lastEmpty > 50) loops.push({ pts: ring.filter((_, k) => k % 3 === 0), l: 1, ok: any });
  if (!any) { lastEmpty = t; return false; }
  let step = 0;
  got.sort((a, b) => hypot(a.x - duck.x, a.y - duck.y) - hypot(b.x - duck.x, b.y - duck.y));
  for (const l of got) {
    lost.splice(lost.indexOf(l), 1); line.push({ x: l.x, y: l.y, a: l.a, id: l.id, by: !!l.by || l.was, shy: l.shy, hop: HOP + step * 7, x0: l.x, y0: l.y }); burst(l.x, l.y, kind(l.id).c[2], 9, 2.2); chime(min(10, step + m - 1), step * .07);
    if (l.old) { floats.push({ x: l.x, y: l.y - 16, s: "Back!", col: "#fff", l: 1, z: 17 }); continue; }
    step++; tally.got++; if (!lv) points((step + (l.id === "sunny" ? 0 : 4)) * m, l.x, l.y - 16);
    if (l.id !== "sunny" && !S.album[l.id] && !tally.found.includes(l.id) && mode === "play") { tally.found.push(l.id); tell(`New duckling: ${kind(l.id).name}!`, 170); }
  }
  tally.big = max(tally.big, step); if (line.length > tally.fam.length) tally.fam = line.map(d => d.id); tally.most = max(tally.most, line.length);
  if (step >= 3) { floats.push({ x: W / 2, y: H * .3, s: ["Three at once!", "Four at once!", "Five at once!", "What a loop!"][min(3, step - 3)], col: "#fff", l: 1.5, z: 28 }); shake = 4; }
  for (const p of caught) { pikes.splice(pikes.indexOf(p), 1); dropLoad(p, true); if (p.def) due[lv.pikes.indexOf(p.def)] = t + 1200; tally.trapped++; if (p.def && pikeKind(p.def).kills) tally.killers++; points(PIKE.bounty * (pond.pikes ? 2 : 1) * m, p.x, p.y, "#a6ffdc"); burst(p.x, p.y, "#7fe3c4", 24, 4); note(180, .32, "sawtooth", .07, 640); shake = 7; freeze = 5; }
  if (fly && inside(fly, ring)) { points(5 * m, fly.x, fly.y, "#c9f4ff"); burst(fly.x, fly.y, "#9be8ff", 16, 3); chime(8); chime(10, .08); tally.fly++; fly = null; }
  if (mult() > before) { tell(`Family of ${line.length}: ${["", "", "double", "triple", "four times the"][mult()]} points`, 150); [0, 2, 4, 5].forEach((n, i) => chime(n, .18 + i * .07)); }
  if (any) glad = 50 + 14 * got.length; if (got.length) { quack(rnd(380, 460)); buzz(12); if (tutor) { tutor = tutor < 3 ? tutor + 1 : 0; if (!tutor) { S.seen = true; save(); tell("That's it. Go on!", 110); } } }
  return true;
}
function scatter(i, p) {
  const gone = line.splice(i); tally.gone += gone.length; const was = min(MAXMULT, 1 + floor((i + gone.length) / FAMILY)); shake = 9; freeze = 4; buzz(40); note(520, .3, "square", .05, 150);
  gone.forEach((d, k) => { if (k < 6 || lv) { const a = rnd(TAU); const q = { x: d.x + cos(a) * 26, y: d.y + sin(a) * 26 }; keepIn(q, 26); lost.push({ ...q, a, s: 1, ph: rnd(9), id: d.id, old: true, was: d.by, shy: d.shy }); } else burst(d.x, d.y, kind(d.id).c[0], 5, 2); });
  floats.push({ x: clamp(p.x, 70, W - 70), y: p.y - 22, s: gone.length > 1 ? `${gone.length} scattered!` : "One scattered!", col: "#ffd9cc", l: 1.2, z: 20 });
  if (!lv && mult() < was) tell("Points back to ×" + mult(), 110);
  p.a += PI * .85; p.cool = 300; p.lunge = 0;
}
// The other pike and their harm. Returns true if this one is not the scattering kind.
function harm(p, nx, ny) {
  const k = p.def && p.def.k; if (!k || k === "green") return false; if (p.cool) return true;
  if (k === "thief") { if (!p.load && line.some(q => hypot(nx - q.x, ny - q.y) < 15)) { p.load = line.pop(); p.run = 540; tally.gone++; floats.push({ x: clamp(p.x, 70, W - 70), y: p.y - 22, s: "Stolen!", col: "#ffd9cc", l: 1.2, z: 20 }); note(420, .25, "square", .05, 160); buzz(30); shake = 5; } }
  else if (k === "mud") { if (!far(p, duck, 120)) { clouds.push({ x: lerp(p.x, duck.x, .75), y: lerp(p.y, duck.y, .75), r: 74, n: 560, of: 560, ph: rnd(9) }); p.cool = 620; note(90, .6, "triangle", .12, 50); } }
  else if (k === "razor") { for (let i = 22, n = min(trail.length - 1, wakeLen()); i < n; i += 2) { if (trail[i].cut) break; if (hypot(nx - trail[i].x, ny - trail[i].y) < 11) { trail[i].cut = true; p.cool = 200; burst(trail[i].x, trail[i].y, "#ffffff", 14, 3); floats.push({ x: clamp(p.x, 70, W - 70), y: p.y - 20, s: "Snip!", col: "#d6ecff", l: 1, z: 19 }); note(900, .12, "square", .04, 300); break; } } }
  else if (k === "shadow") { if (hypot(nx - duck.x, ny - duck.y) < 30) { dim = 420; p.cool = 420; p.a += PI * .8; note(300, .7, "sine", .1, 70); tell("The lantern has dimmed", 120); buzz(30); } }
  return true;
}
function dropLoad(p, back) {                         // the thief lets go: into the line if it was looped, into the water if it tired
  const d = p.load; if (!d) return; p.load = null;
  if (back) { line.push({ ...d, hop: 0, x: p.x, y: p.y }); tally.gone--; floats.push({ x: p.x, y: p.y - 30, s: "Got it back!", col: "#fff", l: 1.2, z: 20 }); }
  else { const q = { x: p.x, y: p.y }; keepIn(q, 26); lost.push({ ...q, a: p.a, s: 1, ph: rnd(9), id: d.id, old: true, was: d.by, shy: d.shy }); }
}

// Going home: touch the nest and the whole line is safe, hopping in one by one. The nth duckling of a trip is worth n.
function nestStep() {
  if (line.length && !far(duck, nest, NEST.r + 14)) {
    tally.chain = max(tally.chain, line.length); if (line.filter(d => d.shy).length >= (lv.goal.withShy || 0)) tally.fit = max(tally.fit, line.length); line.forEach((d, i) => homing.push({ ...d, hop: 0, wait: i * NEST.hop, n: i + 1 }));
    if (line.length > 2) floats.push({ x: W / 2, y: H * .3, s: `${line.length} home!`, col: "#fff", l: 1.5, z: 28 }); line = []; glad = 110; quack(360); buzz(18);
  }
  for (const h of homing) {
    const a = atan2(nest.y - h.y, nest.x - h.x); h.a += angDiff(a, h.a) * .3; const v = h.wait-- > 0 ? 1.2 : 4; if (far(h, nest, 9)) { h.x += cos(a) * v; h.y += sin(a) * v; }
    else if (h.wait <= 0) { h.in = true; tally.home++; if (h.by) tally.by++; if (h.shy) tally.shy++; nest.got++; points(h.n, nest.x + (nest.x < W / 2 ? 34 : -34), nest.y - 12); chime(min(10, h.n - 1)); burst(nest.x, nest.y, "#ffe06b", 6, 2); }
  }
  homing = homing.filter(h => !h.in);
  if (!homing.length && goalParts(lv.goal).every(q => q[1])) { mode = "won"; dying = 55; burst(nest.x, nest.y, "#ffd84d", 34, 5); [0, 2, 4, 5, 7].forEach((n, i) => chime(n, i * .08)); return; }
  if (!lv.teach) return;                         // the first level: one hint at a time, each until it is done
  if (steer) taught++; const now = line.length || homing.length ? "Now take it to the nest" : taught < 25 ? "Hold the right side to turn right" : "Swim a circle round the duckling";
  if (!tally.home && t > 20 && (!say || say.s !== now)) say = { s: now, n: 1e6, of: 1e6 + 10 };
}
function step() {
  if (freeze > 0) { freeze--; return; }
  t++; const murk = clouds.some(q => q.n > 60 && !far(q, duck, q.r)) ? .55 : 1, F = flow(), k = pace(), T = (pond.turn || TURN) * k * murk, V = SPEED * k;
  for (const q of clouds) { q.x += F.x * .5; q.y += F.y * .5; q.n--; } clouds = clouds.filter(q => q.n > 0); if (dim) dim--; lamp = lerp(lamp, dim ? .5 : 1, .06);
  speed += clamp(gas * murk - speed, -(gas ? 1 - DRIFT : 2) / EASE, (1 - DRIFT) / EASE);
  if (steer && steer !== lastSteer) { lastSteer = steer; spin = 0; }
  const was = dizzy(); duck.a += steer * T;
  let along = false; { const b = shore(duck.x, duck.y); along = glide(b.d, b.nx, b.ny, T); }
  for (const q of stones) { const dx = q.x - duck.x, dy = q.y - duck.y, d = hypot(dx, dy) || 1; if (glide(d - q.r, dx / d, dy / d, T)) along = true; }
  if (!steer) spin = max(0, spin - 2 * T); else if (!along) spin = min(TAU * 2.25, spin + T); reeling = spin > TAU * (was ? 1.2 : 2.2); if (dizzy() && !was && mode === "play") { tell("Dizzy! Turn the other way", 170); note(500, .5, "sine", .08, 250); }
  duck.x += cos(duck.a) * V * speed + F.x; duck.y += sin(duck.a) * V * speed + F.y;
  for (const q of stones) { const dx = duck.x - q.x, dy = duck.y - q.y, d = hypot(dx, dy) || 1, g = q.r + 13; if (d < g) { duck.x = q.x + dx / d * g; duck.y = q.y + dy / d * g; } }
  keepIn(duck, 13);
  // the reeds hide her, but thin out while she is in them
  const hid = hidden(); bed.r = hid ? max(BED.low, bed.r - (BED.r - BED.low) / BED.thin * (lv && lv.thin || 1)) : min(BED.r, bed.r + (BED.r - BED.low) / BED.grow / (lv && lv.thin || 1));
  if (hid && !bed.on) { note(260, .16, "triangle", .05, 200); if (pikes.length && mode === "play") tell("Hidden. The reeds won't last", 100); } bed.on = hid;
  if (bed.r <= BED.low) { if (!bed.spent && mode === "play") tell("The reeds are too thin to hide you", 120); bed.spent = true; } else if (bed.r > 36) bed.spent = false;
  if (lv && lv.shy) {                             // shy ducklings come out only when she has stopped among the rushes
    if (bed.shy < lv.shy && bed.r >= BED.r - .1 && t % 200 === 0) bed.shy++; still = hid && speed < .1 ? still + 1 : 0;
    if (still >= 45 && bed.shy) { still = 0; bed.shy--; tally.got++; line.push({ x: bed.x, y: bed.y, a: duck.a, id: "sunny", shy: true }); floats.push({ x: bed.x, y: bed.y - 30, s: "Hello!", col: "#fff", l: 1.2, z: 22 }); burst(bed.x, bed.y, "#ffc2dc", 9, 2); chime(4); chime(6, .1); }
  }
  if (F.x || F.y) for (const p of trail) { p.x += F.x; p.y += F.y; }
  // the wake is measured in distance swum, not time, so the family keeps its spacing when she slows; lead is what she has swum past the last mark
  lead += speed; const marked = lead > .999; if (marked) { lead = max(0, lead - 1);
  trail.unshift({ x: duck.x, y: duck.y, a: duck.a }); const cap = max(wakeLen(), floor(line.length * gap()) + 34); if (trail.length > cap) trail.length = cap;
  for (let i = 1, n = min(trail.length - 1, wakeLen()); i < n; i++) {
    if (trail[i].cut) break;                       // a loop that caught something uses up the wake behind it
    if (i >= 14 && crosses(trail[0], trail[1], trail[i], trail[i + 1])) { const ring = trail.slice(0, i + 1); if (area(ring) > 900) { if (closeLoop(ring)) trail[0].cut = true; break; } }
  } }
  line.forEach((d, i) => { const n = clamp(floor((i + 1) * gap() + 4 / k) - lead, 0, max(0, trail.length - 1)), a = trail[floor(n)], b = trail[min(trail.length - 1, floor(n) + 1)], f = n % 1; if (!a) return; const w = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), a: a.a }; if (d.hop > 0) { const q = 1 - min(1, --d.hop / HOP), e = q * q * (3 - 2 * q); d.x = lerp(d.x0, w.x, e); d.y = lerp(d.y0, w.y, e); d.a += angDiff(q ? w.a : atan2(duck.y - d.y, duck.x - d.x), d.a) * .2; return; } d.x = lerp(d.x, w.x, .22); d.y = lerp(d.y, w.y, .22); d.a += angDiff(w.a, d.a) * .2; });
  if (lv && mode === "play") nestStep();
  for (const l of lost) {
    if (l.by) { l.ang += .004; l.x = l.by.x + cos(l.ang) * (l.by.r + 6); l.y = l.by.y + sin(l.ang) * (l.by.r + 6); l.a = l.ang + PI / 2; l.s = min(1, l.s + .04); continue; }      // sits by its stone
    l.a += rnd(-.12, .12); l.x += cos(l.a) * .22 + F.x * .7; l.y += sin(l.a) * .22 + F.y * .7; l.s = min(1, l.s + .04);
    if (l.pal && lost.includes(l.pal) && far(l, l.pal, 34)) { const a = atan2(l.pal.y - l.y, l.pal.x - l.x); l.x += cos(a) * .3; l.y += sin(a) * .3; }      // friends keep loosely together
    l.y = max(l.y, TOP + 34);                      // never behind the notch
    const b = shore(l.x, l.y), flowing = (F.x || F.y) && F.x * b.nx + F.y * b.ny > 0;
    if (b.d < 16 && flowing) { burst(l.x, l.y, "#ffffff", 5, 1.5); if (pond.stream) l.y = TOP + 100; else l.x = W - l.x; l.s = 0; keepIn(l, 26); } else if (b.d < 26 && !flowing) { keepIn(l, 26); l.a = atan2(-b.ny, -b.nx); }
    for (const q of [...stones, { x: bed.x, y: bed.y, r: BED.r }]) { const dx = l.x - q.x, dy = l.y - q.y, d = hypot(dx, dy) || 1; if (d < q.r + 14) { l.x += dx / d * .6; l.y += dy / d * .6; } }
  }
  if (lv) { if (lost.length < lv.ducks && t % 38 === 0) newLost(); }
  else if (!tutor || mode !== "play") { if (lost.length < 4 + min(3, floor(tally.got / 14)) && t % 38 === 0) newLost(); }
  else if (!lost.length && t % 30 === 0) newLost();
  // a dragonfly now and then: worth having, gone in ten seconds
  if (!fly && !tutor && (!lv || lv.fly) && (lv ? t % 840 === 240 : t % 1300 === 900)) fly = { ...place(Math.random, 70, p => far(p, duck, 130)), n: 600, ph: rnd(9) };
  if (fly) { fly.x += sin(t / 23 + fly.ph) * .8; fly.y += cos(t / 31 + fly.ph) * .7; keepIn(fly, 24); if (--fly.n <= 0) fly = null; }
  // pike
  const want = tutor || lv ? 0 : min(PIKE.most, pond.pikes ? (t < 420 ? 0 : t < 1300 ? 1 : 2) + floor(level() / PIKE.every) : tally.got >= PIKE.first || t > PIKE.after ? 1 + floor(level() / PIKE.every) : 0);
  if (pikes.length < want && t % (pond.pikes ? 170 : 240) === 0) newPike();
  if (lv && lv.pikes && mode === "play") lv.pikes.forEach((def, i) => { due[i] = due[i] ?? def.at * 60; if (!pikes.some(p => p.def === def) && t >= due[i]) newPike(def); });
  for (const p of pikes) {
    if (p.wait > 0) { p.wait--; continue; }
    if (p.def) { p.age = (p.age || 0) + 1; if (p.age % 720 === 420) p.lookout = 300; }      // green pike tire: seven seconds of hunting, then five of drifting about
    if (p.load && --p.run <= 0) { dropLoad(p, false); p.cool = 300; }
    const v = p.def ? p.def.v * (p.load ? 1.7 : p.lookout ? .6 : 1) : min(PIKE.top, PIKE.speed + pondNo * .03 + level() * .0065), d = hypot(duck.x - p.x, duck.y - p.y);
    // a guard circles the nest until she comes near with a line; the others follow her
    const round = p.def && p.def.guard && (!line.length || far(duck, nest, 190)) ? atan2(p.y - nest.y, p.x - nest.x) + .5 : null, wake = p.def && p.def.k === "razor" && trail[floor(wakeLen() * .4)];      // the razor makes for her wake, a laden thief runs from her
    const off = angDiff(p.load ? atan2(p.y - duck.y, p.x - duck.x) + sin(t / 60) * .7 : wake ? atan2(wake.y - p.y, wake.x - p.x) : round === null ? atan2(duck.y - p.y, duck.x - p.x) : atan2(nest.y + sin(round) * 100 - p.y, nest.x + cos(round) * 100 - p.x), p.a);
    p.cool = max(0, p.cool - 1); if (hid) { p.lunge = 0; p.lookout = 70; } else if (p.lookout > 0) p.lookout--;      // lost sight of her: it drifts, and needs a second to find her again
    if (p.lunge > 0) { p.lunge--; const go = p.lunge < 34; p.x += cos(p.a) * (go ? 4.1 : .12); p.y += sin(p.a) * (go ? 4.1 : .12); if (!go) p.a += clamp(off, -.02, .02); if (!p.lunge) p.cool = p.def ? 190 : 60; }
    else { p.a += p.lookout && !p.load ? sin(t / 50 + p.x / 40) * .012 : clamp(p.cool > 200 ? 0 : p.cool > 60 ? angDiff(off + PI, 0) : off, -PIKE.turn, PIKE.turn); p.x += cos(p.a) * v + F.x * .5; p.y += sin(p.a) * v + F.y * .5; if ((p.def ? p.def.lunge : level() >= PIKE.lungeFrom) && !p.cool && !p.lookout && d < 135 && d > 60 && abs(off) < .35) { p.lunge = 72; note(90, .4, "sawtooth", .08, 190); } }
    for (const r of bed.spent ? stones : [...stones, bed]) { const q = hypot(p.x - r.x, p.y - r.y), g = r.r + 17; if (q < g && q > 0) { p.x = r.x + (p.x - r.x) / q * g; p.y = r.y + (p.y - r.y) / q * g; const n = atan2(p.y - r.y, p.x - r.x), o = angDiff(p.a, n + PI); if (abs(o) < PI / 2) p.a += (o < 0 ? -1 : 1) * .07; } }
    { const b = shore(p.x, p.y); if (b.d < 22) { keepIn(p, 22); const o = angDiff(p.a, atan2(b.ny, b.nx)); if (abs(o) < PI / 2) p.a += (o < 0 ? -1 : 1) * .06; } }
    const kd = p.def && pikeKind(p.def), z = kd && kd.big || 1, nx = p.x + cos(p.a) * 15 * z, ny = p.y + sin(p.a) * 15 * z;
    if (kd && kd.kills && !hid && d < 190 && t % (d < 110 ? 28 : 46) === 0) { note(70, .13, "sine", .2, 46); note(62, .12, "sine", .14, 42, .13); }      // a heartbeat as it nears
    if (hid) continue;                             // the whole family is safe while Mum is in the reeds
    if ((!p.def || kd.kills && p.cool <= 60) && hypot(nx - duck.x, ny - duck.y) < 18) { burst(duck.x, duck.y, "#fff", 30, 4.5); shake = 14; buzz([60, 40, 90]); note(300, .5, "triangle", .18, 70); quack(300, .1); if (mode === "demo") return start("demo", pondNo); mode = "dying"; dying = 62; return; }
    if (!harm(p, nx, ny) && (!p.cool || p.lunge)) { const i = line.findIndex(q => hypot(nx - q.x, ny - q.y) < 13); if (i >= 0) scatter(i, p); }
  }
  if (tutor === 1 && t === 30) tell(HOW, 480);
  if (tutor === 2 && t % 400 === 0) tell("Cross your own wake to close the loop", 240);
}
function fx() {
  shake *= .88; if (glad > 0) { glad--; if (glad % 16 === 8 && mode !== "demo") parts.push({ x: duck.x + rnd(-9, 9), y: duck.y - 14, vx: rnd(-.3, .3), vy: -.9, r: 6, col: "#ff8fb0", l: 1, heart: 1 }); } for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vx *= .96; p.vy *= .96; p.l -= .025; } for (const p of floats) { p.y -= .65; p.l -= .017; } for (const l of loops) l.l -= .03;
  parts = parts.filter(p => p.l > 0); floats = floats.filter(p => p.l > 0); loops = loops.filter(l => l.l > 0); if (say && --say.n <= 0) say = null;
  const F = flow(); if (pond.wind) { const p = t % 560, w = floor(t / 560) % 2 ? -1 : 1; if (p > 250 && p < 540 && t % 5 === 0) leaves.push({ x: w > 0 ? -10 : W + 10, y: rnd(H), w, a: rnd(TAU), s: rnd(.7, 1.3), col: pick(["#e8843c", "#d9b13b", "#c4532f"]) }); }
  for (const l of leaves) { l.x += l.w * (2 + abs(F.x) * 5) * l.s; l.y += sin(t / 14 + l.a) * .7; l.a += .05; } leaves = leaves.filter(l => l.x > -20 && l.x < W + 20);
}
// The demo's player, also used by bin/check.mjs. It thinks as a person does: get a duckling to one side, then hold the turn.
let plan = null; const toward = d => abs(d) < .05 ? 0 : sign(d);
function bot() {
  const T = (pond.turn || TURN) * pace(), R = SPEED / (pond.turn || TURN), pk = pikes.find(p => !p.wait && hypot(p.x - duck.x, p.y - duck.y) < 92);
  if (hidden() && pikes.some(p => !p.wait && hypot(p.x - duck.x, p.y - duck.y) < 170)) { plan = null; if (dizzy()) steer = -steer || 1; return; }
  if (pk && !bed.spent && bed.r > 34 && hypot(bed.x - duck.x, bed.y - duck.y) < 210) { plan = null; steer = toward(angDiff(atan2(bed.y - duck.y, bed.x - duck.x), duck.a)); return; }
  if (pk) { plan = null; steer = toward(angDiff(atan2(duck.y - pk.y, duck.x - pk.x), duck.a)); return; }
  if (plan && t >= plan.from && t < plan.until && trail[0] && !trail[0].cut) { steer = plan.right ? 1 : -1; return; } plan = null;
  const mid = k => ({ x: duck.x + cos(duck.a + k * PI / 2) * R, y: duck.y + sin(duck.a + k * PI / 2) * R }), fits = m => shore(m.x, m.y).d > R + 14;
  for (const k of [1, -1]) { const m = mid(k); if (fits(m) && lost.some(l => l.s > .5 && hypot(l.x - m.x, l.y - m.y) < R - 13)) { plan = { right: k > 0, from: t, until: t + TAU / T + 14 }; steer = plan.right ? 1 : -1; return; } }
  let g = null, b = 1e9; for (const l of lost) { const d = hypot(l.x - duck.x, l.y - duck.y); if (d < b) { b = d; g = l; } } if (!g) return;
  const to = atan2(g.y - duck.y, g.x - duck.x), off = Math.asin(min(1, R * .9 / max(b, 1))), k = angDiff(to, duck.a) > 0 ? 1 : -1;
  steer = toward(angDiff(to - k * off, duck.a));                              // aim to pass beside it, not over it
}
// A level's player: gathers a line of the size it wants, then goes home.
const rut = { s: "", t: 0 };
function levelBot(want) {
  if (tally.chain >= want) want = 1;                   // the long one is home: any few will do now
  gas = 1; const g = lv.goal, inLine = f => line.filter(f).length, only = (l, ps) => { const all = lost, p = pikes; lost = l; if (ps) pikes = ps; bot(); lost = all; pikes = p; };
  const shyNeed = g.withShy ? g.withShy - inLine(d => d.shy) : (g.shy || 0) - tally.shy - inLine(d => d.shy);
  // the killer above all: into the rushes, or round it, or away
  const k = pikes.filter(p => p.def && pikeKind(p.def).kills && !p.wait && p.cool <= 60).sort((a, b) => hypot(a.x - duck.x, a.y - duck.y) - hypot(b.x - duck.x, b.y - duck.y))[0];
  if (k) {
    const d = hypot(k.x - duck.x, k.y - duck.y), b = hypot(bed.x - duck.x, bed.y - duck.y), hunt = g.killer > tally.killers || g.trap > tally.trapped || line.length < 3, away = angDiff(atan2(duck.y - k.y, duck.x - k.x), duck.a), to = angDiff(atan2(k.y - duck.y, k.x - duck.x), duck.a);
    if (hidden() && d < 150) { plan = null; steer = gas = 0; return; }
    if (k.lunge) { plan = null; steer = abs(to) < 1.2 ? -(sign(to) || 1) : 0; return; }
    if (d < 130 && !bed.spent && bed.r > 36 && b < 150 && b < hypot(bed.x - k.x, bed.y - k.y)) { plan = null; steer = toward(angDiff(atan2(bed.y - duck.y, bed.x - duck.x), duck.a)); return; }
    if (plan && hunt && d > 42) return only([{ ...k, s: 1 }], []);
    if (d < 78) { plan = null; steer = abs(away) < .5 ? 0 : sign(away); return; }
    if (hunt && (g.killer > tally.killers || d < 125)) return only([{ ...k, s: 1 }], []);
    if (d < 115 && abs(to) < 1.1) { plan = null; steer = -(sign(to) || 1); return; }
  }
  // nothing new for 20 seconds: going round in circles, so swim off somewhere else, as a person would
  { const now = [tally.got, tally.home, line.length, tally.trapped].join(); if (now !== rut.s || t < rut.t) { rut.s = now; rut.t = t; } else if ((t - rut.t) % 1200 > 1090) { plan = null; steer = 0; return; } }
  // pike first: loop one that comes close to the line, or any at all if the level asks for it
  if (lv.pikes) {
    const near = pikes.filter(p => !p.wait && !(p.def && pikeKind(p.def).kills) && (g.trap > tally.trapped || pikeKind(p.def).loses)).sort((a, b) => hypot(a.x - duck.x, a.y - duck.y) - hypot(b.x - duck.x, b.y - duck.y)), p = near[0];
    if (p && line.length < 3 && (g.trap > tally.trapped || !far(p, duck, 120))) return only([{ ...p, s: 1 }], []);
    if (p && line.length && !far(p, duck, 105) && !p.cool) { plan = null; const away = angDiff(atan2(duck.y - p.y, duck.x - p.x), duck.a); steer = abs(away) < .9 ? 0 : sign(away); return; }
    if (p && line.length < want && !(shyNeed > 0)) { const calm = lost.filter(l => near.every(p => far(p, l, 140)) && far(nest, l, 100)); if (calm.length) return only(calm, []); }
  }
  if (shyNeed > 0 && bed.shy && !bed.spent) { plan = null; const d = hypot(bed.x - duck.x, bed.y - duck.y); if (d < 26 || hidden() && speed < .5) { steer = gas = 0; return; } if (dizzy()) { steer = 0; return; } steer = toward(angDiff(atan2(bed.y - duck.y, bed.x - duck.x), duck.a)); return; }
  if (g.by > tally.by + inLine(d => d.by) + homing.filter(d => d.by).length) {      // go to the stone, then keep it on one side all the way round
    const l = lost.find(l => l.by); if (l) { plan = null; const q = l.by, off = angDiff(atan2(q.y - duck.y, q.x - duck.x), duck.a); if (dizzy()) steer = 0; else if (!far(duck, q, q.r + 42)) steer = sign(off) || 1; else steer = toward(off - .3); return; }
  }
  if (g.withShy && line.length >= want && shyNeed > 0) return bot();
  if (lv.goal.fly > tally.fly && fly) { const all = lost; lost = [{ ...fly, s: 1 }]; bot(); lost = all; return; }
  if (lv.goal.loop > tally.big) {                        // needs several in one loop: circle the middle of the closest ones
    let two = null, b = 40; for (const p of lost) { const a = lost.filter(q => q.s > .5).sort((u, v) => hypot(u.x - p.x, u.y - p.y) - hypot(v.x - p.x, v.y - p.y)).slice(0, lv.goal.loop); if (a.length < lv.goal.loop) continue; const x = a.reduce((n, q) => n + q.x, 0) / a.length, y = a.reduce((n, q) => n + q.y, 0) / a.length, wide = max(...a.map(q => hypot(q.x - x, q.y - y))); if (wide < b) { b = wide; two = { ...p, s: 1, x, y }; } }
    const all = lost; if (two) lost = [two]; bot(); lost = all; return;
  }
  if (line.length && line.length < want && !far(duck, nest, 72)) { plan = null; const away = angDiff(atan2(duck.y - nest.y, duck.x - nest.x), duck.a); if (abs(away) > 1.2) { steer = sign(away); return; } }      // not home yet
  if (line.length < want) { const l = lost.filter(l => far(nest, l, 100)); return l.length ? only(l) : bot(); }
  plan = null; if (dizzy()) { steer = 0; return; } const aim = lv.rocks && hypot(nest.x - duck.x, nest.y - duck.y) > 130 && abs(duck.y - nest.y) > 24 ? { x: lerp(nest.x, W / 2, .8), y: nest.y } : nest; steer = toward(angDiff(atan2(aim.y - duck.y, aim.x - duck.x), duck.a));
}
function tick() {
  if (mode === "demo") { bot(); step(); } else if (mode === "play") { readHands(); step(); } else if (mode === "dying") { if (--dying <= 0) { if (lv) playLevel(lv, "The killer pike caught her. Try again"); else finish(); } } else if (mode === "won") { if (--dying <= 0) won(); }
  if (mode !== "paused") fx();
}

// ------------------------------------------------------------------ drawing
const FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif';
let g2 = c; const water = document.createElement("canvas"), dark = document.createElement("canvas");
function circ(x, y, r, f) { g2.beginPath(); g2.arc(x, y, max(0, r), 0, TAU); g2.fillStyle = f; g2.fill(); }
function oval(x, y, a, b, r, f) { g2.beginPath(); g2.ellipse(x, y, a, b, r, 0, TAU); g2.fillStyle = f; g2.fill(); }
function poly(p, f) { g2.beginPath(); p.forEach((q, i) => i ? g2.lineTo(q[0], q[1]) : g2.moveTo(q[0], q[1])); g2.closePath(); g2.fillStyle = f; g2.fill(); }
function at(x, y, a, s, f) { g2.save(); g2.translate(x, y); g2.rotate(a); if (s !== 1) g2.scale(s, s); f(); g2.restore(); }
function text(s, x, y, z, f = "#fff", w = 800) { c.font = `${w} ${z}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(s, x, y); }
function paintWater() {
  document.documentElement.style.background = document.body.style.background = innerWidth > W * K + 20 ? "#17414f" : pond.bank;      // so nothing around the pond ever shows as a band
  document.querySelector("meta[name=theme-color]").content = pond.bank;
  water.width = cv.width; water.height = cv.height; g2 = water.getContext("2d"); g2.setTransform(K * D, 0, 0, K * D, 0, 0);
  const g = g2.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pond.sky[0]); g.addColorStop(1, pond.sky[1]); 
  const e = edges(), box = (m, q) => { g2.beginPath(); g2.roundRect(e.x0 - m, e.y0 - m, e.x1 - e.x0 + 2 * m, e.y1 - e.y0 + 2 * m, e.r + m); g2.fillStyle = q; g2.fill(); };
  g2.fillStyle = pond.bank; g2.fillRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) { const x = rnd(W), y = rnd(H); if (shore(x, y).d > -8) continue; g2.strokeStyle = i % 2 ? "#00000018" : "#ffffff22"; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(x - 3, y - 5); g2.lineTo(x, y); g2.lineTo(x + 3, y - 6); g2.stroke(); }
  box(7, "#00000022"); box(4, pond.night ? "#3a4a4a" : pond.turn ? "#ffffff" : "#e8d6a4"); g2.save(); box(0, g); g2.clip();
  if (pond.turn) for (let i = 0; i < 14; i++) { g2.strokeStyle = "#ffffff66"; g2.lineWidth = 1.5; g2.beginPath(); let x = rnd(W), y = rnd(H); g2.moveTo(x, y); for (let k = 0; k < 4; k++) g2.lineTo(x += rnd(-40, 40), y += rnd(-30, 30)); g2.stroke(); }
  g2.strokeStyle = "#00283a26"; g2.lineWidth = 9; g2.beginPath(); g2.roundRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0, e.r); g2.stroke(); g2.restore(); g2 = c;
}
function duckling(id, small) {
  const k = kind(id), [b, w, h] = k.c, x = k.x;
  if (x === "glow") circ(0, 0, 17, "#cfdcff44");
  oval(-1, 0, 8.5, 6.5, 0, b); oval(-3, 0, 4.5, 5, 0, w);
  if (x === "stripes") for (const q of [-6, -2.5, 1]) { g2.fillStyle = "#4a3a2a"; g2.fillRect(q, -4.8, 1.7, 9.6); }
  if (x === "spots") for (const [p, q] of [[-5, -2.5], [-1, 3], [-3, .5], [1.5, -3]]) circ(p, q, 1.4, "#7d5a3a");
  if (x === "scarf") g2.fillStyle = "#d8402f", g2.fillRect(2, -5, 2.6, 10), g2.fillRect(-4, 3.5, 7, 2.4);
  if (x === "fin") poly([[-5, -1.6], [3, 0], [-5, 1.6], [-8, 5], [-7, 0], [-8, -5]], "#5f7f92");
  circ(6.5, 0, 5, h); poly([[10.5, -2.1], [15, 0], [10.5, 2.1]], "#ff8b3d"); circ(7.9, -2.5, 1.15, "#2a2a33"); circ(7.9, 2.5, 1.15, "#2a2a33");
  if (x === "bow") { poly([[4, 0], [.5, -4], [.5, 4]], "#e0427c"); poly([[4, 0], [7.5, -3], [7.5, 3]], "#e0427c"); circ(4, 0, 1.4, "#fff"); }
  if (x === "leaf") { oval(4.5, -1.6, 4, 2, .6, "#3f9a3f"); oval(4.5, 1.6, 4, 2, -.6, "#4fb04f"); }
  if (x === "hat") { circ(5, 0, 3.9, "#fff"); circ(5, 0, 2.3, "#2f63b8"); }
  if (x === "crown") { circ(5, 0, 3.7, "#fff3b0"); for (let i = 0; i < 5; i++) circ(5 + cos(i * TAU / 5) * 3.5, sin(i * TAU / 5) * 3.5, 1.3, "#d8402f"); circ(5, 0, 1.7, "#e8a300"); }
}
const drawMum = () => { oval(-3, 3, 20, 14, 0, "#00283a2e"); poly([[-14, -7], [-25, 0], [-14, 7]], "#f4efe4"); oval(-2, 0, 17, 12.5, 0, "#fffaf0"); const f = sin(t / 6) * 1.2; oval(-5, -7 - f, 11, 5, .15, "#efe6d4"); oval(-5, 7 + f, 11, 5, -.15, "#efe6d4"); circ(13, 0, 8.5, "#fffdf7"); poly([[20, -4], [29, 0], [20, 4]], "#ff9640"); for (const k of [-1, 1]) { if (glad > 0) { g2.strokeStyle = "#26304a"; g2.lineWidth = 1.7; g2.lineCap = "round"; g2.beginPath(); g2.arc(14.2, k * 4.4, 2.3, -1.25, 1.25); g2.stroke(); } else circ(15.5, k * 4.4, 1.8, "#26304a"); circ(12, k * 6.6, glad > 0 ? 2.3 : 1.8, glad > 0 ? "#ff9fae" : "#ffc9c2"); } };      // pleased: eyes shut, cheeks pink
function pikeMarks(k) {                              // so each can be told by shape as well as colour
  if (k === "thief") oval(16, 0, 5.5, 8.4, 0, "#3a1c0c");
  if (k === "mud") for (const q of [-1, 1]) { g2.strokeStyle = "#4a3421"; g2.lineWidth = 1.8; g2.beginPath(); g2.moveTo(24, q * 3); g2.quadraticCurveTo(33, q * 5, 35, q * 12); g2.stroke(); oval(-6, q * 3, 5, 2.4, 0, "#4a3421"); }
  if (k === "razor") poly([[-24, 0], [-20, -4], [-16, 0], [-12, -4.5], [-8, 0], [-4, -4.5], [0, 0], [4, -4], [8, 0], [4, 4], [0, 0], [-4, 4.5], [-8, 0], [-12, 4.5], [-16, 0], [-20, 4]], "#dcefff");
  if (k === "killer") { for (const q of [-1, 1]) for (let i = 0; i < 4; i++) poly([[17 + i * 3, q * (6.6 - i * 1.1)], [19.6 + i * 3, q * (5.6 - i * 1.1)], [19.4 + i * 3, q * (9 - i * 1.1)]], "#f4f1e6"); g2.strokeStyle = "#c98f8f"; g2.lineWidth = 1.5; for (const [a, b, e, f] of [[-15, -5, -6, 4], [-11, -6, -2, 3], [2, 5, 9, -4]]) { g2.beginPath(); g2.moveTo(a, b); g2.lineTo(e, f); g2.stroke(); } }
  if (k === "shadow") for (const q of [-14, -4, 6]) circ(q, 0, 2.6, "#cfa8ff");
}
function drawPike(p) {
  if (p.wait > 0) { const k = max(0, 1 - p.wait / 100), z = p.def && pikeKind(p.def).big || 1; c.globalAlpha = .15 + k * .5; at(p.x, p.y, p.a, (.4 + k * .6) * z, () => oval(-4, 0, 32, 10, 0, "#17404f")); c.globalAlpha = .55 + .45 * sin(p.wait / 5); circ(p.x, p.y, 12, "#ff6b4a"); text("!", p.x, p.y + 1, 17); c.globalAlpha = 1; return; }
  if (p.lookout) text("?", p.x, p.y - 24, 20, "#ffffffcc");
  const kd = p.def && pikeKind(p.def), wind = p.lunge > 34, col = kd ? (p.cool > 60 ? kd.tired : kd.col) : p.cool > 60 ? "#3f7080" : "#17404f";
  at(p.x + (wind ? rnd(-1, 1) : 0), p.y, p.a, kd && kd.big || 1, () => { const s = sin(t / (p.lunge ? 2 : 7)) * 5; c.globalAlpha = .88; oval(-2, 0, 30, 9, 0, col); poly([[-24, 0], [-42, -10 + s], [-37, s * .5], [-42, 10 + s]], col); poly([[-4, -7], [-14, -17], [-13, -6]], col); poly([[-4, 7], [-14, 17], [-13, 6]], col); c.globalAlpha = 1; for (const q of [-12, -5, 2, 9]) oval(q, 0, 1.6, 4, 0, "#ffffff22"); if (kd) pikeMarks(p.def.k); if (p.load) at(30, 0, 1.2, .9, () => duckling(p.load.id)); const e = p.lunge ? "#ff5b3a" : kd ? kd.eye : "#ffe14d"; for (const k of [-4, 4]) { circ(17, k, p.lunge ? 3.4 : 2.7, e); circ(18, k, 1.2, "#111"); } });
}
function drawNest() {
  const ready = line.length && (lv.goal.chain ? line.length >= lv.goal.chain : true), q = nest; if (ready) { c.strokeStyle = `rgba(255,216,77,${.55 + .35 * sin(t / 8)})`; c.lineWidth = 4; c.beginPath(); c.arc(q.x, q.y, NEST.r + 9 + 3 * sin(t / 8), 0, TAU); c.stroke(); }
  oval(q.x + 1, q.y + 4, NEST.r + 3, NEST.r + 1, 0, "#00283a33"); circ(q.x, q.y, NEST.r, "#a9793f"); circ(q.x, q.y, NEST.r * .7, "#6f4a24");
  c.lineWidth = 2.4; for (let i = 0; i < 26; i++) { const a = i * TAU / 26, z = NEST.r * (.74 + i % 3 * .1); c.strokeStyle = ["#d9ad66", "#c39350", "#8a5f30"][i % 3]; c.beginPath(); c.moveTo(q.x + cos(a) * z, q.y + sin(a) * z); c.lineTo(q.x + cos(a + .42) * (z + 4), q.y + sin(a + .42) * (z + 4)); c.stroke(); }
  for (let i = 0; i < min(5, q.got); i++) { const a = i * TAU / 5 + .5, z = q.got > 1 ? 10 : 0; at(q.x + cos(a) * z, q.y + sin(a) * z, a + PI / 2, .72, () => duckling("sunny")); }
}
const goalRows = () => goalParts(lv.goal).map(([s, done]) => [(done ? "✓ " : "") + (s.startsWith("Bring") && !done && lv.goal.home > 1 ? `${s}: ${tally.home}` : s), done]);
function goalSize(rows) { let z = rows.length > 1 ? 19 : 25; c.font = `800 ${z}px ${FONT}`; return min(z, z * 190 / max(...rows.map(q => c.measureText(q[0]).width))); }      // must fit between the family count and the pause button
let hud = 1;
function render() {
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(water, 0, 0); c.setTransform(K * D, 0, 0, K * D, 0, 0);
  c.save(); if (shake > .4) c.translate(rnd(-shake, shake) * .5, rnd(-shake, shake) * .5);
  const F = flow(); c.lineCap = "round"; c.lineWidth = 2;
  for (let i = 0; i < 16; i++) { const y = (i * 53 + t * (.12 + (pond.stream || 0))) % (H + 40) - 20, x = (i * 97 + 30) % W; if (shore(x, y).d < 30) continue; c.strokeStyle = "#ffffff24"; c.beginPath(); if (pond.stream) { c.moveTo(x, y); c.lineTo(x, y + 24); } else c.arc(x, y, 22, .3 * PI, .7 * PI); c.stroke(); }
  for (const p of pads) at(p.x, p.y, p.a + sin(t / 90 + p.r) * .05, 1, () => {
    if (pond.turn) { poly([[-p.r, -p.r * .3], [-p.r * .3, -p.r * .8], [p.r * .8, -p.r * .5], [p.r, p.r * .4], [0, p.r * .8]], "#ffffffb8"); return; }
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p.r, .25, TAU - .25); c.fillStyle = pond.pad[0]; c.fill(); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p.r * .72, .3, TAU - .3); c.fillStyle = pond.pad[1]; c.fill();
    if (p.f && !pond.wind) { for (let k = 0; k < 6; k++) oval(cos(k * TAU / 6) * 6, sin(k * TAU / 6) * 6, 6, 3.2, k * TAU / 6, "#ffc2dc"); circ(0, 0, 3.5, "#ffe58a"); } });
  circ(bed.x, bed.y, bed.r + 6, "#0f4b3f30"); circ(bed.x, bed.y, bed.r, pond.night ? "#1f5a45aa" : "#2f7d5088");
  if (nest) drawNest();
  for (const l of loops) { c.globalAlpha = l.l * .6; poly(l.pts.map(p => [p.x, p.y]), l.ok ? "#fff6b8" : "#d6f6f3"); if (l.ok) { const m = l.mid = l.mid || { x: l.pts.reduce((a, p) => a + p.x, 0) / l.pts.length, y: l.pts.reduce((a, p) => a + p.y, 0) / l.pts.length }; for (const k of [0, .16, .32]) { const q = 1 - l.l - k; if (q <= 0) continue; const z = 1 + q * .5; c.globalAlpha = .75 * (1 - q); c.strokeStyle = "#fffbe0"; c.lineWidth = 3.5 * (1 - q * .7); c.beginPath(); l.pts.forEach((p, i) => i ? c.lineTo(m.x + (p.x - m.x) * z, m.y + (p.y - m.y) * z) : c.moveTo(m.x + (p.x - m.x) * z, m.y + (p.y - m.y) * z)); c.closePath(); c.stroke(); } } } c.globalAlpha = 1;      // a good loop spreads in rings
  if ((tutor || lv && lv.teach && !line.length && !tally.home) && lost[0] && mode === "play") { const l = lost[0]; c.setLineDash([3, 10]); c.lineWidth = 4; c.strokeStyle = "#ffffffaa"; c.beginPath(); c.arc(l.x, l.y, 52, t / 30, t / 30 + TAU); c.stroke(); c.setLineDash([]); }
  const n = min(trail.length, wakeLen()); let dead = false;
  for (let i = 4; i < n - 3; i += 3) { if (trail[i].cut || trail[i - 1].cut || trail[i - 2].cut) dead = true; c.strokeStyle = `rgba(255,255,255,${(dead ? .1 : .62) * (1 - i / n)})`; c.lineWidth = dead ? 3 : 5; c.beginPath(); c.moveTo(trail[i].x, trail[i].y); c.lineTo(trail[i + 3].x, trail[i + 3].y); c.stroke(); }
  for (const l of lost) { c.strokeStyle = l.id === "sunny" ? `rgba(255,255,255,${.4 + .25 * sin(t / 9 + l.ph)})` : `rgba(255,240,150,${.7 + .3 * sin(t / 6)})`; c.lineWidth = l.id === "sunny" ? 1.6 : 2.6; c.beginPath(); c.arc(l.x, l.y, 16 + 3 * sin(t / 12 + l.ph), 0, TAU); c.stroke(); at(l.x, l.y, l.a, l.s * 1.1, () => duckling(l.id)); }
  for (let i = line.length - 1; i >= 0; i--) { const d = line[i], up = d.hop > 0 && d.hop < HOP ? sin(d.hop / HOP * PI) : 0; if (up) oval(d.x + 2, d.y + 3, 8, 5, 0, "#00283a30"); at(d.x, d.y - up * 16, d.a, .98 + up * .4, () => { duckling(d.id); if (d.shy) { circ(8, -4, 1.7, "#ff9fae"); circ(8, 4, 1.7, "#ff9fae"); } }); }
  for (const h of homing) at(h.x, h.y, h.a, .98, () => duckling(h.id));
  for (const p of pikes) drawPike(p);
  if (mode === "ready" || mode === "won" || mode === "demo" || mode === "play" || mode === "paused") at(duck.x, duck.y, duck.a, 1, drawMum);
  if (dizzy() && (mode === "play" || mode === "demo")) for (let k = 0; k < 4; k++) { const a = t / 9 + k * TAU / 4; text("★", duck.x + cos(duck.a) * 12 + cos(a) * 17, duck.y + sin(duck.a) * 12 + sin(a) * 10, 11, "#ffe14d"); }
  for (const q of stones) { oval(q.x + 2, q.y + 5, q.r + 3, q.r, 0, "#00283a33"); circ(q.x, q.y, q.r, "#8d979c"); circ(q.x - 2, q.y - 3, q.r * .86, "#a9b3b6"); oval(q.x - q.r * .3, q.y - q.r * .35, q.r * .34, q.r * .2, -.5, "#c6cfd0"); oval(q.x + q.r * .35, q.y + q.r * .3, q.r * .3, q.r * .22, .4, "#7fae6c"); }
  // reeds stand over whoever is in them, thin enough to see her
  const inBed = hidden(); c.globalAlpha = inBed ? .62 : bed.spent ? .4 : .95; c.lineCap = "round";
  for (let k = 0; k < 46; k++) { const a = k * 2.4 + bed.ph, q = BED.r * Math.sqrt((k + .5) / 46); if (q > bed.r) break; const x = bed.x + cos(a) * q, y = bed.y + sin(a) * q + 7, w = sin(t / 28 + k) * 2.5, near = max(0, 1 - hypot(x - duck.x, y - duck.y) / 26) * (x < duck.x ? -7 : 7), h = 17 + k % 5 * 2; c.strokeStyle = ["#4f9a4c", "#6db562", "#87c873"][k % 3]; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * .6, x + w + near, y - h); c.stroke(); if (k % 4 === 0) { c.strokeStyle = "#7a4a2a"; c.lineWidth = 5; c.beginPath(); c.moveTo(x + w + near, y - h); c.lineTo(x + w + near, y - h - 7); c.stroke(); } }
  c.globalAlpha = 1;
  if (bed.shy) for (let k = 0; k < bed.shy; k++) if (t % 260 > 24 + k * 30) at(bed.x + (k ? 17 : -13), bed.y + (k ? 9 : -7) + sin(t / 40 + k) * 1.5, k ? 2.6 : .5, .85, () => { duckling("sunny"); circ(8, -4, 1.7, "#ff9fae"); circ(8, 4, 1.7, "#ff9fae"); });      // peeping out
  for (const q of clouds) { const a = min(1, q.n / 90, (q.of - q.n) / 30); for (let i = 0; i < 11; i++) { const z = i * 2.4 + q.ph, d = q.r * .62 * Math.sqrt(i / 11); c.globalAlpha = a * .5; circ(q.x + cos(z) * d + sin(t / 70 + i) * 4, q.y + sin(z) * d + cos(t / 80 + i) * 4, q.r * .48, i % 2 ? "#7a5c3c" : "#8d6e4b"); } c.globalAlpha = 1; }
  if (fly) at(fly.x, fly.y, sin(t / 23 + fly.ph) * .5, fly.n < 120 && t % 20 < 8 ? .6 : 1, () => { const f = abs(sin(t * .9)) * 3; for (const k of [-1, 1]) { oval(3, k * 9, 3 + f * .3, 9, k * .25, "#e6fbffc4"); oval(-4, k * 8, 3 + f * .3, 8, -k * .3, "#e6fbffc4"); } oval(-6, 0, 13, 2.2, 0, "#17a0b8"); circ(7, 0, 4, "#0f7f96"); });
  for (const l of leaves) { oval(l.x, l.y, 6 * l.s, 3 * l.s, l.a, l.col); }
  if (pond.night) {
    if (dark.width !== cv.width >> 1) { dark.width = cv.width >> 1; dark.height = cv.height >> 1; } const d = dark.getContext("2d"), k = K * D / 2; d.setTransform(k, 0, 0, k, 0, 0); d.globalCompositeOperation = "source-over"; d.clearRect(0, 0, W, H); d.fillStyle = "#060d24e8"; d.fillRect(0, 0, W, H); d.globalCompositeOperation = "destination-out";
    const hole = (x, y, r, a) => { const g = d.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.55, `rgba(0,0,0,${a * .8})`); g.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2); };
    hole(duck.x, duck.y, (lv ? lv.light : 150) * lamp, 1); hole(bed.x, bed.y, 80, .4); if (nest) hole(nest.x, nest.y, 62, .8); for (const l of lost) hole(l.x, l.y, l.id === "moonbeam" ? 70 : 34, .55 + .2 * sin(t / 20 + l.ph)); if (fly) hole(fly.x, fly.y, 50, .8);
    c.drawImage(dark, 0, 0, W, H); for (const p of pikes) if (!p.wait) at(p.x, p.y, p.a, 1, () => { const e = p.lunge ? "#ff5b3a" : p.def ? pikeKind(p.def).eye : "#ffe14d"; circ(17, -4, 2.6, e); circ(17, 4, 2.6, e); });
  }
  for (const p of parts) { c.globalAlpha = p.l; if (p.heart) text("♥", p.x, p.y, 15, p.col); else circ(p.x, p.y, p.r * p.l, p.col); }
  for (const p of floats) { c.globalAlpha = min(1, p.l * 2); c.lineJoin = "round"; c.strokeStyle = "#0b3a4a88"; c.lineWidth = 4; const z = p.z * W / 400; c.font = `800 ${z}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; const w = c.measureText(p.s).width / 2 + 8, x = clamp(p.x, w, W - w); c.strokeText(p.s, x, p.y); text(p.s, x, p.y, z, p.col); }
  c.globalAlpha = 1; c.restore();
  if (mode === "play" || mode === "dying" || mode === "paused" || mode === "won") {
    const u = W / 400, W4 = 400, y = max(46, TOP / u + 34), under = duck.y < TOP + 92 * u; c.save(); c.scale(u, u);      // always laid out 400 wide, so the words stay one size in every pond
     hud = lerp(hud, under && mode === "play" ? .3 : 1, .15); c.globalAlpha = hud;      // the score floats on the water, and fades when Mum is under it
    if (lv) {
      const rows = goalRows(), z = goalSize(rows), n = rows.length, h = n > 1 ? 54 : 42; c.font = `800 ${z}px ${FONT}`; const w = max(...rows.map(q => c.measureText(q[0]).width)) + 34;
      c.beginPath(); c.roundRect(W4 / 2 - w / 2, y - h / 2, w, h, 21); c.fillStyle = "#0b2f3c8c"; c.fill(); rows.forEach(([s, done], i) => text(s, W4 / 2, y + (n > 1 ? i * 23 - 11 : 0), z, done ? "#ffe88a" : "#fff"));
    }
    else { text(String(score), W4 / 2, y, 46); const m = mult(), k = m >= MAXMULT ? 1 : (line.length % FAMILY) / FAMILY; at(W4 - 54, y, 0, 1, () => { c.lineWidth = 5; c.strokeStyle = "#ffffff44"; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.stroke(); c.strokeStyle = "#ffd84d"; c.beginPath(); c.arc(0, 0, 19, -PI / 2, -PI / 2 + TAU * k); c.stroke(); text("×" + m, 0, 1, 16); }); }
    at(44, y, -.5, 1.25, () => duckling("sunny")); c.textAlign = "left"; c.font = `800 20px ${FONT}`; c.fillText(String(line.length), 64, y + 1); c.globalAlpha = 1;
    if (say) { const a = min(1, say.n / 20, (say.of - say.n) / 10 + .1); c.globalAlpha = a; c.font = `700 15px ${FONT}`; const w = c.measureText(say.s).width + 32; c.beginPath(); c.roundRect(W4 / 2 - w / 2, y + 34, w, 34, 17); c.fillStyle = "#0b2f3cc4"; c.fill(); text(say.s, W4 / 2, y + 52, 15, "#fff", 700); c.globalAlpha = 1; }
    c.restore();
  }
}

// ------------------------------------------------------------------ screens
const show = id => { for (const s of ["home", "over", "album", "won", "ponds", "paused", "ready", "map", "log"]) $(s).hidden = s !== id; $("pause").hidden = !(id === null && mode === "play"); };
let look = 0;
function home(i = S.pond) {
  look = clamp(i, 0, 6); if (!duck || mode !== "demo" || pondNo !== look) start("demo", look); show("home"); drawHome();
}
const ponds = (i = look) => { home(i); show("ponds"); };
function drawLevels() {
  const n = nextLevel(); $("golevel").innerHTML = `Play<small>${levelName(n)}: ${goalText(n)}</small>`;
  $("tomap").innerHTML = `Levels<small>★ ${LEVELS.reduce((a, l) => a + nStars(l), 0)} of ${LEVELS.length * 3}</small>`;
}
// For tuning: hold the title for two seconds. Kept on this phone; it goes nowhere unless he shares it.
const logText = () => "Duck Loop: level, stars, finishes / tries\n" + LEVELS.filter(l => S.tries[l.id]).map(l => `${l.id}  ${"★".repeat(nStars(l)).padEnd(3, "·")}  ${S.wins[l.id] || 0} / ${S.tries[l.id]}`).join("\n") + `\nLongest chain home: ${S.chain}`;
function drawHome() {
  drawLevels();
  const p = PONDS[look], ok = open(look), d = PONDS[todaysPond()], done = S.last === dayKey(), alive = done || S.last === yesterday();
  $("pname").textContent = p.name; $("pabout").textContent = ok ? p.about : `Rescue ${p.need - S.saved} more duckling${p.need - S.saved === 1 ? "" : "s"} to open it.`; $("pbest").textContent = ok && S.best[look] ? "Best " + S.best[look] : "";
  $("dots").innerHTML = PONDS.map((_, k) => `<u class="${k === look ? "on" : ""}"></u>`).join(""); $("play").disabled = !ok; $("play").textContent = ok ? "Play" : "Locked";
  $("prev").style.visibility = look ? "" : "hidden"; $("next").style.visibility = look < 6 ? "" : "hidden";
  $("daily").innerHTML = `Today’s pond: ${d.name}<small>${[done ? "Best today " + S.dayBest : "New today", alive && S.streak ? S.streak + " day" + (S.streak > 1 ? "s" : "") + " running" : ""].filter(Boolean).join(" · ")}</small>`;
  $("how").textContent = HOW; $("toalbum").textContent = `Ducklings ${KINDS.filter(k => S.album[k.id]).length} / ${KINDS.length}`; $("mute").textContent = S.muted ? "🔇" : "🔊";
}
function finish() {
  mode = "over"; const lockedBefore = PONDS.findIndex((_, i) => !open(i)); S.saved += tally.got; const newKinds = tally.found.filter(id => !S.album[id]);
  if (tally.got) S.album.sunny = 1; for (const id of newKinds) S.album[id] = 1;
  let prev = isDaily ? (S.last === dayKey() ? S.dayBest : 0) : S.best[pondNo] || 0;
  if (isDaily) { if (S.last !== dayKey()) { S.streak = S.last === yesterday() ? S.streak + 1 : 1; S.last = dayKey(); S.dayBest = 0; } S.dayBest = max(S.dayBest, score); } else S.best[pondNo] = max(prev, score);
  save(); const top = score > prev && score > 0;
  $("why").textContent = isDaily ? "Today’s pond" : pond.name; $("pts").textContent = score; $("best").textContent = top ? (prev ? `New best! It was ${prev}` : "First score here") : prev - score <= 5 && prev ? `So close. Best ${prev}` : prev ? `Best ${prev}` : "";
  $("facts").innerHTML = `<div><b>${tally.got}</b>rescued</div><div><b>${tally.most}</b>biggest family</div><div><b>${tally.big}</b>best loop</div>`;
  const news = newKinds.map(id => `New duckling: ${kind(id).name}`), unl = PONDS.map((p, i) => i).filter(i => lockedBefore > 0 && i >= lockedBefore && open(i)); unl.forEach(i => news.push(`${PONDS[i].name} is open`)); if (isDaily && S.streak > 1) news.push(`${S.streak} days running`);
  $("news").innerHTML = news.map(n => `<div>${n}</div>`).join(""); if (unl.length) { S.pond = unl[unl.length - 1]; save(); }
  const nx = PONDS.findIndex((_, i) => !open(i)); $("bar").hidden = $("barnote").hidden = nx < 0; if (nx > 0) { const a = PONDS[nx - 1].need, b = PONDS[nx].need; $("bar").firstElementChild.style.width = (S.saved - a) / (b - a) * 100 + "%"; $("barnote").textContent = `${b - S.saved} more to open ${PONDS[nx].name}`; }
  overAt = performance.now(); if (top && prev) [0, 2, 4, 5].forEach((n, i) => { const m = mode; mode = "play"; chime(n, i * .09); mode = m; }); show("over");
  makeCard({ pond: pondNo, head: brag({ found: newKinds[0] && kind(newKinds[0]).name, days: isDaily && S.streak, best: top && prev }), sub: isDaily ? `Today’s pond: ${pond.name}` : pond.name, stars: null, points: score, ids: tally.fam.slice(0, 20) });
}
let overAt = 0;
function won() {
  const l = lv, was = stars(l), wasDone = chapterDone(l.pond), wasOpen = PONDS.map((_, i) => open(i)), secs = floor(t / 60), now = 1 | (tally.chain >= l.star ? 2 : 0) | ((l.time ? secs <= l.time : !tally.gone) ? 4 : 0); mode = "over";
  S.stars[l.id] = was | now; S.wins[l.id] = (S.wins[l.id] || 0) + 1; const longest = tally.chain > S.chain && tally.chain > 1; S.chain = max(S.chain, tally.chain); S.seen = true; save();
  const have = S.stars[l.id]; $("wname").textContent = levelName(l); $("wstars").innerHTML = [1, 2, 4].map((b, i) => `<u class="${have & b ? "on" : ""}${now & ~was & b ? " new" : ""}" style="--i:${i}">★</u>`).join(""); $("wstars").setAttribute("aria-label", `${nStars(l)} of 3 stars`);
  $("wscore").textContent = `${score} point${score === 1 ? "" : "s"}${longest ? ` · longest chain yet: ${tally.chain}` : ""}`;
  $("wmiss").textContent = !(have & 2) ? `For another star, bring ${l.star} home in one trip.` : !(have & 4) && !l.time ? `For the last star, lose no ducklings. This time ${tally.gone} got away.` : !(have & 4) ? `For the last star, finish in ${l.time} seconds. That took ${secs}.` : "All three stars!";
  const news = []; if (chapterDone(l.pond) && !wasDone) news.push(`${PONDS[l.pond].name} finished!`); PONDS.forEach((p, i) => { if (open(i) && !wasOpen[i]) news.push(`${p.name} is open in Endless`); }); $("wnews").innerHTML = news.map(n => `<div>${n}</div>`).join("");
  const nx = LEVELS[LEVELS.indexOf(l) + 1]; $("wnext").hidden = !nx; $("wmore").hidden = !!nx; overAt = performance.now(); show("won");
  const fin = chapterDone(l.pond) && !wasDone; makeCard({ pond: l.pond, head: brag({ last: fin && PONDS[l.pond].name, all: have === 7 && was !== 7, longest: longest && tally.chain, killer: tally.killers, done: 1 }), sub: levelName(l), stars: nStars(l), points: score, ids: tally.fam.slice(0, 20) });
}
function playLevel(l, why = "") { wake_audio(); letGo(); S.tries[l.id] = (S.tries[l.id] || 0) + 1; save(); start("play", l.pond, false, l);
  // the goal first, in the middle, with the pond standing still until she is sent off
  mode = "ready"; overAt = performance.now(); $("rname").textContent = levelName(l); $("rgoal").innerHTML = goalParts(l.goal).map(q => `<b>${q[0]}</b>`).join("<i>and</i>"); $("rwhy").textContent = why; $("rwhy").hidden = !why; $("rhint").textContent = l.hint || HOW; showPikes(l); show("ready");
}
function showPikes(l) {                               // who is in the water, with a picture of each
  $("rpikes").innerHTML = ""; for (const k of new Set((l.pikes || []).map(d => d.k || "green"))) {
    const v = document.createElement("canvas"), d = document.createElement("div"), was = c; v.width = 210; v.height = 120; const x = v.getContext("2d"), z = 2.5 / (PIKES[k].big ? 1.25 : 1); x.setTransform(z, 0, 0, z, 112, 60);
    g2 = c = x; const keep = t; t = 0; drawPike({ x: 0, y: 0, a: 0, wait: 0, cool: 0, def: { k } }); t = keep; g2 = c = was;
    const s = document.createElement("span"); s.innerHTML = `<b>${PIKES[k].name}</b> ${PIKES[k].does}`; d.append(v, s); $("rpikes").append(d);
  }
}
function setOff() { if (mode !== "ready" || tooSoon()) return; wake_audio(); letGo(); mode = "play"; last = performance.now(); show(null); }
function album() {
  show("album"); const n = KINDS.filter(k => S.album[k.id]).length; $("acount").textContent = n === KINDS.length ? "You have found them all." : `${n} of ${KINDS.length} found. The rare ones glow.`; $("grid").innerHTML = "";
  for (const k of KINDS) { const has = S.album[k.id], d = document.createElement("div"), v = document.createElement("canvas"); if (!has) d.className = "no"; v.width = v.height = 168; v.style.width = v.style.height = "56px"; g2 = v.getContext("2d"); g2.setTransform(3, 0, 0, 3, 0, 0); at(27, 30, -.55, 1.75, () => duckling(k.id)); g2 = c; const b = document.createElement("b"); b.textContent = has ? k.name : "?"; d.append(v, b, k.where); $("grid").append(d); }
}
function play(no, daily) { wake_audio(); letGo(); start("play", no, daily); show(null); }
const tooSoon = () => performance.now() - overAt < 350;
$("golevel").onclick = () => playLevel(nextLevel()); $("toponds").onclick = () => ponds(); $("pback").onclick = () => home(look); $("wnext").onclick = () => { if (!tooSoon()) playLevel(LEVELS[LEVELS.indexOf(lv) + 1]); }; $("wagain").onclick = () => { if (!tooSoon()) playLevel(lv); }; $("whome").onclick = $("tomap").onclick = () => map(); $("mback").onclick = $("lback").onclick = () => home(S.pond); $("quit").onclick = () => { mode = "over"; if (lv) map(); else home(S.pond); };
{ let hold; $("title").onpointerdown = () => { hold = setTimeout(() => { $("lognote").textContent = logText(); show("log"); }, 2000); }; for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => clearTimeout(hold)); }
$("lshare").onclick = async () => { try { if (navigator.share) await navigator.share({ text: logText() }); else { await navigator.clipboard.writeText(logText()); $("lshare").textContent = "Copied"; } } catch { } };
$("ready").onclick = setOff; $("pause").onclick = () => pause(); $("carry").onclick = () => carryOn(); $("restart").onclick = () => lv ? playLevel(lv) : play(pondNo, isDaily);
$("prev").onclick = () => ponds(look - 1); $("next").onclick = () => ponds(look + 1);
$("play").onclick = () => { S.pond = look; save(); play(look, false); }; $("daily").onclick = () => play(todaysPond(), true);
$("again").onclick = () => { if (performance.now() - overAt > 350) play(pondNo, isDaily); }; $("tohome").onclick = () => home(S.pond); $("toalbum").onclick = album; $("aback").onclick = () => home(look);
$("mute").onclick = () => { S.muted = !S.muted; save(); drawHome(); };
$("share").onclick = $("wshare").onclick = shareCard;

// ------------------------------------------------------------------ input, size, clock
// Each finger is followed by its own id, and its side is where it is now. Two on one side count as one.
const fingers = new Map(), keys = new Set();
let hands = 0, asked = 0, waited = 0, age = 99;       // bits: 1 left, 2 right. hands is what she obeys, asked is what the thumbs say now
function rawHands() { const r = cv.getBoundingClientRect(), mid = r.left + r.width / 2; let b = 0; for (const x of fingers.values()) b |= x < mid ? 1 : 2; if (keys.has("ArrowLeft")) b |= 1; if (keys.has("ArrowRight")) b |= 2; return b; }
function readHands() {                                // thumbs never land or lift together, so a change between one and two has to last
  const r = rawHands(); age++; if (r !== asked) { asked = r; waited = 0; } else waited++;
  const oneTwo = hands && r && (r === 3 || hands === 3), landing = r === 3 && age <= SETTLE;      // the second thumb of a pair just landing: obey at once
  if (r !== hands && (!oneTwo || landing || waited >= SETTLE)) { hands = r; age = 0; }
  [steer, gas] = hands === 3 ? [0, hidden() ? 0 : DRIFT] : [hands === 1 ? -1 : hands === 2 ? 1 : 0, 1];
}
const letGo = () => { fingers.clear(); keys.clear(); hands = asked = 0; age = 99; };
const carryOn = () => { wake_audio(); if (mode === "paused") { mode = "play"; last = performance.now(); show(null); } }, press = carryOn;
cv.addEventListener("pointerdown", e => { e.preventDefault(); if (e.isPrimary) fingers.clear(); press(); fingers.set(e.pointerId, e.clientX); });
cv.addEventListener("touchstart", e => e.preventDefault(), { passive: false });      // a thumb by the left edge must not mean "back" in Safari
addEventListener("pointermove", e => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e.clientX); });
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, e => { fingers.delete(e.pointerId); if (ac && ac.state !== "running") wake_audio(); });
addEventListener("keydown", e => {
  const arrow = e.code === "ArrowLeft" || e.code === "ArrowRight"; if (!arrow && e.code !== "Space" && e.code !== "Enter") return;
  if (mode === "play" || mode === "paused") { e.preventDefault(); if (!e.repeat) press(); if (arrow) keys.add(e.code); }
  else if (mode === "ready") { e.preventDefault(); if (!e.repeat) setOff(); }
  else if (!arrow && !e.repeat && document.activeElement === document.body) { e.preventDefault(); if (!$("over").hidden) $("again").click(); else if (!$("won").hidden) $($("wnext").hidden ? "wagain" : "wnext").click(); else if (!$("ponds").hidden) $("play").click(); else if (!$("home").hidden) $("golevel").click(); }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("contextmenu", e => e.preventDefault()); document.addEventListener("touchmove", e => { if (!e.target.closest("#album,#map,#log")) e.preventDefault(); }, { passive: false });
const pause = () => { if (mode === "play") { mode = "paused"; letGo(); show("paused"); } };
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); else if (mode === "demo" && !$("home").hidden) drawHome(); }); addEventListener("blur", pause);
function setWidth(w) { if (w !== W) { W = w; fit(); } }
function fit() {
  const st = $("stage"), pr = document.createElement("div"), inset = v => { pr.style.height = `var(${v})`; return pr.getBoundingClientRect().height; };
  pr.style.cssText = "position:absolute;visibility:hidden;width:1px"; st.append(pr); const sat = inset("--sat"), sab = inset("--sab"); pr.remove();
  // Use only the height the page is given. iOS 27 keeps the status bar as a band of its own above home-screen apps
  // (WebKit bugs 301994, 313800), and asking for the whole screen there pushes the bottom of the pond out of sight.
  const iw = innerWidth, ih = innerHeight, h0 = H; H = clamp(ih / iw * W, 1.6 * W, 2.3 * W); K = min(iw / W, ih / H); D = min(2.5, devicePixelRatio || 1); document.body.style.height = ih + "px";
  st.style.width = W * K + "px"; st.style.height = H * K + "px"; cv.width = Math.round(W * K * D); cv.height = Math.round(H * K * D); cv.style.width = W * K + "px"; cv.style.height = H * K + "px"; st.style.borderRadius = iw > W * K + 20 ? "26px" : 0;
  st.style.setProperty("--z", min(1, H * K / 620, W * K / 330)); TOP = sat / K; BOT = sab / K * .6; { const f = W * K / 400; $("pause").style.top = max(46, TOP * K / f + 34) * f - 22 + "px"; }      // level with the goal
  if (duck) { const s = H / h0; for (const o of [duck, ...trail, ...line, ...lost, ...pikes, ...pads, ...stones, ...homing, bed, ...(nest ? [nest] : [])]) o.y *= s; paintWater(); }
}
let last = performance.now(), acc = 0;
function frame(n) {
  let d = min(100, n - last); last = n; if (d > 14.5 && d < 19) d = 1000 / 60;      // a 60 Hz screen gets exactly one step a frame
  acc += d; while (acc >= 16.6) { tick(); acc -= 1000 / 60; } render(); requestAnimationFrame(frame);
}
fit(); addEventListener("resize", fit); home(open(S.pond) ? S.pond : 0); requestAnimationFrame(frame);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });

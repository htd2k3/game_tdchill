// Cờ cá ngựa: 4 người chơi, mỗi người 4 con ngựa, đưa hết về đích trước là thắng.
// Mỗi con ngựa có "tiến độ" p: -1 = ở chuồng, 0..50 = đang đi vòng ngoài,
// 51..55 = đang trên đường vào đích, 56 = đã về đích.
const NAMES = ["Đỏ", "Xanh lá", "Vàng", "Xanh dương"];
const COLORS = ["#d8432e", "#2e9b5a", "#f0b400", "#2a6fc2"];
const TINTS = ["#f6c9c2", "#c6e8d3", "#fbe7a6", "#c2d9f2"];
const FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const LAST_RING = 50;
const FINISH = 56;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]); // ô xuất phát và ô ngôi sao

/* ---------- Bàn cờ (lưới 15x15) ---------- */

// 52 ô vòng ngoài theo chiều kim đồng hồ, bắt đầu từ ô xuất phát của Đỏ.
const RING = [];
const add = (x, y) => RING.push([x, y]);
for (let x = 1; x <= 5; x++) add(x, 6);
for (let y = 5; y >= 0; y--) add(6, y);
add(7, 0); add(8, 0);
for (let y = 1; y <= 5; y++) add(8, y);
for (let x = 9; x <= 14; x++) add(x, 6);
add(14, 7); add(14, 8);
for (let x = 13; x >= 9; x--) add(x, 8);
for (let y = 9; y <= 14; y++) add(8, y);
add(7, 14); add(6, 14);
for (let y = 13; y >= 9; y--) add(6, y);
for (let x = 5; x >= 0; x--) add(x, 8);
add(0, 7); add(0, 6);

// 5 ô trên đường vào đích của từng người
const LANES = [
  [1, 2, 3, 4, 5].map((x) => [x, 7]),
  [1, 2, 3, 4, 5].map((y) => [7, y]),
  [13, 12, 11, 10, 9].map((x) => [x, 7]),
  [13, 12, 11, 10, 9].map((y) => [7, y]),
];
const GOAL = [[6.5, 7.5], [7.5, 6.5], [8.5, 7.5], [7.5, 8.5]];
const STABLE_ORIGIN = [[0, 0], [9, 0], [9, 9], [0, 9]];
const SLOT = [[1.5, 1.5], [4.5, 1.5], [1.5, 4.5], [4.5, 4.5]];

const $ = (id) => document.getElementById(id);
const svg = $("board");
const dieEl = $("die");
const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}

/* ---------- Trạng thái ---------- */

let bots = [false, true, true, true]; // ai là máy
let pawns, turn, roll, moves, sixes, phase, gameId, pawnEls;
// phase: "roll" (chờ tung) | "rolling" | "move" (chờ chọn ngựa) | "busy" | "over"

function later(fn, ms) {
  const id = gameId;
  setTimeout(() => { if (id === gameId) fn(); }, ms);
}

function setBots(n) {
  bots = [false, false, false, false];
  for (let i = 4 - n; i < 4; i++) bots[i] = true;
  document.querySelectorAll(".modes button").forEach((b) => {
    b.setAttribute("aria-pressed", String(Number(b.dataset.bots) === n));
  });
  newGame();
}

function newGame() {
  gameId = (gameId || 0) + 1;
  pawns = Array.from({ length: 4 }, () => Array(4).fill(-1));
  turn = 0;
  roll = 0;
  moves = [];
  sixes = 0;
  $("overlay").hidden = true;
  dieEl.textContent = "🎲";
  updatePawns();
  startTurn();
}

/* ---------- Luật chơi ---------- */

const ringIdx = (pl, p) => (13 * pl + p) % 52;

function legalMoves(pl, r) {
  const out = [];
  pawns[pl].forEach((p, k) => {
    if (p === FINISH) return;
    if (p === -1) { if (r === 6) out.push(k); }
    else if (p + r <= FINISH) out.push(k);
  });
  return out;
}

// Đá ngựa đối thủ đang đứng ở ô vòng ngoài (trừ ô an toàn). Trả về số ngựa bị đá.
function captureAt(pl, np) {
  const idx = ringIdx(pl, np);
  if (SAFE.has(idx)) return 0;
  let n = 0;
  for (let q = 0; q < 4; q++) {
    if (q === pl) continue;
    pawns[q].forEach((pq, k) => {
      if (pq >= 0 && pq <= LAST_RING && ringIdx(q, pq) === idx) {
        pawns[q][k] = -1;
        n++;
      }
    });
  }
  return n;
}

function startTurn() {
  phase = "roll";
  moves = [];
  refreshUI();
  if (bots[turn]) {
    say(`${NAMES[turn]} (máy) đang tung xúc xắc...`);
    later(rollDice, 800);
  } else {
    say(`Đến lượt ${NAMES[turn]}. Bấm Tung xúc xắc.`);
  }
}

function rollDice() {
  if (phase !== "roll") return;
  phase = "rolling";
  refreshUI();
  let n = 0;
  (function spin() {
    if (n++ < 8) {
      dieEl.textContent = FACES[Math.floor(Math.random() * 6)];
      later(spin, 70);
    } else {
      roll = 1 + Math.floor(Math.random() * 6);
      dieEl.textContent = FACES[roll - 1];
      afterRoll();
    }
  })();
}

function afterRoll() {
  sixes = roll === 6 ? sixes + 1 : 0;
  if (sixes >= 3) {
    say(`${NAMES[turn]} tung 6 ba lần liên tiếp nên mất lượt.`);
    later(() => endTurn(false), 1200);
    return;
  }
  moves = legalMoves(turn, roll);
  if (!moves.length) {
    say(`${NAMES[turn]} tung ${roll}, không đi được con nào.`);
    later(() => endTurn(false), 1100);
    return;
  }
  if (bots[turn]) {
    phase = "busy";
    later(() => doMove(chooseBot()), 800);
  } else if (moves.length === 1) {
    phase = "busy";
    say(`${NAMES[turn]} tung ${roll}, chỉ có một nước đi.`);
    later(() => doMove(moves[0]), 600);
  } else {
    phase = "move";
    say(`${NAMES[turn]} tung ${roll}. Bấm vào con ngựa muốn đi.`);
  }
  refreshUI();
}

function doMove(k) {
  phase = "busy";
  const pl = turn;
  const p = pawns[pl][k];
  const np = p === -1 ? 0 : p + roll;
  pawns[pl][k] = np;
  const captured = np <= LAST_RING ? captureAt(pl, np) : 0;
  const home = np === FINISH;

  let text = p === -1 ? `${NAMES[pl]} đưa một con ngựa ra khỏi chuồng.` : `${NAMES[pl]} đi ${roll} bước.`;
  if (captured) text += ` Đá bay ${captured} con ngựa đối thủ!`;
  if (home) text += " Một con ngựa về đích!";
  say(text);
  moves = [];
  refreshUI();

  if (pawns[pl].every((x) => x === FINISH)) return win(pl);

  const extra = roll === 6 || captured > 0 || home;
  later(() => endTurn(extra), 800);
}

function endTurn(extra) {
  if (!extra) {
    turn = (turn + 1) % 4;
    sixes = 0;
  } else {
    say(`${NAMES[turn]} được tung tiếp!`);
  }
  startTurn();
}

function win(pl) {
  phase = "over";
  refreshUI();
  $("overlayText").textContent = `${NAMES[pl]} thắng rồi! 🏆`;
  $("overlay").hidden = false;
}

/* ---------- Máy chọn nước đi ---------- */

// Có ngựa đối thủ nào ở sau ô idx trong vòng 6 bước (tức là có thể đá mình) không?
function threatened(pl, idx) {
  for (let q = 0; q < 4; q++) {
    if (q === pl) continue;
    for (const pq of pawns[q]) {
      if (pq < 0 || pq > LAST_RING) continue;
      const d = (idx - ringIdx(q, pq) + 52) % 52;
      if (d >= 1 && d <= 6) return true;
    }
  }
  return false;
}

function opponentAt(pl, idx) {
  let n = 0;
  for (let q = 0; q < 4; q++) {
    if (q === pl) continue;
    for (const pq of pawns[q]) {
      if (pq >= 0 && pq <= LAST_RING && ringIdx(q, pq) === idx) n += 1 + pq / 50;
    }
  }
  return n;
}

function scoreMove(pl, k) {
  const p = pawns[pl][k];
  const np = p === -1 ? 0 : p + roll;
  let s = np * 0.5 + Math.random() * 5;

  if (np === FINISH) s += 100;
  if (p === -1) s += 60;
  if (np <= LAST_RING) {
    const idx = ringIdx(pl, np);
    if (SAFE.has(idx)) s += 20;
    else {
      const prey = opponentAt(pl, idx);
      if (prey) s += 80 + prey * 10;
      else if (threatened(pl, idx)) s -= 25;
    }
  } else if (np < FINISH) {
    s += 25; // đã vào đường về đích, an toàn
  }
  // đang bị đe dọa thì ưu tiên chạy
  if (p >= 0 && p <= LAST_RING) {
    const idx = ringIdx(pl, p);
    if (!SAFE.has(idx) && threatened(pl, idx)) s += 30;
  }
  return s;
}

function chooseBot() {
  let best = moves[0];
  let bestScore = -Infinity;
  for (const k of moves) {
    const s = scoreMove(turn, k);
    if (s > bestScore) { bestScore = s; best = k; }
  }
  return best;
}

/* ---------- Dựng bàn cờ ---------- */

function buildBoard() {
  svg.innerHTML = "";
  svgEl("rect", { x: 0, y: 0, width: 15, height: 15, fill: "#f7f1de" }, svg);

  // chuồng bốn góc
  for (let pl = 0; pl < 4; pl++) {
    const [ox, oy] = STABLE_ORIGIN[pl];
    svgEl("rect", { x: ox + 0.15, y: oy + 0.15, width: 5.7, height: 5.7, rx: 0.5, fill: TINTS[pl], stroke: COLORS[pl], "stroke-width": 0.08 }, svg);
    SLOT.forEach(([sx, sy]) => {
      svgEl("circle", { cx: ox + sx, cy: oy + sy, r: 0.55, fill: "#fffdf5", stroke: COLORS[pl], "stroke-width": 0.06 }, svg);
    });
  }

  // đường đi vòng ngoài
  RING.forEach(([x, y], i) => {
    const startOf = [0, 13, 26, 39].indexOf(i);
    svgEl("rect", {
      x, y, width: 1, height: 1,
      fill: startOf >= 0 ? COLORS[startOf] : "#fffdf5",
      stroke: "#c9bf9f", "stroke-width": 0.05,
    }, svg);
    if (SAFE.has(i) && startOf < 0) {
      const t = svgEl("text", { x: x + 0.5, y: y + 0.5, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 0.7, fill: "#b9a77a" }, svg);
      t.textContent = "★";
    }
  });

  // đường vào đích
  LANES.forEach((lane, pl) => {
    lane.forEach(([x, y]) => {
      svgEl("rect", { x, y, width: 1, height: 1, fill: TINTS[pl], stroke: COLORS[pl], "stroke-width": 0.05 }, svg);
    });
  });

  // tam giác đích ở giữa
  [
    "6,6 6,9 7.5,7.5",
    "6,6 9,6 7.5,7.5",
    "9,6 9,9 7.5,7.5",
    "6,9 9,9 7.5,7.5",
  ].forEach((points, pl) => {
    svgEl("polygon", { points, fill: COLORS[pl], stroke: "#fffdf5", "stroke-width": 0.05 }, svg);
  });

  // 16 con ngựa
  pawnEls = [];
  for (let pl = 0; pl < 4; pl++) {
    pawnEls.push([]);
    for (let k = 0; k < 4; k++) {
      const g = svgEl("g", { class: "pawn", role: "button", tabindex: "-1", "aria-label": `Ngựa ${NAMES[pl]} số ${k + 1}` }, svg);
      svgEl("circle", { class: "ring", r: 0.5 }, g);
      svgEl("circle", { r: 0.38, fill: COLORS[pl], stroke: "#fff", "stroke-width": 0.07 }, g);
      const t = svgEl("text", { "text-anchor": "middle", "dominant-baseline": "central", "font-size": 0.5 }, g);
      t.textContent = "🐴";
      g.addEventListener("click", () => onPawnClick(pl, k));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPawnClick(pl, k); }
      });
      pawnEls[pl].push(g);
    }
  }
}

function xyOf(pl, k) {
  const p = pawns[pl][k];
  if (p === -1) return [STABLE_ORIGIN[pl][0] + SLOT[k][0], STABLE_ORIGIN[pl][1] + SLOT[k][1]];
  if (p <= LAST_RING) {
    const [x, y] = RING[ringIdx(pl, p)];
    return [x + 0.5, y + 0.5];
  }
  if (p < FINISH) {
    const [x, y] = LANES[pl][p - 51];
    return [x + 0.5, y + 0.5];
  }
  return GOAL[pl];
}

function updatePawns() {
  const groups = new Map();
  for (let pl = 0; pl < 4; pl++) {
    for (let k = 0; k < 4; k++) {
      const xy = xyOf(pl, k);
      const key = xy.join(",");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ pl, k, xy });
    }
  }
  const OFFS = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]];
  for (const list of groups.values()) {
    list.forEach(({ pl, k, xy }, i) => {
      const [dx, dy] = list.length === 1 ? [0, 0] : OFFS[i % 4];
      const scale = list.length === 1 ? 1 : 0.62;
      pawnEls[pl][k].style.transform = `translate(${xy[0] + dx}px, ${xy[1] + dy}px) scale(${scale})`;
    });
  }
}

/* ---------- Giao diện ---------- */

function say(text) {
  $("msg").textContent = text;
}

function refreshUI() {
  updatePawns();

  const human = !bots[turn] && phase !== "over";
  $("turn").innerHTML =
    `<span class="dot" style="background:${COLORS[turn]}"></span>Lượt của <b>${NAMES[turn]}</b> (${bots[turn] ? "máy" : "người"})`;
  $("rollBtn").disabled = !(human && phase === "roll");

  $("players").innerHTML = NAMES.map((name, pl) => {
    const done = pawns[pl].filter((p) => p === FINISH).length;
    return `<div class="card${pl === turn && phase !== "over" ? " active" : ""}">` +
      `<span class="dot" style="background:${COLORS[pl]}"></span>` +
      `<span>${name} (${bots[pl] ? "máy" : "người"})</span>` +
      `<span class="count">${done}/4</span></div>`;
  }).join("");

  for (let pl = 0; pl < 4; pl++) {
    for (let k = 0; k < 4; k++) {
      const can = phase === "move" && !bots[turn] && pl === turn && moves.includes(k);
      pawnEls[pl][k].classList.toggle("movable", can);
      pawnEls[pl][k].setAttribute("tabindex", can ? "0" : "-1");
    }
  }
}

function onPawnClick(pl, k) {
  if (phase !== "move" || bots[turn] || pl !== turn || !moves.includes(k)) return;
  doMove(k);
}

/* ---------- Sự kiện ---------- */

$("rollBtn").addEventListener("click", rollDice);
$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);
document.querySelectorAll(".modes button").forEach((b) => {
  b.addEventListener("click", () => setBots(Number(b.dataset.bots)));
});

buildBoard();
setBots(1);
// Cờ caro: bàn 15x15, ai xếp được 5 quân liên tiếp (ngang, dọc, chéo) thì thắng.
const N = 15;
const WIN = 5;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

let board, turn, over, history, vsAi, cells;
let level = 1; // 0..4 tương ứng cấp 1..5

/* ---------- Dựng bàn cờ ---------- */

function buildBoard() {
  cells = [];
  boardEl.innerHTML = "";
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cell";
      btn.dataset.r = r;
      btn.dataset.c = c;
      btn.setAttribute("aria-label", `Hàng ${r + 1}, cột ${c + 1}`);
      boardEl.appendChild(btn);
      cells.push(btn);
    }
  }
}

function newGame() {
  board = Array.from({ length: N }, () => Array(N).fill(""));
  turn = "X";
  over = false;
  history = [];
  cells.forEach((b) => { b.textContent = ""; b.className = "cell"; });
  updateStatus();
}

function cellAt(r, c) {
  return cells[r * N + c];
}

function updateStatus(text) {
  $("status").textContent = text || (vsAi && turn === "O" ? "Máy đang nghĩ..." : `Lượt của ${turn}`);
  $("undoBtn").disabled = history.length === 0;
}

/* ---------- Luật chơi ---------- */

function inside(r, c) {
  return r >= 0 && c >= 0 && r < N && c < N;
}

// Trả về danh sách ô của đường thắng, hoặc null.
function checkWin(r, c) {
  const p = board[r][c];
  for (const [dr, dc] of DIRS) {
    const line = [[r, c]];
    for (const s of [1, -1]) {
      let rr = r + dr * s;
      let cc = c + dc * s;
      while (inside(rr, cc) && board[rr][cc] === p) {
        line.push([rr, cc]);
        rr += dr * s;
        cc += dc * s;
      }
    }
    if (line.length >= WIN) return line;
  }
  return null;
}

function place(r, c) {
  const p = turn;
  board[r][c] = p;
  history.push([r, c]);
  const el = cellAt(r, c);
  el.textContent = p;
  el.classList.add(p.toLowerCase());
  cells.forEach((b) => b.classList.remove("last"));
  el.classList.add("last");

  const line = checkWin(r, c);
  if (line) {
    over = true;
    line.forEach(([rr, cc]) => cellAt(rr, cc).classList.add("win"));
    updateStatus(`${p} thắng!`);
    return;
  }
  if (history.length === N * N) {
    over = true;
    updateStatus("Hòa!");
    return;
  }
  turn = p === "X" ? "O" : "X";
  updateStatus();
}

function onCellClick(r, c) {
  if (over || board[r][c]) return;
  if (vsAi && turn === "O") return; // đang đến lượt máy
  place(r, c);
  if (vsAi && !over) setTimeout(aiMove, 250);
}

function undo() {
  if (!history.length) return;
  if (vsAi && turn === "O" && !over) return; // máy đang nghĩ
  // Chơi với máy thì lùi cả nước của máy lẫn của mình.
  const steps = vsAi && history.length >= 2 && turn === "X" ? 2 : 1;
  for (let i = 0; i < steps && history.length; i++) {
    const [r, c] = history.pop();
    board[r][c] = "";
    cellAt(r, c).textContent = "";
    cellAt(r, c).className = "cell";
  }
  cells.forEach((b) => b.classList.remove("win", "last"));
  if (history.length) {
    const [lr, lc] = history[history.length - 1];
    cellAt(lr, lc).classList.add("last");
  }
  over = false;
  turn = history.length % 2 === 0 ? "X" : "O";
  updateStatus();
}

/* ---------- Máy đánh (chấm điểm từng ô) ---------- */

function lineScore(count, open) {
  if (count >= WIN) return 1000000;
  if (open === 0) return 0;
  const table = { 4: [0, 1000, 10000], 3: [0, 100, 1000], 2: [0, 10, 100], 1: [0, 1, 2] };
  return table[count][open];
}

function evaluate(r, c, p) {
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let open = 0;
    for (const s of [1, -1]) {
      let rr = r + dr * s;
      let cc = c + dc * s;
      while (inside(rr, cc) && board[rr][cc] === p) {
        count++;
        rr += dr * s;
        cc += dc * s;
      }
      if (inside(rr, cc) && board[rr][cc] === "") open++;
    }
    total += lineScore(Math.min(count, WIN), open);
  }
  return total;
}

function nearStone(r, c) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (inside(r + dr, c + dc) && board[r + dr][c + dc]) return true;
    }
  }
  return false;
}

// 5 cấp độ. atk: coi trọng tấn công, def: coi trọng chặn,
// noise: độ "ngẫu hứng" khi chấm điểm, blunder: xác suất đánh bừa một nước,
// look: có tính trước phản ứng của đối thủ hay không.
const LEVELS = [
  { name: "Dễ",       atk: 1.0, def: 0.2, noise: 1.5, blunder: 0.40, look: false },
  { name: "Vừa",      atk: 1.0, def: 0.6, noise: 0.8, blunder: 0.15, look: false },
  { name: "Khá",      atk: 1.1, def: 0.9, noise: 0.3, blunder: 0.03, look: false },
  { name: "Khó",      atk: 1.1, def: 1.0, noise: 0,   blunder: 0,    look: false },
  { name: "Siêu khó", atk: 1.1, def: 1.0, noise: 0,   blunder: 0,    look: true  },
];

function candidates() {
  const list = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!board[r][c] && nearStone(r, c)) list.push([r, c]);
    }
  }
  return list;
}

function heur(r, c, cfg) {
  return evaluate(r, c, "O") * cfg.atk + evaluate(r, c, "X") * cfg.def;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Cấp 1-4: chấm điểm từng ô rồi chọn ô cao nhất (có cộng thêm độ ngẫu nhiên).
function pickByScore(cand, cfg) {
  let best = -1;
  let picks = [];
  for (const [r, c] of cand) {
    const score = heur(r, c, cfg) * (1 + cfg.noise * Math.random());
    if (score > best) { best = score; picks = [[r, c]]; }
    else if (score === best) picks.push([r, c]);
  }
  return pickRandom(picks);
}

// Cấp 5: lấy vài ô điểm cao nhất, thử đánh vào đó rồi xem đối thủ đáp trả
// tốt nhất ra sao, chọn nước nào để đối thủ đáp trả yếu nhất.
function pickByLookahead(cand, cfg) {
  const scored = cand
    .map(([r, c]) => ({ r, c, s: heur(r, c, cfg) }))
    .sort((a, b) => b.s - a.s);
  if (scored[0].s >= 1000000) return [scored[0].r, scored[0].c]; // thắng ngay hoặc chặn thua ngay

  let bestVal = -Infinity;
  let picks = [];
  for (const { r, c, s } of scored.slice(0, 10)) {
    board[r][c] = "O";
    let oppBest = 0;
    for (const [rr, cc] of candidates()) {
      const v = evaluate(rr, cc, "X") + evaluate(rr, cc, "O") * 0.5;
      if (v > oppBest) oppBest = v;
    }
    board[r][c] = "";
    const val = s - oppBest * 0.9;
    if (val > bestVal) { bestVal = val; picks = [[r, c]]; }
    else if (val === bestVal) picks.push([r, c]);
  }
  return pickRandom(picks);
}

function aiMove() {
  if (over) return;
  const cfg = LEVELS[level];
  const cand = candidates();
  let move;
  if (!cand.length) move = [7, 7];
  else if (Math.random() < cfg.blunder) move = pickRandom(cand);
  else if (cfg.look) move = pickByLookahead(cand, cfg);
  else move = pickByScore(cand, cfg);
  place(move[0], move[1]);
}

/* ---------- Chế độ & sự kiện ---------- */

function setMode(ai) {
  vsAi = ai;
  $("levelWrap").hidden = !ai;
  $("modePvp").setAttribute("aria-pressed", String(!ai));
  $("modeAi").setAttribute("aria-pressed", String(ai));
  newGame();
}

boardEl.addEventListener("click", (e) => {
  const b = e.target.closest(".cell");
  if (b) onCellClick(Number(b.dataset.r), Number(b.dataset.c));
});
$("modePvp").addEventListener("click", () => setMode(false));
$("modeAi").addEventListener("click", () => setMode(true));
$("level").addEventListener("change", (e) => {
  level = Number(e.target.value);
  newGame();
});
$("undoBtn").addEventListener("click", undo);
$("newBtn").addEventListener("click", newGame);

buildBoard();
vsAi = false;
newGame();
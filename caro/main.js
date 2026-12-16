// Cờ caro: bàn 15x15, ai xếp được 5 quân liên tiếp (ngang, dọc, chéo) thì thắng.
const N = 15;
const WIN = 5;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

let board, turn, over, history, vsAi, cells;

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

function aiMove() {
  if (over) return;
  let best = -1;
  let picks = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c] || !nearStone(r, c)) continue;
      const score = evaluate(r, c, "O") * 1.1 + evaluate(r, c, "X");
      if (score > best) { best = score; picks = [[r, c]]; }
      else if (score === best) picks.push([r, c]);
    }
  }
  if (!picks.length) picks = [[7, 7]];
  const [r, c] = picks[Math.floor(Math.random() * picks.length)];
  place(r, c);
}

/* ---------- Chế độ & sự kiện ---------- */

function setMode(ai) {
  vsAi = ai;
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
$("undoBtn").addEventListener("click", undo);
$("newBtn").addEventListener("click", newGame);

buildBoard();
vsAi = false;
newGame();
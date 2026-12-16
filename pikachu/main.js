// Nối thú: nối hai con giống nhau bằng đường có tối đa 2 góc rẽ.
const ROWS = 8;
const COLS = 10;
const H = ROWS + 2; // thêm 1 vòng ô trống quanh bàn cờ để đường được đi vòng ngoài
const W = COLS + 2;
const GAME_SECONDS = 480;
const MATCH_DELAY = 280;

const ANIMALS = [
  "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯",
  "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🦉", "🦄",
]; // 20 loại x 4 con = 80 ô

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const pathEl = $("path");

let grid, selected, score, left, timeLeft, timerId;
let hintsLeft, shufflesLeft, busy, over;

/* ---------- Khởi tạo ---------- */

function randomize(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function newGame() {
  const tiles = randomize(ANIMALS.flatMap((a) => [a, a, a, a]));
  grid = Array.from({ length: H }, () => Array(W).fill(null));
  let i = 0;
  for (let r = 1; r <= ROWS; r++) {
    for (let c = 1; c <= COLS; c++) grid[r][c] = tiles[i++];
  }

  selected = null;
  score = 0;
  left = ROWS * COLS;
  timeLeft = GAME_SECONDS;
  hintsLeft = 3;
  shufflesLeft = 3;
  busy = false;
  over = false;

  $("overlay").hidden = true;
  setMsg("Chọn hai con giống nhau để nối.");
  render();
  updateStats();
  ensureMove();

  clearInterval(timerId);
  timerId = setInterval(tick, 1000);
}

/* ---------- Hiển thị ---------- */

function render() {
  boardEl.innerHTML = "";
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      if (grid[r][c]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile";
        btn.textContent = grid[r][c];
        btn.dataset.r = r;
        btn.dataset.c = c;
        if (selected && selected.r === r && selected.c === c) {
          btn.classList.add("selected");
        }
        cell.appendChild(btn);
      }
      boardEl.appendChild(cell);
    }
  }
}

function updateStats() {
  $("score").textContent = score;
  $("left").textContent = left;
  const m = Math.floor(timeLeft / 60);
  const s = String(timeLeft % 60).padStart(2, "0");
  $("time").textContent = `${m}:${s}`;
  $("hintBtn").textContent = `Gợi ý (${hintsLeft})`;
  $("shuffleBtn").textContent = `Xáo trộn (${shufflesLeft})`;
  $("hintBtn").disabled = hintsLeft === 0 || over;
  $("shuffleBtn").disabled = shufflesLeft === 0 || over;
}

function setMsg(text) {
  $("msg").textContent = text;
}

function drawPath(points) {
  const cw = boardEl.clientWidth / W;
  const ch = boardEl.clientHeight / H;
  pathEl.setAttribute("viewBox", `0 0 ${boardEl.clientWidth} ${boardEl.clientHeight}`);
  const pts = points.map(([r, c]) => `${(c + 0.5) * cw},${(r + 0.5) * ch}`).join(" ");
  pathEl.innerHTML = `<polyline points="${pts}"></polyline>`;
}

function clearPath() {
  pathEl.innerHTML = "";
}

/* ---------- Tìm đường nối ---------- */

// BFS theo số góc rẽ: đi thẳng theo từng hướng, tại mỗi ô trống có thể rẽ.
// Trả về danh sách điểm (góc rẽ + 2 đầu) hoặc null nếu không nối được.
function findPath(a, b) {
  const seen = new Map();
  const queue = [];
  for (let d = 0; d < 4; d++) {
    queue.push({ r: a.r, c: a.c, d, turns: 0, pts: [[a.r, a.c]] });
  }

  while (queue.length) {
    const s = queue.shift();
    let r = s.r;
    let c = s.c;
    while (true) {
      r += DIRS[s.d][0];
      c += DIRS[s.d][1];
      if (r < 0 || c < 0 || r >= H || c >= W) break;
      if (r === b.r && c === b.c) return [...s.pts, [r, c]];
      if (grid[r][c] !== null) break;
      if (s.turns < 2) {
        for (const nd of [(s.d + 1) % 4, (s.d + 3) % 4]) {
          const key = `${r},${c},${nd}`;
          if (seen.has(key) && seen.get(key) <= s.turns + 1) continue;
          seen.set(key, s.turns + 1);
          queue.push({
            r, c, d: nd, turns: s.turns + 1,
            pts: [...s.pts, [r, c]],
          });
        }
      }
    }
  }
  return null;
}

function findAnyPair() {
  const byType = new Map();
  for (let r = 1; r <= ROWS; r++) {
    for (let c = 1; c <= COLS; c++) {
      const t = grid[r][c];
      if (!t) continue;
      if (!byType.has(t)) byType.set(t, []);
      byType.get(t).push({ r, c });
    }
  }
  for (const list of byType.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (findPath(list[i], list[j])) return [list[i], list[j]];
      }
    }
  }
  return null;
}

/* ---------- Luật chơi ---------- */

function onTileClick(r, c) {
  if (busy || over) return;
  const pos = { r, c };

  if (!selected) {
    selected = pos;
    render();
    return;
  }
  if (selected.r === r && selected.c === c) {
    selected = null;
    render();
    return;
  }
  if (grid[selected.r][selected.c] !== grid[r][c]) {
    selected = pos;
    render();
    return;
  }

  const path = findPath(selected, pos);
  if (!path) {
    setMsg("Hai con này chưa nối được, thử con khác.");
    selected = pos;
    render();
    return;
  }
  match(selected, pos, path);
}

function match(a, b, path) {
  busy = true;
  setMsg("");
  drawPath(path);
  setTimeout(() => {
    grid[a.r][a.c] = null;
    grid[b.r][b.c] = null;
    selected = null;
    left -= 2;
    score += 10;
    clearPath();
    render();
    updateStats();
    busy = false;

    if (left === 0) return finish(true);
    ensureMove();
  }, MATCH_DELAY);
}

// Nếu hết nước đi thì tự xáo trộn (không tốn lượt xáo).
function ensureMove() {
  if (left > 0 && !findAnyPair()) {
    reshuffle();
    setMsg("Hết nước đi, bàn cờ đã được xáo lại.");
  }
}

function reshuffle() {
  const cells = [];
  for (let r = 1; r <= ROWS; r++) {
    for (let c = 1; c <= COLS; c++) {
      if (grid[r][c]) cells.push({ r, c });
    }
  }
  const types = cells.map(({ r, c }) => grid[r][c]);
  for (let attempt = 0; attempt < 100; attempt++) {
    randomize(types);
    cells.forEach(({ r, c }, i) => { grid[r][c] = types[i]; });
    if (findAnyPair()) break;
  }
  selected = null;
  render();
}

/* ---------- Nút chức năng, đồng hồ ---------- */

function useHint() {
  if (busy || over || hintsLeft === 0) return;
  const pair = findAnyPair();
  if (!pair) return;
  hintsLeft--;
  updateStats();
  pair.forEach(({ r, c }) => {
    const el = boardEl.querySelector(`.tile[data-r="${r}"][data-c="${c}"]`);
    if (el) el.classList.add("hint");
  });
  setTimeout(() => boardEl.querySelectorAll(".hint").forEach((e) => e.classList.remove("hint")), 1200);
}

function useShuffle() {
  if (busy || over || shufflesLeft === 0) return;
  shufflesLeft--;
  reshuffle();
  updateStats();
  setMsg("Đã xáo trộn.");
}

function tick() {
  if (over) return;
  timeLeft--;
  updateStats();
  if (timeLeft <= 0) finish(false);
}

function finish(won) {
  over = true;
  clearInterval(timerId);
  if (won) score += timeLeft; // thưởng điểm theo thời gian còn lại
  updateStats();
  $("overlayText").textContent = won
    ? `Thắng rồi! Tổng điểm: ${score}`
    : `Hết giờ! Điểm của mày: ${score}`;
  $("overlay").hidden = false;
}

/* ---------- Gắn sự kiện ---------- */

boardEl.addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (tile) onTileClick(Number(tile.dataset.r), Number(tile.dataset.c));
});
$("hintBtn").addEventListener("click", useHint);
$("shuffleBtn").addEventListener("click", useShuffle);
$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);

newGame();
// Xếp khối: khối rơi từ trên xuống, xếp kín một hàng ngang thì hàng đó biến mất.
// Bộ khối gồm hình 3, 4 và 5 ô; thua khi khối mới không còn chỗ xuất hiện.
const COLS = 10;
const ROWS = 18;
const CELL = 26;

const START_SPEED = 800; // ms mỗi bước rơi, số càng nhỏ càng nhanh
const SPEED_STEP = 70; // mỗi cấp nhanh thêm ngần này ms
const MIN_SPEED = 100;
const LINES_PER_LEVEL = 8;
const LINE_SCORES = [0, 100, 300, 500, 800];
const BEST_KEY = "xep-khoi-best";

// w: độ hay xuất hiện (số lớn thì hay ra hơn)
const PIECES = [
  { shape: [[1, 1, 1]], w: 2 },                         // thanh 3
  { shape: [[1, 0], [1, 1]], w: 2 },                    // góc 3
  { shape: [[1, 1], [1, 1]], w: 3 },                    // vuông
  { shape: [[1, 1, 1, 1]], w: 2 },                      // thanh 4
  { shape: [[0, 1, 0], [1, 1, 1]], w: 3 },              // chữ T
  { shape: [[1, 0], [1, 0], [1, 1]], w: 3 },            // chữ L
  { shape: [[0, 1, 1], [1, 1, 0]], w: 3 },              // chữ S
  { shape: [[1, 1], [1, 1], [1, 0]], w: 1 },            // chữ P (5 ô)
  { shape: [[1, 0, 1], [1, 1, 1]], w: 1 },              // chữ U (5 ô)
  { shape: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], w: 1 },   // dấu cộng (5 ô)
  { shape: [[1, 0, 0], [1, 1, 0], [0, 1, 1]], w: 1 },   // bậc thang (5 ô)
];

const PALETTE = [
  null, "#ff7b54", "#ffb26b", "#ffd56b", "#9bdeac", "#3ec7b5",
  "#59a5d8", "#8e7dbe", "#e56b9d", "#c4a484", "#7fb069", "#f28482",
];

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const nextCanvas = $("next");
const nctx = nextCanvas.getContext("2d");

let grid, cur, next, score, lines, level, best, state, timer;
// state: "ready" | "run" | "paused" | "over"

/* ---------- Khởi tạo ---------- */

function setupCanvas(cv, c, w, h) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr;
  cv.height = h * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch (e) {
    /* không lưu được thì bỏ qua */
  }
}

function randomPiece() {
  const total = PIECES.reduce((s, p) => s + p.w, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < PIECES.length; i++) {
    roll -= PIECES[i].w;
    if (roll < 0) {
      return { shape: PIECES[i].shape.map((r) => [...r]), color: i + 1 };
    }
  }
  return { shape: [[1]], color: 1 };
}

function newGame() {
  clearTimeout(timer);
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  score = 0;
  lines = 0;
  level = 1;
  state = "ready";
  next = randomPiece();
  spawn();
  $("pauseBtn").textContent = "Tạm dừng";
  showOverlay("Nhấn Bắt đầu hoặc phím cách", "Bắt đầu");
  draw();
}

function spawn() {
  cur = next;
  next = randomPiece();
  cur.x = Math.floor((COLS - cur.shape[0].length) / 2);
  cur.y = 0;
  if (collides(cur.shape, cur.x, cur.y)) gameOver();
}

/* ---------- Va chạm, xoay ---------- */

function collides(shape, x, y) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const gx = x + c;
      const gy = y + r;
      if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
      if (gy >= 0 && grid[gy][gx]) return true;
    }
  }
  return false;
}

// Xoay 90 độ theo chiều kim đồng hồ.
function rotateShape(shape) {
  const h = shape.length;
  const w = shape[0].length;
  const out = Array.from({ length: w }, () => Array(h).fill(0));
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) out[c][h - 1 - r] = shape[r][c];
  }
  return out;
}

/* ---------- Vòng lặp ---------- */

function speed() {
  return Math.max(MIN_SPEED, START_SPEED - (level - 1) * SPEED_STEP);
}

function start() {
  if (state !== "ready" && state !== "paused") return;
  state = "run";
  hideOverlay();
  $("pauseBtn").textContent = "Tạm dừng";
  clearTimeout(timer);
  timer = setTimeout(tick, speed());
}

function togglePause() {
  if (state === "run") {
    state = "paused";
    clearTimeout(timer);
    $("pauseBtn").textContent = "Tiếp tục";
    showOverlay("Đang tạm dừng", "Tiếp tục");
  } else if (state === "paused") {
    start();
  }
}

function tick() {
  if (state !== "run") return;
  stepDown();
  if (state === "run") timer = setTimeout(tick, speed());
}

function stepDown() {
  if (!collides(cur.shape, cur.x, cur.y + 1)) cur.y++;
  else lock();
  draw();
}

function lock() {
  for (let r = 0; r < cur.shape.length; r++) {
    for (let c = 0; c < cur.shape[r].length; c++) {
      if (cur.shape[r][c]) grid[cur.y + r][cur.x + c] = cur.color;
    }
  }
  clearLines();
  if (state === "run") spawn();
}

function clearLines() {
  let cleared = 0;
  let r = ROWS - 1;
  while (r >= 0) {
    if (grid[r].every(Boolean)) {
      grid.splice(r, 1);
      grid.unshift(Array(COLS).fill(0));
      cleared++;
    } else {
      r--;
    }
  }
  if (!cleared) return;
  score += LINE_SCORES[Math.min(cleared, LINE_SCORES.length - 1)] * level;
  lines += cleared;
  level = 1 + Math.floor(lines / LINES_PER_LEVEL);
}

function gameOver() {
  state = "over";
  clearTimeout(timer);
  if (score > best) {
    best = score;
    saveBest();
  }
  draw();
  showOverlay(`Hết chỗ rồi! Điểm của mày: ${score}`, "Chơi lại");
}

/* ---------- Điều khiển ---------- */

function move(dx) {
  if (state !== "run") return;
  if (!collides(cur.shape, cur.x + dx, cur.y)) {
    cur.x += dx;
    draw();
  }
}

function rotate() {
  if (state !== "run") return;
  const rot = rotateShape(cur.shape);
  // Xoay xong bị đè thì thử đẩy sang hai bên một hai ô.
  for (const k of [0, -1, 1, -2, 2]) {
    if (!collides(rot, cur.x + k, cur.y)) {
      cur.shape = rot;
      cur.x += k;
      draw();
      return;
    }
  }
}

function softDrop() {
  if (state !== "run") return;
  if (!collides(cur.shape, cur.x, cur.y + 1)) score += 1;
  stepDown();
}

function ghostY() {
  let y = cur.y;
  while (!collides(cur.shape, cur.x, y + 1)) y++;
  return y;
}

function hardDrop() {
  if (state !== "run") return;
  const y = ghostY();
  score += 2 * (y - cur.y);
  cur.y = y;
  lock();
  draw();
}

const ACTIONS = {
  left: () => move(-1),
  right: () => move(1),
  rotate,
  down: softDrop,
  drop: hardDrop,
};

const KEYS = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "rotate", ArrowDown: "down",
  a: "left", d: "right", w: "rotate", s: "down",
  A: "left", D: "right", W: "rotate", S: "down",
};

document.addEventListener("keydown", (e) => {
  if (KEYS[e.key]) {
    e.preventDefault();
    ACTIONS[KEYS[e.key]]();
  } else if (e.key === " ") {
    e.preventDefault();
    if (state === "ready") start();
    else if (state === "over") newGame();
    else hardDrop();
  } else if (e.key === "p" || e.key === "P") {
    togglePause();
  }
});

document.querySelectorAll(".pad button").forEach((b) => {
  b.addEventListener("click", () => ACTIONS[b.dataset.act]());
});

$("startBtn").addEventListener("click", () => {
  if (state === "over") newGame();
  else start();
});
$("pauseBtn").addEventListener("click", togglePause);
$("newBtn").addEventListener("click", newGame);

/* ---------- Hiển thị ---------- */

function showOverlay(text, btn) {
  $("overlayText").textContent = text;
  $("startBtn").textContent = btn;
  $("overlay").hidden = false;
}

function hideOverlay() {
  $("overlay").hidden = true;
}

function block(c, x, y, color, alpha) {
  c.globalAlpha = alpha;
  c.fillStyle = PALETTE[color];
  if (c.roundRect) {
    c.beginPath();
    c.roundRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, 5);
    c.fill();
  } else {
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
  }
  c.globalAlpha = 1;
}

function drawShape(c, shape, ox, oy, color, alpha) {
  for (let r = 0; r < shape.length; r++) {
    for (let col = 0; col < shape[r].length; col++) {
      if (shape[r][col]) block(c, ox + col, oy + r, color, alpha);
    }
  }
}

function draw() {
  // nền và đường kẻ ô mờ
  ctx.fillStyle = "#17283a";
  ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let x = 1; x < COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL + 0.5, 0);
    ctx.lineTo(x * CELL + 0.5, ROWS * CELL);
    ctx.stroke();
  }
  for (let y = 1; y < ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL + 0.5);
    ctx.lineTo(COLS * CELL, y * CELL + 0.5);
    ctx.stroke();
  }

  // gạch đã đóng
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c]) block(ctx, c, r, grid[r][c], 1);
    }
  }

  // bóng báo chỗ khối sẽ rơi xuống, rồi đến khối đang rơi
  if (state !== "over") {
    drawShape(ctx, cur.shape, cur.x, ghostY(), cur.color, 0.25);
    drawShape(ctx, cur.shape, cur.x, cur.y, cur.color, 1);
  }

  // khối tiếp theo, vẽ giữa ô nhỏ
  nctx.clearRect(0, 0, 4 * CELL, 4 * CELL);
  const ox = (4 - next.shape[0].length) / 2;
  const oy = (4 - next.shape.length) / 2;
  drawShape(nctx, next.shape, ox, oy, next.color, 1);

  $("score").textContent = score;
  $("lines").textContent = lines;
  $("level").textContent = level;
  $("best").textContent = best;
}

/* ---------- Chạy ---------- */

setupCanvas(canvas, ctx, COLS * CELL, ROWS * CELL);
setupCanvas(nextCanvas, nctx, 4 * CELL, 4 * CELL);
best = loadBest();
newGame();
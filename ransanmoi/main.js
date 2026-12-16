// Rắn săn mồi: ăn mồi để dài ra, đụng tường hoặc đụng thân mình là thua.
const N = 20; // bàn 20x20 ô
const CELL = 24;
const SIZE = N * CELL;
// Tốc độ tính bằng ms mỗi bước, số càng nhỏ rắn càng nhanh.
const START_SPEED = 240; // lúc bắt đầu chậm
const SPEED_STEP = 5; // mỗi lần ăn mồi nhanh thêm ngần này ms
const MIN_SPEED = 70; // nhanh nhất
const BEST_KEY = "ran-san-moi-best";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

let snake, dir, queue, food, score, best, speed, state, timer;
// state: "ready" | "run" | "paused" | "over"

/* ---------- Khởi tạo ---------- */

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = SIZE * dpr;
  canvas.height = SIZE * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

function newGame() {
  clearTimeout(timer);
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dir = DIRS.right;
  queue = [];
  score = 0;
  speed = START_SPEED;
  state = "ready";
  placeFood();
  updateStats();
  showOverlay("Nhấn Bắt đầu hoặc một phím mũi tên", "Bắt đầu");
  $("pauseBtn").textContent = "Tạm dừng";
  draw();
}

function placeFood() {
  const taken = new Set(snake.map((s) => `${s.x},${s.y}`));
  const free = [];
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

/* ---------- Vòng lặp ---------- */

function start() {
  if (state === "ready" || state === "paused") {
    state = "run";
    hideOverlay();
    $("pauseBtn").textContent = "Tạm dừng";
    clearTimeout(timer);
    timer = setTimeout(step, speed);
  }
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

function step() {
  if (state !== "run") return;
  if (queue.length) dir = queue.shift();

  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  const ate = food && head.x === food.x && head.y === food.y;

  // Đuôi sẽ dịch đi nên không tính là va chạm, trừ khi rắn vừa ăn và dài ra.
  const body = ate ? snake : snake.slice(0, -1);
  const hitWall = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N;
  const hitSelf = body.some((s) => s.x === head.x && s.y === head.y);
  if (hitWall || hitSelf) return gameOver(false);

  snake.unshift(head);
  if (ate) {
    score += 10;
    speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
    placeFood();
    updateStats();
    if (!food) {
      draw();
      return gameOver(true);
    }
  } else {
    snake.pop();
  }

  draw();
  timer = setTimeout(step, speed);
}

function gameOver(won) {
  state = "over";
  clearTimeout(timer);
  if (score > best) {
    best = score;
    saveBest();
  }
  updateStats();
  draw();
  showOverlay(won ? `Thắng rồi! Rắn kín cả bàn, ${score} điểm` : `Thua rồi! Điểm của mày: ${score}`, "Chơi lại");
}

/* ---------- Điều khiển ---------- */

function turn(name) {
  const d = DIRS[name];
  const last = queue.length ? queue[queue.length - 1] : dir;
  if (d.x === -last.x && d.y === -last.y) return; // không quay đầu 180 độ
  if (d.x === last.x && d.y === last.y) return;
  if (state === "over") return;
  if (queue.length < 2) queue.push(d);
  if (state === "ready") start();
}

const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  W: "up", S: "down", A: "left", D: "right",
};

document.addEventListener("keydown", (e) => {
  if (KEYS[e.key]) {
    e.preventDefault();
    turn(KEYS[e.key]);
  } else if (e.key === " ") {
    e.preventDefault();
    if (state === "ready") start();
    else if (state === "over") newGame();
    else togglePause();
  }
});

// Vuốt trên bàn chơi (điện thoại)
let touchStart = null;
canvas.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

canvas.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
  else turn(dy > 0 ? "down" : "up");
});

document.querySelectorAll(".dpad button").forEach((b) => {
  b.addEventListener("click", () => turn(b.dataset.dir));
});

$("startBtn").addEventListener("click", () => {
  if (state === "over") newGame();
  else start();
});
$("pauseBtn").addEventListener("click", togglePause);
$("newBtn").addEventListener("click", newGame);

/* ---------- Hiển thị ---------- */

function updateStats() {
  $("score").textContent = score;
  $("best").textContent = best;
}

function showOverlay(text, btn) {
  $("overlayText").textContent = text;
  $("startBtn").textContent = btn;
  $("overlay").hidden = false;
}

function hideOverlay() {
  $("overlay").hidden = true;
}

function rounded(x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

function draw() {
  // nền caro hai màu xanh nhạt
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      ctx.fillStyle = (x + y) % 2 ? "#cfe8c8" : "#c3e0bc";
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }

  // mồi
  if (food) {
    ctx.font = `${CELL * 0.8}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#000";
    ctx.fillText("🍎", food.x * CELL + CELL / 2, food.y * CELL + CELL / 2 + 1);
  }

  // thân rắn (vẽ từ đuôi lên đầu)
  for (let i = snake.length - 1; i >= 0; i--) {
    const s = snake[i];
    ctx.fillStyle = i === 0 ? "#1f6f43" : i % 2 ? "#2e8b57" : "#37a066";
    rounded(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2, 6);
  }

  // mắt
  const h = snake[0];
  const cx = h.x * CELL + CELL / 2;
  const cy = h.y * CELL + CELL / 2;
  const px = -dir.y * 5; // lệch sang hai bên so với hướng đi
  const py = dir.x * 5;
  ctx.fillStyle = "#fff";
  [[1, 1], [-1, -1]].forEach(([k]) => {
    ctx.beginPath();
    ctx.arc(cx + dir.x * 4 + px * k, cy + dir.y * 4 + py * k, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

/* ---------- Chạy ---------- */

setupCanvas();
best = loadBest();
newGame();
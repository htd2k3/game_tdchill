// Chim vượt tre: chạm để chim én vỗ cánh bay lên, lách qua khe giữa các cụm tre.
const W = 360;
const H = 540;
const GROUND = 70;
const GROUND_TOP = H - GROUND;

const BIRD_X = 96;
const R = 11; // bán kính va chạm (nhỏ hơn hình vẽ một chút cho dễ tính)
const GRAVITY = 0.42;
const FLAP = -7.2;
const MAX_FALL = 9.5;
const STALK_W = 58;
const MAX_GAP_SHIFT = 140; // hai khe liên tiếp không lệch nhau quá ngần này, cho công bằng
const RESTART_LOCK = 30; // số khung hình chờ trước khi bấm để chơi lại

const LEVELS = [
  // speed: số px tre trượt mỗi khung hình, càng nhỏ càng chậm
  { name: "Dễ", gap: 175, speed: 1.4, spacing: 210 },
  { name: "Vừa", gap: 155, speed: 1.7, spacing: 200 },
  { name: "Khó", gap: 138, speed: 2.0, spacing: 190 },
];

const TITLES = [
  [30, "Đại bàng"],
  [15, "Chim én"],
  [5, "Chim sẻ"],
  [0, "Chim non"],
];

const BEST_PREFIX = "chim-vuot-tre-best-";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");

let lv = 1;
let cfg = LEVELS[lv];
let bird, stalks, score, best, state, frames, overAt, groundX, farX, cloudX;
// state: "ready" | "run" | "paused" | "over"

/* ---------- Khởi tạo ---------- */

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function bestKey() {
  return BEST_PREFIX + lv;
}

function loadBest() {
  try {
    return Number(localStorage.getItem(bestKey())) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem(bestKey(), String(best));
  } catch (e) {
    /* không lưu được thì bỏ qua */
  }
}

function setLevel(i) {
  lv = i;
  cfg = LEVELS[lv];
  document.querySelectorAll(".levels button").forEach((b) => {
    b.setAttribute("aria-pressed", String(Number(b.dataset.level) === lv));
  });
  newGame();
}

function newGame() {
  bird = { y: H / 2 - 30, vy: 0 };
  stalks = [];
  score = 0;
  frames = 0;
  overAt = 0;
  groundX = 0;
  farX = 0;
  cloudX = 0;
  state = "ready";
  best = loadBest();
  $("overlay").hidden = true;
  $("pauseBtn").textContent = "Tạm dừng";
  updateStats();
}

function updateStats() {
  $("score").textContent = score;
  $("best").textContent = best;
}

/* ---------- Điều khiển ---------- */

function flap() {
  if (state === "ready") {
    state = "run";
    bird.vy = FLAP;
  } else if (state === "run") {
    bird.vy = FLAP;
  } else if (state === "paused") {
    resume();
  } else if (state === "over" && frames - overAt > RESTART_LOCK) {
    newGame();
  }
}

function pause() {
  if (state !== "run") return;
  state = "paused";
  $("pauseBtn").textContent = "Tiếp tục";
}

function resume() {
  if (state !== "paused") return;
  state = "run";
  $("pauseBtn").textContent = "Tạm dừng";
}

function togglePause() {
  if (state === "run") pause();
  else if (state === "paused") resume();
}

/* ---------- Cập nhật mỗi khung hình (60 lần/giây) ---------- */

function spawnStalk() {
  const margin = 60;
  const minY = margin;
  const maxY = GROUND_TOP - cfg.gap - margin;
  let lo = minY;
  let hi = maxY;
  const last = stalks[stalks.length - 1];
  if (last) {
    lo = Math.max(minY, last.gapY - MAX_GAP_SHIFT);
    hi = Math.min(maxY, last.gapY + MAX_GAP_SHIFT);
  }
  stalks.push({ x: W + 10, gapY: lo + Math.random() * (hi - lo), passed: false });
}

function gameOver() {
  state = "over";
  overAt = frames;
  bird.vy = -3;
  if (score > best) {
    best = score;
    saveBest();
  }
  updateStats();
  const title = TITLES.find(([min]) => score >= min)[1];
  $("overlayText").textContent = `Va phải tre rồi!\nĐiểm: ${score}\nDanh hiệu: ${title}`;
  $("overlay").hidden = false;
}

function update() {
  frames++;

  // nền và mặt đất trôi chậm dù đang ở trạng thái nào (trừ lúc tạm dừng, thua)
  if (state === "ready" || state === "run") {
    groundX = (groundX + cfg.speed) % 40;
    farX = (farX + cfg.speed * 0.25) % 360;
    cloudX = (cloudX + cfg.speed * 0.5) % 520;
  }

  if (state === "ready") {
    bird.y = H / 2 - 30 + Math.sin(frames * 0.08) * 6;
    return;
  }

  if (state === "over") {
    // chim rơi xuống đất rồi nằm yên
    if (bird.y + R < GROUND_TOP) {
      bird.vy = Math.min(bird.vy + GRAVITY, MAX_FALL);
      bird.y = Math.min(bird.y + bird.vy, GROUND_TOP - R);
    }
    return;
  }

  if (state !== "run") return;

  bird.vy = Math.min(bird.vy + GRAVITY, MAX_FALL);
  bird.y += bird.vy;
  if (bird.y < R) {
    bird.y = R;
    bird.vy = 0;
  }

  // tre trượt sang trái, sinh tre mới khi đủ khoảng cách
  const last = stalks[stalks.length - 1];
  if (!last || last.x < W - cfg.spacing) spawnStalk();
  for (const s of stalks) s.x -= cfg.speed;
  while (stalks.length && stalks[0].x + STALK_W < -10) stalks.shift();

  // va chạm
  if (bird.y + R >= GROUND_TOP) {
    bird.y = GROUND_TOP - R;
    return gameOver();
  }
  for (const s of stalks) {
    const overlapX = BIRD_X + R > s.x && BIRD_X - R < s.x + STALK_W;
    if (overlapX && (bird.y - R < s.gapY || bird.y + R > s.gapY + cfg.gap)) {
      return gameOver();
    }
    if (!s.passed && s.x + STALK_W < BIRD_X - R) {
      s.passed = true;
      score++;
      updateStats();
    }
  }
}

/* ---------- Vẽ ---------- */

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
  g.addColorStop(0, "#2f4b7c");
  g.addColorStop(0.55, "#e0817a");
  g.addColorStop(1, "#ffd1a1");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // mặt trời lặn
  ctx.fillStyle = "rgba(255, 233, 180, 0.9)";
  ctx.beginPath();
  ctx.arc(250, GROUND_TOP - 120, 34, 0, Math.PI * 2);
  ctx.fill();

  // mây trôi
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  [[60, 90, 34], [220, 150, 26], [400, 70, 30]].forEach(([x, y, s]) => {
    const cx = ((x - cloudX) % 520 + 520) % 520 - 80;
    ctx.beginPath();
    ctx.ellipse(cx, y, s * 1.6, s * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.8, y - 8, s, s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // dãy núi xa
  ctx.fillStyle = "rgba(60, 50, 90, 0.55)";
  for (let k = -1; k <= 1; k++) {
    const ox = k * 360 - farX;
    ctx.beginPath();
    ctx.moveTo(ox, GROUND_TOP);
    ctx.lineTo(ox + 0, GROUND_TOP - 70);
    ctx.lineTo(ox + 70, GROUND_TOP - 130);
    ctx.lineTo(ox + 140, GROUND_TOP - 80);
    ctx.lineTo(ox + 220, GROUND_TOP - 150);
    ctx.lineTo(ox + 300, GROUND_TOP - 90);
    ctx.lineTo(ox + 360, GROUND_TOP - 70);
    ctx.lineTo(ox + 360, GROUND_TOP);
    ctx.closePath();
    ctx.fill();
  }
}

function stalkPart(x, y, h, atTop) {
  if (h <= 0) return;
  ctx.fillStyle = "#6aa84f";
  ctx.fillRect(x, y, STALK_W, h);
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(x + 7, y, 7, h);
  ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
  ctx.fillRect(x + STALK_W - 12, y, 12, h);

  // các mắt tre, tính từ mép khe để không bị "bơi" khi tre trượt
  const edge = atTop ? y + h : y;
  ctx.fillStyle = "#4e8a3a";
  for (let k = 0; ; k++) {
    const pos = edge + (atTop ? -1 : 1) * (14 + k * 48);
    if (pos < y || pos > y + h) break;
    ctx.fillRect(x - 3, pos - 4, STALK_W + 6, 8);
  }

  // mũ tre ở mép khe
  ctx.fillStyle = "#58953f";
  ctx.fillRect(x - 5, atTop ? edge - 16 : edge, STALK_W + 10, 16);
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(x - 2, atTop ? edge - 14 : edge + 2, 8, 12);

  // một chiếc lá nhỏ gần mép khe
  const leafY = atTop ? edge - 34 : edge + 34;
  ctx.fillStyle = "#86c06a";
  ctx.beginPath();
  ctx.ellipse(x + STALK_W + 10, leafY, 14, 5, atTop ? 0.5 : -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStalks() {
  for (const s of stalks) {
    stalkPart(s.x, 0, s.gapY, true);
    const by = s.gapY + cfg.gap;
    stalkPart(s.x, by, GROUND_TOP - by, false);
  }
}

function drawGround() {
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(0, GROUND_TOP, W, GROUND);
  ctx.fillStyle = "#5e8c3a";
  ctx.fillRect(0, GROUND_TOP, W, 14);
  ctx.fillStyle = "#6fa045";
  for (let x = -groundX; x < W; x += 40) ctx.fillRect(x, GROUND_TOP, 20, 14);
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  for (let x = -groundX; x < W; x += 40) ctx.fillRect(x + 10, GROUND_TOP + 30, 18, 6);
}

function drawBird() {
  const flapping = state === "run" || state === "ready";
  const wing = flapping ? Math.sin(frames * 0.4) : 0.6;
  const tilt = state === "over" ? 1.1 : Math.max(-0.5, Math.min(1.0, bird.vy * 0.07));

  ctx.save();
  ctx.translate(BIRD_X, bird.y);
  ctx.rotate(tilt);

  // đuôi chẻ đôi
  ctx.fillStyle = "#1d3a5a";
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-30, -9);
  ctx.lineTo(-24, 0);
  ctx.lineTo(-30, 9);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();

  // thân
  ctx.fillStyle = "#27496d";
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // bụng và họng
  ctx.fillStyle = "#f4e4c1";
  ctx.beginPath();
  ctx.ellipse(1, 5, 11, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c8553d";
  ctx.beginPath();
  ctx.ellipse(9, 2, 5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // cánh vỗ
  ctx.save();
  ctx.translate(-3, -1);
  ctx.rotate(-0.3 + wing * 0.8);
  ctx.fillStyle = "#1d3a5a";
  ctx.beginPath();
  ctx.ellipse(-4, -6, 13, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // mắt và mỏ
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(8, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(9, -4, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2a33a";
  ctx.beginPath();
  ctx.moveTo(14, -2);
  ctx.lineTo(23, 1);
  ctx.lineTo(14, 3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function bigText(text, y, size) {
  ctx.font = `bold ${size}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(20, 34, 46, 0.7)";
  ctx.strokeText(text, W / 2, y);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, W / 2, y);
}

function draw() {
  drawBackground();
  drawStalks();
  drawGround();
  drawBird();

  if (state === "run" || state === "paused" || state === "over") bigText(String(score), 70, 52);
  if (state === "ready") {
    bigText("Chạm để bay", 150, 28);
    bigText(`Mức ${cfg.name}`, 190, 18);
  }
  if (state === "paused") {
    ctx.fillStyle = "rgba(20, 34, 46, 0.5)";
    ctx.fillRect(0, 0, W, H);
    bigText("Tạm dừng", H / 2 - 12, 34);
    bigText("Chạm để tiếp tục", H / 2 + 28, 18);
  }
}

/* ---------- Vòng lặp (bước cố định 60 lần/giây) ---------- */

const STEP = 1000 / 60;
let lastTs = 0;
let acc = 0;

function frame(ts) {
  if (!lastTs) lastTs = ts;
  acc += Math.min(ts - lastTs, 100);
  lastTs = ts;
  while (acc >= STEP) {
    update();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

/* ---------- Sự kiện ---------- */

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  flap();
});

document.addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    e.preventDefault();
    if (!e.repeat) flap();
  } else if (e.key === "p" || e.key === "P" || e.key === "Escape") {
    togglePause();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});

document.querySelectorAll(".levels button").forEach((b) => {
  b.addEventListener("click", () => setLevel(Number(b.dataset.level)));
});
$("pauseBtn").addEventListener("click", togglePause);
$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);

setupCanvas();
newGame();
requestAnimationFrame(frame);
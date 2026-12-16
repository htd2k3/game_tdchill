// Dò mìn: mở hết các ô an toàn mà không đụng phải mìn nào.
const LEVELS = [
  { name: "Dễ", rows: 9, cols: 9, mines: 10 },
  { name: "Vừa", rows: 12, cols: 12, mines: 24 },
  { name: "Khó", rows: 16, cols: 16, mines: 40 },
];

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

let lv = 0;
let rows, cols, total, mines;
let mine, open, flag, count, els;
let started, over, flags, opened, secs, timerId, flagMode, boomIdx;

/* ---------- Khởi tạo ---------- */

function neighbors(i) {
  const r = Math.floor(i / cols);
  const c = i % cols;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols) out.push(rr * cols + cc);
    }
  }
  return out;
}

function newGame() {
  const cfg = LEVELS[lv];
  rows = cfg.rows;
  cols = cfg.cols;
  mines = cfg.mines;
  total = rows * cols;

  mine = Array(total).fill(false);
  open = Array(total).fill(false);
  flag = Array(total).fill(false);
  count = Array(total).fill(0);
  started = false;
  over = false;
  flags = 0;
  opened = 0;
  secs = 0;
  boomIdx = -1;
  clearInterval(timerId);

  $("overlay").hidden = true;
  $("app").style.setProperty("--cols", cols);

  boardEl.innerHTML = "";
  els = [];
  for (let i = 0; i < total; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cell";
    btn.dataset.i = i;
    boardEl.appendChild(btn);
    els.push(btn);
  }
  draw();
  updateStats();
}

// Đặt mìn sau cú bấm đầu tiên để ô đầu và các ô quanh nó luôn an toàn.
function placeMines(first) {
  const banned = new Set([first, ...neighbors(first)]);
  const pool = [];
  for (let i = 0; i < total; i++) if (!banned.has(i)) pool.push(i);
  for (let k = 0; k < mines; k++) {
    const j = k + Math.floor(Math.random() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
    mine[pool[k]] = true;
  }
  for (let i = 0; i < total; i++) {
    count[i] = neighbors(i).filter((k) => mine[k]).length;
  }
}

function startTimer(first) {
  placeMines(first);
  started = true;
  timerId = setInterval(() => {
    secs++;
    $("time").textContent = secs;
  }, 1000);
}

/* ---------- Luật chơi ---------- */

function reveal(i) {
  if (over || open[i] || flag[i]) return;
  if (!started) startTimer(i);

  if (mine[i]) {
    open[i] = true;
    boomIdx = i;
    return lose();
  }

  // Mở loang bằng ngăn xếp: ô trống (0 mìn xung quanh) thì mở luôn các ô kề.
  const stack = [i];
  while (stack.length) {
    const j = stack.pop();
    if (open[j] || flag[j]) continue;
    open[j] = true;
    opened++;
    if (count[j] === 0) {
      for (const k of neighbors(j)) if (!open[k] && !flag[k]) stack.push(k);
    }
  }
  draw();
  checkWin();
}

// Bấm vào ô số đã đủ cờ xung quanh thì mở nốt các ô còn lại.
function chord(i) {
  if (over || !open[i] || count[i] === 0) return;
  const nb = neighbors(i);
  if (nb.filter((k) => flag[k]).length !== count[i]) return;
  for (const k of nb) {
    if (!open[k] && !flag[k]) reveal(k);
  }
}

function toggleFlag(i) {
  if (over || open[i]) return;
  flag[i] = !flag[i];
  flags += flag[i] ? 1 : -1;
  draw();
  updateStats();
}

function lose() {
  over = true;
  clearInterval(timerId);
  draw();
  showOverlay("BOOMMMM! Thua mất rồi.");
}

function checkWin() {
  if (opened !== total - mines) return;
  over = true;
  clearInterval(timerId);
  for (let i = 0; i < total; i++) if (mine[i]) flag[i] = true;
  flags = mines;
  draw();
  updateStats();

  const prev = loadBest(lv);
  const record = !prev || secs < prev;
  if (record) saveBest(lv, secs);
  updateStats();
  showOverlay(record ? `Thắng rồi! ${secs} giây, kỷ lục mới!` : `Thắng rồi! Mất ${secs} giây.`);
}

/* ---------- Kỷ lục ---------- */

function loadBest(level) {
  try {
    return Number(localStorage.getItem(`do-min-best-${level}`)) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(level, value) {
  try {
    localStorage.setItem(`do-min-best-${level}`, String(value));
  } catch (e) {
    /* không lưu được thì bỏ qua */
  }
}

/* ---------- Hiển thị ---------- */

function draw() {
  for (let i = 0; i < total; i++) {
    let cls = "cell";
    let txt = "";
    if (open[i]) {
      cls += " open";
      if (mine[i]) {
        txt = "💣";
        if (i === boomIdx) cls += " boom";
      } else if (count[i]) {
        txt = count[i];
        cls += " n" + count[i];
      }
    } else if (flag[i]) {
      txt = over && !mine[i] ? "❌" : "🚩";
    } else if (over && mine[i]) {
      cls += " open";
      txt = "💣";
    }
    els[i].className = cls;
    els[i].textContent = txt;
  }
}

function updateStats() {
  $("mines").textContent = mines - flags;
  $("time").textContent = secs;
  const best = loadBest(lv);
  $("best").textContent = best ? `${best}s` : "-";
}

function showOverlay(text) {
  $("overlayText").textContent = text;
  $("overlay").hidden = false;
  updateStats();
}

/* ---------- Sự kiện ---------- */

boardEl.addEventListener("click", (e) => {
  const b = e.target.closest(".cell");
  if (!b) return;
  const i = Number(b.dataset.i);
  if (flagMode) toggleFlag(i);
  else if (open[i]) chord(i);
  else reveal(i);
});

boardEl.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const b = e.target.closest(".cell");
  if (b) toggleFlag(Number(b.dataset.i));
});

boardEl.addEventListener("keydown", (e) => {
  if (e.key === "f" || e.key === "F") {
    const b = e.target.closest(".cell");
    if (b) toggleFlag(Number(b.dataset.i));
  }
});

document.querySelectorAll(".levels button").forEach((b) => {
  b.addEventListener("click", () => {
    lv = Number(b.dataset.level);
    document.querySelectorAll(".levels button").forEach((x) => {
      x.setAttribute("aria-pressed", String(x === b));
    });
    newGame();
  });
});

$("flagBtn").addEventListener("click", () => {
  flagMode = !flagMode;
  $("flagBtn").setAttribute("aria-pressed", String(flagMode));
  $("flagBtn").textContent = `🚩 Cắm cờ: ${flagMode ? "Bật" : "Tắt"}`;
});
$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);

flagMode = false;
newGame();
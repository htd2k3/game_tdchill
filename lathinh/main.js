// Lật hình: lật hai thẻ mỗi lượt, tìm hết các cặp hình giống nhau với ít lượt nhất.
const LEVELS = [
  { name: "Dễ", cols: 4, rows: 3, peek: 2000 },   // 6 cặp
  { name: "Vừa", cols: 4, rows: 4, peek: 3000 },  // 8 cặp
  { name: "Khó", cols: 6, rows: 4, peek: 4000 },  // 12 cặp
];

const THEMES = [
  { name: "Thú", set: ["🐶", "🐱", "🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐨", "🐰", "🐮", "🐷"] },
  { name: "Trái cây", set: ["🍎", "🍌", "🍇", "🍓", "🍉", "🍒", "🥝", "🍍", "🥕", "🌽", "🍄", "🌻"] },
  { name: "Phương tiện", set: ["🚗", "🚲", "✈️", "🚀", "⛵", "🚂", "🚁", "🛵", "🚜", "🚒", "🛶", "🚌"] },
];

const MISMATCH_DELAY = 800;

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

let lv = 0;
let th = 0;
let deck, cards, open, matched, moves, pairsFound, totalPairs;
let locked, started, over, secs, timerId, gameId;

/* ---------- Khởi tạo ---------- */

function shuffled(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function later(fn, ms) {
  const id = gameId;
  setTimeout(() => { if (id === gameId) fn(); }, ms);
}

function fmt(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function newGame() {
  gameId = (gameId || 0) + 1;
  clearInterval(timerId);

  const cfg = LEVELS[lv];
  totalPairs = (cfg.cols * cfg.rows) / 2;
  const faces = shuffled([...THEMES[th].set]).slice(0, totalPairs);
  deck = shuffled([...faces, ...faces]);

  open = [];
  matched = Array(deck.length).fill(false);
  moves = 0;
  pairsFound = 0;
  secs = 0;
  started = false;
  over = false;
  locked = true; // khóa trong lúc cho xem trước

  $("app").style.setProperty("--cols", cfg.cols);
  $("overlay").hidden = true;

  boardEl.innerHTML = "";
  cards = deck.map((face, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card";
    btn.dataset.i = i;

    const inner = document.createElement("span");
    inner.className = "inner";
    const back = document.createElement("span");
    back.className = "back";
    back.textContent = "?";
    const front = document.createElement("span");
    front.className = "front";
    front.textContent = face;
    inner.append(back, front);
    btn.appendChild(inner);

    boardEl.appendChild(btn);
    return btn;
  });

  updateStats();
  refresh();

  // Cho xem trước tất cả các thẻ, rồi úp lại.
  say("Nhớ vị trí các hình nhé!");
  cards.forEach((c) => c.classList.add("flipped"));
  later(() => {
    cards.forEach((c) => c.classList.remove("flipped"));
    locked = false;
    say("Bắt đầu! Lật hai thẻ để tìm cặp.");
    refresh();
  }, cfg.peek);
}

/* ---------- Luật chơi ---------- */

function flip(i) {
  if (locked || over || matched[i] || open.includes(i)) return;

  if (!started) {
    started = true;
    timerId = setInterval(() => {
      secs++;
      $("time").textContent = fmt(secs);
    }, 1000);
  }

  open.push(i);
  refresh();
  if (open.length < 2) return;

  moves++;
  const [a, b] = open;
  if (deck[a] === deck[b]) {
    matched[a] = matched[b] = true;
    pairsFound++;
    open = [];
    say(`Trúng rồi! ${deck[a]}`);
    updateStats();
    refresh();
    if (pairsFound === totalPairs) win();
  } else {
    locked = true;
    updateStats();
    say("Chưa trùng, thử lại nhé.");
    later(() => {
      open = [];
      locked = false;
      refresh();
    }, MISMATCH_DELAY);
  }
}

function win() {
  over = true;
  clearInterval(timerId);
  const prev = loadBest();
  const record = !prev || moves < prev;
  if (record) saveBest(moves);
  updateStats();
  $("overlayText").textContent = record
    ? `Xong rồi! ${moves} lượt, ${fmt(secs)}. Kỷ lục mới!`
    : `Xong rồi! ${moves} lượt, ${fmt(secs)}.`;
  $("overlay").hidden = false;
}

/* ---------- Kỷ lục (ít lượt nhất, tính riêng từng độ khó) ---------- */

function bestKey() {
  return `lat-hinh-best-${lv}`;
}

function loadBest() {
  try {
    return Number(localStorage.getItem(bestKey())) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(v) {
  try {
    localStorage.setItem(bestKey(), String(v));
  } catch (e) {
    /* không lưu được thì bỏ qua */
  }
}

/* ---------- Hiển thị ---------- */

function say(text) {
  $("msg").textContent = text;
}

function updateStats() {
  $("moves").textContent = moves;
  $("pairs").textContent = `${pairsFound}/${totalPairs}`;
  $("time").textContent = fmt(secs);
  const best = loadBest();
  $("best").textContent = best ? `${best} lượt` : "-";
}

function refresh() {
  cards.forEach((c, i) => {
    const isOpen = open.includes(i);
    c.classList.toggle("flipped", isOpen);
    c.classList.toggle("matched", matched[i]);
    const label = isOpen || matched[i] ? `Hình ${deck[i]}` : `Thẻ úp số ${i + 1}`;
    c.setAttribute("aria-label", label);
  });
}

/* ---------- Sự kiện ---------- */

boardEl.addEventListener("click", (e) => {
  const c = e.target.closest(".card");
  if (c) flip(Number(c.dataset.i));
});

document.querySelectorAll("[data-level]").forEach((b) => {
  b.addEventListener("click", () => {
    lv = Number(b.dataset.level);
    document.querySelectorAll("[data-level]").forEach((x) => {
      x.setAttribute("aria-pressed", String(x === b));
    });
    newGame();
  });
});

document.querySelectorAll("[data-theme]").forEach((b) => {
  b.addEventListener("click", () => {
    th = Number(b.dataset.theme);
    document.querySelectorAll("[data-theme]").forEach((x) => {
      x.setAttribute("aria-pressed", String(x === b));
    });
    newGame();
  });
});

$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);

newGame();
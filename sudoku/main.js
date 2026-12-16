// Sudoku: điền các số 1-9 sao cho mỗi hàng, mỗi cột và mỗi ô vuông 3x3 đều không trùng số.
const LEVELS = [
  { name: "Dễ", remove: 38 },   // bỏ bớt 38 ô, còn 43 ô gợi ý
  { name: "Vừa", remove: 46 },  // còn 35 ô gợi ý
  { name: "Khó", remove: 52 },  // còn khoảng 29 ô gợi ý
];
const MAX_HINTS = 3;

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

// PEERS[i] = các ô cùng hàng, cùng cột hoặc cùng ô 3x3 với ô i
const PEERS = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9);
  const c = i % 9;
  const br = r - (r % 3);
  const bc = c - (c % 3);
  const set = new Set();
  for (let k = 0; k < 9; k++) {
    set.add(r * 9 + k);
    set.add(k * 9 + c);
  }
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) set.add((br + dr) * 9 + bc + dc);
  }
  set.delete(i);
  return [...set];
});

let lv = 0;
let puzzle, solution, vals, notes, undoStack;
let selected, noteMode, hints, secs, timerId, over;
let els = [];

/* ---------- Tạo bảng ---------- */

function bitCount(n) {
  let c = 0;
  while (n) { n &= n - 1; c++; }
  return c;
}

function shuffled(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Đếm số nghiệm của bảng (dừng khi đạt limit). Chọn ô còn ít khả năng nhất để thử trước.
function countSolutions(start, limit, randomize) {
  const g = start.slice();
  const row = Array(9).fill(0);
  const col = Array(9).fill(0);
  const box = Array(9).fill(0);
  const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

  for (let i = 0; i < 81; i++) {
    if (!g[i]) continue;
    const bit = 1 << (g[i] - 1);
    row[Math.floor(i / 9)] |= bit;
    col[i % 9] |= bit;
    box[boxOf(i)] |= bit;
  }

  let count = 0;
  let first = null;

  function rec() {
    let best = -1;
    let bestMask = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = ~(row[Math.floor(i / 9)] | col[i % 9] | box[boxOf(i)]) & 0x1ff;
      const n = bitCount(mask);
      if (n < bestN) {
        best = i; bestMask = mask; bestN = n;
        if (n <= 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (!first) first = g.slice();
      return;
    }
    if (bestN === 0) return;

    const digits = [];
    for (let d = 1; d <= 9; d++) if (bestMask & (1 << (d - 1))) digits.push(d);
    if (randomize) shuffled(digits);

    const r = Math.floor(best / 9);
    const c = best % 9;
    const b = boxOf(best);
    for (const d of digits) {
      const bit = 1 << (d - 1);
      g[best] = d;
      row[r] |= bit; col[c] |= bit; box[b] |= bit;
      rec();
      g[best] = 0;
      row[r] &= ~bit; col[c] &= ~bit; box[b] &= ~bit;
      if (count >= limit) return;
    }
  }

  rec();
  return { count, first };
}

// Bỏ dần từng ô, ô nào bỏ mà bảng vẫn chỉ có đúng 1 nghiệm thì giữ trạng thái bỏ.
function makePuzzle(full, target) {
  const p = full.slice();
  let removed = 0;
  for (const i of shuffled([...Array(81).keys()])) {
    if (removed >= target) break;
    const v = p[i];
    p[i] = 0;
    if (countSolutions(p, 2, false).count === 1) removed++;
    else p[i] = v;
  }
  return p;
}

/* ---------- Khởi tạo ---------- */

function buildBoard() {
  boardEl.innerHTML = "";
  els = [];
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.i = i;
    btn.dataset.base = "cell" + (c % 3 === 2 && c < 8 ? " br" : "") + (r % 3 === 2 && r < 8 ? " bb" : "");
    btn.setAttribute("aria-label", `Hàng ${r + 1}, cột ${c + 1}`);
    boardEl.appendChild(btn);
    els.push(btn);
  }
}

function newGame() {
  clearInterval(timerId);
  solution = countSolutions(Array(81).fill(0), 1, true).first;
  puzzle = makePuzzle(solution, LEVELS[lv].remove);
  vals = puzzle.slice();
  notes = Array(81).fill(0);
  undoStack = [];
  selected = -1;
  noteMode = false;
  hints = MAX_HINTS;
  secs = 0;
  over = false;

  $("overlay").hidden = true;
  $("time").textContent = "0:00";
  updateBest();
  render();
  timerId = setInterval(() => {
    secs++;
    $("time").textContent = fmt(secs);
  }, 1000);
}

function fmt(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------- Kỷ lục ---------- */

function bestKey() {
  return `sudoku-best-${lv}`;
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

function updateBest() {
  const b = loadBest();
  $("best").textContent = b ? fmt(b) : "-";
}

/* ---------- Luật chơi ---------- */

function findConflicts() {
  const bad = new Set();
  for (let i = 0; i < 81; i++) {
    if (!vals[i]) continue;
    if (PEERS[i].some((j) => vals[j] === vals[i])) bad.add(i);
  }
  return bad;
}

function pushUndo(i) {
  undoStack.push({ i, v: vals[i], n: notes[i] });
  if (undoStack.length > 200) undoStack.shift();
}

function setValue(d) {
  if (over || selected < 0 || puzzle[selected]) return;
  const i = selected;

  if (noteMode) {
    if (vals[i]) return;
    pushUndo(i);
    notes[i] ^= 1 << (d - 1);
  } else {
    pushUndo(i);
    vals[i] = vals[i] === d ? 0 : d; // bấm lại đúng số đó thì xóa
    notes[i] = 0;
    if (vals[i]) {
      // đặt số rồi thì xóa số đó khỏi ghi chú của các ô cùng hàng, cột, ô vuông
      for (const j of PEERS[i]) notes[j] &= ~(1 << (d - 1));
    }
  }
  render();
  checkWin();
}

function erase() {
  if (over || selected < 0 || puzzle[selected]) return;
  if (!vals[selected] && !notes[selected]) return;
  pushUndo(selected);
  vals[selected] = 0;
  notes[selected] = 0;
  render();
}

function undo() {
  if (over || !undoStack.length) return;
  const { i, v, n } = undoStack.pop();
  vals[i] = v;
  notes[i] = n;
  selected = i;
  render();
}

function useHint() {
  if (over || hints <= 0) return;
  let i = selected;
  if (i < 0 || puzzle[i] || vals[i] === solution[i]) {
    i = vals.findIndex((v, k) => !puzzle[k] && v !== solution[k]);
  }
  if (i < 0) return;
  pushUndo(i);
  vals[i] = solution[i];
  notes[i] = 0;
  for (const j of PEERS[i]) notes[j] &= ~(1 << (solution[i] - 1));
  selected = i;
  hints--;
  render();
  checkWin();
}

function checkWin() {
  if (vals.some((v) => !v) || findConflicts().size) return;
  over = true;
  clearInterval(timerId);
  const prev = loadBest();
  const record = !prev || secs < prev;
  if (record) saveBest(secs);
  updateBest();
  render();
  $("overlayText").textContent = record
    ? `Giải xong! ${fmt(secs)}, kỷ lục mới!`
    : `Giải xong! Mất ${fmt(secs)}.`;
  $("overlay").hidden = false;
}

/* ---------- Hiển thị ---------- */

function notesHtml(mask) {
  let s = '<span class="notes">';
  for (let d = 1; d <= 9; d++) s += `<span>${mask & (1 << (d - 1)) ? d : ""}</span>`;
  return s + "</span>";
}

function render() {
  const sv = selected >= 0 ? vals[selected] : 0;
  const bad = findConflicts();
  const counts = Array(10).fill(0);
  vals.forEach((v) => { if (v) counts[v]++; });

  els.forEach((el, i) => {
    let cls = el.dataset.base;
    if (puzzle[i]) cls += " given";
    if (i === selected) cls += " sel";
    else if (selected >= 0 && PEERS[selected].includes(i)) cls += " peer";
    if (sv && vals[i] === sv && i !== selected) cls += " same";
    if (bad.has(i)) cls += " bad";
    el.className = cls;

    if (vals[i]) el.textContent = vals[i];
    else if (notes[i]) el.innerHTML = notesHtml(notes[i]);
    else el.textContent = "";
  });

  document.querySelectorAll("#numpad button").forEach((b) => {
    b.disabled = counts[Number(b.dataset.n)] >= 9;
  });
  $("hintBtn").textContent = `Gợi ý (${hints})`;
  $("hintBtn").disabled = hints <= 0 || over;
  $("noteBtn").textContent = `✏️ Ghi chú: ${noteMode ? "Bật" : "Tắt"}`;
  $("noteBtn").setAttribute("aria-pressed", String(noteMode));
}

/* ---------- Sự kiện ---------- */

boardEl.addEventListener("click", (e) => {
  const b = e.target.closest(".cell");
  if (!b || over) return;
  selected = Number(b.dataset.i);
  render();
});

document.querySelectorAll("#numpad button").forEach((b) => {
  b.addEventListener("click", () => setValue(Number(b.dataset.n)));
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey) {
    if (e.key === "z" || e.key === "Z") { e.preventDefault(); undo(); }
    return;
  }
  if (e.key >= "1" && e.key <= "9") {
    setValue(Number(e.key));
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    erase();
  } else if (e.key === "n" || e.key === "N") {
    noteMode = !noteMode;
    render();
  } else if (e.key.startsWith("Arrow") && !over) {
    e.preventDefault();
    const cur = selected < 0 ? 40 : selected;
    let r = Math.floor(cur / 9);
    let c = cur % 9;
    if (selected >= 0) {
      if (e.key === "ArrowUp") r = Math.max(0, r - 1);
      if (e.key === "ArrowDown") r = Math.min(8, r + 1);
      if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
      if (e.key === "ArrowRight") c = Math.min(8, c + 1);
    }
    selected = r * 9 + c;
    render();
    els[selected].focus();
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

$("noteBtn").addEventListener("click", () => { noteMode = !noteMode; render(); });
$("eraseBtn").addEventListener("click", erase);
$("undoBtn").addEventListener("click", undo);
$("hintBtn").addEventListener("click", useHint);
$("newBtn").addEventListener("click", newGame);
$("overlayBtn").addEventListener("click", newGame);

buildBoard();
newGame();
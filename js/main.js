// Thêm game mới: thêm một dòng vào mảng GAMES.
// href là đường dẫn tới trang chính của game đó.
const GAMES = [
  { title: "Nối thú", emoji: "🐼", href: "pikachu/index.html" },
  { title: "Cờ caro", emoji: "⭕", href: "caro/index.html" },
  { title: "Rắn săn mồi", emoji: "🐍", href: "ransanmoi/index.html" },
  { title: "Dò mìn", emoji: "💣", href: "domin/index.html" },
  { title: "Xếp khối", emoji: "🧩", href: "xepkhoi/index.html" },
  { title: "Sudoku", emoji: "🔟", href: "sudoku/index.html" },
  { title: "Cờ cá ngựa", emoji: "🐴", href: "cocangua/index.html" },
  { title: "Lật hình", emoji: "🃏", href: "lathinh/index.html" },
  { title: "Chim vượt tre", emoji: "🐦", href: "chimbay/index.html" },
];

const menu = document.getElementById("menu");
GAMES.forEach((game) => {
  const btn = document.createElement("a");
  btn.className = "btn";
  btn.href = game.href;

  const emoji = document.createElement("span");
  emoji.className = "emoji";
  emoji.textContent = game.emoji;
  emoji.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = game.title;

  btn.append(emoji, label);
  menu.appendChild(btn);
});
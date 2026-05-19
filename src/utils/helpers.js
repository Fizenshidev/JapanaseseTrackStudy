const DAY_MS = 24 * 60 * 60 * 1000;

export function formatDate(date) {
  const d = new Date(date);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function formatShortDate(date) {
  const d = new Date(date);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function toDateKey(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function daysBetween(start, end) {
  return Math.round((new Date(end) - new Date(start)) / DAY_MS);
}

export function getMonthDays(referenceDate = new Date()) {
  const date = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const days = [];
  const month = date.getMonth();
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}

export function randomQuote() {
  const quotes = [
    "Small daily progress leads to big results.",
    "A steady rhythm is the true way to mastery.",
    "Learn with calm focus, one step at a time.",
    "Consistency turns study into a habit.",
    "Today's kanji brings tomorrow's confidence.",
  ];
  return quotes[Math.floor(Math.random() * quotes.length)];
}

export function exportCsv(rows) {
  const headers = Object.keys(rows[0] || {});
  const csv = [headers.join(",")].concat(rows.map((row) => headers.map((key) => `"${String(row[key] ?? "").replace(/"/g, '""')}"`).join(",")));
  return csv.join("\r\n");
}

export function debounce(fn, delay = 180) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

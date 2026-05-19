import { addItem, addNote, deleteItem, deleteNote, getAllItems, getAllNotes, getSetting, setSetting, updateItem, updateNote } from "./utils/db.js";
import { daysBetween, exportCsv, formatDate, formatShortDate, getMonthDays, randomQuote, toDateKey } from "./utils/helpers.js";
import { grammarPoints } from "./data/grammar.js";
import { kanaSets, kanaCategories } from "./data/kana.js";

const DAILY_GOAL = 30;
const TOTAL_GOAL = 1700;

const elements = {
  motivationText: document.getElementById("motivationText"),
  progressPercent: document.getElementById("progressPercent"),
  progressSummary: document.getElementById("progressSummary"),
  dailyCount: document.getElementById("dailyCount"),
  dailyStatus: document.getElementById("dailyStatus"),
  currentStreak: document.getElementById("currentStreak"),
  longestStreak: document.getElementById("longestStreak"),
  totalLearned: document.getElementById("totalLearned"),
  remainingTarget: document.getElementById("remainingTarget"),
  averageDaily: document.getElementById("averageDaily"),
  estimatedFinish: document.getElementById("estimatedFinish"),
  statKanji: document.getElementById("statKanji"),
  statVocab: document.getElementById("statVocab"),
  statWeekly: document.getElementById("statWeekly"),
  statMonthly: document.getElementById("statMonthly"),
  statDays: document.getElementById("statDays"),
  statPace: document.getElementById("statPace"),
  itemForm: document.getElementById("itemForm"),
  itemType: document.getElementById("itemType"),
  itemText: document.getElementById("itemText"),
  itemMeaning: document.getElementById("itemMeaning"),
  itemFavorite: document.getElementById("itemFavorite"),
  itemDifficult: document.getElementById("itemDifficult"),
  itemList: document.getElementById("itemList"),
  searchBox: document.getElementById("searchBox"),
  filterStatus: document.getElementById("filterStatus"),
  filterTag: document.getElementById("filterTag"),
  calendarGrid: document.getElementById("calendarGrid"),
  noteForm: document.getElementById("noteForm"),
  noteContent: document.getElementById("noteContent"),
  noteReflection: document.getElementById("noteReflection"),
  noteList: document.getElementById("noteList"),
  grammarSearch: document.getElementById("grammarSearch"),
  grammarList: document.getElementById("grammarList"),
  // Kana quiz elements
  kanaScript: document.getElementById("kanaScript"),
  kanaCategory: document.getElementById("kanaCategory"),
  kanaCount: document.getElementById("kanaCount"),
  startKanaQuiz: document.getElementById("startKanaQuiz"),
  kanaQuizArea: document.getElementById("kanaQuizArea"),
  kanaScore: document.getElementById("kanaScore"),
  kanaProgress: document.getElementById("kanaProgress"),
  kanaPrompt: document.getElementById("kanaPrompt"),
  kanaAnswerForm: document.getElementById("kanaAnswerForm"),
  kanaAnswer: document.getElementById("kanaAnswer"),
  kanaFeedback: document.getElementById("kanaFeedback"),
  kanaNext: document.getElementById("kanaNext"),
  kanaEnd: document.getElementById("kanaEnd"),
  kanaReview: document.getElementById("kanaReview"),
  exportJson: document.getElementById("exportJson"),
  exportCsv: document.getElementById("exportCsv"),
  themeToggle: document.getElementById("themeToggle"),
  navButtons: document.querySelectorAll(".nav-btn"),
};

let items = [];
let notes = [];
let filteredItems = [];
let theme = "light";

const state = {
  selectedSection: "dashboard",
};

async function init() {
  items = await getAllItems();
  notes = await getAllNotes();
  theme = (await getSetting("theme"))?.value || "light";
  applyTheme(theme);
  bindEvents();
  render();
  registerServiceWorker();
}

function bindEvents() {
  elements.itemForm.addEventListener("submit", handleAddItem);
  elements.noteForm.addEventListener("submit", handleAddNote);
  elements.searchBox.addEventListener("input", debounce(renderItems, 180));
  elements.filterStatus.addEventListener("change", renderItems);
  elements.filterTag.addEventListener("change", renderItems);
  elements.grammarSearch.addEventListener("input", debounce(renderGrammar, 180));
  // Kana quiz events
  if (elements.startKanaQuiz) elements.startKanaQuiz.addEventListener("click", startKanaQuiz);
  if (elements.kanaAnswerForm) elements.kanaAnswerForm.addEventListener("submit", checkKanaAnswer);
  if (elements.kanaNext) elements.kanaNext.addEventListener("click", nextKanaQuestion);
  if (elements.kanaEnd) elements.kanaEnd.addEventListener("click", endKanaQuiz);
  elements.exportJson.addEventListener("click", handleExportJson);
  elements.exportCsv.addEventListener("click", handleExportCsv);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.navButtons.forEach((btn) => btn.addEventListener("click", handleNavigation));
}

function handleNavigation(event) {
  elements.navButtons.forEach((btn) => btn.classList.remove("active"));
  event.currentTarget.classList.add("active");
  state.selectedSection = event.currentTarget.dataset.section;
  const section = document.getElementById(state.selectedSection);
  if (section) {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function handleAddItem(event) {
  event.preventDefault();
  const now = new Date();
  const item = {
    type: elements.itemType.value,
    text: elements.itemText.value.trim(),
    meaning: elements.itemMeaning.value.trim(),
    favorite: elements.itemFavorite.checked,
    difficult: elements.itemDifficult.checked,
    status: "learned",
    date: toDateKey(now),
    createdAt: now.toISOString(),
  };

  if (!item.text) return;
  await addItem(item);
  items = await getAllItems();
  elements.itemForm.reset();
  render();
}

async function handleAddNote(event) {
  event.preventDefault();
  const content = elements.noteContent.value.trim();
  if (!content) return;
  const note = {
    content,
    reflection: elements.noteReflection.checked,
    createdAt: new Date().toISOString(),
  };
  await addNote(note);
  notes = await getAllNotes();
  elements.noteForm.reset();
  renderNotes();
}

function getDailyItems() {
  const todayKey = toDateKey(new Date());
  return items.filter((item) => item.date === todayKey);
}

function getTotalLearned() {
  return items.length;
}

function getTypeCounts() {
  return items.reduce(
    (acc, item) => {
      if (item.type === "kanji") acc.kanji += 1;
      if (item.type === "vocab") acc.vocab += 1;
      return acc;
    },
    { kanji: 0, vocab: 0 }
  );
}

function getDailyCompletedDays() {
  const byDay = items.reduce((map, item) => {
    map[item.date] = (map[item.date] || 0) + 1;
    return map;
  }, {});
  return byDay;
}

function calculateStreaks() {
  const dayCounts = getDailyCompletedDays();
  const dates = Object.keys(dayCounts)
    .map((d) => new Date(d))
    .sort((a, b) => a - b);
  let current = 0;
  let longest = 0;
  let running = 0;
  const today = toDateKey(new Date());
  for (let i = 0; i < dates.length; i += 1) {
    const dateKey = toDateKey(dates[i]);
    const count = dayCounts[dateKey] || 0;
    if (count >= DAILY_GOAL) {
      if (i === 0 || toDateKey(new Date(dates[i - 1].getTime() + 24 * 60 * 60 * 1000)) === dateKey) {
        running += 1;
      } else {
        running = 1;
      }
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }
  const yesterday = toDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (dayCounts[today] >= DAILY_GOAL) {
    current = running;
  } else if (dayCounts[yesterday] >= DAILY_GOAL) {
    current = running;
  } else {
    current = 0;
  }
  return { current, longest };
}

function getStats() {
  const total = getTotalLearned();
  const typeCounts = getTypeCounts();
  const daysTracked = new Set(items.map((item) => item.date)).size || 1;
  const averageDaily = Math.round(total / daysTracked);
  const weeklyCount = items.filter((item) => daysBetween(item.date, new Date().toISOString()) <= 7).length;
  const monthlyCount = items.filter((item) => daysBetween(item.date, new Date().toISOString()) <= 30).length;
  const remaining = Math.max(TOTAL_GOAL - total, 0);
  const estimatedDays = averageDaily > 0 ? Math.ceil(remaining / averageDaily) : "—";
  const estimate = typeof estimatedDays === "number" ? formatDate(new Date(Date.now() + estimatedDays * 24 * 60 * 60 * 1000)) : "Keep learning";
  const paceLabel = averageDaily >= DAILY_GOAL ? "On track" : "Build momentum";
  const remainingDays = averageDaily > 0 ? Math.max(Math.ceil(remaining / averageDaily), 0) : "—";

  return {
    total,
    remaining,
    averageDaily,
    estimatedFinish: estimate,
    typeCounts,
    weeklyCount,
    monthlyCount,
    remainingDays,
    paceLabel,
  };
}

function render() {
  renderSummary();
  renderItems();
  renderCalendar();
  renderNotes();
  renderGrammar();
}

function renderSummary() {
  const dailyItems = getDailyItems();
  const stats = getStats();
  const streaks = calculateStreaks();
  const percent = Math.min(Math.round((stats.total / TOTAL_GOAL) * 100), 100);

  elements.progressPercent.textContent = `${percent}%`;
  elements.progressSummary.textContent = `${stats.total} / ${TOTAL_GOAL} items completed`;
  elements.dailyCount.textContent = `${dailyItems.length} / ${DAILY_GOAL}`;
  elements.dailyStatus.textContent = dailyItems.length >= DAILY_GOAL ? "Target reached — great work!" : "Keep the momentum going.";
  elements.currentStreak.textContent = `${streaks.current} days`;
  elements.longestStreak.textContent = `Longest: ${streaks.longest} days`;
  elements.totalLearned.textContent = stats.total;
  elements.remainingTarget.textContent = stats.remaining;
  elements.averageDaily.textContent = stats.averageDaily;
  elements.estimatedFinish.textContent = stats.estimatedFinish;
  elements.statKanji.textContent = stats.typeCounts.kanji;
  elements.statVocab.textContent = stats.typeCounts.vocab;
  elements.statWeekly.textContent = stats.weeklyCount;
  elements.statMonthly.textContent = stats.monthlyCount;
  elements.statDays.textContent = stats.remainingDays;
  elements.statPace.textContent = stats.paceLabel;
  elements.motivationText.textContent = randomQuote();
}

function renderItems() {
  const search = elements.searchBox.value.trim().toLowerCase();
  const statusFilter = elements.filterStatus.value;
  const tagFilter = elements.filterTag.value;

  filteredItems = items
    .filter((item) => {
      const matchesText = item.text.toLowerCase().includes(search) || item.meaning.toLowerCase().includes(search);
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const matchesTag = tagFilter === "all" || item[tagFilter] === true;
      return matchesText && matchesStatus && matchesTag;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  elements.itemList.innerHTML = "";
  if (!filteredItems.length) {
    elements.itemList.innerHTML = `<div class="item-card"><p style="margin:0;color:var(--muted)">No items match this view. Add a kanji or vocabulary item to begin.</p></div>`;
    return;
  }

  filteredItems.forEach((item) => {
    const card = document.createElement("article");
    card.className = "item-card";
    card.innerHTML = `
      <div>
        <h3 class="item-title">${item.text}</h3>
        <div class="item-meta">
          <span>${item.type === "kanji" ? "Kanji" : "Kotoba"}</span>
          <span>${item.meaning || "No meaning added"}</span>
          <span>${formatShortDate(item.createdAt)}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="control-pill" data-action="toggle-status" data-id="${item.id}">${item.status === "learned" ? "Mark review" : "Mark learned"}</button>
        <button class="control-pill" data-action="toggle-fav" data-id="${item.id}">${item.favorite ? "★ Favorite" : "☆ Favorite"}</button>
        <button class="control-pill" data-action="toggle-diff" data-id="${item.id}">${item.difficult ? "⚠️ Difficult" : "Mark difficult"}</button>
        <button class="control-pill" data-action="delete" data-id="${item.id}">Delete</button>
      </div>
    `;
    card.addEventListener("click", handleItemAction);
    elements.itemList.appendChild(card);
  });
}

async function handleItemAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const action = button.dataset.action;
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  if (action === "toggle-status") {
    item.status = item.status === "learned" ? "review" : "learned";
    await updateItem(item);
  }
  if (action === "toggle-fav") {
    item.favorite = !item.favorite;
    await updateItem(item);
  }
  if (action === "toggle-diff") {
    item.difficult = !item.difficult;
    await updateItem(item);
  }
  if (action === "delete") {
    await deleteItem(id);
  }
  items = await getAllItems();
  render();
}

function renderCalendar() {
  const today = new Date();
  const days = getMonthDays(today);
  const dailyCounts = getDailyCompletedDays();
  const dateTodayKey = toDateKey(today);

  elements.calendarGrid.innerHTML = "";
  days.forEach((day) => {
    const key = toDateKey(day);
    const count = dailyCounts[key] || 0;
    const cell = document.createElement("article");
    cell.className = "day-cell";
    if (count >= DAILY_GOAL) cell.classList.add("completed");
    else if (day < today && key !== dateTodayKey) cell.classList.add("missed");
    cell.innerHTML = `
      <div class="date">${day.getDate()}</div>
      <div>${count} / ${DAILY_GOAL}</div>
      <div style="color:var(--muted);font-size:0.9rem">${day.toLocaleDateString(undefined, { weekday: "short" })}</div>
    `;
    elements.calendarGrid.appendChild(cell);
  });
}

function renderNotes() {
  elements.noteList.innerHTML = "";
  if (!notes.length) {
    elements.noteList.innerHTML = `<div class="note-card"><p style="margin:0;color:var(--muted)">Start your study notes to keep context and reflections in one place.</p></div>`;
    return;
  }
  notes
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .forEach((note) => {
      const card = document.createElement("article");
      card.className = "note-card";
      card.innerHTML = `
        <div>
          <h4>${note.reflection ? "Reflection" : "Memo"}</h4>
          <p>${note.content.replace(/\n/g, "<br />")}</p>
        </div>
        <div>
          <small>${formatDate(note.createdAt)}</small>
          <button class="control-pill" data-action="delete-note" data-id="${note.id}">Remove</button>
        </div>
      `;
      card.addEventListener("click", handleNoteAction);
      elements.noteList.appendChild(card);
    });
}

async function handleNoteAction(event) {
  const button = event.target.closest("button[data-action='delete-note']");
  if (!button) return;
  const id = Number(button.dataset.id);
  await deleteNote(id);
  notes = await getAllNotes();
  renderNotes();
}

function renderGrammar() {
  const query = elements.grammarSearch.value.trim().toLowerCase();
  const results = grammarPoints.filter((item) => {
    const text = `${item.chapter} ${item.title} ${item.structure} ${item.example}`.toLowerCase();
    return text.includes(query);
  });
  elements.grammarList.innerHTML = "";
  if (!results.length) {
    elements.grammarList.innerHTML = `<div class="item-card"><p style="margin:0;color:var(--muted)">Tidak ada materi grammar yang cocok.</p></div>`;
    return;
  }
  results.forEach((item) => {
    const card = document.createElement("article");
    card.className = "grammar-card";
    card.innerHTML = `
      <div>
        <h3>Bab ${item.chapter}: ${item.title}</h3>
        <p>${item.structure}</p>
        <p class="grammar-example">${item.example}</p>
      </div>
    `;
    elements.grammarList.appendChild(card);
  });
}

// Kana quiz state and helpers
const quizState = {
  pool: [],
  index: 0,
  score: 0,
  total: 0,
  review: [],
  awaitingNext: false,
};

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function buildKanaPool(script, category, count) {
  let pool = [];
  if (category === "all") {
    // merge all categories
    Object.keys(kanaSets[script]).forEach((cat) => {
      pool = pool.concat(kanaSets[script][cat]);
    });
  } else {
    pool = (kanaSets[script][category] || []).slice();
  }
  pool = shuffle(pool);
  if (count && pool.length > count) pool = pool.slice(0, count);
  return pool;
}

function updateKanaUI() {
  elements.kanaScore.textContent = `Skor: ${quizState.score} / ${quizState.total}`;
  elements.kanaProgress.textContent = `Soal ${quizState.index + 1} / ${quizState.total}`;
  const current = quizState.pool[quizState.index];
  elements.kanaPrompt.textContent = current ? current.char : "-";
  elements.kanaAnswer.value = "";
  elements.kanaFeedback.textContent = "";
  elements.kanaAnswer.focus();
}

function startKanaQuiz() {
  const script = elements.kanaScript.value || "hiragana";
  const category = elements.kanaCategory.value || "all";
  const count = Math.max(1, Number(elements.kanaCount.value) || 20);
  quizState.pool = buildKanaPool(script, category === "all" ? "all" : category, count);
  quizState.index = 0;
  quizState.score = 0;
  quizState.total = quizState.pool.length;
  quizState.review = [];
  quizState.awaitingNext = false;
  elements.kanaQuizArea.hidden = false;
  updateKanaUI();
  renderKanaReview();
}

function renderKanaReview() {
  elements.kanaReview.innerHTML = "";
  if (!quizState.review.length) return;
  const list = document.createElement("div");
  list.innerHTML = `<h4>Review</h4>`;
  quizState.review.slice().reverse().forEach((r) => {
    const row = document.createElement("div");
    row.className = "review-row";
    row.innerHTML = `<span class="review-char">${r.char}</span> <span class="review-romaji">${r.romaji}</span> — <strong style="color:${r.correct? 'var(--accent)': 'var(--danger)'}">${r.correct? 'Benar':'Salah'}</strong>`;
    list.appendChild(row);
  });
  elements.kanaReview.appendChild(list);
}

function checkKanaAnswer(event) {
  event.preventDefault();
  if (!quizState.pool.length) return;
  if (quizState.awaitingNext) return;
  const ans = elements.kanaAnswer.value.trim().toLowerCase();
  const current = quizState.pool[quizState.index];
  const correctRomaji = current.romaji.toLowerCase();
  const correct = ans === correctRomaji;
  if (correct) {
    quizState.score += 1;
    elements.kanaFeedback.textContent = "Benar ✓";
    elements.kanaFeedback.style.color = "var(--accent)";
  } else {
    elements.kanaFeedback.textContent = `Salah — jawaban: ${correctRomaji}`;
    elements.kanaFeedback.style.color = "var(--danger)";
  }
  quizState.review.push({ char: current.char, romaji: correctRomaji, correct });
  quizState.awaitingNext = true;
  renderKanaReview();
}

function nextKanaQuestion() {
  if (!quizState.pool.length) return;
  if (!quizState.awaitingNext) {
    // allow skipping
    quizState.review.push({ char: quizState.pool[quizState.index].char, romaji: quizState.pool[quizState.index].romaji, correct: false });
  }
  quizState.index += 1;
  quizState.awaitingNext = false;
  if (quizState.index >= quizState.total) {
    endKanaQuiz();
    return;
  }
  updateKanaUI();
}

function endKanaQuiz() {
  elements.kanaQuizArea.hidden = true;
  // simple summary appended to review
  const summary = document.createElement("div");
  summary.innerHTML = `<h3>Kuis selesai</h3><p>Skor akhir: ${quizState.score} / ${quizState.total}</p>`;
  elements.kanaReview.prepend(summary);
}


async function toggleTheme() {
  theme = theme === "light" ? "dark" : "light";
  applyTheme(theme);
  await setSetting("theme", theme);
}

function applyTheme(mode) {
  document.body.classList.toggle("dark", mode === "dark");
  theme = mode;
}

async function handleExportJson() {
  const payload = {
    generatedAt: new Date().toISOString(),
    items,
    notes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "kanji-kotoba-tracker-backup.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

async function handleExportCsv() {
  if (!items.length) return;
  const rows = items.map((item) => ({
    type: item.type,
    text: item.text,
    meaning: item.meaning,
    favorite: item.favorite,
    difficult: item.difficult,
    status: item.status,
    date: item.date,
  }));
  const csv = exportCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "kanji-kotoba-progress.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function debounce(fn, wait) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), wait);
  };
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("src/sw.js").catch((error) => console.warn("SW registration failed:", error));
  }
}

init();

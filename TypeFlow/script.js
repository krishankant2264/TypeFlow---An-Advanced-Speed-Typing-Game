// TypeFlow - typing engine, calculations and local browser storage.
const passages = {
  easy: [
    "Small steps every day can lead to big changes. Stay patient, keep learning, and enjoy the process.",
    "A good habit is built through practice. Focus on doing your best and progress will follow.",
    "Technology helps people solve problems, share ideas, and create useful things for the world."
  ],
  medium: [
    "Great ideas become valuable when curiosity meets consistent action. Learn from mistakes, measure your progress, and keep moving forward.",
    "The ability to focus is a powerful skill. Remove distractions, give your attention to one task, and let your work speak for itself.",
    "Every successful project begins with a simple question. Explore possibilities, test your assumptions, and improve your solution one step at a time."
  ],
  hard: [
    "Precision, adaptability, and deliberate practice distinguish excellent work from ordinary effort. Progress is rarely linear; consistency makes the difference.",
    "A developer's toolkit is not limited to syntax. Critical thinking, debugging, documentation, and collaboration turn code into dependable software.",
    "When complexity increases, clarity becomes essential: define the objective, break the challenge into smaller tasks, validate each assumption, and iterate."
  ]
};

const $ = id => document.getElementById(id);
const STORAGE_KEY = "typeflow-data-v1";
let duration = 60, timeLeft = 60, passage = "", timerId = null;
let started = false, finished = false, sessionStart = 0;
let history = loadData().history;
let settings = loadData().settings;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === "object" ? saved : { history: [], settings: { theme: "dark" } };
  } catch { return { history: [], settings: { theme: "dark" } }; }
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ history, settings }));
}
function randomPassage() {
  const choices = passages[$("difficulty").value];
  return choices[Math.floor(Math.random() * choices.length)];
}
function setPassage() {
  passage = randomPassage();
  $("textPrompt").innerHTML = "";
  [...passage].forEach((char, i) => {
    const span = document.createElement("span");
    span.textContent = char;
    if (i === 0) span.classList.add("current");
    $("textPrompt").appendChild(span);
  });
}
function getMetrics() {
  const typed = $("typingInput").value;
  let correct = 0, errors = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === passage[i]) correct++;
    else errors++;
  }
  const elapsed = started ? Math.max((Date.now() - sessionStart) / 60000, 1 / 60) : 0;
  const wpm = elapsed ? Math.round((correct / 5) / elapsed) : 0;
  const accuracy = typed.length ? Math.round((correct / typed.length) * 100) : 100;
  return { typed, correct, errors, wpm, accuracy };
}
function updatePrompt() {
  const typed = $("typingInput").value;
  const spans = $("textPrompt").children;
  [...spans].forEach((span, i) => {
    span.className = "";
    if (i < typed.length) span.classList.add(typed[i] === passage[i] ? "correct" : "incorrect");
    else if (i === typed.length) span.classList.add("current");
    else span.classList.add("remaining");
  });
}
function updateMetrics() {
  const m = getMetrics();
  $("liveWpm").textContent = m.wpm;
  $("liveAccuracy").innerHTML = `${m.accuracy}<span class="metric-unit">%</span>`;
  $("liveErrors").textContent = m.errors;
  $("charCount").textContent = m.typed.length;
  $("correctCount").textContent = m.correct;
  $("incorrectCount").textContent = m.errors;
  $("completion").textContent = `${Math.min(100, Math.round(m.typed.length / passage.length * 100))}%`;
  $("progressFill").style.width = `${Math.min(100, m.typed.length / passage.length * 100)}%`;
}
function startTimer() {
  if (started || finished) return;
  started = true;
  sessionStart = Date.now();
  $("statusText").textContent = "You're in the zone. Keep going!";
  timerId = setInterval(() => {
    timeLeft--;
    $("timer").textContent = timeLeft;
    updateMetrics();
    if (timeLeft <= 0) finishTest();
  }, 1000);
}
function finishTest() {
  if (finished) return;
  finished = true;
  clearInterval(timerId);
  $("typingInput").disabled = true;
  const m = getMetrics();
  const record = { wpm: m.wpm, accuracy: m.accuracy, errors: m.errors, chars: m.typed.length, date: new Date().toISOString(), duration };
  history.unshift(record);
  history = history.slice(0, 30);
  saveData();
  renderDashboard();
  $("statusText").textContent = "Session saved. Nice work!";
  $("resultTitle").textContent = m.wpm >= 50 ? "Excellent flow!" : "Progress made!";
  $("resultSummary").textContent = `${m.wpm} WPM · ${m.accuracy}% accuracy · ${m.errors} errors`;
  $("resultBanner").classList.remove("hidden");
}
function resetTest(newText = false) {
  clearInterval(timerId);
  started = false; finished = false; timeLeft = duration;
  $("timer").textContent = duration;
  $("typingInput").disabled = false;
  $("typingInput").value = "";
  $("resultBanner").classList.add("hidden");
  $("statusText").textContent = "Ready when you are. Take a breath and begin.";
  if (newText) setPassage();
  updatePrompt(); updateMetrics();
  $("typingInput").focus();
}
function renderDashboard() {
  const count = history.length;
  const avg = count ? Math.round(history.reduce((s, x) => s + x.wpm, 0) / count) : 0;
  const accuracy = count ? Math.round(history.reduce((s, x) => s + x.accuracy, 0) / count) : 0;
  $("bestWpm").textContent = count ? Math.max(...history.map(x => x.wpm)) : 0;
  $("avgWpm").textContent = avg;
  $("avgAccuracy").textContent = accuracy;
  $("testCount").textContent = count;
  renderChart();
  renderHistory();
}
function renderChart() {
  const chart = $("speedChart");
  chart.innerHTML = "";
  const recent = history.slice(0, 8).reverse();
  if (!recent.length) { chart.innerHTML = '<div class="empty-chart">Complete a test to see your progress.</div>'; return; }
  const max = Math.max(20, ...recent.map(x => x.wpm));
  recent.forEach((item, i) => {
    const wrap = document.createElement("div"); wrap.className = "bar-wrap";
    const bar = document.createElement("div"); bar.className = "bar";
    bar.style.height = `${Math.max(4, item.wpm / max * 105)}px`; bar.dataset.value = `${item.wpm} WPM`;
    const label = document.createElement("small"); label.textContent = `#${i + 1}`;
    wrap.append(bar, label); chart.appendChild(wrap);
  });
}
function renderHistory() {
  const list = $("historyList"); list.innerHTML = "";
  if (!history.length) { list.innerHTML = '<div class="empty-history">No tests yet. Your first result will appear here.</div>'; return; }
  history.slice(0, 5).forEach(item => {
    const row = document.createElement("div"); row.className = "history-item";
    const info = document.createElement("div");
    const date = document.createElement("div"); date.className = "history-date";
    date.textContent = new Date(item.date).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const meta = document.createElement("div"); meta.className = "history-meta"; meta.textContent = `${item.duration}s test · ${item.errors} errors`;
    info.append(date, meta);
    const score = document.createElement("strong"); score.className = "history-score"; score.textContent = `${item.wpm} WPM`;
    const acc = document.createElement("span"); acc.className = "history-accuracy"; acc.textContent = `${item.accuracy}%`;
    row.append(info, score, acc); list.appendChild(row);
  });
}
function applyTheme() {
  document.body.classList.toggle("light", settings.theme === "light");
  $("themeBtn").textContent = settings.theme === "light" ? "☾" : "☼";
}

$("typingInput").addEventListener("input", () => {
  if (finished) return;
  if (!started && $("typingInput").value.length) startTimer();
  updatePrompt(); updateMetrics();
  if ($("typingInput").value.length >= passage.length) finishTest();
});
$("durationOptions").addEventListener("click", event => {
  const button = event.target.closest("button[data-time]");
  if (!button) return;
  duration = Number(button.dataset.time);
  $("durationOptions").querySelectorAll("button").forEach(b => b.classList.toggle("selected", b === button));
  resetTest();
});
$("difficulty").addEventListener("change", () => resetTest(true));
$("restartBtn").addEventListener("click", () => resetTest());
$("tryAgainBtn").addEventListener("click", () => resetTest());
$("newTextBtn").addEventListener("click", () => resetTest(true));
$("themeBtn").addEventListener("click", () => {
  settings.theme = settings.theme === "light" ? "dark" : "light";
  saveData(); applyTheme();
});
$("clearHistoryBtn").addEventListener("click", () => {
  if (!history.length) return;
  if (confirm("Delete all saved typing test history?")) {
    history = []; saveData(); renderDashboard();
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Tab" && document.activeElement === $("typingInput")) {
    event.preventDefault();
    if (event.shiftKey) return;
    resetTest();
  }
});

setPassage();
applyTheme();
renderDashboard();
updateMetrics();

import { mdToHtml } from './markdown.mjs';

const appEl = document.querySelector('.app');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebarResizer = document.getElementById('sidebar-resizer');
const themeToggle = document.getElementById('theme-toggle');
const sheetSelect = document.getElementById('sheet-select');

const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 480;
const SIDEBAR_DEFAULT = 300;
const questionList = document.getElementById('question-list');
const emptyState = document.getElementById('empty-state');
const qaEl = document.getElementById('qa');
const qaIndex = document.getElementById('qa-index');
const qaDifficulty = document.getElementById('qa-difficulty');
const qaQuestion = document.getElementById('qa-question');
const qaAnswer = document.getElementById('qa-answer');

let currentSheet = null;

function parseHash() {
  const m = location.hash.match(/sheet=([^&]+)(?:&q=(\d+))?/);
  return { sheetId: m ? decodeURIComponent(m[1]) : null, q: m && m[2] ? parseInt(m[2], 10) : null };
}

function setHash(sheetId, q) {
  location.hash = `sheet=${encodeURIComponent(sheetId)}${q != null ? `&q=${q}` : ''}`;
}

async function loadSheet(id) {
  const res = await fetch(`data/${id}.json`);
  currentSheet = await res.json();
  renderQuestionList();
}

function renderQuestionList() {
  questionList.innerHTML = '';
  currentSheet.questions.forEach((q, i) => {
    const btn = document.createElement('button');
    btn.className = 'question-item';
    btn.innerHTML = `<span class="qi-num">Q${i + 1}.</span>${q.question}`;
    btn.addEventListener('click', () => selectQuestion(i));
    questionList.appendChild(btn);
  });
}

function selectQuestion(i) {
  const q = currentSheet.questions[i];
  if (!q) return;
  document.querySelectorAll('.question-item').forEach((el, idx) => el.classList.toggle('active', idx === i));
  emptyState.hidden = true;
  qaEl.hidden = false;
  qaIndex.textContent = `Q${i + 1} of ${currentSheet.questions.length}`;
  qaDifficulty.textContent = q.difficulty || '';
  qaDifficulty.style.display = q.difficulty ? 'inline' : 'none';
  qaQuestion.textContent = q.question;
  qaAnswer.innerHTML = mdToHtml(q.answer);
  setHash(currentSheet.id, i);
}

function setSidebarWidth(px) {
  document.documentElement.style.setProperty('--sidebar-w', `${px}px`);
}

function initSidebarToggle() {
  const savedWidth = parseInt(localStorage.getItem('sidebarWidth'), 10);
  const width = Number.isFinite(savedWidth) ? Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, savedWidth)) : SIDEBAR_DEFAULT;
  setSidebarWidth(width);

  const collapsed = localStorage.getItem('sidebarCollapsed') === '1';
  appEl.classList.toggle('sidebar-collapsed', collapsed);
  sidebarToggle.setAttribute('aria-expanded', String(!collapsed));

  sidebarToggle.addEventListener('click', () => {
    const next = !appEl.classList.contains('sidebar-collapsed');
    appEl.classList.toggle('sidebar-collapsed', next);
    sidebarToggle.setAttribute('aria-expanded', String(!next));
    localStorage.setItem('sidebarCollapsed', next ? '1' : '0');
  });

  let dragging = false;

  sidebarResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (appEl.classList.contains('sidebar-collapsed')) return;
    dragging = true;
    appEl.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const width = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, e.clientX));
    setSidebarWidth(width);
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    appEl.classList.remove('dragging');
    const width = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w'), 10);
    localStorage.setItem('sidebarWidth', String(width));
  });
}

function initThemeToggle() {
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });
}

async function init() {
  initSidebarToggle();
  initThemeToggle();
  const res = await fetch('data/sheets.json');
  const sheets = await res.json();
  sheetSelect.innerHTML = sheets.map((s) => `<option value="${s.id}">${s.name} (${s.count})</option>`).join('');

  sheetSelect.addEventListener('change', async () => {
    await loadSheet(sheetSelect.value);
    setHash(sheetSelect.value, null);
    emptyState.hidden = false;
    qaEl.hidden = true;
  });

  const { sheetId, q } = parseHash();
  const initialId = sheetId && sheets.some((s) => s.id === sheetId) ? sheetId : sheets[0]?.id;
  if (!initialId) return;
  sheetSelect.value = initialId;
  await loadSheet(initialId);
  if (q != null) selectQuestion(q);
}

init();

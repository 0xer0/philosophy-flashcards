/* ==========================================================================
   思辨卡 · Philosophia — application logic
   Static, dependency-free, local-first.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'philosophia.v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 42;
  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  const ALL_CARDS = Array.isArray(window.PHILOSOPHY_CARDS) ? window.PHILOSOPHY_CARDS.slice() : [];
  const CARD_BY_ID = new Map(ALL_CARDS.map((card) => [card.id, card]));
  const CARD_INDEX = new Map(ALL_CARDS.map((card, index) => [card.id, index + 1]));

  const FIELDS = [
    { name: '形而上学', en: 'METAPHYSICS' },
    { name: '认识论', en: 'EPISTEMOLOGY' },
    { name: '伦理学', en: 'ETHICS' },
    { name: '政治哲学', en: 'POLITICAL PHILOSOPHY' },
    { name: '心灵与自我', en: 'MIND & SELF' },
    { name: '语言、逻辑与科学', en: 'LANGUAGE, LOGIC & SCIENCE' },
    { name: '宗教、美学与存在', en: 'RELIGION, AESTHETICS & EXISTENCE' },
    { name: '当代批判与社会理论', en: 'CRITICAL & SOCIAL THEORY' }
  ];
  const FIELD_NAMES = FIELDS.map((field) => field.name);
  const FIELD_META = new Map(FIELDS.map((field, index) => [field.name, { ...field, index: index + 1 }]));
  const ERAS = ['古典', '中古', '近代', '现代', '当代'];
  const DIFFICULTY_LABELS = { 1: '入门', 2: '进阶', 3: '深入' };
  const SCOPES = [
    { id: 'all', label: '全部理论', icon: 'ph-stack' },
    { id: 'today', label: '今日队列', icon: 'ph-sun-horizon' },
    { id: 'unmastered', label: '尚未掌握', icon: 'ph-circle-half' },
    { id: 'favorites', label: '我的收藏', icon: 'ph-bookmark-simple' }
  ];
  const STATUS_META = {
    new: { label: '未开始' },
    learning: { label: '生疏' },
    reviewing: { label: '模糊' },
    mastered: { label: '已掌握' }
  };
  const RATING_LABELS = { 1: '生疏', 2: '模糊', 3: '掌握' };
  const LIBRARY_STATUS_LABELS = {
    all: '全部状态',
    new: '未开始',
    learning: '生疏 / 模糊',
    mastered: '已掌握',
    favorites: '我的收藏'
  };
  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let storageOK = true;

  function safeStorageGet() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      storageOK = false;
      return null;
    }
  }

  function pad2(number) {
    return String(number).padStart(2, '0');
  }

  function clamp(number, min, max) {
    return Math.min(Math.max(number, min), max);
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  function dateKey(date) {
    const target = date || new Date();
    return target.getFullYear() + '-' + pad2(target.getMonth() + 1) + '-' + pad2(target.getDate());
  }

  function shiftDate(date, deltaDays) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays, 12, 0, 0, 0);
  }

  function normalizeFavorites(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    return value.filter((id) => {
      if (typeof id !== 'string' || !CARD_BY_ID.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  function normalizeProgress(value) {
    const result = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
    for (const [id, raw] of Object.entries(value)) {
      if (!CARD_BY_ID.has(id) || !raw || typeof raw !== 'object') continue;
      if (!['learning', 'reviewing', 'mastered'].includes(raw.status)) continue;
      if (!Number.isFinite(raw.due)) continue;
      result[id] = {
        status: raw.status,
        streak: Number.isFinite(raw.streak) ? Math.max(0, Math.floor(raw.streak)) : 0,
        reps: Number.isFinite(raw.reps) ? Math.max(1, Math.floor(raw.reps)) : 1,
        lapses: Number.isFinite(raw.lapses) ? Math.max(0, Math.floor(raw.lapses)) : 0,
        intervalMs: Number.isFinite(raw.intervalMs) ? Math.max(0, raw.intervalMs) : 0,
        due: raw.due,
        last: Number.isFinite(raw.last) ? raw.last : null
      };
    }
    return result;
  }

  function normalizeHistory(value) {
    const result = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
    for (const [key, raw] of Object.entries(value)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !raw || typeof raw !== 'object') continue;
      const reviews = Math.max(0, Math.floor(Number(raw.reviews) || 0));
      const quiz = Math.max(0, Math.floor(Number(raw.quiz) || 0));
      const quizCorrect = clamp(Math.floor(Number(raw.quizCorrect) || 0), 0, quiz);
      if (reviews + quiz > 0) result[key] = { reviews, quiz, quizCorrect };
    }
    return result;
  }

  function normalizeQuiz(value) {
    if (!value || typeof value !== 'object') return { total: 0, correct: 0 };
    const total = Math.max(0, Math.floor(Number(value.total) || 0));
    const correct = clamp(Math.floor(Number(value.correct) || 0), 0, total);
    return { total, correct };
  }

  function preferredTheme() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (error) {
      return 'light';
    }
  }

  function defaultState() {
    return {
      version: 1,
      view: 'study',
      scope: 'all',
      category: 'all',
      era: 'all',
      shuffle: false,
      shuffleSeed: 20261216,
      progress: {},
      favorites: [],
      history: {},
      quiz: { total: 0, correct: 0 },
      theme: preferredTheme(),
      dailyGoal: 12,
      currentId: null,
      libraryQuery: '',
      libraryStatus: 'all'
    };
  }

  function loadState() {
    const base = defaultState();
    const raw = safeStorageGet();
    if (!raw) return base;
    try {
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return base;
      if (['study', 'library', 'quiz'].includes(saved.view)) base.view = saved.view;
      if (SCOPES.some((scope) => scope.id === saved.scope)) base.scope = saved.scope;
      if (saved.category === 'all' || FIELD_NAMES.includes(saved.category)) base.category = saved.category;
      if (saved.era === 'all' || ERAS.includes(saved.era)) base.era = saved.era;
      if (typeof saved.shuffle === 'boolean') base.shuffle = saved.shuffle;
      if (Number.isFinite(saved.shuffleSeed)) base.shuffleSeed = saved.shuffleSeed >>> 0;
      if (saved.theme === 'light' || saved.theme === 'dark') base.theme = saved.theme;
      if ([8, 12, 20].includes(saved.dailyGoal)) base.dailyGoal = saved.dailyGoal;
      if (CARD_BY_ID.has(saved.currentId)) base.currentId = saved.currentId;
      base.favorites = normalizeFavorites(saved.favorites);
      base.progress = normalizeProgress(saved.progress);
      base.history = normalizeHistory(saved.history);
      base.quiz = normalizeQuiz(saved.quiz);
      if (typeof saved.libraryQuery === 'string') base.libraryQuery = saved.libraryQuery.slice(0, 100);
      if (['all', 'new', 'learning', 'mastered', 'favorites'].includes(saved.libraryStatus)) base.libraryStatus = saved.libraryStatus;
    } catch (error) {
      // Ignore malformed saved data and fall back to a clean state.
    }
    return base;
  }

  let state = loadState();
  const ui = {
    flipped: false,
    deck: [],
    pos: 0,
    transitionLock: false,
    undo: null,
    quizRound: null,
    sidebarOpen: false,
    confirmReset: false,
    confirmTimer: null,
    toastTimer: null,
    toastAction: null,
    saveTimer: null,
    librarySession: 0
  };
  let mobileMedia = null;

  /* ---------- Persistence & time ---------- */

  function saveState() {
    if (!storageOK) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      storageOK = false;
      showToast('本地存储不可用，本次学习进度不会在刷新后保留。', { duration: 5000 });
    }
  }

  function saveStateSoon() {
    window.clearTimeout(ui.saveTimer);
    ui.saveTimer = window.setTimeout(saveState, 260);
  }

  function getDayActivity(key) {
    const record = state.history[key];
    return record ? { reviews: record.reviews, quiz: record.quiz, quizCorrect: record.quizCorrect } : { reviews: 0, quiz: 0, quizCorrect: 0 };
  }

  function activityTotal(record) {
    return (record.reviews || 0) + (record.quiz || 0);
  }

  function todayDone() {
    return activityTotal(getDayActivity(dateKey()));
  }

  function adjustHistory(key, kind, delta, correctDelta) {
    const record = getDayActivity(key);
    if (kind === 'reviews') {
      record.reviews = Math.max(0, record.reviews + delta);
    } else {
      record.quiz = Math.max(0, record.quiz + delta);
      record.quizCorrect = clamp(record.quizCorrect + (correctDelta || 0), 0, record.quiz);
    }
    if (record.reviews + record.quiz > 0) state.history[key] = record;
    else delete state.history[key];
  }

  function computeStreak() {
    let cursor = new Date();
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 12, 0, 0, 0);
    let key = dateKey(cursor);
    if (activityTotal(getDayActivity(key)) === 0) {
      cursor = shiftDate(cursor, -1);
      key = dateKey(cursor);
    }
    let count = 0;
    while (activityTotal(getDayActivity(key)) > 0 && count < 3700) {
      count += 1;
      cursor = shiftDate(cursor, -1);
      key = dateKey(cursor);
    }
    return count;
  }

  /* ---------- Card selection logic ---------- */

  function matchesCategoryEra(card) {
    return (state.category === 'all' || card.field === state.category) &&
      (state.era === 'all' || card.era === state.era);
  }

  function baseCards() {
    return ALL_CARDS.filter(matchesCategoryEra);
  }

  function displayStatus(id) {
    const record = state.progress[id];
    return record ? record.status : 'new';
  }

  function isFavorite(id) {
    return state.favorites.includes(id);
  }

  function isDue(id, now) {
    const record = state.progress[id];
    return Boolean(record && record.due <= (now || Date.now()));
  }

  function buildTodayQueue() {
    const base = baseCards();
    const now = Date.now();
    const due = base
      .filter((card) => state.progress[card.id] && state.progress[card.id].due <= now)
      .sort((a, b) => state.progress[a.id].due - state.progress[b.id].due);
    const unseen = base.filter((card) => !state.progress[card.id]);
    const remaining = Math.max(0, state.dailyGoal - todayDone());
    return due.concat(unseen.slice(0, remaining));
  }

  function targetPool(scope) {
    const base = baseCards();
    if (scope === 'all') return base;
    if (scope === 'today') {
      const now = Date.now();
      return base.filter((card) => !state.progress[card.id] || state.progress[card.id].due <= now);
    }
    if (scope === 'unmastered') {
      return base.filter((card) => !state.progress[card.id] || state.progress[card.id].status !== 'mastered');
    }
    if (scope === 'favorites') {
      return base.filter((card) => state.favorites.includes(card.id));
    }
    return base;
  }

  function mulberry32(seed) {
    let value = seed >>> 0;
    return function () {
      value = (value + 0x6D2B79F5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleWith(array, random) {
    const result = array.slice();
    const rng = random || Math.random;
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const temp = result[i];
      result[i] = result[j];
      result[j] = temp;
    }
    return result;
  }

  function computeDeck() {
    let cards;
    if (state.scope === 'today') cards = buildTodayQueue();
    else if (state.scope === 'unmastered') cards = baseCards().filter((card) => !state.progress[card.id] || state.progress[card.id].status !== 'mastered');
    else if (state.scope === 'favorites') cards = baseCards().filter((card) => state.favorites.includes(card.id));
    else cards = baseCards();
    if (state.shuffle) cards = shuffleWith(cards, mulberry32(state.shuffleSeed));
    return cards.map((card) => card.id);
  }

  function rebuildDeck(keepCurrent) {
    const previousId = keepCurrent ? state.currentId : null;
    ui.deck = computeDeck();
    if (!ui.deck.length) {
      ui.pos = 0;
      state.currentId = null;
      return;
    }
    let index = previousId ? ui.deck.indexOf(previousId) : -1;
    if (index < 0) index = clamp(ui.pos, 0, ui.deck.length - 1);
    ui.pos = index;
    state.currentId = ui.deck[index];
  }

  function currentCard() {
    return state.currentId ? CARD_BY_ID.get(state.currentId) || null : null;
  }

  function schedulePreview(previous, rating) {
    const prev = previous || null;
    if (rating === 1) {
      return { status: 'learning', streak: 0, intervalMs: 10 * MINUTE };
    }
    if (rating === 2) {
      const fromMastered = Boolean(prev && prev.status === 'mastered');
      return { status: 'reviewing', streak: 0, intervalMs: fromMastered ? 12 * HOUR : DAY };
    }
    const streak = prev && prev.status === 'mastered' ? Math.max(1, prev.streak || 1) + 1 : 1;
    const days = [4, 7, 14, 30, 60][Math.min(streak - 1, 4)];
    return { status: 'mastered', streak, intervalMs: days * DAY };
  }

  function scheduleLabel(intervalMs) {
    if (intervalMs < HOUR) return Math.round(intervalMs / MINUTE) + ' 分钟';
    if (intervalMs < DAY) return Math.round(intervalMs / HOUR) + ' 小时';
    return Math.round(intervalMs / DAY) + ' 天';
  }

  /* ---------- Toasts & dialogs ---------- */

  function hideToast() {
    window.clearTimeout(ui.toastTimer);
    const toast = $('#toast');
    if (toast) toast.classList.remove('is-visible');
    ui.toastAction = null;
  }

  function showToast(message, options) {
    const opts = options || {};
    const toast = $('#toast');
    if (!toast) return;
    window.clearTimeout(ui.toastTimer);
    ui.toastAction = opts.action || null;
    toast.innerHTML = '<span>' + escapeHTML(message) + '</span>' +
      (opts.actionLabel ? '<button type="button" class="toast-action" data-action="' + escapeHTML(opts.action || '') + '">' + escapeHTML(opts.actionLabel) + '</button>' : '');
    toast.classList.add('is-visible');
    ui.toastTimer = window.setTimeout(hideToast, opts.duration || 3200);
  }

  function closeSidebar(options) {
    const opts = options || {};
    const sidebar = $('#sidebar');
    const overlay = $('#sidebar-overlay');
    if (!sidebar) return;
    const wasOpen = ui.sidebarOpen;
    ui.sidebarOpen = false;
    sidebar.classList.remove('is-open');
    overlay.classList.remove('is-visible');
    document.body.style.overflow = '';
    if (mobileMedia && mobileMedia.matches) sidebar.inert = true;
    if (wasOpen && opts.restoreFocus !== false) {
      const trigger = $('#filter-mobile-btn');
      if (trigger && mobileMedia && mobileMedia.matches) trigger.focus({ preventScroll: true });
    }
  }

  function openSidebar() {
    const sidebar = $('#sidebar');
    const overlay = $('#sidebar-overlay');
    if (!sidebar) return;
    ui.sidebarOpen = true;
    sidebar.inert = false;
    sidebar.classList.add('is-open');
    overlay.classList.add('is-visible');
    if (mobileMedia && mobileMedia.matches) document.body.style.overflow = 'hidden';
    const closeButton = $('.sidebar-mobile-head button', sidebar);
    if (closeButton) closeButton.focus({ preventScroll: true });
  }

  function openSettings() {
    closeSidebar({ restoreFocus: false });
    const dialog = $('#settings-dialog');
    ui.confirmReset = false;
    window.clearTimeout(ui.confirmTimer);
    renderSettingsHTML();
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  /* ---------- Rendering: chrome & sidebar ---------- */

  function syncThemeUI() {
    const dark = state.theme === 'dark';
    document.documentElement.dataset.theme = state.theme;
    const themeMeta = $('#theme-color');
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0c1319' : '#e9eeea');
    const button = $('#theme-toggle');
    if (button) {
      button.innerHTML = '<i class="ph ' + (dark ? 'ph-sun' : 'ph-moon') + '" aria-hidden="true"></i>';
      button.setAttribute('aria-label', dark ? '切换到浅色纸面' : '切换到深色夜读');
      button.title = dark ? '切换到浅色纸面' : '切换到深色夜读';
    }
  }

  function contextLabel() {
    const filters = [];
    if (state.category !== 'all') filters.push(state.category);
    if (state.era !== 'all') filters.push(state.era);
    if (state.scope === 'all') return filters.length ? filters.join(' · ') : '全部理论';
    const scope = SCOPES.find((item) => item.id === state.scope);
    return (scope ? scope.label : '研习') + ' · ' + (filters.length ? filters.join(' · ') : '全部领域');
  }

  function renderChrome() {
    ['study', 'library', 'quiz'].forEach((view) => {
      const section = $('#view-' + view);
      if (section) section.hidden = state.view !== view;
    });
    $$('.nav-tab').forEach((button) => {
      if (button.dataset.view === state.view) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const filterButton = $('#filter-mobile-btn');
    if (filterButton) {
      const filtered = state.scope !== 'all' || state.category !== 'all' || state.era !== 'all';
      filterButton.classList.toggle('has-filters', filtered);
      filterButton.setAttribute('aria-label', filtered ? '打开筛选与进度（当前已应用筛选）' : '打开筛选与进度');
    }
    renderQuizLifetime();
  }

  function renderQuizLifetime() {
    const element = $('#quiz-lifetime');
    if (!element) return;
    if (state.quiz.total > 0) {
      const accuracy = Math.round((state.quiz.correct / state.quiz.total) * 100);
      element.innerHTML = '累计答题 <strong>' + state.quiz.total + '</strong> · 正确率 <strong>' + accuracy + '%</strong>';
    } else {
      element.innerHTML = '每题 4 选 1 · 从核心线索辨认理论';
    }
  }

  function scopeCount(scope) {
    if (scope === 'all') return baseCards().length;
    if (scope === 'today') return buildTodayQueue().length;
    if (scope === 'unmastered') return baseCards().filter((card) => !state.progress[card.id] || state.progress[card.id].status !== 'mastered').length;
    if (scope === 'favorites') return baseCards().filter((card) => state.favorites.includes(card.id)).length;
    return 0;
  }

  function renderSidebar() {
    const done = todayDone();
    const goal = state.dailyGoal;
    const percent = clamp(done / goal, 0, 1);
    const ringValue = $('#goal-ring-value');
    if (ringValue) ringValue.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - percent));
    const ring = $('#goal-ring');
    if (ring) ring.setAttribute('aria-label', '今日目标完成度 ' + Math.round(percent * 100) + '%，已完成 ' + Math.min(done, goal) + ' / ' + goal);
    const goalCount = $('#goal-count');
    if (goalCount) goalCount.textContent = String(Math.min(done, goal));
    const goalTarget = $('#goal-target');
    if (goalTarget) goalTarget.textContent = String(goal);
    const message = $('#daily-message');
    if (message) {
      if (done === 0) message.textContent = '先完成今天的第一张卡。';
      else if (done < goal) message.textContent = '再练 ' + (goal - done) + ' 次，完成今日目标。';
      else if (done === goal) message.textContent = '今日目标已完成，可以继续自由研习。';
      else message.textContent = '今日目标已完成，今天共练了 ' + done + ' 次。';
    }
    const streak = $('#streak-count');
    if (streak) streak.textContent = String(computeStreak());
    const dueCount = ALL_CARDS.filter((card) => isDue(card.id)).length;
    const dueElement = $('#due-count');
    if (dueElement) dueElement.textContent = String(dueCount);
    const masteredElement = $('#mastered-count');
    if (masteredElement) masteredElement.textContent = String(ALL_CARDS.filter((card) => state.progress[card.id] && state.progress[card.id].status === 'mastered').length);

    const scopeList = $('#scope-list');
    if (scopeList) {
      scopeList.innerHTML = SCOPES.map((scope) =>
        '<button type="button" class="scope-btn" data-action="set-scope" data-scope="' + scope.id + '" aria-pressed="' + (state.scope === scope.id) + '">' +
          '<i class="ph ' + scope.icon + '" aria-hidden="true"></i>' +
          '<span class="scope-name">' + escapeHTML(scope.label) + '</span>' +
          '<span class="scope-count">' + scopeCount(scope.id) + '</span>' +
        '</button>'
      ).join('');
    }

    const categoryList = $('#category-list');
    if (categoryList) {
      const allCount = ALL_CARDS.filter((card) => state.era === 'all' || card.era === state.era).length;
      const allCategories = '<button type="button" class="category-btn" data-action="set-category" data-category="all" aria-pressed="' + (state.category === 'all') + '" title="All fields">' +
        '<span class="cat-num">00</span><span class="cat-name">全部领域</span><span class="cat-count">' + allCount + '</span></button>';
      categoryList.innerHTML = allCategories + FIELDS.map((field) => {
        const count = ALL_CARDS.filter((card) => card.field === field.name && (state.era === 'all' || card.era === state.era)).length;
        const fieldNumber = FIELD_META.get(field.name).index;
        return '<button type="button" class="category-btn" data-action="set-category" data-category="' + escapeHTML(field.name) + '" aria-pressed="' + (state.category === field.name) + '" title="' + escapeHTML(field.en) + '">' +
          '<span class="cat-num">' + pad2(fieldNumber) + '</span>' +
          '<span class="cat-name">' + escapeHTML(field.name) + '</span>' +
          '<span class="cat-count">' + count + '</span>' +
        '</button>';
      }).join('');
    }

    const eraList = $('#era-list');
    if (eraList) {
      const items = [{ id: 'all', label: '全部' }].concat(ERAS.map((era) => ({ id: era, label: era })));
      eraList.innerHTML = items.map((item) =>
        '<button type="button" class="era-chip" data-action="set-era" data-era="' + escapeHTML(item.id) + '" aria-pressed="' + (state.era === item.id) + '">' + escapeHTML(item.label) + '</button>'
      ).join('');
    }
  }

  /* ---------- Rendering: study ---------- */

  function difficultyHTML(card) {
    const bars = [1, 2, 3].map((step) => '<span class="' + (step <= card.difficulty ? 'is-on' : '') + '"></span>').join('');
    return '<span class="difficulty" title="难度：' + DIFFICULTY_LABELS[card.difficulty] + '">' +
      '<span class="diff-label">难度 · ' + DIFFICULTY_LABELS[card.difficulty] + '</span>' +
      '<span class="diff-bars" aria-hidden="true">' + bars + '</span></span>';
  }

  function tagsHTML(card) {
    return '<div class="card-tags">' +
      '<span class="tag tag-field">' + escapeHTML(card.field) + '</span>' +
      '<span class="tag">' + escapeHTML(card.era) + '</span>' +
      '<span class="tag">' + escapeHTML(card.tradition) + '</span>' +
    '</div>';
  }

  function starButtonHTML(card, extraClass) {
    const active = isFavorite(card.id);
    return '<button type="button" class="star-btn ' + (extraClass || '') + (active ? ' is-active' : '') + '" data-action="toggle-star" data-id="' + card.id + '" aria-label="' + (active ? '取消收藏' : '收藏') + '：' + escapeHTML(card.title) + '" aria-pressed="' + active + '">' +
      '<i class="' + (active ? 'ph-fill ph-star' : 'ph ph-star') + '" aria-hidden="true"></i>' +
    '</button>';
  }

  function answerBodyHTML(card) {
    return '' +
      '<div class="essence">' +
        '<span class="section-label">一句话要义 / THE GIST</span>' +
        '<p>' + escapeHTML(card.essence) + '</p>' +
      '</div>' +
      '<div class="answer-grid">' +
        '<section aria-label="核心主张">' +
          '<h3 class="section-title"><i class="ph ph-list-checks" aria-hidden="true"></i>核心主张</h3>' +
          '<ol class="points-list">' + card.points.map((point) => '<li>' + escapeHTML(point) + '</li>').join('') + '</ol>' +
        '</section>' +
        '<div class="side-notes" aria-label="辨析与争点">' +
          '<div class="note-block">' +
            '<h4 class="section-title"><i class="ph ph-warning-circle" aria-hidden="true"></i>常见误区</h4>' +
            '<p>' + escapeHTML(card.misconception) + '</p>' +
          '</div>' +
          '<div class="note-block">' +
            '<h4 class="section-title"><i class="ph ph-scales" aria-hidden="true"></i>反驳与争点</h4>' +
            '<p>' + escapeHTML(card.challenge) + '</p>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<section class="example-block" aria-label="例子与应用">' +
        '<h4 class="section-title"><i class="ph ph-lightbulb" aria-hidden="true"></i>例子 / 应用</h4>' +
        '<p>' + escapeHTML(card.example) + '</p>' +
      '</section>' +
      '<div class="answer-meta">' +
        '<div><span>思想家 / THINKERS</span><p>' + card.thinkers.map(escapeHTML).join(' · ') + '</p></div>' +
        '<div><span>代表文本 / TEXTS</span><p>' + escapeHTML(card.works) + '</p></div>' +
      '</div>';
  }

  function cardFrontHTML(card) {
    const meta = FIELD_META.get(card.field) || { en: card.field };
    const number = pad2(CARD_INDEX.get(card.id));
    return '' +
      '<div class="card-rail" aria-hidden="true">' +
        '<span class="rail-no">' + number + '</span>' +
        '<span class="rail-vertical">' + escapeHTML(meta.en) + ' · ' + escapeHTML(card.era) + ' · ' + escapeHTML(card.tradition) + '</span>' +
        '<span class="rail-mark">Φ</span>' +
      '</div>' +
      '<div class="card-main">' +
        '<div class="card-topline">' + tagsHTML(card) + starButtonHTML(card) + '</div>' +
        '<div class="card-front-body">' +
          '<div class="q-kicker">Question ' + number + ' · 主动回忆</div>' +
          '<h2 class="question">' + escapeHTML(card.question) + '</h2>' +
          '<div class="keyword-row"><span class="keyword-label">线索</span>' + card.keywords.map((keyword) => '<span class="keyword">' + escapeHTML(keyword) + '</span>').join('') + '</div>' +
        '</div>' +
        '<div class="card-foot">' +
          '<span class="flip-prompt"><i class="ph ph-arrows-clockwise" aria-hidden="true"></i><span>点击卡片或按空格翻面</span></span>' +
          difficultyHTML(card) +
        '</div>' +
      '</div>';
  }

  function cardBackHTML(card) {
    const meta = FIELD_META.get(card.field) || { en: card.field };
    const number = pad2(CARD_INDEX.get(card.id));
    return '' +
      '<div class="card-rail" aria-hidden="true">' +
        '<span class="rail-no">' + number + '</span>' +
        '<span class="rail-vertical">' + escapeHTML(meta.en) + ' · ' + escapeHTML(card.era) + ' · ' + escapeHTML(card.tradition) + '</span>' +
        '<span class="rail-mark">Φ</span>' +
      '</div>' +
      '<div class="card-main">' +
        '<div class="card-topline">' + tagsHTML(card) + starButtonHTML(card) + '</div>' +
        '<div class="answer-head">' +
          '<div><h2 class="theory-title">' + escapeHTML(card.title) + '</h2><p class="theory-en">' + escapeHTML(card.en) + '</p></div>' +
          '<span class="school-badge">' + escapeHTML(card.school) + '</span>' +
        '</div>' +
        answerBodyHTML(card) +
      '</div>';
  }

  function actionHTML(label, action, data, style, icon) {
    const attrs = Object.keys(data || {}).map((key) => ' data-' + key + '="' + escapeHTML(data[key]) + '"').join('');
    return '<button type="button" class="btn ' + (style === 'primary' ? 'btn-primary' : 'btn-outline') + '" data-action="' + escapeHTML(action) + '"' + attrs + '>' +
      (icon ? '<i class="ph ' + icon + '" aria-hidden="true"></i>' : '') + escapeHTML(label) + '</button>';
  }

  function emptyStudyState() {
    const base = baseCards();
    if (!base.length) {
      return {
        mark: '∅',
        title: '这个切片暂时没有卡片',
        desc: '当前领域与时代的组合尚未收录理论。清除时代限制，或换一个领域继续。',
        actions: [actionHTML('清除时代限制', 'clear-era', {}, 'primary'), actionHTML('看全部理论', 'set-category', { category: 'all' }, 'outline')]
      };
    }
    if (state.scope === 'today') {
      if (todayDone() >= state.dailyGoal) {
        return {
          mark: '✓',
          title: '今日队列已完成',
          desc: '今天的目标已经达成。可以切换到「全部理论」自由加练，或明天回来复习到期卡片。',
          actions: [actionHTML('自由研习全部', 'set-scope', { scope: 'all' }, 'primary'), actionHTML('调整每日目标', 'open-settings', {}, 'outline')]
        };
      }
      return {
        mark: '✓',
        title: '今天暂时没有待学卡片',
        desc: '当前范围内的卡片都已掌握，或还没到下次复习时间。可以切换到「全部理论」自由加练。',
        actions: [actionHTML('自由研习全部', 'set-scope', { scope: 'all' }, 'primary'), actionHTML('调整每日目标', 'open-settings', {}, 'outline')]
      };
    }
    if (state.scope === 'favorites') {
      return {
        mark: '☆',
        title: '还没有收藏理论',
        desc: '在卡片或理论库点击星标，就能把想反复琢磨的理论放进这里。',
        actions: [actionHTML('去理论库看看', 'switch-view', { view: 'library' }, 'primary', 'ph-book-open-text'), actionHTML('返回全部理论', 'set-scope', { scope: 'all' }, 'outline')]
      };
    }
    if (state.scope === 'unmastered') {
      return {
        mark: '✓',
        title: '这一范围已经全部掌握',
        desc: '不错。可以切换到「全部理论」自由复习，或调整领域与时代做交叉复习。',
        actions: [actionHTML('自由复习全部', 'set-scope', { scope: 'all' }, 'primary'), actionHTML('打开理论库', 'switch-view', { view: 'library' }, 'outline')]
      };
    }
    return {
      mark: 'Φ',
      title: '这里暂时没有卡片',
      desc: '调整筛选条件后再试。',
      actions: [actionHTML('返回全部理论', 'set-scope', { scope: 'all' }, 'primary')]
    };
  }

  function emptyStateHTML(data) {
    return '<div class="empty-state">' +
      '<span class="empty-mark" aria-hidden="true">' + escapeHTML(data.mark || 'Φ') + '</span>' +
      '<h2>' + escapeHTML(data.title) + '</h2>' +
      '<p>' + escapeHTML(data.desc) + '</p>' +
      '<div class="empty-actions">' + data.actions.map((item) => typeof item === 'string' ? item : actionHTML(item.label, item.action, item.data, item.style, item.icon)).join('') + '</div>' +
    '</div>';
  }

  function emptyQuizState() {
    const pool = quizPool();
    if (pool.length) return null;
    if (state.scope === 'favorites') {
      return {
        mark: '☆',
        title: '收藏夹里还没有理论',
        desc: '先在学习卡或理论库收藏几张卡片，再回来用测验检验自己。',
        actions: [actionHTML('去理论库收藏', 'switch-view', { view: 'library' }, 'primary'), actionHTML('返回全部理论', 'set-scope', { scope: 'all' }, 'outline')]
      };
    }
    if (!baseCards().length) {
      return {
        mark: '∅',
        title: '这个切片暂时没有可测的理论',
        desc: '当前领域与时代的组合尚未收录理论。清除时代限制，或换一个范围后再测。',
        actions: [actionHTML('清除时代限制', 'clear-era', {}, 'primary'), actionHTML('看全部理论', 'set-category', { category: 'all' }, 'outline')]
      };
    }
    return {
      mark: '✓',
      title: '这个范围暂时没有待测卡片',
      desc: '已掌握的卡片已经离开「尚未掌握」范围；可以切换到「全部理论」继续测验。',
      actions: [actionHTML('测验全部范围', 'set-scope', { scope: 'all' }, 'primary'), actionHTML('返回学习卡', 'switch-view', { view: 'study' }, 'outline')]
    };
  }

  function updateRateHints(card) {
    const previous = card ? state.progress[card.id] : null;
    [1, 2, 3].forEach((rating) => {
      const button = $('.rate-btn[data-rating="' + rating + '"]');
      if (!button) return;
      const small = $('small', button);
      if (!small) return;
      const preview = schedulePreview(previous, rating);
      const suffix = rating === 1 ? '后再见' : '后再复习';
      small.textContent = scheduleLabel(preview.intervalMs) + suffix;
    });
  }

  function renderCard() {
    const stage = $('#card-stage');
    if (!stage) return;
    const card = currentCard();
    if (!card) {
      stage.innerHTML = emptyStateHTML(emptyStudyState());
      return;
    }
    const element = document.createElement('article');
    element.id = 'flashcard';
    element.className = 'flashcard' + (ui.flipped ? ' is-back' : '');
    element.innerHTML = '<button type="button" class="card-flip-hit" data-action="flip" aria-label="' + (ui.flipped ? '返回问题' : '显示答案') + '"></button>' +
      '<div class="card-content" id="card-content">' + (ui.flipped ? cardBackHTML(card) : cardFrontHTML(card)) + '</div>';
    stage.replaceChildren(element);
  }

  function paintCardFace() {
    const element = $('#flashcard');
    const card = currentCard();
    if (!element || !card) return;
    element.classList.toggle('is-back', ui.flipped);
    const hit = $('.card-flip-hit', element);
    if (hit) hit.setAttribute('aria-label', ui.flipped ? '返回问题' : '显示答案');
    const content = $('#card-content', element);
    if (content) content.innerHTML = ui.flipped ? cardBackHTML(card) : cardFrontHTML(card);
    syncStudyControls();
  }

  function syncStudyControls() {
    const card = currentCard();
    const hasCard = Boolean(card);
    const nav = $('#study-nav');
    if (nav) nav.hidden = !hasCard;
    const arrowDisabled = !hasCard || ui.deck.length <= 1;
    const prevButton = $('#prev-btn');
    const nextButton = $('#next-btn');
    if (prevButton) prevButton.disabled = arrowDisabled;
    if (nextButton) nextButton.disabled = arrowDisabled;
    const revealButton = $('#reveal-btn');
    const ratingGroup = $('#rating-group');
    if (revealButton) revealButton.hidden = !hasCard || ui.flipped;
    if (ratingGroup) ratingGroup.hidden = !hasCard || !ui.flipped;
    if (card) updateRateHints(card);

    const orderButton = $('#order-toggle');
    if (orderButton) {
      orderButton.setAttribute('aria-pressed', String(state.shuffle));
      orderButton.title = state.shuffle ? '当前为随机顺序，点击切回原顺序' : '当前为原顺序，点击打乱';
      const label = $('span', orderButton);
      if (label) label.textContent = state.shuffle ? '随机' : '顺序';
    }
    const deckLabel = $('#deck-label');
    if (deckLabel) deckLabel.textContent = contextLabel();
    const deckCount = $('#deck-count');
    if (deckCount) deckCount.textContent = ui.deck.length + ' 张';
    const position = $('#deck-position');
    if (position) position.textContent = ui.deck.length ? pad2(ui.pos + 1) + ' / ' + pad2(ui.deck.length) : '00 / 00';
    const fill = $('#deck-progress-fill');
    const progress = $('#deck-progress');
    const width = ui.deck.length ? ((ui.pos + 1) / ui.deck.length) * 100 : 0;
    if (fill) fill.style.width = width + '%';
    if (progress) {
      progress.setAttribute('aria-valuemax', String(Math.max(1, ui.deck.length)));
      progress.setAttribute('aria-valuenow', String(ui.deck.length ? ui.pos + 1 : 0));
    }
  }

  /* ---------- Study interactions ---------- */

  async function flipCard(forceState) {
    const card = currentCard();
    if (!card || ui.transitionLock) return;
    const next = typeof forceState === 'boolean' ? forceState : !ui.flipped;
    if (next === ui.flipped) return;
    const element = $('#flashcard');
    if (!element || REDUCED_MOTION) {
      ui.flipped = next;
      paintCardFace();
      return;
    }
    ui.transitionLock = true;
    try {
      const out = element.animate([
        { transform: 'perspective(1500px) rotateY(0deg) scale(1)', opacity: 1 },
        { transform: 'perspective(1500px) rotateY(-78deg) scale(0.985)', opacity: 0.32 }
      ], { duration: 140, easing: 'cubic-bezier(0.45, 0, 0.8, 0.2)' });
      await out.finished;
      ui.flipped = next;
      paintCardFace();
      const enter = element.animate([
        { transform: 'perspective(1500px) rotateY(68deg) scale(0.985)', opacity: 0.32 },
        { transform: 'perspective(1500px) rotateY(0deg) scale(1)', opacity: 1 }
      ], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      await enter.finished;
    } catch (error) {
      if (next !== ui.flipped) {
        ui.flipped = next;
        paintCardFace();
      }
    } finally {
      ui.transitionLock = false;
    }
  }

  function applyRating(rating) {
    const card = currentCard();
    if (!card || !ui.flipped) return;
    if (![1, 2, 3].includes(rating)) return;
    const previous = state.progress[card.id] ? { ...state.progress[card.id] } : null;
    const preview = schedulePreview(previous, rating);
    const now = Date.now();
    const record = {
      status: preview.status,
      streak: preview.streak,
      intervalMs: preview.intervalMs,
      reps: (previous ? previous.reps : 0) + 1,
      lapses: (previous ? previous.lapses : 0) + (rating === 1 ? 1 : 0),
      due: now + preview.intervalMs,
      last: now
    };
    state.progress[card.id] = record;
    const day = dateKey();
    adjustHistory(day, 'reviews', 1);
    ui.undo = { cardId: card.id, previous: previous, day: day, createdAt: now };

    const oldId = card.id;
    const oldIndex = ui.deck.indexOf(oldId);
    const oldPos = ui.pos;
    ui.deck = computeDeck();
    if (!ui.deck.length) {
      ui.pos = 0;
      state.currentId = null;
    } else {
      const stillThere = ui.deck.indexOf(oldId);
      let nextIndex;
      if (stillThere >= 0) nextIndex = (stillThere + 1) % ui.deck.length;
      else nextIndex = Math.min(oldIndex >= 0 ? oldIndex : oldPos, ui.deck.length - 1);
      ui.pos = nextIndex;
      state.currentId = ui.deck[nextIndex];
    }
    ui.flipped = false;
    saveState();
    renderCard();
    syncStudyControls();
    renderSidebar();
    showToast('已记为「' + RATING_LABELS[rating] + '」 · ' + scheduleLabel(record.intervalMs) + '后复习', {
      actionLabel: '撤销',
      action: 'undo-rating',
      duration: 5200
    });
  }

  function undoLastRating() {
    const undo = ui.undo;
    if (!undo) return;
    if (Date.now() - undo.createdAt > 15000) {
      ui.undo = null;
      hideToast();
      return;
    }
    if (undo.previous) state.progress[undo.cardId] = { ...undo.previous };
    else delete state.progress[undo.cardId];
    adjustHistory(undo.day, 'reviews', -1);
    ui.undo = null;
    const targetCard = CARD_BY_ID.get(undo.cardId);
    ui.deck = computeDeck();
    let index = ui.deck.indexOf(undo.cardId);
    if (index < 0 && targetCard) {
      state.scope = 'all';
      state.category = targetCard.field;
      state.era = 'all';
      ui.deck = computeDeck();
      index = ui.deck.indexOf(undo.cardId);
    }
    if (index >= 0) {
      ui.pos = index;
      state.currentId = undo.cardId;
    } else {
      rebuildDeck(false);
    }
    ui.flipped = Boolean(targetCard);
    hideToast();
    saveState();
    if (state.view !== 'study') {
      state.view = 'study';
      renderChrome();
    }
    renderCard();
    syncStudyControls();
    renderSidebar();
    showToast('已撤销上一张评分', { duration: 2200 });
  }

  function goToOffset(delta) {
    if (ui.transitionLock || !ui.deck.length) return;
    if (ui.deck.length <= 1) return;
    ui.pos = (ui.pos + delta + ui.deck.length) % ui.deck.length;
    state.currentId = ui.deck[ui.pos];
    ui.flipped = false;
    saveState();
    renderCard();
    syncStudyControls();
  }

  function refreshStarButtons(id) {
    const card = CARD_BY_ID.get(id);
    if (!card) return;
    const active = isFavorite(id);
    $$('[data-action="toggle-star"][data-id="' + id + '"]').forEach((button) => {
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', (active ? '取消收藏' : '收藏') + '：' + card.title);
      const icon = $('i', button);
      if (icon) icon.className = active ? 'ph-fill ph-star' : 'ph ph-star';
    });
  }

  function toggleStar(id) {
    const card = CARD_BY_ID.get(id);
    if (!card) return;
    const index = state.favorites.indexOf(id);
    const adding = index < 0;
    if (adding) state.favorites.push(id);
    else state.favorites.splice(index, 1);
    saveState();
    refreshStarButtons(id);

    if (state.view === 'library') {
      if (state.libraryStatus === 'favorites' && !adding) renderLibrary({ animate: false });
      else renderLibraryCountsOnly();
    } else if (state.view === 'study' && state.scope === 'favorites' && !adding) {
      const oldPos = ui.pos;
      ui.deck = computeDeck();
      if (!ui.deck.length) {
        ui.pos = 0;
        state.currentId = null;
      } else {
        ui.pos = Math.min(oldPos, ui.deck.length - 1);
        state.currentId = ui.deck[ui.pos];
      }
      ui.flipped = false;
      renderCard();
      syncStudyControls();
    }
    renderSidebar();
  }

  /* ---------- Filters & navigation ---------- */

  function resetUndoAndToast() {
    ui.undo = null;
    hideToast();
  }

  function refreshAfterFilterChange() {
    resetUndoAndToast();
    if (state.view === 'study') {
      rebuildDeck(true);
      ui.flipped = false;
      renderCard();
      syncStudyControls();
    } else if (state.view === 'quiz') {
      startNewQuiz();
      renderQuiz();
    } else {
      renderLibrary({ animate: true });
    }
    renderSidebar();
    renderChrome();
  }

  function setScope(scope) {
    if (!SCOPES.some((item) => item.id === scope) || state.scope === scope) {
      closeSidebar();
      return;
    }
    state.scope = scope;
    saveState();
    closeSidebar();
    refreshAfterFilterChange();
  }

  function setCategory(category) {
    if (category !== 'all' && !FIELD_NAMES.includes(category)) return;
    state.category = category;
    saveState();
    closeSidebar();
    refreshAfterFilterChange();
  }

  function setEra(era) {
    if (era !== 'all' && !ERAS.includes(era)) return;
    state.era = era;
    saveState();
    closeSidebar();
    refreshAfterFilterChange();
  }

  function clearEra() {
    if (state.era === 'all') return;
    state.era = 'all';
    saveState();
    refreshAfterFilterChange();
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    if (state.shuffle) state.shuffleSeed = ((Date.now() & 0xFFFFFFFF) ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0;
    saveState();
    refreshAfterFilterChange();
  }

  function setView(view) {
    if (!['study', 'library', 'quiz'].includes(view)) return;
    if (state.view !== view) resetUndoAndToast();
    state.view = view;
    saveState();
    closeSidebar({ restoreFocus: false });
    renderChrome();
    if (view === 'study') {
      rebuildDeck(true);
      ui.flipped = false;
      renderCard();
      syncStudyControls();
    } else if (view === 'library') {
      renderLibrary({ animate: true });
    } else {
      if (!ui.quizRound || ui.quizRound.finished) startNewQuiz();
      renderQuiz();
    }
    renderSidebar();
    window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  }

  function openInStudy(id, showBack) {
    const card = CARD_BY_ID.get(id);
    if (!card) return;
    closeDialog($('#theory-dialog'));
    closeDialog($('#settings-dialog'));
    state.view = 'study';
    let deck = computeDeck();
    if (!deck.includes(id)) {
      if (state.scope !== 'all') {
        state.scope = 'all';
        deck = computeDeck();
      }
      if (!deck.includes(id)) {
        state.category = card.field;
        state.era = 'all';
        deck = computeDeck();
      }
      if (!deck.includes(id)) {
        state.category = 'all';
        state.era = 'all';
        deck = computeDeck();
      }
    }
    ui.deck = deck;
    ui.pos = Math.max(0, ui.deck.indexOf(id));
    state.currentId = id;
    ui.flipped = Boolean(showBack);
    resetUndoAndToast();
    saveState();
    closeSidebar({ restoreFocus: false });
    renderChrome();
    renderCard();
    syncStudyControls();
    renderSidebar();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- Library ---------- */

  function libraryFilteredCards() {
    const query = state.libraryQuery.trim().toLowerCase();
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];
    return ALL_CARDS.filter((card) => {
      if (!matchesCategoryEra(card)) return false;
      const status = displayStatus(card.id);
      if (state.libraryStatus === 'new' && status !== 'new') return false;
      if (state.libraryStatus === 'learning' && status !== 'learning' && status !== 'reviewing') return false;
      if (state.libraryStatus === 'mastered' && status !== 'mastered') return false;
      if (state.libraryStatus === 'favorites' && !isFavorite(card.id)) return false;
      if (terms.length) {
        const haystack = [
          card.title, card.en, card.school, card.field, card.era, card.tradition,
          card.thinkers.join(' '), card.works, card.keywords.join(' '),
          card.clue, card.question, card.essence, card.points.join(' '),
          card.misconception, card.challenge, card.example
        ].join(' ').toLowerCase();
        if (!terms.every((term) => haystack.includes(term))) return false;
      }
      return true;
    });
  }

  function indexCardHTML(card, index, animate) {
    const status = displayStatus(card.id);
    const statusInfo = STATUS_META[status] || STATUS_META.new;
    const active = isFavorite(card.id);
    const delay = animate ? ' style="animation-delay:' + Math.min(index * 16, 190) + 'ms"' : '';
    return '<article class="index-card' + (animate ? ' is-entering' : '') + '" data-id="' + card.id + '"' + delay + '>' +
      '<button type="button" class="index-open-hit" data-action="open-theory" data-id="' + card.id + '" aria-label="打开理论：' + escapeHTML(card.title) + '"></button>' +
      '<div class="index-top">' +
        '<span class="index-no">' + pad2(CARD_INDEX.get(card.id)) + '</span>' +
        '<span class="index-field">' + escapeHTML(card.field) + '</span>' +
        '<button type="button" class="index-star' + (active ? ' is-active' : '') + '" data-action="toggle-star" data-id="' + card.id + '" aria-label="' + (active ? '取消收藏' : '收藏') + '：' + escapeHTML(card.title) + '" aria-pressed="' + active + '">' +
          '<i class="' + (active ? 'ph-fill ph-star' : 'ph ph-star') + '" aria-hidden="true"></i>' +
        '</button>' +
      '</div>' +
      '<div class="index-body">' +
        '<h2>' + escapeHTML(card.title) + '</h2>' +
        '<p class="index-en">' + escapeHTML(card.en) + '</p>' +
        '<p class="index-clue">' + escapeHTML(card.clue) + '</p>' +
      '</div>' +
      '<div class="index-foot">' +
        '<span class="index-thinkers">' + escapeHTML(card.thinkers.slice(0, 2).join(' · ')) + (card.thinkers.length > 2 ? ' 等' : '') + '</span>' +
        '<span class="status-pill status-' + status + '">' + statusInfo.label + '</span>' +
      '</div>' +
    '</article>';
  }

  function renderLibraryCountsOnly() {
    const list = libraryFilteredCards();
    const count = $('#library-count');
    if (count) count.textContent = list.length === ALL_CARDS.length ? ALL_CARDS.length + ' 个理论' : list.length + ' / ' + ALL_CARDS.length + ' 个理论';
  }

  function renderLibrary(options) {
    const opts = options || {};
    const animate = opts.animate !== false;
    const input = $('#library-search');
    if (input && input.value !== state.libraryQuery) input.value = state.libraryQuery;
    const clear = $('#search-clear');
    if (clear) clear.hidden = !state.libraryQuery;
    const statusSelect = $('#library-status');
    if (statusSelect) statusSelect.value = state.libraryStatus;
    const list = libraryFilteredCards();
    const count = $('#library-count');
    if (count) count.textContent = list.length === ALL_CARDS.length ? ALL_CARDS.length + ' 个理论' : list.length + ' / ' + ALL_CARDS.length + ' 个理论';
    const context = $('#library-filter-context');
    if (context) {
      const pieces = [];
      pieces.push(state.category === 'all' ? '全部领域' : state.category);
      pieces.push(state.era === 'all' ? '全部时代' : state.era);
      if (state.libraryStatus !== 'all') pieces.push(LIBRARY_STATUS_LABELS[state.libraryStatus]);
      if (state.libraryQuery.trim()) pieces.push('搜索：“' + state.libraryQuery.trim() + '”');
      context.textContent = pieces.join(' · ');
    }
    const grid = $('#library-grid');
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = emptyStateHTML({
        mark: '∅',
        title: '没有找到匹配的理论',
        desc: '试试更宽泛的关键词，或者重置搜索与筛选条件，回到全部 84 个理论。',
        actions: [actionHTML('清除搜索与筛选', 'library-reset', {}, 'primary'), actionHTML('返回全部理论', 'set-category', { category: 'all' }, 'outline')]
      });
      return;
    }
    grid.innerHTML = list.map((card, index) => indexCardHTML(card, index, animate)).join('');
  }

  function theoryDialogHTML(card) {
    const field = FIELD_META.get(card.field) || { en: card.field };
    const status = STATUS_META[displayStatus(card.id)] || STATUS_META.new;
    return '<div class="modal-topbar">' +
        '<div>' +
          '<span class="dialog-kicker">' + escapeHTML(field.en) + ' · ' + escapeHTML(card.era) + ' · ' + escapeHTML(card.tradition) + '</span>' +
          '<span class="dialog-kicker">理论卡 ' + pad2(CARD_INDEX.get(card.id)) + ' / ' + ALL_CARDS.length + '</span>' +
        '</div>' +
        '<div class="dialog-actions">' + starButtonHTML(card) +
          '<button type="button" class="icon-btn" data-action="close-dialog" data-dialog="theory-dialog" aria-label="关闭理论详情"><i class="ph ph-x" aria-hidden="true"></i></button>' +
        '</div>' +
      '</div>' +
      '<div class="modal-scroll">' +
        '<article class="theory-detail" data-detail-id="' + card.id + '">' +
          tagsHTML(card) +
          '<h2 id="theory-dialog-title" class="detail-title">' + escapeHTML(card.title) + '</h2>' +
          '<p class="detail-en">' + escapeHTML(card.en) + '</p>' +
          answerBodyHTML(card) +
          '<div class="detail-actions">' +
            '<button type="button" class="btn btn-primary" data-action="study-this" data-id="' + card.id + '"><i class="ph ph-cards" aria-hidden="true"></i>在卡片中复习</button>' +
            '<span class="detail-status">当前状态：' + status.label + '</span>' +
          '</div>' +
        '</article>' +
      '</div>';
  }

  function openTheoryDialog(id) {
    const card = CARD_BY_ID.get(id);
    if (!card) return;
    const dialog = $('#theory-dialog');
    dialog.innerHTML = theoryDialogHTML(card);
    if (!dialog.open) dialog.showModal();
    const scroll = $('.modal-scroll', dialog);
    if (scroll) scroll.scrollTop = 0;
  }

  /* ---------- Quiz ---------- */

  function quizPool() {
    return targetPool(state.scope);
  }

  function startNewQuiz() {
    const pool = quizPool();
    ui.quizRound = null;
    if (!pool.length) return;
    const targets = shuffleWith(pool).slice(0, Math.min(10, pool.length));
    const items = targets.map((target) => {
      let distractors = shuffleWith(ALL_CARDS.filter((card) => card.id !== target.id && card.field === target.field)).slice(0, 3);
      if (distractors.length < 3) {
        const extras = shuffleWith(ALL_CARDS.filter((card) => card.id !== target.id && !distractors.some((item) => item.id === card.id)));
        distractors = distractors.concat(extras.slice(0, 3 - distractors.length));
      }
      const optionIds = shuffleWith([target.id].concat(distractors.map((card) => card.id)));
      return { targetId: target.id, options: optionIds, chosen: null, isCorrect: null };
    });
    ui.quizRound = { items: items, index: 0, answered: 0, correct: 0, finished: false };
  }

  function quizEmptyMarkup() {
    const empty = emptyQuizState();
    return empty ? emptyStateHTML(empty) : '';
  }

  function renderQuiz() {
    const container = $('#quiz-content');
    if (!container) return;
    renderQuizLifetime();
    const round = ui.quizRound;
    if (!round) {
      container.innerHTML = quizEmptyMarkup();
      return;
    }
    if (round.finished) {
      container.innerHTML = quizResultHTML(round);
      return;
    }
    const question = round.items[round.index];
    if (!question) {
      ui.quizRound = null;
      startNewQuiz();
      renderQuiz();
      return;
    }
    const target = CARD_BY_ID.get(question.targetId);
    const answered = question.chosen !== null;
    const letters = ['A', 'B', 'C', 'D'];
    const progress = ((round.index + (answered ? 1 : 0)) / round.items.length) * 100;
    const optionsHTML = question.options.map((optionId, index) => {
      const optionCard = CARD_BY_ID.get(optionId);
      const correct = answered && optionId === question.targetId;
      const wrong = answered && optionId === question.chosen && !question.isCorrect;
      const classes = 'quiz-option' + (correct ? ' is-correct' : '') + (wrong ? ' is-wrong' : '');
      const mark = correct ? '<i class="ph-fill ph-check" aria-hidden="true"></i>' : (wrong ? '<i class="ph ph-x" aria-hidden="true"></i>' : '');
      return '<button type="button" class="' + classes + '" data-action="choose-option" data-option="' + optionId + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="option-key" aria-hidden="true">' + letters[index] + '</span>' +
        '<span class="option-text">' + escapeHTML(optionCard.title) + '</span>' +
        '<span class="option-mark" aria-hidden="true">' + mark + '</span>' +
      '</button>';
    }).join('');
    const feedbackHTML = answered
      ? '<div class="quiz-feedback' + (question.isCorrect ? ' is-correct' : '') + '" role="status">' +
          '<h3><i class="' + (question.isCorrect ? 'ph-fill ph-check-circle' : 'ph ph-arrow-counter-clockwise') + '" aria-hidden="true"></i>' + (question.isCorrect ? '辨认正确' : '再对照一下') + '</h3>' +
          '<p><strong>' + escapeHTML(target.title) + '</strong>：' + escapeHTML(target.essence) + '</p>' +
        '</div>'
      : '';
    const isLast = round.index === round.items.length - 1;
    container.innerHTML = '<article class="quiz-card">' +
        '<div class="quiz-topline" aria-hidden="true"><div class="quiz-topline-fill" style="width:' + progress + '%"></div></div>' +
        '<div class="quiz-body">' +
          '<div class="quiz-meta"><span>问题 <strong>' + pad2(round.index + 1) + '</strong> / ' + pad2(round.items.length) + ' · ' + escapeHTML(target.field) + '</span><span>本轮已答对 ' + round.correct + ' / ' + round.answered + '</span></div>' +
          '<p class="quiz-prompt-label">哪一理论最符合以下核心线索？</p>' +
          '<h2 class="quiz-clue">' + escapeHTML(target.clue) + '</h2>' +
          '<div class="quiz-options" role="group" aria-label="选项">' + optionsHTML + '</div>' +
          feedbackHTML +
          '<div class="quiz-actions">' +
            '<span class="quiz-hint">' + (answered ? (isLast ? '按 Enter 查看本轮结果' : '按 Enter 进入下一题') : '点击选项或按 1–4 作答') + '</span>' +
            (answered ? '<button type="button" class="btn btn-primary" data-action="quiz-next"><span>' + (isLast ? '查看本轮结果' : '下一题') + '</span><i class="ph ph-arrow-right" aria-hidden="true"></i></button>' : '') +
          '</div>' +
        '</div>' +
      '</article>';
    container.classList.remove('is-result');
  }

  function quizResultHTML(round) {
    const total = round.items.length;
    const percent = total ? Math.round((round.correct / total) * 100) : 0;
    const wrongItems = round.items.filter((item) => !item.isCorrect);
    const offset = RING_CIRCUMFERENCE * (1 - percent / 100);
    let heading = '这组值得再翻一次卡';
    if (percent === 100) heading = '全部辨认正确';
    else if (percent >= 80) heading = '轮廓已经清晰';
    else if (percent >= 60) heading = '基础不错，再磨一磨';
    let copy = '本轮答对 ' + round.correct + ' / ' + total + ' 题。';
    if (wrongItems.length) copy += '错题已列在下面：回到卡片里核对要义、误区与反驳，比只记正确答案更有效。';
    else copy += '四种相近理论都没有混淆。可以再测一组，或回学习卡继续巩固。';
    const wrongHTML = wrongItems.length
      ? '<div class="result-wrong-list" aria-label="本轮错题">' + wrongItems.map((item) => {
          const card = CARD_BY_ID.get(item.targetId);
          return '<button type="button" class="result-wrong-item" data-action="quiz-review-one" data-id="' + card.id + '"><span>' + escapeHTML(card.title) + '</span><span>去复习 →</span></button>';
        }).join('') + '</div>'
      : '';
    return '<article class="quiz-result-card">' +
        '<div class="result-ring" role="img" aria-label="本轮正确率 ' + percent + '%">' +
          '<svg viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle class="ring-track" cx="50" cy="50" r="42"></circle>' +
            '<circle class="ring-value" cx="50" cy="50" r="42" stroke-dasharray="' + RING_CIRCUMFERENCE + '" stroke-dashoffset="' + offset + '"></circle>' +
          '</svg>' +
          '<div class="result-ring-label"><strong>' + percent + '%</strong><span>本轮正确率</span></div>' +
        '</div>' +
        '<div class="result-copy">' +
          '<h2>' + heading + '</h2>' +
          '<p>' + escapeHTML(copy) + '</p>' +
          wrongHTML +
          '<div class="result-actions">' +
            actionHTML('再测一组', 'quiz-restart', {}, 'primary', 'ph-arrows-clockwise') +
            (wrongItems.length ? actionHTML('从第一道错题开始复习', 'quiz-review-wrong', {}, 'outline') : '') +
            actionHTML('返回学习卡', 'switch-view', { view: 'study' }, 'outline') +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function chooseOption(optionId) {
    const round = ui.quizRound;
    if (!round || round.finished) return;
    const question = round.items[round.index];
    if (!question || question.chosen !== null || !question.options.includes(optionId)) return;
    question.chosen = optionId;
    question.isCorrect = optionId === question.targetId;
    round.answered += 1;
    if (question.isCorrect) round.correct += 1;
    state.quiz.total += 1;
    if (question.isCorrect) state.quiz.correct += 1;
    adjustHistory(dateKey(), 'quiz', 1, question.isCorrect ? 1 : 0);
    saveState();
    renderQuiz();
    renderSidebar();
  }

  function nextQuiz() {
    const round = ui.quizRound;
    if (!round || round.finished) return;
    const question = round.items[round.index];
    if (!question || question.chosen === null) return;
    if (round.index + 1 < round.items.length) {
      round.index += 1;
      renderQuiz();
      const stage = $('#quiz-content');
      if (stage) {
        const top = stage.getBoundingClientRect().top + window.scrollY - 120;
        if (window.scrollY > top) window.scrollTo({ top: top, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
      }
    } else {
      round.finished = true;
      renderQuiz();
    }
  }

  /* ---------- Settings & data ---------- */

  function settingsHTML() {
    const learned = Object.keys(state.progress).length;
    const mastered = ALL_CARDS.filter((card) => state.progress[card.id] && state.progress[card.id].status === 'mastered').length;
    const totalReviews = Object.values(state.history).reduce((sum, record) => sum + record.reviews, 0);
    const accuracy = state.quiz.total ? Math.round((state.quiz.correct / state.quiz.total) * 100) + '%' : '尚无记录';
    return '<div class="modal-topbar">' +
        '<div><span class="dialog-kicker">PREFERENCES & DATA</span><h2 id="settings-dialog-title">设置与学习数据</h2></div>' +
        '<div class="dialog-actions"><button type="button" class="icon-btn" data-action="close-dialog" data-dialog="settings-dialog" aria-label="关闭设置"><i class="ph ph-x" aria-hidden="true"></i></button></div>' +
      '</div>' +
      '<div class="modal-scroll">' +
        '<section class="settings-section">' +
          '<div><h3>阅读外观</h3><p class="settings-desc">浅色像冷纸阅读室，深色适合夜间研习。选择会随学习记录保存在本机。</p></div>' +
          '<div class="segmented" role="group" aria-label="主题">' +
            '<button type="button" data-action="set-theme" data-theme="light" aria-pressed="' + (state.theme === 'light') + '">纸面</button>' +
            '<button type="button" data-action="set-theme" data-theme="dark" aria-pressed="' + (state.theme === 'dark') + '">夜读</button>' +
          '</div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div><h3>每日目标</h3><p class="settings-desc">翻卡评分与测验作答都计入今日练习；完成目标后仍可继续自由研习。</p></div>' +
          '<div class="segmented" role="group" aria-label="每日练习目标">' +
            [8, 12, 20].map((goal) => '<button type="button" data-action="set-goal" data-goal="' + goal + '" aria-pressed="' + (state.dailyGoal === goal) + '">' + goal + ' 次</button>').join('') +
          '</div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div><h3>学习数据</h3><p class="settings-desc">进度、收藏与统计储存在当前浏览器；导出 JSON 可在其他设备导入。</p></div>' +
          '<div>' +
            '<p class="data-summary">已开始 <strong>' + learned + '</strong> / ' + ALL_CARDS.length + ' 个理论 · 已掌握 <strong>' + mastered + '</strong> · 收藏 <strong>' + state.favorites.length + '</strong><br>累计翻卡评分 <strong>' + totalReviews + '</strong> 次 · 测验正确率 <strong>' + accuracy + '</strong></p>' +
            '<div class="settings-control-row">' +
              '<button type="button" class="btn btn-outline" data-action="export-data"><i class="ph ph-download-simple" aria-hidden="true"></i>导出进度</button>' +
              '<button type="button" class="btn btn-outline" data-action="import-data"><i class="ph ph-upload-simple" aria-hidden="true"></i>导入 JSON</button>' +
              '<input type="file" id="import-file" accept="application/json,.json" hidden>' +
              '<button type="button" class="btn btn-outline danger-btn" id="reset-progress-btn" data-action="reset-progress"><i class="ph ph-trash" aria-hidden="true"></i>清空学习记录</button>' +
            '</div>' +
            '<p class="settings-note">清空会移除评分、收藏、测验统计与打卡记录，但保留主题与每日目标。需要备份时请先导出。</p>' +
            '<p class="settings-inline-status" id="settings-inline-status" role="status" aria-live="polite"></p>' +
          '</div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div><h3>快捷键</h3><p class="settings-desc">不用鼠标也能完成一次主动回忆。</p></div>' +
          '<div class="shortcut-grid">' +
            [['翻面 / 显示答案', ['Space']], ['上一张 / 下一张', ['←', '→']], ['生疏 / 模糊 / 掌握', ['1', '2', '3']], ['收藏当前卡片', ['S']], ['测验作答', ['1', '2', '3', '4']], ['测验下一题', ['Enter']]].map((row) =>
              '<div class="shortcut-row"><span>' + row[0] + '</span><span class="shortcut-keys">' + row[1].map((key) => '<kbd>' + key + '</kbd>').join('') + '</span></div>'
            ).join('') +
          '</div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div><h3>关于这套卡片</h3><p class="settings-desc">版本 1.0 · 离线可用</p></div>' +
          '<p class="about-copy">收录 <strong>' + ALL_CARDS.length + '</strong> 个哲学理论，横跨 8 个领域与 5 个时代；每张卡都含一句话要义、三条核心主张、常见误区、反驳与争点、例子与思想家／文本。<br>内容是一张思想地图，不是考试大纲。遇到重要理论，请顺着代表文本继续追问。卡片托管在 GitHub Pages，无账号、无追踪；离线访问由浏览器缓存提供。</p>' +
        '</section>' +
      '</div>';
  }

  function renderSettingsHTML() {
    const dialog = $('#settings-dialog');
    if (dialog) dialog.innerHTML = settingsHTML();
  }

  function syncSettingsUI() {
    const dialog = $('#settings-dialog');
    if (!dialog) return;
    $$('[data-action="set-theme"]', dialog).forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.theme === state.theme)));
    $$('[data-action="set-goal"]', dialog).forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.goal) === state.dailyGoal)));
    const resetButton = $('#reset-progress-btn', dialog);
    if (resetButton) {
      resetButton.innerHTML = '<i class="ph ' + (ui.confirmReset ? 'ph-warning-circle' : 'ph-trash') + '" aria-hidden="true"></i>' + (ui.confirmReset ? '再点一次确认清空' : '清空学习记录');
    }
  }

  function setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') return;
    state.theme = theme;
    saveState();
    syncThemeUI();
    syncSettingsUI();
  }

  function setGoal(goal) {
    if (![8, 12, 20].includes(goal)) return;
    state.dailyGoal = goal;
    saveState();
    syncSettingsUI();
    if (state.view === 'study' && state.scope === 'today') {
      rebuildDeck(true);
      ui.flipped = false;
      renderCard();
      syncStudyControls();
    }
    renderSidebar();
  }

  function showInlineSettingsStatus(message) {
    const element = $('#settings-inline-status');
    if (!element) {
      showToast(message, { duration: 2600 });
      return;
    }
    element.textContent = message;
    window.clearTimeout(ui.toastTimer);
    ui.toastTimer = window.setTimeout(() => {
      if (element.isConnected) element.textContent = '';
    }, 3600);
  }

  function exportData() {
    const payload = {
      app: 'philosophia',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        progress: state.progress,
        favorites: state.favorites,
        history: state.history,
        quiz: state.quiz,
        dailyGoal: state.dailyGoal,
        theme: state.theme
      }
    };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'philosophia-progress-' + dateKey() + '.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showInlineSettingsStatus('已生成进度备份文件，请查看浏览器下载。');
    } catch (error) {
      showInlineSettingsStatus('导出失败：当前浏览器不支持文件下载。');
    }
  }

  function restartQuizIfNeeded() {
    ui.quizRound = null;
    if (state.view === 'quiz') {
      startNewQuiz();
      renderQuiz();
    }
  }

  async function handleImportFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      if (file.size > 1.5 * 1024 * 1024) throw new Error('文件过大');
      const text = await file.text();
      const parsed = JSON.parse(text);
      const source = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
      if (!source || typeof source !== 'object' || Array.isArray(source) || (!source.progress && !source.history && !source.favorites && !source.quiz)) {
        throw new Error('格式不符');
      }
      if (source.progress) state.progress = normalizeProgress(source.progress);
      if (Array.isArray(source.favorites)) state.favorites = normalizeFavorites(source.favorites);
      if (source.history) state.history = normalizeHistory(source.history);
      if (source.quiz) state.quiz = normalizeQuiz(source.quiz);
      if ([8, 12, 20].includes(source.dailyGoal)) state.dailyGoal = source.dailyGoal;
      if (source.theme === 'light' || source.theme === 'dark') state.theme = source.theme;
      state.scope = 'all';
      state.category = 'all';
      state.era = 'all';
      state.shuffle = false;
      state.currentId = null;
      ui.pos = 0;
      ui.flipped = false;
      ui.undo = null;
      ui.quizRound = null;
      rebuildDeck(false);
      saveState();
      syncThemeUI();
      renderSidebar();
      renderChrome();
      renderSettingsHTML();
      if (state.view === 'study') {
        renderCard();
        syncStudyControls();
      } else if (state.view === 'library') {
        renderLibrary({ animate: true });
      } else {
        startNewQuiz();
        renderQuiz();
      }
      const dialog = $('#settings-dialog');
      closeDialog(dialog);
      showToast('学习数据已导入', { duration: 2800 });
    } catch (error) {
      showInlineSettingsStatus('导入失败：请选择由思辨卡导出的进度 JSON 文件。');
    } finally {
      input.value = '';
    }
  }

  function resetProgress() {
    if (!ui.confirmReset) {
      ui.confirmReset = true;
      syncSettingsUI();
      window.clearTimeout(ui.confirmTimer);
      ui.confirmTimer = window.setTimeout(() => {
        ui.confirmReset = false;
        syncSettingsUI();
      }, 4500);
      return;
    }
    window.clearTimeout(ui.confirmTimer);
    ui.confirmReset = false;
    state.progress = {};
    state.favorites = [];
    state.history = {};
    state.quiz = { total: 0, correct: 0 };
    state.scope = 'all';
    state.shuffle = false;
    state.currentId = null;
    ui.pos = 0;
    ui.flipped = false;
    ui.undo = null;
    ui.quizRound = null;
    rebuildDeck(false);
    saveState();
    closeDialog($('#settings-dialog'));
    if (state.view === 'study') {
      renderCard();
      syncStudyControls();
    } else if (state.view === 'quiz') {
      startNewQuiz();
      renderQuiz();
    } else {
      renderLibrary({ animate: true });
    }
    renderSidebar();
    renderChrome();
    showToast('学习记录已清空', { duration: 2600 });
  }

  /* ---------- Events ---------- */

  function handleAction(actionElement) {
    const action = actionElement.dataset.action;
    const data = actionElement.dataset;
    if (action === 'switch-view') {
      setView(data.view);
      return;
    }
    if (action === 'open-sidebar') { openSidebar(); return; }
    if (action === 'close-sidebar') { closeSidebar(); return; }
    if (action === 'toggle-theme') { setTheme(state.theme === 'dark' ? 'light' : 'dark'); return; }
    if (action === 'open-settings') { openSettings(); return; }
    if (action === 'close-dialog') { closeDialog($('#' + data.dialog)); return; }
    if (action === 'toggle-shuffle') { toggleShuffle(); return; }
    if (action === 'prev-card') { goToOffset(-1); return; }
    if (action === 'next-card') { goToOffset(1); return; }
    if (action === 'flip') { flipCard(); return; }
    if (action === 'rate') { applyRating(Number(data.rating)); return; }
    if (action === 'undo-rating') { undoLastRating(); return; }
    if (action === 'toggle-star') { toggleStar(data.id); return; }
    if (action === 'set-scope') { setScope(data.scope); return; }
    if (action === 'set-category') { setCategory(data.category); return; }
    if (action === 'set-era') { setEra(data.era); return; }
    if (action === 'clear-era') { clearEra(); return; }
    if (action === 'clear-search') {
      state.libraryQuery = '';
      const input = $('#library-search');
      if (input) { input.value = ''; input.focus(); }
      saveState();
      renderLibrary({ animate: false });
      return;
    }
    if (action === 'library-reset') {
      state.libraryQuery = '';
      state.libraryStatus = 'all';
      state.category = 'all';
      state.era = 'all';
      saveState();
      rebuildDeck(true);
      renderLibrary({ animate: true });
      renderSidebar();
      renderChrome();
      return;
    }
    if (action === 'open-theory') { openTheoryDialog(data.id); return; }
    if (action === 'study-this') { openInStudy(data.id, false); return; }
    if (action === 'choose-option') { chooseOption(data.option); return; }
    if (action === 'quiz-next') { nextQuiz(); return; }
    if (action === 'quiz-restart') { startNewQuiz(); renderQuiz(); return; }
    if (action === 'quiz-review-wrong') {
      const round = ui.quizRound;
      const firstWrong = round ? round.items.find((item) => !item.isCorrect) : null;
      if (firstWrong) {
        ui.quizRound = null;
        openInStudy(firstWrong.targetId, true);
      }
      return;
    }
    if (action === 'quiz-review-one') {
      ui.quizRound = null;
      openInStudy(data.id, true);
      return;
    }
    if (action === 'set-theme') { setTheme(data.theme); return; }
    if (action === 'set-goal') { setGoal(Number(data.goal)); return; }
    if (action === 'export-data') { exportData(); return; }
    if (action === 'import-data') {
      const fileInput = $('#import-file');
      if (fileInput) fileInput.click();
      return;
    }
    if (action === 'reset-progress') { resetProgress(); return; }
  }

  function handleClick(event) {
    const actionElement = event.target.closest('[data-action]');
    if (actionElement) {
      if (actionElement.disabled) return;
      if (actionElement.tagName === 'A') event.preventDefault();
      handleAction(actionElement);
      return;
    }
    if (event.target.closest('#flashcard')) {
      flipCard();
    }
  }

  function handleInput(event) {
    if (event.target && event.target.id === 'library-search') {
      state.libraryQuery = event.target.value.slice(0, 100);
      saveStateSoon();
      const clear = $('#search-clear');
      if (clear) clear.hidden = !state.libraryQuery;
      renderLibrary({ animate: false });
    }
  }

  function handleChange(event) {
    if (event.target && event.target.id === 'library-status') {
      state.libraryStatus = event.target.value;
      saveState();
      renderLibrary({ animate: true });
      return;
    }
    if (event.target && event.target.id === 'import-file') {
      handleImportFile(event);
    }
  }

  function handleKeydown(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    const key = event.key;
    const lower = key.toLowerCase();

    if (state.view === 'library') return;

    if (state.view === 'study') {
      const onCard = target && target.closest && Boolean(target.closest('#flashcard'));
      const onBody = target === document.body || target === document.documentElement;
      if ((key === ' ' || key === 'Enter') && (onCard || onBody) && !(target.closest && target.closest('button'))) {
        event.preventDefault();
        flipCard();
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        if (ui.deck.length > 1) {
          event.preventDefault();
          goToOffset(key === 'ArrowLeft' ? -1 : 1);
        }
        return;
      }
      if (lower === 's' && currentCard() && !event.repeat) {
        event.preventDefault();
        toggleStar(currentCard().id);
        return;
      }
      if (ui.flipped && ['1', '2', '3'].includes(key)) {
        event.preventDefault();
        applyRating(Number(key));
      }
      return;
    }

    if (state.view === 'quiz') {
      const round = ui.quizRound;
      if (!round || round.finished) return;
      const question = round.items[round.index];
      if (!question) return;
      if (question.chosen === null) {
        let index = -1;
        if (['1', '2', '3', '4'].includes(key)) index = Number(key) - 1;
        else if (['a', 'b', 'c', 'd'].includes(lower)) index = ['a', 'b', 'c', 'd'].indexOf(lower);
        if (index >= 0 && index < question.options.length) {
          event.preventDefault();
          chooseOption(question.options[index]);
        }
      } else if (key === 'Enter' && !event.repeat) {
        event.preventDefault();
        nextQuiz();
      }
    }
  }

  function bindEvents() {
    document.addEventListener('click', handleClick);
    document.addEventListener('input', handleInput);
    document.addEventListener('change', handleChange);
    document.addEventListener('keydown', handleKeydown);

    ['theory-dialog', 'settings-dialog'].forEach((id) => {
      const dialog = $('#' + id);
      if (!dialog) return;
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => {
        if (id === 'settings-dialog') {
          ui.confirmReset = false;
          window.clearTimeout(ui.confirmTimer);
          window.clearTimeout(ui.toastTimer);
        }
      });
    });

    mobileMedia = window.matchMedia('(max-width: 1024px)');
    const onMediaChange = () => {
      const sidebar = $('#sidebar');
      if (!sidebar) return;
      if (mobileMedia.matches) {
        if (!ui.sidebarOpen) sidebar.inert = true;
      } else {
        ui.sidebarOpen = false;
        sidebar.inert = false;
        sidebar.classList.remove('is-open');
        $('#sidebar-overlay').classList.remove('is-visible');
        document.body.style.overflow = '';
      }
    };
    if (mobileMedia.addEventListener) mobileMedia.addEventListener('change', onMediaChange);
    else if (mobileMedia.addListener) mobileMedia.addListener(onMediaChange);
    onMediaChange();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  function init() {
    if (!ALL_CARDS.length) {
      document.body.innerHTML = '<main style="max-width:640px;margin:80px auto;padding:24px;font-family:serif"><h1>卡片数据未能载入</h1><p>请刷新页面重试。</p></main>';
      return;
    }
    bindEvents();
    syncThemeUI();
    rebuildDeck(true);
    renderChrome();
    renderSidebar();
    if (state.view === 'study') {
      renderCard();
      syncStudyControls();
    } else if (state.view === 'library') {
      renderLibrary({ animate: true });
    } else {
      startNewQuiz();
      renderQuiz();
    }
    registerServiceWorker();
    if (!storageOK) {
      window.setTimeout(() => showToast('本地存储不可用，本次学习进度不会在刷新后保留。', { duration: 5000 }), 500);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

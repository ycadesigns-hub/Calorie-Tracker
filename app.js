// ===== CalTrack — Calorie Tracker App =====
// Vanilla JS with localStorage persistence

(function () {
  'use strict';

  // ===== CONSTANTS =====
  const STORAGE_KEYS = {
    entries: 'caltrack_entries',
    goal: 'caltrack_goal',
  };

  const DEFAULT_GOAL = 2000;
  const CIRCUMFERENCE = 2 * Math.PI * 80; // ring radius = 80

  // Recommended daily intake for macro bars (for visual progress)
  const MACRO_TARGETS = {
    protein: 150, // grams
    carbs: 250,
    fat: 65,
    fiber: 30,
  };

  // ===== STATE =====
  let currentDate = getTodayString();
  let activeFilter = 'all';
  let deleteTargetId = null;

  // ===== DOM ELEMENTS =====
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    // Date navigator
    prevDay: $('#prevDay'),
    nextDay: $('#nextDay'),
    dateDisplay: $('#dateDisplay'),

    // Goal
    goalInput: $('#goalInput'),

    // Ring
    ringProgress: $('#ringProgress'),
    ringCalories: $('#ringCalories'),

    // Summary
    summaryGoal: $('#summaryGoal'),
    summaryConsumed: $('#summaryConsumed'),
    summaryRemaining: $('#summaryRemaining'),

    // Macros
    macroProtein: $('#macroProtein'),
    macroCarbs: $('#macroCarbs'),
    macroFat: $('#macroFat'),
    macroFiber: $('#macroFiber'),
    proteinBar: $('#proteinBar'),
    carbsBar: $('#carbsBar'),
    fatBar: $('#fatBar'),
    fiberBar: $('#fiberBar'),

    // Weekly chart
    weeklyChart: $('#weeklyChart'),

    // Entries
    entriesList: $('#entriesList'),
    emptyState: $('#emptyState'),
    entryCount: $('#entryCount'),

    // Meal filter pills
    mealCategories: $('#mealCategories'),
    countAll: $('#countAll'),
    countBreakfast: $('#countBreakfast'),
    countLunch: $('#countLunch'),
    countDinner: $('#countDinner'),
    countSnack: $('#countSnack'),

    // FAB
    fabAdd: $('#fabAdd'),

    // Add food modal
    addFoodModal: $('#addFoodModal'),
    modalClose: $('#modalClose'),
    foodForm: $('#foodForm'),
    foodName: $('#foodName'),
    foodCalories: $('#foodCalories'),
    foodServing: $('#foodServing'),
    foodProtein: $('#foodProtein'),
    foodCarbs: $('#foodCarbs'),
    foodFat: $('#foodFat'),
    foodFiber: $('#foodFiber'),
    mealTypeSelector: $('#mealTypeSelector'),
    submitFood: $('#submitFood'),

    // Confirm delete
    confirmDelete: $('#confirmDelete'),
    confirmFoodName: $('#confirmFoodName'),
    cancelDelete: $('#cancelDelete'),
    confirmDeleteBtn: $('#confirmDeleteBtn'),

    // Toasts
    toastContainer: $('#toastContainer'),
  };

  // ===== UTILITY FUNCTIONS =====

  function getTodayString() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
  }

  function formatNumber(num) {
    return num.toLocaleString('en-US');
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
  }

  function shiftDate(dateStr, days) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }

  function isToday(dateStr) {
    return dateStr === getTodayString();
  }

  // ===== LOCAL STORAGE =====

  function loadEntries() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.entries);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  function saveEntries(allEntries) {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(allEntries));
  }

  function getEntriesForDate(dateStr) {
    const all = loadEntries();
    return all[dateStr] || [];
  }

  function addEntry(dateStr, entry) {
    const all = loadEntries();
    if (!all[dateStr]) all[dateStr] = [];
    all[dateStr].push(entry);
    saveEntries(all);
  }

  function removeEntry(dateStr, entryId) {
    const all = loadEntries();
    if (all[dateStr]) {
      all[dateStr] = all[dateStr].filter((e) => e.id !== entryId);
      if (all[dateStr].length === 0) delete all[dateStr];
      saveEntries(all);
    }
  }

  function loadGoal() {
    const val = localStorage.getItem(STORAGE_KEYS.goal);
    return val ? parseInt(val, 10) : DEFAULT_GOAL;
  }

  function saveGoal(val) {
    localStorage.setItem(STORAGE_KEYS.goal, val.toString());
  }

  // ===== TOAST NOTIFICATIONS =====

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    toast.innerHTML = `<span>${icons[type] || '✓'}</span> ${message}`;

    els.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  // ===== DATE NAVIGATION =====

  function updateDateDisplay() {
    const formatted = formatDate(currentDate);
    const todayBadge = isToday(currentDate)
      ? '<span class="today-badge">Today</span>'
      : '';
    els.dateDisplay.innerHTML = formatted + todayBadge;

    // Update section title
    const sectionTitle = document.querySelector('.section-title');
    if (isToday(currentDate)) {
      sectionTitle.textContent = "Today's Log";
    } else {
      const d = new Date(currentDate + 'T00:00:00');
      sectionTitle.textContent = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }) + ' Log';
    }
  }

  function navigateDate(direction) {
    currentDate = shiftDate(currentDate, direction);
    updateDateDisplay();
    refreshAll();
  }

  // ===== CALORIE RING =====

  function updateRing(consumed, goal) {
    const pct = Math.min(consumed / goal, 1.5); // clamp at 150%
    const offset = CIRCUMFERENCE - pct * CIRCUMFERENCE;

    els.ringProgress.style.strokeDasharray = CIRCUMFERENCE;
    els.ringProgress.style.strokeDashoffset = Math.max(offset, 0);

    const isOver = consumed > goal;
    els.ringProgress.classList.toggle('over-limit', isOver);
    els.ringCalories.classList.toggle('over-limit', isOver);
    els.ringCalories.textContent = formatNumber(consumed);

    // Summary
    els.summaryGoal.textContent = formatNumber(goal);
    els.summaryConsumed.textContent = formatNumber(consumed);

    const remaining = goal - consumed;
    els.summaryRemaining.textContent = isOver
      ? '+' + formatNumber(Math.abs(remaining))
      : formatNumber(remaining);
    els.summaryRemaining.classList.toggle('over', isOver);
  }

  // ===== MACROS =====

  function updateMacros(entries) {
    const totals = { protein: 0, carbs: 0, fat: 0, fiber: 0 };

    entries.forEach((e) => {
      totals.protein += e.protein || 0;
      totals.carbs += e.carbs || 0;
      totals.fat += e.fat || 0;
      totals.fiber += e.fiber || 0;
    });

    els.macroProtein.textContent = `${Math.round(totals.protein)}g`;
    els.macroCarbs.textContent = `${Math.round(totals.carbs)}g`;
    els.macroFat.textContent = `${Math.round(totals.fat)}g`;
    els.macroFiber.textContent = `${Math.round(totals.fiber)}g`;

    // Progress bars (percentage of recommended daily)
    const proteinPct = Math.min((totals.protein / MACRO_TARGETS.protein) * 100, 100);
    const carbsPct = Math.min((totals.carbs / MACRO_TARGETS.carbs) * 100, 100);
    const fatPct = Math.min((totals.fat / MACRO_TARGETS.fat) * 100, 100);
    const fiberPct = Math.min((totals.fiber / MACRO_TARGETS.fiber) * 100, 100);

    els.proteinBar.style.width = proteinPct + '%';
    els.carbsBar.style.width = carbsPct + '%';
    els.fatBar.style.width = fatPct + '%';
    els.fiberBar.style.width = fiberPct + '%';
  }

  // ===== WEEKLY CHART =====

  function updateWeeklyChart() {
    const goal = loadGoal();
    const today = getTodayString();

    // Get last 7 days starting from currentDate
    const days = [];
    for (let i = 6; i >= 0; i--) {
      days.push(shiftDate(currentDate, -i));
    }

    const allEntries = loadEntries();
    let maxCal = goal;

    const dayData = days.map((d) => {
      const entries = allEntries[d] || [];
      const total = entries.reduce((sum, e) => sum + (e.calories || 0), 0);
      if (total > maxCal) maxCal = total;
      return { date: d, total, isToday: d === today };
    });

    const chartMax = maxCal * 1.15;

    els.weeklyChart.innerHTML = dayData
      .map((d) => {
        const heightPct = chartMax > 0 ? (d.total / chartMax) * 100 : 0;
        const dayLabel = new Date(d.date + 'T00:00:00').toLocaleDateString(
          'en-US',
          { weekday: 'short' }
        );
        const isOver = d.total > goal;
        const todayClass = d.isToday ? ' today' : '';
        const overClass = isOver ? ' over' : '';

        return `
        <div class="chart-bar-wrapper">
          <div class="chart-bar-value">${d.total > 0 ? formatNumber(d.total) : ''}</div>
          <div class="chart-bar-track">
            <div class="chart-bar${todayClass}${overClass}" style="height: ${heightPct}%"></div>
          </div>
          <div class="chart-bar-day${todayClass}">${dayLabel}</div>
        </div>
      `;
      })
      .join('');
  }

  // ===== FOOD ENTRIES LIST =====

  function getFilteredEntries(entries) {
    if (activeFilter === 'all') return entries;
    return entries.filter((e) => e.meal === activeFilter);
  }

  function updateMealCounts(entries) {
    const counts = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
    entries.forEach((e) => {
      if (counts.hasOwnProperty(e.meal)) counts[e.meal]++;
    });

    els.countAll.textContent = entries.length;
    els.countBreakfast.textContent = counts.breakfast;
    els.countLunch.textContent = counts.lunch;
    els.countDinner.textContent = counts.dinner;
    els.countSnack.textContent = counts.snack;
  }

  function renderEntries(entries) {
    const filtered = getFilteredEntries(entries);

    // Update count
    els.entryCount.textContent = `${filtered.length} ${
      filtered.length === 1 ? 'entry' : 'entries'
    }`;

    if (filtered.length === 0) {
      els.entriesList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🍽️</div>
          <p>${
            activeFilter !== 'all'
              ? `No ${activeFilter} entries`
              : 'No meals logged yet'
          }</p>
          <p class="hint">Tap the + button to add a meal</p>
        </div>
      `;
      return;
    }

    const mealEmojis = {
      breakfast: '🌅',
      lunch: '☀️',
      dinner: '🌙',
      snack: '🍪',
    };

    els.entriesList.innerHTML = filtered
      .sort((a, b) => b.timestamp - a.timestamp)
      .map(
        (entry, i) => `
        <div class="food-entry" style="animation-delay: ${i * 0.05}s" data-id="${entry.id}">
          <div class="entry-meal-dot ${entry.meal}"></div>
          <div class="entry-info">
            <div class="entry-name">${escapeHtml(entry.name)}</div>
            <div class="entry-meta">
              <span>${mealEmojis[entry.meal] || ''} ${capitalize(entry.meal)}</span>
              ${entry.serving ? `<span>· ${escapeHtml(entry.serving)}</span>` : ''}
            </div>
          </div>
          <div class="entry-calories">${formatNumber(entry.calories)} <span>kcal</span></div>
          <button class="entry-delete" data-id="${entry.id}" data-name="${escapeHtml(entry.name)}" aria-label="Delete ${escapeHtml(entry.name)}">✕</button>
        </div>
      `
      )
      .join('');

    // Attach delete handlers
    els.entriesList.querySelectorAll('.entry-delete').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        openConfirmDelete(id, name);
      });
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // ===== REFRESH ALL =====

  function refreshAll() {
    const entries = getEntriesForDate(currentDate);
    const goal = loadGoal();
    const totalCalories = entries.reduce(
      (sum, e) => sum + (e.calories || 0),
      0
    );

    updateRing(totalCalories, goal);
    updateMacros(entries);
    updateMealCounts(entries);
    renderEntries(entries);
    updateWeeklyChart();
  }

  // ===== MODAL MANAGEMENT =====

  function openAddModal() {
    els.addFoodModal.classList.add('active');
    els.foodForm.reset();

    // Reset meal type selector
    els.mealTypeSelector.querySelectorAll('.meal-type-option').forEach((opt) => {
      opt.classList.remove('selected');
    });
    // Auto-select meal type based on time of day
    const hour = new Date().getHours();
    let autoMeal = 'snack';
    if (hour >= 5 && hour < 11) autoMeal = 'breakfast';
    else if (hour >= 11 && hour < 15) autoMeal = 'lunch';
    else if (hour >= 15 && hour < 21) autoMeal = 'dinner';

    const autoOption = els.mealTypeSelector.querySelector(
      `[data-meal="${autoMeal}"]`
    );
    if (autoOption) autoOption.classList.add('selected');

    setTimeout(() => els.foodName.focus(), 300);
  }

  function closeAddModal() {
    els.addFoodModal.classList.remove('active');
  }

  function openConfirmDelete(id, name) {
    deleteTargetId = id;
    els.confirmFoodName.textContent = name;
    els.confirmDelete.classList.add('active');
  }

  function closeConfirmDelete() {
    els.confirmDelete.classList.remove('active');
    deleteTargetId = null;
  }

  // ===== FORM SUBMISSION =====

  function handleFormSubmit(e) {
    e.preventDefault();

    const name = els.foodName.value.trim();
    const calories = parseInt(els.foodCalories.value, 10);

    if (!name) {
      showToast('Please enter a food name', 'error');
      els.foodName.focus();
      return;
    }

    if (!calories || calories <= 0) {
      showToast('Please enter valid calories', 'error');
      els.foodCalories.focus();
      return;
    }

    const selectedMeal = els.mealTypeSelector.querySelector(
      '.meal-type-option.selected'
    );
    const meal = selectedMeal ? selectedMeal.dataset.meal : 'snack';

    const entry = {
      id: generateId(),
      name,
      calories,
      meal,
      serving: els.foodServing.value.trim() || '',
      protein: parseFloat(els.foodProtein.value) || 0,
      carbs: parseFloat(els.foodCarbs.value) || 0,
      fat: parseFloat(els.foodFat.value) || 0,
      fiber: parseFloat(els.foodFiber.value) || 0,
      timestamp: Date.now(),
    };

    addEntry(currentDate, entry);
    closeAddModal();
    refreshAll();

    showToast(`${name} added — ${formatNumber(calories)} kcal`);
  }

  // ===== DELETE =====

  function handleDeleteConfirm() {
    if (deleteTargetId) {
      removeEntry(currentDate, deleteTargetId);
      closeConfirmDelete();
      refreshAll();
      showToast('Entry deleted', 'info');
    }
  }

  // ===== EVENT LISTENERS =====

  function initEventListeners() {
    // Date navigation
    els.prevDay.addEventListener('click', () => navigateDate(-1));
    els.nextDay.addEventListener('click', () => navigateDate(1));
    els.dateDisplay.addEventListener('click', () => {
      currentDate = getTodayString();
      updateDateDisplay();
      refreshAll();
    });

    // Goal input
    let goalTimeout;
    els.goalInput.addEventListener('input', () => {
      clearTimeout(goalTimeout);
      goalTimeout = setTimeout(() => {
        const val = parseInt(els.goalInput.value, 10);
        if (val && val >= 500 && val <= 10000) {
          saveGoal(val);
          refreshAll();
          showToast(`Goal set to ${formatNumber(val)} kcal`, 'info');
        }
      }, 600);
    });

    // FAB
    els.fabAdd.addEventListener('click', openAddModal);

    // Modal
    els.modalClose.addEventListener('click', closeAddModal);
    els.addFoodModal.addEventListener('click', (e) => {
      if (e.target === els.addFoodModal) closeAddModal();
    });

    // Meal type selector in form
    els.mealTypeSelector.querySelectorAll('.meal-type-option').forEach((opt) => {
      opt.addEventListener('click', () => {
        els.mealTypeSelector
          .querySelectorAll('.meal-type-option')
          .forEach((o) => o.classList.remove('selected'));
        opt.classList.add('selected');
      });
    });

    // Form submit
    els.foodForm.addEventListener('submit', handleFormSubmit);

    // Confirm delete
    els.cancelDelete.addEventListener('click', closeConfirmDelete);
    els.confirmDeleteBtn.addEventListener('click', handleDeleteConfirm);
    els.confirmDelete.addEventListener('click', (e) => {
      if (e.target === els.confirmDelete) closeConfirmDelete();
    });

    // Meal category filter pills
    els.mealCategories.querySelectorAll('.meal-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        els.mealCategories
          .querySelectorAll('.meal-pill')
          .forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeFilter = pill.dataset.filter;
        const entries = getEntriesForDate(currentDate);
        renderEntries(entries);
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.confirmDelete.classList.contains('active')) {
          closeConfirmDelete();
        } else if (els.addFoodModal.classList.contains('active')) {
          closeAddModal();
        }
      }

      // Ctrl/Cmd + N to add new entry
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        openAddModal();
      }
    });
  }

  // ===== INITIALIZE =====

  function init() {
    // Load goal
    const goal = loadGoal();
    els.goalInput.value = goal;

    // Set date display
    updateDateDisplay();

    // Initial render
    refreshAll();

    // Bind events
    initEventListeners();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

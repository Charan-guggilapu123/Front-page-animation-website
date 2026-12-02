(function () {
  'use strict';

  const section = document.getElementById('rose-garden-section');
  if (!section) return;

  const canvas = document.getElementById('garden-atmosphere');
  const context = canvas ? canvas.getContext('2d') : null;
  const awakenButton = document.getElementById('garden-awaken-button');
  const stageCaption = document.querySelector('#garden-stage-caption p');
  const monthLabel = document.getElementById('garden-calendar-month');
  const daysContainer = document.getElementById('garden-calendar-days');
  const selectedDateLabel = document.getElementById('garden-selected-date');
  const dateDescription = document.getElementById('garden-date-description');
  const birthdayButton = document.getElementById('garden-mark-birthday');
  const memoryForm = document.getElementById('garden-memory-form');
  const memoryInput = document.getElementById('garden-memory-note');
  const removeMemoryButton = document.getElementById('garden-remove-memory');
  const calendarStatus = document.getElementById('garden-calendar-status');
  const previousMonthButton = document.getElementById('garden-calendar-prev');
  const nextMonthButton = document.getElementById('garden-calendar-next');

  const storageKey = 'minni-eternal-rose-garden';
  const today = new Date();
  const state = {
    month: new Date(today.getFullYear(), today.getMonth(), 1),
    selectedDate: toDateKey(today),
    birthday: '',
    memories: {},
    isVisible: false,
    frame: 0,
    lastFrameTime: 0,
    width: 0,
    height: 0,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    petals: [],
    fireflies: []
  };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function toDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function isValidDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  function isValidBirthday(value) {
    if (typeof value !== 'string' || !/^\d{2}-\d{2}$/.test(value)) return false;
    const [month, day] = value.split('-').map(Number);
    const date = new Date(2000, month - 1, day);
    return date.getMonth() === month - 1 && date.getDate() === day;
  }

  function loadSavedDates() {
    if (typeof CONFIG !== 'undefined' && Array.isArray(CONFIG.gardenMemoryDates)) {
      CONFIG.gardenMemoryDates.forEach((entry) => {
        if (entry && isValidDateKey(entry.date) && typeof entry.note === 'string') {
          state.memories[entry.date] = entry.note.slice(0, 100);
        }
      });
    }

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new TypeError('Saved garden dates are not an object.');
      }

      if (isValidBirthday(parsed.birthday)) {
        state.birthday = parsed.birthday;
      }
      if (parsed.memories && typeof parsed.memories === 'object' && !Array.isArray(parsed.memories)) {
        Object.keys(parsed.memories).forEach((date) => {
          if (isValidDateKey(date) && typeof parsed.memories[date] === 'string') {
            state.memories[date] = parsed.memories[date].slice(0, 100);
          }
        });
      }
    } catch (error) {
      console.warn('Could not load saved rose garden dates:', error);
      calendarStatus.textContent = 'Saved dates could not be loaded in this browser.';
    }
  }

  function saveDates() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({
        birthday: state.birthday,
        memories: state.memories
      }));
      calendarStatus.textContent = 'Your garden dates are saved on this device.';
      return true;
    } catch (error) {
      console.warn('Could not save rose garden dates:', error);
      calendarStatus.textContent = 'Your date is here for now, but this browser could not save it.';
      return false;
    }
  }

  function renderCalendar() {
    const year = state.month.getFullYear();
    const month = state.month.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    monthLabel.textContent = state.month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    daysContainer.replaceChildren();

    for (let blank = 0; blank < firstWeekday; blank += 1) {
      const empty = document.createElement('span');
      empty.className = 'garden-day-empty';
      empty.setAttribute('aria-hidden', 'true');
      daysContainer.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const dateKey = toDateKey(date);
      const dayButton = document.createElement('button');
      const birthdayKey = `${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isBirthday = birthdayKey === state.birthday;
      const hasMemory = Object.prototype.hasOwnProperty.call(state.memories, dateKey);
      const isToday = dateKey === toDateKey(today);

      dayButton.type = 'button';
      dayButton.className = 'garden-day';
      dayButton.textContent = String(day);
      dayButton.setAttribute('aria-pressed', String(dateKey === state.selectedDate));
      dayButton.setAttribute('aria-label', [
        date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
        isToday ? 'today' : '',
        isBirthday ? 'Minni’s birthday' : '',
        hasMemory ? 'has a saved memory' : ''
      ].filter(Boolean).join(', '));

      if (isToday) dayButton.classList.add('is-today');
      if (isBirthday) dayButton.classList.add('is-birthday');
      if (hasMemory) dayButton.classList.add('is-memory');
      if (dateKey === state.selectedDate) dayButton.classList.add('is-selected');

      dayButton.addEventListener('click', () => {
        state.selectedDate = dateKey;
        calendarStatus.textContent = '';
        renderCalendar();
        renderSelectedDate();
      });
      daysContainer.appendChild(dayButton);
    }
  }

  function renderSelectedDate() {
    const [year, month, day] = state.selectedDate.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const birthdayKey = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isBirthday = birthdayKey === state.birthday;
    const memory = state.memories[state.selectedDate] || '';

    selectedDateLabel.textContent = date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    dateDescription.textContent = memory || (isBirthday
      ? 'The day the world became more beautiful.'
      : 'Every date can hold a little piece of forever.');
    birthdayButton.classList.toggle('is-marked', isBirthday);
    birthdayButton.textContent = isBirthday ? '♥ Her birthday is marked' : '♡ Mark as her birthday';
    memoryInput.value = memory;
    removeMemoryButton.hidden = !memory;
  }

  function moveMonth(amount) {
    state.month = new Date(state.month.getFullYear(), state.month.getMonth() + amount, 1);
    renderCalendar();
  }

  function awakenGarden() {
    section.classList.add('is-awake');
    awakenButton.innerHTML = '<span aria-hidden="true">✦</span> The garden is yours <span aria-hidden="true">✦</span>';
    awakenButton.setAttribute('aria-pressed', 'true');
    if (stageCaption) stageCaption.textContent = 'Every rose in this garden blooms for you, Minni.';
    awakenButton.disabled = true;
  }

  function resizeAtmosphere() {
    if (!canvas || !context) return;
    const bounds = section.getBoundingClientRect();
    state.width = bounds.width;
    state.height = section.offsetHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    state.petals = Array.from({ length: Math.min(30, Math.ceil(state.width / 38)) }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      size: 3 + Math.random() * 5,
      speed: 12 + Math.random() * 24,
      sway: Math.random() * Math.PI * 2,
      spin: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 1.1,
      opacity: 0.14 + Math.random() * 0.32,
      color: getThemeColor(Math.random() > 0.5 ? 'rose-shade-27' : 'rose-shade-15')
    }));

    state.fireflies = Array.from({ length: Math.min(34, Math.ceil(state.width / 34)) }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      size: 0.8 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.65,
      drift: 2 + Math.random() * 7
    }));
  }

  function drawPetal(petal, delta, elapsed) {
    petal.y += petal.speed * delta;
    petal.x += Math.sin(elapsed * 0.00055 + petal.sway) * 10 * delta;
    petal.spin += petal.spinSpeed * delta;
    if (petal.y > state.height + 12) {
      petal.y = -12;
      petal.x = Math.random() * state.width;
    }

    context.save();
    context.translate(petal.x, petal.y);
    context.rotate(petal.spin);
    context.globalAlpha = petal.opacity;
    context.fillStyle = petal.color;
    context.beginPath();
    context.moveTo(0, -petal.size);
    context.bezierCurveTo(petal.size * 0.9, -petal.size * 0.6, petal.size, petal.size * 0.55, 0, petal.size);
    context.bezierCurveTo(-petal.size, petal.size * 0.4, -petal.size * 0.7, -petal.size * 0.65, 0, -petal.size);
    context.fill();
    context.restore();
  }

  function drawFirefly(firefly, elapsed) {
    const glow = (Math.sin(elapsed * 0.001 * firefly.speed + firefly.phase) + 1) / 2;
    const x = firefly.x + Math.sin(elapsed * 0.00025 + firefly.phase) * firefly.drift;
    const y = firefly.y + Math.cos(elapsed * 0.0002 + firefly.phase) * firefly.drift * 0.7;
    const radius = firefly.size * (0.65 + glow * 0.8);

    context.save();
    context.globalAlpha = 0.13 + glow * 0.56;
    context.fillStyle = getThemeColor('champagne-shade-01');
    context.shadowColor = getThemeColor('gold-shade-10');
    context.shadowBlur = 7 + glow * 11;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function animateAtmosphere(timestamp) {
    if (!state.isVisible || document.hidden || reducedMotion || !context) {
      state.frame = 0;
      return;
    }
    const delta = state.lastFrameTime ? Math.min((timestamp - state.lastFrameTime) / 1000, 0.05) : 0;
    state.lastFrameTime = timestamp;
    context.clearRect(0, 0, state.width, state.height);

    state.petals.forEach((petal) => drawPetal(petal, delta, timestamp));
    state.fireflies.forEach((firefly) => drawFirefly(firefly, timestamp));
    state.frame = window.requestAnimationFrame(animateAtmosphere);
  }

  function startAtmosphere() {
    state.isVisible = true;
    resizeAtmosphere();
    if (!reducedMotion && !state.frame) {
      state.lastFrameTime = 0;
      state.frame = window.requestAnimationFrame(animateAtmosphere);
    }
  }

  function stopAtmosphere() {
    state.isVisible = false;
    state.lastFrameTime = 0;
    if (state.frame) {
      window.cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
  }

  function init() {
    loadSavedDates();
    renderCalendar();
    renderSelectedDate();

    previousMonthButton.addEventListener('click', () => moveMonth(-1));
    nextMonthButton.addEventListener('click', () => moveMonth(1));
    awakenButton.addEventListener('click', awakenGarden);

    birthdayButton.addEventListener('click', () => {
      const [year, month, day] = state.selectedDate.split('-').map(Number);
      const selectedBirthday = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      state.birthday = state.birthday === selectedBirthday ? '' : selectedBirthday;
      saveDates();
      renderCalendar();
      renderSelectedDate();
    });

    memoryForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const note = memoryInput.value.trim();
      if (!note) {
        calendarStatus.textContent = 'Write a little memory before saving.';
        memoryInput.focus();
        return;
      }
      state.memories[state.selectedDate] = note.slice(0, 100);
      saveDates();
      renderCalendar();
      renderSelectedDate();
    });

    removeMemoryButton.addEventListener('click', () => {
      delete state.memories[state.selectedDate];
      saveDates();
      renderCalendar();
      renderSelectedDate();
    });

    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      section.classList.add('garden-first-bloom');
      if (stageCaption) stageCaption.textContent = 'A single rose stirs beneath the midnight sky...';
      startAtmosphere();
      window.setTimeout(() => {
        if (section.classList.contains('garden-first-bloom') && !section.classList.contains('is-awake')) {
          section.classList.add('is-awake');
        }
      }, 1900);
      observer.unobserve(section);
    }, { threshold: 0.12 });
    observer.observe(section);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (state.frame) window.cancelAnimationFrame(state.frame);
        state.frame = 0;
        state.lastFrameTime = 0;
      } else if (state.isVisible && !reducedMotion && !state.frame) {
        state.frame = window.requestAnimationFrame(animateAtmosphere);
      }
    });

    window.addEventListener('resize', resizeAtmosphere, { passive: true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        if (state.isVisible) resizeAtmosphere();
      }).observe(section);
    }
  }

  window.addEventListener('DOMContentLoaded', init, { once: true });
})();

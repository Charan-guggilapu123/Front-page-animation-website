(function () {
  'use strict';

  const trigger = document.getElementById('hidden-access-trigger');
  const modal = document.getElementById('private-access-modal');
  const form = document.getElementById('private-access-form');
  const input = document.getElementById('private-access-password');
  const submitButton = document.getElementById('private-access-submit');
  const closeButton = document.getElementById('private-access-close');
  const feedback = document.getElementById('private-access-feedback');

  if (!trigger || !modal || !form || !input || !submitButton || !closeButton || !feedback) return;

  const animationSection = document.getElementById('animation-section');
  if (animationSection && 'IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(([entry]) => {
      trigger.hidden = !entry.isIntersecting;
    }, { threshold: 0 });
    sectionObserver.observe(animationSection);
  } else {
    trigger.hidden = false;
  }

  const settings = typeof CONFIG !== 'undefined' && CONFIG.privateAccess ? CONFIG.privateAccess : null;
  const maxAttempts = settings && Number.isInteger(settings.maxAttempts) && settings.maxAttempts > 0
    ? settings.maxAttempts
    : 5;
  const sessionKey = window.PRIVATE_PAGE_CONFIG && window.PRIVATE_PAGE_CONFIG.sessionKey;
  let attempts = 0;
  let returnFocus = null;
  let previousOverflow = '';

  if (!settings || settings.enabled !== true || !sessionKey) {
    trigger.hidden = true;
    if (!settings || !sessionKey) console.warn('Private access is not fully configured.');
    return;
  }

  function showModal() {
    returnFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    feedback.textContent = attempts >= maxAttempts
      ? 'This little space is taking a pause. Please try again later.'
      : '';
    input.disabled = attempts >= maxAttempts;
    submitButton.disabled = attempts >= maxAttempts;
    input.value = '';
    window.setTimeout(() => {
      if (modal.classList.contains('is-open') && !input.disabled) input.focus();
    }, 50);
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = previousOverflow;
    if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
  }

  function unlock(event) {
    event.preventDefault();
    if (attempts >= maxAttempts) return;

    if (typeof settings.password !== 'string' || settings.password.length === 0) {
      feedback.textContent = 'This little space is unavailable right now.';
      return;
    }

    if (input.value === settings.password) {
      try {
        window.sessionStorage.setItem(sessionKey, 'open');
      } catch (error) {
        console.warn('Could not start the private-area session:', error);
        feedback.textContent = 'This browser could not open the private area.';
        return;
      }

      window.location.assign(settings.privatePage);
      return;
    }

    attempts += 1;
    input.value = '';
    if (attempts >= maxAttempts) {
      feedback.textContent = 'This little space is taking a pause. Please try again later.';
      input.disabled = true;
      submitButton.disabled = true;
    } else {
      feedback.textContent = "That doesn't seem right. Please try again.";
      input.focus();
    }
  }

  trigger.addEventListener('click', showModal);
  closeButton.addEventListener('click', closeModal);
  form.addEventListener('submit', unlock);

  modal.addEventListener('click', (event) => {
    if (event.target === modal.querySelector('[data-private-access-close]')) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (!modal.classList.contains('is-open')) return;

    if (event.key === 'Escape') {
      closeModal();
      return;
    }

    if (event.key !== 'Tab') return;
    const focusable = Array.from(modal.querySelectorAll('button:not(:disabled), input:not(:disabled)'))
      .filter((element) => element.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
})();

(function () {
  'use strict';

  const config = window.PRIVATE_PAGE_CONFIG || {
    sessionKey: 'minni-private-area-open',
    publicPage: '../index.html'
  };
  let hasEntry = false;

  try {
    hasEntry = window.sessionStorage.getItem(config.sessionKey) === 'open';
    if (hasEntry && window.location.pathname.endsWith('/dashboard.html')) {
      window.sessionStorage.removeItem(config.sessionKey);
    }
  } catch (error) {
    console.warn('Could not verify the private-area visit:', error);
  }

  if (!hasEntry) {
    window.location.replace(config.publicPage);
    return;
  }

  document.body.classList.add('private-authorized');
  const themeColorMeta = document.getElementById('private-theme-color');
  if (themeColorMeta) {
    const themeColor = window.getComputedStyle(document.documentElement)
      .getPropertyValue('--color-private-background')
      .trim();
    if (themeColor) themeColorMeta.setAttribute('content', themeColor);
  }

  const sections = Array.from(document.querySelectorAll('.private-section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.private-nav a[href^="#"]'));

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          const isCurrent = link.hash === `#${entry.target.id}`;
          link.classList.toggle('is-current', isCurrent);
          if (isCurrent) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-30% 0px -55% 0px', threshold: 0 });

    sections.forEach((section) => observer.observe(section));
  }

  const exitLink = document.querySelector('.private-exit');
  if (exitLink) {
    exitLink.addEventListener('click', () => {
      try {
        window.sessionStorage.removeItem(config.sessionKey);
      } catch (error) {
        console.warn('Could not clear the private-area visit marker:', error);
      }
    });
  }
})();

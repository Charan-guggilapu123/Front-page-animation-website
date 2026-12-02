(function () {
  'use strict';

  const config = typeof CONFIG !== 'undefined' ? CONFIG : null;
  const animationSection = document.getElementById('animation-section');
  const canvas = document.getElementById('canvas');
  const context = canvas && canvas.getContext('2d', { alpha: false });
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingFill = document.getElementById('loading-fill');
  const loadingText = document.getElementById('loading-text');
  const scrollCue = document.getElementById('scroll-cue');
  const scrollNextHint = document.getElementById('scroll-next-hint');
  const gallery = document.getElementById('gallery-masonry');
  const lightbox = document.getElementById('lightbox-modal');
  const lightboxImage = document.getElementById('lightbox-img');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxDate = document.getElementById('lightbox-date');

  if (!config || !animationSection || !canvas || !context) return;

  const frameCount = Math.max(1, Number(config.frameCount) || 1);
  const initialBuffer = Math.min(20, frameCount);
  const images = new Map();
  const loadingFrames = new Map();
  const state = {
    currentFrame: 1,
    targetFrame: 1,
    loadedInitial: 0,
    failedInitial: 0,
    width: 0,
    height: 0,
    dpr: 1,
    mobile: window.innerWidth <= 768,
    activePhoto: 0,
    lightboxOpen: false,
    pointerStartX: 0
  };

  function getFrameUrl(index) {
    const padLength = Number(config.padLength) || 4;
    const basePath = state.mobile ? (config.mobileBasePath || config.basePath) : config.basePath;
    return `${basePath}${String(index).padStart(padLength, '0')}${config.extension || '.webp'}`;
  }

  function loadFrame(index) {
    const frame = Math.min(frameCount, Math.max(1, Math.round(index)));
    if (images.has(frame)) return Promise.resolve(images.get(frame));
    if (loadingFrames.has(frame)) return loadingFrames.get(frame);

    const request = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        images.set(frame, image);
        loadingFrames.delete(frame);
        resolve(image);
      };
      image.onerror = () => {
        images.set(frame, null);
        loadingFrames.delete(frame);
        resolve(null);
      };
      image.src = getFrameUrl(frame);
    });

    loadingFrames.set(frame, request);
    return request;
  }

  function resizeCanvas() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    renderFrame(Math.round(state.currentFrame));
  }

  function getAvailableFrame(index) {
    const exact = images.get(index);
    if (exact) return exact;

    for (let distance = 1; distance < 35; distance += 1) {
      const before = images.get(index - distance);
      const after = images.get(index + distance);
      if (before) return before;
      if (after) return after;
    }
    return null;
  }

  function renderFrame(index) {
    const frame = Math.min(frameCount, Math.max(1, Math.round(index)));
    context.fillStyle = typeof getThemeColor === 'function'
      ? getThemeColor('background')
      : '#101b14';
    context.fillRect(0, 0, state.width, state.height);

    const image = getAvailableFrame(frame);
    if (!image) {
      loadFrame(frame).then(() => renderFrame(frame));
      return;
    }

    const scale = Math.max(state.width / image.naturalWidth, state.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (state.width - width) / 2, (state.height - height) / 2, width, height);
  }

  function updateScroll() {
    const start = animationSection.offsetTop;
    const range = Math.max(1, animationSection.offsetHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, (window.scrollY - start) / range));
    state.targetFrame = 1 + progress * (frameCount - 1);

    if (scrollCue) scrollCue.classList.toggle('hidden', progress > 0.015);
    if (scrollNextHint) scrollNextHint.classList.toggle('visible', progress > 0.96);
  }

  function updateLoading() {
    const completed = state.loadedInitial + state.failedInitial;
    const progress = Math.min(100, Math.round((completed / initialBuffer) * 100));
    if (loadingFill) loadingFill.style.width = `${progress}%`;
    if (completed < initialBuffer || !loadingOverlay) return;

    if (loadingText) loadingText.textContent = state.failedInitial === initialBuffer ? 'FRAMES UNAVAILABLE' : 'READY';
    window.setTimeout(() => loadingOverlay.classList.add('hidden'), 250);
  }

  function preloadInitialFrames() {
    const initial = [];
    for (let index = 1; index <= initialBuffer; index += 1) {
      initial.push(loadFrame(index).then((image) => {
        if (image) state.loadedInitial += 1;
        else state.failedInitial += 1;
        updateLoading();
      }));
    }

    Promise.all(initial).then(() => {
      renderFrame(1);
      let nextFrame = initialBuffer + 1;

      function preloadBatch() {
        if (nextFrame > frameCount) return;
        const batch = [];
        for (let count = 0; count < 10 && nextFrame <= frameCount; count += 1, nextFrame += 1) {
          batch.push(loadFrame(nextFrame));
        }
        Promise.all(batch).then(() => {
          if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(preloadBatch);
          else window.setTimeout(preloadBatch, 50);
        });
      }

      preloadBatch();
    });
  }

  function animate() {
    const difference = state.targetFrame - state.currentFrame;
    if (Math.abs(difference) > 0.08) {
      state.currentFrame += difference * 0.18;
      renderFrame(state.currentFrame);
    }
    window.requestAnimationFrame(animate);
  }

  function renderGallery() {
    if (!gallery || !Array.isArray(config.gallery)) return;
    const fragment = document.createDocumentFragment();

    config.gallery.forEach((photo, index) => {
      const card = document.createElement('article');
      card.className = 'gallery-card';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Open photo: ${photo.title}`);
      card.dataset.index = String(index);

      const inner = document.createElement('div');
      inner.className = 'gallery-card-inner';
      const image = document.createElement('img');
      image.className = 'gallery-img';
      image.src = photo.src;
      image.alt = photo.title;
      image.loading = 'lazy';
      image.decoding = 'async';
      inner.appendChild(image);

      const overlay = document.createElement('div');
      overlay.className = 'card-overlay';
      const date = document.createElement('span');
      date.className = 'card-memory-date mono-font';
      date.textContent = photo.date || '';
      const title = document.createElement('h3');
      title.className = 'card-memory-title';
      title.textContent = photo.title || '';
      const caption = document.createElement('p');
      caption.className = 'card-memory-caption';
      caption.textContent = photo.caption || '';
      overlay.append(date, title, caption);
      inner.appendChild(overlay);
      card.appendChild(inner);
      fragment.appendChild(card);
    });

    gallery.replaceChildren(fragment);
    const cards = Array.from(gallery.querySelectorAll('.gallery-card'));

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('revealed');
          currentObserver.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px 80px 0px' });
      cards.forEach((card) => observer.observe(card));
    } else {
      cards.forEach((card) => card.classList.add('revealed'));
    }
  }

  function updateLightbox() {
    if (!lightbox || !Array.isArray(config.gallery) || config.gallery.length === 0) return;
    const photo = config.gallery[state.activePhoto];
    if (lightboxImage) {
      lightboxImage.classList.add('switching');
      lightboxImage.src = photo.src;
      lightboxImage.alt = photo.title || 'Memory';
      lightboxImage.onload = () => lightboxImage.classList.remove('switching');
    }
    if (lightboxCounter) {
      lightboxCounter.textContent = `PHOTO ${String(state.activePhoto + 1).padStart(2, '0')} / ${String(config.gallery.length).padStart(2, '0')}`;
    }
    if (lightboxTitle) lightboxTitle.textContent = photo.title || '';
    if (lightboxCaption) lightboxCaption.textContent = photo.caption || '';
    if (lightboxDate) lightboxDate.textContent = photo.date || '';
  }

  function openLightbox(index) {
    if (!lightbox || !Array.isArray(config.gallery) || config.gallery.length === 0) return;
    state.activePhoto = (index + config.gallery.length) % config.gallery.length;
    state.lightboxOpen = true;
    updateLightbox();
    lightbox.classList.add('active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.getElementById('lightbox-close-btn')?.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    state.lightboxOpen = false;
    lightbox.classList.remove('active');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function changePhoto(offset) {
    if (!Array.isArray(config.gallery) || config.gallery.length === 0) return;
    state.activePhoto = (state.activePhoto + offset + config.gallery.length) % config.gallery.length;
    updateLightbox();
  }

  if (gallery) {
    gallery.addEventListener('click', (event) => {
      const card = event.target.closest('.gallery-card');
      if (card) openLightbox(Number(card.dataset.index));
    });
    gallery.addEventListener('keydown', (event) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || !event.target.matches('.gallery-card')) return;
      event.preventDefault();
      openLightbox(Number(event.target.dataset.index));
    });
  }

  document.getElementById('lightbox-close-btn')?.addEventListener('click', closeLightbox);
  document.getElementById('lightbox-backdrop')?.addEventListener('click', closeLightbox);
  document.getElementById('lightbox-prev-btn')?.addEventListener('click', () => changePhoto(-1));
  document.getElementById('lightbox-next-btn')?.addEventListener('click', () => changePhoto(1));
  lightbox?.addEventListener('pointerdown', (event) => { state.pointerStartX = event.clientX; });
  lightbox?.addEventListener('pointerup', (event) => {
    const difference = event.clientX - state.pointerStartX;
    if (Math.abs(difference) > 55) changePhoto(difference < 0 ? 1 : -1);
  });

  document.addEventListener('keydown', (event) => {
    if (!state.lightboxOpen) return;
    if (event.key === 'Escape') closeLightbox();
    else if (event.key === 'ArrowLeft') changePhoto(-1);
    else if (event.key === 'ArrowRight') changePhoto(1);
  });

  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', () => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile !== state.mobile) {
      state.mobile = isMobile;
      images.clear();
      loadingFrames.clear();
      state.loadedInitial = 0;
      state.failedInitial = 0;
      if (loadingOverlay) loadingOverlay.classList.remove('hidden');
      preloadInitialFrames();
    }
    resizeCanvas();
    updateScroll();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderFrame(state.currentFrame);
  });

  resizeCanvas();
  updateScroll();
  renderGallery();
  preloadInitialFrames();
  window.requestAnimationFrame(animate);
})();

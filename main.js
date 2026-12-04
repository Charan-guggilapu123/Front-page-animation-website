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
  const carouselCounter = document.getElementById('gallery-carousel-counter');
  const carouselToggle = document.getElementById('gallery-carousel-toggle');
  const carouselPrevious = document.getElementById('gallery-carousel-prev');
  const carouselNext = document.getElementById('gallery-carousel-next');
  const carouselControls = document.querySelector('.gallery-carousel-controls');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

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
    pointerStartX: 0,
    carouselPhoto: 0,
    carouselTimer: 0,
    carouselResumeTimer: 0,
    carouselVisible: false,
    carouselHovering: false,
    carouselFocused: false,
    carouselUserPaused: false,
    carouselPointerId: null,
    carouselPointerStartX: 0,
    carouselPointerStartY: 0,
    carouselDragging: false,
    carouselDragX: 0,
    carouselSuppressClick: false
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
      : '#f7fbf7';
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
      const smoothing = reducedMotionQuery.matches ? 1 : 0.09;
      state.currentFrame += difference * smoothing;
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
      card.tabIndex = index === 0 ? 0 : -1;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-roledescription', 'slide');
      card.setAttribute('aria-label', `Photo ${index + 1} of ${config.gallery.length}: ${photo.title}`);
      card.setAttribute('aria-hidden', index === 0 ? 'false' : 'true');
      card.classList.toggle('is-active', index === 0);
      card.dataset.index = String(index);

      const inner = document.createElement('div');
      inner.className = 'gallery-card-inner';
      const image = document.createElement('img');
      image.className = 'gallery-img';
      image.src = photo.src;
      image.alt = photo.title;
      image.loading = index < 3 ? 'eager' : 'lazy';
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
    positionCarousel();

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
      state.carouselVisible = true;
      scheduleCarousel();
    }
  }

  function positionCarousel() {
    if (!gallery) return;
    const cards = Array.from(gallery.querySelectorAll('.gallery-card'));
    const count = cards.length;
    if (!count) return;

    const cardWidth = cards[0].getBoundingClientRect().width || 320;
    const galleryWidth = gallery.clientWidth || window.innerWidth;
    const step = Math.min(
      cardWidth * 0.94,
      Math.max(cardWidth * 0.76, (galleryWidth - cardWidth) / 2 + 24)
    );

    cards.forEach((card, index) => {
      let offset = (index - state.carouselPhoto + count) % count;
      if (offset > count / 2) offset -= count;
      const distance = Math.abs(offset);
      const visible = distance <= 2;
      const image = card.querySelector('.gallery-img');
      if (visible && image) image.loading = 'eager';
      const scale = Math.max(0.78, 1 - distance * 0.105);
      const rotation = offset * -24;
      const depth = -distance * 88;
      const opacity = visible ? Math.max(0.28, 1 - distance * 0.22) : 0;

      card.style.zIndex = String(100 - distance);
      card.style.opacity = String(opacity);
      card.style.pointerEvents = visible ? 'auto' : 'none';
      card.style.transform = `translate3d(calc(-50% + ${offset * step}px + var(--carousel-drag-x, 0px)), -50%, ${depth}px) rotateY(${rotation}deg) scale(${scale})`;
      card.classList.toggle('is-active', offset === 0);
      card.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
      card.tabIndex = offset === 0 ? 0 : -1;
    });

    if (carouselCounter) {
      carouselCounter.textContent = `${String(state.carouselPhoto + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    }
    updateCarouselToggle();
  }

  function updateCarouselToggle() {
    if (!carouselToggle) return;
    const playing = !state.carouselUserPaused && !reducedMotionQuery.matches;
    carouselToggle.disabled = reducedMotionQuery.matches;
    carouselToggle.setAttribute('aria-pressed', String(playing));
    carouselToggle.setAttribute(
      'aria-label',
      reducedMotionQuery.matches
        ? 'Automatic slideshow disabled because reduced motion is enabled'
        : playing ? 'Pause automatic slideshow' : 'Play automatic slideshow'
    );
    carouselToggle.textContent = playing ? 'PAUSE' : 'PLAY';
  }

  function stopCarouselTimer() {
    window.clearTimeout(state.carouselTimer);
    state.carouselTimer = 0;
  }

  function scheduleCarousel(delay) {
    stopCarouselTimer();
    if (
      !gallery ||
      !Array.isArray(config.gallery) ||
      config.gallery.length === 0 ||
      !state.carouselVisible ||
      state.carouselHovering ||
      state.carouselFocused ||
      state.lightboxOpen ||
      state.carouselUserPaused ||
      reducedMotionQuery.matches ||
      document.hidden
    ) return;

    state.carouselTimer = window.setTimeout(() => {
      state.carouselPhoto = (state.carouselPhoto + 1) % config.gallery.length;
      positionCarousel();
      scheduleCarousel(5200);
    }, delay || 5200);
  }

  function pauseCarouselForInteraction() {
    stopCarouselTimer();
    window.clearTimeout(state.carouselResumeTimer);
    state.carouselResumeTimer = window.setTimeout(() => scheduleCarousel(), 7000);
  }

  function moveCarousel(offset, manual) {
    if (!Array.isArray(config.gallery) || config.gallery.length === 0) return;
    if (manual) pauseCarouselForInteraction();
    state.carouselPhoto = (state.carouselPhoto + offset + config.gallery.length) % config.gallery.length;
    if (carouselCounter) carouselCounter.setAttribute('aria-live', manual ? 'polite' : 'off');
    positionCarousel();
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
    stopCarouselTimer();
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
    scheduleCarousel();
  }

  function changePhoto(offset) {
    if (!Array.isArray(config.gallery) || config.gallery.length === 0) return;
    state.activePhoto = (state.activePhoto + offset + config.gallery.length) % config.gallery.length;
    updateLightbox();
  }

  if (gallery) {
    gallery.addEventListener('click', (event) => {
      if (state.carouselSuppressClick) {
        event.preventDefault();
        state.carouselSuppressClick = false;
        return;
      }
      const card = event.target instanceof Element ? event.target.closest('.gallery-card') : null;
      if (card) openLightbox(Number(card.dataset.index));
    });
    gallery.addEventListener('keydown', (event) => {
      if (state.lightboxOpen) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        moveCarousel(event.key === 'ArrowRight' ? 1 : -1, true);
        if (event.target.matches('.gallery-card')) {
          gallery.querySelector('.gallery-card.is-active')?.focus();
        }
        return;
      }
      if ((event.key !== 'Enter' && event.key !== ' ') || !event.target.matches('.gallery-card')) return;
      event.preventDefault();
      openLightbox(Number(event.target.dataset.index));
    });

    gallery.addEventListener('pointerenter', () => {
      state.carouselHovering = true;
      stopCarouselTimer();
    });
    gallery.addEventListener('pointerleave', () => {
      state.carouselHovering = false;
      scheduleCarousel();
    });
    gallery.addEventListener('focusin', () => {
      state.carouselFocused = true;
      stopCarouselTimer();
    });
    gallery.addEventListener('focusout', (event) => {
      if (gallery.contains(event.relatedTarget)) return;
      state.carouselFocused = false;
      scheduleCarousel();
    });
    gallery.addEventListener('pointerdown', (event) => {
      const card = event.target instanceof Element ? event.target.closest('.gallery-card') : null;
      if (event.button !== 0 || !card) return;
      state.carouselPointerId = event.pointerId;
      state.carouselPointerStartX = event.clientX;
      state.carouselPointerStartY = event.clientY;
      state.carouselDragging = false;
      state.carouselDragX = 0;
      stopCarouselTimer();
      if (typeof card.setPointerCapture === 'function') card.setPointerCapture(event.pointerId);
    });
    gallery.addEventListener('pointermove', (event) => {
      if (event.pointerId !== state.carouselPointerId) return;
      const deltaX = event.clientX - state.carouselPointerStartX;
      const deltaY = event.clientY - state.carouselPointerStartY;
      if (!state.carouselDragging && Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
        state.carouselDragging = true;
        gallery.classList.add('is-dragging');
      }
      if (!state.carouselDragging) return;
      state.carouselDragX = Math.max(-150, Math.min(150, deltaX));
      gallery.style.setProperty('--carousel-drag-x', `${state.carouselDragX}px`);
    });
    const finishCarouselPointer = (event) => {
      if (event.pointerId !== state.carouselPointerId) return;
      const deltaX = event.clientX - state.carouselPointerStartX;
      const dragged = state.carouselDragging;
      state.carouselPointerId = null;
      state.carouselDragging = false;
      state.carouselDragX = 0;
      gallery.classList.remove('is-dragging');
      gallery.style.removeProperty('--carousel-drag-x');
      if (dragged) {
        state.carouselSuppressClick = true;
        window.setTimeout(() => { state.carouselSuppressClick = false; }, 0);
        if (Math.abs(deltaX) > 48) moveCarousel(deltaX < 0 ? 1 : -1, true);
        else pauseCarouselForInteraction();
      } else scheduleCarousel();
    };
    gallery.addEventListener('pointerup', finishCarouselPointer);
    gallery.addEventListener('pointercancel', finishCarouselPointer);

    if ('IntersectionObserver' in window) {
      const carouselObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          state.carouselVisible = entry.isIntersecting;
          if (state.carouselVisible) scheduleCarousel();
          else stopCarouselTimer();
        });
      }, { threshold: 0.2 });
      carouselObserver.observe(gallery);
    }
  }

  carouselControls?.addEventListener('pointerenter', () => {
    state.carouselHovering = true;
    stopCarouselTimer();
  });
  carouselControls?.addEventListener('pointerleave', () => {
    state.carouselHovering = false;
    scheduleCarousel();
  });
  carouselControls?.addEventListener('focusin', () => {
    state.carouselFocused = true;
    stopCarouselTimer();
  });
  carouselControls?.addEventListener('focusout', (event) => {
    if (carouselControls.contains(event.relatedTarget)) return;
    state.carouselFocused = false;
    scheduleCarousel();
  });

  carouselPrevious?.addEventListener('click', () => moveCarousel(-1, true));
  carouselNext?.addEventListener('click', () => moveCarousel(1, true));
  carouselToggle?.addEventListener('click', () => {
    state.carouselUserPaused = !state.carouselUserPaused;
    if (state.carouselUserPaused) stopCarouselTimer();
    else scheduleCarousel(1200);
    updateCarouselToggle();
  });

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
    if (!document.hidden) {
      renderFrame(state.currentFrame);
      scheduleCarousel();
    } else {
      stopCarouselTimer();
    }
  });
  reducedMotionQuery.addEventListener?.('change', () => {
    if (reducedMotionQuery.matches) stopCarouselTimer();
    else scheduleCarousel();
    updateCarouselToggle();
  });

  resizeCanvas();
  positionCarousel();
  updateScroll();
  renderGallery();
  preloadInitialFrames();
  window.requestAnimationFrame(animate);
})();

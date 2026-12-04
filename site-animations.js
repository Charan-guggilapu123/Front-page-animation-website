(function () {
  'use strict';

  if (!window.gsap || !window.ScrollTrigger || !window.ScrollToPlugin) {
    console.warn('Site animations are unavailable because GSAP did not load.');
    return;
  }

  const { gsap, ScrollTrigger, ScrollToPlugin } = window;
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  const responsiveAnimations = gsap.matchMedia();

  function animateReveal(targets, trigger, distance, duration, stagger) {
    const elements = gsap.utils.toArray(targets);
    if (!elements.length) return;

    gsap.fromTo(elements, {
      autoAlpha: 0,
      y: distance
    }, {
      autoAlpha: 1,
      y: 0,
      duration: duration,
      stagger: stagger || 0,
      ease: 'power3.out',
      clearProps: 'opacity,visibility,transform',
      scrollTrigger: {
        trigger: trigger || elements[0],
        start: 'top 82%',
        once: true
      }
    });
  }

  function addScrollProgress() {
    const progress = document.createElement('div');
    progress.setAttribute('aria-hidden', 'true');
    progress.style.cssText = [
      'position:fixed',
      'inset:0 auto auto 0',
      'z-index:9998',
      'width:100%',
      'height:2px',
      'pointer-events:none',
      'transform:scaleX(0)',
      'transform-origin:left center',
      'background:linear-gradient(90deg,#4b7f55,#a9cfae)'
    ].join(';');
    document.body.appendChild(progress);

    ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'max',
      onUpdate: (self) => gsap.set(progress, { scaleX: self.progress })
    });

    return () => progress.remove();
  }

  function setupBirthdayNameScroll() {
    const section = document.querySelector('#birthday-name-section');
    const track = section && section.querySelector('.birthday-name-track');
    if (!section || !track) return;

    const secret = section.querySelector('.birthday-name-secret');
    const cue = section.querySelector('.birthday-name-cue');
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: '+=250%',
        scrub: 1.6,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true
      }
    });

    timeline.fromTo(track, {
      x: () => window.innerWidth * 0.12
    }, {
      x: () => -(track.scrollWidth - window.innerWidth * 0.88),
      duration: 0.88,
      ease: 'none'
    }, 0);

    if (cue) {
      timeline.to(cue, {
        autoAlpha: 0,
        duration: 0.08,
        ease: 'none'
      }, 0.82);
    }

    if (secret) {
      timeline.fromTo(secret, {
        autoAlpha: 0
      }, {
        autoAlpha: 1,
        duration: 0.12,
        ease: 'none'
      }, 0.88);
    }
  }

  function setupCakeCanvasScroll() {
    const section = document.querySelector('#cake-section');
    const stage = section && section.querySelector('#cake-stage-wrapper');
    if (!section || !stage) return;

    gsap.fromTo(stage, {
      x: () => window.innerWidth * 1.05,
      autoAlpha: 0.35
    }, {
      x: 0,
      autoAlpha: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: '+=120%',
        scrub: 1.4,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true
      }
    });
  }

  function setupPageParallax() {
    const layers = [
      { selector: '.gallery-intro .intro-heading', distance: 18 },
      { selector: '.cake-intro .cake-heading', distance: 16 },
      { selector: '.birthday-finale-opening .birthday-finale-content', distance: 22 },
      { selector: '.birthday-finale-ending-photo', distance: 30 }
    ];

    layers.forEach(({ selector, distance }) => {
      const element = document.querySelector(selector);
      if (!element) return;

      gsap.fromTo(element, {
        y: distance
      }, {
        y: -distance,
        ease: 'none',
        scrollTrigger: {
          trigger: element,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1.4,
          invalidateOnRefresh: true
        }
      });
    });
  }

  function setupCameraScroll() {
    const section = document.querySelector('#gallery-camera-scroll');
    if (!section || !window.cameraExperience) return;

    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${Math.max(1, section.offsetHeight - window.innerHeight)}`,
      scrub: 1.4,
      invalidateOnRefresh: true,
      onUpdate: (self) => window.cameraExperience.setProgress(self.progress)
    });
    window.cameraScrollTriggerEnabled = true;
  }

  function animateModalTargets(modal, targets, isOpen) {
    if (reducedMotion) return;
    const elements = gsap.utils.toArray(targets, modal);
    if (!elements.length) return;

    gsap.killTweensOf(elements);
    if (isOpen) {
      gsap.fromTo(elements, {
        autoAlpha: 0,
        y: 16
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.055,
        ease: 'power3.out',
        overwrite: true
      });
    } else {
      gsap.to(elements, {
        autoAlpha: 0,
        y: 8,
        duration: 0.16,
        stagger: 0.015,
        ease: 'power2.in',
        overwrite: true
      });
    }
  }

  function setupModalAnimations() {
    const modals = [
      {
        selector: '#lightbox-modal',
        activeClass: 'active',
        targets: '.lightbox-topbar, .lightbox-image-wrapper, .lightbox-caption-card'
      },
      {
        selector: '#romantic-reveal-modal',
        activeClass: 'active',
        targets: '.reveal-badge, .reveal-heading, .gold-filigree-divider, .reveal-message, .reveal-signature, .reveal-actions'
      },
      {
        selector: '#private-access-modal',
        activeClass: 'is-open',
        targets: '.private-access-card > :not(.private-access-close)'
      }
    ];

    modals.forEach((config) => {
      const modal = document.querySelector(config.selector);
      if (!modal) return;

      const observer = new MutationObserver(() => {
        animateModalTargets(
          modal,
          config.targets,
          modal.classList.contains(config.activeClass)
        );
      });
      observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });
  }

  function setupStageAnimations() {
    document.querySelectorAll('.celebration-stage').forEach((stage) => {
      const observer = new MutationObserver(() => {
        if (reducedMotion || !stage.classList.contains('active')) return;
        const content = stage.querySelectorAll('.stage-tag, .stage-title, .stage-desc, .celebration-action-btn, .mic-toggle-btn, .mic-feedback');
        gsap.fromTo(content, {
          autoAlpha: 0,
          y: 10
        }, {
          autoAlpha: 1,
          y: 0,
          duration: 0.38,
          stagger: 0.045,
          ease: 'power2.out',
          overwrite: true,
          clearProps: 'opacity,visibility,transform'
        });
      });
      observer.observe(stage, { attributes: true, attributeFilter: ['class'] });
    });
  }

  function setupNewlyVisibleControls() {
    const controls = document.querySelectorAll(
      '#theatre-screening-controls, #theatre-playback, #theatre-turn-left, #theatre-turn-right, #theatre-zoom-controls, #theatre-look-hint'
    );

    controls.forEach((control) => {
      const observer = new MutationObserver(() => {
        if (reducedMotion || control.hidden) return;
        gsap.fromTo(control, {
          autoAlpha: 0
        }, {
          autoAlpha: 1,
          duration: 0.3,
          ease: 'power2.out',
          clearProps: 'opacity,visibility'
        });
      });
      observer.observe(control, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  function setupButtonFeedback() {
    const canScale = 'scale' in document.documentElement.style;
    const canTranslate = 'translate' in document.documentElement.style;
    const hoverScales = new WeakMap();

    function findInteractiveTarget(event) {
      if (!(event.target instanceof Element)) return null;
      const target = event.target.closest('button, a[href]');
      if (!target || target.closest('.gallery-card') || target.closest('[hidden]')) return null;
      return target;
    }

    function animateHover(target, value) {
      if (!canScale || reducedMotion) return;
      let scaleTo = hoverScales.get(target);
      if (!scaleTo) {
        target.style.setProperty('--site-hover-scale', '1');
        target.style.scale = 'var(--site-hover-scale, 1)';
        scaleTo = gsap.quickTo(target, '--site-hover-scale', {
          duration: 0.22,
          ease: 'power2.out'
        });
        hoverScales.set(target, scaleTo);
      }
      scaleTo(value);
    }

    document.addEventListener('pointerover', (event) => {
      const target = findInteractiveTarget(event);
      if (!target || target.contains(event.relatedTarget)) return;
      animateHover(target, 1.025);
    });

    document.addEventListener('pointerout', (event) => {
      const target = findInteractiveTarget(event);
      if (!target || target.contains(event.relatedTarget)) return;
      animateHover(target, 1);
      if (canTranslate) {
        gsap.to(target, {
          '--site-magnetic-x': '0px',
          '--site-magnetic-y': '0px',
          duration: 0.38,
          ease: 'power3.out',
          overwrite: 'auto'
        });
      }
    });

    if (canTranslate) {
      const magneticTargets = document.querySelectorAll(
        '.enter-button, .private-access-submit, .celebration-action-btn, .replay-btn, .birthday-finale-button, .theatre-primary-button, .theatre-turn, .theatre-zoom-controls button, .lightbox-nav-btn, .lightbox-btn-close'
      );

      magneticTargets.forEach((target) => {
        target.style.setProperty('--site-magnetic-x', '0px');
        target.style.setProperty('--site-magnetic-y', '0px');
        target.style.translate = 'var(--site-magnetic-x, 0px) var(--site-magnetic-y, 0px)';
        const xTo = gsap.quickTo(target, '--site-magnetic-x', { duration: 0.38, ease: 'power3.out' });
        const yTo = gsap.quickTo(target, '--site-magnetic-y', { duration: 0.38, ease: 'power3.out' });

        target.addEventListener('pointermove', (event) => {
          if (reducedMotion || event.pointerType === 'touch') return;
          const bounds = target.getBoundingClientRect();
          xTo(`${Math.max(-4, Math.min(4, (event.clientX - bounds.left - bounds.width / 2) * 0.12))}px`);
          yTo(`${Math.max(-4, Math.min(4, (event.clientY - bounds.top - bounds.height / 2) * 0.12))}px`);
        }, { passive: true });
      });
    }

    document.addEventListener('click', (event) => {
      const target = findInteractiveTarget(event);
      if (!target || reducedMotion || target.matches(':disabled, [aria-disabled="true"]')) return;
      gsap.fromTo(target, {
        scale: 1
      }, {
        scale: 0.975,
        duration: 0.08,
        repeat: 1,
        yoyo: true,
        ease: 'power1.inOut',
        overwrite: true,
        onComplete: () => gsap.set(target, { clearProps: 'transform' })
      });
    });

    document.addEventListener('focusin', (event) => {
      const target = event.target;
      if (reducedMotion || !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      gsap.to(target, { scale: 1.008, duration: 0.18, ease: 'power2.out', overwrite: 'auto' });
    });

    document.addEventListener('focusout', (event) => {
      const target = event.target;
      if (reducedMotion || !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      gsap.to(target, {
        scale: 1,
        duration: 0.18,
        ease: 'power2.out',
        overwrite: 'auto',
        onComplete: () => gsap.set(target, { clearProps: 'transform' })
      });
    });
  }

  function setupAnchorScrolling() {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[href^="#"]');
      if (!link || link.target === '_blank') return;

      const id = decodeURIComponent(link.hash.slice(1));
      const target = document.getElementById(id);
      if (!target) return;

      event.preventDefault();
      if (window.location.hash !== link.hash) {
        window.history.pushState({ siteAnchor: true }, '', link.hash);
      }

      const stickyNav = document.querySelector('.private-nav');
      gsap.to(window, {
        duration: 0.78,
        ease: 'power2.out',
        overwrite: 'auto',
        scrollTo: {
          y: target,
          offsetY: stickyNav ? stickyNav.offsetHeight + 12 : 16,
          autoKill: true
        }
      });
    });
  }

  function setupPageExit() {
    const exitLink = document.querySelector('.private-exit');
    if (!exitLink) return;

    exitLink.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion) return;
      event.preventDefault();

      const overlay = document.createElement('div');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:9999',
        'pointer-events:none',
        'background:var(--color-private-background-deep,#e8f2ea)',
        'opacity:0'
      ].join(';');
      document.body.appendChild(overlay);
      gsap.to(overlay, {
        autoAlpha: 1,
        duration: 0.32,
        ease: 'power2.in',
        onComplete: () => window.location.assign(exitLink.href)
      });
    });
  }

  responsiveAnimations.add({
    compact: '(max-width: 700px)',
    wide: '(min-width: 701px)',
    cakeWide: '(min-width: 900px)',
    reduced: '(prefers-reduced-motion: reduce)'
  }, (context) => {
    if (context.conditions.reduced) return undefined;

    const distance = context.conditions.compact ? 16 : 30;
    const duration = context.conditions.compact ? 0.6 : 0.82;

    setupBirthdayNameScroll();
    setupPageParallax();
    if (context.conditions.cakeWide) setupCakeCanvasScroll();

    if (document.querySelector('.animation-section')) {
      animateReveal(
        '.gallery-intro .intro-label, .gallery-intro .intro-subtitle, .gallery-intro .gold-filigree-divider',
        '#gallery-section',
        distance,
        duration,
        0.08
      );
      animateReveal('.gallery-finale-moment .finale-quote-card', '#gallery-finale-moment', distance, duration);
      animateReveal('.birthday-finale-wishes-inner', '#birthday-finale-wishes', distance, duration);

      const gallery = document.querySelector('#gallery-masonry');
      const galleryCards = gallery ? gsap.utils.toArray('.gallery-card', gallery) : [];
      if (gallery && !gallery.classList.contains('cinematic-carousel') && galleryCards.length && window.CSS && window.CSS.supports('rotate', 'y 1deg')) {
        galleryCards.forEach((card) => {
          card.style.setProperty('--gallery-wheel-counter-rotation', '0deg');
          card.style.rotate = 'y var(--gallery-wheel-counter-rotation)';
        });

        gsap.timeline({
          scrollTrigger: {
            trigger: gallery,
            start: 'top 85%',
            end: 'bottom 15%',
            scrub: 1,
            invalidateOnRefresh: true
          }
        })
          .to(gallery, {
            rotationY: 180,
            transformOrigin: '50% 50%',
            ease: 'none',
            duration: 1
          }, 0)
          .to(galleryCards, {
            '--gallery-wheel-counter-rotation': '-180deg',
            ease: 'none',
            duration: 1
          }, 0);
      }

      if (window.ScrollTrigger && document.querySelector('.gallery-card')) {
        ScrollTrigger.batch('.gallery-card', {
          start: 'top 88%',
          once: true,
          interval: 0.08,
          batchMax: 4,
          onEnter: (cards) => cards.forEach((card, index) => {
            const imageFrame = card.querySelector('.gallery-card-inner');
            if (!imageFrame) return;
            gsap.fromTo(imageFrame, {
              clipPath: 'inset(0 0 12% 0 round 8px)'
            }, {
              clipPath: 'inset(0 0 0 0 round 8px)',
              duration: 0.78,
              delay: index * 0.035,
              ease: 'power3.out',
              clearProps: 'clipPath'
            });
          })
        });
      }
    }

    if (document.querySelector('.private-welcome')) {
      const welcome = document.querySelector('.private-welcome');
      const headerItems = document.querySelectorAll('.private-header > *');
      const navItems = document.querySelectorAll('.private-nav a');
      const welcomeItems = welcome.querySelectorAll('.private-eyebrow, h1, .private-lede, .private-scroll-cue');

      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .fromTo(headerItems, { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08 })
        .fromTo(navItems, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.055 }, '-=0.28')
        .fromTo(welcomeItems, { autoAlpha: 0, y: distance }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1 }, '-=0.15');

      animateReveal('.theatre-intro > *, .theatre-frame', '#theatre', distance, duration, 0.07);
      animateReveal('.private-panel', '.private-content', distance, duration, 0.08);
      animateReveal('.private-footer', '.private-footer', distance, duration);
    }

    if (document.querySelector('#universe')) {
      gsap.fromTo('.corner-mark', { autoAlpha: 0, y: -12 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'opacity,visibility,transform'
      });
    }

    if (document.querySelector('.animation-section, .private-content')) {
      return addScrollProgress();
    }
    return undefined;
  });

  setupModalAnimations();
  setupCameraScroll();
  setupStageAnimations();
  setupNewlyVisibleControls();
  setupButtonFeedback();
  setupAnchorScrolling();
  setupPageExit();

  const updateMotionPreference = (event) => {
    reducedMotion = event.matches;
  };
  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', updateMotionPreference);
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(updateMotionPreference);
  }

  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
})();

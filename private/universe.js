(function () {
  'use strict';

  const scene = document.getElementById('universe');
  const canvas = document.getElementById('starfield');
  const enterButton = document.getElementById('enter-button');
  const secretTrigger = document.getElementById('hidden-access-trigger');
  const context = canvas && canvas.getContext('2d', { alpha: true });

  if (!scene || !canvas || !context || !enterButton || !secretTrigger) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isTouch = window.matchMedia('(hover: none)').matches;
  const stars = [];
  const dust = [];
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    pointerX: 0,
    pointerY: 0,
    lastShot: 0,
    shootingStar: null,
    transitioning: false,
    transitionStartedAt: 0,
    rafId: 0
  };

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function createField() {
    const mobile = window.innerWidth < 700;
    const starCount = mobile ? 115 : Math.min(290, Math.round((window.innerWidth * window.innerHeight) / 5200));
    const dustCount = mobile ? 22 : 52;
    stars.length = 0;
    dust.length = 0;

    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        radius: random(.35, 1.3),
        phase: random(0, Math.PI * 2),
        speed: random(.35, 1.6),
        alpha: random(.25, .9),
        depth: random(.15, 1)
      });
    }

    for (let i = 0; i < dustCount; i++) {
      dust.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        radius: random(.5, 1.8),
        phase: random(0, Math.PI * 2),
        speed: random(.15, .55),
        drift: random(.08, .3),
        alpha: random(.1, .34)
      });
    }
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    createField();
    if (reducedMotion.matches) draw(0, true);
  }

  function drawStar(star, time, pull) {
    const twinkle = reducedMotion.matches ? 1 : .58 + Math.sin(time * star.speed + star.phase) * .34;
    const centerPull = pull * .3;
    const x = star.x + (state.pointerX * star.depth) + (state.width / 2 - star.x) * centerPull;
    const y = star.y + (state.pointerY * star.depth) + (state.height / 2 - star.y) * centerPull;
    const alpha = Math.max(.04, star.alpha * twinkle);

    context.beginPath();
    context.fillStyle = `rgba(233, 222, 255, ${alpha})`;
    context.arc(x, y, star.radius, 0, Math.PI * 2);
    context.fill();

    if (star.radius > 1.05 && alpha > .63) {
      context.beginPath();
      context.fillStyle = `rgba(223, 202, 255, ${alpha * .12})`;
      context.arc(x, y, star.radius * 4.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawDust(particle, time) {
    const x = particle.x + Math.sin(time * particle.drift + particle.phase) * 13 + state.pointerX * .3;
    const y = particle.y + Math.cos(time * particle.drift * .7 + particle.phase) * 9 + state.pointerY * .3;
    const alpha = particle.alpha * (.68 + Math.sin(time * particle.speed + particle.phase) * .3);
    context.beginPath();
    context.fillStyle = `rgba(191, 157, 230, ${Math.max(.02, alpha)})`;
    context.arc(x, y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawShootingStar(now) {
    if (!state.shootingStar && now - state.lastShot > random(4200, 9600)) {
      state.lastShot = now;
      state.shootingStar = {
        x: random(state.width * .08, state.width * .93),
        y: random(0, state.height * .45),
        length: random(75, 145),
        startedAt: now,
        angle: random(.32, .62),
        duration: random(720, 1150)
      };
    }

    const shot = state.shootingStar;
    if (!shot) return;
    const progress = (now - shot.startedAt) / shot.duration;
    if (progress >= 1) {
      state.shootingStar = null;
      return;
    }

    const x = shot.x + progress * shot.length * Math.cos(shot.angle);
    const y = shot.y + progress * shot.length * Math.sin(shot.angle);
    const gradient = context.createLinearGradient(
      x - shot.length * Math.cos(shot.angle),
      y - shot.length * Math.sin(shot.angle),
      x,
      y
    );
    gradient.addColorStop(0, 'rgba(221, 198, 255, 0)');
    gradient.addColorStop(.8, 'rgba(221, 198, 255, .38)');
    gradient.addColorStop(1, 'rgba(255, 249, 255, .95)');
    context.beginPath();
    context.moveTo(x - shot.length * Math.cos(shot.angle), y - shot.length * Math.sin(shot.angle));
    context.lineTo(x, y);
    context.strokeStyle = gradient;
    context.lineWidth = 1.2;
    context.shadowBlur = 12;
    context.shadowColor = 'rgba(213, 184, 255, .8)';
    context.stroke();
    context.shadowBlur = 0;
  }

  function draw(now, staticFrame) {
    const seconds = now / 1000;
    const transitionDuration = CONFIG.entrance.transitionDuration;
    const pull = state.transitioning
      ? Math.min(1, (now - state.transitionStartedAt) / transitionDuration)
      : 0;

    context.clearRect(0, 0, state.width, state.height);
    dust.forEach((particle) => drawDust(particle, seconds));
    stars.forEach((star) => drawStar(star, seconds, pull));
    if (!staticFrame && !reducedMotion.matches && !state.transitioning) drawShootingStar(now);
    else if (!state.transitioning) state.shootingStar = null;

    if (state.transitioning && pull >= 1) {
      finishTransition();
      return;
    }

    if (!staticFrame && !reducedMotion.matches) {
      state.rafId = window.requestAnimationFrame(draw);
    }
  }

  function finishTransition() {
    if (!state.transitioning) return;
    state.transitioning = false;
    scene.classList.remove('is-transitioning');
    enterButton.disabled = false;

    const destination = CONFIG.privateAccess.privatePage;
    document.dispatchEvent(new CustomEvent('private-universe:enter', {
      detail: { destination }
    }));

    window.location.assign(destination);
  }

  function startTransition() {
    if (state.transitioning) return;
    state.transitioning = true;
    state.transitionStartedAt = performance.now();
    state.shootingStar = null;
    enterButton.disabled = true;
    scene.classList.add('is-transitioning');
    if (reducedMotion.matches) {
      window.setTimeout(finishTransition, CONFIG.entrance.reducedMotionDuration);
    } else {
      state.rafId = window.requestAnimationFrame(draw);
    }
  }

  enterButton.addEventListener('click', startTransition);

  if (!isTouch && !reducedMotion.matches) {
    window.addEventListener('pointermove', (event) => {
      state.pointerX = (event.clientX / state.width - .5) * -18;
      state.pointerY = (event.clientY / state.height - .5) * -14;
      scene.style.setProperty('--pointer-x', `${state.pointerX}px`);
      scene.style.setProperty('--pointer-y', `${state.pointerY}px`);
    }, { passive: true });
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(state.rafId);
      return;
    }
    state.lastFrame = 0;
    if (reducedMotion.matches) draw(0, true);
    else state.rafId = window.requestAnimationFrame(draw);
  });

  const handleMotionChange = () => {
    window.cancelAnimationFrame(state.rafId);
    if (reducedMotion.matches) draw(0, true);
    else state.rafId = window.requestAnimationFrame(draw);
  };
  if (typeof reducedMotion.addEventListener === 'function') {
    reducedMotion.addEventListener('change', handleMotionChange);
  } else if (typeof reducedMotion.addListener === 'function') {
    reducedMotion.addListener(handleMotionChange);
  }

  resize();
  if (!reducedMotion.matches) state.rafId = window.requestAnimationFrame(draw);
})();

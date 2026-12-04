(function () {
  'use strict';

  const section = document.getElementById('birthday-finale-section');
  if (!section) return;

  const canvas = document.getElementById('birthday-finale-canvas');
  const context = canvas ? canvas.getContext('2d') : null;
  const wishButton = document.getElementById('birthday-finale-replay');
  const celebrateButton = document.getElementById('birthday-finale-celebrate');
  const wishStatus = document.getElementById('birthday-finale-status');
  const ending = document.getElementById('birthday-finale-ending');
  const endingPhoto = document.getElementById('birthday-finale-ending-photo');
  const endingPage = document.getElementById('birthday-finale-ending-page');
  const endingScratch = document.getElementById('birthday-finale-ending-scratch');
  const endingMask = document.getElementById('birthday-finale-ending-mask');
  const endingMaskBase = document.getElementById('birthday-finale-ending-mask-base');
  const endingMaskStrokes = document.getElementById('birthday-finale-ending-mask-strokes');
  const endingStatus = document.getElementById('birthday-finale-ending-status');
  const scratchCoverageCanvas = document.createElement('canvas');
  const scratchCoverageContext = scratchCoverageCanvas.getContext('2d', { willReadFrequently: true });
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    visible: false,
    frame: 0,
    lastFrame: 0,
    width: 0,
    height: 0,
    dpr: 1,
    petals: [],
    dust: [],
    butterflies: [],
    sparks: [],
    scratchStrokes: [],
    scratchStroke: null,
    scratchRevealed: false,
    scratchPointerId: null,
    scratchWidth: 0,
    scratchHeight: 0
  };
  const petalColors = ['#b8ddb9', '#8db694', '#ffffff', '#dcefe1'];

  function resizeCanvas() {
    if (!canvas || !context) return;
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const ambientCount = Math.min(68, Math.ceil(state.width / 18));
    state.petals = Array.from({ length: ambientCount }, () => createAmbientPetal());
    state.dust = Array.from({ length: Math.min(52, Math.ceil(state.width / 22)) }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      phase: Math.random() * Math.PI * 2,
      drift: 2 + Math.random() * 9,
      size: 0.6 + Math.random() * 1.2
    }));
    state.butterflies = Array.from({ length: 3 }, (_, index) => ({
      x: (0.18 + index * 0.29) * state.width,
      y: (0.18 + Math.random() * 0.34) * state.height,
      originY: (0.18 + Math.random() * 0.34) * state.height,
      phase: Math.random() * Math.PI * 2,
      speed: 9 + Math.random() * 15,
      direction: index % 2 === 0 ? 1 : -1,
      size: 0.72 + Math.random() * 0.35,
      hue: index % 2 === 0 ? '#f4fbf5' : '#c7e2cc'
    }));
  }

  function createAmbientPetal() {
    return {
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      vx: (Math.random() - 0.5) * 8,
      vy: 5 + Math.random() * 13,
      size: 3 + Math.random() * 5,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.7,
      sway: Math.random() * Math.PI * 2,
      opacity: 0.24 + Math.random() * 0.43,
      color: petalColors[Math.floor(Math.random() * petalColors.length)],
      life: Infinity,
      burst: false
    };
  }

  function createBurstPetal(x, y) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 42 + Math.random() * 150;
    const life = 2.8 + Math.random() * 3.2;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 28,
      size: 4 + Math.random() * 7,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.4,
      sway: Math.random() * Math.PI * 2,
      opacity: 0.55 + Math.random() * 0.4,
      color: petalColors[Math.floor(Math.random() * petalColors.length)],
      life,
      maxLife: life,
      burst: true
    };
  }

  function drawPetal(petal, delta, timestamp) {
    petal.x += (petal.vx + Math.sin(timestamp * 0.00042 + petal.sway) * 12) * delta;
    petal.y += petal.vy * delta;
    petal.rotation += petal.spin * delta;
    if (petal.burst) {
      petal.vy += 13 * delta;
      petal.vx *= 0.997;
      petal.life -= delta;
    } else if (petal.y > state.height + 16) {
      petal.y = -16;
      petal.x = Math.random() * state.width;
    }

    context.save();
    context.translate(petal.x, petal.y);
    context.rotate(petal.rotation);
    context.globalAlpha = petal.opacity * (petal.burst ? Math.min(1, petal.life / 0.8) : 1);
    context.fillStyle = petal.color;
    context.beginPath();
    context.moveTo(0, -petal.size);
    context.bezierCurveTo(petal.size * 0.88, -petal.size * 0.48, petal.size * 0.82, petal.size * 0.62, 0, petal.size);
    context.bezierCurveTo(-petal.size * 0.82, petal.size * 0.62, -petal.size * 0.88, -petal.size * 0.48, 0, -petal.size);
    context.fill();
    context.restore();
  }

  function drawDust(particle, timestamp) {
    const glow = (Math.sin(timestamp * 0.0012 + particle.phase) + 1) / 2;
    const x = particle.x + Math.sin(timestamp * 0.0002 + particle.phase) * particle.drift;
    const y = particle.y + Math.cos(timestamp * 0.00017 + particle.phase) * particle.drift * 0.6;
    context.save();
    context.globalAlpha = 0.12 + glow * 0.4;
    context.fillStyle = '#f4fbf5';
    context.shadowColor = '#a9cfae';
    context.shadowBlur = 7 + glow * 9;
    context.beginPath();
    context.arc(x, y, particle.size * (0.7 + glow * 0.7), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSpark(spark, delta) {
    spark.x += spark.vx * delta;
    spark.y += spark.vy * delta;
    spark.vy += 22 * delta;
    spark.rotation += spark.spin * delta;
    spark.life -= delta;

    context.save();
    context.translate(spark.x, spark.y);
    context.rotate(spark.rotation);
    context.globalAlpha = Math.max(0, spark.life / spark.maxLife);
    context.fillStyle = spark.color;
    context.shadowColor = spark.color;
    context.shadowBlur = 9;
    context.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const radius = point % 2 === 0 ? spark.size : spark.size * 0.28;
      const angle = (Math.PI * point) / 4;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawButterfly(butterfly, delta, timestamp) {
    butterfly.x += butterfly.direction * butterfly.speed * delta;
    butterfly.y = butterfly.originY + Math.sin(timestamp * 0.001 + butterfly.phase) * 13;
    if (butterfly.x > state.width + 50) butterfly.x = -50;
    if (butterfly.x < -50) butterfly.x = state.width + 50;

    const flap = Math.sin(timestamp * 0.014 + butterfly.phase);
    const wingScale = 0.35 + Math.abs(flap) * 0.65;
    context.save();
    context.translate(butterfly.x, butterfly.y);
    context.scale(butterfly.direction, 1);
    context.scale(butterfly.size, butterfly.size);
    context.globalAlpha = 0.68;
    context.fillStyle = butterfly.hue;
    context.shadowColor = 'rgba(213, 235, 219, 0.5)';
    context.shadowBlur = 8;
    context.save();
    context.scale(wingScale, 1);
    context.beginPath();
    context.moveTo(-1, 0);
    context.bezierCurveTo(-8, -11, -20, -14, -18, -4);
    context.bezierCurveTo(-17, 2, -8, 5, -1, 2);
    context.closePath();
    context.moveTo(1, 0);
    context.bezierCurveTo(8, -11, 20, -14, 18, -4);
    context.bezierCurveTo(17, 2, 8, 5, 1, 2);
    context.closePath();
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(42, 59, 47, 0.68)';
    context.lineWidth = 1.1;
    context.beginPath();
    context.moveTo(0, -3);
    context.quadraticCurveTo(-1, 1, 0, 5);
    context.stroke();
    context.restore();
  }

  function animate(timestamp) {
    if (!state.visible || document.hidden || !context || reducedMotion) {
      state.frame = 0;
      return;
    }

    const delta = state.lastFrame ? Math.min((timestamp - state.lastFrame) / 1000, 0.05) : 0;
    state.lastFrame = timestamp;
    context.clearRect(0, 0, state.width, state.height);
    state.petals = state.petals.filter((petal) => !petal.burst || petal.life > 0);
    state.sparks = state.sparks.filter((spark) => spark.life > 0);
    state.petals.forEach((petal) => drawPetal(petal, delta, timestamp));
    state.sparks.forEach((spark) => drawSpark(spark, delta));
    state.dust.forEach((particle) => drawDust(particle, timestamp));
    state.butterflies.forEach((butterfly) => drawButterfly(butterfly, delta, timestamp));
    state.frame = window.requestAnimationFrame(animate);
  }

  function startAnimation() {
    if (reducedMotion || !context || state.frame) return;
    state.lastFrame = 0;
    state.frame = window.requestAnimationFrame(animate);
  }

  function stopAnimation() {
    if (state.frame) window.cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.lastFrame = 0;
  }

  function releasePetals(x, y, amount, replaceBurst) {
    if (reducedMotion) return;
    if (replaceBurst) state.petals = state.petals.filter((petal) => !petal.burst);
    const remaining = Math.max(0, 240 - state.petals.filter((petal) => petal.burst).length);
    const count = Math.min(amount, remaining);
    for (let index = 0; index < count; index += 1) {
      state.petals.push(createBurstPetal(x, y));
    }
    startAnimation();
  }

  function replayWish() {
    section.classList.add('is-wished');
    wishButton.setAttribute('aria-pressed', 'true');
    wishStatus.textContent = 'A little flower for a wish worth making.';
    const bloom = section.querySelector('.birthday-finale-flower').getBoundingClientRect();
    releasePetals(
      bloom.left + bloom.width / 2,
      bloom.top + bloom.height / 2,
      220,
      true
    );
  }

  function celebrate() {
    const bounds = celebrateButton.getBoundingClientRect();
    const originX = bounds.left + bounds.width / 2;
    const originY = bounds.top + bounds.height / 2;
    releasePetals(originX, originY, 220, true);
    state.sparks = reducedMotion ? [] : Array.from({ length: 48 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 130;
      const life = 0.8 + Math.random() * 1.1;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 28,
        size: 2 + Math.random() * 3,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 4,
        color: Math.random() > 0.5 ? '#8db694' : '#ffffff',
        life,
        maxLife: life
      };
    });

    section.classList.remove('is-celebrating');
    void section.offsetWidth;
    section.classList.add('is-celebrating');
    window.setTimeout(() => section.classList.remove('is-celebrating'), 1700);
    wishStatus.textContent = 'A little celebration, just for you!';
    startAnimation();
  }

  function drawScratchPath(targetContext, points, width, height, brushSize) {
    if (!targetContext || points.length === 0) return;
    targetContext.save();
    targetContext.globalCompositeOperation = 'source-over';
    targetContext.lineWidth = brushSize;
    targetContext.lineCap = 'round';
    targetContext.lineJoin = 'round';

    if (points.length === 1) {
      targetContext.beginPath();
      targetContext.arc(points[0].x * width, points[0].y * height, brushSize / 2, 0, Math.PI * 2);
      targetContext.fillStyle = '#fff';
      targetContext.fill();
    } else {
      targetContext.beginPath();
      targetContext.moveTo(points[0].x * width, points[0].y * height);
      for (let index = 1; index < points.length; index += 1) {
        targetContext.lineTo(points[index].x * width, points[index].y * height);
      }
      targetContext.strokeStyle = '#fff';
      targetContext.stroke();
    }

    targetContext.restore();
  }

  function scratchBrushSize() {
    return Math.min(76, Math.max(44, state.scratchWidth * 0.05));
  }

  function scratchPathData(points) {
    const coordinates = points.map((point) => ({
      x: point.x * state.scratchWidth,
      y: point.y * state.scratchHeight
    }));
    if (coordinates.length === 1) {
      return `M ${coordinates[0].x} ${coordinates[0].y} l 0.01 0`;
    }
    return coordinates.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  }

  function updateScratchMaskPath(stroke) {
    stroke.path.setAttribute('d', scratchPathData(stroke.points));
    stroke.path.setAttribute('stroke-width', scratchBrushSize());
  }

  function resizeEndingScratch() {
    if (!ending || !endingScratch || !endingMask || !endingMaskBase || !endingMaskStrokes || state.scratchRevealed) return;
    const bounds = ending.getBoundingClientRect();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    state.scratchWidth = width;
    state.scratchHeight = height;

    endingMask.setAttribute('x', '0');
    endingMask.setAttribute('y', '0');
    endingMask.setAttribute('width', width);
    endingMask.setAttribute('height', height);
    endingMaskBase.setAttribute('width', width);
    endingMaskBase.setAttribute('height', height);
    endingMaskStrokes.replaceChildren();

    state.scratchStrokes.forEach((stroke) => {
      const path = document.createElementNS(svgNamespace, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#000');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      stroke.path = path;
      endingMaskStrokes.appendChild(path);
      updateScratchMaskPath(stroke);
    });

    if (!scratchCoverageContext) return;
    const coverageWidth = 140;
    const coverageHeight = Math.max(60, Math.round(coverageWidth * height / width));
    scratchCoverageCanvas.width = coverageWidth;
    scratchCoverageCanvas.height = coverageHeight;
    scratchCoverageContext.setTransform(coverageWidth / width, 0, 0, coverageHeight / height, 0, 0);
    state.scratchStrokes.forEach((stroke) => {
      drawScratchPath(scratchCoverageContext, stroke.points, width, height, scratchBrushSize());
    });
  }

  function completeScratchReveal() {
    if (state.scratchRevealed) return;
    state.scratchRevealed = true;
    state.scratchStroke = null;
    endingMaskBase.setAttribute('fill', '#000');
    ending.classList.add('has-scratch-reveal');
    endingPage.setAttribute('aria-hidden', 'true');
    endingPhoto.removeAttribute('aria-hidden');
    if (endingStatus) endingStatus.textContent = 'The hidden birthday photo is revealed.';
    endingScratch.hidden = true;
  }

  function scratchPoint(event) {
    const bounds = endingScratch.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
    };
  }

  function checkScratchCoverage() {
    if (!scratchCoverageContext) return;
    const pixels = scratchCoverageContext.getImageData(
      0,
      0,
      scratchCoverageCanvas.width,
      scratchCoverageCanvas.height
    ).data;
    let scratchedPixels = 0;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] > 0) scratchedPixels += 1;
    }
    if (scratchedPixels / (pixels.length / 4) >= 0.995) completeScratchReveal();
  }

  function setupEndingScratch() {
    if (!ending || !endingPhoto || !endingPage || !endingScratch || !endingMask || !endingMaskBase || !endingMaskStrokes) return;
    resizeEndingScratch();
    window.addEventListener('resize', resizeEndingScratch, { passive: true });

    endingScratch.addEventListener('pointerdown', (event) => {
      if (state.scratchRevealed || event.button > 0) return;
      event.preventDefault();
      const point = scratchPoint(event);
      const path = document.createElementNS(svgNamespace, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#000');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      const stroke = { points: [point], path };
      state.scratchStroke = stroke;
      state.scratchPointerId = event.pointerId;
      state.scratchStrokes.push(stroke);
      endingMaskStrokes.appendChild(path);
      updateScratchMaskPath(stroke);
      drawScratchPath(scratchCoverageContext, stroke.points, state.scratchWidth, state.scratchHeight, scratchBrushSize());
      endingScratch.setPointerCapture(event.pointerId);
    });

    endingScratch.addEventListener('pointermove', (event) => {
      if (!state.scratchStroke || state.scratchRevealed || event.pointerId !== state.scratchPointerId) return;
      const previous = state.scratchStroke.points[state.scratchStroke.points.length - 1];
      const point = scratchPoint(event);
      const distance = Math.hypot(
        (point.x - previous.x) * state.scratchWidth,
        (point.y - previous.y) * state.scratchHeight
      );
      if (distance < 2) return;
      state.scratchStroke.points.push(point);
      updateScratchMaskPath(state.scratchStroke);
      drawScratchPath(scratchCoverageContext, [previous, point], state.scratchWidth, state.scratchHeight, scratchBrushSize());
    });

    const finishScratch = (event) => {
      if (!state.scratchStroke || event.pointerId !== state.scratchPointerId) return;
      state.scratchStroke = null;
      state.scratchPointerId = null;
      checkScratchCoverage();
    };
    endingScratch.addEventListener('pointerup', finishScratch);
    endingScratch.addEventListener('pointercancel', finishScratch);
    endingScratch.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      completeScratchReveal();
    });
  }

  function prepareLetterReveal() {
    section.querySelectorAll('[data-letter-reveal]').forEach((title) => {
      const words = title.textContent.trim().split(/\s+/);
      title.setAttribute('aria-label', words.join(' '));
      title.replaceChildren();

      words.forEach((word, wordIndex) => {
        const wordElement = document.createElement('span');
        wordElement.className = 'title-word';
        wordElement.setAttribute('aria-hidden', 'true');
        Array.from(word).forEach((letter) => {
          const letterElement = document.createElement('span');
          letterElement.className = 'title-letter';
          letterElement.textContent = letter;
          letterElement.style.setProperty('--letter-delay', `${(wordIndex * 0.3) + (wordElement.childElementCount * 0.045)}s`);
          wordElement.appendChild(letterElement);
        });
        title.appendChild(wordElement);
      });
    });
  }

  function init() {
    prepareLetterReveal();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      state.visible = entry.isIntersecting;
      if (canvas) canvas.style.visibility = state.visible ? 'visible' : 'hidden';
      if (state.visible) {
        section.classList.add('is-revealed');
        resizeCanvas();
        startAnimation();
      } else {
        stopAnimation();
      }
    }, { threshold: 0.08 });
    observer.observe(section);

    const revealObserver = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.16 });
    section.querySelectorAll('.finale-reveal').forEach((element) => revealObserver.observe(element));

    if (wishButton) wishButton.addEventListener('click', replayWish);
    if (celebrateButton) celebrateButton.addEventListener('click', celebrate);
    setupEndingScratch();

    section.addEventListener('click', (event) => {
      if (event.target.closest('button, a, .birthday-finale-ending-scratch')) return;
      releasePetals(event.clientX, event.clientY, 200);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAnimation();
      } else if (state.visible) {
        startAnimation();
      }
    });
  }

  window.addEventListener('DOMContentLoaded', init, { once: true });
})();

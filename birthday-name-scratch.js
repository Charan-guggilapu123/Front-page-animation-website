(function () {
  'use strict';

  const card = document.querySelector('.birthday-name-secret-card');
  const scratchSurface = document.querySelector('#birthday-name-scratch-surface');
  const scratchPaths = document.querySelector('#birthday-name-secret-scratch-paths');
  const image = document.querySelector('.birthday-name-secret-image');
  const status = document.querySelector('#birthday-name-secret-status');

  if (!card || !scratchSurface || !scratchPaths || !image || !status) {
    console.error('Birthday portrait scratch reveal could not be initialized.');
    return;
  }

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const viewBoxWidth = 1672;
  const viewBoxHeight = 941;
  const scratchThreshold = viewBoxWidth * 4;
  let activeStroke = null;
  let activePointerId = null;
  let scratchedDistance = 0;
  let revealed = false;

  function getPoint(event) {
    const bounds = scratchSurface.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
    };
  }

  function updateStroke(stroke) {
    const coordinates = stroke.points.map((point) => ({
      x: point.x * viewBoxWidth,
      y: point.y * viewBoxHeight
    }));
    const pathData = coordinates.length === 1
      ? `M ${coordinates[0].x} ${coordinates[0].y} l 0.01 0`
      : coordinates.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

    stroke.path.setAttribute('d', pathData);
  }

  function revealPortrait() {
    if (revealed) return;

    revealed = true;
    scratchSurface.hidden = true;
    image.removeAttribute('aria-hidden');
    status.textContent = 'Your birthday portrait has been revealed.';
  }

  scratchSurface.addEventListener('pointerdown', (event) => {
    if (revealed || event.button !== 0) return;

    event.preventDefault();
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#000');
    path.setAttribute('stroke-width', '96');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    activeStroke = { points: [getPoint(event)], path };
    activePointerId = event.pointerId;
    scratchPaths.appendChild(path);
    updateStroke(activeStroke);
    scratchSurface.setPointerCapture(event.pointerId);
  });

  scratchSurface.addEventListener('pointermove', (event) => {
    if (!activeStroke || event.pointerId !== activePointerId) return;

    const previous = activeStroke.points[activeStroke.points.length - 1];
    const point = getPoint(event);
    const distance = Math.hypot(
      (point.x - previous.x) * viewBoxWidth,
      (point.y - previous.y) * viewBoxHeight
    );
    if (distance < 2) return;

    activeStroke.points.push(point);
    scratchedDistance += distance;
    updateStroke(activeStroke);
  });

  function stopScratching(event) {
    if (!activeStroke || event.pointerId !== activePointerId) return;

    activeStroke = null;
    activePointerId = null;
    if (scratchedDistance >= scratchThreshold) revealPortrait();
  }

  scratchSurface.addEventListener('pointerup', stopScratching);
  scratchSurface.addEventListener('pointercancel', stopScratching);
  scratchSurface.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    revealPortrait();
  });
})();

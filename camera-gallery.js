(function () {
  'use strict';

  function roundedBox(width, height, depth, radius, bevel) {
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);

    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: bevel > 0,
      bevelSegments: 4,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  }

  function createMaterial(color, metalness, roughness, extra) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color: color,
      metalness: metalness,
      roughness: roughness
    }, extra || {}));
  }

  function createBrushedFinish() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#e8f4e9');
    gradient.addColorStop(0.48, '#bddfc2');
    gradient.addColorStop(1, '#8fbd98');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y += 2) {
      context.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(26,68,34,0.025)';
      context.fillRect(0, y, canvas.width, 1);
    }

    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
  }

  function addRoundedPanel(parent, x, y, z, width, height, depth, radius, material, bevel) {
    const mesh = new THREE.Mesh(
      roundedBox(width, height, depth, radius, bevel || 0),
      material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addAxialCylinder(parent, radius, depth, x, y, z, material, segments) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, depth, segments || 48),
      material
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addRing(parent, radius, tube, x, y, z, material) {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 12, 72),
      material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function labelTexture(text, color, size) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = color;
    context.font = `600 ${size || 48}px Arial, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.needsUpdate = true;
    return texture;
  }

  function addLabel(parent, text, x, y, z, width, height, color, back) {
    const material = new THREE.MeshBasicMaterial({
      map: labelTexture(text, color, text.length > 12 ? 34 : 50),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    label.position.set(x, y, z);
    if (back) {
      label.rotation.y = Math.PI;
    }
    parent.add(label);
    return label;
  }

  function addButtonMark(parent, text, x, y, z, size) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    context.fillStyle = '#35593b';
    context.font = `700 ${text.length > 2 ? 62 : 150}px Arial, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2 + 3);
    const texture = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const mark = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    mark.position.set(x, y, z);
    mark.rotation.y = Math.PI;
    parent.add(mark);
    return mark;
  }

  function addCameraBody(cameraGroup, photos) {
    const mintMetal = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: createBrushedFinish(),
      metalness: 0.52,
      roughness: 0.31,
      clearcoat: 0.7,
      clearcoatRoughness: 0.24
    });
    const edgeMetal = createMaterial(0xc5ddc9, 0.82, 0.2);
    const darkMetal = createMaterial(0x191a20, 0.58, 0.24);
    const matte = createMaterial(0x26342a, 0.16, 0.42);
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x182b48,
      metalness: 0.72,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      reflectivity: 0.9
    });
    const bodyWidth = 4.15;
    const bodyHeight = 2.58;
    const bodyDepth = 0.62;

    addRoundedPanel(
      cameraGroup, 0, 0, 0, bodyWidth, bodyHeight, bodyDepth, 0.29, mintMetal, 0.075
    );
    addRoundedPanel(
      cameraGroup, 0, 0, 0.318, bodyWidth - 0.18, bodyHeight - 0.16, 0.045, 0.24,
      mintMetal, 0.015
    );
    addRoundedPanel(
      cameraGroup, 0, 0, -0.318, bodyWidth - 0.18, bodyHeight - 0.16, 0.045, 0.24,
      mintMetal, 0.015
    );

    const lensX = 0.48;
    const lensY = 0.02;
    addAxialCylinder(cameraGroup, 0.82, 0.15, lensX, lensY, 0.4, darkMetal);
    addRing(cameraGroup, 0.77, 0.045, lensX, lensY, 0.49, edgeMetal);
    addAxialCylinder(cameraGroup, 0.69, 0.12, lensX, lensY, 0.53, darkMetal);
    addRing(cameraGroup, 0.61, 0.032, lensX, lensY, 0.61, edgeMetal);
    addAxialCylinder(cameraGroup, 0.54, 0.12, lensX, lensY, 0.65, darkMetal);
    addRing(cameraGroup, 0.46, 0.025, lensX, lensY, 0.73, createMaterial(0x9297a3, 0.88, 0.18));
    addAxialCylinder(cameraGroup, 0.39, 0.1, lensX, lensY, 0.76, glass);
    addRing(cameraGroup, 0.3, 0.012, lensX, lensY, 0.816, createMaterial(0x55749b, 0.76, 0.14));
    addAxialCylinder(cameraGroup, 0.14, 0.012, lensX, lensY, 0.817, darkMetal, 36);

    const flash = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.23, 0.09),
      createMaterial(0xe8f2e9, 0.42, 0.2)
    );
    flash.position.set(-1.12, 0.84, 0.36);
    flash.castShadow = true;
    cameraGroup.add(flash);
    const flashGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.12, 0.012),
      createMaterial(0xf0f7f1, 0.25, 0.13, { emissive: 0x101b12 })
    );
    flashGlass.position.set(-1.12, 0.84, 0.415);
    cameraGroup.add(flashGlass);

    addRoundedPanel(cameraGroup, -1.68, 0.84, 0.36, 0.31, 0.27, 0.09, 0.06, matte, 0.01);
    addRoundedPanel(cameraGroup, -1.68, 0.84, 0.413, 0.21, 0.16, 0.012, 0.04, edgeMetal, 0);
    addRoundedPanel(cameraGroup, 1.31, 1.02, 0.36, 0.9, 0.25, 0.09, 0.12, darkMetal, 0.015);
    addRoundedPanel(cameraGroup, 1.31, 1.02, 0.414, 0.7, 0.13, 0.018, 0.06, edgeMetal, 0.004);
    addRoundedPanel(cameraGroup, 1.31, 1.02, 0.427, 0.035, 0.14, 0.012, 0.01, darkMetal, 0);

    for (let index = 0; index < 7; index += 1) {
      const speaker = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 10, 8),
        darkMetal
      );
      speaker.position.set(-0.88 + (index % 4) * 0.095, 0.55 - Math.floor(index / 4) * 0.08, 0.354);
      cameraGroup.add(speaker);
    }

    const shutter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.1, 32),
      edgeMetal
    );
    shutter.position.set(1.73, 0.42, 0.34);
    shutter.castShadow = true;
    cameraGroup.add(shutter);
    addLabel(cameraGroup, 'DSC-W130  SUPER STEADYSHOT', 0.05, 1.13, 0.362, 1.55, 0.12, '#35593b', false);
    addLabel(cameraGroup, 'SONY', -1.13, -0.63, 0.362, 0.72, 0.17, '#2d4d34', false);
    addLabel(cameraGroup, 'Cyber-shot', -1.13, -0.9, 0.362, 0.9, 0.17, '#2d4d34', false);

    addRoundedPanel(cameraGroup, 0, -1.08, 0, 1.15, 0.19, 0.69, 0.08, mintMetal, 0.035);
    addRoundedPanel(cameraGroup, -0.4, -1.1, -0.37, 1.25, 0.08, 0.02, 0.04, darkMetal, 0);
    addRoundedPanel(cameraGroup, 1.95, 0, 0, 0.12, 1.0, 0.42, 0.05, darkMetal, 0.02);

    addRoundedPanel(cameraGroup, -0.55, 0.03, -0.382, 2.82, 2.26, 0.08, 0.2, darkMetal, 0.025);
    addRoundedPanel(cameraGroup, -0.55, 0.03, -0.429, 2.64, 2.08, 0.035, 0.16, matte, 0.008);

    const displayCanvas = document.createElement('canvas');
    displayCanvas.width = 480;
    displayCanvas.height = 360;
    const displayContext = displayCanvas.getContext('2d');
    const displayTexture = new THREE.CanvasTexture(displayCanvas);
    if ('colorSpace' in displayTexture && THREE.SRGBColorSpace) displayTexture.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in displayTexture && THREE.sRGBEncoding) displayTexture.encoding = THREE.sRGBEncoding;
    displayTexture.minFilter = THREE.LinearFilter;
    displayTexture.magFilter = THREE.LinearFilter;
    displayTexture.needsUpdate = true;

    const display = new THREE.Mesh(
      new THREE.PlaneGeometry(2.42, 1.8),
      new THREE.MeshBasicMaterial({ map: displayTexture, toneMapped: false, side: THREE.DoubleSide })
    );
    display.position.set(-0.55, 0.03, -0.48);
    display.rotation.y = Math.PI;
    cameraGroup.add(display);

    addAxialCylinder(cameraGroup, 0.41, 0.09, 1.5, 0.04, -0.4, edgeMetal);
    addRing(cameraGroup, 0.34, 0.035, 1.5, 0.04, -0.45, darkMetal);
    addAxialCylinder(cameraGroup, 0.26, 0.04, 1.5, 0.04, -0.47, matte);
    addLabel(cameraGroup, 'MENU', 1.5, 0.72, -0.37, 0.4, 0.1, '#35593b', true);
    addLabel(cameraGroup, 'DISP', 1.5, -0.68, -0.37, 0.4, 0.1, '#35593b', true);
    addLabel(cameraGroup, 'SONY', -0.35, 1.12, -0.37, 0.65, 0.14, '#35593b', true);
    addLabel(cameraGroup, 'DSC-W130', 1.45, -1.02, -0.37, 0.95, 0.09, '#35593b', true);

    const actionButtons = {};
    function addActionButton(action, x, y, radius, label) {
      const material = createMaterial(0x293b2d, 0.14, 0.4, { emissive: 0x000000 });
      const button = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.075, 28),
        material
      );
      button.rotation.x = Math.PI / 2;
      button.position.set(x, y, -0.52);
      button.castShadow = true;
      button.userData.action = action;
      button.userData.restZ = button.position.z;
      button.userData.pressTarget = 0;
      button.userData.hovered = false;
      cameraGroup.add(button);
      actionButtons[action] = button;
      if (label) addButtonMark(cameraGroup, label, x, y, -0.57, radius * 1.65);
    }

    addActionButton('up', 1.5, 0.29, 0.095, '↑');
    addActionButton('down', 1.5, -0.21, 0.095, '↓');
    addActionButton('left', 1.25, 0.04, 0.095, '←');
    addActionButton('right', 1.75, 0.04, 0.095, '→');
    addActionButton('center', 1.5, 0.04, 0.13, 'OK');
    addActionButton('playback', 1.91, 0.78, 0.13, 'PLAY');
    addActionButton('back', 1.91, -0.78, 0.13, 'BACK');
    addActionButton('zoom-in', 1.97, 0.42, 0.12, 'T');
    addActionButton('zoom-out', 1.97, -0.39, 0.12, 'W');

    const cachedPhotos = new Map();
    let activePhoto = 0;
    let photoImage = null;
    let photoLoading = false;
    let photoLoadError = false;
    let isPlaying = false;
    let isBooting = false;
    let bootStarted = 0;
    let photoZoom = 1;
    let flickerUntil = 0;
    let transitionStarted = 0;

    function renderDisplay(now) {
      displayContext.fillStyle = '#111e14';
      displayContext.fillRect(0, 0, displayCanvas.width, displayCanvas.height);
      displayContext.fillStyle = 'rgba(255,255,255,0.88)';
      displayContext.font = '11px Arial, sans-serif';
      displayContext.fillText(isBooting ? 'POWER ON' : isPlaying ? 'SLIDE SHOW' : 'PLAYBACK', 16, 22);
      displayContext.fillText('▰', 418, 22);
      displayContext.fillStyle = '#a8d7af';
      displayContext.fillRect(439, 13, 20, 10);
      displayContext.fillStyle = '#2b3d30';
      displayContext.fillRect(441, 15, 15, 6);

      if (isBooting) {
        displayContext.fillStyle = '#111e14';
        displayContext.fillRect(16, 34, 448, 282);
        displayContext.fillStyle = '#f3faf4';
        displayContext.textAlign = 'center';
        displayContext.font = '600 23px Arial, sans-serif';
        displayContext.fillText('SONY', 240, 168);
        displayContext.font = '12px Arial, sans-serif';
        displayContext.fillText('Cyber-shot', 240, 192);
        displayContext.fillStyle = '#2f4833';
        displayContext.fillRect(86, 220, 308, 4);
        displayContext.fillStyle = '#8fc397';
        displayContext.fillRect(86, 220, 308 * Math.min(1, (now - bootStarted) / 700), 4);
        displayContext.textAlign = 'left';
      } else if (photoImage) {
        const area = { x: 16, y: 34, width: 448, height: 282 };
        const scale = Math.min(area.width / photoImage.naturalWidth, area.height / photoImage.naturalHeight) * photoZoom;
        const width = photoImage.naturalWidth * scale;
        const height = photoImage.naturalHeight * scale;
        const opacity = Math.min(1, (now - transitionStarted) / 180);
        displayContext.save();
        displayContext.beginPath();
        displayContext.rect(area.x, area.y, area.width, area.height);
        displayContext.clip();
        displayContext.globalAlpha = opacity;
        displayContext.drawImage(photoImage, area.x + (area.width - width) / 2, area.y + (area.height - height) / 2, width, height);
        displayContext.restore();
        const reflection = displayContext.createLinearGradient(area.x, area.y, area.x + area.width, area.y + area.height);
        reflection.addColorStop(0, 'rgba(255,255,255,0.16)');
        reflection.addColorStop(0.35, 'rgba(255,255,255,0.015)');
        reflection.addColorStop(0.7, 'rgba(255,255,255,0)');
        displayContext.fillStyle = reflection;
        displayContext.fillRect(area.x, area.y, area.width, area.height);
      } else {
        displayContext.fillStyle = '#17261a';
        displayContext.fillRect(16, 34, 448, 282);
        displayContext.fillStyle = '#eaf3eb';
        displayContext.font = '13px Arial, sans-serif';
        displayContext.textAlign = 'center';
        displayContext.fillText(photoLoading ? 'READING MEMORY...' : photoLoadError ? 'IMAGE UNAVAILABLE' : 'CAMERA READY', 240, 178);
        displayContext.textAlign = 'left';
      }

      if (photoLoading) {
        const angle = now / 240;
        displayContext.beginPath();
        displayContext.arc(240, 198, 9, angle, angle + Math.PI * 1.45);
        displayContext.strokeStyle = '#f4fbf5';
        displayContext.lineWidth = 2;
        displayContext.stroke();
      }

      if (now < flickerUntil) {
        displayContext.fillStyle = 'rgba(255,255,255,0.16)';
        displayContext.fillRect(16, 34, 448, 282);
      }
      displayContext.fillStyle = 'rgba(5,8,12,0.88)';
      displayContext.fillRect(0, 322, 480, 38);
      displayContext.fillStyle = '#f3faf4';
      displayContext.font = '11px Arial, sans-serif';
      displayContext.fillText(isPlaying ? '▶ SLIDE SHOW' : 'PHOTO', 16, 345);
      const total = photos.length;
      displayContext.textAlign = 'right';
      displayContext.fillText(
        `${String(activePhoto + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
        462,
        345
      );
      displayContext.textAlign = 'left';
      displayTexture.needsUpdate = true;
    }

    function loadPhoto(index) {
      if (!photos[index]) return;
      if (cachedPhotos.has(index)) {
        photoImage = cachedPhotos.get(index);
        photoLoading = false;
        photoLoadError = false;
        renderDisplay(performance.now());
        return;
      }

      photoLoading = true;
      photoLoadError = false;
      renderDisplay(performance.now());
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        cachedPhotos.set(index, image);
        if (index === activePhoto) {
          photoImage = image;
          photoLoading = false;
          photoLoadError = false;
          transitionStarted = performance.now();
          renderDisplay(performance.now());
        }
      };
      image.onerror = () => {
        console.warn(`Could not load gallery image for camera display: ${photos[index].src}`);
        if (index === activePhoto) {
          photoLoading = false;
          photoLoadError = true;
          renderDisplay(performance.now());
        }
      };
      image.src = photos[index].src;
    }

    function setPhotoIndex(index) {
      if (!photos.length) return;
      const nextPhoto = (index + photos.length) % photos.length;
      if (nextPhoto === activePhoto) return;

      activePhoto = nextPhoto;
      photoImage = nextPhoto >= 0 ? cachedPhotos.get(nextPhoto) || null : null;
      photoLoading = !photoImage;
      photoLoadError = false;
      flickerUntil = performance.now() + 90;
      transitionStarted = performance.now();
      loadPhoto(nextPhoto);
      renderDisplay(performance.now());
    }

    function setPlayback(playing) {
      isPlaying = playing;
      renderDisplay(performance.now());
    }

    function setBooting(booting) {
      if (isBooting === booting) return;
      isBooting = booting;
      bootStarted = performance.now();
      renderDisplay(bootStarted);
    }

    function setZoom(value) {
      photoZoom = Math.max(0.65, Math.min(3, value));
      renderDisplay(performance.now());
    }

    function getPhoto() {
      return {
        image: cachedPhotos.get(activePhoto) || null,
        index: activePhoto
      };
    }

    function renderFrame(now) {
      if (isBooting || photoLoading || now < flickerUntil || (photoImage && now - transitionStarted < 180)) {
        renderDisplay(now);
      }
    }

    renderDisplay(performance.now());
    loadPhoto(activePhoto);

    return {
      group: cameraGroup,
      actionButtons: actionButtons,
      setPhotoIndex: setPhotoIndex,
      setPlayback: setPlayback,
      setBooting: setBooting,
      setZoom: setZoom,
      getPhoto: getPhoto,
      renderFrame: renderFrame,
      displayCanvas: displayCanvas
    };
  }

  function create(canvas, photos, section) {
    if (!window.THREE) throw new Error('Three.js is required for the camera gallery.');
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    camera.position.set(0, 0.18, 9.1);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xf2fbf3, 0x1e3925, 1.35));
    const keyLight = new THREE.DirectionalLight(0xf4fbf5, 2.4);
    keyLight.position.set(-4.5, 6, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xa6d3ad, 1.05);
    fillLight.position.set(4, 1, 4);
    scene.add(fillLight);
    const rimLight = new THREE.PointLight(0x71b67c, 10, 14);
    rimLight.position.set(2.5, 3.8, -3.2);
    scene.add(rimLight);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 128;
    const shadowContext = shadowCanvas.getContext('2d');
    const shadowGradient = shadowContext.createRadialGradient(128, 64, 10, 128, 64, 126);
    shadowGradient.addColorStop(0, 'rgba(0,0,0,0.42)');
    shadowGradient.addColorStop(1, 'rgba(0,0,0,0)');
    shadowContext.fillStyle = shadowGradient;
    shadowContext.fillRect(0, 0, shadowCanvas.width, shadowCanvas.height);
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const groundShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 2.1),
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false
      })
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.set(0, -1.54, 0.1);
    scene.add(groundShadow);

    const cameraGroup = new THREE.Group();
    cameraGroup.scale.setScalar(0.82);
    cameraGroup.position.set(0, 0.08, -0.3);
    scene.add(cameraGroup);
    const galleryPhotos = Array.isArray(photos) ? photos : [];
    const model = addCameraBody(cameraGroup, galleryPhotos);
    const turnEnd = 0.4;
    const photoStart = 0.48;
    const baseCameraDistance = 9.1;
    const viewer = document.getElementById('gallery-camera-viewer');
    const viewerImage = document.getElementById('gallery-camera-viewer-image');
    const viewerBackdrop = document.getElementById('gallery-camera-viewer-backdrop');
    const viewerStatus = document.getElementById('gallery-camera-viewer-status');
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitButtons = Object.values(model.actionButtons);
    const state = {
      progress: 0,
      targetRotation: 0,
      currentRotation: 0,
      targetRoll: 0,
      currentRoll: 0,
      playing: false,
      slideshowTimer: 0,
      startupTimer: 0,
      startupStarted: false,
      photoZoom: 1,
      activePhoto: 0,
      viewerOpen: false,
      interactiveEntered: false,
      currentScale: 0.82,
      visible: !('IntersectionObserver' in window),
      rafId: 0,
      disposed: false
    };
    let onStateChange = function () {};

    function getState() {
      return {
        photoIndex: state.interactiveEntered ? state.activePhoto : null,
        side: state.progress >= turnEnd ? 'back' : state.progress <= 0.0005 ? 'front' : null,
        playing: state.playing,
        viewerOpen: state.viewerOpen
      };
    }

    function notifyStateChange() {
      onStateChange(getState());
    }

    function resize() {
      const width = Math.max(1, canvas.clientWidth || window.innerWidth);
      const height = Math.max(1, canvas.clientHeight || window.innerHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = width < 600 ? 37 : 34;
      camera.position.z = width < 600 ? 13.8 : baseCameraDistance;
      camera.updateProjectionMatrix();
      render();
    }

    function render() {
      if (state.disposed) return;
      renderer.render(scene, camera);
    }

    function tick(now) {
      state.rafId = 0;
      if (state.disposed || !state.visible || document.hidden) return;
      const turnProgress = Math.min(1, state.progress / turnEnd);
      const easedTurn = turnProgress * turnProgress * (3 - 2 * turnProgress);
      const desiredScale = 0.82 + easedTurn * 0.42;
      state.currentScale += (desiredScale - state.currentScale) * 0.12;
      cameraGroup.scale.setScalar(state.currentScale);
      cameraGroup.position.set(0, 0.08 + Math.sin(now / 1200) * 0.025 * (1 - easedTurn), -0.3 + easedTurn);
      camera.position.z = (window.innerWidth < 600 ? 13.8 : baseCameraDistance) - easedTurn * 0.85;
      camera.fov = (window.innerWidth < 600 ? 37 : 34) + easedTurn * 2;
      camera.updateProjectionMatrix();
      const rotationDifference = state.targetRotation - state.currentRotation;
      const smoothing = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.12;
      state.currentRotation += rotationDifference * smoothing;
      state.currentRoll += (state.targetRoll - state.currentRoll) * smoothing;
      cameraGroup.rotation.y = state.currentRotation;
      cameraGroup.rotation.z = state.currentRoll;
      hitButtons.forEach((button) => {
        const targetZ = button.userData.restZ + (button.userData.pressTarget ? 0.035 : 0);
        button.position.z += (targetZ - button.position.z) * 0.42;
        button.material.emissive.setHex(button.userData.hovered ? 0x193820 : 0x000000);
      });
      model.renderFrame(now);
      updateViewer();
      render();
      state.rafId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (state.rafId || state.disposed || !state.visible || document.hidden) return;
      state.rafId = window.requestAnimationFrame(tick);
    }

    function setProgress(value) {
      const nextProgress = Math.max(0, Math.min(1, Number(value) || 0));
      const wasInteractive = state.interactiveEntered;
      state.progress = nextProgress;

      const turnProgress = Math.min(1, state.progress / turnEnd);
      state.targetRotation = turnProgress * Math.PI;
      state.targetRoll = Math.sin(turnProgress * Math.PI) * (Math.PI / 90);
      state.interactiveEntered = nextProgress >= photoStart;

      if (nextProgress < turnEnd) {
        if (state.startupTimer) {
          window.clearTimeout(state.startupTimer);
          state.startupTimer = 0;
        }
        state.startupStarted = false;
        model.setBooting(false);
      } else if (!state.interactiveEntered && !state.startupStarted) {
        state.startupStarted = true;
        model.setBooting(true);
        state.startupTimer = window.setTimeout(() => {
          state.startupTimer = 0;
          if (!state.interactiveEntered && state.progress >= turnEnd) model.setBooting(false);
          start();
        }, 700);
      } else if (state.interactiveEntered) {
        if (state.startupTimer) {
          window.clearTimeout(state.startupTimer);
          state.startupTimer = 0;
        }
        state.startupStarted = false;
        model.setBooting(false);
      }

      if (!wasInteractive && state.interactiveEntered) {
        model.setPhotoIndex(state.activePhoto);
        notifyStateChange();
      } else if (wasInteractive && !state.interactiveEntered) {
        setPlayback(false);
        state.viewerOpen = false;
        if (viewer) {
          viewer.classList.remove('is-open');
          viewer.setAttribute('aria-hidden', 'true');
        }
        if (viewerImage) viewerImage.style.transform = 'scale(1)';
        notifyStateChange();
      }
      start();
      return getState();
    }

    function setPhotoIndex(index) {
      if (!galleryPhotos.length) return;
      state.activePhoto = (index + galleryPhotos.length) % galleryPhotos.length;
      model.setPhotoIndex(state.activePhoto);
      notifyStateChange();
      start();
    }

    function setZoom(direction) {
      state.photoZoom = Math.max(0.65, Math.min(3, state.photoZoom + direction * 0.25));
      model.setZoom(state.photoZoom);
      if (viewerImage) viewerImage.style.transform = `scale(${state.photoZoom})`;
      start();
    }

    function setPlayback(playing) {
      if (playing && !state.interactiveEntered) return;
      if (state.slideshowTimer) {
        window.clearInterval(state.slideshowTimer);
        state.slideshowTimer = 0;
      }
      state.playing = Boolean(playing) && !state.viewerOpen;
      model.setPlayback(state.playing);
      if (state.playing) {
        state.slideshowTimer = window.setInterval(() => {
          setPhotoIndex(state.activePhoto + 1);
        }, 3200);
      }
      notifyStateChange();
      start();
      return state.playing;
    }

    function togglePlayback() {
      return setPlayback(!state.playing);
    }

    function updateViewer() {
      if (!viewer || !viewerImage || !state.viewerOpen) return;
      const photo = model.getPhoto();
      if (!photo.image) {
        if (viewerStatus) viewerStatus.textContent = 'Loading photo.';
        return;
      }
      const source = photo.image.currentSrc || photo.image.src;
      if (viewerImage.src !== source) {
        viewerImage.src = source;
        viewerImage.alt = galleryPhotos[photo.index].title || `Memory ${photo.index + 1}`;
        if (viewerBackdrop) viewerBackdrop.style.backgroundImage = `url("${source}")`;
        if (viewerStatus) viewerStatus.textContent = '';
      }
    }

    function setViewer(open) {
      if (!state.interactiveEntered) return false;
      state.viewerOpen = Boolean(open);
      if (state.viewerOpen) setPlayback(false);
      if (viewer) {
        viewer.classList.toggle('is-open', state.viewerOpen);
        viewer.setAttribute('aria-hidden', String(!state.viewerOpen));
      }
      if (state.viewerOpen) updateViewer();
      else if (viewerImage) viewerImage.style.transform = 'scale(1)';
      notifyStateChange();
      start();
      return state.viewerOpen;
    }

    function handleAction(action) {
      if (!state.interactiveEntered) return;
      switch (action) {
        case 'left':
          setPhotoIndex(state.activePhoto - 1);
          break;
        case 'right':
          setPhotoIndex(state.activePhoto + 1);
          break;
        case 'up':
          setPlayback(true);
          break;
        case 'down':
          setPlayback(false);
          break;
        case 'playback':
          togglePlayback();
          break;
        case 'center':
          setViewer(!state.viewerOpen);
          break;
        case 'back':
          setViewer(false);
          break;
        case 'zoom-in':
          setZoom(1);
          break;
        case 'zoom-out':
          setZoom(-1);
          break;
      }
    }

    function raycastButton(event) {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return null;
      pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const intersections = raycaster.intersectObjects(hitButtons, false);
      return intersections.length ? intersections[0].object : null;
    }

    let pointerDown = null;
    function handlePointerMove(event) {
      const hoveredButton = raycastButton(event);
      hitButtons.forEach((button) => {
        button.userData.hovered = button === hoveredButton;
      });
      canvas.classList.toggle('is-interactive', Boolean(hoveredButton && state.interactiveEntered));
      start();
      if (pointerDown && Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 12) {
        pointerDown.moved = true;
      }
    }

    function handlePointerDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      const button = raycastButton(event);
      if (!button) return;
      pointerDown = { button: button, x: event.clientX, y: event.clientY, moved: false };
      button.userData.pressTarget = 1;
      if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
      start();
    }

    function handlePointerUp(event) {
      if (!pointerDown) return;
      const pressedButton = pointerDown.button;
      const releasedOnButton = raycastButton(event);
      const shouldActivate = !pointerDown.moved && releasedOnButton === pressedButton;
      pressedButton.userData.pressTarget = 0;
      pointerDown = null;
      if (shouldActivate) handleAction(pressedButton.userData.action);
      start();
    }

    function handlePointerCancel() {
      if (pointerDown) pointerDown.button.userData.pressTarget = 0;
      pointerDown = null;
    }

    function handlePointerLeave() {
      if (pointerDown) return;
      hitButtons.forEach((button) => { button.userData.hovered = false; });
      canvas.classList.remove('is-interactive');
      start();
    }

    function handleKeyDown(event) {
      if (!state.viewerOpen) return;
      if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault();
        setViewer(false);
      } else if (event.key === 'ArrowLeft') {
        setPhotoIndex(state.activePhoto - 1);
      } else if (event.key === 'ArrowRight') {
        setPhotoIndex(state.activePhoto + 1);
      } else if (event.key === '+' || event.key === '=') {
        setZoom(1);
      } else if (event.key === '-') {
        setZoom(-1);
      }
    }

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerCancel);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('keydown', handleKeyDown);

    const visibilityObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
        state.visible = entries.some((entry) => entry.isIntersecting);
        if (state.visible) start();
        else if (state.rafId) {
          window.cancelAnimationFrame(state.rafId);
          state.rafId = 0;
        }
      }, { threshold: 0.01 })
      : null;
    if (visibilityObserver) visibilityObserver.observe(section || canvas);

    function handleVisibilityChange() {
      if (document.hidden && state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      } else {
        start();
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    function dispose() {
      if (state.disposed) return;
      state.disposed = true;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      if (state.slideshowTimer) window.clearInterval(state.slideshowTimer);
      if (state.startupTimer) window.clearTimeout(state.startupTimer);
      if (visibilityObserver) visibilityObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerCancel);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('keydown', handleKeyDown);
      scene.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material.dispose();
      });
      renderer.dispose();
    }

    window.addEventListener('pagehide', dispose, { once: true });
    window.addEventListener('resize', resize);
    resize();
    setProgress(0);
    start();

    return {
      setProgress: setProgress,
      setOnStateChange: (callback) => {
        onStateChange = typeof callback === 'function' ? callback : function () {};
        onStateChange(getState());
      },
      setPhotoIndex: setPhotoIndex,
      setPlayback: setPlayback,
      setZoom: setZoom,
      setViewer: setViewer,
      resize: resize,
      render: render,
      dispose: dispose
    };
  }

  window.CameraGallery = { create: create };
})();

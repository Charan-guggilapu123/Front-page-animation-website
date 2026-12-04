(function () {
  'use strict';

  const frame = document.getElementById('theatre-frame');
  const canvas = document.getElementById('theatre-canvas');
  const loading = document.getElementById('theatre-loading');
  const fallback = document.getElementById('theatre-fallback');
  const intro = document.getElementById('theatre-intro-overlay');
  const enterButton = document.getElementById('theatre-enter');
  const leftButton = document.getElementById('theatre-turn-left');
  const rightButton = document.getElementById('theatre-turn-right');
  const zoomControls = document.getElementById('theatre-zoom-controls');
  const zoomInButton = document.getElementById('theatre-zoom-in');
  const zoomOutButton = document.getElementById('theatre-zoom-out');
  const lookHint = document.getElementById('theatre-look-hint');
  const screeningControls = document.getElementById('theatre-screening-controls');
  const startButton = document.getElementById('theatre-start');
  const playbackControls = document.getElementById('theatre-playback');
  const previousButton = document.getElementById('theatre-previous');
  const pauseButton = document.getElementById('theatre-pause');
  const nextButton = document.getElementById('theatre-next');
  const exitButton = document.getElementById('theatre-exit-screening');
  const caption = document.getElementById('theatre-caption');
  const config = window.MEMORY_THEATRE_CONFIG;

  if (!frame || !canvas || !loading || !fallback || !intro || !enterButton ||
      !leftButton || !rightButton || !zoomControls || !zoomInButton ||
      !zoomOutButton || !screeningControls || !startButton ||
      !playbackControls || !previousButton || !pauseButton || !nextButton ||
      !exitButton || !caption || !config) return;

  let renderer;
  let scene;
  let camera;
  let animationFrame = 0;
  let resizeObserver;
  let isVisible = true;
  let disposed = false;
  const state = {
    entered: false,
    entering: false,
    entranceStartedAt: 0,
    yaw: 0,
    targetYaw: 0,
    pitch: 0,
    targetPitch: 0,
    targetFov: 64,
    dragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    screenLayers: [],
    titleMaterial: null,
    loadedPhotos: [],
    activeLayer: null,
    activePhotoIndex: -1,
    transition: null,
    screening: false,
    paused: false,
    nextSlideAt: 0,
    lastFrameAt: 0,
    auditoriumLights: [],
    lightLevel: 0.72,
    targetLightLevel: 0.72,
    projectorBeam: null,
    beamOpacity: 0,
    projectorDust: null,
    screenGlowLight: null,
    targetScreenGlow: 0.12,
    endingTextures: [],
    endingIndex: -1,
    endingNextAt: 0
  };

  const cameraPath = [
    new THREE.Vector3(0, 1.8, 44),
    new THREE.Vector3(0, 1.8, 21.1),
    new THREE.Vector3(0, 1.8, 14.5),
    new THREE.Vector3(0, 3.3, 10.5)
  ];
  const entranceCurve = new THREE.CatmullRomCurve3(cameraPath, false, 'centripetal');
  const materials = {};
  const geometries = {};
  const textureLoader = new THREE.TextureLoader();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function material(name, color, options) {
    if (!materials[name]) {
      materials[name] = new THREE.MeshStandardMaterial(Object.assign({
        color: color,
        roughness: 0.76,
        metalness: 0.08
      }, options || {}));
    }
    return materials[name];
  }

  function boxGeometry(width, height, depth) {
    const key = `${width}|${height}|${depth}`;
    if (!geometries[key]) geometries[key] = new THREE.BoxGeometry(width, height, depth);
    return geometries[key];
  }

  function addBox(parent, width, height, depth, x, y, z, surface, castShadow) {
    const mesh = new THREE.Mesh(boxGeometry(width, height, depth), surface);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow === true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function makeSignTexture(title, subtitle) {
    const sign = document.createElement('canvas');
    sign.width = 1200;
    sign.height = 360;
    const context = sign.getContext('2d');
    if (!context) throw new Error('Could not draw the theatre sign.');
    context.fillStyle = '#cbdbcf';
    context.fillRect(0, 0, sign.width, sign.height);
    context.strokeStyle = '#53735c';
    context.lineWidth = 6;
    context.strokeRect(14, 14, sign.width - 28, sign.height - 28);
    context.textAlign = 'center';
    context.fillStyle = '#1a241d';
    context.font = '600 78px Georgia, serif';
    context.fillText(title, sign.width / 2, 160);
    context.fillStyle = '#425a48';
    context.font = '600 30px Georgia, serif';
    context.fillText(subtitle, sign.width / 2, 226);
    const texture = new THREE.CanvasTexture(sign);
    if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function makePosterTexture(photoPath, label) {
    const canvasElement = document.createElement('canvas');
    canvasElement.width = 512;
    canvasElement.height = 768;
    const context = canvasElement.getContext('2d');
    if (!context) throw new Error('Could not draw a theatre poster.');
    context.fillStyle = '#181316';
    context.fillRect(0, 0, canvasElement.width, canvasElement.height);
    context.fillStyle = '#c3d4c8';
    context.fillRect(22, 22, 468, 724);
    context.fillStyle = '#222f25';
    context.fillRect(36, 36, 440, 620);
    context.textAlign = 'center';
    context.fillStyle = '#c4d9c9';
    context.font = '600 25px Georgia, serif';
    context.fillText('A NIGHT OF', 256, 690);
    context.font = '600 34px Georgia, serif';
    context.fillText(label, 256, 730);

    const texture = new THREE.CanvasTexture(canvasElement);
    if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    textureLoader.load(photoPath, (photo) => {
      const image = photo.image;
      if (!image || !image.width || !image.height) return;
      const target = { x: 48, y: 48, width: 416, height: 592 };
      const scale = Math.max(target.width / image.width, target.height / image.height);
      const sourceWidth = target.width / scale;
      const sourceHeight = target.height / scale;
      context.drawImage(
        image,
        (image.width - sourceWidth) / 2,
        (image.height - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        target.x,
        target.y,
        target.width,
        target.height
      );
      context.strokeStyle = '#a6c1ad';
      context.lineWidth = 4;
      context.strokeRect(target.x, target.y, target.width, target.height);
      texture.needsUpdate = true;
      photo.dispose();
    }, undefined, (error) => {
      console.warn(`Memory Theatre could not load poster image: ${photoPath}`, error);
    });
    return texture;
  }

  function makeRepeatTexture(drawPattern, repeatX, repeatY) {
    const canvasElement = document.createElement('canvas');
    canvasElement.width = 256;
    canvasElement.height = 256;
    const context = canvasElement.getContext('2d');
    if (!context) throw new Error('Could not prepare a theatre material.');
    drawPattern(context, canvasElement.width, canvasElement.height);
    const texture = new THREE.CanvasTexture(canvasElement);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function makeProjectionTexture(title, subtitle) {
    const screen = document.createElement('canvas');
    screen.width = 1400;
    screen.height = 800;
    const context = screen.getContext('2d');
    if (!context) throw new Error('Could not prepare the cinema screen.');
    const gradient = context.createLinearGradient(0, 0, 0, screen.height);
    gradient.addColorStop(0, '#17120f');
    gradient.addColorStop(1, '#08090b');
    context.fillStyle = gradient;
    context.fillRect(0, 0, screen.width, screen.height);
    context.strokeStyle = 'rgba(167, 214, 180, .65)';
    context.lineWidth = 3;
    context.strokeRect(48, 48, screen.width - 96, screen.height - 96);
    context.textAlign = 'center';
    context.fillStyle = '#b1ccb8';
    context.font = '28px Georgia, serif';
    context.fillText(title, screen.width / 2, 330);
    context.fillStyle = '#f4f8f5';
    context.font = '64px Georgia, serif';
    context.fillText(subtitle, screen.width / 2, 410);
    context.fillStyle = 'rgba(167, 214, 180, .72)';
    context.font = '25px Georgia, serif';
    context.fillText('A PRIVATE COLLECTION OF MOMENTS', screen.width / 2, 485);
    const texture = new THREE.CanvasTexture(screen);
    if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function addCanvasPlane(parent, width, height, x, y, z, texture, surfaceOptions) {
    const surface = new THREE.MeshBasicMaterial(Object.assign({
      map: texture,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      toneMapped: false
    }, surfaceOptions || {}));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), surface);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return { mesh: mesh, material: surface };
  }

  function makeDoor(parent, x, y, z, side, isGlass) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    const direction = side === 'left' ? 1 : -1;
    const doorWidth = isGlass ? 2.15 : 2.2;
    const panel = addBox(
      pivot,
      doorWidth,
      4.4,
      0.16,
      direction * doorWidth / 2,
      2.2,
      0,
      isGlass
        ? material('glass', 0x7d8d85, { transparent: true, opacity: 0.25, roughness: 0.18, metalness: 0.22 })
        : material('door-wood', 0x222e25, { roughness: 0.52, metalness: 0.12 }),
      false
    );
    panel.castShadow = false;
    for (let frameIndex = -1; frameIndex <= 1; frameIndex += 1) {
      if (frameIndex !== 0 || !isGlass) {
        addBox(pivot, 0.08, 4.35, 0.2, direction * doorWidth / 2 + frameIndex * 0.82, 2.2, 0.08,
          material('door-trim', 0x61876b, { metalness: 0.56, roughness: 0.38 }));
      }
    }
    addBox(pivot, 0.12, 0.12, 0.27, direction * (doorWidth - 0.22), 2.15, 0.2,
      material('brass-hardware', 0x86a78f, { metalness: 0.68, roughness: 0.28 }));
    return pivot;
  }

  function addPoster(x, photoPath, label, index) {
    const frameMaterial = material('poster-frame', 0x5f8469, { metalness: 0.58, roughness: 0.32 });
    addBox(scene, 3.25, 4.55, 0.36, x, 4.45, 23.03,
      material(`poster-case-${index}`, 0x19231c, { roughness: 0.42 }));
    addBox(scene, 3.05, 4.35, 0.14, x, 4.45, 23.28, frameMaterial);
    addBox(scene, 2.78, 4.08, 0.1, x, 4.45, 23.39,
      material(`poster-mat-${index}`, 0xc9d9cd, { roughness: 0.78 }));
    const poster = addCanvasPlane(scene, 2.63, 3.95, x, 4.45, 23.46,
      makePosterTexture(photoPath, label));
    poster.material.side = THREE.FrontSide;
  }

  function addRopeBarrier(side, firstZ, lastZ, posts) {
    const rope = material('velvet-rope', 0x364f3d, { roughness: 0.82 });
    for (let index = 0; index < posts; index += 1) {
      const z = firstZ + index * (lastZ - firstZ) / (posts - 1);
      const x = side * 3.25;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.15, 1.05, 16),
        material('stanchion-gold', 0x6f9679, { metalness: 0.68, roughness: 0.28 })
      );
      post.position.set(x, 0.52, z);
      scene.add(post);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 16, 10),
        material('stanchion-cap', 0x91b199, { metalness: 0.68, roughness: 0.26 })
      );
      cap.position.set(x, 1.13, z);
      scene.add(cap);
      if (index === 0) continue;

      const previousZ = firstZ + (index - 1) * (lastZ - firstZ) / (posts - 1);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.98, previousZ),
        new THREE.Vector3(x, 0.72, (previousZ + z) / 2),
        new THREE.Vector3(x, 0.98, z)
      ]);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.055, 8, false), rope));
    }
  }

  function buildExterior() {
    const brickTexture = makeRepeatTexture((context, width, height) => {
      context.fillStyle = '#253329';
      context.fillRect(0, 0, width, height);
      for (let row = 0; row < 8; row += 1) {
        const offset = row % 2 ? -16 : 0;
        for (let column = -1; column < 4; column += 1) {
          const x = offset + column * 76;
          const y = row * 32;
          context.fillStyle = row % 2 ? '#2f4134' : '#2b3c30';
          context.fillRect(x + 2, y + 2, 70, 27);
          context.fillStyle = 'rgba(185, 221, 195, 0.08)';
          context.fillRect(x + 5, y + 4, 62, 1);
        }
      }
    }, 3, 2);
    const facade = material('facade', 0xffffff, { map: brickTexture, roughness: 0.88, metalness: 0.04 });
    const stone = material('exterior-stone', 0x393335, { roughness: 0.8 });
    const trim = material('brass-trim', 0x72997c, { metalness: 0.58, roughness: 0.3 });
    addBox(scene, 6, 8.5, 0.8, -7, 4.3, 22.5, facade);
    addBox(scene, 6, 8.5, 0.8, 7, 4.3, 22.5, facade);
    addBox(scene, 8, 3.2, 0.8, 0, 7.05, 22.5, facade);
    addBox(scene, 24, 0.55, 1.2, 0, 8.8, 22.5, trim);
    addBox(scene, 24, 1.3, 1.6, 0, 0.45, 22.5, stone);
    [-11.5, -4.4, 4.4, 11.5].forEach((x) => {
      addBox(scene, 0.65, 8.8, 1.05, x, 4.5, 22.1, trim);
    });

    const exteriorLeftDoor = makeDoor(scene, -2.05, 0.2, 22.05, 'left', true);
    const exteriorRightDoor = makeDoor(scene, 2.05, 0.2, 22.05, 'right', true);
    state.exteriorDoors = [exteriorLeftDoor, exteriorRightDoor];

    const signTexture = makeSignTexture('THE MEMORY THEATRE', 'A Special Collection of Beautiful Moments');
    addCanvasPlane(scene, 12, 3.6, 0, 6.1, 23.02, signTexture);
    addBox(scene, 13.2, 0.16, 0.28, 0, 4.23, 23.04, trim);
    addBox(scene, 13.2, 0.16, 0.28, 0, 7.97, 23.04, trim);
    addPoster(-7, config.photos[1], 'TOGETHER', 1);
    addPoster(7, config.photos[4], 'FOREVER', 2);

    const pavementTexture = makeRepeatTexture((context, width, height) => {
      context.fillStyle = '#253429';
      context.fillRect(0, 0, width, height);
      context.strokeStyle = 'rgba(177, 211, 186, 0.12)';
      context.lineWidth = 2;
      for (let x = 0; x <= width; x += 64) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, height);
        context.stroke();
      }
      for (let y = 0; y <= height; y += 64) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
      }
    }, 6, 5);
    addBox(scene, 30, 0.28, 30, 0, -0.2, 29, material('front-walk', 0xffffff, {
      map: pavementTexture,
      roughness: 0.96
    }));
    addBox(scene, 5.8, 0.08, 19.5, 0, -0.08, 34, material('red-carpet', 0x314637, { roughness: 0.95 }));
    addBox(scene, 0.14, 0.08, 19.5, -2.88, -0.02, 34, trim);
    addBox(scene, 0.14, 0.08, 19.5, 2.88, -0.02, 34, trim);
    addRopeBarrier(-1, 17.5, 43, 8);
    addRopeBarrier(1, 17.5, 43, 8);

    const lampMetal = material('exterior-lamp-metal', 0x26352a, { metalness: 0.55, roughness: 0.48 });
    const lampGlow = material('exterior-lamp-glow', 0xc0d7c6, {
      emissive: 0x9dc0a6,
      emissiveIntensity: 0.9,
      roughness: 0.3
    });
    [-9.3, 9.3].forEach((x) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 5.8, 14), lampMetal);
      pole.position.set(x, 2.9, 29);
      scene.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 12), lampGlow);
      lamp.scale.y = 1.18;
      lamp.position.set(x, 6.05, 29);
      scene.add(lamp);
      const glow = new THREE.PointLight(0xb0ccb7, 1.35, 18, 2);
      glow.position.set(x, 5.7, 29);
      scene.add(glow);
    });
    const marqueeLights = new THREE.PointLight(0xb0ccb7, 1.1, 16, 2);
    marqueeLights.position.set(0, 8.1, 21.4);
    scene.add(marqueeLights);

    const starCount = 130;
    const starPositions = new Float32Array(starCount * 3);
    for (let star = 0; star < starCount; star += 1) {
      const offset = star * 3;
      starPositions[offset] = (Math.random() - 0.5) * 90;
      starPositions[offset + 1] = 8.5 + Math.random() * 32;
      starPositions[offset + 2] = Math.random() * 18;
    }
    const starsGeometry = new THREE.BufferGeometry();
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starsGeometry,
      new THREE.PointsMaterial({
        color: 0xcbd9cf,
        size: 0.12,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true
      })
    );
    scene.add(stars);
  }

  function buildAuditorium() {
    const wall = material('wall', 0x1c271f, { roughness: 0.86 });
    const carpetTexture = makeRepeatTexture((context, width, height) => {
      context.fillStyle = '#253429';
      context.fillRect(0, 0, width, height);
      for (let y = 0; y < height; y += 3) {
        context.fillStyle = y % 6 ? 'rgba(204, 231, 211, 0.035)' : 'rgba(0, 0, 0, 0.09)';
        context.fillRect(0, y, width, 1);
      }
      for (let x = 0; x < width; x += 16) {
        context.fillStyle = 'rgba(152, 198, 164, 0.025)';
        context.fillRect(x, 0, 1, height);
      }
    }, 7, 5);
    const velvetTexture = makeRepeatTexture((context, width, height) => {
      const gradient = context.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, '#1f2c22');
      gradient.addColorStop(0.23, '#374e3d');
      gradient.addColorStop(0.5, '#26362a');
      gradient.addColorStop(0.76, '#415947');
      gradient.addColorStop(1, '#1f2c22');
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      for (let x = 0; x < width; x += 8) {
        context.fillStyle = x % 16 ? 'rgba(218, 237, 223, 0.035)' : 'rgba(0, 0, 0, 0.08)';
        context.fillRect(x, 0, 2, height);
      }
    }, 1, 1);
    const carpet = material('carpet', 0xffffff, { map: carpetTexture, roughness: 0.98 });
    const darkTrim = material('dark-trim', 0x161317, { roughness: 0.57 });
    const velvet = material('velvet', 0xffffff, { map: velvetTexture, roughness: 0.92 });
    const velvetHighlight = material('velvet-highlight', 0xb2c7b8, { map: velvetTexture, roughness: 0.88 });
    const gold = material('interior-gold', 0x5f8368, { metalness: 0.55, roughness: 0.38 });
    const aisleCarpet = material('aisle-carpet', 0x334839, { map: carpetTexture, roughness: 0.96 });
    const aisleLight = material('aisle-light', 0x99bea3, {
      emissive: 0x93ba9d,
      emissiveIntensity: 0.65
    });

    addBox(scene, 21.8, 0.45, 30, 0, -0.27, 1, carpet);
    addBox(scene, 21.8, 0.25, 30, 0, 10.1, 1, darkTrim);
    addBox(scene, 0.55, 9.7, 30, -10.7, 4.65, 1, wall);
    addBox(scene, 0.55, 9.7, 30, 10.7, 4.65, 1, wall);

    const rearWall = material('rear-wall', 0x253429, { roughness: 0.82 });
    addBox(scene, 7.8, 9.6, 0.55, -7.1, 4.65, 15.3, rearWall);
    addBox(scene, 7.8, 9.6, 0.55, 7.1, 4.65, 15.3, rearWall);
    addBox(scene, 6.4, 4.8, 0.55, 0, 7.25, 15.3, rearWall);
    addBox(scene, 22, 0.35, 0.5, 0, 0.05, 15.3, gold);
    makeDoor(scene, -2.05, 0.15, 15.05, 'left', false).rotation.y = -0.96;
    makeDoor(scene, 2.05, 0.15, 15.05, 'right', false).rotation.y = 0.96;

    for (let i = 0; i < 8; i += 1) {
      const z = -10.5 + i * 3.1;
      [-1, 1].forEach((side) => {
        addBox(scene, 0.14, 2.25, 1.75, side * 10.36, 4.7, z, darkTrim);
        addBox(scene, 0.2, 1.9, 1.48, side * 10.23, 4.7, z, material(`acoustic-${side}-${i}`, 0x344839, { roughness: 0.9 }));
        if (i % 4 === 0) {
          const lamp = new THREE.PointLight(0xb0ccb7, 0.62, 8, 2);
          lamp.position.set(side * 9.7, 4.6, z);
          scene.add(lamp);
          state.auditoriumLights.push(lamp);
        }
        addBox(scene, 0.18, 0.72, 0.38, side * 9.96, 4.6, z, material(`wall-lamp-${side}-${i}`, 0xa9c9b2, {
          emissive: 0xa4c5ad,
          emissiveIntensity: 0.72
        }));
      });
    }

    for (let i = 0; i < 17; i += 1) {
      const z = -11.2 + i * 1.55;
      addBox(scene, 0.14, 0.08, 0.72, -9.75, 0.05, z, aisleLight);
      addBox(scene, 0.14, 0.08, 0.72, 9.75, 0.05, z, aisleLight);
    }

    const archMaterials = [
      material('ceiling-arch-gold', 0x4a6651, { metalness: 0.48, roughness: 0.36 }),
      material('ceiling-arch-wood', 0x2a3b2f, { roughness: 0.72 })
    ];
    for (let archIndex = 0; archIndex < 6; archIndex += 1) {
      const z = -10 + archIndex * 4.1;
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-10.2, 6.7, z),
        new THREE.Vector3(-8.1, 8.15, z),
        new THREE.Vector3(-5.4, 9.2, z),
        new THREE.Vector3(0, 9.65, z),
        new THREE.Vector3(5.4, 9.2, z),
        new THREE.Vector3(8.1, 8.15, z),
        new THREE.Vector3(10.2, 6.7, z)
      ]);
      scene.add(new THREE.Mesh(
        new THREE.TubeGeometry(archCurve, 56, archIndex % 2 ? 0.12 : 0.17, 10, false),
        archMaterials[archIndex % archMaterials.length]
      ));
    }

    const curtainMaterials = [
      velvet,
      material('curtain-shadow', 0x2d4032, { map: velvetTexture, roughness: 0.91 }),
      velvetHighlight
    ];
    [-1, 1].forEach((side) => {
      for (let fold = 0; fold < 8; fold += 1) {
        const x = side * (7.95 + fold * 0.29);
        const pleat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.2, 7.8, 14, 1),
          curtainMaterials[fold % curtainMaterials.length]
        );
        pleat.position.set(x, 5.2, -12.22);
        scene.add(pleat);
      }
      addBox(scene, 2.5, 0.55, 0.38, side * 9.0, 9.35, -12.2, curtainMaterials[0]);
      addBox(scene, 0.18, 8.1, 0.35, side * 10.1, 5.2, -12.22, gold);
    });
    addBox(scene, 16.2, 0.38, 0.46, 0, 9.5, -12.2, curtainMaterials[0]);

    const seatGeometry = {
      cushion: new THREE.SphereGeometry(1, 16, 10),
      back: new THREE.CylinderGeometry(0.57, 0.6, 1.22, 18, 1),
      arm: new THREE.CylinderGeometry(0.17, 0.18, 0.78, 12, 1),
      foot: boxGeometry(0.15, 0.34, 0.18),
      head: new THREE.SphereGeometry(1, 14, 8)
    };
    const rows = 5;
    const seatPositions = [-7.9, -6.15, -4.4, -2.65, -0.9, 0.9, 2.65, 4.4, 6.15, 7.9];
    for (let row = 0; row < rows; row += 1) {
      const z = 5.6 - row * 2.65;
      const rise = row * 0.3;
      addBox(scene, 18.5, 0.32, 1.75, 0, rise - 0.08, z, darkTrim);
      addBox(scene, 2.35, 0.08, 1.72, 0, rise + 0.12, z, aisleCarpet);
      addBox(scene, 0.1, 0.1, 1.55, -1.25, rise + 0.18, z, aisleLight);
      addBox(scene, 0.1, 0.1, 1.55, 1.25, rise + 0.18, z, aisleLight);
      for (let seatIndex = 0; seatIndex < seatPositions.length; seatIndex += 1) {
        const x = seatPositions[seatIndex];
        const seat = new THREE.Group();
        seat.position.set(x, rise, z);
        seat.rotation.y = -x * 0.012;
        scene.add(seat);
        const alternateVelvet = row % 2 === 0 ? velvet : velvetHighlight;
        const cushion = new THREE.Mesh(seatGeometry.cushion, alternateVelvet);
        cushion.scale.set(0.54, 0.18, 0.43);
        cushion.position.set(0, 0.58, 0);
        seat.add(cushion);
        const back = new THREE.Mesh(seatGeometry.back, alternateVelvet);
        back.scale.z = 0.4;
        back.position.set(0, 1.26, 0.34);
        seat.add(back);
        const headrest = new THREE.Mesh(seatGeometry.head, alternateVelvet);
        headrest.scale.set(0.42, 0.15, 0.18);
        headrest.position.set(0, 1.91, 0.35);
        seat.add(headrest);
        [-0.62, 0.62].forEach((armX) => {
          const arm = new THREE.Mesh(seatGeometry.arm, darkTrim);
          arm.rotation.x = Math.PI / 2;
          arm.position.set(armX, 0.8, 0.02);
          seat.add(arm);
        });
        [-0.38, 0.38].forEach((footX) => {
          const foot = new THREE.Mesh(seatGeometry.foot, gold);
          foot.position.set(footX, 0.24, 0.02);
          seat.add(foot);
        });
      }
    }

    addBox(scene, 16, 0.48, 1.2, 0, 0.15, -12.05, darkTrim);
    addBox(scene, 16.4, 0.16, 0.26, 0, 0.43, -12.05, gold);

    const screenFrame = material('screen-frame', 0x101014, { roughness: 0.4, metalness: 0.28 });
    addBox(scene, 15.4, 8.8, 0.45, 0, 5.25, -12.9, screenFrame);
    addBox(scene, 14.8, 8.15, 0.12, 0, 5.25, -12.62,
      material('screen-bezel', 0x2e4033, { metalness: 0.48, roughness: 0.35 }));

    const titleTexture = makeProjectionTexture('A SPECIAL COLLECTION OF', 'Beautiful Moments');
    const titleLayer = addCanvasPlane(scene, 14.15, 7.95, 0, 5.25, -12.5, titleTexture);
    state.titleMaterial = titleLayer.material;
    state.screenLayers = [0, 1].map((index) => {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(14.15, 7.95),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      plane.position.set(0, 5.25, -12.47 + index * 0.003);
      scene.add(plane);
      return plane;
    });

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 0.08, 18, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xd6e5da,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      })
    );
    beam.rotation.x = Math.PI / 2;
    beam.position.set(0, 5.8, -3.2);
    scene.add(beam);
    state.projectorBeam = beam;

    const dustCount = 110;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let particle = 0; particle < dustCount; particle += 1) {
      const depth = Math.random();
      const radius = 0.08 + depth * 4.1;
      const angle = Math.random() * Math.PI * 2;
      const offset = particle * 3;
      dustPositions[offset] = Math.cos(angle) * radius;
      dustPositions[offset + 1] = Math.sin(angle) * radius;
      dustPositions[offset + 2] = -11.8 + depth * 16;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0xd6e5da,
      size: 0.075,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true
    });
    const projectorDust = new THREE.Points(dustGeometry, dustMaterial);
    projectorDust.position.y = 5.8;
    scene.add(projectorDust);
    state.projectorDust = projectorDust;

    const projector = new THREE.Group();
    projector.position.set(0, 8.2, 8.5);
    scene.add(projector);
    addBox(projector, 1.5, 0.54, 1.3, 0, 0, 0,
      material('projector-metal', 0x171719, { metalness: 0.48, roughness: 0.38 }));
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.24, 0.38, 16),
      material('projector-lens', 0x88a890, { emissive: 0xbcd4c2, emissiveIntensity: 0.4, metalness: 0.6 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.75;
    projector.add(lens);

    const ambient = new THREE.AmbientLight(0xe3ece5, 0.55);
    scene.add(ambient);
    state.ambientLight = ambient;
    const frontFill = new THREE.PointLight(0xcddfd2, 0.7, 24, 2);
    frontFill.position.set(0, 6.5, -7.5);
    scene.add(frontFill);
    state.auditoriumLights.push(frontFill);
    const screenGlow = new THREE.PointLight(0xdce9e0, 0.12, 16, 2);
    screenGlow.position.set(0, 5.4, -10.7);
    scene.add(screenGlow);
    state.screenGlowLight = screenGlow;
  }

  function loadPhotos() {
    const paths = Array.isArray(config.photos) ? config.photos : [];
    return Promise.all(paths.map((src, index) => new Promise((resolve) => {
      textureLoader.load(src, (texture) => {
        if ('encoding' in texture && THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        resolve({ texture: texture, src: src, index: index });
      }, undefined, (error) => {
        console.warn(`Memory Theatre could not load photograph: ${src}`, error);
        resolve(null);
      });
    }))).then((photos) => {
      state.loadedPhotos = photos.filter(Boolean);
    });
  }

  function updateImageFit(mesh, texture) {
    const image = texture.image;
    const ratio = image && image.width && image.height ? image.width / image.height : 16 / 9;
    const screenWidth = 14.15;
    const screenHeight = 7.95;
    const width = Math.min(screenWidth, screenHeight * ratio);
    const height = Math.min(screenHeight, screenWidth / ratio);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.PlaneGeometry(width, height);
    mesh.material.map = texture;
    mesh.material.needsUpdate = true;
  }

  function settleTransition(now) {
    if (!state.transition) return;
    const transition = state.transition;
    transition.toMaterial.opacity = 1;
    transition.toLayer.scale.setScalar(1);
    transition.fromMaterial.opacity = 0;
    if (transition.photoIndex >= 0) state.activePhotoIndex = transition.photoIndex;
    if (transition.endingIndex !== undefined) state.endingNextAt = now + 4200;
    if (transition.fromMaterial === state.titleMaterial) state.titleMaterial.transparent = true;
    state.screenLayers.forEach((layer) => {
      if (layer !== transition.toLayer) layer.material.opacity = 0;
    });
    state.activeLayer = transition.toLayer;
    state.transition = null;
  }

  function beginCrossfade(photoIndex, now, firstPhoto) {
    const photo = state.loadedPhotos[photoIndex];
    if (!photo) return false;
    settleTransition(now);
    const showTitleAsSource = firstPhoto && !state.activeLayer;
    const nextLayer = state.activeLayer === state.screenLayers[0]
      ? state.screenLayers[1]
      : state.screenLayers[0];
    updateImageFit(nextLayer, photo.texture);
    nextLayer.material.opacity = 0;
    nextLayer.scale.setScalar(1.035);
    nextLayer.visible = true;

    const fromMaterial = showTitleAsSource ? state.titleMaterial : state.activeLayer.material;
    const fromOpacity = showTitleAsSource ? state.titleMaterial.opacity : state.activeLayer.material.opacity;
    state.transition = {
      startedAt: now,
      duration: reducedMotion.matches ? 1 : Math.max(300, Number(config.transitionDuration) || 1200),
      fromMaterial: fromMaterial,
      fromOpacity: fromOpacity,
      toMaterial: nextLayer.material,
      toLayer: nextLayer,
      photoIndex: photoIndex,
      firstPhoto: firstPhoto
    };
    state.activeLayer = nextLayer;
    return true;
  }

  function startScreening() {
    if (!state.entered || !state.loadedPhotos.length || state.screening) return;
    state.screening = true;
    state.paused = false;
    state.endingIndex = -1;
    state.targetLightLevel = 0.2;
    state.beamOpacity = 0.09;
    state.targetScreenGlow = 1.15;
    startButton.hidden = true;
    playbackControls.hidden = false;
    caption.textContent = '';
    beginCrossfade(0, performance.now(), true);
    state.nextSlideAt = performance.now() + (Number(config.slideDuration) || 5000);
    pauseButton.textContent = 'Pause';
    pauseButton.setAttribute('aria-label', 'Pause screening');
  }

  function showNextPhoto(step) {
    if (!state.loadedPhotos.length) return;
    const total = state.loadedPhotos.length;
    const currentPosition = state.activePhotoIndex < 0 ? 0 : state.activePhotoIndex;
    const nextIndex = (currentPosition + step + total) % total;
    if (beginCrossfade(nextIndex, performance.now(), false)) {
      state.nextSlideAt = performance.now() + (Number(config.slideDuration) || 5000);
      state.paused = false;
      pauseButton.textContent = 'Pause';
      pauseButton.setAttribute('aria-label', 'Pause screening');
    }
  }

  function finishScreening() {
    settleTransition(performance.now());
    state.screening = false;
    state.paused = false;
    state.targetLightLevel = 0.72;
    state.beamOpacity = 0;
    state.targetScreenGlow = 0.12;
    playbackControls.hidden = true;
    startButton.hidden = false;
    startButton.textContent = 'Play the screening again';
    caption.textContent = '';
    const storyTexture = makeProjectionTexture(
      'EVERY PICTURE HAS A STORY.',
      'EVERY MEMORY DESERVES A SCREEN.'
    );
    const thanksTexture = makeProjectionTexture(
      'THANK YOU FOR BEING PART OF',
      'These Beautiful Memories'
    );
    state.endingTextures.push(storyTexture, thanksTexture);
    state.endingIndex = 0;
    state.endingNextAt = 0;
    showEndingTexture(storyTexture, performance.now());
  }

  function showEndingTexture(texture, now) {
    settleTransition(now);
    const last = state.activeLayer;
    const nextLayer = last === state.screenLayers[0] ? state.screenLayers[1] : state.screenLayers[0];
    const endingMaterial = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    nextLayer.material.dispose();
    nextLayer.material = endingMaterial;
    nextLayer.geometry.dispose();
    nextLayer.geometry = new THREE.PlaneGeometry(14.15, 7.95);
    nextLayer.visible = true;
    state.transition = {
      startedAt: now,
      duration: reducedMotion.matches ? 1 : 1600,
      fromMaterial: last.material,
      fromOpacity: last.material.opacity,
      toMaterial: endingMaterial,
      toLayer: nextLayer,
      photoIndex: -1,
      firstPhoto: false,
      endingIndex: state.endingIndex
    };
    state.activeLayer = nextLayer;
  }

  function updateTransition(now) {
    const transition = state.transition;
    if (!transition) return;
    const progress = Math.min(1, (now - transition.startedAt) / transition.duration);
    const eased = progress * progress * (3 - 2 * progress);
    transition.toMaterial.opacity = eased;
    transition.fromMaterial.opacity = transition.fromOpacity * (1 - eased);
    transition.toLayer.scale.setScalar(1.035 - eased * 0.035);
    if (progress < 1) return;

    transition.toMaterial.opacity = 1;
    transition.fromMaterial.opacity = 0;
    if (transition.fromMaterial === state.titleMaterial) {
      state.titleMaterial.transparent = true;
    }
    if (transition.photoIndex >= 0) {
      state.activePhotoIndex = transition.photoIndex;
      caption.textContent = `Memory ${transition.photoIndex + 1} of ${state.loadedPhotos.length}`;
    }
    if (transition.endingIndex !== undefined) state.endingNextAt = now + 4200;
    const previousTexture = transition.fromMaterial.map;
    if (previousTexture && state.endingTextures.includes(previousTexture)) {
      previousTexture.dispose();
      state.endingTextures = state.endingTextures.filter((texture) => texture !== previousTexture);
      transition.fromMaterial.map = null;
    }
    state.screenLayers.forEach((layer) => {
      if (layer !== transition.toLayer) layer.material.opacity = 0;
    });
    state.transition = null;
  }

  function smoothstep(value) {
    return value * value * (3 - 2 * value);
  }

  function updateEntrance(now) {
    if (!state.entering) return;
    const duration = reducedMotion.matches ? 500 : 8200;
    const time = Number.isFinite(now) ? now : performance.now();
    const startTime = Number.isFinite(state.entranceStartedAt) ? state.entranceStartedAt : time;
    const progress = Math.max(0, Math.min(1, (time - startTime) / duration));
    const travelProgress = reducedMotion.matches ? progress : smoothstep(progress);
    camera.position.copy(entranceCurve.getPointAt(travelProgress));

    const doorProgress = Math.max(0, Math.min(1, (progress - 0.12) / 0.16));
    const doorAngle = smoothstep(doorProgress) * 1.12;
    state.exteriorDoors[0].rotation.y = -doorAngle;
    state.exteriorDoors[1].rotation.y = doorAngle;

    if (progress >= 1) {
      state.entering = false;
      state.entered = true;
      camera.position.copy(cameraPath[cameraPath.length - 1]);
      screeningControls.hidden = false;
      leftButton.hidden = false;
      rightButton.hidden = false;
      zoomControls.hidden = false;
      lookHint.hidden = false;
      enterButton.disabled = false;
    }
  }

  function updateCamera() {
    state.yaw += (state.targetYaw - state.yaw) * 0.12;
    state.pitch += (state.targetPitch - state.pitch) * 0.12;
    camera.rotation.order = 'YXZ';
    camera.rotation.set(state.pitch, state.yaw, 0);
    const fovDifference = state.targetFov - camera.fov;
    if (Math.abs(fovDifference) > 0.01) {
      camera.fov += fovDifference * 0.14;
      camera.updateProjectionMatrix();
    } else if (camera.fov !== state.targetFov) {
      camera.fov = state.targetFov;
      camera.updateProjectionMatrix();
    }
  }

  function updateLighting(delta) {
    const easing = Math.min(1, delta * 1.8);
    state.lightLevel += (state.targetLightLevel - state.lightLevel) * easing;
    state.ambientLight.intensity = state.lightLevel;
    state.auditoriumLights.forEach((light) => {
      light.intensity = light.userData.baseIntensity * (state.lightLevel / 0.72);
    });
    state.projectorBeam.material.opacity += (state.beamOpacity - state.projectorBeam.material.opacity) * easing;
    state.projectorDust.material.opacity += (state.beamOpacity * 7 - state.projectorDust.material.opacity) * easing;
    state.screenGlowLight.intensity += (state.targetScreenGlow - state.screenGlowLight.intensity) * easing;
  }

  function animate(now) {
    if (disposed || !renderer || !isVisible || document.hidden) {
      animationFrame = 0;
      return;
    }
    animationFrame = window.requestAnimationFrame(animate);
    const delta = state.lastFrameAt ? Math.min(0.05, (now - state.lastFrameAt) / 1000) : 1 / 60;
    state.lastFrameAt = now;
    updateEntrance(now);
    updateCamera();
    updateLighting(delta);
    state.projectorDust.rotation.z = Math.sin(now * 0.00016) * 0.025;
    state.projectorDust.position.y = 5.8 + Math.sin(now * 0.0005) * 0.025;

    if (state.endingIndex === 0 && !state.transition && now >= state.endingNextAt) {
      state.endingIndex = 1;
      showEndingTexture(state.endingTextures[1], now);
    }

    if (state.screening && !state.paused && !state.transition && now >= state.nextSlideAt) {
      if (state.activePhotoIndex + 1 < state.loadedPhotos.length) {
        beginCrossfade(state.activePhotoIndex + 1, now, false);
        state.nextSlideAt = now + (Number(config.slideDuration) || 5000);
      } else {
        finishScreening();
      }
    }
    updateTransition(now);
    renderer.render(scene, camera);
  }

  function startRenderLoop() {
    if (!animationFrame && !disposed && isVisible && !document.hidden) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  }

  function resize() {
    if (!renderer || disposed) return;
    const width = Math.max(1, frame.clientWidth);
    const height = Math.max(1, frame.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.15 : 1.5));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    startRenderLoop();
  }

  function setFallback(error) {
    console.error('Memory Theatre could not initialize:', error);
    loading.hidden = true;
    fallback.hidden = false;
    canvas.hidden = true;
    intro.hidden = true;
    screeningControls.hidden = true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    window.cancelAnimationFrame(animationFrame);
    if (resizeObserver) resizeObserver.disconnect();
    if (renderer) {
      const disposedGeometries = new Set();
      const disposedMaterials = new Set();
      const disposedTextures = new Set();
      scene.traverse((object) => {
        if (object.geometry && !disposedGeometries.has(object.geometry)) {
          disposedGeometries.add(object.geometry);
          object.geometry.dispose();
        }
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
        objectMaterials.forEach((entry) => {
          if (!entry || disposedMaterials.has(entry)) return;
          disposedMaterials.add(entry);
          if (entry.map && !disposedTextures.has(entry.map)) {
            disposedTextures.add(entry.map);
            entry.map.dispose();
          }
          entry.dispose();
        });
      });
      state.loadedPhotos.forEach((photo) => {
        if (!disposedTextures.has(photo.texture)) {
          disposedTextures.add(photo.texture);
          photo.texture.dispose();
        }
      });
      state.endingTextures.forEach((texture) => {
        if (!disposedTextures.has(texture)) {
          disposedTextures.add(texture);
          texture.dispose();
        }
      });
      renderer.dispose();
    }
  }

  function initialize() {
    if (typeof THREE === 'undefined' || !THREE.WebGLRenderer) {
      throw new Error('Three.js is unavailable.');
    }
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x08090d, 1);
    if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = false;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08090d);
    scene.fog = new THREE.Fog(0x100d12, 34, 84);
    camera = new THREE.PerspectiveCamera(64, 1, 0.1, 130);
    camera.position.copy(cameraPath[0]);
    camera.rotation.order = 'YXZ';

    buildExterior();
    buildAuditorium();
    state.auditoriumLights.forEach((light) => {
      light.userData.baseIntensity = light.intensity;
    });
    loading.hidden = true;
    frame.classList.add('is-ready');
    resize();
    startRenderLoop();
    loadPhotos().then(() => {
      if (disposed) return;
      if (state.loadedPhotos.length === 0) {
        startButton.disabled = true;
        caption.textContent = 'No photographs could be loaded for this screening.';
      }
    });
  }

  function enterTheatre() {
    if (state.entered || state.entering) return;
    state.entering = true;
    state.entranceStartedAt = performance.now();
    enterButton.disabled = true;
    intro.classList.add('is-hidden');
    startRenderLoop();
  }

  function turn(direction) {
    state.targetYaw += direction * Math.PI / 3;
  }

  function adjustZoom(direction) {
    state.targetFov = Math.max(38, Math.min(80, state.targetFov + direction * 6));
  }

  function onPointerDown(event) {
    if (!state.entered || event.button !== 0) return;
    state.dragging = true;
    state.lastPointerX = event.clientX;
    state.lastPointerY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!state.dragging) return;
    const deltaX = event.clientX - state.lastPointerX;
    const deltaY = event.clientY - state.lastPointerY;
    state.targetYaw -= deltaX * 0.0045;
    state.targetPitch = Math.max(-1.48, Math.min(1.48, state.targetPitch - deltaY * 0.004));
    state.lastPointerX = event.clientX;
    state.lastPointerY = event.clientY;
  }

  function stopDragging() {
    state.dragging = false;
    canvas.classList.remove('is-dragging');
  }

  try {
    initialize();
  } catch (error) {
    setFallback(error);
    return;
  }

  const rotateLeft = () => turn(1);
  const rotateRight = () => turn(-1);
  const zoomIn = () => adjustZoom(-1);
  const zoomOut = () => adjustZoom(1);
  enterButton.addEventListener('click', enterTheatre);
  leftButton.addEventListener('click', rotateLeft);
  rightButton.addEventListener('click', rotateRight);
  zoomInButton.addEventListener('click', zoomIn);
  zoomOutButton.addEventListener('click', zoomOut);
  startButton.addEventListener('click', startScreening);
  previousButton.addEventListener('click', () => showNextPhoto(-1));
  nextButton.addEventListener('click', () => showNextPhoto(1));
  pauseButton.addEventListener('click', () => {
    if (!state.screening) return;
    state.paused = !state.paused;
    pauseButton.textContent = state.paused ? 'Play' : 'Pause';
    pauseButton.setAttribute('aria-label', state.paused ? 'Resume screening' : 'Pause screening');
    if (!state.paused) state.nextSlideAt = performance.now() + (Number(config.slideDuration) || 5000);
  });
  exitButton.addEventListener('click', finishScreening);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', stopDragging);
  canvas.addEventListener('pointercancel', stopDragging);
  canvas.addEventListener('lostpointercapture', stopDragging);
  canvas.addEventListener('keydown', (event) => {
    if (!state.entered) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      rotateLeft();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      rotateRight();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      state.targetPitch = Math.min(1.48, state.targetPitch + 0.12);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      state.targetPitch = Math.max(-1.48, state.targetPitch - 0.12);
    }
  });

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(frame);
  } else {
    window.addEventListener('resize', resize, { passive: true });
  }

  if ('IntersectionObserver' in window) {
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) startRenderLoop();
      else {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
    }, { threshold: 0.01 });
    visibilityObserver.observe(frame);
    window.addEventListener('pagehide', () => visibilityObserver.disconnect(), { once: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    } else {
      startRenderLoop();
    }
  });
  window.addEventListener('pagehide', dispose, { once: true });
})();

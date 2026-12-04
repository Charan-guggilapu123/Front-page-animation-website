/**
 * MINNI — The Magical Interactive 3D Birthday Cake
 * Pure Vanilla JavaScript & Three.js Engine
 * Realistic 3-Tier Luxury Birthday Cake, 12 Flickering Candles,
 * Wish Experience, Smoke/Petal Particles, Cake Slicing & Romantic Reveal
 */

(function () {
  'use strict';

  // Wait until THREE is available
  if (typeof THREE === 'undefined') {
    console.warn('Three.js is not loaded yet.');
    return;
  }

  // DOM Elements
  const container = document.getElementById('cake-canvas-container');
  const canvas = document.getElementById('cake-canvas');
  const btnReset = document.getElementById('cake-btn-reset');
  const cakeIntro = document.getElementById('cake-intro');
  const cakeHeading = document.getElementById('cake-heading');

  // Stages & Buttons
  const stageLight = document.getElementById('stage-light');
  const stageWish = document.getElementById('stage-wish');
  const stageBlow = document.getElementById('stage-blow');
  const stageCut = document.getElementById('stage-cut');

  const btnLight = document.getElementById('btn-light-candles');
  const btnWish = document.getElementById('btn-make-wish');
  const btnBlow = document.getElementById('btn-blow-candles');
  const btnMicToggle = document.getElementById('btn-mic-toggle');
  const micFeedback = document.getElementById('mic-feedback');
  const btnCut = document.getElementById('btn-cut-cake');

  const revealModal = document.getElementById('romantic-reveal-modal');
  const revealBackdrop = document.getElementById('reveal-backdrop');
  const btnRelive = document.getElementById('btn-relive-magic');
  const btnContinueFinale = document.getElementById('btn-continue-finale');

  if (!container || !canvas) return;

  // Scene state
  let scene, camera, renderer;
  let cakeGroup, tier3Slice, tier3Main, knifeMesh;
  const candleObjects = [];
  let candlePointLight;
  let ambientLight, mainSpotLight, fillLight, rimLight;
  let petalParticles, sparkleParticles, smokeParticles;

  // Interaction State
  let isDragging = false;
  let prevMouseX = 0;
  let prevMouseY = 0;
  let targetRotationY = 0.45;
  let targetRotationX = 0.15;
  let currentRotationY = 0.45;
  let currentRotationX = 0.15;
  const defaultCameraDistance = window.innerWidth <= 600 ? 9.2 : 7.9;
  let targetCameraDistance = defaultCameraDistance;
  let currentCameraDistance = defaultCameraDistance;

  // Flow State
  let candlesLit = false;
  let wishMade = false;
  let candlesBlown = false;
  let cakeCut = false;
  let micActive = false;
  let audioContext = null;
  let analyser = null;
  let micStream = null;

  // =========================================================================
  // 1. THREE.JS SCENE SETUP
  // =========================================================================
  function initThree() {
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 550;

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(getThemeColor('night-shade-03'));
    scene.fog = new THREE.FogExp2(getThemeColor('night-shade-03'), 0.045);

    // Camera
    camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 2.5, currentCameraDistance);

    // Renderer
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    // Master Group
    cakeGroup = new THREE.Group();
    scene.add(cakeGroup);

    // Setup Lighting
    setupLighting();

    // Build the Cake
    buildLuxuryCake();

    // Build Particle Systems
    buildPetalParticles();
    buildSparkleParticles();
    buildSmokeParticles();

    // Event Listeners
    initControls();

    // Intro Scroll Reveal
    initIntroObserver();

    // Animation Loop
    animate(0);
  }

  // =========================================================================
  // 2. LUXURY LIGHTING SYSTEM
  // =========================================================================
  function setupLighting() {
    // Ambient soft mood
    ambientLight = new THREE.AmbientLight(getThemeColor('botanical-shade-08'), 0.75);
    scene.add(ambientLight);

    // Main Warm SpotLight (above-front)
    mainSpotLight = new THREE.SpotLight(getThemeColor('champagne-shade-22'), 2.4);
    mainSpotLight.position.set(3, 8, 5);
    mainSpotLight.angle = Math.PI / 4.2;
    mainSpotLight.penumbra = 0.55;
    mainSpotLight.decay = 1.6;
    mainSpotLight.distance = 25;
    mainSpotLight.castShadow = true;
    mainSpotLight.shadow.mapSize.width = 1024;
    mainSpotLight.shadow.mapSize.height = 1024;
    mainSpotLight.shadow.bias = -0.0006;
    scene.add(mainSpotLight);

    // Soft Blush Fill Light
    fillLight = new THREE.DirectionalLight(getThemeColor('accent'), 0.7);
    fillLight.position.set(-5, 4, -2);
    scene.add(fillLight);

    // Golden Rim Light (from behind)
    rimLight = new THREE.DirectionalLight(getThemeColor('secondary'), 1.2);
    rimLight.position.set(0, 5, -6);
    scene.add(rimLight);

    // Candlelight Glow PointLight (centered over candles)
    candlePointLight = new THREE.PointLight(getThemeColor('gold-shade-04'), 0, 8, 1.8);
    candlePointLight.position.set(0, 3.8, 0);
    candlePointLight.castShadow = true;
    candlePointLight.shadow.mapSize.width = 512;
    candlePointLight.shadow.mapSize.height = 512;
    candlePointLight.shadow.bias = -0.001;
    cakeGroup.add(candlePointLight);
  }

  // =========================================================================
  // 3. CAKE TEXTURE GENERATORS (CANVAS TEXTURES)
  // =========================================================================
  function createInscriptionTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Transparent background
    ctx.clearRect(0, 0, c.width, c.height);

    // Soft subtle blush ribbon band
    const grad = ctx.createLinearGradient(0, 0, c.width, 0);
    grad.addColorStop(0, getThemeColor('primary', 0));
    grad.addColorStop(0.2, getThemeColor('primary', 0.45));
    grad.addColorStop(0.5, getThemeColor('primary', 0.65));
    grad.addColorStop(0.8, getThemeColor('primary', 0.45));
    grad.addColorStop(1, getThemeColor('primary', 0));
    ctx.fillStyle = grad;
    ctx.roundRect(80, 50, c.width - 160, 156, [20]);
    ctx.fill();

    // Gold borders
    ctx.strokeStyle = getThemeColor('secondary');
    ctx.lineWidth = 3;
    ctx.stroke();

    // Calligraphy text
    ctx.font = 'bold italic 68px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Shadow glow
    ctx.shadowColor = getThemeColor('secondary');
    ctx.shadowBlur = 18;
    ctx.fillStyle = getThemeColor('ivory');
    ctx.fillText('Happy Birthday Minni!', c.width / 2, c.height / 2);

    // Sparkles
    ctx.font = '28px serif';
    ctx.fillText('✨', 160, c.height / 2);
    ctx.fillText('✨', c.width - 160, c.height / 2);

    const texture = new THREE.CanvasTexture(c);
    texture.needsUpdate = true;
    return texture;
  }

  function createCakeInteriorTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Alternating delicious layers: vanilla sponge, strawberry jam, buttercream
    const layers = [
      { color: getThemeColor('champagne-shade-17'), h: 45 },  // Sponge
      { color: getThemeColor('primary'), h: 18 },  // Strawberry jam
      { color: getThemeColor('accent'), h: 25 },  // Cream
      { color: getThemeColor('champagne-shade-17'), h: 50 },  // Sponge
      { color: getThemeColor('primary'), h: 18 },  // Strawberry jam
      { color: getThemeColor('accent'), h: 25 },  // Cream
      { color: getThemeColor('champagne-shade-17'), h: 45 },  // Sponge
      { color: getThemeColor('ivory'), h: 30 }   // Top frosting
    ];

    let y = 0;
    layers.forEach(l => {
      ctx.fillStyle = l.color;
      ctx.fillRect(0, y, c.width, l.h);
      y += l.h;
    });

    const texture = new THREE.CanvasTexture(c);
    texture.needsUpdate = true;
    return texture;
  }

  // =========================================================================
  // 4. 3D LUXURY CAKE CONSTRUCTION
  // =========================================================================
  function buildLuxuryCake() {
    // -----------------------------------------------------------------------
    // Material definitions
    // -----------------------------------------------------------------------
    const goldMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('secondary'),
      roughness: 0.22,
      metalness: 0.88,
      envMapIntensity: 1.5
    });

    const ivoryFrostingMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('ivory'),
      roughness: 0.42,
      metalness: 0.04
    });

    const mintFrostingMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('rose-shade-28'),
      roughness: 0.38,
      metalness: 0.05
    });

    const sageFrostingMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('primary'),
      roughness: 0.35,
      metalness: 0.06
    });

    const strawberryMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('rose-shade-08'),
      roughness: 0.3,
      metalness: 0.1
    });

    const leafMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('botanical-shade-06'),
      roughness: 0.5,
      metalness: 0.05
    });

    // -----------------------------------------------------------------------
    // 1. Platter & Pedestal Base
    // -----------------------------------------------------------------------
    const platterGeo = new THREE.CylinderGeometry(2.6, 2.5, 0.12, 64);
    const platterMesh = new THREE.Mesh(platterGeo, goldMat);
    platterMesh.position.y = -1.2;
    platterMesh.receiveShadow = true;
    cakeGroup.add(platterMesh);

    // Beaded ring around platter edge
    const platterBeadGeo = new THREE.TorusGeometry(2.55, 0.04, 16, 64);
    const platterBead = new THREE.Mesh(platterBeadGeo, goldMat);
    platterBead.rotation.x = Math.PI / 2;
    platterBead.position.y = -1.18;
    cakeGroup.add(platterBead);

    // Pedestal foot
    const pedestalFootGeo = new THREE.CylinderGeometry(1.4, 1.8, 0.28, 48);
    const pedestalFoot = new THREE.Mesh(pedestalFootGeo, goldMat);
    pedestalFoot.position.y = -1.4;
    pedestalFoot.receiveShadow = true;
    cakeGroup.add(pedestalFoot);

    // -----------------------------------------------------------------------
    // 2. Tier 1 (Base Tier - Mint)
    // -----------------------------------------------------------------------
    const tier1Geo = new THREE.CylinderGeometry(2.2, 2.2, 0.95, 64);
    const tier1Mesh = new THREE.Mesh(tier1Geo, mintFrostingMat);
    tier1Mesh.position.y = -0.68;
    tier1Mesh.castShadow = true;
    tier1Mesh.receiveShadow = true;
    cakeGroup.add(tier1Mesh);

    // Tier 1 Gold pearl bead trim at bottom
    const numBeadsT1 = 44;
    const beadT1Geo = new THREE.SphereGeometry(0.048, 16, 16);
    for (let i = 0; i < numBeadsT1; i++) {
      const angle = (i / numBeadsT1) * Math.PI * 2;
      const bead = new THREE.Mesh(beadT1Geo, goldMat);
      bead.position.set(Math.cos(angle) * 2.22, -1.13, Math.sin(angle) * 2.22);
      cakeGroup.add(bead);
    }

    // Tier 1 Top scalloped piping trim (Sage)
    const t1PipingGeo = new THREE.TorusGeometry(2.2, 0.045, 16, 64);
    const t1Piping = new THREE.Mesh(t1PipingGeo, sageFrostingMat);
    t1Piping.rotation.x = Math.PI / 2;
    t1Piping.position.y = -0.21;
    cakeGroup.add(t1Piping);

    // -----------------------------------------------------------------------
    // 3. Tier 2 (Middle Tier - Sage Green with Inscription)
    // -----------------------------------------------------------------------
    const tier2Geo = new THREE.CylinderGeometry(1.65, 1.65, 0.88, 64);
    const tier2Mesh = new THREE.Mesh(tier2Geo, sageFrostingMat);
    tier2Mesh.position.y = 0.24;
    tier2Mesh.castShadow = true;
    tier2Mesh.receiveShadow = true;
    cakeGroup.add(tier2Mesh);

    // Golden Inscription curved ribbon on front
    const inscriptionMat = new THREE.MeshBasicMaterial({
      map: createInscriptionTexture(),
      transparent: true,
      side: THREE.DoubleSide
    });
    // Curved cylinder segment facing front (angle centered around PI/2 or 0)
    const ribbonGeo = new THREE.CylinderGeometry(1.68, 1.68, 0.52, 32, 1, true, -Math.PI / 3.2, Math.PI / 1.6);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, inscriptionMat);
    ribbonMesh.position.y = 0.24;
    cakeGroup.add(ribbonMesh);

    // Tier 2 Gold ring trim
    const t2GoldRingGeo = new THREE.TorusGeometry(1.66, 0.035, 16, 64);
    const t2GoldRing = new THREE.Mesh(t2GoldRingGeo, goldMat);
    t2GoldRing.rotation.x = Math.PI / 2;
    t2GoldRing.position.y = -0.19;
    cakeGroup.add(t2GoldRing);

    // Tier 2 Top rose piping trim
    const t2TopTrim = new THREE.Mesh(t2GoldRingGeo, mintFrostingMat);
    t2TopTrim.rotation.x = Math.PI / 2;
    t2TopTrim.position.y = 0.67;
    cakeGroup.add(t2TopTrim);

    // Fruit and Edible Roses around Step Ledge (between Tier 1 and 2)
    addLedgeDecorations(1.95, -0.16);

    // -----------------------------------------------------------------------
    // 4. Tier 3 (Top Tier - Ivory, with Cutout Wedge Slice)
    // -----------------------------------------------------------------------
    const interiorMat = new THREE.MeshStandardMaterial({
      map: createCakeInteriorTexture(),
      roughness: 0.65,
      metalness: 0.02
    });

    const sliceAngle = Math.PI / 3.2; // ~56 degree wedge slice
    const startAngle = Math.PI / 5;   // positioned at comfortable front-left angle

    // Main 300-degree arc of Tier 3
    const t3MainGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.8, 48, 1, false, startAngle + sliceAngle, Math.PI * 2 - sliceAngle);
    tier3Main = new THREE.Mesh(t3MainGeo, ivoryFrostingMat);
    tier3Main.position.y = 1.08;
    tier3Main.castShadow = true;
    tier3Main.receiveShadow = true;
    cakeGroup.add(tier3Main);

    // Inner exposed wall 1 of main cake tier
    const wall1Geo = new THREE.PlaneGeometry(1.1, 0.8);
    const wall1 = new THREE.Mesh(wall1Geo, interiorMat);
    wall1.rotation.y = -(startAngle + sliceAngle);
    wall1.position.set(Math.cos(startAngle + sliceAngle) * 0.55, 1.08, Math.sin(startAngle + sliceAngle) * 0.55);
    cakeGroup.add(wall1);

    // Inner exposed wall 2 of main cake tier
    const wall2 = new THREE.Mesh(wall1Geo, interiorMat);
    wall2.rotation.y = -(startAngle);
    wall2.position.set(Math.cos(startAngle) * 0.55, 1.08, Math.sin(startAngle) * 0.55);
    cakeGroup.add(wall2);

    // Slice Group (The Wedge Slice that animates outward)
    tier3Slice = new THREE.Group();
    tier3Slice.position.set(0, 1.08, 0);

    const t3SliceGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.8, 24, 1, false, startAngle, sliceAngle);
    const t3SliceMesh = new THREE.Mesh(t3SliceGeo, ivoryFrostingMat);
    t3SliceMesh.castShadow = true;
    t3SliceMesh.receiveShadow = true;
    tier3Slice.add(t3SliceMesh);

    // Slice inner wall A
    const sliceWallA = new THREE.Mesh(wall1Geo, interiorMat);
    sliceWallA.rotation.y = -(startAngle);
    sliceWallA.position.set(Math.cos(startAngle) * 0.55, 0, Math.sin(startAngle) * 0.55);
    tier3Slice.add(sliceWallA);

    // Slice inner wall B
    const sliceWallB = new THREE.Mesh(wall1Geo, interiorMat);
    sliceWallB.rotation.y = -(startAngle + sliceAngle);
    sliceWallB.position.set(Math.cos(startAngle + sliceAngle) * 0.55, 0, Math.sin(startAngle + sliceAngle) * 0.55);
    tier3Slice.add(sliceWallB);

    cakeGroup.add(tier3Slice);

    // Top tier trim (Ivory pearl beading around top edge)
    const t3TopBeads = 28;
    const t3BeadGeo = new THREE.SphereGeometry(0.038, 12, 12);
    for (let i = 0; i < t3TopBeads; i++) {
      const angle = (i / t3TopBeads) * Math.PI * 2;
      const bead = new THREE.Mesh(t3BeadGeo, mintFrostingMat);
      bead.position.set(Math.cos(angle) * 1.12, 1.48, Math.sin(angle) * 1.12);
      cakeGroup.add(bead);
    }

    // Strawberries on top crown
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      const berry = createStrawberryMesh(strawberryMat, leafMat);
      berry.position.set(Math.cos(a) * 0.45, 1.55, Math.sin(a) * 0.45);
      berry.rotation.set(0.2, a, 0.1);
      berry.scale.set(0.65, 0.65, 0.65);
      cakeGroup.add(berry);
    }

    // -----------------------------------------------------------------------
    // 5. 12 Slender Birthday Candles with Golden Flames
    // -----------------------------------------------------------------------
    buildCandles();

    // -----------------------------------------------------------------------
    // 6. Golden Cake Knife (initially hidden)
    // -----------------------------------------------------------------------
    buildGoldenKnife(goldMat);
  }

  // Fruit & Flower Ledge Clusters
  function addLedgeDecorations(radius, y) {
    const strawberryMat = new THREE.MeshStandardMaterial({ color: getThemeColor('rose-shade-08'), roughness: 0.3 });
    const leafMat = new THREE.MeshStandardMaterial({ color: getThemeColor('botanical-shade-06'), roughness: 0.5 });
    const roseMat = new THREE.MeshStandardMaterial({ color: getThemeColor('rose-shade-03'), roughness: 0.4 });

    const count = 10;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.15;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      if (i % 2 === 0) {
        const berry = createStrawberryMesh(strawberryMat, leafMat);
        berry.position.set(x, y + 0.1, z);
        berry.scale.set(0.7, 0.7, 0.7);
        berry.rotation.y = angle;
        cakeGroup.add(berry);
      } else {
        const rose = createRoseMesh(roseMat);
        rose.position.set(x, y + 0.08, z);
        rose.scale.set(0.6, 0.6, 0.6);
        rose.rotation.y = angle;
        cakeGroup.add(rose);
      }
    }
  }

  function createStrawberryMesh(strawberryMat, leafMat) {
    const group = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(0.12, 0.22, 16);
    const cone = new THREE.Mesh(coneGeo, strawberryMat);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.11;
    group.add(cone);

    // Leaves on top
    const leafGeo = new THREE.ConeGeometry(0.06, 0.08, 4);
    for (let j = 0; j < 4; j++) {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.rotation.z = 0.8;
      leaf.rotation.y = (j / 4) * Math.PI * 2;
      leaf.position.y = 0.21;
      group.add(leaf);
    }
    return group;
  }

  function createRoseMesh(roseMat) {
    const group = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const petalGeo = new THREE.SphereGeometry(0.08, 8, 8);
      const petal = new THREE.Mesh(petalGeo, roseMat);
      petal.scale.set(1, 0.4, 1.2);
      petal.rotation.x = 0.4;
      petal.rotation.y = (i / 5) * Math.PI * 2;
      petal.position.set(Math.cos(petal.rotation.y) * 0.05, 0.05, Math.sin(petal.rotation.y) * 0.05);
      group.add(petal);
    }
    const centerGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const center = new THREE.Mesh(centerGeo, roseMat);
    center.position.y = 0.08;
    group.add(center);
    return group;
  }

  // -------------------------------------------------------------------------
  // 12 Birthday Candles
  // -------------------------------------------------------------------------
  function buildCandles() {
    const candleCount = 12;
    const candleRadius = 0.82;
    const candleMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('champagne-shade-23'),
      roughness: 0.35,
      metalness: 0.1
    });

    const goldSpiralMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('secondary'),
      roughness: 0.25,
      metalness: 0.8
    });

    const wickMat = new THREE.MeshBasicMaterial({ color: getThemeColor('night-shade-05') });

    // Inner bright flame
    const innerFlameGeo = new THREE.ConeGeometry(0.045, 0.18, 12);
    innerFlameGeo.translate(0, 0.09, 0);

    // Outer translucent flame glow
    const outerFlameGeo = new THREE.ConeGeometry(0.075, 0.24, 12);
    outerFlameGeo.translate(0, 0.12, 0);

    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: getThemeColor('champagne-shade-15')
    });

    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: getThemeColor('gold-shade-01'),
      transparent: true,
      opacity: 0.85
    });

    for (let i = 0; i < candleCount; i++) {
      const angle = (i / candleCount) * Math.PI * 2;
      const x = Math.cos(angle) * candleRadius;
      const z = Math.sin(angle) * candleRadius;

      const candleGroup = new THREE.Group();
      candleGroup.position.set(x, 1.48, z);

      // Wax body
      const waxGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.48, 16);
      const wax = new THREE.Mesh(waxGeo, (i % 2 === 0 ? candleMat : goldSpiralMat));
      wax.position.y = 0.24;
      wax.castShadow = true;
      candleGroup.add(wax);

      // Wick
      const wickGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.07, 8);
      const wick = new THREE.Mesh(wickGeo, wickMat);
      wick.position.y = 0.5;
      candleGroup.add(wick);

      // Flame container
      const flameContainer = new THREE.Group();
      flameContainer.position.y = 0.52;
      flameContainer.scale.set(0, 0, 0); // Initially hidden / unlit

      const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      flameContainer.add(innerFlame);
      flameContainer.add(outerFlame);

      candleGroup.add(flameContainer);

      cakeGroup.add(candleGroup);

      candleObjects.push({
        group: candleGroup,
        flame: flameContainer,
        inner: innerFlame,
        outer: outerFlame,
        baseScale: 1.0,
        flickerOffset: Math.random() * 10
      });
    }
  }

  // -------------------------------------------------------------------------
  // Golden Cake Knife
  // -------------------------------------------------------------------------
  function buildGoldenKnife(goldMat) {
    knifeMesh = new THREE.Group();

    // Blade
    const bladeGeo = new THREE.BoxGeometry(0.03, 0.22, 1.6);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: getThemeColor('secondary'),
      roughness: 0.15,
      metalness: 0.92
    });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.z = -0.5;
    knifeMesh.add(blade);

    // Handle
    const handleGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.7, 16);
    const handle = new THREE.Mesh(handleGeo, goldMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.65;
    knifeMesh.add(handle);

    // Initial position: elevated and hidden outside
    knifeMesh.position.set(3, 4.5, 2);
    knifeMesh.rotation.set(-0.3, 0.8, -0.4);
    knifeMesh.visible = false;
    scene.add(knifeMesh);
  }

  // =========================================================================
  // 5. PARTICLE SYSTEMS (PETALS, SPARKLES, SMOKE)
  // =========================================================================
  function buildPetalParticles() {
    const petalCount = 55;
    const geo = new THREE.PlaneGeometry(0.18, 0.26);
    const mat = new THREE.MeshStandardMaterial({
      color: getThemeColor('primary'),
      roughness: 0.4,
      side: THREE.DoubleSide
    });

    petalParticles = new THREE.Group();
    for (let i = 0; i < petalCount; i++) {
      const p = new THREE.Mesh(geo, mat);
      p.position.set(
        (Math.random() - 0.5) * 12,
        Math.random() * 10 + 4,
        (Math.random() - 0.5) * 12
      );
      p.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      p.userData = {
        speedY: 0.015 + Math.random() * 0.02,
        rotSpeedX: (Math.random() - 0.5) * 0.04,
        rotSpeedY: (Math.random() - 0.5) * 0.04,
        swaySpeed: 0.02 + Math.random() * 0.02,
        swayOffset: Math.random() * 10
      };
      petalParticles.add(p);
    }
    petalParticles.visible = false;
    scene.add(petalParticles);
  }

  function buildSparkleParticles() {
    const count = 120;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 9;
      positions[i + 1] = Math.random() * 6 - 0.5;
      positions[i + 2] = (Math.random() - 0.5) * 9;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: getThemeColor('champagne-shade-13'),
      size: 0.08,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });

    sparkleParticles = new THREE.Points(geo, mat);
    sparkleParticles.visible = false;
    scene.add(sparkleParticles);
  }

  function buildSmokeParticles() {
    const count = 35;
    const geo = new THREE.SphereGeometry(0.04, 8, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: getThemeColor('neutral-shade-01'),
      transparent: true,
      opacity: 0.4
    });

    smokeParticles = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(geo, mat);
      s.position.set(
        (Math.random() - 0.5) * 1.5,
        2.0,
        (Math.random() - 0.5) * 1.5
      );
      s.scale.set(0.1, 0.1, 0.1);
      s.userData = {
        vy: 0.02 + Math.random() * 0.03,
        vx: (Math.random() - 0.5) * 0.015,
        vz: (Math.random() - 0.5) * 0.015,
        scaleSpeed: 0.04 + Math.random() * 0.03,
        opacitySpeed: 0.008
      };
      smokeParticles.add(s);
    }
    smokeParticles.visible = false;
    scene.add(smokeParticles);
  }

  // =========================================================================
  // 6. INTERACTIVE 3D CONTROLS (ROTATION & ZOOM)
  // =========================================================================
  function initControls() {
    // Mouse Drag
    container.addEventListener('mousedown', (e) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
      container.classList.add('grabbing');
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      targetRotationY += deltaX * 0.007;
      targetRotationX += deltaY * 0.004;
      targetRotationX = Math.max(-0.25, Math.min(0.65, targetRotationX));
    });

    window.addEventListener('mouseup', () => {
      isDragging = false;
      container.classList.remove('grabbing');
    });

    // Touch Drag for Mobile
    container.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        isDragging = true;
        prevMouseX = e.touches[0].clientX;
        prevMouseY = e.touches[0].clientY;
      }
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
      if (!isDragging || e.touches.length !== 1) return;
      const deltaX = e.touches[0].clientX - prevMouseX;
      const deltaY = e.touches[0].clientY - prevMouseY;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;

      if (Math.abs(deltaY) > Math.abs(deltaX)) return;
      targetRotationY += deltaX * 0.008;
      targetRotationX += deltaY * 0.005;
      targetRotationX = Math.max(-0.25, Math.min(0.65, targetRotationX));
    }, { passive: true });

    container.addEventListener('touchend', () => {
      isDragging = false;
    });

    // Scroll Zoom
    container.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      targetCameraDistance += e.deltaY * 0.005;
      targetCameraDistance = Math.max(5.8, Math.min(12.5, targetCameraDistance));
    }, { passive: false });

    // Reset View Button
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        targetRotationY = 0.45;
        targetRotationX = 0.15;
        targetCameraDistance = defaultCameraDistance;
      });
    }

    // Window Resize
    window.addEventListener('resize', onResize);
  }

  function onResize() {
    if (!renderer || !camera || !container) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  // =========================================================================
  // 7. CELEBRATION FLOW & STAGE TRANSITIONS
  // =========================================================================

  // Step 1: Light The Candles
  if (btnLight) {
    btnLight.addEventListener('click', () => {
      if (candlesLit) return;
      candlesLit = true;

      // Sequential candle lighting (120ms interval per candle)
      candleObjects.forEach((c, idx) => {
        setTimeout(() => {
          animateCandleIgnition(c);
        }, idx * 110);
      });

      // Gradually brighten scene and candlelight
      setTimeout(() => {
        candlePointLight.intensity = 2.4;
        mainSpotLight.intensity = 3.2;
        ambientLight.intensity = 0.85;

        // Transition to Stage 2: Make A Wish
        setTimeout(() => {
          switchStage(stageLight, stageWish);
        }, 1200);
      }, candleObjects.length * 110);
    });
  }

  function animateCandleIgnition(candleObj) {
    let scale = 0;
    const interval = setInterval(() => {
      scale += 0.2;
      candleObj.flame.scale.set(scale, scale, scale);
      if (scale >= 1.0) {
        clearInterval(interval);
      }
    }, 25);
  }

  // Step 2: Make A Wish
  if (btnWish) {
    btnWish.addEventListener('click', () => {
      if (wishMade) return;
      wishMade = true;

      // Reveal floating petals & golden sparkles
      petalParticles.visible = true;
      sparkleParticles.visible = true;

      // Warm romantic spotlight on cake
      mainSpotLight.color.set(getThemeColor('champagne-shade-18'));
      mainSpotLight.intensity = 3.6;

      // Transition to Stage 3: Blow Out The Candles
      setTimeout(() => {
        switchStage(stageWish, stageBlow);
      }, 700);
    });
  }

  // Step 3: Blow Out The Candles
  if (btnBlow) {
    btnBlow.addEventListener('click', () => {
      triggerBlowOut();
    });
  }

  function triggerBlowOut() {
    if (candlesBlown) return;
    candlesBlown = true;

    // Extinguish flames smoothly
    candleObjects.forEach((c) => {
      let scale = 1.0;
      const interval = setInterval(() => {
        scale -= 0.18;
        if (scale <= 0) {
          c.flame.scale.set(0, 0, 0);
          clearInterval(interval);
        } else {
          c.flame.scale.set(scale, scale, scale);
        }
      }, 20);
    });

    // Dim candlelight
    candlePointLight.intensity = 0;
    mainSpotLight.intensity = 1.4;

    // Trigger smoke puffs
    smokeParticles.visible = true;
    smokeParticles.children.forEach(s => {
      s.position.y = 2.0;
      s.scale.set(0.1, 0.1, 0.1);
      s.material.opacity = 0.45;
    });

    // Disable mic if active
    if (micActive) stopMicrophone();

    // Transition to Stage 4: Cut The Cake
    setTimeout(() => {
      switchStage(stageBlow, stageCut);
    }, 1800);
  }

  // Optional Microphone Blow Detection
  if (btnMicToggle) {
    btnMicToggle.addEventListener('click', () => {
      if (!micActive) {
        startMicrophone();
      } else {
        stopMicrophone();
      }
    });
  }

  function startMicrophone() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (micFeedback) micFeedback.textContent = 'Microphone not supported on this device. Use button instead.';
      return;
    }

    navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      .then(stream => {
        micStream = stream;
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;

        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        micActive = true;
        btnMicToggle.classList.add('active');
        if (micFeedback) micFeedback.textContent = 'Listening for your blow... Blow near your mic!';

        detectBlow();
      })
      .catch(err => {
        console.warn('Microphone access denied:', err);
        if (micFeedback) micFeedback.textContent = 'Mic permission denied. Use the button to blow!';
      });
  }

  function stopMicrophone() {
    micActive = false;
    if (btnMicToggle) btnMicToggle.classList.remove('active');
    if (micFeedback) micFeedback.textContent = '';
    if (micStream) {
      micStream.getTracks().forEach(track => track.stop());
      micStream = null;
    }
    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close();
      audioContext = null;
    }
  }

  function detectBlow() {
    if (!micActive || !analyser) return;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    // Sum low-frequency wind noise
    let sum = 0;
    for (let i = 0; i < 20; i++) {
      sum += dataArray[i];
    }
    const avg = sum / 20;

    // Blow detection threshold
    if (avg > 72 && !candlesBlown) {
      if (micFeedback) micFeedback.textContent = 'Blow detected! ✨';
      triggerBlowOut();
      return;
    }

    requestAnimationFrame(detectBlow);
  }

  // Step 4: Cake Cutting Animation
  if (btnCut) {
    btnCut.addEventListener('click', () => {
      if (cakeCut) return;
      cakeCut = true;

      // Animate knife entrance
      knifeMesh.visible = true;
      let knifeProgress = 0;

      const knifeInterval = setInterval(() => {
        knifeProgress += 0.035;

        if (knifeProgress < 0.45) {
          // Glide knife into position over slice
          const t = knifeProgress / 0.45;
          knifeMesh.position.set(
            THREE.MathUtils.lerp(3.0, 0.45, t),
            THREE.MathUtils.lerp(4.0, 2.3, t),
            THREE.MathUtils.lerp(2.0, 0.65, t)
          );
        } else if (knifeProgress < 0.75) {
          // Downward slicing cut
          const t = (knifeProgress - 0.45) / 0.3;
          knifeMesh.position.y = THREE.MathUtils.lerp(2.3, 1.05, t);
        } else if (knifeProgress < 1.0) {
          // Retract knife
          const t = (knifeProgress - 0.75) / 0.25;
          knifeMesh.position.set(
            THREE.MathUtils.lerp(0.45, 2.5, t),
            THREE.MathUtils.lerp(1.05, 3.5, t),
            THREE.MathUtils.lerp(0.65, 2.0, t)
          );
        } else {
          clearInterval(knifeInterval);
          knifeMesh.visible = false;

          // Animate the slice separating outward!
          animateSliceSeparation();
        }
      }, 25);
    });
  }

  function animateSliceSeparation() {
    if (!tier3Slice) return;

    // Slice moves along its radial angle outward
    const radialAngle = (Math.PI / 5) + (Math.PI / 6.4);
    const dirX = Math.cos(radialAngle);
    const dirZ = Math.sin(radialAngle);

    let t = 0;
    const interval = setInterval(() => {
      t += 0.035;
      const dist = Math.min(1.2, t * 1.2);
      tier3Slice.position.x = dirX * dist;
      tier3Slice.position.z = dirZ * dist;
      tier3Slice.position.y = 1.08 - t * 0.15; // settles slightly on plate
      tier3Slice.rotation.y = -t * 0.2;

      if (t >= 1.0) {
        clearInterval(interval);

        // Open Romantic Fullscreen Reveal Modal
        setTimeout(() => {
          if (revealModal) {
            revealModal.classList.add('active');
            revealModal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
          }
        }, 1200);
      }
    }, 25);
  }

  function switchStage(current, next) {
    if (current) current.classList.remove('active');
    if (next) next.classList.add('active');
  }

  // Relive the moment (Reset Cake Experience)
  if (btnRelive) {
    btnRelive.addEventListener('click', () => {
      if (revealModal) {
        revealModal.classList.remove('active');
        revealModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
      }

      // Reset state
      candlesLit = false;
      wishMade = false;
      candlesBlown = false;
      cakeCut = false;

      // Reset slice
      if (tier3Slice) {
        tier3Slice.position.set(0, 1.08, 0);
        tier3Slice.rotation.set(0, 0, 0);
      }

      // Hide flames & particles
      candleObjects.forEach(c => c.flame.scale.set(0, 0, 0));
      candlePointLight.intensity = 0;
      mainSpotLight.intensity = 2.4;
      mainSpotLight.color.set(getThemeColor('champagne-shade-22'));
      petalParticles.visible = false;
      sparkleParticles.visible = false;
      smokeParticles.visible = false;

      // Reset stages back to Stage 1
      switchStage(stageCut, stageLight);
      switchStage(stageWish, stageLight);
      switchStage(stageBlow, stageLight);

      // Re-center cake
      targetRotationY = 0.45;
      targetRotationX = 0.15;
      targetCameraDistance = defaultCameraDistance;
    });
  }

  if (btnContinueFinale) {
    btnContinueFinale.addEventListener('click', () => {
      if (revealModal) {
        revealModal.classList.remove('active');
        revealModal.setAttribute('aria-hidden', 'true');
      }
      document.body.style.overflow = '';
      const finale = document.getElementById('birthday-finale-section');
      if (finale) {
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        finale.scrollIntoView({ behavior, block: 'start' });
      }
    });
  }

  if (revealBackdrop) {
    revealBackdrop.addEventListener('click', () => {
      if (revealModal) {
        revealModal.classList.remove('active');
        revealModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
      }
    });
  }

  // =========================================================================
  // 8. SECTION INTRO SCROLL REVEAL
  // =========================================================================
  function initIntroObserver() {
    if (!cakeIntro || !cakeHeading) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          cakeHeading.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    observer.observe(cakeIntro);
  }

  // =========================================================================
  // 9. ANIMATION & RENDER LOOP
  // =========================================================================
  function animate(timestamp) {
    requestAnimationFrame(animate);

    // Smooth inertia lerp for cake rotation
    currentRotationY += (targetRotationY - currentRotationY) * 0.08;
    currentRotationX += (targetRotationX - currentRotationX) * 0.08;
    cakeGroup.rotation.y = currentRotationY;
    cakeGroup.rotation.x = currentRotationX;

    // Smooth camera distance zoom
    currentCameraDistance += (targetCameraDistance - currentCameraDistance) * 0.1;
    camera.position.z = currentCameraDistance;
    camera.lookAt(0, 0.55, 0);

    const time = timestamp * 0.001;

    // Candle flame flickering animation
    if (candlesLit && !candlesBlown) {
      candleObjects.forEach(c => {
        const flick = 0.88 + Math.sin(time * 14 + c.flickerOffset) * 0.12 + Math.cos(time * 22 + c.flickerOffset) * 0.08;
        c.inner.scale.set(flick, flick * 1.1, flick);
        c.outer.scale.set(flick * 1.05, flick * 1.15, flick * 1.05);
      });
      // Point light subtle flicker
      candlePointLight.intensity = 2.2 + Math.sin(time * 16) * 0.25;
    }

    // Floating Rose Petals tumbling
    if (petalParticles && petalParticles.visible) {
      petalParticles.children.forEach(p => {
        p.position.y -= p.userData.speedY;
        p.rotation.x += p.userData.rotSpeedX;
        p.rotation.y += p.userData.rotSpeedY;
        p.position.x += Math.sin(time * p.userData.swaySpeed + p.userData.swayOffset) * 0.01;

        // Reset if below platter
        if (p.position.y < -2.0) {
          p.position.y = 8.0;
          p.position.x = (Math.random() - 0.5) * 10;
          p.position.z = (Math.random() - 0.5) * 10;
        }
      });
    }

    // Shimmering Golden Sparkles
    if (sparkleParticles && sparkleParticles.visible) {
      sparkleParticles.rotation.y = time * 0.04;
      sparkleParticles.material.opacity = 0.65 + Math.sin(time * 4) * 0.25;
    }

    // Rising Smoke Particles
    if (smokeParticles && smokeParticles.visible) {
      smokeParticles.children.forEach(s => {
        s.position.y += s.userData.vy;
        s.position.x += s.userData.vx;
        s.position.z += s.userData.vz;
        s.scale.addScalar(s.userData.scaleSpeed);
        s.material.opacity -= s.userData.opacitySpeed;
      });
    }

    renderer.render(scene, camera);
  }

  // Initialize once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThree);
  } else {
    initThree();
  }

})();

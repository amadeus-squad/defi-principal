import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';


export function mountSphereRoom(container, options = {}) {
  const onBack = options.onBack || (() => {});
  const width = () => container.clientWidth || window.innerWidth;
  const height = () => container.clientHeight || window.innerHeight;

  const RADIUS = 18;
  const WALL_GAP = 1.5;                    // clear space between cards and the sphere wall
  const IMAGE_DIST = RADIUS - WALL_GAP;
  const S = IMAGE_DIST / 11.5;             // keeps cards looking the same size from the centre as before

  // ---------- Style tokens ----------
  const ORANGE = '#ff5a2a';
  const TEAL = '#5fb7cf';
  const INK = '#ece7dc';
  const MUTED = '#8b9096';
  const MONO = '"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';
  const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';

  // ---------- Card content (edit freely) ----------
  // kind: 'historical' (small, orange dot)  |  'prospective' (bigger, teal, corner brackets)
  const ITEMS = [
    {
      year: '2012', kind: 'historical', label: 'HISTORICAL',
      title: 'CRISPR-Cas9 Gene Editing',
      popupTag: 'HISTORICAL RECORD (VERIFIED)',
      countries: 'US · SE · FR', domain: '01 · HEALTH',
      summary: 'A bacterial immune mechanism was repurposed into a programmable gene-editing tool, turning precise DNA changes from a months-long effort into a routine lab procedure.',
      impact: 'Opened the door to gene therapies for inherited disease, faster crop research, and a wide ethical debate about editing the human germline.',
      cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
    },
    {
      year: '2016', kind: 'historical', label: 'HISTORICAL', extra: 'CONCOURS LÉPINE',
      title: 'Modular Solar Water Still',
      popupTag: 'HISTORICAL RECORD (VERIFIED)',
      countries: 'FR · MA', domain: '02 · WATER',
      summary: 'A compact, stackable still that uses only sunlight to turn brackish or salty water into clean drinking water, built from low-cost modular parts.',
      impact: 'Showed that off-grid water purification can be assembled and repaired locally, without pumps, filters or imported electricity.',
      cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
    },
    {
      year: '2039', kind: 'prospective', label: 'PROSPECTIVE SCENARIO',
      tags: ['ENVIRONMENT', 'LINEAGE LINKED', 'MEMORY UNSTABLE'],
      title: 'Atmospheric Fog-Harvesting Canopy',
      popupTag: 'PROSPECTIVE SCENARIO (UNVERIFIED)',
      countries: 'CL · MA · NA (INTERNATIONAL)', domain: '03 · ENVIRONMENT',
      summary: 'Large mesh canopies could pull drinking water out of coastal fog and feed it into community cisterns without any grid power.',
      impact: 'Could give arid coastal towns a dependable water source and cut reliance on trucked water, if upkeep and ownership are shared locally.',
      cta: 'READ & DEVELOP 4-CHAPTER BOOK', status: 'UNDEVELOPED',
    },
    {
      year: '2021', kind: 'historical', label: 'HISTORICAL',
      title: 'Placeholder Title Four',
      popupTag: 'HISTORICAL RECORD (VERIFIED)',
      countries: 'XX · YY', domain: '04 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short, plain description of what happened and why it mattered.',
      impact: 'Placeholder impact text describing the documented effect on people, places or practice.',
      cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
    },
    {
      year: '2051', kind: 'prospective', label: 'PROSPECTIVE SCENARIO',
      tags: ['SOCIETY', 'LINEAGE LINKED', 'SIGNAL FADING'],
      title: 'Placeholder Title Five',
      popupTag: 'PROSPECTIVE SCENARIO (UNVERIFIED)',
      countries: 'XX · YY (INTERNATIONAL)', domain: '05 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short description of the scenario and what would have to be true for it to happen.',
      impact: 'Placeholder impact text describing who could benefit, who could be left out, and what to watch for.',
      cta: 'READ & DEVELOP 4-CHAPTER BOOK', status: 'UNDEVELOPED',
    },
    {
      year: '2026', kind: 'historical', label: 'HISTORICAL',
      title: 'Placeholder Title Six',
      popupTag: 'HISTORICAL RECORD (VERIFIED)',
      countries: 'XX · YY', domain: '06 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short, plain description of what happened and why it mattered.',
      impact: 'Placeholder impact text describing the documented effect on people, places or practice.',
      cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
    },
    {
      year: '2033', kind: 'prospective', label: 'PROSPECTIVE SCENARIO',
      tags: ['SOCIETY', 'LINEAGE LINKED', 'SIGNAL FADING'],
      title: 'Placeholder Title Seven',
      popupTag: 'PROSPECTIVE SCENARIO (UNVERIFIED)',
      countries: 'XX · YY (INTERNATIONAL)', domain: '07 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short description of the scenario and what would have to be true for it to happen.',
      impact: 'Placeholder impact text describing who could benefit, who could be left out, and what to watch for.',
      cta: 'READ & DEVELOP 4-CHAPTER BOOK', status: 'UNDEVELOPED',
    },
    {
      year: '2019', kind: 'historical', label: 'HISTORICAL',
      title: 'Placeholder Title Eight',
      popupTag: 'HISTORICAL RECORD (VERIFIED)',
      countries: 'XX · YY', domain: '08 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short, plain description of what happened and why it mattered.',
      impact: 'Placeholder impact text describing the documented effect on people, places or practice.',
      cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
    },
    {
      year: '2048', kind: 'prospective', label: 'PROSPECTIVE SCENARIO',
      tags: ['ENVIRONMENT', 'LINEAGE LINKED', 'MEMORY UNSTABLE'],
      title: 'Placeholder Title Nine',
      popupTag: 'PROSPECTIVE SCENARIO (UNVERIFIED)',
      countries: 'XX · YY (INTERNATIONAL)', domain: '09 · PLACEHOLDER',
      summary: 'Placeholder summary text. Replace this with a short description of the scenario and what would have to be true for it to happen.',
      impact: 'Placeholder impact text describing who could benefit, who could be left out, and what to watch for.',
      cta: 'READ & DEVELOP 4-CHAPTER BOOK', status: 'UNDEVELOPED',
    },
  ];

  const IMAGE_COUNT = ITEMS.length;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050508, 0.035 * 12 / RADIUS);

  const camera = new THREE.PerspectiveCamera(60, width() / height(), 0.1, 200);
  camera.position.set(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width(), height());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 0.01;
  controls.maxDistance = RADIUS * 2;
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.autoRotate = false;
  controls.enabled = false;

  // Interior sphere wall
  const sphereGeo = new THREE.SphereGeometry(RADIUS, 64, 64);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: 0x111115,
    roughness: 0.9,
    metalness: 0.1,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.72,
  });
  scene.add(new THREE.Mesh(sphereGeo, sphereMat));

  // Grid lines
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
  for (let r = 0; r < 14; r++) {
    const latY = -0.9 + (r / 13) * 1.8;
    const ringRadius = Math.sqrt(RADIUS * RADIUS - latY * latY);
    const points = [];
    for (let s = 0; s <= 64; s++) {
      const a = (s / 64) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * ringRadius, latY, Math.sin(a) * ringRadius));
    }
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), lineMat));
  }
  for (let m = 0; m < 18; m++) {
    const a = (m / 18) * Math.PI * 2;
    const points = [];
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const y = -RADIUS + t * RADIUS * 2;
      const r = Math.sqrt(Math.max(0, RADIUS * RADIUS - y * y));
      points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat));
  }

  // Lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  scene.add(new THREE.HemisphereLight(0xcfd8e3, 0x1a1a22, 0.35));

  const centerLight = new THREE.PointLight(0xffffff, 55 * (RADIUS / 12) ** 2, RADIUS * 2);
  centerLight.position.set(0, 0, 0);
  scene.add(centerLight);

  // Dim environmental lights along the sphere/grid
  const envLight1 = new THREE.PointLight(0xbfc7d5, 8 * (RADIUS / 12) ** 2, RADIUS * 1.6, 2);
  envLight1.position.set(0, RADIUS * 0.55, 0);
  scene.add(envLight1);
  const envLight2 = new THREE.PointLight(0xbfc7d5, 6 * (RADIUS / 12) ** 2, RADIUS * 1.6, 2);
  envLight2.position.set(0, -RADIUS * 0.55, 0);
  scene.add(envLight2);

  // Smoke (outside sphere)
  const particleCount = 4500;
  const positions = new Float32Array(particleCount * 3);
  const offsets = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);
  const smokeColors = new Float32Array(particleCount * 3);
  const smokeGeo = new THREE.BufferGeometry();
  for (let i = 0; i < particleCount; i++) {
    const r = RADIUS + 1.5 + Math.random() * 28;
    const phi = Math.acos(-1 + (2 * i) / particleCount);
    const theta = Math.sqrt(particleCount * Math.PI) * phi;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
    offsets[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.001 + Math.random() * 0.003;
    const shade = 0.35 + Math.random() * 0.45; // gray shades
    smokeColors[i * 3] = shade;
    smokeColors[i * 3 + 1] = shade;
    smokeColors[i * 3 + 2] = shade;
  }
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeColors, 3));
  const smokeMat = new THREE.PointsMaterial({
    size: 0.18 * (RADIUS / 12),
    vertexColors: true,
    transparent: true,
    opacity: 0.28,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat);
  scene.add(smoke);

  // Image positions - scattered on sphere, excluding lowest/highest points
  function seeded(i, salt = 0) {
    const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  const scattered = [];
  const yLimit = IMAGE_DIST * 0.65; // exclude top/bottom caps
  const minImageDist = 9 * S;          // minimum center-to-center distance between images
  const maxAttempts = 200;

  for (let i = 0; i < IMAGE_COUNT; i++) {
    let placed = false;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const y = -yLimit + seeded(i, 1 + attempt * 7) * (yLimit * 2);
      const theta = seeded(i, 2 + attempt * 13) * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, IMAGE_DIST * IMAGE_DIST - y * y));
      const candidate = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);

      const tooClose = scattered.some((p) => p.distanceTo(candidate) < minImageDist);
      if (!tooClose) {
        scattered.push(candidate);
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Fallback: place anyway to avoid missing images
      const y = -yLimit + seeded(i, 1) * (yLimit * 2);
      const theta = seeded(i, 2) * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, IMAGE_DIST * IMAGE_DIST - y * y));
      scattered.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
    }
  }

  // Order into a simple nearest-neighbor route so navigation follows a sensible path
  const imagePositions = [];
  const remaining = scattered.slice();
  let current = remaining.shift();
  imagePositions.push(current);
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let j = 0; j < remaining.length; j++) {
      const d = current.distanceToSquared(remaining[j]);
      if (d < bestDist) { bestDist = d; bestIdx = j; }
    }
    current = remaining.splice(bestIdx, 1)[0];
    imagePositions.push(current);
  }

  // ---------- Curved connections between cards ----------
  const lineMaterials = [];
  const BG_COLOR = new THREE.Color(0x0a0a0e);
  const COL_ORANGE = new THREE.Color(ORANGE);
  const COL_TEAL = new THREE.Color(TEAL);

  function makeNodeTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const nodeTexture = makeNodeTexture();

  function buildConnection(a, b, idx) {
    const A = a.clone().normalize();
    const B = b.clone().normalize();
    const chord = a.distanceTo(b);
    const mid = A.clone().add(B).normalize();
    const dirAB = B.clone().sub(A).normalize();
    const lateral = new THREE.Vector3().crossVectors(mid, dirAB).normalize();
    const sign = idx % 2 === 0 ? 1 : -1;

    // S-shaped curve hugging the inside of the sphere wall
    const pointAt = (t) => {
      const dir = A.clone().lerp(B, t).normalize();
      const r = IMAGE_DIST - 0.3 - Math.sin(Math.PI * t) * 0.4 * S;
      const wobble = Math.sin(Math.PI * 2 * t) * chord * 0.09 * sign;
      return dir.multiplyScalar(r).add(lateral.clone().multiplyScalar(wobble));
    };

    const trim = Math.min(0.32, (3.6 * S) / chord);   // start/end away from the cards
    const N = 90;
    const pts = [];
    for (let k = 0; k <= N; k++) pts.push(pointAt(trim + (1 - 2 * trim) * (k / N)));
    const half = Math.floor(N / 2);

    const makeLine = (slice, colorFn, dashed) => {
      const pos = [], col = [];
      slice.forEach((p, k) => {
        pos.push(p.x, p.y, p.z);
        const c = colorFn(k, slice.length);
        col.push(c.r, c.g, c.b);
      });
      const geo = new LineGeometry();
      geo.setPositions(pos);
      geo.setColors(col);
      const mat = new LineMaterial({
        linewidth: 2,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        dashed,
        dashSize: 0.3 * S,
        gapSize: 0.22 * S,
        resolution: new THREE.Vector2(window.innerWidth, window.innerHeight),
      });
      mat.toneMapped = false;
      lineMaterials.push(mat);
      const line = new Line2(geo, mat);
      if (dashed) line.computeLineDistances();
      scene.add(line);
    };

    // first half: solid orange, fading in
    makeLine(pts.slice(0, half + 1), (k, n) =>
      BG_COLOR.clone().lerp(COL_ORANGE, Math.min(1, k / (n * 0.25))), false);
    // second half: dashed teal, fading out
    makeLine(pts.slice(half), (k, n) =>
      BG_COLOR.clone().lerp(COL_TEAL, Math.min(1, (n - 1 - k) / (n * 0.25))), true);

    // glowing node at the join
    const node = new THREE.Sprite(new THREE.SpriteMaterial({
      map: nodeTexture, color: 0xffffff, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    }));
    node.position.copy(pts[half]);
    node.scale.setScalar(0.5 * S);
    scene.add(node);

    // drifting dust around the curve (orange -> teal)
    const COUNT = 380;
    const dp = new Float32Array(COUNT * 3);
    const dc = new Float32Array(COUNT * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const t = 0.06 + 0.88 * ((Math.random() + Math.random()) / 2);
      const p = pointAt(t);
      const spread = 2.4 * S;
      p.x += (Math.random() + Math.random() + Math.random() - 1.5) * spread;
      p.y += (Math.random() + Math.random() + Math.random() - 1.5) * spread;
      p.z += (Math.random() + Math.random() + Math.random() - 1.5) * spread;
      dp.set([p.x, p.y, p.z], i * 3);
      const bright = 0.3 + Math.random() * 0.7;
      if (Math.random() < 0.35) tmp.setRGB(0.6, 0.62, 0.65);
      else tmp.copy(COL_ORANGE).lerp(COL_TEAL, t);
      dc.set([tmp.r * bright, tmp.g * bright, tmp.b * bright], i * 3);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    scene.add(new THREE.Points(dg, new THREE.PointsMaterial({
      size: 0.07 * S, vertexColors: true, transparent: true, opacity: 0.8,
      depthWrite: false, sizeAttenuation: true, fog: false,
    })));
  }

  for (let i = 0; i < imagePositions.length; i++) {
    buildConnection(imagePositions[i], imagePositions[(i + 1) % imagePositions.length], i);
  }

  // Camera modes
  let isRouteMode = true;

  function setRouteMode(enabled) {
    isRouteMode = enabled;
    controls.enabled = !enabled;
    const btn = document.getElementById('modeToggle');
    if (btn) {
      btn.textContent = enabled ? 'Mode: Route' : 'Mode: Free';
      btn.style.borderColor = enabled ? '#5fb7cf' : '#ff5a2a';
      btn.style.color = enabled ? '#5fb7cf' : '#ff5a2a';
    }
    if (!enabled) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      controls.target.set(0, 0, 0);
      camera.position.copy(dir).multiplyScalar(-0.1);
      controls.update();
    }
  }

  const modeBtn = document.createElement('button');
  modeBtn.id = 'modeToggle';
  modeBtn.textContent = 'Mode: Route';
  modeBtn.style.cssText = 'position:absolute;bottom:20px;right:20px;z-index:100;padding:10px 16px;font-size:13px;font-family:\'JetBrains Mono\',ui-monospace,monospace;letter-spacing:0.08em;text-transform:uppercase;background:rgba(10,10,18,0.9);color:#5fb7cf;border:1px solid #5fb7cf;border-radius:2px;cursor:pointer;backdrop-filter:blur(4px);transition:all 0.2s';
  modeBtn.addEventListener('click', () => setRouteMode(!isRouteMode));
  container.appendChild(modeBtn);
  // also add a back button
  const backBtn = document.createElement('button');
  backBtn.textContent = '← Retour';
  backBtn.style.cssText = 'position:absolute;top:20px;left:20px;z-index:100;padding:10px 16px;font-size:13px;font-family:\'JetBrains Mono\',ui-monospace,monospace;letter-spacing:0.08em;text-transform:uppercase;background:rgba(10,10,18,0.9);color:#ece7dc;border:1px solid #8b9096;border-radius:2px;cursor:pointer;backdrop-filter:blur(4px)';
  backBtn.addEventListener('click', onBack);
  container.appendChild(backBtn);

  // Route navigation state
  let currentIndex = 0;
  let targetIndex = 0;
  let transitionProgress = 1;
  const transitionSpeed = 0.06;
  let isTransitioning = false;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function updateTransition(deltaTime) {
    if (!isTransitioning) return;
    transitionProgress += transitionSpeed * deltaTime * 60;
    if (transitionProgress >= 0.999) {
      transitionProgress = 1;
      isTransitioning = false;
      currentIndex = targetIndex;
    }
  }

  // Arrow keys
  function onKeyDown(e) {
    if (e.key === 'Escape') { closePopup(); return; }
    if (!isRouteMode) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (isTransitioning) return;
      targetIndex = e.key === 'ArrowUp'
        ? (currentIndex + 1) % IMAGE_COUNT
        : (currentIndex - 1 + IMAGE_COUNT) % IMAGE_COUNT;
      closePopup();
      isTransitioning = true;
      transitionProgress = 0;
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // Scroll navigation (route mode)
  let wheelAccum = 0;
  let wheelResetTimer = null;
  let lastWheelNav = 0;
  const WHEEL_THRESHOLD = 180;
  const WHEEL_COOLDOWN_MS = 350;

  function onWheel(e) {
    if (!isRouteMode) return;
    e.preventDefault();
    if (isTransitioning) {
      wheelAccum = 0;
      return;
    }

    const now = performance.now();
    if (now - lastWheelNav < WHEEL_COOLDOWN_MS) return;

    // Reset accumulation when scroll direction changes to avoid fighting gestures.
    if (wheelAccum !== 0 && Math.sign(e.deltaY) !== Math.sign(wheelAccum)) {
      wheelAccum = 0;
    }

    wheelAccum += e.deltaY;

    if (wheelResetTimer) clearTimeout(wheelResetTimer);
    wheelResetTimer = setTimeout(() => { wheelAccum = 0; }, 180);

    if (Math.abs(wheelAccum) >= WHEEL_THRESHOLD) {
      const dir = wheelAccum > 0 ? 1 : -1;
      targetIndex = (currentIndex + dir + IMAGE_COUNT) % IMAGE_COUNT;
      closePopup();
      isTransitioning = true;
      transitionProgress = 0;
      wheelAccum = 0;
      lastWheelNav = now;
    }
  }
  window.addEventListener('wheel', onWheel, { passive: false });

  // ---------- Info popup (HTML panel that tracks its card on screen) ----------
  let activePopup = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const cardInfo = [];   // { mesh, W } per card, filled by buildCard

  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function openPopup(i) {
    closePopup();
    const item = ITEMS[i];
    const pros = item.kind === 'prospective';
    const el = document.createElement('div');
    el.className = `info ${pros ? 'pros' : 'hist'}`;
    el.innerHTML = `
      <button class="close" aria-label="Close">✕</button>
      <div class="tagline"><i class="ring"></i><span>${esc(item.popupTag)}</span><span class="sep">·</span><span>${esc(item.year)}</span></div>
      <div class="meta">COUNTRIES: ${esc(item.countries)} &nbsp;|&nbsp; DOMAIN: ${esc(item.domain)}</div>
      <h2 class="title">${esc(item.title)}</h2>
      <div class="rule"></div>
      <div class="label">${pros ? 'SCENARIO SUMMARY' : 'SUMMARY'}</div>
      <p class="summary">${esc(item.summary)}</p>
      <div class="label">${pros ? 'PROJECTED HUMAN IMPACT' : 'DOCUMENTED IMPACT'}</div>
      <p class="impact">${esc(item.impact)}</p>
      <div class="foot">
        <button class="btn"><i class="ring"></i>${esc(item.cta)} ↗</button>
        <span class="status"><i class="ring"></i>${esc(item.status)}</span>
      </div>`;
    container.appendChild(el);
    el.querySelector('.close').addEventListener('click', closePopup);
    el.querySelector('.btn').addEventListener('click', () => {
      console.log('[popup] CTA clicked:', item.title);
      window.dispatchEvent(new CustomEvent('card-cta', { detail: { index: i, item: { ...item, image: imageUrls[i] } } }));
    });
    // let the panel scroll without triggering route navigation
    el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    activePopup = { el, index: i };
    updatePopupPosition();
  }

  function closePopup() {
    if (!activePopup) return;
    activePopup.el.remove();
    activePopup = null;
  }

  const _v = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  function projectCardSide(info, side) {
    _v.set(side * info.W / 2, 0, 0);
    info.mesh.localToWorld(_v);
    camera.getWorldDirection(_fwd);
    const behind = _v.clone().sub(camera.position).dot(_fwd) <= 0;
    _v.project(camera);
    return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight, behind };
  }

  function updatePopupPosition() {
    if (!activePopup) return;
    const info = cardInfo[activePopup.index];
    if (!info) return;
    const el = activePopup.el;
    const a = projectCardSide(info, 1);
    const b = projectCardSide(info, -1);
    if (a.behind || b.behind) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';

    const right = Math.max(a.x, b.x);
    const left = Math.min(a.x, b.x);
    const midY = (a.y + b.y) / 2;
    const pw = el.offsetWidth, ph = el.offsetHeight, gap = 28, m = 16;

    let x = right + gap;                                   // prefer the right of the card
    if (x + pw > window.innerWidth - m) {
      const xl = left - gap - pw;                          // else the left
      x = xl >= m ? xl : Math.max(m, window.innerWidth - m - pw);
    }
    const y = Math.min(Math.max(midY - ph / 2, m), Math.max(m, window.innerHeight - ph - m));
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  // Click a card to open its panel; click it again to close
  function onPointerDown(event) {
    if (event.button !== 0) return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(imageMeshes);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.index;
      if (activePopup && activePopup.index === idx) closePopup();
      else openPopup(idx);
    }
  }
  renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });


  // Prevent browser context menu on canvas
  function onContextMenu(event) { event.preventDefault(); }
  renderer.domElement.addEventListener('contextmenu', onContextMenu);

  // ---------- Image cards ----------
  const imageMeshes = [];
  const imageUrls = [
    '/images/discovery/image1.jpg',
    '/images/discovery/image2.webp',
    '/images/discovery/image3.jpg',
    '/images/discovery/image4.jpg',
    '/images/discovery/image5.jpg',
    '/images/discovery/image6.jpg',
    '/images/discovery/image7.jpg',
    '/images/discovery/image8.jpg',
    '/images/discovery/image9.jpg',
  ];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function trackedText(ctx, text, x, y, spacing) {
    for (const ch of text) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + spacing;
    }
    return x;
  }
  function trackedWidth(ctx, text, spacing) {
    let w = 0;
    for (const ch of text) w += ctx.measureText(ch).width + spacing;
    return w - spacing;
  }

  function loadImage(url, i) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn(`Image ${url} failed to load, using placeholder`);
        resolve(placeholderCanvas(i));
      };
      img.src = url;
    });
  }

  function placeholderCanvas(i) {
    const c = document.createElement('canvas');
    c.width = 800; c.height = 560;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 800, 560);
    grad.addColorStop(0, '#1a2630');
    grad.addColorStop(1, '#2a1a14');
    g.fillStyle = grad;
    g.fillRect(0, 0, 800, 560);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.font = `500 40px ${MONO}`;
    g.fillText(`IMAGE ${i + 1}`, 40, 520);
    return c;
  }

  // Image + aged "plate" treatment: vignette, specks, dark rough edge
  function makePlateTexture(src, prospective) {
    const iw = src.naturalWidth || src.width;
    const ih = src.naturalHeight || src.height;
    const scale = Math.min(1, 1024 / iw);
    const w = Math.round(iw * scale), h = Math.round(ih * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0, w, h);

    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);

    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5);
    }

    const edge = prospective ? 12 : 5;
    g.strokeStyle = 'rgba(8,8,10,0.85)';
    g.lineWidth = edge;
    g.strokeRect(edge / 2, edge / 2, w - edge, h - edge);
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 1.5;
    g.strokeRect(edge + 1, edge + 1, w - edge * 2 - 2, h - edge * 2 - 2);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return { tex, aspect: w / h };
  }

  // Caption (year / tag / title) drawn to a transparent canvas
  const CAP_W = 1024, CAP_H = 320;
  function makeCaptionTexture(item) {
    const c = document.createElement('canvas');
    c.width = CAP_W; c.height = CAP_H;
    const g = c.getContext('2d');
    g.translate(6, 0);
    g.textBaseline = 'alphabetic';
    const pros = item.kind === 'prospective';
    let titleY;

    if (pros) {
      g.font = `500 124px ${DISPLAY}`;
      g.fillStyle = TEAL;
      g.fillText(item.year, 0, 112);
      const yw = g.measureText(item.year).width;

      g.save();
      g.strokeStyle = TEAL; g.globalAlpha = 0.7; g.lineWidth = 2; g.setLineDash([2, 6]);
      g.beginPath(); g.moveTo(0, 134); g.lineTo(yw, 134); g.stroke();
      g.restore();

      g.font = `500 21px ${MONO}`;
      const lw = trackedWidth(g, item.label, 3);
      const bx = yw + 34, by = 40, bw = lw + 64, bh = 48;
      g.save();
      g.strokeStyle = TEAL; g.lineWidth = 2; g.setLineDash([5, 4]);
      g.strokeRect(bx, by, bw, bh);
      g.restore();
      g.strokeStyle = TEAL; g.lineWidth = 2;
      g.beginPath(); g.arc(bx + 22, by + bh / 2, 6, 0, Math.PI * 2); g.stroke();
      g.fillStyle = TEAL;
      trackedText(g, item.label, bx + 42, by + bh / 2 + 7, 3);
      titleY = 206;
    } else {
      g.fillStyle = ORANGE;
      g.beginPath(); g.arc(10, 44, 9, 0, Math.PI * 2); g.fill();
      g.font = `500 26px ${MONO}`;
      g.fillStyle = INK;
      let x = trackedText(g, item.year, 30, 54, 2);
      g.fillStyle = MUTED;
      x = trackedText(g, item.label, x + 36, 54, 4);
      if (item.extra) trackedText(g, '·   ' + item.extra, x + 30, 54, 4);
      titleY = 128;
    }

    let size = pros ? 46 : 50;
    g.font = `500 ${size}px ${MONO}`;
    while (g.measureText(item.title).width > CAP_W - 20 && size > 24) {
      size -= 2;
      g.font = `500 ${size}px ${MONO}`;
    }
    g.fillStyle = INK;
    g.fillText(item.title, 0, titleY);

    if (pros && item.tags) {
      g.font = `500 22px ${MONO}`;
      g.fillStyle = MUTED;
      trackedText(g, item.tags.join('   ·   '), 0, 268, 3);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function makeBrackets(w, h, color, len, off) {
    const hw = w / 2 + off, hh = h / 2 + off, p = [];
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
      const cx = sx * hw, cy = sy * hh;
      p.push(cx, cy, 0, cx - sx * len, cy, 0, cx, cy, 0, cx, cy - sy * len, 0);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, toneMapped: false, fog: false }));
  }

  function makePlusMarks(w, h, color, size, off) {
    const hw = w / 2 + off, hh = h / 2 + off, p = [];
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
      const cx = sx * hw, cy = sy * hh;
      p.push(cx - size, cy, 0, cx + size, cy, 0, cx, cy - size, 0, cx, cy + size, 0);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color, transparent: true, opacity: 0.55, toneMapped: false, fog: false,
    }));
  }

  // Wrap flat geometry onto a sphere of radius d centred on the scene origin
  // (local +z points at the origin), so card corners stay at the same distance as the middle.
  function bendToSphere(geo, d) {
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k);
      pos.setZ(k, pos.getZ(k) + d - Math.sqrt(Math.max(d * d - x * x - y * y, 1)));
    }
    pos.needsUpdate = true;
    return geo;
  }

  function buildCard(item, i, src) {
    const pros = item.kind === 'prospective';
    const H = 3.4;
    const { tex, aspect } = makePlateTexture(src, pros);
    const W = H * aspect;

    const group = new THREE.Group();
    group.position.copy(imagePositions[i]);
    group.lookAt(0, 0, 0);
    const gs = S * (pros ? 1.25 : 1);
    group.scale.setScalar(gs);
    const dLocal = IMAGE_DIST / gs;
    const bend = (geo) => bendToSphere(geo, dLocal);

    // slight hand-placed tilt so cards feel like physical plates
    const body = new THREE.Group();
    body.rotation.set((seeded(i, 6) - 0.5) * 0.06, (seeded(i, 5) - 0.5) * 0.14, (seeded(i, 7) - 0.5) * 0.05);
    group.add(body);

    // dark plate behind the image
    const frame = new THREE.Mesh(
      bend(new THREE.PlaneGeometry(W + 0.12, H + 0.12, 16, 16)),
      new THREE.MeshBasicMaterial({ color: 0x08080a, side: THREE.DoubleSide })
    );
    frame.position.z = -0.03;
    body.add(frame);

    // the image itself (raycast target for popups)
    const mesh = new THREE.Mesh(
      bend(new THREE.PlaneGeometry(W, H, 16, 16)),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    mesh.userData = { index: i };
    body.add(mesh);

    // caption, left-aligned under the image
    const capWorldW = 6.0;
    const capWorldH = capWorldW * (CAP_H / CAP_W);
    const capGeo = new THREE.PlaneGeometry(capWorldW, capWorldH, 24, 8);
    capGeo.translate(-W / 2 + capWorldW / 2 - 0.03, -H / 2 - 0.14 - capWorldH / 2, 0);
    const caption = new THREE.Mesh(
      bend(capGeo),
      new THREE.MeshBasicMaterial({
        map: makeCaptionTexture(item), transparent: true, depthWrite: false,
        side: THREE.DoubleSide, toneMapped: false, fog: false,
      })
    );
    caption.position.z = 0.02;
    caption.renderOrder = 2;
    body.add(caption);

    // corner furniture
    const deco = pros
      ? makeBrackets(W, H, new THREE.Color(TEAL), 0.5, 0.3)
      : makePlusMarks(W, H, 0x9aa0a6, 0.09, 0.14);
    bend(deco.geometry);
    deco.position.z = 0.02;
    body.add(deco);

    scene.add(group);
    group.updateMatrixWorld(true);
    cardInfo[i] = { mesh, W };
    return mesh;
  }

  // Wait for fonts + images, then build all cards in order
  const fontsReady = Promise.race([
    Promise.all([
      document.fonts.load(`500 20px "JetBrains Mono"`),
      document.fonts.load(`500 20px "Barlow Condensed"`),
    ]).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  Promise.all([fontsReady, ...imageUrls.map((u, i) => loadImage(u, i))]).then(([, ...sources]) => {
    sources.forEach((src, i) => imageMeshes.push(buildCard(ITEMS[i], i, src)));
    console.log('[images] built', imageMeshes.length, 'cards');
  });

  let time = 0;
  let raf = 0;
  function animate() {
    raf = requestAnimationFrame(animate);
    const deltaTime = 0.016;
    time += deltaTime;

    if (isRouteMode) {
      updateTransition(deltaTime);

      const targetPos = imagePositions[isTransitioning ? targetIndex : currentIndex];

      if (!isTransitioning) {
        camera.position.set(0, 0, 0);
        camera.lookAt(targetPos);
      } else {
        const currentDir = imagePositions[currentIndex].clone().normalize();
        const targetDir = targetPos.clone().normalize();
        const eased = easeInOutCubic(transitionProgress);
        const camDir = currentDir.lerp(targetDir, eased).normalize();
        const lookDir = camDir.clone().multiplyScalar(IMAGE_DIST);
        camera.position.set(0, 0, 0);
        camera.lookAt(lookDir);
      }
    } else {
      controls.update();
    }

    // Smoke
    const pos = smoke.geometry.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      pos.setXYZ(i,
        positions[i * 3] + Math.sin(time * speeds[i] + offsets[i]) * 0.6,
        positions[i * 3 + 1] + Math.cos(time * speeds[i] * 0.7 + offsets[i]) * 0.6,
        positions[i * 3 + 2] + Math.sin(time * speeds[i] * 0.5 + offsets[i]) * 0.6,
      );
    }
    pos.needsUpdate = true;
    smoke.rotation.y += 0.0008;

    updatePopupPosition();

    renderer.render(scene, camera);
  }

  function onResize() {
    camera.aspect = width() / height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
    lineMaterials.forEach((m) => m.resolution.set(width(), height()));
  }
  window.addEventListener('resize', onResize);

  animate();
  return function dispose() {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.removeEventListener('pointerdown', onPointerDown, { capture: true });
    renderer.domElement.removeEventListener('contextmenu', onContextMenu);
    closePopup();
    modeBtn.remove();
    backBtn.remove();
    renderer.dispose();
    scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach(m => { m.map?.dispose?.(); m.dispose?.(); });
      else { mat?.map?.dispose?.(); mat?.dispose?.(); }
    });
    if (renderer.domElement.parentNode) renderer.domElement.remove();
  };
}

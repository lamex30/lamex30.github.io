// ============================================================
// MINECRAFT SKINS 3D VIEWER (Three.js + OrbitControls)
// - Exact 64x64 1.8+ slim (Alex) inner + outer layers
// - Vibe-matched custom pedestals (industrial / royal)
// - Auto-rotates when idle; pauses on hover/focus for manual
//   360° drag rotation; resumes auto-rotation on leave/blur.
// ============================================================

let threeDepsPromise = null;
const textureCache = new Map();

function loadThreeDeps() {
  if (!threeDepsPromise) {
    threeDepsPromise = Promise.all([
      import('./assets/vendor/three/three.module.min.js'),
      import('./assets/vendor/three/OrbitControls.js'),
    ]).then(([THREE, { OrbitControls }]) => ({ THREE, OrbitControls }));
  }
  return threeDepsPromise;
}

function loadSkinTexture(THREE, url) {
  if (!textureCache.has(url)) {
    const p = new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        url,
        (tex) => {
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        reject
      );
    });
    textureCache.set(url, p);
  }
  return textureCache.get(url);
}

// Map a single 64x64 pixel rect onto a BoxGeometry face (0:+x, 1:-x, 2:+y, 3:-y, 4:+z, 5:-z)
function setFaceUV(uvAttr, faceIndex, px, py, pw, ph, flipV = false) {
  const u0 = px / 64;
  const u1 = (px + pw) / 64;
  const vTop = 1 - py / 64;
  const vBot = 1 - (py + ph) / 64;
  const vt = flipV ? vBot : vTop;
  const vb = flipV ? vTop : vBot;
  const base = faceIndex * 4;
  uvAttr.setXY(base + 0, u0, vt);
  uvAttr.setXY(base + 1, u1, vt);
  uvAttr.setXY(base + 2, u0, vb);
  uvAttr.setXY(base + 3, u1, vb);
}

function createSkinPart(THREE, material, w, h, d, ox, oy, inflate = 0) {
  const px = 1 / 16;
  const geo = new THREE.BoxGeometry(
    (w + inflate * 2) * px,
    (h + inflate * 2) * px,
    (d + inflate * 2) * px
  );
  const uv = geo.attributes.uv;
  // +x (character's left), -x (character's right), +y (top), -y (bottom), +z (front), -z (back)
  setFaceUV(uv, 0, ox + d + w, oy + d, d, h);
  setFaceUV(uv, 1, ox, oy + d, d, h);
  setFaceUV(uv, 2, ox + d, oy, w, d);
  setFaceUV(uv, 3, ox + d + w, oy, w, d, true);
  setFaceUV(uv, 4, ox + d, oy + d, w, h);
  setFaceUV(uv, 5, ox + d + w + d, oy + d, w, h);
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, material);
}

function buildMinecraftSkin(THREE, texture, poseVariant = 'vitiligo') {
  const px = 1 / 16;
  const baseMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.78,
    metalness: 0.04,
    alphaTest: 0.1,
  });
  const outerMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.72,
    metalness: 0.05,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();

  // Head (pivot at neck y = 24px)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 24 * px, 0);
  const headBase = createSkinPart(THREE, baseMat, 8, 8, 8, 0, 0, 0);
  headBase.position.set(0, 4 * px, 0);
  const headOuter = createSkinPart(THREE, outerMat, 8, 8, 8, 32, 0, 0.45);
  headOuter.position.set(0, 4 * px, 0);
  headGroup.add(headBase, headOuter);
  root.add(headGroup);

  // Torso (y = 12..24px -> center 18px)
  const torsoBase = createSkinPart(THREE, baseMat, 8, 12, 4, 16, 16, 0);
  torsoBase.position.set(0, 18 * px, 0);
  const torsoOuter = createSkinPart(THREE, outerMat, 8, 12, 4, 16, 32, 0.28);
  torsoOuter.position.set(0, 18 * px, 0);
  root.add(torsoBase, torsoOuter);

  // Right Arm (3px slim, pivot at shoulder y = 23px, x = -5.5px)
  const rArmGroup = new THREE.Group();
  rArmGroup.position.set(-5.5 * px, 23 * px, 0);
  const rArmBase = createSkinPart(THREE, baseMat, 3, 12, 4, 40, 16, 0);
  rArmBase.position.set(0, -5 * px, 0);
  const rArmOuter = createSkinPart(THREE, outerMat, 3, 12, 4, 40, 32, 0.25);
  rArmOuter.position.set(0, -5 * px, 0);
  rArmGroup.add(rArmBase, rArmOuter);
  root.add(rArmGroup);

  // Left Arm (3px slim, pivot at shoulder y = 23px, x = +5.5px)
  const lArmGroup = new THREE.Group();
  lArmGroup.position.set(5.5 * px, 23 * px, 0);
  const lArmBase = createSkinPart(THREE, baseMat, 3, 12, 4, 32, 48, 0);
  lArmBase.position.set(0, -5 * px, 0);
  const lArmOuter = createSkinPart(THREE, outerMat, 3, 12, 4, 48, 48, 0.25);
  lArmOuter.position.set(0, -5 * px, 0);
  lArmGroup.add(lArmBase, lArmOuter);
  root.add(lArmGroup);

  // Right Leg (pivot at hip y = 12px, x = -2px)
  const rLegGroup = new THREE.Group();
  rLegGroup.position.set(-2 * px, 12 * px, 0);
  const rLegBase = createSkinPart(THREE, baseMat, 4, 12, 4, 0, 16, 0);
  rLegBase.position.set(0, -6 * px, 0);
  const rLegOuter = createSkinPart(THREE, outerMat, 4, 12, 4, 0, 32, 0.25);
  rLegOuter.position.set(0, -6 * px, 0);
  rLegGroup.add(rLegBase, rLegOuter);
  root.add(rLegGroup);

  // Left Leg (pivot at hip y = 12px, x = +2px)
  const lLegGroup = new THREE.Group();
  lLegGroup.position.set(2 * px, 12 * px, 0);
  const lLegBase = createSkinPart(THREE, baseMat, 4, 12, 4, 16, 48, 0);
  lLegBase.position.set(0, -6 * px, 0);
  const lLegOuter = createSkinPart(THREE, outerMat, 4, 12, 4, 0, 48, 0.25);
  lLegOuter.position.set(0, -6 * px, 0);
  lLegGroup.add(lLegBase, lLegOuter);
  root.add(lLegGroup);

  // Relaxed, natural showcase stance (negative Z on right arm, positive Z on left arm = outward away from torso)
  if (poseVariant === 'ivory-vow') {
    headGroup.rotation.set(0.02, -0.08, 0.02);
    rArmGroup.rotation.set(0.04, 0, -0.08);
    lArmGroup.rotation.set(-0.06, 0, 0.08);
    rLegGroup.rotation.set(-0.03, 0, -0.015);
    lLegGroup.rotation.set(0.04, 0, 0.015);
  } else {
    headGroup.rotation.set(0.01, 0.07, -0.01);
    rArmGroup.rotation.set(-0.06, 0, -0.07);
    lArmGroup.rotation.set(0.07, 0, 0.07);
    rLegGroup.rotation.set(0.04, 0, -0.015);
    lLegGroup.rotation.set(-0.04, 0, 0.015);
  }

  return root;
}

// Crisp pixel-art CanvasTexture helper with subtle Xerox Bayer 4x4 halftone & ragged ink grit
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function makePixelTex(THREE, w, h, draw, halftoneStrength = 0.24) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);

  // Subtle Bayer halftone + ragged edge speckle for Xerox-zine pedestal stylization
  if (halftoneStrength > 0) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (d[idx + 3] < 10) continue;
        const b = BAYER4[y & 3][x & 3] / 16; // 0..1
        const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        const grain = (b - 0.5) * 2 * halftoneStrength * 255;
        // Occasional crisp ink halftone dot & ragged edge chip
        const dot = (x % 2 === 0 && y % 2 === 0 && b < 0.28) ? -34 : 0;
        const tear = edge && ((x * 13 + y * 29) & 3) === 0 ? -48 : 0;
        const delta = grain + dot + tear;
        d[idx] = Math.max(0, Math.min(255, d[idx] + delta));
        d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + delta));
        d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + delta));
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Ragged halftone Xerox ink-tear trim strip (alpha-cutout jagged paper/halftone edge)
function makeRaggedHalftoneTex(THREE, accentHex) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 12;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 32, 12);
  for (let x = 0; x < 32; x++) {
    const tearDepth = 4 + (((x * 17 + 5) ^ (x * 7)) % 7);
    for (let y = 0; y < tearDepth; y++) {
      const b = BAYER4[y & 3][x & 3] / 16;
      if (y > tearDepth - 3 && b > 0.55) continue; // ragged halftone dithered bottom edge
      ctx.fillStyle = (y === 0 || (b < 0.35 && y > 1)) ? '#101012' : accentHex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function addRaggedSkirt(parent, THREE, w, d, yTop, accentHex) {
  const tex = makeRaggedHalftoneTex(THREE, accentHex);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
  });
  const h = 0.22;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  front.position.set(0, yTop - h / 2, d / 2 + 0.006);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  back.position.set(0, yTop - h / 2, -d / 2 - 0.006);
  back.rotation.y = Math.PI;
  const left = new THREE.Mesh(new THREE.PlaneGeometry(d, h), mat);
  left.position.set(-w / 2 - 0.006, yTop - h / 2, 0);
  left.rotation.y = -Math.PI / 2;
  const right = new THREE.Mesh(new THREE.PlaneGeometry(d, h), mat);
  right.position.set(w / 2 + 0.006, yTop - h / 2, 0);
  right.rotation.y = Math.PI / 2;
  parent.add(front, back, left, right);
}

function addBox(parent, THREE, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// Bespoke voxel diorama pedestals matched to each skin's vibe
function buildPedestal(THREE, kind) {
  const group = new THREE.Group();

  if (kind === 'royal') {
    // IVORY VOW: Shattered Gothic Cathedral Altar — dark carved stone, crimson-gold draped runner,
    // asymmetric broken fluted ivory pillars & glowing voxel candles.
    const stoneTex = makePixelTex(THREE, 32, 32, (ctx, w, h) => {
      ctx.fillStyle = '#22121a';
      ctx.fillRect(0, 0, w, h);
      // Stone tile grid + subtle dark burgundy veining
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = ((x * 37 + y * 17) ^ (x * y)) & 7;
          if (n === 0) { ctx.fillStyle = '#2d1823'; ctx.fillRect(x, y, 1, 1); }
          else if (n === 5) { ctx.fillStyle = '#190c13'; ctx.fillRect(x, y, 1, 1); }
        }
      }
      ctx.fillStyle = '#13080e';
      ctx.fillRect(0, 15, w, 1);
      ctx.fillRect(15, 0, 1, h);
      // Gold corner filigree dots
      ctx.fillStyle = '#d9b562';
      ctx.fillRect(2, 2, 2, 2);
      ctx.fillRect(w - 4, 2, 2, 2);
      ctx.fillRect(2, h - 4, 2, 2);
      ctx.fillRect(w - 4, h - 4, 2, 2);
    });

    const runnerTex = makePixelTex(THREE, 16, 32, (ctx, w, h) => {
      ctx.fillStyle = '#6b1328';
      ctx.fillRect(0, 0, w, h);
      // Darker velvet weave center
      ctx.fillStyle = '#530e1e';
      for (let y = 0; y < h; y += 2) ctx.fillRect(4, y, w - 8, 1);
      // Double gold embroidered side trims
      ctx.fillStyle = '#e5c16a';
      ctx.fillRect(1, 0, 1, h);
      ctx.fillRect(w - 2, 0, 1, h);
      ctx.fillStyle = '#b98d3e';
      ctx.fillRect(3, 0, 1, h);
      ctx.fillRect(w - 4, 0, 1, h);
      // Gold diamond motifs down center
      ctx.fillStyle = '#e8c878';
      for (let y = 4; y < h - 4; y += 8) {
        ctx.fillRect(7, y, 2, 1);
        ctx.fillRect(6, y + 1, 4, 1);
        ctx.fillRect(7, y + 2, 2, 1);
      }
    });

    const ivoryTex = makePixelTex(THREE, 16, 16, (ctx, w, h) => {
      ctx.fillStyle = '#e3dcd2';
      ctx.fillRect(0, 0, w, h);
      // Vertical fluted grooves
      for (let x = 2; x < w; x += 4) {
        ctx.fillStyle = '#c5bbb0';
        ctx.fillRect(x, 0, 1, h);
        ctx.fillStyle = '#f2ede6';
        ctx.fillRect(x + 1, 0, 1, h);
      }
      // Hairline stone crack
      ctx.fillStyle = '#8b7d76';
      ctx.fillRect(5, 3, 1, 3);
      ctx.fillRect(6, 6, 1, 2);
      ctx.fillRect(7, 8, 1, 3);
    });

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.72, metalness: 0.12 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x160a10, roughness: 0.85, metalness: 0.1 });
    const runnerMat = new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.68, metalness: 0.14 });
    const ivoryMat = new THREE.MeshStandardMaterial({ map: ivoryTex, roughness: 0.62, metalness: 0.06 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2be68, roughness: 0.24, metalness: 0.86 });
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.55, metalness: 0.02 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xffdf7a,
      emissive: 0xff9d2e,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });

    // Main upper altar slab (top surface at y = 0)
    addBox(group, THREE, stoneMat, 1.24, 0.12, 1.20, 0, -0.06, 0);
    // Gold edge trim brackets on altar corners
    addBox(group, THREE, goldMat, 1.28, 0.03, 0.06, 0, -0.02, 0.59);
    addBox(group, THREE, goldMat, 1.28, 0.03, 0.06, 0, -0.02, -0.59);
    // Lower wider stepped gothic plinth
    addBox(group, THREE, stoneMat, 1.48, 0.13, 1.44, 0, -0.185, 0.02);
    // Jagged broken stone relic underside
    addBox(group, THREE, darkStoneMat, 1.18, 0.08, 1.10, -0.05, -0.29, -0.02);
    addBox(group, THREE, darkStoneMat, 0.72, 0.07, 0.76, 0.14, -0.34, 0.06);
    addBox(group, THREE, darkStoneMat, 0.44, 0.06, 0.42, -0.32, -0.33, -0.18);

    // Draped crimson & gold carpet runner across top + cascading down front steps
    addBox(group, THREE, runnerMat, 0.54, 0.016, 1.23, 0, 0.008, 0.01);
    addBox(group, THREE, runnerMat, 0.54, 0.13, 0.02, 0, -0.058, 0.62);
    addBox(group, THREE, runnerMat, 0.54, 0.018, 0.14, 0, -0.115, 0.68);
    addBox(group, THREE, runnerMat, 0.54, 0.14, 0.02, 0, -0.18, 0.745);

    // Tall shattered ivory gothic pillar (back-left)
    const p1x = -0.49, p1z = -0.44;
    addBox(group, THREE, darkStoneMat, 0.28, 0.07, 0.28, p1x, 0.035, p1z);
    addBox(group, THREE, goldMat, 0.24, 0.03, 0.24, p1x, 0.085, p1z);
    addBox(group, THREE, ivoryMat, 0.20, 0.68, 0.20, p1x, 0.44, p1z);
    // Jagged broken crown chunks on top of tall pillar
    addBox(group, THREE, ivoryMat, 0.11, 0.16, 0.18, p1x - 0.04, 0.84, p1z - 0.01);
    addBox(group, THREE, ivoryMat, 0.09, 0.09, 0.11, p1x + 0.05, 0.81, p1z - 0.04);
    addBox(group, THREE, goldMat, 0.22, 0.026, 0.22, p1x, 0.58, p1z);

    // Shorter broken ivory pillar stump (back-right)
    const p2x = 0.50, p2z = -0.42;
    addBox(group, THREE, darkStoneMat, 0.26, 0.07, 0.26, p2x, 0.035, p2z);
    addBox(group, THREE, goldMat, 0.22, 0.028, 0.22, p2x, 0.084, p2z);
    addBox(group, THREE, ivoryMat, 0.19, 0.30, 0.19, p2x, 0.25, p2z);
    addBox(group, THREE, ivoryMat, 0.10, 0.08, 0.12, p2x + 0.04, 0.43, p2z - 0.03);

    // Voxel candles with glowing amber flames (2 on short pillar, 1 on front-left step)
    const addCandle = (cx, cy, cz, ch) => {
      addBox(group, THREE, waxMat, 0.055, ch, 0.055, cx, cy + ch / 2, cz);
      addBox(group, THREE, flameMat, 0.032, 0.055, 0.032, cx, cy + ch + 0.035, cz);
    };
    addCandle(p2x - 0.03, 0.40, p2z + 0.03, 0.13);
    addCandle(p2x + 0.04, 0.47, p2z - 0.03, 0.09);
    addCandle(-0.52, 0.0, 0.46, 0.15);
    addCandle(-0.44, 0.0, 0.51, 0.09);

    // Fallen ivory rubble chunks near pillar base
    addBox(group, THREE, ivoryMat, 0.10, 0.07, 0.09, -0.34, 0.035, -0.52, 0, 0.4, 0.15);
    addBox(group, THREE, ivoryMat, 0.08, 0.05, 0.07, 0.36, 0.025, -0.48, 0.1, -0.5, 0);

    // Warm candlelight glow + ragged Xerox halftone skirt around lower plinth
    const candleGlow = new THREE.PointLight(0xffb44c, 0.9, 2.6);
    candleGlow.position.set(0.35, 0.65, -0.25);
    group.add(candleGlow);
    addRaggedSkirt(group, THREE, 1.50, 1.46, -0.22, '#6b1328');
  } else {
    // VITILIGO: Ripped-out Urban Asphalt Curb & Hazard Street Chunk — raw concrete sidewalk,
    // safety-orange/black diagonal hazard plate, voxel traffic cone, exposed rebar & street stencil.
    const asphaltTex = makePixelTex(THREE, 32, 32, (ctx, w, h) => {
      ctx.fillStyle = '#1d1f23';
      ctx.fillRect(0, 0, w, h);
      // Gritty asphalt noise
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = ((x * 53 + y * 29) ^ (x * 11 - y * 7)) & 7;
          if (n === 0) { ctx.fillStyle = '#292c32'; ctx.fillRect(x, y, 1, 1); }
          else if (n === 6) { ctx.fillStyle = '#141619'; ctx.fillRect(x, y, 1, 1); }
        }
      }
      // Diagonal asphalt crack
      ctx.fillStyle = '#0e0f12';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(4 + i, 18 + Math.floor(i * 0.4), 1, 1);
      }
      // Bold painted street stencil (safety orange bar + red X corner tag)
      ctx.fillStyle = '#ff5a16';
      ctx.fillRect(2, 25, 13, 3);
      ctx.fillStyle = '#c40016';
      ctx.fillRect(24, 24, 2, 2);
      ctx.fillRect(28, 24, 2, 2);
      ctx.fillRect(26, 26, 2, 2);
      ctx.fillRect(24, 28, 2, 2);
      ctx.fillRect(28, 28, 2, 2);
    });

    const hazardTex = makePixelTex(THREE, 32, 8, (ctx, w, h) => {
      ctx.fillStyle = '#141518';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff5a16';
      for (let x = -h; x < w; x += 8) {
        for (let y = 0; y < h; y++) {
          ctx.fillRect(x + y, y, 4, 1);
        }
      }
    });

    const concreteTex = makePixelTex(THREE, 16, 16, (ctx, w, h) => {
      ctx.fillStyle = '#4e5259';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = ((x * 19 + y * 31) ^ (x + y)) & 7;
          if (n === 0) { ctx.fillStyle = '#60656e'; ctx.fillRect(x, y, 1, 1); }
          else if (n === 5) { ctx.fillStyle = '#3b3e45'; ctx.fillRect(x, y, 1, 1); }
        }
      }
      ctx.fillStyle = '#32353b';
      ctx.fillRect(0, 7, w, 1);
    });

    const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9, metalness: 0.06 });
    const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.85, metalness: 0.08 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.45, metalness: 0.35 });
    const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.95, metalness: 0.05 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x383d45, roughness: 0.36, metalness: 0.82 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x6e3a24, roughness: 0.78, metalness: 0.45 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff5a16, roughness: 0.4, metalness: 0.1 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.35, metalness: 0.1 });
    const redTagMat = new THREE.MeshStandardMaterial({
      color: 0xd91424,
      emissive: 0x9c0a16,
      emissiveIntensity: 0.6,
      roughness: 0.4,
    });

    // Main chunky ripped asphalt slab (top at y = 0)
    addBox(group, THREE, asphaltMat, 1.32, 0.16, 1.24, 0, -0.08, 0.04);
    // Raised raw concrete sidewalk curb along back edge
    addBox(group, THREE, concreteMat, 1.28, 0.13, 0.34, -0.02, 0.065, -0.44);
    // Chipped concrete step notch on left edge
    addBox(group, THREE, concreteMat, 0.34, 0.16, 0.82, -0.58, -0.06, 0.06);
    // Bold diagonal orange/black hazard-stripe steel curb plate bolted to front face
    addBox(group, THREE, hazardMat, 1.02, 0.11, 0.05, 0.08, -0.07, 0.675);
    // Corner steel bolts on hazard plate
    addBox(group, THREE, steelMat, 0.04, 0.04, 0.07, -0.38, -0.07, 0.68);
    addBox(group, THREE, steelMat, 0.04, 0.04, 0.07, 0.54, -0.07, 0.68);

    // Jagged ripped-out concrete/earth voxel chunks underneath
    addBox(group, THREE, darkRockMat, 1.10, 0.11, 1.02, -0.06, -0.21, 0.0);
    addBox(group, THREE, darkRockMat, 0.68, 0.10, 0.72, 0.18, -0.28, -0.06);
    addBox(group, THREE, darkRockMat, 0.46, 0.09, 0.48, -0.34, -0.27, 0.14);
    // Exposed rusted steel rebar poking out from the broken underside
    addBox(group, THREE, rustMat, 0.34, 0.025, 0.025, 0.74, -0.14, 0.22, 0, 0.18, -0.12);
    addBox(group, THREE, rustMat, 0.28, 0.025, 0.025, 0.70, -0.19, 0.08, 0, -0.1, 0.08);
    addBox(group, THREE, rustMat, 0.26, 0.025, 0.025, -0.78, -0.16, -0.22, 0, 0.15, 0.14);

    // Blocky Minecraft-style traffic cone on back-left sidewalk curb
    const cx = -0.48, cz = -0.42, cy = 0.13;
    const cone = new THREE.Group();
    cone.position.set(cx, cy, cz);
    cone.rotation.set(0.05, 0.35, -0.04);
    addBox(cone, THREE, orangeMat, 0.24, 0.04, 0.24, 0, 0.02, 0);
    addBox(cone, THREE, orangeMat, 0.16, 0.11, 0.16, 0, 0.095, 0);
    addBox(cone, THREE, whiteMat, 0.125, 0.08, 0.125, 0, 0.19, 0);
    addBox(cone, THREE, orangeMat, 0.085, 0.10, 0.085, 0, 0.28, 0);
    group.add(cone);

    // Steel corner barricade post + angled street caution sign on back-right curb
    const bx = 0.50, bz = -0.43;
    addBox(group, THREE, steelMat, 0.06, 0.74, 0.06, bx, 0.13 + 0.37, bz, 0, 0, -0.05);
    addBox(group, THREE, hazardMat, 0.36, 0.12, 0.035, bx - 0.06, 0.74, bz + 0.04, 0, -0.22, -0.06);
    addBox(group, THREE, redTagMat, 0.10, 0.12, 0.04, bx - 0.18, 0.74, bz + 0.045, 0, -0.22, -0.06);

    // Scattered concrete debris voxels + ragged Xerox halftone skirt around asphalt slab
    addBox(group, THREE, concreteMat, 0.10, 0.06, 0.09, 0.54, 0.03, 0.42, 0, 0.5, 0);
    addBox(group, THREE, darkRockMat, 0.07, 0.05, 0.07, -0.50, 0.025, 0.48, 0.15, -0.3, 0);
    addRaggedSkirt(group, THREE, 1.34, 1.26, -0.13, '#ff5a16');
  }

  return group;
}

// Soft grounded contact shadow plane underneath the pedestal
function buildGroundShadow(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(0,0,0,0.34)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.18)');
  g.addColorStop(0.78, 'rgba(0,0,0,0.05)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.55), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.37;
  return plane;
}

function addSkinLights(THREE, scene, pedestal) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8c8c4, 1.15));

  const key = new THREE.DirectionalLight(0xffffff, 1.55);
  key.position.set(2.4, 3.8, 3.4);
  scene.add(key);

  const rimColor = pedestal === 'royal' ? 0xe8c06a : 0xff5a16;
  const rim = new THREE.DirectionalLight(rimColor, 1.0);
  rim.position.set(-2.2, 2.0, -2.6);
  scene.add(rim);
}

async function mountSkinScene(container, { isLightbox = false } = {}) {
  if (!container) return;
  if (!isLightbox && container.dataset.skinMounted) return;
  if (!isLightbox) container.dataset.skinMounted = '1';

  const skinId = container.dataset.skin || 'vitiligo';
  const pedestal = container.dataset.pedestal || (skinId === 'ivory-vow' ? 'royal' : 'industrial');

  let deps;
  try {
    deps = await loadThreeDeps();
  } catch {
    if (!isLightbox) delete container.dataset.skinMounted;
    return;
  }
  if (!container.isConnected) return;

  const { THREE, OrbitControls } = deps;
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.className = isLightbox ? 'vit3d-lb-canvas' : 'skin3d-canvas';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const w = container.clientWidth || (isLightbox ? 720 : 320);
  const h = container.clientHeight || (isLightbox ? 560 : 380);

  const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
  camera.position.set(0, 1.25, isLightbox ? 5.1 : 5.65);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: isLightbox ? 'high-performance' : 'low-power',
    });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLightbox ? 2 : 1.5));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  addSkinLights(THREE, scene, pedestal);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.82, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = isLightbox;
  controls.minDistance = 2.2;
  controls.maxDistance = 7.0;
  // Lock vertical angle to the exact default polar angle (horizontal 360° orbit only)
  const dy = camera.position.y - controls.target.y;
  const dz = camera.position.z - controls.target.z;
  const lockedPolar = Math.acos(dy / Math.hypot(dy, dz));
  controls.minPolarAngle = lockedPolar;
  controls.maxPolarAngle = lockedPolar;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 2.4;

  // Prevent desk drag from hijacking manual 3D rotation
  const stopDeskDrag = (e) => {
    e.stopPropagation();
  };
  canvas.addEventListener('pointerdown', stopDeskDrag);

  let hovered = false;
  let focused = false;
  let visible = true;
  let rafId = 0;
  let disposed = false;

  const hoverTarget = container;

  function syncAutoRotate() {
    controls.autoRotate = !(hovered || focused);
  }

  const onEnter = () => {
    hovered = true;
    syncAutoRotate();
  };
  const onLeave = () => {
    hovered = false;
    syncAutoRotate();
  };
  const onFocusIn = () => {
    focused = true;
    syncAutoRotate();
  };
  const onFocusOut = (e) => {
    if (!hoverTarget.contains(e.relatedTarget)) {
      focused = false;
      syncAutoRotate();
    }
  };

  hoverTarget.addEventListener('pointerenter', onEnter, { passive: true });
  hoverTarget.addEventListener('pointerleave', onLeave, { passive: true });
  hoverTarget.addEventListener('focusin', onFocusIn);
  hoverTarget.addEventListener('focusout', onFocusOut);

  const io = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible && !rafId && !disposed) {
      rafId = requestAnimationFrame(loop);
    }
  }, { threshold: 0.02 });
  io.observe(container);

  const ro = new ResizeObserver(() => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    const nw = container.clientWidth || w;
    const nh = container.clientHeight || h;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
    renderer.render(scene, camera);
  });
  ro.observe(container);

  function cleanup() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    io.disconnect();
    ro.disconnect();
    canvas.removeEventListener('pointerdown', stopDeskDrag);
    hoverTarget.removeEventListener('pointerenter', onEnter);
    hoverTarget.removeEventListener('pointerleave', onLeave);
    hoverTarget.removeEventListener('focusin', onFocusIn);
    hoverTarget.removeEventListener('focusout', onFocusOut);
    controls.dispose();
    renderer.dispose();
  }

  let pedestalGroup = null;
  let steppedAzimuth = 0;
  let lastStepTime = 0;
  const PEDESTAL_STEP_MS = 1000 / 12; // 12 FPS stop-motion stylization for pedestal only

  function loop(now = performance.now()) {
    rafId = 0;
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (document.hidden || !visible) return;
    controls.update();

    // Skin rotates smoothly at 60 FPS with camera; pedestal steps at 12 FPS
    if (pedestalGroup) {
      const az = controls.getAzimuthalAngle();
      if (!lastStepTime || now - lastStepTime >= PEDESTAL_STEP_MS) {
        steppedAzimuth = az;
        lastStepTime = now;
      }
      pedestalGroup.rotation.y = az - steppedAzimuth;
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  }

  try {
    const texture = await loadSkinTexture(THREE, `assets/skins/${skinId}.png`);
    if (disposed || !container.isConnected) {
      cleanup();
      return;
    }
    const stage = new THREE.Group();
    stage.add(buildGroundShadow(THREE));
    pedestalGroup = buildPedestal(THREE, pedestal);
    stage.add(pedestalGroup);
    stage.add(buildMinecraftSkin(THREE, texture, skinId));
    scene.add(stage);
    steppedAzimuth = controls.getAzimuthalAngle();
    lastStepTime = performance.now();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  } catch {
    cleanup();
  }
}

window.mountSkins3D = function mountSkins3D(root = document) {
  root.querySelectorAll('.skin-3d').forEach((el) => {
    mountSkinScene(el, { isLightbox: false });
  });
};

window.mountSkinLightbox = function mountSkinLightbox(container, skinId, pedestal) {
  if (!container) return;
  container.dataset.skin = skinId;
  container.dataset.pedestal = pedestal;
  mountSkinScene(container, { isLightbox: true });
};

window.mountSkins3D(document);

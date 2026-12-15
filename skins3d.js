// ============================================================
// MINECRAFT SKINS 3D VIEWER (Three.js + OrbitControls)
// - Exact 64x64 1.8+ slim (Alex) inner + outer layers (60 FPS)
// - Bespoke 6-frame 2D hand-drawn amorphous halftone plaques
//   underneath each skin (6 FPS frame-by-frame boil + rotation)
// - Horizontal-only 360° orbit; pauses auto-spin on hover/focus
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

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 24 * px, 0);
  const headBase = createSkinPart(THREE, baseMat, 8, 8, 8, 0, 0, 0);
  headBase.position.set(0, 4 * px, 0);
  const headOuter = createSkinPart(THREE, outerMat, 8, 8, 8, 32, 0, 0.45);
  headOuter.position.set(0, 4 * px, 0);
  headGroup.add(headBase, headOuter);
  root.add(headGroup);

  // Torso
  const torsoBase = createSkinPart(THREE, baseMat, 8, 12, 4, 16, 16, 0);
  torsoBase.position.set(0, 18 * px, 0);
  const torsoOuter = createSkinPart(THREE, outerMat, 8, 12, 4, 16, 32, 0.28);
  torsoOuter.position.set(0, 18 * px, 0);
  root.add(torsoBase, torsoOuter);

  // Right Arm (3px slim)
  const rArmGroup = new THREE.Group();
  rArmGroup.position.set(-5.5 * px, 23 * px, 0);
  const rArmBase = createSkinPart(THREE, baseMat, 3, 12, 4, 40, 16, 0);
  rArmBase.position.set(0, -5 * px, 0);
  const rArmOuter = createSkinPart(THREE, outerMat, 3, 12, 4, 40, 32, 0.25);
  rArmOuter.position.set(0, -5 * px, 0);
  rArmGroup.add(rArmBase, rArmOuter);
  root.add(rArmGroup);

  // Left Arm (3px slim)
  const lArmGroup = new THREE.Group();
  lArmGroup.position.set(5.5 * px, 23 * px, 0);
  const lArmBase = createSkinPart(THREE, baseMat, 3, 12, 4, 32, 48, 0);
  lArmBase.position.set(0, -5 * px, 0);
  const lArmOuter = createSkinPart(THREE, outerMat, 3, 12, 4, 48, 48, 0.25);
  lArmOuter.position.set(0, -5 * px, 0);
  lArmGroup.add(lArmBase, lArmOuter);
  root.add(lArmGroup);

  // Right Leg
  const rLegGroup = new THREE.Group();
  rLegGroup.position.set(-2 * px, 12 * px, 0);
  const rLegBase = createSkinPart(THREE, baseMat, 4, 12, 4, 0, 16, 0);
  rLegBase.position.set(0, -6 * px, 0);
  const rLegOuter = createSkinPart(THREE, outerMat, 4, 12, 4, 0, 32, 0.25);
  rLegOuter.position.set(0, -6 * px, 0);
  rLegGroup.add(rLegBase, rLegOuter);
  root.add(rLegGroup);

  // Left Leg
  const lLegGroup = new THREE.Group();
  lLegGroup.position.set(2 * px, 12 * px, 0);
  const lLegBase = createSkinPart(THREE, baseMat, 4, 12, 4, 16, 48, 0);
  lLegBase.position.set(0, -6 * px, 0);
  const lLegOuter = createSkinPart(THREE, outerMat, 4, 12, 4, 0, 48, 0.25);
  lLegOuter.position.set(0, -6 * px, 0);
  lLegGroup.add(lLegBase, lLegOuter);
  root.add(lLegGroup);

  // Natural relaxed showcase stance
  if (poseVariant === 'ivory-vow') {
    headGroup.rotation.set(0.02, -0.08, 0.02);
    rArmGroup.rotation.set(0.04, 0, -0.08);
    lArmGroup.rotation.set(-0.06, 0, 0.08);
    rLegGroup.rotation.set(-0.03, 0, -0.015);
    lLegGroup.rotation.set(0.04, 0, 0.015);
  } else if (poseVariant === 'y2k-cargo') {
    headGroup.rotation.set(-0.02, 0.1, 0.03);
    rArmGroup.rotation.set(-0.05, 0, -0.1);
    lArmGroup.rotation.set(0.08, 0, 0.09);
    rLegGroup.rotation.set(-0.04, 0, -0.02);
    lLegGroup.rotation.set(0.05, 0, 0.02);
  } else if (poseVariant === 'hadashi') {
    headGroup.rotation.set(0.03, -0.09, -0.02);
    rArmGroup.rotation.set(0.06, 0, -0.09);
    lArmGroup.rotation.set(-0.07, 0, 0.08);
    rLegGroup.rotation.set(0.05, 0, -0.02);
    lLegGroup.rotation.set(-0.04, 0, 0.02);
  } else {
    headGroup.rotation.set(0.01, 0.07, -0.01);
    rArmGroup.rotation.set(-0.06, 0, -0.07);
    lArmGroup.rotation.set(0.07, 0, 0.07);
    rLegGroup.rotation.set(0.04, 0, -0.015);
    lLegGroup.rotation.set(-0.04, 0, 0.015);
  }

  return root;
}

// ============================================================
// 6-FRAME 2D HAND-DRAWN AMORPHOUS HALFTONE PLAQUE GENERATOR
// ============================================================

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function traceAmorphousBlob(ctx, cx, cy, baseR, pts, rand, jagged = false, phase = 0) {
  const coords = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const harmonic =
      Math.sin(a * 3 + phase) * 0.14 +
      Math.cos(a * 5 - phase * 1.3) * 0.09 +
      Math.sin(a * 7 + phase * 0.7) * (jagged ? 0.08 : 0.04);
    const boil = (rand() - 0.5) * (jagged ? 0.16 : 0.09);
    const r = baseR * (1 + harmonic + boil);
    coords.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  ctx.beginPath();
  if (jagged) {
    ctx.moveTo(coords[0][0], coords[0][1]);
    for (let i = 1; i < coords.length; i++) ctx.lineTo(coords[i][0], coords[i][1]);
  } else {
    for (let i = 0; i < coords.length; i++) {
      const p0 = coords[i];
      const p1 = coords[(i + 1) % coords.length];
      const mx = (p0[0] + p1[0]) / 2;
      const my = (p0[1] + p1[1]) / 2;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.quadraticCurveTo(p0[0], p0[1], mx, my);
    }
    const p0 = coords[0];
    const p1 = coords[1];
    ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  }
  ctx.closePath();
}

function drawHalftoneDots(ctx, size, step, color, offsetX, offsetY, radialFade = true) {
  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = color;
  for (let y = step / 2; y < size; y += step) {
    const rowShift = ((Math.floor(y / step) % 2) * step) / 2;
    for (let x = step / 2; x < size; x += step) {
      const px = x + rowShift + offsetX;
      const py = y + offsetY;
      const dist = Math.hypot(px - cx, py - cy) / (size * 0.44);
      const radius = radialFade
        ? Math.max(0.8, (1.15 - dist * 0.75) * (step * 0.28))
        : step * 0.24;
      if (radius > 0.6) {
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawFourPointStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function build2DPlaqueFrames(THREE, kind) {
  const FRAME_COUNT = 6;
  const SIZE = 256;
  const frames = [];

  for (let f = 0; f < FRAME_COUNT; f++) {
    const c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext('2d');
    const seedBase = kind === 'royal' ? 7711 : kind === 'y2k' ? 5197 : kind === 'hadashi' ? 9137 : 3317;
    const rand = seededRand(seedBase + f * 997);
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const phase = f * 0.14; // slight boil per frame

    if (kind === 'royal') {
      // IVORY VOW: Amorphous gothic wax-seal / ink-wash plaque with gold filigree & 6-frame line boil
      const jx = (rand() - 0.5) * 4;
      const jy = (rand() - 0.5) * 4;

      // Misregistered antique gold backing blob
      ctx.save();
      traceAmorphousBlob(ctx, cx + 6 + jx, cy + 5 + jy, 90, 26, rand, false, phase + 0.5);
      ctx.fillStyle = '#d9b562';
      ctx.fill();
      ctx.restore();

      // Main deep burgundy-obsidian amorphous plaque
      ctx.save();
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 86, 26, rand, false, phase);
      ctx.fillStyle = '#240b14';
      ctx.fill();
      ctx.clip();

      // Inner crimson ink-wash pool
      traceAmorphousBlob(ctx, cx - 3, cy - 2, 66, 20, rand, false, phase + 1.2);
      ctx.fillStyle = '#5e1326';
      ctx.fill();

      // Halftone dot shading (shifts slightly each frame)
      drawHalftoneDots(ctx, SIZE, 11, 'rgba(229, 194, 107, 0.34)', (f % 3) * 1.5, ((f + 1) % 3) * 1.5, true);
      drawHalftoneDots(ctx, SIZE, 14, 'rgba(12, 4, 8, 0.42)', -(f % 2) * 2, (f % 3) * 1.2, false);
      ctx.restore();

      // Double-pass hand-sketched boiling contour (black ink + antique gold)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 86, 26, rand, false, phase);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#11060a';
      ctx.stroke();

      traceAmorphousBlob(ctx, cx + (rand() - 0.5) * 3, cy + (rand() - 0.5) * 3, 76, 24, rand, false, phase + 0.2);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#e8c775';
      ctx.setLineDash([14, 6, 4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Boiling 4-point gothic sparkles & ink flecks around perimeter
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + f * 0.12 + rand() * 0.25;
        const rr = 96 + rand() * 18;
        const sx = cx + Math.cos(a) * rr;
        const sy = cy + Math.sin(a) * rr;
        drawFourPointStar(ctx, sx, sy, 5 + rand() * 5, i % 2 === 0 ? '#e5c26b' : '#6e162c');
      }
      for (let i = 0; i < 10; i++) {
        const a = rand() * Math.PI * 2;
        const rr = 88 + rand() * 24;
        ctx.fillStyle = i % 3 === 0 ? '#e5c26b' : '#1a080f';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.8 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'y2k') {
      // Y2K LEATHER CARGO: Liquid-chrome & cyber-pink risograph zine plaque with orbital ring,
      // cargo stitch tracks, chrome rivets & 6-frame hand-drawn boil
      const jx = (rand() - 0.5) * 4.5;
      const jy = (rand() - 0.5) * 4.5;

      // Misregistered Y2K cyber-pink risograph backing blob
      ctx.save();
      traceAmorphousBlob(ctx, cx - 7 + jx, cy + 6 + jy, 89, 24, rand, false, phase + 0.7);
      ctx.fillStyle = '#f279b0';
      ctx.fill();
      ctx.restore();

      // Secondary offset chrome-silver lip
      ctx.save();
      traceAmorphousBlob(ctx, cx + 6 + jx * 0.7, cy - 5 + jy * 0.7, 86, 24, rand, false, phase + 1.1);
      ctx.fillStyle = '#cfd7e6';
      ctx.fill();
      ctx.restore();

      // Main deep midnight denim-slate amorphous plaque
      ctx.save();
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 84, 24, rand, false, phase);
      ctx.fillStyle = '#1b202e';
      ctx.fill();
      ctx.clip();

      // Inner washed graphite-indigo pool
      traceAmorphousBlob(ctx, cx + 4, cy - 3, 62, 20, rand, false, phase + 1.6);
      ctx.fillStyle = '#2d3548';
      ctx.fill();

      // Fine Y2K risograph halftone dots (liquid chrome & tinted pink)
      drawHalftoneDots(ctx, SIZE, 10, 'rgba(220, 228, 245, 0.30)', (f % 3) * 1.6, ((f + 1) % 3) * 1.4, true);
      drawHalftoneDots(ctx, SIZE, 14, 'rgba(242, 121, 176, 0.40)', -(f % 2) * 2.2, (f % 3) * 1.5, true);

      // Parallel cargo-stitch dashed seam tracks across lower-left quadrant
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 232, 246, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 5]);
      for (let k = 0; k < 2; k++) {
        const off = k * 11 + (rand() - 0.5) * 2;
        ctx.beginPath();
        ctx.moveTo(cx - 86, cy + 16 + off);
        ctx.lineTo(cx - 8 + off, cy + 88);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      ctx.restore();

      // Double-pass hand-sketched boiling contour (deep ink + liquid chrome inner rim)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 84, 24, rand, false, phase);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0b0e17';
      ctx.stroke();

      traceAmorphousBlob(ctx, cx + (rand() - 0.5) * 3, cy + (rand() - 0.5) * 3, 75, 24, rand, false, phase + 0.18);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#dce3f0';
      ctx.stroke();

      // Swooping Y2K orbital chrome ring slicing diagonally across the plaque perimeter
      ctx.save();
      ctx.translate(cx + jx * 0.4, cy + jy * 0.4);
      ctx.rotate(-0.48 + (rand() - 0.5) * 0.04);
      ctx.beginPath();
      ctx.ellipse(0, 0, 108 + (rand() - 0.5) * 3, 44 + (rand() - 0.5) * 3, 0, 0, Math.PI * 2);
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = '#0b0e17';
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#e5ebf7';
      ctx.stroke();
      ctx.restore();

      // Boiling Y2K 4-point chrome & rose-pink cyber-stars around perimeter
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.35 + f * 0.1 + rand() * 0.2;
        const rr = 96 + rand() * 17;
        const sx = cx + Math.cos(a) * rr;
        const sy = cy + Math.sin(a) * rr;
        const starR = i % 2 === 0 ? 7 + rand() * 4.5 : 5 + rand() * 3.5;
        drawFourPointStar(ctx, sx + 1.5, sy + 1.5, starR, '#0b0e17');
        drawFourPointStar(ctx, sx, sy, starR, i % 2 === 0 ? '#e5ebf7' : '#f279b0');
      }

      // Hollow chrome grommet rivets (leather jacket / cargo hardware motif) & ink flecks
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.8 + rand() * 0.3;
        const rr = 92 + rand() * 16;
        const rx = cx + Math.cos(a) * rr;
        const ry = cy + Math.sin(a) * rr;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2 + rand() * 1.4, 0, Math.PI * 2);
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = i % 2 === 0 ? '#0b0e17' : '#f279b0';
        ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const a = rand() * Math.PI * 2;
        const rr = 88 + rand() * 24;
        ctx.fillStyle = i % 3 === 0 ? '#f279b0' : i % 3 === 1 ? '#dce3f0' : '#121622';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.8 + rand() * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'hadashi') {
      // HADASHI: Deep forest-obsidian & alien sage-green risograph plaque with thorny bramble halo & 6-frame boil
      const jx = (rand() - 0.5) * 4.5;
      const jy = (rand() - 0.5) * 4.5;

      // Misregistered alien sage-green risograph backing blob
      ctx.save();
      traceAmorphousBlob(ctx, cx - 7 + jx, cy + 6 + jy, 88, 22, rand, true, phase + 0.6);
      ctx.fillStyle = '#6da65f';
      ctx.fill();
      ctx.restore();

      // Secondary offset muted scarf-taupe lip
      ctx.save();
      traceAmorphousBlob(ctx, cx + 6 + jx * 0.7, cy - 5 + jy * 0.7, 85, 22, rand, true, phase + 1.2);
      ctx.fillStyle = '#524b4d';
      ctx.fill();
      ctx.restore();

      // Main deep obsidian-moss amorphous plaque
      ctx.save();
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 83, 22, rand, true, phase);
      ctx.fillStyle = '#141b15';
      ctx.fill();
      ctx.clip();

      // Inner dark forest-green pool
      traceAmorphousBlob(ctx, cx + 3, cy - 2, 61, 18, rand, false, phase + 1.5);
      ctx.fillStyle = '#243a25';
      ctx.fill();

      // Forest & sage risograph halftone dots
      drawHalftoneDots(ctx, SIZE, 11, 'rgba(130, 192, 112, 0.34)', (f % 3) * 1.5, ((f + 1) % 3) * 1.4, true);
      drawHalftoneDots(ctx, SIZE, 15, 'rgba(200, 215, 195, 0.22)', -(f % 2) * 2.0, (f % 3) * 1.6, true);
      ctx.restore();

      // Double-pass hand-sketched boiling contour (deep obsidian ink + sage inner rim)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 83, 22, rand, true, phase);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090d0a';
      ctx.stroke();

      traceAmorphousBlob(ctx, cx + (rand() - 0.5) * 3, cy + (rand() - 0.5) * 3, 74, 20, rand, false, phase + 0.22);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#7bb86c';
      ctx.stroke();

      // Tangled thorny bramble ring around the perimeter (matching Hadashi showboard wreath)
      ctx.save();
      ctx.strokeStyle = '#6da65f';
      ctx.lineWidth = 2.1;
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        const segs = 36;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const wave = Math.sin(a * 9 + strand * 2.1 + phase) * 4.5 + (rand() - 0.5) * 1.8;
          const rr = 93 + strand * 4 + wave;
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // Sharp bramble thorns along the ring
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.2 + rand() * 0.18;
        const rr = 95 + rand() * 5;
        const bx = cx + Math.cos(a) * rr;
        const by = cy + Math.sin(a) * rr;
        const tipA = a + (i % 2 === 0 ? 0.45 : -0.45);
        const len = 7 + rand() * 4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(tipA) * len, by + Math.sin(tipA) * len);
        ctx.strokeStyle = i % 2 === 0 ? '#9ed48a' : '#090d0a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      // Boiling 4-point alien stars & ink flecks
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.5 + f * 0.1 + rand() * 0.2;
        const rr = 101 + rand() * 14;
        const sx = cx + Math.cos(a) * rr;
        const sy = cy + Math.sin(a) * rr;
        const starR = 5.5 + rand() * 4;
        drawFourPointStar(ctx, sx + 1.4, sy + 1.4, starR, '#090d0a');
        drawFourPointStar(ctx, sx, sy, starR, i % 2 === 0 ? '#9ed48a' : '#c8d3c4');
      }
      for (let i = 0; i < 9; i++) {
        const a = rand() * Math.PI * 2;
        const rr = 88 + rand() * 24;
        ctx.fillStyle = i % 3 === 0 ? '#7bb86c' : i % 3 === 1 ? '#524b4d' : '#090d0a';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.8 + rand() * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // VITILIGO: Jagged Xerox ink-splatter & orange risograph amorphous plaque with 6-frame boil
      const jx = (rand() - 0.5) * 5;
      const jy = (rand() - 0.5) * 5;

      // Misregistered safety-orange risograph shadow blob
      ctx.save();
      traceAmorphousBlob(ctx, cx + 8 + jx, cy + 6 + jy, 88, 22, rand, true, phase + 0.4);
      ctx.fillStyle = '#ff5a16';
      ctx.fill();
      ctx.restore();

      // Main ragged black Xerox ink blotch
      ctx.save();
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 84, 22, rand, true, phase);
      ctx.fillStyle = '#151619';
      ctx.fill();
      ctx.clip();

      // Coarse Xerox halftone dots (white & orange)
      drawHalftoneDots(ctx, SIZE, 10, 'rgba(245, 245, 240, 0.24)', (f % 3) * 2, ((f + 1) % 2) * 2, true);
      drawHalftoneDots(ctx, SIZE, 14, 'rgba(255, 90, 22, 0.45)', -(f % 3) * 1.8, (f % 3) * 1.5, true);

      // Bold diagonal street hazard slash stripes across one corner of the blob
      ctx.strokeStyle = '#ff5a16';
      ctx.lineWidth = 7;
      for (let k = -2; k <= 2; k++) {
        const off = k * 16 + (rand() - 0.5) * 3;
        ctx.beginPath();
        ctx.moveTo(cx + 24 + off, cy - 80);
        ctx.lineTo(cx + 88 + off, cy - 16);
        ctx.stroke();
      }
      ctx.restore();

      // Boiling ragged double-ink outline
      ctx.lineJoin = 'miter';
      traceAmorphousBlob(ctx, cx + jx * 0.5, cy + jy * 0.5, 84, 22, rand, true, phase);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#09090b';
      ctx.stroke();

      traceAmorphousBlob(ctx, cx + (rand() - 0.5) * 5, cy + (rand() - 0.5) * 5, 91, 20, rand, true, phase + 0.15);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#151619';
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Boiling graffiti X-tags & flying spray ink splatters around outer edge
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4 + f * 0.08;
        const rr = 98 + rand() * 14;
        const tx = cx + Math.cos(a) * rr;
        const ty = cy + Math.sin(a) * rr;
        ctx.strokeStyle = i === 0 ? '#c40016' : '#ff5a16';
        ctx.beginPath();
        ctx.moveTo(tx - 6, ty - 6); ctx.lineTo(tx + 6, ty + 6);
        ctx.moveTo(tx + 6, ty - 6); ctx.lineTo(tx - 6, ty + 6);
        ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const a = rand() * Math.PI * 2;
        const rr = 86 + rand() * 26;
        ctx.fillStyle = i % 3 === 0 ? '#ff5a16' : '#121316';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2 + rand() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    frames.push(tex);
  }

  return frames;
}

function build2DPedestal(THREE, kind) {
  const frames = build2DPlaqueFrames(THREE, kind);
  const group = new THREE.Group();

  // Soft contact shadow directly under the plaque
  const sc = document.createElement('canvas');
  sc.width = 128;
  sc.height = 128;
  const sctx = sc.getContext('2d');
  const g = sctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(0,0,0,0.28)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.12)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 128, 128);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 2.45),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.04;
  group.add(shadowPlane);

  // 2D animated amorphous plaque plane right under the skin's boots
  const plaqueMat = new THREE.MeshBasicMaterial({
    map: frames[0],
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
  });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.28, 2.28), plaqueMat);
  plaque.rotation.x = -Math.PI / 2;
  plaque.position.y = -0.01;
  group.add(plaque);

  let frameIdx = 0;
  return {
    group,
    plaque,
    stepFrame(dir = 1) {
      frameIdx = (frameIdx + (dir >= 0 ? 1 : frames.length - 1)) % frames.length;
      plaqueMat.map = frames[frameIdx];
      plaqueMat.needsUpdate = true;
    },
    dispose() {
      frames.forEach((t) => t.dispose());
      plaqueMat.dispose();
    },
  };
}

function addSkinLights(THREE, scene, pedestal) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8c8c4, 1.15));

  const key = new THREE.DirectionalLight(0xffffff, 1.55);
  key.position.set(2.4, 3.8, 3.4);
  scene.add(key);

  const rimColor = pedestal === 'royal' ? 0xe8c06a : pedestal === 'y2k' ? 0xf284b8 : pedestal === 'hadashi' ? 0x76b368 : 0xff5a16;
  const rim = new THREE.DirectionalLight(rimColor, 0.95);
  rim.position.set(-2.2, 2.0, -2.6);
  scene.add(rim);
}

async function mountSkinScene(container, { isLightbox = false } = {}) {
  if (!container) return;
  if (!isLightbox && container.dataset.skinMounted) return;
  if (!isLightbox) container.dataset.skinMounted = '1';

  const skinId = container.dataset.skin || 'vitiligo';
  const pedestal = container.dataset.pedestal || (skinId === 'ivory-vow' ? 'royal' : skinId === 'y2k-cargo' ? 'y2k' : skinId === 'hadashi' ? 'hadashi' : 'industrial');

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
  camera.position.set(0, 1.38, isLightbox ? 4.9 : 5.45);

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
  controls.target.set(0, 0.88, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = isLightbox;
  controls.minDistance = 2.2;
  controls.maxDistance = 7.0;
  // Lock vertical angle to default polar angle (horizontal 360° orbit only)
  const dy = camera.position.y - controls.target.y;
  const dz = camera.position.z - controls.target.z;
  const lockedPolar = Math.acos(dy / Math.hypot(dy, dz));
  controls.minPolarAngle = lockedPolar;
  controls.maxPolarAngle = lockedPolar;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 2.4;

  const stopDeskDrag = (e) => {
    e.stopPropagation();
  };
  canvas.addEventListener('pointerdown', stopDeskDrag);

  let hovered = false;
  let focused = false;
  let visible = true;
  let rafId = 0;
  let disposed = false;
  let plaqueCtrl = null;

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
    if (plaqueCtrl) plaqueCtrl.dispose();
    controls.dispose();
    renderer.dispose();
  }

  let userDragging = false;
  let manualCoast = false;
  controls.addEventListener('start', () => {
    userDragging = true;
    manualCoast = true;
  });
  controls.addEventListener('end', () => {
    userDragging = false;
  });

  let prevAzimuth = 0;
  let prevTime = 0;
  let spinAccum = 0;
  let steppedLag = 0;
  let lastStepTime = 0;
  let spinEnergy = 0; // 0..1 smoothed reaction to manual spin speed/force

  function wrapDelta(d) {
    if (d > Math.PI) return d - Math.PI * 2;
    if (d < -Math.PI) return d + Math.PI * 2;
    return d;
  }

  function loop(now = performance.now()) {
    rafId = 0;
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (document.hidden || !visible) return;
    const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
    prevTime = now;

    controls.update();

    if (plaqueCtrl) {
      const az = controls.getAzimuthalAngle();
      const dAz = wrapDelta(az - prevAzimuth);
      prevAzimuth = az;

      const absDelta = Math.abs(dAz);
      const isManualSpin = userDragging || (manualCoast && absDelta > 0.0012);
      if (!userDragging && absDelta <= 0.0012) {
        manualCoast = false;
      }

      if (isManualSpin) {
        // Angular speed in rad/s -> normalized energy 0..1
        const speed = absDelta / Math.max(dt, 0.004);
        const targetEnergy = Math.min(1, speed / 7.5);
        spinEnergy += (targetEnergy - spinEnergy) * Math.min(1, dt * 14);

        // Advance 2D frames proportionally to manual rotation distance & direction
        // Higher force/speed lowers the angle threshold so fast flicks rip through frames
        const stepThreshold = 0.22 - spinEnergy * 0.11;
        spinAccum += absDelta;
        if (spinAccum >= stepThreshold) {
          const steps = Math.min(2, Math.floor(spinAccum / stepThreshold));
          spinAccum -= steps * stepThreshold;
          for (let s = 0; s < steps; s++) {
            plaqueCtrl.stepFrame(dAz >= 0 ? 1 : -1);
          }
          // Snap rotational lag on frame tick (stepped 2D cel inertia)
          steppedLag = Math.max(-0.42, Math.min(0.42, -dAz * (3.5 + spinEnergy * 5)));
          lastStepTime = now;
        } else if (now - lastStepTime > 90) {
          steppedLag *= 0.82;
        }
      } else {
        // Idle / auto-rotate: no frame boiling, smoothly settle back to rest
        spinAccum = 0;
        spinEnergy *= Math.max(0, 1 - dt * 7);
        steppedLag *= Math.max(0, 1 - dt * 9);
        if (spinEnergy < 0.005) spinEnergy = 0;
        if (Math.abs(steppedLag) < 0.002) steppedLag = 0;
      }

      // Apply force-reactive squash/stretch scale & rotational whip lag to the 2D plaque
      const baseScale = 1 + spinEnergy * 0.22;
      const stretchX = baseScale * (1 + spinEnergy * 0.08);
      const stretchZ = baseScale * (1 - spinEnergy * 0.05);
      plaqueCtrl.group.scale.set(stretchX, 1, stretchZ);
      plaqueCtrl.group.rotation.y = steppedLag;
      plaqueCtrl.plaque.position.y = -0.01 - spinEnergy * 0.025;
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
    plaqueCtrl = build2DPedestal(THREE, pedestal);
    stage.add(plaqueCtrl.group);
    stage.add(buildMinecraftSkin(THREE, texture, skinId));
    scene.add(stage);
    prevAzimuth = controls.getAzimuthalAngle();
    prevTime = performance.now();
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

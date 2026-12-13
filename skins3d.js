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
      import('https://esm.sh/three@0.170.0'),
      import('https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js'),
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

// Custom pedestals matched to each skin's aesthetic
function buildPedestal(THREE, kind) {
  const group = new THREE.Group();

  if (kind === 'royal') {
    // Ivory Vow: stepped dark-burgundy marble plinth with antique gold trim & crimson velvet top
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0x200c13, roughness: 0.28, metalness: 0.16 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x5d1727, roughness: 0.55, metalness: 0.08 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b568, roughness: 0.22, metalness: 0.88 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x380f1a, roughness: 0.48, metalness: 0.12 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.13, 48), marbleMat);
    base.position.y = -0.21;

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.02, 14, 64), goldMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = -0.145;

    const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.65, 0.10, 48), crimsonMat);
    tier.position.y = -0.09;

    const upperRing = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.016, 12, 64), goldMat);
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = -0.04;

    const inlay = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.03, 48), topMat);
    inlay.position.y = -0.025;

    const innerGold = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.008, 10, 48), goldMat);
    innerGold.rotation.x = Math.PI / 2;
    innerGold.position.y = -0.008;

    group.add(base, lowerRing, tier, upperRing, inlay, innerGold);
  } else {
    // Vitiligo: octagonal dark industrial concrete + gunmetal + ember-orange glow ring + rivets
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.85, metalness: 0.12 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.34, metalness: 0.78 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.62, metalness: 0.25 });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xff6224,
      emissive: 0xe84a0c,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.2,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.14, 8), concreteMat);
    base.position.y = -0.21;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.69, 0.09, 8), metalMat);
    collar.position.y = -0.095;

    const emberRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.018, 12, 48), emberMat);
    emberRing.rotation.x = Math.PI / 2;
    emberRing.position.y = -0.138;

    const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.59, 0.04, 8), slateMat);
    topPlate.position.y = -0.03;

    // Corner rivets on the octagonal concrete rim
    const rivetGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.032, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const rivet = new THREE.Mesh(rivetGeo, metalMat);
      rivet.position.set(Math.cos(a) * 0.72, -0.13, Math.sin(a) * 0.72);
      group.add(rivet);
    }

    group.add(base, collar, emberRing, topPlate);
  }

  return group;
}

function addSkinLights(THREE, scene, pedestal) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));

  const key = new THREE.DirectionalLight(0xffffff, 1.65);
  key.position.set(2.4, 3.8, 3.4);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xf3f3ef, 0.65);
  fill.position.set(-2.5, 0.4, 2.2);
  scene.add(fill);

  const rimColor = pedestal === 'royal' ? 0xe3b868 : 0xff5e1f;
  const rim = new THREE.DirectionalLight(rimColor, 1.05);
  rim.position.set(-2.0, 2.0, -2.6);
  scene.add(rim);

  const under = new THREE.PointLight(rimColor, 0.7, 3.5);
  under.position.set(0, -0.2, 1.1);
  scene.add(under);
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
  camera.position.set(0, 1.15, isLightbox ? 4.8 : 5.35);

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
  controls.minPolarAngle = Math.PI * 0.18;
  controls.maxPolarAngle = Math.PI * 0.62;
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

  function loop() {
    rafId = 0;
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (document.hidden || !visible) return;
    controls.update();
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
    stage.add(buildPedestal(THREE, pedestal));
    stage.add(buildMinecraftSkin(THREE, texture, skinId));
    scene.add(stage);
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

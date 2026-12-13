// ============================================================
// VITILIGO 3D VIEWER (Lazy-loaded Three.js + assets/models/vitiligo.glb)
// 1. Card viewer (.vit-3d): exact Blender 1-to-1 pose, spins on hover, idle 0% GPU
// 2. Lightbox viewer (mountVitiligoLightbox): full interactive 360° OrbitControls
// ============================================================

let threeDepsPromise = null;
const cachedBuffers = new Map();

function loadThreeDeps() {
  if (!threeDepsPromise) {
    threeDepsPromise = Promise.all([
      import('./assets/vendor/three/three.module.min.js'),
      import('./assets/vendor/three/GLTFLoader.js'),
      import('./assets/vendor/three/OrbitControls.js'),
    ]).then(([THREE, { GLTFLoader }, { OrbitControls }]) => ({
      THREE,
      GLTFLoader,
      OrbitControls,
    }));
  }
  return threeDepsPromise;
}

function fetchModelBuffer(modelName = 'vitiligo') {
  if (!cachedBuffers.has(modelName)) {
    const p = fetch(`assets/models/${modelName}.glb`).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    });
    cachedBuffers.set(modelName, p);
  }
  return cachedBuffers.get(modelName);
}

// Parse a fresh static GLTF instance from cached ArrayBuffer.
// Strips SkinnedMesh into plain static Mesh so mobile GPUs don't pay 67-bone skinning cost every frame.
function loadModelInstance(modelName = 'vitiligo') {
  return Promise.all([loadThreeDeps(), fetchModelBuffer(modelName)]).then(
    ([{ THREE, GLTFLoader }, buffer]) => {
      const loader = new GLTFLoader();
      return new Promise((resolve, reject) => {
        loader.parse(
          buffer.slice(0),
          '',
          (gltf) => {
            const root = gltf.scene;
            root.updateMatrixWorld(true);

            // Bake static meshes into a lightweight group without 67-bone SkinnedMesh overhead
            const staticRoot = new THREE.Group();
            const meshes = [];
            root.traverse((obj) => {
              if (obj.isMesh && obj.geometry) meshes.push(obj);
            });
            for (const obj of meshes) {
              const geo = obj.geometry.clone();
              geo.applyMatrix4(obj.matrixWorld);
              const mesh = new THREE.Mesh(geo, obj.material);
              mesh.frustumCulled = false;
              staticRoot.add(mesh);
            }
            const target = meshes.length ? staticRoot : root;

            const box = new THREE.Box3().setFromObject(target);
            const size = new THREE.Vector3();
            box.getSize(size);

            const scale = 2.22 / Math.max(size.y, 0.001);
            target.scale.setScalar(scale);
            target.updateMatrixWorld(true);

            const box2 = new THREE.Box3().setFromObject(target);
            const center2 = new THREE.Vector3();
            const size2 = new THREE.Vector3();
            box2.getCenter(center2);
            box2.getSize(size2);
            target.position.set(-center2.x, -box2.min.y - 1.11, -center2.z);

            const wrap = new THREE.Group();
            wrap.add(target);
            resolve({ THREE, wrap, size: size2 });
          },
          reject
        );
      });
    }
  );
}

function addStudioLights(THREE, scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d8d4, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.45);
  key.position.set(2.0, 3.5, 3.6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xc40016, 0.75);
  rim.position.set(-2.4, 1.6, -2.4);
  scene.add(rim);
}

function computeFitDistance(fovDeg, aspect, size, baseDist) {
  const vFov = (fovDeg * Math.PI) / 180;
  const tanHalfV = Math.tan(vFov / 2);
  const fitH = (size.y * 0.56) / tanHalfV;
  const fitW = (size.x * 0.58) / (tanHalfV * Math.max(aspect, 0.35));
  return Math.max(baseDist, fitH, fitW);
}

// Card viewer: demand-driven rendering — spins on hover, smoothly returns to rest pose, then sleeps
async function mountCard(container) {
  if (!container || container.dataset.v3dMounted) return;
  container.dataset.v3dMounted = '1';

  let deps;
  try {
    deps = await loadThreeDeps();
  } catch {
    delete container.dataset.v3dMounted;
    return;
  }
  if (!container.isConnected) return;

  const { THREE } = deps;
  const canvas = document.createElement('canvas');
  canvas.className = 'vit3d-canvas';
  container.innerHTML = '';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const w = container.clientWidth || 340;
  const h = container.clientHeight || 440;

  const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
  camera.position.set(0, 0.02, 4.35);
  camera.lookAt(0, 0.0, 0);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    container.innerHTML = '<img src="assets/xerox/vitiligo_photo.webp" alt="Vitiligo" style="width:100%;height:100%;object-fit:cover;display:block">';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  addStudioLights(THREE, scene);

  let model = null;
  let hovered = false;
  let rafId = 0;
  let lastT = 0;
  let disposed = false;

  const hoverTarget = container.closest('.print') || container;

  function renderOnce() {
    if (disposed || document.hidden) return;
    renderer.render(scene, camera);
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    ro.disconnect();
    hoverTarget.removeEventListener('pointerenter', onEnter);
    hoverTarget.removeEventListener('pointerleave', onLeave);
    renderer.dispose();
  }

  function loop(now) {
    rafId = 0;
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (document.hidden) return;

    const dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 1 / 60;
    lastT = now;

    let keepGoing = false;
    if (model) {
      if (hovered) {
        model.rotation.y += dt * 2.25;
        keepGoing = true;
      } else {
        const twoPi = Math.PI * 2;
        let diff = ((model.rotation.y % twoPi) + twoPi) % twoPi;
        if (diff > Math.PI) diff -= twoPi;
        if (Math.abs(diff) > 0.002) {
          model.rotation.y = diff * (1 - Math.min(1, dt * 6));
          keepGoing = true;
        } else {
          model.rotation.y = 0;
        }
      }
    }

    renderer.render(scene, camera);
    if (keepGoing) {
      rafId = requestAnimationFrame(loop);
    } else {
      lastT = 0;
    }
  }

  function wake() {
    if (disposed || rafId) return;
    lastT = 0;
    rafId = requestAnimationFrame(loop);
  }

  const onEnter = () => {
    hovered = true;
    wake();
  };
  const onLeave = () => {
    hovered = false;
    wake();
  };
  hoverTarget.addEventListener('pointerenter', onEnter, { passive: true });
  hoverTarget.addEventListener('pointerleave', onLeave, { passive: true });

  let modelSize = null;
  const isMob = () => window.innerWidth <= 720;
  function fitCardCamera() {
    if (!modelSize) return;
    const base = isMob() ? 5.1 : 4.35;
    camera.position.z = isMob()
      ? computeFitDistance(34, camera.aspect, modelSize, base)
      : base;
  }

  const ro = new ResizeObserver(() => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    const nw = container.clientWidth || 340;
    const nh = container.clientHeight || 440;
    camera.aspect = nw / nh;
    fitCardCamera();
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
    renderOnce();
  });
  ro.observe(container);

  const targetModel = container.dataset.model || 'vitiligo';
  loadModelInstance(targetModel)
    .then(({ wrap, size }) => {
      if (disposed || !container.isConnected) {
        cleanup();
        return;
      }
      model = wrap;
      modelSize = size;
      fitCardCamera();
      camera.updateProjectionMatrix();
      scene.add(model);
      renderOnce();
      if (hovered) wake();
    })
    .catch(() => {});
}

// Interactive Lightbox 3D viewer: drag to rotate 360° freely + scroll to zoom
window.mountVitiligoLightbox = async function mountVitiligoLightbox(container, modelName = 'vitiligo') {
  if (!container) return;

  let deps;
  try {
    deps = await loadThreeDeps();
  } catch {
    return;
  }
  if (!container.isConnected) return;

  const { THREE, OrbitControls } = deps;
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'vit3d-lb-canvas';
  container.appendChild(canvas);

  // Solid / wireframe toggle button + polygon counter HUD
  const solidBtn = document.createElement('button');
  solidBtn.type = 'button';
  solidBtn.className = 'vit3d-solid-btn';
  solidBtn.textContent = 'SOLID';
  solidBtn.setAttribute('aria-pressed', 'false');
  container.appendChild(solidBtn);

  const statsEl = document.createElement('div');
  statsEl.className = 'vit3d-stats';
  statsEl.hidden = true;
  container.appendChild(statsEl);

  // Prevent pointerdown on button from starting OrbitControls drag
  solidBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeeeeea);
  const w = container.clientWidth || 720;
  const h = container.clientHeight || 560;

  const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 30);
  camera.position.set(0, 0.05, 3.65);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    container.innerHTML = '<img src="assets/xerox/vitiligo_photo.webp" alt="Vitiligo" style="width:100%;height:100%;object-fit:contain;display:block">';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.05;
  addStudioLights(THREE, scene);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 9.0;
  controls.target.set(0, 0, 0);

  let rafId = 0;
  let disposed = false;

  function cleanup() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    ro.disconnect();
    controls.dispose();
    renderer.dispose();
  }

  function loop() {
    rafId = 0;
    if (disposed || !container.isConnected) {
      cleanup();
      return;
    }
    if (document.hidden) return;
    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  }

  let modelSize = null;
  function fitLbCamera() {
    if (!modelSize) return;
    const isMob = window.innerWidth <= 720;
    const dist = isMob
      ? computeFitDistance(35, camera.aspect, modelSize, 4.4)
      : 3.65;
    camera.position.set(0, 0.05, dist);
    controls.update();
  }

  const ro = new ResizeObserver(() => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    const nw = container.clientWidth || 720;
    const nh = container.clientHeight || 560;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  });
  ro.observe(container);

  const targetModel = container.dataset.model || modelName || 'vitiligo';
  let solidMode = false;
  const meshEntries = [];
  const solidMat = new THREE.MeshStandardMaterial({
    color: 0xb6b6b2,
    roughness: 0.72,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x111111,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });

  function applySolidMode() {
    solidBtn.classList.toggle('on', solidMode);
    solidBtn.setAttribute('aria-pressed', String(solidMode));
    statsEl.hidden = !solidMode;
    for (const entry of meshEntries) {
      entry.mesh.material = solidMode ? solidMat : entry.origMat;
      entry.wire.visible = solidMode;
    }
  }

  solidBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    solidMode = !solidMode;
    applySolidMode();
  });

  loadModelInstance(targetModel)
    .then(({ wrap, size }) => {
      if (disposed || !container.isConnected) {
        cleanup();
        return;
      }
      let tris = 0;
      let verts = 0;
      const sourceMeshes = [];
      wrap.traverse((obj) => {
        if (obj.isMesh && obj.geometry) sourceMeshes.push(obj);
      });
      for (const obj of sourceMeshes) {
        const pos = obj.geometry.attributes.position;
        const idx = obj.geometry.index;
        if (pos) verts += pos.count;
        tris += idx ? Math.floor(idx.count / 3) : (pos ? Math.floor(pos.count / 3) : 0);

        const wire = new THREE.Mesh(obj.geometry, wireMat);
        wire.visible = false;
        wire.frustumCulled = false;
        obj.add(wire);
        meshEntries.push({ mesh: obj, origMat: obj.material, wire });
      }
      statsEl.textContent = `TRIS: ${tris.toLocaleString('ru-RU')} · VERTS: ${verts.toLocaleString('ru-RU')}`;

      modelSize = size;
      fitLbCamera();
      scene.add(wrap);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    })
    .catch(() => {});
};

window.mountVitiligo3D = function mountVitiligo3D(root = document) {
  root.querySelectorAll('.vit-3d').forEach((el) => {
    mountCard(el);
  });
};

window.mountVitiligo3D(document);

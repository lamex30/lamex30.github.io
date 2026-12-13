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

// Parse a fresh GLTF instance from cached ArrayBuffer so SkinnedMesh skeletons stay intact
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
            root.traverse((obj) => {
              if (obj.isMesh) obj.frustumCulled = false;
            });
            root.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            box.getSize(size);

            const scale = 2.22 / Math.max(size.y, 0.001);
            root.scale.setScalar(scale);
            root.updateMatrixWorld(true);

            const box2 = new THREE.Box3().setFromObject(root);
            const center2 = new THREE.Vector3();
            box2.getCenter(center2);
            root.position.set(-center2.x, -box2.min.y - 1.11, -center2.z);

            const wrap = new THREE.Group();
            wrap.add(root);
            resolve({ THREE, wrap });
          },
          reject
        );
      });
    }
  );
}

function addStudioLights(THREE, scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.92));
  const key = new THREE.DirectionalLight(0xffffff, 1.85);
  key.position.set(2.0, 3.5, 3.6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xc40016, 0.9);
  rim.position.set(-2.6, 1.6, -2.4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xf5f5f3, 0.7);
  fill.position.set(-2.2, -0.8, 2.2);
  scene.add(fill);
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

  const ro = new ResizeObserver(() => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    const nw = container.clientWidth || 340;
    const nh = container.clientHeight || 440;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
    renderOnce();
  });
  ro.observe(container);

  const targetModel = container.dataset.model || 'vitiligo';
  loadModelInstance(targetModel)
    .then(({ wrap }) => {
      if (disposed || !container.isConnected) {
        cleanup();
        return;
      }
      model = wrap;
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

  const scene = new THREE.Scene();
  const w = container.clientWidth || 720;
  const h = container.clientHeight || 560;

  const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 30);
  camera.position.set(0, 0.05, 3.65);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    container.innerHTML = '<img src="assets/xerox/vitiligo_photo.webp" alt="Vitiligo" style="width:100%;height:100%;object-fit:contain;display:block">';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  addStudioLights(THREE, scene);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 6.2;
  controls.target.set(0, 0, 0);

  let rafId = 0;
  let disposed = false;
  let settleFrames = 0;
  let inLoop = false;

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
    inLoop = true;
    controls.update();
    inLoop = false;
    renderer.render(scene, camera);
    if (settleFrames > 0) {
      settleFrames--;
      if (!rafId) rafId = requestAnimationFrame(loop);
    }
  }

  function wake(frames = 45) {
    if (disposed) return;
    settleFrames = Math.max(settleFrames, frames);
    if (!inLoop && !rafId) rafId = requestAnimationFrame(loop);
  }

  controls.addEventListener('change', () => {
    if (!inLoop) wake(35);
  });
  controls.addEventListener('start', () => wake(60));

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
    wake(2);
  });
  ro.observe(container);

  const targetModel = container.dataset.model || modelName || 'vitiligo';
  loadModelInstance(targetModel)
    .then(({ wrap }) => {
      if (disposed || !container.isConnected) {
        cleanup();
        return;
      }
      scene.add(wrap);
      wake(3);
    })
    .catch(() => {});
};

window.mountVitiligo3D = function mountVitiligo3D(root = document) {
  root.querySelectorAll('.vit-3d').forEach((el) => {
    mountCard(el);
  });
};

window.mountVitiligo3D(document);

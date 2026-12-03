// ============================================================
// VITILIGO 3D VIEWER (Three.js + Blender-posed assets/models/vitiligo.glb)
// 1. Card viewer (.vit-3d): exact Blender 1-to-1 pose, spins on hover
// 2. Lightbox viewer (mountVitiligoLightbox): full interactive 360° OrbitControls!
// ============================================================
import * as THREE from 'https://esm.sh/three@0.170.0';
import { GLTFLoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';

const loader = new GLTFLoader();
let cachedModelPromise = null;

function loadVitiligoTemplate() {
  if (!cachedModelPromise) {
    cachedModelPromise = new Promise((resolve, reject) => {
      loader.load(
        'assets/models/vitiligo.glb',
        (gltf) => {
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);

          const scale = 2.22 / Math.max(size.y, 0.001);
          root.scale.setScalar(scale);

          const box2 = new THREE.Box3().setFromObject(root);
          const center2 = new THREE.Vector3();
          box2.getCenter(center2);
          root.position.set(-center2.x, -box2.min.y - 1.11, -center2.z);

          const wrap = new THREE.Group();
          wrap.add(root);
          resolve(wrap);
        },
        undefined,
        reject
      );
    });
  }
  return cachedModelPromise;
}

function addStudioLights(scene) {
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

// Card viewer: spins around Y-axis on hover, returns to exact 1-to-1 pose on leave
function mountCard(container) {
  if (!container || container.dataset.v3dMounted) return;
  container.dataset.v3dMounted = '1';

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

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  addStudioLights(scene);

  let model = null;
  let hovered = false;
  let rafId = 0;

  const hoverTarget = container.closest('.print') || container;
  const onEnter = () => { hovered = true; };
  const onLeave = () => { hovered = false; };
  hoverTarget.addEventListener('pointerenter', onEnter);
  hoverTarget.addEventListener('pointerleave', onLeave);

  loadVitiligoTemplate().then((tpl) => {
    model = tpl.clone(true);
    scene.add(model);
  }).catch(() => {});

  const ro = new ResizeObserver(() => {
    const nw = container.clientWidth || 340;
    const nh = container.clientHeight || 440;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  });
  ro.observe(container);

  let lastT = performance.now();
  function loop(now) {
    if (!container.isConnected) {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      hoverTarget.removeEventListener('pointerenter', onEnter);
      hoverTarget.removeEventListener('pointerleave', onLeave);
      renderer.dispose();
      return;
    }
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;

    if (model) {
      if (hovered) {
        model.rotation.y += dt * 2.25;
      } else {
        const twoPi = Math.PI * 2;
        let diff = ((model.rotation.y % twoPi) + twoPi) % twoPi;
        if (diff > Math.PI) diff -= twoPi;
        model.rotation.y = diff * (1 - Math.min(1, dt * 6));
      }
      model.position.y = Math.sin(now * 0.0022) * 0.015;
    }
    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(loop);
}

// Interactive Lightbox 3D viewer: drag to rotate 360° freely + scroll to zoom!
window.mountVitiligoLightbox = function mountVitiligoLightbox(container) {
  if (!container) return;
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'vit3d-lb-canvas';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const w = container.clientWidth || 720;
  const h = container.clientHeight || 560;

  const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 30);
  camera.position.set(0, 0.05, 3.65);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  addStudioLights(scene);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 6.2;
  controls.target.set(0, 0, 0);

  loadVitiligoTemplate().then((tpl) => {
    const model = tpl.clone(true);
    scene.add(model);
  }).catch(() => {});

  const ro = new ResizeObserver(() => {
    const nw = container.clientWidth || 720;
    const nh = container.clientHeight || 560;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  });
  ro.observe(container);

  let rafId = 0;
  function loop() {
    if (!container.isConnected) {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      return;
    }
    rafId = requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(loop);
};

window.mountVitiligo3D = function mountVitiligo3D(root = document) {
  root.querySelectorAll('.vit-3d').forEach(mountCard);
};

if (document.readyState !== 'loading') window.mountVitiligo3D();
else document.addEventListener('DOMContentLoaded', () => window.mountVitiligo3D());

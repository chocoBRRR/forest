/**
 * backgroundScene.js
 * Three.js scene, WebGL renderer, camera setup, helper objects and animation loop.
 *
 * The canvas (#bgCanvas) is fixed behind the UI with pointer-events: none.
 * Camera drifts very slowly to give a "living" feel without user interaction.
 */

const BackgroundScene = (function () {

  let renderer, scene, camera, clock;
  const tickCallbacks = [];
  let theme = 'dark';
  let grid = null;
  const axisObjects = [];
  let ambient = null;
  let dir = null;
  let driftAmplitude = 0.8;

  // ─── Camera base position (isometric-ish) ─────────────────────────────────
  const CAM_BASE = { x: 10.5, y: 7.2, z: 13 };
  const CAM_LOOK = new THREE.Vector3(0, 1.5, 0);

  // ─── Public: initialize everything ────────────────────────────────────────

  function init() {
    const canvas = document.getElementById('bgCanvas');

    // ── Renderer ──
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha:     true,          // transparent background → CSS bg shows through
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);   // fully transparent clear

    // ── Scene ──
    scene = new THREE.Scene();
    // Exponential fog: thins out distant parts of the surface elegantly
    scene.fog = new THREE.FogExp2(0x030c0e, 0.028);

    // ── Camera ──
    camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      150
    );
    camera.position.set(CAM_BASE.x, CAM_BASE.y, CAM_BASE.z);
    camera.lookAt(CAM_LOOK);

    // ── Clock ──
    clock = new THREE.Clock();

    // ── Lights ──
    ambient = new THREE.AmbientLight(0x0a2a36, 1.0);
    scene.add(ambient);
    dir = new THREE.DirectionalLight(0x00c8d4, 0.36);
    dir.position.set(10, 16, 8);
    scene.add(dir);

    _applyTheme();

    // ── Resize ──
    window.addEventListener('resize', _onResize);

    // ── Start loop ──
    _loop();
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  function _addGrid() {
    if (grid) scene.remove(grid);

    const isLight = theme === 'light';
    const major = isLight ? 0x146e82 : 0x071e28;
    const minor = isLight ? 0x3c8fa0 : 0x040d14;
    const opacity = isLight ? 0.70 : 0.34;

    grid = new THREE.GridHelper(28, 28, major, minor);
    grid.material.transparent = true;
    grid.material.opacity = opacity;
    scene.add(grid);
  }

  function _addAxes() {
    for (let i = 0; i < axisObjects.length; i++) scene.remove(axisObjects[i]);
    axisObjects.length = 0;

    const isLight = theme === 'light';
    const xColor = isLight ? 0x146e82 : 0x00c8d4;
    const zColor = isLight ? 0x4a8591 : 0x007a90;
    const yColor = isLight ? 0x5f7b86 : 0x8800ee;
    const alphaX = isLight ? 0.42 : 0.25;
    const alphaZ = isLight ? 0.42 : 0.22;
    const alphaY = isLight ? 0.36 : 0.22;

    // X axis — cyan (time / days)
    _line(new THREE.Vector3(-12, 0, 0), new THREE.Vector3(12, 0, 0), xColor, alphaX);
    _arrowTip(new THREE.Vector3(12.5, 0, 0), 'x', xColor, alphaX - 0.02);

    // Z axis — muted teal (categories)
    _line(new THREE.Vector3(0, 0, -5.5), new THREE.Vector3(0, 0, 5.5), zColor, alphaZ);
    _arrowTip(new THREE.Vector3(0, 0, 6.0), 'z', zColor, alphaZ - 0.02);

    // Y axis — violet (value)
    _line(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 4.5, 0), yColor, alphaY);
    _arrowTip(new THREE.Vector3(0, 5.0, 0), 'y', yColor, alphaY - 0.02);
  }

  function _line(from, to, color, opacity) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    const line = new THREE.Line(geo, mat);
    axisObjects.push(line);
    scene.add(line);
  }

  function _arrowTip(position, axis, color, opacity) {
    const geo  = new THREE.ConeGeometry(0.055, 0.25, 8);
    const mat  = new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
    const cone = new THREE.Mesh(geo, mat);
    cone.position.copy(position);
    // Orient cone along the correct axis
    if (axis === 'x') cone.rotation.z = -Math.PI / 2;
    if (axis === 'z') cone.rotation.x =  Math.PI / 2;
    // 'y' is default (cone points up)
    axisObjects.push(cone);
    scene.add(cone);
  }

  function _applyTheme() {
    if (!scene) return;

    const isLight = theme === 'light';
    driftAmplitude = isLight ? 1.2 : 0.8;
    scene.fog = new THREE.FogExp2(isLight ? 0xcfd9de : 0x030c0e, isLight ? 0.014 : 0.028);

    if (ambient) {
      ambient.color.setHex(isLight ? 0x9db9bf : 0x0a2a36);
      ambient.intensity = isLight ? 1.15 : 1.0;
    }
    if (dir) {
      dir.color.setHex(isLight ? 0x4aaab7 : 0x00c8d4);
      dir.intensity = isLight ? 0.62 : 0.36;
    }

    _addGrid();
    _addAxes();
  }

  function _onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ─── Animation loop ───────────────────────────────────────────────────────

  function _loop() {
    requestAnimationFrame(_loop);

    const elapsed = clock.getElapsedTime();

    // ── Camera micro-drift: very slow, barely perceptible floating ──
    const t = elapsed * 0.045;
    camera.position.set(
      CAM_BASE.x + Math.sin(t * 1.00) * (1.4 * driftAmplitude),
      CAM_BASE.y + Math.sin(t * 0.65) * (0.7 * driftAmplitude),
      CAM_BASE.z + Math.cos(t * 0.80) * (1.1 * driftAmplitude)
    );
    camera.lookAt(CAM_LOOK);

    // ── Run registered surface / tick callbacks ──
    for (let i = 0; i < tickCallbacks.length; i++) {
      tickCallbacks[i](elapsed);
    }

    renderer.render(scene, camera);
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  /** Register a function to be called every frame with elapsed time (seconds). */
  function onTick(cb) {
    tickCallbacks.push(cb);
  }

  /** Access the Three.js scene to add objects from other modules. */
  function getScene() {
    return scene;
  }

  function setTheme(nextTheme) {
    theme = nextTheme === 'light' ? 'light' : 'dark';
    _applyTheme();
  }

  return { init, onTick, getScene, setTheme };

})();

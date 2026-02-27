/**
 * surfaceGenerator.js
 * Creates and animates the 3D parametric surface that represents financial data.
 *
 * Mesh layout (after PlaneGeometry + rotateX(-PI/2)):
 *   X axis → day direction   (SURF_COLS vertices)
 *   Z axis → category direction (SURF_ROWS vertices)
 *   Y axis → financial value (height)
 *
 * Vertex index: idx = iy * SURF_COLS + ix
 */

const SurfaceGenerator = (function () {

  // ─── Mesh resolution ───────────────────────────────────────────────────────
  const SURF_COLS = 60;   // vertices along X (day axis)
  const SURF_ROWS = 20;   // vertices along Z (category axis)
  const SURF_W    = 22;   // world-space width  (X span, Three.js units)
  const SURF_D    = 9;    // world-space depth  (Z span, Three.js units)

  // ─── Animation constants ───────────────────────────────────────────────────
  const LERP_SPEED = 0.016;   // per-frame lerp factor toward target heights
  const waveAmpBase = 0.13;
  let amplitudeScale = 0.8;

  // ─── Internal state ────────────────────────────────────────────────────────
  let geometry, meshSolid, meshWire, wireMat;
  let currentHeights = null;
  let targetHeights  = null;

  // ─── Shaders ───────────────────────────────────────────────────────────────

  const vertexShader = /* glsl */`
    uniform float uMaxHeight;
    uniform float uAlphaScale;
    uniform float uColorScale;
    varying float vHeight;
    varying vec2  vUv;
    varying float vViewDepth;
    varying vec3  vNormalView;
    varying vec3  vViewDir;

    void main() {
      // Normalized height [0..1] passed to fragment shader for colouring
      vHeight = clamp(position.y / max(uMaxHeight, 0.001), 0.0, 1.0);
      vUv     = uv;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewDepth = -mvPosition.z;
      vNormalView = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPosition.xyz);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = /* glsl */`
    uniform float uAlphaScale;
    uniform float uColorScale;
    varying float vHeight;
    varying vec2  vUv;
    varying float vViewDepth;
    varying vec3  vNormalView;
    varying vec3  vViewDir;

    void main() {
      // Three-stop gradient: deep navy → cyan/teal → violet
      vec3 cLow  = vec3(0.00, 0.04, 0.22);   // deep navy
      vec3 cMid  = vec3(0.00, 0.75, 0.82);   // cyan-teal
      vec3 cHigh = vec3(0.52, 0.00, 0.92);   // violet

      vec3 col = mix(cLow, cMid,  smoothstep(0.00, 0.55, vHeight));
      col      = mix(col,  cHigh, smoothstep(0.45, 1.00, vHeight));

      // Soft fade at the borders of the plane (U and V edges)
      float fadeV = smoothstep(0.00, 0.12, vUv.y) * smoothstep(1.00, 0.88, vUv.y);
      float fadeU = smoothstep(0.00, 0.04, vUv.x) * smoothstep(1.00, 0.96, vUv.x);
      float fade  = fadeV * fadeU;
      float depthFade = 1.0 - smoothstep(12.0, 32.0, vViewDepth);
      float rim = pow(1.0 - max(dot(normalize(vNormalView), normalize(vViewDir)), 0.0), 2.0);

      // Base alpha: low at valleys, higher at peaks; then multiplied by edge fade
      float alpha = (0.06 + vHeight * 0.18) * fade * depthFade * uAlphaScale;
      col *= (0.62 * uColorScale);
      col += vec3(0.00, 0.70, 0.78) * rim * 0.08;

      gl_FragColor = vec4(col, alpha);
    }
  `;

  // ─── Helpers ───────────────────────────────────────────────────────────────

  function _zeroGrid() {
    return Array.from({ length: SURF_ROWS }, () => new Array(SURF_COLS).fill(0));
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Build the mesh and add it to the scene.
   * Call once after BackgroundScene.init().
   *
   * @param {THREE.Scene} scene
   */
  function create(scene) {
    // PlaneGeometry in XY → rotate to XZ plane
    geometry = new THREE.PlaneGeometry(
      SURF_W, SURF_D,
      SURF_COLS - 1,
      SURF_ROWS - 1
    );
    geometry.rotateX(-Math.PI / 2);

    // ── Solid surface (custom shader, additive) ──
    const solidMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMaxHeight: { value: 3.5 },
        uAlphaScale: { value: 1.0 },
        uColorScale: { value: 1.0 },
      },
      transparent:  true,
      side:         THREE.DoubleSide,
      depthWrite:   false,
      blending:     THREE.AdditiveBlending,
    });
    meshSolid = new THREE.Mesh(geometry, solidMat);
    meshSolid.scale.set(1.3, 1.3, 1.3);
    scene.add(meshSolid);

    // ── Wireframe overlay (shared geometry, minimal opacity) ──
    wireMat = new THREE.MeshBasicMaterial({
      color:       0x00c8d4,
      transparent: true,
      opacity:     0.14,
      wireframe:   true,
    });
    meshWire = new THREE.Mesh(geometry, wireMat);
    meshWire.scale.set(1.3, 1.3, 1.3);
    scene.add(meshWire);

    currentHeights = _zeroGrid();
    targetHeights  = _zeroGrid();
  }

  /**
   * Feed new target heights — the surface will smoothly lerp toward them.
   * heights[surfRow][surfCol] as returned by DataMapper.mapToSurface().
   *
   * @param {number[][]} newHeights
   */
  function updateSurface(newHeights) {
    targetHeights = newHeights;
  }

  /**
   * Per-frame update. Lerps toward target heights and overlays wave animation.
   * Call from your requestAnimationFrame loop.
   *
   * @param {number} time - elapsed time in seconds
   */
  function tick(time) {
    if (!geometry) return;

    const pos = geometry.attributes.position;

    for (let iy = 0; iy < SURF_ROWS; iy++) {
      for (let ix = 0; ix < SURF_COLS; ix++) {
        const idx = iy * SURF_COLS + ix;

        // ── Smooth interpolation toward data-driven target ──
        currentHeights[iy][ix] +=
          (targetHeights[iy][ix] - currentHeights[iy][ix]) * LERP_SPEED;

        // ── Low-frequency organic wave (breathing effect) ──
        const waveAmp = waveAmpBase * amplitudeScale;
        const wave =
          Math.sin(time * 0.32 + ix * 0.20 + iy * 0.28) * waveAmp +
          Math.sin(time * 0.19 - ix * 0.13 + iy * 0.42) * (waveAmp * 0.45);

        pos.setY(idx, currentHeights[iy][ix] + wave);
      }
    }

    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  return {
    create,
    updateSurface,
    setTheme(nextTheme) {
      const isLight = nextTheme === 'light';
      amplitudeScale = isLight ? 1.2 : 0.8;
      if (wireMat) {
        wireMat.color.setHex(isLight ? 0x3ca9b6 : 0x00c8d4);
        wireMat.opacity = isLight ? 0.30 : 0.14;
      }
      if (meshSolid && meshSolid.material && meshSolid.material.uniforms) {
        meshSolid.material.uniforms.uAlphaScale.value = isLight ? 1.30 : 1.0;
        meshSolid.material.uniforms.uColorScale.value = isLight ? 1.25 : 1.0;
      }
    },
    tick,
    SURF_ROWS,
    SURF_COLS,
  };

})();

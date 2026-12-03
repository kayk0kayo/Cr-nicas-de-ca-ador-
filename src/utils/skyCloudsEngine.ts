import * as THREE from 'three';

export interface SkyCloudsUpdateParams {
  dt: number;
  elapsed: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  cameraPosition: THREE.Vector3;
  isNight: boolean;
  /** 0..1 progress through the current day (0 = dawn/morning, 0.5 = noon, 1 = dusk) or night */
  phaseProgress: number;
  rainMix: number;
  fogMix: number;
  lightningFlash: number;
  horizonColor: THREE.Color;
  sunDirectionOut?: THREE.Vector3;
  /** Toggle 3D cumulus cloud meshes & wispy fringes (false saves GPU/CPU while preserving sky dome) */
  showClouds?: boolean;
}

export interface SkyCloudsSystem {
  update: (params: SkyCloudsUpdateParams) => void;
  dispose: () => void;
}

interface CloudPuffTemplate {
  ox: number;
  oy: number;
  oz: number;
  /** Precomputed 3x3 column-major basis (rotation * puff non-uniform scale) */
  b0: number;
  b1: number;
  b2: number;
  b3: number;
  b4: number;
  b5: number;
  b6: number;
  b7: number;
  b8: number;
}

interface CloudWispTemplate {
  ox: number;
  oy: number;
  oz: number;
  size: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  cloudY: number;
  seed: number;
}

interface CloudFormation {
  x: number;
  y: number;
  z: number;
  speed: number;
  stormOnly: boolean;
  bobPhase: number;
  bobAmp: number;
  puffStart: number;
  puffCount: number;
  wispStart: number;
  wispCount: number;
}

const WRAP_HALF = 430;
const WRAP_SPAN = WRAP_HALF * 2;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds an organically sculpted cumulus cloud puff geometry with multi-frequency
 * cauliflower billowing and a gently flattened condensation base so overlapping puffs
 * blend into convincing, painterly 3D volumetric clouds instead of plain spheres.
 */
function createSculptedCloudPuffGeometry(): THREE.BufferGeometry {
  const baseGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = baseGeo.attributes.position as THREE.BufferAttribute;
  const localYArr = new Float32Array(pos.count);

  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const nx = v.x / len;
    const ny = v.y / len;
    const nz = v.z / len;

    // Multi-lobe organic cauliflower surface modulation
    const lobe1 =
      Math.sin(nx * 3.1 + 0.4) * Math.cos(ny * 2.7 - 0.3) * Math.sin(nz * 3.3 + 0.8) * 0.14;
    const lobe2 =
      Math.cos(nx * 5.2 - nz * 4.4 + 1.1) * Math.sin(ny * 4.8 + 0.6) * 0.065;
    const lobe3 = Math.sin((nx + ny + nz) * 6.4) * 0.032;

    const r = 1.0 + lobe1 + lobe2 + lobe3;
    let px = nx * r;
    let py = ny * r;
    let pz = nz * r;

    // Classic cumulus flat condensation base & fuller rounded dome top
    if (py < 0) {
      py *= 0.64;
      const spread = 1.0 + Math.min(0.14, -ny * 0.16);
      px *= spread;
      pz *= spread;
    } else {
      py *= 1.04;
    }

    pos.setXYZ(i, px, py, pz);
    localYArr[i] = Math.max(0, Math.min(1, (py + 0.72) / 1.82));
  }

  pos.needsUpdate = true;
  baseGeo.setAttribute('aLocalY', new THREE.BufferAttribute(localYArr, 1));
  baseGeo.computeVertexNormals();
  return baseGeo;
}

/**
 * Generates a soft, organic multi-lobe cloud wisp texture on an offscreen canvas
 * for airy translucent fringes around the 3D sculpted cumulus clusters.
 */
function createCloudWispTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const puffs = [
      { x: 0.5, y: 0.5, r: 0.36, a: 0.62 },
      { x: 0.34, y: 0.53, r: 0.28, a: 0.5 },
      { x: 0.66, y: 0.52, r: 0.27, a: 0.48 },
      { x: 0.44, y: 0.38, r: 0.25, a: 0.44 },
      { x: 0.58, y: 0.4, r: 0.23, a: 0.4 },
      { x: 0.26, y: 0.56, r: 0.2, a: 0.3 },
      { x: 0.74, y: 0.56, r: 0.2, a: 0.3 },
    ];

    for (const p of puffs) {
      const cx = p.x * size;
      const cy = p.y * size;
      const rad = p.r * size;
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      grad.addColorStop(0.0, `rgba(255, 255, 255, ${p.a})`);
      grad.addColorStop(0.45, `rgba(255, 255, 255, ${p.a * 0.55})`);
      grad.addColorStop(0.78, `rgba(255, 255, 255, ${p.a * 0.16})`);
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Shared GLSL sky-gradient helper used in both the Sky Dome and the 3D Cumulus shader
// so distant clouds dissolve seamlessly into the exact sky color behind them.
const GLSL_SKY_EVAL_CHUNK = /* glsl */ `
  uniform vec3 uHorizonColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uZenithColor;
  uniform vec3 uSunsetGlowColor;
  uniform vec3 uSunDir;
  uniform float uTwilightMix;
  uniform float uRainMix;
  uniform float uFogMix;
  uniform float uNightMix;
  uniform float uLightningFlash;

  vec3 evaluateAtmosphericSky(vec3 dir) {
    float up = clamp(dir.y, 0.0, 1.0);
    // Keep horizon (dir.y <= 0.03) locked to uHorizonColor so terrain FogExp2 blends with zero seam
    float midBlend = smoothstep(0.025, 0.30, up);
    float zenithBlend = smoothstep(0.18, 0.86, up);
    vec3 sky = mix(uHorizonColor, uMidSkyColor, midBlend);
    sky = mix(sky, uZenithColor, zenithBlend);

    // Warm golden-hour / morning atmospheric scattering around the sun azimuth
    float sunAlign = max(dot(normalize(dir), normalize(uSunDir)), 0.0);
    float horizonBand = exp(-up * 6.5) * smoothstep(-0.02, 0.04, dir.y);
    float clearFactor = clamp(1.0 - uRainMix * 0.78 - uFogMix * 0.62, 0.12, 1.0);
    float glowAmt = (0.20 + uTwilightMix * 0.72) * (1.0 - uNightMix * 0.88) * clearFactor;
    sky += uSunsetGlowColor * (pow(sunAlign, 3.0) * 0.42 + pow(sunAlign, 1.2) * horizonBand * 0.55) * glowAmt;

    // Subtle lightning sky bloom during thunderstorms
    sky += vec3(0.45, 0.58, 0.78) * uLightningFlash * (0.28 + 0.32 * smoothstep(0.05, 0.55, up));
    return sky;
  }
`;

export function createSkyCloudsSystem(scene: THREE.Scene): SkyCloudsSystem {
  const rand = seededRand(20260719);

  // =========================================================================
  // 1. ATMOSPHERIC SKY DOME WITH HIGH-ALTITUDE CIRRUS, SUN/MOON & STARS
  // =========================================================================
  const skyDomeGeo = new THREE.SphereGeometry(620, 32, 22);
  const skyUniforms = {
    uTime: { value: 0 },
    uHorizonColor: { value: new THREE.Color(0x6495ed) },
    uMidSkyColor: { value: new THREE.Color(0x4b86e8) },
    uZenithColor: { value: new THREE.Color(0x2255b8) },
    uSunsetGlowColor: { value: new THREE.Color(0xffb56b) },
    uCirrusColor: { value: new THREE.Color(0xfffaf2) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.42, 0.75).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.48, 0.34, -0.8).normalize() },
    uTwilightMix: { value: 0 },
    uRainMix: { value: 0 },
    uFogMix: { value: 0 },
    uNightMix: { value: 0 },
    uLightningFlash: { value: 0 },
  };

  const skyDomeMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCirrusColor;
      uniform vec3 uMoonDir;
      ${GLSL_SKY_EVAL_CHUNK}
      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbmCirrus(vec2 p) {
        float v = 0.0;
        float amp = 0.54;
        mat2 rot = mat2(0.82, 0.57, -0.57, 0.82);
        for (int i = 0; i < 3; i++) {
          v += amp * noise2D(p);
          p = rot * p * 2.07 + vec2(1.3, -0.8);
          amp *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        vec3 color = evaluateAtmosphericSky(dir);

        float up = dir.y;
        float clearSky = clamp(1.0 - uRainMix * 0.86 - uFogMix * 0.72, 0.0, 1.0);

        // Soft glowing Sun disc + solar corona by day
        if (uNightMix < 0.96) {
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float dayVis = (1.0 - uNightMix) * (0.18 + 0.82 * clearSky);
          float sunCore = smoothstep(0.9986, 0.9996, sunDot);
          float sunHalo = pow(sunDot, 42.0) * 0.48 + pow(sunDot, 8.0) * 0.14;
          vec3 sunTint = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.72, 0.42), uTwilightMix);
          color += sunTint * (sunCore * 1.45 + sunHalo) * dayVis * smoothstep(-0.02, 0.06, up);
        }

        // Serene Taisho Full Moon + delicate starfield at night
        if (uNightMix > 0.04 && up > 0.01) {
          float nightVis = uNightMix * clearSky;
          vec3 moonDirN = normalize(uMoonDir);
          float moonDot = max(dot(dir, moonDirN), 0.0);
          float moonDisc = smoothstep(0.9987, 0.99935, moonDot);
          float moonHalo = pow(moonDot, 36.0) * 0.30 + pow(moonDot, 7.0) * 0.07;
          // Subtle lunar maria variation across the disc
          float maria = noise2D(dir.xz * 75.0 + vec2(3.2, 1.7));
          vec3 moonTint = mix(vec3(0.84, 0.90, 1.0), vec3(0.98, 0.97, 0.92), 0.65 + 0.35 * maria);
          color += moonTint * (moonDisc * 1.18 + moonHalo) * nightVis * smoothstep(0.01, 0.08, up);

          // Crisp twinkling stars in upper clear night sky
          if (up > 0.09 && nightVis > 0.08) {
            vec2 starUv = dir.xz / (up + 0.24) * 58.0;
            vec2 starCell = floor(starUv);
            vec2 starFrac = fract(starUv) - 0.5;
            float starRnd = hash21(starCell);
            if (starRnd > 0.962) {
              vec2 starOffset = vec2(hash21(starCell + 7.1), hash21(starCell + 19.3)) - 0.5;
              float d = length(starFrac - starOffset * 0.62);
              float twinkle = 0.62 + 0.38 * sin(uTime * (2.2 + starRnd * 4.5) + starRnd * 50.0);
              float starPoint = smoothstep(0.11, 0.015, d) * twinkle;
              vec3 starColor = mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.94, 0.82), fract(starRnd * 17.0));
              color += starColor * starPoint * nightVis * smoothstep(0.09, 0.26, up) * 0.85;
            }
          }
        }

        // High-altitude flowing painterly cirrus cloud streaks across upper sky
        if (up > 0.03) {
          vec2 skyPlane = dir.xz / (up + 0.17);
          vec2 windDrift = vec2(-uTime * 0.014, -uTime * 0.008);
          // Stretch gently along wind axis for authentic silk-like anime cirrus ribbons
          vec2 cirrusUv = vec2(skyPlane.x * 0.52 + skyPlane.y * 0.16, skyPlane.y * 0.92) + windDrift;
          float warp = fbmCirrus(cirrusUv * 0.55 + vec2(4.2, -1.7));
          float wisps = fbmCirrus(cirrusUv * 1.12 + vec2(warp * 1.15, -warp * 0.72));
          float cirrusMask = smoothstep(0.51 - uRainMix * 0.12, 0.82, wisps);
          float elevMask = smoothstep(0.035, 0.17, up) * (1.0 - smoothstep(0.84, 1.0, up) * 0.35);

          float sunScatter = pow(max(dot(dir, normalize(uSunDir)), 0.0), 3.0);
          vec3 cirrusLit = uCirrusColor + uSunsetGlowColor * sunScatter * (0.28 + uTwilightMix * 0.55) * (1.0 - uNightMix);
          float cirrusStrength = cirrusMask * elevMask * (0.44 * (1.0 - uNightMix * 0.48) * (1.0 - uFogMix * 0.5));
          color = mix(color, cirrusLit, clamp(cirrusStrength, 0.0, 0.65));

          // High overcast veil grows denser during rain/fog (skip FBM entirely on clear days)
          if (uRainMix + uFogMix > 0.015) {
            float overcastMask = smoothstep(0.28, 0.78, fbmCirrus(skyPlane * 0.42 + windDrift * 1.6));
            float stormVeil = (uRainMix * 0.55 + uFogMix * 0.34) * overcastMask * smoothstep(0.04, 0.24, up);
            color = mix(color, uCirrusColor * 0.68, clamp(stormVeil, 0.0, 0.55));
          }
        }

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const skyDomeMesh = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  skyDomeMesh.frustumCulled = false;
  skyDomeMesh.renderOrder = -100;
  scene.add(skyDomeMesh);

  // =========================================================================
  // 2. SCULPTED 3D VOLUMETRIC MULTI-PUFF CUMULUS CLOUD FORMATIONS
  // =========================================================================
  const formations: CloudFormation[] = [];
  const puffTemplates: CloudPuffTemplate[] = [];
  const puffMetaValues: number[] = [];
  const wispTemplates: CloudWispTemplate[] = [];

  const scratchObj = new THREE.Object3D();

  const pushPuff = (
    ox: number,
    oy: number,
    oz: number,
    sx: number,
    sy: number,
    sz: number,
    rotY: number,
    rotZ: number,
    cloudLocalY: number,
    seed: number,
    stormFlag: number,
    thickness: number
  ) => {
    scratchObj.position.set(0, 0, 0);
    scratchObj.rotation.set(0, rotY, rotZ);
    scratchObj.scale.set(sx, sy, sz);
    scratchObj.updateMatrix();
    const e = scratchObj.matrix.elements;
    puffTemplates.push({
      ox,
      oy,
      oz,
      b0: e[0],
      b1: e[1],
      b2: e[2],
      b3: e[4],
      b4: e[5],
      b5: e[6],
      b6: e[8],
      b7: e[9],
      b8: e[10],
    });
    puffMetaValues.push(cloudLocalY, seed, stormFlag, thickness);
  };

  type CloudBand = 'overhead' | 'panorama' | 'horizon' | 'storm';

  const createFormation = (
    x: number,
    y: number,
    z: number,
    band: CloudBand,
    indexSeed: number
  ) => {
    const puffStart = puffTemplates.length;
    const wispStart = wispTemplates.length;
    const stormOnly = band === 'storm';
    const stormFlag = stormOnly ? 1.0 : 0.0;
    const cloudSeed = (indexSeed * 0.6180339887) % 1;

    // Master scale tailored per atmospheric band so near clouds feel airy & distant banks feel monumental
    const widthScale =
      band === 'horizon'
        ? 1.55 + rand() * 0.65
        : band === 'panorama'
        ? 1.15 + rand() * 0.55
        : band === 'storm'
        ? 1.35 + rand() * 0.6
        : 0.92 + rand() * 0.42;

    const heightScale =
      band === 'horizon'
        ? 1.45 + rand() * 0.65
        : band === 'panorama'
        ? 1.08 + rand() * 0.52
        : band === 'storm'
        ? 0.95 + rand() * 0.4
        : 0.85 + rand() * 0.35;

    const mainAngle = rand() * Math.PI * 2;
    const cosA = Math.cos(mainAngle);
    const sinA = Math.sin(mainAngle);

    const toCloudXZ = (lx: number, lz: number): [number, number] => [
      lx * cosA - lz * sinA,
      lx * sinA + lz * cosA,
    ];

    // A. Broad flattened condensation base (4 interlocking puffs)
    const baseCount = band === 'overhead' ? 3 : 4;
    for (let b = 0; b < baseCount; b++) {
      const t = baseCount > 1 ? b / (baseCount - 1) - 0.5 : 0;
      const lx = t * 26 * widthScale + (rand() - 0.5) * 4.5 * widthScale;
      const lz = (rand() - 0.5) * 11.5 * widthScale;
      const [wx, wz] = toCloudXZ(lx, lz);
      const rHoriz = (10.5 + rand() * 5.0) * widthScale * (1.0 - Math.abs(t) * 0.25);
      const rVert = (4.6 + rand() * 2.2) * heightScale;
      pushPuff(
        wx,
        (rand() - 0.4) * 1.4 * heightScale,
        wz,
        rHoriz,
        rVert,
        rHoriz * (0.76 + rand() * 0.28),
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.14,
        0.12 + rand() * 0.14,
        cloudSeed,
        stormFlag,
        0.92 + rand() * 0.18
      );
    }

    // B. Chunky billowing mid-body puffs (3-4 rounded puffs rising above the base)
    const midCount = band === 'horizon' ? 4 : 3;
    for (let m = 0; m < midCount; m++) {
      const t = midCount > 1 ? m / (midCount - 1) - 0.5 : 0;
      const lx = t * 17 * widthScale + (rand() - 0.5) * 4.2 * widthScale;
      const lz = (rand() - 0.5) * 8.0 * widthScale;
      const [wx, wz] = toCloudXZ(lx, lz);
      const rHoriz = (8.8 + rand() * 4.4) * widthScale * (1.0 - Math.abs(t) * 0.18);
      const rVert = (6.4 + rand() * 3.0) * heightScale;
      const oy = (3.4 + rand() * 2.6) * heightScale;
      pushPuff(
        wx,
        oy,
        wz,
        rHoriz,
        rVert,
        rHoriz * (0.82 + rand() * 0.26),
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.18,
        0.48 + rand() * 0.2,
        cloudSeed,
        stormFlag,
        0.95 + rand() * 0.2
      );
    }

    // C. Towering sunlit crown billows (1-2 signature anime cumulus domes!)
    const crownCount = band === 'horizon' || (band === 'panorama' && rand() > 0.35) ? 2 : 1;
    for (let c = 0; c < crownCount; c++) {
      const lx = (c === 0 ? -2.2 : 5.8) * widthScale + (rand() - 0.5) * 4.5 * widthScale;
      const lz = (rand() - 0.5) * 5.0 * widthScale;
      const [wx, wz] = toCloudXZ(lx, lz);
      const crownBoost = c === 0 ? 1.0 : 0.78;
      const rHoriz = (7.2 + rand() * 3.2) * widthScale * crownBoost;
      const rVert = (6.6 + rand() * 3.2) * heightScale * crownBoost;
      const oy = (7.2 + rand() * 3.0) * heightScale * crownBoost;
      pushPuff(
        wx,
        oy,
        wz,
        rHoriz,
        rVert,
        rHoriz * (0.85 + rand() * 0.22),
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.16,
        0.84 + rand() * 0.16,
        cloudSeed,
        stormFlag,
        1.05
      );
    }

    // D. Trailing wispy side puff breaking up cloud symmetry
    if (rand() > 0.25) {
      const sideSign = rand() > 0.5 ? 1 : -1;
      const [wx, wz] = toCloudXZ(sideSign * (17.5 + rand() * 5) * widthScale, (rand() - 0.5) * 6 * widthScale);
      const rH = (5.4 + rand() * 2.8) * widthScale;
      pushPuff(
        wx,
        (0.8 + rand() * 2.0) * heightScale,
        wz,
        rH,
        (3.2 + rand() * 1.4) * heightScale,
        rH * 0.78,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.18,
        0.26 + rand() * 0.18,
        cloudSeed,
        stormFlag,
        0.85
      );
    }

    // E. Soft translucent gossamer wisps tucked around the cloud base & trailing flanks
    const wispPairCount = band === 'horizon' ? 3 : 2;
    for (let w = 0; w < wispPairCount; w++) {
      const side = w === 0 ? -1 : w === 1 ? 1 : 0;
      const [wx, wz] = toCloudXZ(
        side * (14.5 + rand() * 9.5) * widthScale,
        (rand() - 0.5) * 10 * widthScale
      );
      wispTemplates.push({
        ox: wx,
        oy: (-1.4 + rand() * 5.2) * heightScale,
        oz: wz,
        size: (24 + rand() * 16) * widthScale,
        rot: rand() * Math.PI * 2,
        rotSpeed: (rand() - 0.5) * 0.045,
        alpha: stormOnly ? 0.34 : 0.24 + rand() * 0.14,
        cloudY: w === 2 ? 0.58 : 0.22 + rand() * 0.22,
        seed: cloudSeed,
      });
    }

    formations.push({
      x,
      y,
      z,
      speed:
        band === 'horizon'
          ? 0.55 + rand() * 0.3
          : band === 'storm'
          ? 1.05 + rand() * 0.4
          : 0.75 + rand() * 0.45,
      stormOnly,
      bobPhase: rand() * Math.PI * 2,
      bobAmp: 0.35 + rand() * 0.45,
      puffStart,
      puffCount: puffTemplates.length - puffStart,
      wispStart,
      wispCount: wispTemplates.length - wispStart,
    });
  };

  // Stratified panoramic distribution so every direction has dramatic clouds from Frame 1!
  let seedCounter = 1;

  // Band 1: Hero Panorama Ring (immediately visible in default 3rd-person camera!)
  const panoramaCount = 22;
  for (let i = 0; i < panoramaCount; i++) {
    const angle = (i / panoramaCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const radius = 155 + rand() * 135;
    const alt = 30 + rand() * 24;
    createFormation(Math.cos(angle) * radius, alt, Math.sin(angle) * radius, 'panorama', seedCounter++);
  }

  // Band 2: Grand Horizon Cumulus Cloud Wall (monumental Ghibli/Taisho mountain clouds!)
  const horizonCount = 12;
  for (let i = 0; i < horizonCount; i++) {
    const angle = ((i + 0.5) / horizonCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const radius = 285 + rand() * 98;
    const alt = 28 + rand() * 26;
    createFormation(Math.cos(angle) * radius, alt, Math.sin(angle) * radius, 'horizon', seedCounter++);
  }

  // Band 3: Overhead Fair-Weather Drifting Clouds (visible looking up & casting sky depth)
  const overheadCount = 14;
  for (let i = 0; i < overheadCount; i++) {
    const angle = (i / overheadCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const radius = 38 + rand() * 115;
    const alt = 56 + rand() * 28;
    createFormation(Math.cos(angle) * radius, alt, Math.sin(angle) * radius, 'overhead', seedCounter++);
  }

  // Band 4: Storm / Overcast Reinforcing Cloud Deck (billows in during rain & fog!)
  const stormCount = 14;
  for (let i = 0; i < stormCount; i++) {
    const angle = ((i + 0.33) / stormCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const radius = 75 + rand() * 255;
    const alt = 36 + rand() * 22;
    createFormation(Math.cos(angle) * radius, alt, Math.sin(angle) * radius, 'storm', seedCounter++);
  }

  const totalPuffs = puffTemplates.length;
  const puffGeo = createSculptedCloudPuffGeometry();
  puffGeo.setAttribute(
    'aCloudMeta',
    new THREE.InstancedBufferAttribute(new Float32Array(puffMetaValues), 4)
  );

  const cumulusUniforms = {
    uTime: { value: 0 },
    uHorizonColor: skyUniforms.uHorizonColor,
    uMidSkyColor: skyUniforms.uMidSkyColor,
    uZenithColor: skyUniforms.uZenithColor,
    uSunsetGlowColor: skyUniforms.uSunsetGlowColor,
    uSunDir: skyUniforms.uSunDir,
    uTwilightMix: skyUniforms.uTwilightMix,
    uRainMix: skyUniforms.uRainMix,
    uFogMix: skyUniforms.uFogMix,
    uNightMix: skyUniforms.uNightMix,
    uLightningFlash: skyUniforms.uLightningFlash,
    uCloudTopColor: { value: new THREE.Color(0xfffdf8) },
    uCloudMidColor: { value: new THREE.Color(0xe6effa) },
    uCloudShadowColor: { value: new THREE.Color(0x88a2c8) },
    uRimColor: { value: new THREE.Color(0xfff3d4) },
    uLightDir: { value: new THREE.Vector3(0.5, 0.42, 0.75).normalize() },
    uLightningCenter: { value: new THREE.Vector3(140, 48, -160) },
  };

  const cumulusMat = new THREE.ShaderMaterial({
    uniforms: cumulusUniforms,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float aLocalY;
      attribute vec4 aCloudMeta;

      uniform float uTime;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vLocalY;
      varying vec4 vCloudMeta;

      void main() {
        vLocalY = aLocalY;
        vCloudMeta = aCloudMeta;
        vLocalPos = position;

        // Subtle organic breathing & cloud billowing animation along vertex normal
        float breath =
          sin(uTime * 0.42 + aCloudMeta.y * 12.56 + position.x * 2.2 + position.z * 1.9) * 0.036 +
          cos(uTime * 0.28 + position.y * 3.1 - aCloudMeta.y * 9.4) * 0.022;
        vec3 animatedPos = position + normal * breath;

        #ifdef USE_INSTANCING
          vec4 worldPos4 = modelMatrix * instanceMatrix * vec4(animatedPos, 1.0);
          // Exact cofactor/adjugate inverse-transpose for non-uniform cloud puff scaling (WebGL1/2 safe)
          vec3 c0 = instanceMatrix[0].xyz;
          vec3 c1 = instanceMatrix[1].xyz;
          vec3 c2 = instanceMatrix[2].xyz;
          mat3 adjInst = mat3(cross(c1, c2), cross(c2, c0), cross(c0, c1));
          vec3 worldN = mat3(modelMatrix) * (adjInst * normal);
        #else
          vec4 worldPos4 = modelMatrix * vec4(animatedPos, 1.0);
          vec3 worldN = mat3(modelMatrix) * normal;
        #endif

        vWorldPos = worldPos4.xyz;
        vWorldNormal = normalize(worldN + vec3(0.0, 1e-6, 0.0));
        gl_Position = projectionMatrix * viewMatrix * worldPos4;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCloudTopColor;
      uniform vec3 uCloudMidColor;
      uniform vec3 uCloudShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uLightDir;
      uniform vec3 uLightningCenter;
      ${GLSL_SKY_EVAL_CHUNK}

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying float vLocalY;
      varying vec4 vCloudMeta;

      // Fast, silky 3D painterly puff detail noise (no harsh seams, zero texture lookups)
      float painterlyCloudNoise(vec3 p) {
        float n1 = sin(p.x * 2.8 + p.z * 2.1) * cos(p.y * 3.2 - p.x * 1.6);
        float n2 = sin(p.z * 5.7 - p.y * 4.9 + 1.3) * cos(p.x * 5.3 + p.z * 3.4);
        float n3 = sin((p.x - p.y + p.z) * 8.4 + 0.7) * 0.35;
        return (n1 * 0.55 + n2 * 0.30 + n3 * 0.15) * 0.5 + 0.5;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 toFrag = vWorldPos - cameraPosition;
        float dist = length(toFrag);
        vec3 viewDir = toFrag / max(dist, 0.0001);
        vec3 sunDirN = normalize(uLightDir);

        // Painterly micro-billowing variation so clouds read like hand-painted Taisho/Ghibli clouds
        vec3 noisePos = vLocalPos * 1.45 + vec3(vCloudMeta.y * 17.0, uTime * 0.06, -vCloudMeta.y * 11.0);
        float detail = painterlyCloudNoise(noisePos);

        // Unified formation-level vertical shading (prevents individual-ball look!)
        float verticalFactor = clamp(
          vCloudMeta.x * 0.66 + vLocalY * 0.34 + (detail - 0.5) * 0.18,
          0.0,
          1.0
        );

        // Soft wrapped directional sunlight (Beer-Powder stylized subsurface scattering)
        float ndotl = dot(N, sunDirN);
        float wrapLight = clamp(ndotl * 0.55 + 0.52 + (detail - 0.5) * 0.16, 0.0, 1.0);
        float upLight = clamp(N.y * 0.45 + 0.55, 0.0, 1.0);

        float litFactor = clamp(
          verticalFactor * 0.62 + wrapLight * 0.30 + upLight * 0.18,
          0.0,
          1.0
        );

        // 3-stop painterly volumetric ramp: cool shadowed belly -> pearly mid -> radiant sunlit crown
        vec3 col = mix(uCloudShadowColor, uCloudMidColor, smoothstep(0.08, 0.56, litFactor));
        col = mix(col, uCloudTopColor, smoothstep(0.46, 0.92, litFactor));

        // Stylized anime crisp-soft sunlit highlight crest on top billows
        float crest = smoothstep(0.68, 0.98, verticalFactor * wrapLight);
        col = mix(col, uCloudTopColor * 1.06, crest * 0.45 * (1.0 - uRainMix * 0.65));

        // Mie forward-scattering silver lining when looking toward the sun or moon
        float fresnel = pow(1.0 - max(dot(N, -viewDir), 0.0), 2.1);
        float sunForward = pow(max(dot(viewDir, sunDirN), 0.0), 3.2);
        float rimStrength = fresnel * (0.24 + sunForward * 0.88) * (0.45 + 0.55 * verticalFactor);
        col += uRimColor * rimStrength * (1.0 - uFogMix * 0.55) * (1.0 - uRainMix * 0.48);

        // Localized internal sheet-lightning glow pulsing inside storm cloud bellies!
        if (uLightningFlash > 0.005) {
          float distToBolt = length(vWorldPos - uLightningCenter);
          float boltFalloff = exp(-distToBolt * 0.0075);
          float bellyWeight = 0.45 + 0.55 * (1.0 - verticalFactor);
          col += vec3(0.62, 0.78, 1.0) * uLightningFlash * (0.28 + 0.95 * boltFalloff) * bellyWeight;
        }

        // Exact sky-matched aerial perspective melt (zero wrap popping, silky atmospheric depth!)
        vec3 skyBehind = evaluateAtmosphericSky(viewDir);
        float softEdgeBlend = fresnel * (0.16 + 0.12 * (1.0 - detail));
        float distFadeStart = mix(225.0, 130.0, clamp(uFogMix * 0.9 + uRainMix * 0.5, 0.0, 1.0));
        float distFadeEnd = mix(415.0, 295.0, clamp(uFogMix * 0.85 + uRainMix * 0.35, 0.0, 1.0));
        float aerialFade = smoothstep(distFadeStart, distFadeEnd, dist);
        // Also gently veil the very lowest horizon edge into mist
        float horizonVeil = (1.0 - smoothstep(0.015, 0.085, max(viewDir.y, 0.0))) * 0.55;
        float totalSkyBlend = clamp(max(aerialFade, horizonVeil) + softEdgeBlend * (1.0 - aerialFade), 0.0, 1.0);

        vec3 finalColor = mix(col, skyBehind, totalSkyBlend);
        gl_FragColor = vec4(finalColor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const cumulusMesh = new THREE.InstancedMesh(puffGeo, cumulusMat, totalPuffs);
  cumulusMesh.frustumCulled = false;
  cumulusMesh.renderOrder = -20;
  scene.add(cumulusMesh);

  // =========================================================================
  // 3. GOSSAMER TRANSLUCENT CLOUD FRINGES / TRAILING WISPS (GPU BILLBOARDS)
  // =========================================================================
  const totalWisps = wispTemplates.length;
  const wispTex = createCloudWispTexture();
  const wispBaseGeo = new THREE.PlaneGeometry(1, 1);
  const wispGeo = new THREE.InstancedBufferGeometry();
  if (wispBaseGeo.index) wispGeo.setIndex(wispBaseGeo.index.clone());
  wispGeo.setAttribute('position', wispBaseGeo.attributes.position.clone());
  wispGeo.setAttribute('uv', wispBaseGeo.attributes.uv.clone());
  wispBaseGeo.dispose();
  wispGeo.instanceCount = totalWisps;

  const wispCenterArr = new Float32Array(totalWisps * 4);
  const wispMetaArr = new Float32Array(totalWisps * 4);
  const wispCenterAttr = new THREE.InstancedBufferAttribute(wispCenterArr, 4);
  wispCenterAttr.setUsage(THREE.DynamicDrawUsage);
  const wispMetaAttr = new THREE.InstancedBufferAttribute(wispMetaArr, 4);
  for (let i = 0; i < totalWisps; i++) {
    const wt = wispTemplates[i];
    wispMetaArr[i * 4 + 0] = wt.rot;
    wispMetaArr[i * 4 + 1] = wt.alpha;
    wispMetaArr[i * 4 + 2] = wt.cloudY;
    wispMetaArr[i * 4 + 3] = wt.rotSpeed;
  }
  wispGeo.setAttribute('aWispCenter', wispCenterAttr);
  wispGeo.setAttribute('aWispMeta', wispMetaAttr);

  const wispUniforms = {
    uMap: { value: wispTex },
    uTime: cumulusUniforms.uTime,
    uCloudTopColor: cumulusUniforms.uCloudTopColor,
    uCloudShadowColor: cumulusUniforms.uCloudShadowColor,
    uRimColor: cumulusUniforms.uRimColor,
    uSunDir: cumulusUniforms.uLightDir,
    uRainMix: skyUniforms.uRainMix,
    uFogMix: skyUniforms.uFogMix,
    uLightningFlash: skyUniforms.uLightningFlash,
  };

  const wispMat = new THREE.ShaderMaterial({
    uniforms: wispUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    vertexShader: /* glsl */ `
      attribute vec4 aWispCenter;
      attribute vec4 aWispMeta;

      uniform float uTime;

      varying vec2 vUv;
      varying float vAlpha;
      varying float vCloudY;
      varying float vDist;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        float size = aWispCenter.w;
        float angle = aWispMeta.x + uTime * aWispMeta.w;
        float ca = cos(angle);
        float sa = sin(angle);
        vec2 rotated = vec2(
          position.x * ca - position.y * sa,
          position.x * sa + position.y * ca
        ) * vec2(size * 1.45, size * 0.72);

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = aWispCenter.xyz + camRight * rotated.x + camUp * rotated.y;
        vec3 toFrag = worldPos - cameraPosition;
        vDist = length(toFrag);
        vViewDir = toFrag / max(vDist, 0.0001);
        vAlpha = aWispMeta.y;
        vCloudY = aWispMeta.z;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uCloudTopColor;
      uniform vec3 uCloudShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uSunDir;
      uniform float uRainMix;
      uniform float uFogMix;
      uniform float uLightningFlash;

      varying vec2 vUv;
      varying float vAlpha;
      varying float vCloudY;
      varying float vDist;
      varying vec3 vViewDir;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.02) discard;

        float distFade =
          smoothstep(35.0, 85.0, vDist) *
          (1.0 - smoothstep(245.0, 385.0, vDist));
        float finalAlpha = tex.a * vAlpha * distFade * (1.0 - uFogMix * 0.45);
        if (finalAlpha < 0.01) discard;

        vec3 baseCol = mix(uCloudShadowColor, uCloudTopColor, clamp(vCloudY * 0.75 + vUv.y * 0.35, 0.0, 1.0));
        float sunForward = pow(max(dot(vViewDir, normalize(uSunDir)), 0.0), 3.0);
        baseCol += uRimColor * sunForward * 0.35 * (1.0 - uRainMix * 0.5);
        baseCol += vec3(0.55, 0.72, 1.0) * uLightningFlash * 0.42;

        gl_FragColor = vec4(baseCol, finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const wispMesh = new THREE.Mesh(wispGeo, wispMat);
  wispMesh.frustumCulled = false;
  wispMesh.renderOrder = -12;
  scene.add(wispMesh);

  // =========================================================================
  // PRE-ALLOCATED PALETTE COLORS (ZERO GC IN RENDER LOOP)
  // =========================================================================
  const dayMidSky = new THREE.Color(0x4b89ec);
  const dayZenith = new THREE.Color(0x1f54b8);
  const sunsetMidSky = new THREE.Color(0x7c74a8);
  const sunsetZenith = new THREE.Color(0x2d3b75);
  const fogDayMidSky = new THREE.Color(0x8fa3b4);
  const fogDayZenith = new THREE.Color(0x6d8296);
  const rainDayMidSky = new THREE.Color(0x3f4e62);
  const rainDayZenith = new THREE.Color(0x283445);

  const nightMidSky = new THREE.Color(0x0b132b);
  const nightZenith = new THREE.Color(0x040712);
  const rainNightMidSky = new THREE.Color(0x09101c);
  const rainNightZenith = new THREE.Color(0x050810);

  const dayCloudTop = new THREE.Color(0xfffef9);
  const dayCloudMid = new THREE.Color(0xe5eef9);
  const dayCloudShadow = new THREE.Color(0x88a2c7);
  const dayRim = new THREE.Color(0xfff6dc);

  const sunsetCloudTop = new THREE.Color(0xffd79e);
  const sunsetCloudMid = new THREE.Color(0xe89c8a);
  const sunsetCloudShadow = new THREE.Color(0x685b86);
  const sunsetRim = new THREE.Color(0xff9b52);

  const fogDayCloudTop = new THREE.Color(0xdbe3ec);
  const fogDayCloudMid = new THREE.Color(0xb6c4d1);
  const fogDayCloudShadow = new THREE.Color(0x7d8f9f);

  const rainDayCloudTop = new THREE.Color(0x7c8ca0);
  const rainDayCloudMid = new THREE.Color(0x526174);
  const rainDayCloudShadow = new THREE.Color(0x2f3b4c);
  const rainRim = new THREE.Color(0xa6bdd6);

  const nightCloudTop = new THREE.Color(0x35476e);
  const nightCloudMid = new THREE.Color(0x1d2945);
  const nightCloudShadow = new THREE.Color(0x0b1122);
  const nightRim = new THREE.Color(0x9cb8ea);

  const rainNightCloudTop = new THREE.Color(0x1c2536);
  const rainNightCloudMid = new THREE.Color(0x111826);
  const rainNightCloudShadow = new THREE.Color(0x070b14);

  const dayCirrus = new THREE.Color(0xf8fbff);
  const sunsetCirrus = new THREE.Color(0xffc994);
  const rainDayCirrus = new THREE.Color(0x6e7f94);
  const nightCirrus = new THREE.Color(0x3b4f78);

  const _scratchA = new THREE.Color();
  const _scratchB = new THREE.Color();
  const _scratchC = new THREE.Color();
  const _scratchRim = new THREE.Color();
  const _scratchCirrus = new THREE.Color();
  const _nightScratchTop = new THREE.Color();
  const _nightScratchMid = new THREE.Color();
  const _nightScratchShad = new THREE.Color();

  let smoothNightMix = 0;
  let smoothTwilightMix = 0;
  let lastLightningPeak = 0;
  let cloudBufAccumDt = 1.0; // Force upload on frame 1
  let lastCloudPlayerX = Infinity;
  let lastCloudPlayerZ = Infinity;

  const update = (params: SkyCloudsUpdateParams) => {
    const {
      dt,
      elapsed,
      playerX,
      playerY,
      playerZ,
      cameraPosition,
      isNight,
      phaseProgress,
      rainMix,
      fogMix,
      lightningFlash,
      horizonColor,
      sunDirectionOut,
      showClouds = true,
    } = params;

    // Smooth day/night & golden-hour twilight interpolation
    const targetNight = isNight ? 1.0 : 0.0;
    smoothNightMix = THREE.MathUtils.damp(smoothNightMix, targetNight, 1.45, dt);

    let targetTwilight = 0;
    if (!isNight) {
      // Gentle fresh morning warmth at dawn (0..0.09) + vivid Taisho golden hour sunset (0.78..1.0)
      if (phaseProgress < 0.09) {
        targetTwilight = (1.0 - phaseProgress / 0.09) * 0.42;
      } else if (phaseProgress > 0.78) {
        targetTwilight = smoothstep(0.78, 0.98, phaseProgress);
      }
    }
    smoothTwilightMix = THREE.MathUtils.damp(smoothTwilightMix, targetTwilight, 1.6, dt);

    // Scenic Sun & Moon directional arcs (stay high enough to light terrain & kiss cloud rims)
    const sunAzimuth = 0.62 - phaseProgress * 1.18;
    const sunElev = isNight
      ? 0.34
      : 0.25 + Math.sin(Math.min(1, Math.max(0, phaseProgress)) * Math.PI) * 0.42;
    const cosSunE = Math.cos(sunElev);
    skyUniforms.uSunDir.value
      .set(Math.cos(sunAzimuth) * cosSunE, Math.sin(sunElev), Math.sin(sunAzimuth) * cosSunE)
      .normalize();

    const moonAzimuth = -2.25 + phaseProgress * 0.95;
    const moonElev = 0.26 + Math.sin(Math.min(1, Math.max(0, phaseProgress)) * Math.PI) * 0.28;
    const cosMoonE = Math.cos(moonElev);
    skyUniforms.uMoonDir.value
      .set(Math.cos(moonAzimuth) * cosMoonE, Math.sin(moonElev), Math.sin(moonAzimuth) * cosMoonE)
      .normalize();

    // Active celestial light direction smoothly transitions from Sun (day) to Moon (night)
    cumulusUniforms.uLightDir.value
      .copy(skyUniforms.uSunDir.value)
      .lerp(skyUniforms.uMoonDir.value, smoothNightMix)
      .normalize();

    if (sunDirectionOut) {
      sunDirectionOut.copy(cumulusUniforms.uLightDir.value);
    }

    // Reposition lightning epicenter inside a storm cloud bank whenever a new thunderbolt triggers
    if (lightningFlash > 0.65 && lastLightningPeak <= 0.65) {
      const boltAngle = rand() * Math.PI * 2;
      const boltDist = 110 + rand() * 145;
      cumulusUniforms.uLightningCenter.value.set(
        playerX + Math.cos(boltAngle) * boltDist,
        playerY + 42 + rand() * 22,
        playerZ + Math.sin(boltAngle) * boltDist
      );
    }
    lastLightningPeak = lightningFlash;

    // Update sky dome uniforms
    skyUniforms.uTime.value = elapsed;
    cumulusUniforms.uTime.value = elapsed;
    skyUniforms.uHorizonColor.value.copy(horizonColor);
    skyUniforms.uTwilightMix.value = smoothTwilightMix;
    skyUniforms.uRainMix.value = rainMix;
    skyUniforms.uFogMix.value = fogMix;
    skyUniforms.uNightMix.value = smoothNightMix;
    skyUniforms.uLightningFlash.value = lightningFlash;

    // Sky mid & zenith gradients blended smoothly across Day/Sunset/Night x Fog/Rain
    _scratchA.copy(dayMidSky).lerp(sunsetMidSky, smoothTwilightMix);
    _scratchB.copy(dayZenith).lerp(sunsetZenith, smoothTwilightMix);
    if (fogMix > 0.005) {
      _scratchA.lerp(fogDayMidSky, fogMix * 0.85);
      _scratchB.lerp(fogDayZenith, fogMix * 0.85);
    }
    if (rainMix > 0.005) {
      _scratchA.lerp(rainDayMidSky, rainMix * 0.92);
      _scratchB.lerp(rainDayZenith, rainMix * 0.92);
    }
    _scratchC.copy(nightMidSky).lerp(rainNightMidSky, rainMix * 0.85);
    skyUniforms.uMidSkyColor.value.copy(_scratchA).lerp(_scratchC, smoothNightMix);
    _scratchC.copy(nightZenith).lerp(rainNightZenith, rainMix * 0.85);
    skyUniforms.uZenithColor.value.copy(_scratchB).lerp(_scratchC, smoothNightMix);

    // Cirrus color
    _scratchCirrus.copy(dayCirrus).lerp(sunsetCirrus, smoothTwilightMix);
    if (rainMix > 0.005) _scratchCirrus.lerp(rainDayCirrus, rainMix * 0.85);
    skyUniforms.uCirrusColor.value.copy(_scratchCirrus).lerp(nightCirrus, smoothNightMix);

    // 3D Cumulus Cloud Volumetric Palette (Top, Mid, Shadow, Silver-Lining Rim)
    _scratchA.copy(dayCloudTop).lerp(sunsetCloudTop, smoothTwilightMix);
    _scratchB.copy(dayCloudMid).lerp(sunsetCloudMid, smoothTwilightMix);
    _scratchC.copy(dayCloudShadow).lerp(sunsetCloudShadow, smoothTwilightMix);
    _scratchRim.copy(dayRim).lerp(sunsetRim, smoothTwilightMix);

    if (fogMix > 0.005) {
      _scratchA.lerp(fogDayCloudTop, fogMix * 0.78);
      _scratchB.lerp(fogDayCloudMid, fogMix * 0.78);
      _scratchC.lerp(fogDayCloudShadow, fogMix * 0.72);
    }
    if (rainMix > 0.005) {
      _scratchA.lerp(rainDayCloudTop, rainMix * 0.94);
      _scratchB.lerp(rainDayCloudMid, rainMix * 0.94);
      _scratchC.lerp(rainDayCloudShadow, rainMix * 0.95);
      _scratchRim.lerp(rainRim, rainMix * 0.85);
    }

    if (smoothNightMix > 0.005) {
      _nightScratchTop.copy(nightCloudTop);
      _nightScratchMid.copy(nightCloudMid);
      _nightScratchShad.copy(nightCloudShadow);
      if (rainMix > 0.02) {
        _nightScratchTop.lerp(rainNightCloudTop, rainMix);
        _nightScratchMid.lerp(rainNightCloudMid, rainMix);
        _nightScratchShad.lerp(rainNightCloudShadow, rainMix);
      }
      _scratchA.lerp(_nightScratchTop, smoothNightMix);
      _scratchB.lerp(_nightScratchMid, smoothNightMix);
      _scratchC.lerp(_nightScratchShad, smoothNightMix);
      _scratchRim.lerp(nightRim, smoothNightMix);
    }

    cumulusUniforms.uCloudTopColor.value.copy(_scratchA);
    cumulusUniforms.uCloudMidColor.value.copy(_scratchB);
    cumulusUniforms.uCloudShadowColor.value.copy(_scratchC);
    cumulusUniforms.uRimColor.value.copy(_scratchRim);

    // Keep Sky Dome centered on camera
    skyDomeMesh.position.copy(cameraPosition);

    if (!showClouds) {
      if (cumulusMesh.visible) cumulusMesh.visible = false;
      if (wispMesh.visible) wispMesh.visible = false;
      return;
    }
    if (!cumulusMesh.visible) cumulusMesh.visible = true;
    if (!wispMesh.visible) wispMesh.visible = true;

    cloudBufAccumDt += dt;
    const playerShiftSq =
      (playerX - lastCloudPlayerX) * (playerX - lastCloudPlayerX) +
      (playerZ - lastCloudPlayerZ) * (playerZ - lastCloudPlayerZ);
    if (cloudBufAccumDt < 0.032 && playerShiftSq < 144) {
      return;
    }
    const cloudDt = cloudBufAccumDt;
    cloudBufAccumDt = 0;
    lastCloudPlayerX = playerX;
    lastCloudPlayerZ = playerZ;

    // Drift & seamlessly wrap all 62 cloud formations around the player across the 9 km world!
    const windSpeedMult = 1.0 + rainMix * 1.45 - fogMix * 0.25;
    const windVx = -3.2 * windSpeedMult;
    const windVz = -1.65 * windSpeedMult;
    const stormPresence = Math.max(rainMix, fogMix * 0.75);
    const stormGrowScale = smoothstep(0.06, 0.72, stormPresence);
    const fairWeatherSwell = 1.0 + rainMix * 0.16 + fogMix * 0.08;
    const weatherAltDrop = -rainMix * 6.5 - fogMix * 8.0;
    const basePlayerAlt = Math.max(0, playerY * 0.35);

    const instArr = cumulusMesh.instanceMatrix.array as Float32Array;

    for (let fIdx = 0; fIdx < formations.length; fIdx++) {
      const f = formations[fIdx];
      f.x += windVx * f.speed * cloudDt;
      f.z += windVz * f.speed * cloudDt;

      // Seamless infinite modulo wrap relative to player position
      let relX = f.x - playerX;
      let relZ = f.z - playerZ;
      if (relX < -WRAP_HALF) {
        const wraps = Math.ceil((-WRAP_HALF - relX) / WRAP_SPAN);
        f.x += wraps * WRAP_SPAN;
        relX += wraps * WRAP_SPAN;
      } else if (relX > WRAP_HALF) {
        const wraps = Math.ceil((relX - WRAP_HALF) / WRAP_SPAN);
        f.x -= wraps * WRAP_SPAN;
        relX -= wraps * WRAP_SPAN;
      }
      if (relZ < -WRAP_HALF) {
        const wraps = Math.ceil((-WRAP_HALF - relZ) / WRAP_SPAN);
        f.z += wraps * WRAP_SPAN;
        relZ += wraps * WRAP_SPAN;
      } else if (relZ > WRAP_HALF) {
        const wraps = Math.ceil((relZ - WRAP_HALF) / WRAP_SPAN);
        f.z -= wraps * WRAP_SPAN;
        relZ -= wraps * WRAP_SPAN;
      }

      const distHoriz = Math.hypot(relX, relZ);
      const edgeScale = 1.0 - smoothstep(355, WRAP_HALF - 4, distHoriz);
      const weatherScale = f.stormOnly ? stormGrowScale : fairWeatherSwell;
      const finalScale = edgeScale * weatherScale;
      const cy =
        basePlayerAlt +
        f.y +
        weatherAltDrop +
        Math.sin(elapsed * 0.24 + f.bobPhase) * f.bobAmp;

      // Update all 3D cumulus puffs belonging to this formation (zero allocations!)
      const pEnd = f.puffStart + f.puffCount;
      if (finalScale <= 0.002) {
        for (let k = f.puffStart; k < pEnd; k++) {
          const o = k * 16;
          instArr[o + 0] = 0;
          instArr[o + 1] = 0;
          instArr[o + 2] = 0;
          instArr[o + 3] = 0;
          instArr[o + 4] = 0;
          instArr[o + 5] = 0;
          instArr[o + 6] = 0;
          instArr[o + 7] = 0;
          instArr[o + 8] = 0;
          instArr[o + 9] = 0;
          instArr[o + 10] = 0;
          instArr[o + 11] = 0;
          instArr[o + 12] = f.x;
          instArr[o + 13] = -999;
          instArr[o + 14] = f.z;
          instArr[o + 15] = 1;
        }
      } else {
        for (let k = f.puffStart; k < pEnd; k++) {
          const pt = puffTemplates[k];
          const o = k * 16;
          instArr[o + 0] = pt.b0 * finalScale;
          instArr[o + 1] = pt.b1 * finalScale;
          instArr[o + 2] = pt.b2 * finalScale;
          instArr[o + 3] = 0;
          instArr[o + 4] = pt.b3 * finalScale;
          instArr[o + 5] = pt.b4 * finalScale;
          instArr[o + 6] = pt.b5 * finalScale;
          instArr[o + 7] = 0;
          instArr[o + 8] = pt.b6 * finalScale;
          instArr[o + 9] = pt.b7 * finalScale;
          instArr[o + 10] = pt.b8 * finalScale;
          instArr[o + 11] = 0;
          instArr[o + 12] = f.x + pt.ox * finalScale;
          instArr[o + 13] = cy + pt.oy * finalScale;
          instArr[o + 14] = f.z + pt.oz * finalScale;
          instArr[o + 15] = 1;
        }
      }

      // Update soft translucent gossamer fringes around this formation
      const wEnd = f.wispStart + f.wispCount;
      for (let w = f.wispStart; w < wEnd; w++) {
        const wt = wispTemplates[w];
        const wo = w * 4;
        if (finalScale <= 0.01) {
          wispCenterArr[wo + 0] = f.x;
          wispCenterArr[wo + 1] = -999;
          wispCenterArr[wo + 2] = f.z;
          wispCenterArr[wo + 3] = 0;
        } else {
          wispCenterArr[wo + 0] = f.x + wt.ox * finalScale;
          wispCenterArr[wo + 1] = cy + wt.oy * finalScale;
          wispCenterArr[wo + 2] = f.z + wt.oz * finalScale;
          wispCenterArr[wo + 3] = wt.size * finalScale;
        }
      }
    }

    cumulusMesh.instanceMatrix.needsUpdate = true;
    wispCenterAttr.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(skyDomeMesh);
    scene.remove(cumulusMesh);
    scene.remove(wispMesh);
    skyDomeGeo.dispose();
    skyDomeMat.dispose();
    puffGeo.dispose();
    cumulusMat.dispose();
    wispGeo.dispose();
    wispMat.dispose();
    wispTex.dispose();
  };

  return { update, dispose };
}

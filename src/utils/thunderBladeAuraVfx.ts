import * as THREE from 'three';

/**
 * Dense, full-bodied Demon Slayer Thunder Nichirin Blade Aura VFX.
 * Combines:
 *  1. Counter-rotating custom GLSL crackling storm-vortex sheaths (NormalBlending dense body + Additive plasma core)
 *  2. 4 thick sculpted helical energy ribbons with sumi-e ink outlines
 *  3. 3 swirling high-voltage vortex collars feeding upward from the tsuba/habaki
 *  4. 14 live-snapping 3D jagged electric arcs (1 instanced additive core + 1 instanced ink-outline pass)
 *  5. 12 orbiting Ukiyo-e lightning plumes + 14 rising spiral electric spark shards
 */

const ARC_COUNT = 14;
const PRIMARY_INK_ARC_COUNT = 6;
const SEGS_PER_ARC = 6;
const TOTAL_ARC_SEGS = ARC_COUNT * SEGS_PER_ARC;
const TOTAL_INK_SEGS = PRIMARY_INK_ARC_COUNT * SEGS_PER_ARC;
const SPARK_SHARD_COUNT = 14;

// Pre-allocated zero-GC scratch math objects for per-frame updates
const _pStart = new THREE.Vector3();
const _pEnd = new THREE.Vector3();
const _pPrev = new THREE.Vector3();
const _pNext = new THREE.Vector3();
const _pSegVec = new THREE.Vector3();
const _pAxisDir = new THREE.Vector3();
const _pPerp1 = new THREE.Vector3();
const _pPerp2 = new THREE.Vector3();
const _pMid = new THREE.Vector3();
const _pScale = new THREE.Vector3();
const _pQuat = new THREE.Quaternion();
const _pMat4 = new THREE.Matrix4();
const _pColor = new THREE.Color();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);

// Deterministic fast hash for snappy anime-style 24-38fps lightning re-jags
function hash11(p: number): number {
  const s = Math.sin(p * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

let cachedRichThunderPlumeTex: THREE.CanvasTexture | null = null;

export function getCachedThunderBladeAuraTexture(): THREE.CanvasTexture | null {
  return cachedRichThunderPlumeTex;
}

function getRichThunderPlumeTexture(): THREE.CanvasTexture {
  if (cachedRichThunderPlumeTex) return cachedRichThunderPlumeTex;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // 1. Soft dense storm-cyan & golden electric plasma cloud spine
  const bodyGrad = ctx.createRadialGradient(128, 256, 10, 128, 256, 124);
  bodyGrad.addColorStop(0.0, 'rgba(254, 240, 138, 0.72)');
  bodyGrad.addColorStop(0.28, 'rgba(250, 204, 21, 0.56)');
  bodyGrad.addColorStop(0.58, 'rgba(56, 189, 248, 0.34)');
  bodyGrad.addColorStop(0.84, 'rgba(15, 23, 42, 0.22)');
  bodyGrad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
  ctx.save();
  ctx.scale(1.0, 2.0);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Jagged multi-layer bolts (Sumi-e dark ink contour -> Electric Cyan -> Vivid Gold -> Blazing White core)
  const buildBoltPath = (seed: number, xSpread: number, yStart: number, yEnd: number, steps: number) => {
    const pts: Array<[number, number]> = [];
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const env = Math.sin(f * Math.PI);
      const y = yStart + (yEnd - yStart) * f;
      const jag =
        (Math.sin(s * 3.17 + seed) * 0.62 + Math.cos(s * 6.41 + seed * 1.9) * 0.38) *
        xSpread *
        (0.22 + env * 0.78);
      pts.push([128 + jag, y]);
    }
    return pts;
  };

  const strokePath = (
    pts: Array<[number, number]>,
    color: string,
    width: number,
    shadowColor?: string,
    shadowBlur = 0
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    if (shadowColor && shadowBlur > 0) {
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = shadowBlur;
    }
    ctx.stroke();
    ctx.restore();
  };

  const mainBolts = [
    { seed: 0.7, spread: 74, y0: 486, y1: 26, steps: 14, tint: '#38bdf8' },
    { seed: 2.4, spread: 64, y0: 472, y1: 38, steps: 13, tint: '#facc15' },
    { seed: 4.9, spread: 52, y0: 452, y1: 60, steps: 11, tint: '#fde047' },
  ];

  mainBolts.forEach((b) => {
    const pts = buildBoltPath(b.seed, b.spread, b.y0, b.y1, b.steps);
    // Bold sumi-e ink outline for anime contrast
    strokePath(pts, 'rgba(8, 12, 24, 0.85)', 14);
    // Saturated electric outer halo
    strokePath(pts, b.tint, 8.5, b.tint, 14);
    // Incandescent core
    strokePath(pts, '#fffef2', 3.2, '#fde047', 6);

    // Side branching micro-forks
    for (let k = 3; k < pts.length - 3; k += 3) {
      const [bx, by] = pts[k];
      const dir = k % 2 === 0 ? 1 : -1;
      const forkPts: Array<[number, number]> = [
        [bx, by],
        [bx + dir * 24, by - 18],
        [bx + dir * 42, by - 44],
      ];
      strokePath(forkPts, 'rgba(8, 12, 24, 0.72)', 7.5);
      strokePath(forkPts, b.tint, 4.2, b.tint, 8);
      strokePath(forkPts, '#ffffff', 1.8);
    }
  });

  // 3. Crisp spiky anime starburst nodes along key bends
  const starNodes: Array<[number, number, number, string]> = [
    [128, 130, 20, '#ffffff'],
    [104, 248, 16, '#fde047'],
    [152, 344, 18, '#38bdf8'],
    [122, 412, 13, '#fef08a'],
  ];
  starNodes.forEach(([sx, sy, rad, col]) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath();
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const r = p % 2 === 0 ? rad : rad * 0.22;
      if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();
  });

  // 4. Vertical fade mask so top & bottom edges never clip sharply
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  maskGrad.addColorStop(0.11, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(0.89, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRichThunderPlumeTex = tex;
  return tex;
}

const VORTEX_COMMON_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float ridgedLightning(vec2 p) {
    float n1 = 1.0 - abs(vNoise(p) * 2.0 - 1.0);
    float n2 = 1.0 - abs(vNoise(p * 2.15 + vec2(13.7, -7.3)) * 2.0 - 1.0);
    return n1 * 0.62 + n2 * 0.38;
  }
`;

function createStormVortexOuterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uv.y;
        float env = sin(t * 3.14159265);
        // Subtle katana sori curvature alignment
        pos.x += t * t * 0.032;

        // Snappy stepped time for electric crackle distortion along the vortex sheath
        float snapT = floor(uTime * 26.0) * 0.37;
        float spiralWave = sin(uv.x * 18.84955 + t * 14.0 - uTime * 11.5);
        float crackle = sin(uv.x * 31.4159 - t * 24.0 + snapT * 7.1) * cos(t * 17.0 + snapT * 5.3);
        float radialPush = (spiralWave * 0.011 + crackle * 0.013) * env * (0.75 + uIntensity * 0.45);
        pos += normal * radialPush;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      ${VORTEX_COMMON_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.11, y) * smoothstep(1.0, 0.84, y);
        if (endFade <= 0.004) discard;

        // Counter-twisting helical UVs so energy visibly churns upward along the blade
        vec2 uvA = vec2(vUv.x * 4.0 + y * 2.9 - uTime * 1.65, y * 4.6 - uTime * 3.15);
        vec2 uvB = vec2(vUv.x * 6.0 - y * 3.4 + uTime * 2.1, y * 6.2 - uTime * 4.4);

        float cloud = vNoise(uvA * 1.45) * 0.6 + vNoise(uvB * 1.2) * 0.4;
        float ridgeA = pow(clamp(ridgedLightning(uvA * 1.75), 0.0, 1.0), 3.4);
        float ridgeB = pow(clamp(ridgedLightning(uvB * 2.15 + vec2(0.0, floor(uTime * 24.0) * 0.23)), 0.0, 1.0), 4.8);

        // Fresnel edge boost makes the vortex feel thick, dense, and volumetric around the blade
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.45);

        float baseDensity = smoothstep(0.24, 0.78, cloud + fresnel * 0.36);
        float electricVeins = clamp(ridgeA * 1.15 + ridgeB * 1.35, 0.0, 1.0);
        float hotFilament = smoothstep(0.56, 0.92, electricVeins);

        // Rich Demon Slayer contrast: dark indigo-ink storm cloud body + electric cyan + blazing thunder gold + white core
        vec3 inkStorm = vec3(0.04, 0.07, 0.18);
        vec3 cyanBolt = vec3(0.14, 0.76, 1.0);
        vec3 goldBolt = vec3(1.0, 0.88, 0.16);
        vec3 whiteCore = vec3(1.0, 0.99, 0.93);

        vec3 col = mix(inkStorm, cyanBolt, smoothstep(0.18, 0.65, ridgeA + fresnel * 0.45));
        col = mix(col, goldBolt, smoothstep(0.32, 0.78, electricVeins));
        col = mix(col, whiteCore, hotFilament * 0.9);

        // Subtle high-voltage pulse
        float pulse = 0.88 + 0.12 * sin(uTime * 29.0 + y * 11.0);
        float alpha = (baseDensity * 0.44 + electricVeins * 0.68 + fresnel * 0.24) * endFade * pulse * clamp(uIntensity, 0.85, 1.55);
        alpha = clamp(alpha, 0.0, 0.88);
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createPlasmaCoreVortexMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uv.y;
        float env = sin(t * 3.14159265);
        pos.x += t * t * 0.03;

        float snapT = floor(uTime * 32.0) * 0.51;
        float twist = sin(uv.x * 25.1327 - t * 20.0 - uTime * 16.0);
        float jag = cos(uv.x * 18.8495 + t * 28.0 + snapT * 6.7);
        pos += normal * (twist * 0.008 + jag * 0.008) * env * (0.7 + uIntensity * 0.4);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      ${VORTEX_COMMON_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.86, y);
        if (endFade <= 0.004) discard;

        vec2 uv1 = vec2(vUv.x * 3.0 - y * 3.8 + uTime * 2.8, y * 5.2 - uTime * 5.1);
        vec2 uv2 = vec2(vUv.x * 5.0 + y * 4.5 - uTime * 3.4, y * 7.0 - uTime * 6.3);

        float r1 = pow(clamp(ridgedLightning(uv1 * 1.9), 0.0, 1.0), 3.0);
        float r2 = pow(clamp(ridgedLightning(uv2 * 2.3 + vec2(floor(uTime * 30.0) * 0.19, 0.0)), 0.0, 1.0), 4.2);

        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float coreBand = 0.45 + 0.55 * pow(1.0 - clamp(ndv, 0.0, 1.0), 1.15);

        // Extra-concentrated plasma energy near base & blade heart
        float baseSurge = mix(1.22, 0.85, y);
        float energy = clamp((r1 * 0.9 + r2 * 1.25 + 0.16) * coreBand * baseSurge, 0.0, 1.4);

        vec3 cyanRim = vec3(0.22, 0.78, 1.0);
        vec3 goldPlasma = vec3(1.0, 0.86, 0.18);
        vec3 whiteSpark = vec3(1.0, 1.0, 0.94);

        vec3 col = mix(cyanRim, goldPlasma, smoothstep(0.22, 0.7, energy));
        col = mix(col, whiteSpark, smoothstep(0.68, 1.12, energy));

        float flicker = 0.84 + 0.16 * sin(uTime * 37.0 + y * 15.0);
        float alpha = clamp(energy * 0.74 * endFade * flicker * clamp(uIntensity, 0.9, 1.6), 0.0, 0.95);
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col * 1.12, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createVortexCollarMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      ${VORTEX_COMMON_GLSL}

      void main() {
        float edgeY = sin(vUv.y * 3.14159265);
        vec2 suv = vec2(vUv.x * 6.0 - uTime * 4.2, vUv.y * 2.2 - uTime * 3.0);
        float streak = pow(clamp(ridgedLightning(suv * 2.1), 0.0, 1.0), 2.8);
        float spokes = 0.5 + 0.5 * sin(vUv.x * 37.6991 - uTime * 16.0);
        float glow = clamp((streak * 1.15 + spokes * 0.25) * edgeY, 0.0, 1.0);
        if (glow < 0.08) discard;

        vec3 col = mix(vec3(0.22, 0.78, 1.0), vec3(1.0, 0.88, 0.22), smoothstep(0.25, 0.75, glow));
        col = mix(col, vec3(1.0, 1.0, 0.95), smoothstep(0.7, 0.96, glow));

        gl_FragColor = vec4(col, clamp(glow * 0.82 * uIntensity, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function buildJaggedHelixCurve(
  turns: number,
  rStart: number,
  rEnd: number,
  phaseOffset: number,
  jaggedAmp: number,
  yMin: number,
  yMax: number
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const count = 30;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = phaseOffset + t * Math.PI * 2 * turns;
    const env = 0.3 + Math.sin(t * Math.PI) * 0.7;
    const jag =
      jaggedAmp > 0
        ? (Math.sin(i * 3.35 + phaseOffset) * 0.65 + Math.cos(i * 6.1 + phaseOffset * 1.7) * 0.35) *
          jaggedAmp *
          env
        : 0;
    const rad = THREE.MathUtils.lerp(rStart, rEnd, t) + jag;
    const y = THREE.MathUtils.lerp(yMin, yMax, t);
    const soriX = t * t * 0.03;
    pts.push(new THREE.Vector3(Math.cos(angle) * rad + soriX, y, Math.sin(angle) * rad));
  }
  return new THREE.CatmullRomCurve3(pts);
}

interface ThunderBladeAuraRuntime {
  outerVortexMat: THREE.ShaderMaterial;
  innerPlasmaMat: THREE.ShaderMaterial;
  collarMat: THREE.ShaderMaterial;
  innerRibbonsGroup: THREE.Group;
  outerRibbonsGroup: THREE.Group;
  collarGroup: THREE.Group;
  plumeGroup: THREE.Group;
  arcCoreInstMesh: THREE.InstancedMesh;
  arcInkInstMesh: THREE.InstancedMesh;
  sparkShardInstMesh: THREE.InstancedMesh;
  plumeMeshes: THREE.Mesh[];
}

export function createThunderBladeAuraGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'katana_thunder_vortex_aura';
  // Centered on the Thunder Nichirin blade (spans local y in [-0.62, +0.68])
  group.position.set(0.024, 0.71, 0);

  // 1. Dense Counter-Rotating Vortex Sheaths (Outer Storm Mantle + Inner Plasma Core)
  const outerVortexMat = createStormVortexOuterMaterial();
  const outerVortexGeo = new THREE.CylinderGeometry(0.056, 0.132, 1.32, 26, 26, true);
  const outerVortexMesh = new THREE.Mesh(outerVortexGeo, outerVortexMat);
  outerVortexMesh.position.y = 0.03;
  outerVortexMesh.renderOrder = 4;
  group.add(outerVortexMesh);

  const innerPlasmaMat = createPlasmaCoreVortexMaterial();
  const innerPlasmaGeo = new THREE.CylinderGeometry(0.034, 0.084, 1.26, 24, 24, true);
  const innerPlasmaMesh = new THREE.Mesh(innerPlasmaGeo, innerPlasmaMat);
  innerPlasmaMesh.position.y = 0.025;
  innerPlasmaMesh.renderOrder = 5;
  group.add(innerPlasmaMesh);

  // 2. Sculpted Thick Swirling Helical Energy Ribbons (2 Inner Gold/White + 2 Outer Electric-Cyan)
  const sumiInkMat = new THREE.MeshBasicMaterial({
    color: 0x070a14,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const goldRibbonMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const whiteCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfffef2,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const cyanRibbonMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const innerRibbonsGroup = new THREE.Group();
  [0, Math.PI].forEach((ph) => {
    const curve = buildJaggedHelixCurve(2.85, 0.098, 0.054, ph, 0.022, -0.58, 0.65);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0155, 5, false), sumiInkMat);
    const goldTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0108, 5, false), goldRibbonMat);
    const whiteFilament = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 36, 0.0046, 4, false),
      whiteCoreMat
    );
    inkTube.renderOrder = 4;
    goldTube.renderOrder = 5;
    whiteFilament.renderOrder = 6;
    innerRibbonsGroup.add(inkTube, goldTube, whiteFilament);
  });
  group.add(innerRibbonsGroup);

  const outerRibbonsGroup = new THREE.Group();
  [Math.PI * 0.5, Math.PI * 1.5].forEach((ph) => {
    const curve = buildJaggedHelixCurve(2.15, 0.138, 0.082, ph, 0.028, -0.60, 0.63);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.014, 5, false), sumiInkMat);
    const cyanTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.0096, 5, false), cyanRibbonMat);
    inkTube.renderOrder = 4;
    cyanTube.renderOrder = 5;
    outerRibbonsGroup.add(inkTube, cyanTube);
  });
  group.add(outerRibbonsGroup);

  // 3. Swirling Energy Vortex Collar Rings (feeding upward energy from Habaki/Tsuba)
  const collarMat = createVortexCollarMaterial();
  const collarGroup = new THREE.Group();
  const collarSpecs = [
    { y: -0.54, rTop: 0.145, rBot: 0.072, h: 0.15, tiltX: 0.12, tiltZ: -0.08 },
    { y: -0.18, rTop: 0.128, rBot: 0.095, h: 0.13, tiltX: -0.14, tiltZ: 0.11 },
    { y: 0.22, rTop: 0.096, rBot: 0.072, h: 0.11, tiltX: 0.1, tiltZ: 0.12 },
  ];
  collarSpecs.forEach((cs) => {
    const collarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(cs.rTop, cs.rBot, cs.h, 20, 1, true),
      collarMat
    );
    collarMesh.position.set(0.006, cs.y, 0);
    collarMesh.rotation.set(cs.tiltX, 0, cs.tiltZ);
    collarMesh.renderOrder = 5;
    collarGroup.add(collarMesh);
  });
  group.add(collarGroup);

  // 4. Live-Snapping 3D Jagged Electric Arcs (Additive Plasma Core + Sumi-e Ink Outline on Leaders)
  const arcSegGeo = new THREE.CylinderGeometry(0.0095, 0.0075, 1.0, 5, 1, false);
  const arcCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const arcCoreInstMesh = new THREE.InstancedMesh(arcSegGeo, arcCoreMat, TOTAL_ARC_SEGS);
  arcCoreInstMesh.frustumCulled = false;
  arcCoreInstMesh.renderOrder = 7;
  arcCoreInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  arcCoreInstMesh.setColorAt(0, _pColor.setHex(0xfde047));
  if (arcCoreInstMesh.instanceColor) {
    arcCoreInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  group.add(arcCoreInstMesh);

  const arcInkMat = new THREE.MeshBasicMaterial({
    color: 0x070a14,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  const arcInkInstMesh = new THREE.InstancedMesh(arcSegGeo, arcInkMat, TOTAL_INK_SEGS);
  arcInkInstMesh.frustumCulled = false;
  arcInkInstMesh.renderOrder = 6;
  arcInkInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(arcInkInstMesh);

  // 5. Dense Orbiting Ukiyo-e Lightning Plumes + Rising Spiral Electric Spark Shards
  const plumeGroup = new THREE.Group();
  const plumeMat = new THREE.MeshBasicMaterial({
    map: getRichThunderPlumeTexture(),
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const plumeGeo = new THREE.PlaneGeometry(0.16, 0.36);
  const plumeMeshes: THREE.Mesh[] = [];
  for (let wi = 0; wi < 12; wi++) {
    const ang = (wi / 12) * Math.PI * 2 + (wi % 2) * 0.25;
    const frac = wi / 11;
    const rad = THREE.MathUtils.lerp(0.125, 0.082, frac) + (wi % 3) * 0.018;
    const baseY = -0.52 + frac * 1.12;
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    plume.rotation.y = -ang + Math.PI * 0.5;
    plume.rotation.z = (wi % 2 === 0 ? 1 : -1) * 0.26;
    plume.renderOrder = 6;
    plume.userData.baseY = baseY;
    plume.userData.baseRad = rad;
    plume.userData.baseAng = ang;
    plume.userData.phase = wi * 1.37;
    plumeGroup.add(plume);
    plumeMeshes.push(plume);
  }
  group.add(plumeGroup);

  const shardGeo = new THREE.OctahedronGeometry(0.017, 0);
  shardGeo.scale(0.52, 2.5, 0.52);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sparkShardInstMesh = new THREE.InstancedMesh(shardGeo, shardMat, SPARK_SHARD_COUNT);
  sparkShardInstMesh.frustumCulled = false;
  sparkShardInstMesh.renderOrder = 7;
  sparkShardInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkShardInstMesh.setColorAt(0, _pColor.setHex(0xfde047));
  if (sparkShardInstMesh.instanceColor) {
    sparkShardInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  group.add(sparkShardInstMesh);

  const runtime: ThunderBladeAuraRuntime = {
    outerVortexMat,
    innerPlasmaMat,
    collarMat,
    innerRibbonsGroup,
    outerRibbonsGroup,
    collarGroup,
    plumeGroup,
    arcCoreInstMesh,
    arcInkInstMesh,
    sparkShardInstMesh,
    plumeMeshes,
  };
  group.userData.thunderAuraRuntime = runtime;

  return group;
}

/**
 * Updates the dense Thunder Nichirin blade vortex & crackling 3D electric arcs in-place (zero GC).
 * @param auraGroup The group created by createThunderBladeAuraGroup()
 * @param elapsed Total elapsed time in seconds
 * @param intensityBoost 1.0 at idle, up to ~1.75 during attacks, dashes, breathing, or Thunder skills
 */
export function updateThunderBladeAuraGroup(
  auraGroup: THREE.Group | undefined,
  elapsed: number,
  intensityBoost = 1.0
): void {
  if (!auraGroup?.visible) return;
  const rt = auraGroup.userData.thunderAuraRuntime as ThunderBladeAuraRuntime | undefined;
  if (!rt) return;

  const boost = THREE.MathUtils.clamp(intensityBoost, 0.9, 1.85);
  const boostScale = 0.85 + boost * 0.22;

  // 1. Update GLSL Vortex Sheath & Collar Uniforms
  rt.outerVortexMat.uniforms.uTime.value = elapsed * (0.92 + boost * 0.25);
  rt.outerVortexMat.uniforms.uIntensity.value = boost;
  rt.innerPlasmaMat.uniforms.uTime.value = elapsed * (0.95 + boost * 0.3);
  rt.innerPlasmaMat.uniforms.uIntensity.value = boost;
  rt.collarMat.uniforms.uTime.value = elapsed * (1.0 + boost * 0.32);
  rt.collarMat.uniforms.uIntensity.value = boost;

  // 2. Counter-rotate sculpted inner/outer vortex ribbons + pulsing energy churn
  rt.innerRibbonsGroup.rotation.y = elapsed * (8.6 + boost * 2.2);
  const innerPulse = 0.96 + Math.sin(elapsed * 22.0) * 0.065 * boost;
  rt.innerRibbonsGroup.scale.set(innerPulse, 1.0, innerPulse);

  rt.outerRibbonsGroup.rotation.y = -elapsed * (5.4 + boost * 1.5);
  const outerPulse = 0.98 + Math.cos(elapsed * 17.5 + 0.8) * 0.08 * boost;
  rt.outerRibbonsGroup.scale.set(outerPulse, 1.0, outerPulse);

  // Rotate storm collars rapidly
  const collarChildren = rt.collarGroup.children;
  for (let c = 0; c < collarChildren.length; c++) {
    const collar = collarChildren[c];
    collar.rotation.y = elapsed * (c % 2 === 0 ? 9.4 : -7.8) * (0.85 + boost * 0.2);
    const cs = (0.94 + Math.sin(elapsed * 24.0 + c * 2.1) * 0.1) * boostScale;
    collar.scale.set(cs, 0.95 + Math.cos(elapsed * 19.0 + c) * 0.12, cs);
  }

  // 3. Orbiting crackling lightning plumes (fast churning spiral + crisp flutter)
  rt.plumeGroup.rotation.y = elapsed * (6.4 + boost * 1.8);
  const plumes = rt.plumeMeshes;
  for (let i = 0; i < plumes.length; i++) {
    const ch = plumes[i];
    const baseY = Number(ch.userData.baseY);
    const baseRad = Number(ch.userData.baseRad);
    const baseAng = Number(ch.userData.baseAng);
    const phase = Number(ch.userData.phase);
    const wave = Math.sin(elapsed * 19.5 + phase);
    const rCur = baseRad * boostScale + wave * 0.022;
    ch.position.set(
      Math.cos(baseAng) * rCur,
      baseY + Math.cos(elapsed * 15.0 + phase * 0.8) * 0.055,
      Math.sin(baseAng) * rCur
    );
    const sx = (0.92 + Math.sin(elapsed * 27.0 + phase) * 0.22) * boostScale;
    const sy = 0.94 + Math.cos(elapsed * 21.0 + phase) * 0.2;
    ch.scale.set(sx, sy, 1);
  }

  // 4. Live-Snapping 3D Jagged Electric Arcs (14 arcs x 6 segments = 84 instanced bolts!)
  let coreWrite = 0;
  let inkWrite = 0;

  for (let a = 0; a < ARC_COUNT; a++) {
    // Staggered snappy refresh cadence (24-38 Hz) so arcs crackle like real Demon Slayer lightning
    const hz = 24 + (a % 5) * 3.5;
    const tick = Math.floor(elapsed * hz + a * 3.17);
    const seed = tick * 19.37 + a * 73.13;

    // Brief organic blink-outs on outer secondary arcs so electricity dances organically instead of looking static
    const isVisibleArc = a < 8 || hash11(seed + 1.1) > 0.24;
    const arcIsTsubaCrown = a >= 6 && a < 10;
    const arcIsOuterCorona = a >= 10;

    let y0: number;
    let y1: number;
    let ang0: number;
    let ang1: number;
    let rad0: number;
    let rad1: number;
    let jaggedAmp: number;
    let baseThickness: number;

    if (arcIsTsubaCrown) {
      // Violent discharge erupting near the lightning-wheel tsuba/habaki up into lower/mid blade
      y0 = -0.58 + hash11(seed + 2.3) * 0.14;
      y1 = y0 + 0.26 + hash11(seed + 3.7) * 0.34;
      ang0 = hash11(seed + 4.9) * Math.PI * 2;
      ang1 = ang0 + (hash11(seed + 5.1) > 0.5 ? 1 : -1) * (0.9 + hash11(seed + 6.4) * 1.45);
      rad0 = 0.09 + hash11(seed + 7.2) * 0.055;
      rad1 = (0.125 + hash11(seed + 8.6) * 0.075) * boostScale;
      jaggedAmp = (0.048 + hash11(seed + 9.3) * 0.032) * boostScale;
      baseThickness = (0.95 + hash11(seed + 10.1) * 0.42) * boostScale;
    } else if (arcIsOuterCorona) {
      // Wide outer corona lightning arcs crackling between vortex ribs
      y0 = -0.46 + hash11(seed + 2.3) * 0.88;
      y1 = THREE.MathUtils.clamp(y0 + (hash11(seed + 3.7) - 0.35) * 0.55, -0.56, 0.68);
      ang0 = hash11(seed + 4.9) * Math.PI * 2;
      ang1 = ang0 + (hash11(seed + 5.1) > 0.5 ? 1 : -1) * (1.2 + hash11(seed + 6.4) * 1.8);
      rad0 = (0.125 + hash11(seed + 7.2) * 0.065) * boostScale;
      rad1 = (0.12 + hash11(seed + 8.6) * 0.075) * boostScale;
      jaggedAmp = (0.052 + hash11(seed + 9.3) * 0.038) * boostScale;
      baseThickness = (0.72 + hash11(seed + 10.1) * 0.38) * boostScale;
    } else {
      // 6 Primary Spiral-Leaping Blade Leader Bolts wrapping powerfully from base to tip
      const spanStart = -0.56 + (a / 6) * 0.54 + (hash11(seed + 2.3) - 0.5) * 0.14;
      y0 = THREE.MathUtils.clamp(spanStart, -0.58, 0.25);
      y1 = THREE.MathUtils.clamp(y0 + 0.38 + hash11(seed + 3.7) * 0.34, -0.1, 0.69);
      ang0 = (a / 6) * Math.PI * 2 + elapsed * 4.2 + hash11(seed + 4.9) * 1.1;
      ang1 = ang0 + (a % 2 === 0 ? 1 : -1) * (1.35 + hash11(seed + 6.4) * 1.4);
      const t0 = THREE.MathUtils.clamp((y0 + 0.6) / 1.3, 0, 1);
      const t1 = THREE.MathUtils.clamp((y1 + 0.6) / 1.3, 0, 1);
      rad0 = THREE.MathUtils.lerp(0.115, 0.068, t0) * boostScale;
      rad1 = THREE.MathUtils.lerp(0.135, 0.072, t1) * boostScale;
      jaggedAmp = (0.056 + hash11(seed + 9.3) * 0.036) * boostScale;
      baseThickness = (1.12 + hash11(seed + 10.1) * 0.48) * boostScale;
    }

    // Color snaps rapidly among incandescent white, blazing thunder gold, and electric cyan
    const colRoll = hash11(seed + 11.7);
    const boltHex =
      colRoll > 0.72
        ? 0xffffff
        : colRoll > 0.32
        ? 0xfde047
        : colRoll > 0.12
        ? 0x38bdf8
        : 0x7dd3fc;
    _pColor.setHex(boltHex);

    const tStart = THREE.MathUtils.clamp((y0 + 0.6) / 1.3, 0, 1);
    const tEnd = THREE.MathUtils.clamp((y1 + 0.6) / 1.3, 0, 1);
    _pStart.set(Math.cos(ang0) * rad0 + tStart * tStart * 0.03, y0, Math.sin(ang0) * rad0);
    _pEnd.set(Math.cos(ang1) * rad1 + tEnd * tEnd * 0.03, y1, Math.sin(ang1) * rad1);

    _pAxisDir.subVectors(_pEnd, _pStart);
    const totalLen = _pAxisDir.length();
    if (!isVisibleArc || totalLen < 0.025) {
      // Collapse unused segments cleanly to zero scale
      _pScale.set(0, 0, 0);
      _pMat4.compose(_pStart, _pQuat.identity(), _pScale);
      for (let s = 0; s < SEGS_PER_ARC; s++) {
        rt.arcCoreInstMesh.setMatrixAt(coreWrite++, _pMat4);
        if (a < PRIMARY_INK_ARC_COUNT) {
          rt.arcInkInstMesh.setMatrixAt(inkWrite++, _pMat4);
        }
      }
      continue;
    }

    _pAxisDir.divideScalar(totalLen);
    if (Math.abs(_pAxisDir.y) < 0.9) {
      _pPerp1.crossVectors(_pAxisDir, _yAxis).normalize();
    } else {
      _pPerp1.crossVectors(_pAxisDir, _xAxis).normalize();
    }
    _pPerp2.crossVectors(_pAxisDir, _pPerp1).normalize();

    _pPrev.copy(_pStart);
    for (let s = 1; s <= SEGS_PER_ARC; s++) {
      const f = s / SEGS_PER_ARC;
      if (s < SEGS_PER_ARC) {
        // Bow outward around the blade cylinder so arcs NEVER slice flat through the steel!
        const angMid = THREE.MathUtils.lerp(ang0, ang1, f);
        const yMid = THREE.MathUtils.lerp(y0, y1, f);
        const env = Math.sin(f * Math.PI);
        const bowRad =
          THREE.MathUtils.lerp(rad0, rad1, f) + env * (0.024 + jaggedAmp * 0.52);
        const tMid = THREE.MathUtils.clamp((yMid + 0.6) / 1.3, 0, 1);
        _pNext.set(
          Math.cos(angMid) * bowRad + tMid * tMid * 0.03,
          yMid,
          Math.sin(angMid) * bowRad
        );
        const j1 = (hash11(seed + s * 13.1) - 0.5) * 2.0;
        const j2 = (hash11(seed + s * 29.7) - 0.5) * 2.0;
        _pNext.addScaledVector(_pPerp1, j1 * jaggedAmp * env);
        _pNext.addScaledVector(_pPerp2, j2 * jaggedAmp * env);
      } else {
        _pNext.copy(_pEnd);
      }

      _pSegVec.subVectors(_pNext, _pPrev);
      const segLen = _pSegVec.length();
      if (segLen > 0.004) {
        _pSegVec.divideScalar(segLen);
        _pQuat.setFromUnitVectors(_yAxis, _pSegVec);
        _pMid.addVectors(_pPrev, _pNext).multiplyScalar(0.5);

        const taper = 0.62 + Math.sin(f * Math.PI) * 0.58;
        const thick = baseThickness * taper;
        _pScale.set(thick, segLen * 1.12, thick);
        _pMat4.compose(_pMid, _pQuat, _pScale);
        rt.arcCoreInstMesh.setMatrixAt(coreWrite, _pMat4);
        rt.arcCoreInstMesh.setColorAt(coreWrite, _pColor);
        coreWrite++;

        if (a < PRIMARY_INK_ARC_COUNT) {
          _pScale.set(thick * 1.58, segLen * 1.08, thick * 1.58);
          _pMat4.compose(_pMid, _pQuat, _pScale);
          rt.arcInkInstMesh.setMatrixAt(inkWrite++, _pMat4);
        }
      } else {
        _pScale.set(0, 0, 0);
        _pMat4.compose(_pPrev, _pQuat.identity(), _pScale);
        rt.arcCoreInstMesh.setMatrixAt(coreWrite++, _pMat4);
        if (a < PRIMARY_INK_ARC_COUNT) {
          rt.arcInkInstMesh.setMatrixAt(inkWrite++, _pMat4);
        }
      }

      _pPrev.copy(_pNext);
    }
  }

  rt.arcCoreInstMesh.instanceMatrix.needsUpdate = true;
  if (rt.arcCoreInstMesh.instanceColor) {
    rt.arcCoreInstMesh.instanceColor.needsUpdate = true;
  }
  rt.arcInkInstMesh.instanceMatrix.needsUpdate = true;

  // 5. Rising Spiral Electric Spark Shards whipping continuously from Tsuba -> Kissaki
  for (let i = 0; i < SPARK_SHARD_COUNT; i++) {
    const speed = 1.05 + (i % 4) * 0.28 + boost * 0.35;
    const cycle = (elapsed * speed + i * 0.237) % 1.0;
    const env = Math.sin(cycle * Math.PI);
    const y = -0.58 + cycle * 1.28;
    const ang = cycle * Math.PI * 5.2 + i * 1.7 + elapsed * 3.6;
    const rad =
      (THREE.MathUtils.lerp(0.145, 0.088, cycle) + Math.sin(elapsed * 22.0 + i * 3.1) * 0.025) *
      boostScale;
    const soriX = cycle * cycle * 0.03;

    _pMid.set(Math.cos(ang) * rad + soriX, y, Math.sin(ang) * rad);

    // Orient shard along upward helical tangent
    _pSegVec.set(-Math.sin(ang) * 0.65, 1.0, Math.cos(ang) * 0.65).normalize();
    _pQuat.setFromUnitVectors(_yAxis, _pSegVec);

    const sAmp = env * (0.78 + hash11(Math.floor(elapsed * 28.0) + i * 7.1) * 0.55) * boostScale;
    _pScale.set(sAmp, sAmp * (1.1 + boost * 0.35), sAmp);
    _pMat4.compose(_pMid, _pQuat, _pScale);
    rt.sparkShardInstMesh.setMatrixAt(i, _pMat4);

    const shardCol =
      i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xfde047 : 0x38bdf8;
    _pColor.setHex(shardCol);
    rt.sparkShardInstMesh.setColorAt(i, _pColor);
  }
  rt.sparkShardInstMesh.instanceMatrix.needsUpdate = true;
  if (rt.sparkShardInstMesh.instanceColor) {
    rt.sparkShardInstMesh.instanceColor.needsUpdate = true;
  }
}

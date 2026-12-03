import * as THREE from 'three';
import { BreathingStyleId } from '../types/game';

export type GroundSurfaceKind = 'grass' | 'dirt' | 'stone' | 'sand' | 'wood';

export type KatanaGroundStrikeKind =
  | 'light_1'
  | 'light_2'
  | 'light_3'
  | 'combo_finisher'
  | 'heavy'
  | 'running'
  | 'jump_slam'
  | 'guard_counter'
  | 'riposte';

export interface GroundCombatVfxSystem {
  spawnFootstepDust: (
    x: number,
    y: number,
    z: number,
    moveDirX: number,
    moveDirZ: number,
    speed: number,
    isSprinting: boolean,
    footSide: -1 | 1,
    surface: GroundSurfaceKind,
    wetness: number
  ) => void;
  spawnSkidSpray: (
    x: number,
    y: number,
    z: number,
    velX: number,
    velZ: number,
    surface: GroundSurfaceKind,
    wetness: number
  ) => void;
  spawnThunderRollGroundKickup: (
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    stage: 'launch' | 'dash' | 'skid',
    surface: GroundSurfaceKind,
    wetness: number
  ) => void;
  spawnLandingImpact: (
    x: number,
    y: number,
    z: number,
    impactStrength: number,
    surface: GroundSurfaceKind,
    wetness: number
  ) => void;
  spawnKatanaGroundStrike: (
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdZ: number,
    kind: KatanaGroundStrikeKind,
    surface: GroundSurfaceKind,
    wetness: number,
    breathingStyle: BreathingStyleId | null,
    weaponKind?: 'katana' | 'axe' | 'fists'
  ) => void;
  spawnHeavyImpactBurst: (
    x: number,
    y: number,
    z: number,
    hitDirX: number,
    hitDirZ: number,
    isHeavy: boolean,
    weaponKind: 'katana' | 'axe' | 'fists',
    breathingStyle: BreathingStyleId | null
  ) => void;
  spawnEntitySpawnVfx: (
    x: number,
    y: number,
    z: number,
    kind: 'oni' | 'lower_moon' | 'hunter' | 'hashira' | 'player',
    accentHex?: number | null
  ) => void;
  update: (
    dt: number,
    isNight: boolean,
    rainMix: number,
    getGroundY: (x: number, z: number) => number
  ) => void;
  setEnabled: (enabled: boolean, lowDensity?: boolean) => void;
  dispose: () => void;
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  rot: number;
  rotSpeed: number;
  baseAlpha: number;
  r: number;
  g: number;
  b: number;
}

interface ClodParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  bounced: boolean;
  isSpark: boolean;
}

interface BladeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxLife: number;
  scale: number;
  flutterPhase: number;
}

interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  maxLife: number;
  startRadius: number;
  endRadius: number;
  riseHeight: number;
  rot: number;
  rotSpeed: number;
  baseAlpha: number;
  r: number;
  g: number;
  b: number;
}

const MAX_DUST = 320;
const MAX_CLODS = 260;
const MAX_BLADES = 180;
const MAX_RINGS = 32;

interface SurfacePalette {
  dust: number[];
  clods: number[];
  blades: number[];
  hasGrass: boolean;
  hasSparks: boolean;
}

const SURFACE_PALETTES: Record<GroundSurfaceKind, SurfacePalette> = {
  grass: {
    dust: [0xc7b99e, 0xb7a68a, 0xd4c8b0, 0x9e9278],
    clods: [0x6b533b, 0x574431, 0x7d6850, 0x69645d],
    blades: [0x4c7c34, 0x5f913d, 0x3d692a, 0x8a8f41],
    hasGrass: true,
    hasSparks: false,
  },
  dirt: {
    dust: [0xd2ba95, 0xc3a67f, 0xdecbb0, 0xb0926c],
    clods: [0x7c5f42, 0x674e36, 0x8f7254, 0x6f685e],
    blades: [0x8c7a49, 0x6c7c3d, 0x9b8455],
    hasGrass: false,
    hasSparks: false,
  },
  stone: {
    dust: [0xcbd0d6, 0xb4bcc5, 0xdde1e6, 0x9da5ae],
    clods: [0x7b828a, 0x646b73, 0x949ba3, 0x555c64],
    blades: [0x788274],
    hasGrass: false,
    hasSparks: true,
  },
  sand: {
    dust: [0xe3d1ae, 0xd8c39b, 0xeee1c4, 0xcab187],
    clods: [0xc7ab7c, 0xb59768, 0xd4bb91, 0x9e845c],
    blades: [0xb09d6e],
    hasGrass: false,
    hasSparks: false,
  },
  wood: {
    dust: [0xd9ccb6, 0xc9b99f, 0xe4dac8],
    clods: [0x8c6d4c],
    blades: [0xa68b5b],
    hasGrass: false,
    hasSparks: false,
  },
};

function getBreathingAccentHex(style: BreathingStyleId | null): number | null {
  if (!style) return null;
  const s = style.toLowerCase();
  if (s.includes('water') || s.includes('agua')) return 0x7dd3fc;
  if (s.includes('flame') || s.includes('chama') || s.includes('sun') || s.includes('sol')) return 0xfb923c;
  if (s.includes('thunder') || s.includes('trovao')) return 0xfde047;
  if (s.includes('wind') || s.includes('vento')) return 0x86efac;
  if (s.includes('mist') || s.includes('nevoa')) return 0xcbd5e1;
  if (s.includes('insect') || s.includes('inseto')) return 0xd8b4fe;
  if (s.includes('beast') || s.includes('fera')) return 0x93c5fd;
  if (s.includes('stone') || s.includes('pedra')) return 0xd6d3d1;
  if (s.includes('serpent') || s.includes('serpente')) return 0xc4b5fd;
  if (s.includes('love') || s.includes('amor')) return 0xf9a8d4;
  return null;
}

function createSoftDustPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const lobes = [
      { x: 0.5, y: 0.5, r: 0.34, a: 0.86 },
      { x: 0.33, y: 0.52, r: 0.25, a: 0.78 },
      { x: 0.67, y: 0.52, r: 0.24, a: 0.78 },
      { x: 0.45, y: 0.35, r: 0.23, a: 0.76 },
      { x: 0.57, y: 0.37, r: 0.21, a: 0.74 },
      { x: 0.51, y: 0.65, r: 0.22, a: 0.7 },
    ];

    // 1. Crisp Ufotable / anime cel-shaded silhouette shadow rim behind the smoke lobes
    for (const l of lobes) {
      const cx = l.x * size;
      const cy = l.y * size + size * 0.025;
      const rad = l.r * size * 1.07;
      const rim = ctx.createRadialGradient(cx, cy, rad * 0.45, cx, cy, rad);
      rim.addColorStop(0.0, 'rgba(26, 30, 42, 0.28)');
      rim.addColorStop(0.75, 'rgba(22, 26, 36, 0.24)');
      rim.addColorStop(1.0, 'rgba(22, 26, 36, 0.0)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Clean cel-toned anime cloud lobes with crisp internal highlight
    for (const l of lobes) {
      const cx = l.x * size;
      const cy = l.y * size;
      const rad = l.r * size;
      const grad = ctx.createRadialGradient(cx - rad * 0.14, cy - rad * 0.18, rad * 0.08, cx, cy, rad);
      grad.addColorStop(0.0, `rgba(255, 255, 255, ${l.a})`);
      grad.addColorStop(0.58, `rgba(246, 248, 252, ${l.a * 0.88})`);
      grad.addColorStop(0.84, `rgba(218, 224, 234, ${l.a * 0.55})`);
      grad.addColorStop(1.0, 'rgba(205, 212, 224, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Hand-drawn anime ink-curl accent arcs inside the cloud puff
    ctx.strokeStyle = 'rgba(24, 28, 38, 0.24)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(size * 0.46, size * 0.45, size * 0.17, Math.PI * 0.9, Math.PI * 1.78);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(size * 0.6, size * 0.53, size * 0.13, -Math.PI * 0.25, Math.PI * 0.58);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShockwaveRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const c = size * 0.5;

    // 1. Soft translucent compressed-air pressure front (never solid or dark)
    const baseGrad = ctx.createRadialGradient(c, c, size * 0.14, c, c, size * 0.49);
    baseGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    baseGrad.addColorStop(0.38, 'rgba(236, 246, 255, 0.06)');
    baseGrad.addColorStop(0.64, 'rgba(248, 252, 255, 0.34)');
    baseGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.58)');
    baseGrad.addColorStop(0.86, 'rgba(232, 244, 255, 0.24)');
    baseGrad.addColorStop(1.0, 'rgba(220, 238, 255, 0.0)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(c, c, size * 0.49, 0, Math.PI * 2);
    ctx.fill();

    // 2. High-velocity radial air-shear wind streaks bursting outward
    ctx.save();
    ctx.translate(c, c);
    const streakCount = 42;
    for (let i = 0; i < streakCount; i++) {
      const ang = (i / streakCount) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05;
      const innerR = size * (0.16 + (i % 5) * 0.032);
      const outerR = size * (0.43 + (i % 3) * 0.028);
      const width = 1.6 + (i % 4) * 1.1;
      const alpha = 0.22 + (i % 5) * 0.095;

      ctx.save();
      ctx.rotate(ang);
      const sGrad = ctx.createLinearGradient(innerR, 0, outerR, 0);
      sGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
      sGrad.addColorStop(0.35, `rgba(244, 250, 255, ${alpha * 0.65})`);
      sGrad.addColorStop(0.75, `rgba(255, 255, 255, ${alpha})`);
      sGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

      ctx.strokeStyle = sGrad;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // Slight aerodynamic curve along each wind filament
      ctx.moveTo(innerR, 0);
      ctx.quadraticCurveTo((innerR + outerR) * 0.52, (i % 2 === 0 ? 1 : -1) * 4.5, outerR, (i % 2 === 0 ? 1 : -1) * 2.5);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Wispy tangential wind-vortex arcs breaking up the circular edge naturally
    for (let a = 0; a < 18; a++) {
      const startA = (a / 18) * Math.PI * 2 + (a % 3) * 0.14;
      const spanA = 0.24 + (a % 4) * 0.09;
      const rad = size * (0.31 + (a % 5) * 0.03);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + (a % 4) * 0.08})`;
      ctx.lineWidth = 2.4 + (a % 3) * 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rad, startA, startA + spanA);
      ctx.stroke();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createIrregularClodGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.085, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const jitter = 0.8 + 0.34 * Math.abs(Math.sin(x * 37.1 + y * 51.3 + z * 29.7));
    pos.setXYZ(i, x * jitter, y * jitter * 0.82, z * jitter);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createGrassBladeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const vertices = new Float32Array([
    -0.028, 0.0, 0.0,
    0.028, 0.0, 0.0,
    0.02, 0.095, 0.015,
    -0.02, 0.095, 0.015,
    0.0, 0.21, 0.048,
  ]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

export function createGroundCombatVfxSystem(scene: THREE.Scene): GroundCombatVfxSystem {
  const _colorScratch = new THREE.Color();
  const _dummy = new THREE.Object3D();

  // =========================================================================
  // 1. SOFT BILLBOARDED VOLUMETRIC GROUND DUST CLOUDS
  // =========================================================================
  const dustTex = createSoftDustPuffTexture();
  const dustBaseQuad = new THREE.PlaneGeometry(1, 1);
  const dustGeo = new THREE.InstancedBufferGeometry();
  if (dustBaseQuad.index) dustGeo.setIndex(dustBaseQuad.index.clone());
  dustGeo.setAttribute('position', dustBaseQuad.attributes.position.clone());
  dustGeo.setAttribute('uv', dustBaseQuad.attributes.uv.clone());
  dustBaseQuad.dispose();
  dustGeo.instanceCount = MAX_DUST;

  const dustPosScaleArr = new Float32Array(MAX_DUST * 4);
  const dustColorAlphaArr = new Float32Array(MAX_DUST * 4);
  const dustRotArr = new Float32Array(MAX_DUST);

  const dustPosScaleAttr = new THREE.InstancedBufferAttribute(dustPosScaleArr, 4);
  dustPosScaleAttr.setUsage(THREE.DynamicDrawUsage);
  const dustColorAlphaAttr = new THREE.InstancedBufferAttribute(dustColorAlphaArr, 4);
  dustColorAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  const dustRotAttr = new THREE.InstancedBufferAttribute(dustRotArr, 1);
  dustRotAttr.setUsage(THREE.DynamicDrawUsage);

  dustGeo.setAttribute('aPosScale', dustPosScaleAttr);
  dustGeo.setAttribute('aColorAlpha', dustColorAlphaAttr);
  dustGeo.setAttribute('aRot', dustRotAttr);

  const dustUniforms = {
    uMap: { value: dustTex },
    uLightMult: { value: 1.0 },
  };

  const dustMat = new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    vertexShader: /* glsl */ `
      attribute vec4 aPosScale;
      attribute vec4 aColorAlpha;
      attribute float aRot;

      varying vec2 vUv;
      varying vec4 vColorAlpha;
      varying float vDist;

      void main() {
        vUv = uv;
        vColorAlpha = aColorAlpha;
        float scale = aPosScale.w;
        float c = cos(aRot);
        float s = sin(aRot);
        vec2 rotPos = vec2(
          position.x * c - position.y * s,
          position.x * s + position.y * c
        ) * scale;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = aPosScale.xyz + camRight * rotPos.x + camUp * rotPos.y;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uLightMult;

      varying vec2 vUv;
      varying vec4 vColorAlpha;
      varying float vDist;

      void main() {
        if (vColorAlpha.a <= 0.005) discard;
        vec4 tex = texture2D(uMap, vUv);
        float alpha = tex.a * vColorAlpha.a * (1.0 - smoothstep(42.0, 88.0, vDist));
        if (alpha <= 0.008) discard;

        // Soft vertical top-to-bottom illumination across each dust puff
        float shade = mix(0.76, 1.08, vUv.y) * uLightMult;
        gl_FragColor = vec4(vColorAlpha.rgb * shade, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const dustMesh = new THREE.Mesh(dustGeo, dustMat);
  dustMesh.frustumCulled = false;
  dustMesh.visible = false;
  scene.add(dustMesh);

  // =========================================================================
  // 2. TUMBLING 3D DIRT CLODS, PEBBLES & STONE CHIPS
  // =========================================================================
  const clodGeo = createIrregularClodGeometry();
  const clodMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const clodMesh = new THREE.InstancedMesh(clodGeo, clodMat, MAX_CLODS);
  clodMesh.frustumCulled = false;
  clodMesh.visible = false;
  scene.add(clodMesh);

  // =========================================================================
  // 3. FLUTTERING TORN GRASS BLADES & DRY LEAF SHREDS
  // =========================================================================
  const bladeGeo = createGrassBladeGeometry();
  const bladeMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const bladeMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, MAX_BLADES);
  bladeMesh.frustumCulled = false;
  bladeMesh.visible = false;
  scene.add(bladeMesh);

  // =========================================================================
  // 4. REALISTIC EXPANDING AIR-GUST SHOCKWAVES (TRUE PER-INSTANCE ALPHA SHADER)
  // =========================================================================
  const ringTex = createShockwaveRingTexture();
  const ringBaseQuad = new THREE.PlaneGeometry(2, 2);
  ringBaseQuad.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.InstancedBufferGeometry();
  if (ringBaseQuad.index) ringGeo.setIndex(ringBaseQuad.index.clone());
  ringGeo.setAttribute('position', ringBaseQuad.attributes.position.clone());
  ringGeo.setAttribute('uv', ringBaseQuad.attributes.uv.clone());
  ringBaseQuad.dispose();
  ringGeo.instanceCount = MAX_RINGS;

  const ringPosScaleArr = new Float32Array(MAX_RINGS * 4);
  const ringColorAlphaArr = new Float32Array(MAX_RINGS * 4);
  const ringRotProgArr = new Float32Array(MAX_RINGS * 2);

  const ringPosScaleAttr = new THREE.InstancedBufferAttribute(ringPosScaleArr, 4);
  ringPosScaleAttr.setUsage(THREE.DynamicDrawUsage);
  const ringColorAlphaAttr = new THREE.InstancedBufferAttribute(ringColorAlphaArr, 4);
  ringColorAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  const ringRotProgAttr = new THREE.InstancedBufferAttribute(ringRotProgArr, 2);
  ringRotProgAttr.setUsage(THREE.DynamicDrawUsage);

  ringGeo.setAttribute('aPosScale', ringPosScaleAttr);
  ringGeo.setAttribute('aColorAlpha', ringColorAlphaAttr);
  ringGeo.setAttribute('aRotProg', ringRotProgAttr);

  const ringUniforms = {
    uMap: { value: ringTex },
    uLightMult: { value: 1.0 },
  };

  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      attribute vec4 aPosScale;
      attribute vec4 aColorAlpha;
      attribute vec2 aRotProg;

      varying vec2 vUv;
      varying vec4 vColorAlpha;
      varying float vProg;

      void main() {
        vUv = uv;
        vColorAlpha = aColorAlpha;
        vProg = aRotProg.y;
        float radius = aPosScale.w;
        float c = cos(aRotProg.x);
        float s = sin(aRotProg.x);
        vec3 local = position;
        // Slight aerodynamic dome lift near the gust rim for 3D air-blast volume
        float radialDist = length(local.xz);
        float rimLift = sin(clamp(radialDist, 0.0, 1.0) * 3.14159) * (0.09 + 0.16 * vProg);
        vec3 worldPos = vec3(
          aPosScale.x + (local.x * c - local.z * s) * radius,
          aPosScale.y + rimLift,
          aPosScale.z + (local.x * s + local.z * c) * radius
        );
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uLightMult;

      varying vec2 vUv;
      varying vec4 vColorAlpha;
      varying float vProg;

      void main() {
        if (vColorAlpha.a <= 0.004) discard;
        vec2 centered = vUv - vec2(0.5);
        float r = length(centered) * 2.0;
        if (r > 0.99) discard;

        // Subtle outward wind-shear UV flow + counter-swirl overlay for lifelike air turbulence
        float ang = atan(centered.y, centered.x);
        vec2 uv1 = vUv;
        vec2 uv2 = vec2(
          0.5 + cos(ang - vProg * 0.95) * (r * 0.48),
          0.5 + sin(ang - vProg * 0.95) * (r * 0.48)
        );
        float t1 = texture2D(uMap, uv1).a;
        float t2 = texture2D(uMap, uv2).a;
        float gustMask = clamp(t1 * 0.72 + t2 * 0.48, 0.0, 1.0);

        // Soft inner clearing as the shockwave expands outward
        float innerClear = smoothstep(0.18 + vProg * 0.42, 0.62 + vProg * 0.25, r);
        float outerSoft = 1.0 - smoothstep(0.84, 0.99, r);
        float alpha = gustMask * innerClear * outerSoft * vColorAlpha.a;
        if (alpha <= 0.006) discard;

        // Luminous air-mist brightness (stays airy & bright even at dusk/night, NEVER black!)
        float airLight = mix(0.68, 1.08, uLightMult);
        vec3 airColor = mix(vColorAlpha.rgb, vec3(0.96, 0.99, 1.0), 0.35) * airLight;
        gl_FragColor = vec4(airColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.frustumCulled = false;
  ringMesh.visible = false;
  scene.add(ringMesh);

  // =========================================================================
  // POOLS (ZERO GC ALLOCATION AT RUNTIME)
  // =========================================================================
  const dustPool: DustParticle[] = Array.from({ length: MAX_DUST }, () => ({
    active: false,
    x: 0,
    y: -99,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    maxLife: 0.5,
    startScale: 0.3,
    endScale: 0.9,
    rot: 0,
    rotSpeed: 0,
    baseAlpha: 0.45,
    r: 0.78,
    g: 0.72,
    b: 0.62,
  }));
  let dustCursor = 0;

  const clodPool: ClodParticle[] = Array.from({ length: MAX_CLODS }, () => ({
    active: false,
    x: 0,
    y: -99,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    age: 0,
    maxLife: 0.6,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    bounced: false,
    isSpark: false,
  }));
  let clodCursor = 0;

  const bladePool: BladeParticle[] = Array.from({ length: MAX_BLADES }, () => ({
    active: false,
    x: 0,
    y: -99,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    age: 0,
    maxLife: 0.75,
    scale: 1,
    flutterPhase: 0,
  }));
  let bladeCursor = 0;

  const ringPool: ShockwaveRing[] = Array.from({ length: MAX_RINGS }, () => ({
    active: false,
    x: 0,
    y: -99,
    z: 0,
    age: 0,
    maxLife: 0.35,
    startRadius: 0.35,
    endRadius: 2.2,
    riseHeight: 0.14,
    rot: 0,
    rotSpeed: 1.4,
    baseAlpha: 0.65,
    r: 0.94,
    g: 0.97,
    b: 1.0,
  }));
  let ringCursor = 0;

  let hasAnyActive = false;
  let clodColorsDirty = false;
  let bladeColorsDirty = false;

  // Initialize hidden matrices & default colors
  _dummy.position.set(0, -99, 0);
  _dummy.scale.setScalar(0);
  _dummy.updateMatrix();
  _colorScratch.setHex(0xb8a68a);
  for (let i = 0; i < MAX_CLODS; i++) {
    clodMesh.setMatrixAt(i, _dummy.matrix);
    clodMesh.setColorAt(i, _colorScratch);
  }
  clodMesh.instanceMatrix.needsUpdate = true;
  if (clodMesh.instanceColor) clodMesh.instanceColor.needsUpdate = true;

  _colorScratch.setHex(0x528238);
  for (let i = 0; i < MAX_BLADES; i++) {
    bladeMesh.setMatrixAt(i, _dummy.matrix);
    bladeMesh.setColorAt(i, _colorScratch);
  }
  bladeMesh.instanceMatrix.needsUpdate = true;
  if (bladeMesh.instanceColor) bladeMesh.instanceColor.needsUpdate = true;

  const emitDust = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    maxLife: number,
    baseAlpha: number,
    hexColor: number,
    wetness: number
  ) => {
    const idx = dustCursor;
    dustCursor = (dustCursor + 1) % MAX_DUST;
    const p = dustPool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxLife = maxLife;
    p.startScale = startScale;
    p.endScale = endScale;
    p.rot = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 2.4;
    p.baseAlpha = baseAlpha * (1.0 - wetness * 0.22);

    _colorScratch.setHex(hexColor);
    if (wetness > 0.05) {
      const darken = 1.0 - wetness * 0.34;
      _colorScratch.multiplyScalar(darken);
    }
    p.r = _colorScratch.r;
    p.g = _colorScratch.g;
    p.b = _colorScratch.b;
    hasAnyActive = true;
    dustMesh.visible = true;
  };

  const emitClod = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxLife: number,
    hexColor: number,
    wetness: number,
    isSpark = false
  ) => {
    const idx = clodCursor;
    clodCursor = (clodCursor + 1) % MAX_CLODS;
    const c = clodPool[idx];
    c.active = true;
    c.x = x;
    c.y = y;
    c.z = z;
    c.vx = vx;
    c.vy = vy;
    c.vz = vz;
    c.rx = Math.random() * Math.PI * 2;
    c.ry = Math.random() * Math.PI * 2;
    c.rz = Math.random() * Math.PI * 2;
    c.vrx = (Math.random() - 0.5) * 18;
    c.vry = (Math.random() - 0.5) * 18;
    c.vrz = (Math.random() - 0.5) * 18;
    c.age = 0;
    c.maxLife = maxLife;
    if (isSpark) {
      c.scaleX = scale * 0.42;
      c.scaleY = scale * 0.42;
      c.scaleZ = scale * 1.65;
    } else {
      c.scaleX = scale * (0.75 + Math.random() * 0.55);
      c.scaleY = scale * (0.62 + Math.random() * 0.48);
      c.scaleZ = scale * (0.75 + Math.random() * 0.55);
    }
    c.bounced = false;
    c.isSpark = isSpark;

    _colorScratch.setHex(hexColor);
    if (!isSpark && wetness > 0.05) {
      _colorScratch.multiplyScalar(1.0 - wetness * 0.38);
    }
    clodMesh.setColorAt(idx, _colorScratch);
    clodColorsDirty = true;
    hasAnyActive = true;
    clodMesh.visible = true;
  };

  const emitBlade = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxLife: number,
    hexColor: number
  ) => {
    const idx = bladeCursor;
    bladeCursor = (bladeCursor + 1) % MAX_BLADES;
    const b = bladePool[idx];
    b.active = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.rx = Math.random() * Math.PI * 2;
    b.ry = Math.random() * Math.PI * 2;
    b.rz = Math.random() * Math.PI * 2;
    b.vrx = (Math.random() - 0.5) * 13;
    b.vry = (Math.random() - 0.5) * 13;
    b.vrz = (Math.random() - 0.5) * 13;
    b.age = 0;
    b.maxLife = maxLife;
    b.scale = scale;
    b.flutterPhase = Math.random() * Math.PI * 2;

    _colorScratch.setHex(hexColor);
    bladeMesh.setColorAt(idx, _colorScratch);
    bladeColorsDirty = true;
    hasAnyActive = true;
    bladeMesh.visible = true;
  };

  const emitShockwaveRing = (
    x: number,
    y: number,
    z: number,
    startRadius: number,
    endRadius: number,
    maxLife: number,
    baseAlpha: number,
    hexColor: number,
    riseHeight = 0.14,
    rotSpeed = 1.65
  ) => {
    const idx = ringCursor;
    ringCursor = (ringCursor + 1) % MAX_RINGS;
    const r = ringPool[idx];
    r.active = true;
    r.x = x;
    r.y = y;
    r.z = z;
    r.age = 0;
    r.maxLife = maxLife;
    r.startRadius = startRadius;
    r.endRadius = endRadius;
    r.riseHeight = riseHeight;
    r.rot = Math.random() * Math.PI * 2;
    r.rotSpeed = rotSpeed;
    r.baseAlpha = baseAlpha;
    _colorScratch.setHex(hexColor);
    r.r = _colorScratch.r;
    r.g = _colorScratch.g;
    r.b = _colorScratch.b;
    hasAnyActive = true;
    ringMesh.visible = true;
  };

  let vfxEnabled = true;
  let vfxLowDensity = false;

  const setEnabled = (enabled: boolean, lowDensity = false) => {
    vfxLowDensity = lowDensity;
    if (vfxEnabled === enabled) return;
    vfxEnabled = enabled;
    if (!enabled) {
      dustMesh.visible = false;
      clodMesh.visible = false;
      bladeMesh.visible = false;
      ringMesh.visible = false;
      hasAnyActive = false;
      for (let i = 0; i < MAX_DUST; i++) dustPool[i].active = false;
      for (let i = 0; i < MAX_CLODS; i++) clodPool[i].active = false;
      for (let i = 0; i < MAX_BLADES; i++) bladePool[i].active = false;
      for (let i = 0; i < MAX_RINGS; i++) ringPool[i].active = false;
    }
  };

  // =========================================================================
  // PUBLIC SPAWNERS
  // =========================================================================
  const spawnFootstepDust = (
    x: number,
    y: number,
    z: number,
    moveDirX: number,
    moveDirZ: number,
    speed: number,
    isSprinting: boolean,
    footSide: -1 | 1,
    surface: GroundSurfaceKind,
    wetness: number
  ) => {
    if (!vfxEnabled) return;
    if (vfxLowDensity && !isSprinting) return;
    const pal = SURFACE_PALETTES[surface];
    const sideX = -moveDirZ;
    const sideZ = moveDirX;
    const footX = x + sideX * footSide * 0.16 - moveDirX * 0.12;
    const footZ = z + sideZ * footSide * 0.16 - moveDirZ * 0.12;

    const speedFactor = Math.min(1.6, Math.max(0.55, speed / 7.5));
    const dustCount = surface === 'wood' ? 1 : isSprinting ? 4 : 2;

    for (let i = 0; i < dustCount; i++) {
      const spread = (Math.random() - 0.5) * (isSprinting ? 1.3 : 0.75);
      const backSpd = (isSprinting ? 1.55 : 0.75) * speedFactor + Math.random() * 0.9;
      const hex = pal.dust[Math.floor(Math.random() * pal.dust.length)];
      emitDust(
        footX + (Math.random() - 0.5) * 0.16,
        y + 0.08 + Math.random() * 0.08,
        footZ + (Math.random() - 0.5) * 0.16,
        -moveDirX * backSpd + sideX * spread,
        (isSprinting ? 0.65 : 0.38) + Math.random() * 0.55,
        -moveDirZ * backSpd + sideZ * spread,
        isSprinting ? 0.28 + Math.random() * 0.14 : 0.2 + Math.random() * 0.1,
        isSprinting ? 0.95 + Math.random() * 0.45 : 0.62 + Math.random() * 0.26,
        isSprinting ? 0.48 + Math.random() * 0.22 : 0.36 + Math.random() * 0.16,
        surface === 'wood' ? 0.18 : isSprinting ? 0.48 : 0.3,
        hex,
        wetness
      );
    }

    if (surface === 'wood') return;

    const clodCount = isSprinting ? 4 : 1;
    for (let i = 0; i < clodCount; i++) {
      const spread = (Math.random() - 0.5) * 1.9;
      const backSpd = (isSprinting ? 2.4 : 1.15) * speedFactor + Math.random() * 1.4;
      const hex = pal.clods[Math.floor(Math.random() * pal.clods.length)];
      emitClod(
        footX + (Math.random() - 0.5) * 0.18,
        y + 0.06,
        footZ + (Math.random() - 0.5) * 0.18,
        -moveDirX * backSpd + sideX * spread,
        (isSprinting ? 2.1 : 1.25) + Math.random() * 1.65,
        -moveDirZ * backSpd + sideZ * spread,
        isSprinting ? 0.55 + Math.random() * 0.5 : 0.38 + Math.random() * 0.32,
        0.52 + Math.random() * 0.28,
        hex,
        wetness
      );
    }

    if (pal.hasGrass) {
      const bladeCount = isSprinting ? 3 : 1;
      for (let i = 0; i < bladeCount; i++) {
        const spread = (Math.random() - 0.5) * 2.1;
        const backSpd = (isSprinting ? 1.8 : 0.9) * speedFactor + Math.random() * 1.0;
        const hex = pal.blades[Math.floor(Math.random() * pal.blades.length)];
        emitBlade(
          footX + (Math.random() - 0.5) * 0.2,
          y + 0.08,
          footZ + (Math.random() - 0.5) * 0.2,
          -moveDirX * backSpd + sideX * spread,
          (isSprinting ? 1.9 : 1.1) + Math.random() * 1.25,
          -moveDirZ * backSpd + sideZ * spread,
          0.72 + Math.random() * 0.45,
          0.62 + Math.random() * 0.3,
          hex
        );
      }
    }
  };

  const spawnSkidSpray = (
    x: number,
    y: number,
    z: number,
    velX: number,
    velZ: number,
    surface: GroundSurfaceKind,
    wetness: number
  ) => {
    if (!vfxEnabled) return;
    const pal = SURFACE_PALETTES[surface];
    const spd = Math.hypot(velX, velZ) || 1;
    const dirX = velX / spd;
    const dirZ = velZ / spd;
    const sideX = -dirZ;
    const sideZ = dirX;

    for (let i = 0; i < 6; i++) {
      const spread = (Math.random() - 0.5) * 2.4;
      const hex = pal.dust[Math.floor(Math.random() * pal.dust.length)];
      emitDust(
        x + (Math.random() - 0.5) * 0.32,
        y + 0.09,
        z + (Math.random() - 0.5) * 0.32,
        dirX * (1.2 + Math.random() * 1.8) + sideX * spread,
        0.55 + Math.random() * 0.75,
        dirZ * (1.2 + Math.random() * 1.8) + sideZ * spread,
        0.3 + Math.random() * 0.14,
        1.05 + Math.random() * 0.45,
        0.48 + Math.random() * 0.22,
        surface === 'wood' ? 0.22 : 0.5,
        hex,
        wetness
      );
    }

    if (surface === 'wood') return;
    for (let i = 0; i < 6; i++) {
      const spread = (Math.random() - 0.5) * 2.8;
      const hex = pal.clods[Math.floor(Math.random() * pal.clods.length)];
      emitClod(
        x + (Math.random() - 0.5) * 0.28,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.28,
        dirX * (1.8 + Math.random() * 2.4) + sideX * spread,
        1.8 + Math.random() * 1.9,
        dirZ * (1.8 + Math.random() * 2.4) + sideZ * spread,
        0.52 + Math.random() * 0.48,
        0.58 + Math.random() * 0.28,
        hex,
        wetness
      );
    }
  };

  const spawnThunderRollGroundKickup = (
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    stage: 'launch' | 'dash' | 'skid',
    surface: GroundSurfaceKind,
    wetness: number
  ) => {
    if (!vfxEnabled) return;
    const pal = SURFACE_PALETTES[surface];
    const sideX = -dirZ;
    const sideZ = dirX;
    const density = vfxLowDensity ? 0.55 : 1.0;

    // 1. Billowing anime ground dust / wet mist matched to terrain element
    const puffBaseCount = stage === 'dash' ? 3 : stage === 'launch' ? 8 : 7;
    const puffCount = Math.max(1, Math.round(puffBaseCount * density));
    const flowDir = stage === 'skid' ? 1 : -1;

    for (let i = 0; i < puffCount; i++) {
      const spread = (Math.random() - 0.5) * (stage === 'launch' ? 2.6 : 2.1);
      const fwdSpd = (stage === 'launch' ? 2.1 : stage === 'skid' ? 1.85 : 1.1) + Math.random() * 1.9;
      const isWetMist = wetness > 0.32 && i % 3 === 0;
      const hex = isWetMist ? 0xdbeafe : pal.dust[Math.floor(Math.random() * pal.dust.length)];
      emitDust(
        x + sideX * ((Math.random() - 0.5) * 0.55) + dirX * (stage === 'skid' ? 0.25 : -0.15),
        y + 0.1 + Math.random() * 0.14,
        z + sideZ * ((Math.random() - 0.5) * 0.55) + dirZ * (stage === 'skid' ? 0.25 : -0.15),
        dirX * fwdSpd * flowDir + sideX * spread,
        (stage === 'launch' ? 0.85 : 0.65) + Math.random() * 0.95,
        dirZ * fwdSpd * flowDir + sideZ * spread,
        stage === 'dash' ? 0.28 + Math.random() * 0.12 : 0.36 + Math.random() * 0.18,
        stage === 'dash' ? 0.95 + Math.random() * 0.35 : 1.35 + Math.random() * 0.55,
        stage === 'dash' ? 0.36 + Math.random() * 0.16 : 0.48 + Math.random() * 0.22,
        surface === 'wood' ? 0.28 : 0.58,
        hex,
        wetness
      );
    }

    // 2. Ground shockwave ring on explosive launch & crouched arrival skid
    if (stage === 'launch' || stage === 'skid') {
      emitShockwaveRing(
        x,
        y + 0.06,
        z,
        stage === 'launch' ? 0.35 : 0.28,
        stage === 'launch' ? 2.25 : 1.75,
        0.34,
        0.58,
        wetness > 0.35 ? 0xbae6fd : 0xfef08a,
        0.14,
        2.0
      );
    }

    // 3. Surface-specific debris: dirt clods, sand granules, stone chips & sparks, wood splinters, or water droplets!
    const clodBase = stage === 'dash' ? 2 : 7;
    const clodCount = Math.max(1, Math.round(clodBase * density));
    for (let i = 0; i < clodCount; i++) {
      const spread = (Math.random() - 0.5) * 3.1;
      const fwdSpd = (1.6 + Math.random() * 2.7) * flowDir;
      const isSparkStone = pal.hasSparks && i % 3 === 0;
      const isWaterDrop = wetness > 0.3 && i % 3 === 1;
      const hex = isWaterDrop
        ? 0xbae6fd
        : pal.clods[Math.floor(Math.random() * pal.clods.length)];
      emitClod(
        x + sideX * ((Math.random() - 0.5) * 0.45),
        y + 0.07,
        z + sideZ * ((Math.random() - 0.5) * 0.45),
        dirX * fwdSpd + sideX * spread,
        2.0 + Math.random() * 2.4,
        dirZ * fwdSpd + sideZ * spread,
        surface === 'sand' ? 0.42 + Math.random() * 0.35 : 0.56 + Math.random() * 0.52,
        0.52 + Math.random() * 0.28,
        hex,
        wetness,
        isSparkStone
      );
    }

    // 4. Torn grass blades fluttering upward when rolling across grass
    if (pal.hasGrass) {
      const bladeBase = stage === 'dash' ? 2 : 6;
      const bladeCount = Math.max(1, Math.round(bladeBase * density));
      for (let i = 0; i < bladeCount; i++) {
        const spread = (Math.random() - 0.5) * 2.8;
        const fwdSpd = (1.3 + Math.random() * 2.1) * flowDir;
        const hex = pal.blades[Math.floor(Math.random() * pal.blades.length)];
        emitBlade(
          x + sideX * ((Math.random() - 0.5) * 0.5),
          y + 0.09,
          z + sideZ * ((Math.random() - 0.5) * 0.5),
          dirX * fwdSpd + sideX * spread,
          2.1 + Math.random() * 1.9,
          dirZ * fwdSpd + sideZ * spread,
          0.85 + Math.random() * 0.5,
          0.62 + Math.random() * 0.32,
          hex
        );
      }
    }
  };

  const spawnLandingImpact = (
    x: number,
    y: number,
    z: number,
    impactStrength: number,
    surface: GroundSurfaceKind,
    wetness: number
  ) => {
    if (!vfxEnabled) return;
    const pal = SURFACE_PALETTES[surface];
    const power = Math.max(0.45, Math.min(1.8, impactStrength)) * (vfxLowDensity ? 0.55 : 1.0);
    const dustCount = Math.round((surface === 'wood' ? 4 : 9) * power);

    for (let i = 0; i < dustCount; i++) {
      const angle = (i / dustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const outSpd = (1.3 + Math.random() * 1.8) * power;
      const hex = pal.dust[Math.floor(Math.random() * pal.dust.length)];
      emitDust(
        x + Math.cos(angle) * 0.24,
        y + 0.09,
        z + Math.sin(angle) * 0.24,
        Math.cos(angle) * outSpd,
        0.42 + Math.random() * 0.65 * power,
        Math.sin(angle) * outSpd,
        0.3 + Math.random() * 0.14,
        (0.95 + Math.random() * 0.5) * power,
        0.46 + Math.random() * 0.24,
        surface === 'wood' ? 0.22 : 0.52,
        hex,
        wetness
      );
    }

    if (power >= 0.72) {
      emitShockwaveRing(
        x,
        y + 0.06,
        z,
        0.35,
        1.65 * power,
        0.36,
        surface === 'wood' ? 0.32 : 0.52,
        0xeaf4ff,
        0.12,
        1.35
      );
    }

    if (surface === 'wood') return;
    const clodCount = Math.round(7 * power);
    for (let i = 0; i < clodCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const outSpd = (1.4 + Math.random() * 2.3) * power;
      const hex = pal.clods[Math.floor(Math.random() * pal.clods.length)];
      emitClod(
        x + Math.cos(angle) * 0.22,
        y + 0.07,
        z + Math.sin(angle) * 0.22,
        Math.cos(angle) * outSpd,
        (1.8 + Math.random() * 2.2) * power,
        Math.sin(angle) * outSpd,
        0.5 + Math.random() * 0.52,
        0.58 + Math.random() * 0.3,
        hex,
        wetness
      );
    }

    if (pal.hasGrass) {
      const bladeCount = Math.round(5 * power);
      for (let i = 0; i < bladeCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const outSpd = (1.1 + Math.random() * 1.9) * power;
        const hex = pal.blades[Math.floor(Math.random() * pal.blades.length)];
        emitBlade(
          x + Math.cos(angle) * 0.25,
          y + 0.08,
          z + Math.sin(angle) * 0.25,
          Math.cos(angle) * outSpd,
          (1.6 + Math.random() * 1.6) * power,
          Math.sin(angle) * outSpd,
          0.78 + Math.random() * 0.45,
          0.68 + Math.random() * 0.3,
          hex
        );
      }
    }
  };

  const spawnKatanaGroundStrike = (
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdZ: number,
    kind: KatanaGroundStrikeKind,
    surface: GroundSurfaceKind,
    wetness: number,
    breathingStyle: BreathingStyleId | null,
    weaponKind: 'katana' | 'axe' | 'fists' = 'katana'
  ) => {
    if (!vfxEnabled) return;
    const pal = SURFACE_PALETTES[surface];
    const breathHex = weaponKind === 'katana' ? getBreathingAccentHex(breathingStyle) : null;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const isHeavyClass =
      kind === 'heavy' ||
      kind === 'combo_finisher' ||
      kind === 'jump_slam' ||
      kind === 'guard_counter' ||
      kind === 'riposte';

    const isTrueHeavy = kind === 'heavy' || kind === 'guard_counter' || kind === 'jump_slam';
    const isRadial = kind === 'jump_slam';
    const reach =
      kind === 'heavy'
        ? weaponKind === 'fists'
          ? 1.85
          : 2.35
        : kind === 'combo_finisher'
        ? 2.05
        : kind === 'running'
        ? 1.9
        : kind === 'jump_slam'
        ? 1.55
        : 1.65;

    const impactX = x + fwdX * reach;
    const impactZ = z + fwdZ * reach;

    // Directional sweep sign matching each combo step's blade trajectory
    const sweepDir =
      kind === 'light_1'
        ? -1
        : kind === 'light_2'
        ? 1
        : kind === 'running'
        ? 1
        : Math.random() > 0.5
        ? 1
        : -1;

    const isAirWeapon = weaponKind === 'axe' || weaponKind === 'fists';
    const dustCount =
      kind === 'heavy'
        ? isAirWeapon
          ? 18
          : 20
        : kind === 'jump_slam'
        ? 20
        : kind === 'guard_counter' || kind === 'riposte'
        ? 18
        : kind === 'combo_finisher'
        ? 16
        : kind === 'running'
        ? 11
        : 7;

    // 1. Ground-carving sweeping dust plume along weapon wake + boot-plant dust under player
    for (let i = 0; i < dustCount; i++) {
      const frac = dustCount > 1 ? i / (dustCount - 1) : 0.5;
      const arcAngle = isRadial
        ? frac * Math.PI * 2 + (Math.random() - 0.5) * 0.25
        : (frac - 0.5) * (isTrueHeavy ? 2.35 : isHeavyClass ? 1.95 : 1.45) * sweepDir;

      let px: number;
      let pz: number;
      let vx: number;
      let vz: number;

      if (isRadial) {
        const rOff = 0.25 + Math.random() * 0.95;
        px = impactX + Math.cos(arcAngle) * rOff;
        pz = impactZ + Math.sin(arcAngle) * rOff;
        const outSpd = 2.8 + Math.random() * 3.4;
        vx = Math.cos(arcAngle) * outSpd;
        vz = Math.sin(arcAngle) * outSpd;
      } else {
        const arcRadius = reach * (0.68 + Math.random() * 0.48);
        const sinA = Math.sin(arcAngle);
        const cosA = Math.cos(arcAngle);
        const dirX = fwdX * cosA + rightX * sinA;
        const dirZ = fwdZ * cosA + rightZ * sinA;
        px = x + dirX * arcRadius;
        pz = z + dirZ * arcRadius;

        const tanX = (-fwdX * sinA + rightX * cosA) * sweepDir;
        const tanZ = (-fwdZ * sinA + rightZ * cosA) * sweepDir;
        const outSpd = (isTrueHeavy ? 3.2 : isHeavyClass ? 2.4 : 1.35) + Math.random() * 1.8;
        const tanSpd = (isTrueHeavy ? 2.9 : isHeavyClass ? 2.2 : 1.75) + Math.random() * 1.5;
        vx = dirX * outSpd + tanX * tanSpd;
        vz = dirZ * outSpd + tanZ * tanSpd;
      }

      const useBreathTint = breathHex !== null && i % (isTrueHeavy ? 3 : 4) === 0;
      const hex = useBreathTint
        ? breathHex
        : pal.dust[Math.floor(Math.random() * pal.dust.length)];

      emitDust(
        px,
        y + 0.1 + Math.random() * 0.22,
        pz,
        vx,
        (isTrueHeavy ? 1.6 : isHeavyClass ? 1.25 : 0.72) + Math.random() * (isTrueHeavy ? 1.8 : isHeavyClass ? 1.4 : 0.85),
        vz,
        isTrueHeavy ? 0.45 + Math.random() * 0.22 : isHeavyClass ? 0.38 + Math.random() * 0.18 : 0.26 + Math.random() * 0.14,
        isTrueHeavy ? 1.85 + Math.random() * 0.95 : isHeavyClass ? 1.45 + Math.random() * 0.7 : 0.92 + Math.random() * 0.42,
        isTrueHeavy ? 0.75 + Math.random() * 0.34 : isHeavyClass ? 0.62 + Math.random() * 0.28 : 0.44 + Math.random() * 0.22,
        surface === 'wood' ? 0.28 : isTrueHeavy ? 0.72 : isHeavyClass ? 0.62 : 0.44,
        hex,
        wetness
      );
    }

    // Boot-brace pivot dust under the player's planted feet during forceful swings
    for (let i = 0; i < (isTrueHeavy ? 5 : isHeavyClass ? 4 : 2); i++) {
      const hex = pal.dust[Math.floor(Math.random() * pal.dust.length)];
      emitDust(
        x + (Math.random() - 0.5) * 0.48,
        y + 0.08,
        z + (Math.random() - 0.5) * 0.48,
        -fwdX * (1.6 + Math.random() * 2.1) + rightX * (Math.random() - 0.5) * 1.9,
        0.55 + Math.random() * 0.85,
        -fwdZ * (1.6 + Math.random() * 2.1) + rightZ * (Math.random() - 0.5) * 1.9,
        isTrueHeavy ? 0.3 : 0.24,
        isTrueHeavy ? 1.15 : 0.85,
        isTrueHeavy ? 0.56 : 0.42,
        surface === 'wood' ? 0.22 : isTrueHeavy ? 0.56 : 0.42,
        hex,
        wetness
      );
    }

    // 2. Multi-Layer Radial Air-Gust Shockwave + Wind-Mist Surge for Heavy / Slam / Counter / Running slashes
    if (isHeavyClass || kind === 'running') {
      const gustHex = isAirWeapon ? 0xf8fafc : breathHex && isHeavyClass ? breathHex : 0xf0f7ff;
      const isBigGust = isTrueHeavy;
      // Primary wide ground-skimming compressed air blast
      emitShockwaveRing(
        impactX,
        y + 0.07,
        impactZ,
        0.45,
        isBigGust ? 4.2 : 2.65,
        isBigGust ? 0.44 : 0.32,
        isAirWeapon ? (isBigGust ? 0.36 : 0.24) : isBigGust ? 0.72 : 0.5,
        gustHex,
        isBigGust ? 0.18 : 0.1,
        isBigGust ? 2.5 : 1.5
      );
      if (isBigGust) {
        // Secondary rising counter-swirling wind vortex ring
        emitShockwaveRing(
          impactX,
          y + 0.24,
          impactZ,
          0.35,
          3.2,
          0.5,
          isAirWeapon ? 0.26 : 0.58,
          isAirWeapon ? 0xffffff : 0xf8fbff,
          0.52,
          -2.85
        );
        // Tertiary tight seismic core pulse ring
        emitShockwaveRing(
          impactX,
          y + 0.14,
          impactZ,
          0.22,
          2.05,
          0.34,
          isAirWeapon ? 0.32 : 0.68,
          isAirWeapon ? 0xf1f5f9 : breathHex ?? 0xffffff,
          0.26,
          3.4
        );
        // Fast radial wispy transparent air-mist plumes blown outward by the pressure wave
        const radialPlumeCount = isAirWeapon ? 12 : 9;
        for (let w = 0; w < radialPlumeCount; w++) {
          const wAng = (w / radialPlumeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
          const wSpd = 4.6 + Math.random() * 3.0;
          emitDust(
            impactX + Math.cos(wAng) * 0.35,
            y + 0.14 + Math.random() * 0.24,
            impactZ + Math.sin(wAng) * 0.35,
            Math.cos(wAng) * wSpd,
            0.75 + Math.random() * 1.0,
            Math.sin(wAng) * wSpd,
            0.34 + Math.random() * 0.16,
            1.5 + Math.random() * 0.68,
            0.44 + Math.random() * 0.18,
            isAirWeapon ? 0.22 : 0.48,
            isAirWeapon ? (w % 2 === 0 ? 0xffffff : 0xf8fafc) : w % 3 === 0 && breathHex ? breathHex : 0xf2f8ff,
            0
          );
        }
      }
    }

    if (surface === 'wood' && !isTrueHeavy) return;

    // 3. Tumbling 3D Dirt Clods, Stone Chips & Katana Impact Sparks
    const clodCount =
      kind === 'heavy'
        ? isAirWeapon
          ? 14
          : 20
        : kind === 'jump_slam'
        ? 18
        : kind === 'guard_counter' || kind === 'riposte'
        ? 16
        : kind === 'combo_finisher'
        ? 15
        : kind === 'running'
        ? 10
        : 6;

    for (let i = 0; i < clodCount; i++) {
      const frac = clodCount > 1 ? i / (clodCount - 1) : 0.5;
      const arcAngle = isRadial
        ? frac * Math.PI * 2 + (Math.random() - 0.5) * 0.3
        : (frac - 0.5) * (isTrueHeavy ? 2.2 : isHeavyClass ? 1.85 : 1.35) * sweepDir;

      let px: number;
      let pz: number;
      let vx: number;
      let vz: number;

      if (isRadial) {
        px = impactX + Math.cos(arcAngle) * (0.2 + Math.random() * 0.65);
        pz = impactZ + Math.sin(arcAngle) * (0.2 + Math.random() * 0.65);
        const outSpd = 3.2 + Math.random() * 4.4;
        vx = Math.cos(arcAngle) * outSpd;
        vz = Math.sin(arcAngle) * outSpd;
      } else {
        const r = reach * (0.68 + Math.random() * 0.44);
        const sinA = Math.sin(arcAngle);
        const cosA = Math.cos(arcAngle);
        const dirX = fwdX * cosA + rightX * sinA;
        const dirZ = fwdZ * cosA + rightZ * sinA;
        const tanX = (-fwdX * sinA + rightX * cosA) * sweepDir;
        const tanZ = (-fwdZ * sinA + rightZ * cosA) * sweepDir;
        px = x + dirX * r;
        pz = z + dirZ * r;
        const outSpd = (isTrueHeavy ? 4.0 : isHeavyClass ? 3.2 : 1.8) + Math.random() * 3.0;
        const tanSpd = (isTrueHeavy ? 3.4 : isHeavyClass ? 2.6 : 2.1) + Math.random() * 2.2;
        vx = dirX * outSpd + tanX * tanSpd;
        vz = dirZ * outSpd + tanZ * tanSpd;
      }

      const isSpark =
        !isAirWeapon &&
        ((isTrueHeavy && i % 4 === 0) ||
          (pal.hasSparks && isHeavyClass && i % 3 === 0));
      const hex = isSpark
        ? breathHex && i % 4 === 0
          ? breathHex
          : Math.random() > 0.42
          ? 0xffd166
          : Math.random() > 0.35
          ? 0xff8c42
          : 0xffffff
        : pal.clods[Math.floor(Math.random() * pal.clods.length)];

      emitClod(
        px,
        y + 0.08 + Math.random() * 0.22,
        pz,
        vx,
        (isTrueHeavy ? 4.2 : isHeavyClass ? 3.4 : 2.1) + Math.random() * (isTrueHeavy ? 4.2 : isHeavyClass ? 3.2 : 2.0),
        vz,
        isSpark
          ? (isTrueHeavy ? 0.72 + Math.random() * 0.45 : 0.52 + Math.random() * 0.35)
          : isTrueHeavy
          ? 0.85 + Math.random() * 0.92
          : isHeavyClass
          ? 0.72 + Math.random() * 0.78
          : 0.48 + Math.random() * 0.48,
        isSpark ? (isTrueHeavy ? 0.42 + Math.random() * 0.24 : 0.32 + Math.random() * 0.18) : 0.72 + Math.random() * 0.42,
        hex,
        wetness,
        isSpark
      );
    }

    // 4. Sliced & Airborne Grass Blades / Dry Forest Shreds whipped up by the weapon!
    if ((pal.hasGrass || surface === 'dirt') && surface !== 'wood') {
      const bladeCount =
        kind === 'heavy'
          ? isAirWeapon
            ? 10
            : 13
          : kind === 'jump_slam'
          ? 13
          : kind === 'combo_finisher' || kind === 'guard_counter'
          ? 12
          : surface === 'dirt'
          ? 3
          : 6;

      for (let i = 0; i < bladeCount; i++) {
        const frac = bladeCount > 1 ? i / (bladeCount - 1) : 0.5;
        const arcAngle = isRadial
          ? frac * Math.PI * 2
          : (frac - 0.5) * (isTrueHeavy ? 2.15 : 1.75) * sweepDir;
        const sinA = Math.sin(arcAngle);
        const cosA = Math.cos(arcAngle);
        const dirX = fwdX * cosA + rightX * sinA;
        const dirZ = fwdZ * cosA + rightZ * sinA;
        const tanX = (-fwdX * sinA + rightX * cosA) * sweepDir;
        const tanZ = (-fwdZ * sinA + rightZ * cosA) * sweepDir;

        const r = isRadial ? 0.3 + Math.random() * 1.15 : reach * (0.68 + Math.random() * 0.46);
        const px = isRadial ? impactX + Math.cos(arcAngle) * r : x + dirX * r;
        const pz = isRadial ? impactZ + Math.sin(arcAngle) * r : z + dirZ * r;

        const hex = pal.blades[Math.floor(Math.random() * pal.blades.length)];
        emitBlade(
          px,
          y + 0.08 + Math.random() * 0.22,
          pz,
          (isRadial ? Math.cos(arcAngle) * 3.1 : dirX * 2.4 + tanX * 2.8) + (Math.random() - 0.5) * 1.6,
          (isTrueHeavy ? 3.8 : isHeavyClass ? 2.9 : 1.9) + Math.random() * (isTrueHeavy ? 3.0 : 2.2),
          (isRadial ? Math.sin(arcAngle) * 3.1 : dirZ * 2.4 + tanZ * 2.8) + (Math.random() - 0.5) * 1.6,
          (isTrueHeavy ? 1.05 : 0.8) + Math.random() * 0.72,
          0.85 + Math.random() * 0.45,
          hex
        );
      }
    }
  };

  const spawnEntitySpawnVfx = (
    x: number,
    y: number,
    z: number,
    kind: 'oni' | 'lower_moon' | 'hunter' | 'hashira' | 'player',
    accentHex: number | null = null
  ) => {
    if (!vfxEnabled) return;
    if (kind === 'oni' || kind === 'lower_moon') {
      const isMoon = kind === 'lower_moon';
      emitShockwaveRing(
        x,
        y + 0.05,
        z,
        0.35,
        isMoon ? 3.8 : 2.6,
        isMoon ? 0.78 : 0.56,
        isMoon ? 0.72 : 0.52,
        isMoon ? 0xdc2626 : 0x7f1d1d,
        0.24,
        1.6
      );
      if (isMoon) {
        emitShockwaveRing(x, y + 0.08, z, 0.2, 2.5, 0.52, 0.58, 0x180409, 0.34, -2.1);
      }
      const mistCount = vfxLowDensity ? 6 : isMoon ? 14 : 9;
      for (let i = 0; i < mistCount; i++) {
        const ang = (i / mistCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const spd = (isMoon ? 2.4 : 1.65) + Math.random() * 1.6;
        emitDust(
          x + Math.cos(ang) * 0.28,
          y + 0.1 + Math.random() * 0.2,
          z + Math.sin(ang) * 0.28,
          Math.cos(ang) * spd,
          0.95 + Math.random() * 1.15,
          Math.sin(ang) * spd,
          isMoon ? 0.52 : 0.38,
          isMoon ? 1.85 : 1.35,
          isMoon ? 0.85 : 0.62,
          isMoon ? 0.56 : 0.44,
          i % 3 === 0 ? 0x6b1024 : 0x180a10,
          0
        );
      }
      const clodCount = vfxLowDensity ? 3 : isMoon ? 9 : 5;
      for (let c = 0; c < clodCount; c++) {
        const ang = (c / clodCount) * Math.PI * 2 + Math.random() * 0.4;
        const out = 1.9 + Math.random() * 2.2;
        emitClod(
          x + Math.cos(ang) * 0.22,
          y + 0.08,
          z + Math.sin(ang) * 0.22,
          Math.cos(ang) * out,
          2.2 + Math.random() * 2.4,
          Math.sin(ang) * out,
          0.62 + Math.random() * 0.45,
          0.55 + Math.random() * 0.25,
          0x2d1d17,
          0.2
        );
      }
      return;
    }

    const isSpecial = kind === 'hashira' || kind === 'player';
    emitShockwaveRing(
      x,
      y + 0.04,
      z,
      0.32,
      kind === 'hashira' ? 2.9 : 2.15,
      0.42,
      kind === 'hashira' ? 0.44 : 0.32,
      0xf8fafc,
      0.16,
      1.8
    );
    if (isSpecial && accentHex) {
      emitShockwaveRing(x, y + 0.06, z, 0.24, 2.1, 0.48, 0.28, accentHex, 0.22, -1.5);
    }
    const dustCount = vfxLowDensity ? 5 : kind === 'hashira' ? 11 : 8;
    for (let i = 0; i < dustCount; i++) {
      const ang = (i / dustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = (kind === 'hashira' ? 2.9 : 2.1) + Math.random() * 1.4;
      emitDust(
        x + Math.cos(ang) * 0.22,
        y + 0.08,
        z + Math.sin(ang) * 0.22,
        Math.cos(ang) * spd,
        0.45 + Math.random() * 0.55,
        Math.sin(ang) * spd,
        0.3 + Math.random() * 0.14,
        1.12 + Math.random() * 0.42,
        0.42 + Math.random() * 0.16,
        0.28,
        i % 2 === 0 ? 0xf8fafc : 0xe5dccb,
        0.15
      );
    }
  };

  const spawnHeavyImpactBurst = (
    x: number,
    y: number,
    z: number,
    hitDirX: number,
    hitDirZ: number,
    isHeavy: boolean,
    weaponKind: 'katana' | 'axe' | 'fists',
    breathingStyle: BreathingStyleId | null
  ) => {
    if (!vfxEnabled) return;
    const len = Math.max(0.001, Math.hypot(hitDirX, hitDirZ));
    const dx = hitDirX / len;
    const dz = hitDirZ / len;
    const rightX = -dz;
    const rightZ = dx;
    const isAirWeapon = weaponKind === 'axe' || weaponKind === 'fists';
    const breathHex = weaponKind === 'katana' ? getBreathingAccentHex(breathingStyle) : null;

    if (isHeavy) {
      // Twin expanding pressure shockwave rings centered on impact zone
      emitShockwaveRing(
        x,
        Math.max(0.18, y - 0.55),
        z,
        0.35,
        3.55,
        0.38,
        isAirWeapon ? 0.36 : 0.72,
        isAirWeapon ? 0xffffff : breathHex ?? 0xf8fafc,
        0.48,
        2.8
      );
      emitShockwaveRing(
        x,
        Math.max(0.14, y - 0.85),
        z,
        0.28,
        2.5,
        0.32,
        isAirWeapon ? 0.26 : 0.58,
        isAirWeapon ? 0xf8fafc : 0xffffff,
        0.25,
        -2.6
      );
    }

    // 1. Impact cloud: soft transparent neutral air for axe/fists, reduced breathing/slash mist for katana
    const puffCount = isAirWeapon ? (isHeavy ? 14 : 5) : isHeavy ? 11 : 5;
    for (let i = 0; i < puffCount; i++) {
      const spread = (Math.random() - 0.5) * (isHeavy ? 2.4 : 1.5);
      const outSpd = (isHeavy ? 3.2 : 1.8) + Math.random() * (isHeavy ? 4.0 : 2.1);
      const sideSpd = spread * (isHeavy ? 2.2 : 1.4);
      const puffCol = isAirWeapon
        ? i % 2 === 0
          ? 0xffffff
          : 0xf1f5f9
        : breathHex && i % 3 === 0
        ? breathHex
        : i % 2 === 0
        ? 0xf8fafc
        : 0xfca5a5;
      emitDust(
        x + (Math.random() - 0.5) * 0.36,
        y + (Math.random() - 0.5) * 0.42,
        z + (Math.random() - 0.5) * 0.36,
        dx * outSpd + rightX * sideSpd,
        (isHeavy ? 0.9 : 0.45) + (Math.random() - 0.25) * (isHeavy ? 2.6 : 1.4),
        dz * outSpd + rightZ * sideSpd,
        isHeavy ? 0.3 + Math.random() * 0.16 : 0.2 + Math.random() * 0.1,
        isHeavy ? 1.3 + Math.random() * 0.72 : 0.72 + Math.random() * 0.32,
        isHeavy ? 0.46 + Math.random() * 0.2 : 0.32 + Math.random() * 0.14,
        isAirWeapon ? (isHeavy ? 0.24 : 0.14) : isHeavy ? 0.64 : 0.45,
        puffCol,
        0
      );
    }

    // 2. High-velocity impact sparks (Katana only; Axe & Fists use pure transparent air bursts)
    const sparkCount = isAirWeapon ? 0 : isHeavy ? 14 : 6;
    for (let i = 0; i < sparkCount; i++) {
      const coneAng = (Math.random() - 0.5) * (isHeavy ? 2.3 : 1.5);
      const cosA = Math.cos(coneAng);
      const sinA = Math.sin(coneAng);
      const dirX = dx * cosA + rightX * sinA;
      const dirZ = dz * cosA + rightZ * sinA;
      const spd = (isHeavy ? 4.5 : 2.6) + Math.random() * (isHeavy ? 5.6 : 2.8);
      const isWhiteHot = i % 3 === 0;
      const sparkHex = isWhiteHot
        ? 0xffffff
        : breathHex && i % 4 === 1
        ? breathHex
        : i % 2 === 0
        ? 0xffd166
        : 0xf97316;
      emitClod(
        x + (Math.random() - 0.5) * 0.28,
        y + (Math.random() - 0.5) * 0.35,
        z + (Math.random() - 0.5) * 0.28,
        dirX * spd,
        (isHeavy ? 2.2 : 1.2) + Math.random() * (isHeavy ? 4.0 : 2.2),
        dirZ * spd,
        isHeavy ? 0.62 + Math.random() * 0.48 : 0.42 + Math.random() * 0.28,
        isHeavy ? 0.36 + Math.random() * 0.22 : 0.24 + Math.random() * 0.14,
        sparkHex,
        0,
        true
      );
    }
  };

  // =========================================================================
  // FRAME UPDATE (ZERO ALLOCATIONS)
  // =========================================================================
  const update = (
    dt: number,
    isNight: boolean,
    rainMix: number,
    getGroundY: (x: number, z: number) => number
  ) => {
    if (!vfxEnabled || !hasAnyActive) return;

    // Match dust & shockwave brightness to ambient Taisho day/night/storm light
    const targetLight = (isNight ? 0.28 : 1.0) * (1.0 - rainMix * 0.28);
    dustUniforms.uLightMult.value = THREE.MathUtils.damp(
      dustUniforms.uLightMult.value,
      targetLight,
      3.0,
      dt
    );

    let activeDust = 0;
    let activeClods = 0;
    let activeBlades = 0;
    let activeRings = 0;

    // 1. Update Soft Volumetric Dust Clouds
    const dustDrag = Math.exp(-3.4 * dt);
    for (let i = 0; i < MAX_DUST; i++) {
      const p = dustPool[i];
      const o4 = i * 4;
      if (!p.active) {
        dustPosScaleArr[o4 + 3] = 0;
        dustColorAlphaArr[o4 + 3] = 0;
        continue;
      }

      p.age += dt;
      if (p.age >= p.maxLife) {
        p.active = false;
        dustPosScaleArr[o4 + 3] = 0;
        dustColorAlphaArr[o4 + 3] = 0;
        continue;
      }

      activeDust++;
      const t = p.age / p.maxLife;
      const easeOut = 1.0 - (1.0 - t) * (1.0 - t);
      p.vx *= dustDrag;
      p.vz *= dustDrag;
      p.vy = p.vy * Math.exp(-2.2 * dt) + 0.12 * dt; // Gentle warm buoyant curl upward
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.rotSpeed * dt;

      const scale = p.startScale + (p.endScale - p.startScale) * easeOut;
      const fadeIn = Math.min(1.0, t / 0.14);
      const fadeOut = Math.pow(Math.max(0, 1.0 - t), 1.45);
      const alpha = p.baseAlpha * fadeIn * fadeOut;

      dustPosScaleArr[o4 + 0] = p.x;
      dustPosScaleArr[o4 + 1] = p.y;
      dustPosScaleArr[o4 + 2] = p.z;
      dustPosScaleArr[o4 + 3] = scale;

      dustColorAlphaArr[o4 + 0] = p.r;
      dustColorAlphaArr[o4 + 1] = p.g;
      dustColorAlphaArr[o4 + 2] = p.b;
      dustColorAlphaArr[o4 + 3] = alpha;
      dustRotArr[i] = p.rot;
    }

    if (activeDust > 0 || dustMesh.visible) {
      dustPosScaleAttr.needsUpdate = true;
      dustColorAlphaAttr.needsUpdate = true;
      dustRotAttr.needsUpdate = true;
      dustMesh.visible = activeDust > 0;
    }

    // 2. Update Ballistic Tumbling Dirt Clods & Pebbles (with realistic single ground bounce!)
    const clodAirDrag = Math.exp(-0.9 * dt);
    for (let i = 0; i < MAX_CLODS; i++) {
      const c = clodPool[i];
      if (!c.active) {
        continue;
      }

      c.age += dt;
      if (c.age >= c.maxLife) {
        c.active = false;
        _dummy.position.set(0, -99, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        clodMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      activeClods++;
      const t = c.age / c.maxLife;
      c.vx *= clodAirDrag;
      c.vz *= clodAirDrag;
      c.vy -= (c.isSpark ? 11.5 : 17.8) * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      c.rz += c.vrz * dt;

      const gy = getGroundY(c.x, c.z) + 0.035;
      if (c.y <= gy) {
        c.y = gy;
        if (!c.bounced && Math.abs(c.vy) > 1.3) {
          c.bounced = true;
          c.vy = Math.abs(c.vy) * 0.34;
          c.vx *= 0.56;
          c.vz *= 0.56;
          c.vrx *= 0.5;
          c.vry *= 0.5;
          c.vrz *= 0.5;
        } else {
          c.vy = 0;
          c.vx *= Math.exp(-10 * dt);
          c.vz *= Math.exp(-10 * dt);
          c.vrx *= 0.82;
          c.vry *= 0.82;
          c.vrz *= 0.82;
        }
      }

      const shrink = t > 0.72 ? Math.max(0, 1.0 - (t - 0.72) / 0.28) : 1.0;
      _dummy.position.set(c.x, c.y, c.z);
      _dummy.rotation.set(c.rx, c.ry, c.rz);
      _dummy.scale.set(c.scaleX * shrink, c.scaleY * shrink, c.scaleZ * shrink);
      _dummy.updateMatrix();
      clodMesh.setMatrixAt(i, _dummy.matrix);
    }

    if (activeClods > 0 || clodMesh.visible) {
      clodMesh.instanceMatrix.needsUpdate = true;
      if (clodColorsDirty && clodMesh.instanceColor) {
        clodMesh.instanceColor.needsUpdate = true;
        clodColorsDirty = false;
      }
      clodMesh.visible = activeClods > 0;
    }

    // 3. Update Fluttering Sliced Grass Blades
    const bladeDrag = Math.exp(-2.8 * dt);
    for (let i = 0; i < MAX_BLADES; i++) {
      const b = bladePool[i];
      if (!b.active) {
        continue;
      }

      b.age += dt;
      if (b.age >= b.maxLife) {
        b.active = false;
        _dummy.position.set(0, -99, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        bladeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      activeBlades++;
      const t = b.age / b.maxLife;
      b.vx *= bladeDrag;
      b.vz *= bladeDrag;
      b.vy -= 7.8 * dt;
      const flutter = Math.sin(b.age * 11.5 + b.flutterPhase) * 0.65;
      b.x += (b.vx + flutter * 0.35) * dt;
      b.y += b.vy * dt;
      b.z += (b.vz - flutter * 0.35) * dt;
      b.rx += b.vrx * dt;
      b.ry += b.vry * dt;
      b.rz += b.vrz * dt;

      const gy = getGroundY(b.x, b.z) + 0.025;
      if (b.y < gy) {
        b.y = gy;
        b.vy = 0;
        b.vx *= 0.65;
        b.vz *= 0.65;
        b.vrx *= 0.7;
        b.vry *= 0.7;
        b.vrz *= 0.7;
      }

      const shrink = t > 0.68 ? Math.max(0, 1.0 - (t - 0.68) / 0.32) : 1.0;
      _dummy.position.set(b.x, b.y, b.z);
      _dummy.rotation.set(b.rx, b.ry, b.rz);
      _dummy.scale.setScalar(b.scale * shrink);
      _dummy.updateMatrix();
      bladeMesh.setMatrixAt(i, _dummy.matrix);
    }

    if (activeBlades > 0 || bladeMesh.visible) {
      bladeMesh.instanceMatrix.needsUpdate = true;
      if (bladeColorsDirty && bladeMesh.instanceColor) {
        bladeMesh.instanceColor.needsUpdate = true;
        bladeColorsDirty = false;
      }
      bladeMesh.visible = activeBlades > 0;
    }

    // 4. Update Realistic Expanding Air-Gust Shockwaves (True Per-Instance Alpha!)
    ringUniforms.uLightMult.value = dustUniforms.uLightMult.value;
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = ringPool[i];
      const o4 = i * 4;
      const o2 = i * 2;
      if (!r.active) {
        ringPosScaleArr[o4 + 3] = 0;
        ringColorAlphaArr[o4 + 3] = 0;
        continue;
      }

      r.age += dt;
      if (r.age >= r.maxLife) {
        r.active = false;
        ringPosScaleArr[o4 + 3] = 0;
        ringColorAlphaArr[o4 + 3] = 0;
        continue;
      }

      activeRings++;
      const t = r.age / r.maxLife;
      const easeOut = 1.0 - Math.pow(1.0 - t, 2.6);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * easeOut;
      r.rot += r.rotSpeed * dt;

      const fadeIn = Math.min(1.0, t / 0.12);
      const fadeOut = Math.pow(Math.max(0, 1.0 - t), 1.65);
      const alpha = r.baseAlpha * fadeIn * fadeOut;

      ringPosScaleArr[o4 + 0] = r.x;
      ringPosScaleArr[o4 + 1] = r.y + easeOut * r.riseHeight;
      ringPosScaleArr[o4 + 2] = r.z;
      ringPosScaleArr[o4 + 3] = radius;

      ringColorAlphaArr[o4 + 0] = r.r;
      ringColorAlphaArr[o4 + 1] = r.g;
      ringColorAlphaArr[o4 + 2] = r.b;
      ringColorAlphaArr[o4 + 3] = alpha;

      ringRotProgArr[o2 + 0] = r.rot;
      ringRotProgArr[o2 + 1] = t;
    }

    if (activeRings > 0 || ringMesh.visible) {
      ringPosScaleAttr.needsUpdate = true;
      ringColorAlphaAttr.needsUpdate = true;
      ringRotProgAttr.needsUpdate = true;
      ringMesh.visible = activeRings > 0;
    }

    hasAnyActive = activeDust > 0 || activeClods > 0 || activeBlades > 0 || activeRings > 0;
  };

  const dispose = () => {
    scene.remove(dustMesh);
    scene.remove(clodMesh);
    scene.remove(bladeMesh);
    scene.remove(ringMesh);
    dustGeo.dispose();
    dustMat.dispose();
    dustTex.dispose();
    clodGeo.dispose();
    clodMat.dispose();
    bladeGeo.dispose();
    bladeMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    ringTex.dispose();
  };

  return {
    spawnFootstepDust,
    spawnSkidSpray,
    spawnThunderRollGroundKickup,
    spawnLandingImpact,
    spawnKatanaGroundStrike,
    spawnHeavyImpactBurst,
    spawnEntitySpawnVfx,
    update,
    setEnabled,
    dispose,
  };
}

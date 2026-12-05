import * as THREE from 'three';

export type SculptCreatureKind =
  | 'water_dragon'
  | 'flame_tiger'
  | 'purgatory_dragon'
  | 'thunder_dragon';

export type SculptVfxQuality = 'desativado' | 'baixa' | 'media' | 'alta';

interface CreaturePalette {
  primaryHex: number;
  secondaryHex: number;
  coreHex: number;
  inkHex: number;
  eyeHex: number;
  accentHex: number;
}

const CREATURE_PALETTES: Record<SculptCreatureKind, CreaturePalette> = {
  water_dragon: {
    primaryHex: 0x0369a1,
    secondaryHex: 0x38bdf8,
    coreHex: 0xe0f2fe,
    inkHex: 0x071426,
    eyeHex: 0xffffff,
    accentHex: 0x7dd3fc,
  },
  flame_tiger: {
    primaryHex: 0xdc2626,
    secondaryHex: 0xf97316,
    coreHex: 0xfef08a,
    inkHex: 0x1c0704,
    eyeHex: 0xfffbeb,
    accentHex: 0xfacc15,
  },
  purgatory_dragon: {
    primaryHex: 0xb91c1c,
    secondaryHex: 0xf97316,
    coreHex: 0xfffbeb,
    inkHex: 0x1a0503,
    eyeHex: 0xfef08a,
    accentHex: 0xfde047,
  },
  thunder_dragon: {
    primaryHex: 0xfacc15,
    secondaryHex: 0x7dd3fc,
    coreHex: 0xffffff,
    inkHex: 0x090d18,
    eyeHex: 0xffffff,
    accentHex: 0xfef08a,
  },
};

const SEGMENT_COUNT = 12;

interface DragonRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  jawPivot: THREE.Group;
  segments: THREE.Mesh[];
  finSegments: THREE.Mesh[];
  coreMaterials: THREE.MeshBasicMaterial[];
  shellMaterials: THREE.MeshBasicMaterial[];
  inkMaterials: THREE.MeshBasicMaterial[];
  active: boolean;
  age: number;
  maxAge: number;
  origin: THREE.Vector3;
  fwd: THREE.Vector3;
  right: THREE.Vector3;
  length: number;
  radiusAmp: number;
  scale: number;
  mode: 'spiral_forward' | 'sky_dive' | 'coil_orbit';
  baseYaw: number;
}

interface TigerRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  jawPivot: THREE.Group;
  maneGroup: THREE.Group;
  clawLeft: THREE.Mesh;
  clawRight: THREE.Mesh;
  bodySegments: THREE.Mesh[];
  materials: THREE.MeshBasicMaterial[];
  active: boolean;
  age: number;
  maxAge: number;
  origin: THREE.Vector3;
  fwd: THREE.Vector3;
  right: THREE.Vector3;
  dashLen: number;
  scale: number;
  baseYaw: number;
}

/**
 * Procedural Ukiyo-e sumi-e brushstroke scale/wave/flame/lightning stripe texture
 * applied to sculptural 3D dragon bodies and tiger mane silhouettes (zero icon cards).
 */
function createSculptStripeTexture(kind: SculptCreatureKind): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (kind === 'water_dragon') {
    grad.addColorStop(0.0, '#071426');
    grad.addColorStop(0.14, '#0369a1');
    grad.addColorStop(0.45, '#0ea5e9');
    grad.addColorStop(0.76, '#7dd3fc');
    grad.addColorStop(0.92, '#ffffff');
    grad.addColorStop(1.0, '#071426');
  } else if (kind === 'flame_tiger' || kind === 'purgatory_dragon') {
    grad.addColorStop(0.0, '#1c0704');
    grad.addColorStop(0.16, '#b91c1c');
    grad.addColorStop(0.44, '#f97316');
    grad.addColorStop(0.75, '#facc15');
    grad.addColorStop(0.92, '#fffbeb');
    grad.addColorStop(1.0, '#1c0704');
  } else {
    grad.addColorStop(0.0, '#090d18');
    grad.addColorStop(0.16, '#38bdf8');
    grad.addColorStop(0.46, '#fde047');
    grad.addColorStop(0.78, '#ffffff');
    grad.addColorStop(0.92, '#bae6fd');
    grad.addColorStop(1.0, '#090d18');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Sumi-e calligraphic wave/scale ink streaks running along length
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const y = 14 + i * 20;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) {
      const wave =
        kind === 'thunder_dragon'
          ? (x % 64 === 0 ? -7 : 7)
          : Math.sin((x / w) * Math.PI * 4 + i * 1.1) * 6;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Luminous white kinetic highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3.0;
  for (let i = 0; i < 3; i++) {
    const y = 26 + i * 32;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.bezierCurveTo(w * 0.35, y - 10, w * 0.65, y + 10, w - 8, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildCompositeDragonHead(
  kind: SculptCreatureKind,
  pal: CreaturePalette,
  stripeTex: THREE.CanvasTexture,
  shellMats: THREE.MeshBasicMaterial[],
  coreMats: THREE.MeshBasicMaterial[],
  inkMats: THREE.MeshBasicMaterial[]
): { headGroup: THREE.Group; jawPivot: THREE.Group } {
  const headGroup = new THREE.Group();

  const shellMat = new THREE.MeshBasicMaterial({
    map: stripeTex,
    color: pal.secondaryHex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: pal.coreHex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const inkMat = new THREE.MeshBasicMaterial({
    color: pal.inkHex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: pal.eyeHex,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
  });
  shellMats.push(shellMat);
  coreMats.push(coreMat, eyeMat);
  inkMats.push(inkMat);

  // 1. Primary Sculpted Eastern Dragon Cranium & Upper Snout (multi-part tapered plates)
  const craniumGeo = new THREE.ConeGeometry(0.56, 1.45, 6);
  craniumGeo.rotateX(Math.PI * 0.5);
  craniumGeo.scale(1.08, 0.72, 1.0);
  const cranium = new THREE.Mesh(craniumGeo, shellMat);
  cranium.position.set(0, 0.14, 0.25);
  cranium.renderOrder = 14;
  headGroup.add(cranium);

  // Bold sumi-e ink outline silhouette slightly larger behind cranium
  const craniumInk = new THREE.Mesh(craniumGeo, inkMat);
  craniumInk.position.set(0, 0.14, 0.22);
  craniumInk.scale.set(1.1, 1.12, 1.05);
  craniumInk.renderOrder = 13;
  headGroup.add(craniumInk);

  // Blazing luminous inner bridge along the snout
  const snoutCoreGeo = new THREE.ConeGeometry(0.32, 1.38, 5);
  snoutCoreGeo.rotateX(Math.PI * 0.5);
  const snoutCore = new THREE.Mesh(snoutCoreGeo, coreMat);
  snoutCore.position.set(0, 0.22, 0.34);
  snoutCore.renderOrder = 15;
  headGroup.add(snoutCore);

  // 2. Sculpted Swept Horns / Wave-Antlers (left & right)
  const hornGeo = new THREE.ConeGeometry(0.11, 1.28, 5);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, coreMat);
    horn.position.set(side * 0.36, 0.44, -0.35);
    horn.rotation.set(-0.98, side * 0.22, side * -0.32);
    horn.renderOrder = 15;
    headGroup.add(horn);

    const hornInk = new THREE.Mesh(hornGeo, inkMat);
    hornInk.position.set(side * 0.36, 0.44, -0.38);
    hornInk.rotation.copy(horn.rotation);
    hornInk.scale.set(1.22, 1.04, 1.22);
    hornInk.renderOrder = 13;
    headGroup.add(hornInk);

    // Sweeping cheek fins / mane crests (Ukiyo-e whiskers)
    const finGeo = new THREE.PlaneGeometry(0.26, 1.35);
    const whisker = new THREE.Mesh(finGeo, shellMat);
    whisker.position.set(side * 0.52, 0.02, -0.22);
    whisker.rotation.set(Math.PI * 0.5 - 0.18, side * 0.45, side * 0.35);
    whisker.renderOrder = 14;
    headGroup.add(whisker);

    // Glowing Fierce Eyes
    const eyeGeo = new THREE.OctahedronGeometry(0.11, 0);
    eyeGeo.scale(0.85, 0.45, 1.6);
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.34, 0.26, 0.34);
    eye.rotation.y = side * 0.28;
    eye.renderOrder = 16;
    headGroup.add(eye);
  }

  // 3. Articulated Roaring Lower Jaw + Fangs
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.05, -0.15);
  const jawGeo = new THREE.ConeGeometry(0.4, 1.15, 5);
  jawGeo.rotateX(Math.PI * 0.5);
  jawGeo.scale(1.0, 0.55, 1.0);
  const jawMesh = new THREE.Mesh(jawGeo, shellMat);
  jawMesh.position.set(0, -0.12, 0.46);
  jawMesh.renderOrder = 14;
  jawPivot.add(jawMesh);

  // Upper & lower fangs
  const fangGeo = new THREE.ConeGeometry(0.06, 0.3, 4);
  for (const side of [-1, 1]) {
    const upperFang = new THREE.Mesh(fangGeo, coreMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(side * 0.24, -0.04, 0.68);
    upperFang.renderOrder = 16;
    headGroup.add(upperFang);

    const lowerFang = new THREE.Mesh(fangGeo, coreMat);
    lowerFang.position.set(side * 0.2, 0.02, 0.72);
    lowerFang.renderOrder = 16;
    jawPivot.add(lowerFang);
  }
  headGroup.add(jawPivot);

  // Extra dorsal crown spikes for Thunder / Purgatory dragons
  if (kind === 'thunder_dragon' || kind === 'purgatory_dragon') {
    const crownGeo = new THREE.ConeGeometry(0.14, 0.92, 4);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(crownGeo, coreMat);
      sp.position.set(0, 0.52 - i * 0.06, -0.22 - i * 0.24);
      sp.rotation.x = -0.82 - i * 0.14;
      sp.renderOrder = 15;
      headGroup.add(sp);
    }
  }

  return { headGroup, jawPivot };
}

function buildCompositeFlameTiger(
  pal: CreaturePalette,
  stripeTex: THREE.CanvasTexture
): TigerRig {
  const root = new THREE.Group();
  root.visible = false;
  const materials: THREE.MeshBasicMaterial[] = [];

  const bodyMat = new THREE.MeshBasicMaterial({
    map: stripeTex,
    color: pal.secondaryHex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: pal.coreHex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const inkMat = new THREE.MeshBasicMaterial({
    color: pal.inkHex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  materials.push(bodyMat, glowMat, inkMat);

  const headGroup = new THREE.Group();
  // Broad sculpted feline skull & brow
  const skullGeo = new THREE.OctahedronGeometry(0.68, 1);
  skullGeo.scale(1.18, 0.88, 1.25);
  const skull = new THREE.Mesh(skullGeo, bodyMat);
  skull.renderOrder = 14;
  headGroup.add(skull);

  const skullInk = new THREE.Mesh(skullGeo, inkMat);
  skullInk.scale.set(1.09, 1.09, 1.06);
  skullInk.position.z = -0.04;
  skullInk.renderOrder = 13;
  headGroup.add(skullInk);

  // Broad feline muzzle bridge
  const muzzleGeo = new THREE.BoxGeometry(0.62, 0.36, 0.72);
  const muzzle = new THREE.Mesh(muzzleGeo, glowMat);
  muzzle.position.set(0, -0.02, 0.64);
  muzzle.renderOrder = 15;
  headGroup.add(muzzle);

  // Pointed Flame Tiger ears, fierce eyes, and cheek blaze flares
  const earGeo = new THREE.ConeGeometry(0.18, 0.52, 4);
  const eyeGeo = new THREE.OctahedronGeometry(0.13, 0);
  eyeGeo.scale(1.2, 0.42, 0.8);
  const fangGeo = new THREE.ConeGeometry(0.08, 0.42, 4);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, bodyMat);
    ear.position.set(side * 0.48, 0.56, -0.05);
    ear.rotation.set(-0.22, 0, side * -0.42);
    ear.renderOrder = 14;
    headGroup.add(ear);

    const eye = new THREE.Mesh(eyeGeo, glowMat);
    eye.position.set(side * 0.36, 0.2, 0.56);
    eye.rotation.set(0.1, side * 0.28, side * -0.25);
    eye.renderOrder = 16;
    headGroup.add(eye);

    const fang = new THREE.Mesh(fangGeo, glowMat);
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.24, -0.22, 0.84);
    fang.renderOrder = 16;
    headGroup.add(fang);
  }

  // Articulated Roaring Tiger Jaw
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.16, 0.12);
  const jawGeo = new THREE.BoxGeometry(0.54, 0.24, 0.78);
  const jaw = new THREE.Mesh(jawGeo, bodyMat);
  jaw.position.set(0, -0.14, 0.48);
  jaw.renderOrder = 14;
  jawPivot.add(jaw);
  headGroup.add(jawPivot);

  // Radiating Ukiyo-e Flame Mane Crest Ring around the Tiger's head
  const maneGroup = new THREE.Group();
  const maneSpikeGeo = new THREE.ConeGeometry(0.24, 1.35, 4);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const spike = new THREE.Mesh(maneSpikeGeo, i % 2 === 0 ? bodyMat : glowMat);
    spike.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.62, -0.28);
    spike.rotation.z = a - Math.PI * 0.5;
    spike.rotation.x = -0.68;
    spike.renderOrder = i % 2 === 0 ? 14 : 15;
    maneGroup.add(spike);
  }
  headGroup.add(maneGroup);
  root.add(headGroup);

  // Sweeping Twin Flame Claw Arcs flanking the Tiger's lunge
  const clawGeo = new THREE.TorusGeometry(0.95, 0.14, 6, 18, Math.PI * 0.82);
  const clawLeft = new THREE.Mesh(clawGeo, glowMat);
  clawLeft.position.set(-1.15, -0.1, 0.25);
  clawLeft.rotation.set(0.35, 0.52, -0.75);
  clawLeft.renderOrder = 15;
  root.add(clawLeft);

  const clawRight = new THREE.Mesh(clawGeo, glowMat);
  clawRight.position.set(1.15, -0.1, 0.25);
  clawRight.rotation.set(0.35, -0.52, Math.PI + 0.75);
  clawRight.renderOrder = 15;
  root.add(clawRight);

  // Trailing surging flame torso ribbon segments behind the roaring head
  const bodySegments: THREE.Mesh[] = [];
  const segGeo = new THREE.ConeGeometry(0.62, 1.15, 6);
  segGeo.rotateX(-Math.PI * 0.5);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? bodyMat : glowMat);
    const taper = 1 - i * 0.13;
    seg.scale.set(taper * 1.1, taper * 0.78, taper);
    seg.position.set(0, 0, -0.8 - i * 0.68);
    seg.renderOrder = 13;
    root.add(seg);
    bodySegments.push(seg);
  }

  return {
    root,
    headGroup,
    jawPivot,
    maneGroup,
    clawLeft,
    clawRight,
    bodySegments,
    materials,
    active: false,
    age: 0,
    maxAge: 0.78,
    origin: new THREE.Vector3(),
    fwd: new THREE.Vector3(0, 0, 1),
    right: new THREE.Vector3(1, 0, 0),
    dashLen: 6.8,
    scale: 1,
    baseYaw: 0,
  };
}

export interface BreathingSculptVfxPool {
  spawnDragon: (
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    options?: {
      length?: number;
      radiusAmp?: number;
      scale?: number;
      duration?: number;
      mode?: 'spiral_forward' | 'sky_dive' | 'coil_orbit';
      quality?: SculptVfxQuality;
    }
  ) => void;
  spawnFlameTiger?: (
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    options?: {
      dashLen?: number;
      scale?: number;
      duration?: number;
      quality?: SculptVfxQuality;
    }
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const _tmpPos = new THREE.Vector3();
const _tmpNext = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);

/**
 * Pooled zero-GC 3D Sculptural Anime Creature VFX (Water Dragon, Flame Tiger,
 * Purgatory Dragon, Lightning Dragon) styled to harmonize with the Ukiyo-e slash ribbons.
 */
export function createBreathingSculptVfxPool(
  parent: THREE.Object3D,
  kind: 'water_dragon' | 'purgatory_dragon' | 'thunder_dragon',
  poolSize = 2
): BreathingSculptVfxPool {
  const pal = CREATURE_PALETTES[kind];
  const stripeTex = createSculptStripeTexture(kind);
  const segBodyGeo = new THREE.CylinderGeometry(0.46, 0.36, 1.15, 7, 1, true);
  segBodyGeo.rotateX(Math.PI * 0.5);
  const finGeo = new THREE.PlaneGeometry(0.95, 1.15);

  const dragons: DragonRig[] = [];
  for (let p = 0; p < poolSize; p++) {
    const root = new THREE.Group();
    root.visible = false;
    const shellMaterials: THREE.MeshBasicMaterial[] = [];
    const coreMaterials: THREE.MeshBasicMaterial[] = [];
    const inkMaterials: THREE.MeshBasicMaterial[] = [];

    const { headGroup, jawPivot } = buildCompositeDragonHead(
      kind,
      pal,
      stripeTex,
      shellMaterials,
      coreMaterials,
      inkMaterials
    );
    root.add(headGroup);

    const bodyShellMat = new THREE.MeshBasicMaterial({
      map: stripeTex,
      color: pal.secondaryHex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const finCoreMat = new THREE.MeshBasicMaterial({
      color: pal.coreHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    shellMaterials.push(bodyShellMat);
    coreMaterials.push(finCoreMat);

    const segments: THREE.Mesh[] = [];
    const finSegments: THREE.Mesh[] = [];
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Mesh(segBodyGeo, bodyShellMat);
      seg.renderOrder = 12;
      root.add(seg);
      segments.push(seg);

      const fin = new THREE.Mesh(finGeo, finCoreMat);
      fin.renderOrder = 13;
      root.add(fin);
      finSegments.push(fin);
    }

    parent.add(root);
    dragons.push({
      root,
      headGroup,
      jawPivot,
      segments,
      finSegments,
      coreMaterials,
      shellMaterials,
      inkMaterials,
      active: false,
      age: 0,
      maxAge: 1.4,
      origin: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(1, 0, 0),
      length: 10.5,
      radiusAmp: 1.55,
      scale: 1,
      mode: 'spiral_forward',
      baseYaw: 0,
    });
  }

  // Optional Flame Tiger pool attached alongside Purgatory Dragon for Flame Breathing 5th Form (Enko)
  let tigers: TigerRig[] = [];
  let tigerStripeTex: THREE.CanvasTexture | null = null;
  if (kind === 'purgatory_dragon') {
    tigerStripeTex = createSculptStripeTexture('flame_tiger');
    for (let p = 0; p < poolSize; p++) {
      const tiger = buildCompositeFlameTiger(CREATURE_PALETTES.flame_tiger, tigerStripeTex);
      parent.add(tiger.root);
      tigers.push(tiger);
    }
  }

  let dragonCursor = 0;
  let tigerCursor = 0;

  const evalDragonSpinePoint = (
    d: DragonRig,
    u: number, // 0 = head, 1 = tail
    t: number, // animation progress 0..1
    out: THREE.Vector3
  ) => {
    const headAdvance = Math.pow(Math.min(1, t / 0.85), 0.78);
    const travel = headAdvance * d.length;
    const distFromOrigin = travel - u * d.length * 0.62;
    const taperEnv = Math.sin(Math.min(1, Math.max(0, 1 - u * 0.85)) * Math.PI * 0.85 + 0.15);

    if (d.mode === 'sky_dive') {
      // Sweeping helical descent from sky into impact crater (10th Form Raikō Tenrai)
      const hProg = Math.max(0, 1 - headAdvance * 1.12 + u * 0.58);
      const spiralAng = t * 10.5 - u * 7.2;
      const rad = (0.85 + hProg * 1.9) * d.radiusAmp * 0.68;
      out.set(
        d.origin.x + d.fwd.x * (2.6 + Math.cos(spiralAng) * rad) + d.right.x * Math.sin(spiralAng) * rad,
        d.origin.y + 0.55 + hProg * 10.5,
        d.origin.z + d.fwd.z * (2.6 + Math.cos(spiralAng) * rad) + d.right.z * Math.sin(spiralAng) * rad
      );
      return;
    }

    if (d.mode === 'coil_orbit') {
      // Surging coiling dragon spiraling tightly around the slayer's forward advance (10th Form Seisei Ruten)
      const coilAng = t * 9.5 - u * 6.4;
      const rad = d.radiusAmp * (0.75 + 0.35 * Math.sin(u * Math.PI));
      const lat = Math.cos(coilAng) * rad;
      const lift = 1.15 + Math.sin(coilAng) * (rad * 0.62) + (1 - u) * 0.55;
      out.set(
        d.origin.x + d.fwd.x * (0.8 + distFromOrigin) + d.right.x * lat,
        d.origin.y + Math.max(0.45, lift),
        d.origin.z + d.fwd.z * (0.8 + distFromOrigin) + d.right.z * lat
      );
      return;
    }

    // Default 'spiral_forward': dramatic corkscrew charge (Rengoku / Honoikazuchi no Kami)
    const spiralAng = t * 11.0 - u * 5.8;
    const rad = d.radiusAmp * 0.82 * taperEnv;
    const lat = Math.sin(spiralAng) * rad;
    const vert = 1.25 + Math.cos(spiralAng) * rad * 0.56 + Math.sin(t * Math.PI) * 0.35;
    out.set(
      d.origin.x + d.fwd.x * (0.9 + distFromOrigin) + d.right.x * lat,
      d.origin.y + Math.max(0.42, vert),
      d.origin.z + d.fwd.z * (0.9 + distFromOrigin) + d.right.z * lat
    );
  };

  const spawnDragon: BreathingSculptVfxPool['spawnDragon'] = (
    origin,
    fwd,
    right,
    options = {}
  ) => {
    if (options.quality === 'desativado') return;
    const d = dragons[dragonCursor];
    dragonCursor = (dragonCursor + 1) % dragons.length;

    d.active = true;
    d.age = 0;
    d.maxAge = options.duration ?? 1.35;
    d.origin.copy(origin);
    d.fwd.copy(fwd).normalize();
    d.right.copy(right).normalize();
    d.length = options.length ?? 10.5;
    d.radiusAmp = options.radiusAmp ?? 1.55;
    d.scale = (options.scale ?? 1.0) * (options.quality === 'baixa' ? 0.85 : 1.0);
    d.mode = options.mode ?? 'spiral_forward';
    d.baseYaw = Math.atan2(d.fwd.x, d.fwd.z);
    d.root.visible = true;
  };

  const spawnFlameTiger: NonNullable<BreathingSculptVfxPool['spawnFlameTiger']> = (
    origin,
    fwd,
    right,
    options = {}
  ) => {
    if (tigers.length === 0 || options.quality === 'desativado') return;
    const tg = tigers[tigerCursor];
    tigerCursor = (tigerCursor + 1) % tigers.length;

    tg.active = true;
    tg.age = 0;
    tg.maxAge = options.duration ?? 0.72;
    tg.origin.copy(origin);
    tg.fwd.copy(fwd).normalize();
    tg.right.copy(right).normalize();
    tg.dashLen = options.dashLen ?? 6.8;
    tg.scale = (options.scale ?? 1.15) * (options.quality === 'baixa' ? 0.85 : 1.0);
    tg.baseYaw = Math.atan2(tg.fwd.x, tg.fwd.z);
    tg.root.visible = true;
  };

  const update: BreathingSculptVfxPool['update'] = (dt) => {
    const step = Math.min(0.05, Math.max(0, dt));

    for (let p = 0; p < dragons.length; p++) {
      const d = dragons[p];
      if (!d.active) continue;
      d.age += step;
      if (d.age >= d.maxAge) {
        d.active = false;
        d.root.visible = false;
        continue;
      }
      const t = d.age / d.maxAge;
      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = t > 0.74 ? Math.max(0, 1 - (t - 0.74) / 0.26) : 1;
      const alpha = fadeIn * fadeOut;

      for (let m = 0; m < d.shellMaterials.length; m++) {
        d.shellMaterials[m].opacity = 0.92 * alpha;
      }
      for (let m = 0; m < d.coreMaterials.length; m++) {
        d.coreMaterials[m].opacity = 0.96 * alpha;
      }
      for (let m = 0; m < d.inkMaterials.length; m++) {
        d.inkMaterials[m].opacity = 0.88 * alpha;
      }

      // Position & orient Dragon Head along forward tangent
      evalDragonSpinePoint(d, 0.0, t, _tmpPos);
      evalDragonSpinePoint(d, 0.06, t, _tmpNext);
      d.headGroup.position.copy(_tmpPos);
      // Look forward along travel vector (_tmpPos - _tmpNext)
      _tmpNext.subVectors(_tmpPos, _tmpNext).add(_tmpPos);
      d.headGroup.up.copy(_tmpUp);
      d.headGroup.lookAt(_tmpNext);
      const headScale = d.scale * (0.9 + fadeIn * 0.25);
      d.headGroup.scale.setScalar(headScale);
      d.jawPivot.rotation.x = 0.34 + Math.sin(t * 18) * 0.14;

      // Update undulating articulated body segments & dorsal Ukiyo-e fins
      for (let i = 0; i < SEGMENT_COUNT; i++) {
        const u0 = (i + 0.5) / SEGMENT_COUNT;
        const uPrev = Math.max(0, i / SEGMENT_COUNT);
        evalDragonSpinePoint(d, u0, t, _tmpPos);
        evalDragonSpinePoint(d, uPrev, t, _tmpNext);

        const seg = d.segments[i];
        const fin = d.finSegments[i];
        const taper = Math.max(0.18, (1 - u0 * 0.82) * d.scale);
        const segLen = Math.max(0.55, _tmpPos.distanceTo(_tmpNext) * 1.35);

        seg.position.copy(_tmpPos);
        seg.up.copy(_tmpUp);
        seg.lookAt(_tmpNext);
        seg.scale.set(taper * 1.15, taper * 0.95, segLen);

        fin.position.copy(_tmpPos);
        fin.position.y += 0.28 * taper;
        fin.up.copy(_tmpUp);
        fin.lookAt(_tmpNext);
        fin.rotateZ(Math.sin(t * 16 + i * 0.9) * 0.38);
        fin.scale.set(taper * 1.35, taper * 1.2, segLen * 0.9);
      }
    }

    for (let p = 0; p < tigers.length; p++) {
      const tg = tigers[p];
      if (!tg.active) continue;
      tg.age += step;
      if (tg.age >= tg.maxAge) {
        tg.active = false;
        tg.root.visible = false;
        continue;
      }
      const t = tg.age / tg.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;
      const alpha = fadeIn * fadeOut;

      for (let m = 0; m < tg.materials.length; m++) {
        tg.materials[m].opacity = (m === 1 ? 0.96 : 0.9) * alpha;
      }

      const advance = 1.2 + easeOut * tg.dashLen;
      const pounceY = 1.25 + Math.sin(t * Math.PI) * 0.72;
      tg.root.position.set(
        tg.origin.x + tg.fwd.x * advance,
        tg.origin.y + pounceY,
        tg.origin.z + tg.fwd.z * advance
      );
      tg.root.rotation.set(-0.14 * Math.cos(t * Math.PI), tg.baseYaw, Math.sin(t * Math.PI * 3) * 0.08);
      tg.root.scale.setScalar(tg.scale * (0.78 + easeOut * 0.45));
      tg.jawPivot.rotation.x = 0.28 + Math.sin(t * Math.PI) * 0.38;
      tg.maneGroup.rotation.z = t * 2.8;
      tg.clawLeft.rotation.x = 0.35 + t * 2.4;
      tg.clawRight.rotation.x = 0.35 + t * 2.4;

      for (let i = 0; i < tg.bodySegments.length; i++) {
        const seg = tg.bodySegments[i];
        seg.position.x = Math.sin(t * 16 - i * 0.9) * 0.22;
        seg.position.y = Math.cos(t * 14 - i * 0.7) * 0.14;
      }
    }
  };

  const dispose: BreathingSculptVfxPool['dispose'] = () => {
    for (let p = 0; p < dragons.length; p++) {
      parent.remove(dragons[p].root);
      for (const m of dragons[p].shellMaterials) m.dispose();
      for (const m of dragons[p].coreMaterials) m.dispose();
      for (const m of dragons[p].inkMaterials) m.dispose();
    }
    for (let p = 0; p < tigers.length; p++) {
      parent.remove(tigers[p].root);
      for (const m of tigers[p].materials) m.dispose();
    }
    segBodyGeo.dispose();
    finGeo.dispose();
    stripeTex.dispose();
    if (tigerStripeTex) tigerStripeTex.dispose();
  };

  return {
    spawnDragon,
    spawnFlameTiger: kind === 'purgatory_dragon' ? spawnFlameTiger : undefined,
    update,
    dispose,
  };
}

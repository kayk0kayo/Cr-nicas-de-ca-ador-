import * as THREE from 'three';
import {
  createChochinLanternTexture,
  createNaturalRockTexture,
  createStoneToroWindowTexture,
  createTreeBarkTexture,
  createTreeLeafClusterTexture,
} from './textures';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  computeComboSlashPose,
  createUkiyoeSlashPool,
  type UkiyoeSlashQuality,
} from './ukiyoeSlashVfx';
import { createBreathingSculptVfxPool } from './breathingFormSculptVfx';

export interface Vec2XZ {
  x: number;
  z: number;
}

export const THUNDER_MOUNTAIN_ID = 6;
export const THUNDER_MOUNTAIN_CENTER: Vec2XZ = { x: -566, z: -566 }; // ~800.4m NW of V1 (0, 0)
export const THUNDER_MOUNTAIN_SUMMIT_HEIGHT = 18;
export const THUNDER_MOUNTAIN_PLAT_RADIUS = 27;
export const THUNDER_MOUNTAIN_BASE_RADIUS = 138;

// Landmark positions on and at the base of Mount Raikō
export const THUNDER_MOUNTAIN_HOUSE_POS: Vec2XZ = { x: -574, z: -574 };
export const THUNDER_MOUNTAIN_MASTER_POS: Vec2XZ = { x: -568.5, z: -567.8 };
export const THUNDER_MOUNTAIN_TRAINING_CENTER: Vec2XZ = { x: -551.5, z: -564.5 };
export const THUNDER_MOUNTAIN_DUMMY_POS: Vec2XZ = { x: -551.5, z: -564.5 };
export const THUNDER_MOUNTAIN_SPAWN_POS: Vec2XZ = { x: -558.5, z: -553.5 };
export const THUNDER_MOUNTAIN_BASE_GATE_POS: Vec2XZ = { x: -468, z: -468 }; // r ≈ 138.6m SE of summit

// SE approach direction from summit toward Village 1
const SE_DIR_X = Math.SQRT1_2;
const SE_DIR_Z = Math.SQRT1_2;

/**
 * Smooth, compact walkable elevation profile for Mount Raikō (~800m NW of Village 1).
 * Features a flat summit plateau (radius 27m at +18m elevation) and a very gentle
 * southeast slope along the dirt trail so climbing & walking anywhere feels smooth.
 */
export function getThunderMountainElevation(x: number, z: number): number {
  const dx = x - THUNDER_MOUNTAIN_CENTER.x;
  const dz = z - THUNDER_MOUNTAIN_CENTER.z;
  const distSq = dx * dx + dz * dz;
  const maxR = THUNDER_MOUNTAIN_BASE_RADIUS + 26;
  if (distSq >= maxR * maxR) return 0;

  const dist = Math.sqrt(distSq);
  if (dist <= THUNDER_MOUNTAIN_PLAT_RADIUS) {
    return THUNDER_MOUNTAIN_SUMMIT_HEIGHT;
  }

  // Slightly extend the SE ramp corridor along the dirt trail for a gentle climb grade
  const invD = 1 / Math.max(0.001, dist);
  const dotSE = (dx * invD) * SE_DIR_X + (dz * invD) * SE_DIR_Z;
  const trailAlignment = Math.max(0, (dotSE - 0.55) / 0.45);
  const effectiveBaseR = THUNDER_MOUNTAIN_BASE_RADIUS + trailAlignment * 16;

  if (dist >= effectiveBaseR) return 0;

  const t = (dist - THUNDER_MOUNTAIN_PLAT_RADIUS) / (effectiveBaseR - THUNDER_MOUNTAIN_PLAT_RADIUS);
  // Smooth cosine falloff with subtle walkable ridges off-trail
  const smooth = 0.5 * (1 + Math.cos(t * Math.PI));
  const shaped = Math.pow(smooth, 1.15);
  const angle = Math.atan2(dz, dx);
  const offTrailMask = (1 - trailAlignment * 0.92) * Math.sin(t * Math.PI);
  const ridgeDetail =
    offTrailMask *
    (Math.sin(angle * 5 + dist * 0.045) * 0.85 + Math.cos(angle * 9 - dist * 0.03) * 0.45);

  return Math.max(0, THUNDER_MOUNTAIN_SUMMIT_HEIGHT * shaped + ridgeDetail);
}

/**
 * Builds the ~800m dirt trail waypoints from Village 1's NW gate all the way up
 * through the Mountain Base Checkpoint Torii onto Mount Raikō's summit courtyard.
 */
export function buildThunderMountainTrailWaypoints(
  v1Center: Vec2XZ,
  v1Radius: number
): Vec2XZ[] {
  const nwX = -Math.SQRT1_2;
  const nwZ = -Math.SQRT1_2;
  const startX = v1Center.x + nwX * (v1Radius + 3.5);
  const startZ = v1Center.z + nwZ * (v1Radius + 3.5);
  const baseX = THUNDER_MOUNTAIN_BASE_GATE_POS.x;
  const baseZ = THUNDER_MOUNTAIN_BASE_GATE_POS.z;

  const pts: Vec2XZ[] = [
    { x: startX, z: startZ },
    { x: startX + nwX * 14, z: startZ + nwZ * 14 },
  ];

  // Organic winding dirt road through the NW forest (from V1 NW gate to Mountain Base Gate)
  const forestSteps = 16;
  const perpX = -nwZ;
  const perpZ = nwX;
  for (let i = 1; i < forestSteps; i++) {
    const f = i / forestSteps;
    const lx = THREE.MathUtils.lerp(startX + nwX * 14, baseX, f);
    const lz = THREE.MathUtils.lerp(startZ + nwZ * 14, baseZ, f);
    const envelope = Math.sin(f * Math.PI);
    const sway = (Math.sin(f * Math.PI * 3.0) * 14 + Math.cos(f * Math.PI * 5.0) * 5.5) * envelope;
    pts.push({
      x: lx + perpX * sway,
      z: lz + perpZ * sway,
    });
  }

  // Mountain Base Checkpoint Gate -> Graded ascent up the SE face to Summit Plateau
  pts.push({ x: baseX, z: baseZ });
  const climbSteps = 8;
  const summitEntryX = THUNDER_MOUNTAIN_CENTER.x + SE_DIR_X * 19;
  const summitEntryZ = THUNDER_MOUNTAIN_CENTER.z + SE_DIR_Z * 19;
  for (let i = 1; i <= climbSteps; i++) {
    const f = i / climbSteps;
    const lx = THREE.MathUtils.lerp(baseX, summitEntryX, f);
    const lz = THREE.MathUtils.lerp(baseZ, summitEntryZ, f);
    const gentleCurve = Math.sin(f * Math.PI * 2.0) * 6.5 * Math.sin(f * Math.PI);
    pts.push({
      x: lx + perpX * gentleCurve,
      z: lz + perpZ * gentleCurve,
    });
  }

  // Final stretch into the rustic house courtyard
  pts.push({ x: THUNDER_MOUNTAIN_CENTER.x + 7, z: THUNDER_MOUNTAIN_CENTER.z + 7 });
  pts.push({ x: THUNDER_MOUNTAIN_CENTER.x + 1, z: THUNDER_MOUNTAIN_CENTER.z + 1 });
  return pts;
}

export interface ThunderMountainCompoundResult {
  root: THREE.Group;
  dummyPivot: THREE.Group;
  dummyWorldPos: THREE.Vector3;
  dummyBasePos: THREE.Vector3;
  dummyHitFlashMat: THREE.MeshLambertMaterial;
  baseGateWorldPos: THREE.Vector3;
  spawnShrineWorldPos: THREE.Vector3;
  spawnMarkerMesh: THREE.Mesh;
  spawnOrbMesh: THREE.Mesh;
  spawnOrbMat: THREE.MeshBasicMaterial;
  spawnMarkerBaseY: number;
  spawnOrbBaseY: number;
  dispose: () => void;
}

export interface NaturalDirtTrailResult {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a high-resolution, terrain-conforming natural packed-dirt footpath from Village 1's NW gate
 * all the way up Mount Raikō's slopes to the summit courtyard.
 * Every single ribbon vertex samples the exact terrain ground height so the player's feet never sink
 * or float, while feathered alpha edges, organic width sway, and scattered mossy pebbles make it look natural.
 */
export function buildNaturalThunderDirtTrail(
  scene: THREE.Scene,
  waypoints: Vec2XZ[],
  groundHeightAt: (x: number, z: number) => number,
  maxAniso: number
): NaturalDirtTrailResult {
  const group = new THREE.Group();
  group.name = 'NaturalThunderDirtTrail';
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  if (waypoints.length < 2) {
    return { group, dispose: () => {} };
  }

  // 1. Procedural natural packed-earth footpath texture with soft organic feathered alpha borders
  const trailCanvas = document.createElement('canvas');
  trailCanvas.width = 512;
  trailCanvas.height = 512;
  const ctx = trailCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Horizontal alpha & earthy soil gradient across U (0..512): transparent mossy edges -> packed warm dirt center
  const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
  baseGrad.addColorStop(0.0, 'rgba(72, 62, 42, 0.0)');
  baseGrad.addColorStop(0.09, 'rgba(84, 68, 45, 0.42)');
  baseGrad.addColorStop(0.2, 'rgba(116, 90, 58, 0.92)');
  baseGrad.addColorStop(0.36, 'rgba(134, 105, 70, 0.98)');
  baseGrad.addColorStop(0.5, 'rgba(122, 95, 62, 0.96)');
  baseGrad.addColorStop(0.64, 'rgba(136, 107, 71, 0.98)');
  baseGrad.addColorStop(0.8, 'rgba(114, 88, 56, 0.92)');
  baseGrad.addColorStop(0.91, 'rgba(82, 66, 44, 0.42)');
  baseGrad.addColorStop(1.0, 'rgba(72, 62, 42, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle worn dual foot-tracks & dappled earth mottling (seamlessly tiled in Y)
  for (let i = 0; i < 650; i++) {
    const seed1 = Math.sin(i * 12.9898) * 43758.5453;
    const r1 = seed1 - Math.floor(seed1);
    const seed2 = Math.sin(i * 78.233 + 1.3) * 43758.5453;
    const r2 = seed2 - Math.floor(seed2);
    const seed3 = Math.sin(i * 45.164 + 7.1) * 43758.5453;
    const r3 = seed3 - Math.floor(seed3);

    const cx = 56 + r1 * 400;
    const cy = r2 * 512;
    const edgeFade = Math.max(0, 1 - Math.abs(cx - 256) / 215);
    const rx = 5 + r3 * 22;
    const ry = 8 + (1 - r3) * 28;
    const tone = i % 3 === 0 ? 'rgba(82,61,39,' : i % 3 === 1 ? 'rgba(156,128,88,' : 'rgba(98,77,49,';
    ctx.fillStyle = `${tone}${(0.12 + r3 * 0.14) * edgeFade})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (r1 - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Wrap vertically so V repeats seamlessly
    if (cy < ry) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + 512, rx, ry, (r1 - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (cy > 512 - ry) {
      ctx.beginPath();
      ctx.ellipse(cx, cy - 512, rx, ry, (r1 - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Scattered embedded small gravel pebbles & dry pine needles along the dirt path
  for (let i = 0; i < 420; i++) {
    const px = 68 + ((i * 73) % 376);
    const py = (i * 137) % 512;
    const edgeFade = Math.max(0, 1 - Math.abs(px - 256) / 205);
    const rad = 1.4 + (i % 4) * 1.1;
    ctx.fillStyle =
      i % 4 === 0
        ? `rgba(148,140,126,${0.55 * edgeFade})`
        : i % 4 === 1
        ? `rgba(74,62,48,${0.48 * edgeFade})`
        : i % 4 === 2
        ? `rgba(110,96,72,${0.42 * edgeFade})`
        : `rgba(88,96,58,${0.32 * edgeFade})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rad * 1.25, rad * 0.85, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic mossy/grassy verge wisps creeping onto outer borders so path edges look hand-worn
  for (let i = 0; i < 160; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const gx = 256 + side * (172 + ((i * 29) % 54));
    const gy = (i * 53) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(74,94,52,0.34)' : 'rgba(92,84,48,0.28)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 10 + (i % 9), 14 + (i % 12), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Softly erode outer 12% borders using destination-out irregular alpha mask for natural ragged edges
  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < 512; y += 8) {
    const waveL = 18 + Math.sin(y * 0.049) * 14 + Math.cos(y * 0.123) * 8;
    const waveR = 18 + Math.cos(y * 0.061) * 14 + Math.sin(y * 0.11) * 8;
    const gL = ctx.createLinearGradient(0, y, waveL + 26, y);
    gL.addColorStop(0, 'rgba(0,0,0,1)');
    gL.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, y, waveL + 26, 9);

    const gR = ctx.createLinearGradient(512, y, 512 - (waveR + 26), y);
    gR.addColorStop(0, 'rgba(0,0,0,1)');
    gR.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gR;
    ctx.fillRect(512 - (waveR + 26), y, waveR + 26, 9);
  }
  ctx.globalCompositeOperation = 'source-over';

  const trailTex = new THREE.CanvasTexture(trailCanvas);
  trailTex.colorSpace = THREE.SRGBColorSpace;
  trailTex.wrapS = THREE.ClampToEdgeWrapping;
  trailTex.wrapT = THREE.RepeatWrapping;
  trailTex.anisotropy = Math.min(8, maxAniso);
  disposableTexs.push(trailTex);

  // 2. Smooth Catmull-Rom spline in XZ sampled every ~1.35m for silky natural bends & exact slope conformance
  const curvePts = waypoints.map((p) => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.45);
  const totalLen = Math.max(10, curve.getLength());
  const lengthSteps = Math.max(80, Math.ceil(totalLen / 1.35));
  const cols = 5; // 5 vertices across width: [-1, -0.58, 0, +0.58, +1]
  const colFracs = [-1.0, -0.58, 0.0, 0.58, 1.0];
  const colU = [0.0, 0.21, 0.5, 0.79, 1.0];

  const vertCount = (lengthSteps + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  let cumDist = 0;
  let prevX = curvePts[0].x;
  let prevZ = curvePts[0].z;

  // Store sampled edge anchors for scattering natural mossy trailside stones & wooden trail stakes
  const stonePlacements: Array<{ x: number; y: number; z: number; s: number; ry: number; tint: number }> = [];
  const stakePlacements: Array<{ x: number; y: number; z: number; ry: number }> = [];

  for (let i = 0; i <= lengthSteps; i++) {
    const t = i / lengthSteps;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan);
    const tx = tan.x;
    const tz = tan.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = -tz / tLen;
    const nz = tx / tLen;

    if (i > 0) {
      cumDist += Math.hypot(pt.x - prevX, pt.z - prevZ);
    }
    prevX = pt.x;
    prevZ = pt.z;

    // Gentle organic width variation (meanders between ~3.8m and ~4.9m wide, slightly widening at summit courtyard)
    const summitFlare = t > 0.94 ? ((t - 0.94) / 0.06) * 1.15 : 0;
    const halfW =
      2.18 +
      Math.sin(cumDist * 0.075) * 0.28 +
      Math.cos(cumDist * 0.19) * 0.14 +
      summitFlare;
    const vCoord = cumDist / 5.2;

    for (let c = 0; c < cols; c++) {
      const frac = colFracs[c];
      const vx = pt.x + nx * (frac * halfW);
      const vz = pt.z + nz * (frac * halfW);
      // Sample local 3-point terrain envelope at EVERY vertex so the dirt trail hugs hills & convex slopes with zero dipping or Z-fighting!
      const gyCenter = groundHeightAt(vx, vz);
      const gyFwd = groundHeightAt(vx + (tx / tLen) * 0.45, vz + (tz / tLen) * 0.45);
      const gyBack = groundHeightAt(vx - (tx / tLen) * 0.45, vz - (tz / tLen) * 0.45);
      const gy = Math.max(gyCenter, (gyFwd + gyBack) * 0.5);
      const isOuterEdge = c === 0 || c === cols - 1;
      const vy = isOuterEdge ? gy + 0.005 : gy + 0.028;

      const idx = i * cols + c;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = colU[c];
      uvs[idx * 2 + 1] = vCoord;
    }

    // Scatter natural trailside pebbles / mossy rocks along both verges (no rigid curbs!)
    if (i > 2 && i < lengthSteps - 4 && i % 4 === 0) {
      const side = (i / 4) % 2 === 0 ? 1 : -1;
      const offsetDist = halfW * (0.86 + ((i * 17) % 10) * 0.032);
      const sx = pt.x + nx * side * offsetDist;
      const sz = pt.z + nz * side * offsetDist;
      const sy = groundHeightAt(sx, sz);
      stonePlacements.push({
        x: sx,
        y: sy,
        z: sz,
        s: 0.22 + ((i * 31) % 10) * 0.042,
        ry: (i * 1.7) % (Math.PI * 2),
        tint: i % 3,
      });
    }

    // Place occasional rustic weathered cedar trail-edge stakes on the mountain ascent (last 28% of path)
    if (t > 0.72 && t < 0.96 && i % 15 === 0) {
      const side = (i / 15) % 2 === 0 ? 1 : -1;
      const sx = pt.x + nx * side * (halfW + 0.35);
      const sz = pt.z + nz * side * (halfW + 0.35);
      const sy = groundHeightAt(sx, sz);
      stakePlacements.push({
        x: sx,
        y: sy,
        z: sz,
        ry: Math.atan2(tx, tz),
      });
    }
  }

  for (let i = 0; i < lengthSteps; i++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = i * cols + c;
      const b = a + 1;
      const d = (i + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  ribbonGeo.setIndex(indices);
  ribbonGeo.computeVertexNormals();
  disposableGeos.push(ribbonGeo);

  const ribbonMat = new THREE.MeshLambertMaterial({
    map: trailTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  disposableMats.push(ribbonMat);

  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.receiveShadow = true;
  ribbonMesh.renderOrder = 2;
  ribbonMesh.matrixAutoUpdate = false;
  ribbonMesh.updateMatrix();
  group.add(ribbonMesh);

  // 3. Instanced natural mossy verge stones embedded flush into the soil
  if (stonePlacements.length > 0) {
    const vergeRockTex = createNaturalRockTexture(maxAniso);
    disposableTexs.push(vergeRockTex);
    const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
    const stoneMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: vergeRockTex,
    });
    disposableGeos.push(stoneGeo);
    disposableMats.push(stoneMat);

    const stonesIM = new THREE.InstancedMesh(stoneGeo, stoneMat, stonePlacements.length);
    const dummy = new THREE.Object3D();
    const cColor = new THREE.Color();
    const palette = [0x676359, 0x57614c, 0x766c5c];
    for (let i = 0; i < stonePlacements.length; i++) {
      const sp = stonePlacements[i];
      dummy.position.set(sp.x, sp.y + sp.s * 0.24, sp.z);
      dummy.rotation.set(0.25 * (i % 3), sp.ry, 0.18 * (i % 2));
      dummy.scale.set(sp.s * 1.3, sp.s * 0.52, sp.s * 1.05);
      dummy.updateMatrix();
      stonesIM.setMatrixAt(i, dummy.matrix);
      cColor.setHex(palette[sp.tint % palette.length]);
      stonesIM.setColorAt(i, cColor);
    }
    stonesIM.instanceMatrix.needsUpdate = true;
    if (stonesIM.instanceColor) stonesIM.instanceColor.needsUpdate = true;
    stonesIM.computeBoundingSphere();
    stonesIM.matrixAutoUpdate = false;
    group.add(stonesIM);
  }

  // 4. Instanced rustic hand-hewn cedar guide stakes on the mountain slope
  if (stakePlacements.length > 0) {
    const stakeGeo = new THREE.CylinderGeometry(0.06, 0.085, 1.05, 6);
    const stakeMat = new THREE.MeshLambertMaterial({
      color: 0x453020,
    });
    disposableGeos.push(stakeGeo);
    disposableMats.push(stakeMat);

    const stakesIM = new THREE.InstancedMesh(stakeGeo, stakeMat, stakePlacements.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < stakePlacements.length; i++) {
      const st = stakePlacements[i];
      dummy.position.set(st.x, st.y + 0.44, st.z);
      dummy.rotation.set((i % 2 === 0 ? 1 : -1) * 0.06, st.ry, 0.05);
      dummy.scale.set(1, 0.9 + (i % 3) * 0.14, 1);
      dummy.updateMatrix();
      stakesIM.setMatrixAt(i, dummy.matrix);
    }
    stakesIM.instanceMatrix.needsUpdate = true;
    stakesIM.computeBoundingSphere();
    stakesIM.matrixAutoUpdate = false;
    group.add(stakesIM);
  }

  scene.add(group);
  return {
    group,
    dispose: () => {
      scene.remove(group);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Constructs the full Mount Raikō summit & base landmarks:
 * - Rustic cedar & thatched-roof Master's House with glowing shoji & engawa porch
 * - Training Area beside the house with raked sand, shimenawa posts, weapon rack & Mountain Training Dummy
 * - Mount Raikō permanent Spawnpoint Shrine
 * - Mountain Base Checkpoint Torii (visual marker for Trial 4)
 * - Trail-side wooden lanterns and alpine storm-bent pines
 */
export function buildThunderMountainCompound(
  scene: THREE.Scene,
  groundHeightAt: (x: number, z: number) => number,
  maxAniso: number,
  addBoxCollider: (cx: number, cz: number, halfW: number, halfD: number) => void,
  addCylinderCollider: (cx: number, cz: number, r: number) => void
): ThunderMountainCompoundResult {
  const root = new THREE.Group();
  root.name = 'ThunderMountainCompound';
  const disposableTextures: THREE.Texture[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Procedural deeply rustic mountain-hermitage materials
  const cedarTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#3f2b1c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(22,14,8,0.44)'
            : i % 3 === 1
            ? 'rgba(96,68,42,0.28)'
            : 'rgba(54,66,38,0.14)';
        ctx.fillRect((i * 17) % w, 0, 2 + (i % 5), h);
      }
      // Plank seams & weathered wood knots
      ctx.strokeStyle = 'rgba(14,8,4,0.65)';
      ctx.lineWidth = 2.5;
      for (let y = 0; y < h; y += 42) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = 'rgba(24,14,8,0.55)';
        ctx.beginPath();
        ctx.ellipse((k * 59) % w, (k * 83) % h, 4 + (k % 4), 2.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAniso
  );
  disposableTextures.push(cedarTex);

  const thatchTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a4a31';
      ctx.fillRect(0, 0, w, h);
      // Dense layered reed & weathered straw bundles
      for (let i = 0; i < 950; i++) {
        const rx = (i * 47) % w;
        const ry = (i * 83) % h;
        ctx.fillStyle =
          i % 4 === 0
            ? '#3e3220'
            : i % 4 === 1
            ? '#746142'
            : i % 4 === 2
            ? '#2e2517'
            : '#85704a';
        ctx.fillRect(rx, ry, 2, 16 + (i % 16));
      }
      // Organic mountain moss patches growing across aged thatch
      for (let m = 0; m < 42; m++) {
        const mx = (m * 71) % w;
        const my = (m * 97) % h;
        ctx.fillStyle = m % 2 === 0 ? 'rgba(66,86,44,0.34)' : 'rgba(50,70,34,0.28)';
        ctx.beginPath();
        ctx.ellipse(mx, my, 10 + (m % 14), 7 + (m % 9), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAniso
  );
  thatchTex.repeat.set(3, 2);
  disposableTextures.push(thatchTex);

  // Earthy aged wattle-and-daub mud plaster (Tsuchikabe) flecked with straw & mountain rain weathering
  const plasterTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b4a07e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(84,68,46,0.22)'
            : i % 3 === 1
            ? 'rgba(205,190,158,0.16)'
            : 'rgba(66,76,46,0.11)';
        ctx.fillRect((i * 53) % w, (i * 97) % h, 16 + (i % 14), 10 + (i % 12));
      }
      // Embedded chopped golden straw bits in mud wall
      ctx.strokeStyle = 'rgba(168,142,88,0.42)';
      ctx.lineWidth = 1.2;
      for (let s = 0; s < 160; s++) {
        const sx = (s * 41) % w;
        const sy = (s * 73) % h;
        const ang = (s % 12) * 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * 7, sy + Math.sin(ang) * 7);
        ctx.stroke();
      }
    },
    maxAniso
  );
  disposableTextures.push(plasterTex);

  const shojiTex = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f7df9d');
      grad.addColorStop(1, '#d9a452');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Aged paper texture mottling
      for (let p = 0; p < 60; p++) {
        ctx.fillStyle = 'rgba(130,90,42,0.08)';
        ctx.fillRect((p * 47) % w, (p * 61) % h, 26, 22);
      }
      ctx.strokeStyle = '#2d1c10';
      ctx.lineWidth = 7;
      for (let x = 0; x <= w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 42) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    maxAniso
  );
  disposableTextures.push(shojiTex);

  const cedarMat = trackMat(new THREE.MeshLambertMaterial({ map: cedarTex }));
  const darkTimberMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x26180f }));
  const charredWoodMat = trackMat(
    new THREE.MeshLambertMaterial({ map: cedarTex, color: 0x5c4738 })
  );
  const bambooMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x6f7443 }));
  const thatchMat = trackMat(new THREE.MeshLambertMaterial({ map: thatchTex }));
  const plasterMat = trackMat(new THREE.MeshLambertMaterial({ map: plasterTex }));
  const shojiMat = trackMat(
    new THREE.MeshLambertMaterial({
      map: shojiTex,
      emissive: 0xffa73b,
      emissiveIntensity: 0.45,
    })
  );
  const mountainRockTex = createNaturalRockTexture(maxAniso);
  disposableTextures.push(mountainRockTex);
  const stoneMat = trackMat(
    new THREE.MeshLambertMaterial({ map: mountainRockTex, color: 0x8b908f })
  );
  const mossyStoneMat = trackMat(
    new THREE.MeshLambertMaterial({ map: mountainRockTex, color: 0x768572 })
  );
  const goldAccentMat = trackMat(
    new THREE.MeshPhongMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.32,
      specular: 0xfef08a,
      shininess: 65,
    })
  );
  const thunderOrbMat = trackMat(
    new THREE.MeshPhongMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.95,
      specular: 0xe0f2fe,
      shininess: 90,
    })
  );
  const chochinWarmTex = createChochinLanternTexture('warm');
  const toroWindowTex = createStoneToroWindowTexture();
  const lanternMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xfff8e1,
      map: chochinWarmTex,
      emissive: 0xf59e0b,
      emissiveMap: chochinWarmTex,
      emissiveIntensity: 0.95,
    })
  );
  const stoneLanternBoxMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xfffbeb,
      map: toroWindowTex,
      emissive: 0xf59e0b,
      emissiveMap: toroWindowTex,
      emissiveIntensity: 1.05,
    })
  );
  const ropeMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xb8965c }));
  const shideMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
  );
  const toriiVermilionMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x8b241c }));

  // =========================================================================
  // 1. DEEPLY RUSTIC MOUNTAIN HERMITAGE HOUSE (Traditional Hand-Hewn Minka)
  // =========================================================================
  const houseGroup = new THREE.Group();
  const houseY = groundHeightAt(THUNDER_MOUNTAIN_HOUSE_POS.x, THUNDER_MOUNTAIN_HOUSE_POS.z);
  houseGroup.position.set(THUNDER_MOUNTAIN_HOUSE_POS.x, houseY, THUNDER_MOUNTAIN_HOUSE_POS.z);
  // Face SE toward the summit arrival & training area
  houseGroup.rotation.y = Math.PI * 0.25;

  // 1A. Rough stacked mossy stone foundation (Ishigaki) with irregular natural boulders
  const innerFoundation = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.85, 7.6)), mossyStoneMat);
  innerFoundation.position.set(0, 0.34, -0.2);
  innerFoundation.receiveShadow = true;
  houseGroup.add(innerFoundation);

  const roughStoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.68, 0));
  const foundationBoulders: Array<[number, number, number, number]> = [
    [-5.4, 4.4, 1.05, 0.72],
    [-2.8, 4.4, 0.92, 0.68],
    [2.8, 4.4, 0.96, 0.68],
    [5.4, 4.4, 1.08, 0.72],
    [-5.5, 1.8, 1.0, 0.7],
    [-5.5, -1.2, 1.1, 0.74],
    [-5.4, -3.9, 1.15, 0.76],
    [5.5, 1.8, 0.98, 0.7],
    [5.5, -1.2, 1.06, 0.74],
    [5.4, -3.9, 1.12, 0.76],
    [-2.4, -4.1, 1.05, 0.72],
    [0.2, -4.15, 1.15, 0.76],
    [2.8, -4.1, 1.0, 0.72],
  ];
  for (let i = 0; i < foundationBoulders.length; i++) {
    const [bx, bz, sx, sy] = foundationBoulders[i];
    const bMesh = new THREE.Mesh(roughStoneGeo, i % 2 === 0 ? mossyStoneMat : stoneMat);
    bMesh.scale.set(sx * 1.35, sy, sx * 1.1);
    bMesh.position.set(bx, sy * 0.48, bz);
    bMesh.rotation.set(0.2 * (i % 3), i * 1.1, 0.15);
    bMesh.receiveShadow = true;
    bMesh.castShadow = true;
    houseGroup.add(bMesh);
  }

  // Natural flat rough stepping stones leading up to the wooden veranda (Engawa)
  const stepStoneGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 0.24, 7));
  const stepPositions: Array<[number, number, number, number]> = [
    [-0.25, 0.12, 6.25, 0.92],
    [0.18, 0.34, 5.45, 1.05],
    [-0.08, 0.58, 4.78, 1.12],
  ];
  stepPositions.forEach(([sx, sy, sz, sc], idx) => {
    const st = new THREE.Mesh(stepStoneGeo, idx === 1 ? mossyStoneMat : stoneMat);
    st.scale.set(sc * 1.35, 1, sc * 0.72);
    st.position.set(sx, sy, sz);
    st.rotation.y = idx * 0.45;
    st.receiveShadow = true;
    houseGroup.add(st);
  });

  // 1B. Weathered rough plank Engawa porch & round support stilts
  const engawaDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.8, 0.22, 9.2)), cedarMat);
  engawaDeck.position.set(0, 0.84, 0.35);
  engawaDeck.receiveShadow = true;
  engawaDeck.castShadow = true;
  houseGroup.add(engawaDeck);

  // Dark rustic edge rim beam along porch front
  const porchEdgeLog = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.13, 0.14, 12.1, 7)),
    darkTimberMat
  );
  porchEdgeLog.rotation.z = Math.PI * 0.5;
  porchEdgeLog.position.set(0, 0.85, 4.92);
  houseGroup.add(porchEdgeLog);

  // Rustic bamboo veranda railing on the left half of the porch
  const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.82, 6));
  [-5.5, -3.9, -2.3].forEach((rx) => {
    const rp = new THREE.Mesh(railPostGeo, bambooMat);
    rp.position.set(rx, 1.32, 4.76);
    houseGroup.add(rp);
  });
  const topRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6)), bambooMat);
  topRail.rotation.z = Math.PI * 0.5;
  topRail.position.set(-3.9, 1.68, 4.76);
  houseGroup.add(topRail);
  const midRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6)), bambooMat);
  midRail.rotation.z = Math.PI * 0.5;
  midRail.position.set(-3.9, 1.32, 4.76);
  houseGroup.add(midRail);

  // 1C. Wattle-and-daub mud plaster cabin with lower charred cedar (Yakisugi) planks & exposed timber beams
  const cabinBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 3.55, 6.6)), plasterMat);
  cabinBody.position.set(0, 2.72, -0.35);
  cabinBody.castShadow = true;
  cabinBody.receiveShadow = true;
  houseGroup.add(cabinBody);

  const wainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.78, 1.32, 6.78)), charredWoodMat);
  wainscot.position.set(0, 1.62, -0.35);
  houseGroup.add(wainscot);

  // Exposed horizontal dark timber wall girts (Nuki beams) for authentic rural Minka framing
  const wallGirtFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.86, 0.18, 0.18)), darkTimberMat);
  wallGirtFront.position.set(0, 3.65, 2.98);
  houseGroup.add(wallGirtFront);
  const wallGirtSideGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.18, 6.84));
  [-4.88, 4.88].forEach((wx) => {
    const g1 = new THREE.Mesh(wallGirtSideGeo, darkTimberMat);
    g1.position.set(wx, 3.65, -0.35);
    houseGroup.add(g1);
    const g2 = new THREE.Mesh(wallGirtSideGeo, darkTimberMat);
    g2.position.set(wx, 2.28, -0.35);
    houseGroup.add(g2);
  });

  // Warm glowing aged Shoji sliding doors framed by rustic dark wood shutters (Amado)
  const shojiFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 2.4, 0.12)), shojiMat);
  shojiFront.position.set(0, 2.25, 2.98);
  houseGroup.add(shojiFront);

  // Wooden sliding storm shutter panels flanking the Shoji
  const shutterGeo = trackGeo(new THREE.BoxGeometry(1.15, 2.45, 0.16));
  [-3.25, 3.25].forEach((sx) => {
    const sh = new THREE.Mesh(shutterGeo, charredWoodMat);
    sh.position.set(sx, 2.25, 3.0);
    houseGroup.add(sh);
  });

  // Rustic side lattice windows
  const shojiSideGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.32, 2.2));
  const shojiLeft = new THREE.Mesh(shojiSideGeo, shojiMat);
  shojiLeft.position.set(-4.84, 2.65, -0.35);
  houseGroup.add(shojiLeft);
  const shojiRight = new THREE.Mesh(shojiSideGeo, shojiMat);
  shojiRight.position.set(4.84, 2.65, -0.35);
  houseGroup.add(shojiRight);

  // Hand-hewn round cedar log structural columns around veranda & cabin corners
  const logPillarGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.18, 3.85, 7));
  const pillarCoords: Array<[number, number]> = [
    [-5.55, 4.72],
    [-2.45, 4.72],
    [2.45, 4.72],
    [5.55, 4.72],
    [-4.88, 2.98],
    [4.88, 2.98],
    [-4.88, -3.68],
    [4.88, -3.68],
    [0, -3.68],
  ];
  for (let i = 0; i < pillarCoords.length; i++) {
    const [px, pz] = pillarCoords[i];
    const p = new THREE.Mesh(logPillarGeo, darkTimberMat);
    p.position.set(px, 2.82, pz);
    p.rotation.z = ((i % 3) - 1) * 0.015; // subtle hand-hewn organic irregularity
    p.castShadow = true;
    houseGroup.add(p);
  }

  // Round horizontal cedar porch eave beam & protruding exposed roof rafters (Taruki)
  const eaveLog = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 12.6, 7)),
    darkTimberMat
  );
  eaveLog.rotation.z = Math.PI * 0.5;
  eaveLog.position.set(0, 4.52, 4.72);
  houseGroup.add(eaveLog);

  const rafterGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 1.5, 5));
  for (let rx = -5.6; rx <= 5.6; rx += 1.4) {
    const raf = new THREE.Mesh(rafterGeo, cedarMat);
    raf.rotation.x = 0.65;
    raf.position.set(rx, 4.42, 4.95);
    houseGroup.add(raf);
  }

  // Hand-carved raw aged cedar wooden signboard hanging from hemp ropes (no shiny gold border)
  const plaqueTex = makeCanvasTexture(
    512,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = '#312013';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(18,10,5,0.28)' : 'rgba(92,64,38,0.18)';
        ctx.fillRect(0, (i * 5) % h, w, 3);
      }
      ctx.strokeStyle = '#1b1109';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#e6d4a8';
      ctx.font = 'bold 52px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('雷の呼吸 · 桃山', w / 2, h / 2 - 14);
      ctx.fillStyle = '#c8b48a';
      ctx.font = 'bold 22px serif';
      ctx.fillText('CASA DO MESTRE DO TROVÃO', w / 2, h - 30);
    },
    maxAniso
  );
  disposableTextures.push(plaqueTex);
  const plaqueMat = trackMat(new THREE.MeshLambertMaterial({ map: plaqueTex }));
  const housePlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.92, 0.14)), plaqueMat);
  housePlaque.position.set(0, 3.96, 4.82);
  housePlaque.rotation.z = 0.015;
  houseGroup.add(housePlaque);

  // Hemp ropes suspending the signboard
  const hangRopeGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5));
  [-1.15, 1.15].forEach((rx) => {
    const hr = new THREE.Mesh(hangRopeGeo, ropeMat);
    hr.position.set(rx, 4.46, 4.8);
    houseGroup.add(hr);
  });

  // 1D. Thick, steep, multi-layered mossy thatched Kayabuki roof with crossed gable timbers (Chigi) & bamboo poles
  const lowerThatchGeo = trackGeo(new THREE.BoxGeometry(14.8, 0.88, 7.6));
  const roofFront = new THREE.Mesh(lowerThatchGeo, thatchMat);
  roofFront.position.set(0, 5.82, 2.38);
  roofFront.rotation.x = 0.62;
  roofFront.castShadow = true;
  roofFront.receiveShadow = true;
  houseGroup.add(roofFront);

  const roofBack = new THREE.Mesh(lowerThatchGeo, thatchMat);
  roofBack.position.set(0, 5.82, -2.72);
  roofBack.rotation.x = -0.62;
  roofBack.castShadow = true;
  roofBack.receiveShadow = true;
  houseGroup.add(roofBack);

  // Steep upper gable thatch shoulder + recessed wooden smoke-vent triangles
  const gableFillGeo = trackGeo(new THREE.CylinderGeometry(0, 4.2, 2.95, 4));
  const gableLeft = new THREE.Mesh(gableFillGeo, charredWoodMat);
  gableLeft.scale.set(0.35, 1, 1.02);
  gableLeft.rotation.y = Math.PI * 0.25;
  gableLeft.position.set(-4.75, 5.85, -0.17);
  houseGroup.add(gableLeft);
  const gableRight = new THREE.Mesh(gableFillGeo, charredWoodMat);
  gableRight.scale.set(0.35, 1, 1.02);
  gableRight.rotation.y = Math.PI * 0.25;
  gableRight.position.set(4.75, 5.85, -0.17);
  houseGroup.add(gableRight);

  // Heavy bundled thatch ridge cap + bamboo ridge poles bound with hemp rope
  const ridgeCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.52, 0.72, 15.2, 7)), thatchMat);
  ridgeCap.rotation.z = Math.PI * 0.5;
  ridgeCap.position.set(0, 7.82, -0.17);
  ridgeCap.castShadow = true;
  houseGroup.add(ridgeCap);

  const bambooRidgePole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 16.0, 7)),
    bambooMat
  );
  bambooRidgePole.rotation.z = Math.PI * 0.5;
  bambooRidgePole.position.set(0, 8.26, -0.17);
  houseGroup.add(bambooRidgePole);

  // Crossed rustic timber ridge-weight poles (Uma-nori / Chigi) along the thatched roof crest
  const crossLogGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 2.4, 6));
  [-5.2, -1.8, 1.8, 5.2].forEach((cx) => {
    const legA = new THREE.Mesh(crossLogGeo, darkTimberMat);
    legA.position.set(cx, 8.05, 0.28);
    legA.rotation.x = 0.55;
    houseGroup.add(legA);
    const legB = new THREE.Mesh(crossLogGeo, darkTimberMat);
    legB.position.set(cx, 8.05, -0.62);
    legB.rotation.x = -0.55;
    houseGroup.add(legB);
    const lashing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.17, 0.04, 5, 10)), ropeMat);
    lashing.position.set(cx, 8.26, -0.17);
    lashing.rotation.y = Math.PI * 0.5;
    houseGroup.add(lashing);
  });

  // Rustic wooden hearth smoke-vent louver (Kemuridashi) rising near back-left of roof
  const chimneyBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.3, 1.15)), charredWoodMat);
  chimneyBase.position.set(-2.6, 7.2, -1.35);
  houseGroup.add(chimneyBase);
  const chimneyCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 0.45, 4)), thatchMat);
  chimneyCap.rotation.y = Math.PI * 0.25;
  chimneyCap.position.set(-2.6, 8.05, -1.35);
  houseGroup.add(chimneyCap);

  // 1E. Rustic Mountain Homestead Props: Stacked Firewood Lean-To, Bamboo Water Basin & Warm Paper Lanterns
  // Firewood shed roof & stacked split cedar logs on the right side of the cabin
  const shedRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.14, 3.4)), cedarMat);
  shedRoof.position.set(5.68, 2.55, -0.4);
  shedRoof.rotation.z = -0.35;
  houseGroup.add(shedRoof);
  const firewoodLogGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 1.1, 6));
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const log = new THREE.Mesh(firewoodLogGeo, (row + col) % 2 === 0 ? cedarMat : darkTimberMat);
      log.rotation.z = Math.PI * 0.5;
      log.position.set(5.42, 0.34 + row * 0.21, -1.65 + col * 0.34 + (row % 2) * 0.08);
      houseGroup.add(log);
    }
  }

  // Mossy stone water basin (Tsukubai) + bamboo spout + wooden bucket beside porch steps
  const basinStone = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 0.56, 8)),
    mossyStoneMat
  );
  basinStone.position.set(-3.35, 0.28, 5.65);
  houseGroup.add(basinStone);
  const basinWater = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 8)),
    trackMat(new THREE.MeshPhongMaterial({ color: 0x3b6e75, specular: 0xcbeafe, shininess: 85 }))
  );
  basinWater.position.set(-3.35, 0.56, 5.65);
  houseGroup.add(basinWater);
  const spoutPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6)), bambooMat);
  spoutPost.position.set(-3.82, 0.52, 5.65);
  houseGroup.add(spoutPost);
  const spoutPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6)), bambooMat);
  spoutPipe.rotation.z = Math.PI * 0.42;
  spoutPipe.position.set(-3.55, 0.88, 5.65);
  houseGroup.add(spoutPipe);

  // Wooden bucket resting on the porch corner
  const bucketBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.34, 9)), cedarMat);
  bucketBody.position.set(3.45, 1.12, 4.15);
  houseGroup.add(bucketBody);
  const bucketBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.018, 5, 12)), darkTimberMat);
  bucketBand.rotation.x = Math.PI * 0.5;
  bucketBand.position.set(3.45, 1.16, 4.15);
  houseGroup.add(bucketBand);

  // Sculpted pleated Taishō Chōchin porch lanterns hanging from cedar brackets (illumination driven by unified world light pool)
  const porchLathePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const bulge = Math.sin(t * Math.PI);
    const pleat = Math.sin(t * Math.PI * 8) * 0.01 * bulge;
    porchLathePts.push(new THREE.Vector2(0.14 + bulge * 0.1 + pleat, (t - 0.5) * 0.52));
  }
  const lanternBodyGeo = trackGeo(new THREE.LatheGeometry(porchLathePts, 14));
  const lanternCapGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.17, 0.065, 12));
  const lanternHoodGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.12, 8));
  const lanternFinialGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.14, 8));
  [-2.45, 2.45].forEach((lx) => {
    const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.56)), darkTimberMat);
    bracket.position.set(lx, 4.46, 4.74);
    houseGroup.add(bracket);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6)), ropeMat);
    cord.position.set(lx, 4.24, 4.98);
    houseGroup.add(cord);
    const hood = new THREE.Mesh(lanternHoodGeo, darkTimberMat);
    hood.position.set(lx, 4.06, 4.98);
    houseGroup.add(hood);
    const topCap = new THREE.Mesh(lanternCapGeo, darkTimberMat);
    topCap.position.set(lx, 3.98, 4.98);
    houseGroup.add(topCap);
    const body = new THREE.Mesh(lanternBodyGeo, lanternMat);
    body.position.set(lx, 3.72, 4.98);
    houseGroup.add(body);
    const botCap = new THREE.Mesh(lanternCapGeo, darkTimberMat);
    botCap.position.set(lx, 3.46, 4.98);
    houseGroup.add(botCap);
    const tassel = new THREE.Mesh(lanternFinialGeo, goldAccentMat);
    tassel.rotation.x = Math.PI;
    tassel.position.set(lx, 3.35, 4.98);
    houseGroup.add(tassel);
  });

  disposableGeos.push(...batchStaticGroupByMaterial(houseGroup, false));
  root.add(houseGroup);
  // Register house collider covering the rustic cabin & firewood lean-to
  addBoxCollider(THUNDER_MOUNTAIN_HOUSE_POS.x, THUNDER_MOUNTAIN_HOUSE_POS.z, 6.1, 6.1);

  // =========================================================================
  // 2. TRAINING AREA + DEDICATED MOUNTAIN TRAINING DUMMY (next to the house)
  // =========================================================================
  const trainingY = groundHeightAt(
    THUNDER_MOUNTAIN_TRAINING_CENTER.x,
    THUNDER_MOUNTAIN_TRAINING_CENTER.z
  );
  const trainingGroup = new THREE.Group();
  trainingGroup.position.set(
    THUNDER_MOUNTAIN_TRAINING_CENTER.x,
    trainingY,
    THUNDER_MOUNTAIN_TRAINING_CENTER.z
  );

  // Compacted raked sand dojo yard disc
  const sandMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0xcab995 })
  );
  const yardDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.8, 8.2, 0.14, 24)), sandMat);
  yardDisc.position.y = 0.03;
  yardDisc.receiveShadow = true;
  trainingGroup.add(yardDisc);

  // Outer timber curb stones around the sand yard
  const curbGeo = trackGeo(new THREE.TorusGeometry(7.85, 0.18, 7, 32));
  const curb = new THREE.Mesh(curbGeo, darkTimberMat);
  curb.rotation.x = Math.PI * 0.5;
  curb.position.y = 0.1;
  trainingGroup.add(curb);

  // 4 corner training posts with Shimenawa rope & white Shide streamers
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.65, 8));
  const postOffsets: Array<[number, number]> = [
    [-5.6, -5.6],
    [5.6, -5.6],
    [5.6, 5.6],
    [-5.6, 5.6],
  ];
  for (let i = 0; i < postOffsets.length; i++) {
    const [px, pz] = postOffsets[i];
    const post = new THREE.Mesh(postGeo, cedarMat);
    post.position.set(px, 1.3, pz);
    post.castShadow = true;
    trainingGroup.add(post);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.36)), goldAccentMat);
    cap.position.set(px, 2.66, pz);
    trainingGroup.add(cap);

    addCylinderCollider(
      THUNDER_MOUNTAIN_TRAINING_CENTER.x + px,
      THUNDER_MOUNTAIN_TRAINING_CENTER.z + pz,
      0.32
    );
  }

  // Rope lines along the back & sides (leaving the front open for easy entry)
  const ropeSpanGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 11.2, 6));
  const backRope = new THREE.Mesh(ropeSpanGeo, ropeMat);
  backRope.rotation.z = Math.PI * 0.5;
  backRope.position.set(0, 2.25, -5.6);
  trainingGroup.add(backRope);

  const rightRope = new THREE.Mesh(ropeSpanGeo, ropeMat);
  rightRope.rotation.x = Math.PI * 0.5;
  rightRope.position.set(5.6, 2.25, 0);
  trainingGroup.add(rightRope);

  const shideGeo = trackGeo(new THREE.PlaneGeometry(0.22, 0.44));
  for (let i = -3; i <= 3; i++) {
    const sh = new THREE.Mesh(shideGeo, shideMat);
    sh.position.set(i * 1.4, 1.98, -5.6);
    trainingGroup.add(sh);
  }

  // Wooden weapon rack (Bokken / Bamboo Katana stand) at edge of training yard
  const rackGroup = new THREE.Group();
  rackGroup.position.set(4.5, 0, -3.4);
  rackGroup.rotation.y = -0.55;
  const rackPostGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.35, 0.14));
  const rackL = new THREE.Mesh(rackPostGeo, darkTimberMat);
  rackL.position.set(-0.9, 0.68, 0);
  rackGroup.add(rackL);
  const rackR = new THREE.Mesh(rackPostGeo, darkTimberMat);
  rackR.position.set(0.9, 0.68, 0);
  rackGroup.add(rackR);
  for (let b = 0; b < 3; b++) {
    const bokken = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 1.75, 6)), cedarMat);
    bokken.rotation.z = Math.PI * 0.5;
    bokken.position.set(0, 0.52 + b * 0.32, 0.05);
    rackGroup.add(bokken);
  }
  trainingGroup.add(rackGroup);

  // DEDICATED MOUNTAIN TRAINING DUMMY (Makiwara / Straw-wrapped Thunder Dummy)
  const dummyY = groundHeightAt(THUNDER_MOUNTAIN_DUMMY_POS.x, THUNDER_MOUNTAIN_DUMMY_POS.z);
  const dummyBasePos = new THREE.Vector3(
    THUNDER_MOUNTAIN_DUMMY_POS.x,
    dummyY,
    THUNDER_MOUNTAIN_DUMMY_POS.z
  );
  const dummyPivot = new THREE.Group();
  dummyPivot.position.copy(dummyBasePos);

  const dummyHitFlashMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xd9be86,
      emissive: 0x000000,
      emissiveIntensity: 0,
    })
  );

  // Heavy wooden pedestal base
  const dummyStand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.55, 0.68, 0.24, 12)),
    darkTimberMat
  );
  dummyStand.position.y = 0.12;
  dummyStand.receiveShadow = true;
  dummyPivot.add(dummyStand);

  // Central wooden core post
  const dummyPole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.92, 8)),
    cedarMat
  );
  dummyPole.position.y = 1.02;
  dummyPole.castShadow = true;
  dummyPivot.add(dummyPole);

  // Thick wrapped straw torso target
  const dummyTorso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.29, 0.88, 12)),
    dummyHitFlashMat
  );
  dummyTorso.position.y = 1.24;
  dummyTorso.castShadow = true;
  dummyPivot.add(dummyTorso);

  // Yellow-gold & blue thunder target bands painted around torso
  const bandYellow = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.32, 0.032, 6, 16)),
    goldAccentMat
  );
  bandYellow.rotation.x = Math.PI * 0.5;
  bandYellow.position.y = 1.44;
  dummyPivot.add(bandYellow);

  const bandBlue = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.315, 0.028, 6, 16)),
    thunderOrbMat
  );
  bandBlue.rotation.x = Math.PI * 0.5;
  bandBlue.position.y = 1.06;
  dummyPivot.add(bandBlue);

  // Wooden cross-arms
  const dummyArms = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 1.28, 8)),
    cedarMat
  );
  dummyArms.rotation.z = Math.PI * 0.5;
  dummyArms.position.y = 1.48;
  dummyArms.castShadow = true;
  dummyPivot.add(dummyArms);

  // Wrapped straw head + conical sedge hat (Kasa)
  const dummyHead = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.22, 10, 10)),
    dummyHitFlashMat
  );
  dummyHead.position.y = 1.94;
  dummyHead.castShadow = true;
  dummyPivot.add(dummyHead);

  const dummyHat = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.46, 0.22, 12)),
    thatchMat
  );
  dummyHat.position.y = 2.15;
  dummyHat.castShadow = true;
  dummyPivot.add(dummyHat);

  disposableGeos.push(...batchStaticGroupByMaterial(trainingGroup, false));
  root.add(trainingGroup);
  root.add(dummyPivot);
  addCylinderCollider(THUNDER_MOUNTAIN_DUMMY_POS.x, THUNDER_MOUNTAIN_DUMMY_POS.z, 0.55);

  // =========================================================================
  // 3. MOUNT RAIKŌ PERMANENT SPAWNPOINT ALTAR (Altar Only — ZERO NPC!)
  // =========================================================================
  const spawnY = groundHeightAt(THUNDER_MOUNTAIN_SPAWN_POS.x, THUNDER_MOUNTAIN_SPAWN_POS.z);
  const spawnShrineWorldPos = new THREE.Vector3(
    THUNDER_MOUNTAIN_SPAWN_POS.x,
    spawnY,
    THUNDER_MOUNTAIN_SPAWN_POS.z
  );
  const shrineGroup = new THREE.Group();
  shrineGroup.position.copy(spawnShrineWorldPos);
  shrineGroup.rotation.y = Math.PI * 0.25;
  const shrineStaticGroup = new THREE.Group();
  shrineGroup.add(shrineStaticGroup);

  // Two-tier weathered rough mountain stone altar dais
  const shrineBaseLower = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.72, 1.98, 0.26, 8)),
    mossyStoneMat
  );
  shrineBaseLower.position.y = 0.13;
  shrineBaseLower.receiveShadow = true;
  shrineStaticGroup.add(shrineBaseLower);

  const shrineBaseUpper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.25, 1.45, 0.22, 8)),
    stoneMat
  );
  shrineBaseUpper.position.y = 0.37;
  shrineBaseUpper.receiveShadow = true;
  shrineStaticGroup.add(shrineBaseUpper);

  // Carved stone altar pedestal & rustic timber Hokora roof
  const shrinePillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 1.38, 0.78)), stoneMat);
  shrinePillar.position.y = 1.15;
  shrinePillar.castShadow = true;
  shrineStaticGroup.add(shrinePillar);

  const altarSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.18, 1.04)), mossyStoneMat);
  altarSlab.position.y = 1.88;
  altarSlab.castShadow = true;
  shrineStaticGroup.add(altarSlab);

  // Rustic wooden altar posts & pitched cedar shrine canopy
  const altarPostGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 1.15, 6));
  [
    [-0.48, -0.38],
    [0.48, -0.38],
    [-0.48, 0.38],
    [0.48, 0.38],
  ].forEach(([apx, apz]) => {
    const ap = new THREE.Mesh(altarPostGeo, darkTimberMat);
    ap.position.set(apx, 2.45, apz);
    shrineStaticGroup.add(ap);
  });

  const shrineRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.38, 0.72, 4)), darkTimberMat);
  shrineRoof.rotation.y = Math.PI * 0.25;
  shrineRoof.position.y = 3.25;
  shrineRoof.castShadow = true;
  shrineStaticGroup.add(shrineRoof);

  // Shimenawa hemp rope & shide streamers tied across altar front
  const altarRope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.06, 6)), ropeMat);
  altarRope.rotation.z = Math.PI * 0.5;
  altarRope.position.set(0, 2.82, 0.42);
  shrineStaticGroup.add(altarRope);
  [-0.3, 0, 0.3].forEach((sx) => {
    const sh = new THREE.Mesh(shideGeo, shideMat);
    sh.scale.setScalar(0.65);
    sh.position.set(sx, 2.62, 0.44);
    shrineStaticGroup.add(sh);
  });

  // Two sculpted mossy Kasuga stone lanterns (Tōrō) flanking the altar dais
  [-1.35, 1.35].forEach((lx) => {
    const lBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.42)), mossyStoneMat);
    lBase.position.set(lx, 0.08, 0.45);
    shrineStaticGroup.add(lBase);
    const lp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.78, 6)), mossyStoneMat);
    lp.position.set(lx, 0.54, 0.45);
    shrineStaticGroup.add(lp);
    const lShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.1, 0.38)), stoneMat);
    lShelf.position.set(lx, 0.94, 0.45);
    shrineStaticGroup.add(lShelf);
    const lb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.32, 0.28)), stoneLanternBoxMat);
    lb.position.set(lx, 1.15, 0.45);
    shrineStaticGroup.add(lb);
    const lc = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.38, 0.24, 4)), stoneMat);
    lc.rotation.y = Math.PI * 0.25;
    lc.position.set(lx, 1.43, 0.45);
    shrineStaticGroup.add(lc);
    const lOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), goldAccentMat);
    lOrb.position.set(lx, 1.59, 0.45);
    shrineStaticGroup.add(lOrb);
  });
  disposableGeos.push(...batchStaticGroupByMaterial(shrineStaticGroup, false));

  // Interactive glowing Spawn Orb inside the altar (switches to emerald green when bound!)
  const spawnOrbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  const spawnOrbBaseY = 2.36;
  const spawnOrbMesh = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.26, 1)), spawnOrbMat);
  spawnOrbMesh.position.set(0, spawnOrbBaseY, 0);
  shrineGroup.add(spawnOrbMesh);

  const shrineRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.035, 6, 16)), goldAccentMat);
  shrineRing.position.set(0, spawnOrbBaseY, 0);
  shrineGroup.add(shrineRing);

  // Floating diamond Spawnpoint indicator hovering above the altar roof
  const spawnMarkerBaseY = 4.05;
  const spawnMarkerMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.22, 0)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
  );
  spawnMarkerMesh.position.set(0, spawnMarkerBaseY, 0);
  shrineGroup.add(spawnMarkerMesh);

  root.add(shrineGroup);
  addCylinderCollider(THUNDER_MOUNTAIN_SPAWN_POS.x, THUNDER_MOUNTAIN_SPAWN_POS.z, 0.95);

  // =========================================================================
  // 4. MOUNTAIN BASE CHECKPOINT TORII (marks base of Mount Raikō for Trial 4)
  // =========================================================================
  const baseY = groundHeightAt(THUNDER_MOUNTAIN_BASE_GATE_POS.x, THUNDER_MOUNTAIN_BASE_GATE_POS.z);
  const baseGateWorldPos = new THREE.Vector3(
    THUNDER_MOUNTAIN_BASE_GATE_POS.x,
    baseY,
    THUNDER_MOUNTAIN_BASE_GATE_POS.z
  );
  const toriiGroup = new THREE.Group();
  toriiGroup.position.copy(baseGateWorldPos);
  // Orient perpendicular to the NW-SE trail so player walks straight through it
  toriiGroup.rotation.y = Math.PI * 0.25;

  const toriiPillarGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 10));
  const toriiL = new THREE.Mesh(toriiPillarGeo, toriiVermilionMat);
  toriiL.position.set(-2.9, 3.1, 0);
  toriiL.castShadow = true;
  toriiGroup.add(toriiL);

  const toriiR = new THREE.Mesh(toriiPillarGeo, toriiVermilionMat);
  toriiR.position.set(2.9, 3.1, 0);
  toriiR.castShadow = true;
  toriiGroup.add(toriiR);

  const toriiTopBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.52, 0.62)), darkTimberMat);
  toriiTopBeam.position.set(0, 6.25, 0);
  toriiTopBeam.castShadow = true;
  toriiGroup.add(toriiTopBeam);

  const toriiSubBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.36, 0.42)), toriiVermilionMat);
  toriiSubBeam.position.set(0, 5.1, 0);
  toriiGroup.add(toriiSubBeam);

  const basePlaqueTex = makeCanvasTexture(
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#181412';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 40px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BASE DO MONTE RAIKŌ', w / 2, h / 2 - 10);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('TRILHA DA RESPIRAÇÃO DO TROVÃO', w / 2, h - 24);
    },
    maxAniso
  );
  disposableTextures.push(basePlaqueTex);
  const basePlaque = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 0.92, 0.16)),
    trackMat(new THREE.MeshLambertMaterial({ map: basePlaqueTex }))
  );
  basePlaque.position.set(0, 5.65, 0.12);
  toriiGroup.add(basePlaque);

  // Two tiered Kasuga stone lanterns flanking the base torii
  [-3.8, 3.8].forEach((lx) => {
    const lPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.26, 0.76)), stoneMat);
    lPlinth.position.set(lx, 0.13, 0.6);
    toriiGroup.add(lPlinth);
    const lPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.28, 1.24, 6)), stoneMat);
    lPost.position.set(lx, 0.86, 0.6);
    toriiGroup.add(lPost);
    const lChudai = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.14, 0.62)), mossyStoneMat);
    lChudai.position.set(lx, 1.52, 0.6);
    toriiGroup.add(lChudai);
    const lBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.5, 0.46)), stoneLanternBoxMat);
    lBox.position.set(lx, 1.84, 0.6);
    toriiGroup.add(lBox);
    const lCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.64, 0.38, 4)), stoneMat);
    lCap.rotation.y = Math.PI * 0.25;
    lCap.position.set(lx, 2.26, 0.6);
    toriiGroup.add(lCap);
    const lHoju = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), goldAccentMat);
    lHoju.position.set(lx, 2.5, 0.6);
    toriiGroup.add(lHoju);
  });

  disposableGeos.push(...batchStaticGroupByMaterial(toriiGroup, false));
  root.add(toriiGroup);
  // Colliders only on the Torii pillars so the player runs right through the center
  const cos45 = Math.SQRT1_2;
  addCylinderCollider(
    THUNDER_MOUNTAIN_BASE_GATE_POS.x - 2.9 * cos45,
    THUNDER_MOUNTAIN_BASE_GATE_POS.z + 2.9 * cos45,
    0.52
  );
  addCylinderCollider(
    THUNDER_MOUNTAIN_BASE_GATE_POS.x + 2.9 * cos45,
    THUNDER_MOUNTAIN_BASE_GATE_POS.z - 2.9 * cos45,
    0.52
  );

  // =========================================================================
  // 5. ALPINE SUMMIT ROCKS, STORM-BENT PINE & TRAIL LANTERNS ON ASCENT
  // =========================================================================
  const summitStaticGroup = new THREE.Group();
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(1, 0));
  const summitRingCount = 14;
  for (let i = 0; i < summitRingCount; i++) {
    const ang = (i / summitRingCount) * Math.PI * 2;
    // Leave the SE trail entrance clear
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    if (dx * SE_DIR_X + dz * SE_DIR_Z > 0.68) continue;

    const r = THUNDER_MOUNTAIN_PLAT_RADIUS - 1.4 + (i % 3) * 1.1;
    const rx = THUNDER_MOUNTAIN_CENTER.x + dx * r;
    const rz = THUNDER_MOUNTAIN_CENTER.z + dz * r;
    const ry = groundHeightAt(rx, rz);

    const boulder = new THREE.Mesh(boulderGeo, stoneMat);
    const s = 1.4 + (i % 4) * 0.65;
    boulder.scale.set(s * 1.15, s * 0.78, s);
    boulder.position.set(rx, ry + s * 0.25, rz);
    boulder.rotation.set(i * 0.4, i * 1.1, 0.2);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    summitStaticGroup.add(boulder);
  }

  // Iconic gnarled Lightning-Scarred Pine behind/beside the rustic house (100% connected boughs + airy 3D needle sprays)
  const pineX = THUNDER_MOUNTAIN_HOUSE_POS.x - 7.5;
  const pineZ = THUNDER_MOUNTAIN_HOUSE_POS.z + 5.2;
  const pineY = groundHeightAt(pineX, pineZ);
  const pineGroup = new THREE.Group();
  pineGroup.position.set(pineX, pineY, pineZ);

  const pineBarkTex = createTreeBarkTexture(maxAniso, undefined, 'pine');
  disposableTextures.push(pineBarkTex);
  const pineBarkMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xd8c8be, map: pineBarkTex }));

  const pineNeedleTex = createTreeLeafClusterTexture('pine', maxAniso);
  disposableTextures.push(pineNeedleTex);
  const pineNeedleMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: pineNeedleTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    })
  );

  // Flared base root grounded -0.35m below surface
  const pineRootGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.86, 1.15, 7));
  pineRootGeo.translate(0, 0.22, 0);
  const pineRootMesh = new THREE.Mesh(pineRootGeo, pineBarkMat);
  pineRootMesh.castShadow = true;
  pineGroup.add(pineRootMesh);

  // Tilted main trunk anchored from y=0 upward along tiltZ = -0.14
  const trunkTilt = -0.14;
  const trunkLen = 7.4;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.56, trunkLen, 8));
  trunkGeo.translate(0, trunkLen * 0.5, 0);
  trunkGeo.rotateZ(trunkTilt);
  const trunkMesh = new THREE.Mesh(trunkGeo, pineBarkMat);
  trunkMesh.castShadow = true;
  pineGroup.add(trunkMesh);

  const trunkPointAt = (h: number): [number, number, number] => [
    -Math.sin(trunkTilt) * h,
    Math.cos(trunkTilt) * h,
    0,
  ];

  // Crossed arched 3D pine-needle bough spray geometry
  const makePineSprayPlane = (w: number, h: number) => {
    const g = new THREE.PlaneGeometry(w, h, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const bend = -0.22 * (px * px + py * py);
      pos.setZ(i, bend);
    }
    g.computeVertexNormals();
    return trackGeo(g);
  };
  const sprayGeoA = makePineSprayPlane(2.75, 2.25);
  const sprayGeoB = makePineSprayPlane(2.3, 1.95);

  const addPineSprayCluster = (cx: number, cy: number, cz: number, scale: number, seed: number) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(k % 2 === 0 ? sprayGeoA : sprayGeoB, pineNeedleMat);
      m.position.set(cx, cy, cz);
      m.rotation.set(0.55 + k * 0.22, seed + k * 1.05, (k - 1) * 0.24);
      m.scale.setScalar(scale);
      m.castShadow = true;
      pineGroup.add(m);
    }
  };

  // Connected gnarled limbs anchored directly inside the tilted trunk axis
  const pineLimbs: Array<[number, number, number, number, number, number]> = [
    [4.4, 0.28, 0.12, 2.3, 0.85, 2.6],
    [5.2, 0.24, 0.09, 2.2, -0.78, -0.3],
    [6.1, 0.2, 0.08, 1.9, 0.72, 1.15],
    [7.1, 0.16, 0.06, 1.25, -0.35, 0.25],
  ];
  pineLimbs.forEach(([h, botR, topR, len, tiltZ, yawY], idx) => {
    const [ox, oy, oz] = trunkPointAt(h);
    const bGeo = trackGeo(new THREE.CylinderGeometry(topR, botR, len, 6));
    bGeo.translate(0, len * 0.5 - 0.1, 0);
    bGeo.rotateZ(tiltZ);
    bGeo.rotateY(yawY);
    bGeo.translate(ox, oy, oz);
    const bMesh = new THREE.Mesh(bGeo, pineBarkMat);
    bMesh.castShadow = true;
    pineGroup.add(bMesh);

    const tipDir = new THREE.Vector3(0, len - 0.18, 0)
      .applyEuler(new THREE.Euler(0, yawY, tiltZ, 'YXZ'));
    addPineSprayCluster(ox + tipDir.x, oy + tipDir.y, oz + tipDir.z, 1.05 - idx * 0.1, idx * 1.4);
  });
  const [apexX, apexY, apexZ] = trunkPointAt(trunkLen - 0.15);
  addPineSprayCluster(apexX, apexY + 0.35, apexZ, 0.95, 0.5);

  summitStaticGroup.add(pineGroup);
  addCylinderCollider(pineX, pineZ, 0.65);

  // Ornate wooden trail guide lanterns (Tōrō) lining the climb from Base Torii to Summit
  const postSmallGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 2.15, 6));
  const postBaseGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.36));
  const lampSmallGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.38, 0.3));
  const lampRoofGeo = trackGeo(new THREE.ConeGeometry(0.36, 0.22, 4));
  for (let i = 1; i <= 7; i++) {
    const f = i / 8;
    const lx = THREE.MathUtils.lerp(
      THUNDER_MOUNTAIN_BASE_GATE_POS.x,
      THUNDER_MOUNTAIN_CENTER.x + 17,
      f
    );
    const lz = THREE.MathUtils.lerp(
      THUNDER_MOUNTAIN_BASE_GATE_POS.z,
      THUNDER_MOUNTAIN_CENTER.z + 17,
      f
    );
    const side = i % 2 === 0 ? 1 : -1;
    const px = lx + side * -SE_DIR_Z * 4.4;
    const pz = lz + side * SE_DIR_X * 4.4;
    const py = groundHeightAt(px, pz);

    const pBase = new THREE.Mesh(postBaseGeo, mossyStoneMat);
    pBase.position.set(px, py + 0.11, pz);
    summitStaticGroup.add(pBase);

    const post = new THREE.Mesh(postSmallGeo, darkTimberMat);
    post.position.set(px, py + 1.15, pz);
    summitStaticGroup.add(post);

    const lamp = new THREE.Mesh(lampSmallGeo, stoneLanternBoxMat);
    lamp.position.set(px, py + 2.32, pz);
    summitStaticGroup.add(lamp);

    const lRoof = new THREE.Mesh(lampRoofGeo, darkTimberMat);
    lRoof.rotation.y = Math.PI * 0.25;
    lRoof.position.set(px, py + 2.6, pz);
    summitStaticGroup.add(lRoof);
  }
  disposableGeos.push(...batchStaticGroupByMaterial(summitStaticGroup, false));
  root.add(summitStaticGroup);

  root.matrixAutoUpdate = false;
  root.updateMatrix();
  scene.add(root);

  return {
    root,
    dummyPivot,
    dummyWorldPos: new THREE.Vector3(dummyBasePos.x, dummyBasePos.y + 1.25, dummyBasePos.z),
    dummyBasePos,
    dummyHitFlashMat,
    baseGateWorldPos,
    spawnShrineWorldPos,
    spawnMarkerMesh,
    spawnOrbMesh,
    spawnOrbMat,
    spawnMarkerBaseY,
    spawnOrbBaseY,
    dispose: () => {
      scene.remove(root);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}

// =============================================================================
// DEMON SLAYER THUNDER BREATHING 3D VFX SYSTEM (ZERO-GC PER FRAME)
// - Layer 1: Yellow / Electric-Blue / White / Ink-Black Thunder Spark Shards
// - Layer 2: Multi-layered 3D Jagged Lightning Bolts (Black outline + Blue aura + Yellow core)
// - Layer 3: Expanding Shockwave Thunder Rings
// =============================================================================

export type ThunderVfxQuality = 'alta' | 'baixa' | 'desligada';

interface SparkSlot {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spin: number;
  scale: number;
}

interface BoltSlot {
  active: boolean;
  age: number;
  maxAge: number;
  jitterAmp: number;
  pointsX: Float32Array;
  pointsY: Float32Array;
  pointsZ: Float32Array;
  numPoints: number;
  colorMode: 'yellow_blue' | 'blue_core' | 'gold_flash' | 'white_scribble';
}

interface RingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface ThickBeamSlot {
  active: boolean;
  age: number;
  maxAge: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  thickness: number;
  jitterAmp: number;
}

export interface ThunderCombatVfxSystem {
  emitBasicThunderSlash: (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    quality: ThunderVfxQuality,
    isHeavy?: boolean,
    comboStep?: number
  ) => void;
  spawnJumpingThunderArcs: (
    hitPos: THREE.Vector3,
    nearbyTargetPositions: THREE.Vector3[],
    quality: ThunderVfxQuality
  ) => void;
  triggerThunderFormVfx: (
    formIndex: number,
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    quality: ThunderVfxQuality
  ) => void;
  triggerThunderTeleportRoll: (
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality: ThunderVfxQuality
  ) => void;
  emitThunderTeleportTrail: (
    pos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality: ThunderVfxQuality,
    prevPos?: THREE.Vector3
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const MAX_SPARKS = 260;
const MAX_BOLTS = 56;
const POINTS_PER_BOLT = 8; // 7 segments per bolt -> 56 * 7 = 392 segments max
const MAX_BOLT_VERTS = MAX_BOLTS * (POINTS_PER_BOLT - 1) * 2;
const MAX_RINGS = 14;
const MAX_THICK_BEAMS = 140;
const MAX_SUMIE_SPARKS = 96;
const MAX_CRESCENTS = 20;

const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

export function createThunderCombatVfxSystem(scene: THREE.Scene): ThunderCombatVfxSystem {
  const root = new THREE.Group();
  root.name = 'ThunderCombatVfxSystem';

  // --- LAYER 1: Thunder Spark Shards (InstancedMesh) ---
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  sparkGeo.scale(0.55, 2.4, 0.55); // Elongated jagged lightning shard shape
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  sparkMesh.count = MAX_SPARKS;

  const sparks: SparkSlot[] = [];
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparks.push({
      active: false,
      age: 0,
      maxAge: 0.3,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      spin: 0,
      scale: 0,
    });
    _dummyObj.position.set(0, -999, 0);
    _dummyObj.scale.set(0, 0, 0);
    _dummyObj.updateMatrix();
    sparkMesh.setMatrixAt(i, _dummyObj.matrix);
    _tmpColor.setHex(0xfde047);
    sparkMesh.setColorAt(i, _tmpColor);
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  root.add(sparkMesh);

  // --- LAYER 2: 3-Layer 3D Jagged Lightning Bolts (Black Outline + Electric Blue Aura + Yellow/White Core) ---
  const createBoltLineLayer = (colorHex: number, opacity: number, additive: boolean) => {
    const positions = new Float32Array(MAX_BOLT_VERTS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    root.add(lines);
    return { geo, mat, lines, positions };
  };

  const outlineBoltLayer = createBoltLineLayer(0x07090f, 0.85, false);
  const blueBoltLayer = createBoltLineLayer(0x7dd3fc, 0.98, true);
  const yellowBoltLayer = createBoltLineLayer(0xfef08a, 1.0, true);
  const whiteOutlineBoltLayer = createBoltLineLayer(0x07090f, 0.82, false);
  const whiteBoltLayer = createBoltLineLayer(0xffffff, 1.0, true);

  const bolts: BoltSlot[] = [];
  for (let i = 0; i < MAX_BOLTS; i++) {
    bolts.push({
      active: false,
      age: 0,
      maxAge: 0.25,
      jitterAmp: 0.14,
      pointsX: new Float32Array(POINTS_PER_BOLT),
      pointsY: new Float32Array(POINTS_PER_BOLT),
      pointsZ: new Float32Array(POINTS_PER_BOLT),
      numPoints: POINTS_PER_BOLT,
      colorMode: 'yellow_blue',
    });
  }

  // --- LAYER 3: Expanding Shockwave Thunder Rings ---
  const ringGeo = new THREE.RingGeometry(0.68, 1.0, 28);
  const rings: RingSlot[] = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfde047 : 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    rings.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 0.35,
      startScale: 0.5,
      endScale: 5.0,
    });
  }

  // --- LAYER 4: Thick 3D Zig-Zag Lightning Line Segments (Electric Blue & Thunder Yellow) ---
  const thickBeamGeo = new THREE.BoxGeometry(0.085, 1, 0.085);
  const thickBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const thickBeamMesh = new THREE.InstancedMesh(thickBeamGeo, thickBeamMat, MAX_THICK_BEAMS);
  thickBeamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  thickBeamMesh.frustumCulled = false;
  thickBeamMesh.count = MAX_THICK_BEAMS;

  const thickBeams: ThickBeamSlot[] = [];
  for (let i = 0; i < MAX_THICK_BEAMS; i++) {
    thickBeams.push({
      active: false,
      age: 0,
      maxAge: 0.25,
      ax: 0,
      ay: -999,
      az: 0,
      bx: 0,
      by: -998,
      bz: 0,
      thickness: 1,
      jitterAmp: 0.08,
    });
    _dummyObj.position.set(0, -999, 0);
    _dummyObj.scale.set(0, 0, 0);
    _dummyObj.updateMatrix();
    thickBeamMesh.setMatrixAt(i, _dummyObj.matrix);
    _tmpColor.setHex(0xfde047);
    thickBeamMesh.setColorAt(i, _tmpColor);
  }
  thickBeamMesh.instanceMatrix.needsUpdate = true;
  if (thickBeamMesh.instanceColor) thickBeamMesh.instanceColor.needsUpdate = true;
  root.add(thickBeamMesh);

  // --- LAYER 5: Animated 4-Frame Anime Sumi-e Brush White Zig-Zag Scribble Sparks (3D Cross-Planes) ---
  const createSumiEZigZagTexture = (): THREE.CanvasTexture => {
    const SIZE = 512;
    const HALF = 256;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, SIZE, SIZE);

    // 4 distinct hand-drawn Japanese calligraphy lightning keyframes (2x2 sprite atlas)
    // Frame 0: Whip strike | Frame 1: Phase-flipped crackle | Frame 2: Double-kink fork | Frame 3: Taut taper
    const frames: Array<{
      pts: Array<[number, number]>;
      thicknessMult: number;
      flecks: Array<[number, number, number]>;
      forkIdx: number;
      forkDir: number;
    }> = [
      {
        pts: [
          [10, 128],
          [46, 88],
          [78, 170],
          [122, 68],
          [158, 184],
          [202, 76],
          [228, 152],
          [248, 126],
        ],
        thicknessMult: 1.05,
        flecks: [
          [82, 198, 4.4],
          [124, 42, 4.8],
          [164, 208, 4.0],
          [204, 48, 4.2],
        ],
        forkIdx: 3,
        forkDir: -1,
      },
      {
        pts: [
          [8, 130],
          [42, 174],
          [82, 66],
          [116, 186],
          [162, 58],
          [194, 176],
          [226, 98],
          [248, 128],
        ],
        thicknessMult: 1.0,
        flecks: [
          [44, 200, 4.2],
          [84, 38, 4.8],
          [164, 34, 4.5],
          [198, 204, 4.2],
        ],
        forkIdx: 4,
        forkDir: 1,
      },
      {
        pts: [
          [8, 126],
          [38, 92],
          [66, 156],
          [104, 62],
          [134, 166],
          [176, 72],
          [214, 168],
          [248, 128],
        ],
        thicknessMult: 0.9,
        flecks: [
          [106, 36, 4.6],
          [136, 198, 4.4],
          [178, 44, 4.2],
          [218, 196, 3.8],
        ],
        forkIdx: 2,
        forkDir: 1,
      },
      {
        pts: [
          [10, 128],
          [56, 108],
          [94, 148],
          [136, 94],
          [176, 156],
          [214, 106],
          [246, 128],
        ],
        thicknessMult: 0.68,
        flecks: [
          [62, 82, 3.6],
          [138, 66, 3.8],
          [180, 184, 3.5],
          [224, 86, 3.0],
        ],
        forkIdx: -1,
        forkDir: 0,
      },
    ];

    const drawCalligraphicFrame = (
      qx: number,
      qy: number,
      frame: (typeof frames)[number],
      strokeScale: number,
      color: string,
      dryBrushSplit: boolean
    ) => {
      const pts = frame.pts;
      const sMult = strokeScale * frame.thicknessMult;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'round';

      for (let i = 0; i < pts.length - 1; i++) {
        const x0 = qx + pts[i][0];
        const y0 = qy + pts[i][1];
        const x1 = qx + pts[i + 1][0];
        const y1 = qy + pts[i + 1][1];
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;

        const f0 = i / (pts.length - 1);
        const f1 = (i + 1) / (pts.length - 1);
        // Thick ink-swell in mid bends with sharp harai brush entry/exit taper
        const w0 = (1.6 + Math.sin(f0 * Math.PI) * 9.8) * sMult;
        const w1 = (1.6 + Math.sin(f1 * Math.PI) * 9.8) * sMult;

        ctx.beginPath();
        ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
        ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
        ctx.closePath();
        ctx.fill();

        // Sharp elbow ink whip spikes at vertices
        if (i > 0 && i < pts.length - 1) {
          const dirY = pts[i][1] < 128 ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(x0 - 4.5 * sMult, y0);
          ctx.lineTo(x0 + 2.5 * sMult, y0 + dirY * 14 * sMult);
          ctx.lineTo(x0 + 6.5 * sMult, y0);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Secondary calligraphic fork tendril
      if (frame.forkIdx > 0 && frame.forkIdx < pts.length - 1) {
        const fx0 = qx + pts[frame.forkIdx][0];
        const fy0 = qy + pts[frame.forkIdx][1];
        const fx1 = fx0 + 26;
        const fy1 = fy0 + frame.forkDir * 30;
        const fx2 = fx1 + 22;
        const fy2 = fy1 + frame.forkDir * 8;
        ctx.lineWidth = Math.max(1.2, 4.4 * sMult);
        ctx.beginPath();
        ctx.moveTo(fx0, fy0);
        ctx.lineTo(fx1, fy1);
        ctx.lineTo(fx2, fy2);
        ctx.stroke();
      }

      // Traditional dry-brush (kasure) bristles flanking zig-zag corners
      if (dryBrushSplit) {
        ctx.lineWidth = Math.max(1.0, 2.1 * sMult);
        for (let b = 1; b < pts.length - 2; b++) {
          const bx = qx + pts[b][0];
          const by = qy + pts[b][1];
          const nx = qx + pts[b + 1][0];
          const ny = qy + pts[b + 1][1];
          const offY = b % 2 === 0 ? 11 : -11;
          ctx.beginPath();
          ctx.moveTo(bx + 4, by + offY);
          ctx.lineTo((bx + nx) * 0.5, (by + ny) * 0.5 + offY * 0.65);
          ctx.stroke();
        }
      }
    };

    for (let f = 0; f < frames.length; f++) {
      const col = f % 2;
      const rowTop = Math.floor(f / 2);
      const qx = col * HALF;
      const qy = rowTop * HALF;
      const frame = frames[f];

      ctx.save();
      ctx.beginPath();
      ctx.rect(qx + 2, qy + 2, HALF - 4, HALF - 4);
      ctx.clip();

      // 1. Bold Sumi-e ink-black outline
      drawCalligraphicFrame(qx, qy, frame, 1.56, '#07090f', true);
      // 2. Crisp pure white sumi-e brush stroke core
      drawCalligraphicFrame(qx, qy, frame, 0.92, '#ffffff', false);

      // 3. Hand-painted ink-outlined white splatter flecks
      for (let k = 0; k < frame.flecks.length; k++) {
        const [flx, fly, fr] = frame.flecks[k];
        const fx = qx + flx;
        const fy = qy + fly;
        const ang = k % 2 === 0 ? 0.35 : -0.35;
        ctx.fillStyle = '#07090f';
        ctx.beginPath();
        ctx.ellipse(fx, fy, fr * 1.9, fr * 0.85, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(fx, fy, fr * 1.15, fr * 0.45, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  };

  const buildCrossRibbonGeometry = (): THREE.BufferGeometry => {
    // Two orthogonal quads intersecting along the Y axis (-0.5 .. +0.5), U runs bottom->top along spark vector
    const halfW = 0.34;
    const positions = new Float32Array([
      // Plane 1 (XY)
      -halfW, -0.5, 0,
       halfW, -0.5, 0,
       halfW,  0.5, 0,
      -halfW,  0.5, 0,
      // Plane 2 (ZY)
      0, -0.5, -halfW,
      0, -0.5,  halfW,
      0,  0.5,  halfW,
      0,  0.5, -halfW,
    ]);
    const uvs = new Float32Array([
      0, 0,  0, 1,  1, 1,  1, 0,
      0, 0,  0, 1,  1, 1,  1, 0,
    ]);
    const indices = [
      0, 1, 2,  0, 2, 3,
      4, 5, 6,  4, 6, 7,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const sumiEScribbleTex = createSumiEZigZagTexture();
  const sumiESparkGeo = buildCrossRibbonGeometry();
  const sumiEFrames = new Float32Array(MAX_SUMIE_SPARKS);
  const sumiEAlphas = new Float32Array(MAX_SUMIE_SPARKS);
  const sumiEFrameAttr = new THREE.InstancedBufferAttribute(sumiEFrames, 1);
  const sumiEAlphaAttr = new THREE.InstancedBufferAttribute(sumiEAlphas, 1);
  sumiEFrameAttr.setUsage(THREE.DynamicDrawUsage);
  sumiEAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  sumiESparkGeo.setAttribute('aFrameIdx', sumiEFrameAttr);
  sumiESparkGeo.setAttribute('aSparkAlpha', sumiEAlphaAttr);

  const sumiESparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: sumiEScribbleTex },
    },
    vertexShader: `
      attribute float aFrameIdx;
      attribute float aSparkAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        float frame = mod(floor(aFrameIdx + 0.5), 4.0);
        float col = mod(frame, 2.0);
        float row = 1.0 - floor(frame * 0.5);
        vUv = vec2(
          col * 0.5 + mix(0.01, 0.49, uv.x),
          row * 0.5 + mix(0.01, 0.49, uv.y)
        );
        vAlpha = aSparkAlpha;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.08) discard;
        gl_FragColor = vec4(tex.rgb, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const sumiESparkMesh = new THREE.InstancedMesh(sumiESparkGeo, sumiESparkMat, MAX_SUMIE_SPARKS);
  sumiESparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sumiESparkMesh.frustumCulled = false;
  sumiESparkMesh.count = MAX_SUMIE_SPARKS;

  interface SumiESparkSlot {
    active: boolean;
    age: number;
    maxAge: number;
    ax: number;
    ay: number;
    az: number;
    bx: number;
    by: number;
    bz: number;
    widthScale: number;
    rollAngle: number;
    jitterAmp: number;
    frameOffset: number;
  }

  const sumiESparks: SumiESparkSlot[] = [];
  for (let i = 0; i < MAX_SUMIE_SPARKS; i++) {
    sumiESparks.push({
      active: false,
      age: 0,
      maxAge: 0.24,
      ax: 0,
      ay: -999,
      az: 0,
      bx: 0,
      by: -998,
      bz: 0,
      widthScale: 1,
      rollAngle: 0,
      jitterAmp: 0.08,
      frameOffset: i % 4,
    });
    sumiEFrames[i] = i % 4;
    sumiEAlphas[i] = 0;
    _dummyObj.position.set(0, -999, 0);
    _dummyObj.scale.set(0, 0, 0);
    _dummyObj.updateMatrix();
    sumiESparkMesh.setMatrixAt(i, _dummyObj.matrix);
  }
  sumiESparkMesh.instanceMatrix.needsUpdate = true;
  sumiEFrameAttr.needsUpdate = true;
  sumiEAlphaAttr.needsUpdate = true;
  root.add(sumiESparkMesh);

  // --- LAYER 6: Pooled 3D Contoured Demon Slayer Crescent Slash Arcs ---
  const createThunderCrescentTexture = (): THREE.CanvasTexture => {
    const W = 256;
    const H = 64;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);

    // Outer deep sumi-e ink border
    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.moveTo(4, 32);
    ctx.quadraticCurveTo(128, 4, 252, 32);
    ctx.quadraticCurveTo(128, 60, 4, 32);
    ctx.closePath();
    ctx.fill();

    // Electric cyan + blazing gold crescent gradient body
    const grad = ctx.createLinearGradient(0, 8, 0, 56);
    grad.addColorStop(0.0, '#38bdf8');
    grad.addColorStop(0.35, '#fde047');
    grad.addColorStop(0.6, '#ffffff');
    grad.addColorStop(0.85, '#facc15');
    grad.addColorStop(1.0, '#0284c7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(14, 32);
    ctx.quadraticCurveTo(128, 10, 242, 32);
    ctx.quadraticCurveTo(128, 52, 14, 32);
    ctx.closePath();
    ctx.fill();

    // Inner white calligraphic flash vein
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(28, 32);
    ctx.quadraticCurveTo(128, 18, 228, 32);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const buildTaperedCrescentGeo = (): THREE.BufferGeometry => {
    const segs = 28;
    const arcSpan = Math.PI * 1.18;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = -arcSpan * 0.5 + t * arcSpan;
      const taper = Math.sin(t * Math.PI);
      const rInner = 1.0 - taper * 0.28;
      const rOuter = 1.0 + taper * 0.34;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      positions.push(cosA * rInner, 0, sinA * rInner);
      positions.push(cosA * rOuter, 0, sinA * rOuter);
      uvs.push(t, 0, t, 1);
      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const crescentTex = createThunderCrescentTexture();
  const crescentGeo = buildTaperedCrescentGeo();

  interface CrescentSlot {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    active: boolean;
    age: number;
    maxAge: number;
    startScale: number;
    endScale: number;
    spinRate: number;
  }

  const crescents: CrescentSlot[] = [];
  for (let i = 0; i < MAX_CRESCENTS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: crescentTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      alphaTest: 0.04,
    });
    const mesh = new THREE.Mesh(crescentGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    crescents.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 0.34,
      startScale: 1.5,
      endScale: 3.4,
      spinRate: 4.0,
    });
  }

  const ukiyoeSlashPool = createUkiyoeSlashPool(root, 'thunder', 30, 16);
  const thunderDragonSculpt = createBreathingSculptVfxPool(root, 'thunder_dragon', 2);
  const _thunderStarPos = new THREE.Vector3();

  scene.add(root);

  let nextSparkIdx = 0;
  let nextBoltIdx = 0;
  let nextRingIdx = 0;
  let nextThickBeamIdx = 0;
  let nextSumiESparkIdx = 0;
  let nextCrescentIdx = 0;
  let rollTrailStep = 0;

  const qualityScale = (q: ThunderVfxQuality): number =>
    q === 'desligada' ? 0 : q === 'baixa' ? 0.55 : 1.0;

  const spawnSumiEZigZagSpark = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    widthScale = 1.0,
    maxAge = 0.22,
    jitterAmp = 0.08
  ) => {
    const idx = nextSumiESparkIdx;
    nextSumiESparkIdx = (nextSumiESparkIdx + 1) % MAX_SUMIE_SPARKS;
    const sp = sumiESparks[idx];
    sp.active = true;
    sp.age = 0;
    sp.maxAge = maxAge;
    sp.ax = ax;
    sp.ay = ay;
    sp.az = az;
    sp.bx = bx;
    sp.by = by;
    sp.bz = bz;
    sp.widthScale = widthScale;
    sp.rollAngle = Math.random() * Math.PI * 2;
    sp.jitterAmp = jitterAmp;
    sp.frameOffset = Math.floor(Math.random() * 4);
  };

  const spawnThickBeamSegment = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    thickness: number,
    maxAge: number,
    colorHex: number,
    jitterAmp = 0.08
  ) => {
    const idx = nextThickBeamIdx;
    nextThickBeamIdx = (nextThickBeamIdx + 1) % MAX_THICK_BEAMS;
    const bm = thickBeams[idx];
    bm.active = true;
    bm.age = 0;
    bm.maxAge = maxAge;
    bm.ax = ax;
    bm.ay = ay;
    bm.az = az;
    bm.bx = bx;
    bm.by = by;
    bm.bz = bz;
    bm.thickness = thickness;
    bm.jitterAmp = jitterAmp;
    _tmpColor.setHex(colorHex);
    thickBeamMesh.setColorAt(idx, _tmpColor);
    if (thickBeamMesh.instanceColor) thickBeamMesh.instanceColor.needsUpdate = true;
  };

  const spawnThickZigZagBolt = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    segments: number,
    jaggedAmp: number,
    thickness: number,
    maxAge: number,
    coreColorHex: number,
    outerColorHex?: number
  ) => {
    let prevX = ax;
    let prevY = ay;
    let prevZ = az;
    for (let s = 1; s <= segments; s++) {
      const f = s / segments;
      const env = Math.sin(f * Math.PI);
      const nx = ax + (bx - ax) * f + (s < segments ? (Math.random() - 0.5) * 2 * jaggedAmp * env : 0);
      const ny = ay + (by - ay) * f + (s < segments ? (Math.random() - 0.42) * 1.65 * jaggedAmp * env : 0);
      const nz = az + (bz - az) * f + (s < segments ? (Math.random() - 0.5) * 2 * jaggedAmp * env : 0);
      spawnThickBeamSegment(prevX, prevY, prevZ, nx, ny, nz, thickness, maxAge, coreColorHex, jaggedAmp * 0.22);
      if (outerColorHex !== undefined) {
        spawnThickBeamSegment(
          prevX + 0.05,
          prevY - 0.04,
          prevZ - 0.05,
          nx - 0.05,
          ny + 0.04,
          nz + 0.05,
          thickness * 0.72,
          maxAge * 1.08,
          outerColorHex,
          jaggedAmp * 0.26
        );
      }
      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }
  };

  const spawnSpark = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    scale: number,
    colorHex: number
  ) => {
    const idx = nextSparkIdx;
    nextSparkIdx = (nextSparkIdx + 1) % MAX_SPARKS;
    const s = sparks[idx];
    s.active = true;
    s.age = 0;
    s.maxAge = maxAge;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.rotX = Math.random() * Math.PI * 2;
    s.rotY = Math.random() * Math.PI * 2;
    s.rotZ = Math.random() * Math.PI * 2;
    s.spin = (Math.random() - 0.5) * 18;
    s.scale = scale;
    _tmpColor.setHex(colorHex);
    sparkMesh.setColorAt(idx, _tmpColor);
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  };

  const pickThunderSparkColor = (): number => {
    const r = Math.random();
    if (r < 0.34) return 0xfde047; // vibrant Demon Slayer electric yellow
    if (r < 0.56) return 0xfef9c3; // pale incandescent yellow-white
    if (r < 0.78) return 0x7dd3fc; // luminous light sky-blue
    if (r < 0.96) return 0xffffff; // blinding pure white lightning flash
    return 0xbae6fd; // ice-white cyan highlight
  };

  const spawnBoltBetween = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    jaggedAmp: number,
    maxAge: number,
    arcLift = 0,
    colorMode: BoltSlot['colorMode'] = 'yellow_blue'
  ) => {
    const b = bolts[nextBoltIdx];
    nextBoltIdx = (nextBoltIdx + 1) % MAX_BOLTS;
    b.active = true;
    b.age = 0;
    b.maxAge = maxAge;
    b.jitterAmp = colorMode === 'white_scribble' ? jaggedAmp * 0.55 : jaggedAmp * 0.35;
    b.numPoints = POINTS_PER_BOLT;
    b.colorMode = colorMode;

    for (let i = 0; i < POINTS_PER_BOLT; i++) {
      const f = i / (POINTS_PER_BOLT - 1);
      const midEnv = Math.sin(f * Math.PI);
      const jx = (Math.random() - 0.5) * 2 * jaggedAmp * midEnv;
      const jy = (Math.random() - 0.5) * 2 * jaggedAmp * midEnv + arcLift * midEnv;
      const jz = (Math.random() - 0.5) * 2 * jaggedAmp * midEnv;
      b.pointsX[i] = ax + (bx - ax) * f + jx;
      b.pointsY[i] = ay + (by - ay) * f + jy;
      b.pointsZ[i] = az + (bz - az) * f + jz;
    }
  };

  const spawnRing = (
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    colorHex: number,
    tiltX = -Math.PI * 0.5,
    tiltY = 0
  ) => {
    const r = rings[nextRingIdx];
    nextRingIdx = (nextRingIdx + 1) % MAX_RINGS;
    r.active = true;
    r.age = 0;
    r.maxAge = maxAge;
    r.startScale = startScale;
    r.endScale = endScale;
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.92;
    r.mesh.position.set(x, y, z);
    r.mesh.rotation.set(tiltX, tiltY, 0);
    r.mesh.scale.setScalar(startScale);
    r.mesh.visible = true;
  };

  const spawnCrescentSlash = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    spinRate: number,
    tintHex = 0xffffff
  ) => {
    const c = crescents[nextCrescentIdx];
    nextCrescentIdx = (nextCrescentIdx + 1) % MAX_CRESCENTS;
    c.active = true;
    c.age = 0;
    c.maxAge = maxAge;
    c.startScale = startScale;
    c.endScale = endScale;
    c.spinRate = spinRate;
    c.mat.color.setHex(tintHex);
    c.mat.opacity = 0.96;
    c.mesh.position.set(x, y, z);
    c.mesh.rotation.order = 'YXZ';
    c.mesh.rotation.set(pitch, yaw, roll);
    c.mesh.scale.setScalar(startScale);
    c.mesh.visible = true;
  };

  const _slashEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  const emitBasicThunderSlash = (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    quality: ThunderVfxQuality,
    isHeavy = false,
    comboStep = 1
  ) => {
    const q = qualityScale(quality);
    if (q <= 0) return;

    const pose = computeComboSlashPose(comboStep, isHeavy);
    const roll = pose.roll;
    const sweepSign = pose.sweepDir;
    const baseYaw = Math.atan2(forwardDir.x, forwardDir.z) + pose.yawOffset;
    const normQuality: UkiyoeSlashQuality =
      quality === 'desligada'
        ? 'desativado'
        : quality === 'baixa'
        ? 'baixa'
        : 'alta';

    // 1. Sculptural 3D Crackling Demon Slayer Lightning Slash Arc (yellow + light-blue -> intense white)
    ukiyoeSlashPool.emitBasicSlash(origin, forwardDir, rightDir, isHeavy, comboStep, normQuality);

    if (isHeavy || comboStep === 4) {
      spawnRing(
        origin.x + forwardDir.x * 1.5,
        origin.y + 0.18,
        origin.z + forwardDir.z * 1.5,
        0.45,
        2.85,
        0.3,
        0xbae6fd
      );
      spawnRing(
        origin.x + forwardDir.x * 1.5,
        origin.y + 0.22,
        origin.z + forwardDir.z * 1.5,
        0.35,
        2.35,
        0.26,
        0xfde047
      );
    }

    // 2. Electric yellow, light sky-blue & blinding white sparks bursting along the exact combo cut plane
    const sparkCount = Math.max(4, Math.round((isHeavy || comboStep === 4 ? 14 : 9) * q));
    const sinTilt = Math.sin(roll);
    const cosTilt = Math.cos(roll);
    for (let i = 0; i < sparkCount; i++) {
      const arcFrac = sparkCount > 1 ? i / (sparkCount - 1) - 0.5 : 0;
      const lat = arcFrac * (isHeavy ? 2.65 : 2.2) * sweepSign;
      const tiltY = -lat * sinTilt * 0.72;
      const latHoriz = lat * cosTilt;
      const fwd = 0.78 + Math.random() * 1.9;
      const sx = origin.x + forwardDir.x * fwd + rightDir.x * latHoriz;
      const sy = origin.y + pose.yOffset + tiltY + (Math.random() - 0.5) * 0.42;
      const sz = origin.z + forwardDir.z * fwd + rightDir.z * latHoriz;
      spawnSpark(
        sx,
        sy,
        sz,
        forwardDir.x * (2.6 + Math.random() * 4.8) + rightDir.x * latHoriz * 2.2,
        1.1 + Math.random() * 2.9 + tiltY * 1.25,
        forwardDir.z * (2.6 + Math.random() * 4.8) + rightDir.z * latHoriz * 2.2,
        0.22 + Math.random() * 0.2,
        0.8 + Math.random() * 0.9,
        pickThunderSparkColor()
      );
    }

    // 3. Focused Curved 3D Crackling Lightning Arc tracing the exact tilted slash curve
    const anchorX = origin.x + forwardDir.x * pose.forwardOffset;
    const anchorY = origin.y + pose.yOffset;
    const anchorZ = origin.z + forwardDir.z * pose.forwardOffset;
    const curvedArcCount = q >= 0.9 ? (isHeavy || comboStep === 4 ? 2 : 1) : 1;
    const segCount = q >= 0.9 ? 5 : 4;
    const halfSpan = Math.PI * 0.56;

    for (let b = 0; b < curvedArcCount; b++) {
      const radBase = (1.6 + b * 0.24) * pose.scale;
      const pitchOff = b === 0 ? 0 : -0.09;
      const rollOff = b === 0 ? 0 : 0.13;
      _slashEuler.set(pose.pitch + pitchOff, baseYaw, pose.roll + rollOff, 'YXZ');
      _tmpQuat.setFromEuler(_slashEuler);

      // Luminous yellow->white primary arc and optional light sky-blue->white finisher accent arc
      const outerColor = b === 0 ? (comboStep % 2 === 0 ? 0x7dd3fc : 0xfde047) : 0x7dd3fc;
      const innerColor = 0xffffff;
      const thickness = (b === 0 ? 0.46 : 0.32) * (isHeavy || comboStep === 4 ? 1.18 : 1.0);
      const jaggedAmp = 0.19 + b * 0.04;
      const maxAge = 0.2 + b * 0.025;

      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      let firstX = 0;
      let firstY = 0;
      let firstZ = 0;

      for (let s = 0; s <= segCount; s++) {
        const f = s / segCount;
        const env = Math.sin(f * Math.PI);
        const angle = (-halfSpan + f * halfSpan * 2.0) * sweepSign;
        const rad = radBase + (s > 0 && s < segCount ? (Math.random() - 0.5) * jaggedAmp * 1.4 * env : 0);
        const yLocal = (s > 0 && s < segCount ? (Math.random() - 0.5) * jaggedAmp * 1.55 * env : 0) + b * 0.08;

        _tmpA.set(Math.sin(angle) * rad, yLocal, Math.cos(angle) * rad);
        _tmpA.applyQuaternion(_tmpQuat);
        const wx = anchorX + _tmpA.x;
        const wy = anchorY + _tmpA.y;
        const wz = anchorZ + _tmpA.z;

        if (s === 0) {
          firstX = wx;
          firstY = wy;
          firstZ = wz;
        } else {
          // Luminous outer yellow / light-blue bolt segment
          spawnThickBeamSegment(
            prevX,
            prevY,
            prevZ,
            wx,
            wy,
            wz,
            thickness,
            maxAge,
            outerColor,
            jaggedAmp * 0.3
          );
          // Intense blazing pure-white inner lightning core
          spawnThickBeamSegment(
            prevX,
            prevY,
            prevZ,
            wx,
            wy,
            wz,
            thickness * 0.5,
            maxAge * 0.9,
            innerColor,
            jaggedAmp * 0.2
          );

          // Single crisp outward branching fork snapping off the slash apex
          if (q >= 0.85 && b === 0 && s === Math.floor(segCount * 0.5)) {
            const forkRad = rad + 0.4 + Math.random() * 0.35;
            const forkAngle = angle + (Math.random() - 0.35) * 0.34 * sweepSign;
            _tmpB.set(
              Math.sin(forkAngle) * forkRad,
              yLocal + (Math.random() - 0.5) * 0.42,
              Math.cos(forkAngle) * forkRad
            );
            _tmpB.applyQuaternion(_tmpQuat);
            const fx = anchorX + _tmpB.x;
            const fy = anchorY + _tmpB.y;
            const fz = anchorZ + _tmpB.z;
            spawnThickBeamSegment(
              wx,
              wy,
              wz,
              fx,
              fy,
              fz,
              thickness * 0.44,
              maxAge * 0.82,
              outerColor === 0xfde047 ? 0x7dd3fc : 0xfde047,
              0.08
            );
          }
        }

        prevX = wx;
        prevY = wy;
        prevZ = wz;
      }

      // Single crisp crackling filament across the primary slash chord
      if (b === 0) {
        spawnBoltBetween(firstX, firstY, firstZ, prevX, prevY, prevZ, 0.32, 0.2, 0.2, 'yellow_blue');
        if (isHeavy || comboStep === 4) {
          spawnSumiEZigZagSpark(
            firstX,
            firstY + 0.08,
            firstZ,
            prevX,
            prevY + 0.08,
            prevZ,
            0.95,
            0.22,
            0.08
          );
        }
      }
    }
  };

  /**
   * "Trovões saltantes": crackling jumping lightning arcs & traditional sumi-e white zig-zag brush sparks
   * leaping off the struck target on hit impacts when Thunder Breathing is active!
   */
  const spawnJumpingThunderArcs = (
    hitPos: THREE.Vector3,
    nearbyTargetPositions: THREE.Vector3[],
    quality: ThunderVfxQuality
  ) => {
    const q = qualityScale(quality);
    if (q <= 0) return;

    const normQuality: UkiyoeSlashQuality =
      quality === 'desligada'
        ? 'desativado'
        : quality === 'baixa'
        ? 'baixa'
        : 'alta';
    // Crisp Kimetsu no Yaiba electric golden-white spiky contact starburst right on impact!
    ukiyoeSlashPool.emitImpactStarburst(hitPos, 1.08, normQuality);

    // 1. Burst of yellow, electric-blue & white thunder sparks on impact
    const sparkCount = Math.max(4, Math.round(10 * q));
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.6;
      spawnSpark(
        hitPos.x + (Math.random() - 0.5) * 0.36,
        hitPos.y + (Math.random() - 0.5) * 0.52,
        hitPos.z + (Math.random() - 0.5) * 0.36,
        Math.cos(ang) * spd,
        1.8 + Math.random() * 4.5,
        Math.sin(ang) * spd,
        0.24 + Math.random() * 0.2,
        0.8 + Math.random() * 0.95,
        pickThunderSparkColor()
      );
    }

    // 2. Clean jumping lightning arcs leaping off the impact point
    const hopCount = Math.max(1, Math.round(2 * q));
    for (let h = 0; h < hopCount; h++) {
      const ang = (h / hopCount) * Math.PI * 2 + Math.random() * 0.85;
      const dist = 1.05 + Math.random() * 1.45;
      const endX = hitPos.x + Math.cos(ang) * dist;
      const endY = hitPos.y + (Math.random() - 0.35) * 1.25;
      const endZ = hitPos.z + Math.sin(ang) * dist;
      spawnBoltBetween(
        hitPos.x,
        hitPos.y,
        hitPos.z,
        endX,
        endY,
        endZ,
        0.38,
        0.22 + Math.random() * 0.08,
        0.45 + Math.random() * 0.4
      );
      if (h === 0) {
        spawnSumiEZigZagSpark(
          hitPos.x + (Math.random() - 0.5) * 0.16,
          hitPos.y + (Math.random() - 0.5) * 0.18,
          hitPos.z + (Math.random() - 0.5) * 0.16,
          endX,
          endY + 0.08,
          endZ,
          0.9,
          0.2,
          0.08
        );
      }
    }

    // 3. Chain jumping arcs directly to nearby enemies within 5.5m
    const maxChains = Math.min(2, nearbyTargetPositions.length);
    for (let c = 0; c < maxChains; c++) {
      const nt = nearbyTargetPositions[c];
      spawnBoltBetween(
        hitPos.x,
        hitPos.y,
        hitPos.z,
        nt.x,
        nt.y,
        nt.z,
        0.44,
        0.24,
        0.52
      );
    }
  };

  /**
   * Elaborate, Demon Slayer-style multi-layered lightning choreography for all 10 Thunder Forms.
   */
  const triggerThunderFormVfx = (
    formIndex: number,
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    quality: ThunderVfxQuality
  ) => {
    const q = qualityScale(quality);
    if (q <= 0) return;
    const uq: UkiyoeSlashQuality = quality === 'baixa' ? 'baixa' : 'alta';

    const baseSparks = Math.max(14, Math.round(40 * q));
    const spawnRadialSparks = (cx: number, cy: number, cz: number, count: number, radius: number, upBoost: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * radius;
        const spd = 3.5 + Math.random() * 8.2;
        spawnSpark(
          cx + Math.cos(ang) * r,
          cy + Math.random() * 1.35,
          cz + Math.sin(ang) * r,
          Math.cos(ang) * spd + forwardDir.x * 2.5,
          upBoost + Math.random() * 5.0,
          Math.sin(ang) * spd + forwardDir.z * 2.5,
          0.3 + Math.random() * 0.32,
          0.95 + Math.random() * 1.25,
          pickThunderSparkColor()
        );
      }
    };

    const ox = origin.x;
    const oy = origin.y + 1.05;
    const oz = origin.z;
    const yaw = Math.atan2(forwardDir.x, forwardDir.z);

    if (formIndex === 1) {
      // 1st Form — Hekireki Issen (Thunderclap and Flash): razor-crisp horizontal draw-cut Ukiyo-e lightning arc
      const len = 7.6;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 1.4,
          y: oy + 0.08,
          z: oz + forwardDir.z * 1.4,
          yaw,
          pitch: 0.04,
          roll: -0.08,
          sweepDir: -1,
          startScale: 0.96,
          endScale: 2.45,
          duration: 0.36,
          spinRate: -2.4,
          vx: forwardDir.x * 11.2,
          vz: forwardDir.z * 11.2,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 2.2,
          y: oy + 0.16,
          z: oz + forwardDir.z * 2.2,
          yaw: yaw + 0.12,
          pitch: -0.04,
          roll: 0.1,
          sweepDir: -1,
          startScale: 0.82,
          endScale: 2.05,
          duration: 0.32,
          spinRate: -3.2,
          vx: forwardDir.x * 12.4,
          vz: forwardDir.z * 12.4,
          variant: 'accent',
        },
        uq
      );
      spawnRing(ox, origin.y + 0.2, oz, 0.45, 3.9, 0.36, 0xfde047);
      spawnRing(ox + forwardDir.x * (len * 0.5), origin.y + 0.25, oz + forwardDir.z * (len * 0.5), 0.35, 3.1, 0.38, 0x7dd3fc);
      for (let i = -1; i <= 1; i++) {
        const spread = i * 0.55;
        spawnBoltBetween(
          ox + rightDir.x * spread * 0.5,
          oy + i * 0.18,
          oz + rightDir.z * spread * 0.5,
          ox + forwardDir.x * len + rightDir.x * spread * 1.1,
          oy + i * 0.12,
          oz + forwardDir.z * len + rightDir.z * spread * 1.1,
          0.52,
          0.34,
          0.2
        );
      }
      spawnThickZigZagBolt(ox, oy, oz, ox + forwardDir.x * len, oy + 0.1, oz + forwardDir.z * len, 4, 0.2, 0.38, 0.28, 0xfef08a);
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(ox + forwardDir.x * 3.0, oy + 0.12, oz + forwardDir.z * 3.0), 1.35, uq);
      spawnRadialSparks(ox + forwardDir.x * 3.2, origin.y + 0.5, oz + forwardDir.z * 3.2, baseSparks, 2.0, 2.4);
    } else if (formIndex === 2) {
      // 2nd Form — Inadama (Rice Spirit): 5 rapid fanned alternating Ukiyo-e lightning arcs + 1 crisp bolt per stroke
      spawnRing(ox + forwardDir.x * 1.6, oy, oz + forwardDir.z * 1.6, 0.4, 3.9, 0.36, 0x7dd3fc);
      for (let i = 0; i < 5; i++) {
        const fanAng = ((i - 2) / 2) * 0.72;
        const cosA = Math.cos(fanAng);
        const sinA = Math.sin(fanAng);
        const dx = forwardDir.x * cosA + rightDir.x * sinA;
        const dz = forwardDir.z * cosA + rightDir.z * sinA;
        const s: 1 | -1 = i % 2 === 0 ? 1 : -1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: ox + dx * 1.55,
            y: oy + (i % 2 === 0 ? 0.22 : -0.08),
            z: oz + dz * 1.55,
            yaw: yaw + fanAng,
            pitch: s * 0.1,
            roll: s * (0.34 + Math.abs(i - 2) * 0.12),
            sweepDir: s,
            startScale: 0.72,
            endScale: 1.72,
            duration: 0.36 + i * 0.03,
            spinRate: s * 3.6,
            vx: dx * 4.5,
            vz: dz * 4.5,
            variant: i % 2 === 0 ? 'primary' : 'accent',
          },
          uq
        );
        spawnBoltBetween(ox, oy + 0.12, oz, ox + dx * 4.9, oy + 0.08 + (i % 2) * 0.35, oz + dz * 4.9, 0.44, 0.34, 0.42);
      }
      spawnRadialSparks(ox + forwardDir.x * 2.2, origin.y + 0.7, oz + forwardDir.z * 2.2, baseSparks, 2.4, 2.1);
    } else if (formIndex === 3) {
      // 3rd Form — Shūbun Seirai (Thunder Swarm): 2 stacked 360° counter-spinning electric Ukiyo-e wheels + perimeter chain bolts
      const rad = 5.2;
      for (let r = 0; r < 2; r++) {
        const s: 1 | -1 = r === 0 ? 1 : -1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: ox,
            y: origin.y + 0.78 + r * 0.56,
            z: oz,
            yaw: yaw + r * 1.8,
            pitch: s * 0.08,
            roll: s * 0.12,
            sweepDir: s,
            startScale: 1.05,
            endScale: 2.38,
            duration: 0.54,
            spinRate: s * 6.8,
            variant: 'wheel',
          },
          uq
        );
        spawnRing(ox, origin.y + 0.25 + r * 0.72, oz, 0.55, rad + r * 0.45, 0.44, r === 0 ? 0xfde047 : 0x7dd3fc);
      }
      const spokeCount = 6;
      for (let i = 0; i < spokeCount; i++) {
        const a1 = (i / spokeCount) * Math.PI * 2;
        const a2 = ((i + 1) / spokeCount) * Math.PI * 2;
        spawnBoltBetween(
          ox + Math.cos(a1) * rad,
          oy + (i % 2) * 0.5,
          oz + Math.sin(a1) * rad,
          ox + Math.cos(a2) * rad,
          oy + ((i + 1) % 2) * 0.5,
          oz + Math.sin(a2) * rad,
          0.46,
          0.42,
          0.28
        );
      }
      spawnRadialSparks(ox, origin.y + 0.6, oz, Math.round(baseSparks * 1.1), rad * 0.7, 3.0);
    } else if (formIndex === 4) {
      // 4th Form — Enrai (Distant Thunder): focused 3-bolt lightning lance culminating in twin crossed X-slash Ukiyo-e arcs
      const range = 10.8;
      for (let s = -1; s <= 1; s++) {
        const spread = s * 0.42;
        spawnBoltBetween(
          ox + forwardDir.x * 0.6,
          oy + 0.18,
          oz + forwardDir.z * 0.6,
          ox + forwardDir.x * range + rightDir.x * spread,
          oy + s * 0.32,
          oz + forwardDir.z * range + rightDir.z * spread,
          0.58,
          0.4,
          0.34
        );
      }
      spawnThickZigZagBolt(ox + forwardDir.x * 0.6, oy + 0.15, oz + forwardDir.z * 0.6, ox + forwardDir.x * range, oy + 0.15, oz + forwardDir.z * range, 5, 0.24, 0.42, 0.36, 0x7dd3fc);
      const tx = ox + forwardDir.x * range * 0.84;
      const tz = oz + forwardDir.z * range * 0.84;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: tx,
          y: oy + 0.3,
          z: tz,
          yaw,
          pitch: 0.14,
          roll: 0.72,
          sweepDir: 1,
          startScale: 0.95,
          endScale: 2.35,
          duration: 0.46,
          spinRate: 3.4,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: tx,
          y: oy + 0.3,
          z: tz,
          yaw: yaw + 0.15,
          pitch: -0.14,
          roll: -0.72,
          sweepDir: -1,
          startScale: 0.9,
          endScale: 2.25,
          duration: 0.46,
          spinRate: -3.4,
          variant: 'accent',
        },
        uq
      );
      spawnRing(tx, origin.y + 0.32, tz, 0.45, 4.5, 0.42, 0x7dd3fc);
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(tx, oy + 0.25, tz), 1.55, uq);
      spawnRadialSparks(ox + forwardDir.x * 5.2, origin.y + 0.8, oz + forwardDir.z * 5.2, baseSparks, 2.4, 2.4);
    } else if (formIndex === 5) {
      // 5th Form — Netsu Kairai (Heat Lightning): soaring vertical ascending Ukiyo-e arc + 4-bolt golden/sky-blue spiral column
      const cx = ox + forwardDir.x * 2.4;
      const cz = oz + forwardDir.z * 2.4;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: cx,
          y: oy + 1.1,
          z: cz,
          yaw,
          pitch: -0.1,
          roll: -1.48,
          sweepDir: 1,
          startScale: 0.95,
          endScale: 2.55,
          duration: 0.5,
          spinRate: 3.8,
          vy: 3.4,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: cx,
          y: oy + 1.85,
          z: cz,
          yaw: yaw + 0.35,
          pitch: 0.08,
          roll: -1.34,
          sweepDir: -1,
          startScale: 0.78,
          endScale: 2.1,
          duration: 0.48,
          spinRate: -4.2,
          vy: 4.1,
          variant: 'accent',
        },
        uq
      );
      spawnRing(cx, origin.y + 0.22, cz, 0.45, 4.8, 0.44, 0xfde047);
      spawnRing(cx, origin.y + 2.2, cz, 0.35, 3.5, 0.44, 0x7dd3fc);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const r = 0.8 + (i % 2) * 0.45;
        spawnBoltBetween(
          cx + Math.cos(ang) * r,
          origin.y + 0.15,
          cz + Math.sin(ang) * r,
          cx + Math.cos(ang + 1.0) * (r * 0.65),
          origin.y + 8.4,
          cz + Math.sin(ang + 1.0) * (r * 0.65),
          0.58,
          0.46,
          0
        );
      }
      spawnRadialSparks(cx, origin.y + 1.0, cz, baseSparks, 2.2, 6.0);
    } else if (formIndex === 6) {
      // 6th Form — Dengō Raigō (Rumble and Flash): 3 multi-axis tilted 360° lightning Ukiyo-e wheels forming a crisp dome
      const rad = 6.4;
      const domeConfigs: Array<{ pitch: number; roll: number; yOff: number; spin: number }> = [
        { pitch: 0.08, roll: 0.14, yOff: 0.85, spin: 7.0 },
        { pitch: 0.44, roll: 0.62, yOff: 1.35, spin: -6.4 },
        { pitch: -0.44, roll: -0.62, yOff: 1.5, spin: 6.2 },
      ];
      for (let r = 0; r < domeConfigs.length; r++) {
        const cfg = domeConfigs[r];
        ukiyoeSlashPool.emitCustomArc(
          {
            x: ox,
            y: origin.y + cfg.yOff,
            z: oz,
            yaw: yaw + r * 2.09,
            pitch: cfg.pitch,
            roll: cfg.roll,
            sweepDir: r % 2 === 0 ? 1 : -1,
            startScale: 1.18,
            endScale: 2.75,
            duration: 0.58,
            spinRate: cfg.spin,
            variant: 'wheel',
          },
          uq
        );
        spawnRing(ox, origin.y + 0.28 + r * 0.65, oz, 0.6, rad - r * 0.45, 0.46, r % 2 === 0 ? 0xfde047 : 0x7dd3fc);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = ox + Math.cos(a) * rad;
        const pz = oz + Math.sin(a) * rad;
        spawnBoltBetween(ox, oy + 3.4, oz, px, origin.y + 0.2, pz, 0.56, 0.44, 0.34);
      }
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(ox, oy + 0.5, oz), 1.6, uq);
      spawnRadialSparks(ox, origin.y + 0.6, oz, Math.round(baseSparks * 1.2), rad * 0.7, 3.2);
    } else if (formIndex === 7) {
      // 7th Form — Honoikazuchi no Kami (Flaming Thunder God): Sculptural 3D Golden-Blue Lightning Dragon + blazing supersonic flash!
      const len = 11.4;
      thunderDragonSculpt.spawnDragon(origin, forwardDir, rightDir, {
        mode: 'spiral_forward',
        length: len,
        radiusAmp: 1.55,
        scale: 1.18,
        duration: 1.05,
        quality: uq,
      });
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 2.1,
          y: oy + 0.14,
          z: oz + forwardDir.z * 2.1,
          yaw,
          pitch: 0.04,
          roll: -0.1,
          sweepDir: -1,
          startScale: 1.15,
          endScale: 2.95,
          duration: 0.54,
          spinRate: -2.6,
          vx: forwardDir.x * 11.5,
          vz: forwardDir.z * 11.5,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 4.2,
          y: oy + 0.24,
          z: oz + forwardDir.z * 4.2,
          yaw: yaw + 0.22,
          pitch: -0.06,
          roll: 0.18,
          sweepDir: 1,
          startScale: 1.02,
          endScale: 2.65,
          duration: 0.56,
          spinRate: 3.4,
          vx: forwardDir.x * 12.2,
          vz: forwardDir.z * 12.2,
          variant: 'accent',
        },
        uq
      );
      spawnThickZigZagBolt(ox, oy + 0.15, oz, ox + forwardDir.x * len, oy + 0.2, oz + forwardDir.z * len, 6, 0.3, 0.52, 0.44, 0xfde047);
      spawnThickZigZagBolt(ox + rightDir.x * 0.45, oy - 0.1, oz + rightDir.z * 0.45, ox + forwardDir.x * len - rightDir.x * 0.45, oy + 0.35, oz + forwardDir.z * len - rightDir.z * 0.45, 6, 0.32, 0.44, 0.44, 0x7dd3fc);
      spawnRing(ox + forwardDir.x * 2.0, oy, oz + forwardDir.z * 2.0, 0.5, 4.8, 0.46, 0xfde047);
      spawnRing(ox + forwardDir.x * 7.2, oy, oz + forwardDir.z * 7.2, 0.5, 5.6, 0.5, 0x7dd3fc);
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(ox + forwardDir.x * 4.6, oy + 0.2, oz + forwardDir.z * 4.6), 1.85, uq);
      spawnRadialSparks(ox + forwardDir.x * 5.0, oy, oz + forwardDir.z * 5.0, Math.round(baseSparks * 1.3), 3.0, 3.4);
    } else if (formIndex === 8) {
      // 8th Form — Hekireki Issen: Rokuren (Sixfold): 6 razor-sharp angular zigzag dash Ukiyo-e cuts + 6 vertex bolts
      let prevX = ox;
      let prevY = oy;
      let prevZ = oz;
      for (let z = 1; z <= 6; z++) {
        const side: 1 | -1 = z % 2 === 0 ? 1 : -1;
        const nx = ox + forwardDir.x * (z * 1.48) + rightDir.x * side * 2.35;
        const ny = oy + (z % 2 === 0 ? 0.32 : -0.08);
        const nz = oz + forwardDir.z * (z * 1.48) + rightDir.z * side * 2.35;
        spawnBoltBetween(prevX, prevY, prevZ, nx, ny, nz, 0.52, 0.52, 0.22);
        ukiyoeSlashPool.emitCustomArc(
          {
            x: (prevX + nx) * 0.5,
            y: (prevY + ny) * 0.5,
            z: (prevZ + nz) * 0.5,
            yaw: yaw + side * 0.58,
            pitch: side * 0.1,
            roll: side * 0.3,
            sweepDir: side,
            startScale: 0.72,
            endScale: 1.78,
            duration: 0.34 + z * 0.03,
            spinRate: side * 3.8,
            variant: z % 2 === 0 ? 'primary' : 'accent',
          },
          uq
        );
        if (z === 2 || z === 4 || z === 6) {
          ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(nx, ny, nz), 1.05, uq);
        }
        prevX = nx;
        prevY = ny;
        prevZ = nz;
      }
      spawnRing(prevX, origin.y + 0.25, prevZ, 0.4, 4.9, 0.46, 0xfde047);
      spawnRadialSparks(ox + forwardDir.x * 4.5, oy, oz + forwardDir.z * 4.5, Math.round(baseSparks * 1.2), 3.2, 2.6);
    } else if (formIndex === 9) {
      // 9th Form — Hekireki Issen: Shinsoku (Godspeed): colossal elongated twin horizontal flash arcs + sonic rings
      const len = 12.2;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 2.2,
          y: oy + 0.1,
          z: oz + forwardDir.z * 2.2,
          yaw,
          pitch: 0.03,
          roll: -0.06,
          sweepDir: -1,
          startScale: 1.22,
          endScale: 3.15,
          duration: 0.44,
          spinRate: -2.8,
          vx: forwardDir.x * 15.2,
          vz: forwardDir.z * 15.2,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: ox + forwardDir.x * 4.4,
          y: oy + 0.22,
          z: oz + forwardDir.z * 4.4,
          yaw: yaw + 0.18,
          pitch: -0.04,
          roll: 0.12,
          sweepDir: 1,
          startScale: 1.05,
          endScale: 2.75,
          duration: 0.46,
          spinRate: 3.2,
          vx: forwardDir.x * 16.5,
          vz: forwardDir.z * 16.5,
          variant: 'accent',
        },
        uq
      );
      spawnRing(ox, origin.y + 0.22, oz, 0.55, 6.0, 0.4, 0xfde047);
      spawnRing(ox + forwardDir.x * (len * 0.55), origin.y + 0.28, oz + forwardDir.z * (len * 0.55), 0.45, 5.2, 0.42, 0x7dd3fc);
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * 0.62;
        spawnBoltBetween(
          ox + rightDir.x * spread * 0.5,
          oy + (i % 2 === 0 ? 0.2 : -0.15),
          oz + rightDir.z * spread * 0.5,
          ox + forwardDir.x * len + rightDir.x * spread * 1.15,
          oy + (i % 2 === 0 ? 0.15 : -0.1),
          oz + forwardDir.z * len + rightDir.z * spread * 1.15,
          0.68,
          0.38,
          0.22
        );
      }
      spawnThickZigZagBolt(ox, oy + 0.08, oz, ox + forwardDir.x * len, oy + 0.12, oz + forwardDir.z * len, 5, 0.24, 0.48, 0.36, 0x7dd3fc);
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(ox + forwardDir.x * 4.2, oy + 0.16, oz + forwardDir.z * 4.2), 1.85, uq);
      spawnRadialSparks(ox + forwardDir.x * 5.2, origin.y + 0.5, oz + forwardDir.z * 5.2, Math.round(baseSparks * 1.25), 2.6, 2.8);
    } else {
      // 10th Form ULTIMATE — Raikō Tenrai (Heavenly Judgment): Sky-diving 3D Sculptural Lightning Dragon + Judgment Pillars!
      const cx = ox + forwardDir.x * 3.8;
      const cz = oz + forwardDir.z * 3.8;
      thunderDragonSculpt.spawnDragon(origin, forwardDir, rightDir, {
        mode: 'sky_dive',
        length: 11.8,
        radiusAmp: 1.85,
        scale: 1.28,
        duration: 1.48,
        quality: uq,
      });
      ukiyoeSlashPool.emitCustomArc(
        {
          x: cx,
          y: oy + 0.55,
          z: cz,
          yaw,
          pitch: 0.08,
          roll: -1.48,
          sweepDir: -1,
          startScale: 1.35,
          endScale: 3.35,
          duration: 0.68,
          spinRate: -3.2,
          vy: -1.8,
          variant: 'primary',
        },
        uq
      );
      ukiyoeSlashPool.emitCustomArc(
        {
          x: cx,
          y: origin.y + 0.65,
          z: cz,
          yaw: yaw + 0.4,
          pitch: 0.05,
          roll: 0.08,
          sweepDir: 1,
          startScale: 1.25,
          endScale: 3.45,
          duration: 0.72,
          spinRate: 6.6,
          variant: 'wheel',
        },
        uq
      );
      spawnRing(cx, origin.y + 0.25, cz, 0.85, 8.8, 0.62, 0xfde047);
      spawnRing(cx, origin.y + 0.52, cz, 0.55, 7.2, 0.58, 0x7dd3fc);
      spawnBoltBetween(cx, origin.y + 22, cz, cx, origin.y + 0.1, cz, 1.1, 0.64, 0);
      spawnThickZigZagBolt(cx + 0.2, origin.y + 22, cz - 0.2, cx, origin.y + 0.1, cz, 7, 0.42, 0.68, 0.56, 0xfde047);
      spawnThickZigZagBolt(cx - 0.25, origin.y + 22, cz + 0.25, cx, origin.y + 0.1, cz, 7, 0.42, 0.58, 0.56, 0x7dd3fc);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const rad = 3.6;
        const bx = cx + Math.cos(ang) * rad;
        const bz = cz + Math.sin(ang) * rad;
        spawnBoltBetween(bx, origin.y + 18, bz, bx, origin.y + 0.1, bz, 0.82, 0.56, 0);
      }
      ukiyoeSlashPool.emitImpactStarburst(_thunderStarPos.set(cx, origin.y + 0.9, cz), 2.2, uq);
      spawnRadialSparks(cx, origin.y + 0.8, cz, Math.round(baseSparks * 1.45), 5.6, 6.8);
    }

    // Focused calligraphic white Sumi-e sparks (clean, balanced — never cluttered)
    const sumiFormCount = q >= 0.75 ? 2 : 1;
    for (let sc = 0; sc < sumiFormCount; sc++) {
      const spread = (sc - (sumiFormCount - 1) * 0.5) * 1.3;
      const fLen = 3.1 + sc * 0.9;
      spawnSumiEZigZagSpark(
        ox + rightDir.x * spread * 0.5,
        oy + sc * 0.28,
        oz + rightDir.z * spread * 0.5,
        ox + forwardDir.x * fLen + rightDir.x * spread * 1.1,
        oy + 0.2 + (sc === 0 ? 0.25 : -0.15),
        oz + forwardDir.z * fLen + rightDir.z * spread * 1.1,
        1.15,
        0.28,
        0.09
      );
    }
  };

  /**
   * Thunder Breathing Teleport Roll ("Teleporte de Trovão"):
   * Emits anime-style 3D yellow/blue zig-zag rays and animated Sumi-e white calligraphy sparks
   * across the FULL vertical & lateral silhouette of the character — from feet to head.
   */
  const triggerThunderTeleportRoll = (
    startPos: THREE.Vector3,
    _endPos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality: ThunderVfxQuality
  ) => {
    const q = qualityScale(quality);
    if (q <= 0) return;

    rollTrailStep = 0;
    const rightX = -dirZ;
    const rightZ = dirX;
    const sx = startPos.x;
    const baseY = startPos.y;
    const sz = startPos.z;

    // Height bands spanning the entire character (boots/feet -> waist/chest -> head/hair)
    const feetY = baseY + 0.18;
    const torsoY = baseY + 1.02;
    const headY = baseY + 1.66;

    // 1. Feet/Boots Launch Lightning (skimming ankle height along launch direction)
    spawnThickZigZagBolt(
      sx - rightX * 0.22,
      feetY,
      sz - rightZ * 0.22,
      sx + dirX * 1.95 + rightX * 0.24,
      feetY + 0.14,
      sz + dirZ * 1.95 + rightZ * 0.24,
      4,
      0.26,
      0.66,
      0.23,
      0xfde047
    );
    spawnSumiEZigZagSpark(
      sx - dirX * 0.25 + rightX * 0.22,
      feetY + 0.04,
      sz - dirZ * 0.25 + rightZ * 0.22,
      sx + dirX * 1.85 - rightX * 0.34,
      feetY + 0.26,
      sz + dirZ * 1.85 - rightZ * 0.34,
      0.95,
      0.24,
      0.06
    );

    // 2. Torso / Center Surge Lightning
    spawnThickZigZagBolt(
      sx + rightX * 0.2,
      torsoY,
      sz + rightZ * 0.2,
      sx + dirX * 2.1 - rightX * 0.18,
      torsoY + 0.08,
      sz + dirZ * 2.1 - rightZ * 0.18,
      4,
      0.34,
      0.68,
      0.24,
      0x38bdf8
    );

    // 3. Head / Crown / Hair Discharge (arcs streaming cleanly off head height)
    spawnThickZigZagBolt(
      sx - rightX * 0.16,
      headY,
      sz - rightZ * 0.16,
      sx + dirX * 1.75 + rightX * 0.3,
      headY - 0.1,
      sz + dirZ * 1.75 + rightZ * 0.3,
      4,
      0.28,
      0.58,
      0.23,
      0xfde047
    );
    spawnSumiEZigZagSpark(
      sx - dirX * 0.18 - rightX * 0.2,
      headY + 0.04,
      sz - dirZ * 0.18 - rightZ * 0.2,
      sx + dirX * 1.8 + rightX * 0.34,
      headY - 0.08,
      sz + dirZ * 1.8 + rightZ * 0.34,
      0.92,
      0.24,
      0.07
    );
    spawnBoltBetween(
      sx,
      headY + 0.06,
      sz,
      sx + dirX * 1.95,
      headY - 0.06,
      sz + dirZ * 1.95,
      0.44,
      0.22,
      0.14,
      'white_scribble'
    );

    // 4. Full-Body Vertical Diagonal Conduit connecting Feet <-> Head across the silhouette
    if (q >= 0.7) {
      spawnThickZigZagBolt(
        sx - rightX * 0.26,
        feetY + 0.04,
        sz - rightZ * 0.26,
        sx + dirX * 1.45 + rightX * 0.26,
        headY + 0.06,
        sz + dirZ * 1.45 + rightZ * 0.26,
        4,
        0.3,
        0.54,
        0.24,
        0x38bdf8
      );
      spawnSumiEZigZagSpark(
        sx + rightX * 0.28,
        feetY + 0.06,
        sz + rightZ * 0.28,
        sx + dirX * 1.35 - rightX * 0.28,
        headY + 0.04,
        sz + dirZ * 1.35 - rightZ * 0.28,
        0.96,
        0.24,
        0.07
      );
    }
  };

  /**
   * Conducts smooth 3D blue/yellow zig-zag lightning & animated Sumi-e white brush sparks
   * from FEET to HEAD along the character's dash path and arrival skid without clutter.
   */
  const emitThunderTeleportTrail = (
    pos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality: ThunderVfxQuality,
    prevPos?: THREE.Vector3
  ) => {
    const q = qualityScale(quality);
    if (q <= 0) return;

    rollTrailStep = (rollTrailStep + 1) % 4;
    const rightX = -dirZ;
    const rightZ = dirX;
    const sideSign = rollTrailStep % 2 === 0 ? 1 : -1;
    const sideOff = sideSign * 0.34;

    if (prevPos) {
      const segDist = Math.hypot(pos.x - prevPos.x, pos.z - prevPos.z);
      if (segDist > 0.08) {
        const feetAY = prevPos.y + 0.2;
        const feetBY = pos.y + 0.22;
        const headAY = prevPos.y + 1.62;
        const headBY = pos.y + 1.64;

        // A. Feet-level high-speed lightning & animated Sumi-e spark
        spawnThickZigZagBolt(
          prevPos.x + rightX * sideOff * 0.65,
          feetAY,
          prevPos.z + rightZ * sideOff * 0.65,
          pos.x - rightX * sideOff * 0.55,
          feetBY,
          pos.z - rightZ * sideOff * 0.55,
          3,
          0.22,
          0.58,
          0.21,
          sideSign > 0 ? 0xfde047 : 0x38bdf8
        );
        spawnSumiEZigZagSpark(
          prevPos.x - rightX * sideOff * 0.5,
          feetAY + 0.05,
          prevPos.z - rightZ * sideOff * 0.5,
          pos.x + dirX * 0.45 + rightX * sideOff * 0.6,
          feetBY + 0.14,
          pos.z + dirZ * 0.45 + rightZ * sideOff * 0.6,
          0.84,
          0.21,
          0.05
        );

        // B. Head/Crown-level trailing lightning & animated Sumi-e spark
        spawnThickZigZagBolt(
          prevPos.x - rightX * sideOff * 0.55,
          headAY,
          prevPos.z - rightZ * sideOff * 0.55,
          pos.x + rightX * sideOff * 0.55,
          headBY,
          pos.z + rightZ * sideOff * 0.55,
          3,
          0.24,
          0.54,
          0.21,
          sideSign > 0 ? 0x38bdf8 : 0xfde047
        );
        spawnBoltBetween(
          prevPos.x,
          headAY + 0.04,
          prevPos.z,
          pos.x + dirX * 0.38,
          headBY + 0.08,
          pos.z + dirZ * 0.38,
          0.4,
          0.2,
          0.1,
          'white_scribble'
        );

        // C. Full-body Torso / Diagonal Feet<->Head cross-arc across the whole silhouette
        if (rollTrailStep % 2 === 0 || q >= 0.75) {
          const diagLowStart = rollTrailStep % 2 === 0;
          const midAY = diagLowStart ? prevPos.y + 0.28 : prevPos.y + 1.54;
          const midBY = diagLowStart ? pos.y + 1.56 : pos.y + 0.32;
          spawnThickZigZagBolt(
            prevPos.x + rightX * sideOff * 0.4,
            midAY,
            prevPos.z + rightZ * sideOff * 0.4,
            pos.x - rightX * sideOff * 0.4,
            midBY,
            pos.z - rightZ * sideOff * 0.4,
            3,
            0.26,
            0.52,
            0.2,
            0xfde047
          );
          spawnSumiEZigZagSpark(
            prevPos.x,
            prevPos.y + 0.92,
            prevPos.z,
            pos.x + dirX * 0.52 + rightX * sideOff * 0.5,
            pos.y + 1.12,
            pos.z + dirZ * 0.52 + rightZ * sideOff * 0.5,
            0.9,
            0.22,
            0.06
          );
        }
        return;
      }
    }

    // Arrival crouch skid: full-body rays at Feet, Chest, and Head + animated Sumi-e arcs
    spawnThickZigZagBolt(
      pos.x + rightX * sideOff,
      pos.y + 0.2,
      pos.z + rightZ * sideOff,
      pos.x - dirX * 1.25 - rightX * sideOff * 0.65,
      pos.y + 0.38,
      pos.z - dirZ * 1.25 - rightZ * sideOff * 0.65,
      3,
      0.22,
      0.54,
      0.19,
      0xfde047
    );
    spawnThickZigZagBolt(
      pos.x - rightX * sideOff * 0.7,
      pos.y + 1.58,
      pos.z - rightZ * sideOff * 0.7,
      pos.x - dirX * 1.15 + rightX * sideOff * 0.7,
      pos.y + 1.74,
      pos.z - dirZ * 1.15 + rightZ * sideOff * 0.7,
      3,
      0.24,
      0.48,
      0.19,
      0x38bdf8
    );
    spawnSumiEZigZagSpark(
      pos.x - rightX * sideOff * 0.6,
      pos.y + 0.24,
      pos.z - rightZ * sideOff * 0.6,
      pos.x - dirX * 1.3 + rightX * sideOff * 0.55,
      pos.y + 1.62,
      pos.z - dirZ * 1.3 + rightZ * sideOff * 0.55,
      0.92,
      0.22,
      0.06
    );
    spawnBoltBetween(
      pos.x - rightX * sideOff * 0.5,
      pos.y + 0.85,
      pos.z - rightZ * sideOff * 0.5,
      pos.x - dirX * 1.25 + rightX * sideOff * 0.5,
      pos.y + 1.35,
      pos.z - dirZ * 1.25 + rightZ * sideOff * 0.5,
      0.4,
      0.19,
      0.1,
      'white_scribble'
    );
  };

  const update = (dt: number) => {
    const step = Math.min(0.05, Math.max(0.001, dt));

    // 1. Update Sparks
    let anySparkDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      anySparkDirty = true;
      s.age += step;
      if (s.age >= s.maxAge) {
        s.active = false;
        _dummyObj.position.set(0, -999, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.updateMatrix();
        sparkMesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      const life = 1 - s.age / s.maxAge;
      s.vy -= 9.5 * step;
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.z += s.vz * step;
      s.rotX += s.spin * step;
      s.rotZ += s.spin * 0.8 * step;

      _dummyObj.position.set(s.x, s.y, s.z);
      _dummyObj.rotation.set(s.rotX, s.rotY, s.rotZ);
      const curScale = s.scale * (0.25 + life * 0.85);
      _dummyObj.scale.set(curScale, curScale, curScale);
      _dummyObj.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anySparkDirty) {
      sparkMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update 3-Layer 3D Lightning Bolts & Ink-Outlined White Scribble Sparks
    let vertWrite = 0;
    let whiteVertWrite = 0;
    const outArr = outlineBoltLayer.positions;
    const blueArr = blueBoltLayer.positions;
    const yelArr = yellowBoltLayer.positions;
    const whiteOutArr = whiteOutlineBoltLayer.positions;
    const whiteArr = whiteBoltLayer.positions;

    for (let i = 0; i < MAX_BOLTS; i++) {
      const b = bolts[i];
      if (!b.active) continue;
      b.age += step;
      if (b.age >= b.maxAge) {
        b.active = false;
        continue;
      }
      const px = b.pointsX;
      const py = b.pointsY;
      const pz = b.pointsZ;
      const isWhiteScribble = b.colorMode === 'white_scribble';
      const jit = b.jitterAmp * (isWhiteScribble ? 0.55 : 0.35);

      for (let p = 0; p < b.numPoints - 1; p++) {
        const j0 = p === 0 ? 0 : (Math.random() - 0.5) * jit;
        const j1 = p + 1 === b.numPoints - 1 ? 0 : (Math.random() - 0.5) * jit;

        const x0 = px[p] + j0;
        const y0 = py[p] + j0 * 0.8;
        const z0 = pz[p] - j0;
        const x1 = px[p + 1] + j1;
        const y1 = py[p + 1] + j1 * 0.8;
        const z1 = pz[p + 1] - j1;

        if (isWhiteScribble) {
          if (whiteVertWrite + 2 > MAX_BOLT_VERTS) break;
          const wIdx = whiteVertWrite * 3;
          whiteArr[wIdx] = x0;
          whiteArr[wIdx + 1] = y0;
          whiteArr[wIdx + 2] = z0;
          whiteArr[wIdx + 3] = x1;
          whiteArr[wIdx + 4] = y1;
          whiteArr[wIdx + 5] = z1;

          // Subtle ink-black sumi-e shadow stroke paired beside the white scribble
          whiteOutArr[wIdx] = x0 - 0.032;
          whiteOutArr[wIdx + 1] = y0 - 0.032;
          whiteOutArr[wIdx + 2] = z0 + 0.028;
          whiteOutArr[wIdx + 3] = x1 + 0.028;
          whiteOutArr[wIdx + 4] = y1 - 0.032;
          whiteOutArr[wIdx + 5] = z1 - 0.028;

          whiteVertWrite += 2;
          continue;
        }

        if (vertWrite + 2 > MAX_BOLT_VERTS) break;
        const idx = vertWrite * 3;
        // Core yellow-white bolt
        yelArr[idx] = x0;
        yelArr[idx + 1] = y0;
        yelArr[idx + 2] = z0;
        yelArr[idx + 3] = x1;
        yelArr[idx + 4] = y1;
        yelArr[idx + 5] = z1;

        // Electric-blue slightly offset sibling bolt
        blueArr[idx] = x0 + 0.06;
        blueArr[idx + 1] = y0 + 0.055;
        blueArr[idx + 2] = z0 - 0.05;
        blueArr[idx + 3] = x1 - 0.055;
        blueArr[idx + 4] = y1 + 0.05;
        blueArr[idx + 5] = z1 + 0.06;

        // Ink-black Demon Slayer contrast outline shadow bolt
        outArr[idx] = x0 - 0.05;
        outArr[idx + 1] = y0 - 0.055;
        outArr[idx + 2] = z0 + 0.04;
        outArr[idx + 3] = x1 + 0.045;
        outArr[idx + 4] = y1 - 0.055;
        outArr[idx + 5] = z1 - 0.045;

        vertWrite += 2;
      }
    }

    outlineBoltLayer.geo.setDrawRange(0, vertWrite);
    blueBoltLayer.geo.setDrawRange(0, vertWrite);
    yellowBoltLayer.geo.setDrawRange(0, vertWrite);
    whiteOutlineBoltLayer.geo.setDrawRange(0, whiteVertWrite);
    whiteBoltLayer.geo.setDrawRange(0, whiteVertWrite);
    if (vertWrite > 0) {
      (outlineBoltLayer.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (blueBoltLayer.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (yellowBoltLayer.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    if (whiteVertWrite > 0) {
      (whiteOutlineBoltLayer.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (whiteBoltLayer.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 3. Update Expanding Shockwave Rings
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += step;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut));
      r.mat.opacity = (1 - t) * 0.9;
    }

    // 4. Update Thick Volumetric 3D Lightning Beams
    let anyThickBeamDirty = false;
    for (let i = 0; i < MAX_THICK_BEAMS; i++) {
      const bm = thickBeams[i];
      if (!bm.active) continue;
      anyThickBeamDirty = true;
      bm.age += step;
      if (bm.age >= bm.maxAge) {
        bm.active = false;
        _dummyObj.position.set(0, -999, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.quaternion.identity();
        _dummyObj.updateMatrix();
        thickBeamMesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      const life = 1 - bm.age / bm.maxAge;
      const jitter = bm.jitterAmp * life;
      const jx = (Math.random() - 0.5) * jitter;
      const jy = (Math.random() - 0.5) * jitter;
      const jz = (Math.random() - 0.5) * jitter;

      _tmpA.set(bm.ax + jx, bm.ay + jy, bm.az + jz);
      _tmpB.set(bm.bx - jx, bm.by - jy, bm.bz - jz);
      _tmpDir.subVectors(_tmpB, _tmpA);
      const segLen = _tmpDir.length();
      if (segLen < 0.001) continue;
      _tmpDir.divideScalar(segLen);
      _tmpQuat.setFromUnitVectors(_tmpUp, _tmpDir);

      // Flicker thickness slightly for crackling high-voltage volume
      const flicker = 0.78 + Math.random() * 0.42;
      const radScale = bm.thickness * (0.22 + life * 0.95) * flicker;
      _dummyObj.position.set(
        (_tmpA.x + _tmpB.x) * 0.5,
        (_tmpA.y + _tmpB.y) * 0.5,
        (_tmpA.z + _tmpB.z) * 0.5
      );
      _dummyObj.quaternion.copy(_tmpQuat);
      _dummyObj.scale.set(radScale, segLen * 1.06, radScale);
      _dummyObj.updateMatrix();
      thickBeamMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anyThickBeamDirty) {
      thickBeamMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Update Animated 4-Frame Sumi-e White Brush Zig-Zag Scribble Sparks
    let anySumiEDirty = false;
    for (let i = 0; i < MAX_SUMIE_SPARKS; i++) {
      const sp = sumiESparks[i];
      if (!sp.active) continue;
      anySumiEDirty = true;
      sp.age += step;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sumiEAlphas[i] = 0;
        _dummyObj.position.set(0, -999, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.quaternion.identity();
        _dummyObj.updateMatrix();
        sumiESparkMesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      const normAge = sp.age / sp.maxAge;
      const life = 1 - normAge;
      const jit = sp.jitterAmp * life;
      const jx = (Math.random() - 0.5) * jit;
      const jy = (Math.random() - 0.5) * jit;
      const jz = (Math.random() - 0.5) * jit;

      _tmpA.set(sp.ax + jx, sp.ay + jy, sp.az + jz);
      _tmpB.set(sp.bx - jx, sp.by - jy, sp.bz - jz);
      _tmpDir.subVectors(_tmpB, _tmpA);
      const segLen = _tmpDir.length();
      if (segLen < 0.001) continue;
      _tmpDir.divideScalar(segLen);
      _tmpQuat.setFromUnitVectors(_tmpUp, _tmpDir);

      // Step smoothly through the 4 hand-drawn anime calligraphy frames
      sumiEFrames[i] = (Math.floor(normAge * 4) + sp.frameOffset) % 4;
      sumiEAlphas[i] = Math.min(1, life * 1.5);

      // Energetic calligraphy whip snap & taper over lifetime
      const wScale = sp.widthScale * (0.42 + life * 0.72) * (0.9 + Math.random() * 0.2);
      _dummyObj.position.set(
        (_tmpA.x + _tmpB.x) * 0.5,
        (_tmpA.y + _tmpB.y) * 0.5,
        (_tmpA.z + _tmpB.z) * 0.5
      );
      _dummyObj.quaternion.copy(_tmpQuat);
      _dummyObj.rotateY(sp.rollAngle + sp.age * 9.0);
      _dummyObj.scale.set(wScale, segLen * 1.06, wScale);
      _dummyObj.updateMatrix();
      sumiESparkMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anySumiEDirty) {
      sumiESparkMesh.instanceMatrix.needsUpdate = true;
      sumiEFrameAttr.needsUpdate = true;
      sumiEAlphaAttr.needsUpdate = true;
    }

    // 6. Update Pooled 3D Contoured Demon Slayer Crescent Slash Arcs
    for (let i = 0; i < MAX_CRESCENTS; i++) {
      const c = crescents[i];
      if (!c.active) continue;
      c.age += step;
      if (c.age >= c.maxAge) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      const t = c.age / c.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.5);
      c.mesh.scale.setScalar(THREE.MathUtils.lerp(c.startScale, c.endScale, easeOut));
      c.mesh.rotation.y += c.spinRate * step;
      c.mat.opacity = Math.min(1, (1 - t) * 1.45);
    }

    ukiyoeSlashPool.update(step);
    thunderDragonSculpt.update(step);
  };

  return {
    emitBasicThunderSlash,
    spawnJumpingThunderArcs,
    triggerThunderFormVfx,
    triggerThunderTeleportRoll,
    emitThunderTeleportTrail,
    update,
    dispose: () => {
      scene.remove(root);
      ukiyoeSlashPool.dispose();
      thunderDragonSculpt.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      outlineBoltLayer.geo.dispose();
      outlineBoltLayer.mat.dispose();
      blueBoltLayer.geo.dispose();
      blueBoltLayer.mat.dispose();
      yellowBoltLayer.geo.dispose();
      yellowBoltLayer.mat.dispose();
      whiteOutlineBoltLayer.geo.dispose();
      whiteOutlineBoltLayer.mat.dispose();
      whiteBoltLayer.geo.dispose();
      whiteBoltLayer.mat.dispose();
      ringGeo.dispose();
      rings.forEach((r) => r.mat.dispose());
      thickBeamGeo.dispose();
      thickBeamMat.dispose();
      sumiESparkGeo.dispose();
      sumiESparkMat.dispose();
      sumiEScribbleTex.dispose();
      crescentGeo.dispose();
      crescentTex.dispose();
      crescents.forEach((c) => c.mat.dispose());
    },
  };
}

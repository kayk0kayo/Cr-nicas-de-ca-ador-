import * as THREE from 'three';

export type ArchShapeKey =
  | 'box'
  | 'cyl6'
  | 'cyl8'
  | 'cyl10'
  | 'cyl12'
  | 'taperCyl8'
  | 'taperCyl8Inv'
  | 'taperCyl10'
  | 'pyr3'
  | 'pyr4'
  | 'skirtPyr4'
  | 'cone7';

export interface VillageCullRegistrar {
  (obj: THREE.Object3D, x: number, z: number, radius: number): void;
}

export interface VillageBoundsInfo {
  id: number;
  centerX: number;
  centerZ: number;
  wallRadius: number;
}

interface ArchBucket {
  clusterId: number;
  shape: ArchShapeKey;
  material: THREE.Material;
  matrices: number[];
}

export class ArchitecturalScope {
  private readonly batcher: VillageInstancedArchitectureBatcher;
  private readonly clusterId: number;
  private readonly baseMat: THREE.Matrix4;

  constructor(
    batcher: VillageInstancedArchitectureBatcher,
    clusterId: number,
    baseMat: THREE.Matrix4
  ) {
    this.batcher = batcher;
    this.clusterId = clusterId;
    this.baseMat = baseMat.clone();
  }

  child(
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): ArchitecturalScope {
    const sub = this.batcher.composeLocalToParent(this.baseMat, lx, ly, lz, rx, ry, rz);
    return new ArchitecturalScope(this.batcher, this.clusterId, sub);
  }

  add(
    shape: ArchShapeKey,
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this.batcher.pushLocal(
      this.clusterId,
      shape,
      material,
      this.baseMat,
      lx,
      ly,
      lz,
      sx,
      sy,
      sz,
      rx,
      ry,
      rz
    );
  }

  box(
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this.add('box', material, lx, ly, lz, w, h, d, rx, ry, rz);
  }

  cyl(
    shape: 'cyl6' | 'cyl8' | 'cyl10' | 'cyl12' | 'taperCyl8' | 'taperCyl8Inv' | 'taperCyl10',
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    diameter: number,
    height: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this.add(shape, material, lx, ly, lz, diameter, height, diameter, rx, ry, rz);
  }

  pyr4(
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    radiusX: number,
    height: number,
    radiusZ: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this.add('pyr4', material, lx, ly, lz, radiusX, height, radiusZ, rx, ry, rz);
  }

  skirtPyr4(
    material: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    radiusX: number,
    height: number,
    radiusZ: number,
    ry = 0
  ): void {
    this.add('skirtPyr4', material, lx, ly, lz, radiusX, height, radiusZ, 0, ry, 0);
  }
}

export class VillageInstancedArchitectureBatcher {
  private readonly unitGeos: Record<ArchShapeKey, THREE.BufferGeometry>;
  private readonly buckets = new Map<string, ArchBucket>();
  private readonly matIds = new WeakMap<THREE.Material, number>();
  private nextMatId = 1;
  private readonly committedMeshes: THREE.InstancedMesh[] = [];

  // Reusable scratch math objects (zero allocations per instance)
  private readonly _pMat = new THREE.Matrix4();
  private readonly _lMat = new THREE.Matrix4();
  private readonly _wMat = new THREE.Matrix4();
  private readonly _pos = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler();
  private readonly _scale = new THREE.Vector3();

  constructor() {
    const pyr4 = new THREE.ConeGeometry(1, 1, 4);
    pyr4.rotateY(Math.PI / 4);

    const skirtPyr4 = new THREE.CylinderGeometry(0.56 / 0.78, 1.0, 1.0, 4);
    skirtPyr4.rotateY(Math.PI / 4);

    this.unitGeos = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
      cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
      cyl10: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
      cyl12: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
      // Taper ratio 0.818 matches signpost posts & water kettles cleanly
      taperCyl8: new THREE.CylinderGeometry(0.41, 0.5, 1, 8),
      // Inverted taper ratio 1.12 / 1.0 matches barrels & flared cups cleanly
      taperCyl8Inv: new THREE.CylinderGeometry(0.5, 0.43, 1, 8),
      // Exact Torii column taper 0.30 / 0.36 = 0.8333 -> 0.4167 / 0.50
      taperCyl10: new THREE.CylinderGeometry(0.4167, 0.5, 1, 10),
      pyr3: new THREE.ConeGeometry(1, 1, 3),
      pyr4,
      skirtPyr4,
      cone7: new THREE.ConeGeometry(1, 1, 7),
    };
  }

  private getMaterialId(mat: THREE.Material): number {
    let id = this.matIds.get(mat);
    if (id === undefined) {
      id = this.nextMatId++;
      this.matIds.set(mat, id);
    }
    return id;
  }

  composeLocalToParent(
    parentMat: THREE.Matrix4,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.Matrix4 {
    this._pos.set(lx, ly, lz);
    this._euler.set(rx, ry, rz, 'XYZ');
    this._quat.setFromEuler(this._euler);
    this._scale.set(1, 1, 1);
    this._lMat.compose(this._pos, this._quat, this._scale);
    return new THREE.Matrix4().multiplyMatrices(parentMat, this._lMat);
  }

  scope(
    clusterId: number,
    wx: number,
    wy: number,
    wz: number,
    rotY = 0
  ): ArchitecturalScope {
    this._pos.set(wx, wy, wz);
    this._euler.set(0, rotY, 0, 'XYZ');
    this._quat.setFromEuler(this._euler);
    this._scale.set(1, 1, 1);
    this._pMat.compose(this._pos, this._quat, this._scale);
    return new ArchitecturalScope(this, clusterId, this._pMat);
  }

  pushLocal(
    clusterId: number,
    shape: ArchShapeKey,
    material: THREE.Material,
    parentMat: THREE.Matrix4,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this._pos.set(lx, ly, lz);
    this._euler.set(rx, ry, rz, 'XYZ');
    this._quat.setFromEuler(this._euler);
    this._scale.set(sx, sy, sz);
    this._lMat.compose(this._pos, this._quat, this._scale);
    this._wMat.multiplyMatrices(parentMat, this._lMat);

    const matId = this.getMaterialId(material);
    const key = `${clusterId}:${shape}:${matId}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { clusterId, shape, material, matrices: [] };
      this.buckets.set(key, bucket);
    }
    const elems = this._wMat.elements;
    for (let i = 0; i < 16; i++) {
      bucket.matrices.push(elems[i]);
    }
  }

  commit(
    scene: THREE.Scene,
    villagesById: Map<number, VillageBoundsInfo>,
    registerVillageCull: VillageCullRegistrar
  ): { drawCallCount: number; instanceCount: number } {
    const tmpMat = new THREE.Matrix4();
    let totalInstances = 0;

    this.buckets.forEach((bucket) => {
      const count = bucket.matrices.length / 16;
      if (count <= 0) return;

      const geo = this.unitGeos[bucket.shape];
      const im = new THREE.InstancedMesh(geo, bucket.material, count);
      for (let i = 0; i < count; i++) {
        tmpMat.fromArray(bucket.matrices, i * 16);
        im.setMatrixAt(i, tmpMat);
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = false;
      im.updateMatrix();

      scene.add(im);
      this.committedMeshes.push(im);
      totalInstances += count;

      const vInfo = villagesById.get(bucket.clusterId);
      if (vInfo) {
        registerVillageCull(im, vInfo.centerX, vInfo.centerZ, vInfo.wallRadius + 18);
      }
    });

    return {
      drawCallCount: this.committedMeshes.length,
      instanceCount: totalInstances,
    };
  }

  dispose(): void {
    for (let i = 0; i < this.committedMeshes.length; i++) {
      const im = this.committedMeshes[i];
      im.parent?.remove(im);
      im.dispose();
    }
    this.committedMeshes.length = 0;
    const geos = Object.values(this.unitGeos);
    for (let i = 0; i < geos.length; i++) {
      geos[i].dispose();
    }
    this.buckets.clear();
  }
}

export interface InstancedVillageTrailsOptions {
  scene: THREE.Scene;
  villages: VillageBoundsInfo[];
  segsByVillage: Map<number, readonly [number, number, number, number, number][]>;
  spursByVillage: Map<number, readonly { cx: number; cz: number; hw: number; hd: number }[]>;
  thresholdsByVillage: Map<
    number,
    readonly { cx: number; cz: number; halfW: number; cosY: number; sinY: number }[]
  >;
  evalVillageStoneSdfAt: (villageId: number, x: number, z: number) => number;
  distanceToMountainTrail: (x: number, z: number) => number;
  mountainTrailLegs: readonly { legIndex: number; waypoints: readonly [number, number][] }[];
  terrainAnalyticHeight: (x: number, z: number) => number;
  stonePathMat: THREE.MeshPhongMaterial;
  ishigakiStoneMat: THREE.MeshPhongMaterial;
  mountainTrailMat: THREE.MeshPhongMaterial;
  registerVillageCull: VillageCullRegistrar;
}

export interface InstancedVillageTrailsResult {
  stonePathInstancedMat: THREE.MeshPhongMaterial;
  syncStoneInstancedMaterial: () => void;
  dispose: () => void;
}

export function buildInstancedVillageTrails(
  opts: InstancedVillageTrailsOptions
): InstancedVillageTrailsResult {
  const {
    scene,
    villages,
    segsByVillage,
    spursByVillage,
    thresholdsByVillage,
    evalVillageStoneSdfAt,
    distanceToMountainTrail,
    mountainTrailLegs,
    terrainAnalyticHeight,
    stonePathMat,
    ishigakiStoneMat,
    mountainTrailMat,
    registerVillageCull,
  } = opts;

  const ROAD_TOP_Y = 0.036;
  const ROAD_SKIRT_Y = -0.018;
  const TILE_METERS = 2.75;
  // Exact 1/10 subdivision of TILE_METERS so 4x4 (1.10m), 2x2 (0.55m) & 1x1 (0.275m) blocks tile seamlessly
  const CELL = 0.275;

  // Shared unit stone paver plane for InstancedMesh road tiles (world-space XZ UVs match boundary strips 1:1)
  const unitStoneTileGeo = new THREE.PlaneGeometry(1, 1);
  unitStoneTileGeo.rotateX(-Math.PI / 2);

  const stonePathInstancedMat = stonePathMat.clone();
  stonePathInstancedMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
#ifdef USE_MAP
  vec4 instStoneWp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    instStoneWp = instanceMatrix * instStoneWp;
  #endif
  instStoneWp = modelMatrix * instStoneWp;
  vMapUv = instStoneWp.xz / ${TILE_METERS.toFixed(4)};
#endif`
    );
  };
  stonePathInstancedMat.customProgramCacheKey = () => 'village-stone-world-uv-v1';

  const ownedGeos: THREE.BufferGeometry[] = [unitStoneTileGeo];
  const ownedMeshes: THREE.Object3D[] = [];

  const dummyObj = new THREE.Object3D();
  const tileColor = new THREE.Color();

  for (const v of villages) {
    const segs = segsByVillage.get(v.id) || [];
    const spurs = spursByVillage.get(v.id) || [];
    const thresholds = thresholdsByVillage.get(v.id) || [];
    if (segs.length === 0 && spurs.length === 0) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x1, z1, x2, z2, w] of segs) {
      const pad = w * 0.5 + 0.8;
      minX = Math.min(minX, x1 - pad, x2 - pad);
      maxX = Math.max(maxX, x1 + pad, x2 + pad);
      minZ = Math.min(minZ, z1 - pad, z2 - pad);
      maxZ = Math.max(maxZ, z1 + pad, z2 + pad);
    }
    for (const sp of spurs) {
      const r = sp.hw + sp.hd + 0.8;
      minX = Math.min(minX, sp.cx - r);
      maxX = Math.max(maxX, sp.cx + r);
      minZ = Math.min(minZ, sp.cz - r);
      maxZ = Math.max(maxZ, sp.cz + r);
    }

    const nxCount = Math.ceil((maxX - minX) / CELL);
    const nzCount = Math.ceil((maxZ - minZ) / CELL);
    const stride = nxCount + 1;
    const phiGrid = new Float32Array((nxCount + 1) * (nzCount + 1));

    for (let iz = 0; iz <= nzCount; iz++) {
      const z = minZ + iz * CELL;
      for (let ix = 0; ix <= nxCount; ix++) {
        const x = minX + ix * CELL;
        phiGrid[iz * stride + ix] = evalVillageStoneSdfAt(v.id, x, z);
      }
    }

    // Track full interior cells (mask === 15) for non-overlapping InstancedMesh stone paver tiling
    const fullCellGrid = new Uint8Array(nxCount * nzCount);
    const claimedGrid = new Uint8Array(nxCount * nzCount);

    const sPos: number[] = [];
    const sNorm: number[] = [];
    const sUv: number[] = [];
    const sIdx: number[] = [];

    const cPos: number[] = [];
    const cNorm: number[] = [];
    const cUv: number[] = [];
    const cIdx: number[] = [];

    const pushSlabTri = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      cx: number,
      cy: number,
      cz: number,
      nx: number,
      ny: number,
      nz: number
    ) => {
      const base = sPos.length / 3;
      sPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      sNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      sUv.push(
        ax / TILE_METERS,
        az / TILE_METERS,
        bx / TILE_METERS,
        bz / TILE_METERS,
        cx / TILE_METERS,
        cz / TILE_METERS
      );
      sIdx.push(base, base + 1, base + 2);
    };

    const edgeVertCache = new Map<string, { x: number; z: number; key: string }>();
    const getCrossing = (
      isHoriz: boolean,
      ix: number,
      iz: number,
      x0: number,
      z0: number,
      phi0: number,
      x1: number,
      z1: number,
      phi1: number
    ) => {
      const key = `${isHoriz ? 'H' : 'V'}:${ix}:${iz}`;
      const cached = edgeVertCache.get(key);
      if (cached) return cached;

      let t0 = 0;
      let t1 = 1;
      let t = Math.max(0.02, Math.min(0.98, phi0 / (phi0 - phi1)));
      for (let b = 0; b < 2; b++) {
        const mx = x0 + (x1 - x0) * t;
        const mz = z0 + (z1 - z0) * t;
        const pm = evalVillageStoneSdfAt(v.id, mx, mz);
        if ((pm <= 0) === (phi0 <= 0)) {
          t0 = t;
        } else {
          t1 = t;
        }
        t = 0.5 * (t0 + t1);
      }
      const pt = {
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        key,
      };
      edgeVertCache.set(key, pt);
      return pt;
    };

    interface ContourSegment {
      a: { x: number; z: number; key: string };
      b: { x: number; z: number; key: string };
    }
    const rawEdges: ContourSegment[] = [];

    for (let iz = 0; iz < nzCount; iz++) {
      const z0 = minZ + iz * CELL;
      const z1 = z0 + CELL;
      for (let ix = 0; ix < nxCount; ix++) {
        const x0 = minX + ix * CELL;
        const x1 = x0 + CELL;

        const phi0 = phiGrid[iz * stride + ix];
        const phi1 = phiGrid[(iz + 1) * stride + ix];
        const phi2 = phiGrid[(iz + 1) * stride + (ix + 1)];
        const phi3 = phiGrid[iz * stride + (ix + 1)];

        const in0 = phi0 <= 0;
        const in1 = phi1 <= 0;
        const in2 = phi2 <= 0;
        const in3 = phi3 <= 0;
        const mask = (in0 ? 1 : 0) | (in1 ? 2 : 0) | (in2 ? 4 : 0) | (in3 ? 8 : 0);

        if (mask === 0) continue;
        if (mask === 15) {
          fullCellGrid[iz * nxCount + ix] = 1;
          continue;
        }

        const corners = [
          { x: x0, z: z0 },
          { x: x0, z: z1 },
          { x: x1, z: z1 },
          { x: x1, z: z0 },
        ];
        const ins = [in0, in1, in2, in3];
        const getEdgePoint = (sideIdx: number) => {
          if (sideIdx === 0) return getCrossing(false, ix, iz, x0, z0, phi0, x0, z1, phi1);
          if (sideIdx === 1) return getCrossing(true, ix, iz + 1, x0, z1, phi1, x1, z1, phi2);
          if (sideIdx === 2) return getCrossing(false, ix + 1, iz, x1, z1, phi2, x1, z0, phi3);
          return getCrossing(true, ix, iz, x1, z0, phi3, x0, z0, phi0);
        };

        const emitFan = (poly: { x: number; z: number }[]) => {
          if (poly.length < 3) return;
          const p0 = poly[0];
          for (let t = 1; t < poly.length - 1; t++) {
            const pa = poly[t];
            const pb = poly[t + 1];
            pushSlabTri(p0.x, ROAD_TOP_Y, p0.z, pa.x, ROAD_TOP_Y, pa.z, pb.x, ROAD_TOP_Y, pb.z, 0, 1, 0);
          }
        };

        if (mask === 5 || mask === 10) {
          const phiCenter = evalVillageStoneSdfAt(v.id, x0 + CELL * 0.5, z0 + CELL * 0.5);
          const eL = getEdgePoint(0);
          const eB = getEdgePoint(1);
          const eR = getEdgePoint(2);
          const eT = getEdgePoint(3);
          if (mask === 5) {
            if (phiCenter > 0) {
              emitFan([eT, corners[0], eL]);
              emitFan([eB, corners[2], eR]);
              rawEdges.push({ a: eL, b: eT }, { a: eR, b: eB });
            } else {
              emitFan([eT, corners[0], eL, eB, corners[2], eR]);
              rawEdges.push({ a: eL, b: eB }, { a: eR, b: eT });
            }
          } else {
            if (phiCenter > 0) {
              emitFan([eL, corners[1], eB]);
              emitFan([eR, corners[3], eT]);
              rawEdges.push({ a: eB, b: eL }, { a: eT, b: eR });
            } else {
              emitFan([eL, corners[1], eB, eR, corners[3], eT]);
              rawEdges.push({ a: eB, b: eR }, { a: eT, b: eL });
            }
          }
          continue;
        }

        let kStart = 0;
        for (let k = 0; k < 4; k++) {
          if (ins[k] && !ins[(k + 3) % 4]) {
            kStart = k;
            break;
          }
        }
        const entryEdge = getEdgePoint((kStart + 3) % 4);
        const poly: { x: number; z: number }[] = [entryEdge];
        let m = kStart;
        while (ins[m]) {
          poly.push(corners[m]);
          m = (m + 1) % 4;
        }
        const exitEdge = getEdgePoint((m + 3) % 4);
        poly.push(exitEdge);
        emitFan(poly);
        rawEdges.push({ a: exitEdge, b: entryEdge });
      }
    }

    // Greedily merge interior mask===15 cells into exact non-overlapping 4x4, 2x2 & 1x1 InstancedMesh tiles
    interface StoneTilePlacement {
      cx: number;
      cz: number;
      size: number;
      shade: number;
    }
    const instancedTiles: StoneTilePlacement[] = [];

    const canClaimBlock = (ix0: number, iz0: number, span: number): boolean => {
      if (ix0 + span > nxCount || iz0 + span > nzCount) return false;
      for (let dz = 0; dz < span; dz++) {
        const row = (iz0 + dz) * nxCount;
        for (let dx = 0; dx < span; dx++) {
          const idx = row + ix0 + dx;
          if (!fullCellGrid[idx] || claimedGrid[idx]) return false;
        }
      }
      return true;
    };

    const claimBlock = (ix0: number, iz0: number, span: number) => {
      for (let dz = 0; dz < span; dz++) {
        const row = (iz0 + dz) * nxCount;
        for (let dx = 0; dx < span; dx++) {
          claimedGrid[row + ix0 + dx] = 1;
        }
      }
      const size = span * CELL;
      const cx = minX + ix0 * CELL + size * 0.5;
      const cz = minZ + iz0 * CELL + size * 0.5;
      // Subtle organic shade variance so wide courtyards look naturally weathered
      const hash = Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      instancedTiles.push({
        cx,
        cz,
        size,
        shade: 0.965 + frac * 0.055,
      });
    };

    for (const span of [4, 2, 1]) {
      for (let iz = 0; iz < nzCount; iz++) {
        for (let ix = 0; ix < nxCount; ix++) {
          if (canClaimBlock(ix, iz, span)) {
            claimBlock(ix, iz, span);
          }
        }
      }
    }

    if (instancedTiles.length > 0) {
      const imRoad = new THREE.InstancedMesh(
        unitStoneTileGeo,
        stonePathInstancedMat,
        instancedTiles.length
      );
      for (let i = 0; i < instancedTiles.length; i++) {
        const t = instancedTiles[i];
        dummyObj.position.set(t.cx, ROAD_TOP_Y, t.cz);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.set(t.size, 1, t.size);
        dummyObj.updateMatrix();
        imRoad.setMatrixAt(i, dummyObj.matrix);
        tileColor.setRGB(t.shade, t.shade, t.shade);
        imRoad.setColorAt(i, tileColor);
      }
      imRoad.instanceMatrix.needsUpdate = true;
      if (imRoad.instanceColor) imRoad.instanceColor.needsUpdate = true;
      imRoad.computeBoundingSphere();
      imRoad.matrixAutoUpdate = false;
      imRoad.updateMatrix();
      scene.add(imRoad);
      ownedMeshes.push(imRoad);
      registerVillageCull(imRoad, v.centerX, v.centerZ, v.wallRadius + 8);
    }

    // Chain directed boundary chords into clean closed loops around the union exterior
    const adj = new Map<string, ContourSegment[]>();
    for (const e of rawEdges) {
      const arr = adj.get(e.a.key);
      if (arr) arr.push(e);
      else adj.set(e.a.key, [e]);
    }
    const used = new Set<ContourSegment>();
    const loops: { x: number; z: number }[][] = [];
    for (const startEdge of rawEdges) {
      if (used.has(startEdge)) continue;
      const pts: { x: number; z: number }[] = [];
      let curr: ContourSegment | undefined = startEdge;
      while (curr && !used.has(curr)) {
        used.add(curr);
        pts.push({ x: curr.a.x, z: curr.a.z });
        const nextList = adj.get(curr.b.key);
        curr = nextList?.find((cand) => !used.has(cand));
      }
      if (pts.length >= 4) {
        loops.push(pts);
      }
    }

    for (const rawLoop of loops) {
      const loop: { x: number; z: number }[] = [];
      for (let i = 0; i < rawLoop.length; i++) {
        const p = rawLoop[i];
        const prev = loop[loop.length - 1];
        if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) >= 0.06) {
          loop.push(p);
        }
      }
      if (loop.length > 2) {
        const first = loop[0];
        const last = loop[loop.length - 1];
        if (Math.hypot(first.x - last.x, first.z - last.z) < 0.06) {
          loop.pop();
        }
      }
      if (loop.length < 4) continue;

      const smoothed = loop.map((p, i) => {
        const prev = loop[(i - 1 + loop.length) % loop.length];
        const next = loop[(i + 1) % loop.length];
        return {
          x: prev.x * 0.22 + p.x * 0.56 + next.x * 0.22,
          z: prev.z * 0.22 + p.z * 0.56 + next.z * 0.22,
        };
      });

      const nPts = smoothed.length;
      const normals: { x: number; z: number }[] = new Array(nPts);
      for (let i = 0; i < nPts; i++) {
        const pPrev = smoothed[(i - 1 + nPts) % nPts];
        const pCurr = smoothed[i];
        const pNext = smoothed[(i + 1) % nPts];

        const d1x = pCurr.x - pPrev.x;
        const d1z = pCurr.z - pPrev.z;
        const l1 = Math.hypot(d1x, d1z) || 1;
        const n1x = -d1z / l1;
        const n1z = d1x / l1;

        const d2x = pNext.x - pCurr.x;
        const d2z = pNext.z - pCurr.z;
        const l2 = Math.hypot(d2x, d2z) || 1;
        const n2x = -d2z / l2;
        const n2z = d2x / l2;

        let mx = n1x + n2x;
        let mz = n1z + n2z;
        const ml = Math.hypot(mx, mz);
        if (ml < 1e-4) {
          normals[i] = { x: n1x, z: n1z };
        } else {
          mx /= ml;
          mz /= ml;
          const miterScale = Math.min(1.45, 1 / Math.max(0.45, mx * n1x + mz * n1z));
          normals[i] = { x: mx * miterScale, z: mz * miterScale };
        }
      }

      for (let i = 0; i < nPts; i++) {
        const j = (i + 1) % nPts;
        const a = loop[i];
        const b = loop[j];
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const el = Math.hypot(ex, ez) || 1;
        const onx = -ez / el;
        const onz = ex / el;
        const aoX = a.x + normals[i].x * 0.08;
        const aoZ = a.z + normals[i].z * 0.08;
        const boX = b.x + normals[j].x * 0.08;
        const boZ = b.z + normals[j].z * 0.08;
        pushSlabTri(a.x, ROAD_TOP_Y, a.z, aoX, ROAD_SKIRT_Y, aoZ, boX, ROAD_SKIRT_Y, boZ, onx, 0.35, onz);
        pushSlabTri(a.x, ROAD_TOP_Y, a.z, boX, ROAD_SKIRT_Y, boZ, b.x, ROAD_TOP_Y, b.z, onx, 0.35, onz);
      }

      const isCurbOmittedEdge = (ax: number, az: number, bx: number, bz: number): boolean => {
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        for (let ti = 0; ti < thresholds.length; ti++) {
          const th = thresholds[ti];
          const dx = mx - th.cx;
          const dz = mz - th.cz;
          const lx = dx * th.cosY - dz * th.sinY;
          const lz = dx * th.sinY + dz * th.cosY;
          if (Math.abs(lx) <= th.halfW && Math.abs(lz) <= 0.24) {
            return true;
          }
        }
        const distCenter = Math.hypot(mx - v.centerX, mz - v.centerZ);
        if (distCenter >= v.wallRadius - 1.35) {
          return distanceToMountainTrail(mx, mz) < 4.8;
        }
        return false;
      };

      let arcS = 0;
      for (let i = 0; i < nPts; i++) {
        const j = (i + 1) % nPts;
        const a = smoothed[i];
        const b = smoothed[j];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        const nextArcS = arcS + segLen;

        if (isCurbOmittedEdge(a.x, a.z, b.x, b.z)) {
          arcS = nextArcS;
          continue;
        }

        const na = normals[i];
        const nb = normals[j];
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const el = segLen || 1;
        const outNx = -ez / el;
        const outNz = ex / el;

        const a0 = [a.x - na.x * 0.03, 0.032, a.z - na.z * 0.03];
        const a1 = [a.x - na.x * 0.01, 0.058, a.z - na.z * 0.01];
        const a2 = [a.x + na.x * 0.15, 0.054, a.z + na.z * 0.15];
        const a3 = [a.x + na.x * 0.18, -0.018, a.z + na.z * 0.18];

        const b0 = [b.x - nb.x * 0.03, 0.032, b.z - nb.z * 0.03];
        const b1 = [b.x - nb.x * 0.01, 0.058, b.z - nb.z * 0.01];
        const b2 = [b.x + nb.x * 0.15, 0.054, b.z + nb.z * 0.15];
        const b3 = [b.x + nb.x * 0.18, -0.018, b.z + nb.z * 0.18];

        const u0 = arcS * 0.55;
        const u1 = nextArcS * 0.55;

        const pushCurbQuad = (
          pA: number[],
          pB: number[],
          pC: number[],
          pD: number[],
          vMin: number,
          vMax: number,
          qnx: number,
          qny: number,
          qnz: number
        ) => {
          const base = cPos.length / 3;
          cPos.push(
            pA[0], pA[1], pA[2],
            pB[0], pB[1], pB[2],
            pC[0], pC[1], pC[2],
            pD[0], pD[1], pD[2]
          );
          cNorm.push(qnx, qny, qnz, qnx, qny, qnz, qnx, qny, qnz, qnx, qny, qnz);
          cUv.push(u0, vMin, u0, vMax, u1, vMax, u1, vMin);
          cIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        };

        pushCurbQuad(a1, a2, b2, b1, 0.25, 0.72, outNx * 0.08, 0.996, outNz * 0.08);
        pushCurbQuad(a2, a3, b3, b2, 0.0, 0.35, outNx, 0.12, outNz);
        pushCurbQuad(a0, a1, b1, b0, 0.0, 0.35, -outNx, 0.15, -outNz);

        const prevI = (i - 1 + nPts) % nPts;
        const prevA = smoothed[prevI];
        if (isCurbOmittedEdge(prevA.x, prevA.z, a.x, a.z)) {
          pushCurbQuad(a0, a3, a2, a1, 0.0, 0.35, -ex / el, 0.0, -ez / el);
        }
        const nextJ = (j + 1) % nPts;
        const nextB = smoothed[nextJ];
        if (isCurbOmittedEdge(b.x, b.z, nextB.x, nextB.z)) {
          pushCurbQuad(b0, b1, b2, b3, 0.0, 0.35, ex / el, 0.0, ez / el);
        }

        arcS = nextArcS;
      }
    }

    if (sPos.length > 0) {
      const borderGeo = new THREE.BufferGeometry();
      borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      borderGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
      borderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      borderGeo.setIndex(sIdx);
      borderGeo.computeBoundingSphere();
      ownedGeos.push(borderGeo);

      const borderMesh = new THREE.Mesh(borderGeo, stonePathMat);
      borderMesh.matrixAutoUpdate = false;
      borderMesh.updateMatrix();
      scene.add(borderMesh);
      ownedMeshes.push(borderMesh);
      registerVillageCull(borderMesh, v.centerX, v.centerZ, v.wallRadius + 8);
    }

    if (cPos.length > 0) {
      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
      curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
      curbGeo.setIndex(cIdx);
      curbGeo.computeBoundingSphere();
      ownedGeos.push(curbGeo);

      const curbMesh = new THREE.Mesh(curbGeo, ishigakiStoneMat);
      curbMesh.matrixAutoUpdate = false;
      curbMesh.updateMatrix();
      scene.add(curbMesh);
      ownedMeshes.push(curbMesh);
      registerVillageCull(curbMesh, v.centerX, v.centerZ, v.wallRadius + 8);
    }
  }

  // Merge all 10 km inter-village mountain trail legs (legs 0..3) into 1 zero-overlap draw call,
  // stepping cleanly below village stone aprons near gate mouths so dirt & stone never Z-fight.
  {
    const TRAIL_HALF_W = 1.95;
    const SKIRT_W = 0.32;
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    for (const leg of mountainTrailLegs) {
      if (leg.legIndex >= 4 || leg.waypoints.length < 2) continue;
      const rawPts: [number, number][] = [];
      for (let i = 0; i < leg.waypoints.length - 1; i++) {
        const [ax, az] = leg.waypoints[i];
        const [bx, bz] = leg.waypoints[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        const subSteps = Math.max(1, Math.min(24, Math.ceil(segLen / 10)));
        for (let s = 0; s < subSteps; s++) {
          const t = s / subSteps;
          rawPts.push([ax + (bx - ax) * t, az + (bz - az) * t]);
        }
      }
      rawPts.push(leg.waypoints[leg.waypoints.length - 1]);

      const baseVert = pos.length / 3;
      let arcDist = 0;
      const totalPts = rawPts.length;
      for (let i = 0; i < totalPts; i++) {
        const [px, pz] = rawPts[i];
        const prev = rawPts[Math.max(0, i - 1)];
        const next = rawPts[Math.min(totalPts - 1, i + 1)];
        if (i > 0) {
          arcDist += Math.hypot(px - prev[0], pz - prev[1]);
        }
        const tx = next[0] - prev[0];
        const tz = next[1] - prev[1];
        const tl = Math.hypot(tx, tz) || 1;
        const lx = tz / tl;
        const lz = -tx / tl;

        const baseY = terrainAnalyticHeight(px, pz);
        const edgeDist = Math.min(
          Math.hypot(px - leg.waypoints[0][0], pz - leg.waypoints[0][1]),
          Math.hypot(
            px - leg.waypoints[leg.waypoints.length - 1][0],
            pz - leg.waypoints[leg.waypoints.length - 1][1]
          )
        );
        // Keep dirt trail 28mm below stone slab (+0.008 < +0.036) under the stone gate apron (edgeDist < 1.15m)
        const gateRamp = Math.max(0, Math.min(1, (edgeDist - 1.15) / 1.8));
        const topLift = 0.008 + gateRamp * 0.037;
        const yTop = baseY + topLift;
        const ySkirtL =
          terrainAnalyticHeight(px + lx * (TRAIL_HALF_W + SKIRT_W), pz + lz * (TRAIL_HALF_W + SKIRT_W)) -
          0.045;
        const ySkirtR =
          terrainAnalyticHeight(px - lx * (TRAIL_HALF_W + SKIRT_W), pz - lz * (TRAIL_HALF_W + SKIRT_W)) -
          0.045;
        const vCoord = arcDist / 4.2;

        pos.push(
          px + lx * (TRAIL_HALF_W + SKIRT_W), ySkirtL, pz + lz * (TRAIL_HALF_W + SKIRT_W),
          px + lx * TRAIL_HALF_W, yTop, pz + lz * TRAIL_HALF_W,
          px - lx * TRAIL_HALF_W, yTop, pz - lz * TRAIL_HALF_W,
          px - lx * (TRAIL_HALF_W + SKIRT_W), ySkirtR, pz - lz * (TRAIL_HALF_W + SKIRT_W)
        );
        norm.push(
          lx * 0.35, 0.94, lz * 0.35,
          0, 1, 0,
          0, 1, 0,
          -lx * 0.35, 0.94, -lz * 0.35
        );
        uv.push(0.0, vCoord, 0.14, vCoord, 0.86, vCoord, 1.0, vCoord);

        if (i > 0) {
          const b = baseVert + (i - 1) * 4;
          const c = baseVert + i * 4;
          idx.push(b + 0, b + 1, c + 1, b + 0, c + 1, c + 0);
          idx.push(b + 1, b + 2, c + 2, b + 1, c + 2, c + 1);
          idx.push(b + 2, b + 3, c + 3, b + 2, c + 3, c + 2);
        }
      }
    }

    if (pos.length > 0) {
      const mergedTrailGeo = new THREE.BufferGeometry();
      mergedTrailGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mergedTrailGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      mergedTrailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      mergedTrailGeo.setIndex(idx);
      mergedTrailGeo.computeBoundingSphere();
      ownedGeos.push(mergedTrailGeo);

      const trailMesh = new THREE.Mesh(mergedTrailGeo, mountainTrailMat);
      trailMesh.matrixAutoUpdate = false;
      trailMesh.updateMatrix();
      scene.add(trailMesh);
      ownedMeshes.push(trailMesh);
    }
  }

  const syncStoneInstancedMaterial = () => {
    if (stonePathInstancedMat.map !== stonePathMat.map) {
      stonePathInstancedMat.map = stonePathMat.map;
      stonePathInstancedMat.needsUpdate = true;
    }
    stonePathInstancedMat.color.copy(stonePathMat.color);
    stonePathInstancedMat.shininess = stonePathMat.shininess;
    stonePathInstancedMat.specular.copy(stonePathMat.specular);
  };

  return {
    stonePathInstancedMat,
    syncStoneInstancedMaterial,
    dispose: () => {
      for (let i = 0; i < ownedMeshes.length; i++) {
        const m = ownedMeshes[i];
        m.parent?.remove(m);
        if (m instanceof THREE.InstancedMesh) {
          m.dispose();
        }
      }
      for (let i = 0; i < ownedGeos.length; i++) {
        ownedGeos[i].dispose();
      }
      stonePathInstancedMat.dispose();
    },
  };
}

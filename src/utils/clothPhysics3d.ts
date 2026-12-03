import * as THREE from 'three';

/**
 * Real-Time Soft-Body Cloth Mesh & Full Anatomical Body-Collision Solver (Zero-GC Hot Loop)
 * -----------------------------------------------------------------------------------------
 * Replaces rigid multi-panel ("repartição") skirts/haoris/capes/flaps with single
 * continuous, seamless, subdivided BufferGeometry garments whose vertices deform
 * organically via:
 *   1. Verlet/spring-damper velocity + true world-to-local movement inertia & gravity
 *   2. Multi-frequency traveling wind/air flutter waves & breathing-aura updrafts
 *   3. Structural + diagonal shear + soft bend XPBD-style distance constraints
 *   4. Full anatomical Character Body Colliders:
 *      - Multi-station profiled Torso ellipsoid (collar -> chest -> ribcage -> waist -> obi)
 *      - Articulated Pelvis/Hips & Obi Belt ellipsoids (transformed accurately when spine bends)
 *      - Tapered Left & Right Thigh + Knee + Full Shin capsules (with Corps Hakama puff support)
 *      - Articulated Left & Right Upper-Arm + Bent Forearm capsules
 *      - Sleeve-vs-Torso & Sleeve-vs-Bent-Forearm collision so wide sleeves never clip chest/arms
 *      - Edge-midpoint anti-poke-through pass preventing triangle chords from slicing through knees/limbs
 *   5. Live per-frame vertex normal recomputation (with closed-loop seam blending)
 */

export type DeformableClothKind =
  | 'haori'
  | 'skirt'
  | 'sleeve'
  | 'cape'
  | 'ribbon'
  | 'oni_haori'
  | 'oni_waist'
  | 'oni_sleeve';

export interface TorsoColliderStation {
  y: number;
  rx: number;
  rz: number;
  zOff?: number;
}

export interface PelvisColliderSpec {
  centerY: number;
  rx: number;
  ry: number;
  rz: number;
  obiCenterY?: number;
  obiRx?: number;
  obiRy?: number;
  obiRz?: number;
}

export interface ClothSpec {
  kind: DeformableClothKind;
  cols: number;
  rows: number;
  wrapClosed: boolean;
  /** Pin weight [0..1] per vertex (1 = rigidly stitched to collar/waist, 0 = free hem) */
  pins: Float32Array;
  /** Shape-memory spring strength per vertex */
  restPull: Float32Array;
  /** Wind & velocity sensitivity per vertex */
  windWeight: Float32Array;
  /** Base positions [x, y, z, ...] in local cloth group space */
  restPositions: Float32Array;
  /** UV coordinates [u, v, ...] */
  uvs: Float32Array;
  /** Triangle indices partitioned into primary & optional trim group */
  primaryIndices: number[];
  trimIndices?: number[];
  /** Structural / shear / bend tuning */
  constraintIterations?: number;
  structuralCompliance?: number;
  shearCompliance?: number;
  bendCompliance?: number;
  damping?: number;
  phaseOffset?: number;
  /** Vertical mesh offset in parent pivot space (e.g. obi_ribbon at y = +0.04) */
  meshOffsetY?: number;
  /** Multi-station anatomical torso ellipsoid profile (sorted bottom->top or top->bottom) */
  torsoProfile?: ReadonlyArray<TorsoColliderStation>;
  /** Fallback simple inner body clearance scales (for torso/pelvis ellipsoid) */
  torsoMinRx?: number;
  torsoMinRz?: number;
  torsoTopY?: number;
  torsoBotY?: number;
  /** Articulated Pelvis / Glutes / Obi ellipsoid collider in pelvisPivot space */
  pelvisCollider?: PelvisColliderSpec;
  /** Leg collision enable flag (for lower garments in spine/pelvis space) */
  collideLegs?: boolean;
  legStartY?: number; // y threshold below which legs are collided (in cloth local space)
  legRadius?: number;
  /** Arm/Forearm collision for torso garments (haori, cape, oni_haori) */
  collideArms?: boolean;
  armStartY?: number; // y threshold below which upper arms are collided (forearms always collide)
  armUpperRadius?: number;
  armForearmRadius?: number;
  /** Inner arm & bent forearm collision radii (for sleeves in shoulder space) */
  armRadius?: number;
  forearmRadius?: number;
  armLength?: number;
  /** Enables transforming sleeve vertices into spine space to collide with the character torso */
  collideTorsoFromArm?: boolean;
  armSide?: -1 | 1;
}

export interface ClothUpdateContext {
  dt: number;
  elapsed: number;
  /** World-space linear velocity of character root (m/s) */
  worldVelX: number;
  worldVelY: number;
  worldVelZ: number;
  /** Character root yaw & angular yaw speed (rad/s) */
  rootYaw: number;
  angularVelY: number;
  /** Normalized speed / sprint / action impulses */
  forwardSpeed: number;
  verticalVel: number;
  slashImpulse: number;
  slashSideSign: number;
  rollBurst: number;
  auraUpdraft: number; // > 0 when holding Breathing or casting breathing skills
  /** Spine & Pelvis Euler angles to transform gravity, pelvis & limbs accurately into cloth local space */
  pelvisRotX: number;
  pelvisRotY: number;
  pelvisRotZ: number;
  spineRotX: number;
  spineRotY: number;
  spineRotZ: number;
  /** Leg joint rotations in pelvis space */
  leftHipX: number;
  leftHipZ: number;
  leftKneeX: number;
  rightHipX: number;
  rightHipZ: number;
  rightKneeX: number;
  /** Optional arm joint rotations in spine space (for torso cloth-vs-arm & sleeve-vs-forearm collisions) */
  leftShoulderX?: number;
  leftShoulderY?: number;
  leftShoulderZ?: number;
  leftElbowX?: number;
  rightShoulderX?: number;
  rightShoulderY?: number;
  rightShoulderZ?: number;
  rightElbowX?: number;
  /** Optional limb/parent orientation relative to pelvis/spine (e.g., for arm sleeves) */
  parentRotX?: number;
  parentRotY?: number;
  parentRotZ?: number;
  parentElbowX?: number;
  parentAngVelX?: number;
  parentAngVelZ?: number;
  /** Anatomical bone offsets (Slayer vs Oni dimensions) */
  pelvisToSpineOffsetY?: number;
  hipOffsetX?: number;
  hipOffsetY?: number;
  thighLength?: number;
  shinCollideLen?: number;
  shoulderOffsetX?: number;
  shoulderOffsetY?: number;
  upperArmLength?: number;
  forearmLength?: number;
  /** Extra radial clearance on thighs when puffed Corps Tattsuke-Hakama trousers are active */
  legRadiusBoost?: number;
}

// ============================================================================
// Exact Anatomical Body Profiles (matched to models3d.ts torsoLathe / pelvisLathe / obiBelt)
// Includes cloth thickness + mesh chord-sagitta clearance (+2.0..2.8 cm) so ZERO skin/fabric clips!
// ============================================================================

/** Slayer inner body torso profile (spinePivot space) — for Kimono Skirt, Cape & Sleeves */
const SLAYER_TORSO_PROFILE: ReadonlyArray<TorsoColliderStation> = [
  { y: -0.04, rx: 0.236, rz: 0.184, zOff: -0.002 }, // Lower obi / hip transition
  { y: 0.03, rx: 0.242, rz: 0.190, zOff: -0.002 },  // Obi belt & front obijime braid
  { y: 0.16, rx: 0.194, rz: 0.140, zOff: -0.002 },  // Sculpted waist
  { y: 0.34, rx: 0.214, rz: 0.148, zOff: 0.0 },     // Lower ribcage
  { y: 0.49, rx: 0.250, rz: 0.172, zOff: 0.002 },   // Chest / pectorals + lapels
  { y: 0.60, rx: 0.258, rz: 0.174, zOff: 0.0 },     // Broad deltoid / clavicle line
  { y: 0.68, rx: 0.164, rz: 0.124, zOff: 0.0 },     // Trapezius / collar base
];

/** Outer Haori torso profile (rides cleanly outside Kimono + Obi + Chest lapels + Back Metsu) */
const SLAYER_HAORI_TORSO_PROFILE: ReadonlyArray<TorsoColliderStation> = [
  { y: -0.05, rx: 0.252, rz: 0.198, zOff: -0.004 }, // Clears kimono skirt waist & obi
  { y: 0.03, rx: 0.256, rz: 0.202, zOff: -0.004 },  // Clears obi belt, obijime & back knot
  { y: 0.17, rx: 0.210, rz: 0.154, zOff: -0.004 },  // Waist clearance
  { y: 0.34, rx: 0.228, rz: 0.162, zOff: -0.002 },  // Ribcage clearance
  { y: 0.49, rx: 0.258, rz: 0.180, zOff: 0.0 },     // Chest / pockets / kimono lapels
  { y: 0.60, rx: 0.264, rz: 0.180, zOff: -0.002 },  // Shoulder/clavicle line
  { y: 0.68, rx: 0.168, rz: 0.128, zOff: 0.0 },     // Collar line
];

/** Slayer sleeve-vs-torso profile (slightly snugger near shoulder armhole so arm pivots naturally) */
const SLAYER_SLEEVE_TORSO_PROFILE: ReadonlyArray<TorsoColliderStation> = [
  { y: -0.06, rx: 0.244, rz: 0.190, zOff: -0.002 }, // Hip / pelvis top
  { y: 0.03, rx: 0.246, rz: 0.194, zOff: -0.002 },  // Obi belt
  { y: 0.17, rx: 0.198, rz: 0.144, zOff: 0.0 },     // Waist
  { y: 0.34, rx: 0.214, rz: 0.150, zOff: 0.0 },     // Ribcage
  { y: 0.48, rx: 0.236, rz: 0.168, zOff: 0.0 },     // Side chest below armpit
  { y: 0.56, rx: 0.210, rz: 0.158, zOff: 0.0 },     // Taper inward at armpit socket
];

/** Slayer Pelvis + Obi articulated collider (pelvisPivot space) */
const SLAYER_PELVIS_COLLIDER: PelvisColliderSpec = {
  centerY: -0.085,
  rx: 0.248,
  ry: 0.178,
  rz: 0.192,
  obiCenterY: 0.068,
  obiRx: 0.244,
  obiRy: 0.095,
  obiRz: 0.194,
};

/** Slayer Outer Haori Pelvis + Obi collider (adds +1.4cm outer garment layer clearance) */
const SLAYER_HAORI_PELVIS_COLLIDER: PelvisColliderSpec = {
  centerY: -0.09,
  rx: 0.268,
  ry: 0.190,
  rz: 0.208,
  obiCenterY: 0.068,
  obiRx: 0.258,
  obiRy: 0.102,
  obiRz: 0.206,
};

/** Oni Torso Profile (matched to oniTorsoLathe scaled 1.18 x 1.0 x 0.78 + pecs/lats/obi) */
const ONI_TORSO_PROFILE: ReadonlyArray<TorsoColliderStation> = [
  { y: -0.04, rx: 0.278, rz: 0.212, zOff: 0.0 },
  { y: 0.05, rx: 0.284, rz: 0.216, zOff: 0.0 },
  { y: 0.22, rx: 0.232, rz: 0.176, zOff: 0.0 },
  { y: 0.42, rx: 0.305, rz: 0.218, zOff: 0.0 },
  { y: 0.58, rx: 0.368, rz: 0.254, zOff: 0.0 },
  { y: 0.72, rx: 0.388, rz: 0.264, zOff: 0.0 },
  { y: 0.80, rx: 0.228, rz: 0.168, zOff: 0.0 },
];

const ONI_SLEEVE_TORSO_PROFILE: ReadonlyArray<TorsoColliderStation> = [
  { y: -0.04, rx: 0.276, rz: 0.212, zOff: 0.0 },
  { y: 0.05, rx: 0.282, rz: 0.216, zOff: 0.0 },
  { y: 0.22, rx: 0.232, rz: 0.176, zOff: 0.0 },
  { y: 0.42, rx: 0.300, rz: 0.216, zOff: 0.0 },
  { y: 0.56, rx: 0.340, rz: 0.240, zOff: 0.0 },
  { y: 0.65, rx: 0.295, rz: 0.220, zOff: 0.0 },
];

const ONI_PELVIS_COLLIDER: PelvisColliderSpec = {
  centerY: -0.08,
  rx: 0.282,
  ry: 0.185,
  rz: 0.214,
  obiCenterY: 0.075,
  obiRx: 0.282,
  obiRy: 0.100,
  obiRz: 0.216,
};

export class DeformableClothSim {
  public readonly mesh: THREE.Mesh;
  public readonly geometry: THREE.BufferGeometry;
  public readonly kind: DeformableClothKind;
  public readonly cols: number;
  public readonly rows: number;
  public readonly count: number;
  public readonly wrapClosed: boolean;

  private readonly restPos: Float32Array;
  private readonly prevPos: Float32Array;
  private readonly vel: Float32Array;
  private readonly pin: Float32Array;
  private readonly restPull: Float32Array;
  private readonly windWeight: Float32Array;

  // Constraint pairs: [a, b, restLen, stiffness]
  private readonly cA: Uint16Array;
  private readonly cB: Uint16Array;
  private readonly cRestLen: Float32Array;
  private readonly cStiff: Float32Array;
  private readonly constraintCount: number;

  private readonly constraintIterations: number;
  private readonly damping: number;
  private readonly phaseOffset: number;
  private readonly meshOffsetY: number;

  private readonly torsoProfile: ReadonlyArray<TorsoColliderStation> | null;
  private readonly torsoMinRx: number;
  private readonly torsoMinRz: number;
  private readonly torsoTopY: number;
  private readonly torsoBotY: number;
  private readonly pelvisCollider: PelvisColliderSpec | null;
  private readonly collideLegs: boolean;
  private readonly legStartY: number;
  private readonly legRadius: number;
  private readonly collideArms: boolean;
  private readonly armStartY: number;
  private readonly armUpperRadius: number;
  private readonly armForearmRadius: number;
  private readonly armRadius: number;
  private readonly forearmRadius: number;
  private readonly armLength: number;
  private readonly collideTorsoFromArm: boolean;
  private readonly armSide: -1 | 1;

  // Per-frame cached runtime collider parameters (zero GC)
  private frameSpineOffY = 0.06;
  private frameLegR = 0.165;
  private frameArmUpperLen = 0.28;
  private frameShoulderOffX = 0.255;
  private frameShoulderOffY = 0.585;
  private frameHasArms = false;
  private frameHasPelvisSpineXform = false;

  // Dynamic runtime gust burst (e.g. from CharacterPreview3D "Vento" or combat shockwaves)
  public gustX = 0;
  public gustY = 0;
  public gustZ = 0;
  public gustTimer = 0;

  private isInitialized = false;

  constructor(
    spec: ClothSpec,
    materials: THREE.Material | THREE.Material[],
    name: string
  ) {
    this.kind = spec.kind;
    this.cols = spec.cols;
    this.rows = spec.rows;
    this.count = spec.cols * spec.rows;
    this.wrapClosed = spec.wrapClosed;

    this.restPos = spec.restPositions;
    this.prevPos = new Float32Array(spec.restPositions);
    this.vel = new Float32Array(this.count * 3);
    this.pin = spec.pins;
    this.restPull = spec.restPull;
    this.windWeight = spec.windWeight;

    this.constraintIterations = spec.constraintIterations ?? 3;
    this.damping = spec.damping ?? 5.6;
    this.phaseOffset = spec.phaseOffset ?? 0;
    this.meshOffsetY = spec.meshOffsetY ?? 0;

    this.torsoProfile = spec.torsoProfile ?? null;
    this.torsoMinRx = spec.torsoMinRx ?? 0;
    this.torsoMinRz = spec.torsoMinRz ?? 0;
    this.torsoTopY = spec.torsoTopY ?? 0.68;
    this.torsoBotY = spec.torsoBotY ?? -0.05;
    this.pelvisCollider = spec.pelvisCollider ?? null;
    this.collideLegs = Boolean(spec.collideLegs);
    this.legStartY = spec.legStartY ?? 0.14;
    this.legRadius = spec.legRadius ?? 0.172;
    this.collideArms = Boolean(spec.collideArms);
    this.armStartY = spec.armStartY ?? 0.49;
    this.armUpperRadius = spec.armUpperRadius ?? 0.096;
    this.armForearmRadius = spec.armForearmRadius ?? 0.086;
    this.armRadius = spec.armRadius ?? 0;
    this.forearmRadius = spec.forearmRadius ?? (spec.armRadius ? spec.armRadius * 0.92 : 0);
    this.armLength = spec.armLength ?? 0.35;
    this.collideTorsoFromArm = Boolean(spec.collideTorsoFromArm);
    this.armSide = spec.armSide ?? 1;

    const geo = new THREE.BufferGeometry();
    const posArray = new Float32Array(spec.restPositions);
    const posAttr = new THREE.BufferAttribute(posArray, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(spec.uvs, 2));

    if (spec.trimIndices && spec.trimIndices.length > 0) {
      const merged = new Array<number>(
        spec.primaryIndices.length + spec.trimIndices.length
      );
      let idx = 0;
      for (let i = 0; i < spec.primaryIndices.length; i++) merged[idx++] = spec.primaryIndices[i];
      for (let i = 0; i < spec.trimIndices.length; i++) merged[idx++] = spec.trimIndices[i];
      geo.setIndex(merged);
      geo.clearGroups();
      geo.addGroup(0, spec.primaryIndices.length, 0);
      geo.addGroup(spec.primaryIndices.length, spec.trimIndices.length, 1);
    } else {
      geo.setIndex(spec.primaryIndices);
    }

    geo.computeVertexNormals();
    if (this.wrapClosed) {
      blendClosedSeamNormals(geo, this.cols, this.rows);
    }
    // Pre-expand bounding sphere generously so animated cloth never frustum-culls prematurely
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.5);

    this.geometry = geo;
    this.mesh = new THREE.Mesh(geo, materials);
    this.mesh.name = name;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;

    // Build structural + shear + soft bend constraint graph once
    const tmpA: number[] = [];
    const tmpB: number[] = [];
    const tmpLen: number[] = [];
    const tmpStiff: number[] = [];

    const sStruct = spec.structuralCompliance ?? 0.88;
    const sShear = spec.shearCompliance ?? 0.56;
    const sBend = spec.bendCompliance ?? 0.24;

    const addConstraint = (ia: number, ib: number, stiffness: number) => {
      if (this.pin[ia] >= 0.995 && this.pin[ib] >= 0.995) return;
      const ax = this.restPos[ia * 3];
      const ay = this.restPos[ia * 3 + 1];
      const az = this.restPos[ia * 3 + 2];
      const bx = this.restPos[ib * 3];
      const by = this.restPos[ib * 3 + 1];
      const bz = this.restPos[ib * 3 + 2];
      const len = Math.hypot(bx - ax, by - ay, bz - az);
      if (len < 1e-4) return;
      tmpA.push(ia);
      tmpB.push(ib);
      tmpLen.push(len);
      tmpStiff.push(stiffness);
    };

    const cols = this.cols;
    const rows = this.rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        // Horizontal structural edge
        if (c + 1 < cols) {
          addConstraint(i, r * cols + (c + 1), sStruct);
        }
        // Vertical warp structural edge
        if (r + 1 < rows) {
          addConstraint(i, (r + 1) * cols + c, Math.min(0.96, sStruct + 0.06));
        }
        // Diagonal shear edges
        if (c + 1 < cols && r + 1 < rows) {
          addConstraint(i, (r + 1) * cols + (c + 1), sShear);
          addConstraint(r * cols + (c + 1), (r + 1) * cols + c, sShear);
        }
        // 2-hop bending resistance along warp & weft
        if (r + 2 < rows) {
          addConstraint(i, (r + 2) * cols + c, sBend);
        }
        if (c + 2 < cols) {
          addConstraint(i, r * cols + (c + 2), sBend * 0.85);
        }
      }
    }

    this.constraintCount = tmpA.length;
    this.cA = new Uint16Array(tmpA);
    this.cB = new Uint16Array(tmpB);
    this.cRestLen = new Float32Array(tmpLen);
    this.cStiff = new Float32Array(tmpStiff);
  }

  public triggerGust(gx: number, gy: number, gz: number, duration = 1.2) {
    this.gustX = gx;
    this.gustY = gy;
    this.gustZ = gz;
    this.gustTimer = Math.max(this.gustTimer, duration);
  }

  public getVertexPosition(row: number, col: number, out: THREE.Vector3): THREE.Vector3 {
    const r = Math.max(0, Math.min(this.rows - 1, row));
    const c = Math.max(0, Math.min(this.cols - 1, col));
    const i3 = (r * this.cols + c) * 3;
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    return out.set(arr[i3], arr[i3 + 1], arr[i3 + 2]);
  }

  public resetToRestPose() {
    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    arr.set(this.restPos);
    this.prevPos.set(this.restPos);
    this.vel.fill(0);
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    if (this.wrapClosed) {
      blendClosedSeamNormals(this.geometry, this.cols, this.rows);
    }
    this.isInitialized = false;
  }

  public update(ctx: ClothUpdateContext) {
    if (!this.mesh.visible) return;
    const rawDt = ctx.dt;
    if (rawDt <= 0) return;
    const dt = Math.min(rawDt, 0.042);

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;

    if (!this.isInitialized) {
      pos.set(this.restPos);
      this.prevPos.set(this.restPos);
      this.vel.fill(0);
      this.isInitialized = true;
    }

    // 1. Compute character/spine/arm local inverse orientation so world gravity, world wind,
    //    and world movement velocity act accurately in local garment space!
    _tmpEuler.set(ctx.pelvisRotX, ctx.pelvisRotY + ctx.rootYaw, ctx.pelvisRotZ, 'YXZ');
    _tmpPelvisWorldQuat.setFromEuler(_tmpEuler);

    _tmpEuler.set(ctx.spineRotX, ctx.spineRotY, ctx.spineRotZ, 'XYZ');
    _tmpSpineLocalQuat.setFromEuler(_tmpEuler);
    _tmpInvSpineQuat.copy(_tmpSpineLocalQuat).invert();

    _tmpFrameWorldQuat.copy(_tmpPelvisWorldQuat).multiply(_tmpSpineLocalQuat);

    const hasParentRot =
      ctx.parentRotX !== undefined ||
      ctx.parentRotY !== undefined ||
      ctx.parentRotZ !== undefined;

    if (hasParentRot) {
      _tmpEuler.set(
        ctx.parentRotX || 0,
        ctx.parentRotY || 0,
        ctx.parentRotZ || 0,
        'XYZ'
      );
      _tmpParentLocalQuat.setFromEuler(_tmpEuler);
      _tmpInvParentLocalQuat.copy(_tmpParentLocalQuat).invert();
      _tmpFrameWorldQuat.multiply(_tmpParentLocalQuat);
    } else {
      _tmpParentLocalQuat.identity();
      _tmpInvParentLocalQuat.identity();
    }

    _tmpInvFrameQuat.copy(_tmpFrameWorldQuat).invert();

    // Transform world gravity (0, -1, 0) into cloth local space
    _tmpLocalGravity.set(0, -1, 0).applyQuaternion(_tmpInvFrameQuat);
    // Transform opposite of world linear velocity (air drag against character motion) into local space
    _tmpLocalDrag
      .set(-ctx.worldVelX, -ctx.worldVelY, -ctx.worldVelZ)
      .applyQuaternion(_tmpInvFrameQuat);

    // Transform gentle shifting global ambient wind vector into local cloth space
    const windAngle = ctx.elapsed * 0.28;
    const ambientWindMag = 1.65 + Math.sin(ctx.elapsed * 1.15) * 0.75;
    _tmpLocalAmbientWind
      .set(Math.cos(windAngle) * ambientWindMag, 0.15, Math.sin(windAngle) * ambientWindMag)
      .applyQuaternion(_tmpInvFrameQuat);

    // Decay transient gust burst
    let gx = 0;
    let gy = 0;
    let gz = 0;
    if (this.gustTimer > 0) {
      const gFade = Math.min(1, this.gustTimer);
      gx = this.gustX * gFade;
      gy = this.gustY * gFade;
      gz = this.gustZ * gFade;
      this.gustTimer = Math.max(0, this.gustTimer - dt);
    }

    // 2. Precompute ALL Articulated Character Body Colliders in Cloth Local Space (Zero-GC!)
    const spineOffY = ctx.pelvisToSpineOffsetY ?? 0.06;
    this.frameSpineOffY = spineOffY;
    this.frameHasPelvisSpineXform =
      spineOffY !== 0 ||
      Math.abs(ctx.spineRotX) > 1e-4 ||
      Math.abs(ctx.spineRotY) > 1e-4 ||
      Math.abs(ctx.spineRotZ) > 1e-4;
    this.frameLegR = this.legRadius + (ctx.legRadiusBoost ?? 0);

    if (this.collideLegs) {
      const hipOffX = ctx.hipOffsetX ?? 0.125;
      const hipOffY = ctx.hipOffsetY ?? -0.06;
      const thighLen = ctx.thighLength ?? 0.38;
      const shinLen = ctx.shinCollideLen ?? 0.37;

      // Left leg (Hip -> Knee -> Ankle in cloth local space, accounting for meshOffsetY)
      computeLegCapsuleInSpineSpace(
        -hipOffX,
        hipOffY,
        spineOffY,
        this.meshOffsetY,
        thighLen,
        shinLen,
        ctx.leftHipX,
        ctx.leftHipZ,
        ctx.leftKneeX,
        _tmpInvSpineQuat,
        _legL_Hip,
        _legL_Knee,
        _legL_Shin
      );
      // Right leg
      computeLegCapsuleInSpineSpace(
        hipOffX,
        hipOffY,
        spineOffY,
        this.meshOffsetY,
        thighLen,
        shinLen,
        ctx.rightHipX,
        ctx.rightHipZ,
        ctx.rightKneeX,
        _tmpInvSpineQuat,
        _legR_Hip,
        _legR_Knee,
        _legR_Shin
      );
    }

    // Precompute Left & Right Articulated Arm Capsules in spinePivot space (for haori / cape / oni_haori)
    const isOniKind =
      this.kind === 'oni_haori' || this.kind === 'oni_waist' || this.kind === 'oni_sleeve';
    const shOffX = ctx.shoulderOffsetX ?? (isOniKind ? 0.345 : 0.255);
    const shOffY = ctx.shoulderOffsetY ?? (isOniKind ? 0.68 : 0.585);
    const upperArmLen = ctx.upperArmLength ?? (isOniKind ? 0.32 : 0.28);
    const forearmLen = ctx.forearmLength ?? (isOniKind ? 0.30 : 0.27);
    this.frameShoulderOffX = shOffX;
    this.frameShoulderOffY = shOffY;
    this.frameArmUpperLen = upperArmLen;

    this.frameHasArms =
      this.collideArms &&
      (ctx.leftShoulderX !== undefined || ctx.rightShoulderX !== undefined);
    if (this.frameHasArms) {
      computeArmCapsuleInSpineSpace(
        -shOffX,
        shOffY,
        upperArmLen,
        forearmLen,
        ctx.leftShoulderX ?? 0,
        ctx.leftShoulderY ?? 0,
        ctx.leftShoulderZ ?? 0,
        ctx.leftElbowX ?? 0,
        _armL_Sh,
        _armL_Elb,
        _armL_Wri
      );
      computeArmCapsuleInSpineSpace(
        shOffX,
        shOffY,
        upperArmLen,
        forearmLen,
        ctx.rightShoulderX ?? 0,
        ctx.rightShoulderY ?? 0,
        ctx.rightShoulderZ ?? 0,
        ctx.rightElbowX ?? 0,
        _armR_Sh,
        _armR_Elb,
        _armR_Wri
      );
    }

    // Precompute Upper-Arm + Bent Forearm Capsules in shoulderPivot space (for wide sleeves)
    if (this.armRadius > 0) {
      const elbX = ctx.parentElbowX ?? 0;
      _sleeveSh.set(0, 0.01, 0);
      _sleeveElb.set(0, -upperArmLen, 0);
      _sleeveWri.set(
        0,
        -upperArmLen - forearmLen * Math.cos(elbX),
        -forearmLen * Math.sin(elbX)
      );
    }

    // 3. Force Integration + Aerodynamic Drag + Traveling Silk Flutter Waves
    const count = this.count;
    const cols = this.cols;
    const rows = this.rows;
    const dampFactor = Math.exp(-this.damping * dt);
    const speedMag = ctx.forwardSpeed + Math.abs(ctx.verticalVel) * 0.55;
    const speedFlutter = 1.0 + Math.min(3.4, speedMag * 0.42 + ctx.rollBurst * 2.2);
    const waveSpeed = 5.2 + Math.min(8.5, speedMag * 1.45);
    const elapsed = ctx.elapsed;
    const angVelY = ctx.angularVelY + ctx.slashImpulse * 0.45;
    const fallLift = Math.max(0, -ctx.verticalVel) * 0.62;
    const jumpDown = Math.max(0, ctx.verticalVel) * 0.32;
    const parentAx = ctx.parentAngVelX || 0;
    const parentAz = ctx.parentAngVelZ || 0;

    // Gravity deviation relative to vertical rest (0, -1, 0) so at upright rest gravity doesn't sag garments below rest length
    const gravTiltX = _tmpLocalGravity.x;
    const gravTiltY = _tmpLocalGravity.y + 1.0;
    const gravTiltZ = _tmpLocalGravity.z;

    const isSleeve = this.kind === 'sleeve' || this.kind === 'oni_sleeve';
    const isSkirt = this.kind === 'skirt' || this.kind === 'oni_waist';

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const rx = this.restPos[i3];
      const ry = this.restPos[i3 + 1];
      const rz = this.restPos[i3 + 2];

      const pinW = this.pin[i];
      if (pinW >= 0.995) {
        pos[i3] = rx;
        pos[i3 + 1] = ry;
        pos[i3 + 2] = rz;
        this.prevPos[i3] = rx;
        this.prevPos[i3 + 1] = ry;
        this.prevPos[i3 + 2] = rz;
        this.vel[i3] = 0;
        this.vel[i3 + 1] = 0;
        this.vel[i3 + 2] = 0;
        continue;
      }

      const row = (i / cols) | 0;
      const col = i - row * cols;
      const vNorm = row / Math.max(1, rows - 1);
      const uNorm = col / Math.max(1, cols - 1);
      const wSens = this.windWeight[i];

      // Multi-harmonic traveling silk ripples (propagate top -> bottom + wrap around horizontally)
      const waveArg1 = elapsed * waveSpeed - vNorm * 4.4 + uNorm * Math.PI * 2.0 + this.phaseOffset;
      const waveArg2 = elapsed * (waveSpeed * 1.62) - vNorm * 6.8 - uNorm * Math.PI * 3.0 + this.phaseOffset * 1.7;
      const auraCurl = ctx.auraUpdraft > 0.01 ? Math.sin(elapsed * 10.5 + uNorm * 9.0 - vNorm * 5.0) * ctx.auraUpdraft * 0.45 : 0;
      const flutterA = Math.sin(waveArg1) * 0.65 + Math.cos(waveArg2) * 0.35 + auraCurl;
      const flutterB = Math.cos(waveArg1 * 0.88 + 0.9) * 0.65 + Math.sin(waveArg2 * 0.92) * 0.35;

      // Radial outward vector from garment vertical axis
      const radLen = Math.hypot(rx, rz) || 0.001;
      const radX = rx / radLen;
      const radZ = rz / radLen;

      // Local aerodynamic velocity drag (clamped softly so hyper-dashes whip beautifully instead of exploding)
      const dragScale = isSkirt ? 0.056 : isSleeve ? 0.074 : 0.098;
      const dragX = THREE.MathUtils.clamp(_tmpLocalDrag.x * dragScale, -0.46, 0.46);
      const dragY = THREE.MathUtils.clamp(_tmpLocalDrag.y * dragScale * 0.56, -0.24, 0.38);
      const dragZ = THREE.MathUtils.clamp(_tmpLocalDrag.z * dragScale, -0.46, 0.46);

      // Rotational / centrifugal whip around spine Y axis + slash whip
      const swirlScale = isSkirt ? 0.017 : 0.038;
      const tangVelX = -rz * angVelY * swirlScale;
      const tangVelZ = rx * angVelY * swirlScale;
      const centripetalFlare =
        Math.min(0.19, (angVelY * angVelY * 0.002 + speedMag * 0.013 + ctx.rollBurst * 0.092 + ctx.auraUpdraft * 0.085 + fallLift * 0.13) * wSens);

      // Flutter displacement perpendicular & tangential to cloth sheet
      const waveAmp =
        (isSkirt ? 0.013 : isSleeve ? 0.020 : 0.030) * speedFlutter * wSens;

      // Apparent gravity sag when torso/arms tilt away from upright
      const gravMag = isSleeve ? 0.22 : isSkirt ? 0.08 : 0.135;
      const armWhipX = isSleeve ? -parentAz * 0.058 * wSens : 0;
      const armWhipZ = isSleeve ? parentAx * 0.068 * wSens : 0;

      // Target quasi-static aero pose anchored around rest shape
      let tx =
        rx +
        (dragX + _tmpLocalAmbientWind.x * 0.018 + tangVelX + gx * 0.042) * wSens +
        radX * (centripetalFlare + waveAmp * flutterA * 0.85) +
        (-radZ) * (waveAmp * flutterB * 0.55) +
        gravTiltX * gravMag * wSens +
        armWhipX;

      let ty =
        ry +
        (dragY + (fallLift * 0.095 - jumpDown * 0.05 + ctx.auraUpdraft * 0.06) + gy * 0.032) * wSens +
        Math.abs(centripetalFlare) * 0.30 +
        gravTiltY * gravMag * 0.65 * wSens;

      let tz =
        rz +
        (dragZ + _tmpLocalAmbientWind.z * 0.018 + tangVelZ + gz * 0.042) * wSens +
        radZ * (centripetalFlare + waveAmp * flutterA * 0.85) +
        radX * (waveAmp * flutterB * 0.55) +
        gravTiltZ * gravMag * wSens +
        armWhipZ;

      // Extra dramatic wind whip during slashes
      if (Math.abs(ctx.slashImpulse) > 0.05) {
        const sWhip = ctx.slashImpulse * (isSkirt ? 0.013 : 0.034) * wSens;
        tx += (-radZ * ctx.slashSideSign + radX * 0.45) * Math.abs(sWhip);
        tz += (radX * ctx.slashSideSign - 0.55) * Math.abs(sWhip);
      }

      // Second-order spring-damper integration per vertex
      const px = pos[i3];
      const py = pos[i3 + 1];
      const pz = pos[i3 + 2];

      const kSpring = this.restPull[i];
      let vx = this.vel[i3];
      let vy = this.vel[i3 + 1];
      let vz = this.vel[i3 + 2];

      vx = (vx + (tx - px) * kSpring * dt) * dampFactor;
      vy = (vy + (ty - py) * kSpring * dt) * dampFactor;
      vz = (vz + (tz - pz) * kSpring * dt) * dampFactor;

      let nx = px + vx * dt;
      let ny = py + vy * dt;
      let nz = pz + vz * dt;

      // Smooth blend for semi-pinned upper torso/waist collar vertices
      if (pinW > 0.001) {
        const freeW = 1 - pinW;
        nx = rx * pinW + nx * freeW;
        ny = ry * pinW + ny * freeW;
        nz = rz * pinW + nz * freeW;
      }

      this.prevPos[i3] = px;
      this.prevPos[i3 + 1] = py;
      this.prevPos[i3 + 2] = pz;
      pos[i3] = nx;
      pos[i3 + 1] = ny;
      pos[i3 + 2] = nz;
      this.vel[i3] = vx;
      this.vel[i3 + 1] = vy;
      this.vel[i3 + 2] = vz;
    }

    // 4. Iterative XPBD-style Distance Constraints + Full Anatomical Body Collisions
    for (let iter = 0; iter < this.constraintIterations; iter++) {
      // 4a. Structural, Shear & Bend constraints preserve true fabric tension & natural draping folds
      for (let ci = 0; ci < this.constraintCount; ci++) {
        const ia = this.cA[ci];
        const ib = this.cB[ci];
        const ia3 = ia * 3;
        const ib3 = ib * 3;

        const wa = 1 - this.pin[ia];
        const wb = 1 - this.pin[ib];
        const wSum = wa + wb;
        if (wSum <= 1e-4) continue;

        const dx = pos[ib3] - pos[ia3];
        const dy = pos[ib3 + 1] - pos[ia3 + 1];
        const dz = pos[ib3 + 2] - pos[ia3 + 2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 1e-5) continue;

        const diff = (dist - this.cRestLen[ci]) / dist;
        const corr = diff * this.cStiff[ci];
        const invWSum = 1 / wSum;
        const factorA = wa * invWSum * corr;
        const factorB = wb * invWSum * corr;

        pos[ia3] += dx * factorA;
        pos[ia3 + 1] += dy * factorA;
        pos[ia3 + 2] += dz * factorA;

        pos[ib3] -= dx * factorB;
        pos[ib3 + 1] -= dy * factorB;
        pos[ib3 + 2] -= dz * factorB;
      }

      // 4b. Seamless closed-loop weld (ensure col 0 and col cols-1 stay fused)
      if (this.wrapClosed) {
        this.weldClosedSeam(pos);
      }

      // 4c. Full Anatomical Body Collisions (Torso Profile, Pelvis/Obi, Thighs, Knees, Shins, Arms & Sleeves)
      this.resolveBodyCollisions(pos);
    }

    // 4d. Edge-Midpoint Anti-Poke-Through Pass: prevents flat triangle chords from slicing through knees/thighs/forearms
    this.resolveEdgeMidpointCollisions(pos);
    if (this.wrapClosed) {
      this.weldClosedSeam(pos);
    }
    // Final guaranteed vertex-outside-body projection
    this.resolveBodyCollisions(pos);

    // 5. Update velocity smoothly from final collision-resolved positions (prevents re-penetration jitter)
    const invDt = 1 / dt;
    for (let i = 0; i < count; i++) {
      if (this.pin[i] >= 0.995) continue;
      const i3 = i * 3;
      this.vel[i3] = THREE.MathUtils.clamp((pos[i3] - this.prevPos[i3]) * invDt * 0.55 + this.vel[i3] * 0.45, -6, 6);
      this.vel[i3 + 1] = THREE.MathUtils.clamp((pos[i3 + 1] - this.prevPos[i3 + 1]) * invDt * 0.55 + this.vel[i3 + 1] * 0.45, -6, 6);
      this.vel[i3 + 2] = THREE.MathUtils.clamp((pos[i3 + 2] - this.prevPos[i3 + 2]) * invDt * 0.55 + this.vel[i3 + 2] * 0.45, -6, 6);
    }

    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    if (this.wrapClosed) {
      blendClosedSeamNormals(this.geometry, this.cols, this.rows);
    }
  }

  private weldClosedSeam(pos: Float32Array) {
    const cols = this.cols;
    const rows = this.rows;
    for (let r = 0; r < rows; r++) {
      const i0 = r * cols * 3;
      const iLast = (r * cols + (cols - 1)) * 3;
      const mx = 0.5 * (pos[i0] + pos[iLast]);
      const my = 0.5 * (pos[i0 + 1] + pos[iLast + 1]);
      const mz = 0.5 * (pos[i0 + 2] + pos[iLast + 2]);
      pos[i0] = mx;
      pos[i0 + 1] = my;
      pos[i0 + 2] = mz;
      pos[iLast] = mx;
      pos[iLast + 1] = my;
      pos[iLast + 2] = mz;
    }
  }

  private resolveBodyCollisions(pos: Float32Array) {
    const count = this.count;
    const profile = this.torsoProfile;
    const hasSimpleTorso = !profile && this.torsoMinRx > 0 && this.torsoMinRz > 0;
    const pelvis = this.pelvisCollider;
    const hasArm = this.armRadius > 0;
    const collideTorsoFromArm = this.collideTorsoFromArm && profile !== null;
    const legR = this.frameLegR;
    const thighBotR = legR * 0.84;
    const shinTopR = legR * 0.78;
    const shinBotR = legR * 0.62;
    const spineOffY = this.frameSpineOffY;
    const meshOffY = this.meshOffsetY;
    const hasPelvisXform = this.frameHasPelvisSpineXform;
    const hasArms = this.frameHasArms;
    const shOffX = this.armSide * this.frameShoulderOffX;
    const shOffY = this.frameShoulderOffY;
    const isCape = this.kind === 'cape';

    for (let i = 0; i < count; i++) {
      if (this.pin[i] >= 0.995) continue;
      const i3 = i * 3;
      let px = pos[i3];
      let py = pos[i3 + 1];
      let pz = pos[i3 + 2];

      // A. Profiled Anatomical Torso Ellipsoid (for spine-space garments: Haori, Skirt, Cape, Oni Haori)
      if (profile && !collideTorsoFromArm) {
        const yCheck = py + meshOffY;
        const firstY = profile[0].y;
        const lastY = profile[profile.length - 1].y;
        if (yCheck >= firstY && yCheck <= lastY) {
          sampleTorsoProfile(profile, yCheck, _profSample);
          const dzLocal = pz - _profSample.zOff;
          const nx = px / _profSample.rx;
          const nz = dzLocal / _profSample.rz;
          const dSq = nx * nx + nz * nz;
          if (dSq < 1.0 && dSq > 1e-7) {
            const invD = 1.0 / Math.sqrt(dSq);
            px = nx * invD * _profSample.rx;
            pz = _profSample.zOff + nz * invD * _profSample.rz;
          }
        }
      } else if (hasSimpleTorso && py <= this.torsoTopY && py >= this.torsoBotY) {
        const tH = THREE.MathUtils.clamp(
          (py - this.torsoBotY) / Math.max(0.05, this.torsoTopY - this.torsoBotY),
          0,
          1
        );
        const rx = this.torsoMinRx * THREE.MathUtils.lerp(0.96, 1.0, tH);
        const rz = this.torsoMinRz * THREE.MathUtils.lerp(0.96, 1.0, tH);
        const nx = px / rx;
        const nz = pz / rz;
        const dSq = nx * nx + nz * nz;
        if (dSq < 1.0 && dSq > 1e-7) {
          const invD = 1.0 / Math.sqrt(dSq);
          px = nx * invD * rx;
          pz = nz * invD * rz;
        }
      }

      // B. Articulated Pelvis / Hips / Glutes + Obi Belt Ellipsoids (accurate even when spine bends 45°!)
      if (pelvis && py <= 0.24 && py >= -0.36) {
        if (hasPelvisXform) {
          _tmpPelvisPt.set(px, py + meshOffY, pz).applyQuaternion(_tmpSpineLocalQuat);
          _tmpPelvisPt.y += spineOffY;
        } else {
          _tmpPelvisPt.set(px, py + meshOffY, pz);
        }

        let movedPelvis = false;
        if (
          pushPointOutsideEllipsoidInPlace(
            _tmpPelvisPt,
            0,
            pelvis.centerY,
            0,
            pelvis.rx,
            pelvis.ry,
            pelvis.rz
          )
        ) {
          movedPelvis = true;
        }
        if (
          pelvis.obiRx &&
          pelvis.obiRy &&
          pelvis.obiRz &&
          pushPointOutsideEllipsoidInPlace(
            _tmpPelvisPt,
            0,
            pelvis.obiCenterY ?? 0.068,
            0,
            pelvis.obiRx,
            pelvis.obiRy,
            pelvis.obiRz
          )
        ) {
          movedPelvis = true;
        }

        if (movedPelvis) {
          if (hasPelvisXform) {
            _tmpPelvisPt.y -= spineOffY;
            _tmpPelvisPt.applyQuaternion(_tmpInvSpineQuat);
          }
          px = _tmpPelvisPt.x;
          py = _tmpPelvisPt.y - meshOffY;
          pz = _tmpPelvisPt.z;
        }
      }

      // C. Cape stays cleanly behind shoulder blades & back torso (never passes through chest/back)
      if (isCape && pz > -0.155 && py > 0.04 && py < 0.63) {
        if (Math.abs(px) < 0.235) {
          pz = -0.155;
        }
      }

      // D. Tapered Left & Right Leg Capsules (Thigh -> Knee -> Full Shin/Kyahan)
      if (this.collideLegs && py < this.legStartY) {
        let pTmp = pushPointOutsideTaperedCapsule(px, py, pz, _legL_Hip, _legL_Knee, legR, thighBotR);
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        pTmp = pushPointOutsideTaperedCapsule(px, py, pz, _legL_Knee, _legL_Shin, shinTopR, shinBotR);
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        pTmp = pushPointOutsideTaperedCapsule(px, py, pz, _legR_Hip, _legR_Knee, legR, thighBotR);
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        pTmp = pushPointOutsideTaperedCapsule(px, py, pz, _legR_Knee, _legR_Shin, shinTopR, shinBotR);
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;
      }

      // E. Articulated Left & Right Arm Capsules (Forearms everywhere + Upper Arms below shoulder seam)
      if (hasArms) {
        if (py < this.armStartY) {
          let pTmp = pushPointOutsideTaperedCapsule(
            px,
            py,
            pz,
            _armL_Sh,
            _armL_Elb,
            this.armUpperRadius,
            this.armUpperRadius * 0.9
          );
          px = pTmp.x;
          py = pTmp.y;
          pz = pTmp.z;

          pTmp = pushPointOutsideTaperedCapsule(
            px,
            py,
            pz,
            _armR_Sh,
            _armR_Elb,
            this.armUpperRadius,
            this.armUpperRadius * 0.9
          );
          px = pTmp.x;
          py = pTmp.y;
          pz = pTmp.z;
        }
        // Forearms always collide against Haori/Cape/Oni-Haori so sword swings & blocks never slice cloth!
        let pTmp = pushPointOutsideTaperedCapsule(
          px,
          py,
          pz,
          _armL_Elb,
          _armL_Wri,
          this.armForearmRadius,
          this.armForearmRadius * 0.85
        );
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        pTmp = pushPointOutsideTaperedCapsule(
          px,
          py,
          pz,
          _armR_Elb,
          _armR_Wri,
          this.armForearmRadius,
          this.armForearmRadius * 0.85
        );
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;
      }

      // F. Wide Sleeve Colliders: Upper-Arm Capsule + Bent Forearm Capsule + Torso/Ribcage Collision!
      if (hasArm) {
        // 1. Upper arm capsule (deltoid -> elbow)
        let pTmp = pushPointOutsideTaperedCapsule(
          px,
          py,
          pz,
          _sleeveSh,
          _sleeveElb,
          this.armRadius * 1.12,
          this.armRadius * 0.96
        );
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        // 2. Bent forearm capsule (elbow -> wrist using live elbow flexion!)
        pTmp = pushPointOutsideTaperedCapsule(
          px,
          py,
          pz,
          _sleeveElb,
          _sleeveWri,
          this.forearmRadius,
          this.forearmRadius * 0.86
        );
        px = pTmp.x;
        py = pTmp.y;
        pz = pTmp.z;

        // 3. Sleeve-vs-Torso collision (transform vertex into spinePivot space, push out of ribcage/waist/obi!)
        if (collideTorsoFromArm && profile) {
          _tmpSleeveSpinePt.set(px, py, pz).applyQuaternion(_tmpParentLocalQuat);
          _tmpSleeveSpinePt.x += shOffX;
          _tmpSleeveSpinePt.y += shOffY;

          const sy = _tmpSleeveSpinePt.y;
          if (sy >= profile[0].y && sy <= profile[profile.length - 1].y) {
            sampleTorsoProfile(profile, sy, _profSample);
            const dzLocal = _tmpSleeveSpinePt.z - _profSample.zOff;
            const nx = _tmpSleeveSpinePt.x / _profSample.rx;
            const nz = dzLocal / _profSample.rz;
            const dSq = nx * nx + nz * nz;
            if (dSq < 1.0 && dSq > 1e-7) {
              const invD = 1.0 / Math.sqrt(dSq);
              _tmpSleeveSpinePt.x = nx * invD * _profSample.rx;
              _tmpSleeveSpinePt.z = _profSample.zOff + nz * invD * _profSample.rz;

              _tmpSleeveSpinePt.x -= shOffX;
              _tmpSleeveSpinePt.y -= shOffY;
              _tmpSleeveSpinePt.applyQuaternion(_tmpInvParentLocalQuat);
              px = _tmpSleeveSpinePt.x;
              py = _tmpSleeveSpinePt.y;
              pz = _tmpSleeveSpinePt.z;
            }
          }
        }
      }

      pos[i3] = px;
      pos[i3 + 1] = py;
      pos[i3 + 2] = pz;
    }
  }

  /**
   * Edge-Midpoint Anti-Poke-Through Pass:
   * Checks horizontal & vertical cloth quad edge midpoints against active limb capsules
   * so flat triangle chords can NEVER slice through knees, thighs, or bent forearms!
   */
  private resolveEdgeMidpointCollisions(pos: Float32Array) {
    const checkLegs = this.collideLegs;
    const checkSleeveArm = this.armRadius > 0;
    const checkTorsoArms = this.frameHasArms;
    if (!checkLegs && !checkSleeveArm && !checkTorsoArms) return;

    const cols = this.cols;
    const rows = this.rows;
    const legR = this.frameLegR;
    const thighBotR = legR * 0.84;
    const shinTopR = legR * 0.78;
    const shinBotR = legR * 0.62;
    const legStartY = this.legStartY;

    const pushEdge = (ia: number, ib: number) => {
      const wa = 1 - this.pin[ia];
      const wb = 1 - this.pin[ib];
      const wSum = wa + wb;
      if (wSum <= 1e-4) return;

      const ia3 = ia * 3;
      const ib3 = ib * 3;
      const mx = 0.5 * (pos[ia3] + pos[ib3]);
      const my = 0.5 * (pos[ia3 + 1] + pos[ib3 + 1]);
      const mz = 0.5 * (pos[ia3 + 2] + pos[ib3 + 2]);

      let cx = mx;
      let cy = my;
      let cz = mz;

      if (checkLegs && my < legStartY) {
        let p = pushPointOutsideTaperedCapsule(cx, cy, cz, _legL_Hip, _legL_Knee, legR, thighBotR);
        cx = p.x; cy = p.y; cz = p.z;
        p = pushPointOutsideTaperedCapsule(cx, cy, cz, _legL_Knee, _legL_Shin, shinTopR, shinBotR);
        cx = p.x; cy = p.y; cz = p.z;
        p = pushPointOutsideTaperedCapsule(cx, cy, cz, _legR_Hip, _legR_Knee, legR, thighBotR);
        cx = p.x; cy = p.y; cz = p.z;
        p = pushPointOutsideTaperedCapsule(cx, cy, cz, _legR_Knee, _legR_Shin, shinTopR, shinBotR);
        cx = p.x; cy = p.y; cz = p.z;
      }

      if (checkTorsoArms) {
        let p = pushPointOutsideTaperedCapsule(
          cx,
          cy,
          cz,
          _armL_Elb,
          _armL_Wri,
          this.armForearmRadius,
          this.armForearmRadius * 0.85
        );
        cx = p.x; cy = p.y; cz = p.z;
        p = pushPointOutsideTaperedCapsule(
          cx,
          cy,
          cz,
          _armR_Elb,
          _armR_Wri,
          this.armForearmRadius,
          this.armForearmRadius * 0.85
        );
        cx = p.x; cy = p.y; cz = p.z;
      }

      if (checkSleeveArm) {
        let p = pushPointOutsideTaperedCapsule(
          cx,
          cy,
          cz,
          _sleeveElb,
          _sleeveWri,
          this.forearmRadius,
          this.forearmRadius * 0.86
        );
        cx = p.x; cy = p.y; cz = p.z;
      }

      const ddx = cx - mx;
      const ddy = cy - my;
      const ddz = cz - mz;
      if (ddx * ddx + ddy * ddy + ddz * ddz > 1e-8) {
        // Push both vertices outward proportionally to inverse pin weights so the entire chord clears the limb
        const scale = 1.06 / wSum;
        const fa = wa * scale * 2.0;
        const fb = wb * scale * 2.0;
        const capA = Math.min(1.15, fa);
        const capB = Math.min(1.15, fb);
        pos[ia3] += ddx * capA;
        pos[ia3 + 1] += ddy * capA;
        pos[ia3 + 2] += ddz * capA;
        pos[ib3] += ddx * capB;
        pos[ib3 + 1] += ddy * capB;
        pos[ib3 + 2] += ddz * capB;
      }
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c + 1 < cols) pushEdge(i, i + 1);
        if (r + 1 < rows) pushEdge(i, i + cols);
      }
    }
  }

  public dispose() {
    this.geometry.dispose();
  }
}

// ============================================================================
// Pre-allocated Zero-GC Scratch Math Objects & Fast Geometric Collision Helpers
// ============================================================================
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpPelvisWorldQuat = new THREE.Quaternion();
const _tmpSpineLocalQuat = new THREE.Quaternion();
const _tmpParentLocalQuat = new THREE.Quaternion();
const _tmpInvParentLocalQuat = new THREE.Quaternion();
const _tmpFrameWorldQuat = new THREE.Quaternion();
const _tmpInvFrameQuat = new THREE.Quaternion();
const _tmpInvSpineQuat = new THREE.Quaternion();
const _tmpLocalGravity = new THREE.Vector3();
const _tmpLocalDrag = new THREE.Vector3();
const _tmpLocalAmbientWind = new THREE.Vector3();

const _tmpLegEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpLegQuat = new THREE.Quaternion();
const _tmpKneeVec = new THREE.Vector3();
const _tmpShinVec = new THREE.Vector3();

const _legL_Hip = new THREE.Vector3();
const _legL_Knee = new THREE.Vector3();
const _legL_Shin = new THREE.Vector3();
const _legR_Hip = new THREE.Vector3();
const _legR_Knee = new THREE.Vector3();
const _legR_Shin = new THREE.Vector3();

const _tmpArmEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpArmQuat = new THREE.Quaternion();
const _tmpUpperArmVec = new THREE.Vector3();
const _tmpForearmVec = new THREE.Vector3();

const _armL_Sh = new THREE.Vector3();
const _armL_Elb = new THREE.Vector3();
const _armL_Wri = new THREE.Vector3();
const _armR_Sh = new THREE.Vector3();
const _armR_Elb = new THREE.Vector3();
const _armR_Wri = new THREE.Vector3();

const _sleeveSh = new THREE.Vector3();
const _sleeveElb = new THREE.Vector3();
const _sleeveWri = new THREE.Vector3();

const _tmpPelvisPt = new THREE.Vector3();
const _tmpSleeveSpinePt = new THREE.Vector3();

const _capOut = { x: 0, y: 0, z: 0 };
const _profSample = { rx: 0.2, rz: 0.15, zOff: 0 };

function sampleTorsoProfile(
  profile: ReadonlyArray<TorsoColliderStation>,
  y: number,
  out: { rx: number; rz: number; zOff: number }
) {
  const n = profile.length;
  if (y <= profile[0].y) {
    out.rx = profile[0].rx;
    out.rz = profile[0].rz;
    out.zOff = profile[0].zOff ?? 0;
    return;
  }
  if (y >= profile[n - 1].y) {
    out.rx = profile[n - 1].rx;
    out.rz = profile[n - 1].rz;
    out.zOff = profile[n - 1].zOff ?? 0;
    return;
  }
  for (let i = 0; i < n - 1; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / Math.max(1e-5, b.y - a.y);
      out.rx = a.rx + (b.rx - a.rx) * t;
      out.rz = a.rz + (b.rz - a.rz) * t;
      const zA = a.zOff ?? 0;
      const zB = b.zOff ?? 0;
      out.zOff = zA + (zB - zA) * t;
      return;
    }
  }
}

function pushPointOutsideEllipsoidInPlace(
  pt: THREE.Vector3,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): boolean {
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  const dz = pt.z - cz;
  const nx = dx / rx;
  const ny = dy / ry;
  const nz = dz / rz;
  const dSq = nx * nx + ny * ny + nz * nz;
  if (dSq < 1.0 && dSq > 1e-7) {
    // Prefer radial XZ push when vertex is near the equator of pelvis/obi so cloth slides around hips instead of popping upward
    const horizSq = nx * nx + nz * nz;
    if (horizSq > 0.08 && Math.abs(ny) < 0.88) {
      const targetHoriz = Math.sqrt(Math.max(0.01, 1.0 - ny * ny));
      const scale = targetHoriz / Math.sqrt(horizSq);
      pt.x = cx + dx * scale;
      pt.z = cz + dz * scale;
    } else {
      const invD = 1.0 / Math.sqrt(dSq);
      pt.x = cx + dx * invD;
      pt.y = cy + dy * invD;
      pt.z = cz + dz * invD;
    }
    return true;
  }
  return false;
}

function computeLegCapsuleInSpineSpace(
  hipOffX: number,
  hipOffY: number,
  spineOffY: number,
  meshOffY: number,
  thighLen: number,
  shinLen: number,
  hipX: number,
  hipZ: number,
  kneeX: number,
  invSpineQuat: THREE.Quaternion,
  outHip: THREE.Vector3,
  outKnee: THREE.Vector3,
  outShin: THREE.Vector3
) {
  const baseX = hipOffX;
  const baseY = hipOffY - spineOffY;
  outHip.set(baseX, baseY, 0).applyQuaternion(invSpineQuat);
  outHip.y -= meshOffY;

  _tmpLegEuler.set(hipX, 0, hipZ, 'XYZ');
  _tmpLegQuat.setFromEuler(_tmpLegEuler);

  _tmpKneeVec.set(0, -thighLen, 0).applyQuaternion(_tmpLegQuat);
  outKnee
    .set(baseX + _tmpKneeVec.x, baseY + _tmpKneeVec.y, _tmpKneeVec.z)
    .applyQuaternion(invSpineQuat);
  outKnee.y -= meshOffY;

  _tmpShinVec
    .set(0, -shinLen * Math.cos(kneeX), -shinLen * Math.sin(kneeX))
    .applyQuaternion(_tmpLegQuat);
  outShin
    .set(
      baseX + _tmpKneeVec.x + _tmpShinVec.x,
      baseY + _tmpKneeVec.y + _tmpShinVec.y,
      _tmpKneeVec.z + _tmpShinVec.z
    )
    .applyQuaternion(invSpineQuat);
  outShin.y -= meshOffY;
}

function computeArmCapsuleInSpineSpace(
  shOffX: number,
  shOffY: number,
  upperArmLen: number,
  forearmLen: number,
  shX: number,
  shY: number,
  shZ: number,
  elbowX: number,
  outSh: THREE.Vector3,
  outElb: THREE.Vector3,
  outWri: THREE.Vector3
) {
  outSh.set(shOffX, shOffY, 0);

  _tmpArmEuler.set(shX, shY, shZ, 'XYZ');
  _tmpArmQuat.setFromEuler(_tmpArmEuler);

  _tmpUpperArmVec.set(0, -upperArmLen, 0).applyQuaternion(_tmpArmQuat);
  outElb.set(
    shOffX + _tmpUpperArmVec.x,
    shOffY + _tmpUpperArmVec.y,
    _tmpUpperArmVec.z
  );

  _tmpForearmVec
    .set(0, -forearmLen * Math.cos(elbowX), -forearmLen * Math.sin(elbowX))
    .applyQuaternion(_tmpArmQuat);
  outWri.set(
    outElb.x + _tmpForearmVec.x,
    outElb.y + _tmpForearmVec.y,
    outElb.z + _tmpForearmVec.z
  );
}

function pushPointOutsideTaperedCapsule(
  px: number,
  py: number,
  pz: number,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusA: number,
  radiusB: number
) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-6) {
    t = THREE.MathUtils.clamp(
      ((px - a.x) * abx + (py - a.y) * aby + (pz - a.z) * abz) / abLenSq,
      0,
      1
    );
  }
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const cz = a.z + abz * t;

  const radius = radiusA + (radiusB - radiusA) * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const dSq = dx * dx + dy * dy + dz * dz;
  if (dSq < radius * radius) {
    if (dSq > 1e-7) {
      const s = radius / Math.sqrt(dSq);
      _capOut.x = cx + dx * s;
      _capOut.y = cy + dy * s;
      _capOut.z = cz + dz * s;
    } else {
      // Degenerate exact-center fallback: push outward in Z
      _capOut.x = cx;
      _capOut.y = cy;
      _capOut.z = cz + radius;
    }
  } else {
    _capOut.x = px;
    _capOut.y = py;
    _capOut.z = pz;
  }
  return _capOut;
}

function blendClosedSeamNormals(
  geo: THREE.BufferGeometry,
  cols: number,
  rows: number
) {
  const normAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!normAttr) return;
  const arr = normAttr.array as Float32Array;
  for (let r = 0; r < rows; r++) {
    const i0 = r * cols * 3;
    const iL = (r * cols + (cols - 1)) * 3;
    let nx = arr[i0] + arr[iL];
    let ny = arr[i0 + 1] + arr[iL + 1];
    let nz = arr[i0 + 2] + arr[iL + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    arr[i0] = nx;
    arr[i0 + 1] = ny;
    arr[i0 + 2] = nz;
    arr[iL] = nx;
    arr[iL + 1] = ny;
    arr[iL + 2] = nz;
  }
  normAttr.needsUpdate = true;
}

// ============================================================================
// Seamless Garment Mesh Factories (Zero Partitions / Zero Body Clipping)
// ============================================================================

/**
 * 1. Continuous Open-Front Demon Slayer Haori Coat (Hashira & Store Haoris)
 * Single seamless mesh from collar/shoulders down past knees, with integrated
 * front lapel & nape Eri trim group sharing the exact same vertices!
 */
export function createSeamlessHaoriCloth(
  materials: THREE.Material[],
  name = 'seamless_haori_cloth',
  phaseOffset = 0.35
): DeformableClothSim {
  const cols = 21; // 20 radial quads: col 0..1 right lapel trim, col 1..19 body, col 19..20 left lapel trim
  const rows = 10;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  // Vertical anatomical profile in spinePivot space (tailored cleanly outside torso, obi, kimono skirt & thighs)
  const rowProfiles: Array<{
    y: number;
    rx: number;
    rz: number;
    zOff: number;
    thetaGap: number;
    pin: number;
    pull: number;
    wind: number;
  }> = [
    { y: 0.678, rx: 0.156, rz: 0.122, zOff: 0.0, thetaGap: 0.28, pin: 1.0, pull: 96, wind: 0.0 },
    { y: 0.650, rx: 0.210, rz: 0.154, zOff: -0.002, thetaGap: 0.30, pin: 0.98, pull: 90, wind: 0.01 },
    { y: 0.590, rx: 0.274, rz: 0.188, zOff: -0.004, thetaGap: 0.32, pin: 0.92, pull: 82, wind: 0.05 },
    { y: 0.480, rx: 0.268, rz: 0.188, zOff: -0.004, thetaGap: 0.33, pin: 0.72, pull: 66, wind: 0.14 },
    { y: 0.330, rx: 0.244, rz: 0.176, zOff: -0.005, thetaGap: 0.34, pin: 0.44, pull: 52, wind: 0.28 },
    { y: 0.165, rx: 0.242, rz: 0.180, zOff: -0.006, thetaGap: 0.35, pin: 0.18, pull: 42, wind: 0.46 },
    { y: 0.015, rx: 0.280, rz: 0.216, zOff: -0.008, thetaGap: 0.38, pin: 0.06, pull: 34, wind: 0.68 },
    { y: -0.165, rx: 0.314, rz: 0.246, zOff: -0.010, thetaGap: 0.41, pin: 0.01, pull: 28, wind: 0.86 },
    { y: -0.345, rx: 0.340, rz: 0.270, zOff: -0.012, thetaGap: 0.44, pin: 0.0, pull: 24, wind: 0.98 },
    { y: -0.520, rx: 0.364, rz: 0.294, zOff: -0.014, thetaGap: 0.47, pin: 0.0, pull: 20, wind: 1.10 },
  ];

  // Column angle spacing: narrow ~3.2% lapel border strips at edges + even wrap around chest/sides/back
  const colFracs: number[] = [];
  for (let c = 0; c < cols; c++) {
    if (c === 0) colFracs.push(0.0);
    else if (c === 1) colFracs.push(0.032);
    else if (c === cols - 2) colFracs.push(0.968);
    else if (c === cols - 1) colFracs.push(1.0);
    else {
      const innerT = (c - 1) / (cols - 3);
      colFracs.push(0.032 + innerT * (0.968 - 0.032));
    }
  }

  for (let r = 0; r < rows; r++) {
    const prof = rowProfiles[r];
    const thetaStart = prof.thetaGap;
    const thetaLen = Math.PI * 2 - prof.thetaGap * 2;
    const uvV = 1.0 - r / (rows - 1);

    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = colFracs[c];
      const theta = thetaStart + u * thetaLen;
      // Subtle natural vertical fabric folds down skirt
      const pleatWave = r >= 6 ? Math.sin(u * Math.PI * 6) * 0.0055 * ((r - 5) / 4) : 0;
      const x = Math.sin(theta) * (prof.rx + pleatWave);
      const z = Math.cos(theta) * (prof.rz + pleatWave) + prof.zOff;

      restPositions[i * 3] = x;
      restPositions[i * 3 + 1] = prof.y;
      restPositions[i * 3 + 2] = z;

      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;

      pins[i] = prof.pin;
      restPull[i] = prof.pull;
      const edgeFlareBoost = 1.0 + Math.abs(u - 0.5) * 0.34;
      windWeight[i] = prof.wind * edgeFlareBoost;
    }
  }

  const primaryIndices: number[] = [];
  const trimIndices: number[] = [];
  const hasTrimMat = materials.length > 1;

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      const isTrimQuad = hasTrimMat && (c === 0 || c === cols - 2 || r === 0);
      const target = isTrimQuad ? trimIndices : primaryIndices;
      target.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'haori',
      cols,
      rows,
      wrapClosed: false,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      trimIndices,
      constraintIterations: 3,
      structuralCompliance: 0.9,
      shearCompliance: 0.6,
      bendCompliance: 0.25,
      damping: 5.2,
      phaseOffset,
      torsoProfile: SLAYER_HAORI_TORSO_PROFILE,
      pelvisCollider: SLAYER_HAORI_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.18,
      legRadius: 0.194,
      collideArms: true,
      armStartY: 0.47,
      armUpperRadius: 0.096,
      armForearmRadius: 0.086,
    },
    materials,
    name
  );
}

/**
 * 2. Continuous Seamless Kimono / Nagagi Lower Robe & Pleated Skirt
 * Replaces ALL 12 partitioned pie-slice panels with ONE continuous closed robe mesh,
 * tailored cleanly outside the anatomical pelvis, obi lower rim, thighs & knees.
 */
export function createSeamlessSkirtCloth(
  material: THREE.Material,
  name = 'seamless_kimono_skirt',
  phaseOffset = 0.8
): DeformableClothSim {
  const cols = 21; // 20 quads closed loop around 0..2PI
  const rows = 8;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  const rowProfiles: Array<{
    y: number;
    rx: number;
    rz: number;
    pin: number;
    pull: number;
    wind: number;
  }> = [
    { y: 0.045, rx: 0.228, rz: 0.184, pin: 1.0, pull: 95, wind: 0.0 },
    { y: -0.035, rx: 0.252, rz: 0.198, pin: 0.62, pull: 74, wind: 0.12 },
    { y: -0.120, rx: 0.268, rz: 0.208, pin: 0.26, pull: 56, wind: 0.26 },
    { y: -0.210, rx: 0.278, rz: 0.216, pin: 0.10, pull: 46, wind: 0.42 },
    { y: -0.295, rx: 0.286, rz: 0.224, pin: 0.03, pull: 38, wind: 0.58 },
    { y: -0.375, rx: 0.294, rz: 0.232, pin: 0.0, pull: 32, wind: 0.74 },
    { y: -0.455, rx: 0.302, rz: 0.240, pin: 0.0, pull: 28, wind: 0.88 },
    { y: -0.535, rx: 0.310, rz: 0.248, pin: 0.0, pull: 24, wind: 1.0 },
  ];

  for (let r = 0; r < rows; r++) {
    const prof = rowProfiles[r];
    const uvV = 1.0 - r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = u * Math.PI * 2;
      const pleat = Math.sin(theta * 6) * 0.003 * (r / (rows - 1));
      const x = Math.sin(theta) * (prof.rx + pleat);
      const z = Math.cos(theta) * (prof.rz + pleat);

      restPositions[i * 3] = x;
      restPositions[i * 3 + 1] = prof.y;
      restPositions[i * 3 + 2] = z;

      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;

      pins[i] = prof.pin;
      restPull[i] = prof.pull;
      windWeight[i] = prof.wind;
    }
  }

  const primaryIndices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      primaryIndices.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'skirt',
      cols,
      rows,
      wrapClosed: true,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      constraintIterations: 3,
      structuralCompliance: 0.88,
      shearCompliance: 0.56,
      bendCompliance: 0.24,
      damping: 5.5,
      phaseOffset,
      torsoProfile: SLAYER_TORSO_PROFILE,
      pelvisCollider: SLAYER_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.06,
      legRadius: 0.172,
    },
    material,
    name
  );
}

/**
 * 3. Continuous Malleable Wide Haori / Kimono Sleeve (Tamoto)
 * Attached on shoulderPivot, collides with upper arm, live bent forearm, AND character torso!
 */
export function createSeamlessSleeveCloth(
  materials: THREE.Material[],
  side: -1 | 1,
  opts?: {
    topRadius?: number;
    botRadius?: number;
    length?: number;
    phaseOffset?: number;
    name?: string;
    isOni?: boolean;
  }
): DeformableClothSim {
  const cols = 13; // 12 closed radial quads
  const rows = 6;
  const count = cols * rows;

  const rTop = opts?.topRadius ?? 0.094;
  const rBot = opts?.botRadius ?? 0.138;
  const len = opts?.length ?? 0.355;
  const flareX = side * 0.028;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const uvV = 1.0 - v;
    const rad = THREE.MathUtils.lerp(rTop, rBot, Math.pow(v, 0.88));
    const y = -v * len;
    const xOff = flareX * v;
    const pVal = r === 0 ? 1.0 : r === 1 ? 0.42 : r === 2 ? 0.12 : 0.0;

    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = u * Math.PI * 2;

      restPositions[i * 3] = Math.sin(theta) * rad + xOff;
      restPositions[i * 3 + 1] = y;
      restPositions[i * 3 + 2] = Math.cos(theta) * rad;

      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;

      pins[i] = pVal;
      restPull[i] = 62 - v * 32;
      windWeight[i] = Math.pow(v, 1.25);
    }
  }

  const primaryIndices: number[] = [];
  const trimIndices: number[] = [];
  const hasTrim = materials.length > 1;

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      const target = hasTrim && r === rows - 2 ? trimIndices : primaryIndices;
      target.push(a, d, b, b, d, e);
    }
  }

  const isOni = Boolean(opts?.isOni);
  return new DeformableClothSim(
    {
      kind: isOni ? 'oni_sleeve' : 'sleeve',
      cols,
      rows,
      wrapClosed: true,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      trimIndices,
      constraintIterations: 3,
      structuralCompliance: 0.86,
      shearCompliance: 0.55,
      bendCompliance: 0.22,
      damping: 5.4,
      phaseOffset: opts?.phaseOffset ?? (side < 0 ? 0.5 : 1.9),
      armRadius: isOni ? 0.106 : 0.084,
      forearmRadius: isOni ? 0.098 : 0.078,
      armLength: len,
      torsoProfile: isOni ? ONI_SLEEVE_TORSO_PROFILE : SLAYER_SLEEVE_TORSO_PROFILE,
      collideTorsoFromArm: true,
      armSide: side,
    },
    materials,
    opts?.name ?? `seamless_sleeve_${side < 0 ? 'L' : 'R'}`
  );
}

/**
 * 4. Seamless Continuous Traveler Shoulder Mantle & Back Cape
 * Spans neck -> shoulders -> back -> lower cloak hem as ONE flowing fabric sheet.
 */
export function createSeamlessCapeCloth(
  materials: THREE.Material[],
  name = 'seamless_travel_cape',
  phaseOffset = 0.65,
  shortShoulderMantle = false
): DeformableClothSim {
  const cols = 15;
  const rowProfiles: Array<{
    y: number;
    rx: number;
    rz: number;
    zOff: number;
    thetaStart: number;
    thetaLen: number;
    pin: number;
    pull: number;
    wind: number;
  }> = shortShoulderMantle
    ? [
        { y: 0.668, rx: 0.158, rz: 0.132, zOff: 0.0, thetaStart: Math.PI * 0.24, thetaLen: Math.PI * 1.52, pin: 1.0, pull: 92, wind: 0.0 },
        { y: 0.590, rx: 0.270, rz: 0.190, zOff: -0.008, thetaStart: Math.PI * 0.22, thetaLen: Math.PI * 1.56, pin: 0.72, pull: 72, wind: 0.12 },
        { y: 0.515, rx: 0.295, rz: 0.204, zOff: -0.012, thetaStart: Math.PI * 0.20, thetaLen: Math.PI * 1.60, pin: 0.22, pull: 48, wind: 0.35 },
        { y: 0.445, rx: 0.315, rz: 0.218, zOff: -0.016, thetaStart: Math.PI * 0.20, thetaLen: Math.PI * 1.60, pin: 0.0, pull: 34, wind: 0.62 },
      ]
    : [
        { y: 0.665, rx: 0.158, rz: 0.132, zOff: 0.0, thetaStart: Math.PI * 0.24, thetaLen: Math.PI * 1.52, pin: 1.0, pull: 92, wind: 0.0 },
        { y: 0.575, rx: 0.278, rz: 0.194, zOff: -0.008, thetaStart: Math.PI * 0.30, thetaLen: Math.PI * 1.40, pin: 0.86, pull: 76, wind: 0.08 },
        { y: 0.465, rx: 0.286, rz: 0.204, zOff: -0.016, thetaStart: Math.PI * 0.42, thetaLen: Math.PI * 1.16, pin: 0.45, pull: 56, wind: 0.24 },
        { y: 0.340, rx: 0.296, rz: 0.222, zOff: -0.025, thetaStart: Math.PI * 0.52, thetaLen: Math.PI * 0.96, pin: 0.16, pull: 42, wind: 0.45 },
        { y: 0.215, rx: 0.314, rz: 0.242, zOff: -0.036, thetaStart: Math.PI * 0.56, thetaLen: Math.PI * 0.88, pin: 0.04, pull: 34, wind: 0.66 },
        { y: 0.095, rx: 0.332, rz: 0.262, zOff: -0.048, thetaStart: Math.PI * 0.58, thetaLen: Math.PI * 0.84, pin: 0.0, pull: 28, wind: 0.84 },
        { y: -0.020, rx: 0.350, rz: 0.280, zOff: -0.062, thetaStart: Math.PI * 0.60, thetaLen: Math.PI * 0.80, pin: 0.0, pull: 24, wind: 0.98 },
        { y: -0.115, rx: 0.366, rz: 0.296, zOff: -0.075, thetaStart: Math.PI * 0.61, thetaLen: Math.PI * 0.78, pin: 0.0, pull: 21, wind: 1.08 },
        { y: -0.175, rx: 0.376, rz: 0.306, zOff: -0.085, thetaStart: Math.PI * 0.61, thetaLen: Math.PI * 0.78, pin: 0.0, pull: 19, wind: 1.15 },
      ];
  const rows = rowProfiles.length;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  for (let r = 0; r < rows; r++) {
    const prof = rowProfiles[r];
    const uvV = 1.0 - r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = prof.thetaStart + u * prof.thetaLen;
      restPositions[i * 3] = Math.sin(theta) * prof.rx;
      restPositions[i * 3 + 1] = prof.y;
      restPositions[i * 3 + 2] = Math.cos(theta) * prof.rz + prof.zOff;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;
      pins[i] = prof.pin;
      restPull[i] = prof.pull;
      windWeight[i] = prof.wind;
    }
  }

  const primaryIndices: number[] = [];
  const trimIndices: number[] = [];
  const hasTrim = materials.length > 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      const target = hasTrim && r === rows - 2 ? trimIndices : primaryIndices;
      target.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'cape',
      cols,
      rows,
      wrapClosed: false,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      trimIndices,
      constraintIterations: 3,
      structuralCompliance: 0.88,
      shearCompliance: 0.56,
      bendCompliance: 0.24,
      damping: 4.8,
      phaseOffset,
      torsoProfile: SLAYER_HAORI_TORSO_PROFILE,
      pelvisCollider: SLAYER_HAORI_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.16,
      legRadius: 0.188,
      collideArms: true,
      armStartY: 0.48,
      armUpperRadius: 0.096,
      armForearmRadius: 0.086,
    },
    materials,
    name
  );
}

/**
 * 5. Flowing Obi Sash Ribbon Tails (mounted behind backObiKnot at y = +0.04 in pelvisPivot space)
 */
export function createSeamlessRibbonCloth(
  material: THREE.Material,
  sideOffsetX: number,
  length = 0.26,
  tiltZ = 0.14,
  phaseOffset = 1.2,
  name = 'seamless_obi_ribbon'
): DeformableClothSim {
  const cols = 3;
  const rows = 6;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const uvV = 1.0 - v;
    const halfW = THREE.MathUtils.lerp(0.022, 0.032, v);
    const y = -v * length;
    const xCenter = sideOffsetX + tiltZ * v * length;
    const zBack = -0.184 - v * 0.056;

    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      restPositions[i * 3] = xCenter + (u - 0.5) * 2 * halfW;
      restPositions[i * 3 + 1] = y;
      restPositions[i * 3 + 2] = zBack;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;
      pins[i] = r === 0 ? 1.0 : r === 1 ? 0.28 : 0.0;
      restPull[i] = 48 - v * 28;
      windWeight[i] = Math.pow(v, 1.15) * 1.15;
    }
  }

  const primaryIndices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      primaryIndices.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'ribbon',
      cols,
      rows,
      wrapClosed: false,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      constraintIterations: 3,
      structuralCompliance: 0.9,
      shearCompliance: 0.55,
      bendCompliance: 0.25,
      damping: 4.5,
      phaseOffset,
      meshOffsetY: 0.04,
      pelvisCollider: SLAYER_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.05,
      legRadius: 0.174,
    },
    material,
    name
  );
}

/**
 * 6. Seamless Oni Haori / Flowing Coat (replaces cardboard Box flaps on noble_haori & shadow_shroud Onis)
 */
export function createSeamlessOniHaoriCloth(
  materials: THREE.Material[],
  name = 'seamless_oni_haori',
  phaseOffset = 0.5
): DeformableClothSim {
  const cols = 19;
  const rows = 10;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  const rowProfiles: Array<{
    y: number;
    rx: number;
    rz: number;
    thetaGap: number;
    pin: number;
    pull: number;
    wind: number;
  }> = [
    { y: 0.785, rx: 0.226, rz: 0.162, thetaGap: 0.28, pin: 1.0, pull: 96, wind: 0.0 },
    { y: 0.745, rx: 0.312, rz: 0.222, thetaGap: 0.30, pin: 0.98, pull: 90, wind: 0.01 },
    { y: 0.675, rx: 0.402, rz: 0.274, thetaGap: 0.32, pin: 0.92, pull: 80, wind: 0.06 },
    { y: 0.515, rx: 0.382, rz: 0.266, thetaGap: 0.33, pin: 0.70, pull: 62, wind: 0.16 },
    { y: 0.335, rx: 0.318, rz: 0.228, thetaGap: 0.35, pin: 0.42, pull: 48, wind: 0.32 },
    { y: 0.150, rx: 0.296, rz: 0.226, thetaGap: 0.37, pin: 0.16, pull: 38, wind: 0.54 },
    { y: -0.04, rx: 0.334, rz: 0.258, thetaGap: 0.41, pin: 0.04, pull: 30, wind: 0.76 },
    { y: -0.22, rx: 0.368, rz: 0.288, thetaGap: 0.45, pin: 0.0, pull: 24, wind: 0.92 },
    { y: -0.40, rx: 0.400, rz: 0.318, thetaGap: 0.49, pin: 0.0, pull: 20, wind: 1.06 },
    { y: -0.56, rx: 0.428, rz: 0.344, thetaGap: 0.53, pin: 0.0, pull: 18, wind: 1.18 },
  ];

  for (let r = 0; r < rows; r++) {
    const prof = rowProfiles[r];
    const thetaStart = prof.thetaGap;
    const thetaLen = Math.PI * 2 - prof.thetaGap * 2;
    const uvV = 1.0 - r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = thetaStart + u * thetaLen;
      restPositions[i * 3] = Math.sin(theta) * prof.rx;
      restPositions[i * 3 + 1] = prof.y;
      restPositions[i * 3 + 2] = Math.cos(theta) * prof.rz;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;
      pins[i] = prof.pin;
      restPull[i] = prof.pull;
      windWeight[i] = prof.wind;
    }
  }

  const primaryIndices: number[] = [];
  const trimIndices: number[] = [];
  const hasTrim = materials.length > 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      const target = hasTrim && (c === 0 || c === cols - 2 || r === 0) ? trimIndices : primaryIndices;
      target.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'oni_haori',
      cols,
      rows,
      wrapClosed: false,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      trimIndices,
      constraintIterations: 3,
      structuralCompliance: 0.88,
      shearCompliance: 0.58,
      bendCompliance: 0.24,
      damping: 5.0,
      phaseOffset,
      torsoProfile: ONI_TORSO_PROFILE,
      pelvisCollider: ONI_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.16,
      legRadius: 0.228,
      collideArms: true,
      armStartY: 0.54,
      armUpperRadius: 0.124,
      armForearmRadius: 0.112,
    },
    materials,
    name
  );
}

/**
 * 7. Malleable Oni Waist Apron / Loincloth / Hakama Drape (Front or Back)
 * Mounted on pelvisPivot so waist top stays strapped cleanly to the Oni Obi / Shimenawa rope.
 */
export function createSeamlessOniWaistCloth(
  material: THREE.Material,
  placement: 'front' | 'back',
  phaseOffset = 0.7
): DeformableClothSim {
  const cols = 10;
  const rows = 6;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  const isFront = placement === 'front';
  const thetaStart = isFront ? -Math.PI * 0.22 : Math.PI * 0.78;
  const thetaLen = Math.PI * 0.44;
  const len = isFront ? 0.46 : 0.50;

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const uvV = 1.0 - v;
    const rx = THREE.MathUtils.lerp(0.284, 0.342, v);
    const rz = THREE.MathUtils.lerp(0.218, 0.278, v);
    const y = 0.05 - v * len;
    const pVal = r === 0 ? 1.0 : r === 1 ? 0.35 : 0.0;

    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = thetaStart + u * thetaLen;
      restPositions[i * 3] = Math.sin(theta) * rx;
      restPositions[i * 3 + 1] = y;
      restPositions[i * 3 + 2] = Math.cos(theta) * rz;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;
      pins[i] = pVal;
      restPull[i] = 56 - v * 32;
      windWeight[i] = Math.pow(v, 1.15) * 1.1;
    }
  }

  const primaryIndices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      primaryIndices.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'oni_waist',
      cols,
      rows,
      wrapClosed: false,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      constraintIterations: 3,
      structuralCompliance: 0.88,
      shearCompliance: 0.56,
      bendCompliance: 0.22,
      damping: 5.0,
      phaseOffset,
      pelvisCollider: ONI_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.06,
      legRadius: 0.224,
    },
    material,
    `seamless_oni_waist_${placement}`
  );
}

/**
 * 8. Full Seamless Wrap-Around Oni Ronin Lower Kimono Skirt (zero front/back gaps)
 */
export function createSeamlessOniSkirtCloth(
  material: THREE.Material,
  name = 'seamless_oni_ronin_skirt',
  phaseOffset = 0.9
): DeformableClothSim {
  const cols = 19;
  const rows = 7;
  const count = cols * rows;

  const restPositions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const pins = new Float32Array(count);
  const restPull = new Float32Array(count);
  const windWeight = new Float32Array(count);

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const uvV = 1.0 - v;
    const rx = THREE.MathUtils.lerp(0.284, 0.354, v);
    const rz = THREE.MathUtils.lerp(0.218, 0.284, v);
    const y = 0.055 - v * 0.52;
    const pVal = r === 0 ? 1.0 : r === 1 ? 0.42 : 0.0;

    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const u = c / (cols - 1);
      const theta = u * Math.PI * 2;
      restPositions[i * 3] = Math.sin(theta) * rx;
      restPositions[i * 3 + 1] = y;
      restPositions[i * 3 + 2] = Math.cos(theta) * rz;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = uvV;
      pins[i] = pVal;
      restPull[i] = 58 - v * 34;
      windWeight[i] = Math.pow(v, 1.2) * 1.05;
    }
  }

  const primaryIndices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      primaryIndices.push(a, d, b, b, d, e);
    }
  }

  return new DeformableClothSim(
    {
      kind: 'oni_waist',
      cols,
      rows,
      wrapClosed: true,
      pins,
      restPull,
      windWeight,
      restPositions,
      uvs,
      primaryIndices,
      constraintIterations: 3,
      structuralCompliance: 0.88,
      shearCompliance: 0.56,
      bendCompliance: 0.22,
      damping: 5.2,
      phaseOffset,
      pelvisCollider: ONI_PELVIS_COLLIDER,
      collideLegs: true,
      legStartY: 0.06,
      legRadius: 0.224,
    },
    material,
    name
  );
}

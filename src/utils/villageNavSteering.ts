/**
 * Zero-GC Navigation, Wall-Blocked Line-of-Sight, Open-Gate Perimeter Routing,
 * and Multi-Whisker Obstacle Avoidance for Onis, Village Slayer Guards & Citizens.
 */

export interface NavObbCollider {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  cosY: number;
  sinY: number;
}

export interface NavCircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface NavVillageInfo {
  id: number;
  center: { x: number; z: number };
  wallRadius: number;
}

export interface NavGateInfo {
  id: string;
  villageId: number;
  x: number;
  z: number;
  rotY: number;
  cosY: number;
  sinY: number;
  isOpen: boolean;
  openFactor: number;
}

export interface GateRouteResult {
  wx: number;
  wz: number;
  reachable: boolean;
  throughGate: boolean;
}

export interface SteerDirResult {
  x: number;
  z: number;
  blocked: boolean;
}

const TWO_PI = Math.PI * 2;

function normalizeAngleDelta(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= TWO_PI;
  while (d < -Math.PI) d += TWO_PI;
  return d;
}

/**
 * Exact 2D segment vs OBB intersection test (in OBB local space via slab method).
 * Returns true if segment (ax,az)->(bx,bz) intersects the OBB strictly in [tMinClamp, tMaxClamp].
 */
function segmentIntersectsObb(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  hw: number,
  hd: number,
  cosY: number,
  sinY: number,
  pad = 0
): boolean {
  // Fast AABB broadphase
  const maxR = hw + hd + pad;
  const minX = ax < bx ? ax : bx;
  const maxX = ax > bx ? ax : bx;
  const minZ = az < bz ? az : bz;
  const maxZ = az > bz ? az : bz;
  if (cx + maxR < minX || cx - maxR > maxX || cz + maxR < minZ || cz - maxR > maxZ) {
    return false;
  }

  // Transform segment endpoints into OBB local space
  const dax = ax - cx;
  const daz = az - cz;
  const dbx = bx - cx;
  const dbz = bz - cz;

  const lax = dax * cosY - daz * sinY;
  const laz = dax * sinY + daz * cosY;
  const lbx = dbx * cosY - dbz * sinY;
  const lbz = dbx * sinY + dbz * cosY;

  const dx = lbx - lax;
  const dz = lbz - laz;
  const ex = hw + pad;
  const ez = hd + pad;

  let tMin = 0.015;
  let tMax = 0.985;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (lax < -ex || lax > ex) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (-ex - lax) * invD;
    let t2 = (ex - lax) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (laz < -ez || laz > ez) return false;
  } else {
    const invD = 1 / dz;
    let t1 = (-ez - laz) * invD;
    let t2 = (ez - laz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  return tMax >= tMin;
}

/**
 * Checks whether an angular point on a village perimeter wall falls inside an OPEN gate gap.
 */
function isAngleInOpenGateGap(
  villageId: number,
  angle: number,
  wallRadius: number,
  gates: readonly NavGateInfo[],
  openThreshold: number
): boolean {
  // Doorway clear opening between stone bastions is ~2.32m half-width
  const halfGapAngle = Math.atan2(2.38, wallRadius);
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.villageId !== villageId) continue;
    if (g.openFactor < openThreshold) continue;
    if (Math.abs(normalizeAngleDelta(angle, g.rotY)) <= halfGapAngle) {
      return true;
    }
  }
  return false;
}

/**
 * True geometric Line-of-Sight check blocked by:
 * 1) Village perimeter walls (unless ray passes cleanly through an OPEN gate opening)
 * 2) Closed village double-doors
 * 3) All village buildings, houses, shrines, stalls, and wall OBB colliders
 *
 * Guarantees citizens NEVER see Onis through walls, closed gates, or houses.
 */
export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  obbs: readonly NavObbCollider[],
  gates: readonly NavGateInfo[],
  villages: readonly NavVillageInfo[]
): boolean {
  const sdx = bx - ax;
  const sdz = bz - az;
  const segLenSq = sdx * sdx + sdz * sdz;
  if (segLenSq < 0.04) return true;

  // 1. Check village perimeter wall circles (blocks vision unless crossing an OPEN gate gap)
  for (let vi = 0; vi < villages.length; vi++) {
    const v = villages[vi];
    const r = v.wallRadius;
    const fx = ax - v.center.x;
    const fz = az - v.center.z;

    // Fast reject if both endpoints are far outside the wall
    const minDist = Math.min(Math.hypot(fx, fz), Math.hypot(bx - v.center.x, bz - v.center.z));
    if (minDist > r + 42 && Math.hypot(sdx, sdz) < minDist - r) continue;

    const bCoef = 2 * (fx * sdx + fz * sdz);
    const cCoef = fx * fx + fz * fz - r * r;
    const disc = bCoef * bCoef - 4 * segLenSq * cCoef;
    if (disc >= 0) {
      const sqrtDisc = Math.sqrt(disc);
      const inv2a = 0.5 / segLenSq;
      const t1 = (-bCoef - sqrtDisc) * inv2a;
      const t2 = (-bCoef + sqrtDisc) * inv2a;

      if (t1 > 0.01 && t1 < 0.99) {
        const ix = ax + sdx * t1 - v.center.x;
        const iz = az + sdz * t1 - v.center.z;
        const ang = Math.atan2(ix, iz);
        if (!isAngleInOpenGateGap(v.id, ang, r, gates, 0.52)) {
          return false;
        }
      }
      if (t2 > 0.01 && t2 < 0.99) {
        const ix = ax + sdx * t2 - v.center.x;
        const iz = az + sdz * t2 - v.center.z;
        const ang = Math.atan2(ix, iz);
        if (!isAngleInOpenGateGap(v.id, ang, r, gates, 0.52)) {
          return false;
        }
      }
    }
  }

  // 2. Check closed double-door gates
  for (let gi = 0; gi < gates.length; gi++) {
    const g = gates[gi];
    if (g.openFactor >= 0.55) continue;
    if (segmentIntersectsObb(ax, az, bx, bz, g.x, g.z, 2.65, 0.35, g.cosY, g.sinY, 0)) {
      return false;
    }
  }

  // 3. Check buildings, walls & structure OBB colliders
  for (let i = 0; i < obbs.length; i++) {
    const c = obbs[i];
    if (segmentIntersectsObb(ax, az, bx, bz, c.cx, c.cz, c.hw, c.hd, c.cosY, c.sinY, -0.04)) {
      return false;
    }
  }

  return true;
}

/**
 * Returns the village ID (1..4) if point (x, z) is strictly inside that village's wall perimeter,
 * or 0 if outside all villages.
 */
export function getContainingVillageId(
  x: number,
  z: number,
  villages: readonly NavVillageInfo[],
  radiusMargin = -0.35
): number {
  for (let i = 0; i < villages.length; i++) {
    const v = villages[i];
    const dx = x - v.center.x;
    const dz = z - v.center.z;
    const lim = v.wallRadius + radiusMargin;
    if (dx * dx + dz * dz < lim * lim) {
      return v.id;
    }
  }
  return 0;
}

/**
 * Returns true if the given village currently has at least one gate sufficiently open for passage.
 */
export function villageHasOpenGate(
  villageId: number,
  gates: readonly NavGateInfo[],
  minOpenFactor = 0.65
): boolean {
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.villageId === villageId && g.isOpen && g.openFactor >= minOpenFactor) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a wall-aware intermediate waypoint so entities NEVER ram village walls or closed gates.
 * - If entity is outside village V and target is inside village V:
 *   Routes cleanly around outer perimeter (wallRadius + 3.2m) -> outer gate funnel -> inner doorway!
 *   If all gates of village V are closed, sets `out.reachable = false`.
 * - If entity is inside village V and target is outside village V:
 *   Routes cleanly around inner perimeter (wallRadius - 3.6m) -> inner gate funnel -> outer doorway!
 *   If all gates are closed, sets `out.reachable = false`.
 * - If both are outside all villages, curves smoothly around any intervening village wall circle.
 */
export function computeGateAwareWaypoint(
  x: number,
  z: number,
  tx: number,
  tz: number,
  villages: readonly NavVillageInfo[],
  gates: readonly NavGateInfo[],
  out: GateRouteResult
): void {
  const entVid = getContainingVillageId(x, z, villages, -0.35);
  const tgtVid = getContainingVillageId(tx, tz, villages, -0.35);

  // Case 1: Entity outside a village, Target inside a village -> invade/enter through nearest OPEN gate
  if (entVid === 0 && tgtVid !== 0) {
    const v = villages.find((item) => item.id === tgtVid);
    if (!v) {
      out.wx = tx;
      out.wz = tz;
      out.reachable = true;
      out.throughGate = false;
      return;
    }

    let bestGate: NavGateInfo | null = null;
    let bestScore = Infinity;
    const entAngle = Math.atan2(x - v.center.x, z - v.center.z);

    for (let gi = 0; gi < gates.length; gi++) {
      const g = gates[gi];
      if (g.villageId !== tgtVid || !g.isOpen || g.openFactor < 0.65) continue;
      const arcDist = Math.abs(normalizeAngleDelta(g.rotY, entAngle)) * (v.wallRadius + 3.0);
      const tailDist = Math.hypot(tx - g.x, tz - g.z);
      const score = arcDist + tailDist;
      if (score < bestScore) {
        bestScore = score;
        bestGate = g;
      }
    }

    if (!bestGate) {
      out.wx = x;
      out.wz = z;
      out.reachable = false;
      out.throughGate = false;
      return;
    }

    const nx = Math.sin(bestGate.rotY);
    const nz = Math.cos(bestGate.rotY);
    const dxG = x - bestGate.x;
    const dzG = z - bestGate.z;
    // Gate local X (lateral) & local Z (outward along gate normal)
    const localX = dxG * bestGate.cosY - dzG * bestGate.sinY;
    const localZ = dxG * bestGate.sinY + dzG * bestGate.cosY;
    const distToGate = Math.hypot(dxG, dzG);

    out.reachable = true;
    out.throughGate = true;

    // Stage 3: Aligned with open gate doorway -> walk straight through into the village!
    if (distToGate < 5.8 && Math.abs(localX) < 1.85 && localZ > -1.2) {
      out.wx = bestGate.x - nx * 3.4;
      out.wz = bestGate.z - nz * 3.4;
      return;
    }

    const angleDiff = normalizeAngleDelta(bestGate.rotY, entAngle);
    const distFromCenter = Math.hypot(x - v.center.x, z - v.center.z);

    // Stage 2: Close enough in angle to head straight for the outer gate approach funnel
    if (Math.abs(angleDiff) < 0.38 || (distFromCenter > v.wallRadius + 10 && Math.abs(angleDiff) < 0.65)) {
      out.wx = bestGate.x + nx * 4.2;
      out.wz = bestGate.z + nz * 4.2;
      return;
    }

    // Stage 1: Wrap gracefully around the exterior perimeter wall without touching it!
    const stepSign = angleDiff >= 0 ? 1 : -1;
    const stepRad = Math.min(Math.abs(angleDiff), 0.34) * stepSign;
    const nextAngle = entAngle + stepRad;
    const orbitR = v.wallRadius + 3.4;
    out.wx = v.center.x + Math.sin(nextAngle) * orbitR;
    out.wz = v.center.z + Math.cos(nextAngle) * orbitR;
    return;
  }

  // Case 2: Entity inside a village, Target outside (or in a different village) -> exit via nearest OPEN gate
  if (entVid !== 0 && entVid !== tgtVid) {
    const v = villages.find((item) => item.id === entVid);
    if (!v) {
      out.wx = tx;
      out.wz = tz;
      out.reachable = true;
      out.throughGate = false;
      return;
    }

    let bestGate: NavGateInfo | null = null;
    let bestScore = Infinity;

    for (let gi = 0; gi < gates.length; gi++) {
      const g = gates[gi];
      if (g.villageId !== entVid || !g.isOpen || g.openFactor < 0.65) continue;
      const d1 = Math.hypot(x - g.x, z - g.z);
      const d2 = Math.hypot(tx - g.x, tz - g.z);
      if (d1 + d2 < bestScore) {
        bestScore = d1 + d2;
        bestGate = g;
      }
    }

    if (!bestGate) {
      out.wx = x;
      out.wz = z;
      out.reachable = false;
      out.throughGate = false;
      return;
    }

    const nx = Math.sin(bestGate.rotY);
    const nz = Math.cos(bestGate.rotY);
    const dxG = x - bestGate.x;
    const dzG = z - bestGate.z;
    const localX = dxG * bestGate.cosY - dzG * bestGate.sinY;
    const distToGate = Math.hypot(dxG, dzG);

    out.reachable = true;
    out.throughGate = true;

    if (distToGate < 5.6 && Math.abs(localX) < 1.85) {
      out.wx = bestGate.x + nx * 3.8;
      out.wz = bestGate.z + nz * 3.8;
      return;
    }

    out.wx = bestGate.x - nx * 4.2;
    out.wz = bestGate.z - nz * 4.2;
    return;
  }

  // Case 3: Both outside all villages -> check if direct path clips any village wall circle
  if (entVid === 0 && tgtVid === 0) {
    const sdx = tx - x;
    const sdz = tz - z;
    const segLenSq = sdx * sdx + sdz * sdz;
    if (segLenSq > 1.0) {
      for (let vi = 0; vi < villages.length; vi++) {
        const v = villages[vi];
        const safeR = v.wallRadius + 2.6;
        const tProj = Math.max(
          0,
          Math.min(1, ((v.center.x - x) * sdx + (v.center.z - z) * sdz) / segLenSq)
        );
        const closestX = x + sdx * tProj;
        const closestZ = z + sdz * tProj;
        const distSq =
          (closestX - v.center.x) * (closestX - v.center.x) +
          (closestZ - v.center.z) * (closestZ - v.center.z);
        if (distSq < safeR * safeR) {
          const entAng = Math.atan2(x - v.center.x, z - v.center.z);
          const tgtAng = Math.atan2(tx - v.center.x, tz - v.center.z);
          const dAng = normalizeAngleDelta(tgtAng, entAng);
          const stepSign = dAng >= 0 ? 1 : -1;
          const nextAng = entAng + stepSign * Math.min(Math.abs(dAng), 0.36);
          const orbitR = v.wallRadius + 3.5;
          out.wx = v.center.x + Math.sin(nextAng) * orbitR;
          out.wz = v.center.z + Math.cos(nextAng) * orbitR;
          out.reachable = true;
          out.throughGate = false;
          return;
        }
      }
    }
  }

  out.wx = tx;
  out.wz = tz;
  out.reachable = true;
  out.throughGate = false;
}

/**
 * Checks whether a point (px, pz) with clearance radius overlaps any static OBB,
 * circle collider, closed gate, or nearby tree trunk.
 */
function pointBlockedPenalty(
  px: number,
  pz: number,
  radius: number,
  nearVillage: boolean,
  obbs: readonly NavObbCollider[],
  circles: readonly NavCircleCollider[],
  gates: readonly NavGateInfo[],
  trees?: readonly NavCircleCollider[]
): number {
  let maxPen = 0;
  const rSq = radius * radius;

  if (nearVillage) {
    for (let i = 0; i < obbs.length; i++) {
      const c = obbs[i];
      const dx = px - c.cx;
      const dz = pz - c.cz;
      const reach = c.hw + c.hd + radius;
      if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;

      const lx = dx * c.cosY - dz * c.sinY;
      const lz = dx * c.sinY + dz * c.cosY;
      const clx = Math.max(-c.hw, Math.min(c.hw, lx));
      const clz = Math.max(-c.hd, Math.min(c.hd, lz));
      const ox = lx - clx;
      const oz = lz - clz;
      const dSq = ox * ox + oz * oz;
      if (dSq < rSq) {
        const pen = 1 - Math.sqrt(dSq) / Math.max(0.01, radius);
        if (pen > maxPen) maxPen = pen;
        if (maxPen > 0.92) return 1.0;
      }
    }

    for (let i = 0; i < circles.length; i++) {
      const cc = circles[i];
      const dx = px - cc.x;
      const dz = pz - cc.z;
      const minR = cc.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minR * minR) {
        const pen = 1 - Math.sqrt(dSq) / Math.max(0.01, minR);
        if (pen > maxPen) maxPen = pen;
      }
    }

    for (let gi = 0; gi < gates.length; gi++) {
      const g = gates[gi];
      if (g.openFactor >= 0.72) continue;
      const dx = px - g.x;
      const dz = pz - g.z;
      const hw = 2.65;
      const hd = 0.34;
      const reach = hw + hd + radius;
      if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;

      const lx = dx * g.cosY - dz * g.sinY;
      const lz = dx * g.sinY + dz * g.cosY;
      const clx = Math.max(-hw, Math.min(hw, lx));
      const clz = Math.max(-hd, Math.min(hd, lz));
      const ox = lx - clx;
      const oz = lz - clz;
      const dSq = ox * ox + oz * oz;
      if (dSq < rSq) {
        return 1.0;
      }
    }
  }

  if (trees) {
    for (let i = 0; i < trees.length; i++) {
      const tc = trees[i];
      const dx = px - tc.x;
      const dz = pz - tc.z;
      const minR = tc.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minR * minR) {
        const pen = 1 - Math.sqrt(dSq) / Math.max(0.01, minR);
        if (pen > maxPen) maxPen = pen;
      }
    }
  }

  return maxPen;
}

const STEER_ANGLE_OFFSETS = [0, 0.42, -0.42, 0.86, -0.86, 1.32, -1.32, 1.82, -1.82];

/**
 * Multi-whisker local obstacle avoidance steering (zero GC).
 * Probes 9 fan angles at near (0.85m), mid (1.75m), and far (2.75m) lookahead distances
 * to smoothly steer Onis, Slayer Guards & Citizens around buildings, walls, closed gates,
 * shrines, stalls, training dummies, and trees without ever colliding or getting stuck!
 */
export function steerAroundObstacles(
  x: number,
  z: number,
  desiredDirX: number,
  desiredDirZ: number,
  entityRadius: number,
  flankPref: -1 | 1,
  nearVillage: boolean,
  obbs: readonly NavObbCollider[],
  circles: readonly NavCircleCollider[],
  gates: readonly NavGateInfo[],
  trees: readonly NavCircleCollider[] | undefined,
  out: SteerDirResult
): void {
  const len = Math.hypot(desiredDirX, desiredDirZ);
  if (len < 1e-5) {
    out.x = 0;
    out.z = 0;
    out.blocked = false;
    return;
  }
  const baseX = desiredDirX / len;
  const baseZ = desiredDirZ / len;
  const probeR = entityRadius + 0.16;

  // Fast path: if straight-ahead ray is completely clear at 0.85m, 1.75m & 2.75m, go straight!
  const p0Near = pointBlockedPenalty(
    x + baseX * 0.85,
    z + baseZ * 0.85,
    probeR,
    nearVillage,
    obbs,
    circles,
    gates,
    trees
  );
  const p0Mid =
    p0Near > 0.05
      ? 1
      : pointBlockedPenalty(
          x + baseX * 1.75,
          z + baseZ * 1.75,
          probeR,
          nearVillage,
          obbs,
          circles,
          gates,
          trees
        );
  const p0Far =
    p0Mid > 0.05
      ? 1
      : pointBlockedPenalty(
          x + baseX * 2.75,
          z + baseZ * 2.75,
          probeR,
          nearVillage,
          obbs,
          circles,
          gates,
          trees
        );

  if (p0Near <= 0.02 && p0Mid <= 0.02 && p0Far <= 0.02) {
    out.x = baseX;
    out.z = baseZ;
    out.blocked = false;
    return;
  }

  let bestScore = -1e9;
  let bestX = baseX;
  let bestZ = baseZ;
  let bestBlocked = true;

  for (let i = 0; i < STEER_ANGLE_OFFSETS.length; i++) {
    const ang = STEER_ANGLE_OFFSETS[i] * flankPref;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const dirX = baseX * c - baseZ * s;
    const dirZ = baseX * s + baseZ * c;

    const penNear = pointBlockedPenalty(
      x + dirX * 0.85,
      z + dirZ * 0.85,
      probeR,
      nearVillage,
      obbs,
      circles,
      gates,
      trees
    );
    const penMid = pointBlockedPenalty(
      x + dirX * 1.75,
      z + dirZ * 1.75,
      probeR,
      nearVillage,
      obbs,
      circles,
      gates,
      trees
    );
    const penFar = pointBlockedPenalty(
      x + dirX * 2.75,
      z + dirZ * 2.75,
      probeR,
      nearVillage,
      obbs,
      circles,
      gates,
      trees
    );

    const alignment = Math.cos(ang); // 1.0 straight ahead, lower to sides
    const preferredSideBonus = i > 0 && ang * flankPref > 0 ? 0.06 : 0;
    const score =
      alignment * 0.68 +
      preferredSideBonus -
      penNear * 4.5 -
      penMid * 2.4 -
      penFar * 1.1;

    if (score > bestScore) {
      bestScore = score;
      bestX = dirX;
      bestZ = dirZ;
      bestBlocked = penNear > 0.35 && penMid > 0.35;
    }
  }

  out.x = bestX;
  out.z = bestZ;
  out.blocked = bestBlocked;
}

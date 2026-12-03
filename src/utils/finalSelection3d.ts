import * as THREE from 'three';
import {
  createAnimeFaceTexture,
  createChochinLanternTexture,
  createNaturalRockTexture,
  createTreeBarkTexture,
  createTreeLeafClusterTexture,
} from './textures';
import { getAnatomicalHeadSurfacePoint } from './animeHairEngine';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  FINAL_SELECTION_ARENA_MAX_X,
  FINAL_SELECTION_ARENA_MAX_Z,
  FINAL_SELECTION_ARENA_MIN_X,
  FINAL_SELECTION_ARENA_MIN_Z,
  FINAL_SELECTION_COURTYARD,
  FINAL_SELECTION_GATE_X,
  FINAL_SELECTION_GIRL_LEFT,
  FINAL_SELECTION_GIRL_RIGHT,
} from './slayerCorpsSystem';
import type { Vec2XZ } from './raikoRuinSystem';

/**
 * Guided dirt & stone pilgrimage trail from Vila Nishijin (1000, 0) East Gate
 * 1,500m East (+X) to the Wisteria Sanctuary Courtyard of the Final Selection (2500, 0).
 */
export function buildFinalSelectionTrailWaypoints(
  v5Center: Vec2XZ,
  v5Radius: number
): Vec2XZ[] {
  const startX = v5Center.x + v5Radius + 3.5;
  const startZ = v5Center.z;
  const endX = FINAL_SELECTION_COURTYARD.x - 16;
  const endZ = FINAL_SELECTION_COURTYARD.z;

  const pts: Vec2XZ[] = [
    { x: startX, z: startZ },
    { x: startX + 20, z: startZ },
  ];
  const steps = 32;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const lx = THREE.MathUtils.lerp(startX + 20, endX, f);
    const env = Math.sin(f * Math.PI);
    const swayZ = (Math.sin(f * Math.PI * 3.0) * 16 + Math.cos(f * Math.PI * 5.0) * 6.5) * env;
    pts.push({ x: lx, z: startZ + swayZ });
  }
  pts.push({ x: endX, z: endZ });
  pts.push({ x: FINAL_SELECTION_COURTYARD.x, z: FINAL_SELECTION_COURTYARD.z });
  pts.push({ x: FINAL_SELECTION_GATE_X + 18, z: 0 });
  return pts;
}

export interface FinalSelectionWorldResult {
  root: THREE.Group;
  twinGirlsGroup: THREE.Group;
  gateBarrierGroup: THREE.Group;
  update: (
    elapsed: number,
    dt: number,
    examActive: boolean,
    playerX: number,
    playerZ: number
  ) => void;
  dispose: () => void;
}

// ============================================================================
// ANIME-FAITHFUL TEXTURES & SCULPTED GEOMETRY FOR FINAL SELECTION TWINS
// ============================================================================
function createAnimeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([92, 92, 92, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function buildTwinAnimeHeadGeo(extraThickness = 0.0): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1.0, 32, 26, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const [hx, hy, hz] = getAnatomicalHeadSurfacePoint(dx, dy, dz, extraThickness);
    // Slightly softer youthful anime child proportions
    pos.setXYZ(i, hx * 0.96, (hy - 0.02) * 0.94, hz * 0.97);
  }
  geo.computeVertexNormals();
  return geo;
}

function createTwinFurisodeTexture(
  baseHex: string,
  hemHex: string,
  blossomHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Rich Ubuyashiki purple silk gradient fading softly into lavender wisteria hem
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, baseHex);
  grad.addColorStop(0.62, baseHex);
  grad.addColorStop(0.84, hemHex);
  grad.addColorStop(1.0, '#ede9fe');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical silk drape folds matching the game's kimono art style
  for (let i = 0; i < 10; i++) {
    const fx = i * 52 + 12;
    const fg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.45, 'rgba(15, 6, 30, 0.16)');
    fg.addColorStop(0.62, 'rgba(255, 255, 255, 0.06)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 18, 0, 36, 512);
  }

  // Painted Ubuyashiki hanging wisteria blossom sprays (Fuji-mon) & delicate plum florets
  for (let s = 0; s < 14; s++) {
    const sx = ((s * 73 + 28) % 480) + 16;
    const sy = 190 + (s % 4) * 58;
    const len = 85 + (s % 3) * 32;
    ctx.strokeStyle = 'rgba(221, 214, 254, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (s % 2 === 0 ? 12 : -12), sy + len * 0.5, sx, sy + len);
    ctx.stroke();

    const petals = 8;
    for (let p = 0; p < petals; p++) {
      const t = p / petals;
      const px = sx + Math.sin(t * Math.PI) * (s % 2 === 0 ? 8 : -8);
      const py = sy + t * len;
      const spread = (1 - t * 0.58) * 14;
      ctx.fillStyle = t > 0.65 ? '#faf5ff' : blossomHex;
      ctx.beginPath();
      ctx.ellipse(px - spread * 0.45, py, 6.2 * (1 - t * 0.35), 4.2, -0.35, 0, Math.PI * 2);
      ctx.ellipse(px + spread * 0.45, py + 2, 6.2 * (1 - t * 0.35), 4.2, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle golden botanical leaf accents & hem embroidery line
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 496);
  ctx.lineTo(512, 496);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso || 2);
  tex.needsUpdate = true;
  return tex;
}

function createTwinObiBrocadeTexture(
  baseHex: string,
  accentHex: string,
  goldHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  // Traditional Japanese Kikko / Sayagata diamond silk brocade weave
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  const step = 32;
  for (let y = 0; y <= 256; y += step) {
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y + 3);
      ctx.lineTo(x + step - 3, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step - 3);
      ctx.lineTo(x + 3, y + step * 0.5);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = goldHex;
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top & bottom woven satin obi trim borders
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 244, 512, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso || 2);
  tex.needsUpdate = true;
  return tex;
}

function createAnimeHairSheenTexture(hairHex: string, isWhiteHair: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = hairHex;
  ctx.fillRect(0, 0, 256, 256);

  // Fine vertical anime hair strand shading
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = isWhiteHair
      ? x % 8 === 0
        ? 'rgba(148, 163, 184, 0.16)'
        : 'rgba(255, 255, 255, 0.22)'
      : x % 8 === 0
      ? 'rgba(255, 255, 255, 0.055)'
      : 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x, 0, 2, 256);
  }

  // Signature Demon Slayer glossy horizontal anime halo highlight band
  const halo = ctx.createLinearGradient(0, 74, 0, 124);
  halo.addColorStop(0, 'rgba(255,255,255,0)');
  halo.addColorStop(0.45, isWhiteHair ? 'rgba(255,255,255,0.48)' : 'rgba(196,181,253,0.22)');
  halo.addColorStop(0.65, isWhiteHair ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 74, 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface AnimeTwinGirlRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  torsoPivot: THREE.Group;
  faceMat: THREE.MeshToonMaterial;
  faceTexOpen: THREE.CanvasTexture;
  faceTexBlink: THREE.CanvasTexture;
}

function buildAnimeTwinGuideGirl(opts: {
  isWhiteHair: boolean;
  hairHex: string;
  kimonoBaseHex: string;
  kimonoHemHex: string;
  blossomHex: string;
  obiBaseHex: string;
  obiAccentHex: string;
  obiGoldHex: string;
  pinSide: -1 | 1;
  toonGrad: THREE.DataTexture;
  headGeo: THREE.SphereGeometry;
  headOutlineGeo: THREE.SphereGeometry;
  maxAniso: number;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
}): AnimeTwinGirlRig {
  const {
    isWhiteHair,
    hairHex,
    kimonoBaseHex,
    kimonoHemHex,
    blossomHex,
    obiBaseHex,
    obiAccentHex,
    obiGoldHex,
    pinSide,
    toonGrad,
    headGeo,
    headOutlineGeo,
    maxAniso,
    trackGeo,
    trackMat,
    trackTex,
  } = opts;

  const group = new THREE.Group();

  // Cel-shaded anime materials harmonizing 1:1 with player & NPC rigs
  const skinMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0xfde8d8, gradientMap: toonGrad })
  );
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x16121f, side: THREE.BackSide })
  );
  const whiteClothMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad })
  );
  const sandalStrawMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0xd6c096, gradientMap: toonGrad })
  );
  const hanaoMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0x6b21a8, gradientMap: toonGrad })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.72, roughness: 0.28 })
  );

  const kimonoTex = trackTex(
    createTwinFurisodeTexture(kimonoBaseHex, kimonoHemHex, blossomHex, maxAniso)
  );
  const kimonoMat = trackMat(
    new THREE.MeshToonMaterial({
      map: kimonoTex,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );
  const sleeveLiningMat = trackMat(
    new THREE.MeshToonMaterial({
      color: isWhiteHair ? 0xf5d0fe : 0xe9d5ff,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );

  const obiTex = trackTex(
    createTwinObiBrocadeTexture(obiBaseHex, obiAccentHex, obiGoldHex, maxAniso)
  );
  const obiMat = trackMat(
    new THREE.MeshToonMaterial({
      map: obiTex,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );

  const hairTex = trackTex(createAnimeHairSheenTexture(hairHex, isWhiteHair));
  const hairMat = trackMat(
    new THREE.MeshToonMaterial({
      map: hairTex,
      gradientMap: toonGrad,
    })
  );

  const eyeHex = isWhiteHair ? '#312344' : '#241b35';
  const faceTexOpen = trackTex(
    createAnimeFaceTexture(eyeHex, hairHex, false, 'face_02_serene_water', {
      eyeStyle: 'kanao_floral',
      browStyle: 'gentle',
      noseStyle: 'delicate_button',
      mouthStyle: 'gentle_smile',
      specialMark: 'none',
    })
  );
  const faceTexBlink = trackTex(
    createAnimeFaceTexture(eyeHex, hairHex, true, 'face_02_serene_water', {
      eyeStyle: 'kanao_floral',
      browStyle: 'gentle',
      noseStyle: 'delicate_button',
      mouthStyle: 'gentle_smile',
      specialMark: 'none',
    })
  );
  const faceMat = trackMat(
    new THREE.MeshToonMaterial({
      map: faceTexOpen,
      gradientMap: toonGrad,
    })
  );

  // 1. Delicate Tabi Socks & Traditional Woven Straw Zōri Sandals (grounded flush at y = 0)
  [-0.072, 0.072].forEach((fx) => {
    const footGroup = new THREE.Group();
    footGroup.position.set(fx, 0, 0.01);

    const sole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.046, 0.018, 12)),
      sandalStrawMat
    );
    sole.scale.set(0.92, 1.0, 1.85);
    sole.position.set(0, 0.009, 0.022);

    const tabiFoot = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.036, 0.075, 5, 10)),
      whiteClothMat
    );
    tabiFoot.rotation.x = Math.PI / 2;
    tabiFoot.scale.set(1.0, 1.0, 0.68);
    tabiFoot.position.set(0, 0.032, 0.026);

    const ankle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.034, 0.036, 0.09, 10)),
      whiteClothMat
    );
    ankle.position.set(0, 0.072, -0.006);

    [-1, 1].forEach((s) => {
      const strap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.011, 0.011, 0.078)),
        hanaoMat
      );
      strap.position.set(s * 0.016, 0.045, 0.038);
      strap.rotation.set(0.18, s * 0.34, 0);
      footGroup.add(strap);
    });

    footGroup.add(sole, tabiFoot, ankle);
    group.add(footGroup);
  });

  // 2. Sculpted Flowing Furisode Lower Kimono Skirt (tapered anime A-line kimono drape)
  const skirtPoints = [
    new THREE.Vector2(0.185, 0.085),
    new THREE.Vector2(0.172, 0.24),
    new THREE.Vector2(0.156, 0.42),
    new THREE.Vector2(0.138, 0.56),
    new THREE.Vector2(0.122, 0.64),
  ];
  const skirtGeo = trackGeo(new THREE.LatheGeometry(skirtPoints, 20));
  skirtGeo.scale(1.04, 1.0, 0.86);
  const skirtMesh = new THREE.Mesh(skirtGeo, kimonoMat);
  group.add(skirtMesh);

  // Subtle pale silk under-kimono hem peeking beneath the purple furisode
  const underHem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.176, 0.184, 0.028, 18, 1, true)),
    sleeveLiningMat
  );
  underHem.scale.set(1.03, 1.0, 0.85);
  underHem.position.y = 0.078;
  group.add(underHem);

  // 3. Articulated Upper Torso Pivot (graceful child proportions + layered kimono neckline + Obi)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.61, 0);
  group.add(torsoPivot);

  const upperPoints = [
    new THREE.Vector2(0.124, 0.0),
    new THREE.Vector2(0.118, 0.09),
    new THREE.Vector2(0.134, 0.21),
    new THREE.Vector2(0.146, 0.31),
    new THREE.Vector2(0.092, 0.365),
    new THREE.Vector2(0.052, 0.39),
  ];
  const upperGeo = trackGeo(new THREE.LatheGeometry(upperPoints, 18));
  upperGeo.scale(1.08, 1.0, 0.78);
  const upperMesh = new THREE.Mesh(upperGeo, kimonoMat);
  torsoPivot.add(upperMesh);

  // Layered white Han-Eri under-collar + crossed left-over-right Kimono Eri lapels
  const neckV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.11, 0.018)), skinMat);
  neckV.position.set(0, 0.355, 0.088);
  neckV.rotation.x = -0.18;
  torsoPivot.add(neckV);

  [-1, 1].forEach((side) => {
    const hanEri = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.022, 0.165, 0.018)),
      whiteClothMat
    );
    hanEri.position.set(side * 0.025, 0.318, 0.102);
    hanEri.rotation.set(-0.16, 0, side * 0.36);

    const eri = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.225, 0.022)),
      kimonoMat
    );
    eri.position.set(side * 0.031, 0.272, 0.108 + (side === -1 ? 0.003 : 0));
    eri.rotation.set(-0.14, 0, side * 0.34);

    torsoPivot.add(hanEri, eri);
  });

  // Ornate Brocade Obi Sash + Braided Obijime Cord + Sculpted Back Butterfly/Taiko Obi Bow
  const obiWrap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.134, 0.142, 0.135, 20)),
    obiMat
  );
  obiWrap.scale.set(1.08, 1.0, 0.84);
  obiWrap.position.y = 0.055;
  torsoPivot.add(obiWrap);

  const obijimeCord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.139, 0.139, 0.016, 20)),
    trackMat(new THREE.MeshToonMaterial({ color: 0xfef08a, gradientMap: toonGrad }))
  );
  obijimeCord.scale.set(1.09, 1.0, 0.85);
  obijimeCord.position.y = 0.055;
  torsoPivot.add(obijimeCord);

  const obidomeClasp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 8, 8)), goldMat);
  obidomeClasp.scale.set(1.3, 0.85, 0.7);
  obidomeClasp.position.set(0, 0.055, 0.122);
  torsoPivot.add(obidomeClasp);

  // Sculpted 3D Back Obi Bow (Chōcho / Bunko-musubi traditional girl's bow + trailing ribbons)
  const backBowGroup = new THREE.Group();
  backBowGroup.position.set(0, 0.07, -0.128);
  const bowCenter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.075, 0.045)), obiMat);
  backBowGroup.add(bowCenter);
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.145, 0.095, 0.032)), obiMat);
    wing.position.set(side * 0.088, 0.02, -0.015);
    wing.rotation.set(0.08, side * 0.24, side * 0.22);

    const ribbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.21, 0.014)), obiMat);
    ribbon.position.set(side * 0.052, -0.105, -0.02);
    ribbon.rotation.set(0.14, 0, side * 0.16);

    backBowGroup.add(wing, ribbon);
  });
  torsoPivot.add(backBowGroup);

  // 4. Sculpted Long Furisode Sleeves (Tamoto) & Serene Folded Hands in Front of Obi
  const sleeveShape = new THREE.Shape();
  sleeveShape.moveTo(-0.045, 0.02);
  sleeveShape.lineTo(0.058, 0.02);
  sleeveShape.lineTo(0.072, -0.34);
  sleeveShape.quadraticCurveTo(0.062, -0.38, 0.022, -0.38);
  sleeveShape.lineTo(-0.064, -0.37);
  sleeveShape.quadraticCurveTo(-0.092, -0.36, -0.086, -0.31);
  sleeveShape.lineTo(-0.062, 0.02);
  sleeveShape.closePath();
  const furisodeWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(sleeveShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  furisodeWingGeo.translate(0, 0, -0.012);

  [-1, 1].forEach((side) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.158, 0.325, 0.005);

    const shoulder = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 10, 10)), kimonoMat);
    armGroup.add(shoulder);

    // Upper arm angled gracefully forward-inward so hands rest serenely together in front of the Obi
    const upperArm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.054, 0.19, 10)),
      kimonoMat
    );
    upperArm.position.set(side * 0.018, -0.095, 0.032);
    upperArm.rotation.set(-0.34, 0, side * 0.16);
    armGroup.add(upperArm);

    // Forearm & delicate sleeve cuff folding gently across front waist
    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.175, 10)),
      kimonoMat
    );
    forearm.position.set(-side * 0.042, -0.205, 0.115);
    forearm.rotation.set(-0.95, 0, -side * 0.72);
    armGroup.add(forearm);

    const cuffLining = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 10)),
      sleeveLiningMat
    );
    cuffLining.position.set(-side * 0.105, -0.232, 0.155);
    cuffLining.rotation.set(-0.95, 0, -side * 0.72);
    armGroup.add(cuffLining);

    // Delicate anime hand resting gently in front of the Obi
    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 10)), skinMat);
    hand.scale.set(0.95, 0.68, 1.15);
    hand.position.set(-side * 0.132, -0.242, 0.172);
    armGroup.add(hand);

    // Flowing Long Furisode Sleeve Wing (Tamoto) draping down from shoulder/arm
    const sleeveWing = new THREE.Mesh(furisodeWingGeo, kimonoMat);
    sleeveWing.position.set(side * 0.022, -0.06, 0.042);
    sleeveWing.rotation.set(-0.08, side * 0.42, side * 0.12);
    armGroup.add(sleeveWing);

    torsoPivot.add(armGroup);
  });

  // 5. Anatomical Neck & Sculpted Demon Slayer Anime Head (exact Ufotable curvature + cel outline!)
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.044, 0.115, 12)), skinMat);
  neck.position.set(0, 0.422, 0.004);
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.562, 0.008);
  torsoPivot.add(headPivot);

  // Scale sculpted anime head to refined youthful Demon Slayer twin proportion (~0.82 of adult head)
  const headScale = 0.82;
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.scale.setScalar(headScale);
  headMesh.position.y = 0.018;
  const headOutline = new THREE.Mesh(headOutlineGeo, outlineMat);
  headOutline.scale.setScalar(headScale);
  headOutline.position.y = 0.018;
  headPivot.add(headMesh, headOutline);

  // Subtle sculpted anime ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 8, 8)), skinMat);
    ear.scale.set(0.48, 1.15, 0.72);
    ear.position.set(side * 0.144, -0.002, -0.008);
    headPivot.add(ear);
  });

  // 6. Iconic Demon Slayer Traditional Bob Haircut (Okappa — Kanata white / Kiriya black)
  const hairGroup = new THREE.Group();
  headPivot.add(hairGroup);

  // Smooth glossy crown dome hugging upper skull
  const crownCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.168, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  crownCap.scale.set(0.96, 1.03, 1.03);
  crownCap.position.set(0, 0.024, -0.006);
  hairGroup.add(crownCap);

  // Rounded bobbed back hair mass (sleek tapered curve ending cleanly at jawline)
  const backBobPoints = [
    new THREE.Vector2(0.144, -0.145),
    new THREE.Vector2(0.172, -0.08),
    new THREE.Vector2(0.178, 0.01),
    new THREE.Vector2(0.166, 0.095),
    new THREE.Vector2(0.118, 0.155),
  ];
  const backBobGeo = trackGeo(
    new THREE.LatheGeometry(backBobPoints, 18, Math.PI * 0.42, Math.PI * 1.16)
  );
  backBobGeo.scale(0.98, 1.0, 1.02);
  const backBob = new THREE.Mesh(backBobGeo, hairMat);
  backBob.position.set(0, 0.016, -0.008);
  hairGroup.add(backBob);

  // Crisp straight-cut Okappa forehead bangs (7 sculpted anime fringe locks curving neatly over brow!)
  const bangAngles = [-0.56, -0.37, -0.18, 0.0, 0.18, 0.37, 0.56];
  const bangGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.105, 0.022));
  bangAngles.forEach((ang, bi) => {
    const lock = new THREE.Mesh(bangGeo, hairMat);
    const rad = 0.154;
    lock.position.set(
      Math.sin(ang) * rad,
      0.088 - Math.abs(ang) * 0.012,
      Math.cos(ang) * rad * 0.96
    );
    lock.rotation.set(-0.22, ang, -ang * 0.12);
    lock.scale.set(bi === 3 ? 1.12 : 0.96, bi === 0 || bi === 6 ? 1.14 : 0.94, 1.0);
    hairGroup.add(lock);
  });

  // Chin-length curved cheek-framing Hime/Okappa side locks hugging both cheeks cleanly
  const sideLockGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.245, 0.068));
  [-1, 1].forEach((side) => {
    const sideLock = new THREE.Mesh(sideLockGeo, hairMat);
    sideLock.position.set(side * 0.148, -0.026, 0.036);
    sideLock.rotation.set(0.05, side * 0.28, -side * 0.08);
    hairGroup.add(sideLock);

    const lowerTip = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.032, 0.072, 6)),
      hairMat
    );
    lowerTip.rotation.x = Math.PI;
    lowerTip.rotation.z = side * 0.18;
    lowerTip.position.set(side * 0.138, -0.155, 0.046);
    hairGroup.add(lowerTip);
  });

  // 7. Signature Wisteria Blossom Kanzashi Hairpin (exact Demon Slayer Final Selection Twin ornament!)
  const kanzashiGroup = new THREE.Group();
  kanzashiGroup.position.set(pinSide * 0.145, 0.075, 0.062);
  kanzashiGroup.rotation.set(0.08, pinSide * 0.55, -pinSide * 0.18);

  const petalMatA = trackMat(
    new THREE.MeshToonMaterial({ color: 0xc084fc, gradientMap: toonGrad })
  );
  const petalMatB = trackMat(
    new THREE.MeshToonMaterial({ color: 0xe9d5ff, gradientMap: toonGrad })
  );
  const pinCenter = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 8, 8)), goldMat);
  kanzashiGroup.add(pinCenter);
  for (let p = 0; p < 5; p++) {
    const pa = (p / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.018, 8, 8)),
      p % 2 === 0 ? petalMatA : petalMatB
    );
    petal.scale.set(1.25, 0.72, 0.52);
    petal.position.set(Math.cos(pa) * 0.024, Math.sin(pa) * 0.024, 0.004);
    petal.rotation.z = pa;
    kanzashiGroup.add(petal);
  }
  // 3 delicate dangling wisteria silk droplets
  [-0.014, 0, 0.014].forEach((ox, idx) => {
    const dropLen = idx === 1 ? 0.082 : 0.062;
    const drop = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.0095, dropLen, 6)),
      idx === 1 ? petalMatB : petalMatA
    );
    drop.rotation.x = Math.PI;
    drop.position.set(ox, -0.028 - dropLen * 0.5, 0.004);
    kanzashiGroup.add(drop);
  });
  hairGroup.add(kanzashiGroup);

  return {
    group,
    headPivot,
    torsoPivot,
    faceMat,
    faceTexOpen,
    faceTexBlink,
  };
}

// ============================================================================
// HARMONIOUS PAINTERLY WISTERIA TREE BUILDERS (MATCHING OPENWORLD3D TREES)
// ============================================================================
function createWisteriaRacemeCurtainTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, 512, 512);

  // Exact same painterly wisteria palette as createTreeFoliageTexture('wisteria') in textures.ts
  const pal = ['#3b0764', '#581c87', '#7e22ce', '#a855f7', '#c084fc', '#ede9fe'];

  // Soft dense upper canopy transition band along top edge so racemes emerge organically from boughs
  const topClusterCount = 26;
  for (let i = 0; i < topClusterCount; i++) {
    const cx = (i / topClusterCount) * 512 + Math.sin(i * 17.3) * 8;
    const cy = 22 + (i % 3) * 12;
    const r = 24 + (i % 4) * 7;
    ctx.fillStyle = pal[i % 3];
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 13 varied-length hanging tapered Wisteria blossom racemes (Fuji-dana curtains) with airy gaps between strands
  const strandCount = 13;
  for (let s = 0; s < strandCount; s++) {
    const h1 = ((Math.sin(s * 71.3 + 4.2) * 43758.5) % 1 + 1) % 1;
    const h2 = ((Math.cos(s * 39.7 + 9.1) * 28461.1) % 1 + 1) % 1;
    const baseX = (s + 0.5) * (512 / strandCount) + (h1 - 0.5) * 14;
    const strandLen = 250 + h2 * 225;
    const topWidth = 17 + h1 * 8;

    // Delicate trailing stem spine
    ctx.strokeStyle = 'rgba(59, 7, 100, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(baseX, 8);
    ctx.quadraticCurveTo(baseX + (h1 - 0.5) * 18, strandLen * 0.5, baseX + (h2 - 0.5) * 12, strandLen);
    ctx.stroke();

    // Layered painterly flower buds from deep violet crown down to soft luminous lavender-white tips
    const budCount = Math.floor(strandLen / 11);
    for (let b = 0; b < budCount; b++) {
      const t = b / Math.max(1, budCount - 1);
      const swayX = Math.sin(t * Math.PI) * (h1 - 0.5) * 14;
      const py = 16 + t * (strandLen - 16);
      const halfW = topWidth * (1 - t * 0.78);
      const petalR = 7.8 * (1 - t * 0.45);

      const palIdx =
        t < 0.22 ? 1 : t < 0.48 ? 2 : t < 0.72 ? 3 : t < 0.9 ? 4 : 5;

      // Shadowed inner bud
      ctx.fillStyle = pal[Math.max(0, palIdx - 1)];
      ctx.beginPath();
      ctx.ellipse(baseX + swayX, py + 2, petalR * 1.05, petalR * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flanking sunlit wisteria blossom petals
      [-1, 1].forEach((side) => {
        const px = baseX + swayX + side * halfW * (0.45 + ((b * 13 + s) % 5) * 0.12);
        ctx.fillStyle = side > 0 ? pal[Math.min(5, palIdx + 1)] : pal[palIdx];
        ctx.beginPath();
        ctx.ellipse(
          px,
          py + side * 2,
          petalR * 0.92,
          petalR * 1.25,
          side * 0.28,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });

      // Occasional pale pearl highlight fleck
      if (b % 3 === 1) {
        ctx.fillStyle = '#f5f3ff';
        ctx.beginPath();
        ctx.arc(baseX + swayX + (b % 2 === 0 ? 3 : -3), py - 1, petalR * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(4, maxAniso || 2);
  tex.needsUpdate = true;
  return tex;
}

function mergeWisteriaParts(
  parts: THREE.BufferGeometry[],
  withCanopyAO: boolean,
  minY = 4.2,
  maxY = 8.4,
  organicPerturb = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const spanY = Math.max(0.5, maxY - minY);

  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      let px = pos.getX(i);
      let py = pos.getY(i);
      let pz = pos.getZ(i);
      if (organicPerturb > 0) {
        const n =
          Math.sin(px * 1.9 + py * 1.5 + pz * 1.7) * 0.65 +
          Math.cos(px * 3.1 - pz * 2.5 + py * 1.1) * 0.35;
        px += n * organicPerturb;
        py += Math.sin(px * 1.4 - pz * 1.6) * organicPerturb * 0.42;
        pz += Math.cos(pz * 2.0 + py * 1.3) * organicPerturb;
      }
      positions.push(px, py, pz);
      normals.push(norm ? norm.getX(i) : 0, norm ? norm.getY(i) : 1, norm ? norm.getZ(i) : 0);
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);

      if (withCanopyAO) {
        const hNorm = Math.max(0, Math.min(1, (py - minY) / spanY));
        const ny = norm ? norm.getY(i) : 0.3;
        const radial = Math.hypot(px, pz);
        // Same natural top-lit / bottom-shaded AO balance as OpenWorld3D oak & sakura canopies
        const shade =
          0.62 +
          hNorm * 0.32 +
          Math.max(-0.14, ny * 0.16) +
          Math.min(0.12, radial * 0.025);
        colors.push(
          Math.min(1.12, shade * 1.0),
          Math.min(1.1, shade * 0.96),
          Math.min(1.14, shade * 1.04)
        );
      }
    }
    if (g !== raw) g.dispose();
    raw.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (withCanopyAO) {
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  if (organicPerturb > 0) {
    merged.computeVertexNormals();
  }
  return merged;
}

function buildGnarledWisteriaTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Flared root buttress grounded -0.45m below surface so trees sit flush even on slopes
  const rootBase = new THREE.CylinderGeometry(0.62, 0.95, 1.35, 7);
  rootBase.translate(0, 0.22, 0);
  parts.push(rootBase);

  // Gently curving lower & upper main trunk segments (authentic gnarled Japanese Fuji trunk)
  const lowerTrunk = new THREE.CylinderGeometry(0.48, 0.65, 2.8, 7);
  lowerTrunk.rotateZ(0.055);
  lowerTrunk.translate(0.08, 2.05, 0.03);
  parts.push(lowerTrunk);

  const upperTrunk = new THREE.CylinderGeometry(0.36, 0.5, 2.35, 7);
  upperTrunk.rotateZ(-0.07);
  upperTrunk.rotateX(0.04);
  upperTrunk.translate(0.05, 4.35, 0.06);
  parts.push(upperTrunk);

  // 4 spreading gnarled upper boughs + forked sub-boughs anchored cleanly at their base inside upperTrunk
  const boughConfigs: Array<[number, number, number, number]> = [
    [0.3, 0.72, 3.05, 4.95],
    [1.85, 0.66, 2.95, 5.1],
    [3.4, 0.76, 3.15, 4.88],
    [4.95, 0.68, 2.9, 5.05],
  ];
  boughConfigs.forEach(([yaw, tilt, len, startY], idx) => {
    const b = new THREE.CylinderGeometry(0.14, 0.3, len, 6);
    b.translate(0, len * 0.5 - 0.14, 0);
    b.rotateZ(tilt);
    b.rotateY(yaw);
    b.translate(0.04, startY, 0.04);
    parts.push(b);

    // Secondary forked twig continuing outward to visibly hold the umbrella boughs
    const sinT = Math.sin(tilt);
    const cosT = Math.cos(tilt);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const tipX = 0.04 + -(len - 0.35) * sinT * cosY;
    const tipY = startY + (len - 0.35) * cosT;
    const tipZ = 0.04 + (len - 0.35) * sinT * sinY;
    const subLen = 1.65;
    const subTilt = tilt + 0.32;
    const subYaw = yaw + (idx % 2 === 0 ? 0.38 : -0.38);
    const sb = new THREE.CylinderGeometry(0.06, 0.13, subLen, 5);
    sb.translate(0, subLen * 0.5 - 0.1, 0);
    sb.rotateZ(subTilt);
    sb.rotateY(subYaw);
    sb.translate(tipX, tipY, tipZ);
    parts.push(sb);
  });

  return mergeWisteriaParts(parts, false);
}

function createWisteriaBoughSprayGeometry(
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  yaw: number,
  pitch: number
): THREE.BufferGeometry {
  // 2 arched intersecting 3D leaf-spray planes per bough cluster (low triangle cost, crisp 3D volume)
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let cursor = 0;

  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  for (let p = 0; p < 2; p++) {
    const pAngle = p * Math.PI * 0.5 + (p === 1 ? 0.25 : -0.15);
    const cosP = Math.cos(pAngle);
    const sinP = Math.sin(pAngle);
    const halfW = radius;
    const midH = radius * 0.34;
    const botH = -radius * 0.14;
    const archReach = radius * 0.85;

    const pts: Array<[number, number, number, number, number, number, number]> = [
      // Back-base, center-crest, front-tip across curved leaf spray
      [-halfW * 0.72, botH, -archReach * 0.65, 0.0, 0.0, 0.0, 0.88],
      [halfW * 0.72, botH, -archReach * 0.65, 1.0, 0.0, 0.0, 0.88],
      [-halfW, midH, 0.0, 0.0, 0.5, 0.0, 1.0],
      [halfW, midH, 0.0, 1.0, 0.5, 0.0, 1.0],
      [-halfW * 0.68, botH, archReach * 0.82, 0.0, 1.0, 0.0, 0.86],
      [halfW * 0.68, botH, archReach * 0.82, 1.0, 1.0, 0.0, 0.86],
    ];

    for (let k = 0; k < pts.length; k++) {
      const [lx, ly, lz, u, v, nxBase, nyBase] = pts[k];
      const rx = lx * cosP - lz * sinP;
      const rz = lx * sinP + lz * cosP;
      vPos.set(rx, ly, rz).applyQuaternion(quat);
      vNorm.set(nxBase, nyBase, 0.22).normalize().applyQuaternion(quat);
      positions.push(cx + vPos.x, cy + vPos.y, cz + vPos.z);
      normals.push(vNorm.x, vNorm.y, vNorm.z);
      uvs.push(u, v);
    }

    indices.push(
      cursor, cursor + 1, cursor + 2,
      cursor + 1, cursor + 3, cursor + 2,
      cursor + 2, cursor + 3, cursor + 4,
      cursor + 3, cursor + 5, cursor + 4
    );
    cursor += 6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildLayeredWisteriaCanopyGeo(): THREE.BufferGeometry {
  // Airy 3D arched leaf & wisteria blossom bough clusters anchored onto boughs (~112 tris total)
  const clusters: Array<[number, number, number, number, number, number]> = [
    [0.0, 7.35, 0.0, 2.35, 0.1, 0.08],
    [1.75, 6.85, 1.15, 2.05, 0.8, 0.22],
    [-1.85, 6.9, 1.05, 2.05, 2.1, 0.2],
    [1.1, 6.75, -1.85, 2.0, -0.9, 0.24],
    [-1.65, 6.8, -1.55, 1.95, -2.3, 0.22],
    [2.75, 6.45, -0.45, 1.75, 0.3, 0.3],
    [-2.7, 6.5, -0.35, 1.75, 3.1, 0.28],
    [0.25, 6.55, 2.45, 1.85, 1.4, 0.26],
    [-0.35, 6.48, -2.5, 1.8, -1.6, 0.28],
    [0.85, 7.85, 0.45, 1.65, 0.6, 0.12],
    [-0.8, 7.9, -0.5, 1.6, 2.5, 0.14],
    [2.1, 6.6, 2.1, 1.68, 0.78, 0.25],
    [-2.15, 6.62, 2.05, 1.68, 2.35, 0.25],
    [0.05, 8.2, 0.05, 1.4, 1.9, 0.05],
  ];
  const parts = clusters.map(([x, y, z, rad, yaw, pitch]) =>
    createWisteriaBoughSprayGeometry(x, y, z, rad, yaw, pitch)
  );
  return mergeWisteriaParts(parts, true, 5.2, 8.6, 0);
}

function buildWisteriaRacemeCurtainsGeo(): THREE.BufferGeometry {
  // 2 concentric scalloped hanging blossom curtains draping gracefully beneath the umbrella crown
  const rings: Array<[number, number, number, number, number]> = [
    [4.25, 3.75, 3.25, 4.95, 0.0], // Outer wide cascading blossom veil
    [2.85, 2.45, 2.85, 4.75, 0.45], // Inner staggered deeper blossom veil
  ];
  const parts = rings.map(([rTop, rBot, h, centerY, rotY]) => {
    const c = new THREE.CylinderGeometry(rTop, rBot, h, 14, 2, true);
    const pos = c.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      // Organic undulating radius & soft lower scallop matching real draped wisteria curtains
      const wave = 1.0 + Math.sin(ang * 5 + rotY * 4) * 0.11 + Math.cos(ang * 3) * 0.06;
      const lowerFactor = vy < 0 ? 1.0 : 0.0;
      const droop = lowerFactor * Math.sin(ang * 6 + rotY * 3) * 0.28;
      pos.setXYZ(i, vx * wave, vy + droop, vz * wave);
    }
    c.rotateY(rotY);
    c.translate(0, centerY, 0);
    return c;
  });
  return mergeWisteriaParts(parts, true, 3.1, 6.7, 0);
}

/**
 * Constructs the Final Selection Wisteria Sanctuary Courtyard (1.5 km East of Vila Nishijin)
 * AND the 800m × 800m Exam Forest completely enclosed by high-performance InstancedMesh Wisteria Trees!
 */
export function buildFinalSelectionWorld(
  scene: THREE.Scene,
  groundHeightAt: (x: number, z: number) => number,
  addCircleCollider: (x: number, z: number, radius: number, kind?: 'wall' | 'building' | 'solid') => void,
  maxAniso: number
): FinalSelectionWorldResult {
  const root = new THREE.Group();
  root.name = 'FinalSelectionWorld';
  const staticBatch = new THREE.Group();
  root.add(staticBatch);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const rockTex = trackTex(createNaturalRockTexture(maxAniso));
  const barkTex = trackTex(createTreeBarkTexture(maxAniso, undefined, 'sakura'));
  const wisteriaFoliageTex = trackTex(createTreeLeafClusterTexture('wisteria', maxAniso));
  const wisteriaCurtainTex = trackTex(createWisteriaRacemeCurtainTexture(maxAniso));
  const toonGrad = trackTex(createAnimeToonGradient());

  const stoneMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x625f70, map: rockTex }));
  const darkWoodMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x3b2c35, map: barkTex }));
  const lanternMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf5f3ff,
      map: createChochinLanternTexture('wisteria'),
    })
  );
  const barrierMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // 1. Wisteria Sanctuary Courtyard at (2500, 0)
  const cx = FINAL_SELECTION_COURTYARD.x;
  const cz = FINAL_SELECTION_COURTYARD.z;
  const cy = groundHeightAt(cx, cz);

  const courtyardDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(15.5, 16.4, 0.16, 28)),
    stoneMat
  );
  courtyardDisc.position.set(cx, cy + 0.05, cz);
  staticBatch.add(courtyardDisc);

  // Ceremonial Stone Steps leading East into the Wisteria Exam Gate (x = 2520)
  const gateWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28.0, 0.14, 7.2)), stoneMat);
  gateWalk.position.set(cx + 12.0, cy + 0.05, cz);
  staticBatch.add(gateWalk);

  // Grand Wisteria Torii Entrance Arch at x = 2520
  const gateY = groundHeightAt(FINAL_SELECTION_GATE_X, 0);
  [-4.6, 4.6].forEach((gz) => {
    const pillar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.56, 7.4, 10)),
      darkWoodMat
    );
    pillar.position.set(FINAL_SELECTION_GATE_X, gateY + 3.7, gz);
    staticBatch.add(pillar);
    addCircleCollider(FINAL_SELECTION_GATE_X, gz, 0.72, 'solid');
  });
  const topBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.72, 13.8)), darkWoodMat);
  topBeam.position.set(FINAL_SELECTION_GATE_X, gateY + 7.25, 0);
  staticBatch.add(topBeam);
  const subBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.45, 11.4)), darkWoodMat);
  subBeam.position.set(FINAL_SELECTION_GATE_X, gateY + 5.95, 0);
  staticBatch.add(subBeam);

  // Ornate Wisteria Paper Lantern Posts (Tōrō) flanking courtyard & gate
  const lanternBaseGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.28, 0.56));
  const lanternPostGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.18, 2.95, 8));
  const lanternArmGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.12, 0.12));
  const lanternRoofGeo = trackGeo(new THREE.ConeGeometry(0.52, 0.28, 4));
  const lanternCapGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.07, 10));
  const wisteriaChochinPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const bulge = Math.sin(t * Math.PI);
    wisteriaChochinPts.push(new THREE.Vector2(0.17 + bulge * 0.12, (t - 0.5) * 0.6));
  }
  const lanternBulbGeo = trackGeo(new THREE.LatheGeometry(wisteriaChochinPts, 12));
  [
    [cx - 10, -4.8],
    [cx - 10, 4.8],
    [cx + 1.5, -5.8],
    [cx + 1.5, 5.8],
    [FINAL_SELECTION_GATE_X - 3.5, -5.2],
    [FINAL_SELECTION_GATE_X - 3.5, 5.2],
  ].forEach(([lx, lz]) => {
    const ly = groundHeightAt(lx, lz);
    const lBase = new THREE.Mesh(lanternBaseGeo, stoneMat);
    lBase.position.set(lx, ly + 0.14, lz);
    staticBatch.add(lBase);
    const post = new THREE.Mesh(lanternPostGeo, darkWoodMat);
    post.position.set(lx, ly + 1.62, lz);
    staticBatch.add(post);
    const arm = new THREE.Mesh(lanternArmGeo, darkWoodMat);
    arm.position.set(lx, ly + 3.08, lz);
    staticBatch.add(arm);
    const roof = new THREE.Mesh(lanternRoofGeo, darkWoodMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(lx, ly + 3.3, lz);
    staticBatch.add(roof);
    const cTop = new THREE.Mesh(lanternCapGeo, darkWoodMat);
    cTop.position.set(lx, ly + 2.94, lz);
    staticBatch.add(cTop);
    const bulb = new THREE.Mesh(lanternBulbGeo, lanternMat);
    bulb.position.set(lx, ly + 2.64, lz);
    staticBatch.add(bulb);
    const cBot = new THREE.Mesh(lanternCapGeo, darkWoodMat);
    cBot.position.set(lx, ly + 2.34, lz);
    staticBatch.add(cBot);
    addCircleCollider(lx, lz, 0.38, 'solid');
  });

  // Dynamic Wisteria Mist Gate Barrier (visible & blocks entry when exam is NOT active)
  const gateBarrierGroup = new THREE.Group();
  const barrierPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.6, 5.8)), barrierMat);
  barrierPlane.rotation.y = Math.PI * 0.5;
  barrierPlane.position.set(FINAL_SELECTION_GATE_X, gateY + 2.9, 0);
  gateBarrierGroup.add(barrierPlane);
  root.add(gateBarrierGroup);

  // 2. Two Anime-Faithful Demon Slayer Twin Guide Girls (Kanata — White Bob & Kiriya — Black Bob)
  const twinGirlsGroup = new THREE.Group();
  const leftY = groundHeightAt(FINAL_SELECTION_GIRL_LEFT.x, FINAL_SELECTION_GIRL_LEFT.z);
  const rightY = groundHeightAt(FINAL_SELECTION_GIRL_RIGHT.x, FINAL_SELECTION_GIRL_RIGHT.z);

  const sharedTwinHeadGeo = trackGeo(buildTwinAnimeHeadGeo(0.0));
  const sharedTwinHeadOutlineGeo = trackGeo(buildTwinAnimeHeadGeo(0.0065));

  const girlWhite = buildAnimeTwinGuideGirl({
    isWhiteHair: true,
    hairHex: '#f1f5f9',
    kimonoBaseHex: '#4c1d95',
    kimonoHemHex: '#9333ea',
    blossomHex: '#e9d5ff',
    obiBaseHex: '#e879f9',
    obiAccentHex: '#f5d0fe',
    obiGoldHex: '#fde047',
    pinSide: -1,
    toonGrad,
    headGeo: sharedTwinHeadGeo,
    headOutlineGeo: sharedTwinHeadOutlineGeo,
    maxAniso,
    trackGeo,
    trackMat,
    trackTex,
  });
  girlWhite.group.position.set(FINAL_SELECTION_GIRL_LEFT.x, leftY + 0.11, FINAL_SELECTION_GIRL_LEFT.z);
  girlWhite.group.rotation.y = -Math.PI * 0.5; // Face West toward approaching player
  twinGirlsGroup.add(girlWhite.group);

  const girlBlack = buildAnimeTwinGuideGirl({
    isWhiteHair: false,
    hairHex: '#171821',
    kimonoBaseHex: '#431987',
    kimonoHemHex: '#7e22ce',
    blossomHex: '#d8b4fe',
    obiBaseHex: '#c084fc',
    obiAccentHex: '#ede9fe',
    obiGoldHex: '#facc15',
    pinSide: 1,
    toonGrad,
    headGeo: sharedTwinHeadGeo,
    headOutlineGeo: sharedTwinHeadOutlineGeo,
    maxAniso,
    trackGeo,
    trackMat,
    trackTex,
  });
  girlBlack.group.position.set(FINAL_SELECTION_GIRL_RIGHT.x, rightY + 0.11, FINAL_SELECTION_GIRL_RIGHT.z);
  girlBlack.group.rotation.y = -Math.PI * 0.5;
  twinGirlsGroup.add(girlBlack.group);

  root.add(twinGirlsGroup);

  // 3. HIGH-PERFORMANCE HARMONIOUS INSTANCED WISTERIA TREES
  // Matches the exact bark, painterly foliage, and AO lighting style of OpenWorld3D's forest trees!
  const treeCoords: Array<{ x: number; z: number; scale: number; rot: number }> = [];

  // 3A. Courtyard Wisteria Sanctuary Ring (gap on West approach & East exam gate)
  const courtRingCount = 26;
  for (let i = 0; i < courtRingCount; i++) {
    const a = (i / courtRingCount) * Math.PI * 2;
    const tx = cx + Math.cos(a) * 20.5;
    const tz = cz + Math.sin(a) * 20.5;
    if (Math.abs(tz) < 7.5 && (tx < cx - 10 || tx > cx + 10)) continue;
    treeCoords.push({ x: tx, z: tz, scale: 1.02 + (i % 3) * 0.12, rot: i * 1.1 });
  }

  // 3B. Continuous 800m × 800m Exam Forest Wisteria Perimeter (spacing ~14.5m -> ~224 lush trees!)
  const spacing = 14.5;
  for (let x = FINAL_SELECTION_ARENA_MIN_X; x <= FINAL_SELECTION_ARENA_MAX_X; x += spacing) {
    treeCoords.push({
      x,
      z: FINAL_SELECTION_ARENA_MIN_Z - 2.5,
      scale: 1.12 + Math.abs(Math.sin(x * 0.11)) * 0.28,
      rot: x * 0.31,
    });
    treeCoords.push({
      x,
      z: FINAL_SELECTION_ARENA_MAX_Z + 2.5,
      scale: 1.12 + Math.abs(Math.cos(x * 0.13)) * 0.28,
      rot: x * 0.43,
    });
  }
  for (let z = FINAL_SELECTION_ARENA_MIN_Z + spacing; z < FINAL_SELECTION_ARENA_MAX_Z; z += spacing) {
    if (Math.abs(z) >= 8.2) {
      treeCoords.push({
        x: FINAL_SELECTION_ARENA_MIN_X - 2.5,
        z,
        scale: 1.1 + Math.abs(Math.sin(z * 0.15)) * 0.28,
        rot: z * 0.27,
      });
    }
    treeCoords.push({
      x: FINAL_SELECTION_ARENA_MAX_X + 2.5,
      z,
      scale: 1.12 + Math.abs(Math.cos(z * 0.17)) * 0.28,
      rot: z * 0.37,
    });
  }

  // 3C. Atmospheric interior Exam Forest Wisteria groves
  const interiorCount = 85;
  for (let i = 0; i < interiorCount; i++) {
    const rx =
      FINAL_SELECTION_ARENA_MIN_X +
      42 +
      (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * 720;
    const rz =
      FINAL_SELECTION_ARENA_MIN_Z +
      42 +
      (((Math.sin(i * 78.233 + 1.5) * 43758.5453) % 1 + 1) % 1) * 720;
    if (Math.hypot(rx - FINAL_SELECTION_GATE_X, rz) < 30) continue;
    if (Math.hypot(rx - 3040, rz) < 36) continue;
    treeCoords.push({
      x: rx,
      z: rz,
      scale: 0.96 + (i % 4) * 0.13,
      rot: i * 0.9,
    });
  }

  const totalTrees = treeCoords.length;
  const trunkGeo = trackGeo(buildGnarledWisteriaTrunkGeo());
  const canopyGeo = trackGeo(buildLayeredWisteriaCanopyGeo());
  const racemeGeo = trackGeo(buildWisteriaRacemeCurtainsGeo());

  // Harmonious game-wide textured Lambert materials matching OpenWorld3D oak, pine & sakura trees
  const trunkMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xd8cdd6, // Natural warm cedar-plum bark harmonizing with createTreeBarkTexture
      map: barkTex,
    })
  );
  const canopyMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: wisteriaFoliageTex,
      vertexColors: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    })
  );
  const racemeMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: wisteriaCurtainTex,
      vertexColors: true,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      emissive: 0x3b0764,
      emissiveIntensity: 0.14,
    })
  );

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, totalTrees);
  const racemeInst = new THREE.InstancedMesh(racemeGeo, racemeMat, totalTrees);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  // Subtle, natural tint variations harmonizing with wisteriaFoliageTex (no neon oversaturation!)
  const wisteriaTints = [0xffffff, 0xf3e8ff, 0xe9d5ff, 0xfaf5ff, 0xede9fe];
  const barkTints = [0xffffff, 0xefe7ed, 0xe5dbe2, 0xf4eff2];
  for (let i = 0; i < totalTrees; i++) {
    const t = treeCoords[i];
    const ty = groundHeightAt(t.x, t.z);
    dummy.position.set(t.x, ty, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    canopyInst.setMatrixAt(i, dummy.matrix);
    racemeInst.setMatrixAt(i, dummy.matrix);

    col.setHex(barkTints[i % barkTints.length]);
    trunkInst.setColorAt(i, col);
    col.setHex(wisteriaTints[i % wisteriaTints.length]);
    canopyInst.setColorAt(i, col);
    racemeInst.setColorAt(i, col);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  racemeInst.instanceMatrix.needsUpdate = true;
  if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  if (racemeInst.instanceColor) racemeInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  racemeInst.computeBoundingSphere();
  root.add(trunkInst, canopyInst, racemeInst);

  batchStaticGroupByMaterial(staticBatch);
  scene.add(root);

  let whiteBlinking = false;
  let blackBlinking = false;

  const update = (
    elapsed: number,
    _dt: number,
    examActive: boolean,
    playerX: number,
    playerZ: number
  ) => {
    const dist = Math.hypot(playerX - 2850, playerZ);
    root.visible = dist < 950;
    if (!root.visible) return;

    gateBarrierGroup.visible = !examActive;
    if (!examActive) {
      barrierMat.opacity = 0.22 + Math.sin(elapsed * 2.8) * 0.08;
    }

    // Serene living anime breathing, subtle ceremonial head poise & natural eye blinking
    girlWhite.torsoPivot.position.y = 0.61 + Math.sin(elapsed * 1.9) * 0.004;
    girlBlack.torsoPivot.position.y = 0.61 + Math.sin(elapsed * 1.9 + 0.55) * 0.004;
    girlWhite.headPivot.rotation.z = Math.sin(elapsed * 0.85) * 0.025;
    girlBlack.headPivot.rotation.z = Math.sin(elapsed * 0.85 + 1.2) * 0.025;

    const blinkW = (elapsed % 4.6) > 4.44;
    if (blinkW !== whiteBlinking) {
      whiteBlinking = blinkW;
      girlWhite.faceMat.map = blinkW ? girlWhite.faceTexBlink : girlWhite.faceTexOpen;
      girlWhite.faceMat.needsUpdate = true;
    }
    const blinkB = ((elapsed + 1.9) % 5.1) > 4.94;
    if (blinkB !== blackBlinking) {
      blackBlinking = blinkB;
      girlBlack.faceMat.map = blinkB ? girlBlack.faceTexBlink : girlBlack.faceTexOpen;
      girlBlack.faceMat.needsUpdate = true;
    }
  };

  const dispose = () => {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return {
    root,
    twinGirlsGroup,
    gateBarrierGroup,
    update,
    dispose,
  };
}

// ============================================================================
// 3D KASUGAI CROW COMPANION RIG (FLIES IN WHEN SUMMONED BY PLAYER)
// ============================================================================
export interface KasugaiCrowRig {
  group: THREE.Group;
  summonNearPlayer: (playerPos: THREE.Vector3, playerYaw: number, onArrived: () => void) => void;
  dismiss: () => void;
  isActive: () => boolean;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3, playerYaw: number) => void;
  dispose: () => void;
}

export function createKasugaiCrowRig(scene: THREE.Scene): KasugaiCrowRig {
  const group = new THREE.Group();
  group.name = 'KasugaiCrowCompanion';
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const featherMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x11131a }));
  const beakMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x334155 }));
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const scarfMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x991b1b }));

  const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 10)), featherMat);
  body.scale.set(0.85, 0.78, 1.48);
  group.add(body);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), featherMat);
  head.position.set(0, 0.1, 0.22);
  group.add(head);

  const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.14, 6)), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.085, 0.35);
  group.add(beak);

  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), eyeMat);
    eye.position.set(ex, 0.12, 0.29);
    group.add(eye);
  });

  // Crimson Kisatsutai message band tied around crow neck
  const scarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.022, 6, 12)), scarfMat);
  scarf.rotation.x = Math.PI * 0.5;
  scarf.position.set(0, 0.06, 0.14);
  group.add(scarf);

  const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.025, 0.26)), featherMat);
  tail.position.set(0, 0.02, -0.28);
  tail.rotation.x = -0.15;
  group.add(tail);

  // Articulated flapping wings
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.11, 0.06, 0.02);
  const leftWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.025, 0.22)), featherMat);
  leftWing.position.set(-0.27, 0, 0);
  leftWingPivot.add(leftWing);
  group.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.11, 0.06, 0.02);
  const rightWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.025, 0.22)), featherMat);
  rightWing.position.set(0.27, 0, 0);
  rightWingPivot.add(rightWing);
  group.add(rightWingPivot);

  scene.add(group);

  let mode: 'hidden' | 'approaching' | 'hovering' | 'departing' = 'hidden';
  let timer = 0;
  let arrivedCallback: (() => void) | null = null;
  const startPos = new THREE.Vector3();
  const targetPos = new THREE.Vector3();

  const summonNearPlayer = (
    playerPos: THREE.Vector3,
    playerYaw: number,
    onArrived: () => void
  ) => {
    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    startPos.set(
      playerPos.x + fwdX * 14 + rightX * 8,
      playerPos.y + 11.5,
      playerPos.z + fwdZ * 14 + rightZ * 8
    );
    group.position.copy(startPos);
    group.visible = true;
    mode = 'approaching';
    timer = 0;
    arrivedCallback = onArrived;
  };

  const dismiss = () => {
    if (mode === 'hidden') return;
    mode = 'departing';
    timer = 0;
    arrivedCallback = null;
  };

  const update = (dt: number, elapsed: number, playerPos: THREE.Vector3, playerYaw: number) => {
    if (mode === 'hidden') return;
    const safeDt = Math.min(dt, 0.05);
    timer += safeDt;

    // Wing flap speed faster during flight, gentler while hovering
    const flapFreq = mode === 'hovering' ? 11 : 17;
    const flapAmp = mode === 'hovering' ? 0.55 : 0.78;
    const flap = Math.sin(elapsed * flapFreq) * flapAmp;
    leftWingPivot.rotation.z = flap;
    rightWingPivot.rotation.z = -flap;

    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    targetPos.set(
      playerPos.x + fwdX * 2.15 + rightX * 0.95,
      playerPos.y + 2.15 + Math.sin(elapsed * 3.4) * 0.14,
      playerPos.z + fwdZ * 2.15 + rightZ * 0.95
    );

    if (mode === 'approaching') {
      const dur = 0.85;
      const t = Math.min(1, timer / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      group.position.lerpVectors(startPos, targetPos, ease);
      group.lookAt(playerPos.x, playerPos.y + 1.5, playerPos.z);
      if (t >= 1) {
        mode = 'hovering';
        timer = 0;
        const cb = arrivedCallback;
        arrivedCallback = null;
        cb?.();
      }
    } else if (mode === 'hovering') {
      group.position.lerp(targetPos, Math.min(1, safeDt * 6));
      group.lookAt(playerPos.x, playerPos.y + 1.5, playerPos.z);
    } else if (mode === 'departing') {
      group.position.y += 9.5 * safeDt;
      group.position.x += (fwdX * 7 + rightX * 4) * safeDt;
      group.position.z += (fwdZ * 7 + rightZ * 4) * safeDt;
      group.lookAt(
        group.position.x + fwdX * 4,
        group.position.y + 3,
        group.position.z + fwdZ * 4
      );
      if (timer >= 1.35) {
        mode = 'hidden';
        group.visible = false;
      }
    }
  };

  const dispose = () => {
    scene.remove(group);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return {
    group,
    summonNearPlayer,
    dismiss,
    isActive: () => mode !== 'hidden',
    update,
    dispose,
  };
}

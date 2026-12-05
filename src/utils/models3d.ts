import * as THREE from 'three';
import {
  ANIME_FACE_STYLES,
  AnimeBrowStyleId,
  AnimeEyeStyleId,
  AnimeFaceId,
  AnimeMouthStyleId,
  AnimeNoseStyleId,
  AnimeSpecialMarkId,
  CharacterAppearance,
  EquippedWeaponId,
  getKatanaProceduralSpec,
  HairStyleId,
  KatanaProceduralSpec,
  RuinRank,
  VILLAGER_CLOTHING_STYLES,
  VillagerClothingId,
} from '../types/game';
import { getRuinRankMeta } from './raikoRuinSystem';
import {
  createThunderBladeAuraGroup,
  getCachedThunderBladeAuraTexture,
  updateThunderBladeAuraGroup,
} from './thunderBladeAuraVfx';
import {
  createFlameBladeAuraGroup,
  createWaterBladeAuraGroup,
  getCachedFlameBladeAuraTexture,
  getCachedWaterBladeAuraTexture,
  updateFlameBladeAuraGroup,
  updateWaterBladeAuraGroup,
} from './flameWaterBladeAuraVfx';
import {
  buildBraidedHangingTailGeo,
  buildEllipticalBraidedRingGeo,
  CLOTHING_STORE_HAORIS,
  CLOTHING_STORE_OUTFITS,
  createBraidedCordTexture,
  createHaoriPatternTexture,
  createOutfitFabricTexture,
  createSplitHaoriHalfTexture,
  createStoreObiTexture,
  findDisplayOutfitSpec,
} from './clothingStore3d';
import {
  BreathingTrailPatternStyle,
  createAnimeFaceTexture,
  createAxeBladeTexture,
  createAxeWoodHaftTexture,
  createBlackOutlinedFlameShapeTexture,
  createBlackOutlinedWaterDropTexture,
  createBreathingSlashTrailTexture,
  createDemonSlayerSlashMoteTexture,
  createFistShockwaveTexture,
  createHakamaTrousersTexture,
  createInnerTunicTexture,
  createKakuObiTexture,
  createKatanaBladeTexture,
  createKatanaHiltTexture,
  createKatanaScabbardTexture,
  createKatanaSlashTrailTexture,
  createKatanaTsubaTexture,
  createLanternHaloTexture,
  createOniAnimeFaceTexture,
  createOniBodyTexture,
  createOniOutfitTexture,
  createSoftShadowTexture,
  createSubtleWindArcTexture,
  createVillagerClothingTexture,
  createWaistLanternTexture,
  OniFaceVariant,
  OniOutfitStyle,
} from './textures';
import {
  buildCharacterAnimeHair,
  getAnatomicalHeadSurfacePoint,
  HairHatFitStyle,
} from './animeHairEngine';
import {
  ClothUpdateContext,
  createSeamlessCapeCloth,
  createSeamlessHaoriCloth,
  createSeamlessOniHaoriCloth,
  createSeamlessOniSkirtCloth,
  createSeamlessOniWaistCloth,
  createSeamlessRibbonCloth,
  createSeamlessSkirtCloth,
  createSeamlessSleeveCloth,
  DeformableClothSim,
} from './clothPhysics3d';

/**
 * Second-Order 3-Axis Spring-Damper Physics Node for Hair Locks, Multi-Link Kimono Skirt Panels,
 * Flowing Haori Coattails, Articulated Tamoto Sleeves, Obi Sash Tails, and Scabbard (Saya).
 */
export interface SpringPhysicsNode {
  pivot: THREE.Object3D;
  restRotX: number;
  restRotZ: number;
  restRotY?: number;
  rotX: number;
  rotZ: number;
  rotY?: number;
  velX: number;
  velZ: number;
  velY?: number;
  stiffness: number;
  damping: number;
  windSensitivity: number;
  phaseOffset: number;
  chainOrder?: number; // 0 = root/upper link, 1 = lower tip/hem link (adds wave lag & whip)
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
  minY?: number;
  maxY?: number;
  useTipSkin?: boolean;
  isPonytail?: boolean;
  onStep?: (node: SpringPhysicsNode) => void;
}

export function stepSpringNode(
  node: SpringPhysicsNode,
  targetOffsetX: number,
  targetOffsetZ: number,
  dt: number,
  targetOffsetY = 0
) {
  const totalDt = Math.min(dt, 0.05);
  const subSteps = 3;
  const subDt = totalDt / subSteps;

  const targetX = node.restRotX + targetOffsetX;
  const targetZ = node.restRotZ + targetOffsetZ;
  const restY = node.restRotY ?? 0;
  const targetY = restY + targetOffsetY;

  let curY = node.rotY ?? restY;
  let vY = node.velY ?? 0;

  for (let s = 0; s < subSteps; s++) {
    const forceX = -node.stiffness * (node.rotX - targetX) - node.damping * node.velX;
    const forceZ = -node.stiffness * (node.rotZ - targetZ) - node.damping * node.velZ;
    const forceY = -node.stiffness * 0.85 * (curY - targetY) - node.damping * 0.9 * vY;

    node.velX += forceX * subDt;
    node.velZ += forceZ * subDt;
    vY += forceY * subDt;

    node.rotX += node.velX * subDt;
    node.rotZ += node.velZ * subDt;
    curY += vY * subDt;
  }

  if (node.minX !== undefined && node.rotX < node.minX) {
    node.rotX = node.minX;
    node.velX *= -0.25;
  }
  if (node.maxX !== undefined && node.rotX > node.maxX) {
    node.rotX = node.maxX;
    node.velX *= -0.25;
  }
  if (node.minZ !== undefined && node.rotZ < node.minZ) {
    node.rotZ = node.minZ;
    node.velZ *= -0.25;
  }
  if (node.maxZ !== undefined && node.rotZ > node.maxZ) {
    node.rotZ = node.maxZ;
    node.velZ *= -0.25;
  }
  const minY = node.minY ?? restY - 0.42;
  const maxY = node.maxY ?? restY + 0.42;
  if (curY < minY) {
    curY = minY;
    vY *= -0.24;
  } else if (curY > maxY) {
    curY = maxY;
    vY *= -0.24;
  }

  node.rotY = curY;
  node.velY = vY;

  if (!node.useTipSkin) {
    node.pivot.rotation.x = node.rotX;
    node.pivot.rotation.z = node.rotZ;
    node.pivot.rotation.y = curY;
  }
  if (node.onStep) {
    node.onStep(node);
  }
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedToonGradient: THREE.DataTexture | null = null;
let cachedKatanaTrailTex: THREE.CanvasTexture | null = null;
let cachedKatanaMoteTex: THREE.CanvasTexture | null = null;
let cachedBladeFlameShapeTex: THREE.CanvasTexture | null = null;
let cachedBladeWaterDropTex: THREE.CanvasTexture | null = null;
const cachedBreathingTrailTexMap = new Map<BreathingTrailPatternStyle, THREE.CanvasTexture>();
let cachedFistShockTex: THREE.CanvasTexture | null = null;
let cachedSubtleWindArcTex: THREE.CanvasTexture | null = null;
let cachedVoidBasicMat: THREE.MeshBasicMaterial | null = null;
let cachedInkOutlineMat: THREE.MeshBasicMaterial | null = null;
let cachedSharedWrapsMat: THREE.MeshToonMaterial | null = null;
let cachedSharedSandalMat: THREE.MeshToonMaterial | null = null;
let cachedSharedHanaoMat: THREE.MeshToonMaterial | null = null;
let cachedSharedKamonMat: THREE.MeshToonMaterial | null = null;
let cachedSharedLanternPaperMat: THREE.MeshStandardMaterial | null = null;
let cachedSharedLanternFlameMat: THREE.MeshBasicMaterial | null = null;
let cachedNpcBrassMatGold: THREE.MeshToonMaterial | null = null;
let cachedNpcBrassMatSilver: THREE.MeshToonMaterial | null = null;
const cachedMetsuBackMatByGrad = new Map<string, THREE.MeshToonMaterial>();
let cachedDummyTrailGeo: THREE.BufferGeometry | null = null;
let cachedHiddenDummyMat: THREE.MeshBasicMaterial | null = null;

function markSharedSingleton<T extends THREE.Material>(mat: T): T {
  mat.userData.isSharedSingleton = true;
  return mat;
}

function cloneSharedMaterial<T extends THREE.Material>(mat: T): T {
  const cloned = mat.clone() as T;
  if (cloned.userData) {
    delete cloned.userData.isSharedSingleton;
  }
  return cloned;
}

function getSharedVoidBasicMaterial(): THREE.MeshBasicMaterial {
  if (!cachedVoidBasicMat) {
    cachedVoidBasicMat = markSharedSingleton(new THREE.MeshBasicMaterial({ color: 0x0c0d10 }));
  }
  return cachedVoidBasicMat;
}

function getSharedInkOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!cachedInkOutlineMat) {
    cachedInkOutlineMat = markSharedSingleton(
      new THREE.MeshBasicMaterial({
        color: 0x121016,
        side: THREE.BackSide,
      })
    );
  }
  return cachedInkOutlineMat;
}

function getSharedNpcBrassMaterial(
  toonGrad: THREE.DataTexture,
  isCorpsUniform: boolean
): THREE.MeshToonMaterial {
  if (isCorpsUniform) {
    if (!cachedNpcBrassMatGold) {
      cachedNpcBrassMatGold = markSharedSingleton(
        new THREE.MeshToonMaterial({
          color: 0xf2c94c,
          gradientMap: toonGrad,
        })
      );
    }
    return cachedNpcBrassMatGold;
  }
  if (!cachedNpcBrassMatSilver) {
    cachedNpcBrassMatSilver = markSharedSingleton(
      new THREE.MeshToonMaterial({
        color: 0xd4d4d8,
        gradientMap: toonGrad,
      })
    );
  }
  return cachedNpcBrassMatSilver;
}

function getSharedMetsuBackMaterial(toonGrad: THREE.DataTexture): THREE.MeshToonMaterial {
  const key = toonGrad.uuid;
  let mat = cachedMetsuBackMatByGrad.get(key);
  if (!mat) {
    mat = markSharedSingleton(
      new THREE.MeshToonMaterial({
        map: getSharedMetsuBackTexture(),
        gradientMap: toonGrad,
        transparent: true,
        alphaTest: 0.14,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    cachedMetsuBackMatByGrad.set(key, mat);
  }
  return mat;
}

function getSharedDummyTrailGeo(): THREE.BufferGeometry {
  if (!cachedDummyTrailGeo) {
    cachedDummyTrailGeo = new THREE.BufferGeometry();
  }
  return cachedDummyTrailGeo;
}

function getSharedHiddenDummyMat(): THREE.MeshBasicMaterial {
  if (!cachedHiddenDummyMat) {
    cachedHiddenDummyMat = markSharedSingleton(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
  }
  return cachedHiddenDummyMat;
}

function getSharedWrapsMaterial(toonGrad: THREE.DataTexture): THREE.MeshToonMaterial {
  if (!cachedSharedWrapsMat) {
    cachedSharedWrapsMat = markSharedSingleton(
      new THREE.MeshToonMaterial({
        color: 0xf1efe9,
        gradientMap: toonGrad,
      })
    );
  }
  return cachedSharedWrapsMat;
}

function getSharedSandalMaterial(toonGrad: THREE.DataTexture): THREE.MeshToonMaterial {
  if (!cachedSharedSandalMat) {
    cachedSharedSandalMat = markSharedSingleton(
      new THREE.MeshToonMaterial({
        color: 0xcfc6b2,
        gradientMap: toonGrad,
      })
    );
  }
  return cachedSharedSandalMat;
}

function getSharedHanaoMaterial(toonGrad: THREE.DataTexture): THREE.MeshToonMaterial {
  if (!cachedSharedHanaoMat) {
    cachedSharedHanaoMat = markSharedSingleton(
      new THREE.MeshToonMaterial({
        color: 0x2e2320,
        gradientMap: toonGrad,
      })
    );
  }
  return cachedSharedHanaoMat;
}

function getSharedKamonMaterial(toonGrad: THREE.DataTexture): THREE.MeshToonMaterial {
  if (!cachedSharedKamonMat) {
    cachedSharedKamonMat = markSharedSingleton(
      new THREE.MeshToonMaterial({
        color: 0xe7e3dc,
        gradientMap: toonGrad,
      })
    );
  }
  return cachedSharedKamonMat;
}

function getSharedShadowTexture(): THREE.CanvasTexture {
  if (!cachedShadowTex) {
    cachedShadowTex = createSoftShadowTexture();
  }
  return cachedShadowTex;
}

function getSharedKatanaTrailTexture(): THREE.CanvasTexture {
  if (!cachedKatanaTrailTex) {
    cachedKatanaTrailTex = createKatanaSlashTrailTexture();
  }
  return cachedKatanaTrailTex;
}

function getSharedKatanaMoteTexture(): THREE.CanvasTexture {
  if (!cachedKatanaMoteTex) {
    cachedKatanaMoteTex = createDemonSlayerSlashMoteTexture();
  }
  return cachedKatanaMoteTex;
}

function getSharedBladeFlameShapeTexture(): THREE.CanvasTexture {
  if (!cachedBladeFlameShapeTex) {
    cachedBladeFlameShapeTex = createBlackOutlinedFlameShapeTexture();
  }
  return cachedBladeFlameShapeTex;
}

function getSharedBladeWaterDropTexture(): THREE.CanvasTexture {
  if (!cachedBladeWaterDropTex) {
    cachedBladeWaterDropTex = createBlackOutlinedWaterDropTexture();
  }
  return cachedBladeWaterDropTex;
}

function getSharedBreathingTrailTexture(style: BreathingTrailPatternStyle): THREE.CanvasTexture {
  let tex = cachedBreathingTrailTexMap.get(style);
  if (!tex) {
    tex = createBreathingSlashTrailTexture(style);
    cachedBreathingTrailTexMap.set(style, tex);
  }
  return tex;
}

function getSharedFistShockTexture(): THREE.CanvasTexture {
  if (!cachedFistShockTex) {
    cachedFistShockTex = createFistShockwaveTexture();
  }
  return cachedFistShockTex;
}

function getSharedSubtleWindArcTexture(): THREE.CanvasTexture {
  if (!cachedSubtleWindArcTex) {
    cachedSubtleWindArcTex = createSubtleWindArcTexture();
  }
  return cachedSubtleWindArcTex;
}

function getAnimeToonGradient(): THREE.DataTexture {
  if (!cachedToonGradient) {
    const data = new Uint8Array([80, 155, 220, 255]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    cachedToonGradient = tex;
  }
  return cachedToonGradient;
}

interface SharedOrganicGeometries {
  torsoLathe: THREE.LatheGeometry;
  pelvisLathe: THREE.LatheGeometry;
  animeHeadGeo: THREE.SphereGeometry;
  animeHeadOutlineGeo: THREE.SphereGeometry;
  oniHeadGeo: THREE.SphereGeometry;
  oniHeadOutlineGeo: THREE.SphereGeometry;
  neckCyl: THREE.CylinderGeometry;
  shoulderSphere: THREE.SphereGeometry;
  upperArmCaps: THREE.CapsuleGeometry;
  kimonoSleeveCone: THREE.CylinderGeometry;
  forearmCaps: THREE.CapsuleGeometry;
  handSphere: THREE.SphereGeometry;
  thighCone: THREE.CylinderGeometry;
  kneeSphere: THREE.SphereGeometry;
  calfCyl: THREE.CylinderGeometry;
  footCapsule: THREE.CapsuleGeometry;
  curvedHairStrandGeo: THREE.BufferGeometry;
  sharpBladeLockGeo: THREE.BufferGeometry;
  spikyAnimeConeGeo: THREE.BufferGeometry;
  zenitsuBlockLockGeo: THREE.BufferGeometry;
  katanaBladeBokken: THREE.ExtrudeGeometry;
  katanaBladeIron: THREE.ExtrudeGeometry;
  katanaBladeSteel: THREE.ExtrudeGeometry;
  katanaTsubaBambooGeo: THREE.ExtrudeGeometry;
  katanaTsubaMokkoGeo: THREE.ExtrudeGeometry;
  katanaTsubaHexGeo: THREE.ExtrudeGeometry;
  katanaTsubaHexRimGeo: THREE.TorusGeometry;
  katanaTsubaOrnateGeo: THREE.ExtrudeGeometry;
  katanaTsubaRimGeo: THREE.TorusGeometry;
  katanaJewelGeo: THREE.SphereGeometry;
  katanaSeppaGeo: THREE.CylinderGeometry;
  katanaFuchiGeo: THREE.CylinderGeometry;
  katanaCollarRimGeo: THREE.TorusGeometry;
  katanaHabakiCollarGeo: THREE.CylinderGeometry;
  katanaMenukiGeo: THREE.SphereGeometry;
  katanaMekugiPinGeo: THREE.CylinderGeometry;
  katanaTsukaRibGeo: THREE.TorusGeometry;
  katanaPommelBeadGeo: THREE.SphereGeometry;
  katanaPommelRingGeo: THREE.TorusGeometry;
  katanaHiltOvalGeo: THREE.LatheGeometry;
  bambooStaveGeo: THREE.CylinderGeometry;
  shinaiLeatherTipGeo: THREE.CylinderGeometry;
  shinaiMidTieGeo: THREE.CylinderGeometry;
  shinaiKnotGeo: THREE.SphereGeometry;
  shinaiTsuruCordGeo: THREE.CylinderGeometry;
  shinaiStopperGeo: THREE.TorusGeometry;
  axeBladeGeo: THREE.BoxGeometry;
  axeHaftGeo: THREE.CylinderGeometry;
  airShockwaveRingGeo: THREE.RingGeometry;
  steamSphereGeo: THREE.SphereGeometry;
  oniTorsoLathe: THREE.LatheGeometry;
  oniHornCone: THREE.ConeGeometry;
  oniCurvedHornGeo: THREE.BufferGeometry;
  oniEarGeo: THREE.ConeGeometry;
  oniTuskGeo: THREE.ConeGeometry;
  oniClawCone: THREE.ConeGeometry;
  oniPecGeo: THREE.SphereGeometry;
  oniAbGeo: THREE.SphereGeometry;
  oniTrapGeo: THREE.SphereGeometry;
  oniLatGeo: THREE.SphereGeometry;
  oniShimenawaGeo: THREE.TorusGeometry;
  oniOpenVestSideGeo: THREE.CylinderGeometry;
  oniOpenVestBackGeo: THREE.CylinderGeometry;
  oniFullKimonoUpperGeo: THREE.CylinderGeometry;
  oniSlashArcGeo: THREE.RingGeometry;
  oniTelegraphRingGeo: THREE.RingGeometry;
  oniEyeGeo: THREE.SphereGeometry;
  oniDorsalSpikeGeo: THREE.ConeGeometry;
  oniSpiderLegGeo: THREE.BufferGeometry;
  oniShoulderPlateGeo: THREE.CylinderGeometry;
  oniShackleGeo: THREE.CylinderGeometry;
  oniChainLinkGeo: THREE.TorusGeometry;
  oniShadowAuraRingGeo: THREE.RingGeometry;
  lanternCapGeo: THREE.CylinderGeometry;
  lanternBodyGeo: THREE.LatheGeometry;
  lanternRibGeo: THREE.TorusGeometry;
  lanternFlameGeo: THREE.SphereGeometry;
  lanternBeltClipGeo: THREE.BoxGeometry;
  lanternHookRingGeo: THREE.TorusGeometry;
  lanternWireBailGeo: THREE.TorusGeometry;
  lanternBottomFinialGeo: THREE.ConeGeometry;
  lanternVentHoodGeo: THREE.ConeGeometry;
  lanternTasselGeo: THREE.ConeGeometry;
  obiBeltGeo: THREE.CylinderGeometry;
  obijimeCordGeo: THREE.CylinderGeometry;
  obijimeBraidRingGeo: THREE.BufferGeometry;
  frontBraidKnotCoreGeo: THREE.SphereGeometry;
  frontBraidKnotLoopGeo: THREE.TorusGeometry;
  frontBraidTailGeo: THREE.BufferGeometry;
  obiKnotGeo: THREE.ExtrudeGeometry;
  obiTailUpperLGeo: THREE.ExtrudeGeometry;
  obiTailUpperRGeo: THREE.ExtrudeGeometry;
  obiTailTipLGeo: THREE.ExtrudeGeometry;
  obiTailTipRGeo: THREE.ExtrudeGeometry;
  haoriUpperShellGeo: THREE.LatheGeometry;
  haoriFrontPanelGeo: THREE.ExtrudeGeometry;
  haoriSideFlapGeo: THREE.ExtrudeGeometry;
  haoriBackUpperGeo: THREE.ExtrudeGeometry;
  haoriBackLowerGeo: THREE.ExtrudeGeometry;
  tamotoBladeGeo: THREE.ExtrudeGeometry;
  standingCollarGeo: THREE.CylinderGeometry;
  buttonStudGeo: THREE.CylinderGeometry;
  sayaTubeGeo: THREE.CylinderGeometry;
  sayaKoiguchiGeo: THREE.CylinderGeometry;
  sayaKoiguchiRimGeo: THREE.CylinderGeometry;
  sayaMouthVoidGeo: THREE.CylinderGeometry;
  sayaKurikataGeo: THREE.BoxGeometry;
  sayaShitodomeGeo: THREE.TorusGeometry;
  sayaKaerizunoGeo: THREE.BoxGeometry;
  sageoWrapBandGeo: THREE.CylinderGeometry;
  sageoWrapTrimGeo: THREE.CylinderGeometry;
  sayaMidBandGeo: THREE.CylinderGeometry;
  sayaBandRimGeo: THREE.CylinderGeometry;
  sheathedTsubaGeo: THREE.CylinderGeometry;
  sheathedHiltGeo: THREE.LatheGeometry;
  sageoKnotGeo: THREE.SphereGeometry;
  sageoRibbonGeo: THREE.CylinderGeometry;
  sageoSegGeo: THREE.CylinderGeometry;
  sageoJointGeo: THREE.SphereGeometry;
  sageoTasselCapGeo: THREE.CylinderGeometry;
  sageoFusaFringeGeo: THREE.ConeGeometry;
  hakamaBellGeo: THREE.CylinderGeometry;
  katanaHabakiGeo: THREE.BoxGeometry;
  katanaKashiraGeo: THREE.CylinderGeometry;
  sayaKojiriGeo: THREE.CylinderGeometry;
  sayaKojiriCapGeo: THREE.SphereGeometry;
  axeCollarGeo: THREE.CylinderGeometry;
  kyahanWrapGeo: THREE.CylinderGeometry;
  kyahanCordTopGeo: THREE.CylinderGeometry;
  kyahanCordMidGeo: THREE.CylinderGeometry;
  kyahanCordBotGeo: THREE.CylinderGeometry;
  kyahanCrossStrapGeo: THREE.BoxGeometry;
  hakamaThighPuffGeo: THREE.LatheGeometry;
  hakamaKneeCuffGeo: THREE.CylinderGeometry;
  tabiAnkleCuffGeo: THREE.CylinderGeometry;
  warajiSoleGeo: THREE.CylinderGeometry;
  sandalStrapGeo: THREE.BoxGeometry;
  neckVBackdropGeo: THREE.BoxGeometry;
  hanEriGeo: THREE.BoxGeometry;
  kimonoEriGeo: THREE.BoxGeometry;
  beltBuckleGeo: THREE.BoxGeometry;
  beltBuckleCoreGeo: THREE.BoxGeometry;
  beltBuckleProngGeo: THREE.BoxGeometry;
  beltKeeperGeo: THREE.BoxGeometry;
  gakuranCollarGeo: THREE.CylinderGeometry;
  gakuranWhiteTrimGeo: THREE.CylinderGeometry;
  gakuranCollarSlitGeo: THREE.BoxGeometry;
  gakuranBtnGeo: THREE.CylinderGeometry;
  gakuranSmallBtnGeo: THREE.CylinderGeometry;
  gakuranPocketGeo: THREE.BoxGeometry;
  gakuranPocketFlapGeo: THREE.BoxGeometry;
  gakuranHemSkirtGeo: THREE.CylinderGeometry;
  metsuBackPlateGeo: THREE.LatheGeometry;
  elbowSleeveCapGeo: THREE.SphereGeometry;
  innerForearmSleeveGeo: THREE.CylinderGeometry;
  forearmCuffTrimGeo: THREE.CylinderGeometry;
  thumbGeo: THREE.CapsuleGeometry;
  fingerCurlGeo: THREE.BoxGeometry;
  noseBridgeGeo: THREE.ConeGeometry;
  earPinnaGeo: THREE.SphereGeometry;
  earLobeGeo: THREE.SphereGeometry;
  shadowPlane: THREE.PlaneGeometry;
}

let sharedGeo: SharedOrganicGeometries | null = null;

/**
 * Pro Sculpted 3D Anime Head Geometry (40x32 smooth mesh) powered by the EXACT same
 * `getAnatomicalHeadSurfacePoint` function as the 3-layer BOOTH hair engine!
 * Guarantees 100% mathematical congruence between skull, cel outline, face plane, and all 18 hairstyles.
 */
function buildSculptedAnimeHeadGeometry(extraThickness = 0.0): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1.0, 40, 32, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const [hx, hy, hz] = getAnatomicalHeadSurfacePoint(dx, dy, dz, extraThickness);
    // Mesh itself is positioned at y = +0.02 in headGroup
    pos.setXYZ(i, hx, hy - 0.02, hz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Broad monstrous cranium reserved for Demon/Oni rigs so Oni eyes, tusks, and horns keep exact placement.
 */
function buildLegacyOniHeadGeometry(scaleOutline = 1.0): THREE.SphereGeometry {
  const rBase = 0.215 * scaleOutline;
  const geo = new THREE.SphereGeometry(rBase, 28, 24, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const dx = vx / rBase;
    const dy = vy / rBase;
    const dz = vz / rBase;
    const absDx = Math.abs(dx);
    let x = vx;
    let y = vy;
    let z = vz;
    if (dy >= 0) {
      x *= 0.935 - 0.02 * dy * dy;
      y *= 1.035;
      z *= dz > 0 ? (dy < 0.26 ? 0.905 : 0.92) : 1.025;
    } else {
      const absNy = -dy;
      const jawCurve =
        absNy < 0.52
          ? 0.935 - absNy * 0.44
          : Math.max(0.25, 0.706 - (absNy - 0.52) * 0.92);
      const cheek =
        dz > 0.15 && absNy < 0.36
          ? 1.0 + Math.sin((absNy / 0.36) * Math.PI) * 0.038 * absDx
          : 1.0;
      x *= jawCurve * cheek;
      if (dz > 0) {
        z *= Math.max(0.56, 0.905 - absNy * 0.21 + (absNy > 0.5 ? (absNy - 0.5) * 0.08 : 0));
        if (absNy > 0.48) {
          const chinFactor = (absNy - 0.48) / 0.52;
          const centerWeight = Math.max(0, 1.0 - absDx * 1.45);
          y -= chinFactor * 0.042 * rBase * Math.max(0, dz) * (0.65 + 0.35 * centerWeight);
          z += chinFactor * 0.014 * rBase * centerWeight * Math.max(0, dz);
        }
      } else {
        z *= Math.max(0.44, 1.025 - absNy * 0.44);
        if (absNy > 0.55) {
          y += (absNy - 0.55) * 0.018 * rBase * Math.abs(dz);
        }
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedHairStrandGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.09, 0.032),
    new THREE.Vector3(0, -0.21, 0.038),
    new THREE.Vector3(0, -0.33, 0.008),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.068, 8, false);
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    const t = Math.min(1, Math.max(0, -vy / 0.33));
    const volumeBelly = Math.sin(t * Math.PI * 0.82) * (1 - t * 0.52) + 0.38 * (1 - t * t);
    pos.setX(i, pos.getX(i) * volumeBelly * 1.35);
    const centerZ = t < 0.55 ? t * 0.048 : (1 - t) * 0.058;
    pos.setZ(i, centerZ + (pos.getZ(i) - centerZ) * volumeBelly * 0.88);
  }
  tubeGeo.computeVertexNormals();
  return tubeGeo;
}

/**
 * Razor-sharp diamond-faceted anime blade lock (Solo Leveling / Sung Jinwoo, Giyu, Obanai, Megumi, Cha Hae-In).
 * Starts at (0,0,0) and extends along -Y to (0, -0.32, -0.018) with a flat, sharp manhwa/anime V-tip.
 */
function buildSharpBladeLockGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.1, 0.016),
    new THREE.Vector3(0, -0.22, 0.006),
    new THREE.Vector3(0, -0.32, -0.022),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.056, 6, false);
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    const t = Math.min(1, Math.max(0, -vy / 0.32));
    // Wide flat blade in X, thin sharp ridge in Z, tapering to a needle point at t = 1
    const bladeTaper = Math.pow(1 - t, 0.72) * (0.65 + 0.55 * Math.sin(t * Math.PI * 0.75));
    pos.setX(i, pos.getX(i) * bladeTaper * 1.48);
    const curveZ = (1 - t) * t * 0.035 - t * t * 0.022;
    pos.setZ(i, curveZ + (pos.getZ(i) - curveZ) * bladeTaper * 0.46);
  }
  tubeGeo.computeVertexNormals();
  return tubeGeo;
}

/**
 * Bold 5-sided curved anime spike (Rengoku, Sanemi, Sabito, Akaza, Gojo, Hinokami Tanjiro).
 * Extends along -Y from (0,0,0) to (0, -0.34, 0.028) with a thick root and fierce pointed tip.
 */
function buildSpikyAnimeConeGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.11, 0.022),
    new THREE.Vector3(0, -0.23, 0.034),
    new THREE.Vector3(0, -0.34, 0.018),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.074, 5, false);
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    const t = Math.min(1, Math.max(0, -vy / 0.34));
    const spikeTaper = Math.pow(1 - t, 0.82) * (0.85 + 0.35 * Math.sin(t * Math.PI * 0.6));
    pos.setX(i, pos.getX(i) * spikeTaper * 1.28);
    pos.setZ(i, pos.getZ(i) * spikeTaper * 1.05);
  }
  tubeGeo.computeVertexNormals();
  return tubeGeo;
}

/**
 * Chisel-tipped geometric block lock (Zenitsu Agatsuma, Muichiro Tokito, Kanao Hime-cut).
 */
function buildZenitsuBlockLockGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.11, 0.018),
    new THREE.Vector3(0, -0.23, 0.018),
    new THREE.Vector3(0, -0.31, 0.005),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 8, 0.062, 4, false);
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    const t = Math.min(1, Math.max(0, -vy / 0.31));
    // Keeps blocky width until t = 0.82, then bevels sharply like Zenitsu's hair
    const blockProfile = t < 0.82 ? 0.92 + t * 0.18 : Math.max(0.18, (1 - t) * 5.5);
    pos.setX(i, pos.getX(i) * blockProfile * 1.38);
    pos.setZ(i, pos.getZ(i) * blockProfile * 0.62);
  }
  tubeGeo.computeVertexNormals();
  return tubeGeo;
}

function getSharedGeometries(): SharedOrganicGeometries {
  if (sharedGeo) return sharedGeo;

  // Athletic anime humanoid torso with natural waist taper, ribcage expansion, and shoulder slope
  const torsoPoints = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.152, 0.04),
    new THREE.Vector2(0.138, 0.19), // Sculpted anime waist taper
    new THREE.Vector2(0.168, 0.34), // Lower ribcage
    new THREE.Vector2(0.206, 0.50), // Athletic chest / pectorals
    new THREE.Vector2(0.218, 0.61), // Broad deltoid/clavicle line
    new THREE.Vector2(0.135, 0.665), // Trapezius slope
    new THREE.Vector2(0.068, 0.69), // Neck base collar
    new THREE.Vector2(0.01, 0.695),
  ];
  const torsoLathe = new THREE.LatheGeometry(torsoPoints, 18);
  torsoLathe.scale(1.12, 1.0, 0.72);

  // Anatomical pelvis & hip contour
  const pelvisPoints = [
    new THREE.Vector2(0.01, -0.21),
    new THREE.Vector2(0.205, -0.18),
    new THREE.Vector2(0.215, -0.08),
    new THREE.Vector2(0.192, 0.04),
    new THREE.Vector2(0.162, 0.125),
    new THREE.Vector2(0.01, 0.135),
  ];
  const pelvisLathe = new THREE.LatheGeometry(pelvisPoints, 16);
  pelvisLathe.scale(1.06, 1.0, 0.78);

  const animeHeadGeo = buildSculptedAnimeHeadGeometry(0.0);
  const animeHeadOutlineGeo = buildSculptedAnimeHeadGeometry(0.0065);
  const oniHeadGeo = buildLegacyOniHeadGeometry(1.0);
  const oniHeadOutlineGeo = buildLegacyOniHeadGeometry(1.035);

  const neckCyl = new THREE.CylinderGeometry(0.052, 0.066, 0.175, 14);
  const shoulderSphere = new THREE.SphereGeometry(0.088, 12, 10);
  const upperArmCaps = new THREE.CapsuleGeometry(0.062, 0.23, 6, 12);

  const kimonoSleeveCone = new THREE.CylinderGeometry(0.082, 0.155, 0.31, 14, 1, true);
  kimonoSleeveCone.translate(0, -0.155, 0);

  const forearmCaps = new THREE.CapsuleGeometry(0.052, 0.23, 6, 12);
  const handSphere = new THREE.SphereGeometry(0.058, 10, 10);
  handSphere.scale(0.84, 1.18, 0.68);

  const thighCone = new THREE.CylinderGeometry(0.132, 0.098, 0.39, 14);
  thighCone.scale(1.0, 1.0, 0.94);
  const kneeSphere = new THREE.SphereGeometry(0.078, 10, 10);
  const calfCyl = new THREE.CylinderGeometry(0.084, 0.056, 0.37, 14);
  const footCapsule = new THREE.CapsuleGeometry(0.056, 0.145, 6, 10);
  footCapsule.rotateX(Math.PI / 2);
  footCapsule.scale(1.0, 0.65, 1.0);

  const curvedHairStrandGeo = buildCurvedHairStrandGeometry();
  const sharpBladeLockGeo = buildSharpBladeLockGeometry();
  const spikyAnimeConeGeo = buildSpikyAnimeConeGeometry();
  const zenitsuBlockLockGeo = buildZenitsuBlockLockGeometry();

  // Helper to sculpt curved katana blades with normalized [0..1] spine-to-edge UVs
  // so fuller grooves (bo-hi), hamon temper waves, wood grain, and kanji engravings stay razor-sharp.
  const buildCurvedBladeGeometry = (spec: {
    length: number;
    tipStartFrac: number;
    spineBaseX: number;
    spineMidX: number;
    spineTipX: number;
    edgeBaseX: number;
    edgeMidX: number;
    edgeTipX: number;
    tipX: number;
    depth: number;
    bevelThickness: number;
    bevelSize: number;
  }) => {
    const {
      length,
      tipStartFrac,
      spineBaseX,
      spineMidX,
      spineTipX,
      edgeBaseX,
      edgeMidX,
      edgeTipX,
      tipX,
      depth,
      bevelThickness,
      bevelSize,
    } = spec;
    const tipStartY = length * tipStartFrac;
    const midY = length * 0.48;
    const shape = new THREE.Shape();
    shape.moveTo(edgeBaseX, 0);
    shape.quadraticCurveTo(edgeMidX, midY, edgeTipX, tipStartY);
    shape.lineTo(tipX, length);
    shape.lineTo(spineTipX, tipStartY + (length - tipStartY) * 0.16);
    shape.quadraticCurveTo(spineMidX, midY, spineBaseX, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      steps: 1,
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
    });

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const t = Math.max(0, Math.min(1, vy / length));
      const omt = 1 - t;
      const spineX = omt * omt * spineBaseX + 2 * omt * t * spineMidX + t * t * spineTipX;
      const edgeX =
        t <= tipStartFrac
          ? omt * omt * edgeBaseX + 2 * omt * t * edgeMidX + t * t * edgeTipX
          : THREE.MathUtils.lerp(edgeTipX, tipX, (t - tipStartFrac) / (1 - tipStartFrac));
      const width = Math.max(0.006, edgeX - spineX);
      const u = Math.max(0, Math.min(1, (vx - spineX) / width));
      uv.setXY(i, u, t);
    }
    uv.needsUpdate = true;
    geo.center();
    return geo;
  };

  // 1. Katana de Madeira (Red Oak Bokken): Thicker, broader, sturdy carved hardwood with rounded kissaki
  const katanaBladeBokken = buildCurvedBladeGeometry({
    length: 1.08,
    tipStartFrac: 0.935,
    spineBaseX: -0.025,
    spineMidX: -0.017,
    spineTipX: 0.014,
    edgeBaseX: 0.014,
    edgeMidX: 0.026,
    edgeTipX: 0.048,
    tipX: 0.026,
    depth: 0.0145,
    bevelThickness: 0.0045,
    bevelSize: 0.0042,
  });

  // 2. Katana de Ferro (Classic Forged Iron Uchigatana): Authentic medium sori & crisp chu-kissaki
  const katanaBladeIron = buildCurvedBladeGeometry({
    length: 1.15,
    tipStartFrac: 0.922,
    spineBaseX: -0.022,
    spineMidX: -0.012,
    spineTipX: 0.026,
    edgeBaseX: 0.008,
    edgeMidX: 0.025,
    edgeTipX: 0.056,
    tipX: 0.022,
    depth: 0.0075,
    bevelThickness: 0.0032,
    bevelSize: 0.0035,
  });

  // 3. Katana de Aço (Masterwork Tamahagane Nichirin): Longer graceful tachi sweep & elongated o-kissaki
  const katanaBladeSteel = buildCurvedBladeGeometry({
    length: 1.26,
    tipStartFrac: 0.895,
    spineBaseX: -0.024,
    spineMidX: -0.005,
    spineTipX: 0.048,
    edgeBaseX: 0.009,
    edgeMidX: 0.036,
    edgeTipX: 0.082,
    tipX: 0.04,
    depth: 0.0085,
    bevelThickness: 0.0034,
    bevelSize: 0.0036,
  });

  // Helper to build beveled flat Tsuba guards with radial [0..1] planar UVs
  const buildTsubaGeometry = (
    shape: THREE.Shape,
    depth: number,
    bevelThickness: number,
    bevelSize: number,
    uvRadius: number
  ) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
    });
    geo.center();
    geo.rotateX(Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const invDiam = 1 / (uvRadius * 2);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, 0.5 + pos.getX(i) * invDiam, 0.5 + pos.getZ(i) * invDiam);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Tsuba 1 (Bamboo Shinai): Smooth round stitched rawhide leather disc
  const tsubaBambooShape = new THREE.Shape();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = Math.cos(a) * 0.056;
    const py = Math.sin(a) * 0.056;
    if (i === 0) tsubaBambooShape.moveTo(px, py);
    else tsubaBambooShape.lineTo(px, py);
  }
  tsubaBambooShape.closePath();
  const katanaTsubaBambooGeo = buildTsubaGeometry(tsubaBambooShape, 0.011, 0.0022, 0.0022, 0.06);

  // Tsuba 2 (Wood Bokken): 4-lobed clover / quatrefoil Mokko carved oak guard
  const tsubaMokkoShape = new THREE.Shape();
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const r = 0.06 + Math.cos(a * 4) * 0.0095;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) tsubaMokkoShape.moveTo(px, py);
    else tsubaMokkoShape.lineTo(px, py);
  }
  tsubaMokkoShape.closePath();
  const katanaTsubaMokkoGeo = buildTsubaGeometry(tsubaMokkoShape, 0.013, 0.0028, 0.0028, 0.072);

  // Tsuba 3 (Iron Uchigatana): Sharp 6-sided beveled Hexagon iron guard + matching hexagonal bronze rim
  const tsubaHexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * 0.068;
    const py = Math.sin(a) * 0.068;
    if (i === 0) tsubaHexShape.moveTo(px, py);
    else tsubaHexShape.lineTo(px, py);
  }
  tsubaHexShape.closePath();
  const katanaTsubaHexGeo = buildTsubaGeometry(tsubaHexShape, 0.012, 0.0026, 0.0026, 0.072);
  const katanaTsubaHexRimGeo = new THREE.TorusGeometry(0.065, 0.0046, 6, 6);
  katanaTsubaHexRimGeo.rotateX(Math.PI / 2);
  katanaTsubaHexRimGeo.rotateY(Math.PI / 6);

  // Tsuba 4 (Steel Masterwork Nichirin): Imperial 8-petal scalloped Sakura / Sun wheel + gold rim + 3D ruby jewels
  const tsubaSakuraShape = new THREE.Shape();
  const tsubaSteps = 64;
  for (let i = 0; i <= tsubaSteps; i++) {
    const a = (i / tsubaSteps) * Math.PI * 2;
    const r = 0.066 + Math.cos(a * 8) * 0.009;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) tsubaSakuraShape.moveTo(px, py);
    else tsubaSakuraShape.lineTo(px, py);
  }
  tsubaSakuraShape.closePath();
  const katanaTsubaOrnateGeo = buildTsubaGeometry(tsubaSakuraShape, 0.0125, 0.003, 0.003, 0.078);

  const katanaTsubaRimGeo = new THREE.TorusGeometry(0.071, 0.0052, 8, 28);
  katanaTsubaRimGeo.rotateX(Math.PI / 2);

  const katanaJewelGeo = new THREE.SphereGeometry(0.0066, 8, 6);
  katanaJewelGeo.scale(1, 0.55, 1);

  const katanaSeppaGeo = new THREE.CylinderGeometry(0.031, 0.031, 0.0055, 14);
  katanaSeppaGeo.scale(0.84, 1, 1.18);

  const katanaFuchiGeo = new THREE.CylinderGeometry(0.0256, 0.0242, 0.028, 16);
  katanaFuchiGeo.scale(0.86, 1, 1.18);

  const katanaCollarRimGeo = new THREE.TorusGeometry(0.0252, 0.0028, 8, 18);
  katanaCollarRimGeo.rotateX(Math.PI / 2);
  katanaCollarRimGeo.scale(0.86, 1, 1.18);

  const katanaHabakiCollarGeo = new THREE.CylinderGeometry(0.023, 0.025, 0.011, 14);
  katanaHabakiCollarGeo.scale(0.8, 1, 1.22);

  const katanaMenukiGeo = new THREE.SphereGeometry(0.0096, 10, 8);
  katanaMenukiGeo.scale(0.52, 1.55, 0.78);

  // Authentic flush bamboo Mekugi retaining pegs piercing the Tsuka cheeks
  const katanaMekugiPinGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.044, 8);
  katanaMekugiPinGeo.rotateZ(Math.PI / 2);

  // Subtle 3D raised Tsukamaki braided cord relief rings hugging the oval Rikko hilt
  const katanaTsukaRibGeo = new THREE.TorusGeometry(0.0234, 0.0026, 6, 16);
  katanaTsukaRibGeo.rotateX(Math.PI / 2);
  katanaTsukaRibGeo.scale(0.85, 1, 1.18);

  const katanaPommelBeadGeo = new THREE.SphereGeometry(0.0115, 8, 6);
  katanaPommelBeadGeo.scale(0.88, 0.56, 1.15);

  const katanaPommelRingGeo = new THREE.TorusGeometry(0.0155, 0.0036, 8, 16);

  // Authentic Rikko waisted hourglass Tsuka core (slightly wider at Fuchi/Kashira, ergonomically contoured in palm)
  const buildRikkoHiltGeo = (totalHeight: number) => {
    const h2 = totalHeight * 0.5;
    const pts: THREE.Vector2[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 = bottom (Kashira), 1 = top (Fuchi)
      const y = -h2 + t * totalHeight;
      const waist = Math.sin(t * Math.PI) * 0.0024; // subtle inward ergonomic palm waist
      const r = 0.0242 - t * 0.0011 - waist;
      pts.push(new THREE.Vector2(r, y));
    }
    const g = new THREE.LatheGeometry(pts, 16);
    g.scale(0.85, 1, 1.18);
    g.computeVertexNormals();
    return g;
  };
  const katanaHiltOvalGeo = buildRikkoHiltGeo(0.275);

  // Authentic 4-stave bundled Bamboo Shinai components
  const bambooStaveGeo = new THREE.CylinderGeometry(0.0078, 0.0108, 1.08, 8);
  const shinaiLeatherTipGeo = new THREE.CylinderGeometry(0.019, 0.0185, 0.13, 10);
  const shinaiMidTieGeo = new THREE.CylinderGeometry(0.0215, 0.0215, 0.046, 10);
  const shinaiKnotGeo = new THREE.SphereGeometry(0.0085, 8, 6);
  const shinaiTsuruCordGeo = new THREE.CylinderGeometry(0.0036, 0.0036, 0.94, 6);
  const shinaiStopperGeo = new THREE.TorusGeometry(0.025, 0.006, 8, 16);
  shinaiStopperGeo.rotateX(Math.PI / 2);

  // Woodcutter Axe geometries
  const axeBladeGeo = new THREE.BoxGeometry(0.04, 0.22, 0.26);
  const axeHaftGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.85, 8);

  // Unarmed Punch Sonic Impact Air Shockwave Ring
  const airShockwaveRingGeo = new THREE.RingGeometry(0.06, 0.56, 24);
  airShockwaveRingGeo.rotateX(-Math.PI / 2);

  // Breathing Steam Puff Spheres
  const steamSphereGeo = new THREE.SphereGeometry(0.065, 8, 8);

  // Muscular Demon Slayer Oni V-taper torso with broad lats, sculpted waist, and powerful chest
  const oniTorsoPoints = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.185, 0.05),
    new THREE.Vector2(0.168, 0.22), // Lean muscular waist
    new THREE.Vector2(0.235, 0.42), // Serratus & latissimus flare
    new THREE.Vector2(0.295, 0.58), // Broad muscular chest
    new THREE.Vector2(0.315, 0.72), // Massive demon shoulders
    new THREE.Vector2(0.165, 0.79), // Thick trapezius
    new THREE.Vector2(0.01, 0.82),
  ];
  const oniTorsoLathe = new THREE.LatheGeometry(oniTorsoPoints, 18);
  oniTorsoLathe.scale(1.18, 1.0, 0.78);

  const oniHornCone = new THREE.ConeGeometry(0.055, 0.34, 8);
  // Swept-back curved demon horn (CatmullRom Tube tapered to a sharp tip)
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.11, 0.025),
    new THREE.Vector3(0, 0.23, -0.02),
    new THREE.Vector3(0, 0.35, -0.095),
  ]);
  const oniCurvedHornGeo = new THREE.TubeGeometry(hornCurve, 10, 0.056, 7, false);
  const hPos = oniCurvedHornGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const vy = hPos.getY(i);
    const t = Math.min(1, Math.max(0, vy / 0.35));
    const taper = Math.pow(1 - t, 0.85);
    const cz = t < 0.45 ? t * 0.05 : 0.022 - (t - 0.45) * 0.21;
    hPos.setX(i, hPos.getX(i) * taper);
    hPos.setZ(i, cz + (hPos.getZ(i) - cz) * taper);
  }
  oniCurvedHornGeo.computeVertexNormals();

  const oniEarGeo = new THREE.ConeGeometry(0.032, 0.115, 5);
  const oniTuskGeo = new THREE.ConeGeometry(0.012, 0.044, 5);
  const oniClawCone = new THREE.ConeGeometry(0.022, 0.145, 5);
  const oniPecGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const oniAbGeo = new THREE.SphereGeometry(0.064, 8, 6);
  const oniTrapGeo = new THREE.SphereGeometry(0.112, 8, 6);
  const oniLatGeo = new THREE.SphereGeometry(0.118, 8, 6);

  const oniShimenawaGeo = new THREE.TorusGeometry(0.208, 0.032, 8, 18);
  oniShimenawaGeo.rotateX(Math.PI / 2);
  oniShimenawaGeo.scale(1.16, 1.0, 0.82);

  // Sculpted Oni Clothing Shells hugging oniTorsoLathe (scale 1.18, 1.0, 0.78) cleanly from outside
  const oniOpenVestSideGeo = new THREE.CylinderGeometry(
    0.326,
    0.205,
    0.68,
    14,
    1,
    true,
    0.34,
    Math.PI * 2 - 0.68
  );
  oniOpenVestSideGeo.translate(0, 0.38, 0);
  oniOpenVestSideGeo.scale(1.19, 1.0, 0.8);

  const oniOpenVestBackGeo = new THREE.CylinderGeometry(
    0.328,
    0.208,
    0.68,
    10,
    1,
    true,
    Math.PI * 0.72,
    Math.PI * 0.56
  );
  oniOpenVestBackGeo.translate(0, 0.38, 0);
  oniOpenVestBackGeo.scale(1.195, 1.0, 0.805);

  const oniFullKimonoUpperGeo = new THREE.CylinderGeometry(
    0.324,
    0.203,
    0.68,
    16,
    1,
    true,
    0.08,
    Math.PI * 2 - 0.16
  );
  oniFullKimonoUpperGeo.translate(0, 0.38, 0);
  oniFullKimonoUpperGeo.scale(1.19, 1.0, 0.8);

  const oniSlashArcGeo = new THREE.RingGeometry(0.56, 1.44, 22, 1, -Math.PI * 0.45, Math.PI * 0.9);
  oniSlashArcGeo.rotateX(-Math.PI / 2);

  const oniTelegraphRingGeo = new THREE.RingGeometry(0.74, 0.98, 28);
  oniTelegraphRingGeo.rotateX(-Math.PI / 2);

  const oniEyeGeo = new THREE.SphereGeometry(0.034, 8, 8);
  const oniDorsalSpikeGeo = new THREE.ConeGeometry(0.038, 0.24, 5);
  const spiderLegCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.32, 0.28, -0.06),
    new THREE.Vector3(0.62, 0.04, -0.14),
    new THREE.Vector3(0.76, -0.52, -0.18),
  ]);
  const oniSpiderLegGeo = new THREE.TubeGeometry(spiderLegCurve, 12, 0.028, 6, false);
  const oniShoulderPlateGeo = new THREE.CylinderGeometry(0.145, 0.17, 0.21, 10, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
  const oniShackleGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.075, 10);
  const oniChainLinkGeo = new THREE.TorusGeometry(0.026, 0.008, 6, 10);
  const oniShadowAuraRingGeo = new THREE.RingGeometry(0.45, 1.05, 24);
  oniShadowAuraRingGeo.rotateX(-Math.PI / 2);

  const lanternCapGeo = new THREE.CylinderGeometry(0.043, 0.051, 0.02, 16);
  // Authentic sculpted pleated bulbous Taishō Chōchin paper silhouette (LatheGeometry with bamboo-rib pleats)
  const lanternBodyPts: THREE.Vector2[] = [];
  const lanternSteps = 18;
  for (let i = 0; i <= lanternSteps; i++) {
    const t = i / lanternSteps;
    const y = (t - 0.5) * 0.156;
    const bulge = Math.sin(t * Math.PI);
    const pleat = Math.sin(t * Math.PI * 10) * 0.0028 * bulge;
    const r = 0.044 + bulge * 0.024 + pleat;
    lanternBodyPts.push(new THREE.Vector2(r, y));
  }
  const lanternBodyGeo = new THREE.LatheGeometry(lanternBodyPts, 18);
  const lanternRibGeo = new THREE.TorusGeometry(0.066, 0.0034, 6, 18);
  lanternRibGeo.rotateX(Math.PI / 2);
  const lanternFlameGeo = new THREE.SphereGeometry(0.024, 10, 10);
  const lanternBeltClipGeo = new THREE.BoxGeometry(0.026, 0.044, 0.022);
  const lanternHookRingGeo = new THREE.TorusGeometry(0.016, 0.004, 6, 12);
  const lanternWireBailGeo = new THREE.TorusGeometry(0.042, 0.0032, 6, 14, Math.PI);
  const lanternBottomFinialGeo = new THREE.ConeGeometry(0.015, 0.028, 10);
  const lanternVentHoodGeo = new THREE.ConeGeometry(0.056, 0.026, 12);
  const lanternTasselGeo = new THREE.ConeGeometry(0.014, 0.052, 8);

  const obiBeltGeo = new THREE.CylinderGeometry(0.194, 0.205, 0.132, 18);
  const obijimeCordGeo = new THREE.CylinderGeometry(0.201, 0.201, 0.024, 18);
  const obijimeBraidRingGeo = buildEllipticalBraidedRingGeo(0.220, 0.169, 0.0135, 48, 10, 16);
  const frontBraidKnotCoreGeo = new THREE.SphereGeometry(0.020, 10, 8);
  frontBraidKnotCoreGeo.scale(1.25, 0.90, 0.76);
  const frontBraidKnotLoopGeo = new THREE.TorusGeometry(0.018, 0.0078, 7, 12);
  const frontBraidTailGeo = buildBraidedHangingTailGeo(0.145, 0.012, 10, 14, 4.0);

  // Sculpted folded Kaku-Obi waist knot (ExtrudeGeometry with soft bevel)
  const obiKnotShape = new THREE.Shape();
  obiKnotShape.moveTo(-0.048, -0.026);
  obiKnotShape.lineTo(0.048, -0.026);
  obiKnotShape.lineTo(0.054, 0.024);
  obiKnotShape.lineTo(-0.054, 0.024);
  obiKnotShape.closePath();
  const obiKnotGeo = new THREE.ExtrudeGeometry(obiKnotShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  obiKnotGeo.center();

  // Tapered diagonal-cut flowing Obi sash ribbon tails
  const makeObiTailGeo = (wTop: number, wBot: number, len: number, slant: number) => {
    const s = new THREE.Shape();
    s.moveTo(-wTop * 0.5, 0);
    s.lineTo(wTop * 0.5, 0);
    s.lineTo(wBot * 0.5, -len + slant);
    s.lineTo(-wBot * 0.5, -len - slant);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.005);
    return g;
  };
  const obiTailUpperLGeo = makeObiTailGeo(0.04, 0.046, 0.145, 0.014);
  const obiTailUpperRGeo = makeObiTailGeo(0.04, 0.046, 0.135, -0.014);
  const obiTailTipLGeo = makeObiTailGeo(0.046, 0.052, 0.155, 0.022);
  const obiTailTipRGeo = makeObiTailGeo(0.046, 0.052, 0.145, -0.022);

  // Open-front Demon Slayer Haori Shoulder & Upper-Torso Mantle (leaves chest center open for Gakuran buttons)
  const haoriShellPoints = [
    new THREE.Vector2(0.186, 0.02),
    new THREE.Vector2(0.172, 0.18),
    new THREE.Vector2(0.194, 0.34),
    new THREE.Vector2(0.228, 0.50),
    new THREE.Vector2(0.242, 0.61),
    new THREE.Vector2(0.156, 0.665),
    new THREE.Vector2(0.095, 0.688),
  ];
  const haoriUpperShellGeo = new THREE.LatheGeometry(
    haoriShellPoints,
    18,
    0.42,
    Math.PI * 2 - 0.84
  );
  haoriUpperShellGeo.scale(1.13, 1.0, 0.745);

  // Tapered Open-Front Haori Coat Panel (from waist down to mid-thigh)
  const haoriFrontShape = new THREE.Shape();
  haoriFrontShape.moveTo(-0.052, 0.02);
  haoriFrontShape.lineTo(0.056, 0.02);
  haoriFrontShape.lineTo(0.082, -0.41);
  haoriFrontShape.lineTo(-0.068, -0.41);
  haoriFrontShape.closePath();
  const haoriFrontPanelGeo = new THREE.ExtrudeGeometry(haoriFrontShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  haoriFrontPanelGeo.translate(0, 0, -0.007);

  // Sculpted Side Haori Coat Flap bridging front panels & back coattails
  const haoriSideShape = new THREE.Shape();
  haoriSideShape.moveTo(-0.085, 0.02);
  haoriSideShape.lineTo(0.085, 0.02);
  haoriSideShape.lineTo(0.118, -0.40);
  haoriSideShape.lineTo(-0.118, -0.40);
  haoriSideShape.closePath();
  const haoriSideFlapGeo = new THREE.ExtrudeGeometry(haoriSideShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  haoriSideFlapGeo.translate(0, 0, -0.007);
  haoriSideFlapGeo.rotateY(Math.PI / 2);

  // Tapered Flared Back Haori Coattail Panels (upper + lower articulated links)
  const makeBackTailGeo = (wTop: number, wBot: number, len: number) => {
    const s = new THREE.Shape();
    s.moveTo(-wTop * 0.5, 0);
    s.lineTo(wTop * 0.5, 0);
    s.lineTo(wBot * 0.5, -len);
    s.lineTo(-wBot * 0.5, -len);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.007);
    return g;
  };
  const haoriBackUpperGeo = makeBackTailGeo(0.15, 0.178, 0.28);
  const haoriBackLowerGeo = makeBackTailGeo(0.178, 0.212, 0.29);

  // Tailored Rectangular Japanese Kaku-sode Haori Sleeve Wing (Tamoto) matching reference coat
  const tamotoShape = new THREE.Shape();
  tamotoShape.moveTo(0.068, 0.02);
  tamotoShape.lineTo(0.088, -0.255);
  tamotoShape.quadraticCurveTo(0.082, -0.285, 0.048, -0.285);
  tamotoShape.lineTo(-0.088, -0.285);
  tamotoShape.quadraticCurveTo(-0.118, -0.282, -0.116, -0.235);
  tamotoShape.lineTo(-0.095, 0.02);
  tamotoShape.closePath();
  const tamotoBladeGeo = new THREE.ExtrudeGeometry(tamotoShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  tamotoBladeGeo.translate(0, 0, -0.014);
  tamotoBladeGeo.rotateY(Math.PI / 2);

  const standingCollarGeo = new THREE.CylinderGeometry(0.078, 0.088, 0.068, 16, 1, true);
  const buttonStudGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.012, 8);
  buttonStudGeo.rotateX(Math.PI / 2);

  const sayaTubeGeo = new THREE.CylinderGeometry(0.0245, 0.019, 0.9, 14);
  sayaTubeGeo.scale(0.86, 1, 1.18);
  // Normalized unit-radius scabbard collars & fittings dynamically scaled to exact (rx, 1, ry) along the curved Saya!
  const sayaKoiguchiGeo = new THREE.CylinderGeometry(1.0, 0.97, 0.048, 16);
  const sayaKoiguchiRimGeo = new THREE.CylinderGeometry(1.045, 1.01, 0.013, 16);
  const sayaMouthVoidGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.008, 12);
  const sayaKurikataGeo = new THREE.BoxGeometry(0.022, 0.022, 0.046);
  const sayaShitodomeGeo = new THREE.TorusGeometry(0.0072, 0.0022, 8, 14);
  const sayaKaerizunoGeo = new THREE.BoxGeometry(0.016, 0.014, 0.036);
  const sageoWrapBandGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.078, 16);
  const sageoWrapTrimGeo = new THREE.CylinderGeometry(1.035, 1.035, 0.011, 16);
  const sayaMidBandGeo = new THREE.CylinderGeometry(1.0, 0.985, 0.03, 16);
  const sayaBandRimGeo = new THREE.CylinderGeometry(1.04, 1.04, 0.008, 16);
  const sheathedTsubaGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.018, 12);
  const sheathedHiltGeo = buildRikkoHiltGeo(0.262);
  const sageoKnotGeo = new THREE.SphereGeometry(0.012, 10, 8);
  sageoKnotGeo.scale(0.85, 1.15, 1.25);
  const sageoRibbonGeo = new THREE.CylinderGeometry(0.0058, 0.0074, 0.195, 8);
  sageoRibbonGeo.scale(1.25, 1, 0.72);
  // Articulated silk cord segment (pivot at top Y=0, hanging downward to Y=-0.072) for multi-link katana cord physics
  const sageoSegGeo = new THREE.CylinderGeometry(0.0052, 0.0058, 0.074, 8);
  sageoSegGeo.scale(1.22, 1, 0.78);
  sageoSegGeo.translate(0, -0.036, 0);
  const sageoJointGeo = new THREE.SphereGeometry(0.0058, 8, 6);
  sageoJointGeo.scale(1.15, 0.95, 0.82);
  const sageoTasselCapGeo = new THREE.CylinderGeometry(0.0072, 0.0086, 0.018, 10);
  sageoTasselCapGeo.translate(0, -0.009, 0);
  const sageoFusaFringeGeo = new THREE.ConeGeometry(0.0125, 0.044, 10);
  sageoFusaFringeGeo.translate(0, -0.038, 0);
  const hakamaBellGeo = new THREE.CylinderGeometry(0.148, 0.174, 0.27, 12, 1, true);

  const katanaHabakiGeo = new THREE.BoxGeometry(0.026, 0.038, 0.038);
  const katanaKashiraGeo = new THREE.CylinderGeometry(0.0252, 0.0218, 0.032, 16);
  katanaKashiraGeo.scale(0.86, 1, 1.18);
  const sayaKojiriGeo = new THREE.CylinderGeometry(1.01, 0.93, 0.06, 16);
  const sayaKojiriCapGeo = new THREE.SphereGeometry(1.0, 14, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const axeCollarGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.065, 8);

  const kyahanWrapGeo = new THREE.CylinderGeometry(0.077, 0.067, 0.275, 12);
  const kyahanCordTopGeo = new THREE.CylinderGeometry(0.0805, 0.0805, 0.017, 12);
  const kyahanCordMidGeo = new THREE.CylinderGeometry(0.0755, 0.0755, 0.015, 12);
  const kyahanCordBotGeo = new THREE.CylinderGeometry(0.0705, 0.0705, 0.015, 12);
  const kyahanCrossStrapGeo = new THREE.BoxGeometry(0.015, 0.145, 0.012);

  // Billowing anime Tattsuke-hakama upper-leg volume & gathered knee tuck above white Kyahan
  const hakamaThighPoints = [
    new THREE.Vector2(0.118, -0.375),
    new THREE.Vector2(0.146, -0.325),
    new THREE.Vector2(0.156, -0.22),
    new THREE.Vector2(0.152, -0.10),
    new THREE.Vector2(0.136, 0.01),
  ];
  const hakamaThighPuffGeo = new THREE.LatheGeometry(hakamaThighPoints, 14);
  hakamaThighPuffGeo.scale(1.04, 1.0, 0.98);
  const hakamaKneeCuffGeo = new THREE.CylinderGeometry(0.122, 0.083, 0.12, 12);

  const tabiAnkleCuffGeo = new THREE.CylinderGeometry(0.068, 0.066, 0.075, 10);
  const warajiSoleGeo = new THREE.CylinderGeometry(0.075, 0.076, 0.026, 12);
  const sandalStrapGeo = new THREE.BoxGeometry(0.016, 0.016, 0.115);

  const neckVBackdropGeo = new THREE.BoxGeometry(0.095, 0.16, 0.024);
  const hanEriGeo = new THREE.BoxGeometry(0.028, 0.24, 0.024);
  const kimonoEriGeo = new THREE.BoxGeometry(0.048, 0.34, 0.028);

  // Sleek rectangular Demon Slayer white-belt metallic buckle frame, prong bar, and leather keeper loop
  const beltBuckleGeo = new THREE.BoxGeometry(0.082, 0.056, 0.022);
  const beltBuckleCoreGeo = new THREE.BoxGeometry(0.056, 0.036, 0.024);
  const beltBuckleProngGeo = new THREE.BoxGeometry(0.044, 0.0085, 0.028);
  const beltKeeperGeo = new THREE.BoxGeometry(0.018, 0.066, 0.026);

  // Authentic snug tall Gakuran standing collar (Tsume-eri) + crisp white inner Karā rim + front clasp notch
  const gakuranCollarGeo = new THREE.CylinderGeometry(0.081, 0.095, 0.106, 16, 1, false);
  gakuranCollarGeo.scale(1.05, 1.0, 0.94);
  const gakuranWhiteTrimGeo = new THREE.CylinderGeometry(0.077, 0.08, 0.022, 16, 1, true);
  gakuranWhiteTrimGeo.scale(1.05, 1.0, 0.94);
  const gakuranCollarSlitGeo = new THREE.BoxGeometry(0.009, 0.108, 0.014);

  // Gleaming convex Gakuran brass buttons (front chest + smaller pocket flap & cuff buttons)
  const gakuranBtnGeo = new THREE.CylinderGeometry(0.0138, 0.0155, 0.013, 10);
  gakuranBtnGeo.rotateX(Math.PI / 2);
  const gakuranSmallBtnGeo = new THREE.CylinderGeometry(0.009, 0.010, 0.011, 8);
  gakuranSmallBtnGeo.rotateX(Math.PI / 2);

  // Tailored Gakuran chest pockets + beveled top pocket flaps
  const gakuranPocketGeo = new THREE.BoxGeometry(0.068, 0.066, 0.012);
  const gakuranPocketFlapGeo = new THREE.BoxGeometry(0.072, 0.02, 0.016);

  // Tailored Gakuran lower jacket peplum hem extending cleanly below the white military belt with front center split
  const gakuranHemSkirtGeo = new THREE.CylinderGeometry(
    0.205,
    0.23,
    0.155,
    18,
    1,
    true,
    0.11,
    Math.PI * 2 - 0.22
  );
  gakuranHemSkirtGeo.scale(1.075, 1.0, 0.815);

  // Body-conforming curved back shell matching torsoLathe's exact curvature for the white 「滅」 (Destroy) kanji
  const metsuBackPoints = [
    new THREE.Vector2(0.161, 0.27),
    new THREE.Vector2(0.175, 0.34),
    new THREE.Vector2(0.195, 0.42),
    new THREE.Vector2(0.213, 0.50),
    new THREE.Vector2(0.223, 0.575),
  ];
  const metsuBackPlateGeo = new THREE.LatheGeometry(
    metsuBackPoints,
    12,
    Math.PI - 0.62,
    1.24
  );
  metsuBackPlateGeo.scale(1.12, 1.0, 0.72);
  // Flip horizontal UV so 「滅」 reads upright & unmirrored left-to-right when viewed from behind (-Z)
  const metsuUvAttr = metsuBackPlateGeo.attributes.uv as THREE.BufferAttribute;
  for (let mi = 0; mi < metsuUvAttr.count; mi++) {
    metsuUvAttr.setX(mi, 1 - metsuUvAttr.getX(mi));
  }
  metsuUvAttr.needsUpdate = true;

  const elbowSleeveCapGeo = new THREE.SphereGeometry(0.066, 10, 10);
  const innerForearmSleeveGeo = new THREE.CylinderGeometry(0.066, 0.062, 0.215, 10);
  const forearmCuffTrimGeo = new THREE.CylinderGeometry(0.063, 0.063, 0.016, 10);
  const thumbGeo = new THREE.CapsuleGeometry(0.016, 0.036, 4, 6);
  const fingerCurlGeo = new THREE.BoxGeometry(0.068, 0.042, 0.036);
  const noseBridgeGeo = new THREE.ConeGeometry(0.015, 0.048, 8);
  const earPinnaGeo = new THREE.SphereGeometry(0.036, 10, 10);
  const earLobeGeo = new THREE.SphereGeometry(0.018, 8, 8);

  const shadowPlane = new THREE.PlaneGeometry(1.5, 1.5);
  shadowPlane.rotateX(-Math.PI / 2);

  sharedGeo = {
    torsoLathe,
    pelvisLathe,
    animeHeadGeo,
    animeHeadOutlineGeo,
    oniHeadGeo,
    oniHeadOutlineGeo,
    neckCyl,
    shoulderSphere,
    upperArmCaps,
    kimonoSleeveCone,
    forearmCaps,
    handSphere,
    thighCone,
    kneeSphere,
    calfCyl,
    footCapsule,
    curvedHairStrandGeo,
    sharpBladeLockGeo,
    spikyAnimeConeGeo,
    zenitsuBlockLockGeo,
    katanaBladeBokken,
    katanaBladeIron,
    katanaBladeSteel,
    katanaTsubaBambooGeo,
    katanaTsubaMokkoGeo,
    katanaTsubaHexGeo,
    katanaTsubaHexRimGeo,
    katanaTsubaOrnateGeo,
    katanaTsubaRimGeo,
    katanaJewelGeo,
    katanaSeppaGeo,
    katanaFuchiGeo,
    katanaCollarRimGeo,
    katanaHabakiCollarGeo,
    katanaMenukiGeo,
    katanaMekugiPinGeo,
    katanaTsukaRibGeo,
    katanaPommelBeadGeo,
    katanaPommelRingGeo,
    katanaHiltOvalGeo,
    bambooStaveGeo,
    shinaiLeatherTipGeo,
    shinaiMidTieGeo,
    shinaiKnotGeo,
    shinaiTsuruCordGeo,
    shinaiStopperGeo,
    axeBladeGeo,
    axeHaftGeo,
    airShockwaveRingGeo,
    steamSphereGeo,
    oniTorsoLathe,
    oniHornCone,
    oniCurvedHornGeo,
    oniEarGeo,
    oniTuskGeo,
    oniClawCone,
    oniPecGeo,
    oniAbGeo,
    oniTrapGeo,
    oniLatGeo,
    oniShimenawaGeo,
    oniOpenVestSideGeo,
    oniOpenVestBackGeo,
    oniFullKimonoUpperGeo,
    oniSlashArcGeo,
    oniTelegraphRingGeo,
    oniEyeGeo,
    oniDorsalSpikeGeo,
    oniSpiderLegGeo,
    oniShoulderPlateGeo,
    oniShackleGeo,
    oniChainLinkGeo,
    oniShadowAuraRingGeo,
    lanternCapGeo,
    lanternBodyGeo,
    lanternRibGeo,
    lanternFlameGeo,
    lanternBeltClipGeo,
    lanternHookRingGeo,
    lanternWireBailGeo,
    lanternBottomFinialGeo,
    lanternVentHoodGeo,
    lanternTasselGeo,
    obiBeltGeo,
    obijimeCordGeo,
    obijimeBraidRingGeo,
    frontBraidKnotCoreGeo,
    frontBraidKnotLoopGeo,
    frontBraidTailGeo,
    obiKnotGeo,
    obiTailUpperLGeo,
    obiTailUpperRGeo,
    obiTailTipLGeo,
    obiTailTipRGeo,
    haoriUpperShellGeo,
    haoriFrontPanelGeo,
    haoriSideFlapGeo,
    haoriBackUpperGeo,
    haoriBackLowerGeo,
    tamotoBladeGeo,
    standingCollarGeo,
    buttonStudGeo,
    sayaTubeGeo,
    sayaKoiguchiGeo,
    sayaKoiguchiRimGeo,
    sayaMouthVoidGeo,
    sayaKurikataGeo,
    sayaShitodomeGeo,
    sayaKaerizunoGeo,
    sageoWrapBandGeo,
    sageoWrapTrimGeo,
    sayaMidBandGeo,
    sayaBandRimGeo,
    sheathedTsubaGeo,
    sheathedHiltGeo,
    sageoKnotGeo,
    sageoRibbonGeo,
    sageoSegGeo,
    sageoJointGeo,
    sageoTasselCapGeo,
    sageoFusaFringeGeo,
    hakamaBellGeo,
    katanaHabakiGeo,
    katanaKashiraGeo,
    sayaKojiriGeo,
    sayaKojiriCapGeo,
    axeCollarGeo,
    kyahanWrapGeo,
    kyahanCordTopGeo,
    kyahanCordMidGeo,
    kyahanCordBotGeo,
    kyahanCrossStrapGeo,
    hakamaThighPuffGeo,
    hakamaKneeCuffGeo,
    tabiAnkleCuffGeo,
    warajiSoleGeo,
    sandalStrapGeo,
    neckVBackdropGeo,
    hanEriGeo,
    kimonoEriGeo,
    beltBuckleGeo,
    beltBuckleCoreGeo,
    beltBuckleProngGeo,
    beltKeeperGeo,
    gakuranCollarGeo,
    gakuranWhiteTrimGeo,
    gakuranCollarSlitGeo,
    gakuranBtnGeo,
    gakuranSmallBtnGeo,
    gakuranPocketGeo,
    gakuranPocketFlapGeo,
    gakuranHemSkirtGeo,
    metsuBackPlateGeo,
    elbowSleeveCapGeo,
    innerForearmSleeveGeo,
    forearmCuffTrimGeo,
    thumbGeo,
    fingerCurlGeo,
    noseBridgeGeo,
    earPinnaGeo,
    earLobeGeo,
    shadowPlane,
  };
  return sharedGeo;
}

export interface SlayerRig {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  spinePivot: THREE.Group;
  neckPivot: THREE.Group;
  headGroup: THREE.Group;
  hairGroup: THREE.Group;
  kimonoSkirtGroup: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  leftWristPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  rightWristPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  katanaGroup: THREE.Group;
  katanaThunderAuraGroup?: THREE.Group;
  katanaFlameAuraGroup?: THREE.Group;
  katanaWaterAuraGroup?: THREE.Group;
  katanaBlackAuraGroup?: THREE.Group;
  axeGroup: THREE.Group;
  sayaPivot: THREE.Group;
  sheathedKatanaGroup: THREE.Group;
  lanternPivot: THREE.Group;
  lanternLight: THREE.PointLight;
  lanternFlameMat: THREE.MeshBasicMaterial;
  lanternPaperMat: THREE.MeshStandardMaterial;
  isLanternEquipped: boolean;
  setLanternEquipped: (equipped: boolean) => void;
  updateLanternLighting: (isNight: boolean, elapsed: number) => void;
  slashTrailMesh: THREE.Mesh;
  bladeTrailMesh: THREE.Mesh;
  bladeRibbonMesh: THREE.Mesh;
  updateBladeRibbon: (
    active: boolean,
    dt: number,
    colorHex: number,
    reset?: boolean,
    opacityScale?: number,
    patternStyle?: BreathingTrailPatternStyle,
    tintByVertexColor?: boolean,
    elapsedTime?: number,
    coreColorHex?: number,
    comboStep?: number,
    heavyWeaponMode?: 'katana' | 'axe' | 'fists' | null,
    showRibbonMesh?: boolean,
    cameraQuaternion?: THREE.Quaternion
  ) => void;
  fistAirShockwave: THREE.Mesh;
  guardShieldMesh: THREE.Mesh;
  breathSteamGroup: THREE.Group;
  breathVaporFade: number;
  hairSpringNodes: SpringPhysicsNode[];
  clothSpringNodes: SpringPhysicsNode[];
  clothMeshes: Array<{
    sim: DeformableClothSim;
    space: 'spine' | 'pelvis' | 'leftArm' | 'rightArm';
    parentCheck?: THREE.Object3D;
  }>;
  triggerClothGust: (strength?: number) => void;
  updateHimoAnchors?: () => void;
  isCorpsHakamaVisible?: () => boolean;
  clothPrevLeftShoulderX?: number;
  clothPrevLeftShoulderZ?: number;
  clothPrevRightShoulderX?: number;
  clothPrevRightShoulderZ?: number;
  clothSkipResetDone?: boolean;
  accessorySpringNodes: SpringPhysicsNode[];
  prevWorldPos: THREE.Vector3;
  prevWorldRotY: number;
  wasGrounded: boolean;
  landingTimer: number;
  gaitPhase: number;
  blinkTimer: number;
  isBlinking: boolean;
  isBreathing: boolean;
  equippedWeapon: EquippedWeaponId;
  isKatanaSheathed: boolean;
  sheathAnimMode: 'none' | 'sheathing' | 'drawing';
  sheathAnimTimer: number;
  sheathAnimDuration: number;
  readonly hasWalkingStaff?: boolean;
  setBlinkState: (blinking: boolean) => void;
  setBreathingState: (breathing: boolean) => void;
  setEquippedWeapon: (
    weaponId: EquippedWeaponId,
    customSpec?: Partial<KatanaProceduralSpec>
  ) => void;
  setKatanaSheathed: (sheathed: boolean, immediate?: boolean) => void;
  updateAppearance: (appearance: CharacterAppearance, maxAniso?: number) => void;
  setBodyOpacity: (opacity: number) => void;
}

let cachedBreathVaporTex: THREE.CanvasTexture | null = null;
export function getSharedBreathVaporTexture(): THREE.CanvasTexture {
  if (cachedBreathVaporTex) return cachedBreathVaporTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Layered multi-lobe volumetric vapor puff (organic billowing cloud silhouette)
  const lobes = [
    { x: 64, y: 64, r: 46, a: 0.56 },
    { x: 46, y: 58, r: 34, a: 0.42 },
    { x: 82, y: 60, r: 33, a: 0.40 },
    { x: 60, y: 46, r: 31, a: 0.38 },
    { x: 68, y: 80, r: 32, a: 0.36 },
    { x: 52, y: 74, r: 26, a: 0.30 },
    { x: 78, y: 72, r: 25, a: 0.28 },
    { x: 64, y: 62, r: 24, a: 0.55 },
  ];

  for (let i = 0; i < lobes.length; i++) {
    const lb = lobes[i];
    const g = ctx.createRadialGradient(lb.x, lb.y, lb.r * 0.08, lb.x, lb.y, lb.r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${lb.a})`);
    g.addColorStop(0.42, `rgba(244, 249, 255, ${lb.a * 0.72})`);
    g.addColorStop(0.76, `rgba(222, 236, 250, ${lb.a * 0.28})`);
    g.addColorStop(1.0, 'rgba(210, 228, 246, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle internal turbulent wisps for realistic mist texture
  ctx.globalCompositeOperation = 'source-atop';
  for (let w = 0; w < 14; w++) {
    const ang = (w / 14) * Math.PI * 2;
    const rad = 14 + (w % 3) * 11;
    const wx = 64 + Math.cos(ang) * rad;
    const wy = 64 + Math.sin(ang) * rad;
    const wr = 14 + (w % 4) * 5;
    const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, wr);
    wg.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
    wg.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedBreathVaporTex = tex;
  return tex;
}

let cachedAbyssBlackAuraTex: THREE.CanvasTexture | null = null;
function getAbyssBlackAuraTexture(): THREE.CanvasTexture {
  if (cachedAbyssBlackAuraTex) return cachedAbyssBlackAuraTex;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Dense pitch-black ink-smoke plumes & ominous abyssal shadow tongues
  for (let pass = 0; pass < 3; pass++) {
    const offset = (pass - 1) * 20;
    const widthRibbon = pass === 1 ? 34 : 22;
    ctx.beginPath();
    for (let y = 248; y >= 10; y -= 6) {
      const waveX = 64 + offset + Math.sin(y * 0.042 + pass * 1.65) * 22;
      if (y === 248) ctx.moveTo(waveX - widthRibbon * 0.5, y);
      else ctx.lineTo(waveX - widthRibbon * 0.5, y);
    }
    for (let y = 10; y <= 248; y += 6) {
      const waveX = 64 + offset + Math.sin(y * 0.042 + pass * 1.65) * 22;
      const taper = Math.min(1, (y - 6) / 42);
      ctx.lineTo(waveX + widthRibbon * 0.5 * taper, y);
    }
    ctx.closePath();

    // Thick pure-black outer sumi border
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.98)';
    ctx.lineWidth = 7.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const ag = ctx.createLinearGradient(0, 248, 0, 10);
    ag.addColorStop(0, 'rgba(2, 2, 5, 0.98)');
    ag.addColorStop(0.55, pass === 1 ? 'rgba(6, 4, 14, 0.96)' : 'rgba(14, 8, 26, 0.92)');
    ag.addColorStop(1, 'rgba(34, 22, 52, 0.72)');
    ctx.fillStyle = ag;
    ctx.fill();

    // Subtle dark charcoal-violet inner vein so silhouette reads sharply even at night
    ctx.beginPath();
    for (let y = 238; y >= 18; y -= 8) {
      const waveX = 64 + offset + Math.sin(y * 0.042 + pass * 1.65) * 22;
      if (y === 238) ctx.moveTo(waveX, y);
      else ctx.lineTo(waveX, y);
    }
    ctx.strokeStyle = 'rgba(82, 74, 104, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedAbyssBlackAuraTex = tex;
  return tex;
}

const proceduralBladeGeoCache = new Map<string, THREE.ExtrudeGeometry>();
const proceduralTsubaGeoCache = new Map<string, THREE.ExtrudeGeometry>();
const proceduralTsubaRimGeoCache = new Map<string, THREE.TorusGeometry>();
const proceduralSayaGeoCache = new Map<string, THREE.BufferGeometry>();

function getProceduralKatanaBladeGeo(spec: KatanaProceduralSpec): THREE.ExtrudeGeometry {
  const mold = spec.bladeMold || 'standard_uchigatana';
  const key = [
    mold,
    spec.bladeLength.toFixed(3),
    spec.bladeWidth.toFixed(4),
    spec.bladeThickness.toFixed(4),
    spec.bladeCurvature.toFixed(4),
    spec.tipLengthFraction.toFixed(3),
  ].join('|');
  const cached = proceduralBladeGeoCache.get(key);
  if (cached) return cached;

  const length = Math.max(0.7, Math.min(1.65, spec.bladeLength));
  const width = Math.max(0.022, Math.min(0.064, spec.bladeWidth));
  const depth = Math.max(0.004, Math.min(0.024, spec.bladeThickness));
  const sori = Math.max(0.005, Math.min(0.11, spec.bladeCurvature));
  const tipStartFrac = Math.max(0.82, Math.min(0.955, 1 - spec.tipLengthFraction));

  const halfW = width * 0.5;
  const spineBaseX = -halfW * 1.15;
  const edgeBaseX = halfW * 0.85;
  const spineMidX = spineBaseX + sori * 0.24;
  const edgeMidX = edgeBaseX + sori * 0.34;
  const spineTipX = spineBaseX + sori * 1.05;
  const edgeTipX = edgeBaseX + sori * 1.08 - width * 0.08;
  const tipX = spineTipX + (edgeTipX - spineTipX) * 0.32;

  const tipStartY = length * tipStartFrac;
  const midY = length * 0.48;
  const shape = new THREE.Shape();

  if (mold === 'serrated_lightning') {
    // Jagged electric spine notches + aggressive spear-point kissaki
    const steps = 16;
    shape.moveTo(edgeBaseX, 0);
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * tipStartFrac;
      const omt = 1 - t;
      const ex = omt * omt * edgeBaseX + 2 * omt * t * edgeMidX + t * t * (edgeTipX + width * 0.05);
      const zig = s % 2 === 1 ? width * 0.08 : -width * 0.04;
      shape.lineTo(ex + zig, length * t);
    }
    shape.lineTo(tipX + width * 0.12, length);
    shape.lineTo(spineTipX - width * 0.08, tipStartY + (length - tipStartY) * 0.14);
    for (let s = steps - 1; s >= 1; s--) {
      const t = (s / steps) * tipStartFrac;
      const omt = 1 - t;
      const sx = omt * omt * spineBaseX + 2 * omt * t * spineMidX + t * t * spineTipX;
      const notch = s % 2 === 0 ? -width * 0.18 : 0;
      shape.lineTo(sx + notch, length * t);
    }
    shape.lineTo(spineBaseX, 0);
    shape.closePath();
  } else if (mold === 'broad_flame_odachi') {
    // Broad sweeping flame odachi belly + dramatic upward kissaki flare
    const wideEdgeMid = edgeMidX + width * 0.28;
    const wideEdgeTip = edgeTipX + width * 0.18;
    shape.moveTo(edgeBaseX + width * 0.12, 0);
    shape.quadraticCurveTo(wideEdgeMid, length * 0.56, wideEdgeTip, tipStartY * 0.96);
    shape.quadraticCurveTo(wideEdgeTip + width * 0.06, length * 0.94, tipX - width * 0.06, length);
    shape.lineTo(spineTipX - width * 0.04, tipStartY + (length - tipStartY) * 0.12);
    shape.quadraticCurveTo(spineMidX - width * 0.05, midY, spineBaseX - width * 0.05, 0);
    shape.closePath();
  } else if (mold === 'wave_flowing') {
    // Graceful flowing S-wave water cutting edge + slender spine
    const steps = 18;
    shape.moveTo(edgeBaseX, 0);
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * tipStartFrac;
      const omt = 1 - t;
      const ex = omt * omt * edgeBaseX + 2 * omt * t * edgeMidX + t * t * edgeTipX;
      const wave = Math.sin(t * Math.PI * 5.0) * width * 0.14;
      shape.lineTo(ex + wave, length * t);
    }
    shape.quadraticCurveTo(edgeTipX, length * 0.94, tipX, length);
    shape.lineTo(spineTipX, tipStartY + (length - tipStartY) * 0.18);
    shape.quadraticCurveTo(spineMidX, midY, spineBaseX, 0);
    shape.closePath();
  } else if (mold === 'wide_bokken') {
    // Sturdy rounded wooden bokken profile with blunt nose
    shape.moveTo(edgeBaseX + width * 0.06, 0);
    shape.quadraticCurveTo(edgeMidX + width * 0.05, midY, edgeTipX, tipStartY);
    shape.quadraticCurveTo(edgeTipX - width * 0.12, length * 0.99, spineTipX, length * 0.975);
    shape.quadraticCurveTo(spineMidX, midY, spineBaseX - width * 0.04, 0);
    shape.closePath();
  } else {
    // standard_uchigatana / slender_tachi / fallback
    shape.moveTo(edgeBaseX, 0);
    shape.quadraticCurveTo(edgeMidX, midY, edgeTipX, tipStartY);
    shape.lineTo(tipX, length);
    shape.lineTo(spineTipX, tipStartY + (length - tipStartY) * 0.16);
    shape.quadraticCurveTo(spineMidX, midY, spineBaseX, 0);
    shape.closePath();
  }

  const bevelThickness = Math.min(0.0052, depth * 0.42);
  const bevelSize = Math.min(0.0046, width * 0.12);

  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    steps: 2,
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
  });

  // Compute pre-centering X offset so the tang base at y = 0 always enters the dead-center of the Habaki collar!
  bladeGeo.computeBoundingBox();
  const preCenterBox = bladeGeo.boundingBox!;
  const preCenterMidX = (preCenterBox.min.x + preCenterBox.max.x) * 0.5;
  const baseMidX = (spineBaseX + edgeBaseX) * 0.5;
  const baseOffsetX = preCenterMidX - baseMidX;

  bladeGeo.center();
  bladeGeo.userData.baseOffsetX = baseOffsetX;
  const pos = bladeGeo.attributes.position;
  const uv = bladeGeo.attributes.uv;

  // Compute bounds after centering to map UVs and sculpt authentic Shinogi-Zukuri diamond cross-section:
  // Spine (u = 0) -> medium mune thickness; Shinogi ridge (u ~ 0.34) -> full thickness crest; Cutting edge Ha (u = 1) -> razor-sharp taper!
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i);
    if (vy < minY) minY = vy;
    if (vy > maxY) maxY = vy;
  }
  const actualLen = Math.max(0.1, maxY - minY);
  const isWooden = mold === 'wide_bokken';

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (vy - minY) / actualLen));
    const omt = 1 - t;
    const spX = omt * omt * spineBaseX + 2 * omt * t * spineMidX + t * t * spineTipX - preCenterMidX;
    const edX =
      (t <= tipStartFrac
        ? omt * omt * edgeBaseX + 2 * omt * t * edgeMidX + t * t * edgeTipX
        : THREE.MathUtils.lerp(edgeTipX, tipX, (t - tipStartFrac) / Math.max(0.01, 1 - tipStartFrac))) -
      preCenterMidX;
    const span = Math.max(0.006, edX - spX);
    const u = Math.max(0, Math.min(1, (vx - spX) / span));
    uv.setXY(i, u, t);

    // Sculpt authentic Japanese Shinogi-Zukuri cross-section along Z thickness + distal taper toward kissaki
    const distalTaper = 1.0 - t * 0.32 - (t > tipStartFrac ? ((t - tipStartFrac) / (1 - tipStartFrac)) * 0.48 : 0);
    let crossProfile: number;
    if (isWooden) {
      // Bokken has a stout oval-ridge profile
      crossProfile = u < 0.36 ? 0.82 + (u / 0.36) * 0.24 : 1.06 - ((u - 0.36) / 0.64) * 0.58;
    } else {
      // Forged Steel/Nichirin: sharp raised Shinogi ridge at u=0.33, beveled Mune spine (u=0), and razor Ha edge (u=1)
      if (u <= 0.33) {
        crossProfile = 0.66 + (u / 0.33) * 0.48;
      } else {
        const edgeFrac = (u - 0.33) / 0.67;
        crossProfile = 1.14 * (1 - Math.pow(edgeFrac, 0.85) * 0.91);
      }
    }
    pos.setZ(i, vz * crossProfile * Math.max(0.12, distalTaper));
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  bladeGeo.computeVertexNormals();
  proceduralBladeGeoCache.set(key, bladeGeo);
  return bladeGeo;
}

function getProceduralTsubaGeo(spec: KatanaProceduralSpec): THREE.ExtrudeGeometry {
  const r = Math.max(0.045, Math.min(0.095, spec.tsubaRadius));
  const key = `${spec.tsubaStyle}|${r.toFixed(4)}|v2`;
  const cached = proceduralTsubaGeoCache.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  let depth = 0.012;
  let bevel = 0.0026;
  if (spec.tsubaStyle === 'round_leather') {
    depth = 0.011;
    bevel = 0.0022;
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
  } else if (spec.tsubaStyle === 'mokko_clover') {
    depth = 0.013;
    bevel = 0.0028;
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const rad = r * 0.92 + Math.cos(a * 4) * (r * 0.145) - Math.pow(Math.sin(a * 2), 8) * (r * 0.04);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    // 4 traditional Inome (boar's-eye heart/crescent sukashi cutouts) in the 4 lobes
    for (let lobe = 0; lobe < 4; lobe++) {
      const la = (lobe / 4) * Math.PI * 2;
      const cx = Math.cos(la) * r * 0.56;
      const cy = Math.sin(la) * r * 0.56;
      const hole = new THREE.Path();
      const hr = r * 0.13;
      for (let s = 0; s <= 16; s++) {
        const ha = (s / 16) * Math.PI * 2;
        const hx = cx + Math.cos(ha) * hr;
        const hy = cy + Math.sin(ha) * hr;
        if (s === 0) hole.moveTo(hx, hy);
        else hole.lineTo(hx, hy);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  } else if (spec.tsubaStyle === 'hexagon_forged') {
    depth = 0.0125;
    bevel = 0.0026;
    // Chamfered 6-sided iron guard with crisp corner facets
    for (let i = 0; i < 6; i++) {
      const a0 = ((i - 0.06) / 6) * Math.PI * 2 + Math.PI / 6;
      const a1 = ((i + 0.06) / 6) * Math.PI * 2 + Math.PI / 6;
      const p0x = Math.cos(a0) * r;
      const p0y = Math.sin(a0) * r;
      const p1x = Math.cos(a1) * r;
      const p1y = Math.sin(a1) * r;
      if (i === 0) shape.moveTo(p0x, p0y);
      else shape.lineTo(p0x, p0y);
      shape.lineTo(p1x, p1y);
    }
  } else if (spec.tsubaStyle === 'lightning_wheel') {
    // 4-point sharp electric raijin thunder-wheel crossguard with stepped lightning barbs
    depth = 0.0135;
    bevel = 0.0024;
    const pts = 32;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const m = i % 8;
      const rad =
        m === 0
          ? r * 1.22
          : m === 1 || m === 7
          ? r * 0.84
          : m === 2 || m === 6
          ? r * 0.96
          : m === 4
          ? r * 0.92
          : r * 0.72;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
  } else if (spec.tsubaStyle === 'flame_ring') {
    // Authentic flame hashira style blazing crest guard with undulating flame tips and openwork windows
    depth = 0.014;
    bevel = 0.0026;
    const pts = 64;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const flameSpire = Math.max(0, Math.sin(a * 8 + Math.sin(a * 4) * 0.45));
      const secondaryTongue = Math.max(0, Math.cos(a * 16)) * 0.11;
      const rad = r * 0.83 + (flameSpire * 0.31 + secondaryTongue) * r;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    for (let w = 0; w < 4; w++) {
      const wa = (w / 4) * Math.PI * 2 + Math.PI / 4;
      const cx = Math.cos(wa) * r * 0.54;
      const cy = Math.sin(wa) * r * 0.54;
      const hole = new THREE.Path();
      const hr = r * 0.125;
      for (let s = 0; s <= 14; s++) {
        const ha = (s / 14) * Math.PI * 2;
        if (s === 0) hole.moveTo(cx + Math.cos(ha) * hr, cy + Math.sin(ha) * hr);
        else hole.lineTo(cx + Math.cos(ha) * hr, cy + Math.sin(ha) * hr);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  } else if (spec.tsubaStyle === 'water_crest') {
    // Asymmetric spiraling tidal crest guard with twin crescent whirlpool cutouts
    depth = 0.0125;
    bevel = 0.0028;
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const swirl = Math.sin(a * 3 + Math.cos(a * 2) * 0.55) * (r * 0.165);
      const crest = Math.max(0, Math.sin(a * 6 - 0.4)) * (r * 0.06);
      const rad = r * 0.91 + swirl + crest;
      const px = Math.cos(a) * rad * 1.06;
      const py = Math.sin(a) * rad * 0.92;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
  } else {
    // 'sakura_imperial' 8-petal Kiku/Sakura imperial wheel with petal notch indentations & sukashi spokes
    depth = 0.013;
    bevel = 0.0028;
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      const petal = Math.abs(Math.cos(a * 4));
      const notch = Math.pow(Math.abs(Math.sin(a * 8)), 3) * 0.045;
      const rad = r * (0.86 + petal * 0.16 - notch);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
  }
  shape.closePath();

  const tsubaGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  tsubaGeo.center();
  tsubaGeo.rotateX(Math.PI / 2);
  const uvRadius = r * 1.18;
  const invDiam = 1 / (uvRadius * 2);
  const pos = tsubaGeo.attributes.position;
  const uv = tsubaGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) * invDiam, 0.5 + pos.getZ(i) * invDiam);
  }
  uv.needsUpdate = true;
  tsubaGeo.computeVertexNormals();
  proceduralTsubaGeoCache.set(key, tsubaGeo);
  return tsubaGeo;
}

function getProceduralTsubaRimGeo(spec: KatanaProceduralSpec): THREE.TorusGeometry {
  const r = Math.max(0.045, Math.min(0.095, spec.tsubaRadius));
  const isHex = spec.tsubaStyle === 'hexagon_forged' || spec.tsubaStyle === 'lightning_wheel';
  const key = `${spec.tsubaStyle}|${r.toFixed(4)}|v2`;
  const cached = proceduralTsubaRimGeoCache.get(key);
  if (cached) return cached;

  const rimGeo =
    spec.tsubaStyle === 'hexagon_forged'
      ? new THREE.TorusGeometry(r * 0.96, 0.0048, 8, 6)
      : spec.tsubaStyle === 'lightning_wheel'
      ? new THREE.TorusGeometry(r * 0.88, 0.0046, 8, 8)
      : new THREE.TorusGeometry(r * 0.975, 0.0054, 10, 32);
  rimGeo.rotateX(Math.PI / 2);
  if (isHex) rimGeo.rotateY(spec.tsubaStyle === 'lightning_wheel' ? Math.PI / 8 : Math.PI / 6);
  proceduralTsubaRimGeoCache.set(key, rimGeo);
  return rimGeo;
}

interface SayaProfileParams {
  profile: KatanaProceduralSpec['sayaProfile'];
  scabbardScale: number;
  len: number;
  halfLen: number;
  mouthZ: number;
  sori: number;
  baseRadius: number;
  xScale: number;
  zScale: number;
  radSegs: number;
}

function getSayaProfileParams(spec: KatanaProceduralSpec): SayaProfileParams {
  const profile = spec.sayaProfile || 'hex_ribbons';
  const scabbardScale = Math.max(0.86, Math.min(1.24, spec.bladeLength / 1.15));
  const len = 0.92 * scabbardScale;
  const halfLen = len * 0.5;
  const mouthZ = 0.155;
  const sori =
    profile === 'straight_bamboo'
      ? 0.0
      : profile === 'curved_oak'
      ? 0.036
      : profile === 'ember_wide_sheath'
      ? 0.088
      : profile === 'tachi_imperial'
      ? 0.068
      : profile === 'wave_slender_sheath'
      ? 0.062
      : profile === 'bolt_sheath'
      ? 0.046
      : 0.038;
  const radSegs =
    profile === 'hex_ribbons' || profile === 'bolt_sheath'
      ? 6
      : profile === 'straight_bamboo'
      ? 10
      : 16;
  const baseRadius =
    profile === 'ember_wide_sheath'
      ? 0.029
      : profile === 'curved_oak'
      ? 0.027
      : profile === 'wave_slender_sheath'
      ? 0.0205
      : profile === 'straight_bamboo'
      ? 0.022
      : 0.0245;
  const xScale =
    profile === 'ember_wide_sheath' ? 0.78 : profile === 'straight_bamboo' ? 1.0 : 0.84;
  const zScale =
    profile === 'ember_wide_sheath' ? 1.38 : profile === 'wave_slender_sheath' ? 1.08 : 1.18;

  return { profile, scabbardScale, len, halfLen, mouthZ, sori, baseRadius, xScale, zScale, radSegs };
}

/**
 * Exact 3D centerline position, tangent pitch, and elliptical cross-section radii (rx, ry)
 * in sayaPivot local space for parameter t in [0 = Kojiri tip .. 1 = Koiguchi mouth].
 * Shared by both getProceduralSayaGeo and every scabbard fitting so ZERO parts ever float!
 */
function evaluateSayaCurve(params: SayaProfileParams, t: number) {
  const ct = Math.max(0, Math.min(1, t));
  const omt = 1 - ct;
  const z = params.mouthZ - omt * params.len;
  // sayaTube is built with local +Z = +zCurve and rotated +PI/2 around X, mapping local +Z -> parent -Y!
  const y = -Math.pow(omt, 1.85) * params.sori;
  const dYdT = omt > 0.0001 ? 1.85 * Math.pow(omt, 0.85) * params.sori : 0;
  const pitch = Math.atan2(dYdT, params.len);
  const ringRotX = Math.PI / 2 - pitch;
  const taper = 0.76 + 0.28 * ct;
  const rx = params.baseRadius * params.xScale * taper;
  const ry = params.baseRadius * params.zScale * taper;
  return { y, z, pitch, ringRotX, rx, ry };
}

function getProceduralSayaGeo(spec: KatanaProceduralSpec): THREE.BufferGeometry {
  const params = getSayaProfileParams(spec);
  const key = `${params.profile}|${params.scabbardScale.toFixed(3)}|${spec.bladeCurvature.toFixed(3)}|v2`;
  const cached = proceduralSayaGeoCache.get(key);
  if (cached) return cached;

  const { len, halfLen, sori, radSegs, baseRadius, xScale, zScale } = params;

  // Build curved sheath tube along local Y (-halfLen .. +halfLen), curving along local +Z
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14; // 0 = Kojiri tip (-halfLen), 1 = Koiguchi mouth (+halfLen)
    const y = -halfLen + t * len;
    const zCurve = Math.pow(1 - t, 1.85) * sori;
    pts.push(new THREE.Vector3(0, y, zCurve));
  }
  const curve = new THREE.CatmullRomCurve3(pts);

  const tubeGeo = new THREE.TubeGeometry(curve, 24, baseRadius, radSegs, false);
  // Subtle taper toward Kojiri + flattened oval katana cross-section
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = Math.max(0, Math.min(1, (py + halfLen) / len));
    const taper = 0.76 + 0.28 * t;
    pos.setX(i, pos.getX(i) * xScale * taper);
    // Keep curvature center intact while scaling thickness around curve centerline
    const zCurve = Math.pow(1 - t, 1.85) * sori;
    pos.setZ(i, zCurve + (pos.getZ(i) - zCurve) * zScale * taper);
  }
  pos.needsUpdate = true;
  tubeGeo.computeVertexNormals();
  proceduralSayaGeoCache.set(key, tubeGeo);
  return tubeGeo;
}

const _ribbonInvRoot = new THREE.Matrix4();
const _ribbonLocalMat = new THREE.Matrix4();
const _ribbonBase = new THREE.Vector3();
const _ribbonTip = new THREE.Vector3();
const _ribbonMidBase = new THREE.Vector3();
const _ribbonMidTip = new THREE.Vector3();
const _ribbonPrevBase = new THREE.Vector3();
const _ribbonPrevTip = new THREE.Vector3();
const _ribbonArcDir = new THREE.Vector3();
const _ribbonCol = new THREE.Color();

// Zero-GC reusable math helpers for Demon Slayer katana slash particle pools
const _pDummyPos = new THREE.Vector3();
const _pDummyScale = new THREE.Vector3();
const _pDummyQuat = new THREE.Quaternion();
const _pSpinQuat = new THREE.Quaternion();
const _pMat4 = new THREE.Matrix4();
const _pVelDir = new THREE.Vector3();
const _pTanDir = new THREE.Vector3();
const _pBladeVec = new THREE.Vector3();
const _pSpawnPos = new THREE.Vector3();
const _pXAxis = new THREE.Vector3(1, 0, 0);
const _pYAxis = new THREE.Vector3(0, 1, 0);
const _pZAxis = new THREE.Vector3(0, 0, 1);
const _pRootWorldQuat = new THREE.Quaternion();
const _pBillboardBaseQuat = new THREE.Quaternion();
const _pSampleBase = new THREE.Vector3();
const _pSampleTip = new THREE.Vector3();
const _pBoltStart = new THREE.Vector3();
const _pBoltEnd = new THREE.Vector3();
const _pBoltPrev = new THREE.Vector3();
const _pBoltNext = new THREE.Vector3();
const _pBoltVec = new THREE.Vector3();
const _pBoltPerp1 = new THREE.Vector3();
const _pBoltPerp2 = new THREE.Vector3();
const _pMoteColor = new THREE.Color();
const _pCoreColor = new THREE.Color();

interface BreathingTrailVisual {
  ribbonColorHex: number;
  coreColorHex: number;
  opacityScale: number;
  coreOpacityScale: number;
  hasBreathing: boolean;
  patternStyle: BreathingTrailPatternStyle;
  tintByVertexColor: boolean;
}

const _trailVisOut: BreathingTrailVisual = {
  ribbonColorHex: 0xffffff,
  coreColorHex: 0xffffff,
  opacityScale: 0.98,
  coreOpacityScale: 0.22,
  hasBreathing: false,
  patternStyle: 'pure_white',
  tintByVertexColor: false,
};

function resolveBreathingTrailVisual(style?: string | null): BreathingTrailVisual {
  if (!style || style === 'none') {
    _trailVisOut.ribbonColorHex = 0xffffff;
    _trailVisOut.coreColorHex = 0xffffff;
    _trailVisOut.opacityScale = 0.98;
    _trailVisOut.coreOpacityScale = 0.22;
    _trailVisOut.hasBreathing = false;
    _trailVisOut.patternStyle = 'pure_white';
    _trailVisOut.tintByVertexColor = false;
    return _trailVisOut;
  }

  const norm = style
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  _trailVisOut.hasBreathing = true;
  _trailVisOut.opacityScale = 0.99;
  _trailVisOut.coreOpacityScale = 0.72;
  _trailVisOut.tintByVertexColor = false;

  if (norm.includes('agua') || norm.includes('water')) {
    _trailVisOut.ribbonColorHex = 0x38bdf8;
    _trailVisOut.coreColorHex = 0x7dd3fc;
    _trailVisOut.patternStyle = 'water_waves';
  } else if (norm.includes('sol') || norm.includes('sun') || norm.includes('hinokami')) {
    _trailVisOut.ribbonColorHex = 0xe11d48;
    _trailVisOut.coreColorHex = 0xfbbf24;
    _trailVisOut.patternStyle = 'sun_halo';
    _trailVisOut.opacityScale = 0.98;
  } else if (norm.includes('chama') || norm.includes('flame')) {
    _trailVisOut.ribbonColorHex = 0xf97316;
    _trailVisOut.coreColorHex = 0xfef08a;
    _trailVisOut.patternStyle = 'flame_tongues';
    _trailVisOut.opacityScale = 1.0;
  } else if (norm.includes('trovao') || norm.includes('thunder') || norm.includes('raio')) {
    _trailVisOut.ribbonColorHex = 0xfde047;
    _trailVisOut.coreColorHex = 0x38bdf8;
    _trailVisOut.patternStyle = 'thunder_bolts';
    _trailVisOut.opacityScale = 1.0;
  } else if (norm.includes('vento') || norm.includes('wind')) {
    _trailVisOut.ribbonColorHex = 0x22c55e;
    _trailVisOut.coreColorHex = 0x86efac;
    _trailVisOut.patternStyle = 'wind_gale';
  } else if (norm.includes('nevoa') || norm.includes('mist')) {
    _trailVisOut.ribbonColorHex = 0x93c5fd;
    _trailVisOut.coreColorHex = 0xe0f2fe;
    _trailVisOut.patternStyle = 'mist_clouds';
    _trailVisOut.opacityScale = 0.9;
  } else if (norm.includes('rocha') || norm.includes('stone')) {
    _trailVisOut.ribbonColorHex = 0xa8a29e;
    _trailVisOut.coreColorHex = 0xfbbf24;
    _trailVisOut.patternStyle = 'stone_shards';
  } else if (norm.includes('serpente') || norm.includes('serpent')) {
    _trailVisOut.ribbonColorHex = 0xa855f7;
    _trailVisOut.coreColorHex = 0xd8b4fe;
    _trailVisOut.patternStyle = 'serpent_coils';
  } else if (norm.includes('inseto') || norm.includes('insect')) {
    _trailVisOut.ribbonColorHex = 0xc084fc;
    _trailVisOut.coreColorHex = 0xf3e8ff;
    _trailVisOut.patternStyle = 'petal_flurry';
    _trailVisOut.tintByVertexColor = true;
  } else if (norm.includes('flor') || norm.includes('flower')) {
    _trailVisOut.ribbonColorHex = 0xf472b6;
    _trailVisOut.coreColorHex = 0xfbcfe8;
    _trailVisOut.patternStyle = 'petal_flurry';
    _trailVisOut.tintByVertexColor = true;
  } else if (norm.includes('amor') || norm.includes('love')) {
    _trailVisOut.ribbonColorHex = 0xfb7185;
    _trailVisOut.coreColorHex = 0xfecdd3;
    _trailVisOut.patternStyle = 'petal_flurry';
    _trailVisOut.tintByVertexColor = true;
  } else if (norm.includes('som') || norm.includes('sound')) {
    _trailVisOut.ribbonColorHex = 0xfbbf24;
    _trailVisOut.coreColorHex = 0xfde68a;
    _trailVisOut.patternStyle = 'thunder_bolts';
  } else if (norm.includes('fera') || norm.includes('beast')) {
    _trailVisOut.ribbonColorHex = 0x60a5fa;
    _trailVisOut.coreColorHex = 0xbae6fd;
    _trailVisOut.patternStyle = 'wind_gale';
    _trailVisOut.tintByVertexColor = true;
  } else if (norm.includes('lua') || norm.includes('moon')) {
    _trailVisOut.ribbonColorHex = 0x818cf8;
    _trailVisOut.coreColorHex = 0xc7d2fe;
    _trailVisOut.patternStyle = 'crescent_moons';
  } else {
    _trailVisOut.ribbonColorHex = 0xe11d48;
    _trailVisOut.coreColorHex = 0xfda4af;
    _trailVisOut.patternStyle = 'flame_tongues';
  }
  return _trailVisOut;
}

export type HashiraHaoriPattern = 'flame' | 'water' | 'thunder' | 'mist' | 'wind';

export interface CorpsUniformConfig {
  mode: 'corps_standard' | 'corps_hashira';
  haoriPattern?: HashiraHaoriPattern;
  haoriPrimaryHex?: string;
  haoriSecondaryHex?: string;
  haoriTrimHex?: string;
  auraHex?: number;
  breathingLabel?: string;
}

export type TravelerHatStyle = 'sandogasa' | 'takugasa' | 'none';
export type TravelerPackStyle =
  | 'bamboo_charcoal_basket'
  | 'wisteria_furoshiki'
  | 'medicine_peddler'
  | 'none';

export interface TravelerGearConfig {
  hatStyle?: TravelerHatStyle;
  packStyle?: TravelerPackStyle;
  cloakHex?: string;
  cloakTrimHex?: string;
  hasWalkingStaff?: boolean;
  hasKyahanWraps?: boolean;
  kyahanHex?: string;
}

let cachedMetsuBackTexture: THREE.CanvasTexture | null = null;
function getSharedMetsuBackTexture(): THREE.CanvasTexture {
  if (cachedMetsuBackTexture) return cachedMetsuBackTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Transparent background so the iconic white brush-stroke 「滅」 (Metsu - Destroy)
  // sits directly on the curved black Demon Slayer Corps Gakuran back with zero box seams!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 356px "Shippori Mincho", "Noto Serif JP", "Yu Mincho", "MS Mincho", Georgia, serif';

  // Crisp subtle dark ink outline for razor readability under all lighting angles
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.strokeText('滅', 256, 266);

  // Pure anime white calligraphic kanji fill
  ctx.fillStyle = '#ffffff';
  ctx.fillText('滅', 256, 266);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedMetsuBackTexture = tex;
  return tex;
}

const corpsHakamaTexCache = new Map<string, THREE.CanvasTexture>();
function getSharedCorpsHakamaTexture(baseHex: string, maxAniso = 1): THREE.CanvasTexture {
  const key = `${baseHex}_${maxAniso}`;
  const hit = corpsHakamaTexCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp vertical anime Tattsuke-hakama pleats (deep shadow troughs & soft cloth crests)
  const pleatCount = 8;
  const step = 256 / pleatCount;
  for (let p = 0; p < pleatCount; p++) {
    const px = p * step;
    const g = ctx.createLinearGradient(px, 0, px + step, 0);
    g.addColorStop(0.0, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.055)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.02)');
    g.addColorStop(0.92, 'rgba(0,0,0,0.24)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(px, 0, step, 256);

    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px + 1, 0);
    ctx.lineTo(px + 1, 256);
    ctx.stroke();
  }

  // Subtle wool-gabardine diagonal twill
  ctx.strokeStyle = 'rgba(255,255,255,0.022)';
  ctx.lineWidth = 0.7;
  for (let i = -256; i < 512; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 96, 256);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  corpsHakamaTexCache.set(key, tex);
  return tex;
}

const sharedBraidedCordTexCache = new Map<number, THREE.CanvasTexture>();
function getSharedBraidedCordTexture(maxAniso = 1): THREE.CanvasTexture {
  const key = Math.min(4, maxAniso);
  const hit = sharedBraidedCordTexCache.get(key);
  if (hit) return hit;
  const tex = createBraidedCordTexture(key);
  sharedBraidedCordTexCache.set(key, tex);
  return tex;
}

const corpsWhiteBeltTexCache = new Map<string, THREE.CanvasTexture>();
function getSharedCorpsWhiteBeltTexture(
  beltHex = '#f8fafc',
  stitchHex = '#cbd5e1',
  maxAniso = 1
): THREE.CanvasTexture {
  const key = `${beltHex}_${stitchHex}_${maxAniso}`;
  const hit = corpsWhiteBeltTexCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = beltHex;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle leather top/bottom shading bevel
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Crisp leather top & bottom saddle stitching
  ctx.strokeStyle = stitchHex;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(512, 16);
  ctx.moveTo(0, 112);
  ctx.lineTo(512, 112);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle metallic belt eyelets
  for (let i = 0; i < 6; i++) {
    const ex = 64 + i * 32;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(ex, 64, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  corpsWhiteBeltTexCache.set(key, tex);
  return tex;
}

const corpsGakuranTexCache = new Map<string, THREE.CanvasTexture>();
function getSharedCorpsGakuranTexture(baseHex: string, maxAniso = 1): THREE.CanvasTexture {
  const key = `${baseHex}_${maxAniso}`;
  const hit = corpsGakuranTexCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical cloth drape sheen
  const drapeGrad = ctx.createLinearGradient(0, 0, 0, 256);
  drapeGrad.addColorStop(0, 'rgba(255,255,255,0.035)');
  drapeGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
  drapeGrad.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = drapeGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine diagonal wool-gabardine twill grain (authentic Demon Slayer uniform textile)
  ctx.strokeStyle = 'rgba(255,255,255,0.026)';
  ctx.lineWidth = 0.7;
  for (let i = -256; i < 512; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 100, 256);
    ctx.stroke();
  }
  for (let f = 0; f < 5; f++) {
    const fx = 28 + f * 50;
    const fg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.45, 'rgba(0,0,0,0.075)');
    fg.addColorStop(0.6, 'rgba(255,255,255,0.04)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 18, 0, 36, 256);
  }

  // Center button placket & subtle shoulder/chest tailoring seams
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148,163,184,0.08)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(18, 18, 220, 220);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  corpsGakuranTexCache.set(key, tex);
  return tex;
}

const hashiraHaoriTexCache = new Map<string, THREE.CanvasTexture>();
function getSharedHashiraHaoriTexture(
  pattern: HashiraHaoriPattern,
  primaryHex: string,
  secondaryHex: string,
  trimHex: string,
  maxAniso = 1
): THREE.CanvasTexture {
  const key = `${pattern}_${primaryHex}_${secondaryHex}_${trimHex}_${maxAniso}`;
  const hit = hashiraHaoriTexCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'flame') {
    // Ivory-white silk Flame Hashira Haori with crisp vermilion & gold flame tongues
    const hemGrad = ctx.createLinearGradient(0, 152, 0, 256);
    hemGrad.addColorStop(0, primaryHex);
    hemGrad.addColorStop(0.32, '#f59e0b');
    hemGrad.addColorStop(0.68, secondaryHex);
    hemGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = hemGrad;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    for (let x = 0; x <= 256; x += 8) {
      const peakY = 158 + Math.sin(x * 0.14) * 24 - (Math.abs(x % 32) < 4 ? 16 : 0);
      ctx.lineTo(x, peakY);
    }
    ctx.lineTo(256, 256);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const peakY = 166 + Math.sin(x * 0.14) * 20 - (Math.abs(x % 32) < 4 ? 13 : 0);
      if (x === 0) ctx.moveTo(x, peakY);
      else ctx.lineTo(x, peakY);
    }
    ctx.stroke();
  } else if (pattern === 'water') {
    // Split half-burgundy, half-emerald/gold geometric Bishamonten Water Hashira Haori
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 128, 256);

    ctx.fillStyle = secondaryHex;
    ctx.fillRect(128, 0, 128, 256);

    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 3.5;
    for (let y = 16; y < 256; y += 36) {
      for (let x = 144; x < 256; x += 36) {
        ctx.fillStyle = (Math.floor(x / 36) + Math.floor(y / 36)) % 2 === 0 ? '#15803d' : '#eab308';
        ctx.fillRect(x - 12, y - 12, 24, 24);
        ctx.strokeRect(x - 12, y - 12, 24, 24);
      }
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(126, 0, 4, 256);
  } else if (pattern === 'thunder') {
    // Golden-amber gradient with crisp white scattered uroko triangles
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, primaryHex);
    g.addColorStop(1, secondaryHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = trimHex;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        const cx = col * 38 + (row % 2) * 19 + 12;
        const cy = row * 36 + 18;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 11);
        ctx.lineTo(cx + 10, cy + 9);
        ctx.lineTo(cx - 10, cy + 9);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (pattern === 'mist') {
    // Pale mist-teal Haori with soft drifting silver-jade cloud bands
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, primaryHex);
    g.addColorStop(0.7, secondaryHex);
    g.addColorStop(1, '#0f3d42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(240, 253, 250, 0.24)';
    for (let i = 0; i < 6; i++) {
      const y = 36 + i * 38;
      ctx.beginPath();
      ctx.ellipse(64 + (i % 2) * 120, y, 78, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 236, 256, 12);
  } else {
    // Wind Hashira: Crisp white Haori with emerald trim & delicate silk streaks
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 32, 22);
      ctx.lineTo(10 + i * 32, 210);
      ctx.stroke();
    }
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 224, 256, 32);
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 218, 256, 6);
  }

  // Fine silk-crepe (chirimen) weave & vertical drapery folds
  ctx.strokeStyle = 'rgba(255,255,255,0.032)';
  ctx.lineWidth = 0.7;
  for (let x = 0; x < 256; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let f = 0; f < 5; f++) {
    const fx = 26 + f * 52;
    const fg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.44, 'rgba(0,0,0,0.07)');
    fg.addColorStop(0.6, 'rgba(255,255,255,0.04)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 18, 0, 36, 256);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  hashiraHaoriTexCache.set(key, tex);
  return tex;
}

export type OverheadIdentityKind = 'oni' | 'lower_moon' | 'upper_moon' | 'slayer' | 'hashira';

export interface OverheadIdentityOptions {
  name: string;
  powerLevel: number;
  kind: OverheadIdentityKind;
  classification?: string;
}

function formatCleanOverheadName(rawName: string, kind: OverheadIdentityKind): {
  displayName: string;
  classification?: string;
} {
  const trimmed = rawName.trim();
  if (kind === 'hashira') {
    const cleanName = trimmed.split('·')[0]?.trim() || trimmed;
    return { displayName: cleanName, classification: 'HASHIRA' };
  }
  if (kind === 'upper_moon') {
    let roman = '';
    const romanMatch = trimmed.match(/\b(VI|IV|III|II|V|I)\b$/);
    if (romanMatch) roman = romanMatch[1];
    const cleanName = trimmed.split('·')[0]?.trim() || trimmed;
    return {
      displayName: cleanName,
      classification: roman ? `LUA SUPERIOR ${roman}` : 'LUA SUPERIOR',
    };
  }
  if (kind === 'lower_moon') {
    let roman = '';
    const romanMatch = trimmed.match(/\b(VI|IV|III|II|V|I)\b$/);
    if (romanMatch) roman = romanMatch[1];
    const cleanName = trimmed.split('·')[0]?.trim() || trimmed;
    return {
      displayName: cleanName,
      classification: roman ? `LUA INFERIOR ${roman}` : 'LUA INFERIOR',
    };
  }
  return { displayName: trimmed };
}

function drawOutlinedTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fillStyle: string,
  strokeWidth: number,
  glowColor?: string,
  glowBlur = 0
) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Crisp ink-black outline for strong contrast against any sky or forest background (no box/plaque)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = 'rgba(7, 8, 12, 0.96)';
  ctx.lineWidth = strokeWidth;
  ctx.strokeText(text, x, y);

  // Luminous text fill
  ctx.shadowColor = glowColor || 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = glowBlur;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = fillStyle;
  ctx.fillText(text, x, y);
}

export function drawOverheadIdentityCanvas(
  canvas: HTMLCanvasElement,
  opts: OverheadIdentityOptions
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width * 0.5;
  const parsed = formatCleanOverheadName(opts.name, opts.kind);
  const rankText = opts.classification || parsed.classification;
  const powerText = `Poder ${Math.max(0, Math.round(opts.powerLevel)).toLocaleString('pt-BR')}`;
  const isElite = Boolean(rankText);

  if (isElite && rankText) {
    const isHashira = opts.kind === 'hashira';
    const isUpperMoon = opts.kind === 'upper_moon';
    // Line 1: Classification (HASHIRA / LUA SUPERIOR / LUA INFERIOR / ONI RANK)
    drawOutlinedTextLine(
      ctx,
      rankText,
      cx,
      36,
      '900 28px Georgia, "Times New Roman", serif',
      isHashira || isUpperMoon ? '#FACC15' : '#FF5A5F',
      8,
      isUpperMoon
        ? 'rgba(220, 38, 38, 0.85)'
        : isHashira
        ? 'rgba(250, 204, 21, 0.72)'
        : 'rgba(220, 38, 38, 0.78)',
      12
    );
    // Line 2: Prominent Name
    drawOutlinedTextLine(
      ctx,
      parsed.displayName,
      cx,
      82,
      '900 38px Georgia, "Times New Roman", serif',
      isHashira || isUpperMoon ? '#FFFDF2' : '#FFF5F5',
      9,
      'rgba(0, 0, 0, 0.85)',
      6
    );
    // Line 3: Power Level
    drawOutlinedTextLine(
      ctx,
      powerText,
      cx,
      126,
      '800 26px system-ui, -apple-system, sans-serif',
      isHashira || isUpperMoon ? '#FDE68A' : '#FCA5A5',
      7,
      'rgba(0, 0, 0, 0.85)',
      5
    );
  } else {
    const isOni = opts.kind === 'oni';
    // Line 1: Prominent Name
    drawOutlinedTextLine(
      ctx,
      parsed.displayName,
      cx,
      42,
      '900 36px Georgia, "Times New Roman", serif',
      isOni ? '#FFE4E6' : '#F8FAFC',
      9,
      isOni ? 'rgba(185, 28, 28, 0.55)' : 'rgba(56, 189, 248, 0.45)',
      8
    );
    // Line 2: Power Level
    drawOutlinedTextLine(
      ctx,
      powerText,
      cx,
      88,
      '800 25px system-ui, -apple-system, sans-serif',
      isOni ? '#FDA4AF' : '#BAE6FD',
      7,
      'rgba(0, 0, 0, 0.85)',
      5
    );
  }
}

export function createOverheadIdentitySprite(opts: OverheadIdentityOptions): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
  canvas: HTMLCanvasElement;
} {
  const isElite =
    opts.kind === 'hashira' ||
    opts.kind === 'lower_moon' ||
    opts.kind === 'upper_moon' ||
    Boolean(opts.classification);
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = isElite ? 160 : 124;
  drawOverheadIdentityCanvas(canvas, opts);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  if (isElite) {
    sprite.scale.set(2.35, 0.72, 1);
  } else {
    sprite.scale.set(2.05, 0.52, 1);
  }
  sprite.visible = false;
  return { sprite, texture, material, canvas };
}

export function updateOverheadIdentitySprite(
  texture: THREE.CanvasTexture,
  opts: OverheadIdentityOptions
): void {
  const canvas = texture.image as HTMLCanvasElement | undefined;
  if (!canvas) return;
  drawOverheadIdentityCanvas(canvas, opts);
  texture.needsUpdate = true;
}

export function createHashiraTitleSprite(
  hashiraName: string,
  powerLevel: number,
  _breathingLabel = 'Pilar Protetor'
): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
} {
  const res = createOverheadIdentitySprite({
    name: hashiraName,
    powerLevel,
    kind: 'hashira',
  });
  return { sprite: res.sprite, texture: res.texture, material: res.material };
}

export function buildSlayerCharacter(
  appearance: CharacterAppearance,
  maxAniso = 1,
  initialWeapon: EquippedWeaponId = 'none',
  initialLantern = false,
  isNpc = false,
  corpsUniform?: CorpsUniformConfig,
  travelerGear?: TravelerGearConfig
): SlayerRig {
  const geo = getSharedGeometries();
  const toonGrad = getAnimeToonGradient();
  const root = new THREE.Group();

  const hairSpringNodes: SpringPhysicsNode[] = [];
  const clothSpringNodes: SpringPhysicsNode[] = [];
  const clothMeshes: SlayerRig['clothMeshes'] = [];
  const accessorySpringNodes: SpringPhysicsNode[] = [];
  const _himoAnchorL = new THREE.Vector3();
  const _himoAnchorR = new THREE.Vector3();
  let hashiraHaoriClothSim: DeformableClothSim | null = null;
  let hashiraHimoGroup: THREE.Group | null = null;
  let playerHaoriClothSim: DeformableClothSim | null = null;
  let playerHimoGroup: THREE.Group | null = null;
  let kimonoSkirtSim: DeformableClothSim | null = null;

  // Ground Contact Shadow
  const shadowMesh = new THREE.Mesh(
    geo.shadowPlane,
    new THREE.MeshBasicMaterial({
      map: getSharedShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);

  // Stylized Anime Materials
  const skinMat = new THREE.MeshToonMaterial({
    color: 0xfce0c8,
    gradientMap: toonGrad,
  });

  let currentEyeColor = appearance.eyeColor || '#dc2626';
  let currentHairColor = appearance.hairColor || '#1e1b24';
  let currentFaceStyle: AnimeFaceId = appearance.faceStyle || 'face_01_determined';
  let currentEyeStyle: AnimeEyeStyleId | undefined = appearance.eyeStyle;
  let currentBrowStyle: AnimeBrowStyleId | undefined = appearance.browStyle;
  let currentNoseStyle: AnimeNoseStyleId | undefined = appearance.noseStyle;
  let currentMouthStyle: AnimeMouthStyleId | undefined = appearance.mouthStyle;
  let currentSpecialMark: AnimeSpecialMarkId | undefined = appearance.specialMark;
  let currentHairStyle: HairStyleId = appearance.hairStyle || 'anime_sun_breath_spiky';
  let currentClothingStyle: VillagerClothingId =
    appearance.clothingStyle || 'villager_charcoal_tanjiro';
  let currentStoreOutfitId: string | null = appearance.storeOutfitId || null;
  let currentStoreHaoriId: string | null = appearance.storeHaoriId || null;
  let customStoreOutfitTex: THREE.Texture | null = null;
  let customStoreObiTex: THREE.Texture | null = null;
  let customStoreHaoriTex: THREE.Texture | null = null;
  let customStoreHaoriLeftTex: THREE.Texture | null = null;
  let customStoreHaoriRightTex: THREE.Texture | null = null;

  const getCustomFaceParts = () => ({
    eyeStyle: currentEyeStyle,
    browStyle: currentBrowStyle,
    noseStyle: currentNoseStyle,
    mouthStyle: currentMouthStyle,
    specialMark: currentSpecialMark,
  });

  let faceTexOpen = createAnimeFaceTexture(
    currentEyeColor,
    currentHairColor,
    false,
    currentFaceStyle,
    getCustomFaceParts(),
    isNpc
  );
  // NPCs reuse faceTexOpen instead of allocating a second 256x256 blink texture & triggering shader re-validation
  let faceTexBlink = isNpc
    ? faceTexOpen
    : createAnimeFaceTexture(
        currentEyeColor,
        currentHairColor,
        true,
        currentFaceStyle,
        getCustomFaceParts(),
        false
      );

  const animeFaceMat = new THREE.MeshToonMaterial({
    map: faceTexOpen,
    gradientMap: toonGrad,
  });

  const inkOutlineMat = isNpc
    ? getSharedInkOutlineMaterial()
    : cloneSharedMaterial(getSharedInkOutlineMaterial());

  // Demon Slayer Layered Clothing Materials:
  // 1) Outer Flowing Haori Coat (kimonoMat), 2) Tailored Inner Tunic (innerTunicMat),
  // 3) Pleated Tattsuke-Bakama Trousers (pantsMat), 4) Obi & Trim Accents (obiMat / trimMat / brassTrimMat)
  const clothCfg =
    VILLAGER_CLOTHING_STYLES.find((c) => c.id === currentClothingStyle) ||
    VILLAGER_CLOTHING_STYLES[0];

  const isCorpsUniform = Boolean(corpsUniform);
  const isHashiraUniform = corpsUniform?.mode === 'corps_hashira';
  const isTraveler = Boolean(travelerGear) && !isCorpsUniform;
  const corpsDarkHex = isHashiraUniform ? '#12151f' : '#14161e';

  const kimonoTex = isCorpsUniform
    ? getSharedCorpsGakuranTexture(corpsDarkHex, maxAniso)
    : createVillagerClothingTexture(currentClothingStyle, maxAniso);
  const kimonoMat = new THREE.MeshToonMaterial({
    map: kimonoTex,
    gradientMap: toonGrad,
    side: THREE.DoubleSide,
  });

  const innerTunicTex = isCorpsUniform
    ? getSharedCorpsGakuranTexture('#10121a', maxAniso)
    : createInnerTunicTexture(
        clothCfg.innerTunicHex || '#191a22',
        clothCfg.trimHex || clothCfg.obiHex,
        maxAniso
      );
  const innerTunicMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: innerTunicTex,
    gradientMap: toonGrad,
    side: THREE.DoubleSide,
  });

  const hakamaTex = isCorpsUniform
    ? getSharedCorpsHakamaTexture('#121319', maxAniso)
    : createHakamaTrousersTexture(
        clothCfg.secondaryHex,
        clothCfg.trimHex || clothCfg.obiHex,
        maxAniso
      );
  const pantsMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: hakamaTex,
    gradientMap: toonGrad,
    side: THREE.DoubleSide,
  });

  const obiTex = isCorpsUniform
    ? getSharedCorpsWhiteBeltTexture('#f8fafc', '#cbd5e1', maxAniso)
    : createKakuObiTexture(
        clothCfg.obiHex,
        clothCfg.innerTunicHex || '#232836',
        maxAniso
      );
  const obiMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: obiTex,
    gradientMap: toonGrad,
    side: THREE.DoubleSide,
  });

  const trimMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(isCorpsUniform ? '#e2e8f0' : clothCfg.trimHex || clothCfg.obiHex),
    gradientMap: toonGrad,
    side: THREE.DoubleSide,
  });

  const initialBraidColor =
    clothCfg.trimHex && clothCfg.trimHex.toLowerCase() !== clothCfg.obiHex.toLowerCase()
      ? clothCfg.trimHex
      : '#f1f5f9';
  const obijimeCordMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(initialBraidColor),
    map: getSharedBraidedCordTexture(maxAniso),
    gradientMap: toonGrad,
  });

  const brassTrimMat: THREE.Material = isNpc
    ? getSharedNpcBrassMaterial(toonGrad, isCorpsUniform)
    : new THREE.MeshStandardMaterial({
        color: isCorpsUniform ? 0xf2c94c : 0xd4d4d8,
        metalness: isCorpsUniform ? 0.72 : 0.45,
        roughness: isCorpsUniform ? 0.26 : 0.35,
      });

  // Dedicated Corps uniform hardware materials (shared by NPC Corps & dynamically toggled player Kisatsutai uniform)
  const corpsButtonMat = isNpc
    ? getSharedNpcBrassMaterial(toonGrad, true)
    : new THREE.MeshStandardMaterial({
        color: 0xf2c94c,
        metalness: 0.78,
        roughness: 0.24,
      });
  const corpsBuckleMat = isNpc
    ? getSharedNpcBrassMaterial(toonGrad, false)
    : new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        metalness: 0.82,
        roughness: 0.22,
      });
  const corpsDarkStrapMat = new THREE.MeshToonMaterial({
    color: 0x111218,
    gradientMap: toonGrad,
  });

  const haoriMat = isHashiraUniform
    ? new THREE.MeshToonMaterial({
        color: 0xffffff,
        map: getSharedHashiraHaoriTexture(
          corpsUniform?.haoriPattern || 'flame',
          corpsUniform?.haoriPrimaryHex || '#f8fafc',
          corpsUniform?.haoriSecondaryHex || '#dc2626',
          corpsUniform?.haoriTrimHex || '#f59e0b',
          maxAniso
        ),
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    : null;

  // Player-wearable Nishijin Store Haori materials (only allocated for the player or NPCs explicitly wearing store garments)
  const supportsStoreGarments =
    !isCorpsUniform && (!isNpc || Boolean(appearance.storeOutfitId || appearance.storeHaoriId));
  const playerHaoriMat = supportsStoreGarments
    ? new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    : null;
  const playerHaoriLeftMat = supportsStoreGarments
    ? new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    : null;
  const playerHaoriRightMat = supportsStoreGarments
    ? new THREE.MeshToonMaterial({
        color: 0xffffff,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    : null;
  const playerHaoriLiningMat = supportsStoreGarments
    ? new THREE.MeshToonMaterial({
        color: 0x111827,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    : null;
  const playerHaoriCordMat = supportsStoreGarments
    ? new THREE.MeshToonMaterial({
        color: 0xd4af37,
        gradientMap: toonGrad,
      })
    : null;

  const wrapsMat = isNpc
    ? getSharedWrapsMaterial(toonGrad)
    : cloneSharedMaterial(getSharedWrapsMaterial(toonGrad));

  const travelerKyahanMat = isTraveler
    ? new THREE.MeshToonMaterial({
        color: new THREE.Color(travelerGear?.kyahanHex || '#2a3342'),
        gradientMap: toonGrad,
      })
    : wrapsMat;

  // Woven pale-straw Setta/Zori tatami footbed & dark velvet Hanao straps matching reference footwear
  const sandalMat = isNpc
    ? getSharedSandalMaterial(toonGrad)
    : cloneSharedMaterial(getSharedSandalMaterial(toonGrad));

  const hanaoMat = isNpc
    ? getSharedHanaoMaterial(toonGrad)
    : cloneSharedMaterial(getSharedHanaoMaterial(toonGrad));

  const kamonMat = isNpc
    ? getSharedKamonMaterial(toonGrad)
    : cloneSharedMaterial(getSharedKamonMaterial(toonGrad));

  const hairMat = new THREE.MeshToonMaterial({
    color: new THREE.Color(currentHairColor),
    gradientMap: toonGrad,
  });

  // Weapon Materials (Calibrated PBR with zero blue emissive wash; distinct finishes per katana)
  // Unarmed village NPCs skip allocating all 9 PBR weapon materials AND skip all 35+ katana/scabbard meshes!
  const hasKatanaSubmeshes = !isNpc || initialWeapon.startsWith('katana');
  const needsWeaponMats = !isNpc || initialWeapon !== 'none';
  const bladeMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.42,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      })
    : null;
  const hiltMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.1,
      })
    : null;
  const tsubaMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.3,
        metalness: 0.48,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      })
    : null;
  const guardMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xf5b841,
        roughness: 0.24,
        metalness: 0.58,
        emissive: new THREE.Color(0x2d1800),
        emissiveIntensity: 0.08,
      })
    : null;
  const scabbardMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.22,
        metalness: 0.18,
      })
    : null;
  const sageoMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.56,
        metalness: 0.08,
      })
    : null;
  const jewelMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        roughness: 0.15,
        metalness: 0.28,
        emissive: new THREE.Color(0x5a061c),
        emissiveIntensity: 0.28,
      })
    : null;
  const leatherTipMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0xf5efe0,
        roughness: 0.78,
        metalness: 0.02,
      })
    : null;
  const shinaiCordMat = needsWeaponMats
    ? new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        roughness: 0.64,
        metalness: 0.04,
      })
    : null;

  // 1. Pelvis / Root Hip Pivot (YXZ order prevents gimbal corkscrew during directional rolls & turns)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.rotation.order = 'YXZ';
  pelvisPivot.position.set(0, 0.86, 0);
  root.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(geo.pelvisLathe, isCorpsUniform ? pantsMat : kimonoMat);
  pelvisPivot.add(pelvisMesh);

  // Clean Horizontally-Striped Taishō Kaku-Obi Waist Sash (or Crisp White Corps Military Leather Belt)
  const obiBelt = new THREE.Mesh(geo.obiBeltGeo, obiMat);
  obiBelt.scale.set(1.08, isCorpsUniform ? 0.48 : 1.15, 0.82);
  obiBelt.position.y = 0.068;
  pelvisPivot.add(obiBelt);

  // Front 3D Braided Obijime Cord + Central Front Knot + Hanging Braided Tails (+Z FRONT of kimono belt)
  const frontObiBraidGroup = new THREE.Group();
  frontObiBraidGroup.name = 'front_obi_braid';
  frontObiBraidGroup.visible = !isCorpsUniform;
  const frontObijimeRing = new THREE.Mesh(geo.obijimeBraidRingGeo, obijimeCordMat);
  frontObijimeRing.position.set(0, 0.068, 0);
  const frontBraidCenter = new THREE.Mesh(geo.frontBraidKnotCoreGeo, obijimeCordMat);
  frontBraidCenter.position.set(0, 0.068, 0.178);
  frontObiBraidGroup.add(frontObijimeRing, frontBraidCenter);
  [-1, 1].forEach((side) => {
    const knotLoop = new THREE.Mesh(geo.frontBraidKnotLoopGeo, obijimeCordMat);
    knotLoop.position.set(side * 0.022, 0.069, 0.175);
    knotLoop.rotation.set(0.12, side * 0.22, side * 0.42);

    const braidTail = new THREE.Mesh(geo.frontBraidTailGeo, obijimeCordMat);
    braidTail.position.set(side * 0.017, 0.056, 0.179);
    braidTail.rotation.set(-0.06, 0, side * 0.15);
    frontObiBraidGroup.add(knotLoop, braidTail);
  });
  pelvisPivot.add(frontObiBraidGroup);

  const backObiKnot = new THREE.Mesh(geo.obiKnotGeo, obiMat);
  backObiKnot.position.set(0, 0.068, -0.156);
  backObiKnot.scale.set(0.88, 0.85, 0.42);
  backObiKnot.visible = !isCorpsUniform;
  pelvisPivot.add(backObiKnot);

  const obiRibbonGroup = new THREE.Group();
  obiRibbonGroup.name = 'obi_ribbons';
  obiRibbonGroup.visible = !isCorpsUniform;
  if (!isCorpsUniform) {
    const obiRibL = createSeamlessRibbonCloth(obiMat, -0.032, 0.25, -0.16, 1.1, 'obi_ribbon_L');
    const obiRibR = createSeamlessRibbonCloth(obiMat, 0.032, 0.28, 0.16, 2.3, 'obi_ribbon_R');
    obiRibL.mesh.position.y = 0.04;
    obiRibR.mesh.position.y = 0.04;
    obiRibbonGroup.add(obiRibL.mesh, obiRibR.mesh);
    clothMeshes.push(
      { sim: obiRibL, space: 'pelvis', parentCheck: obiRibbonGroup },
      { sim: obiRibR, space: 'pelvis', parentCheck: obiRibbonGroup }
    );
  }
  pelvisPivot.add(obiRibbonGroup);

  // Authentic Demon Slayer Corps Pelvis Assembly (Gakuran jacket peplum hem below white belt + metallic buckle + prong + keeper)
  let corpsPelvisGroup: THREE.Group | null = null;
  if (isCorpsUniform || supportsStoreGarments) {
    corpsPelvisGroup = new THREE.Group();
    corpsPelvisGroup.name = 'corps_pelvis_assembly';
    corpsPelvisGroup.visible = isCorpsUniform;

    // Tailored dark Gakuran jacket hem extending cleanly below the white belt with iconic front center split
    const gakuranHemSkirt = new THREE.Mesh(geo.gakuranHemSkirtGeo, kimonoMat);
    gakuranHemSkirt.position.set(0, -0.025, 0);
    corpsPelvisGroup.add(gakuranHemSkirt);

    // Metallic rectangular Demon Slayer Corps belt buckle frame + recessed core + horizontal prong pin + white keeper loop
    const beltBuckle = new THREE.Mesh(geo.beltBuckleGeo, corpsBuckleMat);
    beltBuckle.position.set(0, 0.068, 0.165);
    const beltBuckleCore = new THREE.Mesh(geo.beltBuckleCoreGeo, corpsDarkStrapMat);
    beltBuckleCore.position.set(0, 0.068, 0.1665);
    const beltBuckleProng = new THREE.Mesh(geo.beltBuckleProngGeo, corpsBuckleMat);
    beltBuckleProng.position.set(-0.008, 0.068, 0.169);
    const beltKeeper = new THREE.Mesh(geo.beltKeeperGeo, wrapsMat);
    beltKeeper.position.set(0.068, 0.068, 0.16);
    beltKeeper.rotation.y = 0.28;
    corpsPelvisGroup.add(beltBuckle, beltBuckleCore, beltBuckleProng, beltKeeper);

    pelvisPivot.add(corpsPelvisGroup);
  }

  // Physics-Driven Demon Slayer Saya (Katana Scabbard) on Left Hip (-X side)
  // Tilts forward-upward at the front Obi waist (+Z, +Y) and angles backward-downward-outward (-Z, -Y, -X)
  const sayaPivot = new THREE.Group();
  sayaPivot.name = 'saya_scabbard';
  sayaPivot.position.set(-0.244, 0.055, 0.02);
  const sayaRestX = -0.34;
  const sayaRestY = 0.11;
  const sayaRestZ = -0.14;
  sayaPivot.rotation.set(sayaRestX, sayaRestY, sayaRestZ);

  const sheathedKatanaGroup = new THREE.Group();
  sheathedKatanaGroup.name = 'sheathed_katana_hilt';
  sheathedKatanaGroup.position.set(0, 0, 0.161);
  sheathedKatanaGroup.rotation.x = Math.PI / 2;
  sheathedKatanaGroup.visible = false;

  let sayaTube!: THREE.Mesh;
  let sayaKoiguchi!: THREE.Mesh;
  let sayaKoiguchiRim!: THREE.Mesh;
  let sayaMouthVoid!: THREE.Mesh;
  let sayaKurikata!: THREE.Mesh;
  let sayaKaerizuno!: THREE.Mesh;
  let sageoWrapBand!: THREE.Mesh;
  let sageoWrapTrimF!: THREE.Mesh;
  let sageoWrapTrimB!: THREE.Mesh;
  let sayaUpperBand!: THREE.Mesh;
  let sayaUpperBandRim!: THREE.Mesh;
  let sayaMidBand!: THREE.Mesh;
  let sayaMidBandRim!: THREE.Mesh;
  let sayaLowerBand!: THREE.Mesh;
  let sayaKojiri!: THREE.Mesh;
  let sayaKojiriCap!: THREE.Mesh;
  let sageoPivot!: THREE.Group;
  let sheathedHabaki!: THREE.Mesh;
  let sheathedSeppaLow!: THREE.Mesh;
  let sheathedSeppaHigh!: THREE.Mesh;
  let sheathedTsubaGroup!: THREE.Group;
  let sheathedTsubaMesh!: THREE.Mesh;
  let sheathedTsubaRimMesh!: THREE.Mesh;
  let sheathedTsubaJewelGroup!: THREE.Group;
  const sheathedJewelMeshes: Array<{ top: THREE.Mesh; bot: THREE.Mesh; angle: number }> = [];
  let sheathedFuchi!: THREE.Mesh;
  let sheathedFuchiRim!: THREE.Mesh;
  let sheathedHilt!: THREE.Mesh;
  let sheathedTsukaRibGroup!: THREE.Group;
  let sheathedMekugiTop!: THREE.Mesh;
  let sheathedMekugiBot!: THREE.Mesh;
  let sheathedMenukiL!: THREE.Mesh;
  let sheathedMenukiR!: THREE.Mesh;
  let sheathedKashira!: THREE.Mesh;
  let sheathedKashiraRim!: THREE.Mesh;
  let sheathedPommel!: THREE.Mesh;
  let sheathedPommelRing!: THREE.Mesh;

  if (hasKatanaSubmeshes && scabbardMat && guardMat && sageoMat && tsubaMat && jewelMat && hiltMat) {
    sayaTube = new THREE.Mesh(geo.sayaTubeGeo, scabbardMat);
    sayaTube.rotation.x = Math.PI / 2;
    sayaTube.position.z = -0.3;
    sayaPivot.add(sayaTube);

    // Ornamental Koiguchi mouth collar + beveled rim lip + dark recessed interior bore
    sayaKoiguchi = new THREE.Mesh(geo.sayaKoiguchiGeo, guardMat);
    sayaKoiguchi.rotation.x = Math.PI / 2;
    sayaKoiguchi.position.z = 0.137;
    sayaPivot.add(sayaKoiguchi);

    sayaKoiguchiRim = new THREE.Mesh(geo.sayaKoiguchiRimGeo, guardMat);
    sayaKoiguchiRim.rotation.x = Math.PI / 2;
    sayaKoiguchiRim.position.z = 0.159;
    sayaPivot.add(sayaKoiguchiRim);

    sayaMouthVoid = new THREE.Mesh(
      geo.sayaMouthVoidGeo,
      isNpc ? getSharedVoidBasicMaterial() : cloneSharedMaterial(getSharedVoidBasicMaterial())
    );
    sayaMouthVoid.rotation.x = Math.PI / 2;
    sayaMouthVoid.position.z = 0.162;
    sayaPivot.add(sayaMouthVoid);

    // Kurikata cord cleat fused into outer sheath flank + twin gilded Shitodome eyelets
    sayaKurikata = new THREE.Mesh(geo.sayaKurikataGeo, guardMat);
    sayaKurikata.position.set(-0.024, 0, -0.02);
    const shitodomeF = new THREE.Mesh(geo.sayaShitodomeGeo, guardMat);
    shitodomeF.position.set(-0.004, 0, 0.015);
    const shitodomeB = new THREE.Mesh(geo.sayaShitodomeGeo, guardMat);
    shitodomeB.position.set(-0.004, 0, -0.015);
    sayaKurikata.add(shitodomeF, shitodomeB);
    sayaPivot.add(sayaKurikata);

    // Kaerizuno (traditional horn obi belt-catch hook preventing scabbard slip on draw)
    sayaKaerizuno = new THREE.Mesh(geo.sayaKaerizunoGeo, guardMat);
    sayaKaerizuno.position.set(-0.022, 0, -0.14);
    sayaPivot.add(sayaKaerizuno);

    // Snug braided Sageo wrap band + twin metallic retainer trims
    sageoWrapBand = new THREE.Mesh(geo.sageoWrapBandGeo, sageoMat);
    sageoWrapBand.rotation.x = Math.PI / 2;
    sageoWrapBand.position.z = -0.02;
    sayaPivot.add(sageoWrapBand);

    sageoWrapTrimF = new THREE.Mesh(geo.sageoWrapTrimGeo, guardMat);
    sageoWrapTrimF.rotation.x = Math.PI / 2;
    sageoWrapTrimF.position.z = 0.02;
    sageoWrapTrimB = new THREE.Mesh(geo.sageoWrapTrimGeo, guardMat);
    sageoWrapTrimB.rotation.x = Math.PI / 2;
    sageoWrapTrimB.position.z = -0.06;
    sayaPivot.add(sageoWrapTrimF, sageoWrapTrimB);

    // Upper, Mid & Lower ornamental Semegane/Ashi reinforcement bands with stepped center ribs
    sayaUpperBand = new THREE.Mesh(geo.sayaMidBandGeo, guardMat);
    sayaUpperBand.rotation.x = Math.PI / 2;
    sayaUpperBand.position.z = -0.18;
    sayaUpperBandRim = new THREE.Mesh(geo.sayaBandRimGeo, guardMat);
    sayaUpperBandRim.rotation.x = Math.PI / 2;
    sayaUpperBandRim.position.z = -0.18;
    sayaPivot.add(sayaUpperBand, sayaUpperBandRim);

    sayaMidBand = new THREE.Mesh(geo.sayaMidBandGeo, guardMat);
    sayaMidBand.rotation.x = Math.PI / 2;
    sayaMidBand.position.z = -0.39;
    sayaMidBandRim = new THREE.Mesh(geo.sayaBandRimGeo, guardMat);
    sayaMidBandRim.rotation.x = Math.PI / 2;
    sayaMidBandRim.position.z = -0.39;
    sayaPivot.add(sayaMidBand, sayaMidBandRim);

    sayaLowerBand = new THREE.Mesh(geo.sayaMidBandGeo, guardMat);
    sayaLowerBand.rotation.x = Math.PI / 2;
    sayaLowerBand.position.z = -0.58;
    sayaPivot.add(sayaLowerBand);

    // Snug Kojiri metallic end collar + closed domed Kojiri tip cap sealing the TubeGeometry end
    sayaKojiri = new THREE.Mesh(geo.sayaKojiriGeo, guardMat);
    sayaKojiri.rotation.x = Math.PI / 2;
    sayaKojiri.position.z = -0.73;
    sayaKojiriCap = new THREE.Mesh(geo.sayaKojiriCapGeo, guardMat);
    sayaKojiriCap.rotation.x = Math.PI / 2;
    sayaKojiriCap.position.z = -0.76;
    sayaPivot.add(sayaKojiri, sayaKojiriCap);

    // Sheathed Katana Hilt + Sculpted Tsuba + Seppa + Fuchi + Tsukamaki Ribs + Mekugi + Menuki + Kashira
    sheathedHabaki = new THREE.Mesh(geo.katanaHabakiGeo, guardMat);
    sheathedHabaki.position.set(0, 0.006, 0);
    sheathedKatanaGroup.add(sheathedHabaki);

    sheathedSeppaLow = new THREE.Mesh(geo.katanaSeppaGeo, guardMat);
    sheathedSeppaLow.position.y = 0.019;

    // Procedural Sheathed Tsuba Guard matching the drawn weapon spec
    sheathedTsubaGroup = new THREE.Group();
    sheathedTsubaGroup.position.y = 0.027;
    sheathedTsubaMesh = new THREE.Mesh(geo.katanaTsubaOrnateGeo, tsubaMat);
    sheathedTsubaRimMesh = new THREE.Mesh(geo.katanaTsubaRimGeo, guardMat);
    sheathedTsubaJewelGroup = new THREE.Group();
    for (let ji = 0; ji < 4; ji++) {
      const ja = (ji / 4) * Math.PI * 2;
      const jTop = new THREE.Mesh(geo.katanaJewelGeo, jewelMat);
      const jBot = new THREE.Mesh(geo.katanaJewelGeo, jewelMat);
      jTop.position.set(Math.cos(ja) * 0.048, 0.0085, Math.sin(ja) * 0.048);
      jBot.position.set(Math.cos(ja) * 0.048, -0.0085, Math.sin(ja) * 0.048);
      sheathedTsubaJewelGroup.add(jTop, jBot);
      sheathedJewelMeshes.push({ top: jTop, bot: jBot, angle: ja });
    }
    sheathedTsubaGroup.add(sheathedTsubaMesh, sheathedTsubaRimMesh, sheathedTsubaJewelGroup);

    sheathedSeppaHigh = new THREE.Mesh(geo.katanaSeppaGeo, guardMat);
    sheathedSeppaHigh.position.y = 0.035;
    sheathedFuchi = new THREE.Mesh(geo.katanaFuchiGeo, guardMat);
    sheathedFuchi.position.y = 0.049;
    sheathedFuchiRim = new THREE.Mesh(geo.katanaCollarRimGeo, guardMat);
    sheathedFuchiRim.position.y = 0.039;
    sheathedKatanaGroup.add(
      sheathedSeppaLow,
      sheathedTsubaGroup,
      sheathedSeppaHigh,
      sheathedFuchi,
      sheathedFuchiRim
    );

    sheathedHilt = new THREE.Mesh(geo.sheathedHiltGeo, hiltMat);
    sheathedHilt.position.y = 0.18;
    sheathedKatanaGroup.add(sheathedHilt);

    // 3D Sculpted Tsukamaki raised wrap ridges hugging the sheathed Rikko hilt
    sheathedTsukaRibGroup = new THREE.Group();
    for (let ri = 0; ri < 6; ri++) {
      const frac = (ri + 0.5) / 6;
      const rib = new THREE.Mesh(geo.katanaTsukaRibGeo, hiltMat);
      const waistScale = 1.0 - Math.sin(frac * Math.PI) * 0.085;
      rib.position.y = -0.115 + frac * 0.23;
      rib.scale.set(waistScale, 1, waistScale);
      sheathedTsukaRibGroup.add(rib);
    }
    sheathedTsukaRibGroup.position.y = 0.18;
    sheathedKatanaGroup.add(sheathedTsukaRibGroup);

    // Dual flush bamboo Mekugi retaining pegs
    sheathedMekugiTop = new THREE.Mesh(geo.katanaMekugiPinGeo, guardMat);
    sheathedMekugiTop.position.set(0, 0.095, 0);
    sheathedMekugiBot = new THREE.Mesh(geo.katanaMekugiPinGeo, guardMat);
    sheathedMekugiBot.position.set(0, 0.258, 0);
    sheathedKatanaGroup.add(sheathedMekugiTop, sheathedMekugiBot);

    sheathedMenukiL = new THREE.Mesh(geo.katanaMenukiGeo, guardMat);
    sheathedMenukiL.position.set(-0.0195, 0.155, 0);
    sheathedMenukiR = new THREE.Mesh(geo.katanaMenukiGeo, guardMat);
    sheathedMenukiR.position.set(0.0195, 0.208, 0);
    sheathedKatanaGroup.add(sheathedMenukiL, sheathedMenukiR);

    sheathedKashira = new THREE.Mesh(geo.katanaKashiraGeo, guardMat);
    sheathedKashira.position.y = 0.312;
    sheathedKashiraRim = new THREE.Mesh(geo.katanaCollarRimGeo, guardMat);
    sheathedKashiraRim.position.y = 0.299;
    sheathedPommel = new THREE.Mesh(geo.katanaPommelBeadGeo, guardMat);
    sheathedPommel.position.y = 0.328;
    sheathedPommelRing = new THREE.Mesh(geo.katanaPommelRingGeo, guardMat);
    sheathedPommelRing.position.y = 0.342;
    sheathedKatanaGroup.add(
      sheathedKashira,
      sheathedKashiraRim,
      sheathedPommel,
      sheathedPommelRing
    );

    sayaPivot.add(sheathedKatanaGroup);

    // Braided Sageo Musubi Knot + Twin 3-Link Articulated Physics Silk Cords + Gilded Fusa Tassels
    // Root knot sits flush inside the Kurikata eyelet; each child link pivots at the exact bottom joint of its parent!
    sageoPivot = new THREE.Group();
    sageoPivot.name = 'sageo_cord_root';
    sageoPivot.position.set(-0.028, 0, -0.02);
    const sageoKnot = new THREE.Mesh(geo.sageoKnotGeo, sageoMat);
    sageoKnot.position.set(0, -0.002, 0);
    sageoPivot.add(sageoKnot);

    const buildArticulatedSageoCord = (
      idPrefix: string,
      anchorX: number,
      anchorZ: number,
      segScaleY: number,
      restX: number,
      restZ: number,
      phaseBase: number
    ) => {
      const linkLen = 0.07 * segScaleY;

      const seg1 = new THREE.Group();
      seg1.name = `${idPrefix}_1`;
      seg1.position.set(anchorX, -0.006, anchorZ);
      const mesh1 = new THREE.Mesh(geo.sageoSegGeo, sageoMat);
      mesh1.scale.set(1, segScaleY, 1);
      const joint1 = new THREE.Mesh(geo.sageoJointGeo, sageoMat);
      joint1.position.set(0, -linkLen, 0);
      seg1.add(mesh1, joint1);

      const seg2 = new THREE.Group();
      seg2.name = `${idPrefix}_2`;
      seg2.position.set(0, -linkLen, 0);
      const mesh2 = new THREE.Mesh(geo.sageoSegGeo, sageoMat);
      mesh2.scale.set(0.96, segScaleY * 0.96, 0.96);
      const joint2 = new THREE.Mesh(geo.sageoJointGeo, sageoMat);
      joint2.position.set(0, -linkLen * 0.96, 0);
      seg2.add(mesh2, joint2);
      seg1.add(seg2);

      const seg3 = new THREE.Group();
      seg3.name = `${idPrefix}_3`;
      seg3.position.set(0, -linkLen * 0.96, 0);
      const mesh3 = new THREE.Mesh(geo.sageoSegGeo, sageoMat);
      mesh3.scale.set(0.92, segScaleY * 0.72, 0.92);
      const tipDrop = -linkLen * 0.72;
      const fusaCap = new THREE.Mesh(geo.sageoTasselCapGeo, guardMat);
      fusaCap.position.set(0, tipDrop, 0);
      const fusaFringe = new THREE.Mesh(geo.sageoFusaFringeGeo, sageoMat);
      fusaFringe.position.set(0, tipDrop, 0);
      seg3.add(mesh3, fusaCap, fusaFringe);
      seg2.add(seg3);

      sageoPivot.add(seg1);

      // Register 3 cascading second-order pendulum spring links for natural silk whip & inertia
      accessorySpringNodes.push(
        {
          pivot: seg1,
          restRotX: restX,
          restRotZ: restZ,
          rotX: restX,
          rotZ: restZ,
          velX: 0,
          velZ: 0,
          stiffness: 42,
          damping: 3.1,
          windSensitivity: 1.55,
          phaseOffset: phaseBase,
          chainOrder: 1,
          minX: -1.15,
          maxX: 1.25,
          minZ: -1.1,
          maxZ: 0.75,
        },
        {
          pivot: seg2,
          restRotX: 0.04,
          restRotZ: restZ * 0.25,
          rotX: 0.04,
          rotZ: restZ * 0.25,
          velX: 0,
          velZ: 0,
          stiffness: 32,
          damping: 2.55,
          windSensitivity: 1.85,
          phaseOffset: phaseBase + 0.85,
          chainOrder: 2,
          minX: -1.25,
          maxX: 1.25,
          minZ: -1.1,
          maxZ: 0.95,
        },
        {
          pivot: seg3,
          restRotX: 0.05,
          restRotZ: 0,
          rotX: 0.05,
          rotZ: 0,
          velX: 0,
          velZ: 0,
          stiffness: 24,
          damping: 2.1,
          windSensitivity: 2.15,
          phaseOffset: phaseBase + 1.65,
          chainOrder: 3,
          minX: -1.35,
          maxX: 1.35,
          minZ: -1.15,
          maxZ: 1.15,
        }
      );
    };

    // Twin braided Sageo tails with subtle length/phase asymmetry so they separate and trail like real silk
    buildArticulatedSageoCord('sageo_cord_a', -0.004, 0.007, 1.05, 0.34, -0.06, 1.15);
    buildArticulatedSageoCord('sageo_cord_b', -0.002, -0.007, 0.9, 0.34, -0.14, 2.45);
    sayaPivot.add(sageoPivot);

    pelvisPivot.add(sayaPivot);

    accessorySpringNodes.push({
      pivot: sayaPivot,
      restRotX: sayaRestX,
      restRotY: sayaRestY,
      restRotZ: sayaRestZ,
      rotX: sayaRestX,
      rotY: sayaRestY,
      rotZ: sayaRestZ,
      velX: 0,
      velZ: 0,
      velY: 0,
      stiffness: 68,
      damping: 5.4,
      windSensitivity: 0.56,
      phaseOffset: 0.5,
      minX: -0.58,
      maxX: -0.08,
      minZ: -0.34,
      maxZ: -0.07, // Strictly outward (-X) so scabbard never intersects left hip/skirt
      minY: -0.04,
      maxY: 0.28,
    });
  }

  // 1C. Taishō Hunter Waist Lantern (Chōchin) clipped to RIGHT hip (+X), OPPOSITE to the Katana scabbard (-X)
  // For NPCs without an equipped lantern, skip adding the lantern meshes AND the PointLight to the scene graph
  // so 70+ NPCs never pollute Three.js light lists or trigger WebGL shader recompilations on village entry!
  const lanternPivot = new THREE.Group();
  lanternPivot.name = 'waist_lantern';
  lanternPivot.position.set(0.242, 0.048, 0.095);
  lanternPivot.rotation.set(-0.08, 0, 0.14);

  const buildFullLantern = !isNpc || initialLantern;
  let lanternPaperMat: THREE.MeshStandardMaterial;
  let lanternFlameMat: THREE.MeshBasicMaterial;
  let lanternHaloMat: THREE.SpriteMaterial | null = null;
  // Physically balanced warm PointLight (decay 1.35 prevents harsh white mirror blowout on nearby terrain!)
  const lanternLight = new THREE.PointLight(0xffb44c, 0, 26, 1.35);
  lanternLight.position.set(0.14, -0.12, 0.14);

  if (buildFullLantern) {
    const lanternMetalMat = new THREE.MeshStandardMaterial({
      color: 0x221c18,
      metalness: 0.72,
      roughness: 0.36,
    });
    const lanternBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a64a,
      metalness: 0.82,
      roughness: 0.26,
    });
    const lanternTasselMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.72,
      metalness: 0.05,
    });
    lanternPaperMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      map: createWaistLanternTexture(),
      emissive: new THREE.Color(0xff9830),
      emissiveMap: createWaistLanternTexture(),
      emissiveIntensity: 0.45,
      roughness: 0.82,
      metalness: 0.0,
    });
    lanternFlameMat = new THREE.MeshBasicMaterial({
      color: 0xffebb8,
      transparent: true,
      opacity: 0.92,
    });

    const beltClip = new THREE.Mesh(geo.lanternBeltClipGeo, lanternBrassMat);
    beltClip.position.set(-0.012, 0.01, 0);
    const hookRing = new THREE.Mesh(geo.lanternHookRingGeo, lanternBrassMat);
    hookRing.position.set(0.006, -0.018, 0);
    const wireBail = new THREE.Mesh(geo.lanternWireBailGeo, lanternBrassMat);
    wireBail.position.set(0.008, -0.044, 0);

    // Ornate top smoke vent hood (Kasa) + dark lacquer top cap + brass ring
    const ventHood = new THREE.Mesh(geo.lanternVentHoodGeo, lanternMetalMat);
    ventHood.position.set(0.008, -0.036, 0);
    const topCap = new THREE.Mesh(geo.lanternCapGeo, lanternMetalMat);
    topCap.position.set(0.008, -0.052, 0);
    const lanternBody = new THREE.Mesh(geo.lanternBodyGeo, lanternPaperMat);
    lanternBody.position.set(0.008, -0.132, 0);
    const bottomCap = new THREE.Mesh(geo.lanternCapGeo, lanternMetalMat);
    bottomCap.scale.set(0.94, 1.0, 0.94);
    bottomCap.position.set(0.008, -0.212, 0);
    const bottomFinial = new THREE.Mesh(geo.lanternBottomFinialGeo, lanternBrassMat);
    bottomFinial.rotation.x = Math.PI;
    bottomFinial.position.set(0.008, -0.232, 0);
    const bottomTassel = new THREE.Mesh(geo.lanternTasselGeo, lanternTasselMat);
    bottomTassel.position.set(0.008, -0.264, 0);

    lanternPivot.add(
      beltClip,
      hookRing,
      wireBail,
      ventHood,
      topCap,
      lanternBody,
      bottomCap,
      bottomFinial,
      bottomTassel
    );

    // Sculpted bamboo/lacquer accent hoops hugging the bulbous Chōchin contour
    [
      { ry: -0.088, s: 0.96 },
      { ry: -0.132, s: 1.04 },
      { ry: -0.176, s: 0.96 },
    ].forEach(({ ry, s }) => {
      const rib = new THREE.Mesh(geo.lanternRibGeo, lanternMetalMat);
      rib.position.set(0.008, ry, 0);
      rib.scale.set(s, 1, s);
      lanternPivot.add(rib);
    });

    const flameCore = new THREE.Mesh(geo.lanternFlameGeo, lanternFlameMat);
    flameCore.position.set(0.008, -0.132, 0);
    lanternPivot.add(flameCore);

    // Soft additive volumetric halo glow sprite around the Chōchin paper body
    lanternHaloMat = new THREE.SpriteMaterial({
      map: createLanternHaloTexture(),
      color: 0xffc864,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lanternHaloSprite = new THREE.Sprite(lanternHaloMat);
    lanternHaloSprite.position.set(0.008, -0.132, 0);
    lanternHaloSprite.scale.set(0.48, 0.54, 1);
    lanternPivot.add(lanternHaloSprite);

    lanternPivot.add(lanternLight);

    lanternPivot.visible = initialLantern;
    pelvisPivot.add(lanternPivot);

    accessorySpringNodes.push({
      pivot: lanternPivot,
      restRotX: -0.08,
      restRotZ: 0.14,
      rotX: -0.08,
      rotZ: 0.14,
      velX: 0,
      velZ: 0,
      stiffness: 56,
      damping: 3.9,
      windSensitivity: 0.95,
      phaseOffset: 2.15,
      chainOrder: 1,
      minX: -0.45,
      maxX: 0.42,
      minZ: 0.05, // Strictly outward (+X) away from right hip & thigh
      maxZ: 0.48,
    });
  } else {
    if (!cachedSharedLanternPaperMat) {
      cachedSharedLanternPaperMat = markSharedSingleton(
        new THREE.MeshStandardMaterial({ color: 0xf7e6c4 })
      );
    }
    if (!cachedSharedLanternFlameMat) {
      cachedSharedLanternFlameMat = markSharedSingleton(
        new THREE.MeshBasicMaterial({ color: 0xffe49e })
      );
    }
    lanternPaperMat = cachedSharedLanternPaperMat;
    lanternFlameMat = cachedSharedLanternFlameMat;
    lanternPivot.visible = false;
  }

  // 2. Multi-Jointed Legs (sleek inner legs under straight Nagagi kimono, no loose thigh bells)
  const buildArticulatedLeg = (side: -1 | 1) => {
    const legPantsMat = isCorpsUniform ? pantsMat : innerTunicMat;
    const hipPivot = new THREE.Group();
    const thighMesh = new THREE.Mesh(geo.thighCone, legPantsMat);
    if (isCorpsUniform) thighMesh.scale.set(1.18, 1.0, 1.15);
    thighMesh.position.y = -0.19;
    hipPivot.add(thighMesh);

    // Voluminous pleated Demon Slayer Tattsuke-hakama thigh bloom (toggled for Corps uniform)
    let corpsHakamaPuff: THREE.Mesh | null = null;
    if (isCorpsUniform || supportsStoreGarments) {
      corpsHakamaPuff = new THREE.Mesh(geo.hakamaThighPuffGeo, pantsMat);
      corpsHakamaPuff.visible = isCorpsUniform;
      hipPivot.add(corpsHakamaPuff);
    }

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.38, 0);
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(geo.kneeSphere, legPantsMat);
    kneePivot.add(kneeCap);

    // Clean tailored dark Nagagi inner shin / trouser drape above white Tabi ankle
    const calfMesh = new THREE.Mesh(geo.calfCyl, legPantsMat);
    calfMesh.position.y = -0.19;
    kneePivot.add(calfMesh);

    // Authentic Demon Slayer White Kyahan Shin-Wraps with black crossed cords & gathered hakama knee tuck
    let corpsKyahanGroup: THREE.Group | null = null;
    if (isCorpsUniform || supportsStoreGarments) {
      corpsKyahanGroup = new THREE.Group();
      corpsKyahanGroup.name = 'corps_kyahan_wraps';
      corpsKyahanGroup.visible = isCorpsUniform;

      const kneeCuff = new THREE.Mesh(geo.hakamaKneeCuffGeo, pantsMat);
      kneeCuff.position.y = -0.055;
      corpsKyahanGroup.add(kneeCuff);

      const kyahanWrap = new THREE.Mesh(geo.kyahanWrapGeo, wrapsMat);
      kyahanWrap.position.y = -0.228;
      const kyahanCordTop = new THREE.Mesh(geo.kyahanCordTopGeo, corpsDarkStrapMat);
      kyahanCordTop.position.y = -0.102;
      const kyahanCordMid = new THREE.Mesh(geo.kyahanCordMidGeo, corpsDarkStrapMat);
      kyahanCordMid.position.y = -0.222;
      const kyahanCordBot = new THREE.Mesh(geo.kyahanCordBotGeo, corpsDarkStrapMat);
      kyahanCordBot.position.y = -0.338;
      corpsKyahanGroup.add(kyahanWrap, kyahanCordTop, kyahanCordMid, kyahanCordBot);

      // Iconic Demon Slayer diagonal X-crossed black wrapping straps across front & sides of white Kyahan
      [-0.162, -0.28].forEach((cy) => {
        const zRad = cy > -0.2 ? 0.072 : 0.067;
        [-1, 1].forEach((tilt) => {
          const frontCross = new THREE.Mesh(geo.kyahanCrossStrapGeo, corpsDarkStrapMat);
          frontCross.position.set(0, cy, zRad);
          frontCross.rotation.z = tilt * 0.54;
          corpsKyahanGroup!.add(frontCross);

          const backCross = new THREE.Mesh(geo.kyahanCrossStrapGeo, corpsDarkStrapMat);
          backCross.position.set(0, cy, -zRad);
          backCross.rotation.z = -tilt * 0.54;
          corpsKyahanGroup!.add(backCross);
        });
      });

      kneePivot.add(corpsKyahanGroup);
    } else if (isTraveler && travelerGear?.hasKyahanWraps !== false) {
      // Road traveler dyed indigo/linen Kyahan wraps
      const kyahanWrap = new THREE.Mesh(geo.kyahanWrapGeo, travelerKyahanMat);
      kyahanWrap.position.y = -0.225;
      const kyahanCordTop = new THREE.Mesh(geo.kyahanCordTopGeo, innerTunicMat);
      kyahanCordTop.position.y = -0.105;
      const kyahanCordMid = new THREE.Mesh(geo.kyahanCordMidGeo, innerTunicMat);
      kyahanCordMid.position.y = -0.21;
      const kyahanCordBot = new THREE.Mesh(geo.kyahanCordBotGeo, innerTunicMat);
      kyahanCordBot.position.y = -0.32;
      kneePivot.add(kyahanWrap, kyahanCordTop, kyahanCordMid, kyahanCordBot);
    }

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.39, 0);
    kneePivot.add(anklePivot);

    // Crisp white Tabi sock ankle cuff & foot
    const tabiAnkleCuff = new THREE.Mesh(geo.tabiAnkleCuffGeo, wrapsMat);
    tabiAnkleCuff.position.y = 0.01;
    anklePivot.add(tabiAnkleCuff);

    const footMesh = new THREE.Mesh(geo.footCapsule, wrapsMat);
    footMesh.position.set(0, -0.04, 0.055);
    anklePivot.add(footMesh);

    // Woven pale-straw Setta / Zori sole with dark underside trim
    const warajiSole = new THREE.Mesh(geo.warajiSoleGeo, sandalMat);
    warajiSole.scale.set(0.92, 1.0, 1.78);
    warajiSole.position.set(0, -0.07, 0.055);
    anklePivot.add(warajiSole);

    // Dark velvet/leather Hanao V-straps matching reference sandals
    [-1, 1].forEach((s) => {
      const strap = new THREE.Mesh(geo.sandalStrapGeo, hanaoMat);
      strap.position.set(s * 0.024, -0.022, 0.068);
      strap.rotation.y = s * 0.36;
      strap.rotation.x = 0.16;
      anklePivot.add(strap);
    });

    return {
      hipPivot,
      kneePivot,
      anklePivot,
      thighMesh,
      kneeCap,
      calfMesh,
      corpsHakamaPuff,
      corpsKyahanGroup,
    };
  };

  const leftLeg = buildArticulatedLeg(-1);
  leftLeg.hipPivot.position.set(-0.125, -0.06, 0);
  const rightLeg = buildArticulatedLeg(1);
  rightLeg.hipPivot.position.set(0.125, -0.06, 0);
  pelvisPivot.add(leftLeg.hipPivot, rightLeg.hipPivot);

  // 3. Spine / Upper Torso Pivot: Fitted Crossed V-Neck Kimono (Nagagi) — Clean Base Ready for Haori
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.06, 0);
  pelvisPivot.add(spinePivot);

  // Fitted Inner Kimono / Corps Gakuran Jacket Torso
  const torsoMesh = new THREE.Mesh(geo.torsoLathe, kimonoMat);
  spinePivot.add(torsoMesh);

  // Skin chest V-opening + crisp white Han-eri under-collar + crossed left-over-right Kimono Eri lapels
  const neckVBackdrop = new THREE.Mesh(geo.neckVBackdropGeo, skinMat);
  neckVBackdrop.position.set(0, 0.64, 0.125);
  neckVBackdrop.rotation.x = -0.18;

  const hanEriLeft = new THREE.Mesh(geo.hanEriGeo, wrapsMat);
  hanEriLeft.position.set(-0.036, 0.59, 0.144);
  hanEriLeft.rotation.z = -0.34;
  hanEriLeft.rotation.x = -0.16;

  const hanEriRight = new THREE.Mesh(geo.hanEriGeo, wrapsMat);
  hanEriRight.position.set(0.036, 0.59, 0.142);
  hanEriRight.rotation.z = 0.34;
  hanEriRight.rotation.x = -0.16;

  // Crossed Kimono outer Eri lapels (left-over-right traditional overlap)
  const kimonoEriLeft = new THREE.Mesh(geo.kimonoEriGeo, kimonoMat);
  kimonoEriLeft.position.set(-0.042, 0.52, 0.15);
  kimonoEriLeft.rotation.z = -0.33;
  kimonoEriLeft.rotation.x = -0.15;

  const kimonoEriRight = new THREE.Mesh(geo.kimonoEriGeo, kimonoMat);
  kimonoEriRight.position.set(0.042, 0.52, 0.146);
  kimonoEriRight.rotation.z = 0.33;
  kimonoEriRight.rotation.x = -0.15;

  spinePivot.add(
    neckVBackdrop,
    hanEriLeft,
    hanEriRight,
    kimonoEriLeft,
    kimonoEriRight
  );

  // Demon Slayer–Inspired Inter-Village Traveler Gear on Torso (Taishō Shoulder Cloak & Packs)
  if (isTraveler && travelerGear) {
    const packStyle = travelerGear.packStyle || 'none';
    const hasBackPack = packStyle !== 'none';

    if (travelerGear.cloakHex) {
      const cloakMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(travelerGear.cloakHex),
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      });
      const cloakTrimMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(travelerGear.cloakTrimHex || '#c5a059'),
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      });
      const capeSim = createSeamlessCapeCloth(
        [cloakMat, cloakTrimMat],
        'seamless_travel_cape',
        0.65,
        hasBackPack
      );
      const cloakClasp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.024), cloakTrimMat);
      cloakClasp.position.set(0, 0.57, 0.166);
      spinePivot.add(capeSim.mesh, cloakClasp);
      clothMeshes.push({ sim: capeSim, space: 'spine' });
    }

    if (hasBackPack) {
      const packGroup = new THREE.Group();
      packGroup.name = 'traveler_backpack';
      const strapMat = new THREE.MeshToonMaterial({ color: 0x3b2c20, gradientMap: toonGrad });

      // Woven hemp shoulder straps hugging the chest & upper shoulders
      [-1, 1].forEach((side) => {
        const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.024), strapMat);
        frontStrap.position.set(side * 0.145, 0.48, 0.148);
        frontStrap.rotation.x = -0.09;
        frontStrap.rotation.z = side * 0.08;
        const topStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.32), strapMat);
        topStrap.position.set(side * 0.145, 0.66, -0.01);
        packGroup.add(frontStrap, topStrap);
      });

      if (packStyle === 'bamboo_charcoal_basket') {
        // Classic Taishō woven bamboo Sumikago (Charcoal & Firewood Basket like Tanjiro's!)
        const bambooMat = new THREE.MeshToonMaterial({ color: 0xa47440, gradientMap: toonGrad });
        const bambooRimMat = new THREE.MeshToonMaterial({ color: 0x5b3b1e, gradientMap: toonGrad });
        const charcoalMat = new THREE.MeshToonMaterial({ color: 0x1c1c20, gradientMap: toonGrad });
        const woodLogMat = new THREE.MeshToonMaterial({ color: 0x70492b, gradientMap: toonGrad });

        const basketBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.21), bambooMat);
        basketBody.position.set(0, 0.38, -0.255);
        const basketRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.036, 0.23), bambooRimMat);
        basketRimTop.position.set(0, 0.595, -0.255);
        const basketRimMid = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.024, 0.22), bambooRimMat);
        basketRimMid.position.set(0, 0.38, -0.255);
        const basketRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.325, 0.032, 0.215), bambooRimMat);
        basketRimBot.position.set(0, 0.17, -0.255);
        packGroup.add(basketBody, basketRimTop, basketRimMid, basketRimBot);

        // Bundled charcoal billets & split mountain firewood sticking above basket top
        for (let ci = 0; ci < 4; ci++) {
          const isLog = ci % 2 === 1;
          const stick = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.031, 0.24, 7),
            isLog ? woodLogMat : charcoalMat
          );
          stick.position.set(-0.085 + ci * 0.056, 0.635 + (ci % 2) * 0.025, -0.255 + ((ci % 3) - 1) * 0.03);
          stick.rotation.z = (ci - 1.5) * 0.11;
          stick.rotation.x = -0.1;
          packGroup.add(stick);
        }
      } else if (packStyle === 'wisteria_furoshiki') {
        // Indigo-wisteria wrapped Taishō Furoshiki cloth bundle + rolled bamboo sleeping mat
        const furoshikiMat = new THREE.MeshToonMaterial({ color: 0x4f3f7b, gradientMap: toonGrad });
        const knotClothMat = new THREE.MeshToonMaterial({ color: 0xd9cdb8, gradientMap: toonGrad });
        const matReedMat = new THREE.MeshToonMaterial({ color: 0xc2a366, gradientMap: toonGrad });

        const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.36, 0.22), furoshikiMat);
        packBody.position.set(0, 0.39, -0.26);
        const crossTieH = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.032, 0.235), knotClothMat);
        crossTieH.position.set(0, 0.39, -0.26);
        const crossTieV = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.375, 0.235), knotClothMat);
        crossTieV.position.set(0, 0.39, -0.26);
        const sleepingMat = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.42, 10), matReedMat);
        sleepingMat.rotation.z = Math.PI / 2;
        sleepingMat.position.set(0, 0.59, -0.255);
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), brassTrimMat);
        bell.position.set(0.145, 0.24, -0.365);
        packGroup.add(packBody, crossTieH, crossTieV, sleepingMat, bell);
      } else if (packStyle === 'medicine_peddler') {
        // Apothecary wooden drawer chest + brass fittings + hanging gourd (hyōtan)
        const boxWoodMat = new THREE.MeshToonMaterial({ color: 0x6b4125, gradientMap: toonGrad });
        const drawerWoodMat = new THREE.MeshToonMaterial({ color: 0x875633, gradientMap: toonGrad });
        const gourdMat = new THREE.MeshToonMaterial({ color: 0xb97a38, gradientMap: toonGrad });

        const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.21), boxWoodMat);
        chestBody.position.set(0, 0.39, -0.255);
        packGroup.add(chestBody);
        for (let di = 0; di < 3; di++) {
          const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.095, 0.02), drawerWoodMat);
          drawer.position.set(0, 0.265 + di * 0.125, -0.362);
          const pull = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), brassTrimMat);
          pull.position.set(0, 0.265 + di * 0.125, -0.376);
          packGroup.add(drawer, pull);
        }
        const gourdBot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), gourdMat);
        gourdBot.position.set(-0.185, 0.29, -0.255);
        const gourdTop = new THREE.Mesh(new THREE.SphereGeometry(0.031, 8, 8), gourdMat);
        gourdTop.position.set(-0.185, 0.355, -0.255);
        packGroup.add(gourdBot, gourdTop);
      }

      spinePivot.add(packGroup);
    }
  }

  let haoriTrimMat: THREE.MeshToonMaterial | null = null;

  let corpsTorsoGroup: THREE.Group | null = null;
  if (isCorpsUniform || supportsStoreGarments) {
    if (isCorpsUniform) {
      neckVBackdrop.visible = false;
      hanEriLeft.visible = false;
      hanEriRight.visible = false;
      kimonoEriLeft.visible = false;
      kimonoEriRight.visible = false;
    }

    corpsTorsoGroup = new THREE.Group();
    corpsTorsoGroup.name = 'corps_gakuran_torso';
    corpsTorsoGroup.visible = isCorpsUniform;

    // 1. Iconic Tall Standing Black Gakuran Collar (Tsume-eri) + Crisp White Inner Collar Rim (Karā) + Front Clasp Seam
    const gakuranCollar = new THREE.Mesh(geo.gakuranCollarGeo, kimonoMat);
    gakuranCollar.position.set(0, 0.722, 0.005);
    const gakuranWhiteTrim = new THREE.Mesh(geo.gakuranWhiteTrimGeo, wrapsMat);
    gakuranWhiteTrim.position.set(0, 0.776, 0.005);
    const gakuranCollarSlit = new THREE.Mesh(geo.gakuranCollarSlitGeo, corpsDarkStrapMat);
    gakuranCollarSlit.position.set(0, 0.724, 0.088);
    corpsTorsoGroup.add(gakuranCollar, gakuranWhiteTrim, gakuranCollarSlit);

    // 2. 5 Gleaming Gold/Brass Gakuran Front Buttons seated flush along the exact torsoLathe curve
    const buttonCoords: Array<[number, number]> = [
      [0.595, 0.158],
      [0.488, 0.149],
      [0.382, 0.132],
      [0.278, 0.114],
      [0.175, 0.104],
    ];
    for (let bi = 0; bi < buttonCoords.length; bi++) {
      const [by, bz] = buttonCoords[bi];
      const btn = new THREE.Mesh(geo.gakuranBtnGeo, corpsButtonMat);
      btn.position.set(0, by, bz);
      corpsTorsoGroup.add(btn);
    }

    // 3. Twin Tailored Gakuran Chest Pockets with Beveled Top Flaps & Small Gold Buttons
    [-1, 1].forEach((side) => {
      const pocketGroup = new THREE.Group();
      pocketGroup.position.set(side * 0.094, 0.478, 0.135);
      pocketGroup.rotation.set(-0.08, side * 0.28, 0);

      const pocketBody = new THREE.Mesh(geo.gakuranPocketGeo, kimonoMat);
      const pocketFlap = new THREE.Mesh(geo.gakuranPocketFlapGeo, innerTunicMat);
      pocketFlap.position.set(0, 0.025, 0.004);
      const pocketBtn = new THREE.Mesh(geo.gakuranSmallBtnGeo, corpsButtonMat);
      pocketBtn.position.set(0, 0.022, 0.014);

      pocketGroup.add(pocketBody, pocketFlap, pocketBtn);
      corpsTorsoGroup!.add(pocketGroup);
    });

    // 4. Iconic Bold Calligraphic White Kanji 「滅」 (Metsu - Destroy) wrapped seamlessly onto curved back
    const metsuBackMat = isNpc
      ? getSharedMetsuBackMaterial(toonGrad)
      : new THREE.MeshToonMaterial({
          map: getSharedMetsuBackTexture(),
          gradientMap: toonGrad,
          transparent: true,
          alphaTest: 0.14,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
    const metsuBackPlate = new THREE.Mesh(geo.metsuBackPlateGeo, metsuBackMat);
    corpsTorsoGroup.add(metsuBackPlate);

    spinePivot.add(corpsTorsoGroup);
  }

  if (isCorpsUniform) {

    // Sculpted Continuous Seamless Flowing Hashira Haori worn OVER the Corps Gakuran Uniform
    if (isHashiraUniform && haoriMat && corpsUniform) {
      haoriTrimMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(corpsUniform.haoriTrimHex || '#fbbf24'),
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      });

      const haoriGroup = new THREE.Group();
      haoriGroup.name = 'hashira_haori';
      spinePivot.add(haoriGroup);

      hashiraHaoriClothSim = createSeamlessHaoriCloth(
        [haoriMat, haoriTrimMat],
        'hashira_haori_cloth',
        0.35
      );
      haoriGroup.add(hashiraHaoriClothSim.mesh);
      clothMeshes.push({
        sim: hashiraHaoriClothSim,
        space: 'spine',
        parentCheck: haoriGroup,
      });

      hashiraHimoGroup = new THREE.Group();
      hashiraHimoGroup.name = 'hashira_himo_clasp';
      hashiraHimoGroup.position.set(0, 0.48, 0.165);
      const himoBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.0085, 0.14, 6),
        brassTrimMat
      );
      himoBar.rotation.z = Math.PI / 2;
      const himoKnotMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 8, 8),
        brassTrimMat
      );
      himoKnotMesh.scale.set(1.15, 0.9, 0.75);
      hashiraHimoGroup.add(himoBar, himoKnotMesh);
      haoriGroup.add(hashiraHimoGroup);
    }
  }

  // Player-wearable Seamless Nishijin Store Haori (zero partitions, single continuous deformable mesh)
  let playerHaoriGroup: THREE.Group | null = null;
  if (
    supportsStoreGarments &&
    playerHaoriMat &&
    playerHaoriLeftMat &&
    playerHaoriRightMat &&
    playerHaoriLiningMat &&
    playerHaoriCordMat
  ) {
    playerHaoriGroup = new THREE.Group();
    playerHaoriGroup.name = 'player_store_haori';
    playerHaoriGroup.visible = false;
    spinePivot.add(playerHaoriGroup);

    playerHaoriClothSim = createSeamlessHaoriCloth(
      [playerHaoriMat, playerHaoriLiningMat],
      'player_store_haori_cloth',
      0.42
    );
    playerHaoriGroup.add(playerHaoriClothSim.mesh);
    clothMeshes.push({
      sim: playerHaoriClothSim,
      space: 'spine',
      parentCheck: playerHaoriGroup,
    });

    playerHimoGroup = new THREE.Group();
    playerHimoGroup.name = 'player_himo_clasp';
    playerHimoGroup.position.set(0, 0.48, 0.168);
    const pHimoBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.145, 6),
      playerHaoriCordMat
    );
    pHimoBar.rotation.z = Math.PI / 2;
    const pHimoKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 8, 8),
      playerHaoriCordMat
    );
    pHimoKnot.scale.set(1.15, 0.9, 0.75);
    playerHimoGroup.add(pHimoBar, pHimoKnot);
    [-1, 1].forEach((side) => {
      const tassel = new THREE.Mesh(
        new THREE.ConeGeometry(0.011, 0.055, 6),
        playerHaoriCordMat
      );
      tassel.position.set(side * 0.016, -0.04, 0.004);
      tassel.rotation.z = side * 0.22;
      playerHimoGroup!.add(tassel);
    });
    playerHaoriGroup.add(playerHimoGroup);
  }

  // 4. Continuous Seamless Ankle-Grazing Nagagi Kimono Lower Robe (zero panels/partitions!)
  const kimonoSkirtGroup = new THREE.Group();
  spinePivot.add(kimonoSkirtGroup);

  if (!isCorpsUniform) {
    kimonoSkirtSim = createSeamlessSkirtCloth(kimonoMat, 'seamless_kimono_skirt', 0.8);
    kimonoSkirtGroup.add(kimonoSkirtSim.mesh);
    clothMeshes.push({
      sim: kimonoSkirtSim,
      space: 'spine',
      parentCheck: kimonoSkirtGroup,
    });
  }

  // 5. Sculpted Anatomical Neck & Congruent Demon Slayer 3D Anime Head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.692, 0);
  spinePivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(geo.neckCyl, skinMat);
  neckMesh.position.set(0, 0.058, 0.008);
  neckMesh.rotation.x = 0.055;
  neckPivot.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.226, 0.014);
  headGroup.scale.set(1.0, 1.0, 1.0);
  neckPivot.add(headGroup);

  const animeHeadMesh = new THREE.Mesh(geo.animeHeadGeo, animeFaceMat);
  animeHeadMesh.position.y = 0.02;
  headGroup.add(animeHeadMesh);

  const animeHeadOutline = new THREE.Mesh(geo.animeHeadOutlineGeo, inkOutlineMat);
  animeHeadOutline.position.y = 0.02;
  headGroup.add(animeHeadOutline);

  const noseBridge = new THREE.Mesh(geo.noseBridgeGeo, skinMat);
  const applyNoseMeshTransform = (noseId?: AnimeNoseStyleId, faceId?: AnimeFaceId) => {
    const resolvedNose =
      noseId ||
      ANIME_FACE_STYLES.find((f) => f.id === faceId)?.noseStyle ||
      'classic_ufotable';
    if (resolvedNose === 'sharp_aquiline') {
      noseBridge.scale.set(0.88, 1.20, 1.12);
      noseBridge.rotation.x = Math.PI * 0.44;
      noseBridge.position.set(0, -0.020, 0.174);
    } else if (resolvedNose === 'delicate_button') {
      noseBridge.scale.set(0.72, 0.74, 0.78);
      noseBridge.rotation.x = Math.PI * 0.41;
      noseBridge.position.set(0, -0.023, 0.167);
    } else if (resolvedNose === 'broad_warrior') {
      noseBridge.scale.set(1.26, 1.06, 1.04);
      noseBridge.rotation.x = Math.PI * 0.42;
      noseBridge.position.set(0, -0.021, 0.171);
    } else if (resolvedNose === 'upturned_youth') {
      noseBridge.scale.set(0.84, 0.88, 0.98);
      noseBridge.rotation.x = Math.PI * 0.37;
      noseBridge.position.set(0, -0.019, 0.170);
    } else if (resolvedNose === 'noble_straight') {
      noseBridge.scale.set(0.78, 1.24, 1.04);
      noseBridge.rotation.x = Math.PI * 0.45;
      noseBridge.position.set(0, -0.018, 0.172);
    } else {
      noseBridge.scale.set(0.92, 0.94, 0.94);
      noseBridge.rotation.x = Math.PI * 0.42;
      noseBridge.position.set(0, -0.021, 0.169);
    }
  };
  applyNoseMeshTransform(currentNoseStyle, currentFaceStyle);
  headGroup.add(noseBridge);

  // Sculpted 3D Anime Ears nested cleanly at the sleek temple/jaw junction
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.166, -0.006, -0.012);
    earGroup.rotation.set(-0.08, -side * 0.26, -side * 0.10);

    const earPinna = new THREE.Mesh(geo.earPinnaGeo, skinMat);
    earPinna.scale.set(0.36, 1.08, 0.66);
    const earLobe = new THREE.Mesh(geo.earLobeGeo, skinMat);
    earLobe.position.set(-side * 0.004, -0.029, 0.004);
    earGroup.add(earPinna, earLobe);
    headGroup.add(earGroup);
  });

  // 6. Dynamic 40-Style Character-Accurate 3D Spline-Lofted Anime Hair Builder with Spring Physics
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);
  const activeHatStyle: HairHatFitStyle =
    isTraveler && travelerGear?.hatStyle ? travelerGear.hatStyle : 'none';

  const rebuildHairMeshes = (styleId: HairStyleId) => {
    buildCharacterAnimeHair(
      hairGroup,
      hairSpringNodes,
      styleId,
      currentHairColor,
      toonGrad,
      obiMat,
      inkOutlineMat,
      activeHatStyle,
      isNpc
    );
  };

  rebuildHairMeshes(currentHairStyle);

  // Demon Slayer–Inspired Woven Bamboo/Straw Traveler Hat (Sandogasa / Takugasa) on Head
  if (isTraveler && travelerGear?.hatStyle && travelerGear.hatStyle !== 'none') {
    const hatGroup = new THREE.Group();
    hatGroup.name = 'traveler_straw_hat';
    const strawMat = new THREE.MeshToonMaterial({
      color: travelerGear.hatStyle === 'sandogasa' ? 0xcda867 : 0xb88f4c,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    });
    const strawRimMat = new THREE.MeshToonMaterial({
      color: 0x5c3e1f,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    });
    const cordMat = new THREE.MeshToonMaterial({ color: 0x1e2430, gradientMap: toonGrad });

    if (travelerGear.hatStyle === 'sandogasa') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.21, 18, 1, true), strawMat);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.011, 6, 22), strawRimMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = -0.104;
      const apex = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.045, 10), strawRimMat);
      apex.position.y = 0.095;
      hatGroup.add(cone, brim, apex);
      hatGroup.position.set(0, 0.245, 0.005);
      hatGroup.rotation.x = -0.11;
    } else {
      const dome = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.41, 0.13, 18, 1, true),
        strawMat
      );
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.116, 16), strawRimMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = 0.065;
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.408, 0.011, 6, 22), strawRimMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = -0.064;
      hatGroup.add(dome, cap, brim);
      hatGroup.position.set(0, 0.228, 0.004);
      hatGroup.rotation.x = -0.09;
    }

    // Inner bamboo head-ring (Gotoku) + twin dark cotton chin straps framing outer cheeks
    const gotokuRing = new THREE.Mesh(new THREE.TorusGeometry(0.160, 0.011, 6, 16), strawRimMat);
    gotokuRing.rotation.x = Math.PI / 2;
    gotokuRing.position.y = -0.068;
    hatGroup.add(gotokuRing);
    [-1, 1].forEach((side) => {
      const himo = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.28, 6), cordMat);
      himo.position.set(side * 0.156, -0.19, 0.040);
      himo.rotation.z = side * 0.28;
      hatGroup.add(himo);
    });
    headGroup.add(hatGroup);
  }

  // 7. Multi-Jointed Arms with Sleek Fitted Kimono Sleeves (no loose Tamoto/wide wings so Haori fits cleanly over)
  const buildArticulatedArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();

    const deltoid = new THREE.Mesh(geo.shoulderSphere, isHashiraUniform && haoriMat ? haoriMat : kimonoMat);
    shoulderPivot.add(deltoid);

    const upperArm = new THREE.Mesh(geo.upperArmCaps, kimonoMat);
    upperArm.position.y = -0.14;
    shoulderPivot.add(upperArm);

    if (isHashiraUniform && haoriMat) {
      const hashiraSleeveSim = createSeamlessSleeveCloth(
        haoriTrimMat ? [haoriMat, haoriTrimMat] : [haoriMat],
        side,
        {
          topRadius: 0.092,
          botRadius: 0.130,
          length: 0.345,
          name: `hashira_sleeve_${side < 0 ? 'L' : 'R'}`,
        }
      );
      shoulderPivot.add(hashiraSleeveSim.mesh);
      clothMeshes.push({
        sim: hashiraSleeveSim,
        space: side < 0 ? 'leftArm' : 'rightArm',
      });
    }

    // Player-wearable seamless Nishijin store Haori sleeves (malleable cloth!)
    let playerHaoriSleeveGroup: THREE.Group | null = null;
    let playerHaoriSleeveSim: DeformableClothSim | null = null;
    if (
      supportsStoreGarments &&
      playerHaoriLeftMat &&
      playerHaoriRightMat &&
      playerHaoriLiningMat
    ) {
      const sleeveHaoriMat = side < 0 ? playerHaoriLeftMat : playerHaoriRightMat;
      playerHaoriSleeveGroup = new THREE.Group();
      playerHaoriSleeveGroup.visible = false;
      const shoulderCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.092, 10, 10),
        sleeveHaoriMat
      );
      playerHaoriSleeveSim = createSeamlessSleeveCloth(
        [sleeveHaoriMat, playerHaoriLiningMat],
        side,
        {
          topRadius: 0.094,
          botRadius: 0.138,
          length: 0.365,
          name: `player_haori_sleeve_${side < 0 ? 'L' : 'R'}`,
        }
      );
      playerHaoriSleeveGroup.add(shoulderCap, playerHaoriSleeveSim.mesh);
      shoulderPivot.add(playerHaoriSleeveGroup);
      clothMeshes.push({
        sim: playerHaoriSleeveSim,
        space: side < 0 ? 'leftArm' : 'rightArm',
        parentCheck: playerHaoriSleeveGroup,
      });
    }

    // Toggleable malleable wide kimono sleeves (Mist, Butterfly, Asanoha, Flame outfits)
    let kimonoWideSleeveGroup: THREE.Group | null = null;
    let kimonoWideSleeveSim: DeformableClothSim | null = null;
    if (supportsStoreGarments) {
      kimonoWideSleeveGroup = new THREE.Group();
      kimonoWideSleeveGroup.visible = false;
      kimonoWideSleeveSim = createSeamlessSleeveCloth([kimonoMat, innerTunicMat], side, {
        topRadius: 0.088,
        botRadius: 0.150,
        length: 0.345,
        phaseOffset: side < 0 ? 0.9 : 2.2,
        name: `kimono_wide_sleeve_${side < 0 ? 'L' : 'R'}`,
      });
      kimonoWideSleeveGroup.add(kimonoWideSleeveSim.mesh);
      shoulderPivot.add(kimonoWideSleeveGroup);
      clothMeshes.push({
        sim: kimonoWideSleeveSim,
        space: side < 0 ? 'leftArm' : 'rightArm',
        parentCheck: kimonoWideSleeveGroup,
      });
    }

    // Flashy twin gold arm-rings for sleeveless Sound Hashira outfit
    let sleevelessRing: THREE.Group | null = null;
    if (supportsStoreGarments) {
      sleevelessRing = new THREE.Group();
      [-0.12, -0.165].forEach((ry) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.013, 6, 12), brassTrimMat);
        r.rotation.x = Math.PI / 2;
        r.position.set(0, ry, 0);
        sleevelessRing!.add(r);
      });
      sleevelessRing.visible = false;
      shoulderPivot.add(sleevelessRing);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);
    shoulderPivot.add(elbowPivot);

    const elbowSleeveCap = new THREE.Mesh(geo.elbowSleeveCapGeo, kimonoMat);
    elbowPivot.add(elbowSleeveCap);

    const forearm = new THREE.Mesh(geo.forearmCaps, skinMat);
    forearm.position.y = -0.13;
    elbowPivot.add(forearm);

    // Fitted kimono sleeve hugging the forearm cleanly down to the wrist cuff
    const innerForearmSleeve = new THREE.Mesh(geo.innerForearmSleeveGeo, kimonoMat);
    innerForearmSleeve.position.y = -0.105;
    const forearmCuffTrim = new THREE.Mesh(geo.forearmCuffTrimGeo, innerTunicMat);
    forearmCuffTrim.position.y = -0.21;
    elbowPivot.add(innerForearmSleeve, forearmCuffTrim);

    // Tailored Demon Slayer Gakuran sleeve wrist button on outer cuff
    let corpsCuffBtn: THREE.Mesh | null = null;
    if (isCorpsUniform || supportsStoreGarments) {
      corpsCuffBtn = new THREE.Mesh(geo.gakuranSmallBtnGeo, corpsButtonMat);
      corpsCuffBtn.position.set(side * 0.062, -0.192, -0.01);
      corpsCuffBtn.rotation.y = side * (Math.PI / 2);
      corpsCuffBtn.visible = isCorpsUniform;
      elbowPivot.add(corpsCuffBtn);
    }

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.27, 0);
    elbowPivot.add(wristPivot);

    // Sculpted anime hand palm + thumb & articulated finger block
    const hand = new THREE.Mesh(geo.handSphere, skinMat);
    hand.position.y = -0.032;
    wristPivot.add(hand);

    const thumb = new THREE.Mesh(geo.thumbGeo, skinMat);
    thumb.position.set(-side * 0.038, -0.025, 0.024);
    thumb.rotation.set(0.35, 0, side * 0.45);
    wristPivot.add(thumb);

    const fingerCurl = new THREE.Mesh(geo.fingerCurlGeo, skinMat);
    fingerCurl.position.set(0, -0.072, 0.008);
    wristPivot.add(fingerCurl);

    return {
      shoulderPivot,
      elbowPivot,
      wristPivot,
      deltoid,
      upperArm,
      elbowSleeveCap,
      innerForearmSleeve,
      forearmCuffTrim,
      corpsCuffBtn,
      sleevelessRing,
      playerHaoriSleeveGroup,
      playerHaoriSleeveSim,
      kimonoWideSleeveGroup,
      kimonoWideSleeveSim,
    };
  };

  const leftArm = buildArticulatedArm(-1);
  leftArm.shoulderPivot.position.set(-0.255, 0.585, 0);
  const rightArm = buildArticulatedArm(1);
  rightArm.shoulderPivot.position.set(0.255, 0.585, 0);
  spinePivot.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  const applyClothingVisuals = (
    clothingStyleId: VillagerClothingId,
    storeOutfitId: string | null,
    aniso: number
  ) => {
    if (isCorpsUniform) return;
    const storeSpec = findDisplayOutfitSpec(storeOutfitId);

    if (customStoreOutfitTex) {
      if (kimonoMat.map === customStoreOutfitTex) {
        kimonoMat.map = null;
      }
      customStoreOutfitTex.dispose();
      customStoreOutfitTex = null;
    }
    if (customStoreObiTex) {
      if (obiMat.map === customStoreObiTex) {
        obiMat.map = null;
      }
      customStoreObiTex.dispose();
      customStoreObiTex = null;
    }

    const setPlayerCorpsUniformMode = (active: boolean, buttonHex = '#f2c94c') => {
      neckVBackdrop.visible = !active;
      hanEriLeft.visible = !active;
      hanEriRight.visible = !active;
      kimonoEriLeft.visible = !active;
      kimonoEriRight.visible = !active;
      backObiKnot.visible = !active;
      obiRibbonGroup.visible = !active;
      frontObiBraidGroup.visible = !active;
      obiBelt.scale.set(active ? 1.08 : 1.075, active ? 0.48 : 1.15, active ? 0.82 : 0.815);
      pelvisMesh.material = active ? pantsMat : kimonoMat;

      if (corpsTorsoGroup) corpsTorsoGroup.visible = active;
      if (corpsPelvisGroup) corpsPelvisGroup.visible = active;
      if (corpsButtonMat instanceof THREE.MeshStandardMaterial) {
        corpsButtonMat.color.set(buttonHex);
      }

      [leftLeg, rightLeg].forEach((leg) => {
        const legMat = active ? pantsMat : innerTunicMat;
        leg.thighMesh.material = legMat;
        leg.kneeCap.material = legMat;
        leg.calfMesh.material = legMat;
        leg.thighMesh.scale.set(active ? 1.18 : 1.0, 1.0, active ? 1.15 : 1.0);
        if (leg.corpsHakamaPuff) leg.corpsHakamaPuff.visible = active;
        if (leg.corpsKyahanGroup) leg.corpsKyahanGroup.visible = active;
      });
      [leftArm, rightArm].forEach((arm) => {
        if (arm.corpsCuffBtn) arm.corpsCuffBtn.visible = active;
      });
    };

    if (storeSpec) {
      const isStoreCorpsUniform =
        storeSpec.id === 'outfit_kisatsutai_hunter' ||
        storeSpec.pattern === 'gakuran_classic' ||
        storeSpec.pattern === 'gakuran_water' ||
        storeSpec.pattern === 'gakuran_flame' ||
        storeSpec.pattern === 'thunder_trim' ||
        storeSpec.pattern === 'mist_loose' ||
        storeSpec.pattern === 'sound_sleeveless' ||
        storeSpec.pattern === 'love_floral';

      if (isStoreCorpsUniform) {
        // Authentic Demon Slayer Corps Uniform: rich tailored fabric accents + full 3D collar/buttons/pockets/buckle/滅/kyahan!
        if (storeSpec.pattern === 'gakuran_classic') {
          kimonoMat.map = getSharedCorpsGakuranTexture(storeSpec.topBase, aniso);
        } else {
          const storeTex = createOutfitFabricTexture(storeSpec, aniso, { omitFlatButtons: true });
          customStoreOutfitTex = storeTex;
          kimonoMat.map = storeTex;
        }
        kimonoMat.needsUpdate = true;

        innerTunicMat.map = getSharedCorpsGakuranTexture(storeSpec.topAccent || '#1e2028', aniso);
        innerTunicMat.color.setHex(0xffffff);
        innerTunicMat.needsUpdate = true;

        pantsMat.map = getSharedCorpsHakamaTexture(storeSpec.lowerColor, aniso);
        pantsMat.color.setHex(0xffffff);
        pantsMat.needsUpdate = true;

        obiMat.map = getSharedCorpsWhiteBeltTexture(storeSpec.obiColor, storeSpec.obiStripe, aniso);
        obiMat.color.setHex(0xffffff);
        obiMat.needsUpdate = true;

        trimMat.color.set(storeSpec.buttonColor);
        setPlayerCorpsUniformMode(true, storeSpec.buttonColor);
      } else {
        const storeTex = createOutfitFabricTexture(storeSpec, aniso);
        customStoreOutfitTex = storeTex;
        kimonoMat.map = storeTex;
        kimonoMat.needsUpdate = true;

        innerTunicMat.map = createInnerTunicTexture(storeSpec.topBase, storeSpec.topAccent, aniso);
        innerTunicMat.color.setHex(0xffffff);
        innerTunicMat.needsUpdate = true;

        pantsMat.map = createHakamaTrousersTexture(
          storeSpec.lowerColor,
          storeSpec.buttonColor,
          aniso
        );
        pantsMat.color.setHex(0xffffff);
        pantsMat.needsUpdate = true;

        // Authentic checkered Ichimatsu obi for Nezuko/mountain kimonos & silk obi for Butterfly Mansion
        const storeObiTex = createStoreObiTexture(storeSpec, aniso);
        customStoreObiTex = storeObiTex;
        obiMat.map = storeObiTex;
        obiMat.color.setHex(0xffffff);
        obiMat.needsUpdate = true;

        trimMat.color.set(storeSpec.buttonColor);
        const storeCordHex =
          storeSpec.pattern === 'pink_asanoha'
            ? '#16a34a'
            : storeSpec.pattern === 'butterfly_medic'
            ? '#f1f5f9'
            : '#a8a29e';
        obijimeCordMat.color.set(storeCordHex);
        setPlayerCorpsUniformMode(false);
      }

      const isSleeveless = Boolean(storeSpec.sleeveless);
      const isWide = Boolean(storeSpec.wideSleeves);
      [leftArm, rightArm].forEach((arm) => {
        arm.deltoid.material = isSleeveless ? skinMat : kimonoMat;
        arm.upperArm.material = isSleeveless ? skinMat : kimonoMat;
        arm.elbowSleeveCap.visible = !isSleeveless;
        arm.innerForearmSleeve.visible = !isSleeveless;
        arm.forearmCuffTrim.visible = !isSleeveless;
        if (arm.corpsCuffBtn) arm.corpsCuffBtn.visible = isStoreCorpsUniform && !isSleeveless;
        if (arm.sleevelessRing) arm.sleevelessRing.visible = isSleeveless;
        arm.innerForearmSleeve.scale.set(1.0, 1.0, 1.0);
        arm.forearmCuffTrim.scale.set(1.0, 1.0, 1.0);
        if (arm.kimonoWideSleeveGroup) {
          const nextVis = isWide && !isSleeveless;
          if (!arm.kimonoWideSleeveGroup.visible && nextVis) {
            arm.kimonoWideSleeveSim?.resetToRestPose();
          }
          arm.kimonoWideSleeveGroup.visible = nextVis;
        }
      });

      const showLowerRobe = Boolean(storeSpec.isSkirt || storeSpec.pattern === 'charcoal_villager');
      if (!kimonoSkirtGroup.visible && showLowerRobe) {
        kimonoSkirtSim?.resetToRestPose();
      }
      kimonoSkirtGroup.visible = showLowerRobe;
    } else {
      setPlayerCorpsUniformMode(false);
      const cfg =
        VILLAGER_CLOTHING_STYLES.find((c) => c.id === clothingStyleId) ||
        VILLAGER_CLOTHING_STYLES[0];
      kimonoMat.map = createVillagerClothingTexture(clothingStyleId, aniso);
      kimonoMat.needsUpdate = true;

      innerTunicMat.map = createInnerTunicTexture(
        cfg.innerTunicHex || '#191a22',
        cfg.trimHex || cfg.obiHex,
        aniso
      );
      innerTunicMat.color.setHex(0xffffff);
      innerTunicMat.needsUpdate = true;

      pantsMat.map = createHakamaTrousersTexture(
        cfg.secondaryHex,
        cfg.trimHex || cfg.obiHex,
        aniso
      );
      pantsMat.color.setHex(0xffffff);
      pantsMat.needsUpdate = true;

      obiMat.map = createKakuObiTexture(cfg.obiHex, cfg.innerTunicHex || '#232836', aniso);
      obiMat.color.setHex(0xffffff);
      obiMat.needsUpdate = true;
      trimMat.color.set(cfg.trimHex || cfg.obiHex);
      const villagerBraidHex =
        cfg.trimHex && cfg.trimHex.toLowerCase() !== cfg.obiHex.toLowerCase()
          ? cfg.trimHex
          : '#f1f5f9';
      obijimeCordMat.color.set(villagerBraidHex);

      [leftArm, rightArm].forEach((arm) => {
        arm.deltoid.material = kimonoMat;
        arm.upperArm.material = kimonoMat;
        arm.elbowSleeveCap.visible = true;
        arm.innerForearmSleeve.visible = true;
        arm.forearmCuffTrim.visible = true;
        if (arm.sleevelessRing) arm.sleevelessRing.visible = false;
        arm.innerForearmSleeve.scale.set(1.0, 1.0, 1.0);
        arm.forearmCuffTrim.scale.set(1.0, 1.0, 1.0);
        if (arm.kimonoWideSleeveGroup) arm.kimonoWideSleeveGroup.visible = false;
      });
      if (!kimonoSkirtGroup.visible) {
        kimonoSkirtSim?.resetToRestPose();
      }
      kimonoSkirtGroup.visible = true;
    }
  };

  const applyPlayerHaoriVisuals = (storeHaoriId: string | null, aniso: number) => {
    if (
      !supportsStoreGarments ||
      !playerHaoriGroup ||
      !playerHaoriMat ||
      !playerHaoriLeftMat ||
      !playerHaoriRightMat ||
      !playerHaoriLiningMat ||
      !playerHaoriCordMat
    ) {
      return;
    }
    const haoriSpec = storeHaoriId
      ? CLOTHING_STORE_HAORIS.find((h) => h.id === storeHaoriId) || null
      : null;

    if (customStoreHaoriTex) {
      if (playerHaoriMat.map === customStoreHaoriTex) playerHaoriMat.map = null;
      if (playerHaoriLeftMat.map === customStoreHaoriTex) playerHaoriLeftMat.map = null;
      if (playerHaoriRightMat.map === customStoreHaoriTex) playerHaoriRightMat.map = null;
      customStoreHaoriTex.dispose();
      customStoreHaoriTex = null;
    }
    if (customStoreHaoriLeftTex) {
      if (playerHaoriLeftMat.map === customStoreHaoriLeftTex) playerHaoriLeftMat.map = null;
      customStoreHaoriLeftTex.dispose();
      customStoreHaoriLeftTex = null;
    }
    if (customStoreHaoriRightTex) {
      if (playerHaoriRightMat.map === customStoreHaoriRightTex) playerHaoriRightMat.map = null;
      customStoreHaoriRightTex.dispose();
      customStoreHaoriRightTex = null;
    }

    if (haoriSpec) {
      const haoriTex = createHaoriPatternTexture(haoriSpec, aniso);
      customStoreHaoriTex = haoriTex;
      playerHaoriMat.map = haoriTex;
      playerHaoriMat.needsUpdate = true;

      if (haoriSpec.pattern === 'split_bicolor') {
        const leftTex = createSplitHaoriHalfTexture('kikko', aniso);
        const rightTex = createSplitHaoriHalfTexture('burgundy', aniso);
        customStoreHaoriLeftTex = leftTex;
        customStoreHaoriRightTex = rightTex;
        playerHaoriLeftMat.map = leftTex;
        playerHaoriRightMat.map = rightTex;
      } else {
        playerHaoriLeftMat.map = haoriTex;
        playerHaoriRightMat.map = haoriTex;
      }
      playerHaoriLeftMat.needsUpdate = true;
      playerHaoriRightMat.needsUpdate = true;

      playerHaoriLiningMat.color.set(haoriSpec.liningColor);
      playerHaoriCordMat.color.set(haoriSpec.cordColor);
      const wasHidden = !playerHaoriGroup.visible;
      playerHaoriGroup.visible = true;
      if (wasHidden) {
        playerHaoriClothSim?.resetToRestPose();
        leftArm.playerHaoriSleeveSim?.resetToRestPose();
        rightArm.playerHaoriSleeveSim?.resetToRestPose();
      }
      if (leftArm.playerHaoriSleeveGroup) leftArm.playerHaoriSleeveGroup.visible = true;
      if (rightArm.playerHaoriSleeveGroup) rightArm.playerHaoriSleeveGroup.visible = true;
    } else {
      playerHaoriMat.needsUpdate = true;
      playerHaoriLeftMat.needsUpdate = true;
      playerHaoriRightMat.needsUpdate = true;
      playerHaoriGroup.visible = false;
      if (leftArm.playerHaoriSleeveGroup) leftArm.playerHaoriSleeveGroup.visible = false;
      if (rightArm.playerHaoriSleeveGroup) rightArm.playerHaoriSleeveGroup.visible = false;
    }
  };

  if (!isCorpsUniform) {
    if (currentStoreOutfitId) {
      applyClothingVisuals(currentClothingStyle, currentStoreOutfitId, maxAniso);
    }
    if (currentStoreHaoriId) {
      applyPlayerHaoriVisuals(currentStoreHaoriId, maxAniso);
    }
  }

  // 8. Detailed Ornate Village Katanas Group (Bamboo Shinai, Wood Bokken, Iron, Steel) attached to Right Wrist
  const katanaGroup = new THREE.Group();
  katanaGroup.position.set(0, -0.04, 0.04);
  katanaGroup.rotation.x = Math.PI / 2.1;

  let hilt!: THREE.Mesh;
  let tsukaRibGroup!: THREE.Group;
  let mekugiPinTop!: THREE.Mesh;
  let mekugiPinBot!: THREE.Mesh;
  let menukiLeft!: THREE.Mesh;
  let menukiRight!: THREE.Mesh;
  let kashira!: THREE.Mesh;
  let kashiraRim!: THREE.Mesh;
  let pommelBead!: THREE.Mesh;
  let pommelRing!: THREE.Mesh;
  let seppaLow!: THREE.Mesh;
  let seppaHigh!: THREE.Mesh;
  let proceduralTsubaMesh!: THREE.Mesh;
  let proceduralTsubaRimMesh!: THREE.Mesh;
  let proceduralTsubaStopper!: THREE.Mesh;
  let proceduralTsubaJewelGroup!: THREE.Group;
  const drawnJewelMeshes: Array<{ top: THREE.Mesh; bot: THREE.Mesh; angle: number }> = [];
  let habaki!: THREE.Mesh;
  let habakiCollar!: THREE.Mesh;
  let bambooShinaiGroup!: THREE.Group;
  let proceduralBladeMesh!: THREE.Mesh;
  let katanaThunderAuraGroup: THREE.Group | undefined;
  let katanaFlameAuraGroup: THREE.Group | undefined;
  let katanaWaterAuraGroup: THREE.Group | undefined;
  let katanaBlackAuraGroup: THREE.Group | undefined;

  if (
    hasKatanaSubmeshes &&
    hiltMat &&
    guardMat &&
    tsubaMat &&
    shinaiCordMat &&
    jewelMat &&
    bladeMat &&
    leatherTipMat &&
    sageoMat
  ) {
    hilt = new THREE.Mesh(geo.katanaHiltOvalGeo, hiltMat);
    hilt.position.y = -0.125;
    katanaGroup.add(hilt);

    // 3D Sculpted Tsukamaki raised braided cord rings hugging the ergonomic Rikko hilt
    tsukaRibGroup = new THREE.Group();
    for (let ri = 0; ri < 6; ri++) {
      const frac = (ri + 0.5) / 6;
      const rib = new THREE.Mesh(geo.katanaTsukaRibGeo, hiltMat);
      const waistScale = 1.0 - Math.sin(frac * Math.PI) * 0.085;
      rib.position.y = -0.12 + frac * 0.24;
      rib.scale.set(waistScale, 1, waistScale);
      tsukaRibGroup.add(rib);
    }
    tsukaRibGroup.position.y = -0.125;
    katanaGroup.add(tsukaRibGroup);

    // Authentic dual bamboo Mekugi retaining pegs piercing the Tsuka cheeks
    mekugiPinTop = new THREE.Mesh(geo.katanaMekugiPinGeo, guardMat);
    mekugiPinTop.position.set(0, -0.042, 0);
    mekugiPinBot = new THREE.Mesh(geo.katanaMekugiPinGeo, guardMat);
    mekugiPinBot.position.set(0, -0.212, 0);
    katanaGroup.add(mekugiPinTop, mekugiPinBot);

    // Gilded Menuki side ornaments nestled inside the tsuka-ito diamond wrap
    menukiLeft = new THREE.Mesh(geo.katanaMenukiGeo, guardMat);
    menukiLeft.position.set(-0.0195, -0.095, 0);
    menukiRight = new THREE.Mesh(geo.katanaMenukiGeo, guardMat);
    menukiRight.position.set(0.0195, -0.152, 0);
    katanaGroup.add(menukiLeft, menukiRight);

    const fuchi = new THREE.Mesh(geo.katanaFuchiGeo, guardMat);
    fuchi.position.y = 0.008;
    const fuchiRim = new THREE.Mesh(geo.katanaCollarRimGeo, guardMat);
    fuchiRim.position.y = 0.018;
    katanaGroup.add(fuchi, fuchiRim);

    kashira = new THREE.Mesh(geo.katanaKashiraGeo, guardMat);
    kashira.position.y = -0.264;
    kashiraRim = new THREE.Mesh(geo.katanaCollarRimGeo, guardMat);
    kashiraRim.position.y = -0.251;
    pommelBead = new THREE.Mesh(geo.katanaPommelBeadGeo, guardMat);
    pommelBead.position.y = -0.281;
    pommelRing = new THREE.Mesh(geo.katanaPommelRingGeo, guardMat);
    pommelRing.position.y = -0.296;

    // Articulated 2-link Silk Pommel Tassel Cord hanging from the drawn katana pommel ring (visible when hasPommelRing)
    const pommelCord1 = new THREE.Group();
    pommelCord1.name = 'pommel_cord_1';
    pommelCord1.position.set(0, -0.011, 0);
    const pMesh1 = new THREE.Mesh(geo.sageoSegGeo, sageoMat);
    pMesh1.scale.set(0.82, 0.86, 0.82);
    const pJoint1 = new THREE.Mesh(geo.sageoJointGeo, sageoMat);
    pJoint1.scale.setScalar(0.8);
    pJoint1.position.set(0, -0.06, 0);
    pommelCord1.add(pMesh1, pJoint1);

    const pommelCord2 = new THREE.Group();
    pommelCord2.name = 'pommel_cord_2';
    pommelCord2.position.set(0, -0.06, 0);
    const pMesh2 = new THREE.Mesh(geo.sageoSegGeo, sageoMat);
    pMesh2.scale.set(0.76, 0.72, 0.76);
    const pCap = new THREE.Mesh(geo.sageoTasselCapGeo, guardMat);
    pCap.scale.setScalar(0.84);
    pCap.position.set(0, -0.05, 0);
    const pFringe = new THREE.Mesh(geo.sageoFusaFringeGeo, sageoMat);
    pFringe.scale.setScalar(0.85);
    pFringe.position.set(0, -0.05, 0);
    pommelCord2.add(pMesh2, pCap, pFringe);
    pommelCord1.add(pommelCord2);
    pommelRing.add(pommelCord1);

    accessorySpringNodes.push(
      {
        pivot: pommelCord1,
        restRotX: 0,
        restRotZ: 0,
        rotX: 0,
        rotZ: 0,
        velX: 0,
        velZ: 0,
        stiffness: 38,
        damping: 2.6,
        windSensitivity: 1.7,
        phaseOffset: 0.75,
        chainOrder: 1,
        minX: -1.35,
        maxX: 1.35,
        minZ: -1.35,
        maxZ: 1.35,
      },
      {
        pivot: pommelCord2,
        restRotX: 0,
        restRotZ: 0,
        rotX: 0,
        rotZ: 0,
        velX: 0,
        velZ: 0,
        stiffness: 26,
        damping: 2.1,
        windSensitivity: 2.05,
        phaseOffset: 1.55,
        chainOrder: 2,
        minX: -1.4,
        maxX: 1.4,
        minZ: -1.4,
        maxZ: 1.4,
      }
    );

    katanaGroup.add(kashira, kashiraRim, pommelBead, pommelRing);

    // Twin oval Seppa spacer washers + Procedural Sculpted 3D Tsuba Guard
    seppaLow = new THREE.Mesh(geo.katanaSeppaGeo, guardMat);
    seppaLow.position.y = 0.023;
    seppaHigh = new THREE.Mesh(geo.katanaSeppaGeo, guardMat);
    seppaHigh.position.y = 0.041;

    const proceduralTsubaGroup = new THREE.Group();
    proceduralTsubaGroup.position.y = 0.032;
    proceduralTsubaMesh = new THREE.Mesh(geo.katanaTsubaOrnateGeo, tsubaMat);
    proceduralTsubaRimMesh = new THREE.Mesh(geo.katanaTsubaRimGeo, guardMat);
    proceduralTsubaStopper = new THREE.Mesh(geo.shinaiStopperGeo, shinaiCordMat);
    proceduralTsubaStopper.position.y = 0.012;
    proceduralTsubaJewelGroup = new THREE.Group();
    for (let ji = 0; ji < 4; ji++) {
      const ja = (ji / 4) * Math.PI * 2;
      const jTop = new THREE.Mesh(geo.katanaJewelGeo, jewelMat);
      const jBot = new THREE.Mesh(geo.katanaJewelGeo, jewelMat);
      jTop.position.set(Math.cos(ja) * 0.048, 0.0085, Math.sin(ja) * 0.048);
      jBot.position.set(Math.cos(ja) * 0.048, -0.0085, Math.sin(ja) * 0.048);
      proceduralTsubaJewelGroup.add(jTop, jBot);
      drawnJewelMeshes.push({ top: jTop, bot: jBot, angle: ja });
    }
    proceduralTsubaGroup.add(
      proceduralTsubaMesh,
      proceduralTsubaRimMesh,
      proceduralTsubaStopper,
      proceduralTsubaJewelGroup
    );

    katanaGroup.add(seppaLow, seppaHigh, proceduralTsubaGroup);

    habaki = new THREE.Mesh(geo.katanaHabakiGeo, guardMat);
    habaki.position.set(0.005, 0.059, 0);
    habakiCollar = new THREE.Mesh(geo.katanaHabakiCollarGeo, guardMat);
    habakiCollar.position.set(0.004, 0.078, 0);
    katanaGroup.add(habaki, habakiCollar);

    // Procedural Blades:
    // A) Authentic 4-Stave Bundled Bamboo Shinai (used when spec.isBundledStaves === true)
    bambooShinaiGroup = new THREE.Group();
    bambooShinaiGroup.position.set(0, 0.59, 0);
    const staveOffsets: [number, number][] = [
      [-0.0072, -0.0072],
      [0.0072, -0.0072],
      [-0.0072, 0.0072],
      [0.0072, 0.0072],
    ];
    staveOffsets.forEach(([sx, sz]) => {
      const stave = new THREE.Mesh(geo.bambooStaveGeo, bladeMat);
      stave.position.set(sx, 0, sz);
      bambooShinaiGroup.add(stave);
    });
    const shinaiLeatherTip = new THREE.Mesh(geo.shinaiLeatherTipGeo, leatherTipMat);
    shinaiLeatherTip.position.y = 0.49;
    const shinaiTipCollar = new THREE.Mesh(geo.shinaiStopperGeo, shinaiCordMat);
    shinaiTipCollar.scale.set(0.78, 0.78, 0.78);
    shinaiTipCollar.position.y = 0.425;
    const shinaiMidTie = new THREE.Mesh(geo.shinaiMidTieGeo, leatherTipMat);
    shinaiMidTie.position.y = 0.16;
    const shinaiMidKnot = new THREE.Mesh(geo.shinaiKnotGeo, shinaiCordMat);
    shinaiMidKnot.position.set(-0.022, 0.16, 0);
    const shinaiTsuruCord = new THREE.Mesh(geo.shinaiTsuruCordGeo, shinaiCordMat);
    shinaiTsuruCord.position.set(-0.02, 0.01, 0);
    bambooShinaiGroup.add(
      shinaiLeatherTip,
      shinaiTipCollar,
      shinaiMidTie,
      shinaiMidKnot,
      shinaiTsuruCord
    );
    katanaGroup.add(bambooShinaiGroup);

    // B) Dynamic Procedural Curved Blade Mesh (geometry & proportions regenerated from KatanaProceduralSpec)
    proceduralBladeMesh = new THREE.Mesh(geo.katanaBladeIron, bladeMat);
    proceduralBladeMesh.position.set(0.012, 0.635, 0);
    katanaGroup.add(proceduralBladeMesh);

    // C) Loose, Volumetric, Non-Intersecting Demon Slayer Contoured 3D Blade Auras
    // Helper builds an orbiting helix TubeGeometry completely outside the blade (r >= 0.075m)
    const buildLooseHelixStream = (
      turns: number,
      rStart: number,
      rEnd: number,
      phaseOffset: number,
      jaggedAmp: number
    ) => {
      const pts: THREE.Vector3[] = [];
      const count = 26;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const angle = phaseOffset + t * Math.PI * 2 * turns;
        const rad = THREE.MathUtils.lerp(rStart, rEnd, t) + (jaggedAmp > 0 ? Math.sin(i * 2.9 + phaseOffset) * jaggedAmp : 0);
        const y = -0.52 + t * 1.14;
        pts.push(new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad));
      }
      return new THREE.CatmullRomCurve3(pts);
    };

    const sumiInkContourMat = new THREE.MeshBasicMaterial({
      color: 0x090b10,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    // 1. Thunder Aura: dense full-bodied crackling energy vortex sheath + thick helical ribbons + live 3D electric arcs
    katanaThunderAuraGroup = createThunderBladeAuraGroup();
    katanaThunderAuraGroup.visible = false;
    katanaGroup.add(katanaThunderAuraGroup);

    // 2. Flame Aura: dense full-bodied living flame vortex sheath + helical fire ribbons + roaring heat rings + swirling embers
    katanaFlameAuraGroup = createFlameBladeAuraGroup();
    katanaFlameAuraGroup.visible = false;
    katanaGroup.add(katanaFlameAuraGroup);

    // 3. Water Aura: dense fluid ocean-whirlpool vortex sheath + helical Hokusai wave/foam ribbons + swirling spray beads
    katanaWaterAuraGroup = createWaterBladeAuraGroup();
    katanaWaterAuraGroup.visible = false;
    katanaGroup.add(katanaWaterAuraGroup);

    // 4. Abyssal Black Aura (Katana Negra 1%): heavy pitch-black consuming shadow coils + dark ink wisps
    katanaBlackAuraGroup = new THREE.Group();
    katanaBlackAuraGroup.position.set(0.028, 0.72, 0);
    const abyssVoidCoreMat = new THREE.MeshBasicMaterial({
      color: 0x020204,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const abyssEclipseRimMat = new THREE.MeshBasicMaterial({
      color: 0x1b0f2e,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((ph, si) => {
      const curve = buildLooseHelixStream(2.15, 0.112, 0.08, ph, 0.014);
      const outerVoidTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 34, 0.0175, 6, false),
        abyssVoidCoreMat
      );
      const innerEclipseTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 34, 0.0105, 6, false),
        si === 1 ? abyssEclipseRimMat : abyssVoidCoreMat
      );
      katanaBlackAuraGroup!.add(outerVoidTube, innerEclipseTube);
    });
    const abyssWispMat = new THREE.MeshBasicMaterial({
      map: getAbyssBlackAuraTexture(),
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
      alphaTest: 0.06,
    });
    const abyssWispGeo = new THREE.PlaneGeometry(0.16, 0.4);
    for (let wi = 0; wi < 12; wi++) {
      const ang = (wi / 12) * Math.PI * 2;
      const rad = 0.098 + (wi % 3) * 0.028;
      const shadowTongue = new THREE.Mesh(abyssWispGeo, abyssWispMat);
      shadowTongue.position.set(Math.cos(ang) * rad, -0.5 + (wi / 11) * 1.12, Math.sin(ang) * rad);
      shadowTongue.rotation.y = -ang + Math.PI * 0.5;
      shadowTongue.rotation.z = (wi % 2 === 0 ? 1 : -1) * 0.18;
      shadowTongue.userData.baseY = shadowTongue.position.y;
      shadowTongue.userData.baseRad = rad;
      shadowTongue.userData.baseAng = ang;
      katanaBlackAuraGroup.add(shadowTongue);
    }
    const abyssShardGeo = new THREE.OctahedronGeometry(0.025, 0);
    for (let si = 0; si < 8; si++) {
      const ang = (si / 8) * Math.PI * 2 + 0.4;
      const rad = 0.135 + (si % 2) * 0.03;
      const shard = new THREE.Mesh(abyssShardGeo, si % 3 === 0 ? abyssEclipseRimMat : abyssVoidCoreMat);
      shard.position.set(Math.cos(ang) * rad, -0.44 + (si / 7) * 1.04, Math.sin(ang) * rad);
      shard.userData.baseY = shard.position.y;
      shard.userData.baseRad = rad;
      shard.userData.baseAng = ang;
      katanaBlackAuraGroup.add(shard);
    }
    katanaBlackAuraGroup.visible = false;
    katanaGroup.add(katanaBlackAuraGroup);

    rightArm.wristPivot.add(katanaGroup);
  } else {
    katanaGroup.visible = false;
  }

  // Woodcutter Heavy Axe for timber mission — skip building meshes & 2 uncached CanvasTextures for NPCs that never hold an axe!
  const axeGroup = new THREE.Group();
  axeGroup.position.set(0, -0.04, 0.04);
  axeGroup.rotation.x = Math.PI / 2.1;
  let axeHaftMat: THREE.MeshToonMaterial | null = null;
  let axeBladeMat: THREE.MeshStandardMaterial | null = null;
  if ((!isNpc || initialWeapon === 'axe_woodcutter') && guardMat) {
    axeHaftMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: createAxeWoodHaftTexture(maxAniso),
      gradientMap: toonGrad,
    });
    axeBladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createAxeBladeTexture(maxAniso),
      metalness: 0.78,
      roughness: 0.32,
    });
    const axeHaft = new THREE.Mesh(geo.axeHaftGeo, axeHaftMat);
    axeHaft.position.y = 0.22;
    const axeCollar = new THREE.Mesh(geo.axeCollarGeo, guardMat);
    axeCollar.position.y = 0.52;
    const axeBlade = new THREE.Mesh(geo.axeBladeGeo, axeBladeMat);
    axeBlade.position.set(0, 0.52, 0.09);
    axeGroup.add(axeHaft, axeCollar, axeBlade);
    rightArm.wristPivot.add(axeGroup);
  } else {
    axeGroup.visible = false;
  }

  // Pilgrim Wooden Walking Staff (Tsue) for Inter-Village Travelers
  const hasWalkingStaff = Boolean(isTraveler && travelerGear?.hasWalkingStaff);
  if (hasWalkingStaff) {
    const staffGroup = new THREE.Group();
    staffGroup.name = 'traveler_walking_staff';
    staffGroup.position.set(0.008, -0.045, 0.045);
    staffGroup.rotation.x = 0.88;

    const staffWoodMat = new THREE.MeshToonMaterial({ color: 0x5d3d22, gradientMap: toonGrad });
    const staffGripMat = new THREE.MeshToonMaterial({ color: 0x262933, gradientMap: toonGrad });
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 1.54, 8), staffWoodMat);
    staffShaft.position.y = -0.22;
    const staffGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.16, 8), staffGripMat);
    staffGrip.position.y = 0.0;
    const staffFerruleTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.017, 0.055, 8),
      brassTrimMat
    );
    staffFerruleTop.position.y = 0.54;
    const staffTipBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.01, 0.06, 8),
      brassTrimMat
    );
    staffTipBot.position.y = -0.97;
    const staffCharm = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), trimMat);
    staffCharm.position.set(0, 0.49, 0.022);
    staffGroup.add(staffShaft, staffGrip, staffFerruleTop, staffTipBot, staffCharm);
    rightArm.wristPivot.add(staffGroup);
  }

  const dummyTrailGeo = getSharedDummyTrailGeo();
  const hiddenDummyMat = getSharedHiddenDummyMat();
  const enableSlashParticles = !isNpc;

  // Blade-aligned edge shimmer aura attached strictly along katana XY blade plane
  const katanaTrailTex = hasKatanaSubmeshes ? getSharedKatanaTrailTexture() : null;
  const bladeTrailMat = hasKatanaSubmeshes
    ? new THREE.MeshBasicMaterial({
        map: katanaTrailTex!,
        color: 0xf8fafc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : hiddenDummyMat;
  let bladeTrailMesh: THREE.Mesh;
  if (hasKatanaSubmeshes) {
    const bladeTrailGeo = new THREE.PlaneGeometry(0.14, 1.12, 2, 4);
    bladeTrailGeo.translate(-0.04, 0.62, 0);
    bladeTrailMesh = new THREE.Mesh(bladeTrailGeo, bladeTrailMat);
    // Subtle crisp white inner blade core along the cutting edge
    const innerCoreGeo = new THREE.PlaneGeometry(0.055, 1.1);
    innerCoreGeo.translate(0.012, 0.62, 0);
    const innerCoreMesh = new THREE.Mesh(innerCoreGeo, bladeTrailMat);
    innerCoreMesh.rotation.y = 0.06;
    bladeTrailMesh.add(innerCoreMesh);
    katanaGroup.add(bladeTrailMesh);
  } else {
    bladeTrailMesh = new THREE.Mesh(dummyTrailGeo, hiddenDummyMat);
    bladeTrailMesh.visible = false;
  }

  // 100% Katana-Aligned Real-Time Swept Blade Ribbon (in rig.root local space, 4-component RGBA vertex fade)
  // Unarmed village NPCs skip ribbon geometry + 250-slot InstancedMesh particle pools completely!
  let bladeRibbonMesh: THREE.Mesh;
  let updateBladeRibbon: (
    active: boolean,
    stepDt: number,
    colorHex: number,
    reset?: boolean,
    opacityScale?: number,
    patternStyle?: BreathingTrailPatternStyle,
    tintByVertexColor?: boolean,
    elapsedTime?: number,
    coreColorHex?: number,
    comboStep?: number,
    heavyWeaponMode?: 'katana' | 'axe' | 'fists' | null,
    showRibbonMesh?: boolean,
    cameraQuaternion?: THREE.Quaternion
  ) => void;

  if (!hasKatanaSubmeshes) {
    bladeRibbonMesh = new THREE.Mesh(dummyTrailGeo, hiddenDummyMat);
    bladeRibbonMesh.visible = false;
    updateBladeRibbon = () => {};
  } else {
    const MAX_RIBBON_PTS = isNpc ? 20 : 44;
    const ribbonPositions = new Float32Array(MAX_RIBBON_PTS * 2 * 3);
    const ribbonUvs = new Float32Array(MAX_RIBBON_PTS * 2 * 2);
    const ribbonColors = new Float32Array(MAX_RIBBON_PTS * 2 * 4);
    const ribbonIndices: number[] = [];
    for (let i = 0; i < MAX_RIBBON_PTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
    const bladeRibbonGeo = new THREE.BufferGeometry();
    const ribbonPosAttr = new THREE.BufferAttribute(ribbonPositions, 3);
    const ribbonUvAttr = new THREE.BufferAttribute(ribbonUvs, 2);
    const ribbonColAttr = new THREE.BufferAttribute(ribbonColors, 4);
    ribbonPosAttr.setUsage(THREE.DynamicDrawUsage);
    ribbonUvAttr.setUsage(THREE.DynamicDrawUsage);
    ribbonColAttr.setUsage(THREE.DynamicDrawUsage);
    bladeRibbonGeo.setAttribute('position', ribbonPosAttr);
    bladeRibbonGeo.setAttribute('uv', ribbonUvAttr);
    bladeRibbonGeo.setAttribute('color', ribbonColAttr);
    bladeRibbonGeo.setIndex(ribbonIndices);
    bladeRibbonGeo.setDrawRange(0, 0);

    let activeRibbonPatternStyle: BreathingTrailPatternStyle = 'pure_white';
    const bladeRibbonMat = new THREE.MeshBasicMaterial({
      map: getSharedBreathingTrailTexture('pure_white'),
      color: 0xffffff,
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NormalBlending,
    });
    bladeRibbonMesh = new THREE.Mesh(bladeRibbonGeo, bladeRibbonMat);
    bladeRibbonMesh.frustumCulled = false;
    bladeRibbonMesh.visible = false;
    bladeRibbonMesh.renderOrder = 4;
    root.add(bladeRibbonMesh);

    const ribbonSamples = Array.from({ length: MAX_RIBBON_PTS }, () => ({
      bx: 0,
      by: 0,
      bz: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      age: 99,
    }));
    let ribbonCount = 0;
    let hasPrevRibbonSample = false;
    let hasHeavyPrevTip = false;
    let heavyPrevTipX = 0;
    let heavyPrevTipY = 0;
    let heavyPrevTipZ = 0;

    const pushRibbonPoint = (
      bx: number,
      by: number,
      bz: number,
      tx: number,
      ty: number,
      tz: number,
      age: number
    ) => {
      if (ribbonCount >= MAX_RIBBON_PTS) {
        for (let i = 0; i < MAX_RIBBON_PTS - 1; i++) {
          const dst = ribbonSamples[i];
          const src = ribbonSamples[i + 1];
          dst.bx = src.bx;
          dst.by = src.by;
          dst.bz = src.bz;
          dst.tx = src.tx;
          dst.ty = src.ty;
          dst.tz = src.tz;
          dst.age = src.age;
        }
        ribbonCount = MAX_RIBBON_PTS - 1;
      }
      const slot = ribbonSamples[ribbonCount];
      slot.bx = bx;
      slot.by = by;
      slot.bz = bz;
      slot.tx = tx;
      slot.ty = ty;
      slot.tz = tz;
      slot.age = age;
      ribbonCount++;
    };

    // Pooled Demon Slayer Katana Slash Particles (Layer 1: Sumi-e Outlined Cel Motes, Layer 2: Kinetic Velocity Streaks,
    // Layer 3: Blade-Edge Black-Outlined Flame Shapes, Water Teardrop Droplets & 3D Jumping Crackling Thunder Bolts)
    const MAX_MOTE_PTS = enableSlashParticles ? 280 : 0;
    const MAX_STREAK_PTS = enableSlashParticles ? 240 : 0;
    const MAX_EDGE_FLAME_PTS = enableSlashParticles ? 220 : 0;
    const MAX_EDGE_DROP_PTS = enableSlashParticles ? 220 : 0;
    const MAX_EDGE_THUNDER_ARCS = enableSlashParticles ? 72 : 0;
    const EDGE_THUNDER_SEGS = 5;
    const MAX_EDGE_THUNDER_SEGS = MAX_EDGE_THUNDER_ARCS * EDGE_THUNDER_SEGS;

    interface SlashParticleSlot {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      age: number;
      life: number;
      size: number;
      spin: number;
      spinSpeed: number;
      colorHex: number;
    }

    interface BladeThunderArcSlot {
      ax: number;
      ay: number;
      az: number;
      bx: number;
      by: number;
      bz: number;
      vx: number;
      vy: number;
      vz: number;
      age: number;
      life: number;
      jaggedAmp: number;
      thickness: number;
      seed: number;
      colorHex: number;
    }

    let slashMoteInstMesh: THREE.InstancedMesh | null = null;
    let slashStreakInstMesh: THREE.InstancedMesh | null = null;
    let bladeFlameInstMesh: THREE.InstancedMesh | null = null;
    let bladeWaterDropInstMesh: THREE.InstancedMesh | null = null;
    let bladeThunderArcInstMesh: THREE.InstancedMesh | null = null;
    let slashMotePool: SlashParticleSlot[] = [];
    let slashStreakPool: SlashParticleSlot[] = [];
    let bladeFlamePool: SlashParticleSlot[] = [];
    let bladeWaterDropPool: SlashParticleSlot[] = [];
    let bladeThunderArcPool: BladeThunderArcSlot[] = [];
    let activeMoteCount = 0;
    let activeStreakCount = 0;
    let activeBladeFlameCount = 0;
    let activeBladeWaterDropCount = 0;
    let activeBladeThunderArcCount = 0;

    if (enableSlashParticles) {
      // Crossed 2-plane 3D card along +X so outlined cel-cut shards read cleanly from all camera angles
      const motePlanePos = new Float32Array([
        // Plane A (XY)
        -0.08, -0.052, 0,
         0.08, -0.052, 0,
         0.08,  0.052, 0,
        -0.08,  0.052, 0,
        // Plane B (XZ)
        -0.08, 0, -0.052,
         0.08, 0, -0.052,
         0.08, 0,  0.052,
        -0.08, 0,  0.052,
      ]);
      const motePlaneUvs = new Float32Array([
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
      ]);
      const slashMoteGeo = new THREE.BufferGeometry();
      slashMoteGeo.setAttribute('position', new THREE.BufferAttribute(motePlanePos, 3));
      slashMoteGeo.setAttribute('uv', new THREE.BufferAttribute(motePlaneUvs, 2));
      slashMoteGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);

      const slashMoteMat = new THREE.MeshBasicMaterial({
        map: getSharedKatanaMoteTexture(),
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.14,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      slashMoteInstMesh = new THREE.InstancedMesh(slashMoteGeo, slashMoteMat, MAX_MOTE_PTS);
      slashMoteInstMesh.frustumCulled = false;
      slashMoteInstMesh.renderOrder = 5;
      slashMoteInstMesh.setColorAt(0, _pMoteColor.setHex(0xffffff));
      if (slashMoteInstMesh.instanceColor) {
        slashMoteInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      slashMoteInstMesh.count = 0;
      slashMoteInstMesh.visible = false;
      root.add(slashMoteInstMesh);

      const slashStreakGeo = new THREE.OctahedronGeometry(0.018, 0);
      slashStreakGeo.scale(1, 4.4, 1);
      const slashStreakMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        toneMapped: false,
      });
      slashStreakInstMesh = new THREE.InstancedMesh(slashStreakGeo, slashStreakMat, MAX_STREAK_PTS);
      slashStreakInstMesh.frustumCulled = false;
      slashStreakInstMesh.renderOrder = 5;
      slashStreakInstMesh.setColorAt(0, _pCoreColor.setHex(0xffffff));
      if (slashStreakInstMesh.instanceColor) {
        slashStreakInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      slashStreakInstMesh.count = 0;
      slashStreakInstMesh.visible = false;
      root.add(slashStreakInstMesh);

      const createParticleSlot = (): SlashParticleSlot => ({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 99,
        life: 0.3,
        size: 1,
        spin: 0,
        spinSpeed: 0,
        colorHex: 0xffffff,
      });
      slashMotePool = Array.from({ length: MAX_MOTE_PTS }, createParticleSlot);
      slashStreakPool = Array.from({ length: MAX_STREAK_PTS }, createParticleSlot);

      // Flame-Shaped Black-Outlined Katana Edge Particle Mesh (camera-facing billboard quads)
      const bladeFlameGeo = new THREE.PlaneGeometry(0.32, 0.36);
      const bladeFlameMat = new THREE.MeshBasicMaterial({
        map: getSharedBladeFlameShapeTexture(),
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.12,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      bladeFlameInstMesh = new THREE.InstancedMesh(bladeFlameGeo, bladeFlameMat, MAX_EDGE_FLAME_PTS);
      bladeFlameInstMesh.frustumCulled = false;
      bladeFlameInstMesh.renderOrder = 6;
      bladeFlameInstMesh.setColorAt(0, _pMoteColor.setHex(0xffffff));
      if (bladeFlameInstMesh.instanceColor) {
        bladeFlameInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      bladeFlameInstMesh.count = 0;
      bladeFlameInstMesh.visible = false;
      root.add(bladeFlameInstMesh);
      bladeFlamePool = Array.from({ length: MAX_EDGE_FLAME_PTS }, createParticleSlot);

      // Water-Droplet Black-Outlined Katana Edge Particle Mesh (camera-facing billboard quads)
      const bladeWaterDropGeo = new THREE.PlaneGeometry(0.24, 0.30);
      const bladeWaterDropMat = new THREE.MeshBasicMaterial({
        map: getSharedBladeWaterDropTexture(),
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.12,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      bladeWaterDropInstMesh = new THREE.InstancedMesh(
        bladeWaterDropGeo,
        bladeWaterDropMat,
        MAX_EDGE_DROP_PTS
      );
      bladeWaterDropInstMesh.frustumCulled = false;
      bladeWaterDropInstMesh.renderOrder = 6;
      bladeWaterDropInstMesh.setColorAt(0, _pMoteColor.setHex(0xffffff));
      if (bladeWaterDropInstMesh.instanceColor) {
        bladeWaterDropInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      bladeWaterDropInstMesh.count = 0;
      bladeWaterDropInstMesh.visible = false;
      root.add(bladeWaterDropInstMesh);
      bladeWaterDropPool = Array.from({ length: MAX_EDGE_DROP_PTS }, createParticleSlot);

      // 3D Jumping & Crackling Lightning Bolts Mesh (5-sided 3D prism segments along jagged arcs)
      const bladeThunderBoltGeo = new THREE.CylinderGeometry(0.016, 0.013, 1.0, 5, 1, false);
      const bladeThunderBoltMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      bladeThunderArcInstMesh = new THREE.InstancedMesh(
        bladeThunderBoltGeo,
        bladeThunderBoltMat,
        MAX_EDGE_THUNDER_SEGS
      );
      bladeThunderArcInstMesh.frustumCulled = false;
      bladeThunderArcInstMesh.renderOrder = 6;
      bladeThunderArcInstMesh.setColorAt(0, _pCoreColor.setHex(0xfde047));
      if (bladeThunderArcInstMesh.instanceColor) {
        bladeThunderArcInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      bladeThunderArcInstMesh.count = 0;
      bladeThunderArcInstMesh.visible = false;
      root.add(bladeThunderArcInstMesh);
      bladeThunderArcPool = Array.from({ length: MAX_EDGE_THUNDER_ARCS }, () => ({
        ax: 0,
        ay: 0,
        az: 0,
        bx: 0,
        by: 0,
        bz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 99,
        life: 0.28,
        jaggedAmp: 0.14,
        thickness: 1.0,
        seed: 0,
        colorHex: 0xfde047,
      }));
    }

    const spawnSlashParticle = (
      pool: SlashParticleSlot[],
      isStreak: boolean,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      life: number,
      size: number,
      spinSpeed: number,
      colorHex: number
    ) => {
      const maxCount = isStreak ? MAX_STREAK_PTS : MAX_MOTE_PTS;
      if (maxCount === 0) return;
      const curCount = isStreak ? activeStreakCount : activeMoteCount;
      let idx = curCount;
      if (curCount >= maxCount) {
        idx = 0;
      } else {
        if (isStreak) activeStreakCount++;
        else activeMoteCount++;
      }
      const p = pool[idx];
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.age = 0;
      p.life = life;
      p.size = size;
      p.spin = Math.random() * Math.PI * 2;
      p.spinSpeed = spinSpeed;
      p.colorHex = colorHex;
    };

    const spawnEdgeBillboardParticle = (
      pool: SlashParticleSlot[],
      isFlame: boolean,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      life: number,
      size: number,
      spin: number,
      spinSpeed: number,
      colorHex: number
    ) => {
      const maxCount = isFlame ? MAX_EDGE_FLAME_PTS : MAX_EDGE_DROP_PTS;
      if (maxCount === 0) return;
      const curCount = isFlame ? activeBladeFlameCount : activeBladeWaterDropCount;
      let idx = curCount;
      if (curCount >= maxCount) {
        idx = 0;
      } else {
        if (isFlame) activeBladeFlameCount++;
        else activeBladeWaterDropCount++;
      }
      const p = pool[idx];
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.age = 0;
      p.life = life;
      p.size = size;
      p.spin = spin;
      p.spinSpeed = spinSpeed;
      p.colorHex = colorHex;
    };

    const spawnBladeThunderArc = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      vx: number,
      vy: number,
      vz: number,
      life: number,
      jaggedAmp: number,
      thickness: number,
      colorHex: number
    ) => {
      if (MAX_EDGE_THUNDER_ARCS === 0) return;
      let idx = activeBladeThunderArcCount;
      if (activeBladeThunderArcCount >= MAX_EDGE_THUNDER_ARCS) {
        idx = 0;
      } else {
        activeBladeThunderArcCount++;
      }
      const arc = bladeThunderArcPool[idx];
      arc.ax = ax;
      arc.ay = ay;
      arc.az = az;
      arc.bx = bx;
      arc.by = by;
      arc.bz = bz;
      arc.vx = vx;
      arc.vy = vy;
      arc.vz = vz;
      arc.age = 0;
      arc.life = life;
      arc.jaggedAmp = jaggedAmp;
      arc.thickness = thickness;
      arc.seed = Math.random() * 1000;
      arc.colorHex = colorHex;
    };

    updateBladeRibbon = (
      active: boolean,
      stepDt: number,
      colorHex: number,
      reset = false,
      opacityScale = 0.98,
      patternStyle: BreathingTrailPatternStyle = 'pure_white',
      tintByVertexColor = false,
      elapsedTime = 0,
      coreColorHex = 0xffffff,
      comboStep = 1,
      heavyWeaponMode: 'katana' | 'axe' | 'fists' | null = null,
      showRibbonMesh = true,
      cameraQuaternion?: THREE.Quaternion
    ) => {
      if (
        !active &&
        ribbonCount === 0 &&
        activeMoteCount === 0 &&
        activeStreakCount === 0 &&
        activeBladeFlameCount === 0 &&
        activeBladeWaterDropCount === 0 &&
        activeBladeThunderArcCount === 0
      ) {
        hasHeavyPrevTip = false;
        if (bladeRibbonMesh.visible) bladeRibbonMesh.visible = false;
        return;
      }

      if (activeRibbonPatternStyle !== patternStyle) {
        activeRibbonPatternStyle = patternStyle;
        bladeRibbonMat.map = getSharedBreathingTrailTexture(patternStyle);
        bladeRibbonMat.needsUpdate = true;
      }
      bladeRibbonMat.opacity = opacityScale;
      if (reset) {
        ribbonCount = 0;
        hasPrevRibbonSample = false;
        hasHeavyPrevTip = false;
      }

      const maxLife =
        patternStyle === 'mist_clouds' || patternStyle === 'petal_flurry'
          ? 0.32
          : patternStyle === 'crescent_moons' || patternStyle === 'water_waves'
          ? 0.3
          : 0.28;
      // Age existing samples and discard expired tail
      let writeIdx = 0;
      for (let i = 0; i < ribbonCount; i++) {
        const s = ribbonSamples[i];
        s.age += stepDt;
        if (s.age < maxLife) {
          if (writeIdx !== i) {
            const dst = ribbonSamples[writeIdx];
            dst.bx = s.bx;
            dst.by = s.by;
            dst.bz = s.bz;
            dst.tx = s.tx;
            dst.ty = s.ty;
            dst.tz = s.tz;
            dst.age = s.age;
          }
          writeIdx++;
        }
      }
      ribbonCount = writeIdx;

      if (active && katanaGroup.visible) {
        root.updateMatrixWorld(true);
        _ribbonInvRoot.copy(root.matrixWorld).invert();
        _ribbonLocalMat.multiplyMatrices(_ribbonInvRoot, katanaGroup.matrixWorld);
        // Sample EXACT physical habaki base & kissaki tip of katanaGroup in root local space
        _ribbonBase.set(0.004, 0.06, 0).applyMatrix4(_ribbonLocalMat);
        _ribbonTip.set(0.028, 1.21, 0).applyMatrix4(_ribbonLocalMat);

        let tipSpeed = 0;
        if (hasPrevRibbonSample && ribbonCount > 0) {
          const last = ribbonSamples[ribbonCount - 1];
          _ribbonPrevBase.set(last.bx, last.by, last.bz);
          _ribbonPrevTip.set(last.tx, last.ty, last.tz);
          const tipDist = _ribbonPrevTip.distanceTo(_ribbonTip);
          tipSpeed = tipDist / Math.max(0.004, stepDt);
          if (tipDist > 0.1 && tipDist < 2.8) {
            const prevLen = _ribbonPrevBase.distanceTo(_ribbonPrevTip);
            const curLen = _ribbonBase.distanceTo(_ribbonTip);
            const steps = Math.min(4, Math.max(1, Math.floor(tipDist / 0.11)));
            for (let si = 1; si <= steps; si++) {
              const frac = si / (steps + 1);
              _ribbonMidBase.lerpVectors(_ribbonPrevBase, _ribbonBase, frac);
              _ribbonMidTip.lerpVectors(_ribbonPrevTip, _ribbonTip, frac);
              // Project tip onto circular swing arc around interpolated base so fast swings stay smoothly curved
              _ribbonArcDir.subVectors(_ribbonMidTip, _ribbonMidBase);
              if (_ribbonArcDir.lengthSq() > 1e-6) {
                _ribbonArcDir.normalize().multiplyScalar(THREE.MathUtils.lerp(prevLen, curLen, frac));
                _ribbonMidTip.copy(_ribbonMidBase).add(_ribbonArcDir);
              }
              pushRibbonPoint(
                _ribbonMidBase.x,
                _ribbonMidBase.y,
                _ribbonMidBase.z,
                _ribbonMidTip.x,
                _ribbonMidTip.y,
                _ribbonMidTip.z,
                stepDt * (1 - frac) * 0.45
              );
            }
          }
          _pTanDir.subVectors(_ribbonTip, _ribbonPrevTip);
        } else {
          _pTanDir.set(0, 0.5, 1);
        }

        // Emit Demon Slayer Cel-Cut Motes & Kinetic Slash Streaks along active blade sweep
        if (enableSlashParticles) {
          _pBladeVec.subVectors(_ribbonTip, _ribbonBase);
          const bladeLen = Math.max(0.1, _pBladeVec.length());
          _pBladeVec.divideScalar(bladeLen);
          if (_pTanDir.lengthSq() > 1e-5) {
            _pTanDir.normalize();
          } else {
            _pTanDir.set(0, 0.4, 1).normalize();
          }

          const isBladeFlameTrailMode =
            !showRibbonMesh && patternStyle === 'flame_tongues';
          const isBladeWaterDropTrailMode =
            !showRibbonMesh && patternStyle === 'water_waves';
          const isBladeThunderTrailMode =
            !showRibbonMesh && patternStyle === 'thunder_bolts';
          const isLooseEdgeTrailMode =
            isBladeFlameTrailMode || isBladeWaterDropTrailMode || isBladeThunderTrailMode;
          const isHeavyKatanaBurst = heavyWeaponMode === 'katana';
          const emitBoost = isHeavyKatanaBurst ? 1.42 : comboStep === 3 || comboStep === 4 ? 1.38 : 1.05;
          const isSwingingFast = isLooseEdgeTrailMode
            ? tipSpeed > 0.65 || !hasPrevRibbonSample || isHeavyKatanaBurst
            : tipSpeed > 1.8 || !hasPrevRibbonSample || isHeavyKatanaBurst;

          if (isSwingingFast && isBladeFlameTrailMode) {
            // Emit clean, high-velocity living flame energy streaks & incandescent heat sparks (no fire-symbol icons)
            const flameMoteCount = isHeavyKatanaBurst ? 11 : comboStep === 3 || comboStep === 4 ? 9 : 7;
            const flameMotePalette = [0xdc2626, 0xf97316, 0xfb923c, 0xfacc15, 0xfef08a, 0xfffbeb];
            for (let m = 0; m < flameMoteCount; m++) {
              const bladeFrac = 0.14 + Math.random() * 0.92;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * bladeFrac);
              const tanSpd = (1.6 + Math.random() * 2.5) * emitBoost;
              const outSpd = (1.0 + Math.random() * 1.9) * emitBoost;
              const col = flameMotePalette[Math.floor(Math.random() * flameMotePalette.length)];
              spawnSlashParticle(
                slashMotePool,
                false,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.15,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.15,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.15,
                _pTanDir.x * tanSpd + _pBladeVec.x * outSpd + (Math.random() - 0.5) * 1.4,
                _pTanDir.y * tanSpd + _pBladeVec.y * outSpd + 0.95 + Math.random() * 1.25,
                _pTanDir.z * tanSpd + _pBladeVec.z * outSpd + (Math.random() - 0.5) * 1.4,
                (isHeavyKatanaBurst ? 0.34 : 0.28) + Math.random() * 0.22,
                (0.55 + Math.random() * 0.55) * (isHeavyKatanaBurst ? 1.2 : 1.0),
                (Math.random() - 0.5) * 14,
                col
              );
            }
            const flameStreakCount = isHeavyKatanaBurst ? 11 : comboStep === 3 || comboStep === 4 ? 9 : 7;
            for (let st = 0; st < flameStreakCount; st++) {
              const tipFrac = 0.22 + Math.random() * 0.84;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * tipFrac);
              const streakSpd = (3.6 + Math.random() * 3.8) * emitBoost;
              const outPush = 1.3 + Math.random() * 2.2;
              const heatRoll = Math.random();
              const streakCol =
                heatRoll < 0.26
                  ? 0xef4444
                  : heatRoll < 0.58
                  ? 0xf97316
                  : heatRoll < 0.84
                  ? 0xfacc15
                  : 0xfffbeb;
              spawnSlashParticle(
                slashStreakPool,
                true,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.14,
                _pTanDir.x * streakSpd + _pBladeVec.x * outPush + (Math.random() - 0.5) * 1.6,
                _pTanDir.y * streakSpd + _pBladeVec.y * outPush + 1.05 + (Math.random() - 0.5) * 1.2,
                _pTanDir.z * streakSpd + _pBladeVec.z * outPush + (Math.random() - 0.5) * 1.6,
                0.22 + Math.random() * 0.18,
                0.82 + Math.random() * 0.68,
                0,
                streakCol
              );
            }
          } else if (isSwingingFast && isBladeWaterDropTrailMode) {
            // Emit clean, fluid deep-blue/cyan/foamy-white current streaks & sea-mist motes (no water-drop icons)
            const waterMoteCount = isHeavyKatanaBurst ? 11 : comboStep === 3 || comboStep === 4 ? 9 : 7;
            const waterMotePalette = [0x0284c7, 0x0ea5e9, 0x22d3ee, 0xbae6fd, 0xe0f2fe, 0xffffff];
            for (let m = 0; m < waterMoteCount; m++) {
              const bladeFrac = 0.14 + Math.random() * 0.92;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * bladeFrac);
              const tanSpd = (1.6 + Math.random() * 2.5) * emitBoost;
              const outSpd = (1.0 + Math.random() * 1.9) * emitBoost;
              const col = waterMotePalette[Math.floor(Math.random() * waterMotePalette.length)];
              spawnSlashParticle(
                slashMotePool,
                false,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.15,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.15,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.15,
                _pTanDir.x * tanSpd + _pBladeVec.x * outSpd + (Math.random() - 0.5) * 1.4,
                _pTanDir.y * tanSpd + _pBladeVec.y * outSpd + 0.65 + Math.random() * 1.1,
                _pTanDir.z * tanSpd + _pBladeVec.z * outSpd + (Math.random() - 0.5) * 1.4,
                (isHeavyKatanaBurst ? 0.34 : 0.28) + Math.random() * 0.22,
                (0.52 + Math.random() * 0.52) * (isHeavyKatanaBurst ? 1.2 : 1.0),
                (Math.random() - 0.5) * 14,
                col
              );
            }
            const waterStreakCount = isHeavyKatanaBurst ? 11 : comboStep === 3 || comboStep === 4 ? 9 : 7;
            for (let st = 0; st < waterStreakCount; st++) {
              const tipFrac = 0.22 + Math.random() * 0.84;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * tipFrac);
              const streakSpd = (3.6 + Math.random() * 3.8) * emitBoost;
              const outPush = 1.25 + Math.random() * 2.1;
              const sprayRoll = Math.random();
              const streakCol =
                sprayRoll < 0.26
                  ? 0x0284c7
                  : sprayRoll < 0.58
                  ? 0x22d3ee
                  : sprayRoll < 0.84
                  ? 0xbae6fd
                  : 0xffffff;
              spawnSlashParticle(
                slashStreakPool,
                true,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.14,
                _pTanDir.x * streakSpd + _pBladeVec.x * outPush + (Math.random() - 0.5) * 1.6,
                _pTanDir.y * streakSpd + _pBladeVec.y * outPush + 0.7 + (Math.random() - 0.5) * 1.2,
                _pTanDir.z * streakSpd + _pBladeVec.z * outPush + (Math.random() - 0.5) * 1.6,
                0.22 + Math.random() * 0.16,
                0.8 + Math.random() * 0.66,
                0,
                streakCol
              );
            }
          } else if (isSwingingFast && isBladeThunderTrailMode) {
            // Emit crisp, controlled 3D crackling lightning arcs off the swept katana cutting edge
            const subSteps =
              hasPrevRibbonSample && ribbonCount > 0 && isHeavyKatanaBurst
                ? Math.min(2, Math.max(1, Math.ceil(_ribbonPrevTip.distanceTo(_ribbonTip) / 0.36)))
                : 1;
            const arcsPerSubStep = isHeavyKatanaBurst ? 2 : 1;
            const shouldEmitArc = isHeavyKatanaBurst || comboStep === 4 || Math.random() < 0.55;
            for (let si = 1; shouldEmitArc && si <= subSteps; si++) {
              const sFrac = si / subSteps;
              if (hasPrevRibbonSample && ribbonCount > 0) {
                _pSampleBase.lerpVectors(_ribbonPrevBase, _ribbonBase, sFrac);
                _pSampleTip.lerpVectors(_ribbonPrevTip, _ribbonTip, sFrac);
              } else {
                _pSampleBase.copy(_ribbonBase);
                _pSampleTip.copy(_ribbonTip);
              }
              for (let a = 0; a < arcsPerSubStep; a++) {
                const bladeFrac = 0.2 + Math.random() * 0.8;
                _pSpawnPos.lerpVectors(_pSampleBase, _pSampleTip, bladeFrac);
                const arcLen = (0.44 + Math.random() * 0.62) * (isHeavyKatanaBurst ? 1.25 : 1.0);
                const dirChoice = Math.random();
                const rx = (Math.random() - 0.5) * 1.05;
                const ry = (Math.random() - 0.35) * 0.85;
                const rz = (Math.random() - 0.5) * 1.05;
                // Leap radially off the cutting edge or tangentially along the swing wake
                const dirX =
                  dirChoice < 0.45
                    ? -_pTanDir.x * 0.75 + _pBladeVec.x * 0.55 + rx
                    : _pBladeVec.x * 0.85 + _pTanDir.x * 0.45 + rx;
                const dirY =
                  dirChoice < 0.45
                    ? -_pTanDir.y * 0.55 + _pBladeVec.y * 0.55 + ry
                    : _pBladeVec.y * 0.75 + _pTanDir.y * 0.45 + ry;
                const dirZ =
                  dirChoice < 0.45
                    ? -_pTanDir.z * 0.75 + _pBladeVec.z * 0.55 + rz
                    : _pBladeVec.z * 0.85 + _pTanDir.z * 0.45 + rz;
                const dLen = Math.max(0.01, Math.hypot(dirX, dirY, dirZ));
                const bx = _pSpawnPos.x + (dirX / dLen) * arcLen;
                const by = _pSpawnPos.y + (dirY / dLen) * arcLen;
                const bz = _pSpawnPos.z + (dirZ / dLen) * arcLen;

                const leapSpd = (1.6 + Math.random() * 2.5) * emitBoost;
                const colRoll = Math.random();
                const boltCol =
                  colRoll < 0.36
                    ? 0xfde047
                    : colRoll < 0.56
                    ? 0xfef9c3
                    : colRoll < 0.8
                    ? 0x7dd3fc
                    : colRoll < 0.92
                    ? 0xbae6fd
                    : 0xffffff;
                spawnBladeThunderArc(
                  _pSpawnPos.x,
                  _pSpawnPos.y,
                  _pSpawnPos.z,
                  bx,
                  by,
                  bz,
                  (dirX / dLen) * leapSpd,
                  (dirY / dLen) * leapSpd + 0.4,
                  (dirZ / dLen) * leapSpd,
                  (isHeavyKatanaBurst ? 0.3 : 0.22) + Math.random() * 0.12,
                  0.12 + Math.random() * 0.11,
                  (0.8 + Math.random() * 0.65) * (isHeavyKatanaBurst ? 1.18 : 1.0),
                  boltCol
                );
              }
            }
            // Crisp electric 3D sparks snapping off the blade edge (yellow + light sky-blue -> intense white)
            const edgeSparkCount = isHeavyKatanaBurst ? 5 : 3;
            for (let st = 0; st < edgeSparkCount; st++) {
              const tipFrac = 0.25 + Math.random() * 0.85;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * tipFrac);
              const streakSpd = (3.8 + Math.random() * 3.8) * emitBoost;
              const outPush = 1.4 + Math.random() * 2.2;
              const sparkRoll = Math.random();
              const sparkCol =
                sparkRoll < 0.34
                  ? 0xfde047
                  : sparkRoll < 0.56
                  ? 0xfef9c3
                  : sparkRoll < 0.8
                  ? 0x7dd3fc
                  : 0xffffff;
              spawnSlashParticle(
                slashStreakPool,
                true,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.14,
                _pTanDir.x * streakSpd + _pBladeVec.x * outPush + (Math.random() - 0.5) * 1.8,
                _pTanDir.y * streakSpd + _pBladeVec.y * outPush + 0.65 + (Math.random() - 0.5) * 1.4,
                _pTanDir.z * streakSpd + _pBladeVec.z * outPush + (Math.random() - 0.5) * 1.8,
                0.18 + Math.random() * 0.15,
                0.75 + Math.random() * 0.65,
                0,
                sparkCol
              );
            }
          } else if (isSwingingFast) {
            const baseMoteCount = isHeavyKatanaBurst ? 13 : comboStep === 4 ? 10 : comboStep === 3 ? 9 : 7;
            for (let m = 0; m < baseMoteCount; m++) {
              const bladeFrac = (isHeavyKatanaBurst ? 0.14 : 0.18) + Math.random() * 0.98;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * bladeFrac);
              const tanSpd = (1.5 + Math.random() * 2.5) * emitBoost;
              const outSpd = (1.0 + Math.random() * 2.2) * emitBoost;
              const cresLift = comboStep === 3 ? 1.65 : isHeavyKatanaBurst ? 0.85 : comboStep === 4 ? 0.65 : 0.38;
              const moteCol =
                patternStyle === 'pure_white'
                  ? Math.random() < 0.76
                    ? 0xffffff
                    : Math.random() < 0.55
                    ? 0xe2e8f0
                    : 0x1e293b
                  : patternStyle === 'thunder_bolts'
                  ? Math.random() < 0.42
                    ? 0xfde047
                    : Math.random() < 0.74
                    ? 0x38bdf8
                    : Math.random() < 0.88
                    ? 0xffffff
                    : 0x090a0f
                  : Math.random() < 0.56
                  ? colorHex
                  : Math.random() < 0.72
                  ? coreColorHex
                  : 0xffffff;
              spawnSlashParticle(
                slashMotePool,
                false,
                _pSpawnPos.x + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 0.2 : 0.16),
                _pSpawnPos.y + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 0.2 : 0.16),
                _pSpawnPos.z + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 0.2 : 0.16),
                _pTanDir.x * tanSpd + _pBladeVec.x * outSpd + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 2.0 : 1.55),
                _pTanDir.y * tanSpd + _pBladeVec.y * outSpd + cresLift + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 1.5 : 1.25),
                _pTanDir.z * tanSpd + _pBladeVec.z * outSpd + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 2.0 : 1.55),
                (isHeavyKatanaBurst ? 0.36 : 0.3) + Math.random() * 0.28,
                (0.75 + Math.random() * 0.95) * (isHeavyKatanaBurst ? 1.25 : comboStep === 4 ? 1.2 : 1.0),
                (Math.random() - 0.5) * 16,
                moteCol
              );
            }

            const streakEmitCount = isHeavyKatanaBurst
              ? 10
              : patternStyle === 'thunder_bolts'
              ? comboStep === 3 || comboStep === 4
                ? 9
                : 7
              : comboStep === 3 || comboStep === 4
              ? 7
              : 5;
            for (let st = 0; st < streakEmitCount; st++) {
              const tipFrac = (isHeavyKatanaBurst ? 0.42 : 0.52) + Math.random() * 0.65;
              _pSpawnPos.copy(_ribbonBase).addScaledVector(_pBladeVec, bladeLen * tipFrac);
              const streakSpd = (4.0 + Math.random() * 3.8) * emitBoost;
              const outPush = (isHeavyKatanaBurst ? 1.8 : 1.3) + Math.random() * 2.0;
              const cresLift = comboStep === 3 ? 2.15 : isHeavyKatanaBurst ? 0.68 : 0.48;
              const streakCol =
                patternStyle === 'pure_white'
                  ? Math.random() < 0.84
                    ? 0xffffff
                    : 0xe2e8f0
                  : patternStyle === 'thunder_bolts'
                  ? Math.random() < 0.46
                    ? 0xfde047
                    : Math.random() < 0.8
                    ? 0x38bdf8
                    : Math.random() < 0.92
                    ? 0xffffff
                    : 0x090a0f
                  : Math.random() < 0.5
                  ? coreColorHex
                  : Math.random() < 0.75
                  ? colorHex
                  : 0xffffff;
              spawnSlashParticle(
                slashStreakPool,
                true,
                _pSpawnPos.x + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.y + (Math.random() - 0.5) * 0.14,
                _pSpawnPos.z + (Math.random() - 0.5) * 0.14,
                _pTanDir.x * streakSpd + _pBladeVec.x * outPush + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 1.9 : 1.45),
                _pTanDir.y * streakSpd + _pBladeVec.y * outPush + cresLift + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 1.5 : 1.2),
                _pTanDir.z * streakSpd + _pBladeVec.z * outPush + (Math.random() - 0.5) * (isHeavyKatanaBurst ? 1.9 : 1.45),
                (isHeavyKatanaBurst ? 0.24 : 0.2) + Math.random() * (isHeavyKatanaBurst ? 0.18 : 0.18),
                (0.7 + Math.random() * 0.72) * (isHeavyKatanaBurst ? 1.22 : 1.0),
                0,
                streakCol
              );
            }
          }
        }

        pushRibbonPoint(
          _ribbonBase.x,
          _ribbonBase.y,
          _ribbonBase.z,
          _ribbonTip.x,
          _ribbonTip.y,
          _ribbonTip.z,
          0
        );
        hasPrevRibbonSample = true;
      } else {
        hasPrevRibbonSample = false;
        hasHeavyPrevTip = false;
      }

      // Update & compact Pooled Demon Slayer Slash Motes & Kinetic Velocity Streaks (Player only)
      if (enableSlashParticles && slashMoteInstMesh && slashStreakInstMesh) {
        const dragFactor = Math.exp(-3.8 * stepDt);
        const accelY =
          patternStyle === 'flame_tongues' || patternStyle === 'sun_halo'
            ? 3.2
            : patternStyle === 'stone_shards'
            ? -6.4
            : patternStyle === 'water_waves'
            ? -3.4
            : patternStyle === 'petal_flurry' || patternStyle === 'mist_clouds'
            ? 0.9
            : 1.35;

        let moteWrite = 0;
        for (let i = 0; i < activeMoteCount; i++) {
          const p = slashMotePool[i];
          p.age += stepDt;
          if (p.age < p.life) {
            p.vx *= dragFactor;
            p.vy = p.vy * dragFactor + accelY * stepDt;
            p.vz *= dragFactor;
            p.x += p.vx * stepDt;
            p.y += p.vy * stepDt;
            p.z += p.vz * stepDt;
            p.spin += p.spinSpeed * stepDt;

            const lifeT = p.age / p.life;
            const scalePop = lifeT < 0.18 ? lifeT / 0.18 : 1 - Math.pow((lifeT - 0.18) / 0.82, 1.35);
            const sVal = Math.max(0.01, p.size * scalePop);

            _pVelDir.set(p.vx, p.vy, p.vz);
            if (_pVelDir.lengthSq() > 1e-5) {
              _pVelDir.normalize();
            } else {
              _pVelDir.set(1, 0, 0);
            }
            _pDummyQuat.setFromUnitVectors(_pXAxis, _pVelDir);
            _pSpinQuat.setFromAxisAngle(_pXAxis, p.spin);
            _pDummyQuat.multiply(_pSpinQuat);
            _pDummyPos.set(p.x, p.y, p.z);
            _pDummyScale.set(sVal * 1.15, sVal, sVal);
            _pMat4.compose(_pDummyPos, _pDummyQuat, _pDummyScale);
            slashMoteInstMesh.setMatrixAt(moteWrite, _pMat4);
            slashMoteInstMesh.setColorAt(moteWrite, _pMoteColor.setHex(p.colorHex));

            if (moteWrite !== i) {
              const dst = slashMotePool[moteWrite];
              dst.x = p.x;
              dst.y = p.y;
              dst.z = p.z;
              dst.vx = p.vx;
              dst.vy = p.vy;
              dst.vz = p.vz;
              dst.age = p.age;
              dst.life = p.life;
              dst.size = p.size;
              dst.spin = p.spin;
              dst.spinSpeed = p.spinSpeed;
              dst.colorHex = p.colorHex;
            }
            moteWrite++;
          }
        }
        activeMoteCount = moteWrite;
        slashMoteInstMesh.count = activeMoteCount;
        slashMoteInstMesh.visible = activeMoteCount > 0;
        if (activeMoteCount > 0) {
          slashMoteInstMesh.instanceMatrix.needsUpdate = true;
          if (slashMoteInstMesh.instanceColor) slashMoteInstMesh.instanceColor.needsUpdate = true;
        }

        const streakDrag = Math.exp(-4.6 * stepDt);
        let streakWrite = 0;
        for (let i = 0; i < activeStreakCount; i++) {
          const p = slashStreakPool[i];
          p.age += stepDt;
          if (p.age < p.life) {
            p.vx *= streakDrag;
            p.vy = p.vy * streakDrag + accelY * 0.45 * stepDt;
            p.vz *= streakDrag;
            p.x += p.vx * stepDt;
            p.y += p.vy * stepDt;
            p.z += p.vz * stepDt;

            const lifeT = p.age / p.life;
            const taper = Math.max(0.01, 1 - lifeT * lifeT);
            const speed = Math.hypot(p.vx, p.vy, p.vz);
            _pVelDir.set(p.vx, p.vy, p.vz);
            if (_pVelDir.lengthSq() > 1e-5) _pVelDir.normalize();
            else _pVelDir.set(0, 1, 0);

            _pDummyQuat.setFromUnitVectors(_pYAxis, _pVelDir);
            _pDummyPos.set(p.x, p.y, p.z);
            const lengthStretch = THREE.MathUtils.clamp(0.85 + speed * 0.28, 0.9, 2.4);
            _pDummyScale.set(p.size * taper * 0.68, p.size * taper * lengthStretch, p.size * taper * 0.68);
            _pMat4.compose(_pDummyPos, _pDummyQuat, _pDummyScale);
            slashStreakInstMesh.setMatrixAt(streakWrite, _pMat4);
            slashStreakInstMesh.setColorAt(streakWrite, _pCoreColor.setHex(p.colorHex));

            if (streakWrite !== i) {
              const dst = slashStreakPool[streakWrite];
              dst.x = p.x;
              dst.y = p.y;
              dst.z = p.z;
              dst.vx = p.vx;
              dst.vy = p.vy;
              dst.vz = p.vz;
              dst.age = p.age;
              dst.life = p.life;
              dst.size = p.size;
              dst.spin = p.spin;
              dst.spinSpeed = p.spinSpeed;
              dst.colorHex = p.colorHex;
            }
            streakWrite++;
          }
        }
        activeStreakCount = streakWrite;
        slashStreakInstMesh.count = activeStreakCount;
        slashStreakInstMesh.visible = activeStreakCount > 0;
        if (activeStreakCount > 0) {
          slashStreakInstMesh.instanceMatrix.needsUpdate = true;
          if (slashStreakInstMesh.instanceColor) slashStreakInstMesh.instanceColor.needsUpdate = true;
        }
      }

      // Update & compact Katana-Edge Billboard Flame Shapes & Water Teardrop Particles
      if (enableSlashParticles && bladeFlameInstMesh && bladeWaterDropInstMesh) {
        if (activeBladeFlameCount > 0 || activeBladeWaterDropCount > 0) {
          root.getWorldQuaternion(_pRootWorldQuat);
          _pBillboardBaseQuat.copy(_pRootWorldQuat).invert();
          if (cameraQuaternion) {
            _pBillboardBaseQuat.multiply(cameraQuaternion);
          }
        }

        const flameDrag = Math.exp(-4.2 * stepDt);
        let flameWrite = 0;
        for (let i = 0; i < activeBladeFlameCount; i++) {
          const p = bladeFlamePool[i];
          p.age += stepDt;
          if (p.age < p.life) {
            p.vx *= flameDrag;
            p.vy = p.vy * flameDrag + 3.8 * stepDt;
            p.vz *= flameDrag;
            p.x += p.vx * stepDt;
            p.y += p.vy * stepDt;
            p.z += p.vz * stepDt;

            const lifeT = p.age / p.life;
            const scalePop = lifeT < 0.15 ? lifeT / 0.15 : 1 - Math.pow((lifeT - 0.15) / 0.85, 1.3);
            const sVal = Math.max(0.01, p.size * scalePop);
            const flipSign = p.spinSpeed >= 0 ? 1 : -1;

            _pDummyQuat.copy(_pBillboardBaseQuat);
            _pSpinQuat.setFromAxisAngle(_pZAxis, p.spin + Math.sin(p.age * 16 + p.spin) * 0.14);
            _pDummyQuat.multiply(_pSpinQuat);
            _pDummyPos.set(p.x, p.y, p.z);
            _pDummyScale.set(sVal * flipSign, sVal * 1.12, sVal);
            _pMat4.compose(_pDummyPos, _pDummyQuat, _pDummyScale);
            bladeFlameInstMesh.setMatrixAt(flameWrite, _pMat4);
            bladeFlameInstMesh.setColorAt(flameWrite, _pMoteColor.setHex(p.colorHex));

            if (flameWrite !== i) {
              const dst = bladeFlamePool[flameWrite];
              dst.x = p.x;
              dst.y = p.y;
              dst.z = p.z;
              dst.vx = p.vx;
              dst.vy = p.vy;
              dst.vz = p.vz;
              dst.age = p.age;
              dst.life = p.life;
              dst.size = p.size;
              dst.spin = p.spin;
              dst.spinSpeed = p.spinSpeed;
              dst.colorHex = p.colorHex;
            }
            flameWrite++;
          }
        }
        activeBladeFlameCount = flameWrite;
        bladeFlameInstMesh.count = activeBladeFlameCount;
        bladeFlameInstMesh.visible = activeBladeFlameCount > 0;
        if (activeBladeFlameCount > 0) {
          bladeFlameInstMesh.instanceMatrix.needsUpdate = true;
          if (bladeFlameInstMesh.instanceColor) bladeFlameInstMesh.instanceColor.needsUpdate = true;
        }

        const dropDrag = Math.exp(-3.4 * stepDt);
        let dropWrite = 0;
        for (let i = 0; i < activeBladeWaterDropCount; i++) {
          const p = bladeWaterDropPool[i];
          p.age += stepDt;
          if (p.age < p.life) {
            p.vx *= dropDrag;
            p.vy = p.vy * dropDrag - 7.8 * stepDt;
            p.vz *= dropDrag;
            p.x += p.vx * stepDt;
            p.y += p.vy * stepDt;
            p.z += p.vz * stepDt;
            p.spin += p.spinSpeed * stepDt;

            const lifeT = p.age / p.life;
            const scalePop = lifeT < 0.14 ? lifeT / 0.14 : 1 - Math.pow((lifeT - 0.14) / 0.86, 1.35);
            const sVal = Math.max(0.01, p.size * scalePop);

            _pDummyQuat.copy(_pBillboardBaseQuat);
            _pSpinQuat.setFromAxisAngle(_pZAxis, THREE.MathUtils.clamp(p.spin, -0.75, 0.75));
            _pDummyQuat.multiply(_pSpinQuat);
            _pDummyPos.set(p.x, p.y, p.z);
            _pDummyScale.set(sVal, sVal * 1.12, sVal);
            _pMat4.compose(_pDummyPos, _pDummyQuat, _pDummyScale);
            bladeWaterDropInstMesh.setMatrixAt(dropWrite, _pMat4);
            bladeWaterDropInstMesh.setColorAt(dropWrite, _pMoteColor.setHex(p.colorHex));

            if (dropWrite !== i) {
              const dst = bladeWaterDropPool[dropWrite];
              dst.x = p.x;
              dst.y = p.y;
              dst.z = p.z;
              dst.vx = p.vx;
              dst.vy = p.vy;
              dst.vz = p.vz;
              dst.age = p.age;
              dst.life = p.life;
              dst.size = p.size;
              dst.spin = p.spin;
              dst.spinSpeed = p.spinSpeed;
              dst.colorHex = p.colorHex;
            }
            dropWrite++;
          }
        }
        activeBladeWaterDropCount = dropWrite;
        bladeWaterDropInstMesh.count = activeBladeWaterDropCount;
        bladeWaterDropInstMesh.visible = activeBladeWaterDropCount > 0;
        if (activeBladeWaterDropCount > 0) {
          bladeWaterDropInstMesh.instanceMatrix.needsUpdate = true;
          if (bladeWaterDropInstMesh.instanceColor) bladeWaterDropInstMesh.instanceColor.needsUpdate = true;
        }
      }

      // Update & compact 3D Jumping & Crackling Katana-Edge Thunder Bolts
      if (enableSlashParticles && bladeThunderArcInstMesh) {
        const crackleTick = Math.floor(elapsedTime * 38);
        const arcDrag = Math.exp(-2.8 * stepDt);
        let arcWrite = 0;
        let segWrite = 0;

        for (let i = 0; i < activeBladeThunderArcCount; i++) {
          const arc = bladeThunderArcPool[i];
          arc.age += stepDt;
          if (arc.age < arc.life) {
            // Leap endpoint outward through 3D space while base drifts smoothly behind blade wake
            arc.vx *= arcDrag;
            arc.vy *= arcDrag;
            arc.vz *= arcDrag;
            arc.bx += arc.vx * stepDt;
            arc.by += arc.vy * stepDt;
            arc.bz += arc.vz * stepDt;
            arc.ax += arc.vx * 0.32 * stepDt;
            arc.ay += arc.vy * 0.32 * stepDt;
            arc.az += arc.vz * 0.32 * stepDt;

            const lifeT = arc.age / arc.life;
            const fadeScale =
              lifeT < 0.14 ? lifeT / 0.14 : Math.max(0.05, 1 - Math.pow((lifeT - 0.14) / 0.86, 1.35));
            const thick = arc.thickness * fadeScale;

            _pBoltStart.set(arc.ax, arc.ay, arc.az);
            _pBoltEnd.set(arc.bx, arc.by, arc.bz);
            _pBoltVec.subVectors(_pBoltEnd, _pBoltStart);
            const fullLen = _pBoltVec.length();
            if (fullLen > 0.02) {
              _pBoltVec.divideScalar(fullLen);
              if (Math.abs(_pBoltVec.y) < 0.9) {
                _pBoltPerp1.crossVectors(_pBoltVec, _pYAxis).normalize();
              } else {
                _pBoltPerp1.crossVectors(_pBoltVec, _pXAxis).normalize();
              }
              _pBoltPerp2.crossVectors(_pBoltVec, _pBoltPerp1).normalize();

              // High-frequency crackle color flicker pulling electric yellow & light-blue into intense white
              const flickerHash = Math.sin(arc.seed * 3.1 + crackleTick * 21.7);
              const activeBoltColor =
                flickerHash > 0.38
                  ? 0xffffff
                  : flickerHash < -0.52
                  ? arc.colorHex === 0xfde047 || arc.colorHex === 0xfef9c3
                    ? 0x7dd3fc
                    : 0xfde047
                  : arc.colorHex;
              _pCoreColor.setHex(activeBoltColor);

              _pBoltPrev.copy(_pBoltStart);
              for (let s = 1; s <= EDGE_THUNDER_SEGS; s++) {
                const f = s / EDGE_THUNDER_SEGS;
                _pBoltNext.lerpVectors(_pBoltStart, _pBoltEnd, f);
                if (s < EDGE_THUNDER_SEGS) {
                  const env = Math.sin(f * Math.PI);
                  const h1 = Math.sin(arc.seed * 7.3 + s * 23.1 + crackleTick * 37.9);
                  const h2 = Math.cos(arc.seed * 11.7 + s * 31.4 + crackleTick * 29.3);
                  _pBoltNext.addScaledVector(_pBoltPerp1, h1 * arc.jaggedAmp * env);
                  _pBoltNext.addScaledVector(_pBoltPerp2, h2 * arc.jaggedAmp * env);
                }

                _pBoltVec.subVectors(_pBoltNext, _pBoltPrev);
                const segLen = _pBoltVec.length();
                if (segLen > 0.005 && segWrite < MAX_EDGE_THUNDER_SEGS) {
                  _pBoltVec.divideScalar(segLen);
                  _pDummyQuat.setFromUnitVectors(_pYAxis, _pBoltVec);
                  _pDummyPos.addVectors(_pBoltPrev, _pBoltNext).multiplyScalar(0.5);
                  _pDummyScale.set(thick, segLen * 1.08, thick);
                  _pMat4.compose(_pDummyPos, _pDummyQuat, _pDummyScale);
                  bladeThunderArcInstMesh.setMatrixAt(segWrite, _pMat4);
                  bladeThunderArcInstMesh.setColorAt(segWrite, _pCoreColor);
                  segWrite++;
                }
                _pBoltPrev.copy(_pBoltNext);
              }
            }

            if (arcWrite !== i) {
              const dst = bladeThunderArcPool[arcWrite];
              dst.ax = arc.ax;
              dst.ay = arc.ay;
              dst.az = arc.az;
              dst.bx = arc.bx;
              dst.by = arc.by;
              dst.bz = arc.bz;
              dst.vx = arc.vx;
              dst.vy = arc.vy;
              dst.vz = arc.vz;
              dst.age = arc.age;
              dst.life = arc.life;
              dst.jaggedAmp = arc.jaggedAmp;
              dst.thickness = arc.thickness;
              dst.seed = arc.seed;
              dst.colorHex = arc.colorHex;
            }
            arcWrite++;
          }
        }
        activeBladeThunderArcCount = arcWrite;
        bladeThunderArcInstMesh.count = segWrite;
        bladeThunderArcInstMesh.visible = segWrite > 0;
        if (segWrite > 0) {
          bladeThunderArcInstMesh.instanceMatrix.needsUpdate = true;
          if (bladeThunderArcInstMesh.instanceColor) {
            bladeThunderArcInstMesh.instanceColor.needsUpdate = true;
          }
        }
      }

      if (!showRibbonMesh || ribbonCount < 2) {
        bladeRibbonMesh.visible = false;
        bladeRibbonGeo.setDrawRange(0, 0);
        return;
      }

      bladeRibbonMesh.visible = true;
      _ribbonCol.setHex(colorHex);
      const invCountMinus1 = 1 / (ribbonCount - 1);
      const baseR = tintByVertexColor ? _ribbonCol.r : 1.0;
      const baseG = tintByVertexColor ? _ribbonCol.g : 1.0;
      const baseB = tintByVertexColor ? _ribbonCol.b : 1.0;
      const tipR = tintByVertexColor ? THREE.MathUtils.lerp(_ribbonCol.r, 1, 0.35) : 1.0;
      const tipG = tintByVertexColor ? THREE.MathUtils.lerp(_ribbonCol.g, 1, 0.35) : 1.0;
      const tipB = tintByVertexColor ? THREE.MathUtils.lerp(_ribbonCol.b, 1, 0.35) : 1.0;

      for (let i = 0; i < ribbonCount; i++) {
        const s = ribbonSamples[i];
        const lifeRatio = Math.max(0, 1 - s.age / maxLife);
        const ageRatio = 1 - lifeRatio;
        const u = i * invCountMinus1;
        // Full-bodied dense cel ribbon opacity with clean head taper at u -> 0
        const fade = Math.pow(lifeRatio, 0.65) * Math.min(1, u * 4.5);

        // Style-specific wake expansion applied ONLY to aging tail (ageRatio > 0), keeping leading katana edge 100% exact
        let modBx = s.bx;
        let modBy = s.by;
        let modBz = s.bz;
        let modTx = s.tx;
        let modTy = s.ty;
        let modTz = s.tz;

        if (ageRatio > 0.001) {
          if (patternStyle === 'pure_white') {
            const swell = 1 + Math.sin(Math.min(1, ageRatio * 1.4) * Math.PI * 0.65) * 0.09;
            modTx = modBx + (modTx - modBx) * swell;
            modTy = modBy + (modTy - modBy) * swell;
            modTz = modBz + (modTz - modBz) * swell;
          } else if (patternStyle === 'flame_tongues' || patternStyle === 'sun_halo') {
            const rise = s.age * 0.28;
            const flare = Math.sin(u * 18 - elapsedTime * 22) * 0.032 * ageRatio;
            modBy += rise * 0.45;
            modTy += rise + flare;
          } else if (patternStyle === 'water_waves') {
            const swell = 1 + ageRatio * 0.15 + Math.sin(u * 14 - elapsedTime * 16) * 0.045 * ageRatio;
            modTx = modBx + (modTx - modBx) * swell;
            modTy = modBy + (modTy - modBy) * swell;
            modTz = modBz + (modTz - modBz) * swell;
          } else if (patternStyle === 'thunder_bolts') {
            const zig = ((i % 2 === 0 ? 1 : -1) * 0.035) * ageRatio;
            modTx += zig;
            modTy += zig * 0.6;
          } else if (patternStyle === 'wind_gale' || patternStyle === 'mist_clouds') {
            const expand = 1 + ageRatio * (patternStyle === 'mist_clouds' ? 0.26 : 0.18);
            modTx = modBx + (modTx - modBx) * expand;
            modTy = modBy + (modTy - modBy) * expand;
            modTz = modBz + (modTz - modBz) * expand;
          } else if (patternStyle === 'serpent_coils') {
            const wave = Math.sin(u * 15 - elapsedTime * 19) * 0.06 * ageRatio;
            modTy += wave;
            modTx += wave * 0.45;
          } else if (patternStyle === 'stone_shards') {
            modTy -= s.age * 0.14;
          } else if (patternStyle === 'petal_flurry') {
            modTy += s.age * 0.12 + Math.sin(u * 10 + elapsedTime * 8) * 0.025 * ageRatio;
          }
        }

        const vIdx = i * 2;
        const pOff = vIdx * 3;
        const uvOff = vIdx * 2;
        const cOff = vIdx * 4;

        // Base vertex (habaki)
        ribbonPositions[pOff] = modBx;
        ribbonPositions[pOff + 1] = modBy;
        ribbonPositions[pOff + 2] = modBz;
        ribbonUvs[uvOff] = u;
        ribbonUvs[uvOff + 1] = 0.01;
        ribbonColors[cOff] = baseR;
        ribbonColors[cOff + 1] = baseG;
        ribbonColors[cOff + 2] = baseB;
        ribbonColors[cOff + 3] = fade * 0.94;

        // Tip vertex (kissaki cutting edge)
        ribbonPositions[pOff + 3] = modTx;
        ribbonPositions[pOff + 4] = modTy;
        ribbonPositions[pOff + 5] = modTz;
        ribbonUvs[uvOff + 2] = u;
        ribbonUvs[uvOff + 3] = 0.99;
        ribbonColors[cOff + 4] = tipR;
        ribbonColors[cOff + 5] = tipG;
        ribbonColors[cOff + 6] = tipB;
        ribbonColors[cOff + 7] = fade;
      }

      ribbonPosAttr.needsUpdate = true;
      ribbonUvAttr.needsUpdate = true;
      ribbonColAttr.needsUpdate = true;
      bladeRibbonGeo.setDrawRange(0, (ribbonCount - 1) * 6);
    };
  }

  // Multi-Ring Unarmed Punch Sonic Impact Air Shockwave Burst (player only; NPCs use unattached hidden dummy)
  let fistAirShockwave: THREE.Mesh;
  if (!isNpc) {
    const fistShockTex = getSharedFistShockTexture();
    const fistShockwaveMat = new THREE.MeshBasicMaterial({
      map: fistShockTex,
      color: 0xf8fafc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    fistAirShockwave = new THREE.Mesh(geo.airShockwaveRingGeo, fistShockwaveMat);
    fistAirShockwave.position.set(0, -0.06, 0.22);
    rightArm.wristPivot.add(fistAirShockwave);
  } else {
    fistAirShockwave = new THREE.Mesh(dummyTrailGeo, hiddenDummyMat);
    fistAirShockwave.visible = false;
  }

  // Dense Multi-Layered Volumetric Breathing Vapor Plume attached in front of the mouth
  const breathSteamGroup = new THREE.Group();
  breathSteamGroup.position.set(0, -0.068, 0.215);
  breathSteamGroup.visible = false;
  if (!isNpc) {
    const vaporTex = getSharedBreathVaporTexture();
    const PUFF_COUNT = 26;
    for (let s = 0; s < PUFF_COUNT; s++) {
      const isOuterWisp = s >= 16;
      const spMat = new THREE.SpriteMaterial({
        map: vaporTex,
        color: isOuterWisp ? 0xeaf4ff : 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        rotation: (s * 1.37) % (Math.PI * 2),
      });
      const puff = new THREE.Sprite(spMat);
      puff.userData = {
        phaseOffset: s / PUFF_COUNT,
        lateralBias: (((s * 37) % 11) / 5 - 1) * (isOuterWisp ? 0.14 : 0.065),
        verticalBias: (((s * 53) % 9) / 4 - 0.85) * (isOuterWisp ? 0.095 : 0.045),
        spinSpeed: ((s % 2 === 0 ? 1 : -1) * (0.45 + (s % 5) * 0.18)),
        speedMult: isOuterWisp ? 0.74 + (s % 4) * 0.09 : 0.92 + (s % 5) * 0.08,
        baseSize: isOuterWisp ? 0.16 + (s % 3) * 0.035 : 0.105 + (s % 4) * 0.022,
        growMult: isOuterWisp ? 2.85 : 2.35,
        peakOpacity: isOuterWisp ? 0.48 : 0.78,
        isOuterWisp,
      };
      breathSteamGroup.add(puff);
    }
  }
  headGroup.add(breathSteamGroup);

  // Light Subtle Wind Arc Ribbon around Torso for Axe & Unarmed Attacks
  const subtleWindArcTex = hasKatanaSubmeshes ? getSharedSubtleWindArcTexture() : null;
  const slashMat = hasKatanaSubmeshes
    ? new THREE.MeshBasicMaterial({
        map: subtleWindArcTex!,
        color: 0xe2e8f0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : hiddenDummyMat;
  let slashTrailMesh: THREE.Mesh;
  if (hasKatanaSubmeshes) {
    const slashGeo = new THREE.RingGeometry(0.92, 2.02, 28, 1, -Math.PI * 0.46, Math.PI * 0.92);
    slashGeo.rotateX(-Math.PI / 2);
    slashTrailMesh = new THREE.Mesh(slashGeo, slashMat);
    slashTrailMesh.position.set(0, 0.35, 0.32);
    spinePivot.add(slashTrailMesh);
  } else {
    slashTrailMesh = new THREE.Mesh(dummyTrailGeo, hiddenDummyMat);
    slashTrailMesh.visible = false;
  }

  // Defensive Guard Aura Sphere (player only)
  let guardShieldMesh: THREE.Mesh;
  if (!isNpc) {
    const shieldGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.55, 18, 1, true);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    guardShieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    guardShieldMesh.position.set(0, 0.1, 0);
    pelvisPivot.add(guardShieldMesh);
  } else {
    guardShieldMesh = new THREE.Mesh(dummyTrailGeo, hiddenDummyMat);
    guardShieldMesh.visible = false;
  }

  let currentEquippedWeapon: EquippedWeaponId = initialWeapon;
  let isKatanaSheathedState = false;
  let sheathAnimModeState: 'none' | 'sheathing' | 'drawing' = 'none';
  let sheathAnimTimerState = 0;
  let sheathAnimDurationState = 0.68;

  const syncWeaponHandVisibility = (bladeInHand: boolean) => {
    const isKatana = currentEquippedWeapon.startsWith('katana');
    katanaGroup.visible = isKatana && bladeInHand;
    sheathedKatanaGroup.visible = isKatana && !bladeInHand;
    bladeTrailMesh.visible = isKatana && bladeInHand;
  };

  const setKatanaSheathed = (sheathed: boolean, immediate = false) => {
    if (!currentEquippedWeapon.startsWith('katana')) {
      isKatanaSheathedState = false;
      sheathAnimModeState = 'none';
      sheathAnimTimerState = 0;
      katanaGroup.visible = false;
      sheathedKatanaGroup.visible = false;
      return;
    }

    if (immediate) {
      isKatanaSheathedState = sheathed;
      sheathAnimModeState = 'none';
      sheathAnimTimerState = 0;
      syncWeaponHandVisibility(!sheathed);
      return;
    }

    isKatanaSheathedState = sheathed;
    sheathAnimDurationState = sheathed ? 0.72 : 0.66;
    sheathAnimTimerState = sheathAnimDurationState;
    sheathAnimModeState = sheathed ? 'sheathing' : 'drawing';
    // At frame 0 of draw: katana still sits in scabbard; at frame 0 of sheath: katana still held in hand
    syncWeaponHandVisibility(sheathed);
  };

  const setEquippedWeapon = (
    weaponId: EquippedWeaponId,
    customSpec?: Partial<KatanaProceduralSpec>
  ) => {
    currentEquippedWeapon = weaponId;
    isKatanaSheathedState = false;
    sheathAnimModeState = 'none';
    sheathAnimTimerState = 0;

    if (weaponId === 'none') {
      katanaGroup.visible = false;
      sheathedKatanaGroup.visible = false;
      axeGroup.visible = false;
      sayaPivot.visible = false;
      bladeTrailMesh.visible = false;
      slashMat.color.setHex(0xf8fafc);
      return;
    }
    if (weaponId === 'axe_woodcutter') {
      katanaGroup.visible = false;
      sheathedKatanaGroup.visible = false;
      axeGroup.visible = true;
      sayaPivot.visible = false;
      bladeTrailMesh.visible = false;
      slashMat.color.setHex(0xf1f5f9);
      if (axeHaftMat && !axeHaftMat.map) {
        axeHaftMat.map = createAxeWoodHaftTexture(maxAniso);
        axeHaftMat.needsUpdate = true;
      }
      if (axeBladeMat && !axeBladeMat.map) {
        axeBladeMat.map = createAxeBladeTexture(maxAniso);
        axeBladeMat.needsUpdate = true;
      }
      return;
    }

    axeGroup.visible = false;
    if (!hasKatanaSubmeshes || !bladeMat || !hiltMat || !scabbardMat || !tsubaMat || !guardMat || !sageoMat) {
      katanaGroup.visible = false;
      sheathedKatanaGroup.visible = false;
      sayaPivot.visible = false;
      bladeTrailMesh.visible = false;
      return;
    }

    sayaPivot.visible = true;
    syncWeaponHandVisibility(true);

    const spec = getKatanaProceduralSpec(weaponId, customSpec);
    if (!spec) return;

    // 1. Procedural Textures driven entirely by KatanaProceduralSpec
    if (bladeMat.map) bladeMat.map.dispose();
    bladeMat.map = createKatanaBladeTexture(spec, maxAniso);
    bladeMat.color.setHex(0xffffff);
    bladeMat.emissive.setHex(0x000000);
    bladeMat.emissiveIntensity = 0;
    bladeMat.roughness = spec.bladeRoughness;
    bladeMat.metalness = spec.bladeMetalness;
    bladeMat.needsUpdate = true;

    if (hiltMat.map) hiltMat.map.dispose();
    hiltMat.map = createKatanaHiltTexture(
      spec.hiltWrapColorHex,
      maxAniso,
      undefined,
      spec.samegawaColorHex,
      spec.menukiGoldHex,
      spec.hiltWrapStyle
    );
    hiltMat.color.setHex(0xffffff);
    hiltMat.needsUpdate = true;

    if (scabbardMat.map) scabbardMat.map.dispose();
    scabbardMat.map = createKatanaScabbardTexture(spec, maxAniso);
    scabbardMat.color.setHex(0xffffff);
    scabbardMat.roughness = spec.scabbardRoughness;
    scabbardMat.metalness = spec.scabbardMetalness;
    scabbardMat.needsUpdate = true;

    if (tsubaMat.map) tsubaMat.map.dispose();
    tsubaMat.map = createKatanaTsubaTexture(spec, maxAniso);
    tsubaMat.color.setHex(0xffffff);
    tsubaMat.emissive.setHex(0x000000);
    tsubaMat.emissiveIntensity = 0;
    tsubaMat.roughness = spec.tsubaRoughness;
    tsubaMat.metalness = spec.tsubaMetalness;
    tsubaMat.needsUpdate = true;

    // 2. Procedural 3D Blade Geometry & Length/Curvature Proportions
    const isBundled = Boolean(spec.isBundledStaves);
    bambooShinaiGroup.visible = isBundled;
    proceduralBladeMesh.visible = !isBundled;

    if (isBundled) {
      const shinaiScaleY = Math.max(0.75, Math.min(1.4, spec.bladeLength / 1.04));
      bambooShinaiGroup.scale.set(1, shinaiScaleY, 1);
      bambooShinaiGroup.position.set(0, 0.07 + 0.52 * shinaiScaleY, 0);
    } else {
      const bladeGeo = getProceduralKatanaBladeGeo(spec);
      proceduralBladeMesh.geometry = bladeGeo;
      const baseOffsetX =
        typeof bladeGeo.userData.baseOffsetX === 'number'
          ? bladeGeo.userData.baseOffsetX
          : 0.004 + spec.bladeCurvature * 0.22;
      proceduralBladeMesh.position.set(baseOffsetX, 0.064 + spec.bladeLength * 0.5, 0);
    }

    // 3. Procedural 3D Tsuba Guard (Drawn & Sheathed) + Rim + Jewels
    const tsubaGeo = getProceduralTsubaGeo(spec);
    proceduralTsubaMesh.geometry = tsubaGeo;
    sheathedTsubaMesh.geometry = tsubaGeo;

    const hasRim =
      spec.tsubaStyle === 'hexagon_forged' ||
      spec.tsubaStyle === 'sakura_imperial' ||
      spec.tsubaStyle === 'lightning_wheel' ||
      spec.tsubaStyle === 'flame_ring';
    proceduralTsubaRimMesh.visible = hasRim;
    sheathedTsubaRimMesh.visible = hasRim;
    if (hasRim) {
      const rimGeo = getProceduralTsubaRimGeo(spec);
      proceduralTsubaRimMesh.geometry = rimGeo;
      sheathedTsubaRimMesh.geometry = rimGeo;
    }

    proceduralTsubaStopper.visible = spec.tsubaStyle === 'round_leather';

    const hasJewels = Boolean(spec.tsubaJewelHex);
    proceduralTsubaJewelGroup.visible = hasJewels;
    sheathedTsubaJewelGroup.visible = hasJewels;
    if (hasJewels) {
      const jewelR = spec.tsubaRadius * 0.66;
      for (const j of drawnJewelMeshes) {
        const jx = Math.cos(j.angle) * jewelR;
        const jz = Math.sin(j.angle) * jewelR;
        j.top.position.set(jx, 0.0085, jz);
        j.bot.position.set(jx, -0.0085, jz);
      }
      for (const j of sheathedJewelMeshes) {
        const jx = Math.cos(j.angle) * jewelR;
        const jz = Math.sin(j.angle) * jewelR;
        j.top.position.set(jx, 0.0085, jz);
        j.bot.position.set(jx, -0.0085, jz);
      }
    }

    // 4. Procedural Hilt (Drawn & Sheathed) with Exact Additive Offsets — ZERO Floating Pommel/Fittings!
    const hasHabaki = spec.hasHabakiCollar;
    const hiltScaleY = Math.max(0.84, Math.min(1.24, spec.hiltLength / 0.275));
    const drawnKashiraY = -0.262 * hiltScaleY;
    hilt.scale.set(1, hiltScaleY, 1);
    hilt.position.y = -0.125 * hiltScaleY;
    tsukaRibGroup.scale.set(1, hiltScaleY, 1);
    tsukaRibGroup.position.y = -0.125 * hiltScaleY;
    tsukaRibGroup.visible = spec.hiltWrapStyle !== 'shinai_leather';
    mekugiPinTop.position.y = -0.042 * hiltScaleY;
    mekugiPinBot.position.y = -0.212 * hiltScaleY;
    mekugiPinTop.visible = !isBundled;
    mekugiPinBot.visible = !isBundled;
    kashira.position.y = drawnKashiraY;
    kashiraRim.position.y = drawnKashiraY + 0.013;
    pommelBead.position.y = drawnKashiraY - 0.017;
    pommelRing.position.y = drawnKashiraY - 0.031;
    menukiLeft.position.y = -0.095 * hiltScaleY;
    menukiRight.position.y = -0.152 * hiltScaleY;

    // Sheathed Hilt sits flush against Koiguchi mouth even when Habaki/Seppa are hidden (Shinai/Bokken)
    const sheathedTsubaY = hasHabaki ? 0.027 : 0.014;
    const sheathedFuchiY = sheathedTsubaY + (hasHabaki ? 0.022 : 0.016);
    const sheathedHiltBaseY = sheathedFuchiY + 0.006;
    const sheathedKashiraY = sheathedHiltBaseY + 0.256 * hiltScaleY;
    sheathedHabaki.visible = hasHabaki;
    sheathedSeppaLow.position.y = sheathedTsubaY - 0.008;
    sheathedTsubaGroup.position.y = sheathedTsubaY;
    sheathedSeppaHigh.position.y = sheathedTsubaY + 0.008;
    sheathedFuchi.position.y = sheathedFuchiY;
    sheathedFuchiRim.position.y = sheathedFuchiY - 0.01;
    sheathedHilt.scale.set(1, hiltScaleY, 1);
    sheathedHilt.position.y = sheathedHiltBaseY + 0.128 * hiltScaleY;
    sheathedTsukaRibGroup.scale.set(1, hiltScaleY, 1);
    sheathedTsukaRibGroup.position.y = sheathedHilt.position.y;
    sheathedTsukaRibGroup.visible = spec.hiltWrapStyle !== 'shinai_leather';
    sheathedMekugiTop.position.y = sheathedHiltBaseY + 0.044 * hiltScaleY;
    sheathedMekugiBot.position.y = sheathedHiltBaseY + 0.208 * hiltScaleY;
    sheathedMekugiTop.visible = !isBundled;
    sheathedMekugiBot.visible = !isBundled;
    sheathedKashira.position.y = sheathedKashiraY;
    sheathedKashiraRim.position.y = sheathedKashiraY - 0.013;
    sheathedPommel.position.y = sheathedKashiraY + 0.017;
    sheathedPommelRing.position.y = sheathedKashiraY + 0.031;
    sheathedMenukiL.position.y = sheathedHiltBaseY + 0.098 * hiltScaleY;
    sheathedMenukiR.position.y = sheathedHiltBaseY + 0.152 * hiltScaleY;

    // 5. Exact Curved Scabbard (Saya) Fitting Alignment via Unified Curve Evaluator — ZERO Floating Parts!
    const sayaParams = getSayaProfileParams(spec);
    sayaTube.geometry = getProceduralSayaGeo(spec);
    sayaTube.scale.set(1, 1, 1);
    sayaTube.position.set(0, 0, sayaParams.mouthZ - sayaParams.halfLen);

    // Koiguchi Mouth Collar, Stepped Rim & Recessed Blade Bore (at t = 0.98..1.0)
    const fMouth = evaluateSayaCurve(sayaParams, 0.982);
    const fMouthEdge = evaluateSayaCurve(sayaParams, 1.0);
    sayaKoiguchi.position.set(0, fMouth.y, fMouth.z);
    sayaKoiguchi.rotation.set(fMouth.ringRotX, 0, 0);
    sayaKoiguchi.scale.set(fMouth.rx * 1.12, 1, fMouth.ry * 1.12);

    sayaKoiguchiRim.position.set(0, fMouthEdge.y, sayaParams.mouthZ + 0.004);
    sayaKoiguchiRim.rotation.set(fMouthEdge.ringRotX, 0, 0);
    sayaKoiguchiRim.scale.set(fMouthEdge.rx * 1.13, 1, fMouthEdge.ry * 1.13);

    sayaMouthVoid.position.set(0, fMouthEdge.y, sayaParams.mouthZ + 0.007);
    sayaMouthVoid.rotation.set(fMouthEdge.ringRotX, 0, 0);
    sayaMouthVoid.scale.set(fMouthEdge.rx * 0.78, 1, fMouthEdge.ry * 0.78);
    sheathedKatanaGroup.position.set(0, fMouthEdge.y, sayaParams.mouthZ + 0.006);

    // Kurikata Cord Cleat (fused into -X sheath wall) + Sageo Wrap Band + Anchored Hanging Sageo Cord
    const fKuri = evaluateSayaCurve(sayaParams, 0.8);
    sayaKurikata.position.set(-(fKuri.rx * 0.86 + 0.007), fKuri.y, fKuri.z);
    sayaKurikata.rotation.set(-fKuri.pitch, 0, 0);

    sageoWrapBand.position.set(0, fKuri.y, fKuri.z);
    sageoWrapBand.rotation.set(fKuri.ringRotX, 0, 0);
    sageoWrapBand.scale.set(fKuri.rx * 1.1, 1, fKuri.ry * 1.1);

    const fWrapF = evaluateSayaCurve(sayaParams, 0.844);
    const fWrapB = evaluateSayaCurve(sayaParams, 0.756);
    sageoWrapTrimF.position.set(0, fWrapF.y, fWrapF.z);
    sageoWrapTrimF.rotation.set(fWrapF.ringRotX, 0, 0);
    sageoWrapTrimF.scale.set(fWrapF.rx * 1.12, 1, fWrapF.ry * 1.12);
    sageoWrapTrimB.position.set(0, fWrapB.y, fWrapB.z);
    sageoWrapTrimB.rotation.set(fWrapB.ringRotX, 0, 0);
    sageoWrapTrimB.scale.set(fWrapB.rx * 1.12, 1, fWrapB.ry * 1.12);

    // Anchor hanging braided Sageo knot directly inside the Kurikata eyelet so it can NEVER detach
    sageoPivot.position.set(-(fKuri.rx * 0.92 + 0.01), fKuri.y, fKuri.z);

    // Kaerizuno belt-catch horn embedded cleanly into outer sheath wall
    const fKaeri = evaluateSayaCurve(sayaParams, 0.68);
    sayaKaerizuno.position.set(-(fKaeri.rx * 0.86 + 0.005), fKaeri.y, fKaeri.z);
    sayaKaerizuno.rotation.set(-fKaeri.pitch, 0, 0);

    // Ornamental Semegane / Ashi reinforcement bands hugging exact centerline, pitch & elliptical cross-section
    const fUpper = evaluateSayaCurve(sayaParams, 0.61);
    sayaUpperBand.position.set(0, fUpper.y, fUpper.z);
    sayaUpperBand.rotation.set(fUpper.ringRotX, 0, 0);
    sayaUpperBand.scale.set(fUpper.rx * 1.09, 1, fUpper.ry * 1.09);
    sayaUpperBandRim.position.set(0, fUpper.y, fUpper.z);
    sayaUpperBandRim.rotation.set(fUpper.ringRotX, 0, 0);
    sayaUpperBandRim.scale.set(fUpper.rx * 1.11, 1, fUpper.ry * 1.11);

    const fMid = evaluateSayaCurve(sayaParams, 0.39);
    sayaMidBand.position.set(0, fMid.y, fMid.z);
    sayaMidBand.rotation.set(fMid.ringRotX, 0, 0);
    sayaMidBand.scale.set(fMid.rx * 1.09, 1, fMid.ry * 1.09);
    sayaMidBandRim.position.set(0, fMid.y, fMid.z);
    sayaMidBandRim.rotation.set(fMid.ringRotX, 0, 0);
    sayaMidBandRim.scale.set(fMid.rx * 1.11, 1, fMid.ry * 1.11);

    const fLower = evaluateSayaCurve(sayaParams, 0.19);
    sayaLowerBand.position.set(0, fLower.y, fLower.z);
    sayaLowerBand.rotation.set(fLower.ringRotX, 0, 0);
    sayaLowerBand.scale.set(fLower.rx * 1.09, 0.85, fLower.ry * 1.09);

    // Closed Kojiri end collar + domed tip cap seamlessly sealing the open end of sayaTube at t = 0
    const fKojiri = evaluateSayaCurve(sayaParams, 0.032);
    sayaKojiri.position.set(0, fKojiri.y, fKojiri.z);
    sayaKojiri.rotation.set(fKojiri.ringRotX, 0, 0);
    sayaKojiri.scale.set(fKojiri.rx * 1.12, 1, fKojiri.ry * 1.12);

    const fTip = evaluateSayaCurve(sayaParams, 0.0);
    sayaKojiriCap.position.set(0, fTip.y, fTip.z);
    sayaKojiriCap.rotation.set(fTip.ringRotX, 0, 0);
    sayaKojiriCap.scale.set(fTip.rx * 1.11, fTip.ry * 1.05, fTip.ry * 1.11);

    // 6. Fittings, Ornaments, Guard & Slash Colors from Spec
    const hasMenuki =
      spec.hiltWrapStyle === 'silk_diamond' || spec.hiltWrapStyle === 'crossed_spiral';
    seppaLow.visible = hasHabaki;
    seppaHigh.visible = hasHabaki;
    sheathedSeppaLow.visible = hasHabaki;
    sheathedSeppaHigh.visible = hasHabaki;
    menukiLeft.visible = hasMenuki;
    menukiRight.visible = hasMenuki;
    sheathedMenukiL.visible = hasMenuki;
    sheathedMenukiR.visible = hasMenuki;
    habaki.visible = hasHabaki;
    habakiCollar.visible = hasHabaki;
    pommelRing.visible = spec.hasPommelRing;
    sheathedPommelRing.visible = spec.hasPommelRing;
    const isOrnateSaya =
      spec.scabbardPattern === 'obsidian_crimson_rings' ||
      spec.scabbardPattern === 'urushi_gold_makie' ||
      spec.scabbardPattern === 'thunder_cloud_indigo' ||
      spec.scabbardPattern === 'flame_lacquer_crimson' ||
      spec.scabbardPattern === 'water_seigaiha_blue';
    sayaUpperBand.visible = spec.scabbardPattern !== 'rattan_bands';
    sayaUpperBandRim.visible = isOrnateSaya;
    sayaMidBand.visible = isOrnateSaya;
    sayaMidBandRim.visible = isOrnateSaya;
    sayaLowerBand.visible =
      spec.scabbardPattern === 'urushi_gold_makie' ||
      spec.scabbardPattern === 'thunder_cloud_indigo' ||
      spec.scabbardPattern === 'flame_lacquer_crimson' ||
      spec.scabbardPattern === 'water_seigaiha_blue';
    sayaKaerizuno.visible = spec.scabbardPattern !== 'rattan_bands';
    sageoWrapTrimF.visible = spec.scabbardPattern !== 'rattan_bands';
    sageoWrapTrimB.visible = spec.scabbardPattern !== 'rattan_bands';

    guardMat.color.set(spec.fittingsColorHex);
    guardMat.roughness = spec.fittingsRoughness;
    guardMat.metalness = spec.fittingsMetalness;
    guardMat.emissive.setHex(spec.bladeMetalness >= 0.35 ? 0x2b1600 : 0x000000);
    guardMat.emissiveIntensity = spec.bladeMetalness >= 0.35 ? 0.09 : 0;

    sageoMat.color.set(spec.sageoColorHex);
    bladeTrailMat.color.set(spec.slashTrailColorHex);
    slashMat.color.set(spec.slashTrailColorHex);

    const activeAura = spec.bladeAura;
    const auraLenScale = Math.max(0.8, Math.min(1.25, spec.bladeLength / 1.35));
    const auraCenterY = 0.064 + spec.bladeLength * 0.48;
    if (katanaThunderAuraGroup) {
      katanaThunderAuraGroup.visible = activeAura === 'thunder';
      if (activeAura === 'thunder') {
        katanaThunderAuraGroup.scale.set(1, auraLenScale, 1);
        katanaThunderAuraGroup.position.set(0.024, auraCenterY, 0);
        // Subtle electric golden-amber resonance on the steel inside the dense thunder vortex
        bladeMat.emissive.setHex(0xd97706);
        bladeMat.emissiveIntensity = 0.28;
      }
    }
    if (katanaFlameAuraGroup) {
      katanaFlameAuraGroup.visible = activeAura === 'flame_taisho';
      if (activeAura === 'flame_taisho') {
        katanaFlameAuraGroup.scale.set(1, auraLenScale, 1);
        katanaFlameAuraGroup.position.set(0.026, auraCenterY, 0);
        // Pulsing molten-crimson heat resonance on the Nichirin steel inside the roaring flame mantle
        bladeMat.emissive.setHex(0xb91c1c);
        bladeMat.emissiveIntensity = 0.28;
      }
    }
    if (katanaWaterAuraGroup) {
      katanaWaterAuraGroup.visible = activeAura === 'water_contour';
      if (activeAura === 'water_contour') {
        katanaWaterAuraGroup.scale.set(1, auraLenScale, 1);
        katanaWaterAuraGroup.position.set(0.024, auraCenterY, 0);
        // Crisp oceanic deep-azure caustic resonance on the Nichirin steel inside the swirling water vortex
        bladeMat.emissive.setHex(0x0369a1);
        bladeMat.emissiveIntensity = 0.24;
      }
    }
    if (katanaBlackAuraGroup) katanaBlackAuraGroup.visible = activeAura === 'abyss_black';
  };

  setEquippedWeapon(initialWeapon);

  let isBlinkingState = false;
  const setBlinkState = (blinking: boolean) => {
    if (isNpc || isBlinkingState === blinking) return;
    isBlinkingState = blinking;
    // Swapping an already-bound map texture does NOT require material.needsUpdate = true (which forces shader re-validation)
    animeFaceMat.map = blinking ? faceTexBlink : faceTexOpen;
  };

  let isBreathingState = false;
  const setBreathingState = (breathing: boolean) => {
    isBreathingState = breathing;
  };

  let isLanternEquippedState = initialLantern;
  const setLanternEquipped = (equipped: boolean) => {
    isLanternEquippedState = equipped;
    lanternPivot.visible = equipped;
    if (!equipped) {
      lanternLight.intensity = 0;
    }
  };

  const updateLanternLighting = (isNight: boolean, elapsed: number) => {
    if (!isLanternEquippedState) {
      lanternLight.intensity = 0;
      lanternPaperMat.emissiveIntensity = 0;
      lanternFlameMat.opacity = 0;
      if (lanternHaloMat) lanternHaloMat.opacity = 0;
      return;
    }
    const flicker =
      Math.sin(elapsed * 7.8) * 0.14 +
      Math.sin(elapsed * 13.4 + 1.1) * 0.08 +
      Math.cos(elapsed * 21.0) * 0.04;
    if (isNight) {
      lanternLight.intensity = 6.8 + flicker * 1.15;
      lanternPaperMat.emissiveIntensity = 2.15 + flicker * 0.35;
      lanternFlameMat.opacity = 1.0;
      if (lanternHaloMat) lanternHaloMat.opacity = 0.56 + flicker * 0.14;
    } else {
      lanternLight.intensity = 0.22;
      lanternPaperMat.emissiveIntensity = 0.32;
      lanternFlameMat.opacity = 0.58;
      if (lanternHaloMat) lanternHaloMat.opacity = 0.08;
    }
  };

  let fadeMaterialsDirty = true;

  const updateAppearance = (nextApp: CharacterAppearance, aniso = 1) => {
    const nextClothing = nextApp.clothingStyle || 'villager_charcoal_tanjiro';
    const nextStoreOutfit = nextApp.storeOutfitId || null;
    if (nextClothing !== currentClothingStyle || nextStoreOutfit !== currentStoreOutfitId) {
      currentClothingStyle = nextClothing;
      currentStoreOutfitId = nextStoreOutfit;
      applyClothingVisuals(currentClothingStyle, currentStoreOutfitId, aniso);
    }

    const nextStoreHaori = nextApp.storeHaoriId || null;
    if (nextStoreHaori !== currentStoreHaoriId) {
      currentStoreHaoriId = nextStoreHaori;
      applyPlayerHaoriVisuals(currentStoreHaoriId, aniso);
    }

    const nextHairStyle = nextApp.hairStyle || 'anime_sun_breath_spiky';
    const hairColorChanged = nextApp.hairColor !== currentHairColor;
    hairMat.color.set(nextApp.hairColor);

    if (nextHairStyle !== currentHairStyle || hairColorChanged) {
      currentHairStyle = nextHairStyle;
      currentHairColor = nextApp.hairColor;
      rebuildHairMeshes(currentHairStyle);
    }

    const nextFaceStyle = nextApp.faceStyle || 'face_01_determined';
    if (
      nextApp.eyeColor !== currentEyeColor ||
      hairColorChanged ||
      nextFaceStyle !== currentFaceStyle ||
      nextApp.eyeStyle !== currentEyeStyle ||
      nextApp.browStyle !== currentBrowStyle ||
      nextApp.noseStyle !== currentNoseStyle ||
      nextApp.mouthStyle !== currentMouthStyle ||
      nextApp.specialMark !== currentSpecialMark
    ) {
      currentEyeColor = nextApp.eyeColor;
      currentHairColor = nextApp.hairColor;
      currentFaceStyle = nextFaceStyle;
      currentEyeStyle = nextApp.eyeStyle;
      currentBrowStyle = nextApp.browStyle;
      currentNoseStyle = nextApp.noseStyle;
      currentMouthStyle = nextApp.mouthStyle;
      currentSpecialMark = nextApp.specialMark;
      applyNoseMeshTransform(currentNoseStyle, currentFaceStyle);
      faceTexOpen.dispose();
      faceTexBlink.dispose();
      faceTexOpen = createAnimeFaceTexture(
        currentEyeColor,
        currentHairColor,
        false,
        currentFaceStyle,
        getCustomFaceParts(),
        isNpc
      );
      faceTexBlink = createAnimeFaceTexture(
        currentEyeColor,
        currentHairColor,
        true,
        currentFaceStyle,
        getCustomFaceParts(),
        isNpc
      );
      animeFaceMat.map = isBlinkingState ? faceTexBlink : faceTexOpen;
      animeFaceMat.needsUpdate = true;
    }
    fadeMaterialsDirty = true;
  };

  interface FadeMaterialEntry {
    mat: THREE.Material;
    baseOpacity: number;
    baseTransparent: boolean;
    baseDepthWrite: boolean;
  }
  let fadeMaterialEntries: FadeMaterialEntry[] = [];
  let lastAppliedBodyOpacity = 1;

  const rebuildFadeMaterialsCache = () => {
    const seen = new Set<THREE.Material>();
    const list: FadeMaterialEntry[] = [];
    const excludedMeshes = new Set<THREE.Object3D>([
      slashTrailMesh,
      bladeTrailMesh,
      bladeRibbonMesh,
      fistAirShockwave,
      guardShieldMesh,
    ]);
    pelvisPivot.traverse((obj) => {
      if (excludedMeshes.has(obj)) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m || seen.has(m) || m.userData?.isSharedSingleton) continue;
        seen.add(m);
        list.push({
          mat: m,
          baseOpacity: m.opacity,
          baseTransparent: m.transparent,
          baseDepthWrite: m.depthWrite,
        });
      }
    });
    fadeMaterialEntries = list;
    fadeMaterialsDirty = false;
  };

  const setBodyOpacity = (opacity: number) => {
    const alpha = THREE.MathUtils.clamp(opacity, 0, 1);
    if (!fadeMaterialsDirty && Math.abs(alpha - lastAppliedBodyOpacity) < 0.004) return;
    if (fadeMaterialsDirty) {
      // Preserve true base opacity/transparent only when currently fully opaque
      if (lastAppliedBodyOpacity < 0.995) {
        for (let i = 0; i < fadeMaterialEntries.length; i++) {
          const e = fadeMaterialEntries[i];
          e.mat.opacity = e.baseOpacity;
          if (e.mat.transparent !== e.baseTransparent) {
            e.mat.transparent = e.baseTransparent;
            e.mat.needsUpdate = true;
          }
          e.mat.depthWrite = e.baseDepthWrite;
        }
      }
      rebuildFadeMaterialsCache();
    }
    lastAppliedBodyOpacity = alpha;
    const isFading = alpha < 0.995;
    for (let i = 0; i < fadeMaterialEntries.length; i++) {
      const e = fadeMaterialEntries[i];
      const m = e.mat;
      if (isFading) {
        m.opacity = e.baseOpacity * alpha;
        if (!m.transparent) {
          m.transparent = true;
          m.needsUpdate = true;
        }
        m.depthWrite = alpha > 0.55 ? e.baseDepthWrite : false;
      } else {
        m.opacity = e.baseOpacity;
        if (m.transparent !== e.baseTransparent) {
          m.transparent = e.baseTransparent;
          m.needsUpdate = true;
        }
        m.depthWrite = e.baseDepthWrite;
      }
    }
    (shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * (0.28 + 0.72 * alpha);
  };

  return {
    root,
    pelvisPivot,
    spinePivot,
    neckPivot,
    headGroup,
    hairGroup,
    kimonoSkirtGroup,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    leftWristPivot: leftArm.wristPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    rightWristPivot: rightArm.wristPivot,
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    leftAnklePivot: leftLeg.anklePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    rightAnklePivot: rightLeg.anklePivot,
    katanaGroup,
    katanaThunderAuraGroup,
    katanaFlameAuraGroup,
    katanaWaterAuraGroup,
    katanaBlackAuraGroup,
    axeGroup,
    sayaPivot,
    sheathedKatanaGroup,
    lanternPivot,
    lanternLight,
    lanternFlameMat,
    lanternPaperMat,
    get isLanternEquipped() {
      return isLanternEquippedState;
    },
    setLanternEquipped,
    updateLanternLighting,
    slashTrailMesh,
    bladeTrailMesh,
    bladeRibbonMesh,
    updateBladeRibbon,
    fistAirShockwave,
    guardShieldMesh,
    breathSteamGroup,
    breathVaporFade: 0,
    hairSpringNodes,
    clothSpringNodes,
    clothMeshes,
    triggerClothGust: (strength = 6.5) => {
      for (let i = 0; i < clothMeshes.length; i++) {
        const c = clothMeshes[i];
        if (!c.sim.mesh.visible || (c.parentCheck && !c.parentCheck.visible)) continue;
        const dirSign = i % 2 === 0 ? -1 : 1;
        c.sim.triggerGust(
          dirSign * (strength * 0.25 + 0.8),
          strength * 0.38,
          -strength,
          1.35
        );
      }
    },
    updateHimoAnchors: () => {
      if (hashiraHaoriClothSim && hashiraHimoGroup && hashiraHaoriClothSim.mesh.visible) {
        hashiraHaoriClothSim.getVertexPosition(3, 0, _himoAnchorR);
        hashiraHaoriClothSim.getVertexPosition(3, hashiraHaoriClothSim.cols - 1, _himoAnchorL);
        hashiraHimoGroup.position.set(
          (_himoAnchorL.x + _himoAnchorR.x) * 0.5,
          (_himoAnchorL.y + _himoAnchorR.y) * 0.5 - 0.01,
          (_himoAnchorL.z + _himoAnchorR.z) * 0.5 + 0.008
        );
      }
      if (
        playerHaoriClothSim &&
        playerHimoGroup &&
        playerHaoriGroup &&
        playerHaoriGroup.visible
      ) {
        playerHaoriClothSim.getVertexPosition(3, 0, _himoAnchorR);
        playerHaoriClothSim.getVertexPosition(3, playerHaoriClothSim.cols - 1, _himoAnchorL);
        playerHimoGroup.position.set(
          (_himoAnchorL.x + _himoAnchorR.x) * 0.5,
          (_himoAnchorL.y + _himoAnchorR.y) * 0.5 - 0.01,
          (_himoAnchorL.z + _himoAnchorR.z) * 0.5 + 0.008
        );
      }
    },
    isCorpsHakamaVisible: () => Boolean(leftLeg.corpsHakamaPuff?.visible),
    accessorySpringNodes,
    prevWorldPos: new THREE.Vector3(),
    prevWorldRotY: 0,
    wasGrounded: true,
    landingTimer: 0,
    gaitPhase: 0,
    blinkTimer: 2.8,
    isBlinking: false,
    get isBreathing() {
      return isBreathingState;
    },
    get equippedWeapon() {
      return currentEquippedWeapon;
    },
    get isKatanaSheathed() {
      return isKatanaSheathedState;
    },
    get sheathAnimMode() {
      return sheathAnimModeState;
    },
    set sheathAnimMode(v: 'none' | 'sheathing' | 'drawing') {
      sheathAnimModeState = v;
    },
    get sheathAnimTimer() {
      return sheathAnimTimerState;
    },
    set sheathAnimTimer(v: number) {
      sheathAnimTimerState = v;
    },
    get sheathAnimDuration() {
      return sheathAnimDurationState;
    },
    hasWalkingStaff,
    setBlinkState,
    setBreathingState,
    setEquippedWeapon,
    setKatanaSheathed,
    updateAppearance,
    setBodyOpacity,
  };
}

const _ikShoulderPos = new THREE.Vector3();
const _ikTargetW = new THREE.Vector3();
const _ikD = new THREE.Vector3();
const _ikDHat = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikElbowOut = new THREE.Vector3();
const _ikUHat = new THREE.Vector3();
const _ikElbowPos = new THREE.Vector3();
const _ikFHat = new THREE.Vector3();
const _ikZAxis = new THREE.Vector3();
const _ikYAxis = new THREE.Vector3();
const _ikXAxis = new THREE.Vector3();
const _ikMat4 = new THREE.Matrix4();
const _ikEuler = new THREE.Euler(0, 0, 0, 'XYZ');

const _ikBladeDir = new THREE.Vector3();
const _ikEdgeDir = new THREE.Vector3();
const _ikKatZ = new THREE.Vector3();
const _ikKatLocalInvQuat = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-Math.PI / 2.1, 0, 0, 'XYZ')
);
const _ikKatTargetQuat = new THREE.Quaternion();
const _ikShQuatR = new THREE.Quaternion();
const _ikElbQuatR = new THREE.Quaternion();
const _ikElbWorldR = new THREE.Quaternion();
const _ikWrQuatR = new THREE.Quaternion();
const _ikWrWorldR = new THREE.Quaternion();
const _ikGripPt = new THREE.Vector3();
const _ikOffsetTmp = new THREE.Vector3();
const _ikHiltDirTmp = new THREE.Vector3();

function solveTwoBoneArmEuler(
  side: -1 | 1,
  tx: number,
  ty: number,
  tz: number,
  poleX: number,
  poleY: number,
  poleZ: number,
  outEuler: THREE.Euler,
  outShQuat?: THREE.Quaternion
): number {
  const L1 = 0.28;
  const L2 = 0.27;
  _ikShoulderPos.set(side * 0.255, 0.585, 0);
  _ikTargetW.set(tx, ty, tz);
  _ikD.subVectors(_ikTargetW, _ikShoulderPos);
  const d = THREE.MathUtils.clamp(_ikD.length(), 0.08, L1 + L2 - 0.014);
  _ikDHat.copy(_ikD).normalize();

  _ikPole.set(poleX, poleY, poleZ);
  _ikElbowOut.copy(_ikPole).addScaledVector(_ikDHat, -_ikPole.dot(_ikDHat));
  if (_ikElbowOut.lengthSq() < 1e-5) {
    _ikElbowOut.set(side, -0.5, -0.5).addScaledVector(_ikDHat, -_ikDHat.x * side + _ikDHat.y * 0.5 + _ikDHat.z * 0.5);
  }
  _ikElbowOut.normalize();

  const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
  _ikUHat.copy(_ikDHat).multiplyScalar(cosAlpha).addScaledVector(_ikElbowOut, sinAlpha).normalize();
  _ikElbowPos.copy(_ikShoulderPos).addScaledVector(_ikUHat, L1);
  _ikFHat.copy(_ikDHat).multiplyScalar(d).addScaledVector(_ikUHat, -L1).normalize();

  const cosBeta = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const elbowRotX = -(Math.PI - Math.acos(cosBeta));

  _ikYAxis.copy(_ikUHat).negate();
  _ikZAxis.copy(_ikFHat).addScaledVector(_ikUHat, -_ikFHat.dot(_ikUHat));
  if (_ikZAxis.lengthSq() < 1e-6) {
    _ikZAxis.copy(_ikElbowOut).negate();
  }
  _ikZAxis.normalize();
  _ikXAxis.crossVectors(_ikYAxis, _ikZAxis).normalize();
  _ikZAxis.crossVectors(_ikXAxis, _ikYAxis).normalize();

  _ikMat4.makeBasis(_ikXAxis, _ikYAxis, _ikZAxis);
  outEuler.setFromRotationMatrix(_ikMat4, 'XYZ');
  if (outShQuat) {
    outShQuat.setFromRotationMatrix(_ikMat4);
  }
  return elbowRotX;
}

function applyTwoHandedKatanaIK(
  rig: SlayerRig,
  dt: number,
  dampRate: number,
  rWrX: number,
  rWrY: number,
  rWrZ: number,
  bladeDx: number,
  bladeDy: number,
  bladeDz: number,
  edgeHx: number,
  edgeHy: number,
  edgeHz: number,
  edgeAxis: 'x' | 'z' = 'x',
  hiltOffsetY = -0.175
) {
  const damp = THREE.MathUtils.damp;

  const highLift = THREE.MathUtils.clamp((rWrY - 0.38) / 0.26, 0, 1);
  const poleY = THREE.MathUtils.lerp(-0.68, -0.22, highLift);
  const poleZ = THREE.MathUtils.lerp(-0.35, 0.36, highLift);

  // 1. Solve Right Arm (Upper grip hand)
  const elbRotXR = solveTwoBoneArmEuler(
    1,
    rWrX,
    rWrY,
    rWrZ,
    0.72,
    poleY,
    poleZ,
    _ikEuler,
    _ikShQuatR
  );
  rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, _ikEuler.x, dampRate, dt);
  rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, _ikEuler.y, dampRate, dt);
  rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, _ikEuler.z, dampRate, dt);
  rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, elbRotXR, dampRate, dt);

  // 2. Align weapon shaft (+Y) to bladeDir and cutting edge (+X for katana, +Z for axe) to edgeHint
  _ikElbQuatR.setFromAxisAngle(_ikXAxis.set(1, 0, 0), elbRotXR);
  _ikElbWorldR.multiplyQuaternions(_ikShQuatR, _ikElbQuatR);

  _ikBladeDir.set(bladeDx, bladeDy, bladeDz).normalize();
  _ikEdgeDir.set(edgeHx, edgeHy, edgeHz);
  _ikEdgeDir.addScaledVector(_ikBladeDir, -_ikEdgeDir.dot(_ikBladeDir));
  if (_ikEdgeDir.lengthSq() < 1e-5) {
    _ikEdgeDir.set(0, -1, 0).addScaledVector(_ikBladeDir, _ikBladeDir.y);
  }
  _ikEdgeDir.normalize();
  if (edgeAxis === 'z') {
    _ikKatZ.crossVectors(_ikBladeDir, _ikEdgeDir).normalize();
    _ikEdgeDir.crossVectors(_ikKatZ, _ikBladeDir).normalize();
    _ikMat4.makeBasis(_ikKatZ, _ikBladeDir, _ikEdgeDir);
  } else {
    _ikKatZ.crossVectors(_ikEdgeDir, _ikBladeDir).normalize();
    _ikEdgeDir.crossVectors(_ikBladeDir, _ikKatZ).normalize();
    _ikMat4.makeBasis(_ikEdgeDir, _ikBladeDir, _ikKatZ);
  }
  _ikKatTargetQuat.setFromRotationMatrix(_ikMat4);

  _ikWrQuatR.copy(_ikElbWorldR).invert().multiply(_ikKatTargetQuat).multiply(_ikKatLocalInvQuat);
  _ikEuler.setFromQuaternion(_ikWrQuatR, 'XYZ');
  rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, _ikEuler.x, dampRate, dt);
  rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, _ikEuler.y, dampRate, dt);
  rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, _ikEuler.z, dampRate, dt);

  // 3. Exact Lower-Hilt Grip Position for Left Hand in spinePivot Space
  _ikWrWorldR.multiplyQuaternions(_ikElbWorldR, _ikWrQuatR);
  _ikOffsetTmp.set(0, -0.04, 0.04).applyQuaternion(_ikWrWorldR);
  _ikHiltDirTmp.set(0, hiltOffsetY, 0).applyQuaternion(_ikKatTargetQuat);
  // Offset wrist upward (+0.032 Y) so left palm & curled fingers wrap squarely around the lower hilt
  _ikGripPt
    .set(rWrX, rWrY, rWrZ)
    .add(_ikOffsetTmp)
    .add(_ikHiltDirTmp);
  _ikGripPt.y += 0.032;
  _ikGripPt.z -= 0.008;

  // 4. Solve Left Arm directly onto the lower hilt
  const elbRotXL = solveTwoBoneArmEuler(
    -1,
    _ikGripPt.x,
    _ikGripPt.y,
    _ikGripPt.z,
    -0.72,
    poleY,
    poleZ,
    _ikEuler
  );
  rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, _ikEuler.x, dampRate, dt);
  rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, _ikEuler.y, dampRate, dt);
  rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, _ikEuler.z, dampRate, dt);
  rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, elbRotXL, dampRate, dt);
  rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.22, dampRate, dt);
  rig.leftWristPivot.rotation.y = damp(rig.leftWristPivot.rotation.y, 0.14, dampRate, dt);
  rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, -0.26, dampRate, dt);
}

function applyTwoHandedAxeIK(
  rig: SlayerRig,
  dt: number,
  dampRate: number,
  rWrX: number,
  rWrY: number,
  rWrZ: number,
  bladeDx: number,
  bladeDy: number,
  bladeDz: number,
  edgeHx: number,
  edgeHy: number,
  edgeHz: number
) {
  applyTwoHandedKatanaIK(
    rig,
    dt,
    dampRate,
    rWrX,
    rWrY,
    rWrZ,
    bladeDx,
    bladeDy,
    bladeDz,
    edgeHx,
    edgeHy,
    edgeHz,
    'z',
    -0.155
  );
}

// =============================================================================
// ZERO-GC ANALYTIC 2-BONE LEG IK SOLVER FOR PROCEDURAL WALK LOCOMOTION
// Rig bone constants: Thigh L1 = 0.38m, Shin L2 = 0.39m, Waraji Sole H = 0.0825m
// Exact solution for Three.js default 'XYZ' Euler order: R_hip = Rx(hipX) * Rz(hipZ)
// =============================================================================
const WALK_LEG_L1 = 0.38;
const WALK_LEG_L2 = 0.39;
const WALK_SOLE_H = 0.0825;
const WALK_STANCE_RATIO = 0.54; // 54% linear ground-locked stance, 46% parabolic swing (8% double support)
const SPRINT_STANCE_RATIO = 0.36; // 36% springy forefoot ground contact, 64% swing (28% light airborne flight phase!)

interface WalkLegIKResult {
  hipX: number;
  hipZ: number;
  kneeX: number;
}
const _walkLegIKL: WalkLegIKResult = { hipX: 0, hipZ: 0, kneeX: 0 };
const _walkLegIKR: WalkLegIKResult = { hipX: 0, hipZ: 0, kneeX: 0 };

function solveWalkLegIK(tx: number, ty: number, tz: number, out: WalkLegIKResult) {
  const maxReach = WALK_LEG_L1 + WALK_LEG_L2 - 0.008;
  const rawDist = Math.hypot(tx, ty, tz);
  const d = THREE.MathUtils.clamp(rawDist, 0.215, maxReach);
  const invScale = rawDist > 0.0001 ? d / rawDist : 1;
  const sx = tx * invScale;
  const sy = ty * invScale;
  const sz = tz * invScale;

  // Law of cosines -> anatomical backward knee bend (kneeX >= 0)
  const cosKnee = THREE.MathUtils.clamp(
    (d * d - WALK_LEG_L1 * WALK_LEG_L1 - WALK_LEG_L2 * WALK_LEG_L2) /
      (2 * WALK_LEG_L1 * WALK_LEG_L2),
    -0.96,
    0.996
  );
  const kneeX = Math.acos(cosKnee);

  // Pre-hip ankle offset after knee flexion: (0, vy0, vz0) with vy0 < 0, vz0 <= 0
  const vy0 = -(WALK_LEG_L1 + WALK_LEG_L2 * Math.cos(kneeX));
  const vz0 = -WALK_LEG_L2 * Math.sin(kneeX);

  // Rz(hipZ) maps (0, vy0, vz0) -> (-vy0 * sin(hipZ), vy0 * cos(hipZ), vz0)
  const sinHipZ = THREE.MathUtils.clamp(sx / Math.max(0.05, -vy0), -0.78, 0.78);
  const hipZ = Math.asin(sinHipZ);
  const y1 = vy0 * Math.cos(hipZ);
  const z1 = vz0;

  // Rx(hipX) aligns (y1, z1) onto (sy, sz) in the sagittal plane
  const a0 = Math.atan2(z1, -y1);
  const aT = Math.atan2(sz, -sy);
  out.hipX = a0 - aT;
  out.hipZ = hipZ;
  out.kneeX = kneeX;
}

/**
 * Fluid Multi-Joint Biomechanical Animator + Real-Time Second-Order Spring Physics Solver
 * Supports:
 * - Waking up from Futon bed cutscene (`wakeUpProgress`: 0.0 -> 1.0)
 * - Unarmed Martial Arts 3-Punch Combo (`equippedWeapon === 'none'`)
 * - 4-Stage Demon Slayer Katana Combo & Continuous Dummy Training (`equippedWeapon !== 'none'`)
 * - Two-Handed Samurai Chudan-no-kamae & Diagonal Katana Guard via Zero-GC 2-Bone IK
 * - Phase-aware Jump (Launch / Apex / Descent / Landing Squash), distinct Walk vs Sprint, Living Idle
 * - Spring-Damper Physics for Hair, Kimono Skirt, Sleeves, Obi Sash & Scabbard
 */
export type SlayerCombatActionState =
  | 'idle'
  | 'spawning'
  | 'roll'
  | 'light_attack'
  | 'heavy_attack'
  | 'running_attack'
  | 'jump_attack'
  | 'guard_counter'
  | 'guard'
  | 'guard_recoil'
  | 'guard_break'
  | 'parry'
  | 'riposte'
  | 'execute_finisher'
  | 'hit_stagger'
  | 'dead';

export function animateSlayerRig(
  rig: SlayerRig,
  params: {
    dt: number;
    elapsed: number;
    isMoving: boolean;
    isSprinting: boolean;
    isGrounded: boolean;
    isGuarding: boolean;
    swingTimer: number;
    swingDuration: number;
    comboStep: number;
    exerciseTimer: number;
    moveSpeed?: number;
    wakeUpProgress?: number; // 0 to 1 during initial house bed wake-up cutscene
    skipPhysics?: boolean;
    combatActionState?: SlayerCombatActionState;
    actionProgress?: number; // 0 to 1 normalized progress for current Souls action
    rollLocalX?: number; // -1 left .. +1 right
    rollLocalZ?: number; // -1 back .. +1 forward
    isLockedOn?: boolean;
    useDirectionalLocomotion?: boolean;
    strafeLocalX?: number; // -1 left .. +1 right
    strafeLocalZ?: number; // -1 back .. +1 forward
    guardRecoilTimer?: number;
    breathingStyle?: string | null;
    isPoiseActive?: boolean;
    thunderSkillProfile?: string | null;
    thunderSkillProgress?: number;
    flameSkillProfile?: string | null;
    flameSkillProgress?: number;
    waterSkillProfile?: string | null;
    waterSkillProgress?: number;
    cameraQuaternion?: THREE.Quaternion;
  }
) {
  const {
    dt,
    elapsed,
    isMoving,
    isSprinting,
    isGrounded,
    isGuarding,
    swingTimer,
    swingDuration,
    comboStep,
    exerciseTimer,
    moveSpeed,
    wakeUpProgress,
    skipPhysics,
    combatActionState,
    actionProgress = 0,
    rollLocalX = 0,
    rollLocalZ = 1,
    isLockedOn = false,
    useDirectionalLocomotion = false,
    strafeLocalX = 0,
    strafeLocalZ = 1,
    guardRecoilTimer = 0,
    breathingStyle = null,
    isPoiseActive = false,
    thunderSkillProfile = null,
    thunderSkillProgress = 0,
    flameSkillProfile = null,
    flameSkillProgress = 0,
    waterSkillProfile = null,
    waterSkillProgress = 0,
    cameraQuaternion,
  } = params;

  const damp = THREE.MathUtils.damp;
  const k = 10.5;
  const resolvedState: SlayerCombatActionState =
    combatActionState ||
    (swingTimer > 0 ? 'light_attack' : isGuarding ? 'guard' : 'idle');

  const trailVis = resolveBreathingTrailVisual(breathingStyle);
  const isThunderTeleportRoll =
    resolvedState === 'roll' && trailVis.patternStyle === 'thunder_bolts';
  const isFlameDashRoll =
    resolvedState === 'roll' && trailVis.patternStyle === 'flame_tongues';
  const isWaterDashRoll =
    resolvedState === 'roll' && trailVis.patternStyle === 'water_waves';
  rig.pelvisPivot.visible = true;
  if (!isThunderTeleportRoll && !isWaterDashRoll && resolvedState !== 'spawning') {
    rig.setBodyOpacity(1.0);
  }
  const bladeTrailMat = rig.bladeTrailMesh.material as THREE.MeshBasicMaterial;
  bladeTrailMat.color.setHex(trailVis.coreColorHex);
  let usedTwoHandedKatanaIK = false;
  let usedLeftArmIK = false;

  // 0. Special Cutscene: Waking Up & Getting Out of Futon Bed inside the Village House
  if (wakeUpProgress !== undefined && wakeUpProgress < 1.0) {
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    bladeTrailMat.opacity = 0;
    rig.updateBladeRibbon(false, dt, trailVis.ribbonColorHex, true, trailVis.opacityScale);

    if (wakeUpProgress < 0.34) {
      // Phase 1: Peaceful slumber on futon with gentle ribcage breathing
      rig.setBlinkState(true);
      const sleepBreath = Math.sin(elapsed * 1.9);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.24, 12, dt);
      rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, -Math.PI * 0.46, 12, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0, 12, dt);
      rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, 0, 12, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.02 + sleepBreath * 0.035, 12, dt);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.14, 10, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, 0.06, 12, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.04, 12, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.12, 12, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.08, 12, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.14, 12, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, 0.14, 12, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.08, 12, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.08, 12, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.42, 12, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.42, 12, dt);
    } else if (wakeUpProgress < 0.72) {
      // Phase 2: Opening eyes, sitting up smoothly and stretching chest/arms overhead
      rig.setBlinkState(false);
      const sitT = (wakeUpProgress - 0.34) / 0.38;
      const sitEase = sitT * sitT * (3 - 2 * sitT);
      const stretchWave = Math.sin(sitEase * Math.PI);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.42, 11, dt);
      rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, THREE.MathUtils.lerp(-Math.PI * 0.3, 0, sitEase), 10, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.18 - stretchWave * 0.32, 10, dt);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.sin(sitT * Math.PI) * -0.22, 10, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -1.25, 10, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, -1.18, 10, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.48, 10, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 1.42, 10, dt);

      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -2.25 * stretchWave, 10, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -2.25 * stretchWave, 10, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.38 * stretchWave, 10, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.38 * stretchWave, 10, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.34, 10, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.34, 10, dt);
    } else {
      // Phase 3: Rising firmly off futon into alert Taishō standing poise
      rig.setBlinkState(false);
      const standT = (wakeUpProgress - 0.72) / 0.28;
      const standEase = standT * standT * (3 - 2 * standT);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.56, 0.85, standEase), 12, dt);
      rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 12, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.22, 0.04, standEase), 12, dt);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0, 12, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, THREE.MathUtils.lerp(-0.56, -0.1, standEase), 12, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, THREE.MathUtils.lerp(0.24, 0.1, standEase), 12, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, THREE.MathUtils.lerp(0.95, 0.2, standEase), 12, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, THREE.MathUtils.lerp(0.65, 0.2, standEase), 12, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.05, 12, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.1, 12, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.11, 12, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.11, 12, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.3, 12, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.34, 12, dt);
    }

    for (let i = 0; i < rig.hairSpringNodes.length; i++) {
      stepSpringNode(rig.hairSpringNodes[i], 0, 0, dt);
    }
    if (rig.clothMeshes.length > 0) {
      const wakeCtx: ClothUpdateContext = {
        dt,
        elapsed,
        worldVelX: 0,
        worldVelY: 0,
        worldVelZ: 0,
        rootYaw: rig.root.rotation.y,
        angularVelY: 0,
        forwardSpeed: 0,
        verticalVel: 0,
        slashImpulse: 0,
        slashSideSign: 1,
        rollBurst: 0,
        auraUpdraft: 0,
        pelvisRotX: rig.pelvisPivot.rotation.x,
        pelvisRotY: rig.pelvisPivot.rotation.y,
        pelvisRotZ: rig.pelvisPivot.rotation.z,
        spineRotX: rig.spinePivot.rotation.x,
        spineRotY: rig.spinePivot.rotation.y,
        spineRotZ: rig.spinePivot.rotation.z,
        leftHipX: rig.leftHipPivot.rotation.x,
        leftHipZ: rig.leftHipPivot.rotation.z,
        leftKneeX: rig.leftKneePivot.rotation.x,
        rightHipX: rig.rightHipPivot.rotation.x,
        rightHipZ: rig.rightHipPivot.rotation.z,
        rightKneeX: rig.rightKneePivot.rotation.x,
        leftShoulderX: rig.leftShoulderPivot.rotation.x,
        leftShoulderY: rig.leftShoulderPivot.rotation.y,
        leftShoulderZ: rig.leftShoulderPivot.rotation.z,
        leftElbowX: rig.leftElbowPivot.rotation.x,
        rightShoulderX: rig.rightShoulderPivot.rotation.x,
        rightShoulderY: rig.rightShoulderPivot.rotation.y,
        rightShoulderZ: rig.rightShoulderPivot.rotation.z,
        rightElbowX: rig.rightElbowPivot.rotation.x,
        pelvisToSpineOffsetY: 0.06,
        hipOffsetX: 0.125,
        hipOffsetY: -0.06,
        thighLength: 0.38,
        shinCollideLen: 0.37,
        shoulderOffsetX: 0.255,
        shoulderOffsetY: 0.585,
        upperArmLength: 0.28,
        forearmLength: 0.27,
        legRadiusBoost: rig.isCorpsHakamaVisible?.() ? 0.028 : 0,
      };
      for (let ci = 0; ci < rig.clothMeshes.length; ci++) {
        const entry = rig.clothMeshes[ci];
        if (!entry.sim.mesh.visible || (entry.parentCheck && !entry.parentCheck.visible)) continue;
        if (entry.space === 'spine') {
          entry.sim.update(wakeCtx);
        } else if (entry.space === 'pelvis') {
          wakeCtx.spineRotX = 0;
          wakeCtx.spineRotY = 0;
          wakeCtx.spineRotZ = 0;
          wakeCtx.pelvisToSpineOffsetY = 0;
          entry.sim.update(wakeCtx);
          wakeCtx.spineRotX = rig.spinePivot.rotation.x;
          wakeCtx.spineRotY = rig.spinePivot.rotation.y;
          wakeCtx.spineRotZ = rig.spinePivot.rotation.z;
          wakeCtx.pelvisToSpineOffsetY = 0.06;
        } else if (entry.space === 'leftArm') {
          wakeCtx.parentRotX = rig.leftShoulderPivot.rotation.x;
          wakeCtx.parentRotY = rig.leftShoulderPivot.rotation.y;
          wakeCtx.parentRotZ = rig.leftShoulderPivot.rotation.z;
          wakeCtx.parentElbowX = rig.leftElbowPivot.rotation.x;
          entry.sim.update(wakeCtx);
          wakeCtx.parentRotX = undefined;
          wakeCtx.parentRotY = undefined;
          wakeCtx.parentRotZ = undefined;
          wakeCtx.parentElbowX = undefined;
        } else {
          wakeCtx.parentRotX = rig.rightShoulderPivot.rotation.x;
          wakeCtx.parentRotY = rig.rightShoulderPivot.rotation.y;
          wakeCtx.parentRotZ = rig.rightShoulderPivot.rotation.z;
          wakeCtx.parentElbowX = rig.rightElbowPivot.rotation.x;
          entry.sim.update(wakeCtx);
          wakeCtx.parentRotX = undefined;
          wakeCtx.parentRotY = undefined;
          wakeCtx.parentRotZ = undefined;
          wakeCtx.parentElbowX = undefined;
        }
      }
      rig.clothSkipResetDone = false;
    }
    rig.updateHimoAnchors?.();
    for (let i = 0; i < rig.accessorySpringNodes.length; i++) {
      stepSpringNode(rig.accessorySpringNodes[i], 0, 0, dt);
    }
    return;
  }

  // Ensure pelvis pitch & lateral roll stay upright unless rolling, dead, or in cutscene
  // (wrap modulo 2*PI to prevent 360° reverse unwind on BOTH X and Z axes!)
  if (resolvedState !== 'roll' && resolvedState !== 'dead') {
    if (Math.abs(rig.pelvisPivot.rotation.x) > Math.PI) {
      let rx = rig.pelvisPivot.rotation.x % (Math.PI * 2);
      if (rx > Math.PI) rx -= Math.PI * 2;
      if (rx < -Math.PI) rx += Math.PI * 2;
      rig.pelvisPivot.rotation.x = rx;
    }
    if (Math.abs(rig.pelvisPivot.rotation.z) > Math.PI) {
      let rz = rig.pelvisPivot.rotation.z % (Math.PI * 2);
      if (rz > Math.PI) rz -= Math.PI * 2;
      if (rz < -Math.PI) rz += Math.PI * 2;
      rig.pelvisPivot.rotation.z = rz;
    }
    rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 14, dt);
    rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, 0, 14, dt);
  }

  // 1. Natural Anime Eye Blinking Cycle (eyes stay shut when fallen/dead)
  if (resolvedState === 'dead') {
    rig.isBlinking = true;
    rig.setBlinkState(true);
  } else {
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      if (!rig.isBlinking) {
        rig.isBlinking = true;
        rig.setBlinkState(true);
        rig.blinkTimer = 0.14;
      } else {
        rig.isBlinking = false;
        rig.setBlinkState(false);
        rig.blinkTimer = 3.0 + Math.random() * 2.8;
      }
    }
  }

  // Detect landing impact for subtle knee/pelvis cushion squash
  if (!rig.wasGrounded && isGrounded) {
    rig.landingTimer = 0.22;
  }
  rig.wasGrounded = isGrounded;
  if (rig.landingTimer > 0) {
    rig.landingTimer = Math.max(0, rig.landingTimer - dt);
  }
  const landingSquash = rig.landingTimer > 0 ? Math.sin((rig.landingTimer / 0.22) * Math.PI) : 0;

  // Compute world velocity & angular velocity for Physics Solver + Continuous Gait Phase
  const safeDt = Math.max(0.001, Math.min(dt, 0.06));
  const worldDx = rig.root.position.x - rig.prevWorldPos.x;
  const worldDy = rig.root.position.y - rig.prevWorldPos.y;
  const worldDz = rig.root.position.z - rig.prevWorldPos.z;
  rig.prevWorldPos.copy(rig.root.position);

  const forwardSpeed = isMoving
    ? moveSpeed !== undefined
      ? moveSpeed
      : isSprinting
      ? 3.64
      : 1.4
    : Math.min(10, Math.hypot(worldDx, worldDz) / safeDt);
  const verticalVel = !isGrounded ? THREE.MathUtils.clamp(worldDy / safeDt, -12, 12) : 0;

  const isKatanaEquipped = rig.equippedWeapon.startsWith('katana');
  const hasBladeInHand = isKatanaEquipped && !rig.isKatanaSheathed;
  const hasWeaponInHand = rig.equippedWeapon === 'axe_woodcutter' || hasBladeInHand;

  // Directional Locomotion Decomposition (Forward / Front-Diagonal / Pure Lateral / Back-Diagonal / Rear)
  const hasDirLocomotion = useDirectionalLocomotion || isLockedOn;
  const smoothDir = (e0: number, e1: number, x: number) => {
    const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const strafeLen = Math.hypot(strafeLocalX, strafeLocalZ);
  const dirNormX = hasDirLocomotion && strafeLen > 0.05 ? strafeLocalX / strafeLen : 0;
  const dirNormZ = hasDirLocomotion && strafeLen > 0.05 ? strafeLocalZ / strafeLen : 1;
  const dirAbsX = Math.abs(dirNormX);
  const dirAbsZ = Math.abs(dirNormZ);
  const dirSideSign = dirNormX >= 0 ? 1 : -1;
  const pureLateralWalkW = hasDirLocomotion && !isSprinting ? smoothDir(0.72, 0.94, dirAbsX) : 0;
  const backWalkW = hasDirLocomotion && !isSprinting ? smoothDir(0.18, 0.72, -dirNormZ) : 0;
  const diagWalkW =
    hasDirLocomotion && !isSprinting
      ? THREE.MathUtils.clamp(Math.min(dirAbsX, dirAbsZ) * 2.25, 0, 1)
      : 0;
  const frontDiagWalkW = diagWalkW * (1 - backWalkW);
  const backDiagWalkW = diagWalkW * backWalkW;
  const latSprintBlend = hasDirLocomotion && isSprinting ? smoothDir(0.74, 0.94, dirAbsX) : 0;
  const diagSprintW =
    hasDirLocomotion && isSprinting
      ? THREE.MathUtils.clamp(Math.min(dirAbsX, Math.max(0, dirNormZ)) * 2.15, 0, 1)
      : 0;

  // Shared Direction-Matched Walk Stride Length (used identically in cadence AND Foot-IK -> exact 0.00m foot slip!)
  // Base single-foot ground travel during stance (54% of cycle) per direction:
  const baseFwdWalkStride = hasBladeInHand ? 0.58 : 0.62;
  const baseDirWalkStride = hasDirLocomotion
    ? THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(baseFwdWalkStride, 0.52, backWalkW),
        0.48,
        pureLateralWalkW
      ) *
      (1 - frontDiagWalkW * 0.05 + backDiagWalkW * 0.04)
    : baseFwdWalkStride;
  const walkStrideSpeedScale = THREE.MathUtils.lerp(
    0.72,
    1.04,
    THREE.MathUtils.clamp((forwardSpeed - 0.3) / 1.15, 0, 1)
  );
  const walkStrideLen = baseDirWalkStride * walkStrideSpeedScale;

  // Unified Pelvis Directional Yaw (shared by Foot-IK lower body & Spine counter-rotation upper body)
  const walkPelvisDirYaw = hasDirLocomotion
    ? dirNormX * (0.56 * frontDiagWalkW + 0.52 * pureLateralWalkW - 0.58 * backDiagWalkW)
    : 0;
  const sprintPelvisDirYaw = hasDirLocomotion
    ? dirNormX * (1.16 * latSprintBlend + 0.48 * diagSprintW * (1 - latSprintBlend))
    : 0;

  // Shared Direction-Matched Sprint Ground-Contact Span (used identically in cadence AND Foot-IK -> 0.0000 m/s slip!)
  // Light Demon Slayer forefoot strike (+frontReach) -> explosive rear toe-off (-backPush)
  const baseSprintFront = THREE.MathUtils.lerp(hasBladeInHand ? 0.34 : 0.35, 0.29, latSprintBlend);
  const baseSprintBack = THREE.MathUtils.lerp(hasBladeInHand ? 0.39 : 0.4, 0.36, latSprintBlend);
  const sprintStrideSpeedScale = THREE.MathUtils.lerp(
    0.84,
    1.04,
    THREE.MathUtils.clamp((forwardSpeed - 2.0) / 2.2, 0, 1)
  );
  const diagSprintSpanScale = 1 - diagSprintW * (1 - latSprintBlend) * 0.04;
  const sprintFrontReach = baseSprintFront * sprintStrideSpeedScale * diagSprintSpanScale;
  const sprintBackPush = baseSprintBack * sprintStrideSpeedScale * diagSprintSpanScale;
  const sprintContactSpan = sprintFrontReach + sprintBackPush;

  // Continuous 1:1 Speed-Coupled Gait Cadence (ALWAYS advances forward -> ZERO phase jump across all directions & Walk<->Sprint!)
  // Both Walk & Sprint match linear stance glide 1:1 with forwardSpeed:
  // gaitSpeed = 2π * forwardSpeed * STANCE_RATIO / contactSpan => 0.00m/s planted foot slip!
  if (isMoving && isGrounded && resolvedState !== 'roll' && resolvedState !== 'dead') {
    const rawGaitSpeed = isSprinting
      ? (Math.PI * 2 * forwardSpeed * SPRINT_STANCE_RATIO) / Math.max(0.35, sprintContactSpan)
      : (Math.PI * 2 * forwardSpeed * WALK_STANCE_RATIO) / Math.max(0.24, walkStrideLen);
    const gaitSpeed = isSprinting
      ? THREE.MathUtils.clamp(rawGaitSpeed, 3.0, 16.5)
      : THREE.MathUtils.clamp(rawGaitSpeed, 1.2, 11.5);
    rig.gaitPhase += dt * gaitSpeed;
  }

  let deltaYaw = rig.root.rotation.y - rig.prevWorldRotY;
  while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
  while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
  rig.prevWorldRotY = rig.root.rotation.y;
  const angularVelY = THREE.MathUtils.clamp(deltaYaw / safeDt, -9, 9);

  const isAttackState =
    resolvedState === 'light_attack' ||
    resolvedState === 'heavy_attack' ||
    resolvedState === 'running_attack' ||
    resolvedState === 'jump_attack' ||
    resolvedState === 'guard_counter' ||
    resolvedState === 'riposte';
  const rollWhipBell =
    resolvedState === 'roll'
      ? isThunderTeleportRoll || isFlameDashRoll || isWaterDashRoll
        ? Math.sin(THREE.MathUtils.clamp((actionProgress - 0.1) / 0.9, 0, 1) * Math.PI) * 1.45
        : Math.sin(THREE.MathUtils.clamp(actionProgress, 0, 1) * Math.PI)
      : 0;
  const attackProgForCloth = THREE.MathUtils.clamp(
    actionProgress || 1 - swingTimer / Math.max(0.2, swingDuration),
    0,
    1
  );
  // Cloth/haori whips dynamically at the slash release peak (not during wind-up), keeping combos smooth and stable
  const attackSlashPeak =
    resolvedState === 'light_attack'
      ? attackProgForCloth >= 0.18 && attackProgForCloth <= 0.68
        ? Math.sin(((attackProgForCloth - 0.18) / 0.5) * Math.PI)
        : 0
      : Math.sin(attackProgForCloth * Math.PI);
  const slashSpinImpulse =
    resolvedState === 'roll'
      ? isThunderTeleportRoll || isFlameDashRoll || isWaterDashRoll
        ? 4.2 * rollWhipBell
        : 9.2 * rollWhipBell
      : isAttackState
      ? (comboStep === 2
          ? -5.0
          : comboStep === 3
          ? 5.8
          : comboStep === 4
          ? -5.4
          : resolvedState === 'heavy_attack' || resolvedState === 'guard_counter'
          ? 6.0
          : resolvedState === 'running_attack'
          ? 5.6
          : 4.8) * attackSlashPeak
      : 0;
  const totalAngularVel = THREE.MathUtils.clamp(angularVelY + slashSpinImpulse, -11.5, 11.5);

  const isKatanaDash = isMoving && isSprinting && isGrounded && hasBladeInHand && resolvedState !== 'roll';

  const updatePhysicsChains = () => {
    if (skipPhysics) {
      if (!rig.clothSkipResetDone) {
        for (let ci = 0; ci < rig.clothMeshes.length; ci++) {
          rig.clothMeshes[ci].sim.resetToRestPose();
        }
        rig.updateHimoAnchors?.();
        rig.clothSkipResetDone = true;
      }
      return;
    }
    rig.clothSkipResetDone = false;

    const dashWindBoost =
      resolvedState === 'roll'
        ? 1.0 + rollWhipBell * 0.95
        : isSprinting
        ? isKatanaDash
          ? 1.4
          : 1.24
        : 1.0;
    const runBounce = isMoving
      ? Math.sin(rig.gaitPhase * 2) * (isSprinting ? (isKatanaDash ? 0.155 : 0.125) : 0.062)
      : 0;
    const strideSway = isMoving
      ? Math.cos(rig.gaitPhase) * (isSprinting ? (isKatanaDash ? 0.105 : 0.085) : 0.045)
      : 0;

    // Attack & Roll wind-whip impulse for dramatic Demon Slayer haori/hair trailing (synced to blade release!)
    const slashPhase =
      resolvedState === 'light_attack'
        ? attackSlashPeak
        : swingTimer > 0
        ? Math.sin((1 - swingTimer / Math.max(0.2, swingDuration)) * Math.PI)
        : 0;
    const slashWindPitch =
      slashPhase * (comboStep === 4 ? 0.3 : comboStep === 3 ? 0.24 : 0.19) + rollWhipBell * 0.34;
    const slashWindRoll =
      slashPhase * (comboStep === 2 || comboStep === 4 ? 0.24 : -0.22) + rollWhipBell * 0.26;

    // Current leg & head angles for real-time body/limb anti-clipping collision resolution
    const leftLegX = rig.leftHipPivot.rotation.x;
    const rightLegX = rig.rightHipPivot.rotation.x;
    const leftKneeX = rig.leftKneePivot.rotation.x;
    const rightKneeX = rig.rightKneePivot.rotation.x;
    const headPitch = rig.headGroup.rotation.x;
    const headYaw = rig.headGroup.rotation.y;
    const headRoll = rig.headGroup.rotation.z;
    const spinePitch = rig.spinePivot.rotation.x;

    // Compute world velocity + Breathing aura updraft + shoulder angular whip for soft-body deformable fabrics
    const worldVelX = THREE.MathUtils.clamp(worldDx / safeDt, -16, 16);
    const worldVelY = THREE.MathUtils.clamp(worldDy / safeDt, -14, 14);
    const worldVelZ = THREE.MathUtils.clamp(worldDz / safeDt, -16, 16);

    const hasActiveSkillAura = Boolean(
      (thunderSkillProfile && thunderSkillProgress > 0 && thunderSkillProgress < 1) ||
        (flameSkillProfile && flameSkillProgress > 0 && flameSkillProgress < 1) ||
        (waterSkillProfile && waterSkillProgress > 0 && waterSkillProgress < 1)
    );
    const auraUpdraft = (rig.isBreathing ? 0.72 : 0) + (hasActiveSkillAura ? 1.25 : 0);

    const prevLsX = rig.clothPrevLeftShoulderX ?? rig.leftShoulderPivot.rotation.x;
    const prevLsZ = rig.clothPrevLeftShoulderZ ?? rig.leftShoulderPivot.rotation.z;
    const prevRsX = rig.clothPrevRightShoulderX ?? rig.rightShoulderPivot.rotation.x;
    const prevRsZ = rig.clothPrevRightShoulderZ ?? rig.rightShoulderPivot.rotation.z;
    const lAngVelX = THREE.MathUtils.clamp((rig.leftShoulderPivot.rotation.x - prevLsX) / safeDt, -12, 12);
    const lAngVelZ = THREE.MathUtils.clamp((rig.leftShoulderPivot.rotation.z - prevLsZ) / safeDt, -12, 12);
    const rAngVelX = THREE.MathUtils.clamp((rig.rightShoulderPivot.rotation.x - prevRsX) / safeDt, -12, 12);
    const rAngVelZ = THREE.MathUtils.clamp((rig.rightShoulderPivot.rotation.z - prevRsZ) / safeDt, -12, 12);
    rig.clothPrevLeftShoulderX = rig.leftShoulderPivot.rotation.x;
    rig.clothPrevLeftShoulderZ = rig.leftShoulderPivot.rotation.z;
    rig.clothPrevRightShoulderX = rig.rightShoulderPivot.rotation.x;
    rig.clothPrevRightShoulderZ = rig.rightShoulderPivot.rotation.z;

    const baseCtx: ClothUpdateContext = {
      dt,
      elapsed,
      worldVelX,
      worldVelY,
      worldVelZ,
      rootYaw: rig.root.rotation.y,
      angularVelY: totalAngularVel,
      forwardSpeed,
      verticalVel,
      slashImpulse: slashSpinImpulse,
      slashSideSign: comboStep === 2 || comboStep === 4 ? -1 : 1,
      rollBurst: rollWhipBell,
      auraUpdraft,
      pelvisRotX: rig.pelvisPivot.rotation.x,
      pelvisRotY: rig.pelvisPivot.rotation.y,
      pelvisRotZ: rig.pelvisPivot.rotation.z,
      spineRotX: rig.spinePivot.rotation.x,
      spineRotY: rig.spinePivot.rotation.y,
      spineRotZ: rig.spinePivot.rotation.z,
      leftHipX: leftLegX,
      leftHipZ: rig.leftHipPivot.rotation.z,
      leftKneeX,
      rightHipX: rightLegX,
      rightHipZ: rig.rightHipPivot.rotation.z,
      rightKneeX,
      leftShoulderX: rig.leftShoulderPivot.rotation.x,
      leftShoulderY: rig.leftShoulderPivot.rotation.y,
      leftShoulderZ: rig.leftShoulderPivot.rotation.z,
      leftElbowX: rig.leftElbowPivot.rotation.x,
      rightShoulderX: rig.rightShoulderPivot.rotation.x,
      rightShoulderY: rig.rightShoulderPivot.rotation.y,
      rightShoulderZ: rig.rightShoulderPivot.rotation.z,
      rightElbowX: rig.rightElbowPivot.rotation.x,
      pelvisToSpineOffsetY: 0.06,
      hipOffsetX: 0.125,
      hipOffsetY: -0.06,
      thighLength: 0.38,
      shinCollideLen: 0.37,
      shoulderOffsetX: 0.255,
      shoulderOffsetY: 0.585,
      upperArmLength: 0.28,
      forearmLength: 0.27,
      legRadiusBoost: rig.isCorpsHakamaVisible?.() ? 0.028 : 0,
    };

    for (let ci = 0; ci < rig.clothMeshes.length; ci++) {
      const entry = rig.clothMeshes[ci];
      if (!entry.sim.mesh.visible || (entry.parentCheck && !entry.parentCheck.visible)) continue;

      if (entry.space === 'spine') {
        entry.sim.update(baseCtx);
      } else if (entry.space === 'pelvis') {
        baseCtx.spineRotX = 0;
        baseCtx.spineRotY = 0;
        baseCtx.spineRotZ = 0;
        baseCtx.pelvisToSpineOffsetY = 0;
        entry.sim.update(baseCtx);
        baseCtx.spineRotX = rig.spinePivot.rotation.x;
        baseCtx.spineRotY = rig.spinePivot.rotation.y;
        baseCtx.spineRotZ = rig.spinePivot.rotation.z;
        baseCtx.pelvisToSpineOffsetY = 0.06;
      } else if (entry.space === 'leftArm') {
        baseCtx.parentRotX = rig.leftShoulderPivot.rotation.x;
        baseCtx.parentRotY = rig.leftShoulderPivot.rotation.y;
        baseCtx.parentRotZ = rig.leftShoulderPivot.rotation.z;
        baseCtx.parentElbowX = rig.leftElbowPivot.rotation.x;
        baseCtx.parentAngVelX = lAngVelX;
        baseCtx.parentAngVelZ = lAngVelZ;
        entry.sim.update(baseCtx);
        baseCtx.parentRotX = undefined;
        baseCtx.parentRotY = undefined;
        baseCtx.parentRotZ = undefined;
        baseCtx.parentElbowX = undefined;
        baseCtx.parentAngVelX = undefined;
        baseCtx.parentAngVelZ = undefined;
      } else {
        baseCtx.parentRotX = rig.rightShoulderPivot.rotation.x;
        baseCtx.parentRotY = rig.rightShoulderPivot.rotation.y;
        baseCtx.parentRotZ = rig.rightShoulderPivot.rotation.z;
        baseCtx.parentElbowX = rig.rightElbowPivot.rotation.x;
        baseCtx.parentAngVelX = rAngVelX;
        baseCtx.parentAngVelZ = rAngVelZ;
        entry.sim.update(baseCtx);
        baseCtx.parentRotX = undefined;
        baseCtx.parentRotY = undefined;
        baseCtx.parentRotZ = undefined;
        baseCtx.parentElbowX = undefined;
        baseCtx.parentAngVelX = undefined;
        baseCtx.parentAngVelZ = undefined;
      }
    }
    rig.updateHimoAnchors?.();

    for (let hi = 0; hi < rig.hairSpringNodes.length; hi++) {
      const node = rig.hairSpringNodes[hi];
      const regionId = node.pivot.name;
      const isFrontBang =
        regionId === 'bangsL' ||
        regionId === 'bangsR' ||
        regionId === 'frontL' ||
        regionId === 'frontR';
      const isCenterPlume = regionId === 'plumeC';
      const isLeftRegion = regionId.endsWith('L');
      const isRightRegion = regionId.endsWith('R');
      const isPonytail = node.isPonytail === true;
      const isBackRegion =
        regionId === 'backUpper' ||
        regionId === 'napeL' ||
        regionId === 'napeR' ||
        regionId === 'plumeL' ||
        regionId === 'plumeR' ||
        isCenterPlume;

      const chainLag = (node.chainOrder || 0) * 0.72;
      const chainAmp = 1 + (node.chainOrder || 0) * 0.34;

      // Multi-harmonic traveling silk breeze wave
      const breezeX =
        Math.sin(elapsed * 1.45 + node.phaseOffset - chainLag) * 0.056 +
        Math.sin(elapsed * 2.65 + node.phaseOffset * 1.35 - chainLag) * 0.028 +
        Math.cos(elapsed * 4.1 + node.phaseOffset * 1.8 - chainLag) * 0.012;
      const breezeZ =
        Math.cos(elapsed * 1.65 + node.phaseOffset - chainLag) * 0.054 +
        Math.cos(elapsed * 2.85 + node.phaseOffset * 1.2 - chainLag) * 0.025 +
        Math.sin(elapsed * 3.9 + node.phaseOffset * 0.9 - chainLag) * 0.011;
      const breezeY = Math.sin(elapsed * 1.35 + node.phaseOffset * 0.85 - chainLag) * 0.034;

      // Smooth velocity-coupled trailing drag, upward float on jump, and air-lift on fall
      const speedPitchFactor = isFrontBang ? -0.026 : isPonytail ? 0.145 : 0.064;
      const airFloat =
        Math.max(0, -verticalVel) * (isFrontBang ? -0.028 : isPonytail ? 0.11 : 0.065) -
        Math.max(0, verticalVel) * (isFrontBang ? 0.018 : isPonytail ? 0.08 : 0.055);
      const headNodDrag = isFrontBang ? headPitch * 0.14 : -headPitch * 0.18;

      let hairPitch =
        ((forwardSpeed * speedPitchFactor * dashWindBoost + airFloat) * node.windSensitivity +
          runBounce * (isFrontBang ? -0.58 : isPonytail ? 1.35 : 0.95) +
          slashWindPitch * (isFrontBang ? -0.45 : isPonytail ? 1.25 : 0.8) +
          headNodDrag +
          breezeX * node.windSensitivity) *
        chainAmp;

      // Compensate back hair & long plumes for head backward tilt (headPitch < 0) and spine lean so hair NEVER enters neck/torso
      if (isBackRegion) {
        const neckBackClearance = Math.max(0, -headPitch) * 0.96 + Math.max(0, spinePitch) * 0.25;
        hairPitch = Math.max(hairPitch, neckBackClearance);
      }

      const sideSign = isCenterPlume ? 0 : isLeftRegion ? -1 : isRightRegion ? 1 : 0;
      const flareFactor = isPonytail ? 0.22 : 0.85;
      const outwardFlare =
        sideSign *
        flareFactor *
        (forwardSpeed * 0.028 +
          Math.abs(totalAngularVel) * 0.036 +
          Math.abs(strideSway) * 0.88 +
          Math.abs(breezeZ) * 0.95) *
        node.windSensitivity;
      const hairRoll =
        (outwardFlare +
          (isCenterPlume ? breezeZ * 0.65 * node.windSensitivity : 0) +
          (-totalAngularVel * 0.042 + slashWindRoll * 0.55) * 0.55) *
        chainAmp;

      const hairYaw =
        (-totalAngularVel * 0.044 + strideSway * 0.48 + breezeY) *
        node.windSensitivity *
        chainAmp *
        (isFrontBang ? 0.4 : 0.85);

      stepSpringNode(node, hairPitch, hairRoll, dt, hairYaw);

      // Post-step anatomical head/neck/shoulder/torso anti-clipping enforcement
      let clamped = false;
      if (isBackRegion) {
        const minSafeBackX =
          (node.minX ?? 0.05) +
          Math.max(0, -headPitch) * 0.92 +
          Math.abs(headYaw) * 0.14 +
          Math.max(0, spinePitch) * 0.22;
        if (node.rotX < minSafeBackX) {
          node.rotX = minSafeBackX;
          node.velX = Math.max(0, node.velX);
          if (!node.useTipSkin) node.pivot.rotation.x = node.rotX;
          clamped = true;
        }
      } else if (isFrontBang) {
        if (node.rotX > 0.01) {
          node.rotX = 0.01;
          node.velX = Math.min(0, node.velX);
          if (!node.useTipSkin) node.pivot.rotation.x = node.rotX;
          clamped = true;
        }
      } else if (regionId.startsWith('temple') || regionId.startsWith('side')) {
        // Prevent side/temple locks from swinging inward into cheeks, neck, or collarbones when head tilts
        if (isLeftRegion) {
          const maxLeftZ = Math.min(node.maxZ ?? -0.005, -0.006 - Math.max(0, headRoll) * 0.85);
          if (node.rotZ > maxLeftZ) {
            node.rotZ = maxLeftZ;
            node.velZ = Math.min(0, node.velZ);
            if (!node.useTipSkin) node.pivot.rotation.z = node.rotZ;
            clamped = true;
          }
        } else if (isRightRegion) {
          const minRightZ = Math.max(node.minZ ?? 0.005, 0.006 - Math.min(0, headRoll) * 0.85);
          if (node.rotZ < minRightZ) {
            node.rotZ = minRightZ;
            node.velZ = Math.max(0, node.velZ);
            if (!node.useTipSkin) node.pivot.rotation.z = node.rotZ;
            clamped = true;
          }
        }
      }
      if (clamped && node.onStep) {
        node.onStep(node);
      }
    }

    for (let ai = 0; ai < rig.accessorySpringNodes.length; ai++) {
      const node = rig.accessorySpringNodes[ai];
      const name = node.pivot.name;
      const isFrontAcc = name === 'obi_knot' || name === 'obi_tip' || name === 'haori_himo';
      const chainLag = (node.chainOrder || 0) * 0.6;
      const chainAmp = node.chainOrder === 1 ? 1.28 : 1.0;

      const pendulumWaveX =
        Math.sin(elapsed * 2.2 + node.phaseOffset - chainLag) * 0.045 +
        Math.cos(elapsed * 3.4 + node.phaseOffset - chainLag) * 0.018;
      const pendulumWaveZ =
        Math.cos(elapsed * 2.0 + node.phaseOffset - chainLag) * 0.042 +
        Math.sin(elapsed * 3.0 + node.phaseOffset - chainLag) * 0.018;

      // Front accessories (Obi ribbons & Haori Himo) swing forward (-rotX) away from the body
      const dirSign = isFrontAcc ? -1 : 1;
      let accPitch =
        (dirSign * (forwardSpeed * 0.052 + Math.max(0, -verticalVel) * 0.046) * node.windSensitivity +
          runBounce * dirSign * 0.85 +
          slashWindPitch * dirSign * 0.65 +
          pendulumWaveX) *
        chainAmp;

      const sideSign = Math.sign(node.restRotZ) || 1;
      let accRoll =
        ((sideSign * forwardSpeed * 0.025 - totalAngularVel * 0.048) * node.windSensitivity +
          slashWindRoll * 0.6 +
          pendulumWaveZ) *
        chainAmp;

      const accYaw = (-totalAngularVel * 0.028 + pendulumWaveZ * 0.4) * chainAmp;

      // Sync Saya scabbard tilt with left-hand grip during drawing/sheathing OR Demon Slayer sprint hold
      if (name === 'saya_scabbard') {
        if (rig.sheathAnimMode !== 'none' && rig.sheathAnimTimer > 0) {
          const sp = 1 - rig.sheathAnimTimer / Math.max(0.1, rig.sheathAnimDuration);
          const holdArc = Math.sin(sp * Math.PI);
          accPitch += rig.sheathAnimMode === 'drawing' ? 0.14 * holdArc : 0.1 * holdArc;
          accRoll -= 0.08 * holdArc;
        } else if (isSprinting && isMoving && isGrounded && isKatanaEquipped && resolvedState !== 'roll') {
          // Left hand firmly steadies the scabbard at the hip during Demon Slayer sprint
          accPitch = accPitch * 0.24 + 0.09;
          accRoll *= 0.24;
        }
      }

      if (name === 'waist_lantern') {
        accPitch =
          (forwardSpeed * 0.042 + Math.max(0, -verticalVel) * 0.04) * node.windSensitivity +
          runBounce * 0.72 +
          pendulumWaveX * 1.15;
        accRoll =
          (forwardSpeed * 0.022 - totalAngularVel * 0.04 + Math.abs(strideSway) * 0.6) *
            node.windSensitivity +
          pendulumWaveZ * 1.25;
      } else if (name.startsWith('sageo_cord_')) {
        // Multi-link braided Sageo silk cord physics: gravity-aligned hang + flowing sprint trail + centrifugal turn whip + slash impulse
        const linkOrder = node.chainOrder || 1;
        const linkAmp = linkOrder === 1 ? 1.0 : linkOrder === 2 ? 1.38 : 1.72;
        const linkLag = linkOrder * 0.72;
        const silkBreezeX =
          Math.sin(elapsed * 3.1 + node.phaseOffset - linkLag) * (0.075 + forwardSpeed * 0.018) +
          Math.cos(elapsed * 5.6 + node.phaseOffset - linkLag) * (0.032 + forwardSpeed * 0.01);
        const silkBreezeZ =
          Math.cos(elapsed * 2.7 + node.phaseOffset - linkLag) * (0.068 + forwardSpeed * 0.015) +
          Math.sin(elapsed * 4.9 + node.phaseOffset - linkLag) * 0.028;

        // Compensate parent scabbard tilt on root link so cords hang naturally downward at rest
        const gravCompX = linkOrder === 1 ? -(rig.sayaPivot.rotation.x + 0.34) * 0.78 : 0;
        const gravCompZ = linkOrder === 1 ? -(rig.sayaPivot.rotation.z + 0.14) * 0.72 : 0;

        accPitch =
          gravCompX +
          ((forwardSpeed * 0.092 + Math.max(0, -verticalVel) * 0.075 - Math.max(0, verticalVel) * 0.035) *
            node.windSensitivity +
            runBounce * 1.35 +
            slashWindPitch * 1.25 +
            silkBreezeX) *
            linkAmp;

        accRoll =
          gravCompZ +
          ((-forwardSpeed * 0.032 - totalAngularVel * 0.115 + strideSway * 0.95) *
            node.windSensitivity +
            slashWindRoll * 1.15 +
            silkBreezeZ) *
            linkAmp;
      } else if (name.startsWith('pommel_cord_')) {
        // Drawn katana hilt pommel tassel physics: whips vividly during sword slashes, rolls & sprints
        const linkOrder = node.chainOrder || 1;
        const linkAmp = linkOrder === 1 ? 1.0 : 1.45;
        const linkLag = linkOrder * 0.65;
        const whipX =
          Math.sin(elapsed * 3.6 + node.phaseOffset - linkLag) * (0.085 + forwardSpeed * 0.02) +
          slashWindPitch * 2.15 +
          forwardSpeed * 0.085 * node.windSensitivity +
          Math.max(0, -verticalVel) * 0.08;
        const whipZ =
          Math.cos(elapsed * 3.2 + node.phaseOffset - linkLag) * (0.075 + forwardSpeed * 0.018) +
          slashWindRoll * 2.15 -
          totalAngularVel * 0.13 * node.windSensitivity;
        accPitch = whipX * linkAmp;
        accRoll = whipZ * linkAmp;
      }

      stepSpringNode(node, accPitch, accRoll, dt, accYaw);

      // Ensure front Obi ribbon rides outside the front-right skirt panel & right leg
      if (name === 'obi_knot') {
        const maxObiX = Math.min(-0.08, rightLegX - 0.16);
        if (node.rotX > maxObiX) {
          node.rotX = maxObiX;
          node.velX = Math.min(0, node.velX);
          node.pivot.rotation.x = node.rotX;
        }
      }
    }
  };

  // 2. Physical Exercise Animation (Clear 3-Beat Taishō Squat & Press)
  if (exerciseTimer > 0) {
    const rawP = 1 - exerciseTimer / 1.05;
    const squatWave = Math.sin(Math.min(1, rawP) * Math.PI);
    const phase = squatWave * squatWave * (1.25 - 0.25 * squatWave);
    rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, 0, 14, dt);
    rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.85 - phase * 0.36, 15, dt);
    rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0, 14, dt);
    rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, 0, 14, dt);
    rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.04 + phase * 0.34, 15, dt);
    rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0, 14, dt);
    rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0, 14, dt);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -phase * 0.14, 14, dt);

    rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -phase * 1.24, 15, dt);
    rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, -phase * 1.24, 15, dt);
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, -0.1, 14, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, 0.1, 14, dt);
    rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, phase * 1.82 + 0.12, 15, dt);
    rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, phase * 1.82 + 0.12, 15, dt);
    rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, -phase * 0.58 - 0.05, 15, dt);
    rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, -phase * 0.58 - 0.05, 15, dt);

    rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -phase * 1.48, 15, dt);
    rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -phase * 1.48, 15, dt);
    rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.16, 15, dt);
    rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.16, 15, dt);
    rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.28 - phase * 0.18, 15, dt);
    rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.28 - phase * 0.18, 15, dt);
    rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 15, dt);
    rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 15, dt);
    rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 15, dt);
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    bladeTrailMat.opacity = 0;
    rig.bladeTrailMesh.scale.set(1, 1, 1);
    rig.updateBladeRibbon(false, dt, trailVis.ribbonColorHex, false, trailVis.opacityScale);
    updatePhysicsChains();
    return;
  }

  // 3. Lower Body: Souls-like Dodge Roll, Grounded Combat Stances, Lock-On Strafe & Weighty Footwork
  const rollSpinP = resolvedState === 'roll' ? THREE.MathUtils.clamp(actionProgress, 0, 1) : 0;
  const isAttackCommitment =
    resolvedState === 'light_attack' ||
    resolvedState === 'heavy_attack' ||
    resolvedState === 'running_attack' ||
    resolvedState === 'jump_attack' ||
    resolvedState === 'guard_counter' ||
    resolvedState === 'riposte';

  // Helper to classify dodge roll into 4 distinct martial styles: Frontal, Rear, Lateral, Diagonal
  const rollDirLen = Math.hypot(rollLocalX, rollLocalZ) || 1;
  const rollNormX = rollLocalX / rollDirLen;
  const rollNormZ = rollLocalZ / rollDirLen;
  const rollAbsX = Math.abs(rollNormX);
  const rollAbsZ = Math.abs(rollNormZ);
  const rollStyle: 'front' | 'back' | 'lateral' | 'diagonal' =
    rollNormZ >= 0.82 && rollAbsX < 0.42
      ? 'front'
      : rollNormZ <= -0.82 && rollAbsX < 0.42
      ? 'back'
      : rollAbsX >= 0.82 && rollAbsZ < 0.42
      ? 'lateral'
      : 'diagonal';
  const rollSideSign = rollNormX >= 0 ? 1 : -1;

  if (resolvedState === 'dead') {
    // DRAMATIC 3-STAGE DEMON SLAYER COLLAPSE (Lower Body):
    // Stage 1 (0.00-0.30): Mortal stagger backward
    // Stage 2 (0.30-0.64): Drop heavily onto knees
    // Stage 3 (0.64-1.00): Topple sideways/forward to the earth and lie still
    const dp = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const smoothDead = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const staggerT = smoothDead(0.0, 0.3, dp);
    const kneelT = smoothDead(0.28, 0.64, dp);
    const fallT = smoothDead(0.62, 1.0, dp);

    rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, fallT * 0.14, 10, dt);
    rig.pelvisPivot.position.z = damp(
      rig.pelvisPivot.position.z,
      -staggerT * 0.12 + fallT * 0.24,
      10,
      dt
    );
    const targetPelvisY =
      THREE.MathUtils.lerp(0.84, 0.72, staggerT) * (1 - kneelT) +
      THREE.MathUtils.lerp(0.41, 0.16, fallT) * kneelT;
    rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, targetPelvisY, 10, dt);
    rig.pelvisPivot.rotation.x = damp(
      rig.pelvisPivot.rotation.x,
      -staggerT * 0.18 * (1 - kneelT) + kneelT * 0.24 + fallT * 1.18,
      9,
      dt
    );
    rig.pelvisPivot.rotation.y = damp(
      rig.pelvisPivot.rotation.y,
      -staggerT * 0.22 + fallT * 0.34,
      9,
      dt
    );
    rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, fallT * 0.42, 9, dt);

    rig.leftHipPivot.rotation.x = damp(
      rig.leftHipPivot.rotation.x,
      THREE.MathUtils.lerp(-0.24, -0.58, kneelT) * (1 - fallT) + 0.14 * fallT,
      10,
      dt
    );
    rig.rightHipPivot.rotation.x = damp(
      rig.rightHipPivot.rotation.x,
      THREE.MathUtils.lerp(0.26, -0.18, kneelT) * (1 - fallT) + 0.28 * fallT,
      10,
      dt
    );
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, -0.12 - fallT * 0.08, 10, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, 0.12 + fallT * 0.12, 10, dt);
    rig.leftKneePivot.rotation.x = damp(
      rig.leftKneePivot.rotation.x,
      THREE.MathUtils.lerp(0.42, 1.88, kneelT) * (1 - fallT * 0.55),
      10,
      dt
    );
    rig.rightKneePivot.rotation.x = damp(
      rig.rightKneePivot.rotation.x,
      THREE.MathUtils.lerp(0.36, 1.96, kneelT) * (1 - fallT * 0.7),
      10,
      dt
    );
    rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, 0.35 * kneelT + 0.22 * fallT, 10, dt);
    rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, 0.42 * kneelT + 0.28 * fallT, 10, dt);
  } else if (resolvedState === 'execute_finisher') {
    // LOW PREDATOR EXECUTION STANCE: Drop deep beside downed Oni -> Explosive horizontal sever -> Zanshin rise
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const crouchWeight =
      p < 0.25 ? p / 0.25 : p < 0.68 ? 1.0 : 1 - (p - 0.68) / 0.32;
    rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, 0, 14, dt);
    rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, 0.08 * crouchWeight, 14, dt);
    rig.pelvisPivot.position.y = damp(
      rig.pelvisPivot.position.y,
      THREE.MathUtils.lerp(0.84, 0.56, crouchWeight),
      15,
      dt
    );
    rig.pelvisPivot.rotation.y = damp(
      rig.pelvisPivot.rotation.y,
      p < 0.28 ? -0.34 : THREE.MathUtils.lerp(-0.34, 0.48, Math.min(1, (p - 0.28) / 0.32)),
      16,
      dt
    );
    rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, 0, 14, dt);
    rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.92 * crouchWeight, 15, dt);
    rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.52 * crouchWeight, 15, dt);
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, -0.1 * crouchWeight, 15, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, 0.1 * crouchWeight, 15, dt);
    rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.22 + 1.12 * crouchWeight, 15, dt);
    rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.22 + 0.62 * crouchWeight, 15, dt);
    rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, -0.22 * crouchWeight, 15, dt);
    rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, 0.35 * crouchWeight, 15, dt);
  } else if (resolvedState === 'spawning') {
    // DEMON SLAYER WIND-STEP DESCENT & HEROIC LANDING BRACE (Lower Body)
    const sp = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const smoothSp = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const fadeAlpha = smoothSp(0.0, 0.24, sp);
    rig.setBodyOpacity(THREE.MathUtils.lerp(0.12, 1.0, fadeAlpha));

    const dropT = smoothSp(0.0, 0.36, sp);
    const crouchFade = 1 - smoothSp(0.56, 1.0, sp);
    const aerialWeight = 1 - smoothSp(0.24, 0.40, sp);
    const braceWeight = smoothSp(0.26, 0.40, sp) * crouchFade;
    const dropArc = Math.pow(1 - dropT, 1.75);

    rig.pelvisPivot.position.x = 0;
    rig.pelvisPivot.position.z = 0.06 * braceWeight;
    rig.pelvisPivot.position.y =
      THREE.MathUtils.lerp(0.85, 0.50, crouchFade) + dropArc * 1.65;
    rig.pelvisPivot.rotation.x = 0.14 * aerialWeight + 0.18 * braceWeight;
    rig.pelvisPivot.rotation.y = -0.32 * braceWeight;
    rig.pelvisPivot.rotation.z = 0;

    rig.leftHipPivot.rotation.x =
      -0.78 * aerialWeight - 1.18 * braceWeight - 0.12 * (1 - crouchFade);
    rig.rightHipPivot.rotation.x =
      -0.32 * aerialWeight + 0.42 * braceWeight + 0.12 * (1 - crouchFade);
    rig.leftHipPivot.rotation.z = -0.1 * braceWeight - 0.04;
    rig.rightHipPivot.rotation.z = 0.1 * braceWeight + 0.04;

    rig.leftKneePivot.rotation.x =
      1.48 * aerialWeight + 1.56 * braceWeight + 0.24 * (1 - crouchFade);
    rig.rightKneePivot.rotation.x =
      1.22 * aerialWeight + 1.05 * braceWeight + 0.22 * (1 - crouchFade);

    rig.leftAnklePivot.rotation.x =
      0.24 * aerialWeight - 0.28 * braceWeight - 0.08 * (1 - crouchFade);
    rig.rightAnklePivot.rotation.x =
      0.18 * aerialWeight + 0.32 * braceWeight - 0.08 * (1 - crouchFade);
  } else if (resolvedState === 'roll') {
    if (isThunderTeleportRoll) {
      // THUNDER BREATHING TELEPORT ROLL ("Teleporte de Trovão"):
      // Silky-smooth fade-out into an electric silhouette while dashing (0.00 -> 0.34),
      // then smoothly materializing into a low Zenitsu-style iaijutsu thunder skid crouch!
      const smoothFade = (e0: number, e1: number, x: number) => {
        const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const vanishOut = smoothFade(0.0, 0.14, rollSpinP);
      const materializeIn = smoothFade(0.32, 0.58, rollSpinP);
      const bodyAlpha = THREE.MathUtils.lerp(1.0, 0.10, vanishOut) * (1 - materializeIn) + 1.0 * materializeIn;
      rig.pelvisPivot.visible = true;
      rig.setBodyOpacity(bodyAlpha);

      const arriveT = THREE.MathUtils.clamp((rollSpinP - 0.18) / 0.82, 0, 1);
      const skidEnv = Math.sin(Math.min(1, rollSpinP / 0.36) * Math.PI * 0.5) * Math.pow(Math.max(0, 1 - arriveT), 1.35);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);
      const dirLeanZ = THREE.MathUtils.clamp(rollLocalZ, -1, 1);

      rig.pelvisPivot.position.x = dirLeanX * 0.08 * skidEnv;
      rig.pelvisPivot.position.z = dirLeanZ * 0.12 * skidEnv;
      rig.pelvisPivot.rotation.x = (0.34 + Math.max(0, dirLeanZ) * 0.14) * skidEnv;
      rig.pelvisPivot.rotation.y = (-0.42 + dirLeanX * 0.28) * skidEnv;
      rig.pelvisPivot.rotation.z = -dirLeanX * 0.26 * skidEnv;

      // Deep explosive lightning-draw lunge crouch (wide braced knees, grounded soles)
      rig.leftHipPivot.rotation.x = THREE.MathUtils.lerp(-0.18, -1.24, skidEnv);
      rig.rightHipPivot.rotation.x = THREE.MathUtils.lerp(0.16, 0.42, skidEnv);
      rig.leftHipPivot.rotation.z = -0.08 - 0.14 * skidEnv;
      rig.rightHipPivot.rotation.z = 0.08 + 0.14 * skidEnv;
      rig.leftKneePivot.rotation.x = THREE.MathUtils.lerp(0.22, 1.52, skidEnv);
      rig.rightKneePivot.rotation.x = THREE.MathUtils.lerp(0.22, 1.18, skidEnv);
      rig.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.08, -0.28, skidEnv);
      rig.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.06, 0.34, skidEnv);
      rig.pelvisPivot.position.y = 0.84 - skidEnv * 0.34;
    } else if (isWaterDashRoll) {
      // WATER BREATHING TRANSPARENT FLUID DASH ("Dash da Água"):
      // Sleek forward-gliding anime dash (NO somersault!) where the slayer's body dissolves
      // into translucent flowing water (opacity ~0.18) while surging forward and solidifies on brake!
      const smoothWater = (e0: number, e1: number, x: number) => {
        const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const dissolveOut = smoothWater(0.0, 0.14, rollSpinP);
      const reformIn = smoothWater(0.64, 0.94, rollSpinP);
      const waterAlpha =
        THREE.MathUtils.lerp(1.0, 0.18, dissolveOut) * (1 - reformIn) + 1.0 * reformIn;
      rig.pelvisPivot.visible = true;
      rig.setBodyOpacity(waterAlpha);

      const glideEnv =
        Math.sin(Math.min(1, rollSpinP / 0.28) * Math.PI * 0.5) *
        Math.pow(Math.max(0, 1 - THREE.MathUtils.clamp((rollSpinP - 0.25) / 0.75, 0, 1)), 1.15);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);
      const dirLeanZ = THREE.MathUtils.clamp(rollLocalZ, -1, 1);

      rig.pelvisPivot.position.x = dirLeanX * 0.08 * glideEnv;
      rig.pelvisPivot.position.z = dirLeanZ * 0.14 * glideEnv;
      rig.pelvisPivot.rotation.x = (0.3 + Math.max(0, dirLeanZ) * 0.14) * glideEnv;
      rig.pelvisPivot.rotation.y = (-0.28 + dirLeanX * 0.32) * glideEnv;
      rig.pelvisPivot.rotation.z = -dirLeanX * 0.24 * glideEnv;

      // Fluid gliding dash stride (front knee bent smoothly, trailing leg swept gracefully back)
      rig.leftHipPivot.rotation.x = THREE.MathUtils.lerp(-0.16, -0.96, glideEnv);
      rig.rightHipPivot.rotation.x = THREE.MathUtils.lerp(0.14, 0.58, glideEnv);
      rig.leftHipPivot.rotation.z = -0.06 - 0.1 * glideEnv;
      rig.rightHipPivot.rotation.z = 0.06 + 0.1 * glideEnv;
      rig.leftKneePivot.rotation.x = THREE.MathUtils.lerp(0.22, 1.18, glideEnv);
      rig.rightKneePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.82, glideEnv);
      rig.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.06, -0.22, glideEnv);
      rig.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.04, 0.36, glideEnv);
      rig.pelvisPivot.position.y = 0.84 - glideEnv * 0.24;
    } else if (isFlameDashRoll) {
      // FLAME BREATHING BLAZING ANIME DASH ("Dash das Chamas"):
      // Fierce low-stance incandescent forward dash (NO somersault!) like Rengoku's explosive surge!
      const surgeEnv =
        Math.sin(Math.min(1, rollSpinP / 0.25) * Math.PI * 0.5) *
        Math.pow(Math.max(0, 1 - THREE.MathUtils.clamp((rollSpinP - 0.22) / 0.78, 0, 1)), 1.2);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);
      const dirLeanZ = THREE.MathUtils.clamp(rollLocalZ, -1, 1);

      rig.pelvisPivot.position.x = dirLeanX * 0.09 * surgeEnv;
      rig.pelvisPivot.position.z = dirLeanZ * 0.15 * surgeEnv;
      rig.pelvisPivot.rotation.x = (0.36 + Math.max(0, dirLeanZ) * 0.16) * surgeEnv;
      rig.pelvisPivot.rotation.y = (-0.38 + dirLeanX * 0.26) * surgeEnv;
      rig.pelvisPivot.rotation.z = -dirLeanX * 0.28 * surgeEnv;

      // Explosive sprinter dash lunge (deep front knee drive, strong rear push-off)
      rig.leftHipPivot.rotation.x = THREE.MathUtils.lerp(-0.18, -1.16, surgeEnv);
      rig.rightHipPivot.rotation.x = THREE.MathUtils.lerp(0.16, 0.56, surgeEnv);
      rig.leftHipPivot.rotation.z = -0.08 - 0.14 * surgeEnv;
      rig.rightHipPivot.rotation.z = 0.08 + 0.14 * surgeEnv;
      rig.leftKneePivot.rotation.x = THREE.MathUtils.lerp(0.22, 1.42, surgeEnv);
      rig.rightKneePivot.rotation.x = THREE.MathUtils.lerp(0.22, 1.04, surgeEnv);
      rig.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.08, -0.26, surgeEnv);
      rig.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.06, 0.38, surgeEnv);
      rig.pelvisPivot.position.y = 0.84 - surgeEnv * 0.3;
    } else {
      // DEMON SLAYER x DARK SOULS 4-STYLE DIRECTIONAL UKEMI DODGE ROLL:
      // 1. FRONTAL (Mae-Ukemi): Classic left-shoulder forward somersault -> low shinobi one-knee skid
      // 2. TRASEIRO (Ushiro-Ukemi): Low hip-drop backward somersault -> two-foot defensive brake facing threat
      // 3. LATERAL (Yoko-Ukemi L/R): True 360° sideways barrel/shoulder roll around local Z -> wide lateral lunge
      // 4. DIAGONAL (Naname-Ukemi 4 quadrants): Oblique 45° corkscrew shoulder dive -> scissoring shinobi slide-step
      const smoothRoll = (e0: number, e1: number, x: number) => {
        const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
      };

      const diveLaunch =
        smoothRoll(0.0, 0.11, rollSpinP) * (1 - smoothRoll(0.11, 0.26, rollSpinP));
      const tuckBell =
        smoothRoll(0.06, 0.22, rollSpinP) * (1 - smoothRoll(0.54, 0.76, rollSpinP));
      const catchSkid =
        smoothRoll(0.58, 0.76, rollSpinP) * (1 - smoothRoll(0.78, 1.0, rollSpinP));
      const crouchDepth =
        smoothRoll(0.0, 0.14, rollSpinP) * (1 - smoothRoll(0.76, 1.0, rollSpinP));

      const spinT = THREE.MathUtils.clamp((rollSpinP - 0.09) / 0.57, 0, 1);
      const spinEase = Math.pow(smoothRoll(0, 1, spinT), 0.9) * 0.8 + spinT * 0.2;
      const fullSpinAngle = spinT >= 0.999 ? 0 : spinEase * Math.PI * 2;
      const spinSin = Math.sin(fullSpinAngle);
      const spinCos = Math.cos(fullSpinAngle);
      const invertedLift = (1 - spinCos) * 0.5;
      const bankArc = Math.sin(spinT * Math.PI);

      if (rollStyle === 'back') {
      // 2. TRASEIRO (Ushiro-Ukemi): Backward Handspring/Tuck Roll facing enemy
      const yawEnv = smoothRoll(0.0, 0.16, rollSpinP) * (1 - smoothRoll(0.62, 0.94, rollSpinP));
      rig.pelvisPivot.position.x = 0;
      rig.pelvisPivot.position.z = spinSin * 0.13 * tuckBell;
      rig.pelvisPivot.rotation.x = -fullSpinAngle;
      rig.pelvisPivot.rotation.y = -0.22 * yawEnv - 0.18 * smoothRoll(0.7, 1.0, rollSpinP);
      rig.pelvisPivot.rotation.z = -0.18 * bankArc;

      // Rapid squat drop -> knees tucked tight over chest -> crisp two-foot samurai stop
      rig.leftHipPivot.rotation.x =
        THREE.MathUtils.lerp(-0.22, -1.78, tuckBell) - diveLaunch * 0.55 - catchSkid * 0.44;
      rig.rightHipPivot.rotation.x =
        THREE.MathUtils.lerp(0.24, -1.68, tuckBell) - diveLaunch * 0.52 + catchSkid * 0.36;
      rig.leftHipPivot.rotation.z = -0.09;
      rig.rightHipPivot.rotation.z = 0.09;
      rig.leftKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.42, 2.28, tuckBell) + diveLaunch * 0.85 + catchSkid * 0.72;
      rig.rightKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.42, 2.22, tuckBell) + diveLaunch * 0.82 + catchSkid * 0.64;
      rig.leftAnklePivot.rotation.x =
        THREE.MathUtils.lerp(-0.14, 0.56, tuckBell) - catchSkid * 0.24;
      rig.rightAnklePivot.rotation.x =
        THREE.MathUtils.lerp(-0.14, 0.52, tuckBell) - catchSkid * 0.22;

      const baseRollY = 0.84 - crouchDepth * 0.34;
      rig.pelvisPivot.position.y = baseRollY + invertedLift * 0.32 + bankArc * 0.05;
    } else if (rollStyle === 'lateral') {
      // 3. LATERAL (Yoko-Ukemi Left / Right): True 360° Sideways Barrel/Shoulder Roll around local Z!
      const sideSign = rollSideSign; // +1 right, -1 left
      const lateralSpinZ = spinT >= 0.999 ? 0 : -sideSign * fullSpinAngle;
      const yawEnv = smoothRoll(0.0, 0.18, rollSpinP) * (1 - smoothRoll(0.64, 0.95, rollSpinP));

      rig.pelvisPivot.position.x = sideSign * spinSin * 0.11 * tuckBell;
      rig.pelvisPivot.position.z = 0;
      rig.pelvisPivot.rotation.x = 0.28 * tuckBell + catchSkid * 0.16;
      rig.pelvisPivot.rotation.y = sideSign * 0.24 * yawEnv - 0.16 * smoothRoll(0.72, 1.0, rollSpinP);
      rig.pelvisPivot.rotation.z = lateralSpinZ;

      // Explosive opposite-leg push-off -> compact tucked side-barrel -> wide low lateral lunge facing target
      const leadHipZ = sideSign > 0 ? 0.34 : -0.34;
      rig.leftHipPivot.rotation.x =
        THREE.MathUtils.lerp(-0.24, -1.56, tuckBell) - diveLaunch * (sideSign > 0 ? 0.15 : 0.45) - catchSkid * 0.48;
      rig.rightHipPivot.rotation.x =
        THREE.MathUtils.lerp(-0.24, -1.56, tuckBell) - diveLaunch * (sideSign > 0 ? 0.45 : 0.15) - catchSkid * 0.48;
      rig.leftHipPivot.rotation.z =
        -0.1 - diveLaunch * (sideSign > 0 ? 0.36 : 0.08) - catchSkid * 0.24 + leadHipZ * 0.1 * tuckBell;
      rig.rightHipPivot.rotation.z =
        0.1 + diveLaunch * (sideSign > 0 ? 0.08 : 0.36) + catchSkid * 0.24 + leadHipZ * 0.1 * tuckBell;
      rig.leftKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.4, 2.18, tuckBell) + diveLaunch * (sideSign > 0 ? 0.3 : 0.85) + catchSkid * 0.82;
      rig.rightKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.4, 2.18, tuckBell) + diveLaunch * (sideSign > 0 ? 0.85 : 0.3) + catchSkid * 0.82;
      rig.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.14, 0.48, tuckBell) - catchSkid * 0.22;
      rig.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.14, 0.48, tuckBell) - catchSkid * 0.22;

      const baseRollY = 0.82 - crouchDepth * 0.3;
      rig.pelvisPivot.position.y = baseRollY + invertedLift * 0.29 + bankArc * 0.06;
    } else if (rollStyle === 'diagonal') {
      // 4. DIAGONAL (Naname-Ukemi — Front-Left / Front-Right / Back-Left / Back-Right):
      // Sleek 45° Oblique Corkscrew Shoulder Dive with Scissoring Shinobi Slide-Step Recovery!
      const isBackDiag = rollNormZ < 0;
      const sideSign = rollSideSign;
      const diagYaw = isBackDiag
        ? Math.atan2(-rollNormX, -rollNormZ) * 0.82
        : Math.atan2(rollNormX, rollNormZ) * 0.88;
      const yawEnv = smoothRoll(0.0, 0.15, rollSpinP) * (1 - smoothRoll(0.64, 0.96, rollSpinP));
      const recoveryYaw = -0.24 * smoothRoll(0.72, 1.0, rollSpinP);
      const pitchSign = isBackDiag ? -1 : 1;

      rig.pelvisPivot.position.x = sideSign * bankArc * 0.08;
      rig.pelvisPivot.position.z = -pitchSign * spinSin * 0.13 * tuckBell;
      rig.pelvisPivot.rotation.x = pitchSign * fullSpinAngle;
      rig.pelvisPivot.rotation.y = diagYaw * yawEnv + recoveryYaw;
      // Distinct 38° oblique corkscrew bank separating Diagonal cleanly from straight Front/Back rolls
      rig.pelvisPivot.rotation.z = sideSign * (isBackDiag ? -0.64 : 0.64) * bankArc;

      // Asymmetric scissoring shinobi tuck & diagonal knee-slide catch
      const leadIsLeft = sideSign < 0;
      rig.leftHipPivot.rotation.x =
        THREE.MathUtils.lerp(-0.28, leadIsLeft ? -1.82 : -1.32, tuckBell) -
        diveLaunch * (leadIsLeft ? 0.68 : -0.38) -
        catchSkid * (leadIsLeft ? 0.84 : -0.32);
      rig.rightHipPivot.rotation.x =
        THREE.MathUtils.lerp(0.24, leadIsLeft ? -1.32 : -1.82, tuckBell) -
        diveLaunch * (leadIsLeft ? -0.38 : 0.68) -
        catchSkid * (leadIsLeft ? -0.32 : 0.84);
      rig.leftHipPivot.rotation.z = -0.11 - catchSkid * 0.1;
      rig.rightHipPivot.rotation.z = 0.11 + catchSkid * 0.1;
      rig.leftKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.4, leadIsLeft ? 2.3 : 1.88, tuckBell) +
        diveLaunch * (leadIsLeft ? 0.84 : 0.24) +
        catchSkid * (leadIsLeft ? 1.12 : 0.56);
      rig.rightKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.36, leadIsLeft ? 1.88 : 2.3, tuckBell) +
        diveLaunch * (leadIsLeft ? 0.24 : 0.84) +
        catchSkid * (leadIsLeft ? 0.56 : 1.12);
      rig.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.14, 0.52, tuckBell) - catchSkid * 0.26;
      rig.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.14, 0.52, tuckBell) - catchSkid * 0.26;

      const baseRollY = 0.83 - crouchDepth * 0.34;
      rig.pelvisPivot.position.y = baseRollY + invertedLift * 0.32 + bankArc * 0.06;
    } else {
      // 1. FRONTAL (Mae-Ukemi): Classic Forward Left-Shoulder Dive -> Tight Wheel -> Low One-Knee Shinobi Skid
      const yawEnv = smoothRoll(0.0, 0.16, rollSpinP) * (1 - smoothRoll(0.62, 0.94, rollSpinP));
      const recoveryYaw = -0.22 * smoothRoll(0.7, 1.0, rollSpinP);

      rig.pelvisPivot.position.x = 0;
      rig.pelvisPivot.position.z = -spinSin * 0.13 * tuckBell;
      rig.pelvisPivot.rotation.x = fullSpinAngle;
      rig.pelvisPivot.rotation.y = -0.26 * yawEnv + recoveryYaw;
      rig.pelvisPivot.rotation.z = 0.24 * bankArc;

      rig.leftHipPivot.rotation.x =
        THREE.MathUtils.lerp(-0.26, -1.72, tuckBell) - diveLaunch * 0.58 - catchSkid * 0.72;
      rig.rightHipPivot.rotation.x =
        THREE.MathUtils.lerp(0.24, -1.5, tuckBell) + diveLaunch * 0.52 + catchSkid * 0.38;
      rig.leftHipPivot.rotation.z = -0.07 - catchSkid * 0.04;
      rig.rightHipPivot.rotation.z = 0.07 + catchSkid * 0.04;
      rig.leftKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.38, 2.26, tuckBell) + diveLaunch * 0.76 + catchSkid * 1.06;
      rig.rightKneePivot.rotation.x =
        THREE.MathUtils.lerp(0.34, 2.08, tuckBell) + diveLaunch * 0.18 + catchSkid * 0.54;
      rig.leftAnklePivot.rotation.x =
        THREE.MathUtils.lerp(-0.14, 0.54, tuckBell) - catchSkid * 0.28;
      rig.rightAnklePivot.rotation.x =
        THREE.MathUtils.lerp(-0.12, 0.48, tuckBell) - catchSkid * 0.18;

      const baseRollY = 0.84 - crouchDepth * 0.33;
      rig.pelvisPivot.position.y = baseRollY + invertedLift * 0.31 + bankArc * 0.05;
    }
    }
  } else if (!isGrounded) {
    const airRatio = THREE.MathUtils.clamp(verticalVel / 5.4, -1, 1);
    const leadHip = THREE.MathUtils.lerp(-0.4, -1.04, Math.max(0, airRatio));
    const leadKnee = THREE.MathUtils.lerp(0.6, 1.38, Math.max(0, airRatio));
    const trailHip = THREE.MathUtils.lerp(-0.18, 0.32, Math.max(0, airRatio));
    const trailKnee = THREE.MathUtils.lerp(0.68, 0.32, Math.max(0, airRatio));

    rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, 0, k, dt);
    rig.pelvisPivot.position.y = damp(
      rig.pelvisPivot.position.y,
      0.89 + Math.max(0, airRatio) * 0.035,
      k,
      dt
    );
    rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0.08, k, dt);
    rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, 0, k, dt);
    rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, leadHip, 11.5, dt);
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, 0, 12, dt);
    rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, leadKnee, 11.5, dt);
    rig.leftAnklePivot.rotation.x = damp(
      rig.leftAnklePivot.rotation.x,
      airRatio > 0 ? 0.32 : -0.16,
      11.5,
      dt
    );
    rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, trailHip, 11.5, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, 0, 12, dt);
    rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, trailKnee, 11.5, dt);
    rig.rightAnklePivot.rotation.x = damp(
      rig.rightAnklePivot.rotation.x,
      airRatio > 0 ? 0.38 : -0.2,
      11.5,
      dt
    );
  } else if (isAttackCommitment) {
    // Grounded Demon Slayer Kenjutsu Footwork:
    // Contained Wind-up Coil -> Explosive Forward Step-Lunge & Hip-Whip -> Poised Zanshin Stance
    const ap = THREE.MathUtils.clamp(
      actionProgress || 1 - swingTimer / Math.max(0.2, swingDuration),
      0,
      1
    );
    const isHeavyAtk = resolvedState === 'heavy_attack';
    const isLightAtk = resolvedState === 'light_attack';
    const isHeavyOrRiposte =
      isHeavyAtk || resolvedState === 'riposte' || resolvedState === 'guard_counter';
    const stepModLeg = ((comboStep - 1) % 4) + 1;

    if (isLightAtk) {
      // Distinct swordsman footwork, stance depth, and hip pivot for each of the 4 combo steps!
      const smoothCurve = (a: number, b: number, x: number) =>
        THREE.MathUtils.smoothstep(x, a, b);
      let targetPelvisY = 0.74;
      let targetPelvisYaw = 0;
      let targetPelvisRoll = 0;
      let targetLeftHipX = 0.24;
      let targetRightHipX = -0.36;
      let targetLeftKneeX = 0.44;
      let targetRightKneeX = 0.56;
      let stanceSpread = 0.11;

      if (stepModLeg === 1) {
        // 1. KESA-GIRI: Tight upright gather -> explosive right-foot lunge & right-to-left hip snap
        if (ap < 0.23) {
          const u = smoothCurve(0, 0.23, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.76, 0.725, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.08, 0.34, u);
          targetPelvisRoll = 0.05 * u;
          targetLeftHipX = THREE.MathUtils.lerp(0.18, 0.26, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.24, -0.32, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.36, 0.52, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.42, 0.56, u);
        } else if (ap < 0.55) {
          const u = Math.pow((ap - 0.23) / 0.32, 0.48);
          targetPelvisY = THREE.MathUtils.lerp(0.725, 0.665, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.34, -0.44, u);
          targetPelvisRoll = THREE.MathUtils.lerp(0.05, -0.07, u);
          targetLeftHipX = THREE.MathUtils.lerp(0.26, 0.42, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.32, -0.62, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.52, 0.54, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.56, 0.82, u);
          stanceSpread = 0.13;
        } else {
          const u = smoothCurve(0.66, 1.0, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.665, 0.75, u);
          targetPelvisYaw = THREE.MathUtils.lerp(-0.44, -0.18, u);
          targetPelvisRoll = THREE.MathUtils.lerp(-0.07, 0, u);
          targetLeftHipX = THREE.MathUtils.lerp(0.42, 0.22, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.62, -0.34, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.54, 0.42, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.82, 0.52, u);
        }
      } else if (stepModLeg === 2) {
        // 2. GYAKU-KESA: Deep low left coil -> explosive left-foot cross-step & rising left-to-right hip unwind
        if (ap < 0.21) {
          const u = smoothCurve(0, 0.21, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.69, 0.66, u);
          targetPelvisYaw = THREE.MathUtils.lerp(-0.3, -0.5, u);
          targetPelvisRoll = THREE.MathUtils.lerp(-0.04, -0.08, u);
          targetLeftHipX = THREE.MathUtils.lerp(0.2, -0.36, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.35, 0.28, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.54, 0.76, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.58, 0.64, u);
          stanceSpread = 0.13;
        } else if (ap < 0.53) {
          const u = Math.pow((ap - 0.21) / 0.32, 0.46);
          targetPelvisY = THREE.MathUtils.lerp(0.66, 0.755, u);
          targetPelvisYaw = THREE.MathUtils.lerp(-0.5, 0.48, u);
          targetPelvisRoll = THREE.MathUtils.lerp(-0.08, 0.08, u);
          targetLeftHipX = THREE.MathUtils.lerp(-0.36, -0.58, u);
          targetRightHipX = THREE.MathUtils.lerp(0.28, 0.42, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.76, 0.68, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.64, 0.46, u);
          stanceSpread = 0.14;
        } else {
          const u = smoothCurve(0.64, 1.0, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.755, 0.75, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.48, 0.18, u);
          targetPelvisRoll = THREE.MathUtils.lerp(0.08, 0, u);
          targetLeftHipX = THREE.MathUtils.lerp(-0.58, -0.24, u);
          targetRightHipX = THREE.MathUtils.lerp(0.42, 0.22, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.68, 0.46, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.46, 0.44, u);
        }
      } else if (stepModLeg === 3) {
        // 3. SUIHEI-GIRI: Razor-low wide coil -> violent 115° hip-pivot horizontal sweep!
        if (ap < 0.21) {
          const u = smoothCurve(0, 0.21, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.72, 0.65, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.28, 0.56, u);
          targetPelvisRoll = 0.07 * u;
          targetLeftHipX = THREE.MathUtils.lerp(0.22, 0.34, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.32, -0.42, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.52, 0.74, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.58, 0.78, u);
          stanceSpread = 0.16;
        } else if (ap < 0.52) {
          const u = Math.pow((ap - 0.21) / 0.31, 0.44);
          targetPelvisY = THREE.MathUtils.lerp(0.65, 0.675, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.56, -0.62, u);
          targetPelvisRoll = THREE.MathUtils.lerp(0.07, -0.09, u);
          targetLeftHipX = THREE.MathUtils.lerp(0.34, 0.46, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.42, -0.64, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.74, 0.62, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.78, 0.84, u);
          stanceSpread = 0.16;
        } else {
          const u = smoothCurve(0.64, 1.0, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.675, 0.75, u);
          targetPelvisYaw = THREE.MathUtils.lerp(-0.62, -0.2, u);
          targetPelvisRoll = THREE.MathUtils.lerp(-0.09, 0, u);
          targetLeftHipX = THREE.MathUtils.lerp(0.46, 0.24, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.64, -0.34, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.62, 0.44, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.84, 0.52, u);
        }
      } else {
        // 4. TENCHI-KESA FINISHER: Gathered coil & upward spring -> massive forward step-lunge & deep dramatic finish!
        if (ap < 0.3) {
          const u = smoothCurve(0, 0.3, ap);
          const springDip = Math.sin(u * Math.PI);
          targetPelvisY = THREE.MathUtils.lerp(0.72, 0.785, u) - springDip * 0.045;
          targetPelvisYaw = THREE.MathUtils.lerp(-0.26, -0.38, u);
          targetPelvisRoll = -0.06 * u;
          targetLeftHipX = THREE.MathUtils.lerp(0.18, -0.22, u);
          targetRightHipX = THREE.MathUtils.lerp(-0.24, 0.28, u);
          targetLeftKneeX = 0.48 + springDip * 0.18;
          targetRightKneeX = 0.46 + springDip * 0.18;
          stanceSpread = 0.13;
        } else if (ap < 0.6) {
          const u = Math.pow((ap - 0.3) / 0.3, 0.46);
          targetPelvisY = THREE.MathUtils.lerp(0.785, 0.615, u);
          targetPelvisYaw = THREE.MathUtils.lerp(-0.38, 0.52, u);
          targetPelvisRoll = THREE.MathUtils.lerp(-0.06, 0.1, u);
          targetLeftHipX = THREE.MathUtils.lerp(-0.22, -0.72, u);
          targetRightHipX = THREE.MathUtils.lerp(0.28, 0.48, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.5, 0.96, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.48, 0.62, u);
          stanceSpread = 0.17;
        } else {
          const u = smoothCurve(0.74, 1.0, ap);
          targetPelvisY = THREE.MathUtils.lerp(0.615, 0.75, u);
          targetPelvisYaw = THREE.MathUtils.lerp(0.52, 0.14, u);
          targetPelvisRoll = THREE.MathUtils.lerp(0.1, 0, u);
          targetLeftHipX = THREE.MathUtils.lerp(-0.72, -0.26, u);
          targetRightHipX = THREE.MathUtils.lerp(0.48, 0.24, u);
          targetLeftKneeX = THREE.MathUtils.lerp(0.96, 0.46, u);
          targetRightKneeX = THREE.MathUtils.lerp(0.62, 0.46, u);
          stanceSpread = THREE.MathUtils.lerp(0.17, 0.1, u);
        }
      }

      rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, 0, 18, dt);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, targetPelvisY, 24, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, targetPelvisYaw, 26, dt);
      rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, targetPelvisRoll, 22, dt);
      rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, -stanceSpread, 20, dt);
      rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, stanceSpread, 20, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, targetLeftHipX, 24, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, targetRightHipX, 24, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, targetLeftKneeX, 24, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, targetRightKneeX, 24, dt);
      rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, -0.22, 20, dt);
      rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, -0.24, 20, dt);
    } else {
      const lungeCurve = Math.sin(Math.min(1, ap * 1.15) * Math.PI);
      const windupBack = isHeavyAtk && ap < 0.40 ? Math.sin((ap / 0.40) * Math.PI * 0.5) : 0;
      const cleaveSnap = isHeavyAtk && ap >= 0.40 ? Math.min(1, (ap - 0.40) / 0.25) : 0;
      const heavySnapEase = cleaveSnap > 0 ? Math.pow(cleaveSnap, 0.46) : 0;
      const targetPelvisYaw =
        isHeavyAtk
          ? ap < 0.40
            ? THREE.MathUtils.lerp(0.18, 0.56, ap / 0.40)
            : ap < 0.66
            ? THREE.MathUtils.lerp(0.56, -0.78, heavySnapEase)
            : THREE.MathUtils.lerp(-0.78, -0.18, (ap - 0.66) / 0.34)
          : -0.38 * lungeCurve;
      const crouchDrop =
        isHeavyAtk
          ? ap < 0.40
            ? 0.045 * windupBack
            : 0.175 * Math.sin(Math.min(1, (ap - 0.36) / 0.56) * Math.PI)
          : 0;

      rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, 0, 16, dt);
      rig.pelvisPivot.position.y = damp(
        rig.pelvisPivot.position.y,
        0.76 -
          lungeCurve * (isHeavyAtk ? 0.08 : isHeavyOrRiposte ? 0.13 : 0.065) -
          crouchDrop,
        isHeavyAtk ? 22 : 16,
        dt
      );
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, targetPelvisYaw, isHeavyAtk ? 26 : 18, dt);
      rig.pelvisPivot.rotation.z = damp(
        rig.pelvisPivot.rotation.z,
        isHeavyAtk ? (ap < 0.40 ? 0.09 * windupBack : -0.11 * Math.sin(heavySnapEase * Math.PI * 0.5)) : 0,
        18,
        dt
      );
      rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, isHeavyAtk ? -0.16 : -0.09, 16, dt);
      rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, isHeavyAtk ? 0.16 : 0.09, 16, dt);
      rig.leftHipPivot.rotation.x = damp(
        rig.leftHipPivot.rotation.x,
        0.28 + lungeCurve * (isHeavyAtk ? 0.44 : isHeavyOrRiposte ? 0.30 : 0.16),
        18,
        dt
      );
      rig.rightHipPivot.rotation.x = damp(
        rig.rightHipPivot.rotation.x,
        -0.42 - lungeCurve * (isHeavyAtk ? 0.56 : isHeavyOrRiposte ? 0.38 : 0.2),
        18,
        dt
      );
      rig.leftKneePivot.rotation.x = damp(
        rig.leftKneePivot.rotation.x,
        0.44 + crouchDrop * (isHeavyAtk ? 3.1 : 2.2),
        18,
        dt
      );
      rig.rightKneePivot.rotation.x = damp(
        rig.rightKneePivot.rotation.x,
        0.62 + lungeCurve * (isHeavyAtk ? 0.58 : isHeavyOrRiposte ? 0.44 : 0.24) + crouchDrop * 2.1,
        18,
        dt
      );
      rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, isHeavyAtk ? -0.28 : -0.18, 16, dt);
      rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, isHeavyAtk ? -0.32 : -0.22, 16, dt);
    }
  } else if (resolvedState === 'guard_break' || resolvedState === 'hit_stagger') {
    const sp = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const isHit = resolvedState === 'hit_stagger';
    const impactSpike = isHit
      ? sp < 0.25
        ? Math.sin((sp / 0.25) * (Math.PI * 0.5))
        : Math.cos(((sp - 0.25) / 0.75) * (Math.PI * 0.5))
      : Math.sin(sp * Math.PI);
    rig.pelvisPivot.position.x = Math.sin(elapsed * 32) * (isHit ? 0.032 : 0.025) * impactSpike;
    rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, -0.08 * impactSpike, 22, dt);
    rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.73 - impactSpike * 0.11, 20, dt);
    rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, -0.26 * impactSpike, 20, dt);
    rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, 0.08 * impactSpike, 20, dt);
    rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.34 - impactSpike * 0.26, 20, dt);
    rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.34 + impactSpike * 0.22, 20, dt);
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, -0.1, 18, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, 0.1, 18, dt);
    rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.62 + impactSpike * 0.38, 20, dt);
    rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.56 + impactSpike * 0.34, 20, dt);
    rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, -0.2, 18, dt);
    rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, -0.2, 18, dt);
  } else if (isMoving) {
    // =========================================================================
    // SYNCHRONIZED BIOMECHANICAL LOWER-BODY LOCOMOTION ENGINE
    // - WALK: Brand-new Analytic 2-Bone Foot-IK Engine (0.00m foot slip, 180° leg sync,
    //         5 unmistakable directional silhouettes: Forward, Front-Diag, Lateral, Back-Diag, Rear)
    // - SPRINT: Phase-locked Demon Slayer Sprint & Lateral Yoko-Hashiri
    // =========================================================================
    const cycle = rig.gaitPhase;
    const strideL = Math.sin(cycle);
    const strideR = -strideL;
    const kLeg = 28;

    if (!isSprinting) {
      // Phase-aligned with Sprint & Arms: uL = 0 at cycle = π/2 (sin = +1), uR = (uL + 0.5) % 1
      const uRaw = cycle / (Math.PI * 2) - 0.25;
      const uL = uRaw - Math.floor(uRaw);
      const uR = uL >= 0.5 ? uL - 0.5 : uL + 0.5;
      const inSwordWalk = hasBladeInHand;

      // Per-direction silhouette tuning:
      // 1) Forward (Ayumi-Ashi): upright Demon Slayer stride
      // 2) Front-Diagonal (Mae-Naname): hips open +32° into 45° advance
      // 3) Pure Lateral (Yoko-Aruki): lowered martial flanking stance with staggered parallel Z tracks (zero leg crossing!)
      // 4) Back-Diagonal (Ushiro-Naname): hips open -33° away for oblique tactical retreat
      // 5) Rear (Ushiro-Aruki): lowered defensive backpedal with toe-first backward reach
      const basePelvisY = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(inSwordWalk ? 0.8 : 0.818, 0.792, backWalkW),
        0.79,
        Math.max(pureLateralWalkW, backDiagWalkW * 0.85)
      );

      // Natural inverted-pendulum pelvis rise at mid-stance of whichever foot is supporting weight
      const stanceRiseL = uL < WALK_STANCE_RATIO ? Math.sin((uL / WALK_STANCE_RATIO) * Math.PI) : 0;
      const stanceRiseR = uR < WALK_STANCE_RATIO ? Math.sin((uR / WALK_STANCE_RATIO) * Math.PI) : 0;
      const pelvisLift =
        Math.max(stanceRiseL, stanceRiseR) *
        THREE.MathUtils.lerp(0.022, 0.028, pureLateralWalkW) *
        walkStrideSpeedScale;

      // Weight transfer shifts subtly over the planted support leg
      const weightToRight = stanceRiseR - stanceRiseL; // -1 over Left, +1 over Right
      const targetPelvisX =
        weightToRight * THREE.MathUtils.lerp(0.018, 0.036, pureLateralWalkW) +
        dirNormX * 0.014 * (frontDiagWalkW + pureLateralWalkW);
      const targetPelvisZ = -0.044 * backWalkW * (1 - pureLateralWalkW);
      const targetPelvisY = basePelvisY + pelvisLift - landingSquash * 0.065;

      // Distinct Pelvis Orientation per Walk Direction
      const baseDuelYaw = inSwordWalk ? -0.1 : 0;
      const stridePelvisTwist =
        -strideL * (1 - 2 * backWalkW) * 0.075 * (1 - pureLateralWalkW * 0.7);
      const targetPelvisYaw =
        baseDuelYaw * (1 - pureLateralWalkW * 0.8 - diagWalkW * 0.7) +
        walkPelvisDirYaw +
        stridePelvisTwist;
      const targetPelvisRoll =
        weightToRight * 0.022 * (1 - pureLateralWalkW * 0.5) -
        dirNormX * (0.068 * pureLateralWalkW + 0.052 * frontDiagWalkW - 0.045 * backDiagWalkW);

      // Stance half-width & foot clearance per direction
      const stanceHalfW = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.132, 0.144, backWalkW) + diagWalkW * 0.014,
        0.175,
        pureLateralWalkW
      );
      const liftHeight =
        THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(0.115, 0.12, backWalkW) + frontDiagWalkW * 0.012,
          0.138,
          pureLateralWalkW
        ) * walkStrideSpeedScale;

      // Lateral & Front-Diagonal martial parallel-track stagger so feet NEVER cross or clip
      const leadTrackZ = 0.086 * pureLateralWalkW + 0.028 * frontDiagWalkW;
      const cosPelvis = Math.cos(targetPelvisYaw);
      const sinPelvis = Math.sin(targetPelvisYaw);

      const evaluateWalkFoot = (
        u: number,
        side: -1 | 1,
        outIK: WalkLegIKResult
      ): number => {
        const isStance = u < WALK_STANCE_RATIO;
        let along = 0;
        let footLift = 0;
        let swingBell = 0;
        let ankleOffset = 0;

        if (isStance) {
          // 1:1 Ground-Locked Linear Stance Glide (+0.5*L -> -0.5*L at exact -forwardSpeed!)
          const st = u / WALK_STANCE_RATIO;
          along = (0.5 - st) * walkStrideLen;
          footLift = 0;

          // Biomechanical ankle roll on top of ground-parallel sole:
          // Forward/Front-Diag: crisp heel strike (-0.16) -> flat sole (0) -> toe-off push (+0.22)
          const fwdRoll =
            st < 0.2
              ? -0.16 * (1 - st / 0.2)
              : st > 0.76
              ? 0.22 * ((st - 0.76) / 0.24)
              : 0;
          // Rear/Back-Diag: toe-first landing (+0.18) -> flat sole (0) -> soft forefoot release (-0.08)
          const rearRoll =
            st < 0.24
              ? 0.18 * (1 - st / 0.24)
              : st > 0.8
              ? -0.08 * ((st - 0.8) / 0.2)
              : 0;
          const sagRoll = THREE.MathUtils.lerp(fwdRoll, rearRoll, backWalkW);
          ankleOffset = THREE.MathUtils.lerp(sagRoll, 0.02 * (st - 0.5), pureLateralWalkW);
        } else {
          // Smooth S-curve Swing Return (-0.5*L -> +0.5*L) with high parabolic arc
          const sw = (u - WALK_STANCE_RATIO) / (1 - WALK_STANCE_RATIO);
          const easeSw = sw * sw * (3 - 2 * sw);
          along = (-0.5 + easeSw) * walkStrideLen;
          swingBell = Math.sin(sw * Math.PI);
          // Asymmetric swing arc peaks cleanly around 46% of swing for crisp anime foot lift
          footLift = Math.pow(swingBell, 0.88) * liftHeight;

          const fwdSwingAnkle = THREE.MathUtils.lerp(0.18, -0.15, easeSw);
          const rearSwingAnkle = THREE.MathUtils.lerp(-0.08, 0.18, easeSw);
          const sagSwingAnkle = THREE.MathUtils.lerp(fwdSwingAnkle, rearSwingAnkle, backWalkW);
          ankleOffset = THREE.MathUtils.lerp(sagSwingAnkle, 0.06 * swingBell, pureLateralWalkW);
        }

        // Compute desired ankle position in character root space
        // Lead foot (side === dirSideSign) tracks forward (+leadTrackZ), trail foot tracks back (-leadTrackZ)
        const isLeadSide = side === dirSideSign;
        const staggerZ = isLeadSide ? leadTrackZ : -leadTrackZ;
        const swingSideClear = side * swingBell * (0.02 + 0.024 * diagWalkW);
        const footRootX = side * stanceHalfW + along * dirNormX + swingSideClear;
        const footRootY = WALK_SOLE_H + footLift;
        const footRootZ = along * dirNormZ + staggerZ;

        // Transform ankle position into pelvis-local space (undo pelvis position & -targetPelvisYaw)
        const relX = footRootX - targetPelvisX;
        const relY = footRootY - targetPelvisY;
        const relZ = footRootZ - targetPelvisZ;
        const localX = relX * cosPelvis - relZ * sinPelvis;
        const localZ = relX * sinPelvis + relZ * cosPelvis;

        // Offset from hip socket (side * 0.125, -0.06, 0)
        solveWalkLegIK(localX - side * 0.125, relY + 0.06, localZ, outIK);

        // Ground-parallel base ankle pitch -(hipX + kneeX) + biomechanical heel-toe roll
        return THREE.MathUtils.clamp(-(outIK.hipX + outIK.kneeX) + ankleOffset, -0.58, 0.58);
      };

      const ankleL = evaluateWalkFoot(uL, -1, _walkLegIKL);
      const ankleR = evaluateWalkFoot(uR, 1, _walkLegIKR);

      rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, targetPelvisX, 20, dt);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, targetPelvisY, 20, dt);
      rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, targetPelvisZ, 18, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, targetPelvisYaw, 18, dt);
      rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, targetPelvisRoll, 18, dt);

      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, _walkLegIKL.hipX, kLeg, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, _walkLegIKR.hipX, kLeg, dt);
      rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, _walkLegIKL.hipZ, 26, dt);
      rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, _walkLegIKR.hipZ, 26, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, _walkLegIKL.kneeX, kLeg, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, _walkLegIKR.kneeX, kLeg, dt);
      rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, ankleL, kLeg, dt);
      rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, ankleR, kLeg, dt);
    } else {
      // =========================================================================
      // DEMON SLAYER ANALYTIC 2-BONE FOOT-IK SPRING-MASS SPRINT ENGINE
      // - Exact 180° leg sync & 0.00m foot slip via linear forefoot stance (36% cycle)
      // - 28% airborne flight phase per cycle -> light, weightless Demon Slayer stride
      // - High shin heel-tuck recovery + active paw-back touchdown + elastic forefoot spring
      // - Seamless Forward, Front-Diagonal & distinct Lateral Sprint (Yoko-Hashiri)
      // =========================================================================
      const uRaw = cycle / (Math.PI * 2) - 0.25;
      const uL = uRaw - Math.floor(uRaw);
      const uR = uL >= 0.5 ? uL - 0.5 : uL + 0.5;
      const isNinjaDash = hasBladeInHand;

      // Spring-mass pelvis bounce: -1 at mid-stance elastic dip (u = 0.18 & 0.68),
      // +1 at both airborne flight peaks (u = 0.43 & 0.93)
      const sprintBounceWave = -Math.cos((uL - SPRINT_STANCE_RATIO * 0.5) * Math.PI * 4);
      const stanceDipL = uL < SPRINT_STANCE_RATIO ? Math.sin((uL / SPRINT_STANCE_RATIO) * Math.PI) : 0;
      const stanceDipR = uR < SPRINT_STANCE_RATIO ? Math.sin((uR / SPRINT_STANCE_RATIO) * Math.PI) : 0;
      const weightToRight = stanceDipR - stanceDipL;

      const basePelvisY = THREE.MathUtils.lerp(
        isNinjaDash ? 0.722 : 0.732,
        0.712,
        latSprintBlend
      );
      const floatAmp =
        THREE.MathUtils.lerp(isNinjaDash ? 0.032 : 0.035, 0.038, latSprintBlend) *
        sprintStrideSpeedScale;
      const targetPelvisY = basePelvisY + sprintBounceWave * floatAmp - landingSquash * 0.075;
      const targetPelvisX =
        weightToRight * THREE.MathUtils.lerp(0.014, 0.022, latSprintBlend) +
        dirNormX * 0.02 * latSprintBlend;
      const targetPelvisZ = -0.014 * (1 - latSprintBlend);

      // Pelvis twists smoothly opposite advancing leg + aligns cleanly into diagonal / lateral sprint
      const targetPelvisYaw =
        sprintPelvisDirYaw -
        strideL * (isNinjaDash ? 0.11 : 0.14) * (1 - latSprintBlend * 0.35);
      const targetPelvisRoll =
        -dirNormX * (0.18 * latSprintBlend + 0.08 * diagSprintW * (1 - latSprintBlend)) +
        weightToRight * 0.024;

      const sprintStanceHalfW = THREE.MathUtils.lerp(
        0.112 + diagSprintW * 0.016,
        0.142,
        latSprintBlend
      );
      const sprintLiftHeight =
        THREE.MathUtils.lerp(isNinjaDash ? 0.32 : 0.33, 0.3, latSprintBlend) *
        sprintStrideSpeedScale;
      // Steady directional basis keeps planted foot track 100% locked with 0.0000 m/s ground slip!
      const cosDirYaw = Math.cos(sprintPelvisDirYaw);
      const sinDirYaw = Math.sin(sprintPelvisDirYaw);
      const cosPelvis = Math.cos(targetPelvisYaw);
      const sinPelvis = Math.sin(targetPelvisYaw);

      const evaluateSprintFoot = (
        u: number,
        side: -1 | 1,
        outIK: WalkLegIKResult
      ): number => {
        const isStance = u < SPRINT_STANCE_RATIO;
        let along = 0;
        let footLift = 0;
        let swingBell = 0;
        let ankleOffset = 0;

        if (isStance) {
          // 1:1 Ground-Locked Linear Forefoot Stance (+sprintFrontReach -> -sprintBackPush at exact -forwardSpeed!)
          const st = u / SPRINT_STANCE_RATIO;
          along = sprintFrontReach - st * sprintContactSpan;
          footLift = 0;

          // Feather-light Demon Slayer forefoot spring:
          // Soft forefoot kiss (+0.12) -> elastic mid-stance coil (-0.05) -> explosive toe-off (+0.34)
          if (st < 0.28) {
            const t = st / 0.28;
            ankleOffset = THREE.MathUtils.lerp(0.12, -0.05, t * t * (3 - 2 * t));
          } else if (st < 0.62) {
            const t = (st - 0.28) / 0.34;
            ankleOffset = THREE.MathUtils.lerp(-0.05, 0.02, t);
          } else {
            const t = (st - 0.62) / 0.38;
            ankleOffset = THREE.MathUtils.lerp(0.02, 0.34, t * t);
          }
        } else {
          // High-Heel Recovery & Active Paw-Back Swing Arc (light, fluid Demon Slayer flight!)
          const sw = (u - SPRINT_STANCE_RATIO) / (1 - SPRINT_STANCE_RATIO);
          const cosEase = 0.5 - 0.5 * Math.cos(sw * Math.PI);
          swingBell = Math.sin(sw * Math.PI);
          // Subtle paw-back overshoot near sw = 0.78 pulls foot lightly backward right before touchdown
          const pawBack =
            0.055 *
            Math.pow(swingBell, 1.35) *
            THREE.MathUtils.clamp((sw - 0.32) / 0.68, 0, 1);
          along = -sprintBackPush + sprintContactSpan * cosEase + pawBack;

          // Early-peaking shin tuck curve (snaps heel high right after toe-off, descends feather-light to touch!)
          footLift =
            swingBell * (0.85 + 0.28 * Math.cos(sw * Math.PI * 0.85)) * sprintLiftHeight;

          // Continuous ankle transition from toe-off (+0.34) -> relaxed swing (-0.06) -> light forefoot touch (+0.12)
          if (sw < 0.45) {
            const t = sw / 0.45;
            ankleOffset = THREE.MathUtils.lerp(0.34, 0.14, t * t * (3 - 2 * t));
          } else if (sw < 0.8) {
            const t = (sw - 0.45) / 0.35;
            ankleOffset = THREE.MathUtils.lerp(0.14, -0.06, t * t * (3 - 2 * t));
          } else {
            const t = (sw - 0.8) / 0.2;
            ankleOffset = THREE.MathUtils.lerp(-0.06, 0.12, t * t * (3 - 2 * t));
          }
        }

        // Steady hip-aligned neutral foot track automatically separates tracks in Lateral & Front-Diagonal sprint (zero clipping, zero slip!)
        const hipTrackX = side * sprintStanceHalfW * cosDirYaw;
        const hipTrackZ = -side * sprintStanceHalfW * sinDirYaw;
        const swingOutClear = side * swingBell * (0.018 + 0.022 * diagSprintW);
        const footRootX = hipTrackX + along * dirNormX + swingOutClear * cosDirYaw;
        const footRootY = WALK_SOLE_H + footLift;
        const footRootZ = hipTrackZ + along * dirNormZ - swingOutClear * sinDirYaw;

        // Transform ankle target into pelvis-local space (undo pelvis pos & -targetPelvisYaw)
        const relX = footRootX - targetPelvisX;
        const relY = footRootY - targetPelvisY;
        const relZ = footRootZ - targetPelvisZ;
        const localX = relX * cosPelvis - relZ * sinPelvis;
        const localZ = relX * sinPelvis + relZ * cosPelvis;

        // Solve analytic 2-bone IK from hip socket (side * 0.125, -0.06, 0)
        solveWalkLegIK(localX - side * 0.125, relY + 0.06, localZ, outIK);

        // Ground-parallel base ankle pitch -(hipX + kneeX) + forefoot spring & toe-off roll
        return THREE.MathUtils.clamp(-(outIK.hipX + outIK.kneeX) + ankleOffset, -0.68, 0.72);
      };

      const ankleL = evaluateSprintFoot(uL, -1, _walkLegIKL);
      const ankleR = evaluateSprintFoot(uR, 1, _walkLegIKR);

      rig.pelvisPivot.position.x = damp(rig.pelvisPivot.position.x, targetPelvisX, 22, dt);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, targetPelvisY, 24, dt);
      rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, targetPelvisZ, 20, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, targetPelvisYaw, 20, dt);
      rig.pelvisPivot.rotation.z = damp(rig.pelvisPivot.rotation.z, targetPelvisRoll, 20, dt);

      const kSprintLeg = 32;
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, _walkLegIKL.hipX, kSprintLeg, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, _walkLegIKR.hipX, kSprintLeg, dt);
      rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, _walkLegIKL.hipZ, 28, dt);
      rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, _walkLegIKR.hipZ, 28, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, _walkLegIKL.kneeX, kSprintLeg, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, _walkLegIKR.kneeX, kSprintLeg, dt);
      rig.leftAnklePivot.rotation.x = damp(rig.leftAnklePivot.rotation.x, ankleL, kSprintLeg, dt);
      rig.rightAnklePivot.rotation.x = damp(rig.rightAnklePivot.rotation.x, ankleR, kSprintLeg, dt);
    }
  } else {
    // Grounded Souls-like Duel Idle Stance (when weapon drawn or locked-on) vs Relaxed Taishō Idle
    const inDuelStance = hasWeaponInHand || isLockedOn || isGuarding || resolvedState === 'parry';
    const breath = Math.sin(elapsed * (inDuelStance ? 2.1 : 1.45));
    const weightShift = Math.sin(elapsed * 0.48);
    const guardRecoilDrop = guardRecoilTimer > 0 ? Math.sin((guardRecoilTimer / 0.22) * Math.PI) * 0.075 : 0;

    rig.pelvisPivot.position.x = damp(
      rig.pelvisPivot.position.x,
      inDuelStance ? 0 : weightShift * 0.028,
      k,
      dt
    );
    rig.pelvisPivot.position.y = damp(
      rig.pelvisPivot.position.y,
      (isGuarding ? 0.765 : inDuelStance ? 0.795 : 0.848) +
        breath * 0.012 -
        (inDuelStance ? 0 : Math.abs(weightShift) * 0.01) -
        landingSquash * 0.135 -
        guardRecoilDrop,
      k,
      dt
    );
    rig.pelvisPivot.position.z = damp(rig.pelvisPivot.position.z, 0, k, dt);
    rig.pelvisPivot.rotation.y = damp(
      rig.pelvisPivot.rotation.y,
      isGuarding ? -0.26 : inDuelStance ? -0.22 : -0.13 + weightShift * 0.05,
      k,
      dt
    );
    rig.pelvisPivot.rotation.z = damp(
      rig.pelvisPivot.rotation.z,
      inDuelStance ? 0 : -weightShift * 0.034,
      k,
      dt
    );

    rig.leftHipPivot.rotation.x = damp(
      rig.leftHipPivot.rotation.x,
      isGuarding ? 0.28 : inDuelStance ? 0.24 : -0.14 + weightShift * 0.042 - landingSquash * 0.35,
      k,
      dt
    );
    rig.rightHipPivot.rotation.x = damp(
      rig.rightHipPivot.rotation.x,
      isGuarding ? -0.34 : inDuelStance ? -0.3 : 0.14 - weightShift * 0.042 - landingSquash * 0.35,
      k,
      dt
    );
    rig.leftHipPivot.rotation.z = damp(rig.leftHipPivot.rotation.z, inDuelStance ? -0.07 : 0, k, dt);
    rig.rightHipPivot.rotation.z = damp(rig.rightHipPivot.rotation.z, inDuelStance ? 0.07 : 0, k, dt);

    rig.leftKneePivot.rotation.x = damp(
      rig.leftKneePivot.rotation.x,
      isGuarding
        ? 0.52
        : inDuelStance
        ? 0.38
        : 0.21 + Math.max(0, weightShift) * 0.065 + landingSquash * 0.65,
      k,
      dt
    );
    rig.rightKneePivot.rotation.x = damp(
      rig.rightKneePivot.rotation.x,
      isGuarding
        ? 0.45
        : inDuelStance
        ? 0.34
        : 0.21 + Math.max(0, -weightShift) * 0.065 + landingSquash * 0.65,
      k,
      dt
    );
    rig.leftAnklePivot.rotation.x = damp(
      rig.leftAnklePivot.rotation.x,
      isGuarding ? -0.2 : inDuelStance ? -0.14 : -0.07 - landingSquash * 0.28,
      k,
      dt
    );
    rig.rightAnklePivot.rotation.x = damp(
      rig.rightAnklePivot.rotation.x,
      isGuarding ? -0.18 : inDuelStance ? -0.12 : -0.07 - landingSquash * 0.28,
      k,
      dt
    );
  }

  // 3B. Real-Time Kinematic Foot-to-Ground Contact Solver:
  // Computes exact sandal sole bottom relative to pelvisPivot from leg bone lengths
  // (-0.06 hip, -0.38 thigh, -0.39 shin, -0.0825 sole bottom with heel/toe pitch & hip roll)
  // so grounded stance feet sit flush at y = 0.000m (never sinking underground or floating!).
  const computeLegLowestYFromPelvis = (
    hipX: number,
    hipZ: number,
    kneeX: number,
    ankleX: number,
    hipSocketX: number
  ) => {
    const totalPitch = hipX + rig.pelvisPivot.rotation.x;
    const totalRoll = hipZ + rig.pelvisPivot.rotation.z;
    const cz = Math.cos(totalRoll);
    const hipYOffset = -0.06 + hipSocketX * Math.sin(rig.pelvisPivot.rotation.z);
    const thighY = -0.38 * Math.cos(totalPitch) * cz;
    const shinAngle = totalPitch + kneeX;
    const shinY = -0.39 * Math.cos(shinAngle) * cz;
    const footAngle = shinAngle + ankleX;
    const cf = Math.cos(footAngle);
    const sf = Math.sin(footAngle);
    const heelY = -0.0825 * cf + 0.045 * sf;
    const toeY = -0.0825 * cf - 0.125 * sf;
    return hipYOffset + thighY + shinY + Math.min(heelY, toeY);
  };

  if (isGrounded && resolvedState !== 'dead') {
    const lowestSoleFromPelvis = Math.min(
      computeLegLowestYFromPelvis(
        rig.leftHipPivot.rotation.x,
        rig.leftHipPivot.rotation.z,
        rig.leftKneePivot.rotation.x,
        rig.leftAnklePivot.rotation.x,
        -0.1
      ),
      computeLegLowestYFromPelvis(
        rig.rightHipPivot.rotation.x,
        rig.rightHipPivot.rotation.z,
        rig.rightKneePivot.rotation.x,
        rig.rightAnklePivot.rotation.x,
        0.1
      )
    );
    const groundLockedPelvisY = -lowestSoleFromPelvis;

    if (resolvedState === 'roll') {
      if (isThunderTeleportRoll || isFlameDashRoll || isWaterDashRoll) {
        // Keep soles cleanly locked to terrain throughout Thunder/Flame/Water anime dashes
        rig.pelvisPivot.position.y = groundLockedPelvisY;
      } else {
        // Smoothly pin feet to y = 0.000 on explosive launch (p < 0.11) and crouched shinobi catch (p > 0.64)
        const launchPin = 1 - THREE.MathUtils.clamp(rollSpinP / 0.11, 0, 1);
        const recoverPin = THREE.MathUtils.clamp((rollSpinP - 0.62) / 0.16, 0, 1);
        const pinBlend = Math.max(launchPin, recoverPin);
        if (pinBlend > 0.001) {
          rig.pelvisPivot.position.y = THREE.MathUtils.lerp(
            rig.pelvisPivot.position.y,
            groundLockedPelvisY,
            pinBlend
          );
        }
      }
    } else if (resolvedState === 'spawning') {
      const sp = THREE.MathUtils.clamp(actionProgress, 0, 1);
      if (sp >= 0.36) {
        const pinT = THREE.MathUtils.clamp((sp - 0.36) / 0.18, 0, 1);
        rig.pelvisPivot.position.y = THREE.MathUtils.lerp(
          rig.pelvisPivot.position.y,
          groundLockedPelvisY,
          pinT
        );
      }
    } else {
      // Subtle airborne flight lift ONLY during sprint push-off between strides; stance stays locked at y = 0.000
      const sprintFlight =
        isMoving && isSprinting
          ? Math.pow(Math.max(0, Math.abs(Math.sin(rig.gaitPhase)) - 0.62) / 0.38, 1.35) * 0.036
          : 0;
      rig.pelvisPivot.position.y = groundLockedPelvisY + sprintFlight;
    }
  }

  // 4. Upper Body & Arms: Complete Souls-like Combat State Machine
  if (resolvedState === 'dead') {
    // DRAMATIC 3-STAGE DEMON SLAYER COLLAPSE (Upper Body)
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    bladeTrailMat.opacity = 0;
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    rig.bladeTrailMesh.scale.set(1, 1, 1);

    const dp = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const smoothDead = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const staggerT = smoothDead(0.0, 0.3, dp);
    const kneelT = smoothDead(0.28, 0.64, dp);
    const fallT = smoothDead(0.62, 1.0, dp);

    rig.spinePivot.scale.set(1, 1, 1);
    rig.spinePivot.rotation.x = damp(
      rig.spinePivot.rotation.x,
      -0.32 * staggerT * (1 - kneelT) + 0.52 * kneelT * (1 - fallT * 0.55),
      9,
      dt
    );
    rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, -0.28 * staggerT + 0.34 * fallT, 9, dt);
    rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.16 * kneelT + 0.22 * fallT, 9, dt);

    rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.18 * staggerT + 0.32 * kneelT, 9, dt);
    rig.neckPivot.rotation.y = damp(rig.neckPivot.rotation.y, 0.25 * fallT, 9, dt);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.24 * staggerT + 0.38 * kneelT - 0.12 * fallT, 9, dt);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, -0.18 * staggerT + 0.42 * fallT, 9, dt);
    rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0.28 * fallT, 9, dt);

    // Left arm clutches chest while staggering/kneeling, then relaxes weakly onto the ground
    rig.leftShoulderPivot.rotation.x = damp(
      rig.leftShoulderPivot.rotation.x,
      THREE.MathUtils.lerp(-0.92, -0.32, fallT),
      9,
      dt
    );
    rig.leftShoulderPivot.rotation.z = damp(
      rig.leftShoulderPivot.rotation.z,
      THREE.MathUtils.lerp(0.42, -0.68, fallT),
      9,
      dt
    );
    rig.leftElbowPivot.rotation.x = damp(
      rig.leftElbowPivot.rotation.x,
      THREE.MathUtils.lerp(-1.55, -0.45, fallT),
      9,
      dt
    );
    rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.1, 9, dt);
    rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, 0, 9, dt);

    // Right arm drops heavily with blade slack beside the fallen body
    rig.rightShoulderPivot.rotation.x = damp(
      rig.rightShoulderPivot.rotation.x,
      THREE.MathUtils.lerp(0.18, -0.58, fallT),
      9,
      dt
    );
    rig.rightShoulderPivot.rotation.z = damp(
      rig.rightShoulderPivot.rotation.z,
      THREE.MathUtils.lerp(0.26, 0.88, fallT),
      9,
      dt
    );
    rig.rightElbowPivot.rotation.x = damp(
      rig.rightElbowPivot.rotation.x,
      THREE.MathUtils.lerp(-0.34, -0.26, fallT),
      9,
      dt
    );
    rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.45 * fallT, 9, dt);
    rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.22 * fallT, 9, dt);
    rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -0.3 * fallT, 9, dt);
  } else if (resolvedState === 'spawning') {
    // DEMON SLAYER WIND-STEP DESCENT & ZANSHIN RISE (Upper Body)
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    bladeTrailMat.opacity = 0;
    rig.bladeTrailMesh.scale.set(1, 1, 1);

    const sp = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const smoothSp = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const crouchFade = 1 - smoothSp(0.56, 1.0, sp);
    const aerialWeight = 1 - smoothSp(0.24, 0.40, sp);
    const braceWeight = smoothSp(0.26, 0.40, sp) * crouchFade;

    const shockMat = rig.fistAirShockwave.material as THREE.MeshBasicMaterial;
    if (sp >= 0.33 && sp <= 0.66) {
      const ringT = (sp - 0.33) / 0.33;
      shockMat.color.setHex(0xf8fafc);
      shockMat.opacity = Math.sin(ringT * Math.PI) * 0.34;
      rig.fistAirShockwave.position.set(0, -0.25, 0.15);
      rig.fistAirShockwave.rotation.set(Math.PI * 0.5, 0, 0);
      const s = 0.55 + ringT * 1.45;
      rig.fistAirShockwave.scale.set(s, s, 1);
    } else {
      shockMat.opacity = 0;
    }

    rig.spinePivot.scale.set(1, 1, 1);
    rig.spinePivot.rotation.x =
      0.24 * aerialWeight + 0.54 * braceWeight + 0.05 * (1 - crouchFade);
    rig.spinePivot.rotation.y = 0.24 * braceWeight;
    rig.spinePivot.rotation.z = 0;

    rig.neckPivot.rotation.x = -0.14 * aerialWeight + 0.16 * braceWeight;
    rig.neckPivot.rotation.y = 0;
    rig.headGroup.rotation.x = 0.2 * braceWeight - 0.12 * aerialWeight;
    rig.headGroup.rotation.y = -0.16 * braceWeight;
    rig.headGroup.rotation.z = 0;

    // Left arm sweeps back in descent, braces forward toward scabbard/ground on landing, then relaxes
    rig.leftShoulderPivot.rotation.x =
      0.46 * aerialWeight - 0.72 * braceWeight - 0.06 * (1 - crouchFade);
    rig.leftShoulderPivot.rotation.z = -0.28 * aerialWeight + 0.22 * braceWeight - 0.08;
    rig.leftElbowPivot.rotation.x = -0.36 * aerialWeight - 0.84 * braceWeight - 0.28;
    rig.leftWristPivot.rotation.x = 0.18 * braceWeight;
    rig.leftWristPivot.rotation.z = 0;

    // Right arm sweeps blade behind body during aerial descent, holds low poise, then rises cleanly
    rig.rightShoulderPivot.rotation.x =
      0.56 * aerialWeight + 0.26 * braceWeight - 0.14 * (1 - crouchFade);
    rig.rightShoulderPivot.rotation.z = 0.34 * aerialWeight + 0.28 * braceWeight + 0.08;
    rig.rightElbowPivot.rotation.x = -0.32 * aerialWeight - 0.45 * braceWeight - 0.26;
    rig.rightWristPivot.rotation.x = 0.16 * braceWeight;
    rig.rightWristPivot.rotation.y = 0;
    rig.rightWristPivot.rotation.z = 0;
  } else if (resolvedState === 'roll') {
    if (isThunderTeleportRoll) {
      // THUNDER BREATHING TELEPORT ROLL UPPER BODY:
      // Low aerodynamic lightning-skid posture with blade crackling at side & left hand poised near saya!
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const arriveT = THREE.MathUtils.clamp((rollSpinP - 0.18) / 0.82, 0, 1);
      const skidEnv = Math.sin(Math.min(1, rollSpinP / 0.36) * Math.PI * 0.5) * Math.pow(Math.max(0, 1 - arriveT), 1.3);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);

      rig.spinePivot.scale.set(1, 1, 1);
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, 0.62, skidEnv);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.14, -0.46 + dirLeanX * 0.22, skidEnv);
      rig.spinePivot.rotation.z = -dirLeanX * 0.18 * skidEnv;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(-0.04, -0.34, skidEnv);
      rig.neckPivot.rotation.y = 0.18 * skidEnv;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.05, -0.36, skidEnv);
      rig.headGroup.rotation.y = 0.24 * skidEnv;
      rig.headGroup.rotation.z = dirLeanX * 0.12 * skidEnv;

      // Left arm braced low near hip / saya for balance during supersonic brake
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.32, -0.82, skidEnv);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.18, 0.28, skidEnv);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.56, -1.28, skidEnv);
      rig.leftWristPivot.rotation.x = 0.18 * skidEnv;
      rig.leftWristPivot.rotation.z = -0.14 * skidEnv;

      // Right arm swept cleanly back-low with bright thunder blade shimmer
      if (hasBladeInHand) {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.34, 0.56, skidEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.22, 0.44, skidEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.58, -0.42, skidEnv);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.38, 0.64, skidEnv);
        rig.rightWristPivot.rotation.y = 0.16 * skidEnv;
        rig.rightWristPivot.rotation.z = -0.22 * skidEnv;

        const thunderFlashShimmer = rollSpinP >= 0.08 && rollSpinP <= 0.85
          ? Math.sin(((rollSpinP - 0.08) / 0.77) * Math.PI)
          : 0;
        rig.bladeTrailMesh.visible = thunderFlashShimmer > 0.04;
        bladeTrailMat.opacity = thunderFlashShimmer * 0.62 * trailVis.coreOpacityScale;
        rig.bladeTrailMesh.scale.set(0.55, 1.18, 0.72);
      } else {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.36, 0.42, skidEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.18, 0.46, skidEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.68, -0.78, skidEnv);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 16, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 16, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 16, dt);
        bladeTrailMat.opacity = 0;
        rig.bladeTrailMesh.scale.set(1, 1, 1);
      }
    } else if (isWaterDashRoll) {
      // WATER BREATHING FLUID DASH UPPER BODY:
      // Graceful aerodynamic forward-gliding stance with luminous azure blade shimmer while body is translucent
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const glideEnv =
        Math.sin(Math.min(1, rollSpinP / 0.28) * Math.PI * 0.5) *
        Math.pow(Math.max(0, 1 - THREE.MathUtils.clamp((rollSpinP - 0.25) / 0.75, 0, 1)), 1.15);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);

      rig.spinePivot.scale.set(1, 1, 1);
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, 0.54, glideEnv);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.1, -0.34 + dirLeanX * 0.24, glideEnv);
      rig.spinePivot.rotation.z = -dirLeanX * 0.2 * glideEnv;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(-0.04, -0.28, glideEnv);
      rig.neckPivot.rotation.y = 0.14 * glideEnv;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.04, -0.3, glideEnv);
      rig.headGroup.rotation.y = 0.2 * glideEnv;
      rig.headGroup.rotation.z = dirLeanX * 0.12 * glideEnv;

      // Left arm extended fluidly across chest/side guiding the water current
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.28, -0.74, glideEnv);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.16, -0.36, glideEnv);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.48, -0.96, glideEnv);
      rig.leftWristPivot.rotation.x = 0.16 * glideEnv;
      rig.leftWristPivot.rotation.z = -0.1 * glideEnv;

      // Right arm trailing katana smoothly backward cutting through the wave wake
      if (hasBladeInHand) {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.3, 0.62, glideEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.2, 0.42, glideEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.5, -0.32, glideEnv);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.32, 0.58, glideEnv);
        rig.rightWristPivot.rotation.y = 0.18 * glideEnv;
        rig.rightWristPivot.rotation.z = -0.24 * glideEnv;

        const waterShimmer =
          rollSpinP >= 0.04 && rollSpinP <= 0.9
            ? Math.sin(((rollSpinP - 0.04) / 0.86) * Math.PI)
            : 0;
        rig.bladeTrailMesh.visible = waterShimmer > 0.04;
        bladeTrailMat.color.setHex(0x7dd3fc);
        bladeTrailMat.opacity = waterShimmer * 0.68 * trailVis.coreOpacityScale;
        rig.bladeTrailMesh.scale.set(0.62, 1.22, 0.78);
      } else {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.32, 0.48, glideEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.18, 0.44, glideEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.6, -0.68, glideEnv);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 16, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 16, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 16, dt);
        bladeTrailMat.opacity = 0;
        rig.bladeTrailMesh.scale.set(1, 1, 1);
      }
    } else if (isFlameDashRoll) {
      // FLAME BREATHING BLAZING DASH UPPER BODY:
      // Fierce forward-leaning incandescent anime dash with katana swept low-back blazing with fire
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const surgeEnv =
        Math.sin(Math.min(1, rollSpinP / 0.25) * Math.PI * 0.5) *
        Math.pow(Math.max(0, 1 - THREE.MathUtils.clamp((rollSpinP - 0.22) / 0.78, 0, 1)), 1.2);
      const dirLeanX = THREE.MathUtils.clamp(rollLocalX, -1, 1);

      rig.spinePivot.scale.set(1, 1, 1);
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.16, 0.66, surgeEnv);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.14, -0.44 + dirLeanX * 0.22, surgeEnv);
      rig.spinePivot.rotation.z = -dirLeanX * 0.2 * surgeEnv;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(-0.05, -0.34, surgeEnv);
      rig.neckPivot.rotation.y = 0.18 * surgeEnv;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.05, -0.36, surgeEnv);
      rig.headGroup.rotation.y = 0.24 * surgeEnv;
      rig.headGroup.rotation.z = dirLeanX * 0.12 * surgeEnv;

      // Left arm braced forward-low cutting the blistering air
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.34, -0.92, surgeEnv);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.18, 0.24, surgeEnv);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.56, -1.22, surgeEnv);
      rig.leftWristPivot.rotation.x = 0.18 * surgeEnv;
      rig.leftWristPivot.rotation.z = -0.14 * surgeEnv;

      // Right arm swept powerfully backward with incandescent golden-orange blade trail glow
      if (hasBladeInHand) {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.34, 0.68, surgeEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.22, 0.48, surgeEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.54, -0.36, surgeEnv);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.36, 0.66, surgeEnv);
        rig.rightWristPivot.rotation.y = 0.18 * surgeEnv;
        rig.rightWristPivot.rotation.z = -0.26 * surgeEnv;

        const flameShimmer =
          rollSpinP >= 0.04 && rollSpinP <= 0.88
            ? Math.sin(((rollSpinP - 0.04) / 0.84) * Math.PI)
            : 0;
        rig.bladeTrailMesh.visible = flameShimmer > 0.04;
        bladeTrailMat.color.setHex(0xfef08a);
        bladeTrailMat.opacity = flameShimmer * 0.72 * trailVis.coreOpacityScale;
        rig.bladeTrailMesh.scale.set(0.65, 1.24, 0.82);
      } else {
        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.36, 0.48, surgeEnv);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.18, 0.46, surgeEnv);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.68, -0.78, surgeEnv);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 16, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 16, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 16, dt);
        bladeTrailMat.opacity = 0;
        rig.bladeTrailMesh.scale.set(1, 1, 1);
      }
    } else {
    // DEMON SLAYER x DARK SOULS 4-STYLE DIRECTIONAL UKEMI UPPER BODY:
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;

    const smoothArm = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };

    const reachCue = smoothArm(0.0, 0.13, rollSpinP) * (1 - smoothArm(0.13, 0.3, rollSpinP));
    const tuckBell = smoothArm(0.04, 0.22, rollSpinP) * (1 - smoothArm(0.56, 0.78, rollSpinP));
    const catchSkid = smoothArm(0.58, 0.76, rollSpinP) * (1 - smoothArm(0.8, 1.0, rollSpinP));
    const exitSettle = smoothArm(0.68, 1.0, rollSpinP);
    const sheathedSayaCatch =
      isKatanaEquipped && rig.isKatanaSheathed ? smoothArm(0.62, 0.84, rollSpinP) : 0;

    rig.spinePivot.scale.set(1, 1, 1);

    let rawLeftShX = -0.32;
    let rawLeftShZ = -0.18;
    let rawLeftElbX = -0.58;

    if (rollStyle === 'back') {
      // Ushiro-Ukemi: chin tucked into chest, palms push off behind shoulders, crisp guard catch facing forward
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.16, 0.14, exitSettle) + tuckBell * 0.76 + catchSkid * 0.22;
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.14, -0.16, exitSettle) - tuckBell * 0.22;
      rig.spinePivot.rotation.z = -tuckBell * 0.12;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(0, -0.08, exitSettle) + tuckBell * 0.52 - catchSkid * 0.14;
      rig.neckPivot.rotation.y = 0;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(0, -0.08, exitSettle) + tuckBell * 0.48 - catchSkid * 0.18;
      rig.headGroup.rotation.y = 0.14 * catchSkid;
      rig.headGroup.rotation.z = 0;

      // Overhead palm push-off behind shoulders during backward tumble
      rawLeftShX = THREE.MathUtils.lerp(-0.4, -0.3, exitSettle) - reachCue * 0.65 - tuckBell * 1.45 + catchSkid * 0.35;
      rawLeftShZ = THREE.MathUtils.lerp(-0.14, -0.18, exitSettle) - tuckBell * 0.32;
      rawLeftElbX = THREE.MathUtils.lerp(-0.72, -0.56, exitSettle) - tuckBell * 0.92;
    } else if (rollStyle === 'lateral') {
      // Yoko-Ukemi (Side Barrel Roll): leading arm reaches sideways to cushion breakfall, head locks onto threat!
      const s = rollSideSign;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.16, exitSettle) + tuckBell * 0.56 + catchSkid * 0.24;
      rig.spinePivot.rotation.y = -s * 0.34 * tuckBell - 0.16 * exitSettle;
      rig.spinePivot.rotation.z = s * 0.32 * tuckBell;
      rig.neckPivot.rotation.x = tuckBell * 0.32 - catchSkid * 0.12;
      rig.neckPivot.rotation.y = 0;
      rig.headGroup.rotation.x = tuckBell * 0.28 - catchSkid * 0.16;
      rig.headGroup.rotation.y = s * 0.32 * tuckBell;
      rig.headGroup.rotation.z = -s * 0.22 * tuckBell;

      rawLeftShX = THREE.MathUtils.lerp(-0.44, -0.32, exitSettle) - reachCue * (s < 0 ? 1.18 : 0.45) - tuckBell * 0.72 + catchSkid * 0.38;
      rawLeftShZ = THREE.MathUtils.lerp(0.18, -0.18, exitSettle) + (s < 0 ? -0.45 * reachCue + 0.38 * tuckBell : 0.48 * tuckBell);
      rawLeftElbX = THREE.MathUtils.lerp(-0.82, -0.58, exitSettle) - tuckBell * 1.18;
    } else if (rollStyle === 'diagonal') {
      // Naname-Ukemi (45° Oblique Cutting Roll): dramatic torso twist + sweeping arm brace across chest
      const s = rollSideSign;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.16, exitSettle) + tuckBell * 0.84 + catchSkid * 0.28;
      rig.spinePivot.rotation.y = -s * 0.52 * tuckBell - 0.18 * exitSettle;
      rig.spinePivot.rotation.z = s * 0.26 * tuckBell;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(0, -0.1, exitSettle) + tuckBell * 0.44 - catchSkid * 0.16;
      rig.neckPivot.rotation.y = 0;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(0, -0.08, exitSettle) + tuckBell * 0.42 - catchSkid * 0.22;
      rig.headGroup.rotation.y = s * 0.36 * tuckBell + 0.16 * catchSkid;
      rig.headGroup.rotation.z = -s * 0.14 * tuckBell;

      rawLeftShX = THREE.MathUtils.lerp(-0.5, -0.32, exitSettle) - reachCue * 1.15 - tuckBell * 0.94 + catchSkid * 0.5;
      rawLeftShZ = THREE.MathUtils.lerp(0.24, -0.18, exitSettle) + s * 0.34 * tuckBell + reachCue * 0.28;
      rawLeftElbX = THREE.MathUtils.lerp(-0.88, -0.58, exitSettle) + reachCue * 0.42 - tuckBell * 1.14 + catchSkid * 0.22;
    } else {
      // Mae-Ukemi (Straight Frontal Roll): classic left-arm palm guide -> tight chest tuck -> shinobi catch
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.16, exitSettle) + tuckBell * 0.9 + catchSkid * 0.28;
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.2, -0.18, exitSettle) - tuckBell * 0.38;
      rig.spinePivot.rotation.z = tuckBell * 0.16;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(0, -0.1, exitSettle) + tuckBell * 0.48 - catchSkid * 0.16;
      rig.neckPivot.rotation.y = 0;
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(0, -0.08, exitSettle) + tuckBell * 0.46 - catchSkid * 0.22;
      rig.headGroup.rotation.y = -0.24 * tuckBell + 0.16 * catchSkid;
      rig.headGroup.rotation.z = 0;

      rawLeftShX = THREE.MathUtils.lerp(-0.48, -0.32, exitSettle) - reachCue * 1.08 - tuckBell * 0.86 + catchSkid * 0.56;
      rawLeftShZ = THREE.MathUtils.lerp(0.2, -0.18, exitSettle) + reachCue * 0.26 + tuckBell * 0.24 - catchSkid * 0.28;
      rawLeftElbX = THREE.MathUtils.lerp(-0.88, -0.58, exitSettle) + reachCue * 0.46 - tuckBell * 1.12 + catchSkid * 0.24;
    }

    if (sheathedSayaCatch > 0.02) {
      usedLeftArmIK = true;
      const sayaCatchElbX = solveTwoBoneArmEuler(
        -1,
        -0.275,
        0.105,
        0.155,
        -0.85,
        -0.25,
        -0.65,
        _ikEuler
      );
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(rawLeftShX, _ikEuler.x, sheathedSayaCatch);
      rig.leftShoulderPivot.rotation.y = THREE.MathUtils.lerp(0, _ikEuler.y, sheathedSayaCatch);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(rawLeftShZ, _ikEuler.z, sheathedSayaCatch);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(rawLeftElbX, sayaCatchElbX, sheathedSayaCatch);
      rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.16, 16, dt);
      rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, -0.16, 16, dt);
    } else {
      rig.leftShoulderPivot.rotation.x = rawLeftShX;
      rig.leftShoulderPivot.rotation.z = rawLeftShZ;
      rig.leftElbowPivot.rotation.x = rawLeftElbX;
      rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.1, 16, dt);
      rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, 0, 16, dt);
    }

    // Right arm: adapts katana sweep to Frontal / Rear / Lateral / Diagonal tumble
    if (hasBladeInHand) {
      const bladeTrailBoost = rollStyle === 'diagonal' ? 0.28 : rollStyle === 'lateral' ? 0.22 : 0.18;
      if (rollStyle === 'lateral') {
        rig.rightShoulderPivot.rotation.x =
          THREE.MathUtils.lerp(-0.42, -0.34, exitSettle) + tuckBell * 0.52 + catchSkid * 0.44;
        rig.rightShoulderPivot.rotation.z =
          THREE.MathUtils.lerp(0.18, 0.24, exitSettle) + (rollSideSign > 0 ? 0.56 : 0.18) * tuckBell + catchSkid * 0.22;
        rig.rightElbowPivot.rotation.x =
          THREE.MathUtils.lerp(-0.82, -0.58, exitSettle) - tuckBell * 0.84 + catchSkid * 0.22;
        rig.rightWristPivot.rotation.x =
          THREE.MathUtils.lerp(0.32, 0.42, exitSettle) + tuckBell * 0.62;
        rig.rightWristPivot.rotation.y = 0.22 * rollSideSign * tuckBell;
        rig.rightWristPivot.rotation.z = -0.24 * tuckBell;
      } else if (rollStyle === 'back') {
        rig.rightShoulderPivot.rotation.x =
          THREE.MathUtils.lerp(-0.56, -0.44, exitSettle) - reachCue * 0.48 + tuckBell * 0.32 + catchSkid * 0.22;
        rig.rightShoulderPivot.rotation.z =
          THREE.MathUtils.lerp(0.16, 0.2, exitSettle) + tuckBell * 0.42 + catchSkid * 0.12;
        rig.rightElbowPivot.rotation.x =
          THREE.MathUtils.lerp(-0.92, -0.68, exitSettle) - tuckBell * 0.58;
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.3, 0.36, exitSettle) + tuckBell * 0.48;
        rig.rightWristPivot.rotation.y = 0.12 * tuckBell;
        rig.rightWristPivot.rotation.z = 0.18 * tuckBell;
      } else {
        rig.rightShoulderPivot.rotation.x =
          THREE.MathUtils.lerp(-0.42, -0.34, exitSettle) +
          reachCue * 0.72 +
          tuckBell * (rollStyle === 'diagonal' ? 1.08 : 0.94) +
          catchSkid * 0.64;
        rig.rightShoulderPivot.rotation.z =
          THREE.MathUtils.lerp(0.14, 0.22, exitSettle) +
          tuckBell * (rollStyle === 'diagonal' ? 0.38 : 0.26) +
          catchSkid * 0.2;
        rig.rightElbowPivot.rotation.x =
          THREE.MathUtils.lerp(-0.82, -0.58, exitSettle) -
          tuckBell * 0.62 +
          catchSkid * 0.18;
        rig.rightWristPivot.rotation.x =
          THREE.MathUtils.lerp(0.32, 0.42, exitSettle) +
          tuckBell * 0.56 +
          catchSkid * 0.3;
        rig.rightWristPivot.rotation.y = 0.14 * tuckBell;
        rig.rightWristPivot.rotation.z = -0.16 * tuckBell;
      }

      const rollShimmer = Math.sin(THREE.MathUtils.clamp((rollSpinP - 0.1) / 0.58, 0, 1) * Math.PI);
      rig.bladeTrailMesh.visible = rollShimmer > 0.05;
      bladeTrailMat.opacity = rollShimmer * bladeTrailBoost * trailVis.coreOpacityScale;
      rig.bladeTrailMesh.scale.set(0.34, 1.06, 0.48);
    } else {
      rig.rightShoulderPivot.rotation.x =
        THREE.MathUtils.lerp(-0.45, -0.36, exitSettle) +
        (rollStyle === 'back' ? -tuckBell * 1.25 : reachCue * 0.45 - tuckBell * 0.72) +
        catchSkid * 0.42;
      rig.rightShoulderPivot.rotation.z =
        THREE.MathUtils.lerp(0.18, 0.18, exitSettle) +
        (rollStyle === 'lateral' ? rollSideSign * 0.32 * tuckBell : -tuckBell * 0.22) +
        catchSkid * 0.16;
      rig.rightElbowPivot.rotation.x =
        THREE.MathUtils.lerp(-0.88, -0.68, exitSettle) - tuckBell * 1.08;
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 16, dt);
      rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 16, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 16, dt);
      bladeTrailMat.opacity = 0;
      rig.bladeTrailMesh.scale.set(1, 1, 1);
    }
    }
  } else if (resolvedState === 'parry') {
    // Crisp, Snappy Souls-like Deflection Flick across Chest
    if (isKatanaEquipped && (rig.isKatanaSheathed || rig.sheathAnimMode !== 'none')) {
      rig.setKatanaSheathed(false, true);
    }
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const flick = p < 0.36 ? p / 0.36 : 1 - Math.pow((p - 0.36) / 0.64, 0.7);
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
      ? 0
      : flick * 0.36;
    rig.slashTrailMesh.scale.setScalar(0.72 + flick * 0.2);
    rig.slashTrailMesh.rotation.set(0.35, THREE.MathUtils.lerp(0.85, -0.95, p), -0.45);
    (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = flick * 0.75;
    rig.bladeTrailMesh.scale.set(1.1, 1.0, 1.0);

    rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, 0.04, flick);
    rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.36, -0.46, flick);
    rig.spinePivot.rotation.z = -0.1 * flick;
    rig.headGroup.rotation.x = -0.08;
    rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.14, 0.26, flick);

    rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.18, -1.52, flick);
    rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.34, 0.58, flick);
    rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-1.05, -0.42, flick);
    rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.4, -0.18, flick);
    rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(0.28, -0.54, flick);

    rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.98, -0.58, flick);
    rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.28, 0.12, flick);
    rig.leftElbowPivot.rotation.x = -1.08;
  } else if (resolvedState === 'guard_break') {
    // Exposed Guard Break Stagger: Arms Flung Wide, Spine Knocked Backward
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const snap = Math.sin(Math.min(1, p * 1.1) * Math.PI);
    rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, -0.38 * snap - 0.08, 16, dt);
    rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0.24 * snap, 16, dt);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.32 * snap, 16, dt);

    rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.78, 18, dt);
    rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -1.12 * snap - 0.2, 18, dt);
    rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.35, 18, dt);

    rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.72, 18, dt);
    rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.14 * snap + 0.2, 18, dt);
    rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.32, 18, dt);
    rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.25, 18, dt);
    rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, 18, dt);
  } else if (resolvedState === 'hit_stagger') {
    // Visceral Hit Reaction Flinch: Sharp Impact Whip -> Grit-Teeth Recovery
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    const shock =
      p < 0.24
        ? Math.sin((p / 0.24) * (Math.PI * 0.5))
        : Math.cos(((p - 0.24) / 0.76) * (Math.PI * 0.5));
    rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, -0.42 * shock + 0.08, 24, dt);
    rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, -0.46 * shock, 24, dt);
    rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.16 * shock, 24, dt);
    rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.22 * shock, 24, dt);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.34 * shock, 24, dt);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.28 * shock, 24, dt);
    rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.52 - shock * 0.25, 22, dt);
    rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.78 * shock - 0.16, 22, dt);
    rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.3 + shock * 0.22, 22, dt);
    rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.78 * shock + 0.16, 22, dt);
    rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.92, 22, dt);
    rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.62, 22, dt);
    rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.22 * shock, 20, dt);
  } else if (resolvedState === 'riposte') {
    // CRITICAL RIPOSTE EXECUTION: Crouch & Coil -> Two-Handed Heart-Pierce Thrust -> Heavy Rip-Out
    if (isKatanaEquipped && (rig.isKatanaSheathed || rig.sheathAnimMode !== 'none')) {
      rig.setKatanaSheathed(false, true);
    }
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    const strikeGlow = p >= 0.25 && p <= 0.8 ? Math.sin(((p - 0.25) / 0.55) * Math.PI) : 0;
    (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = strikeGlow * 0.72;
    rig.bladeTrailMesh.scale.set(1.15, 1.08, 1.0);
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
      ? 0
      : strikeGlow * 0.42;
    rig.slashTrailMesh.scale.setScalar(1.06);

    if (p < 0.28) {
      // Phase 1: Deep coiled two-handed pull-back to hip
      const u = p / 0.28;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.1, 0.24, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0, -0.66, u);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(0, 0.44, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.56, -0.68, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.2, 0.14, u);
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.85, -1.68, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.36, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.52, -0.78, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.24, 0.34, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.88, -1.55, u);
      rig.slashTrailMesh.rotation.set(Math.PI * 0.45, 0, Math.PI * 0.5);
    } else if (p < 0.62) {
      // Phase 2: Violent explosive two-handed forward pierce (Tsuki)
      const u = Math.pow((p - 0.28) / 0.34, 0.65);
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.48, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.66, 0.24, u);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.44, -0.14, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.68, -1.68, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.14, -0.28, u);
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-1.68, -0.04, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.36, 0.52, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.78, -1.58, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.34, 0.38, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-1.55, -0.08, u);
      rig.slashTrailMesh.rotation.set(Math.PI * 0.46, 0, Math.PI * 0.5);
    } else {
      // Phase 3: Heavy diagonal rip-out cleave & stoic settle
      const u = (p - 0.62) / 0.38;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.48, 0.14, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.24, 0.85, Math.min(1, u * 1.4));
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.14, -0.24, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.68, -0.52, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.28, 0.48, Math.sin(u * Math.PI));
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.04, -0.68, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.52, 0.22, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.58, -0.48, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.38, 0.26, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.08, -0.84, u);
      rig.slashTrailMesh.rotation.set(0.22, u * Math.PI * 1.15, -0.35);
    }
  } else if (resolvedState === 'execute_finisher') {
    // CLEAN DECAPITATION FINISHER: Coiled side-draw -> Razor horizontal neck cut -> Stoic Zanshin hold
    if (isKatanaEquipped && (rig.isKatanaSheathed || rig.sheathAnimMode !== 'none')) {
      rig.setKatanaSheathed(false, true);
    }
    const p = THREE.MathUtils.clamp(actionProgress, 0, 1);
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    const cutArc = p >= 0.26 && p <= 0.66 ? Math.sin(((p - 0.26) / 0.40) * Math.PI) : 0;
    bladeTrailMat.opacity = cutArc * 0.96;
    rig.bladeTrailMesh.scale.set(1.32, 1.15, 1.0);
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = cutArc * 0.52;
    rig.slashTrailMesh.scale.setScalar(1.16);

    if (p < 0.28) {
      // Phase 1: Deep coiled horizontal draw behind right hip, leaning down toward target's neck
      const u = p / 0.28;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.56, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0, -0.88, u);
      rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, -0.14, u);
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(0, -0.28, u);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(0, 0.62, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.52, -0.78, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.2, 0.78, u);
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.8, -1.22, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.2, -0.18, u);
      rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(0, 0.75, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.48, -0.85, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.24, 0.52, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.85, -1.18, u);
      rig.slashTrailMesh.rotation.set(0.14, -1.1, 0.12);
    } else if (p < 0.56) {
      // Phase 2: Lightning-fast horizontal decapitation sweep
      const u = Math.pow((p - 0.28) / 0.28, 0.52);
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.56, 0.42, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.88, 1.12, u);
      rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0.18, u);
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.28, -0.18, u);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.62, -0.58, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.78, -1.48, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.78, -0.96, u);
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-1.22, -0.08, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.42, u);
      rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(0.75, -0.62, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.85, -1.04, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.52, -0.45, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-1.18, -0.42, u);
      rig.slashTrailMesh.rotation.set(0.14, THREE.MathUtils.lerp(-1.1, 1.45, u), 0.12);
    } else {
      // Phase 3: Zanshin blade-out pause & rise
      const u = (p - 0.56) / 0.44;
      rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.42, 0.14, u);
      rig.spinePivot.rotation.y = THREE.MathUtils.lerp(1.12, 0.35, u);
      rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.18, 0, u);
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.18, -0.04, u);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.58, -0.18, u);
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.48, -0.58, u);
      rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.96, -0.35, u);
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.08, -0.72, u);
      rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.42, 0.18, u);
      rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(-0.62, -0.12, u);
      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.04, -0.46, u);
      rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.45, 0.22, u);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.42, -0.88, u);
      rig.slashTrailMesh.rotation.set(0.14, 1.45, 0.12);
    }
  } else if (
    resolvedState === 'running_attack' ||
    resolvedState === 'jump_attack' ||
    resolvedState === 'guard_counter' ||
    resolvedState === 'heavy_attack' ||
    (resolvedState === 'light_attack' && swingTimer > 0)
  ) {
    // DEMON SLAYER INSPIRED BASIC KATANA CHOREOGRAPHY + ELDEN RING / DARK SOULS 3 COMBAT MOVES
    if (isKatanaEquipped && (rig.isKatanaSheathed || rig.sheathAnimMode !== 'none')) {
      rig.setKatanaSheathed(false, true);
    }
    rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 24, dt);

    const p = THREE.MathUtils.clamp(
      actionProgress || 1 - swingTimer / Math.max(0.2, swingDuration),
      0,
      1
    );
    const smoothCurve = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };

    if (resolvedState === 'running_attack') {
      // DEMON SLAYER DASH SLASH: Low Coiled Step -> Sweeping Horizon Cut -> Zanshin Recovery
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const activeFlash = p >= 0.22 && p <= 0.7 ? Math.sin(((p - 0.22) / 0.48) * Math.PI) : 0;
      bladeTrailMat.opacity = activeFlash * trailVis.coreOpacityScale;
      rig.bladeTrailMesh.scale.set(1.18, 1.06, 1.0);
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
        ? 0
        : activeFlash * 0.36;
      rig.slashTrailMesh.scale.setScalar(1.04);
      rig.slashTrailMesh.rotation.set(0.18, p * Math.PI * 1.1, 0.25);

      if (hasBladeInHand) {
        usedTwoHandedKatanaIK = true;
        if (p < 0.24) {
          const u = smoothCurve(0, 0.24, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.18, 0.72, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.14, -0.52, u);
          applyTwoHandedKatanaIK(rig, dt, 44, 0.16, 0.26, 0.2, 0.76, -0.16, -0.62, -0.82, 0.06, 0.56);
        } else if (p < 0.6) {
          const u = Math.pow((p - 0.24) / 0.36, 0.54);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.36, 0.24, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.72, -0.78, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.52, 0.54, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            48,
            THREE.MathUtils.lerp(0.16, -0.2, u),
            THREE.MathUtils.lerp(0.26, 0.34, u),
            0.22 + arcZ * 0.24,
            THREE.MathUtils.lerp(0.8, -0.82, u),
            THREE.MathUtils.lerp(-0.12, 0.1, u),
            -0.36 + arcZ * 1.34,
            -0.88 + u * 0.25,
            0.08,
            0.46 - u * 0.75
          );
        } else {
          const u = smoothCurve(0.6, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.78, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.54, 0.18, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.2, 0.03, u),
            THREE.MathUtils.lerp(0.34, 0.33, u),
            THREE.MathUtils.lerp(0.26, 0.38, u),
            THREE.MathUtils.lerp(-0.82, 0.04, u),
            THREE.MathUtils.lerp(0.1, 0.56, u),
            THREE.MathUtils.lerp(0.42, 0.83, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else if (rig.equippedWeapon === 'axe_woodcutter') {
        usedTwoHandedKatanaIK = true;
        if (p < 0.24) {
          const u = smoothCurve(0, 0.24, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.38, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.18, 0.76, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.14, -0.54, u);
          applyTwoHandedAxeIK(rig, dt, 42, 0.18, 0.28, 0.18, 0.78, -0.14, -0.6, -0.82, 0.08, 0.56);
        } else if (p < 0.6) {
          const u = Math.pow((p - 0.24) / 0.36, 0.54);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.38, 0.24, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.76, -0.8, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.14, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.54, 0.54, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            46,
            THREE.MathUtils.lerp(0.18, -0.2, u),
            THREE.MathUtils.lerp(0.28, 0.34, u),
            0.2 + arcZ * 0.24,
            THREE.MathUtils.lerp(0.8, -0.84, u),
            THREE.MathUtils.lerp(-0.12, 0.1, u),
            -0.38 + arcZ * 1.36,
            -0.88 + u * 0.25,
            0.08,
            0.46 - u * 0.76
          );
        } else {
          const u = smoothCurve(0.6, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.8, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.54, 0.18, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.2, 0.04, u),
            THREE.MathUtils.lerp(0.34, 0.32, u),
            THREE.MathUtils.lerp(0.24, 0.36, u),
            THREE.MathUtils.lerp(-0.84, 0.1, u),
            THREE.MathUtils.lerp(0.1, 0.58, u),
            THREE.MathUtils.lerp(0.42, 0.8, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else {
        // Unarmed Katana-Cadence Dash Strike: Low Coil -> Explosive Lunging Straight -> Boxer Guard Zanshin
        (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = activeFlash * 0.34;
        rig.fistAirShockwave.scale.setScalar(0.48 + p * 0.85);
        rig.fistAirShockwave.rotation.z = elapsed * 7.2;
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.26, 0.42, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.14, 0.68, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.1, -0.48, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.9, 0.42, u), 36, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.22, 0.48, u), 36, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.45, -1.68, u), 36, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, -0.15 * u, 32, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.25 * u, 32, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.15, -1.32, u), 32, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.24, 32, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.62, 32, dt);
        } else if (p < 0.56) {
          const u = Math.pow((p - 0.22) / 0.34, 0.5);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.42, 0.26, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.68, -0.78, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.14, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.48, 0.54, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.42, -1.64, u), 48, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.48, -0.22, u), 46, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.68, -0.06, u), 48, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.14, 42, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, -0.28 * u, 42, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.32, -0.76, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.34, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.48, 36, dt);
        } else {
          const u = smoothCurve(0.56, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.26, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.78, 0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.54, -0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.64, -1.12, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.22, 0.24, u), 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.06, -1.52, u), 24, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.14, 0, u), 22, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(-0.28, 0, u), 22, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.76, -1.18, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.34, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.48, -1.58, u), 24, dt);
        }
      }
    } else if (resolvedState === 'jump_attack') {
      // ELDEN RING AERIAL JUMP CLEAVE: High Two-Handed Jodan Raise -> Plunging Overhead Split -> Low Gedan Finish
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const activeFlash = p >= 0.32 && p <= 0.78 ? Math.sin(((p - 0.32) / 0.46) * Math.PI) : 0;
      bladeTrailMat.opacity = activeFlash * trailVis.coreOpacityScale;
      rig.bladeTrailMesh.scale.set(1.24, 1.08, 1.0);
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
        ? 0
        : activeFlash * 0.38;
      rig.slashTrailMesh.scale.setScalar(1.08);
      rig.slashTrailMesh.rotation.set(0.5, 0, 0.2);

      if (hasBladeInHand) {
        usedTwoHandedKatanaIK = true;
        if (p < 0.36) {
          const u = smoothCurve(0, 0.36, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.08, -0.28, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.18, 0.14, u);
          rig.spinePivot.rotation.z = 0;
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.06, -0.16, u);
          applyTwoHandedKatanaIK(rig, dt, 44, 0.05, 0.65, 0.2, 0.04, 0.84, -0.54, 0.0, -0.55, 0.84);
        } else if (p < 0.68) {
          const u = Math.pow((p - 0.36) / 0.32, 0.58);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.28, 0.5, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.14, -0.24, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.16, 0.08, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            48,
            0.04,
            THREE.MathUtils.lerp(0.65, 0.16, u),
            0.22 + arcZ * 0.24,
            0.02,
            THREE.MathUtils.lerp(0.84, -0.76, u),
            -0.25 + arcZ * 1.24,
            0.0,
            -0.84,
            0.54
          );
        } else {
          const u = smoothCurve(0.68, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.5, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.24, -0.22, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.08, -0.06, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            0.03,
            THREE.MathUtils.lerp(0.16, 0.33, u),
            THREE.MathUtils.lerp(0.38, 0.38, u),
            0.04,
            THREE.MathUtils.lerp(-0.76, 0.56, u),
            THREE.MathUtils.lerp(0.64, 0.83, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else if (rig.equippedWeapon === 'axe_woodcutter') {
        usedTwoHandedKatanaIK = true;
        if (p < 0.36) {
          const u = smoothCurve(0, 0.36, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.08, -0.32, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.18, 0.16, u);
          rig.spinePivot.rotation.z = 0;
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.06, -0.18, u);
          applyTwoHandedAxeIK(rig, dt, 42, 0.05, 0.66, 0.18, 0.04, 0.84, -0.54, 0.0, -0.55, 0.84);
        } else if (p < 0.68) {
          const u = Math.pow((p - 0.36) / 0.32, 0.56);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.32, 0.54, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.16, -0.26, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.18, 0.08, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            48,
            0.04,
            THREE.MathUtils.lerp(0.66, 0.14, u),
            0.2 + arcZ * 0.26,
            0.02,
            THREE.MathUtils.lerp(0.84, -0.78, u),
            -0.25 + arcZ * 1.24,
            0.0,
            -0.84,
            0.54
          );
        } else {
          const u = smoothCurve(0.68, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.54, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.26, -0.22, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.08, -0.06, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            0.04,
            THREE.MathUtils.lerp(0.14, 0.32, u),
            THREE.MathUtils.lerp(0.36, 0.36, u),
            0.1,
            THREE.MathUtils.lerp(-0.78, 0.58, u),
            THREE.MathUtils.lerp(0.62, 0.8, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else {
        // Aerial Diving Meteor Smash (Unarmed)
        (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = activeFlash * 0.38;
        rig.fistAirShockwave.scale.setScalar(0.52 + activeFlash * 0.95);
        rig.fistAirShockwave.rotation.z = elapsed * 8.0;
        if (p < 0.34) {
          const u = smoothCurve(0, 0.34, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.06, -0.28, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.14, 0.58, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.12, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.06, -0.16, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0, -0.44, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.05, -2.62, u), 38, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.24, 0.44, u), 38, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.35, -1.18, u), 38, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.95, -1.62, u), 34, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.28, 34, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.24, 34, dt);
        } else if (p < 0.66) {
          const u = Math.pow((p - 0.34) / 0.32, 0.54);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.28, 0.52, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.58, -0.58, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.14, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.16, 0.08, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.44, 0.42, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.62, -0.58, u), 50, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.44, -0.28, u), 48, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.18, -0.1, u), 50, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.24, 42, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.62, -0.78, u), 38, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.34, 38, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.48, 38, dt);
        } else {
          const u = smoothCurve(0.66, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.52, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.58, 0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.08, -0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.42, -0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.58, -1.12, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.28, 0.24, u), 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.1, -1.52, u), 24, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.24, 0, u), 22, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.78, -1.18, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.34, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.48, -1.58, u), 24, dt);
        }
      }
    } else if (resolvedState === 'guard_counter') {
      // ELDEN RING GUARD COUNTER: Heavy Counter Coil -> Explosive Rising Crescent Riposte Slash -> Zanshin
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const activeFlash = p >= 0.18 && p <= 0.68 ? Math.sin(((p - 0.18) / 0.5) * Math.PI) : 0;
      bladeTrailMat.opacity = activeFlash * Math.max(0.55, trailVis.coreOpacityScale);
      rig.bladeTrailMesh.scale.set(1.26, 1.08, 1.0);
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
        ? 0
        : activeFlash * 0.4;
      rig.slashTrailMesh.scale.setScalar(1.1);
      rig.slashTrailMesh.rotation.set(-0.25, -p * Math.PI * 1.15, -0.35);

      if (hasBladeInHand) {
        usedTwoHandedKatanaIK = true;
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.34, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.24, 0.78, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.18, -0.56, u);
          applyTwoHandedKatanaIK(rig, dt, 46, 0.18, 0.2, 0.24, 0.68, -0.58, -0.44, -0.66, 0.72, 0.22);
        } else if (p < 0.58) {
          const u = Math.pow((p - 0.22) / 0.36, 0.52);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.34, -0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.78, -0.68, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.56, 0.5, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            50,
            THREE.MathUtils.lerp(0.18, -0.16, u),
            THREE.MathUtils.lerp(0.2, 0.6, u),
            0.24 + arcZ * 0.22,
            THREE.MathUtils.lerp(0.66, -0.58, u),
            THREE.MathUtils.lerp(-0.54, 0.82, u),
            -0.36 + arcZ * 1.36,
            -0.66,
            0.72,
            0.22
          );
        } else {
          const u = smoothCurve(0.58, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.68, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.5, 0.18, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.16, 0.03, u),
            THREE.MathUtils.lerp(0.6, 0.33, u),
            THREE.MathUtils.lerp(0.26, 0.38, u),
            THREE.MathUtils.lerp(-0.58, 0.04, u),
            THREE.MathUtils.lerp(0.82, 0.56, u),
            THREE.MathUtils.lerp(0.3, 0.83, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else if (rig.equippedWeapon === 'axe_woodcutter') {
        usedTwoHandedKatanaIK = true;
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.24, 0.8, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.18, -0.58, u);
          applyTwoHandedAxeIK(rig, dt, 46, 0.18, 0.2, 0.24, 0.68, -0.58, -0.44, -0.66, 0.72, 0.22);
        } else if (p < 0.58) {
          const u = Math.pow((p - 0.22) / 0.36, 0.52);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.36, -0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.8, -0.7, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.58, 0.52, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            50,
            THREE.MathUtils.lerp(0.18, -0.16, u),
            THREE.MathUtils.lerp(0.2, 0.6, u),
            0.24 + arcZ * 0.22,
            THREE.MathUtils.lerp(0.66, -0.58, u),
            THREE.MathUtils.lerp(-0.54, 0.82, u),
            -0.36 + arcZ * 1.36,
            -0.66,
            0.72,
            0.22
          );
        } else {
          const u = smoothCurve(0.58, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.7, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.52, 0.18, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.16, 0.04, u),
            THREE.MathUtils.lerp(0.6, 0.32, u),
            THREE.MathUtils.lerp(0.26, 0.36, u),
            THREE.MathUtils.lerp(-0.58, 0.1, u),
            THREE.MathUtils.lerp(0.82, 0.58, u),
            THREE.MathUtils.lerp(0.3, 0.8, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else {
        // Explosive Rising Dragon Uppercut Counter (Unarmed)
        (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = activeFlash * 0.38;
        rig.fistAirShockwave.scale.setScalar(0.52 + activeFlash * 0.95);
        rig.fistAirShockwave.rotation.z = elapsed * 8.4;
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.38, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.18, 0.82, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.16, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.14, -0.58, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.2, 0.36, u), 40, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.26, 0.52, u), 40, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.5, -1.62, u), 40, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.3, -1.48, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.26, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.64, 36, dt);
        } else if (p < 0.58) {
          const u = Math.pow((p - 0.22) / 0.36, 0.5);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.38, -0.22, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.82, -0.68, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.16, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.58, 0.5, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.36, -2.28, u), 50, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.52, -0.24, u), 48, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.62, -0.22, u), 50, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, -0.18, 42, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.28, 42, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.48, -0.88, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.34, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.52, 36, dt);
        } else {
          const u = smoothCurve(0.58, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.22, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.68, 0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.5, -0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.28, -1.12, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.24, 0.24, u), 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.22, -1.52, u), 24, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.18, 0, u), 22, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(0.28, 0, u), 22, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.88, -1.18, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.34, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.58, u), 24, dt);
        }
      }
    } else if (resolvedState === 'heavy_attack') {
      // AGGRESSIVE CHARGED HEAVY CLEAVE: Deep Coiled Draw & Peak-Tension Tremor (0..0.40) -> Explosive Earth-Splitting Snap (0.40..0.66) -> Heavy Zanshin Recoil
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      const windupP = Math.min(1, p / 0.40);
      const activeP = p < 0.40 ? 0 : Math.min(1, (p - 0.40) / 0.26);
      const recoverP = p < 0.66 ? 0 : (p - 0.66) / 0.34;
      const activeFlash = p >= 0.36 && p <= 0.80 ? Math.sin(((p - 0.36) / 0.44) * Math.PI) : 0;
      const coilTremor = p < 0.40 && windupP > 0.55 ? Math.sin(elapsed * 64) * 0.022 * ((windupP - 0.55) / 0.45) : 0;

      bladeTrailMat.opacity =
        (p < 0.40 ? 0.14 + windupP * 0.24 : activeFlash * 1.0) * trailVis.coreOpacityScale;
      rig.bladeTrailMesh.scale.set(1.56, 1.28, 1.0);
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
        ? 0
        : activeFlash * 0.42;
      rig.slashTrailMesh.scale.setScalar(1.32);
      rig.slashTrailMesh.rotation.set(0.36, activeP * Math.PI * 1.45 - 0.35, 0.42);

      if (hasBladeInHand) {
        usedTwoHandedKatanaIK = true;
        if (p < 0.40) {
          const ease = windupP * windupP;
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, -0.34, ease) + coilTremor;
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.22, 0.94, ease) + coilTremor * 0.8;
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.16, ease);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.16, -0.68, ease);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.02, -0.14, ease);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            36,
            THREE.MathUtils.lerp(0.03, 0.24, ease),
            THREE.MathUtils.lerp(0.33, 0.68, ease),
            THREE.MathUtils.lerp(0.37, 0.08, ease),
            THREE.MathUtils.lerp(0.04, 0.56, ease),
            THREE.MathUtils.lerp(0.56, 0.94, ease),
            THREE.MathUtils.lerp(0.83, -0.58, ease),
            -0.78,
            -0.68,
            0.22
          );
        } else if (p < 0.66) {
          const snap = Math.pow(activeP, 0.43);
          const arcZ = Math.sin(snap * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.34, 0.62, snap);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.94, -0.98, snap);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.16, -0.22, snap);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.68, 0.66, snap);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.14, 0.16, snap);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            64,
            THREE.MathUtils.lerp(0.24, -0.26, snap),
            THREE.MathUtils.lerp(0.68, 0.08, snap),
            0.12 + arcZ * 0.38,
            THREE.MathUtils.lerp(0.56, -0.96, snap),
            THREE.MathUtils.lerp(0.94, -0.64, snap),
            -0.42 + arcZ * 1.48,
            -0.80,
            -0.66,
            0.22
          );
        } else {
          const u = recoverP * recoverP * (3 - 2 * recoverP);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.62, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.98, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.22, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.66, 0.18, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.16, 0.02, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            20,
            THREE.MathUtils.lerp(-0.26, 0.03, u),
            THREE.MathUtils.lerp(0.08, 0.33, u),
            THREE.MathUtils.lerp(0.32, 0.38, u),
            THREE.MathUtils.lerp(-0.96, 0.04, u),
            THREE.MathUtils.lerp(-0.64, 0.56, u),
            THREE.MathUtils.lerp(0.42, 0.83, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else if (rig.equippedWeapon === 'axe_woodcutter') {
        usedTwoHandedKatanaIK = true;
        if (p < 0.40) {
          const ease = smoothCurve(0, 0.40, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.15, -0.38, ease) + coilTremor;
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.22, 1.02, ease) + coilTremor * 0.8;
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.18, ease);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.18, -0.72, ease);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.02, -0.16, ease);
          applyTwoHandedAxeIK(
            rig,
            dt,
            38,
            THREE.MathUtils.lerp(0.04, 0.24, ease),
            THREE.MathUtils.lerp(0.32, 0.72, ease),
            THREE.MathUtils.lerp(0.36, 0.08, ease),
            THREE.MathUtils.lerp(0.1, 0.56, ease),
            THREE.MathUtils.lerp(0.58, 0.96, ease),
            THREE.MathUtils.lerp(0.8, -0.58, ease),
            -0.78,
            -0.68,
            0.22
          );
        } else if (p < 0.66) {
          const snap = Math.pow(activeP, 0.42);
          const arcZ = Math.sin(snap * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.38, 0.68, snap);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(1.02, -1.04, snap);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.18, -0.24, snap);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.72, 0.68, snap);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.16, 0.18, snap);
          applyTwoHandedAxeIK(
            rig,
            dt,
            64,
            THREE.MathUtils.lerp(0.24, -0.28, snap),
            THREE.MathUtils.lerp(0.72, 0.06, snap),
            0.12 + arcZ * 0.4,
            THREE.MathUtils.lerp(0.56, -0.98, snap),
            THREE.MathUtils.lerp(0.96, -0.66, snap),
            -0.4 + arcZ * 1.5,
            -0.8,
            -0.66,
            0.22
          );
        } else {
          const u = smoothCurve(0.66, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.68, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-1.04, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.24, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.68, 0.18, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.18, 0.02, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            22,
            THREE.MathUtils.lerp(-0.28, 0.04, u),
            THREE.MathUtils.lerp(0.06, 0.32, u),
            THREE.MathUtils.lerp(0.3, 0.36, u),
            THREE.MathUtils.lerp(-0.98, 0.1, u),
            THREE.MathUtils.lerp(-0.66, 0.58, u),
            THREE.MathUtils.lerp(0.42, 0.8, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else {
        // Charged Heavy Devastating Meteor Haymaker (Unarmed) - soft transparent air shockwave
        (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = activeFlash * 0.42;
        rig.fistAirShockwave.scale.setScalar(0.66 + activeFlash * 1.32);
        rig.fistAirShockwave.rotation.z = elapsed * 10.5;
        if (p < 0.40) {
          const ease = smoothCurve(0, 0.40, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.16, -0.26, ease) + coilTremor;
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.2, 1.16, ease) + coilTremor;
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.22, ease);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.16, -0.78, ease);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.12, 0.74, ease), 36, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.24, 0.68, ease), 36, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.86, ease), 36, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, -0.28 * ease, 32, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.38 * ease, 32, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.18, -1.62, ease), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.24, -0.52, ease), 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.58, -1.25, ease), 36, dt);
        } else if (p < 0.66) {
          const snap = Math.pow(activeP, 0.42);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.26, 0.58, snap);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(1.16, -1.18, snap);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.22, -0.24, snap);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.78, 0.7, snap);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.74, -1.92, snap), 64, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.68, -0.44, snap), 60, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.86, -0.02, snap), 64, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.24, 52, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, -0.38, 52, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.62, -0.62, snap), 44, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.42, 44, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.48, 44, dt);
        } else {
          const u = smoothCurve(0.66, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.58, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-1.18, 0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.24, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.7, -0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.92, -1.12, u), 22, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.44, 0.24, u), 22, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.02, -1.52, u), 22, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.24, 0, u), 20, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(-0.38, 0, u), 20, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.62, -1.18, u), 22, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.42, -0.24, u), 22, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.48, -1.58, u), 22, dt);
        }
      }
    } else if (rig.equippedWeapon === 'none') {
      // KATANA-STYLE GROUNDED 4-STEP MARTIAL ARTS CHAIN (3-Phase: Coil Windup -> Explosive Snap -> Zanshin Guard)
      // 1. Direto Cortante (Hip-Whip Straight) -> 2. Cruzado Esquerdo (Horizontal Hook) ->
      // 3. Gancho Ascendente (Mikazuki Uppercut) -> 4. Golpe Martelo Finalizador (Overhand Smash)
      const activeGlow =
        p >= 0.18 && p <= 0.72 ? Math.sin(((p - 0.18) / 0.54) * Math.PI) : 0;
      const stepMod = ((comboStep - 1) % 4) + 1;

      bladeTrailMat.opacity = 0;
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = activeGlow * 0.28;
      rig.slashTrailMesh.scale.setScalar(
        stepMod === 4 ? 0.96 + activeGlow * 0.2 : 0.82 + activeGlow * 0.16
      );
      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = activeGlow * 0.36;
      rig.fistAirShockwave.scale.setScalar(
        (stepMod === 4 ? 0.48 : 0.4) + activeGlow * (stepMod === 4 ? 0.85 : 0.65)
      );
      rig.fistAirShockwave.rotation.z = elapsed * 7.2;

      if (stepMod === 1) {
        // 1. DIRETO CORTANTE (Right Hip-Whip Straight with Tight Chin Guard)
        rig.slashTrailMesh.rotation.set(0.18, -p * Math.PI * 0.95, -0.22);
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, 0.04, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.12, 0.58, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.08, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.12, -0.46, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.12, 0.24, u), 38, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.24, 0.38, u), 38, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.72, u), 38, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.24 * u, 36, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.28, 34, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.22, 34, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.62, 34, dt);
        } else if (p < 0.56) {
          const u = Math.pow((p - 0.22) / 0.34, 0.52);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.04, 0.28, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.58, -0.64, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.08, -0.1, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.46, 0.48, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.24, -1.66, u), 50, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.38, -0.22, u), 48, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.72, -0.05, u), 50, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.14 * u, 44, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, -0.28 * u, 44, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.28, -0.82, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.32, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.56, 36, dt);
        } else {
          const u = smoothCurve(0.56, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.28, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.64, -0.24, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.1, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.48, 0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.66, -1.14, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.22, 0.24, u), 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.05, -1.54, u), 24, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.14, 0, u), 24, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(-0.28, 0, u), 24, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.82, -1.18, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.32, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.58, 24, dt);
        }
      } else if (stepMod === 2) {
        // 2. CRUZADO ESQUERDO (Left Sweeping Hook mirroring Suihei-giri)
        rig.slashTrailMesh.rotation.set(-0.12, p * Math.PI * 1.05, 0.24);
        if (p < 0.2) {
          const u = smoothCurve(0, 0.2, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.24, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.36, -0.74, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, -0.08, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.26, 0.56, u);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.18, 0.16, u), 40, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.24, -0.56, u), 40, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.58, -1.35, u), 40, dt);
          rig.leftWristPivot.rotation.y = damp(rig.leftWristPivot.rotation.y, -0.22 * u, 36, dt);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.26, 34, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.22, 34, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -1.62, 34, dt);
        } else if (p < 0.54) {
          const u = Math.pow((p - 0.2) / 0.34, 0.52);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.2, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.74, 0.74, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.08, 0.1, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.56, -0.54, u);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.16, -1.52, u), 52, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.56, 0.42, u), 50, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.35, -0.78, u), 48, dt);
          rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.16 * u, 44, dt);
          rig.leftWristPivot.rotation.y = damp(rig.leftWristPivot.rotation.y, 0.28 * u, 44, dt);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.26, -0.92, u), 36, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.28, 36, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -1.56, 36, dt);
        } else {
          const u = smoothCurve(0.54, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.16, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.74, 0.18, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.1, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.54, -0.1, u);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.16, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.42, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.78, -1.58, u), 24, dt);
          rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, THREE.MathUtils.lerp(0.16, 0, u), 24, dt);
          rig.leftWristPivot.rotation.y = damp(rig.leftWristPivot.rotation.y, THREE.MathUtils.lerp(0.28, 0, u), 24, dt);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.92, -1.12, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.24, 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -1.52, 24, dt);
        }
      } else if (stepMod === 3) {
        // 3. GANCHO CRESCENTE (Mikazuki Rising Right Uppercut)
        rig.slashTrailMesh.rotation.set(-0.32, -p * Math.PI * 1.1, -0.35);
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.36, 0.8, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.24, -0.58, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.1, 0.38, u), 40, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.24, 0.44, u), 40, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.58, u), 40, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.32, 34, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.24, 34, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.62, 34, dt);
        } else if (p < 0.56) {
          const u = Math.pow((p - 0.22) / 0.34, 0.54);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.36, -0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.8, -0.56, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.14, -0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.58, 0.44, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.38, -2.14, u), 52, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.44, -0.22, u), 48, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.58, -0.34, u), 52, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, -0.16 * u, 42, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0.24 * u, 42, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.32, -0.86, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.32, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.54, 36, dt);
        } else {
          const u = smoothCurve(0.56, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.56, -0.18, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.12, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.44, 0.16, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.14, -1.12, u), 24, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.22, 0.24, u), 24, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.34, -1.52, u), 24, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.16, 0, u), 24, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(0.24, 0, u), 24, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.86, -1.18, u), 24, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.32, -0.24, u), 24, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.58, 24, dt);
        }
      } else {
        // 4. FINALIZADOR (Overhand Meteor Haymaker Smash mirroring Tenchi-giri)
        rig.slashTrailMesh.rotation.set(0.5, p * Math.PI * 1.25, 0.34);
        if (p < 0.3) {
          const u = smoothCurve(0, 0.3, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.1, -0.26, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.16, 0.64, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.14, -0.46, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.12, -2.66, u), 36, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.24, 0.42, u), 36, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.52, -1.18, u), 36, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.18, -1.62, u), 34, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.28, 34, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.32, 34, dt);
        } else if (p < 0.6) {
          const u = Math.pow((p - 0.3) / 0.3, 0.54);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.26, 0.48, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.64, -0.68, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.14, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.46, 0.48, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.66, -0.52, u), 52, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.42, -0.32, u), 50, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.18, -0.06, u), 52, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.22 * u, 44, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, -0.28 * u, 44, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.62, -0.8, u), 36, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.34, 36, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.48, 36, dt);
        } else {
          const u = smoothCurve(0.6, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.48, 0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.68, 0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.14, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.48, -0.18, u);
          rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.52, -1.12, u), 22, dt);
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.32, 0.24, u), 22, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-0.06, -1.52, u), 22, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.22, 0, u), 22, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, THREE.MathUtils.lerp(-0.28, 0, u), 22, dt);
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.8, -1.18, u), 22, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.34, -0.24, u), 22, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.58, 22, dt);
        }
      }
    } else if (rig.equippedWeapon === 'axe_woodcutter') {
      // KATANA-STYLE TWO-HANDED GREATAXE 4-STEP CHAIN (Zero-GC 2-Bone IK):
      // 1. Corte Diagonal (Kesa) -> 2. Corte Horizontal (Suihei) -> 3. Corte Crescente (Mikazuki) -> 4. Machadada Finalizadora (Jodan -> Gedan)
      const activeGlow =
        p >= 0.18 && p <= 0.74 ? Math.sin(((p - 0.18) / 0.56) * Math.PI) : 0;

      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      bladeTrailMat.opacity = 0;
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = activeGlow * 0.38;
      rig.slashTrailMesh.scale.setScalar(
        comboStep === 4 ? 1.06 + activeGlow * 0.18 : 0.9 + activeGlow * 0.14
      );

      usedTwoHandedKatanaIK = true;
      const stepMod = ((comboStep - 1) % 4) + 1;

      if (stepMod === 1) {
        // 1. CORTE DIAGONAL DE MACHADO (Kesa-giri com Peso e Precisão)
        rig.slashTrailMesh.rotation.set(0.32, -p * Math.PI * 1.15, 0.42);
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.14, -0.1, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.2, 0.62, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.09, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.18, -0.46, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            38,
            THREE.MathUtils.lerp(0.04, 0.2, u),
            THREE.MathUtils.lerp(0.32, 0.58, u),
            THREE.MathUtils.lerp(0.36, 0.14, u),
            THREE.MathUtils.lerp(0.1, 0.36, u),
            THREE.MathUtils.lerp(0.58, 0.86, u),
            THREE.MathUtils.lerp(0.8, -0.34, u),
            -0.68,
            -0.64,
            0.35
          );
        } else if (p < 0.56) {
          const u = Math.pow((p - 0.22) / 0.34, 0.54);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.1, 0.32, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.62, -0.66, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.09, -0.11, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.46, 0.48, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            50,
            THREE.MathUtils.lerp(0.2, -0.16, u),
            THREE.MathUtils.lerp(0.58, 0.16, u),
            0.16 + arcZ * 0.28,
            THREE.MathUtils.lerp(0.38, -0.74, u),
            THREE.MathUtils.lerp(0.84, -0.54, u),
            -0.18 + arcZ * 1.18,
            -0.74,
            -0.64,
            0.22
          );
        } else {
          const u = smoothCurve(0.68, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.32, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.66, -0.24, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.11, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.48, 0.18, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.16, -0.04, u),
            THREE.MathUtils.lerp(0.16, 0.26, u),
            THREE.MathUtils.lerp(0.32, 0.35, u),
            THREE.MathUtils.lerp(-0.74, -0.22, u),
            THREE.MathUtils.lerp(-0.54, 0.36, u),
            THREE.MathUtils.lerp(0.42, 0.85, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else if (stepMod === 2) {
        // 2. VARREDURA HORIZONTAL DE MACHADO (Suihei-giri Esquerda -> Direita)
        rig.slashTrailMesh.rotation.set(-0.08, p * Math.PI * 1.25, 0.14);
        if (p < 0.2) {
          const u = smoothCurve(0, 0.2, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.25, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.42, -0.78, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, -0.09, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.32, 0.58, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            40,
            THREE.MathUtils.lerp(-0.1, -0.2, u),
            THREE.MathUtils.lerp(0.24, 0.32, u),
            THREE.MathUtils.lerp(0.32, 0.24, u),
            THREE.MathUtils.lerp(-0.62, -0.82, u),
            THREE.MathUtils.lerp(-0.22, -0.04, u),
            THREE.MathUtils.lerp(0.2, -0.56, u),
            0.92,
            0.04,
            0.38
          );
        } else if (p < 0.54) {
          const u = Math.pow((p - 0.2) / 0.34, 0.54);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.25, 0.19, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.78, 0.76, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.09, 0.11, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.58, -0.56, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            50,
            THREE.MathUtils.lerp(-0.2, 0.18, u),
            THREE.MathUtils.lerp(0.32, 0.35, u),
            0.24 + arcZ * 0.22,
            THREE.MathUtils.lerp(-0.84, 0.84, u),
            0.04,
            -0.38 + arcZ * 1.38,
            0.86 - u * 1.1,
            0.04,
            0.46 + arcZ * 0.45
          );
        } else {
          const u = smoothCurve(0.68, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.19, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.76, 0.12, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.11, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.56, -0.06, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(0.18, 0.08, u),
            THREE.MathUtils.lerp(0.35, 0.32, u),
            THREE.MathUtils.lerp(0.28, 0.36, u),
            THREE.MathUtils.lerp(0.82, 0.32, u),
            THREE.MathUtils.lerp(0.06, 0.44, u),
            THREE.MathUtils.lerp(0.48, 0.84, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else if (stepMod === 3) {
        // 3. GANCHO CRESCENTE DE MACHADO (Mikazuki-giri Ascendente)
        rig.slashTrailMesh.rotation.set(-0.26, -p * Math.PI * 1.15, -0.34);
        if (p < 0.22) {
          const u = smoothCurve(0, 0.22, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.42, 0.82, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.3, -0.6, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            40,
            THREE.MathUtils.lerp(0.14, 0.17, u),
            THREE.MathUtils.lerp(0.32, 0.2, u),
            THREE.MathUtils.lerp(0.3, 0.24, u),
            THREE.MathUtils.lerp(0.62, 0.66, u),
            THREE.MathUtils.lerp(-0.18, -0.56, u),
            THREE.MathUtils.lerp(0.24, -0.48, u),
            -0.64,
            0.72,
            0.24
          );
        } else if (p < 0.56) {
          const u = Math.pow((p - 0.22) / 0.34, 0.55);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.36, -0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.82, -0.56, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, -0.11, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.6, 0.46, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            50,
            THREE.MathUtils.lerp(0.17, -0.14, u),
            THREE.MathUtils.lerp(0.2, 0.58, u),
            0.24 + arcZ * 0.22,
            THREE.MathUtils.lerp(0.64, -0.54, u),
            THREE.MathUtils.lerp(-0.52, 0.8, u),
            -0.36 + arcZ * 1.34,
            -0.64,
            0.72,
            0.24
          );
        } else {
          const u = smoothCurve(0.68, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.1, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.56, -0.2, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.11, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.46, 0.16, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.14, 0.03, u),
            THREE.MathUtils.lerp(0.58, 0.42, u),
            THREE.MathUtils.lerp(0.26, 0.36, u),
            THREE.MathUtils.lerp(-0.54, -0.04, u),
            THREE.MathUtils.lerp(0.8, 0.64, u),
            THREE.MathUtils.lerp(0.26, 0.76, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      } else {
        // 4. MACHADADA FINALIZADORA (Tenchi-giri / Racha-Tronco Vertical em Guarda Baixa)
        rig.slashTrailMesh.rotation.set(0.56, p * Math.PI * 0.85, 0.08);
        if (p < 0.3) {
          const u = smoothCurve(0, 0.3, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.08, -0.34, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.16, 0.16, u);
          rig.spinePivot.rotation.z = 0;
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.14, -0.14, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            36,
            THREE.MathUtils.lerp(0.03, 0.05, u),
            THREE.MathUtils.lerp(0.4, 0.66, u),
            THREE.MathUtils.lerp(0.32, 0.2, u),
            0.04,
            THREE.MathUtils.lerp(0.68, 0.84, u),
            THREE.MathUtils.lerp(0.35, -0.54, u),
            0.0,
            -0.55,
            0.84
          );
        } else if (p < 0.6) {
          const u = Math.pow((p - 0.3) / 0.3, 0.55);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.34, 0.52, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.16, -0.26, u);
          rig.spinePivot.rotation.z = 0;
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.14, 0.18, u);
          applyTwoHandedAxeIK(
            rig,
            dt,
            52,
            THREE.MathUtils.lerp(0.05, 0.02, u),
            THREE.MathUtils.lerp(0.66, 0.14, u),
            0.2 + arcZ * 0.26,
            0.02,
            THREE.MathUtils.lerp(0.84, -0.78, u),
            -0.25 + arcZ * 1.24,
            0.0,
            -0.84,
            0.54
          );
        } else {
          const u = smoothCurve(0.76, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.52, 0.15, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.26, -0.22, u);
          rig.spinePivot.rotation.z = 0;
          rig.headGroup.rotation.y = 0.18;
          applyTwoHandedAxeIK(
            rig,
            dt,
            22,
            0.04,
            THREE.MathUtils.lerp(0.14, 0.32, u),
            0.36,
            0.1,
            THREE.MathUtils.lerp(-0.78, 0.58, u),
            THREE.MathUtils.lerp(0.62, 0.8, u),
            -0.18,
            -0.68,
            0.71
          );
        }
      }
    } else {
      // KIMETSU NO YAIBA TWO-HANDED NICHIRIN KATANA 4-STEP SWORDSMANSHIP CHAIN:
      // 1. Kesa-giri (Wide Descending Diagonal: High-Right -> Low-Left)
      // 2. Gyaku-Kesa (Ascending Cross-Diagonal with Body Rotation: Low-Left -> High-Right)
      // 3. Suihei-giri (Blazing Wide Horizontal Waist Sweep with Hip-Pivot: Far-Right -> Far-Left)
      // 4. Tenchi-Kesa Finisher (High-Amplitude Overhead Lunging Cleave: High-Left/Jodan -> Grounded Low-Right)
      const stepMod = ((comboStep - 1) % 4) + 1;
      const glowStart = stepMod === 4 ? 0.26 : 0.18;
      const glowEnd = stepMod === 4 ? 0.76 : 0.68;
      const activeGlow =
        p >= glowStart && p <= glowEnd
          ? Math.sin(((p - glowStart) / (glowEnd - glowStart)) * Math.PI)
          : 0;

      (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
      bladeTrailMat.opacity = activeGlow * trailVis.coreOpacityScale;
      rig.bladeTrailMesh.scale.set(
        1.04 + activeGlow * (stepMod === 4 ? 0.36 : stepMod === 3 ? 0.26 : 0.22),
        1.04 + activeGlow * 0.1,
        1.0
      );
      (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = isKatanaEquipped
        ? 0
        : activeGlow * 0.38;
      rig.slashTrailMesh.scale.setScalar(
        stepMod === 4 ? 1.06 + activeGlow * 0.2 : 0.9 + activeGlow * 0.14
      );

      usedTwoHandedKatanaIK = true;

      if (stepMod === 1) {
        // 1. KESA-GIRI — Coiled Hassō/Jodan Wind-up -> Wide Descending Diagonal High-Right (+X,+Y) -> Low-Left (-X,-Y)
        if (p < 0.23) {
          const u = smoothCurve(0, 0.23, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.1, -0.12, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.16, 0.66, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0, 0.1, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.12, -0.5, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.0, 0.08, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            40,
            THREE.MathUtils.lerp(0.04, 0.22, u),
            THREE.MathUtils.lerp(0.34, 0.6, u),
            THREE.MathUtils.lerp(0.36, 0.15, u),
            THREE.MathUtils.lerp(0.06, 0.42, u),
            THREE.MathUtils.lerp(0.56, 0.92, u),
            THREE.MathUtils.lerp(0.82, -0.36, u),
            -0.68,
            -0.64,
            0.35
          );
        } else if (p < 0.55) {
          const u = Math.pow((p - 0.23) / 0.32, 0.46);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.12, 0.32, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.66, -0.7, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.1, -0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.5, 0.52, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.08, -0.14, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            56,
            THREE.MathUtils.lerp(0.22, -0.18, u),
            THREE.MathUtils.lerp(0.6, 0.16, u),
            0.16 + arcZ * 0.3,
            THREE.MathUtils.lerp(0.42, -0.8, u),
            THREE.MathUtils.lerp(0.9, -0.56, u),
            -0.22 + arcZ * 1.28,
            -0.74,
            -0.64,
            0.22
          );
        } else {
          const u = smoothCurve(0.67, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.32, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.7, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.12, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.52, 0.16, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.14, 0, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.18, -0.05, u),
            THREE.MathUtils.lerp(0.16, 0.28, u),
            THREE.MathUtils.lerp(0.32, 0.36, u),
            THREE.MathUtils.lerp(-0.8, -0.22, u),
            THREE.MathUtils.lerp(-0.56, 0.36, u),
            THREE.MathUtils.lerp(0.44, 0.88, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else if (stepMod === 2) {
        // 2. GYAKU-KESA — Coiled Low-Left Gather -> Explosive Ascending Cross-Diagonal Low-Left (-X,-Y) -> High-Right (+X,+Y)
        if (p < 0.21) {
          const u = smoothCurve(0, 0.21, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.24, 0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.56, -0.84, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.08, -0.13, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.42, 0.62, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.08, -0.16, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            44,
            THREE.MathUtils.lerp(-0.16, -0.22, u),
            THREE.MathUtils.lerp(0.18, 0.16, u),
            THREE.MathUtils.lerp(0.32, 0.22, u),
            THREE.MathUtils.lerp(-0.74, -0.84, u),
            THREE.MathUtils.lerp(-0.46, -0.58, u),
            THREE.MathUtils.lerp(0.28, -0.44, u),
            0.66,
            0.7,
            0.26
          );
        } else if (p < 0.53) {
          const u = Math.pow((p - 0.21) / 0.32, 0.45);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.36, -0.18, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.84, 0.78, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.13, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.62, -0.56, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.16, 0.14, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            58,
            THREE.MathUtils.lerp(-0.22, 0.2, u),
            THREE.MathUtils.lerp(0.16, 0.62, u),
            0.22 + arcZ * 0.26,
            THREE.MathUtils.lerp(-0.84, 0.78, u),
            THREE.MathUtils.lerp(-0.56, 0.9, u),
            -0.36 + arcZ * 1.4,
            0.66,
            0.7,
            0.26
          );
        } else {
          const u = smoothCurve(0.65, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.18, 0.12, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.78, 0.18, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.56, -0.12, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.14, 0, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(0.2, 0.08, u),
            THREE.MathUtils.lerp(0.62, 0.36, u),
            THREE.MathUtils.lerp(0.28, 0.36, u),
            THREE.MathUtils.lerp(0.78, 0.24, u),
            THREE.MathUtils.lerp(0.9, 0.48, u),
            THREE.MathUtils.lerp(0.38, 0.84, u),
            0.22,
            -0.78,
            0.58
          );
        }
      } else if (stepMod === 3) {
        // 3. SUIHEI-GIRI — Taut Low Right-Flank Hip-Coil -> Lightning Wide Horizontal Sweep Far-Right (+X) -> Far-Left (-X)
        if (p < 0.21) {
          const u = smoothCurve(0, 0.21, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.1, 0.28, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.54, 0.9, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.06, 0.11, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.38, -0.66, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.04, -0.12, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            46,
            THREE.MathUtils.lerp(0.16, 0.22, u),
            THREE.MathUtils.lerp(0.46, 0.28, u),
            THREE.MathUtils.lerp(0.28, 0.2, u),
            THREE.MathUtils.lerp(0.68, 0.88, u),
            THREE.MathUtils.lerp(0.48, 0.08, u),
            THREE.MathUtils.lerp(0.24, -0.54, u),
            -0.92,
            0.06,
            0.38
          );
        } else if (p < 0.52) {
          const u = Math.pow((p - 0.21) / 0.31, 0.44);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.28, 0.2, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.9, -0.84, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.11, -0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.66, 0.6, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.12, -0.06, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            60,
            THREE.MathUtils.lerp(0.22, -0.22, u),
            THREE.MathUtils.lerp(0.28, 0.32, u),
            0.22 + arcZ * 0.26,
            THREE.MathUtils.lerp(0.88, -0.9, u),
            THREE.MathUtils.lerp(0.08, 0.14, u),
            -0.46 + arcZ * 1.48,
            -0.88 + u * 1.15,
            0.06,
            0.44 + arcZ * 0.45
          );
        } else {
          const u = smoothCurve(0.64, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.12, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.84, -0.22, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.12, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.6, 0.16, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.06, 0, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(-0.22, -0.04, u),
            THREE.MathUtils.lerp(0.32, 0.34, u),
            THREE.MathUtils.lerp(0.28, 0.36, u),
            THREE.MathUtils.lerp(-0.9, -0.14, u),
            THREE.MathUtils.lerp(0.14, 0.56, u),
            THREE.MathUtils.lerp(0.42, 0.82, u),
            0.14,
            -0.82,
            0.56
          );
        }
      } else {
        // 4. TENCHI-KESA FINISHER — High-Amplitude Overhead Jodan Coil -> Explosive Lunging Steep Cleave High-Left (-X,+Y) -> Grounded Low-Right (+X,-Y)
        if (p < 0.3) {
          const u = smoothCurve(0, 0.3, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.16, -0.36, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.5, -0.46, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.06, -0.1, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.38, 0.34, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.04, 0.18, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            40,
            THREE.MathUtils.lerp(-0.14, -0.1, u),
            THREE.MathUtils.lerp(0.36, 0.68, u),
            THREE.MathUtils.lerp(0.3, 0.18, u),
            THREE.MathUtils.lerp(-0.48, -0.26, u),
            THREE.MathUtils.lerp(0.42, 0.94, u),
            THREE.MathUtils.lerp(0.34, -0.58, u),
            0.34,
            -0.54,
            0.78
          );
        } else if (p < 0.6) {
          const u = Math.pow((p - 0.3) / 0.3, 0.45);
          const arcZ = Math.sin(u * Math.PI);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(-0.36, 0.5, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.46, 0.58, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(-0.1, 0.12, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.34, -0.42, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(0.18, -0.22, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            60,
            THREE.MathUtils.lerp(-0.1, 0.14, u),
            THREE.MathUtils.lerp(0.68, 0.12, u),
            0.18 + arcZ * 0.32,
            THREE.MathUtils.lerp(-0.26, 0.52, u),
            THREE.MathUtils.lerp(0.94, -0.82, u),
            -0.38 + arcZ * 1.44,
            0.42,
            -0.78,
            0.46
          );
        } else {
          const u = smoothCurve(0.75, 1.0, p);
          rig.spinePivot.rotation.x = THREE.MathUtils.lerp(0.5, 0.14, u);
          rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.58, 0.12, u);
          rig.spinePivot.rotation.z = THREE.MathUtils.lerp(0.12, 0, u);
          rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.42, -0.1, u);
          rig.headGroup.rotation.x = THREE.MathUtils.lerp(-0.22, 0, u);
          applyTwoHandedKatanaIK(
            rig,
            dt,
            24,
            THREE.MathUtils.lerp(0.14, 0.04, u),
            THREE.MathUtils.lerp(0.12, 0.33, u),
            THREE.MathUtils.lerp(0.38, 0.36, u),
            THREE.MathUtils.lerp(0.52, 0.06, u),
            THREE.MathUtils.lerp(-0.82, 0.56, u),
            THREE.MathUtils.lerp(0.56, 0.83, u),
            0.14,
            -0.82,
            0.56
          );
        }
      }
    }
  } else if (rig.sheathAnimMode !== 'none' && rig.sheathAnimTimer > 0 && !isGuarding) {
    // SMOOTH MULTI-PHASE ANIME KATANA DRAW (BATTOJUTSU) & SHEATH (CHIBURI + NOTO)
    // Layered cleanly over lower-body locomotion so players can draw/sheath seamlessly while moving!
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;

    rig.sheathAnimTimer = Math.max(0, rig.sheathAnimTimer - dt);
    const p = 1 - rig.sheathAnimTimer / Math.max(0.1, rig.sheathAnimDuration);
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };

    const runLeanOffset = isMoving ? (isSprinting ? 0.26 : 0.1) : 0;

    if (rig.sheathAnimMode === 'drawing') {
      // Handoff at exact moment right hand grips hilt & pulls past Koiguchi
      const bladePulled = p >= 0.34;
      rig.katanaGroup.visible = bladePulled;
      rig.sheathedKatanaGroup.visible = !bladePulled;
      rig.bladeTrailMesh.visible = bladePulled;

      const trailShimmer = bladePulled ? Math.sin(smoothstep(0.34, 0.85, p) * Math.PI) * 0.44 : 0;
      (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = trailShimmer;
      rig.bladeTrailMesh.scale.set(1.0 + trailShimmer * 0.35, 1.0, 1.0);

      if (p < 0.34) {
        // Phase 1: Iaijutsu reach across torso to left waist hilt; left hand steadies koiguchi mouth
        const u = smoothstep(0, 0.34, p);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, runLeanOffset + 0.18 * u, 16, dt);
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, -0.34 * u, 16, dt);
        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.08 * u, 14, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.06 * u, 14, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.26 * u, 14, dt);

        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.32 * u, 18, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.06 * u - 0.04, 18, dt);
        rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.32 * u - 0.15, 18, dt);

        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.42 * u, 18, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.78 * u, 18, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.48 * u - 0.1, 18, dt);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.28 * u, 18, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 18, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -0.18 * u, 18, dt);
      } else if (p < 0.78) {
        // Phase 2: Crisp sweeping upward/outward draw arc along sheath axis
        const u = smoothstep(0.34, 0.78, p);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          runLeanOffset + THREE.MathUtils.lerp(0.18, 0.08, u),
          18,
          dt
        );
        rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.34, 0.28, u);
        rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.26, -0.14, u);

        rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.32, 0.14, u);
        rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.02, -0.2, u);
        rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.47, -0.45, u);

        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.42, -0.52, u);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.78, 0.64, u);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.58, -0.28, u);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.28, -0.12, u);
        rig.rightWristPivot.rotation.y = 0;
        rig.rightWristPivot.rotation.z = -0.3 * Math.sin(u * Math.PI);
      } else {
        // Phase 3: Smooth settle into active stance (ready idle or Demon Slayer anime sprint)
        const u = smoothstep(0.78, 1.0, p);
        const targetShoulderX = isMoving && isSprinting ? 0.94 : -0.2;
        const targetShoulderZ = isMoving && isSprinting ? 0.4 : 0.14;
        const targetElbowX = isMoving && isSprinting ? -0.18 : -0.46;
        const targetWristX = isMoving && isSprinting ? 1.48 : 0;
        const targetWristY = isMoving && isSprinting ? 0.3 : 0;

        rig.spinePivot.rotation.x = THREE.MathUtils.lerp(
          runLeanOffset + 0.08,
          isMoving && isSprinting ? 0.54 : 0.04,
          u
        );
        rig.spinePivot.rotation.y = THREE.MathUtils.lerp(
          0.28,
          isMoving && isSprinting ? -0.24 : 0.04,
          u
        );
        rig.headGroup.rotation.y = THREE.MathUtils.lerp(
          -0.14,
          isMoving && isSprinting ? 0.18 : 0,
          u
        );
        rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(
          0.14,
          isMoving && isSprinting ? -0.68 : 0.02,
          u
        );
        rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(
          -0.2,
          isMoving && isSprinting ? -0.28 : -0.14,
          u
        );
        rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(
          -0.45,
          isMoving && isSprinting ? -1.32 : -0.35,
          u
        );

        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.52, targetShoulderX, u);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.64, targetShoulderZ, u);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.28, targetElbowX, u);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(-0.12, targetWristX, u);
        rig.rightWristPivot.rotation.y = THREE.MathUtils.lerp(0, targetWristY, u);
        rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(
          0,
          isMoving && isSprinting ? -0.12 : 0,
          u
        );
      }
    } else {
      // SHEATHING ('sheathing'): Phase 1 Chiburi Flick -> Phase 2 Noto Guide into Koiguchi -> Phase 3 Release
      const inScabbard = p >= 0.72;
      rig.katanaGroup.visible = !inScabbard;
      rig.sheathedKatanaGroup.visible = inScabbard;
      rig.bladeTrailMesh.visible = !inScabbard;

      const chiburiGlow = p < 0.32 ? Math.sin((p / 0.32) * Math.PI) * 0.34 : 0;
      (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = chiburiGlow;

      if (p < 0.28) {
        // Phase 1: Classic Chiburi side flick while left hand readies scabbard mouth
        const u = smoothstep(0, 0.28, p);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, runLeanOffset + 0.08 * u, 16, dt);
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0.2 * u, 16, dt);

        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.3 * u, 16, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.05 * u - 0.06, 16, dt);
        rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.32 * u - 0.14, 16, dt);

        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.82 * u, 16, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.58 * u + 0.1, 16, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.26 * u - 0.14, 16, dt);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.15 * u, 16, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, 16, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0.2 * u, 16, dt);
      } else if (p < 0.72) {
        // Phase 2: Noto — angle tip smoothly down-backward & slide katana into Koiguchi at left hip
        const u = smoothstep(0.28, 0.72, p);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, runLeanOffset + 0.16 * u, 16, dt);
        rig.spinePivot.rotation.y = THREE.MathUtils.lerp(0.2, -0.32, u);
        rig.headGroup.rotation.y = THREE.MathUtils.lerp(-0.1, 0.22, u);

        rig.leftShoulderPivot.rotation.x = -0.32;
        rig.leftShoulderPivot.rotation.z = 0.02;
        rig.leftElbowPivot.rotation.x = -0.44;

        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.82, -0.44, u);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.68, -0.76, u);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.4, -0.5, u);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(0.15, 2.38, u);
        rig.rightWristPivot.rotation.y = THREE.MathUtils.lerp(0, -0.14, u);
        rig.rightWristPivot.rotation.z = THREE.MathUtils.lerp(0.2, 0, u);
      } else {
        // Phase 3: Crisp Tsuba lock & relaxed release of both arms
        const u = smoothstep(0.72, 1.0, p);
        rig.spinePivot.rotation.x = THREE.MathUtils.lerp(runLeanOffset + 0.16, runLeanOffset + 0.03, u);
        rig.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.32, 0.04, u);
        rig.headGroup.rotation.y = THREE.MathUtils.lerp(0.22, 0, u);

        rig.leftShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.32, 0.04, u);
        rig.leftShoulderPivot.rotation.z = THREE.MathUtils.lerp(0.02, -0.12, u);
        rig.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.44, -0.28, u);

        rig.rightShoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.44, 0.04, u);
        rig.rightShoulderPivot.rotation.z = THREE.MathUtils.lerp(-0.76, 0.12, u);
        rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(-0.5, -0.28, u);
        rig.rightWristPivot.rotation.x = THREE.MathUtils.lerp(2.38, 0, u);
        rig.rightWristPivot.rotation.y = THREE.MathUtils.lerp(-0.14, 0, u);
        rig.rightWristPivot.rotation.z = 0;
      }
    }

    if (rig.sheathAnimTimer <= 0) {
      rig.sheathAnimMode = 'none';
      rig.setKatanaSheathed(rig.isKatanaSheathed, true);
    }
  } else {
    (rig.slashTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    rig.bladeTrailMesh.scale.set(1, 1, 1);
    (rig.fistAirShockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    if (!(isMoving && isSprinting && hasBladeInHand)) {
      rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0, k, dt);
      rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, 0, k, dt);
    }

    if (isGuarding || resolvedState === 'guard_recoil') {
      const recoil =
        guardRecoilTimer > 0 ? Math.sin((guardRecoilTimer / 0.22) * Math.PI) : 0;
      rig.guardShieldMesh.rotation.y = elapsed * 1.3;
      const guardPulse = Math.sin(elapsed * 3.4) * 0.015;

      if (hasBladeInHand) {
        // AUTHENTIC SAMURAI TWO-HANDED KATANA GUARD (Yoko / Kasumi Cross-Body Deflection):
        // Steel katana raised diagonally across chest & head with BOTH hands firmly locked onto the tsuka,
        // cutting edge facing forward (+Z) to catch incoming Oni strikes on the blade!
        usedTwoHandedKatanaIK = true;
        rig.spinePivot.scale.set(1, 1, 1);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.18 + guardPulse - recoil * 0.24,
          15,
          dt
        );
        rig.spinePivot.rotation.y = damp(
          rig.spinePivot.rotation.y,
          -0.22 + recoil * 0.24,
          15,
          dt
        );
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.04 - recoil * 0.08, 15, dt);
        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.08, 15, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.08 - recoil * 0.12, 15, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.2 - recoil * 0.14, 15, dt);
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 15, dt);

        applyTwoHandedKatanaIK(
          rig,
          dt,
          18,
          0.055 - recoil * 0.025,
          0.425 + guardPulse * 0.4 - recoil * 0.035,
          0.345 - recoil * 0.085,
          0.74,
          0.65 - recoil * 0.16,
          0.16 - recoil * 0.08,
          -0.22,
          0.18,
          0.96
        );
      } else if (hasWeaponInHand) {
        // Woodcutter Axe Two-Handed Brace Guard (Katana-style diagonal parry frame + recoil)
        usedTwoHandedKatanaIK = true;
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.16 + guardPulse - recoil * 0.24,
          15,
          dt
        );
        rig.spinePivot.rotation.y = damp(
          rig.spinePivot.rotation.y,
          -0.22 + recoil * 0.24,
          15,
          dt
        );
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.04 - recoil * 0.08, 15, dt);
        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.08, 15, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.08 - recoil * 0.12, 15, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.2 - recoil * 0.14, 15, dt);
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 15, dt);
        applyTwoHandedAxeIK(
          rig,
          dt,
          18,
          0.055 - recoil * 0.025,
          0.425 + guardPulse * 0.4 - recoil * 0.035,
          0.345 - recoil * 0.085,
          0.74,
          0.65 - recoil * 0.16,
          0.16 - recoil * 0.08,
          -0.22,
          0.18,
          0.96
        );
      } else {
        // Tight Martial Arts Boxer Guard + Recoil
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.22 + guardPulse - recoil * 0.26,
          14,
          dt
        );
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0.18, 14, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.14, 14, dt);
        rig.rightShoulderPivot.rotation.x = damp(
          rig.rightShoulderPivot.rotation.x,
          -1.45 + recoil * 0.3,
          16,
          dt
        );
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.28, 16, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -1.68, 16, dt);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, 16, dt);
        rig.leftShoulderPivot.rotation.x = damp(
          rig.leftShoulderPivot.rotation.x,
          -1.42 + recoil * 0.3,
          16,
          dt
        );
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.28, 16, dt);
        rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.64, 16, dt);
      }
    } else if (!isGrounded) {
      // Phase-Aware Aerial Upper Body calibrated to balanced jump velocity (5.4 m/s)
      const airRatio = THREE.MathUtils.clamp(verticalVel / 5.4, -1, 1);
      rig.spinePivot.rotation.x = damp(
        rig.spinePivot.rotation.x,
        airRatio > 0 ? 0.12 : 0.24,
        k,
        dt
      );
      rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0.1, k, dt);
      rig.spinePivot.scale.set(1, 1, 1);
      rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.06, k, dt);
      rig.headGroup.rotation.x = damp(
        rig.headGroup.rotation.x,
        airRatio > 0 ? -0.1 : -0.16,
        k,
        dt
      );
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0, k, dt);
      rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, k, dt);

      rig.leftShoulderPivot.rotation.x = damp(
        rig.leftShoulderPivot.rotation.x,
        airRatio > 0 ? -0.92 : -0.4,
        k,
        dt
      );
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.4, k, dt);
      rig.leftElbowPivot.rotation.x = damp(
        rig.leftElbowPivot.rotation.x,
        airRatio > 0 ? -0.68 : -0.92,
        k,
        dt
      );
      rig.rightShoulderPivot.rotation.x = damp(
        rig.rightShoulderPivot.rotation.x,
        !hasWeaponInHand ? (airRatio > 0 ? -0.84 : -0.4) : 0.42,
        k,
        dt
      );
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.38, k, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.52, k, dt);
      rig.rightWristPivot.rotation.x = damp(
        rig.rightWristPivot.rotation.x,
        hasBladeInHand ? 0.95 : 0,
        k,
        dt
      );
      rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
    } else if (isMoving) {
      const cycle = rig.gaitPhase;

      if (isSprinting) {
        // Spring-mass upper-body rhythm synced 1:1 with Foot-IK flight phase & elastic stance dip!
        const uRawS = cycle / (Math.PI * 2) - 0.25;
        const uLS = uRawS - Math.floor(uRawS);
        const sprintBounceWave = -Math.cos((uLS - SPRINT_STANCE_RATIO * 0.5) * Math.PI * 4); // -1 dip, +1 flight peak
        const chestDrive = 0.5 + 0.5 * sprintBounceWave;
        const strideSin = Math.sin(cycle); // > 0 means LEFT foot strikes forward -> RIGHT arm drives forward (-rotX)
        const strideCos = Math.cos(cycle);

        // Exact spine & head counter-rotation cancels sprintPelvisDirYaw (0.78 + 0.22 = 1.00) so gaze stays locked ahead!
        const latSpineYaw = -sprintPelvisDirYaw * 0.78;
        const latHeadYaw = -sprintPelvisDirYaw * 0.22;
        const latSpineRoll =
          dirNormX * (0.09 * latSprintBlend + 0.04 * diagSprintW * (1 - latSprintBlend));

        if (hasBladeInHand) {
          // DEMON SLAYER LIGHT NINJA KATANA SPRINT (Left hand firmly steadying Saya scabbard!)
          usedLeftArmIK = true;
          rig.spinePivot.rotation.x = damp(
            rig.spinePivot.rotation.x,
            THREE.MathUtils.lerp(0.41, 0.31, latSprintBlend) - sprintBounceWave * 0.024 + landingSquash * 0.1,
            18,
            dt
          );
          rig.spinePivot.rotation.y = damp(
            rig.spinePivot.rotation.y,
            -0.08 * (1 - latSprintBlend) + latSpineYaw + strideSin * 0.085,
            18,
            dt
          );
          rig.spinePivot.rotation.z = damp(
            rig.spinePivot.rotation.z,
            latSpineRoll - strideCos * 0.022,
            18,
            dt
          );
          rig.spinePivot.scale.set(1, 1, 1);

          rig.neckPivot.rotation.x = damp(
            rig.neckPivot.rotation.x,
            -0.19 + sprintBounceWave * 0.014,
            18,
            dt
          );
          rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.15, 18, dt);
          rig.headGroup.rotation.y = damp(
            rig.headGroup.rotation.y,
            0.08 * (1 - latSprintBlend) + latHeadYaw - strideSin * 0.035,
            18,
            dt
          );
          rig.headGroup.rotation.z = damp(
            rig.headGroup.rotation.z,
            dirNormX * 0.11 * latSprintBlend + strideCos * 0.018,
            18,
            dt
          );

          // Left hand anchored firmly on Saya scabbard with subtle elastic shock-absorption
          const sayaSwordSprintElbX = solveTwoBoneArmEuler(
            -1,
            -0.275,
            0.102 + sprintBounceWave * 0.008,
            0.148,
            -0.85,
            -0.25,
            -0.65,
            _ikEuler
          );
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, _ikEuler.x, 22, dt);
          rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, _ikEuler.y, 22, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, _ikEuler.z, 22, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, sayaSwordSprintElbX, 22, dt);
          rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.16, 18, dt);
          rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, -0.16, 18, dt);

          // Lightweight Demon Slayer trailing Nichirin blade (glides effortlessly with flight wave)
          rig.rightShoulderPivot.rotation.x = damp(
            rig.rightShoulderPivot.rotation.x,
            THREE.MathUtils.lerp(0.64, 0.44, latSprintBlend) -
              strideSin * 0.075 -
              sprintBounceWave * 0.032,
            20,
            dt
          );
          rig.rightShoulderPivot.rotation.z = damp(
            rig.rightShoulderPivot.rotation.z,
            THREE.MathUtils.lerp(0.26, 0.5 + dirNormX * 0.14, latSprintBlend) + strideCos * 0.026,
            18,
            dt
          );
          rig.rightElbowPivot.rotation.x = damp(
            rig.rightElbowPivot.rotation.x,
            THREE.MathUtils.lerp(-0.32, -0.46, latSprintBlend) -
              Math.sin(cycle - 0.4) * 0.055 +
              sprintBounceWave * 0.025,
            18,
            dt
          );
          rig.rightWristPivot.rotation.x = damp(
            rig.rightWristPivot.rotation.x,
            THREE.MathUtils.lerp(0.58, 0.78, latSprintBlend) + sprintBounceWave * 0.035,
            18,
            dt
          );
          rig.rightWristPivot.rotation.y = damp(
            rig.rightWristPivot.rotation.y,
            0.12 - dirNormX * 0.24 * latSprintBlend - strideSin * 0.028,
            18,
            dt
          );
          rig.rightWristPivot.rotation.z = damp(
            rig.rightWristPivot.rotation.z,
            -0.08 - dirNormX * 0.16 * latSprintBlend + strideCos * 0.02,
            18,
            dt
          );

          rig.bladeTrailMesh.visible = true;
          (rig.bladeTrailMesh.material as THREE.MeshBasicMaterial).opacity =
            0.11 + chestDrive * 0.09 + latSprintBlend * 0.06;
          rig.bladeTrailMesh.scale.set(0.3, 1.04, 0.42);
        } else if (isKatanaEquipped && rig.isKatanaSheathed) {
          // DEMON SLAYER ICONIC SHEATHED SPRINT (Left hand on Saya/Tsuba, light aerodynamic anime stride!)
          usedLeftArmIK = true;
          rig.spinePivot.rotation.x = damp(
            rig.spinePivot.rotation.x,
            THREE.MathUtils.lerp(0.39, 0.3, latSprintBlend) - sprintBounceWave * 0.026 + landingSquash * 0.11,
            18,
            dt
          );
          rig.spinePivot.rotation.y = damp(
            rig.spinePivot.rotation.y,
            -0.07 * (1 - latSprintBlend) + latSpineYaw + strideSin * 0.14,
            18,
            dt
          );
          rig.spinePivot.rotation.z = damp(
            rig.spinePivot.rotation.z,
            latSpineRoll - strideCos * 0.025,
            18,
            dt
          );
          rig.spinePivot.scale.set(1, 1, 1);

          rig.neckPivot.rotation.x = damp(
            rig.neckPivot.rotation.x,
            -0.19 + sprintBounceWave * 0.015,
            18,
            dt
          );
          rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.14, 18, dt);
          rig.headGroup.rotation.y = damp(
            rig.headGroup.rotation.y,
            0.07 * (1 - latSprintBlend) + latHeadYaw - strideSin * 0.045,
            18,
            dt
          );
          rig.headGroup.rotation.z = damp(
            rig.headGroup.rotation.z,
            dirNormX * 0.11 * latSprintBlend + strideCos * 0.02,
            18,
            dt
          );

          // Left hand gripping Saya/Tsuba firmly while absorbing elastic running flow
          const sayaElbX = solveTwoBoneArmEuler(
            -1,
            -0.275,
            0.102 + sprintBounceWave * 0.009,
            0.156,
            -0.85,
            -0.25,
            -0.65,
            _ikEuler
          );
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, _ikEuler.x, 22, dt);
          rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, _ikEuler.y, 22, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, _ikEuler.z, 22, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, sayaElbX, 22, dt);
          rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.18, 18, dt);
          rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, -0.18, 18, dt);

          // Fluid Contralateral Right Arm (crisp dynamic elbow fold forward, relaxed extension back!)
          const rightArmSwing = -strideSin * THREE.MathUtils.lerp(0.84, 0.7, latSprintBlend) * sprintStrideSpeedScale;
          rig.rightShoulderPivot.rotation.x = damp(
            rig.rightShoulderPivot.rotation.x,
            rightArmSwing - 0.12,
            24,
            dt
          );
          rig.rightShoulderPivot.rotation.z = damp(
            rig.rightShoulderPivot.rotation.z,
            THREE.MathUtils.lerp(0.15, 0.34 - dirNormX * 0.12, latSprintBlend) +
              Math.max(0, -strideSin) * 0.05,
            18,
            dt
          );
          rig.rightElbowPivot.rotation.x = damp(
            rig.rightElbowPivot.rotation.x,
            THREE.MathUtils.lerp(-1.08, -1.26, latSprintBlend) -
              Math.max(0, strideSin) * 0.36 +
              Math.max(0, -strideSin) * 0.28,
            24,
            dt
          );
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
          rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        } else {
          // DEMON SLAYER UNARMED / AXE ATHLETIC SPRINT (Forward + Distinct Lateral Side-Sprint)
          rig.spinePivot.rotation.x = damp(
            rig.spinePivot.rotation.x,
            THREE.MathUtils.lerp(0.36, 0.27, latSprintBlend) - sprintBounceWave * 0.025 + landingSquash * 0.11,
            18,
            dt
          );
          rig.spinePivot.rotation.y = damp(
            rig.spinePivot.rotation.y,
            latSpineYaw + strideSin * 0.16,
            18,
            dt
          );
          rig.spinePivot.rotation.z = damp(
            rig.spinePivot.rotation.z,
            latSpineRoll - strideCos * 0.025,
            18,
            dt
          );
          rig.spinePivot.scale.set(1, 1, 1);

          rig.neckPivot.rotation.x = damp(
            rig.neckPivot.rotation.x,
            -0.17 + sprintBounceWave * 0.014,
            18,
            dt
          );
          rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.13, 18, dt);
          rig.headGroup.rotation.y = damp(
            rig.headGroup.rotation.y,
            latHeadYaw - strideSin * 0.045,
            18,
            dt
          );
          rig.headGroup.rotation.z = damp(
            rig.headGroup.rotation.z,
            dirNormX * 0.11 * latSprintBlend + strideCos * 0.018,
            18,
            dt
          );

          const leftSideFlank = -0.15 - latSprintBlend * (dirNormX < 0 ? 0.2 : 0.06);
          const rightSideFlank = 0.15 + latSprintBlend * (dirNormX > 0 ? 0.2 : 0.06);
          const armAmp = THREE.MathUtils.lerp(0.84, 0.72, latSprintBlend) * sprintStrideSpeedScale;

          // Left arm swings BACK (+X) when left leg advances (strideSin > 0)
          rig.leftShoulderPivot.rotation.x = damp(
            rig.leftShoulderPivot.rotation.x,
            strideSin * armAmp - 0.12 - latSprintBlend * 0.06,
            24,
            dt
          );
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, leftSideFlank, 18, dt);
          rig.leftElbowPivot.rotation.x = damp(
            rig.leftElbowPivot.rotation.x,
            THREE.MathUtils.lerp(-1.08, -1.28, latSprintBlend) -
              Math.max(0, -strideSin) * 0.36 +
              Math.max(0, strideSin) * 0.28,
            24,
            dt
          );

          if (!hasWeaponInHand) {
            // Right arm swings FORWARD (-X) when left leg advances (strideSin > 0)
            rig.rightShoulderPivot.rotation.x = damp(
              rig.rightShoulderPivot.rotation.x,
              -strideSin * armAmp - 0.12 - latSprintBlend * 0.06,
              24,
              dt
            );
            rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, rightSideFlank, 18, dt);
            rig.rightElbowPivot.rotation.x = damp(
              rig.rightElbowPivot.rotation.x,
              THREE.MathUtils.lerp(-1.08, -1.28, latSprintBlend) -
                Math.max(0, strideSin) * 0.36 +
                Math.max(0, -strideSin) * 0.28,
              24,
              dt
            );
          } else {
            rig.rightShoulderPivot.rotation.x = damp(
              rig.rightShoulderPivot.rotation.x,
              0.38 - strideSin * 0.16,
              18,
              dt
            );
            rig.rightShoulderPivot.rotation.z = damp(
              rig.rightShoulderPivot.rotation.z,
              0.24 + latSprintBlend * 0.18,
              16,
              dt
            );
            rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.46, 16, dt);
          }
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
          rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        }
      } else {
        // DEMON SLAYER FLUID DIRECTIONAL WALK UPPER BODY (Synced 1:1 with Analytic Foot-IK Engine)
        const strideSin = Math.sin(cycle);
        const strideCos = Math.cos(cycle);
        const isSheathedWalk = isKatanaEquipped && rig.isKatanaSheathed;

        // Exact contralateral arm drive:
        // Forward/Front-Diag: +strideSin (Right arm forward when Left foot steps forward)
        // Rear/Back-Diag: -strideSin (Left arm forward when Left foot reaches back & Right foot is forward)
        // Pure Lateral: dampened into guarded flanking balance
        const armSwingDrive =
          strideSin * (1 - 2 * backWalkW) * (1 - pureLateralWalkW * 0.72) * walkStrideSpeedScale;

        // Upper-body counter-rotation cancels pelvis yaw so chest & gaze stay locked forward across all 8 directions!
        const dirSpineCounterYaw = -walkPelvisDirYaw * 0.86;
        const walkLean =
          (hasBladeInHand ? 0.14 : isSheathedWalk ? 0.08 : 0.065) +
          backWalkW * 0.13 +
          pureLateralWalkW * 0.075 +
          frontDiagWalkW * 0.045;
        const walkTwistBias =
          (hasBladeInHand ? -0.14 : isSheathedWalk ? -0.05 : 0) *
          (1 - pureLateralWalkW * 0.7 - diagWalkW * 0.6);

        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, walkLean + landingSquash * 0.1, 16, dt);
        rig.spinePivot.rotation.y = damp(
          rig.spinePivot.rotation.y,
          walkTwistBias +
            dirSpineCounterYaw +
            armSwingDrive * (hasBladeInHand ? 0.045 : isSheathedWalk ? 0.07 : 0.095),
          18,
          dt
        );
        rig.spinePivot.rotation.z = damp(
          rig.spinePivot.rotation.z,
          -strideCos * 0.015 * (1 - pureLateralWalkW * 0.5) +
            dirNormX * (0.048 * pureLateralWalkW + 0.036 * frontDiagWalkW - 0.028 * backDiagWalkW),
          16,
          dt
        );
        rig.spinePivot.scale.set(1, 1, 1);
        rig.neckPivot.rotation.x = damp(
          rig.neckPivot.rotation.x,
          (hasBladeInHand ? -0.07 : -0.04) - backWalkW * 0.08,
          16,
          dt
        );
        rig.headGroup.rotation.x = damp(
          rig.headGroup.rotation.x,
          (hasBladeInHand ? -0.07 : -0.04) - backWalkW * 0.06,
          16,
          dt
        );
        rig.headGroup.rotation.y = damp(
          rig.headGroup.rotation.y,
          (hasBladeInHand ? 0.14 : isSheathedWalk ? 0.05 : 0) * (1 - pureLateralWalkW * 0.7 - diagWalkW * 0.6) -
            walkPelvisDirYaw * 0.14 -
            armSwingDrive * 0.03,
          16,
          dt
        );
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 16, dt);

        if (isSheathedWalk) {
          // Swordsman Directional Walk: left hand steadies tsuba/saya via IK, right arm swings contralaterally
          usedLeftArmIK = true;
          const sayaWalkElbX = solveTwoBoneArmEuler(
            -1,
            -0.275,
            0.078 + Math.abs(strideCos) * 0.008,
            0.172,
            -0.82,
            -0.25,
            -0.6,
            _ikEuler
          );
          rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, _ikEuler.x, 18, dt);
          rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, _ikEuler.y, 18, dt);
          rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, _ikEuler.z, 18, dt);
          rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, sayaWalkElbX, 18, dt);
          rig.leftWristPivot.rotation.x = damp(rig.leftWristPivot.rotation.x, 0.14, 14, dt);
          rig.leftWristPivot.rotation.z = damp(rig.leftWristPivot.rotation.z, -0.15, 14, dt);

          rig.rightShoulderPivot.rotation.x = damp(
            rig.rightShoulderPivot.rotation.x,
            -armSwingDrive * 0.38 - backWalkW * 0.2 - pureLateralWalkW * 0.16,
            20,
            dt
          );
          rig.rightShoulderPivot.rotation.z = damp(
            rig.rightShoulderPivot.rotation.z,
            0.12 + pureLateralWalkW * 0.14 + backWalkW * 0.06,
            16,
            dt
          );
          rig.rightElbowPivot.rotation.x = damp(
            rig.rightElbowPivot.rotation.x,
            -0.3 - Math.max(0, armSwingDrive) * 0.18 - backWalkW * 0.26 - pureLateralWalkW * 0.28,
            20,
            dt
          );
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
          rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        } else if (!hasWeaponInHand) {
          // Contralateral natural arm swing (poised in martial flanking/retreat guard on Lateral & Rear!)
          const guardRaise = backWalkW * 0.26 + pureLateralWalkW * 0.22;
          const elbowGuard = backWalkW * 0.34 + pureLateralWalkW * 0.3;
          rig.leftShoulderPivot.rotation.x = damp(
            rig.leftShoulderPivot.rotation.x,
            armSwingDrive * 0.4 - guardRaise,
            20,
            dt
          );
          rig.leftShoulderPivot.rotation.z = damp(
            rig.leftShoulderPivot.rotation.z,
            -0.12 - pureLateralWalkW * 0.11,
            16,
            dt
          );
          rig.leftElbowPivot.rotation.x = damp(
            rig.leftElbowPivot.rotation.x,
            -0.32 - Math.max(0, -armSwingDrive) * 0.18 - elbowGuard,
            20,
            dt
          );

          if (rig.hasWalkingStaff) {
            const staffArmLift = isSprinting ? -0.18 + armSwingDrive * 0.42 : -0.28 + armSwingDrive * 0.2;
            const staffElbowFlex = isSprinting ? -0.52 : -0.66 - armSwingDrive * 0.14;
            rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, staffArmLift, 18, dt);
            rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.16, 16, dt);
            rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, staffElbowFlex, 18, dt);
            rig.rightWristPivot.rotation.x = damp(
              rig.rightWristPivot.rotation.x,
              isSprinting ? 0.52 : -armSwingDrive * 0.06,
              16,
              dt
            );
            rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
            rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
          } else {
            rig.rightShoulderPivot.rotation.x = damp(
              rig.rightShoulderPivot.rotation.x,
              -armSwingDrive * 0.4 - guardRaise,
              20,
              dt
            );
            rig.rightShoulderPivot.rotation.z = damp(
              rig.rightShoulderPivot.rotation.z,
              0.12 + pureLateralWalkW * 0.11,
              16,
              dt
            );
            rig.rightElbowPivot.rotation.x = damp(
              rig.rightElbowPivot.rotation.x,
              -0.32 - Math.max(0, armSwingDrive) * 0.18 - elbowGuard,
              20,
              dt
            );
            rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
            rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
            rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
          }
        } else if (hasBladeInHand) {
          // Two-Handed Samurai Chudan-no-kamae Directional Footwork (Both hands locked on Tsuka!)
          usedTwoHandedKatanaIK = true;
          const strideSwayX = armSwingDrive * 0.014 + dirNormX * 0.028 * pureLateralWalkW;
          const strideBounceY = Math.abs(strideCos) * 0.012 + backWalkW * 0.018;
          applyTwoHandedKatanaIK(
            rig,
            dt,
            16,
            0.032 + strideSwayX,
            0.322 + strideBounceY,
            0.385 - backWalkW * 0.028,
            0.04 + dirNormX * 0.09 * pureLateralWalkW,
            0.54 + backWalkW * 0.08,
            0.84,
            0.14,
            -0.82,
            0.56
          );
        } else {
          // Woodcutter Axe walk carry (direction-synced contralateral left arm)
          rig.leftShoulderPivot.rotation.x = damp(
            rig.leftShoulderPivot.rotation.x,
            armSwingDrive * 0.38 - backWalkW * 0.16 - pureLateralWalkW * 0.14,
            18,
            dt
          );
          rig.leftShoulderPivot.rotation.z = damp(
            rig.leftShoulderPivot.rotation.z,
            -0.12 - pureLateralWalkW * 0.09,
            14,
            dt
          );
          rig.leftElbowPivot.rotation.x = damp(
            rig.leftElbowPivot.rotation.x,
            -0.38 - Math.max(0, -armSwingDrive) * 0.16 - backWalkW * 0.2 - pureLateralWalkW * 0.22,
            18,
            dt
          );
          rig.rightShoulderPivot.rotation.x = damp(
            rig.rightShoulderPivot.rotation.x,
            0.14 - armSwingDrive * 0.1,
            14,
            dt
          );
          rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.2, 14, dt);
          rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.34, 14, dt);
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
          rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
          rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        }
      }
    } else {
      // Genuine Kenjutsu Chūdan-no-kamae (Two-Handed Middle Guard) vs Relaxed Taishō Village Idle
      const inDuelStance = hasWeaponInHand || isLockedOn;
      const breath = Math.sin(elapsed * (inDuelStance ? 2.0 : 1.45));
      const lookCycle = Math.sin(elapsed * 0.42) + Math.sin(elapsed * 0.85) * 0.3;
      const microTilt = Math.cos(elapsed * 0.65) * 0.028;

      if (inDuelStance && hasBladeInHand) {
        // AUTHENTIC SAMURAI TWO-HANDED CHŪDAN-NO-KAMAE:
        // Hanmi hips & torso rotated slightly (-0.22) so sword-arm advances cleanly,
        // head squared forward (+0.22) locking eyes onto the opponent,
        // BOTH hands physically joined on the katana tsuka via Zero-GC 2-Bone IK,
        // blade centered at solar plexus aiming straight upward-forward at enemy's throat/eyes!
        usedTwoHandedKatanaIK = true;
        rig.spinePivot.scale.set(1, 1, 1);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.13 + breath * 0.016 + landingSquash * 0.15,
          12,
          dt
        );
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, -0.22, 12, dt);
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0, 12, dt);

        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.07, 12, dt);
        rig.neckPivot.rotation.y = damp(rig.neckPivot.rotation.y, 0.06, 12, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.06, 12, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.18, 12, dt);
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 12, dt);

        applyTwoHandedKatanaIK(
          rig,
          dt,
          16,
          0.032,
          0.325 + breath * 0.008,
          0.376,
          0.04,
          0.56 + breath * 0.02,
          0.83,
          0.14,
          -0.82,
          0.56
        );
      } else if (inDuelStance && rig.equippedWeapon === 'axe_woodcutter') {
        // Two-handed Greataxe Chūdan-no-kamae duel stance
        usedTwoHandedKatanaIK = true;
        rig.spinePivot.scale.set(1, 1, 1);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.15 + breath * 0.018 + landingSquash * 0.15,
          12,
          dt
        );
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, -0.22, 12, dt);
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0, 12, dt);

        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.07, 12, dt);
        rig.neckPivot.rotation.y = damp(rig.neckPivot.rotation.y, 0.06, 12, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.06, 12, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.18, 12, dt);
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 12, dt);

        applyTwoHandedAxeIK(
          rig,
          dt,
          16,
          0.04,
          0.32 + breath * 0.008,
          0.36,
          0.1,
          0.58 + breath * 0.02,
          0.8,
          -0.18,
          -0.68,
          0.71
        );
      } else if (inDuelStance && !hasWeaponInHand) {
        // Locked-on Unarmed / Martial Guard Idle
        rig.spinePivot.scale.set(1, 1, 1);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.18 + breath * 0.02, k, dt);
        rig.spinePivot.rotation.y = damp(rig.spinePivot.rotation.y, 0.22, k, dt);
        rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.12, k, dt);
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, -0.18, k, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.12 + breath * 0.03, k, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.24, k, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -1.52, k, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.18 - breath * 0.03, k, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.24, k, dt);
        rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -1.58, k, dt);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
      } else {
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0, k, dt);
        rig.rightWristPivot.rotation.y = damp(rig.rightWristPivot.rotation.y, 0, k, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, 0, k, dt);
        const chestExpand = 1.0 + Math.max(0, breath) * 0.022;
        rig.spinePivot.scale.set(chestExpand, 1.0 + breath * 0.011, chestExpand);
        rig.spinePivot.rotation.x = damp(
          rig.spinePivot.rotation.x,
          0.025 + breath * 0.028 + landingSquash * 0.16,
          k,
          dt
        );
        rig.spinePivot.rotation.y = damp(
          rig.spinePivot.rotation.y,
          0.07 + Math.sin(elapsed * 0.48) * 0.05,
          k,
          dt
        );
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0, k, dt);

        rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -breath * 0.016, k, dt);
        rig.neckPivot.rotation.y = damp(rig.neckPivot.rotation.y, lookCycle * 0.055, k, dt);
        rig.headGroup.rotation.x = damp(
          rig.headGroup.rotation.x,
          -breath * 0.022 + microTilt * 0.42,
          k,
          dt
        );
        rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, lookCycle * 0.085, k, dt);
        rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, microTilt, k, dt);

        rig.leftShoulderPivot.rotation.x = damp(
          rig.leftShoulderPivot.rotation.x,
          0.04 - breath * 0.028,
          k,
          dt
        );
        rig.leftShoulderPivot.rotation.z = damp(
          rig.leftShoulderPivot.rotation.z,
          -0.115 - breath * 0.024,
          k,
          dt
        );
        rig.leftElbowPivot.rotation.x = damp(
          rig.leftElbowPivot.rotation.x,
          -0.28 - breath * 0.032,
          k,
          dt
        );

        const rightArmIdleX = rig.hasWalkingStaff ? -0.32 : !hasWeaponInHand ? 0.04 : -0.22;
        const rightElbowIdleX = rig.hasWalkingStaff ? -0.64 : !hasWeaponInHand ? -0.28 : -0.48;
        rig.rightShoulderPivot.rotation.x = damp(
          rig.rightShoulderPivot.rotation.x,
          rightArmIdleX + breath * 0.028,
          k,
          dt
        );
        rig.rightShoulderPivot.rotation.z = damp(
          rig.rightShoulderPivot.rotation.z,
          (rig.hasWalkingStaff ? 0.16 : 0.125) + breath * 0.024,
          k,
          dt
        );
        rig.rightElbowPivot.rotation.x = damp(
          rig.rightElbowPivot.rotation.x,
          rightElbowIdleX - breath * 0.028,
          k,
          dt
        );
        if (rig.hasWalkingStaff) {
          rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.04, k, dt);
        }
      }
    }
  }

  // 5. Dense Volumetric Breathing Vapor Plume + Expanded Ribcage & Focused Poise
  const targetBreathFade = rig.isBreathing ? 1 : 0;
  rig.breathVaporFade = damp(
    rig.breathVaporFade,
    targetBreathFade,
    rig.isBreathing ? 9.5 : 3.2,
    dt
  );
  if (rig.breathVaporFade > 0.015 && rig.breathSteamGroup.children.length > 0) {
    rig.breathSteamGroup.visible = true;
    const wave = Math.sin(elapsed * 5.2);
    // Natural breath exhalation surge pulse (rhythmic deep inhales -> dense exhalation billows)
    const exhaleSurge = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(elapsed * 2.85));
    const steamChildren = rig.breathSteamGroup.children;

    // Subtle realistic mist tinting (mostly crisp dense white winter vapor, slight hint of breathing style)
    let coreHex = 0xf8fbff;
    let wispHex = 0xe2f0ff;
    if (breathingStyle === 'water') {
      coreHex = 0xf0f9ff;
      wispHex = 0xcbeeff;
    } else if (breathingStyle === 'flame' || breathingStyle === 'sun') {
      coreHex = 0xfffaf2;
      wispHex = 0xffecd6;
    } else if (breathingStyle === 'thunder') {
      coreHex = 0xfffef0;
      wispHex = 0xfef3c7;
    } else if (breathingStyle === 'mist') {
      coreHex = 0xf0fdfa;
      wispHex = 0xcceee8;
    } else if (breathingStyle === 'wind') {
      coreHex = 0xf2fdf6;
      wispHex = 0xd1fae5;
    }

    for (let sIdx = 0; sIdx < steamChildren.length; sIdx++) {
      const puff = steamChildren[sIdx] as THREE.Sprite;
      const ud = puff.userData;
      const age = (elapsed * 0.92 * ud.speedMult + ud.phaseOffset) % 1.0;

      // Forward jet velocity decelerates smoothly via air drag while rising with warm-breath buoyancy
      const forwardDist = (0.02 + Math.pow(age, 0.78) * (ud.isOuterWisp ? 0.56 : 0.44)) * (0.85 + 0.25 * exhaleSurge);
      const swirlAngle = elapsed * 2.4 + sIdx * 1.15;
      const spreadFactor = Math.pow(age, 1.15);
      const px =
        ud.lateralBias * (0.35 + spreadFactor * 2.65) +
        Math.sin(swirlAngle + age * 4.2) * 0.048 * spreadFactor;
      const py =
        ud.verticalBias * (0.3 + spreadFactor * 1.4) +
        Math.pow(age, 1.35) * (ud.isOuterWisp ? 0.28 : 0.19) +
        Math.cos(swirlAngle * 0.85) * 0.024 * spreadFactor;

      puff.position.set(px, py, forwardDist);

      // Billowing expansion as vapor mixes with cold Taishō mountain air
      const scale = ud.baseSize * (0.55 + Math.pow(age, 0.72) * ud.growMult) * (0.92 + 0.12 * exhaleSurge);
      puff.scale.set(scale, scale * (0.9 + 0.16 * Math.sin(swirlAngle)), 1);

      const mat = puff.material as THREE.SpriteMaterial;
      mat.rotation += ud.spinSpeed * dt;
      mat.color.setHex(ud.isOuterWisp ? wispHex : coreHex);

      // Fast dense birth at mouth, rich mid-body cloud, silky feathered dissipation
      const fadeIn = Math.min(1, age * 6.5);
      const fadeOut = Math.pow(Math.max(0, 1 - age), 1.45);
      mat.opacity = fadeIn * fadeOut * ud.peakOpacity * rig.breathVaporFade * exhaleSurge;
    }

    if (rig.isBreathing && resolvedState === 'idle' && !isMoving) {
      const chestExpand = 1.038 + wave * 0.022;
      rig.spinePivot.scale.set(chestExpand, 1.016, chestExpand);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.09 + wave * 0.024, 12, dt);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.06, 12, dt);
    }
  } else {
    rig.breathSteamGroup.visible = false;
  }

  // Subtle Poise / Hyper-Armor silhouette brace tint if mid-poise frame
  if (isPoiseActive && isAttackCommitment) {
    rig.spinePivot.scale.set(1.025, 1.0, 1.025);
  }

  // Ensure shoulder Y / left-wrist Y return cleanly to 0 outside Two-Handed / Left-Hand IK poses
  if (!usedTwoHandedKatanaIK) {
    if (!usedLeftArmIK) {
      rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, 0, 14, dt);
    }
    rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, 0, 14, dt);
    rig.leftWristPivot.rotation.y = damp(rig.leftWristPivot.rotation.y, 0, 14, dt);
  }

  // 5b. Dedicated Demon Slayer Thunder Breathing 10-Form Articulated Choreography
  const isThunderSkillActive = Boolean(thunderSkillProfile && thunderSkillProgress > 0 && thunderSkillProgress < 1);
  if (isThunderSkillActive) {
    const tp = THREE.MathUtils.clamp(thunderSkillProgress, 0, 1);
    const kSkill = 28;
    const zanshinBlend = tp > 0.8 ? (tp - 0.8) / 0.2 : 0;
    rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 18, dt);

    if (thunderSkillProfile === 'flash_dash') {
      // 1st Form — Hekireki Issen (Thunderclap and Flash): Classic Zenitsu Iaijutsu crouch -> explosive single draw-cut -> crisp Zanshin hold
      const coilEnd = 0.24;
      const crouch = tp < coilEnd ? Math.min(1, tp / (coilEnd * 0.72)) : Math.max(0, 1 - (tp - coilEnd) / 0.24);
      const cutSweep = tp < coilEnd ? 0 : Math.min(1, (tp - coilEnd) / 0.28);
      const easeSweep = 1 - Math.pow(1 - cutSweep, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.84 - crouch * 0.3, 0.76, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.48 * crouch + 0.14, 0.16, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, THREE.MathUtils.lerp(-0.18, 0.22, easeSweep) * (1 - zanshinBlend * 0.5), kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-0.88, 1.15, easeSweep) * (1 - zanshinBlend * 0.35), kSkill, dt);
      rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.22 * crouch, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.74, 0.78, easeSweep), kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.28, -0.58, easeSweep), kSkill, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.26, -0.34, easeSweep), kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.18, -1.66, easeSweep), kSkill, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, THREE.MathUtils.lerp(-0.78, 0.65, easeSweep), kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.92, 1.42, easeSweep), kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.2, -0.16, easeSweep), kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, THREE.MathUtils.lerp(-0.2, -1.28, easeSweep), kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.92 * crouch - 0.18, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.68 * crouch + 0.14, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.24 * crouch + 0.24, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 1.02 * crouch + 0.2, kSkill, dt);
    } else if (thunderSkillProfile === 'godspeed_burst') {
      // 9th Form — Hekireki Issen: Shinsoku (Godspeed): Ultra-low leg-overload crouch with tremor -> blinding double-follow-through lunge -> skidding brake Zanshin
      const coilEnd = 0.2;
      const inCoil = tp < coilEnd;
      const coilRatio = inCoil ? Math.min(1, tp / (coilEnd * 0.7)) : Math.max(0, 1 - (tp - coilEnd) / 0.2);
      const tremor = inCoil ? Math.sin(tp * 145) * 0.045 : 0;
      const flashP = inCoil ? 0 : Math.min(1, (tp - coilEnd) / 0.22);
      const backCut = tp < 0.48 ? 0 : Math.min(1, (tp - 0.48) / 0.24);
      const easeFlash = 1 - Math.pow(1 - flashP, 4);
      const easeBack = 1 - Math.pow(1 - backCut, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.84 - coilRatio * 0.36, 0.7, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.58 * coilRatio + 0.24, 0.28, zanshinBlend) + tremor, kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, THREE.MathUtils.lerp(-0.26, 0.34, easeFlash) - easeBack * 0.56, kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-1.05, 1.32, easeFlash) - easeBack * 1.95, kSkill, dt);
      rig.neckPivot.rotation.x = damp(rig.neckPivot.rotation.x, -0.3 * coilRatio, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.88, 0.96, easeFlash), kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.32, -0.78, easeFlash), kSkill, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.35, -0.22, easeFlash), kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.15, -1.72, easeFlash), kSkill, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, THREE.MathUtils.lerp(-0.85, 0.78, easeFlash) - easeBack * 1.15, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-1.05, 1.52, easeFlash) - easeBack * 2.15, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.28, -0.1, easeFlash), kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, THREE.MathUtils.lerp(-0.2, -1.36, easeFlash) + easeBack * 1.9, kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -1.04 * coilRatio - 0.32 + tremor, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.78 * coilRatio + 0.24, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.38 * coilRatio + 0.36, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 1.16 * coilRatio + 0.32, kSkill, dt);
    } else if (thunderSkillProfile === 'five_ball_flurry') {
      // 2nd Form — Inadama (Rice Spirit): Brief coiled draw -> 5 crisp alternating lightning fan strokes -> composed guard
      const activeP = tp < 0.14 ? 0 : Math.min(1, (tp - 0.14) / 0.68);
      const beat = activeP * 5.0;
      const osc = tp < 0.14 ? -0.75 : Math.sin(beat * Math.PI);
      const oscCos = tp < 0.14 ? 0.5 : Math.cos(beat * Math.PI);
      const amp = 1 - zanshinBlend * 0.65;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.74 + Math.abs(oscCos) * 0.05, kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.22, kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, osc * 0.26 * amp, kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, osc * 1.08 * amp, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.35 - osc * 0.48 * amp, kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.58, kSkill, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.95, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.34 + oscCos * 0.72 * amp, kSkill, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, osc * 0.65 * amp, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, osc * 1.44 * amp, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.32 - Math.abs(oscCos) * 0.32, kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, osc * -1.28 * amp, kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.48, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.34, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.68, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.5, kSkill, dt);
    } else if (thunderSkillProfile === 'thunder_swarm_spin') {
      // 3rd Form — Shūbun Seirai (Thunder Swarm): Low crouched coil -> 2.5-turn low razor-flat 360° horizontal lightning vortex -> Zanshin stop
      const spinP = tp < 0.14 ? 0 : Math.min(1, (tp - 0.14) / 0.68);
      const easeSpin = spinP * (2 - spinP);
      rig.pelvisPivot.rotation.y = tp < 0.14 ? damp(rig.pelvisPivot.rotation.y, -0.95, kSkill, dt) : easeSpin * Math.PI * 5.0;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.68, 0.78, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.32, 0.14, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.22 * (1 - zanshinBlend), kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.32, kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.82, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.56, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.46, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.16, kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -1.38, kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.68, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.42, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.92, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.78, kSkill, dt);
    } else if (thunderSkillProfile === 'distant_thunder_arc') {
      // 4th Form — Enrai (Distant Thunder): Deep coiled archer stance -> explosive lightning spear-thrust -> poised Zanshin
      const thrust = tp < 0.22 ? 0 : Math.min(1, (tp - 0.22) / 0.24);
      const easeThrust = 1 - Math.pow(1 - thrust, 3);
      const coil = tp < 0.22 ? tp / 0.22 : Math.max(0, 1 - (tp - 0.22) / 0.32);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.68, 0.76, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.16 + easeThrust * 0.3, 0.16, zanshinBlend), kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-0.72, 0.88, easeThrust) * (1 - zanshinBlend * 0.4), kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.28, 0.68, easeThrust), kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.38, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.28, -1.64, easeThrust), kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.28, 0.08, easeThrust), kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.48, -0.04, easeThrust), kSkill, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.1, 0.86, easeThrust), kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.66 * (0.45 + 0.55 * coil), kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.48, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.88, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.62, kSkill, dt);
    } else if (thunderSkillProfile === 'heat_lightning_rise') {
      // 5th Form — Netsu Kairai (Heat Lightning): Deep crouch spring -> soaring helical uppercut cleave -> suspended apex Zanshin
      const windup = tp < 0.18 ? tp / 0.18 : 1;
      const rise = tp < 0.18 ? 0 : Math.min(1, (tp - 0.18) / 0.52);
      const easeRise = 1 - Math.pow(1 - rise, 2.5);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, tp < 0.18 ? 0.82 - windup * 0.24 : THREE.MathUtils.lerp(0.58, 0.98, easeRise), kSkill, dt);
      rig.pelvisPivot.rotation.y = tp < 0.18 ? damp(rig.pelvisPivot.rotation.y, -0.7 * windup, kSkill, dt) : easeRise * Math.PI * 1.95;
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.46, -0.32, easeRise) * (1 - zanshinBlend * 0.45), kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.38, -1.25, easeRise), kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.6, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.58, -2.78, easeRise), kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.42, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.18, kSkill, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.24, -0.58, easeRise), kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, tp < 0.18 ? -0.82 : -0.24, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, tp < 0.18 ? 1.15 : 0.38, kSkill, dt);
    } else if (thunderSkillProfile === 'rumble_flash_dome') {
      // 6th Form — Dengō Raigō (Rumble and Flash): Tall centered stance -> 3-axis omnidirectional high/mid/low lightning dome slashes -> poised guard
      const activeP = tp < 0.16 ? 0 : Math.min(1, (tp - 0.16) / 0.66);
      const omni = activeP * Math.PI * 6;
      const amp = 1 - zanshinBlend * 0.65;
      rig.pelvisPivot.rotation.y = tp < 0.16 ? damp(rig.pelvisPivot.rotation.y, -0.6, kSkill, dt) : activeP * Math.PI * 4.2;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.84 + Math.sin(omni) * 0.06 * amp, kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.1 + Math.cos(omni) * 0.22 * amp, kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, Math.sin(omni) * 0.28 * amp, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.25 - Math.cos(omni) * 0.45 * amp, kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.78, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.52 + Math.sin(omni * 1.5) * 0.95 * amp, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, Math.cos(omni * 1.2) * 1.38 * amp, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.22, kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -1.3 * Math.sign(Math.cos(omni) || 1), kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.35, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.25, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.52, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.52, kSkill, dt);
    } else if (thunderSkillProfile === 'flaming_thunder_god') {
      // 7th Form — Honoikazuchi no Kami (Flaming Thunder God): Ultra-low coiled dragon stance -> blinding supersonic horizontal dragon cleave -> heroic Zanshin
      const coil = tp < 0.2 ? tp / 0.2 : Math.max(0, 1 - (tp - 0.2) / 0.24);
      const cleave = tp < 0.2 ? 0 : Math.min(1, (tp - 0.2) / 0.28);
      const easeCleave = 1 - Math.pow(1 - cleave, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.66 - coil * 0.16, 0.76, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.48 * (1 - easeCleave * 0.3), 0.16, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, THREE.MathUtils.lerp(-0.24, 0.3, easeCleave) * (1 - zanshinBlend * 0.5), kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-1.12, 1.38, easeCleave) * (1 - zanshinBlend * 0.35), kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.72, 0.92, easeCleave), kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.64, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.22, -1.68, easeCleave), kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-1.08, 1.5, easeCleave), kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.15, -0.1, easeCleave), kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -1.34, kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.96, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.72, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.26, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 1.05, kSkill, dt);
    } else if (thunderSkillProfile === 'sixfold_zigzag') {
      // 8th Form — Hekireki Issen: Rokuren (Sixfold): Initial low crouch -> 6 razor-sharp ricochet corner cuts -> skidding brake Zanshin
      const activeP = tp < 0.14 ? 0 : Math.min(1, (tp - 0.14) / 0.68);
      const legPhase = activeP * 6.0;
      const bounce = tp < 0.14 ? -1 : Math.sin(legPhase * Math.PI);
      const bank = bounce >= 0 ? 1 : -1;
      const amp = 1 - zanshinBlend * 0.65;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.62 + Math.abs(bounce) * 0.08, 0.74, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.4, 0.18, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, bank * 0.34 * amp, kSkill, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, bounce * 1.16 * amp, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.46, kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.52 - bank * 0.26 * amp, kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.54, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, bounce * 1.46 * amp, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.22, kSkill, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, bounce * -1.2 * amp, kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.72, kSkill, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.5, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.98, kSkill, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.86, kSkill, dt);
    } else {
      // 10th Form ULTIMATE — Raikō Tenrai (Heavenly Judgment): Coiled launch -> soaring two-handed overhead leap -> colossal meteor cleave -> grounded Zanshin
      const windup = tp < 0.16 ? tp / 0.16 : 1;
      const slam = tp < 0.44 ? 0 : Math.min(1, (tp - 0.44) / 0.28);
      const easeSlam = 1 - Math.pow(1 - slam, 2.5);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, tp < 0.16 ? 0.82 - windup * 0.2 : tp < 0.44 ? 0.98 : THREE.MathUtils.lerp(0.62, 0.74, zanshinBlend), kSkill, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(-0.3, 0.56, easeSlam) * (1 - zanshinBlend * 0.45), kSkill, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.86, -0.28, easeSlam), kSkill, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, 0.28, kSkill, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.22, kSkill, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.76, -0.32, easeSlam), kSkill, dt);
      rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, -0.28, kSkill, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.22, kSkill, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.32, kSkill, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.4, kSkill, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.48, 0.78, easeSlam), kSkill, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, tp < 0.44 ? -0.42 : -0.92, kSkill, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, tp < 0.44 ? 0.85 : 1.22, kSkill, dt);
    }
  }

  // 5c. Dedicated Demon Slayer Flame Breathing 9-Form Articulated Choreography
  const isFlameSkillActive = Boolean(flameSkillProfile && flameSkillProgress > 0 && flameSkillProgress < 1);
  if (isFlameSkillActive && !isThunderSkillActive) {
    const fp = THREE.MathUtils.clamp(flameSkillProgress, 0, 1);
    const kFlame = 26;
    const zanshinBlend = fp > 0.8 ? (fp - 0.8) / 0.2 : 0;
    rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 18, dt);

    if (flameSkillProfile === 'unknowing_fire_dash') {
      // 1st Form — Shiranui (Unknowing Fire): Deep sprinter lunge wind-up -> explosive horizontal decapitation dash -> low forward Zanshin
      const coil = fp < 0.2 ? fp / 0.2 : Math.max(0, 1 - (fp - 0.2) / 0.22);
      const cut = fp < 0.2 ? 0 : Math.min(1, (fp - 0.2) / 0.3);
      const easeCut = 1 - Math.pow(1 - cut, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.68 - coil * 0.1, 0.76, zanshinBlend), kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.38, 0.16, zanshinBlend), kFlame, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-0.98, 1.28, easeCut) * (1 - zanshinBlend * 0.35), kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.68, 0.72, easeCut), kFlame, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.56, kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.22, -1.66, easeCut), kFlame, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, THREE.MathUtils.lerp(-0.84, 0.74, easeCut), kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.96, 1.5, easeCut), kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.16, kFlame, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, THREE.MathUtils.lerp(-0.22, -1.34, easeCut), kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.84, kFlame, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.58, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.04, kFlame, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.78, kFlame, dt);
    } else if (flameSkillProfile === 'rising_scorching_sun') {
      // 2nd Form — Nobori En Ten (Rising Scorching Sun): Deep low crouch -> soaring vertical solar uppercut -> apex Zanshin
      const windup = fp < 0.18 ? fp / 0.18 : 1;
      const rise = fp < 0.18 ? 0 : Math.min(1, (fp - 0.18) / 0.48);
      const easeRise = 1 - Math.pow(1 - rise, 2.6);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, fp < 0.18 ? 0.82 - windup * 0.24 : THREE.MathUtils.lerp(0.58, 0.98, easeRise), kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.46, -0.32, easeRise) * (1 - zanshinBlend * 0.45), kFlame, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(0.7, -0.48, easeRise) * (1 - zanshinBlend * 0.4), kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.62, -2.88, easeRise), kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.34, kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.14, kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(0.36, -1.72, easeRise), kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, fp < 0.18 ? -0.84 : -0.26, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, fp < 0.18 ? 1.16 : 0.4, kFlame, dt);
    } else if (flameSkillProfile === 'blazing_universe') {
      // 3rd Form — Kien Banshō (Blazing Universe): High two-handed overhead poise -> crushing vertical blaze cleave -> low anchored Zanshin
      const slam = fp < 0.28 ? 0 : Math.min(1, (fp - 0.28) / 0.32);
      const easeSlam = 1 - Math.pow(1 - slam, 2.5);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, fp < 0.28 ? 0.92 : THREE.MathUtils.lerp(0.66, 0.74, zanshinBlend), kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(-0.28, 0.56, easeSlam) * (1 - zanshinBlend * 0.4), kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.88, -0.26, easeSlam), kFlame, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, 0.24, kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.76, -0.34, easeSlam), kFlame, dt);
      rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, -0.24, kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.2, kFlame, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.28, kFlame, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.34, 0.88, easeSlam), kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, fp < 0.28 ? -0.32 : -0.84, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, fp < 0.28 ? 0.45 : 1.12, kFlame, dt);
    } else if (flameSkillProfile === 'blooming_flame_undulation') {
      // 4th Form — Sei En no Uneri (Blooming Flame Undulation): Rooted defensive stance -> continuous 2.5-turn circular flame-shield sweep -> defensive Zanshin
      const spinP = fp < 0.14 ? 0 : Math.min(1, (fp - 0.14) / 0.68);
      rig.pelvisPivot.rotation.y = fp < 0.14 ? damp(rig.pelvisPivot.rotation.y, -0.8, kFlame, dt) : spinP * Math.PI * 5.0;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.74, kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.18, kFlame, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.16 * (1 - zanshinBlend), kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.48, kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.4, kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.22, kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.08, kFlame, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.68, kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.52, kFlame, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.36, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.74, kFlame, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.68, kFlame, dt);
    } else if (flameSkillProfile === 'flame_tiger') {
      // 5th Form — Enko (Flame Tiger): Predatory beast crouch -> ferocious lunging triple claw-rip slashes -> wide roaring Zanshin
      const activeP = fp < 0.18 ? 0 : Math.min(1, (fp - 0.18) / 0.64);
      const osc = fp < 0.18 ? -0.9 : Math.sin(activeP * 3.0 * Math.PI);
      const oscCos = fp < 0.18 ? 0.6 : Math.cos(activeP * 3.0 * Math.PI);
      const amp = 1 - zanshinBlend * 0.55;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, fp < 0.18 ? 0.6 : 0.7 + Math.abs(oscCos) * 0.08, kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, fp < 0.18 ? 0.46 : 0.34, kFlame, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, osc * 0.3 * amp, kFlame, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, osc * 1.24 * amp, kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.42 + oscCos * 0.75 * amp, kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, osc * 1.5 * amp, kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.2, kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.05 + osc * 0.55 * amp, kFlame, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.78, kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.82, kFlame, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.58, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.06, kFlame, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.88, kFlame, dt);
    } else if (flameSkillProfile === 'dancing_ember_flurry') {
      // 6th Form — Shōen no Mai (Dancing Ember Flurry): Agile high-tempo footwork -> 5 rapid figure-8 X-slash wrist whips -> nimble Zanshin
      const activeP = fp < 0.14 ? 0 : Math.min(1, (fp - 0.14) / 0.68);
      const osc = fp < 0.14 ? -0.7 : Math.sin(activeP * 5.0 * Math.PI);
      const oscCos = fp < 0.14 ? 0.5 : Math.cos(activeP * 5.0 * Math.PI);
      const amp = 1 - zanshinBlend * 0.65;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.76 + Math.abs(oscCos) * 0.06, kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.2, kFlame, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, osc * 0.24 * amp, kFlame, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, osc * 1.05 * amp, kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.36 + oscCos * 0.62 * amp, kFlame, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, osc * 0.58 * amp, kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, osc * 1.42 * amp, kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.26, kFlame, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -osc * 1.24 * amp, kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.28 - osc * 0.45 * amp, kFlame, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.58, kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.48, kFlame, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.34, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.66, kFlame, dt);
    } else if (flameSkillProfile === 'crimson_flame_wave') {
      // 7th Form — Kōen Reppa (Crimson Flame Wave): Wide rooted stance -> twin ranged forward-then-backhand sweeping launches -> poised wide Zanshin
      const slash1 = fp < 0.18 ? 0 : Math.min(1, (fp - 0.18) / 0.26);
      const slash2 = fp < 0.48 ? 0 : Math.min(1, (fp - 0.48) / 0.28);
      const ease1 = 1 - Math.pow(1 - slash1, 3);
      const ease2 = 1 - Math.pow(1 - slash2, 3);
      const sweepYaw = THREE.MathUtils.lerp(-1.05, 1.18, ease1) - ease2 * 2.1;
      const sweepArmZ = THREE.MathUtils.lerp(-1.02, 1.45, ease1) - ease2 * 2.35;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.72, kFlame, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.22, kFlame, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, sweepYaw * (1 - zanshinBlend * 0.4), kFlame, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.58, kFlame, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, sweepArmZ * (1 - zanshinBlend * 0.35), kFlame, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.16, kFlame, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, (ease2 > 0.1 ? 1.1 : -1.25), kFlame, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.5 + ease1 * 0.85, kFlame, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.62, kFlame, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.68, kFlame, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.48, kFlame, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.9, kFlame, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.72, kFlame, dt);
    } else if (flameSkillProfile === 'hellfire_tempest') {
      // 8th Form — Gōka no Tachi (Hellfire Tempest): Spring crouch -> aerial 2-turn corkscrew spin -> crushing two-handed vertical plunge slam!
      if (fp < 0.16) {
        const w = fp / 0.16;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.82 - w * 0.24, kFlame, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.46 * w, kFlame, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, -0.85 * w, kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.6, kFlame, dt);
      } else if (fp < 0.56) {
        const spinP = (fp - 0.16) / 0.4;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.94, kFlame, dt);
        rig.pelvisPivot.rotation.y = spinP * Math.PI * 4.0;
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, -0.14, kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -2.15, kFlame, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.15, kFlame, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.95, kFlame, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.78, kFlame, dt);
      } else {
        const slamP = Math.min(1, (fp - 0.56) / 0.24);
        const easeSlam = 1 - Math.pow(1 - slamP, 2.5);
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.92, 0.6, easeSlam), kFlame, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0, kFlame, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(-0.22, 0.58, easeSlam) * (1 - zanshinBlend * 0.35), kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.82, -0.28, easeSlam), kFlame, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.72, -0.32, easeSlam), kFlame, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.18, kFlame, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.18, kFlame, dt);
        rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.4, 0.85, easeSlam), kFlame, dt);
        rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.96, kFlame, dt);
        rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.24, kFlame, dt);
      }
    } else {
      // 9th Form ULTIMATE — RENGOKU (Purgatory): Iconic Kyojuro Stance -> Spinning Blazing Dragon Spiral Charge -> Heroic Zanshin Finisher
      if (fp < 0.24) {
        const windup = fp / 0.24;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.74 - windup * 0.18, kFlame, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.42 * windup, kFlame, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, -0.9 * windup, kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.92 * windup, kFlame, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.68 * windup, kFlame, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.52 * windup, kFlame, dt);
        rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.92 * windup, kFlame, dt);
        rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.22 * windup, kFlame, dt);
      } else if (fp < 0.74) {
        const dashP = (fp - 0.24) / 0.5;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.76, kFlame, dt);
        rig.pelvisPivot.rotation.y = dashP * Math.PI * 4.5;
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.46, kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.58, kFlame, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.48, kFlame, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.14, kFlame, dt);
      } else {
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.78, kFlame, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.14, kFlame, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0.96, kFlame, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.36, kFlame, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.44, kFlame, dt);
      }
    }
  }

  // 5d. Dedicated Demon Slayer Water Breathing 10-Form Articulated Choreography
  const isWaterSkillActive = Boolean(waterSkillProfile && waterSkillProgress > 0 && waterSkillProgress < 1);
  if (isWaterSkillActive && !isThunderSkillActive && !isFlameSkillActive) {
    const wp = THREE.MathUtils.clamp(waterSkillProgress, 0, 1);
    const kWater = 26;
    const zanshinBlend = wp > 0.8 ? (wp - 0.8) / 0.2 : 0;
    if (waterSkillProfile !== 'water_wheel') {
      rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 18, dt);
    }

    if (waterSkillProfile === 'water_surface_slash') {
      // 1st Form — Minamo Giri (Water Surface Slash): Low calm draw -> razor-flat 180° horizontal decapitation wave -> composed Zanshin
      const cut = wp < 0.2 ? 0 : Math.min(1, (wp - 0.2) / 0.34);
      const easeCut = 1 - Math.pow(1 - cut, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.68, 0.76, zanshinBlend), kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.28, 0.14, zanshinBlend), kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-1.08, 1.34, easeCut) * (1 - zanshinBlend * 0.35), kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.66, 0.62, easeCut), kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.48, kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.35, -1.62, easeCut), kWater, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, THREE.MathUtils.lerp(-0.85, 0.78, easeCut), kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.92, 1.52, easeCut), kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.14, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, THREE.MathUtils.lerp(-0.2, -1.38, easeCut), kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.82, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.58, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.02, kWater, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.72, kWater, dt);
    } else if (waterSkillProfile === 'water_wheel') {
      // 2nd Form — Mizu Guruma (Water Wheel): Spring crouch -> full 360° vertical forward somersault wheel slash -> clean grounded landing Zanshin
      const wheelSpin = wp < 0.14 ? 0 : Math.min(1, (wp - 0.14) / 0.66);
      const wheelEase = wheelSpin * wheelSpin * (3 - 2 * wheelSpin);
      const flipAngle = wheelSpin >= 1 ? 0 : wheelEase * Math.PI * 2;
      const tuck = Math.sin(wheelSpin * Math.PI);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, wp < 0.14 ? 0.66 : 0.82 + tuck * 0.24, kWater, dt);
      rig.pelvisPivot.rotation.x = flipAngle;
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0.18 * tuck, kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, wp < 0.14 ? 0.42 : 0.42 * tuck + 0.12 * zanshinBlend, kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.55, -1.35, zanshinBlend), kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 0.24, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.42, -1.05, zanshinBlend), kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.24, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.18, kWater, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.26, kWater, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, 0.58 * (1 - zanshinBlend * 0.5), kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.95 * tuck - 0.24, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, -0.75 * tuck + 0.18, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.35 * tuck + 0.24, kWater, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 1.2 * tuck + 0.22, kWater, dt);
    } else if (waterSkillProfile === 'flowing_dance') {
      // 3rd Form — Ryūryū Mai (Flowing Dance): Graceful serpentine figure-8 footwork & sweeping wave arcs -> fluid Zanshin
      const activeP = wp < 0.12 ? 0 : Math.min(1, (wp - 0.12) / 0.72);
      const wave = Math.sin(activeP * Math.PI * 4.5);
      const bank = Math.cos(activeP * Math.PI * 4.5);
      const amp = 1 - zanshinBlend * 0.6;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.74 + Math.abs(bank) * 0.08, kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, wave * 1.18 * amp, kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.24, kWater, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, bank * 0.26 * amp, kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.48 + bank * 0.45 * amp, kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, wave * 1.44 * amp, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.2, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -wave * 1.18 * amp, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.45 - bank * 0.45 * amp, kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.58 - wave * 0.25 * amp, kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.58 * Math.max(0, wave) - 0.25, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, -0.58 * Math.max(0, -wave) - 0.25, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.72, kWater, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.72, kWater, dt);
    } else if (waterSkillProfile === 'striking_tide') {
      // 4th Form — Uchishio (Striking Tide): 3 consecutive surging tide slashes (low-right, high-left, sweeping cleave) -> Zanshin
      const activeP = wp < 0.14 ? 0 : Math.min(1, (wp - 0.14) / 0.68);
      const beat = wp < 0.14 ? -0.85 : Math.sin(activeP * Math.PI * 6.0);
      const stepPhase = Math.floor(activeP * 3);
      const lift = stepPhase === 1 ? -0.18 : 0.34;
      const amp = 1 - zanshinBlend * 0.6;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.72, kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, beat * 1.22 * amp, kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, lift * amp + 0.12 * zanshinBlend, kWater, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, beat * 0.22 * amp, kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.55 - (stepPhase === 1 ? 0.55 : 0) * amp, kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, beat * 1.48 * amp, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.18, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -beat * 1.28 * amp, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.42, kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.56, kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.74, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.48, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.92, kWater, dt);
    } else if (waterSkillProfile === 'blessed_rain') {
      // 5th Form — Kanten no Jiu (Blessed Rain After the Drought): Serene poised pause -> single merciful fluid arc -> gentle Zanshin
      const arc = wp < 0.24 ? 0 : Math.min(1, (wp - 0.24) / 0.54);
      const smoothArc = arc * arc * (3 - 2 * arc);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.84 - smoothArc * 0.08, kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-0.78, 0.92, smoothArc) * (1 - zanshinBlend * 0.35), kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(-0.08, 0.24, smoothArc), kWater, dt);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, THREE.MathUtils.lerp(0.06, 0.22, smoothArc), kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.35, -1.15, smoothArc), kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(-0.62, 1.38, smoothArc), kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.16, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, THREE.MathUtils.lerp(0.24, -1.12, smoothArc), kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-1.1, 0.35, smoothArc), kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.42, kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.38, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.28, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.45, kWater, dt);
    } else if (waterSkillProfile === 'whirlpool') {
      // 6th Form — Nejire Uzu (Whirlpool): Coiled crouch -> high-speed 3-turn helical water vortex -> Zanshin stop
      const spinP = wp < 0.14 ? 0 : Math.min(1, (wp - 0.14) / 0.68);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.78 + Math.sin(spinP * Math.PI) * 0.16, kWater, dt);
      rig.pelvisPivot.rotation.y = wp < 0.14 ? damp(rig.pelvisPivot.rotation.y, -0.9, kWater, dt) : spinP * Math.PI * 6.0;
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.22, kWater, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0.24 * (1 - zanshinBlend), kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.56, kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.48, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.14, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -1.36, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.12, kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.92, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.62, kWater, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.62, kWater, dt);
    } else if (waterSkillProfile === 'drop_ripple_thrust') {
      // 7th Form — Shizuku Hamon Tsuki (Drop Ripple Thrust): Fastest coiled stance -> laser-straight two-hand piercing thrust -> sharp Zanshin
      const thrust = wp < 0.18 ? 0 : Math.min(1, (wp - 0.18) / 0.22);
      const easeThrust = 1 - Math.pow(1 - thrust, 3);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.62, 0.74, easeThrust), kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(0.24, 0.44, easeThrust) * (1 - zanshinBlend * 0.4), kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, THREE.MathUtils.lerp(-0.74, 0.36, easeThrust) * (1 - zanshinBlend * 0.35), kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.42, -1.68, easeThrust), kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, THREE.MathUtils.lerp(0.32, 0.08, easeThrust), kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.55, -0.04, easeThrust), kWater, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(0.1, 0.92, easeThrust), kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-0.68, -1.42, easeThrust), kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.22, kWater, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, THREE.MathUtils.lerp(-1.35, -0.25, easeThrust), kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.94, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.72, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.18, kWater, dt);
    } else if (waterSkillProfile === 'waterfall_basin') {
      // 8th Form — Takitsubo (Waterfall Basin): High soaring leap with two-handed overhead grip -> crushing vertical waterfall slam -> Zanshin
      const slam = wp < 0.4 ? 0 : Math.min(1, (wp - 0.4) / 0.26);
      const easeSlam = 1 - Math.pow(1 - slam, 2.5);
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, wp < 0.4 ? 0.96 : THREE.MathUtils.lerp(0.62, 0.74, zanshinBlend), kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, THREE.MathUtils.lerp(-0.32, 0.58, easeSlam) * (1 - zanshinBlend * 0.4), kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.88, -0.28, easeSlam), kWater, dt);
      rig.rightShoulderPivot.rotation.y = damp(rig.rightShoulderPivot.rotation.y, 0.26, kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.2, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, THREE.MathUtils.lerp(-2.78, -0.32, easeSlam), kWater, dt);
      rig.leftShoulderPivot.rotation.y = damp(rig.leftShoulderPivot.rotation.y, -0.26, kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, 0.2, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.28, kWater, dt);
      rig.leftElbowPivot.rotation.x = damp(rig.leftElbowPivot.rotation.x, -0.36, kWater, dt);
      rig.rightWristPivot.rotation.x = damp(rig.rightWristPivot.rotation.x, THREE.MathUtils.lerp(-0.48, 0.82, easeSlam), kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, wp < 0.4 ? -0.45 : -0.96, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, wp < 0.4 ? 0.25 : 0.58, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, wp < 0.4 ? 0.88 : 1.24, kWater, dt);
    } else if (waterSkillProfile === 'splashing_water_flow') {
      // 9th Form — Suiryū Shibuki (Splashing Water Flow): 5 agile zigzag splashing footwork dashes & alternating rapid cross-slashes -> Zanshin
      const activeP = wp < 0.12 ? 0 : Math.min(1, (wp - 0.12) / 0.72);
      const zig = wp < 0.12 ? -0.8 : Math.sin(activeP * Math.PI * 10.0);
      const bank = zig >= 0 ? 1 : -1;
      const amp = 1 - zanshinBlend * 0.65;
      rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.68 + Math.abs(zig) * 0.1, kWater, dt);
      rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, zig * 1.18 * amp, kWater, dt);
      rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.36, kWater, dt);
      rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, bank * 0.3 * amp, kWater, dt);
      rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.52, kWater, dt);
      rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, zig * 1.48 * amp, kWater, dt);
      rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.22, kWater, dt);
      rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -zig * 1.24 * amp, kWater, dt);
      rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, 0.44, kWater, dt);
      rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.52 - bank * 0.24 * amp, kWater, dt);
      rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -0.72, kWater, dt);
      rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.52, kWater, dt);
      rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 0.96, kWater, dt);
      rig.rightKneePivot.rotation.x = damp(rig.rightKneePivot.rotation.x, 0.84, kWater, dt);
    } else {
      // 10th Form ULTIMATE — Seisei Ruten (Constant Flux / Water Dragon):
      // Phase 1: Deep focused river-coil draw -> Phase 2: Accelerating 4.5-turn surging Water Dragon spiral -> Phase 3: Heroic Zanshin follow-through
      if (wp < 0.22) {
        const c = wp / 0.22;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, THREE.MathUtils.lerp(0.8, 0.56, c), kWater, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.52 * c, kWater, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, -0.82 * c, kWater, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -0.58, kWater, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, -0.82, kWater, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -1.05, kWater, dt);
        rig.leftHipPivot.rotation.x = damp(rig.leftHipPivot.rotation.x, -1.02 * c, kWater, dt);
        rig.rightHipPivot.rotation.x = damp(rig.rightHipPivot.rotation.x, 0.72 * c, kWater, dt);
        rig.leftKneePivot.rotation.x = damp(rig.leftKneePivot.rotation.x, 1.32 * c, kWater, dt);
      } else if (wp < 0.78) {
        const surgeP = (wp - 0.22) / 0.56;
        const accelTurns = Math.pow(surgeP, 1.25) * 4.5;
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.74 + Math.sin(surgeP * Math.PI * 3) * 0.1, kWater, dt);
        rig.pelvisPivot.rotation.y = accelTurns * Math.PI * 2;
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.42, kWater, dt);
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, Math.sin(surgeP * Math.PI * 5) * 0.24, kWater, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.58 + Math.sin(surgeP * Math.PI * 6) * 0.35, kWater, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.5, kWater, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.14, kWater, dt);
        rig.rightWristPivot.rotation.z = damp(rig.rightWristPivot.rotation.z, -1.36, kWater, dt);
        rig.leftShoulderPivot.rotation.x = damp(rig.leftShoulderPivot.rotation.x, -0.85, kWater, dt);
        rig.leftShoulderPivot.rotation.z = damp(rig.leftShoulderPivot.rotation.z, -0.82, kWater, dt);
      } else {
        rig.pelvisPivot.position.y = damp(rig.pelvisPivot.position.y, 0.76, kWater, dt);
        rig.spinePivot.rotation.x = damp(rig.spinePivot.rotation.x, 0.14, kWater, dt);
        rig.spinePivot.rotation.z = damp(rig.spinePivot.rotation.z, 0, kWater, dt);
        rig.pelvisPivot.rotation.y = damp(rig.pelvisPivot.rotation.y, 0.96, kWater, dt);
        rig.rightShoulderPivot.rotation.x = damp(rig.rightShoulderPivot.rotation.x, -1.36, kWater, dt);
        rig.rightShoulderPivot.rotation.z = damp(rig.rightShoulderPivot.rotation.z, 1.44, kWater, dt);
        rig.rightElbowPivot.rotation.x = damp(rig.rightElbowPivot.rotation.x, -0.18, kWater, dt);
      }
    }
  } else if (!isThunderSkillActive && !isFlameSkillActive) {
    // Ensure somersault pelvis pitch always resets cleanly outside active breathing skills
    if (Math.abs(rig.pelvisPivot.rotation.x) > 0.001) {
      rig.pelvisPivot.rotation.x = damp(rig.pelvisPivot.rotation.x, 0, 16, dt);
    }
  }

  // Post-Skill Kinematic Sole Clamp: Ensure low-stance Thunder/Flame/Water Breathing forms never push sandals below ground (y = 0.000)
  if (isGrounded && resolvedState !== 'dead' && resolvedState !== 'roll') {
    const postSkillLowestSole = Math.min(
      computeLegLowestYFromPelvis(
        rig.leftHipPivot.rotation.x,
        rig.leftHipPivot.rotation.z,
        rig.leftKneePivot.rotation.x,
        rig.leftAnklePivot.rotation.x,
        -0.1
      ),
      computeLegLowestYFromPelvis(
        rig.rightHipPivot.rotation.x,
        rig.rightHipPivot.rotation.z,
        rig.rightKneePivot.rotation.x,
        rig.rightAnklePivot.rotation.x,
        0.1
      )
    );
    if (rig.pelvisPivot.position.y + postSkillLowestSole < 0) {
      rig.pelvisPivot.position.y = -postSkillLowestSole;
    }
  }

  updatePhysicsChains();

  // 6. Update 100%-Katana-Aligned Swept Blade Ribbon Trail (Colorless without Breathing, Colored with Breathing)
  const ribbonP = THREE.MathUtils.clamp(
    actionProgress || (swingTimer > 0 ? 1 - swingTimer / Math.max(0.2, swingDuration) : 0),
    0,
    1
  );
  const isHeavyBurstWindow =
    (resolvedState === 'heavy_attack' && ribbonP >= 0.36 && ribbonP <= 0.78) ||
    (resolvedState === 'guard_counter' && ribbonP >= 0.18 && ribbonP <= 0.72) ||
    (resolvedState === 'jump_attack' && ribbonP >= 0.28 && ribbonP <= 0.74);

  const heavyWeaponMode: 'katana' | 'axe' | 'fists' | null = isHeavyBurstWindow
    ? hasBladeInHand
      ? 'katana'
      : rig.equippedWeapon === 'axe_woodcutter'
      ? 'axe'
      : 'fists'
    : null;

  const lightTrailStart = comboStep === 4 ? 0.28 : 0.2;
  const lightTrailEnd = comboStep === 4 ? 0.66 : 0.59;
  const isKatanaTrailActive =
    hasBladeInHand &&
    rig.katanaGroup.visible &&
    (isThunderSkillActive ||
      isFlameSkillActive ||
      isWaterSkillActive ||
      (resolvedState === 'light_attack' &&
        swingTimer > 0 &&
        ribbonP >= lightTrailStart &&
        ribbonP <= lightTrailEnd) ||
      (resolvedState === 'heavy_attack' && ribbonP >= 0.36 && ribbonP <= 0.76) ||
      (resolvedState === 'running_attack' && ribbonP >= 0.18 && ribbonP <= 0.62) ||
      (resolvedState === 'jump_attack' && ribbonP >= 0.3 && ribbonP <= 0.68) ||
      (resolvedState === 'guard_counter' && ribbonP >= 0.2 && ribbonP <= 0.62) ||
      (resolvedState === 'parry' && ribbonP >= 0.05 && ribbonP <= 0.6) ||
      (resolvedState === 'riposte' && ribbonP >= 0.24 && ribbonP <= 0.74) ||
      (rig.sheathAnimMode === 'drawing' && rig.sheathAnimTimer > 0) ||
      (rig.sheathAnimMode === 'sheathing' &&
        rig.sheathAnimTimer > rig.sheathAnimDuration * 0.64));

  // Without Breathing: crisp white Demon Slayer slash trail; With Breathing: matching color & pattern style!
  const effectiveRibbonHex = isWaterSkillActive
    ? 0x38bdf8
    : isFlameSkillActive
    ? 0xf97316
    : isThunderSkillActive
    ? 0xfde047
    : trailVis.ribbonColorHex;
  const effectiveOpacityScale =
    isThunderSkillActive || isFlameSkillActive || isWaterSkillActive ? 1.0 : trailVis.opacityScale;

  // Adjust sprint blade shimmer opacity to respect colorless vs breathing style
  if (
    isKatanaDash &&
    !isAttackCommitment &&
    resolvedState !== 'parry' &&
    !isThunderSkillActive &&
    !isFlameSkillActive &&
    !isWaterSkillActive
  ) {
    const chestDrive = Math.abs(Math.sin(rig.gaitPhase));
    bladeTrailMat.opacity = (0.12 + chestDrive * 0.08) * trailVis.coreOpacityScale;
  }

  const isBrandNewSwing =
    (isAttackState && ribbonP > 0 && ribbonP < 0.14) ||
    (isThunderSkillActive && thunderSkillProgress < 0.08) ||
    (isFlameSkillActive && flameSkillProgress < 0.08) ||
    (isWaterSkillActive && waterSkillProgress < 0.08);

  const isBasicElementalEdgeSwing =
    !isThunderSkillActive &&
    !isFlameSkillActive &&
    !isWaterSkillActive &&
    (trailVis.patternStyle === 'flame_tongues' ||
      trailVis.patternStyle === 'water_waves' ||
      trailVis.patternStyle === 'thunder_bolts');

  if (isBasicElementalEdgeSwing) {
    // Remove continuous black-outlined blade ribbon on Flame/Water/Thunder swings
    // (blade edge emits flames, water drops, or 3D jumping crackling lightning bolts instead)
    bladeTrailMat.opacity = 0;
  }

  rig.updateBladeRibbon(
    isKatanaTrailActive,
    dt,
    effectiveRibbonHex,
    isBrandNewSwing,
    effectiveOpacityScale,
    isWaterSkillActive
      ? 'water_waves'
      : isFlameSkillActive
      ? 'flame_tongues'
      : isThunderSkillActive
      ? 'thunder_bolts'
      : trailVis.patternStyle,
    trailVis.tintByVertexColor,
    elapsed,
    isWaterSkillActive
      ? 0xe0f2fe
      : isFlameSkillActive
      ? 0xfef08a
      : isThunderSkillActive
      ? 0x38bdf8
      : trailVis.coreColorHex,
    isThunderSkillActive ||
      isFlameSkillActive ||
      isWaterSkillActive ||
      resolvedState === 'heavy_attack' ||
      resolvedState === 'guard_counter'
      ? 4
      : ((comboStep - 1) % 4) + 1,
    heavyWeaponMode,
    !isBasicElementalEdgeSwing,
    cameraQuaternion
  );

  // Animate Loose Volumetric Demon Slayer Relic Blade Auras when blade is drawn
  if (rig.katanaGroup.visible) {
    const animateOrbitWispGroup = (
      auraGroup: THREE.Group | undefined,
      spinRate: number,
      bobSpeed: number,
      radialAmp: number
    ) => {
      if (!auraGroup?.visible) return;
      auraGroup.rotation.y = elapsed * spinRate;
      const children = auraGroup.children;
      for (let i = 0; i < children.length; i++) {
        const ch = children[i];
        if (ch.userData.baseY !== undefined) {
          const baseY = Number(ch.userData.baseY);
          const baseRad = Number(ch.userData.baseRad);
          const baseAng = Number(ch.userData.baseAng);
          const wave = Math.sin(elapsed * bobSpeed + i * 1.15);
          const rCur = baseRad + wave * radialAmp;
          ch.position.set(
            Math.cos(baseAng) * rCur,
            baseY + Math.cos(elapsed * (bobSpeed * 0.8) + i * 0.9) * 0.045,
            Math.sin(baseAng) * rCur
          );
          const s = 0.88 + Math.sin(elapsed * (bobSpeed * 1.2) + i) * 0.16;
          ch.scale.set(s, 0.92 + Math.cos(elapsed * bobSpeed + i) * 0.14, s);
        }
      }
    };
    if (rig.katanaThunderAuraGroup?.visible) {
      const thunderAuraBoost =
        1.0 +
        (isKatanaDash ? 0.22 : 0) +
        (rig.isBreathing ? 0.28 : 0) +
        (isAttackCommitment || resolvedState === 'parry' ? 0.36 : 0) +
        (isThunderSkillActive ? 0.62 : 0);
      updateThunderBladeAuraGroup(rig.katanaThunderAuraGroup, elapsed, thunderAuraBoost);
    }
    if (rig.katanaFlameAuraGroup?.visible) {
      const flameAuraBoost =
        1.0 +
        (isKatanaDash ? 0.22 : 0) +
        (rig.isBreathing ? 0.30 : 0) +
        (isAttackCommitment || resolvedState === 'parry' ? 0.38 : 0) +
        (isFlameSkillActive ? 0.65 : 0);
      updateFlameBladeAuraGroup(rig.katanaFlameAuraGroup, elapsed, flameAuraBoost);
    }
    if (rig.katanaWaterAuraGroup?.visible) {
      const waterAuraBoost =
        1.0 +
        (isKatanaDash ? 0.22 : 0) +
        (rig.isBreathing ? 0.28 : 0) +
        (isAttackCommitment || resolvedState === 'parry' ? 0.36 : 0) +
        (isWaterSkillActive ? 0.62 : 0);
      updateWaterBladeAuraGroup(rig.katanaWaterAuraGroup, elapsed, waterAuraBoost);
    }
    animateOrbitWispGroup(rig.katanaBlackAuraGroup, -3.2, 7.6, 0.022);
  }
}

export type OniCombatState =
  | 'spawning'
  | 'patrol'
  | 'chase'
  | 'windup'
  | 'strike'
  | 'recover'
  | 'stagger'
  | 'posture_broken'
  | 'feasting'
  | 'downed'
  | 'dying';

export type OniAttackType = 'claw_slash' | 'lunge_pounce' | 'blood_cleave' | 'combo_flurry';
export type OniArchetype =
  | 'feral'
  | 'brawler'
  | 'ronin'
  | 'noble'
  | 'spider'
  | 'brute'
  | 'shadow';

export interface OniEntity {
  id: string;
  name: string;
  tier: 'Menor' | 'Rastreador' | 'Lua Inferior' | 'Lua Superior';
  ruinRank?: RuinRank;
  ruinId?: 'raiko' | 'narukami' | 'emmei' | 'kagutsuchi' | 'mizuchi' | 'wadatsumi';
  isRuinResident?: boolean;
  isRuinBoss?: boolean;
  isFinalSelectionExam?: boolean;
  isFinalSelectionBoss?: boolean;
  isOnlineShared?: boolean;
  onlineTargetX?: number;
  onlineTargetZ?: number;
  onlineTargetYaw?: number;
  onlineLastAttackTick?: number;
  archetype: OniArchetype;
  outfit: OniOutfitStyle;
  group: THREE.Group;
  pelvisPivot: THREE.Group;
  spinePivot: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  clothMeshes: Array<{
    sim: DeformableClothSim;
    space: 'spine' | 'pelvis' | 'leftArm' | 'rightArm';
  }>;
  clothPrevX: number;
  clothPrevZ: number;
  clothPrevYaw: number;
  clothPrevLeftShX: number;
  clothPrevLeftShZ: number;
  clothPrevRightShX: number;
  clothPrevRightShZ: number;
  clothSkipResetDone: boolean;
  spiderLegs?: THREE.Mesh[];
  upperMoonAuraGroup?: THREE.Group;
  groundMistMesh: THREE.Mesh;
  slashArcMesh: THREE.Mesh;
  telegraphRingMesh: THREE.Mesh;
  titleSprite?: THREE.Sprite;
  titleTexture?: THREE.CanvasTexture;
  titlePowerCached?: number;
  critOrbSprite?: THREE.Sprite;
  critOrbMat?: THREE.SpriteMaterial;
  critOrbStepCached?: number;
  skinMat: THREE.MeshToonMaterial;
  faceMat: THREE.MeshToonMaterial;
  outfitMat: THREE.MeshToonMaterial;
  disposableMaterials: THREE.Material[];
  disposableTextures?: THREE.Texture[];
  baseScale: number;
  powerLevel: number;
  maxHp: number;
  hp: number;
  maxPosture: number;
  posture: number;
  postureDecayTimer: number;
  attackPower: number;
  speed: number;
  expReward: number;
  coinReward: number;
  attackCooldown: number;
  hitFlashTimer: number;
  patrolAngle: number;
  combatState: OniCombatState;
  stateTimer: number;
  stateDuration: number;
  attackType: OniAttackType;
  attackHitApplied: boolean;
  flankSign: -1 | 1;
  comboStep: number;
  comboRemaining: number;
  isParriedStagger: boolean;
  heavyStagger: boolean;
  knockbackVelX: number;
  knockbackVelZ: number;
  // Corpse-eating & intelligent obstacle navigation state
  feastCount: number;
  damageMult: number;
  feastTargetKind: 'none' | 'player' | 'citizen' | 'guard' | 'traveler';
  feastTargetIndex: number;
  feastFxTimer: number;
  huntTargetKind: 'none' | 'player' | 'citizen' | 'guard' | 'traveler';
  huntTargetIndex: number;
  aiScanTimer?: number;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  steerSideSign: -1 | 1;
  // Clean decapitation state upon execution
  isDecapitated: boolean;
  neckStumpMesh: THREE.Mesh;
  headVelX: number;
  headVelY: number;
  headVelZ: number;
  headSpinX: number;
  headSpinY: number;
  headSpinZ: number;
}

let oniSharedMaterialsCache: {
  hornBone: THREE.MeshToonMaterial;
  hornObsidian: THREE.MeshToonMaterial;
  clawMat: THREE.MeshToonMaterial;
  ropeMat: THREE.MeshToonMaterial;
  bandageMat: THREE.MeshToonMaterial;
  ironArmorMat: THREE.MeshStandardMaterial;
  chitinMat: THREE.MeshToonMaterial;
  eyeSocketMat: THREE.MeshBasicMaterial;
  hairBlack: THREE.MeshToonMaterial;
  hairCrimson: THREE.MeshToonMaterial;
  hairSilver: THREE.MeshToonMaterial;
  inkOutline: THREE.MeshBasicMaterial;
} | null = null;

function getOniSharedMaterials() {
  if (oniSharedMaterialsCache) return oniSharedMaterialsCache;
  const grad = getAnimeToonGradient();

  oniSharedMaterialsCache = {
    hornBone: new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap: grad }),
    hornObsidian: new THREE.MeshToonMaterial({ color: 0x1c1917, gradientMap: grad }),
    clawMat: new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: grad }),
    ropeMat: new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: grad }),
    bandageMat: new THREE.MeshToonMaterial({ color: 0xd6d3d1, gradientMap: grad }),
    ironArmorMat: new THREE.MeshStandardMaterial({ color: 0x292524, metalness: 0.78, roughness: 0.35 }),
    chitinMat: new THREE.MeshToonMaterial({ color: 0x18181b, gradientMap: grad }),
    eyeSocketMat: new THREE.MeshBasicMaterial({ color: 0x050204 }),
    hairBlack: new THREE.MeshToonMaterial({ color: 0x121318, gradientMap: grad }),
    hairCrimson: new THREE.MeshToonMaterial({ color: 0x450a0a, gradientMap: grad }),
    hairSilver: new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: grad }),
    inkOutline: new THREE.MeshBasicMaterial({ color: 0x050408, side: THREE.BackSide }),
  };
  return oniSharedMaterialsCache;
}

const ONI_CRIT_ORB_STEPS = 20; // 0..20 (5% increments), 21 = critical/riposte ready, 22 = downed execution ready
const oniCritOrbTexCache: (THREE.CanvasTexture | undefined)[] = [];

function getOniCritOrbTexture(stepIndex: number): THREE.CanvasTexture {
  const clampedIdx = Math.max(0, Math.min(ONI_CRIT_ORB_STEPS + 2, stepIndex));
  const cached = oniCritOrbTexCache[clampedIdx];
  if (cached) return cached;

  const size = 96;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = 29;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const isCritReady = clampedIdx === ONI_CRIT_ORB_STEPS + 1;
  const isDownedReady = clampedIdx === ONI_CRIT_ORB_STEPS + 2;
  const progress =
    isCritReady || isDownedReady ? 1 : clampedIdx / ONI_CRIT_ORB_STEPS;

  // Outer aura halo when critical is building high or ready
  if (isCritReady || isDownedReady || progress >= 0.7) {
    const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, radius + 16);
    if (isDownedReady) {
      haloGrad.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
      haloGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.55)');
      haloGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else if (isCritReady) {
      haloGrad.addColorStop(0, 'rgba(251, 191, 36, 0.95)');
      haloGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.55)');
      haloGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    } else {
      haloGrad.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
      haloGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark obsidian spherical orb base
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 10, 16, 0.78)';
  ctx.fill();

  // Radial pie + rising glow fill representing critical/posture buildup
  if (progress > 0.001) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
    ctx.clip();

    // Soft inner radial fill from center proportional to progress
    const innerGrad = ctx.createRadialGradient(
      cx - radius * 0.18,
      cy - radius * 0.18,
      2,
      cx,
      cy,
      radius
    );
    if (isDownedReady) {
      innerGrad.addColorStop(0, '#FFFBEB');
      innerGrad.addColorStop(0.35, '#FACC15');
      innerGrad.addColorStop(0.75, '#EF4444');
      innerGrad.addColorStop(1, '#991B1B');
    } else if (isCritReady) {
      innerGrad.addColorStop(0, '#FFFFFF');
      innerGrad.addColorStop(0.4, '#FDE047');
      innerGrad.addColorStop(0.8, '#F97316');
      innerGrad.addColorStop(1, '#DC2626');
    } else if (progress >= 0.65) {
      innerGrad.addColorStop(0, '#FEF08A');
      innerGrad.addColorStop(0.55, '#F97316');
      innerGrad.addColorStop(1, '#B91C1C');
    } else {
      innerGrad.addColorStop(0, '#FEF3C7');
      innerGrad.addColorStop(0.6, '#F59E0B');
      innerGrad.addColorStop(1, '#B45309');
    }

    // Clockwise pie fill from top (-PI/2)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius - 2, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * progress);
    ctx.closePath();
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.restore();
  }

  // Crisp outer ink ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(7, 8, 12, 0.96)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Subtle rim track + bright progress arc on perimeter
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (progress > 0.001) {
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      radius - 1.5,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + Math.PI * 2 * progress
    );
    ctx.strokeStyle = isDownedReady
      ? '#FF3B30'
      : isCritReady
      ? '#FEF08A'
      : progress >= 0.65
      ? '#FBBF24'
      : '#FDE68A';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Glossy specular dot so it reads clearly as a tactile glowing orb ("bolinha")
  ctx.beginPath();
  ctx.arc(cx - radius * 0.3, cy - radius * 0.32, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();

  // Sharp 4-point critical sparkle when critical/execution is ready
  if (isCritReady || isDownedReady) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = isDownedReady ? '#EF4444' : '#FACC15';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    const outerR = 12;
    const innerR = 3.2;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  oniCritOrbTexCache[clampedIdx] = tex;
  return tex;
}

export function computeOniExpReward(powerLevel: number): number {
  return Math.max(920, Math.round(920 + Math.max(0, powerLevel - 3000) * 0.215));
}

export function disposeOniEntity(oni: OniEntity) {
  oni.disposableMaterials.forEach((m) => m.dispose());
  oni.disposableTextures?.forEach((t) => t.dispose());
  oni.clothMeshes?.forEach((c) => c.sim.dispose());
}

/**
 * Safely disposes all per-instance GPU resources (geometries, materials, textures, and cloth sims)
 * belonging to a SlayerRig while strictly preserving module-level shared singletons.
 */
export function disposeSlayerCharacter(rig: SlayerRig) {
  rig.clothMeshes?.forEach((c) => c.sim.dispose());

  const sharedGeos = new Set<THREE.BufferGeometry>();
  if (sharedGeo) {
    for (const val of Object.values(sharedGeo)) {
      if (val instanceof THREE.BufferGeometry) sharedGeos.add(val);
    }
  }
  if (cachedDummyTrailGeo) sharedGeos.add(cachedDummyTrailGeo);

  const sharedTexs = new Set<THREE.Texture>();
  const singleCachedTexs: Array<THREE.Texture | null> = [
    cachedShadowTex,
    cachedToonGradient,
    cachedKatanaTrailTex,
    cachedKatanaMoteTex,
    cachedBladeFlameShapeTex,
    cachedBladeWaterDropTex,
    cachedFistShockTex,
    cachedSubtleWindArcTex,
    cachedBreathVaporTex,
    getCachedFlameBladeAuraTexture(),
    getCachedWaterBladeAuraTexture(),
    cachedAbyssBlackAuraTex,
    getCachedThunderBladeAuraTexture(),
    cachedMetsuBackTexture,
  ];
  for (let i = 0; i < singleCachedTexs.length; i++) {
    const t = singleCachedTexs[i];
    if (t) sharedTexs.add(t);
  }
  cachedBreathingTrailTexMap.forEach((t) => sharedTexs.add(t));
  sharedBraidedCordTexCache.forEach((t) => sharedTexs.add(t));

  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();
  const texKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'alphaMap',
    'aoMap',
    'bumpMap',
  ] as const;

  rig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !sharedGeos.has(mesh.geometry) && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || disposedMats.has(mat) || mat.userData?.isSharedSingleton) continue;
      disposedMats.add(mat);
      const rec = mat as unknown as Record<string, unknown>;
      for (let k = 0; k < texKeys.length; k++) {
        const tex = rec[texKeys[k]];
        if (
          tex instanceof THREE.Texture &&
          !sharedTexs.has(tex) &&
          !tex.userData?.isSharedSingleton &&
          !disposedTexs.has(tex)
        ) {
          disposedTexs.add(tex);
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
}

export interface BuildOniRuinOptions {
  ruinRank?: RuinRank;
  ruinId?: 'raiko' | 'narukami' | 'emmei' | 'kagutsuchi' | 'mizuchi' | 'wadatsumi';
  isRuinBoss?: boolean;
  isFinalSelectionExam?: boolean;
  isFinalSelectionBoss?: boolean;
  forcedTier?: OniEntity['tier'];
  forcedPowerLevel?: number;
  forcedScaleMult?: number;
  forcedName?: string;
}

export function buildOniEntity(
  id: string,
  x: number,
  z: number,
  groundY: number,
  playerTotalLevel: number,
  allowLowerMoon = true,
  ruinOptions?: BuildOniRuinOptions
): OniEntity {
  const geo = getSharedGeometries();
  const shared = getOniSharedMaterials();
  const grad = getAnimeToonGradient();

  const roll = Math.random();
  const lowerMoonChance = !allowLowerMoon
    ? 0
    : playerTotalLevel >= 36
    ? 0.022
    : playerTotalLevel >= 20
    ? 0.01
    : 0.003;
  let tier: OniEntity['tier'] = 'Menor';
  let archetype: OniArchetype = 'feral';
  let outfit: OniOutfitStyle = 'feral_loincloth';

  const ruinRankMeta = ruinOptions?.ruinRank ? getRuinRankMeta(ruinOptions.ruinRank) : null;

  if (ruinOptions?.isFinalSelectionBoss) {
    tier = ruinOptions.forcedTier || 'Lua Inferior';
    archetype = 'brute';
    outfit = 'brute_armor';
  } else if (ruinOptions?.isFinalSelectionExam) {
    tier = ruinOptions.forcedTier || (Math.random() < 0.5 ? 'Rastreador' : 'Menor');
    archetype = tier === 'Rastreador' ? (Math.random() < 0.5 ? 'spider' : 'brawler') : (Math.random() < 0.5 ? 'ronin' : 'feral');
    outfit = archetype === 'spider' ? 'spider_silk' : archetype === 'brawler' ? 'brawler_vest' : archetype === 'ronin' ? 'ronin_kimono' : 'feral_loincloth';
  } else if (ruinOptions && ruinRankMeta) {
    if (ruinOptions.forcedTier) {
      tier = ruinOptions.forcedTier;
    } else if (ruinOptions.isRuinBoss) {
      tier = ruinRankMeta.isUpperMoonTier ? 'Lua Superior' : 'Lua Inferior';
    } else {
      tier = ruinRankMeta.index >= 4 ? 'Rastreador' : Math.random() < 0.5 ? 'Rastreador' : 'Menor';
    }
    if (tier === 'Lua Superior') {
      archetype = 'noble';
      outfit = 'noble_haori';
    } else if (tier === 'Lua Inferior') {
      archetype = Math.random() < 0.5 ? 'shadow' : 'noble';
      outfit = archetype === 'shadow' ? 'shadow_shroud' : 'noble_haori';
    } else if (tier === 'Rastreador') {
      const subRoll = Math.random();
      if (subRoll < 0.34) {
        archetype = 'spider';
        outfit = 'spider_silk';
      } else if (subRoll < 0.68) {
        archetype = 'brute';
        outfit = 'brute_armor';
      } else {
        archetype = 'brawler';
        outfit = 'brawler_vest';
      }
    } else {
      archetype = Math.random() < 0.42 ? 'ronin' : 'feral';
      outfit = archetype === 'ronin' ? 'ronin_kimono' : 'feral_loincloth';
    }
  } else if (roll < lowerMoonChance) {
    tier = 'Lua Inferior';
    archetype = Math.random() < 0.5 ? 'shadow' : 'noble';
    outfit = archetype === 'shadow' ? 'shadow_shroud' : 'noble_haori';
  } else if (roll < 0.62) {
    tier = 'Rastreador';
    const subRoll = Math.random();
    if (subRoll < 0.34) {
      archetype = 'spider';
      outfit = 'spider_silk';
    } else if (subRoll < 0.68) {
      archetype = 'brute';
      outfit = 'brute_armor';
    } else {
      archetype = 'brawler';
      outfit = 'brawler_vest';
    }
  } else {
    tier = 'Menor';
    archetype = Math.random() < 0.42 ? 'ronin' : 'feral';
    outfit = archetype === 'ronin' ? 'ronin_kimono' : 'feral_loincloth';
  }

  // Palette & stats tailored to all 7 terrifying archetypes
  const visualConfig: Record<
    OniArchetype,
    {
      faceVariant: OniFaceVariant;
      skinHex: string;
      shadowHex: string;
      tattooHex: string;
      clothPrimary: string;
      clothSecondary: string;
      clothTrim: string;
      pantsHex: number;
      obiHex: number;
      eyeHex: number;
      slashHex: number;
      mistHex: number;
      hairMat: THREE.MeshToonMaterial;
      hornMat: THREE.MeshToonMaterial;
      names: string[];
    }
  > = {
    feral: {
      faceVariant: 'menor',
      skinHex: '#7f1d24',
      shadowHex: '#3b090e',
      tattooHex: '#0f0a0c',
      clothPrimary: '#292524',
      clothSecondary: '#450a0a',
      clothTrim: '#991b1b',
      pantsHex: 0x1c1917,
      obiHex: 0x991b1b,
      eyeHex: 0xff9500,
      slashHex: 0xef4444,
      mistHex: 0x7f1d1d,
      hairMat: shared.hairBlack,
      hornMat: shared.hornBone,
      names: ['Oni Carniceiro da Mata', 'Oni Faminto das Sombras', 'Oni Predador Noturno'],
    },
    brawler: {
      faceVariant: 'brawler',
      skinHex: '#cbd5e1',
      shadowHex: '#475569',
      tattooHex: '#1e3a8a',
      clothPrimary: '#881337',
      clothSecondary: '#1e1b4b',
      clothTrim: '#fbbf24',
      pantsHex: 0xe2e8f0,
      obiHex: 0x1e293b,
      eyeHex: 0xfacc15,
      slashHex: 0x3b82f6,
      mistHex: 0x1e3a8a,
      hairMat: shared.hairCrimson,
      hornMat: shared.hornObsidian,
      names: ['Oni Lutador das Marcas', 'Oni Punho Sanguíneo', 'Oni Marcial Sombrio'],
    },
    ronin: {
      faceVariant: 'rastreador',
      skinHex: '#5b4b6e',
      shadowHex: '#281938',
      tattooHex: '#09090b',
      clothPrimary: '#1e293b',
      clothSecondary: '#475569',
      clothTrim: '#991b1b',
      pantsHex: 0x0f172a,
      obiHex: 0x7f1d1d,
      eyeHex: 0xf43f5e,
      slashHex: 0xc084fc,
      mistHex: 0x581c87,
      hairMat: shared.hairBlack,
      hornMat: shared.hornBone,
      names: ['Oni Ronin Caído', 'Oni Espadachim Amaldiçoado', 'Oni Errante da Névoa'],
    },
    noble: {
      faceVariant: 'lua_inferior',
      skinHex: '#492266',
      shadowHex: '#1e0b30',
      tattooHex: '#d97706',
      clothPrimary: '#181024',
      clothSecondary: '#6b1228',
      clothTrim: '#eab308',
      pantsHex: 0x140d1c,
      obiHex: 0xc5a059,
      eyeHex: 0xfbbf24,
      slashHex: 0xa855f7,
      mistHex: 0x6b21a8,
      hairMat: shared.hairSilver,
      hornMat: shared.hornObsidian,
      names: ['Kagero · Lua Inferior VI', 'Kyogoku · Lua Inferior V', 'Shuren · Lua Minguante'],
    },
    spider: {
      faceVariant: 'spider',
      skinHex: '#cfd4dc',
      shadowHex: '#64748b',
      tattooHex: '#7f1d1d',
      clothPrimary: '#18181b',
      clothSecondary: '#450a0a',
      clothTrim: '#e4e4e7',
      pantsHex: 0x18181b,
      obiHex: 0x991b1b,
      eyeHex: 0xdc2626,
      slashHex: 0xe11d48,
      mistHex: 0x881337,
      hairMat: shared.hairSilver,
      hornMat: shared.hornObsidian,
      names: ['Oni Aracnídeo da Teia', 'Tecelão de Sangue', 'Viúva da Floresta'],
    },
    brute: {
      faceVariant: 'brute',
      skinHex: '#5a1e24',
      shadowHex: '#28090d',
      tattooHex: '#b45309',
      clothPrimary: '#292524',
      clothSecondary: '#44403c',
      clothTrim: '#d97706',
      pantsHex: 0x292524,
      obiHex: 0x78350f,
      eyeHex: 0xff6b00,
      slashHex: 0xf97316,
      mistHex: 0x7c2d12,
      hairMat: shared.hairBlack,
      hornMat: shared.hornBone,
      names: ['Oni Colosso Acorrentado', 'Verdugo de Ferro', 'Carrasco da Montanha'],
    },
    shadow: {
      faceVariant: 'shadow',
      skinHex: '#181424',
      shadowHex: '#07050d',
      tattooHex: '#dc2626',
      clothPrimary: '#0c0a14',
      clothSecondary: '#3b0712',
      clothTrim: '#ef4444',
      pantsHex: 0x09080f,
      obiHex: 0x991b1b,
      eyeHex: 0xff1e38,
      slashHex: 0xbe123c,
      mistHex: 0x4c0519,
      hairMat: shared.hairCrimson,
      hornMat: shared.hornObsidian,
      names: ['Kurokage · Lua Inferior II', 'Ceifador do Eclipse', 'Mortalha Carmesim'],
    },
  };

  const cfgBase = visualConfig[archetype];
  const isRuinResident = Boolean(ruinOptions && ruinOptions.ruinRank);
  const isUpperMoon = tier === 'Lua Superior';
  const ruinNormalPalettes = [
    {
      skinHex: '#2c233a',
      shadowHex: '#120b1f',
      tattooHex: '#c084fc',
      clothPrimary: '#110d1b',
      clothSecondary: '#4c1d95',
      clothTrim: '#e879f9',
      pantsHex: 0x0f0b1a,
      obiHex: 0x7c3aed,
      eyeHex: 0xf0abfc,
      slashHex: 0xc026d3,
      mistHex: 0x6d28d9,
      hairMat: shared.hairSilver,
      hornMat: shared.hornObsidian,
      names: ['Oni Abissal da Caverna', 'Espectro de Obsidiana', 'Oni Cristalizado do Ninho'],
    },
    {
      skinHex: '#2f1924',
      shadowHex: '#12070d',
      tattooHex: '#fb7185',
      clothPrimary: '#140c10',
      clothSecondary: '#7f1d1d',
      clothTrim: '#f43f5e',
      pantsHex: 0x120a0e,
      obiHex: 0xbe123c,
      eyeHex: 0xff2a55,
      slashHex: 0xf43f5e,
      mistHex: 0x881337,
      hairMat: shared.hairCrimson,
      hornMat: shared.hornObsidian,
      names: ['Guardião da Cripta Raiko', 'Sentinela das Profundezas', 'Devorador Subterrâneo'],
    },
    {
      skinHex: '#1e293b',
      shadowHex: '#0b1120',
      tattooHex: '#38bdf8',
      clothPrimary: '#0b101d',
      clothSecondary: '#1e3a8a',
      clothTrim: '#22d3ee',
      pantsHex: 0x090d16,
      obiHex: 0x0284c7,
      eyeHex: 0x38bdf8,
      slashHex: 0x0ea5e9,
      mistHex: 0x1d4ed8,
      hairMat: shared.hairSilver,
      hornMat: shared.hornObsidian,
      names: ['Oni do Abismo Relampejante', 'Rastejante da Fenda Raiko', 'Vigia das Estalactites'],
    },
  ];
  const ruinVariantIdx = Math.abs(
    id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
  ) % ruinNormalPalettes.length;

  const cfg = isUpperMoon
    ? {
        ...cfgBase,
        skinHex: '#e6dce8',
        shadowHex: '#8d7a9e',
        tattooHex: '#b91c1c',
        clothPrimary: '#1a0b1d',
        clothSecondary: '#7f1d1d',
        clothTrim: '#facc15',
        pantsHex: 0x160a18,
        obiHex: 0xeab308,
        eyeHex: 0xfacc15,
        slashHex: 0xf43f5e,
        mistHex: isRuinResident ? 0xa855f7 : 0xfde68a,
        hairMat: Math.random() < 0.5 ? shared.hairSilver : shared.hairCrimson,
        hornMat: shared.hornObsidian,
      }
    : isRuinResident && tier !== 'Lua Inferior'
    ? {
        ...cfgBase,
        ...ruinNormalPalettes[ruinVariantIdx],
      }
    : isRuinResident
    ? {
        ...cfgBase,
        skinHex: '#341e4d',
        shadowHex: '#150826',
        tattooHex: '#f43f5e',
        clothPrimary: '#120a1f',
        clothSecondary: '#581c87',
        clothTrim: '#e879f9',
        obiHex: 0x9333ea,
        eyeHex: 0xf472b6,
        slashHex: 0xd946ef,
        mistHex: 0x7e22ce,
        hornMat: shared.hornObsidian,
      }
    : cfgBase;

  const baseScaleFactor =
    isUpperMoon
      ? 1.24
      : tier === 'Lua Inferior'
      ? 1.44
      : archetype === 'brute'
      ? 1.35
      : tier === 'Rastreador'
      ? 1.2
      : 1.09;
  const scaleFactor = baseScaleFactor * (ruinOptions?.forcedScaleMult ?? 1.0);

  // Lower Moon & Upper Moon Rosters
  const lowerMoonRoster: { rank: string; name: string; minPower: number; maxPower: number }[] = [
    { rank: 'VI', name: 'Kagero · Lua Inferior VI', minPower: 16000, maxPower: 17500 },
    { rank: 'V', name: 'Kyogoku · Lua Inferior V', minPower: 17600, maxPower: 19200 },
    { rank: 'IV', name: 'Shuren · Lua Inferior IV', minPower: 19300, maxPower: 20900 },
    { rank: 'III', name: 'Mugen · Lua Inferior III', minPower: 21000, maxPower: 22600 },
    { rank: 'II', name: 'Kurokage · Lua Inferior II', minPower: 22700, maxPower: 24300 },
    { rank: 'I', name: 'Enma · Lua Inferior I', minPower: 24400, maxPower: 26000 },
  ];
  const upperMoonRoster: { rank: string; name: string; minPower: number; maxPower: number }[] = [
    { rank: 'VI', name: 'Gyokugetsu · Lua Superior VI', minPower: 40000, maxPower: 43200 },
    { rank: 'V', name: 'Gekko · Lua Superior V', minPower: 43200, maxPower: 46400 },
    { rank: 'IV', name: 'Shigetsu · Lua Superior IV', minPower: 46400, maxPower: 49500 },
    { rank: 'III', name: 'Akazuki · Lua Superior III', minPower: 49500, maxPower: 52600 },
    { rank: 'II', name: 'Dougetsu · Lua Superior II', minPower: 52600, maxPower: 55400 },
    { rank: 'I', name: 'Kokushirin · Lua Superior I', minPower: 55400, maxPower: 58000 },
  ];

  let pickedLowerMoonName: string | null = null;
  let powerLevel: number;
  if (isUpperMoon) {
    const umEntry = upperMoonRoster[Math.floor(Math.random() * upperMoonRoster.length)];
    pickedLowerMoonName = umEntry.name;
    powerLevel = Math.round(
      umEntry.minPower + Math.random() * (umEntry.maxPower - umEntry.minPower)
    );
  } else if (tier === 'Lua Inferior') {
    const lmEntry = lowerMoonRoster[Math.floor(Math.random() * lowerMoonRoster.length)];
    pickedLowerMoonName = lmEntry.name;
    powerLevel = Math.round(
      lmEntry.minPower + Math.random() * (lmEntry.maxPower - lmEntry.minPower)
    );
  } else if (tier === 'Rastreador') {
    const minP = archetype === 'brute' ? 8400 : 6800;
    const maxP = 12000;
    const levelBias = Math.min(0.32, playerTotalLevel * 0.004);
    const t = Math.min(1, Math.max(0, Math.random() * (1 - levelBias) + levelBias * Math.random()));
    powerLevel = Math.min(12000, Math.max(3000, Math.round(minP + t * (maxP - minP))));
  } else {
    const minP = 3000;
    const maxP = archetype === 'ronin' ? 7200 : 6400;
    const levelBias = Math.min(0.28, playerTotalLevel * 0.0035);
    const t = Math.min(1, Math.max(0, Math.random() * (1 - levelBias) + levelBias * Math.random()));
    powerLevel = Math.min(12000, Math.max(3000, Math.round(minP + t * (maxP - minP))));
  }

  const ruinStrengthMult = ruinRankMeta ? 1 + ruinRankMeta.oniStrengthBonusPct / 100 : 1;
  if (ruinStrengthMult > 1 && !isUpperMoon) {
    powerLevel = Math.round(powerLevel * ruinStrengthMult);
  }
  if (typeof ruinOptions?.forcedPowerLevel === 'number' && ruinOptions.forcedPowerLevel > 0) {
    powerLevel = Math.round(ruinOptions.forcedPowerLevel);
  }

  const lowerMoonRankT = tier === 'Lua Inferior' ? (Math.min(26000, powerLevel) - 16000) / 10000 : 0;
  const upperMoonRankT = isUpperMoon ? (powerLevel - 40000) / 18000 : 0;
  const normalPowerT =
    tier !== 'Lua Inferior' && !isUpperMoon
      ? Math.max(0, Math.min(1, (powerLevel - 3000) / 9000))
      : 0;

  const maxHp = Math.round(
    (isUpperMoon
      ? 3800 + upperMoonRankT * 2400 + playerTotalLevel * 44
      : tier === 'Lua Inferior'
      ? 1450 + lowerMoonRankT * 1150 + playerTotalLevel * 32
      : 220 + normalPowerT * 320 + playerTotalLevel * (tier === 'Rastreador' ? 12.5 : 9.5)) *
      ruinStrengthMult
  );
  const attackPower = Math.round(
    (isUpperMoon
      ? 185 + upperMoonRankT * 85 + playerTotalLevel * 4.4
      : tier === 'Lua Inferior'
      ? 92 + lowerMoonRankT * 62 + playerTotalLevel * 3.6
      : 28 + normalPowerT * 34 + playerTotalLevel * (tier === 'Rastreador' ? 2.0 : 1.65)) *
      ruinStrengthMult
  );
  const expReward = Math.round(computeOniExpReward(powerLevel) * (isUpperMoon ? 1.45 : ruinStrengthMult));
  const coinReward = 0;

  const disposableMaterials: THREE.Material[] = [];

  const bodyTex = createOniBodyTexture(cfg.skinHex, cfg.shadowHex, cfg.tattooHex);
  const skinMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: bodyTex,
    gradientMap: grad,
  });
  const faceMat = new THREE.MeshToonMaterial({
    map: createOniAnimeFaceTexture(cfg.faceVariant),
    gradientMap: grad,
  });
  const outfitTex = createOniOutfitTexture(
    outfit,
    cfg.clothPrimary,
    cfg.clothSecondary,
    cfg.clothTrim
  );
  const outfitMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: outfitTex,
    gradientMap: grad,
    side: THREE.DoubleSide,
  });
  const pantsMat = new THREE.MeshToonMaterial({ color: cfg.pantsHex, gradientMap: grad });
  const obiMat = new THREE.MeshToonMaterial({
    color: cfg.obiHex,
    gradientMap: grad,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eyeHex });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSharedShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
  });
  const groundMistMat = new THREE.MeshBasicMaterial({
    color: cfg.mistHex,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slashMat = new THREE.MeshBasicMaterial({
    color: cfg.slashHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: cfg.slashHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  disposableMaterials.push(
    skinMat,
    faceMat,
    outfitMat,
    pantsMat,
    obiMat,
    eyeMat,
    shadowMat,
    groundMistMat,
    slashMat,
    telegraphMat
  );

  const group = new THREE.Group();
  group.position.set(x, groundY, z);
  group.scale.setScalar(scaleFactor);

  const shadowMesh = new THREE.Mesh(geo.shadowPlane, shadowMat);
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  // Eerie Demon Aura Mist Ring at feet
  const groundMistMesh = new THREE.Mesh(geo.oniShadowAuraRingGeo, groundMistMat);
  groundMistMesh.position.y = 0.035;
  group.add(groundMistMesh);

  // Ground attack telegraph ring
  const telegraphRingMesh = new THREE.Mesh(geo.oniTelegraphRingGeo, telegraphMat);
  telegraphRingMesh.position.y = 0.045;
  telegraphRingMesh.visible = false;
  group.add(telegraphRingMesh);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.88, 0);
  group.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(geo.pelvisLathe, pantsMat);
  pelvisMesh.scale.set(1.12, 1.0, 0.86);
  pelvisPivot.add(pelvisMesh);

  // Waist belt / Shimenawa Rope / Obi Sash tailored per outfit
  if (outfit === 'feral_loincloth') {
    const shimenawa = new THREE.Mesh(geo.oniShimenawaGeo, shared.ropeMat);
    shimenawa.position.y = 0.08;
    pelvisPivot.add(shimenawa);
  } else {
    const obiBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.224, 0.135, 16),
      obiMat
    );
    obiBand.scale.set(1.15, 1, 0.85);
    obiBand.position.y = 0.075;
    pelvisPivot.add(obiBand);

    // Sculpted back/side Obi knot
    const obiKnot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.055), obiMat);
    obiKnot.position.set(0, 0.07, -0.195);
    pelvisPivot.add(obiKnot);
  }

  // Continuous Seamless Soft-Body Garment Collection for this Oni
  const oniClothMeshes: OniEntity['clothMeshes'] = [];
  const oniClothPhase = (ruinVariantIdx + 1) * 0.85;

  // Seamless Front/Back Waist Drape or Full Wrap-Around Ronin Skirt (zero rigid flaps)
  if (outfit === 'ronin_kimono') {
    const roninSkirtSim = createSeamlessOniSkirtCloth(
      outfitMat,
      'oni_ronin_skirt',
      oniClothPhase
    );
    pelvisPivot.add(roninSkirtSim.mesh);
    oniClothMeshes.push({ sim: roninSkirtSim, space: 'pelvis' });
  } else if (
    outfit === 'feral_loincloth' ||
    outfit === 'brute_armor' ||
    outfit === 'shadow_shroud'
  ) {
    const frontMat =
      outfit === 'feral_loincloth'
        ? obiMat
        : outfit === 'brute_armor'
        ? shared.ironArmorMat
        : outfitMat;
    const frontWaistSim = createSeamlessOniWaistCloth(frontMat, 'front', oniClothPhase);
    const backWaistSim = createSeamlessOniWaistCloth(
      frontMat,
      'back',
      oniClothPhase + 1.15
    );
    pelvisPivot.add(frontWaistSim.mesh, backWaistSim.mesh);
    oniClothMeshes.push(
      { sim: frontWaistSim, space: 'pelvis' },
      { sim: backWaistSim, space: 'pelvis' }
    );
  }

  // Sculpted Oni Legs with Hakama Trousers, Knee Guards, Ankle Wraps & Clawed Feet / Waraji Sandals
  const buildOniLeg = () => {
    const hip = new THREE.Group();
    const thigh = new THREE.Mesh(
      geo.thighCone,
      outfit === 'brawler_vest' || outfit === 'noble_haori' || outfit === 'shadow_shroud'
        ? outfitMat
        : pantsMat
    );
    thigh.scale.set(
      outfit === 'brawler_vest' || outfit === 'brute_armor' ? 1.24 : 1.12,
      1.0,
      1.05
    );
    thigh.position.y = -0.19;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    hip.add(knee);

    const kneeSphere = new THREE.Mesh(geo.kneeSphere, pantsMat);
    kneeSphere.scale.setScalar(outfit === 'brawler_vest' || outfit === 'brute_armor' ? 1.24 : 1.08);
    knee.add(kneeSphere);

    const calf = new THREE.Mesh(
      geo.calfCyl,
      outfit === 'brawler_vest' ? outfitMat : skinMat
    );
    calf.scale.set(outfit === 'brawler_vest' ? 1.25 : 1.12, 1.0, 1.12);
    calf.position.y = -0.2;
    knee.add(calf);

    // Shin / ankle cloth wrap or iron shackle on Brute
    const ankleWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.074, 0.11, 10),
      outfit === 'brute_armor'
        ? shared.ironArmorMat
        : outfit === 'noble_haori' || outfit === 'shadow_shroud'
        ? obiMat
        : shared.bandageMat
    );
    ankleWrap.position.y = -0.34;
    knee.add(ankleWrap);

    const foot = new THREE.Mesh(geo.footCapsule, skinMat);
    foot.position.set(0, -0.4, 0.05);
    knee.add(foot);

    // Waraji / geta sole for Ronin & Noble Onis, terrifying claws for all other archetypes
    if (outfit === 'ronin_kimono' || outfit === 'noble_haori') {
      const sandal = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.026, 0.24),
        outfit === 'noble_haori' ? obiMat : shared.ropeMat
      );
      sandal.position.set(0, -0.428, 0.055);
      knee.add(sandal);
    } else {
      [-0.032, 0, 0.032].forEach((tx) => {
        const toeClaw = new THREE.Mesh(geo.oniClawCone, shared.clawMat);
        toeClaw.scale.set(0.65, 0.65, 0.65);
        toeClaw.position.set(tx, -0.415, 0.178);
        toeClaw.rotation.x = Math.PI * 0.45;
        knee.add(toeClaw);
      });
    }
    return { hip, knee };
  };

  const leftLeg = buildOniLeg();
  leftLeg.hip.position.set(-0.155, -0.05, 0);
  const rightLeg = buildOniLeg();
  rightLeg.hip.position.set(0.155, -0.05, 0);
  pelvisPivot.add(leftLeg.hip, rightLeg.hip);

  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.05, 0);
  pelvisPivot.add(spinePivot);

  // Muscular Demon Torso with Painted Cel-Shading & Tattoos
  const torsoMesh = new THREE.Mesh(geo.oniTorsoLathe, skinMat);
  spinePivot.add(torsoMesh);

  // Sculpted Trapezius, Back Latissimus, Pectorals & Abdominal Plates
  [-1, 1].forEach((side) => {
    const trap = new THREE.Mesh(geo.oniTrapGeo, skinMat);
    trap.scale.set(1.2, 0.65, 0.78);
    trap.position.set(side * 0.145, 0.72, -0.01);
    trap.rotation.z = -side * 0.36;
    spinePivot.add(trap);

    const lat = new THREE.Mesh(geo.oniLatGeo, skinMat);
    lat.scale.set(1.05, 1.32, 0.62);
    lat.position.set(side * 0.145, 0.5, -0.145);
    spinePivot.add(lat);

    if (
      outfit === 'feral_loincloth' ||
      outfit === 'brawler_vest' ||
      outfit === 'brute_armor'
    ) {
      const pec = new THREE.Mesh(geo.oniPecGeo, skinMat);
      pec.scale.set(1.16, 0.84, 0.66);
      pec.position.set(side * 0.118, 0.54, 0.15);
      spinePivot.add(pec);

      [0.37, 0.25].forEach((ay, idx) => {
        const ab = new THREE.Mesh(geo.oniAbGeo, skinMat);
        ab.scale.set(1.08, 0.72, 0.54);
        ab.position.set(side * (0.056 - idx * 0.005), ay, 0.142);
        spinePivot.add(ab);
      });
    }
  });

  // Terrifying jagged dorsal bone spikes along the spine on primal/boss Onis (omitted on humanoid Upper Moon)
  if (!isUpperMoon && (archetype === 'feral' || archetype === 'brute' || archetype === 'spider' || archetype === 'shadow')) {
    [0.26, 0.42, 0.58, 0.71].forEach((sy, sIdx) => {
      const spike = new THREE.Mesh(
        geo.oniDorsalSpikeGeo,
        archetype === 'shadow' ? shared.hornObsidian : shared.hornBone
      );
      spike.position.set(0, sy, -0.22 - sIdx * 0.012);
      spike.rotation.x = -Math.PI * (0.42 - sIdx * 0.04);
      spike.scale.setScalar(archetype === 'brute' ? 1.25 : 0.95);
      spinePivot.add(spike);
    });
  }

  // Upper Body Clothing Layers tailored cleanly outside torso geometry
  let spiderLegs: THREE.Mesh[] | undefined;

  if (outfit === 'brawler_vest') {
    const vestShell = new THREE.Mesh(geo.oniOpenVestSideGeo, outfitMat);
    const vestBack = new THREE.Mesh(geo.oniOpenVestBackGeo, outfitMat);
    spinePivot.add(vestShell, vestBack);

    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.028), obiMat);
      lapel.position.set(side * 0.11, 0.46, 0.228);
      lapel.rotation.z = side * 0.14;
      lapel.rotation.y = side * 0.22;
      spinePivot.add(lapel);
    });

    for (let b = 0; b < 7; b++) {
      const angle = -0.75 + (b / 6) * 1.5;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), obiMat);
      bead.position.set(Math.sin(angle) * 0.145, 0.72, Math.cos(angle) * 0.135);
      spinePivot.add(bead);
    }
  } else if (outfit === 'ronin_kimono') {
    const kimonoBody = new THREE.Mesh(geo.oniFullKimonoUpperGeo, outfitMat);
    spinePivot.add(kimonoBody);

    [-1, 1].forEach((side) => {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.026), obiMat);
      collar.position.set(side * 0.075, 0.52, 0.23);
      collar.rotation.z = -side * 0.34;
      collar.rotation.y = side * 0.14;
      spinePivot.add(collar);
    });
  } else if (outfit === 'spider_silk') {
    // Web-wrapped chest sash & 4 articulated chitinous spider legs bursting from upper back
    const spiderBody = new THREE.Mesh(geo.oniFullKimonoUpperGeo, outfitMat);
    spinePivot.add(spiderBody);

    spiderLegs = [];
    [-1, 1].forEach((side) => {
      [0, 1].forEach((row) => {
        const legMesh = new THREE.Mesh(geo.oniSpiderLegGeo, shared.chitinMat);
        legMesh.position.set(side * 0.16, 0.56 - row * 0.16, -0.18);
        legMesh.scale.set(side, 1, 1);
        legMesh.rotation.y = side * (-0.35 + row * 0.32);
        legMesh.rotation.z = side * (0.14 - row * 0.22);
        spinePivot.add(legMesh);
        spiderLegs!.push(legMesh);
      });
    });
  } else if (outfit === 'brute_armor') {
    // Bare scarred chest with heavy iron chest harness & jagged shoulder sode armor plates
    const harnessStrap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 6, 16), shared.ironArmorMat);
    harnessStrap.rotation.set(Math.PI * 0.45, 0.42, 0);
    harnessStrap.position.set(0, 0.48, 0.01);
    spinePivot.add(harnessStrap);

    [-1, 1].forEach((side) => {
      const sode = new THREE.Mesh(geo.oniShoulderPlateGeo, shared.ironArmorMat);
      sode.position.set(side * 0.36, 0.69, 0);
      sode.rotation.y = side * (Math.PI * 0.5);
      sode.rotation.z = side * 0.22;
      spinePivot.add(sode);
    });
  } else if (outfit === 'noble_haori' || outfit === 'shadow_shroud') {
    const kimonoBody = new THREE.Mesh(geo.oniFullKimonoUpperGeo, outfitMat);
    spinePivot.add(kimonoBody);

    [-1, 1].forEach((side) => {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.48, 0.03), obiMat);
      collar.position.set(side * 0.075, 0.52, 0.232);
      collar.rotation.z = -side * 0.32;
      spinePivot.add(collar);
    });

    const oniHaoriSim = createSeamlessOniHaoriCloth(
      [outfitMat, obiMat],
      'oni_haori_cloth',
      oniClothPhase + 0.45
    );
    spinePivot.add(oniHaoriSim.mesh);
    oniClothMeshes.push({ sim: oniHaoriSim, space: 'spine' });

    // Highlighted Lower / Upper Moon Kizuki Gilded Shoulder Pauldrons & Subtle Light Aura for Upper Moons
    if (tier === 'Lua Inferior' || isUpperMoon) {
      const kizukiTrimGlowMat = new THREE.MeshBasicMaterial({
        color: isUpperMoon ? 0xfacc15 : archetype === 'noble' ? 0xfbbf24 : 0xef4444,
      });
      disposableMaterials.push(kizukiTrimGlowMat);

      [-1, 1].forEach((side) => {
        const pauldron = new THREE.Mesh(geo.oniShoulderPlateGeo, obiMat);
        pauldron.position.set(side * 0.34, 0.71, 0);
        pauldron.rotation.y = side * (Math.PI * 0.5);
        pauldron.rotation.z = side * 0.16;
        pauldron.scale.setScalar(isUpperMoon ? 0.96 : 1.06);
        const rimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.19), kizukiTrimGlowMat);
        rimStrip.position.set(side * 0.35, 0.745, 0);
        rimStrip.rotation.z = side * 0.16;
        spinePivot.add(pauldron, rimStrip);

        if (!isUpperMoon) {
          // Twin glowing demonic dorsal crest blades behind shoulders
          const auraFin = new THREE.Mesh(geo.oniDorsalSpikeGeo, kizukiTrimGlowMat);
          auraFin.position.set(side * 0.22, 0.68, -0.22);
          auraFin.rotation.set(-0.38, side * 0.24, -side * 0.45);
          auraFin.scale.set(0.95, 1.85, 0.95);
          spinePivot.add(auraFin);
        }
      });
    }
  }

  let upperMoonAuraGroup: THREE.Group | undefined;
  if (isUpperMoon) {
    upperMoonAuraGroup = new THREE.Group();
    const auraRingMat = new THREE.MeshBasicMaterial({
      color: isRuinResident ? 0xd8b4fe : 0xfde68a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const auraWispMat = new THREE.MeshBasicMaterial({
      color: isRuinResident ? 0xf43f5e : 0xfca5a5,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposableMaterials.push(auraRingMat, auraWispMat);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.022, 6, 28), auraRingMat);
    haloRing.rotation.x = Math.PI * 0.5;
    haloRing.position.y = 0.08;
    const midAuraCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.68, 1.85, 18, 1, true),
      auraWispMat
    );
    midAuraCyl.position.y = 1.02;
    upperMoonAuraGroup.add(haloRing, midAuraCyl);
    group.add(upperMoonAuraGroup);
  }

  // Subterranean Cavern Crystal Growths & Abyssal Chest Sigil (distinct visual silhouette for ALL Ruína Raiko Onis)
  if (isRuinResident) {
    const ruinCrystalMat = new THREE.MeshStandardMaterial({
      color: cfg.eyeHex,
      emissive: new THREE.Color(cfg.mistHex),
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.25,
    });
    const ruinCrystalRimMat = new THREE.MeshToonMaterial({
      color: 0x161224,
      gradientMap: grad,
    });
    disposableMaterials.push(ruinCrystalMat, ruinCrystalRimMat);

    const crystalSpikeGeo = new THREE.OctahedronGeometry(0.085, 0);
    const crystalCoreFrameGeo = new THREE.TorusGeometry(0.082, 0.018, 6, 12);
    const crystalShardBaseGeo = new THREE.ConeGeometry(0.052, 0.24, 5);

    // Glowing Abyssal Nest Core sigil embedded at sternum (skip full crystal armor on humanoid Upper Moon so only subtle crest remains)
    const coreRing = new THREE.Mesh(crystalCoreFrameGeo, ruinCrystalRimMat);
    coreRing.position.set(0, 0.52, isUpperMoon ? 0.238 : 0.205);
    const coreGem = new THREE.Mesh(crystalSpikeGeo, ruinCrystalMat);
    coreGem.scale.set(0.75, 1.25, 0.48);
    coreGem.position.set(0, 0.52, isUpperMoon ? 0.244 : 0.212);
    spinePivot.add(coreRing, coreGem);

    // Jagged cavern crystal clusters erupting asymmetrically from shoulders & upper back
    [-1, 1].forEach((side) => {
      const shCrystal = new THREE.Mesh(crystalShardBaseGeo, ruinCrystalMat);
      shCrystal.position.set(side * 0.29, 0.77, -0.06);
      shCrystal.rotation.set(-0.28, side * 0.2, -side * 0.52);
      shCrystal.scale.setScalar(isUpperMoon ? 0.72 : 1.08);
      spinePivot.add(shCrystal);

      if (!isUpperMoon) {
        const backCrystal = new THREE.Mesh(crystalShardBaseGeo, ruinCrystalMat);
        backCrystal.position.set(side * 0.16, 0.59, -0.22);
        backCrystal.rotation.set(-0.72, 0, -side * 0.38);
        backCrystal.scale.set(0.95, 1.28, 0.95);
        spinePivot.add(backCrystal);
      }
    });
  }

  // Forward Slash Arc VFX attached cleanly to Oni Spine
  const slashArcMesh = new THREE.Mesh(geo.oniSlashArcGeo, slashMat);
  slashArcMesh.position.set(0, 0.46, 0.45);
  slashArcMesh.visible = false;
  spinePivot.add(slashArcMesh);

  // Sculpted Demon Neck + Clean Severed Neck Stump Cap (visible on decapitation)
  const oniNeck = new THREE.Mesh(geo.neckCyl, skinMat);
  oniNeck.scale.set(1.38, 1.12, 1.38);
  oniNeck.position.set(0, 0.82, 0.01);
  spinePivot.add(oniNeck);

  const neckStumpMat = new THREE.MeshToonMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.45,
    gradientMap: grad,
  });
  disposableMaterials.push(neckStumpMat);
  const neckStumpMesh = new THREE.Mesh(geo.neckCyl, neckStumpMat);
  neckStumpMesh.scale.set(1.34, 0.24, 1.34);
  neckStumpMesh.position.set(0, 0.89, 0.01);
  neckStumpMesh.visible = false;
  spinePivot.add(neckStumpMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.04);
  spinePivot.add(headGroup);

  const cranium = new THREE.Mesh(geo.oniHeadGeo, faceMat);
  cranium.scale.set(1.08, 1.05, 1.05);
  const craniumOutline = new THREE.Mesh(geo.oniHeadOutlineGeo, shared.inkOutline);
  craniumOutline.scale.set(1.08, 1.05, 1.05);
  headGroup.add(cranium, craniumOutline);

  // Pointed Demon Ears, Dark Sunken Eye Sockets, Piercing Glowing Eyes & Razor Jaw Tusks
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(geo.oniEarGeo, skinMat);
    ear.position.set(side * 0.215, -0.01, -0.01);
    ear.rotation.set(-0.35, 0, -side * 1.15);
    headGroup.add(ear);

    const eyeSocket = new THREE.Mesh(geo.oniEyeGeo, shared.eyeSocketMat);
    eyeSocket.scale.set(1.36, 0.82, 0.2);
    eyeSocket.position.set(side * 0.078, 0.012, 0.178);
    headGroup.add(eyeSocket);

    const eye = new THREE.Mesh(geo.oniEyeGeo, eyeMat);
    eye.scale.set(1.08, 0.48, 0.28);
    eye.position.set(side * 0.078, 0.012, 0.188);
    headGroup.add(eye);

    const tusk = new THREE.Mesh(geo.oniTuskGeo, shared.hornBone);
    tusk.scale.set(1.22, 1.45, 1.22);
    tusk.position.set(side * 0.048, -0.132, 0.17);
    tusk.rotation.x = 0.28;
    headGroup.add(tusk);
  });

  // Extra 4 terrifying arachnid eyes for Spider Oni
  if (archetype === 'spider') {
    [-1, 1].forEach((side) => {
      const upperEye = new THREE.Mesh(geo.oniEyeGeo, eyeMat);
      upperEye.scale.set(0.65, 0.42, 0.22);
      upperEye.position.set(side * 0.105, 0.068, 0.172);
      const outerEye = new THREE.Mesh(geo.oniEyeGeo, eyeMat);
      outerEye.scale.set(0.55, 0.36, 0.2);
      outerEye.position.set(side * 0.132, 0.025, 0.158);
      headGroup.add(upperEye, outerEye);
    });
  }

  // Varied Oni Horns per Archetype
  if (archetype === 'feral') {
    if (Math.random() < 0.45) {
      const centerHorn = new THREE.Mesh(geo.oniCurvedHornGeo, cfg.hornMat);
      centerHorn.position.set(0, 0.17, 0.12);
      centerHorn.rotation.x = 0.22;
      centerHorn.scale.setScalar(1.12);
      headGroup.add(centerHorn);
    } else {
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(geo.oniCurvedHornGeo, cfg.hornMat);
        horn.position.set(side * 0.1, 0.17, 0.06);
        horn.rotation.set(0.18, 0, -side * 0.24);
        horn.scale.setScalar(side === 1 ? 0.65 : 1.08);
        headGroup.add(horn);
      });
    }
  } else if (archetype === 'noble' || archetype === 'shadow') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(geo.oniCurvedHornGeo, cfg.hornMat);
      horn.position.set(side * 0.105, 0.18, 0.04);
      horn.rotation.set(0.24, 0, -side * 0.34);
      const hornScale = isUpperMoon ? 0.56 : 1.22;
      horn.scale.set(hornScale, isUpperMoon ? 0.62 : archetype === 'shadow' ? 1.56 : 1.4, hornScale);
      headGroup.add(horn);
    });
    // Glowing Crimson/Amber Kizuki Forehead Crest Gem for Lower & Upper Moons
    if (tier === 'Lua Inferior' || isUpperMoon) {
      const crestGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        eyeMat
      );
      crestGem.scale.set(0.75, 1.35, 0.55);
      crestGem.position.set(0, 0.135, 0.188);
      headGroup.add(crestGem);
    }
  } else if (archetype === 'brute') {
    [-1, 1].forEach((side) => {
      const bullHorn = new THREE.Mesh(geo.oniCurvedHornGeo, cfg.hornMat);
      bullHorn.position.set(side * 0.145, 0.14, 0.06);
      bullHorn.rotation.set(0.35, 0, -side * 0.72);
      bullHorn.scale.set(1.22, 1.24, 1.22);
      headGroup.add(bullHorn);
    });
  } else {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(geo.oniCurvedHornGeo, cfg.hornMat);
      horn.position.set(side * 0.105, 0.17, 0.05);
      horn.rotation.set(0.2, 0, -side * 0.26);
      horn.scale.setScalar(archetype === 'brawler' ? 0.68 : archetype === 'spider' ? 0.76 : 0.98);
      headGroup.add(horn);
    });
  }

  // Varied Demon Hairstyles using shared spiky/blade anime locks
  if (archetype === 'ronin') {
    const topknot = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), cfg.hairMat);
    topknot.position.set(0, 0.25, -0.06);
    headGroup.add(topknot);
    for (let i = -2; i <= 2; i++) {
      const backSpike = new THREE.Mesh(geo.sharpBladeLockGeo, cfg.hairMat);
      backSpike.position.set(i * 0.075, 0.14, -0.15);
      backSpike.rotation.set(0.45, 0, i * 0.18);
      backSpike.scale.setScalar(1.05);
      headGroup.add(backSpike);
    }
    [-1, 1].forEach((side) => {
      const sideLock = new THREE.Mesh(geo.sharpBladeLockGeo, cfg.hairMat);
      sideLock.position.set(side * 0.19, 0.08, 0.04);
      sideLock.rotation.set(0.08, side * 0.2, side * 0.14);
      headGroup.add(sideLock);
    });
  } else if (archetype === 'noble' || archetype === 'shadow') {
    for (let i = -3; i <= 3; i++) {
      const mane = new THREE.Mesh(geo.curvedHairStrandGeo, cfg.hairMat);
      mane.position.set(i * 0.06, 0.16, -0.14);
      mane.rotation.set(0.32, 0, i * 0.14);
      mane.scale.set(1.05, 1.38, 1.05);
      headGroup.add(mane);
    }
    [-1, 1].forEach((side) => {
      const bang = new THREE.Mesh(geo.sharpBladeLockGeo, cfg.hairMat);
      bang.position.set(side * 0.12, 0.18, 0.15);
      bang.rotation.set(-0.22, 0, side * 0.25);
      bang.scale.setScalar(0.88);
      headGroup.add(bang);
    });
  } else {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(geo.spikyAnimeConeGeo, cfg.hairMat);
      spike.position.set(i * 0.072, 0.2, -0.06);
      spike.rotation.set(0.65, 0, i * 0.28);
      spike.scale.setScalar(archetype === 'spider' ? 1.15 : 1.05);
      headGroup.add(spike);
    }
  }

  // Sculpted Oni Arms with Outfit-Specific Sleeves, Iron Shackles & Longer Razor Claws
  const buildOniArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    const hasSleeve =
      outfit === 'noble_haori' ||
      outfit === 'shadow_shroud' ||
      (outfit === 'ronin_kimono' && side === -1);

    const delt = new THREE.Mesh(geo.shoulderSphere, hasSleeve ? outfitMat : skinMat);
    delt.scale.setScalar(archetype === 'brute' ? 1.36 : 1.28);
    shoulder.add(delt);

    const upper = new THREE.Mesh(geo.upperArmCaps, hasSleeve ? outfitMat : skinMat);
    upper.scale.set(archetype === 'brute' ? 1.32 : 1.26, 1.05, archetype === 'brute' ? 1.32 : 1.26);
    upper.position.y = -0.15;
    shoulder.add(upper);

    if (hasSleeve) {
      const oniSleeveSim = createSeamlessSleeveCloth([outfitMat], side, {
        isOni: true,
        topRadius: 0.105,
        botRadius: 0.180,
        length: 0.345,
        phaseOffset: oniClothPhase + (side < 0 ? 0.6 : 1.8),
        name: `oni_sleeve_${side < 0 ? 'L' : 'R'}`,
      });
      shoulder.add(oniSleeveSim.mesh);
      oniClothMeshes.push({
        sim: oniSleeveSim,
        space: side < 0 ? 'leftArm' : 'rightArm',
      });
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(geo.forearmCaps, skinMat);
    forearm.scale.set(archetype === 'brute' ? 1.28 : 1.22, 1.05, archetype === 'brute' ? 1.28 : 1.22);
    forearm.position.y = -0.15;
    elbow.add(forearm);

    if (archetype === 'brute') {
      const shackle = new THREE.Mesh(geo.oniShackleGeo, shared.ironArmorMat);
      shackle.position.y = -0.22;
      elbow.add(shackle);
      for (let c = 0; c < 3; c++) {
        const link = new THREE.Mesh(geo.oniChainLinkGeo, shared.ironArmorMat);
        link.position.set(side * 0.055, -0.24 - c * 0.04, 0.02);
        link.rotation.y = (c % 2) * (Math.PI / 2);
        elbow.add(link);
      }
    } else {
      const wristWrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.062, 0.12, 10),
        outfit === 'noble_haori' || outfit === 'shadow_shroud' ? obiMat : shared.bandageMat
      );
      wristWrap.position.y = -0.22;
      elbow.add(wristWrap);
    }

    const handPalm = new THREE.Mesh(geo.handSphere, skinMat);
    handPalm.scale.set(1.16, 1.2, 1.1);
    handPalm.position.set(0, -0.29, 0.01);
    elbow.add(handPalm);

    [-0.036, -0.012, 0.012, 0.036].forEach((cx) => {
      const claw = new THREE.Mesh(geo.oniClawCone, shared.clawMat);
      claw.scale.set(1.14, 1.38, 1.14);
      claw.position.set(cx, -0.382, 0.048);
      claw.rotation.x = Math.PI * 0.82;
      elbow.add(claw);
    });

    const thumbClaw = new THREE.Mesh(geo.oniClawCone, shared.clawMat);
    thumbClaw.scale.set(1.1, 1.32, 1.1);
    thumbClaw.position.set(-side * 0.048, -0.315, 0.042);
    thumbClaw.rotation.set(Math.PI * 0.72, 0, side * 0.4);
    elbow.add(thumbClaw);

    return { shoulder, elbow };
  };

  const leftArm = buildOniArm(-1);
  leftArm.shoulder.position.set(-0.345, 0.68, 0);
  const rightArm = buildOniArm(1);
  rightArm.shoulder.position.set(0.345, 0.68, 0);
  spinePivot.add(leftArm.shoulder, rightArm.shoulder);

  const pickedName =
    ruinOptions?.forcedName ||
    pickedLowerMoonName ||
    cfg.names[Math.floor(Math.random() * cfg.names.length)];
  const disposableTextures: THREE.Texture[] = [];

  // Floating text-only overhead identity (Name + Power, plus Ruin Rank / Lua Inferior / Lua Superior)
  const isLowerMoon = tier === 'Lua Inferior';
  const isEliteMoon = isLowerMoon || isUpperMoon;
  const ruinClassification = ruinOptions?.isFinalSelectionBoss
    ? 'CHEFE GIGANTE · SELEÇÃO FINAL'
    : ruinOptions?.isFinalSelectionExam
    ? 'ONI DO EXAME · SELEÇÃO FINAL'
    : ruinOptions?.ruinRank
    ? isUpperMoon
      ? `LUA SUPERIOR · RANK ${ruinOptions.ruinRank}`
      : isLowerMoon
      ? `LUA INFERIOR · RANK ${ruinOptions.ruinRank}`
      : `ONI DA RUÍNA · RANK ${ruinOptions.ruinRank}`
    : undefined;
  const titleObj = createOverheadIdentitySprite({
    name: pickedName,
    powerLevel,
    kind: isUpperMoon ? 'upper_moon' : isLowerMoon ? 'lower_moon' : 'oni',
    classification: ruinClassification,
  });
  const titleSprite = titleObj.sprite;
  const titleTexture = titleObj.texture;
  titleSprite.position.set(0, isEliteMoon ? 2.58 : 2.46, 0);
  group.add(titleSprite);
  disposableMaterials.push(titleObj.material);
  disposableTextures.push(titleObj.texture);

  // Critical / Posture progress orb ("bolinha") floating directly ABOVE the overhead identity text
  const critOrbMat = new THREE.SpriteMaterial({
    map: getOniCritOrbTexture(0),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const critOrbSprite = new THREE.Sprite(critOrbMat);
  const baseOrbScale = isEliteMoon ? 0.42 : 0.36;
  critOrbSprite.scale.set(baseOrbScale, baseOrbScale, 1);
  critOrbSprite.position.set(0, isEliteMoon ? 3.16 : 2.92, 0);
  critOrbSprite.visible = false;
  group.add(critOrbSprite);
  disposableMaterials.push(critOrbMat);

  return {
    id,
    name: pickedName,
    tier,
    ruinRank: ruinOptions?.ruinRank,
    ruinId: ruinOptions?.ruinRank ? ruinOptions.ruinId || 'raiko' : undefined,
    isRuinResident: Boolean(ruinOptions?.ruinRank),
    isRuinBoss: Boolean(ruinOptions?.isRuinBoss),
    isFinalSelectionExam: Boolean(ruinOptions?.isFinalSelectionExam || ruinOptions?.isFinalSelectionBoss),
    isFinalSelectionBoss: Boolean(ruinOptions?.isFinalSelectionBoss),
    archetype,
    outfit,
    group,
    pelvisPivot,
    spinePivot,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    clothMeshes: oniClothMeshes,
    clothPrevX: x,
    clothPrevZ: z,
    clothPrevYaw: 0,
    clothPrevLeftShX: 0,
    clothPrevLeftShZ: 0,
    clothPrevRightShX: 0,
    clothPrevRightShZ: 0,
    clothSkipResetDone: false,
    spiderLegs,
    upperMoonAuraGroup,
    groundMistMesh,
    slashArcMesh,
    telegraphRingMesh,
    titleSprite,
    titleTexture,
    titlePowerCached: powerLevel,
    critOrbSprite,
    critOrbMat,
    critOrbStepCached: 0,
    skinMat,
    faceMat,
    outfitMat,
    disposableMaterials,
    disposableTextures,
    baseScale: scaleFactor,
    powerLevel,
    maxHp,
    hp: maxHp,
    maxPosture:
      isUpperMoon
        ? 620
        : tier === 'Lua Inferior'
        ? 420
        : archetype === 'brute'
        ? 225
        : archetype === 'ronin' || archetype === 'brawler'
        ? 165
        : archetype === 'spider' || archetype === 'shadow'
        ? 135
        : 120,
    posture: 0,
    postureDecayTimer: 0,
    attackPower,
    speed:
      isUpperMoon
        ? 5.45
        : archetype === 'shadow'
        ? 5.25
        : tier === 'Lua Inferior'
        ? 4.95
        : archetype === 'spider'
        ? 4.25
        : archetype === 'brute'
        ? 3.55
        : tier === 'Rastreador'
        ? 3.95
        : 3.45,
    expReward,
    coinReward,
    attackCooldown: 0,
    hitFlashTimer: 0,
    patrolAngle: Math.random() * Math.PI * 2,
    combatState: 'patrol',
    stateTimer: 0,
    stateDuration: 0,
    attackType: 'claw_slash',
    attackHitApplied: false,
    flankSign: Math.random() < 0.5 ? -1 : 1,
    comboStep: 1,
    comboRemaining: 0,
    isParriedStagger: false,
    heavyStagger: false,
    knockbackVelX: 0,
    knockbackVelZ: 0,
    feastCount: 0,
    damageMult: 1.0,
    feastTargetKind: 'none',
    feastTargetIndex: -1,
    feastFxTimer: 0,
    huntTargetKind: 'none',
    huntTargetIndex: -1,
    stuckTimer: 0,
    lastProgressX: 0,
    lastProgressZ: 0,
    steerSideSign: Math.random() < 0.5 ? -1 : 1,
    isDecapitated: false,
    neckStumpMesh,
    headVelX: 0,
    headVelY: 0,
    headVelZ: 0,
    headSpinX: 0,
    headSpinY: 0,
    headSpinZ: 0,
  };
}

export function animateOniRig(
  oni: OniEntity,
  dt: number,
  elapsed: number,
  isChasing: boolean,
  distToPlayer = 99
) {
  const damp = THREE.MathUtils.damp;

  // Eerie ground mist pulse + Lower Moon overhead title proximity-only reveal
  const mistMat = oni.groundMistMesh.material as THREE.MeshBasicMaterial;
  const mistPulse = 0.92 + Math.sin(elapsed * 3.4 + oni.patrolAngle) * 0.14;
  oni.groundMistMesh.scale.setScalar(mistPulse);
  mistMat.opacity = oni.combatState === 'dying' ? 0 : isChasing ? 0.42 : 0.24;

  // Overhead identity (strictly within 18m radius) + Critical Progress Orb above name
  const isWithin18m = oni.combatState !== 'dying' && distToPlayer <= 18.0;
  const targetAlpha = isWithin18m
    ? THREE.MathUtils.clamp((18.0 - distToPlayer) / 1.8, 0.35, 1)
    : 0;
  const isLowerMoon = oni.tier === 'Lua Inferior' || oni.tier === 'Lua Superior';
  const isUpperMoon = oni.tier === 'Lua Superior';
  const floatBob = Math.sin(elapsed * 2.4 + oni.patrolAngle) * 0.035;

  if (oni.upperMoonAuraGroup) {
    oni.upperMoonAuraGroup.visible = oni.combatState !== 'dying';
    if (oni.upperMoonAuraGroup.visible) {
      oni.upperMoonAuraGroup.rotation.y = elapsed * 0.9;
      const auraScale = 0.96 + Math.sin(elapsed * 2.8) * 0.05;
      oni.upperMoonAuraGroup.scale.set(auraScale, 1, auraScale);
    }
  }

  if (oni.titleSprite) {
    // Live-update overhead Power text if Oni evolved after feasting
    if (oni.titleTexture && oni.titlePowerCached !== oni.powerLevel) {
      oni.titlePowerCached = oni.powerLevel;
      const ruinClass = oni.ruinRank
        ? isUpperMoon
          ? `LUA SUPERIOR · RANK ${oni.ruinRank}`
          : oni.tier === 'Lua Inferior'
          ? `LUA INFERIOR · RANK ${oni.ruinRank}`
          : `ONI DA RUÍNA · RANK ${oni.ruinRank}`
        : undefined;
      updateOverheadIdentitySprite(oni.titleTexture, {
        name: oni.name,
        powerLevel: oni.powerLevel,
        kind: isUpperMoon ? 'upper_moon' : oni.tier === 'Lua Inferior' ? 'lower_moon' : 'oni',
        classification: ruinClass,
      });
    }
    const titleMat = oni.titleSprite.material as THREE.SpriteMaterial;
    if (!isWithin18m) {
      titleMat.opacity = 0;
      oni.titleSprite.visible = false;
    } else {
      titleMat.opacity = damp(titleMat.opacity, targetAlpha, 12, dt);
      oni.titleSprite.visible = titleMat.opacity > 0.02;
      if (oni.titleSprite.visible) {
        oni.titleSprite.position.y = (isLowerMoon ? 2.58 : 2.46) + floatBob;
      }
    }
  }

  if (oni.critOrbSprite && oni.critOrbMat) {
    if (!isWithin18m) {
      oni.critOrbMat.opacity = 0;
      oni.critOrbSprite.visible = false;
    } else {
      oni.critOrbMat.opacity = damp(oni.critOrbMat.opacity, targetAlpha, 12, dt);
      oni.critOrbSprite.visible = oni.critOrbMat.opacity > 0.02;
      if (oni.critOrbSprite.visible) {
        const isDowned = oni.combatState === 'downed';
        const isPostureBroken = oni.combatState === 'posture_broken';
        const stepIdx = isDowned
          ? ONI_CRIT_ORB_STEPS + 2
          : isPostureBroken
          ? ONI_CRIT_ORB_STEPS + 1
          : Math.round(
              THREE.MathUtils.clamp(oni.posture / Math.max(1, oni.maxPosture), 0, 1) *
                ONI_CRIT_ORB_STEPS
            );
        if (oni.critOrbStepCached !== stepIdx) {
          oni.critOrbStepCached = stepIdx;
          oni.critOrbMat.map = getOniCritOrbTexture(stepIdx);
        }
        const baseScale = isLowerMoon ? 0.42 : 0.36;
        const pulseScale =
          isDowned || isPostureBroken
            ? baseScale * (1.1 + Math.sin(elapsed * 10.5) * 0.14)
            : baseScale * (1 + (stepIdx / ONI_CRIT_ORB_STEPS) * 0.12);
        oni.critOrbSprite.scale.set(pulseScale, pulseScale, 1);
        oni.critOrbSprite.position.y = (isLowerMoon ? 3.16 : 2.92) + floatBob;
      }
    }
  }

  // Subtle chittering motion on Spider Oni dorsal arachnid legs
  if (oni.spiderLegs && oni.combatState !== 'dying') {
    oni.spiderLegs.forEach((leg, idx) => {
      const sideSign = idx < 2 ? -1 : 1;
      leg.rotation.x = Math.sin(elapsed * (isChasing ? 11 : 4.2) + idx * 1.5) * (isChasing ? 0.18 : 0.08);
      leg.rotation.z = sideSign * (0.14 - (idx % 2) * 0.22) + Math.cos(elapsed * 5 + idx) * 0.05;
    });
  }

  // Hit-Flash Material Emissive Feedback (per-Oni)
  if (oni.hitFlashTimer > 0) {
    const flash = Math.min(1, oni.hitFlashTimer / 0.18);
    oni.skinMat.emissive.setHex(0xffffff);
    oni.skinMat.emissiveIntensity = flash * 0.65;
    oni.faceMat.emissive.setHex(0xef4444);
    oni.faceMat.emissiveIntensity = flash * 0.45;
  } else {
    oni.skinMat.emissiveIntensity = 0;
    oni.faceMat.emissiveIntensity = 0;
  }

  // Dying Ash-Dissolve Animation (supports both Sunlight Burn and Clean Execution Decapitation!)
  if (oni.combatState === 'dying') {
    const dp = Math.min(1, 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration));
    if (oni.isDecapitated) {
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.20, 10, dt);
      oni.pelvisPivot.rotation.x = damp(oni.pelvisPivot.rotation.x, 1.44, 10, dt);
      oni.pelvisPivot.rotation.z = damp(oni.pelvisPivot.rotation.z, 0.24, 10, dt);
      oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.14, 8, dt);
      oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -0.45, 8, dt);
      oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, -0.25, 8, dt);
      // Cleanly severed head flies off with ballistic gravity & ground tumble
      oni.headVelY -= 14.5 * dt;
      oni.headGroup.position.x += oni.headVelX * dt;
      oni.headGroup.position.y += oni.headVelY * dt;
      oni.headGroup.position.z += oni.headVelZ * dt;
      if (oni.headGroup.position.y <= 0.19) {
        oni.headGroup.position.y = 0.19;
        if (oni.headVelY < -0.55) {
          oni.headVelY = -oni.headVelY * 0.34;
        } else {
          oni.headVelY = 0;
        }
        const groundDrag = Math.exp(-5.5 * dt);
        oni.headVelX *= groundDrag;
        oni.headVelZ *= groundDrag;
        oni.headSpinX *= groundDrag;
        oni.headSpinY *= groundDrag;
        oni.headSpinZ *= groundDrag;
      }
      oni.headGroup.rotation.x += oni.headSpinX * dt;
      oni.headGroup.rotation.y += oni.headSpinY * dt;
      oni.headGroup.rotation.z += oni.headSpinZ * dt;
    } else {
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.24, 7.5, dt);
      oni.pelvisPivot.position.x = Math.sin(elapsed * 52) * 0.028 * (1 - dp);
      oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.78, 8.5, dt);
      oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, 0.58, 8.5, dt);
      oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, 0.42, 8.5, dt);
      oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, 0.42, 8.5, dt);
    }
    const dissolveT = oni.isDecapitated ? Math.max(0, (dp - 0.18) / 0.82) : dp;
    const collapseScale = Math.max(0.02, oni.baseScale * (1 - dissolveT * 0.94));
    oni.group.scale.setScalar(collapseScale);
    const charShade = Math.max(0.06, 1 - dissolveT * 0.92);
    oni.skinMat.color.setRGB(charShade, charShade, charShade);
    oni.outfitMat.color.setRGB(charShade, charShade, charShade);
    const emberPulse = Math.sin(Math.min(1, dp * 1.1) * Math.PI) * 0.95;
    oni.skinMat.emissive.setHex(0xff3d00);
    oni.skinMat.emissiveIntensity = emberPulse;
    oni.faceMat.emissive.setHex(0xff5500);
    oni.faceMat.emissiveIntensity = emberPulse * 0.8;
    oni.slashArcMesh.visible = false;
    oni.telegraphRingMesh.visible = false;
    return;
  }

  // Ensure upright pelvis orientation and full scale for non-downed/non-dying/non-spawning states
  if (oni.combatState !== 'spawning') {
    oni.group.scale.setScalar(oni.baseScale);
  }
  if (oni.combatState !== 'downed') {
    oni.pelvisPivot.rotation.x = damp(oni.pelvisPivot.rotation.x, 0, 10, dt);
    oni.pelvisPivot.rotation.z = damp(oni.pelvisPivot.rotation.z, 0, 10, dt);
    oni.pelvisPivot.position.x = damp(oni.pelvisPivot.position.x, 0, 10, dt);
  }

  // Telegraph & Slash VFX visibility defaults
  const teleMat = oni.telegraphRingMesh.material as THREE.MeshBasicMaterial;
  const slashMat = oni.slashArcMesh.material as THREE.MeshBasicMaterial;

  if (oni.combatState === 'spawning') {
    const sp = THREE.MathUtils.clamp(1 - oni.stateTimer / Math.max(0.1, oni.stateDuration), 0, 1);
    const ringFade = sp < 0.8 ? 1.0 : 1 - (sp - 0.8) / 0.2;
    oni.telegraphRingMesh.visible = true;
    teleMat.color.setHex(isLowerMoon ? 0xdc2626 : 0x7f1d1d);
    teleMat.opacity = Math.sin(Math.min(1, sp * 1.1) * Math.PI) * 0.62 * ringFade;
    oni.telegraphRingMesh.scale.setScalar(0.35 + sp * 1.05);
    oni.slashArcMesh.visible = false;
    slashMat.opacity = 0;

    const smoothSpawn = (e0: number, e1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const emergeT = smoothSpawn(0.0, 0.52, sp);
    const roarEnv = Math.sin(smoothSpawn(0.48, 0.88, sp) * Math.PI);
    const settleT = smoothSpawn(0.76, 1.0, sp);

    oni.group.scale.setScalar(oni.baseScale * THREE.MathUtils.lerp(0.28, 1.0, emergeT));
    mistMat.opacity = 0.28 + Math.sin(sp * Math.PI) * 0.48;
    oni.groundMistMesh.scale.setScalar(0.55 + sp * 1.05);

    oni.pelvisPivot.position.y =
      THREE.MathUtils.lerp(0.24, 0.68, emergeT) + roarEnv * 0.22 + settleT * 0.16;
    oni.spinePivot.rotation.x =
      THREE.MathUtils.lerp(0.86, 0.36, emergeT) - roarEnv * 0.58;
    oni.spinePivot.rotation.y = Math.sin(sp * Math.PI * 3) * 0.09 * (1 - settleT);
    oni.headGroup.rotation.x =
      THREE.MathUtils.lerp(0.42, 0.08, emergeT) - roarEnv * 0.54;
    oni.headGroup.rotation.y = Math.sin(sp * Math.PI * 2) * 0.14 * (1 - settleT);

    oni.leftShoulder.rotation.x =
      THREE.MathUtils.lerp(-1.25, -0.58, emergeT) - roarEnv * 0.42;
    oni.rightShoulder.rotation.x =
      THREE.MathUtils.lerp(-1.25, -0.58, emergeT) - roarEnv * 0.42;
    oni.leftShoulder.rotation.z = -0.22 - roarEnv * 0.72;
    oni.rightShoulder.rotation.z = 0.22 + roarEnv * 0.72;
    oni.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.92, -0.42, roarEnv);
    oni.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.92, -0.42, roarEnv);

    oni.leftHip.rotation.x = THREE.MathUtils.lerp(-0.92, -0.18, emergeT);
    oni.rightHip.rotation.x = THREE.MathUtils.lerp(-0.78, 0.18, emergeT);
    oni.leftKnee.rotation.x = THREE.MathUtils.lerp(1.42, 0.28, emergeT);
    oni.rightKnee.rotation.x = THREE.MathUtils.lerp(1.36, 0.28, emergeT);
    return;
  }

  if (oni.combatState === 'downed') {
    // Urgent Crimson-Gold Execution Ring around downed Oni
    oni.telegraphRingMesh.visible = true;
    const urgentBlink = Math.sin(elapsed * 12) * 0.5 + 0.5;
    teleMat.color.setHex(urgentBlink > 0.5 ? 0xdc2626 : 0xfbbf24);
    teleMat.opacity = 0.48 + urgentBlink * 0.34;
    oni.telegraphRingMesh.scale.setScalar(1.24 + Math.sin(elapsed * 8) * 0.08);
    oni.slashArcMesh.visible = false;
    slashMat.opacity = 0;
  } else if (oni.combatState === 'windup') {
    const wp = 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration);
    oni.telegraphRingMesh.visible = true;
    teleMat.color.setHex(0xef4444);
    teleMat.opacity = 0.28 + Math.sin(elapsed * 22) * 0.14 + wp * 0.35;
    const ringScale = 0.85 + wp * 0.42;
    oni.telegraphRingMesh.scale.setScalar(ringScale);
    oni.slashArcMesh.visible = false;
    slashMat.opacity = 0;
  } else if (oni.combatState === 'posture_broken') {
    // Golden-Crimson Telegraph Pulse signaling Riposte Critical Opening
    oni.telegraphRingMesh.visible = true;
    teleMat.color.setHex(0xfacc15);
    teleMat.opacity = 0.45 + Math.sin(elapsed * 14) * 0.25;
    oni.telegraphRingMesh.scale.setScalar(1.18 + Math.sin(elapsed * 10) * 0.12);
    oni.slashArcMesh.visible = false;
    slashMat.opacity = 0;
  } else if (oni.combatState === 'strike') {
    oni.telegraphRingMesh.visible = false;
    teleMat.opacity = 0;
    const sp = 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration);
    const arcEase = Math.sin(sp * Math.PI);
    oni.slashArcMesh.visible = true;
    slashMat.opacity = arcEase * 0.88;
    const arcScale = oni.attackType === 'blood_cleave' ? 1.42 : 1.08;
    oni.slashArcMesh.scale.setScalar(arcScale * (0.75 + sp * 0.45));
    oni.slashArcMesh.rotation.z =
      oni.attackType === 'blood_cleave'
        ? sp * Math.PI * 1.8
        : oni.comboStep % 2 === 0
        ? 0.38 - sp * 0.76
        : -0.38 + sp * 0.76;
    oni.slashArcMesh.rotation.y =
      oni.attackType === 'blood_cleave'
        ? sp * Math.PI * 2.1
        : oni.comboStep % 2 === 0
        ? THREE.MathUtils.lerp(0.9, -0.9, sp)
        : THREE.MathUtils.lerp(-0.9, 0.9, sp);
  } else {
    oni.telegraphRingMesh.visible = false;
    teleMat.opacity = 0;
    oni.slashArcMesh.visible = false;
    slashMat.opacity = 0;
  }

  // Body & Limb Animation per Combat State
  if (oni.combatState === 'downed') {
    // STUNNED / COLLAPSED ON THE GROUND (Vulnerable to Clean Decapitation Execution for 10s!)
    const gasp = Math.sin(elapsed * 5.2 + oni.patrolAngle);
    const twitch = Math.sin(elapsed * 19.0 + oni.patrolAngle) * 0.035;
    oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.21, 10, dt);
    oni.pelvisPivot.rotation.x = damp(oni.pelvisPivot.rotation.x, 1.42, 10, dt);
    oni.pelvisPivot.rotation.z = damp(oni.pelvisPivot.rotation.z, 0.24, 10, dt);
    oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.14 + gasp * 0.04, 10, dt);
    oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, twitch, 10, dt);
    oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, -0.22 + gasp * 0.05, 10, dt);
    oni.headGroup.rotation.y = damp(oni.headGroup.rotation.y, Math.sin(elapsed * 2.4) * 0.18, 8, dt);
    oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -0.45, 9, dt);
    oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, -0.25, 9, dt);
    oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.78, 9, dt);
    oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.85, 9, dt);
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.42, 9, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.52, 9, dt);
    oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, 0.12, 9, dt);
    oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, -0.18, 9, dt);
    oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, 0.28, 9, dt);
    oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, 0.56, 9, dt);
  } else if (oni.combatState === 'posture_broken') {
    // KNEELING POSTURE-BROKEN STATE (Vulnerable to Critical Riposte!)
    const tremble = Math.sin(elapsed * 26) * 0.04;
    oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.46, 12, dt);
    oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.62 + tremble, 12, dt);
    oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, tremble * 1.4, 12, dt);
    oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, 0.42, 12, dt);
    oni.headGroup.rotation.y = damp(oni.headGroup.rotation.y, 0, 12, dt);
    oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, -1.12, 12, dt);
    oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, 1.62, 12, dt);
    oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, 0.32, 12, dt);
    oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, 1.38, 12, dt);
    oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -0.58, 12, dt);
    oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.35, 12, dt);
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.22, 12, dt);
    oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, 0.18, 12, dt);
    oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.42, 12, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.78, 12, dt);
  } else if (oni.combatState === 'stagger') {
    const shake = Math.sin(elapsed * 44) * (oni.heavyStagger ? 0.14 : 0.08);
    const parried = oni.isParriedStagger;
    const heavy = oni.heavyStagger;
    const reactRate = heavy ? 22 : 15;
    oni.pelvisPivot.position.y = damp(
      oni.pelvisPivot.position.y,
      parried ? 0.78 : heavy ? 0.72 : 0.82,
      reactRate,
      dt
    );
    oni.spinePivot.rotation.x = damp(
      oni.spinePivot.rotation.x,
      parried ? -0.48 : heavy ? -0.74 : -0.34,
      reactRate,
      dt
    );
    oni.spinePivot.rotation.y = damp(
      oni.spinePivot.rotation.y,
      parried ? 0.32 + shake : heavy ? -0.36 + shake : shake,
      reactRate,
      dt
    );
    oni.spinePivot.rotation.z = damp(
      oni.spinePivot.rotation.z,
      heavy ? shake * 1.45 : 0,
      reactRate,
      dt
    );
    oni.headGroup.rotation.x = damp(
      oni.headGroup.rotation.x,
      parried ? -0.42 : heavy ? -0.62 : -0.28,
      reactRate,
      dt
    );
    oni.leftShoulder.rotation.x = damp(
      oni.leftShoulder.rotation.x,
      parried || heavy ? -1.42 : -0.6,
      reactRate,
      dt
    );
    oni.leftShoulder.rotation.z = damp(
      oni.leftShoulder.rotation.z,
      parried ? -1.18 : heavy ? -1.32 : -0.78,
      reactRate,
      dt
    );
    oni.rightShoulder.rotation.x = damp(
      oni.rightShoulder.rotation.x,
      parried || heavy ? -1.42 : -0.6,
      reactRate,
      dt
    );
    oni.rightShoulder.rotation.z = damp(
      oni.rightShoulder.rotation.z,
      parried ? 1.18 : heavy ? 1.32 : 0.78,
      reactRate,
      dt
    );
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, heavy ? -0.18 : -0.35, reactRate, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, heavy ? -0.18 : -0.35, reactRate, dt);
    oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, heavy ? -0.48 : -0.28, 14, dt);
    oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, heavy ? 0.44 : 0.28, 14, dt);
    oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, heavy ? 0.72 : 0.44, 14, dt);
    oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, heavy ? 0.64 : 0.38, 14, dt);
  } else if (oni.combatState === 'windup') {
    const wp = 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration);
    if (oni.attackType === 'lunge_pounce') {
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.64, 13, dt);
      oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.56, 13, dt);
      oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, 0, 12, dt);
      oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, -0.42, 13, dt);
      oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, -0.72, 13, dt);
      oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, -0.42, 13, dt);
      oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, 1.15, 13, dt);
      oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, 0.95, 13, dt);
      oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, 0.45, 13, dt);
      oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, 0.45, 13, dt);
      oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.45, 13, dt);
      oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.45, 13, dt);
      oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.85, 13, dt);
      oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.85, 13, dt);
    } else if (oni.attackType === 'blood_cleave') {
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.86, 12, dt);
      oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, -0.26 * wp, 12, dt);
      oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, -0.62 * wp, 12, dt);
      oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, -0.15, 12, dt);
      oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -2.42, 14, dt);
      oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, -2.42, 14, dt);
      oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.42, 14, dt);
      oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.42, 14, dt);
      oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.45, 14, dt);
      oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.45, 14, dt);
    } else {
      const mirror = oni.comboStep % 2 === 0 ? -1 : 1;
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.78, 12, dt);
      oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.14, 12, dt);
      oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, -0.64 * wp * mirror, 12, dt);
      oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, -0.12, 12, dt);
      oni.headGroup.rotation.y = damp(oni.headGroup.rotation.y, 0.42 * wp * mirror, 12, dt);
      oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, mirror > 0 ? -0.65 : -1.15, 13, dt);
      oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, mirror > 0 ? -1.15 : -0.65, 13, dt);
      oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.72, 13, dt);
      oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.78, 13, dt);
      oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.75, 13, dt);
      oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.68, 13, dt);
    }
  } else if (oni.combatState === 'strike') {
    const sp = 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration);
    if (oni.attackType === 'lunge_pounce') {
      oni.pelvisPivot.position.y = 0.88 + Math.sin(sp * Math.PI) * 0.24;
      oni.spinePivot.rotation.x = 0.44;
      oni.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.25, 0.35, sp);
      oni.leftShoulder.rotation.x = -1.48;
      oni.rightShoulder.rotation.x = -1.48;
      oni.leftShoulder.rotation.z = -0.18;
      oni.rightShoulder.rotation.z = 0.18;
      oni.leftElbow.rotation.x = -0.18;
      oni.rightElbow.rotation.x = -0.18;
      oni.leftHip.rotation.x = 0.42;
      oni.rightHip.rotation.x = -0.58;
      oni.leftKnee.rotation.x = 0.45;
      oni.rightKnee.rotation.x = 0.95;
    } else if (oni.attackType === 'blood_cleave') {
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.78, 15, dt);
      oni.spinePivot.rotation.x = 0.36;
      oni.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.9, 1.45, sp);
      oni.leftShoulder.rotation.x = -1.15;
      oni.rightShoulder.rotation.x = -1.15;
      oni.leftShoulder.rotation.z = THREE.MathUtils.lerp(-0.95, 0.45, sp);
      oni.rightShoulder.rotation.z = THREE.MathUtils.lerp(0.95, -0.45, sp);
      oni.leftElbow.rotation.x = -0.25;
      oni.rightElbow.rotation.x = -0.25;
    } else {
      const mirror = oni.comboStep % 2 === 0 ? -1 : 1;
      oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.81, 16, dt);
      oni.spinePivot.rotation.x = 0.36;
      oni.spinePivot.rotation.y = THREE.MathUtils.lerp(-0.62 * mirror, 0.78 * mirror, sp);
      oni.headGroup.rotation.y = THREE.MathUtils.lerp(0.42 * mirror, -0.38 * mirror, sp);
      oni.rightShoulder.rotation.x = THREE.MathUtils.lerp(-1.1, -1.68, sp);
      oni.rightShoulder.rotation.z = THREE.MathUtils.lerp(0.75 * mirror, -0.45 * mirror, sp);
      oni.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.7, -1.45, sp);
      oni.leftShoulder.rotation.z = THREE.MathUtils.lerp(-0.65 * mirror, 0.35 * mirror, sp);
      oni.leftElbow.rotation.x = -0.22;
      oni.rightElbow.rotation.x = -0.18;
    }
  } else if (oni.combatState === 'recover') {
    oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.79, 9, dt);
    oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.32, 9, dt);
    oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, 0.12, 9, dt);
    oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, -0.18, 9, dt);
    oni.headGroup.rotation.y = damp(oni.headGroup.rotation.y, 0, 9, dt);
    oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -0.28, 9, dt);
    oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, -0.28, 9, dt);
    oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.34, 9, dt);
    oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.34, 9, dt);
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.58, 9, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.58, 9, dt);
    oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, -0.22, 9, dt);
    oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, 0.22, 9, dt);
    oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, 0.34, 9, dt);
    oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, 0.34, 9, dt);
  } else if (oni.combatState === 'feasting' && !isChasing) {
    // Predatory crouched devouring posture ONLY once physically right beside the fallen corpse!
    const bitePulse = Math.sin(elapsed * 11.5);
    const tearPulse = Math.cos(elapsed * 8.2);
    oni.pelvisPivot.position.y = damp(oni.pelvisPivot.position.y, 0.43 + Math.abs(bitePulse) * 0.035, 11, dt);
    oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, 0.88 + bitePulse * 0.14, 14, dt);
    oni.spinePivot.rotation.y = damp(oni.spinePivot.rotation.y, tearPulse * 0.16, 12, dt);
    oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, 0.34 + bitePulse * 0.24, 16, dt);
    oni.headGroup.rotation.y = damp(oni.headGroup.rotation.y, -tearPulse * 0.22, 14, dt);
    oni.leftHip.rotation.x = damp(oni.leftHip.rotation.x, -1.08, 11, dt);
    oni.leftKnee.rotation.x = damp(oni.leftKnee.rotation.x, 1.56, 11, dt);
    oni.rightHip.rotation.x = damp(oni.rightHip.rotation.x, -0.88, 11, dt);
    oni.rightKnee.rotation.x = damp(oni.rightKnee.rotation.x, 1.48, 11, dt);
    oni.leftShoulder.rotation.x = damp(oni.leftShoulder.rotation.x, -0.95 + tearPulse * 0.28, 14, dt);
    oni.rightShoulder.rotation.x = damp(oni.rightShoulder.rotation.x, -0.95 - tearPulse * 0.28, 14, dt);
    oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, -0.26, 12, dt);
    oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, 0.26, 12, dt);
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, -0.68 - Math.abs(tearPulse) * 0.24, 14, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, -0.68 - Math.abs(bitePulse) * 0.24, 14, dt);
    mistMat.opacity = 0.52 + Math.abs(bitePulse) * 0.16;
  } else {
    // Predatory Chase vs Stalking Patrol
    const freq = isChasing ? 7.6 : 3.4;
    const phase = elapsed * freq + oni.patrolAngle;

    oni.pelvisPivot.position.y =
      (isChasing ? 0.81 : 0.85) + Math.abs(Math.cos(phase)) * (isChasing ? 0.068 : 0.036);
    oni.spinePivot.rotation.x = damp(oni.spinePivot.rotation.x, isChasing ? 0.38 : 0.18, 8.5, dt);
    oni.spinePivot.rotation.y = Math.sin(phase) * (isChasing ? 0.22 : 0.12);
    oni.headGroup.rotation.x = damp(oni.headGroup.rotation.x, isChasing ? -0.26 : -0.06, 8.5, dt);
    oni.headGroup.rotation.y = isChasing
      ? -Math.sin(phase) * 0.1
      : Math.sin(elapsed * 1.1 + oni.patrolAngle) * 0.18;

    const legAmp = isChasing ? 0.78 : 0.36;
    oni.leftHip.rotation.x = Math.sin(phase) * legAmp;
    oni.rightHip.rotation.x = -Math.sin(phase) * legAmp;
    oni.leftKnee.rotation.x = Math.max(0.12, -Math.cos(phase) * legAmp + 0.28);
    oni.rightKnee.rotation.x = Math.max(0.12, Math.cos(phase) * legAmp + 0.28);

    oni.leftShoulder.rotation.x = damp(
      oni.leftShoulder.rotation.x,
      (isChasing ? -0.68 : -0.3) - Math.sin(phase) * (isChasing ? 0.56 : 0.3),
      9,
      dt
    );
    oni.rightShoulder.rotation.x = damp(
      oni.rightShoulder.rotation.x,
      (isChasing ? -0.68 : -0.3) + Math.sin(phase) * (isChasing ? 0.56 : 0.3),
      9,
      dt
    );
    oni.leftShoulder.rotation.z = damp(oni.leftShoulder.rotation.z, isChasing ? -0.36 : -0.18, 9, dt);
    oni.rightShoulder.rotation.z = damp(oni.rightShoulder.rotation.z, isChasing ? 0.36 : 0.18, 9, dt);
    oni.leftElbow.rotation.x = damp(oni.leftElbow.rotation.x, isChasing ? -0.82 : -0.52, 9, dt);
    oni.rightElbow.rotation.x = damp(oni.rightElbow.rotation.x, isChasing ? -0.82 : -0.52, 9, dt);
  }

  // Soft-Body Deformable Cloth Physics for Oni Haoris, Skirts, Waist Aprons & Sleeves
  if (oni.clothMeshes.length > 0) {
    if (distToPlayer > 38) {
      if (!oni.clothSkipResetDone) {
        for (let ci = 0; ci < oni.clothMeshes.length; ci++) {
          oni.clothMeshes[ci].sim.resetToRestPose();
        }
        oni.clothSkipResetDone = true;
      }
    } else {
      oni.clothSkipResetDone = false;
      const safeDt = Math.max(0.008, Math.min(0.05, dt));
      const worldVelX = THREE.MathUtils.clamp((oni.group.position.x - oni.clothPrevX) / safeDt, -18, 18);
      const worldVelZ = THREE.MathUtils.clamp((oni.group.position.z - oni.clothPrevZ) / safeDt, -18, 18);
      oni.clothPrevX = oni.group.position.x;
      oni.clothPrevZ = oni.group.position.z;

      let deltaYaw = oni.group.rotation.y - oni.clothPrevYaw;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      oni.clothPrevYaw = oni.group.rotation.y;

      const strikeP =
        oni.combatState === 'strike'
          ? 1 - oni.stateTimer / Math.max(0.1, oni.stateDuration)
          : 0;
      const slashImpulse =
        oni.combatState === 'strike'
          ? (oni.attackType === 'blood_cleave' ? 9.5 : 5.4) * Math.sin(strikeP * Math.PI)
          : 0;
      const lungeBurst =
        oni.combatState === 'strike' && oni.attackType === 'lunge_pounce'
          ? Math.sin(strikeP * Math.PI) * 1.45
          : 0;
      const angularVelY =
        THREE.MathUtils.clamp(deltaYaw / safeDt, -10, 10) + slashImpulse;

      const forwardSpeed = Math.hypot(worldVelX, worldVelZ);
      const auraUpdraft =
        (isUpperMoon ? 1.15 : isLowerMoon ? 0.85 : isChasing ? 0.35 : 0.08) +
        (oni.combatState === 'windup' ? 0.45 : 0);

      const lAngX = THREE.MathUtils.clamp((oni.leftShoulder.rotation.x - oni.clothPrevLeftShX) / safeDt, -12, 12);
      const lAngZ = THREE.MathUtils.clamp((oni.leftShoulder.rotation.z - oni.clothPrevLeftShZ) / safeDt, -12, 12);
      const rAngX = THREE.MathUtils.clamp((oni.rightShoulder.rotation.x - oni.clothPrevRightShX) / safeDt, -12, 12);
      const rAngZ = THREE.MathUtils.clamp((oni.rightShoulder.rotation.z - oni.clothPrevRightShZ) / safeDt, -12, 12);
      oni.clothPrevLeftShX = oni.leftShoulder.rotation.x;
      oni.clothPrevLeftShZ = oni.leftShoulder.rotation.z;
      oni.clothPrevRightShX = oni.rightShoulder.rotation.x;
      oni.clothPrevRightShZ = oni.rightShoulder.rotation.z;

      _oniClothCtx.dt = dt;
      _oniClothCtx.elapsed = elapsed;
      _oniClothCtx.worldVelX = worldVelX;
      _oniClothCtx.worldVelY = lungeBurst * 4.5;
      _oniClothCtx.worldVelZ = worldVelZ;
      _oniClothCtx.rootYaw = oni.group.rotation.y;
      _oniClothCtx.angularVelY = angularVelY;
      _oniClothCtx.forwardSpeed = forwardSpeed;
      _oniClothCtx.verticalVel = lungeBurst * 4.5;
      _oniClothCtx.slashImpulse = slashImpulse;
      _oniClothCtx.slashSideSign = oni.comboStep % 2 === 0 ? -1 : 1;
      _oniClothCtx.rollBurst = lungeBurst;
      _oniClothCtx.auraUpdraft = auraUpdraft;
      _oniClothCtx.pelvisRotX = oni.pelvisPivot.rotation.x;
      _oniClothCtx.pelvisRotY = oni.pelvisPivot.rotation.y;
      _oniClothCtx.pelvisRotZ = oni.pelvisPivot.rotation.z;
      _oniClothCtx.leftHipX = oni.leftHip.rotation.x;
      _oniClothCtx.leftHipZ = oni.leftHip.rotation.z;
      _oniClothCtx.leftKneeX = oni.leftKnee.rotation.x;
      _oniClothCtx.rightHipX = oni.rightHip.rotation.x;
      _oniClothCtx.rightHipZ = oni.rightHip.rotation.z;
      _oniClothCtx.rightKneeX = oni.rightKnee.rotation.x;
      _oniClothCtx.leftShoulderX = oni.leftShoulder.rotation.x;
      _oniClothCtx.leftShoulderY = oni.leftShoulder.rotation.y;
      _oniClothCtx.leftShoulderZ = oni.leftShoulder.rotation.z;
      _oniClothCtx.leftElbowX = oni.leftElbow.rotation.x;
      _oniClothCtx.rightShoulderX = oni.rightShoulder.rotation.x;
      _oniClothCtx.rightShoulderY = oni.rightShoulder.rotation.y;
      _oniClothCtx.rightShoulderZ = oni.rightShoulder.rotation.z;
      _oniClothCtx.rightElbowX = oni.rightElbow.rotation.x;

      for (let ci = 0; ci < oni.clothMeshes.length; ci++) {
        const entry = oni.clothMeshes[ci];
        if (entry.space === 'spine') {
          _oniClothCtx.spineRotX = oni.spinePivot.rotation.x;
          _oniClothCtx.spineRotY = oni.spinePivot.rotation.y;
          _oniClothCtx.spineRotZ = oni.spinePivot.rotation.z;
          _oniClothCtx.pelvisToSpineOffsetY = 0.05;
          _oniClothCtx.parentRotX = undefined;
          _oniClothCtx.parentRotY = undefined;
          _oniClothCtx.parentRotZ = undefined;
          _oniClothCtx.parentElbowX = undefined;
          _oniClothCtx.parentAngVelX = undefined;
          _oniClothCtx.parentAngVelZ = undefined;
        } else if (entry.space === 'pelvis') {
          _oniClothCtx.spineRotX = 0;
          _oniClothCtx.spineRotY = 0;
          _oniClothCtx.spineRotZ = 0;
          _oniClothCtx.pelvisToSpineOffsetY = 0;
          _oniClothCtx.parentRotX = undefined;
          _oniClothCtx.parentRotY = undefined;
          _oniClothCtx.parentRotZ = undefined;
          _oniClothCtx.parentElbowX = undefined;
          _oniClothCtx.parentAngVelX = undefined;
          _oniClothCtx.parentAngVelZ = undefined;
        } else if (entry.space === 'leftArm') {
          _oniClothCtx.spineRotX = oni.spinePivot.rotation.x;
          _oniClothCtx.spineRotY = oni.spinePivot.rotation.y;
          _oniClothCtx.spineRotZ = oni.spinePivot.rotation.z;
          _oniClothCtx.pelvisToSpineOffsetY = 0.05;
          _oniClothCtx.parentRotX = oni.leftShoulder.rotation.x;
          _oniClothCtx.parentRotY = oni.leftShoulder.rotation.y;
          _oniClothCtx.parentRotZ = oni.leftShoulder.rotation.z;
          _oniClothCtx.parentElbowX = oni.leftElbow.rotation.x;
          _oniClothCtx.parentAngVelX = lAngX;
          _oniClothCtx.parentAngVelZ = lAngZ;
        } else {
          _oniClothCtx.spineRotX = oni.spinePivot.rotation.x;
          _oniClothCtx.spineRotY = oni.spinePivot.rotation.y;
          _oniClothCtx.spineRotZ = oni.spinePivot.rotation.z;
          _oniClothCtx.pelvisToSpineOffsetY = 0.05;
          _oniClothCtx.parentRotX = oni.rightShoulder.rotation.x;
          _oniClothCtx.parentRotY = oni.rightShoulder.rotation.y;
          _oniClothCtx.parentRotZ = oni.rightShoulder.rotation.z;
          _oniClothCtx.parentElbowX = oni.rightElbow.rotation.x;
          _oniClothCtx.parentAngVelX = rAngX;
          _oniClothCtx.parentAngVelZ = rAngZ;
        }
        entry.sim.update(_oniClothCtx);
      }
    }
  }
}

const _oniClothCtx: ClothUpdateContext = {
  dt: 0.016,
  elapsed: 0,
  worldVelX: 0,
  worldVelY: 0,
  worldVelZ: 0,
  rootYaw: 0,
  angularVelY: 0,
  forwardSpeed: 0,
  verticalVel: 0,
  slashImpulse: 0,
  slashSideSign: 1,
  rollBurst: 0,
  auraUpdraft: 0,
  pelvisRotX: 0,
  pelvisRotY: 0,
  pelvisRotZ: 0,
  spineRotX: 0,
  spineRotY: 0,
  spineRotZ: 0,
  leftHipX: 0,
  leftHipZ: 0,
  leftKneeX: 0,
  rightHipX: 0,
  rightHipZ: 0,
  rightKneeX: 0,
  leftShoulderX: 0,
  leftShoulderY: 0,
  leftShoulderZ: 0,
  leftElbowX: 0,
  rightShoulderX: 0,
  rightShoulderY: 0,
  rightShoulderZ: 0,
  rightElbowX: 0,
  pelvisToSpineOffsetY: 0.05,
  hipOffsetX: 0.155,
  hipOffsetY: -0.05,
  thighLength: 0.38,
  shinCollideLen: 0.37,
  shoulderOffsetX: 0.345,
  shoulderOffsetY: 0.68,
  upperArmLength: 0.32,
  forearmLength: 0.30,
};

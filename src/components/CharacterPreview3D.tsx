import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, Sparkles, Sword, Wind } from 'lucide-react';
import {
  CharacterAppearance,
  EquippedWeaponId,
  getKatanaProceduralSpec,
  KatanaProceduralSpec,
} from '../types/game';
import {
  animateSlayerRig,
  buildSlayerCharacter,
  disposeSlayerCharacter,
  SlayerRig,
} from '../utils/models3d';
import { createStonePathTexture } from '../utils/textures';

const PREVIEW_CAM_FACE = new THREE.Vector3(0, 1.88, 1.48);
const PREVIEW_CAM_FULL = new THREE.Vector3(0, 1.52, 3.55);
const PREVIEW_CAM_WEAPON = new THREE.Vector3(0.56, 1.12, 1.92);
const PREVIEW_LOOK_FACE = new THREE.Vector3(0, 1.84, 0);
const PREVIEW_LOOK_FULL = new THREE.Vector3(0, 1.12, 0);
const PREVIEW_LOOK_WEAPON = new THREE.Vector3(0.32, 0.94, 0.34);

type PreviewCameraMode = 'full' | 'face' | 'weapon';

let cachedPreviewSoftwareGl: boolean | null = null;
function detectPreviewSoftwareGl(): boolean {
  if (cachedPreviewSoftwareGl !== null) return cachedPreviewSoftwareGl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      cachedPreviewSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedPreviewSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedPreviewSoftwareGl = true;
  }
  return cachedPreviewSoftwareGl;
}

interface CharacterPreview3DProps {
  appearance: CharacterAppearance;
  equippedWeapon?: EquippedWeaponId;
  customKatanaSpec?: Partial<KatanaProceduralSpec>;
  equippedLantern?: boolean;
  previewAction?: 'idle' | 'swing' | 'exercise' | 'run';
  defaultCameraMode?: PreviewCameraMode;
  lightweightMode?: boolean;
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = React.memo(({
  appearance,
  equippedWeapon = 'none',
  customKatanaSpec,
  equippedLantern = false,
  previewAction = 'idle',
  defaultCameraMode = 'full',
  lightweightMode = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<SlayerRig | null>(null);
  const lightweightRef = useRef<boolean>(lightweightMode);
  lightweightRef.current = lightweightMode;
  const maxAnisoRef = useRef<number>(1);
  const actionRef = useRef<'idle' | 'swing' | 'exercise' | 'run'>(previewAction);
  actionRef.current = previewAction;
  const weaponRef = useRef<EquippedWeaponId>(equippedWeapon);
  weaponRef.current = equippedWeapon;

  const isKatanaEquipped = equippedWeapon.startsWith('katana');
  const activeKatanaSpec = isKatanaEquipped
    ? getKatanaProceduralSpec(equippedWeapon, customKatanaSpec)
    : null;

  const [cameraMode, setCameraMode] = useState<PreviewCameraMode>(
    defaultCameraMode === 'weapon' && !isKatanaEquipped ? 'full' : defaultCameraMode
  );
  const cameraModeRef = useRef<PreviewCameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;

  useEffect(() => {
    if (!isKatanaEquipped && cameraMode === 'weapon') {
      setCameraMode('full');
    }
  }, [isKatanaEquipped, cameraMode]);

  const windGustTimerRef = useRef<number>(0);

  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.updateAppearance(appearance, maxAnisoRef.current);
    }
  }, [appearance]);

  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.setEquippedWeapon(equippedWeapon, customKatanaSpec);
    }
  }, [equippedWeapon, customKatanaSpec]);

  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.setLanternEquipped(equippedLantern);
    }
  }, [equippedLantern]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectPreviewSoftwareGl();

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0f17);
    scene.fog = new THREE.FogExp2(0x0c0f17, 0.08);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 1.48, 3.55);
    const currentLookAt = new THREE.Vector3(0, 1.05, 0);
    camera.lookAt(currentLookAt);

    const isLight = lightweightRef.current;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLight,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = isLight ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isLight ? 0.75 : isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;

    container.appendChild(renderer.domElement);

    const maxAniso = isLight ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    let envTex: THREE.Texture | null = null;
    if (!isLight) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();
    }

    const hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, isLight ? 1.25 : 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, isLight ? 1.95 : 1.85);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe11d48, 1.15);
    rimLight.position.set(-3, 3, -3);
    scene.add(rimLight);

    const stoneTex = createStonePathTexture(maxAniso, isLight);
    const pedestalGeo = new THREE.CylinderGeometry(1.25, 1.4, 0.2, 20);
    const pedestalMat = new THREE.MeshLambertMaterial({
      map: stoneTex,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.1;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(1.1, 1.16, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd97706,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.01;
    scene.add(ringMesh);

    const slayer = buildSlayerCharacter(appearance, maxAniso, equippedWeapon, equippedLantern);
    if (customKatanaSpec && equippedWeapon.startsWith('katana')) {
      slayer.setEquippedWeapon(equippedWeapon, customKatanaSpec);
    }
    slayer.root.rotation.y = 0.22;
    scene.add(slayer.root);
    rigRef.current = slayer;

    let isDragging = false;
    let prevX = 0;
    let targetRotY = 0.22;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      prevX = e.clientX;
      targetRotY += dx * 0.012;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    let isDisposed = false;
    let isContextLost = false;
    let isTabHidden = document.hidden;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
    };
    const onContextRestored = () => {
      isContextLost = false;
      clock.getDelta();
      if (!isDisposed && !isTabHidden) {
        tick();
      }
    };
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden && !isDisposed && !isContextLost) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        clock.getDelta();
        tick();
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const clock = new THREE.Clock();
    let frameId = 0;
    let previewSwingTimer = 0;
    let previewCombo = 1;
    let previewExTimer = 0;

    function afterDraw(cb: () => void) {
      if (isDisposed || isContextLost) return;
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || gl.isContextLost()) {
        frameId = window.setTimeout(cb, 120);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed || isContextLost || gl.isContextLost()) {
          if (sync && !gl.isContextLost()) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastPreviewRenderMs = 0;

    function tick() {
      if (isDisposed || isContextLost || isTabHidden) return;
      if (lightweightRef.current && !isSoftwareGl) {
        const nowMs = performance.now();
        if (nowMs - lastPreviewRenderMs < 32) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastPreviewRenderMs = nowMs;
      }
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      const camMode = cameraModeRef.current;

      if (!isDragging) {
        if (camMode === 'face') {
          targetRotY = Math.sin(elapsed * 0.8) * 0.24;
        } else if (camMode === 'weapon') {
          targetRotY = -0.34 + Math.sin(elapsed * 0.9) * 0.28;
        } else {
          targetRotY += dt * 0.25;
        }
      }

      slayer.root.rotation.y = THREE.MathUtils.damp(
        slayer.root.rotation.y,
        targetRotY,
        8,
        dt
      );

      const targetCamPos =
        camMode === 'face'
          ? PREVIEW_CAM_FACE
          : camMode === 'weapon'
          ? PREVIEW_CAM_WEAPON
          : PREVIEW_CAM_FULL;
      const targetLook =
        camMode === 'face'
          ? PREVIEW_LOOK_FACE
          : camMode === 'weapon'
          ? PREVIEW_LOOK_WEAPON
          : PREVIEW_LOOK_FULL;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 7, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 7, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 7, dt);

      currentLookAt.x = THREE.MathUtils.damp(currentLookAt.x, targetLook.x, 7, dt);
      currentLookAt.y = THREE.MathUtils.damp(currentLookAt.y, targetLook.y, 7, dt);
      currentLookAt.z = THREE.MathUtils.damp(currentLookAt.z, targetLook.z, 7, dt);
      camera.lookAt(currentLookAt);

      if (windGustTimerRef.current > 0) {
        windGustTimerRef.current = Math.max(0, windGustTimerRef.current - dt);
      }

      const mode = actionRef.current;
      const isGustActive = windGustTimerRef.current > 0;
      const isKatanaShowcase = mode === 'swing' && weaponRef.current.startsWith('katana');
      const isAxeShowcase = mode === 'swing' && weaponRef.current === 'axe_woodcutter';
      const swingDuration = isKatanaShowcase ? 0.56 : isAxeShowcase ? 0.62 : 0.48;

      if (mode === 'swing') {
        previewSwingTimer -= dt;
        if (previewSwingTimer <= 0) {
          previewSwingTimer = swingDuration;
          const comboStages = weaponRef.current.startsWith('katana') ? 5 : 4;
          previewCombo = (previewCombo % comboStages) + 1;
        }
      } else {
        previewSwingTimer = 0;
      }

      if (mode === 'exercise') {
        previewExTimer -= dt;
        if (previewExTimer <= 0) {
          previewExTimer = 0.65;
        }
      } else {
        previewExTimer = 0;
      }

      animateSlayerRig(slayer, {
        dt,
        elapsed,
        isMoving: mode === 'run' || isGustActive,
        isSprinting: mode === 'run' || isGustActive,
        isGrounded: true,
        isGuarding: false,
        swingTimer: previewSwingTimer,
        swingDuration,
        comboStep: previewCombo,
        exerciseTimer: previewExTimer,
        skipPhysics: lightweightRef.current,
      });

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    const onResize = () => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    return () => {
      isDisposed = true;
      rigRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      scene.remove(slayer.root);
      disposeSlayerCharacter(slayer);
      pedestalGeo.dispose();
      pedestalMat.dispose();
      stoneTex.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex?.dispose();
      renderer.dispose();
      if (domEl.parentNode) {
        domEl.parentNode.removeChild(domEl);
      }
    };
  }, []);

  const triggerWindImpulse = () => {
    windGustTimerRef.current = 1.4;
    const rig = rigRef.current;
    if (!rig) return;
    for (const node of rig.hairSpringNodes) {
      const id = node.pivot.name;
      const isBang = id === 'bangsL' || id === 'bangsR' || id === 'frontL' || id === 'frontR';
      const isCenter = id === 'plumeC';
      const sideSign = isCenter ? 0 : id.endsWith('L') ? -1 : id.endsWith('R') ? 1 : 0;
      const kickMag = node.isPonytail ? 9.5 + Math.random() * 2.5 : 4.8 + Math.random() * 2.2;
      node.velX += (isBang ? -1 : 1) * kickMag;
      node.velZ += sideSign * (node.isPonytail ? 0.8 : 2.2) + (Math.random() - 0.5) * 1.4;
      if (node.velY !== undefined) {
        node.velY += (Math.random() - 0.5) * 1.8;
      }
    }
    rig.triggerClothGust?.(8.5);
    for (const node of rig.clothSpringNodes) {
      node.velX -= 6.5 + Math.random() * 2.5;
      node.velZ += (Math.random() - 0.5) * 5.0;
    }
    for (const node of rig.accessorySpringNodes) {
      node.velX -= 7.0;
      node.velZ += (Math.random() - 0.5) * 6.5;
    }
  };

  return (
    <div className="relative w-full h-full min-h-[290px] bg-[#0c0f17] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
        {isKatanaEquipped && (
          <button
            type="button"
            onClick={() => setCameraMode((prev) => (prev === 'weapon' ? 'full' : 'weapon'))}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
              cameraMode === 'weapon'
                ? 'bg-amber-600/90 border-amber-300 text-white shadow-lg'
                : 'bg-slate-900/85 border-slate-700/80 text-amber-200 hover:border-amber-400/70'
            }`}
          >
            <Sword className="w-3 h-3" />
            <span>{cameraMode === 'weapon' ? 'Corpo' : 'Katana'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setCameraMode((prev) => (prev === 'face' ? 'full' : 'face'))}
          className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
            cameraMode === 'face'
              ? 'bg-rose-600/90 border-rose-400 text-white shadow-lg'
              : 'bg-slate-900/85 border-slate-700/80 text-slate-200 hover:border-rose-500/60'
          }`}
        >
          <Eye className="w-3 h-3" />
          <span>{cameraMode === 'face' ? 'Corpo Inteiro' : 'Zoom Rosto'}</span>
        </button>

        <button
          type="button"
          onClick={triggerWindImpulse}
          className="flex items-center gap-1 px-2 py-1 rounded border bg-slate-900/85 border-slate-700/80 hover:border-amber-400/70 text-amber-300 text-[11px] font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
        >
          <Wind className="w-3 h-3" />
          <span>Vento</span>
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        {activeKatanaSpec ? (
          <div className="flex items-center gap-2 bg-slate-950/75 border border-amber-500/35 px-2 py-0.5 text-[10px]">
            <span className="font-mono-tabular font-bold text-amber-300">
              {activeKatanaSpec.bladeLengthCm} cm
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-200">{activeKatanaSpec.hamonLabel}</span>
            <span className="text-slate-500 hidden sm:inline">·</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-200">
              <span
                className="inline-block w-2.5 h-2.5 border border-white/40"
                style={{ backgroundColor: activeKatanaSpec.hiltWrapColorHex }}
              />
              {activeKatanaSpec.tsubaLabel}
            </span>
          </div>
        ) : (
          <span className="flex items-center gap-1 text-slate-400">
            <Sparkles className="w-3 h-3 text-amber-400" />
            Arraste para girar · Física de Roupa & Cabelo
          </span>
        )}
        <span className="hidden sm:inline text-slate-400">
          {equippedWeapon === 'none' ? 'Desarmado (Punhos)' : 'Forja Procedural 3D'}
        </span>
      </div>
    </div>
  );
});
CharacterPreview3D.displayName = 'CharacterPreview3D';


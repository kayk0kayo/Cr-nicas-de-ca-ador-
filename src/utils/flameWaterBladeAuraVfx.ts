import * as THREE from 'three';

/**
 * Dense, full-bodied Demon Slayer Nichirin Blade Aura VFX for Flame Breathing & Water Breathing,
 * matching the visual weight, contrast, and combat-reactive energy of thunderBladeAuraVfx.ts.
 *
 * Flame Aura (Kagutsuchi):
 *  - Counter-rotating GLSL roaring flame vortex sheaths (charred ink + crimson + fiery orange + solar yellow + white core)
 *  - 4 thick sculpted helical flame ribbons with sumi-e ink contours
 *  - 3 roaring heat-vortex collar rings erupting from the flame tsuba
 *  - 12 orbiting Ukiyo-e flame scroll plumes + 18 rising swirling incandescent embers (InstancedMesh)
 *
 * Water Aura (Mizuchi):
 *  - Counter-rotating GLSL ocean-current whirlpool sheaths (Prussian navy + cobalt + luminous cyan + frothy white foam)
 *  - 4 thick sculpted helical water & foam ribbons with crisp Hokusai ink contours
 *  - 3 swirling whirlpool collar rings with aqua caustics
 *  - 12 orbiting Hokusai seafoam-wave plumes + 18 spiraling glistening droplets & foam beads (InstancedMesh)
 */

const FLAME_EMBER_COUNT = 18;
const WATER_DROP_COUNT = 18;

// Pre-allocated zero-GC scratch math objects
const _pPos = new THREE.Vector3();
const _pDir = new THREE.Vector3();
const _pScale = new THREE.Vector3();
const _pQuat = new THREE.Quaternion();
const _pMat4 = new THREE.Matrix4();
const _pColor = new THREE.Color();
const _yAxis = new THREE.Vector3(0, 1, 0);

let cachedRichFlamePlumeTex: THREE.CanvasTexture | null = null;
let cachedRichWaterPlumeTex: THREE.CanvasTexture | null = null;

export function getCachedFlameBladeAuraTexture(): THREE.CanvasTexture | null {
  return cachedRichFlamePlumeTex;
}

export function getCachedWaterBladeAuraTexture(): THREE.CanvasTexture | null {
  return cachedRichWaterPlumeTex;
}

function getRichFlamePlumeTexture(): THREE.CanvasTexture {
  if (cachedRichFlamePlumeTex) return cachedRichFlamePlumeTex;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // 1. Pulsing heat-corona plasma body
  const glowGrad = ctx.createRadialGradient(128, 280, 14, 128, 260, 126);
  glowGrad.addColorStop(0.0, 'rgba(255, 251, 235, 0.78)');
  glowGrad.addColorStop(0.32, 'rgba(250, 204, 21, 0.62)');
  glowGrad.addColorStop(0.62, 'rgba(249, 115, 22, 0.42)');
  glowGrad.addColorStop(0.86, 'rgba(185, 28, 28, 0.24)');
  glowGrad.addColorStop(1.0, 'rgba(20, 4, 4, 0.0)');
  ctx.save();
  ctx.scale(1.0, 1.95);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(128, 134, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Sculpted Taishō / Demon Slayer S-curving flame tongues with bold charred sumi-e ink outlines
  const drawFlameScroll = (
    cx: number,
    baseY: number,
    tipY: number,
    halfW: number,
    sway: number
  ) => {
    const midY = (baseY + tipY) * 0.52;
    const trace = (scaleW: number, yInset: number) => {
      const hw = halfW * scaleW;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - yInset);
      ctx.bezierCurveTo(
        cx - hw * 1.15,
        baseY - (baseY - midY) * 0.45,
        cx - hw * 0.95 + sway,
        midY,
        cx + sway * 0.55,
        tipY + yInset
      );
      ctx.bezierCurveTo(
        cx + hw * 0.45 + sway * 0.35,
        midY - 24,
        cx + hw * 1.18,
        baseY - (baseY - midY) * 0.35,
        cx,
        baseY - yInset
      );
      ctx.closePath();
    };

    // Bold charred sumi-e ink contour
    trace(1.12, -4);
    ctx.fillStyle = '#0d0404';
    ctx.fill();

    // Rich scarlet -> blazing orange -> radiant gold gradient body
    trace(0.96, 4);
    const g = ctx.createLinearGradient(0, baseY, 0, tipY);
    g.addColorStop(0.0, '#991b1b');
    g.addColorStop(0.28, '#dc2626');
    g.addColorStop(0.62, '#f97316');
    g.addColorStop(0.88, '#facc15');
    g.addColorStop(1.0, '#fef08a');
    ctx.fillStyle = g;
    ctx.fill();

    // Incandescent solar-yellow -> white inner lick
    trace(0.52, 26);
    const innerG = ctx.createLinearGradient(0, baseY - 24, 0, tipY + 46);
    innerG.addColorStop(0.0, '#facc15');
    innerG.addColorStop(0.55, '#fef08a');
    innerG.addColorStop(1.0, '#fffbeb');
    ctx.fillStyle = innerG;
    ctx.fill();
  };

  drawFlameScroll(100, 480, 62, 62, -26);
  drawFlameScroll(156, 462, 86, 54, 28);
  drawFlameScroll(128, 492, 24, 68, 12);

  // 3. Hot outlined embers detaching upward from the flame crest
  const embers: Array<[number, number, number, string]> = [
    [68, 152, 9, '#facc15'],
    [188, 124, 10, '#fb923c'],
    [118, 56, 8, '#fffbeb'],
    [168, 236, 8, '#fde047'],
    [76, 304, 9, '#f97316'],
  ];
  embers.forEach(([ex, ey, r, col]) => {
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.65, r * 1.45, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#0d0404';
    ctx.stroke();
  });

  // Soft vertical edge fade
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  maskGrad.addColorStop(0.1, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(0.9, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRichFlamePlumeTex = tex;
  return tex;
}

function getRichWaterPlumeTexture(): THREE.CanvasTexture {
  if (cachedRichWaterPlumeTex) return cachedRichWaterPlumeTex;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // 1. Soft translucent ocean-cyan mist body
  const mistGrad = ctx.createRadialGradient(128, 256, 12, 128, 256, 124);
  mistGrad.addColorStop(0.0, 'rgba(224, 242, 254, 0.66)');
  mistGrad.addColorStop(0.35, 'rgba(34, 211, 238, 0.48)');
  mistGrad.addColorStop(0.68, 'rgba(2, 132, 199, 0.36)');
  mistGrad.addColorStop(0.9, 'rgba(8, 47, 73, 0.22)');
  mistGrad.addColorStop(1.0, 'rgba(8, 47, 73, 0.0)');
  ctx.save();
  ctx.scale(1.0, 1.95);
  ctx.fillStyle = mistGrad;
  ctx.beginPath();
  ctx.arc(128, 130, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Flowing Hokusai S-wave current ribbon with crisp sumi-e ink borders & multi-tone blue/cyan stripes
  const drawWaveStream = (offsetX: number, amp: number, widthPx: number, color: string) => {
    ctx.beginPath();
    for (let s = 0; s <= 26; s++) {
      const f = s / 26;
      const y = 486 - f * 456;
      const x = 128 + offsetX + Math.sin(f * Math.PI * 2.4 + offsetX * 0.04) * amp;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  drawWaveStream(0, 38, 56, '#050a14');
  drawWaveStream(0, 38, 44, '#0369a1');
  drawWaveStream(-10, 36, 24, '#0ea5e9');
  drawWaveStream(12, 34, 20, '#22d3ee');
  drawWaveStream(4, 35, 9, '#ffffff');
  // Internal calligraphy ink divider lines
  drawWaveStream(-8, 36, 4.2, '#050a14');
  drawWaveStream(14, 34, 3.8, '#050a14');

  // 3. Curling Hokusai white seafoam crests with crisp black outlines along the stream
  const drawFoamCurl = (fx: number, fy: number, r: number) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.arc(r * 0.85, -r * 0.35, r * 0.65, 0, Math.PI * 2);
    ctx.arc(-r * 0.78, r * 0.3, r * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4.4;
    ctx.strokeStyle = '#050a14';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2, -1, r * 0.45, Math.PI * 0.2, Math.PI * 1.45);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#050a14';
    ctx.stroke();
    ctx.restore();
  };

  drawFoamCurl(152, 128, 22);
  drawFoamCurl(98, 248, 25);
  drawFoamCurl(158, 364, 20);
  drawFoamCurl(114, 72, 15);

  // 4. Outlined flying sea-spray droplets
  const drops: Array<[number, number, number]> = [
    [66, 168, 9],
    [194, 214, 8],
    [72, 342, 8.5],
    [186, 88, 7.5],
    [136, 428, 9],
  ];
  drops.forEach(([dx, dy, r]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#050a14';
    ctx.stroke();
  });

  // Soft vertical edge fade
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, h);
  maskGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  maskGrad.addColorStop(0.1, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(0.9, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRichWaterPlumeTex = tex;
  return tex;
}

const AURA_NOISE_GLSL = /* glsl */ `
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

  float fbm2(vec2 p) {
    float v = vNoise(p) * 0.62;
    v += vNoise(p * 2.18 + vec2(11.3, -5.7)) * 0.38;
    return v;
  }
`;

function createFlameVortexOuterMaterial(): THREE.ShaderMaterial {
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
        // Follow Kagutsuchi Flame Odachi sori curvature
        pos.x += t * t * 0.044;

        // Living billowing fire-tongue heat undulation climbing the blade
        float billowA = sin(uv.x * 12.56637 + t * 11.0 - uTime * 8.2);
        float billowB = cos(uv.x * 25.1327 - t * 16.0 - uTime * 12.4);
        float flare = (billowA * 0.015 + billowB * 0.010) * env * (0.75 + uIntensity * 0.45);
        pos += normal * flare;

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

      ${AURA_NOISE_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.82, y);
        if (endFade <= 0.004) discard;

        // Rising swirling flame tongues with organic heat convection warp
        float swirlX = vUv.x * 4.0 + y * 2.2 - uTime * 1.15;
        vec2 uvA = vec2(swirlX, y * 4.2 - uTime * 2.85);
        vec2 uvB = vec2(vUv.x * 6.0 - y * 2.6 + uTime * 1.35, y * 6.0 - uTime * 4.1);

        float nA = fbm2(uvA * 1.55);
        float nB = fbm2(uvB * 1.75 + vec2(nA * 0.7, -nA * 0.5));
        float flameField = clamp(nA * 0.55 + nB * 0.65 - y * 0.16, 0.0, 1.2);

        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.35);

        // Pulsing Demon Slayer Taishō Fire Palette: charred ink -> deep scarlet -> roaring orange -> radiant yellow -> white-gold
        vec3 charredInk = vec3(0.07, 0.02, 0.02);
        vec3 deepCrimson = vec3(0.76, 0.10, 0.08);
        vec3 blazingOrange = vec3(0.99, 0.45, 0.08);
        vec3 solarYellow = vec3(1.0, 0.85, 0.16);
        vec3 whiteGold = vec3(1.0, 0.98, 0.88);

        float heat = clamp(flameField + fresnel * 0.34, 0.0, 1.3);
        vec3 col = mix(charredInk, deepCrimson, smoothstep(0.14, 0.36, heat));
        col = mix(col, blazingOrange, smoothstep(0.34, 0.62, heat));
        col = mix(col, solarYellow, smoothstep(0.58, 0.84, heat));
        col = mix(col, whiteGold, smoothstep(0.84, 1.08, heat));

        // Rhythmic living heat pulsation
        float heatPulse = 0.88 + 0.14 * sin(uTime * 14.0 - y * 9.0);
        float alpha = smoothstep(0.22, 0.72, heat) * (0.64 + fresnel * 0.32) * endFade * heatPulse * clamp(uIntensity, 0.88, 1.5);
        alpha = clamp(alpha, 0.0, 0.90);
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

function createFlameCorePlasmaMaterial(): THREE.ShaderMaterial {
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
        pos.x += t * t * 0.042;
        float wave = sin(uv.x * 18.8495 - t * 18.0 - uTime * 13.0);
        pos += normal * wave * 0.009 * env * (0.7 + uIntensity * 0.35);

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

      ${AURA_NOISE_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.84, y);
        if (endFade <= 0.004) discard;

        vec2 uv1 = vec2(vUv.x * 3.0 - y * 2.8 + uTime * 1.9, y * 4.8 - uTime * 4.5);
        vec2 uv2 = vec2(vUv.x * 5.0 + y * 3.4 - uTime * 2.4, y * 6.5 - uTime * 5.8);
        float f1 = fbm2(uv1 * 1.8);
        float f2 = fbm2(uv2 * 2.0 + vec2(f1 * 0.65, 0.0));
        float lick = pow(clamp(f1 * 0.55 + f2 * 0.65, 0.0, 1.0), 1.45);

        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float rim = 0.45 + 0.55 * pow(1.0 - clamp(ndv, 0.0, 1.0), 1.15);

        float baseHeat = mix(1.25, 0.84, y);
        float energy = clamp(lick * rim * baseHeat * 1.25, 0.0, 1.4);

        vec3 orangeCore = vec3(1.0, 0.42, 0.06);
        vec3 goldCore = vec3(1.0, 0.86, 0.18);
        vec3 whiteCore = vec3(1.0, 0.99, 0.90);

        vec3 col = mix(orangeCore, goldCore, smoothstep(0.24, 0.68, energy));
        col = mix(col, whiteCore, smoothstep(0.68, 1.10, energy));

        float pulse = 0.86 + 0.16 * sin(uTime * 18.0 - y * 12.0);
        float alpha = clamp(energy * 0.72 * endFade * pulse * clamp(uIntensity, 0.9, 1.6), 0.0, 0.92);
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col * 1.1, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createFlameCollarMaterial(): THREE.ShaderMaterial {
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

      ${AURA_NOISE_GLSL}

      void main() {
        float edgeY = sin(vUv.y * 3.14159265);
        vec2 suv = vec2(vUv.x * 5.0 - uTime * 2.8, vUv.y * 2.4 - uTime * 3.2);
        float tongue = fbm2(suv * 2.1);
        float glow = clamp(smoothstep(0.26, 0.86, tongue) * edgeY * 1.15, 0.0, 1.0);
        if (glow < 0.08) discard;

        vec3 col = mix(vec3(0.95, 0.22, 0.08), vec3(1.0, 0.68, 0.12), smoothstep(0.2, 0.65, glow));
        col = mix(col, vec3(1.0, 0.96, 0.78), smoothstep(0.68, 0.95, glow));
        gl_FragColor = vec4(col, clamp(glow * 0.84 * uIntensity, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createWaterVortexOuterMaterial(): THREE.ShaderMaterial {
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
        pos.x += t * t * 0.032;

        // Smooth hydrodynamic ocean-wave swell spiraling up the blade
        float swellA = sin(uv.x * 12.56637 + t * 12.0 - uTime * 7.2);
        float swellB = cos(uv.x * 18.8495 - t * 15.0 - uTime * 9.6);
        float push = (swellA * 0.013 + swellB * 0.009) * env * (0.75 + uIntensity * 0.42);
        pos += normal * push;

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

      ${AURA_NOISE_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.84, y);
        if (endFade <= 0.004) discard;

        // Helical ocean currents with counter-swirling Hokusai foam veins
        vec2 uvA = vec2(vUv.x * 4.0 + y * 2.8 - uTime * 1.45, y * 4.4 - uTime * 2.45);
        vec2 uvB = vec2(vUv.x * 6.0 - y * 3.1 + uTime * 1.65, y * 5.8 - uTime * 3.3);

        float current = fbm2(uvA * 1.45) * 0.6 + fbm2(uvB * 1.35) * 0.4;
        float foamCrest = pow(clamp(1.0 - abs(vNoise(uvA * 2.1 + vec2(current * 0.6, 0.0)) * 2.0 - 1.0), 0.0, 1.0), 2.8);
        float fineSpray = pow(clamp(1.0 - abs(vNoise(uvB * 2.4) * 2.0 - 1.0), 0.0, 1.0), 3.6);

        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.38);

        // Authentic Hokusai / Demon Slayer Water Palette: deep Prussian navy -> vibrant ocean blue -> aqua-cyan -> foamy white
        vec3 inkNavy = vec3(0.03, 0.09, 0.22);
        vec3 deepOcean = vec3(0.02, 0.34, 0.64);
        vec3 brightCyan = vec3(0.08, 0.78, 0.96);
        vec3 foamWhite = vec3(0.95, 0.99, 1.0);

        float flowBand = clamp(current + fresnel * 0.32, 0.0, 1.2);
        float foam = clamp(foamCrest * 1.05 + fineSpray * 0.85, 0.0, 1.0);

        vec3 col = mix(inkNavy, deepOcean, smoothstep(0.18, 0.52, flowBand));
        col = mix(col, brightCyan, smoothstep(0.45, 0.78, flowBand + foamCrest * 0.35));
        col = mix(col, foamWhite, smoothstep(0.52, 0.84, foam));

        float alpha = (smoothstep(0.20, 0.70, flowBand) * 0.56 + foam * 0.58 + fresnel * 0.24) * endFade * clamp(uIntensity, 0.88, 1.5);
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

function createWaterCoreCausticMaterial(): THREE.ShaderMaterial {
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
        float wave = cos(uv.x * 18.8495 + t * 16.0 - uTime * 11.0);
        pos += normal * wave * 0.008 * env * (0.7 + uIntensity * 0.35);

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

      ${AURA_NOISE_GLSL}

      void main() {
        float y = vUv.y;
        float endFade = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.85, y);
        if (endFade <= 0.004) discard;

        vec2 uv1 = vec2(vUv.x * 3.0 - y * 3.2 + uTime * 2.1, y * 4.8 - uTime * 3.9);
        vec2 uv2 = vec2(vUv.x * 5.0 + y * 3.8 - uTime * 2.5, y * 6.4 - uTime * 4.9);

        float c1 = pow(clamp(1.0 - abs(vNoise(uv1 * 2.0) * 2.0 - 1.0), 0.0, 1.0), 2.5);
        float c2 = pow(clamp(1.0 - abs(vNoise(uv2 * 2.2) * 2.0 - 1.0), 0.0, 1.0), 3.2);

        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float rim = 0.42 + 0.58 * pow(1.0 - clamp(ndv, 0.0, 1.0), 1.15);

        float energy = clamp((c1 * 0.85 + c2 * 1.15 + 0.14) * rim, 0.0, 1.35);

        vec3 oceanCyan = vec3(0.06, 0.65, 0.96);
        vec3 brightAqua = vec3(0.32, 0.88, 1.0);
        vec3 whiteFoam = vec3(0.95, 0.99, 1.0);

        vec3 col = mix(oceanCyan, brightAqua, smoothstep(0.22, 0.66, energy));
        col = mix(col, whiteFoam, smoothstep(0.68, 1.08, energy));

        float alpha = clamp(energy * 0.66 * endFade * clamp(uIntensity, 0.9, 1.55), 0.0, 0.88);
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createWaterCollarMaterial(): THREE.ShaderMaterial {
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

      ${AURA_NOISE_GLSL}

      void main() {
        float edgeY = sin(vUv.y * 3.14159265);
        vec2 suv = vec2(vUv.x * 6.0 + uTime * 3.0, vUv.y * 2.2 - uTime * 2.6);
        float ripple = pow(clamp(1.0 - abs(vNoise(suv * 2.0) * 2.0 - 1.0), 0.0, 1.0), 2.2);
        float glow = clamp((ripple * 1.08 + 0.14) * edgeY, 0.0, 1.0);
        if (glow < 0.08) discard;

        vec3 col = mix(vec3(0.04, 0.56, 0.94), vec3(0.26, 0.86, 1.0), smoothstep(0.25, 0.68, glow));
        col = mix(col, vec3(0.96, 0.99, 1.0), smoothstep(0.7, 0.95, glow));
        gl_FragColor = vec4(col, clamp(glow * 0.8 * uIntensity, 0.0, 0.9));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function buildFlowingHelixCurve(
  turns: number,
  rStart: number,
  rEnd: number,
  phaseOffset: number,
  waveAmp: number,
  yMin: number,
  yMax: number,
  soriBend: number
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const count = 32;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = phaseOffset + t * Math.PI * 2 * turns;
    const env = 0.3 + Math.sin(t * Math.PI) * 0.7;
    const wave = Math.sin(t * Math.PI * 6.0 + phaseOffset) * waveAmp * env;
    const rad = THREE.MathUtils.lerp(rStart, rEnd, t) + wave;
    const y = THREE.MathUtils.lerp(yMin, yMax, t);
    const soriX = t * t * soriBend;
    pts.push(new THREE.Vector3(Math.cos(angle) * rad + soriX, y, Math.sin(angle) * rad));
  }
  return new THREE.CatmullRomCurve3(pts);
}

interface ElementalBladeAuraRuntime {
  outerVortexMat: THREE.ShaderMaterial;
  innerCoreMat: THREE.ShaderMaterial;
  collarMat: THREE.ShaderMaterial;
  innerRibbonsGroup: THREE.Group;
  outerRibbonsGroup: THREE.Group;
  collarGroup: THREE.Group;
  plumeGroup: THREE.Group;
  plumeMeshes: THREE.Mesh[];
  particleInstMesh: THREE.InstancedMesh;
}

export function createFlameBladeAuraGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'katana_flame_vortex_aura';
  group.position.set(0.028, 0.72, 0);

  // 1. Counter-Rotating Roaring Flame Vortex Sheaths (Dense Taishō Flame Mantle + Solar Plasma Core)
  const outerVortexMat = createFlameVortexOuterMaterial();
  const outerVortexGeo = new THREE.CylinderGeometry(0.058, 0.138, 1.34, 26, 26, true);
  const outerVortexMesh = new THREE.Mesh(outerVortexGeo, outerVortexMat);
  outerVortexMesh.position.y = 0.03;
  outerVortexMesh.renderOrder = 4;
  group.add(outerVortexMesh);

  const innerCoreMat = createFlameCorePlasmaMaterial();
  const innerCoreGeo = new THREE.CylinderGeometry(0.036, 0.088, 1.28, 24, 24, true);
  const innerCoreMesh = new THREE.Mesh(innerCoreGeo, innerCoreMat);
  innerCoreMesh.position.y = 0.025;
  innerCoreMesh.renderOrder = 5;
  group.add(innerCoreMesh);

  // 2. 4 Thick Sculpted Swirling Flame Ribbons (Charred Sumi-e Ink + Scarlet/Orange/Solar-Yellow Cores)
  const charredInkMat = new THREE.MeshBasicMaterial({
    color: 0x100404,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const orangeRibbonMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const yellowCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const crimsonRibbonMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });

  const innerRibbonsGroup = new THREE.Group();
  [0.15, Math.PI + 0.15].forEach((ph) => {
    const curve = buildFlowingHelixCurve(2.25, 0.104, 0.058, ph, 0.015, -0.58, 0.66, 0.042);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.017, 6, false), charredInkMat);
    const fireTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0115, 6, false), orangeRibbonMat);
    const goldFilament = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0052, 5, false), yellowCoreMat);
    inkTube.renderOrder = 4;
    fireTube.renderOrder = 5;
    goldFilament.renderOrder = 6;
    innerRibbonsGroup.add(inkTube, fireTube, goldFilament);
  });
  group.add(innerRibbonsGroup);

  const outerRibbonsGroup = new THREE.Group();
  [Math.PI * 0.55, Math.PI * 1.55].forEach((ph) => {
    const curve = buildFlowingHelixCurve(1.75, 0.144, 0.088, ph, 0.02, -0.6, 0.64, 0.044);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.016, 6, false), charredInkMat);
    const crimsonTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.0108, 6, false), crimsonRibbonMat);
    inkTube.renderOrder = 4;
    crimsonTube.renderOrder = 5;
    outerRibbonsGroup.add(inkTube, crimsonTube);
  });
  group.add(outerRibbonsGroup);

  // 3. Roaring Heat-Vortex Collar Rings feeding upward from the Flame Guard
  const collarMat = createFlameCollarMaterial();
  const collarGroup = new THREE.Group();
  const collarSpecs = [
    { y: -0.54, rTop: 0.152, rBot: 0.076, h: 0.16, tiltX: 0.12, tiltZ: -0.08 },
    { y: -0.16, rTop: 0.134, rBot: 0.098, h: 0.14, tiltX: -0.12, tiltZ: 0.1 },
    { y: 0.24, rTop: 0.1, rBot: 0.074, h: 0.12, tiltX: 0.1, tiltZ: 0.1 },
  ];
  collarSpecs.forEach((cs) => {
    const collarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(cs.rTop, cs.rBot, cs.h, 20, 1, true),
      collarMat
    );
    collarMesh.position.set(0.008, cs.y, 0);
    collarMesh.rotation.set(cs.tiltX, 0, cs.tiltZ);
    collarMesh.renderOrder = 5;
    collarGroup.add(collarMesh);
  });
  group.add(collarGroup);

  // 4. 12 Dense Orbiting Taishō Flame Scroll Plumes
  const plumeGroup = new THREE.Group();
  const plumeMat = new THREE.MeshBasicMaterial({
    map: getRichFlamePlumeTexture(),
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    alphaTest: 0.04,
    toneMapped: false,
  });
  const plumeGeo = new THREE.PlaneGeometry(0.17, 0.39);
  const plumeMeshes: THREE.Mesh[] = [];
  for (let wi = 0; wi < 12; wi++) {
    const ang = (wi / 12) * Math.PI * 2 + (wi % 2) * 0.28;
    const frac = wi / 11;
    const rad = THREE.MathUtils.lerp(0.128, 0.084, frac) + (wi % 3) * 0.018;
    const baseY = -0.52 + frac * 1.14;
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    plume.rotation.y = -ang + Math.PI * 0.5;
    plume.rotation.x = 0.12;
    plume.rotation.z = (wi % 2 === 0 ? 1 : -1) * 0.18;
    plume.renderOrder = 6;
    plume.userData.baseY = baseY;
    plume.userData.baseRad = rad;
    plume.userData.baseAng = ang;
    plume.userData.phase = wi * 1.29;
    plumeGroup.add(plume);
    plumeMeshes.push(plume);
  }
  group.add(plumeGroup);

  // 5. 18 Rising Swirling Incandescent Embers (InstancedMesh)
  const emberGeo = new THREE.OctahedronGeometry(0.017, 0);
  emberGeo.scale(0.62, 2.1, 0.62);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const particleInstMesh = new THREE.InstancedMesh(emberGeo, emberMat, FLAME_EMBER_COUNT);
  particleInstMesh.frustumCulled = false;
  particleInstMesh.renderOrder = 7;
  particleInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleInstMesh.setColorAt(0, _pColor.setHex(0xfacc15));
  if (particleInstMesh.instanceColor) {
    particleInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  group.add(particleInstMesh);

  const runtime: ElementalBladeAuraRuntime = {
    outerVortexMat,
    innerCoreMat,
    collarMat,
    innerRibbonsGroup,
    outerRibbonsGroup,
    collarGroup,
    plumeGroup,
    plumeMeshes,
    particleInstMesh,
  };
  group.userData.flameAuraRuntime = runtime;

  return group;
}

export function updateFlameBladeAuraGroup(
  auraGroup: THREE.Group | undefined,
  elapsed: number,
  intensityBoost = 1.0
): void {
  if (!auraGroup?.visible) return;
  const rt = auraGroup.userData.flameAuraRuntime as ElementalBladeAuraRuntime | undefined;
  if (!rt) return;

  const boost = THREE.MathUtils.clamp(intensityBoost, 0.9, 1.85);
  const boostScale = 0.86 + boost * 0.2;

  rt.outerVortexMat.uniforms.uTime.value = elapsed * (0.94 + boost * 0.24);
  rt.outerVortexMat.uniforms.uIntensity.value = boost;
  rt.innerCoreMat.uniforms.uTime.value = elapsed * (0.96 + boost * 0.28);
  rt.innerCoreMat.uniforms.uIntensity.value = boost;
  rt.collarMat.uniforms.uTime.value = elapsed * (1.0 + boost * 0.28);
  rt.collarMat.uniforms.uIntensity.value = boost;

  rt.innerRibbonsGroup.rotation.y = elapsed * (4.4 + boost * 1.4);
  const innerPulse = 0.97 + Math.sin(elapsed * 11.5) * 0.065 * boost;
  rt.innerRibbonsGroup.scale.set(innerPulse, 1.0, innerPulse);

  rt.outerRibbonsGroup.rotation.y = -elapsed * (3.1 + boost * 1.1);
  const outerPulse = 0.98 + Math.cos(elapsed * 9.2 + 0.7) * 0.075 * boost;
  rt.outerRibbonsGroup.scale.set(outerPulse, 1.0, outerPulse);

  const collarChildren = rt.collarGroup.children;
  for (let c = 0; c < collarChildren.length; c++) {
    const collar = collarChildren[c];
    collar.rotation.y = elapsed * (c % 2 === 0 ? 5.6 : -4.4) * (0.85 + boost * 0.2);
    const cs = (0.94 + Math.sin(elapsed * 13.0 + c * 2.1) * 0.09) * boostScale;
    collar.scale.set(cs, 0.96 + Math.cos(elapsed * 11.0 + c) * 0.12, cs);
  }

  rt.plumeGroup.rotation.y = elapsed * (3.4 + boost * 1.2);
  const plumes = rt.plumeMeshes;
  for (let i = 0; i < plumes.length; i++) {
    const ch = plumes[i];
    const baseY = Number(ch.userData.baseY);
    const baseRad = Number(ch.userData.baseRad);
    const baseAng = Number(ch.userData.baseAng);
    const phase = Number(ch.userData.phase);
    const wave = Math.sin(elapsed * 9.5 + phase);
    const rCur = baseRad * boostScale + wave * 0.02;
    ch.position.set(
      Math.cos(baseAng) * rCur,
      baseY + Math.cos(elapsed * 7.8 + phase * 0.8) * 0.052,
      Math.sin(baseAng) * rCur
    );
    const sx = (0.92 + Math.sin(elapsed * 13.5 + phase) * 0.18) * boostScale;
    const sy = 0.94 + Math.cos(elapsed * 10.5 + phase) * 0.2;
    ch.scale.set(sx, sy, 1);
  }

  // Rising swirling embers climbing continuously around the flame blade
  for (let i = 0; i < FLAME_EMBER_COUNT; i++) {
    const speed = 0.78 + (i % 4) * 0.22 + boost * 0.26;
    const cycle = (elapsed * speed + i * 0.193) % 1.0;
    const env = Math.sin(cycle * Math.PI);
    const y = -0.58 + cycle * 1.34;
    const ang = cycle * Math.PI * 4.4 + i * 1.45 + elapsed * 2.4;
    const rad =
      (THREE.MathUtils.lerp(0.155, 0.092, cycle) + Math.sin(elapsed * 11.0 + i * 2.3) * 0.028) *
      boostScale;
    const soriX = cycle * cycle * 0.044;

    _pPos.set(Math.cos(ang) * rad + soriX, y, Math.sin(ang) * rad);
    _pDir.set(-Math.sin(ang) * 0.55, 1.0, Math.cos(ang) * 0.55).normalize();
    _pQuat.setFromUnitVectors(_yAxis, _pDir);

    const sAmp = env * (0.76 + Math.abs(Math.sin(elapsed * 14.0 + i * 3.1)) * 0.48) * boostScale;
    _pScale.set(sAmp, sAmp * (1.05 + boost * 0.3), sAmp);
    _pMat4.compose(_pPos, _pQuat, _pScale);
    rt.particleInstMesh.setMatrixAt(i, _pMat4);

    const emberHex =
      i % 4 === 0 ? 0xfffbeb : i % 4 === 1 ? 0xfacc15 : i % 4 === 2 ? 0xf97316 : 0xef4444;
    _pColor.setHex(emberHex);
    rt.particleInstMesh.setColorAt(i, _pColor);
  }
  rt.particleInstMesh.instanceMatrix.needsUpdate = true;
  if (rt.particleInstMesh.instanceColor) {
    rt.particleInstMesh.instanceColor.needsUpdate = true;
  }
}

export function createWaterBladeAuraGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'katana_water_vortex_aura';
  group.position.set(0.024, 0.70, 0);

  // 1. Counter-Rotating Fluid Whirlpool Sheaths (Deep Ocean Wave Mantle + Luminous Aqua Caustic Core)
  const outerVortexMat = createWaterVortexOuterMaterial();
  const outerVortexGeo = new THREE.CylinderGeometry(0.054, 0.130, 1.32, 26, 26, true);
  const outerVortexMesh = new THREE.Mesh(outerVortexGeo, outerVortexMat);
  outerVortexMesh.position.y = 0.03;
  outerVortexMesh.renderOrder = 4;
  group.add(outerVortexMesh);

  const innerCoreMat = createWaterCoreCausticMaterial();
  const innerCoreGeo = new THREE.CylinderGeometry(0.034, 0.082, 1.26, 24, 24, true);
  const innerCoreMesh = new THREE.Mesh(innerCoreGeo, innerCoreMat);
  innerCoreMesh.position.y = 0.025;
  innerCoreMesh.renderOrder = 5;
  group.add(innerCoreMesh);

  // 2. 4 Thick Sculpted Hokusai Swirling Water & Seafoam Ribbons
  const sumiInkMat = new THREE.MeshBasicMaterial({
    color: 0x040914,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    toneMapped: false,
  });
  const oceanRibbonMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    toneMapped: false,
  });
  const foamCrestMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const deepBlueRibbonMat = new THREE.MeshBasicMaterial({
    color: 0x0369a1,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    toneMapped: false,
  });

  const innerRibbonsGroup = new THREE.Group();
  [0.4, Math.PI + 0.4].forEach((ph) => {
    const curve = buildFlowingHelixCurve(2.35, 0.098, 0.056, ph, 0.012, -0.58, 0.65, 0.03);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0165, 6, false), sumiInkMat);
    const waterTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.0112, 6, false), oceanRibbonMat);
    const foamFilament = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.005, 5, false), foamCrestMat);
    inkTube.renderOrder = 4;
    waterTube.renderOrder = 5;
    foamFilament.renderOrder = 6;
    innerRibbonsGroup.add(inkTube, waterTube, foamFilament);
  });
  group.add(innerRibbonsGroup);

  const outerRibbonsGroup = new THREE.Group();
  [Math.PI * 0.9, Math.PI * 1.9].forEach((ph) => {
    const curve = buildFlowingHelixCurve(1.85, 0.138, 0.084, ph, 0.016, -0.6, 0.63, 0.032);
    const inkTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.0155, 6, false), sumiInkMat);
    const deepTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 34, 0.0104, 6, false), deepBlueRibbonMat);
    inkTube.renderOrder = 4;
    deepTube.renderOrder = 5;
    outerRibbonsGroup.add(inkTube, deepTube);
  });
  group.add(outerRibbonsGroup);

  // 3. Swirling Whirlpool Collar Rings around the Blade
  const collarMat = createWaterCollarMaterial();
  const collarGroup = new THREE.Group();
  const collarSpecs = [
    { y: -0.54, rTop: 0.146, rBot: 0.072, h: 0.15, tiltX: -0.1, tiltZ: 0.09 },
    { y: -0.17, rTop: 0.128, rBot: 0.094, h: 0.13, tiltX: 0.12, tiltZ: -0.1 },
    { y: 0.22, rTop: 0.096, rBot: 0.072, h: 0.11, tiltX: -0.09, tiltZ: -0.1 },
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

  // 4. 12 Dense Orbiting Hokusai Seafoam-Wave Plumes
  const plumeGroup = new THREE.Group();
  const plumeMat = new THREE.MeshBasicMaterial({
    map: getRichWaterPlumeTexture(),
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
    alphaTest: 0.04,
    toneMapped: false,
  });
  const plumeGeo = new THREE.PlaneGeometry(0.16, 0.37);
  const plumeMeshes: THREE.Mesh[] = [];
  for (let wi = 0; wi < 12; wi++) {
    const ang = (wi / 12) * Math.PI * 2 + (wi % 2) * 0.24;
    const frac = wi / 11;
    const rad = THREE.MathUtils.lerp(0.124, 0.082, frac) + (wi % 3) * 0.017;
    const baseY = -0.52 + frac * 1.12;
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    plume.rotation.y = -ang + Math.PI * 0.5;
    plume.rotation.z = (wi % 2 === 0 ? 1 : -1) * 0.16;
    plume.renderOrder = 6;
    plume.userData.baseY = baseY;
    plume.userData.baseRad = rad;
    plume.userData.baseAng = ang;
    plume.userData.phase = wi * 1.17;
    plumeGroup.add(plume);
    plumeMeshes.push(plume);
  }
  group.add(plumeGroup);

  // 5. 18 Spiraling Droplets & Frothy Seafoam Beads (InstancedMesh)
  const dropGeo = new THREE.OctahedronGeometry(0.016, 1);
  dropGeo.scale(0.82, 1.55, 0.82);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
  });
  const particleInstMesh = new THREE.InstancedMesh(dropGeo, dropMat, WATER_DROP_COUNT);
  particleInstMesh.frustumCulled = false;
  particleInstMesh.renderOrder = 7;
  particleInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleInstMesh.setColorAt(0, _pColor.setHex(0xe0f2fe));
  if (particleInstMesh.instanceColor) {
    particleInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  group.add(particleInstMesh);

  const runtime: ElementalBladeAuraRuntime = {
    outerVortexMat,
    innerCoreMat,
    collarMat,
    innerRibbonsGroup,
    outerRibbonsGroup,
    collarGroup,
    plumeGroup,
    plumeMeshes,
    particleInstMesh,
  };
  group.userData.waterAuraRuntime = runtime;

  return group;
}

export function updateWaterBladeAuraGroup(
  auraGroup: THREE.Group | undefined,
  elapsed: number,
  intensityBoost = 1.0
): void {
  if (!auraGroup?.visible) return;
  const rt = auraGroup.userData.waterAuraRuntime as ElementalBladeAuraRuntime | undefined;
  if (!rt) return;

  const boost = THREE.MathUtils.clamp(intensityBoost, 0.9, 1.85);
  const boostScale = 0.86 + boost * 0.2;

  rt.outerVortexMat.uniforms.uTime.value = elapsed * (0.94 + boost * 0.22);
  rt.outerVortexMat.uniforms.uIntensity.value = boost;
  rt.innerCoreMat.uniforms.uTime.value = elapsed * (0.96 + boost * 0.26);
  rt.innerCoreMat.uniforms.uIntensity.value = boost;
  rt.collarMat.uniforms.uTime.value = elapsed * (1.0 + boost * 0.26);
  rt.collarMat.uniforms.uIntensity.value = boost;

  // Fluid counter-rotating ocean whirlpool currents
  rt.innerRibbonsGroup.rotation.y = -elapsed * (4.1 + boost * 1.35);
  const innerPulse = 0.97 + Math.sin(elapsed * 7.8) * 0.055 * boost;
  rt.innerRibbonsGroup.scale.set(innerPulse, 1.0, innerPulse);

  rt.outerRibbonsGroup.rotation.y = elapsed * (2.8 + boost * 1.0);
  const outerPulse = 0.98 + Math.cos(elapsed * 6.4 + 0.6) * 0.065 * boost;
  rt.outerRibbonsGroup.scale.set(outerPulse, 1.0, outerPulse);

  const collarChildren = rt.collarGroup.children;
  for (let c = 0; c < collarChildren.length; c++) {
    const collar = collarChildren[c];
    collar.rotation.y = elapsed * (c % 2 === 0 ? -5.0 : 4.2) * (0.85 + boost * 0.2);
    const cs = (0.95 + Math.sin(elapsed * 8.6 + c * 1.9) * 0.08) * boostScale;
    collar.scale.set(cs, 0.96 + Math.cos(elapsed * 7.4 + c) * 0.1, cs);
  }

  rt.plumeGroup.rotation.y = -elapsed * (3.1 + boost * 1.1);
  const plumes = rt.plumeMeshes;
  for (let i = 0; i < plumes.length; i++) {
    const ch = plumes[i];
    const baseY = Number(ch.userData.baseY);
    const baseRad = Number(ch.userData.baseRad);
    const baseAng = Number(ch.userData.baseAng);
    const phase = Number(ch.userData.phase);
    const wave = Math.sin(elapsed * 6.8 + phase);
    const rCur = baseRad * boostScale + wave * 0.018;
    ch.position.set(
      Math.cos(baseAng) * rCur,
      baseY + Math.cos(elapsed * 5.6 + phase * 0.8) * 0.048,
      Math.sin(baseAng) * rCur
    );
    const sx = (0.93 + Math.sin(elapsed * 8.5 + phase) * 0.15) * boostScale;
    const sy = 0.95 + Math.cos(elapsed * 7.2 + phase) * 0.16;
    ch.scale.set(sx, sy, 1);
  }

  // Spiraling droplets & white seafoam beads gliding up the water vortex
  for (let i = 0; i < WATER_DROP_COUNT; i++) {
    const speed = 0.72 + (i % 4) * 0.2 + boost * 0.24;
    const cycle = (elapsed * speed + i * 0.181) % 1.0;
    const env = Math.sin(cycle * Math.PI);
    const y = -0.58 + cycle * 1.3;
    const ang = -cycle * Math.PI * 4.6 + i * 1.52 - elapsed * 2.2;
    const rad =
      (THREE.MathUtils.lerp(0.148, 0.088, cycle) + Math.sin(elapsed * 8.4 + i * 2.1) * 0.022) *
      boostScale;
    const soriX = cycle * cycle * 0.03;

    _pPos.set(Math.cos(ang) * rad + soriX, y, Math.sin(ang) * rad);
    _pDir.set(Math.sin(ang) * 0.6, 1.0, -Math.cos(ang) * 0.6).normalize();
    _pQuat.setFromUnitVectors(_yAxis, _pDir);

    const sAmp = env * (0.76 + Math.abs(Math.sin(elapsed * 9.5 + i * 2.4)) * 0.42) * boostScale;
    _pScale.set(sAmp, sAmp * 1.15, sAmp);
    _pMat4.compose(_pPos, _pQuat, _pScale);
    rt.particleInstMesh.setMatrixAt(i, _pMat4);

    const dropHex =
      i % 4 === 0 ? 0xffffff : i % 4 === 1 ? 0xe0f2fe : i % 4 === 2 ? 0x22d3ee : 0x0284c7;
    _pColor.setHex(dropHex);
    rt.particleInstMesh.setColorAt(i, _pColor);
  }
  rt.particleInstMesh.instanceMatrix.needsUpdate = true;
  if (rt.particleInstMesh.instanceColor) {
    rt.particleInstMesh.instanceColor.needsUpdate = true;
  }
}

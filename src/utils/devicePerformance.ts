import { GraphicsPresetId } from '../types/game';

export interface DevicePerformanceProfile {
  recommendedPreset: Exclude<GraphicsPresetId, 'personalizado'>;
  tierLabel: string;
  summary: string;
  isWeakMobile: boolean;
}

/**
 * Classifies the user's phone / browser GPU & hardware capabilities to recommend
 * a smooth graphics/FPS preset without requiring manual guesswork.
 */
export function detectDevicePerformanceProfile(): DevicePerformanceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      recommendedPreset: 'medio',
      tierLabel: 'Equilibrado',
      summary: 'Perfil equilibrado padrão.',
      isWeakMobile: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isTouchMobile =
    /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) ||
    (('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
      Math.min(window.innerWidth, window.innerHeight) < 860);

  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const navWithMem = navigator as Navigator & { deviceMemory?: number };
  const ramGb = typeof navWithMem.deviceMemory === 'number' ? navWithMem.deviceMemory : isTouchMobile ? 4 : 8;

  let gpuName = '';
  let isSoftwareGl = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuName = String(gl.getParameter(param) || '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } else {
      isSoftwareGl = true;
    }
  } catch {
    // Keep safe defaults
  }

  const isVeryWeakGpu =
    isSoftwareGl ||
    /Mali-400|Mali-450|Mali-T6|Mali-T7|Mali-T8|Mali-G31|Mali-G51|Mali-G52|PowerVR|Adreno \(TM\) [345]\d\d|Adreno \(TM\) 610|Adreno \(TM\) 612|Adreno [345]\d\d|Adreno 610|Adreno 612/i.test(
      gpuName
    );

  const isMidMobileGpu =
    /Mali-G57|Mali-G68|Mali-G71|Mali-G72|Mali-G76|Adreno \(TM\) 61[689]|Adreno \(TM\) 620|Adreno \(TM\) 630|Adreno \(TM\) 64[02]|Adreno 61[689]|Apple A9|Apple A10|Apple A11/i.test(
      gpuName
    );

  if (isSoftwareGl || (isTouchMobile && (ramGb <= 3 || cores <= 4 || isVeryWeakGpu))) {
    return {
      recommendedPreset: 'ultra_baixo',
      tierLabel: 'Celular Fraco (Ultra Leve)',
      summary: '30 FPS estável, sem MSAA, resolução dinâmica, iluminação simples e menos NPCs.',
      isWeakMobile: true,
    };
  }

  if (isTouchMobile && (ramGb <= 4 || isMidMobileGpu)) {
    return {
      recommendedPreset: 'baixo',
      tierLabel: 'Mobile Econômico (Baixo)',
      summary: '30 FPS com resolução dinâmica, vegetação leve e sem efeitos pesados.',
      isWeakMobile: true,
    };
  }

  if (isTouchMobile || ramGb <= 4 || cores <= 4) {
    return {
      recommendedPreset: 'medio',
      tierLabel: 'Intermediário (Médio)',
      summary: '45 FPS equilibrado com gráficos médios e partículas reduzidas.',
      isWeakMobile: false,
    };
  }

  return {
    recommendedPreset: 'alto',
    tierLabel: 'Desempenho Alto',
    summary: '60 FPS com visual completo e distância longa.',
    isWeakMobile: false,
  };
}

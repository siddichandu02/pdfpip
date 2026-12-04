import type { WebGLRenderer } from 'three';

/** Whether WebGL is drawn on the processor (SwiftShader, llvmpipe and the like). */
export function isSoftware(renderer: WebGLRenderer) {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
      info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    return /swiftshader|llvmpipe|software|softpipe|basic render/i.test(name);
  } catch {
    return false;
  }
}

"use client";

import { Component, useSyncExternalStore, type ReactNode } from "react";

/**
 * Should this device get WebGL extras? No for reduced motion, no WebGL, software-only WebGL,
 * < 4 GB RAM, data-saver or `?lite=1` (`?3d=1` forces it on for testing). Cached per page load.
 */
let cached: boolean | undefined;
export function canUse3D() {
  if (cached === undefined) cached = detect();
  return cached;
}
function detect() {
  const params = new URLSearchParams(location.search);
  if (params.has("3d")) return true; // testing aid: force WebGL
  if (params.has("lite")) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
  if (nav.connection?.saveData) return false;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    // Software rendering (no GPU driver: SwiftShader, llvmpipe) is too slow for live 3D.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software/i.test(renderer);
  } catch {
    return false;
  }
}
const subscribe = () => () => {};
/** false on the server and first paint, then the real answer (no hydration mismatch). */
export function useCan3D() {
  return useSyncExternalStore(subscribe, canUse3D, () => false);
}

/** If WebGL fails at runtime (lost context, driver bug), render the fallback instead of crashing the page. */
export class WebGLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

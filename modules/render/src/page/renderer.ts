/** What draws WebGL here: the name of a graphics chip, or of a program. */
export function rendererName(): string {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  if (!gl || !names) {
    throw new Error('The browser does not say what draws its graphics')
  }
  const name = String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}

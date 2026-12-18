// Use a complete, local first frame even before the full photograph arrives.
(() => {
  'use strict';
  const layer = document.querySelector('.kitchen');
  const [preview, photo] = layer.querySelectorAll('img');
  const canvas = document.createElement('canvas');
  canvas.width = photo.width;
  canvas.height = photo.height;
  let draw, frame, ready = false, failed = false;

  // Both image elements stay available if GPU acceleration is disabled or lost.
  function fallback() {
    failed = true;
    cancelAnimationFrame(frame);
    draw = null;
    canvas.remove();
    photo.hidden = !ready;
  }
  canvas.addEventListener('webglcontextlost', fallback);

  function renderer() {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, powerPreference: 'low-power'
    });
    if (!gl) return null;
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\n' + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `
      out vec2 uv;
      void main() {
        vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
        uv = vec2(p.x, 1.0 - p.y);
        gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
      }`);
    attach(gl.FRAGMENT_SHADER, `
      precision highp float;
      in vec2 uv;
      uniform sampler2D smallImage, fullImage;
      uniform float progress;
      out vec4 color;
      void main() {
        color = mix(texture(smallImage, uv), texture(fullImage, uv),
                    smoothstep(0.0, 1.0, progress));
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const progress = gl.getUniformLocation(program, 'progress');
    function upload(image, unit, name) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
      if (gl.getError() !== gl.NO_ERROR) throw Error('Texture unavailable');
    }
    upload(preview, 0, 'smallImage');
    if (ready) upload(photo, 1, 'fullImage');
    return (amount, update = false) => {
      if (update) upload(photo, 1, 'fullImage');
      gl.uniform1f(progress, amount);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // No continuous animation loop. Only blend if the visitor saw the preview.
  function reveal() {
    try {
      const instant = document.documentElement.classList.contains('still') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
      draw(instant ? 1 : 0, true);
      if (instant) return;
      const start = performance.now();
      const blend = now => {
        const t = Math.min(1, (now - start) / 240);
        draw(t);
        if (t < 1) frame = requestAnimationFrame(blend);
      };
      frame = requestAnimationFrame(blend);
    } catch { fallback(); }
  }
  photo.decode().then(() => {
    ready = true;
    if (draw) reveal();
    else photo.hidden = false; // The image can finish before the section enters view.
  }).catch(fallback);

  async function init() {
    try {
      await preview.decode();
      if (failed) return;
      draw = renderer();
      if (!draw) return fallback();
      draw(ready ? 1 : 0);
      layer.append(canvas);
    } catch { fallback(); }
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      init();
    }, {rootMargin: '240px'});
    observer.observe(layer);
  } else init();
})();

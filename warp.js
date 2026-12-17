// Per-pixel face warp on a full-screen quad.
// The deformation is a smooth radial bulge: sampling coordinates are pulled
// toward a center, which magnifies whatever sits around that center. Because
// the mapping is evaluated per pixel it cannot tear or stair-step.

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main(){
  v_uv = a_pos;
  gl_Position = vec4(a_pos * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_aspect;      // width / height of the frame
uniform vec2  u_center[4];   // centers in aspect-corrected space (x * aspect, y)
uniform vec2  u_radius[4];   // ellipse radii, in units of frame height
uniform float u_strength[4]; // 0 = no warp

void main(){
  vec2 uv = v_uv;
  for (int i = 0; i < 4; i++){
    float s = u_strength[i];
    if (s > 0.001) {
      vec2 d = (uv - u_center[i]) * vec2(u_aspect, 1.0);
      vec2 r = u_radius[i];
      float dist = length(d / r);
      float t = clamp(1.0 - dist, 0.0, 1.0);
      float w = t * t * (3.0 - 2.0 * t);          // smoothstep falloff
      uv = mix(uv, u_center[i] + (uv - u_center[i]) * (1.0 - s * w), 1.0);
    }
  }
  gl_FragColor = texture2D(u_tex, clamp(uv, 0.0, 1.0));
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('shader: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}

export class Warper {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: true, powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL مش متاح على المتصفح ده');
    this.gl = gl;

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('link: ' + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    gl.useProgram(prog);

    // full-screen quad
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.u = {
      aspect: gl.getUniformLocation(prog, 'u_aspect'),
      center: gl.getUniformLocation(prog, 'u_center'),
      radius: gl.getUniformLocation(prog, 'u_radius'),
      strength: gl.getUniformLocation(prog, 'u_strength'),
      tex: gl.getUniformLocation(prog, 'u_tex'),
    };

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    this.centers = new Float32Array(8);
    this.radii = new Float32Array(8);
    this.strengths = new Float32Array(4);
  }

  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  // deform: {eyes:[{x,y,r,s}], mouth:{x,y,rx,ry,s}} in normalized frame coords
  draw(source, deform) {
    const gl = this.gl;
    const w = source.videoWidth || source.width;
    const h = source.videoHeight || source.height;
    if (!w || !h) return;
    this.resize(w, h);

    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);

    const aspect = w / h;
    const C = this.centers, R = this.radii, S = this.strengths;
    C.fill(0); R.fill(1); S.fill(0);

    let i = 0;
    const put = (cx, cy, rx, ry, s) => {
      if (i >= 4) return;
      C[i * 2] = cx * aspect;
      C[i * 2 + 1] = cy;
      R[i * 2] = Math.max(rx, 1e-4);
      R[i * 2 + 1] = Math.max(ry, 1e-4);
      S[i] = s;
      i++;
    };

    if (deform && deform.eyes) {
      for (const e of deform.eyes) put(e.x, e.y, e.r, e.r, e.s);
    }
    if (deform && deform.mouth && deform.mouth.s > 0) {
      const m = deform.mouth;
      put(m.x, m.y, m.rx, m.ry, m.s);
    }

    gl.uniform1f(this.u.aspect, aspect);
    gl.uniform2fv(this.u.center, C);
    gl.uniform2fv(this.u.radius, R);
    gl.uniform1fv(this.u.strength, S);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.u.tex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

import { active, interpolate } from "./timing.js";

// Constant switches let the GPU compiler omit unused sets and characters from
// the distance function. A switch with any animation remains a uniform.
export function fixedSwitches(shots) {
  const surfaces = shots.flatMap(s => s.children.filter(c => c.effects?.[0]?.kind === "shader"));
  const fixed = {};
  for (const name of ["room", "void", "fon", "kon", "portal", "gon", "dig", "snow", "aa", "morph"]) {
    const value = surfaces[0]?.effects[0].params[name];
    if (Number.isInteger(value) && surfaces.every(s =>
      s.effects[0].params[name] === value && !s.animate?.some(a => a.effectParam === name))) {
      fixed["u_" + name] = value;
    }
  }
  return fixed;
}

export function fragmentSource(shader, fixed = {}) {
  const names = new Set(shader.match(/\bu_\w+/g));
  const declarations = [...names].map(name => Object.hasOwn(fixed, name)
    ? "const float " + name + " = " + fixed[name] + ".0;"
    : "uniform " + (name === "u_resolution" ? "vec2 " : "float ") + name + ";");
  // screenP in the original shader expects a top-left origin.
  return `#version 300 es
precision highp float;
out vec4 color;
${declarations.join("\n")}
${shader.replace(/\bnoise2\b/g, "sceneNoise2")}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  color = pixel(vec2(uv.x, 1.0 - uv.y));
}`;
}

export function createStage(width, height, scene) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  const gl = surface.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) throw Error("WebGL 2 is unavailable. Check your browser graphics settings.");
  const program = gl.createProgram();
  function attach(kind, source) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  attach(gl.VERTEX_SHADER, `#version 300 es
  void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(p, 0.0, 1.0);
  }`);
  attach(gl.FRAGMENT_SHADER, fragmentSource(scene.shader, fixedSwitches(scene.shots)));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "u_resolution"), width, height);
  const fields = [];
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    if (name !== "u_resolution") fields.push([name.slice(2), gl.getUniformLocation(program, name)]);
  }
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  function paint(ctx, params) {
    for (const [name, location] of fields) {
      if (!Number.isFinite(params[name])) throw Error("Missing shader parameter " + name);
      gl.uniform1f(location, params[name]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error("WebGL draw failed");
    ctx.drawImage(surface, 0, 0, 1080, 1920);
  }
  return { renderer, paint };
}

function text(ctx, node) {
  const { fontSize, fontFamily, fontWeight, width, x, y, align = "left", lineHeight, shadow } = node;
  ctx.font = fontWeight + " " + fontSize + 'px "' + fontFamily + '"';
  ctx.textBaseline = "top";
  ctx.textAlign = align;
  ctx.fillStyle = node.color;
  if (shadow) {
    ctx.shadowColor = shadow.color;
    ctx.shadowBlur = shadow.blur * ctx.canvas.width / 1080;
    ctx.shadowOffsetY = shadow.y * ctx.canvas.width / 1080;
  }
  const left = x + (align === "center" ? width / 2 : align === "right" ? width : 0);
  let top = y;
  const flush = line => {
    ctx.fillText(line, left, top, width);
    top += fontSize * lineHeight;
  };
  for (const paragraph of node.children.join("").split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const appended = line ? line + " " + word : word;
      if (line && ctx.measureText(appended).width > width) {
        flush(line);
        line = word;
      } else line = appended;
    }
    flush(line);
  }
}

function layer(ctx, stage, node, clock, time) {
  if (!active(node, clock)) return;
  const t = clock - (node.at ?? 0);
  const params = { ...node.effects?.[0].params, time };
  ctx.save();
  for (const a of node.animate ?? []) {
    const v = interpolate(a, t);
    if (a.property === "effectParam") params[a.effectParam] = v;
    else if (a.property === "opacity") ctx.globalAlpha *= v;
    else if (a.property === "offsetX") ctx.translate(v, 0);
    else {
      const x = (node.x ?? 0) + node.width / 2;
      const y = (node.y ?? 0) + (node.height ?? node.fontSize) / 2;
      ctx.translate(x, y);
      if (a.property === "rotation") ctx.rotate(v * Math.PI / 180);
      else if (a.property === "scaleY") ctx.scale(1, v);
      else if (a.property === "scale") ctx.scale(v, v);
      else throw Error("Unsupported animation " + a.property);
      ctx.translate(-x, -y);
    }
  }
  if (node.effects) stage.paint(ctx, params);
  else if (node.kind === "frame") {
    for (const child of node.children) layer(ctx, stage, child, t, time);
  } else if (node.kind === "text") text(ctx, node);
  else {
    ctx.beginPath();
    ctx.roundRect(node.x, node.y, node.width, node.height, node.radius ?? 0);
    ctx.fillStyle = node.fill;
    ctx.fill();
    if (node.strokeWidth) {
      ctx.strokeStyle = node.strokeColor;
      ctx.lineWidth = node.strokeWidth;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function draw(canvas, stage, scene, time) {
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(canvas.width / 1080, 0, 0, canvas.height / 1920, 0, 0);
  const shot = scene.shots.find(s => active(s, time));
  if (!shot) throw Error("No shot at " + time);
  ctx.fillStyle = "#0b0f22";
  ctx.fillRect(0, 0, 1080, 1920);
  layer(ctx, stage, shot, time, time);
  for (const overlay of scene.overlays) layer(ctx, stage, overlay, time, time);
}

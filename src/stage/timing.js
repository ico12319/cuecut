// All ranges are half-open. Sample frame n at n / fps on the original timeline.
export const FPS = 30;
export const frameAt = (seconds, fps = FPS) => Math.max(0, Math.ceil(seconds * fps - 1e-8));

export function plan(scenes, end, { start = 0, stop = end, fps = FPS, chunk = 2 } = {}) {
  if (![end, start, stop, fps, chunk].every(Number.isFinite) || !(0 <= start && start < stop && stop <= end)
      || !Number.isInteger(fps) || fps < 1 || chunk * fps < 1) {
    throw Error("Invalid time range, frame rate or piece length");
  }
  let cursor = 0;
  const pieces = [];
  for (const [from, to, kind, camera] of scenes) {
    if (!Number.isFinite(from) || !Number.isFinite(to) || Math.abs(cursor - from) > 1e-7 || to <= from) {
      throw Error("Gap, overlap or invalid shot at " + cursor);
    }
    cursor = to;
    const limit = frameAt(Math.min(to, stop), fps);
    for (let first = frameAt(Math.max(start, from), fps); first < limit;) {
      const last = Math.min(first + Math.floor(chunk * fps), limit);
      pieces.push({ first, last, kind, camera });
      first = last;
    }
  }
  if (Math.abs(cursor - end) > 1e-7 || !pieces.length) throw Error("Timeline length mismatch or empty selection");
  return pieces;
}

export function interpolate(animation, t) {
  const { keyframes, at = 0, duration, from, to, easing } = animation;
  const keys = keyframes ?? [{ at, value: from }, { at: at + duration, value: to }];
  if (t <= keys[0].at) return keys[0].value;
  for (let i = 1; i < keys.length; ++i) {
    const a = keys[i - 1], b = keys[i];
    if (t > b.at) continue;
    let u = (t - a.at) / (b.at - a.at);
    if (easing === "smooth") u = u * u * (3 - 2 * u);
    if (easing === "ease-in") u = u * u;
    if (easing === "ease-out") u = u * (2 - u);
    return a.value + u * (b.value - a.value);
  }
  return keys.at(-1).value;
}

export function active(node, t) {
  const { at = 0, duration = Infinity } = node;
  // Avoid overlapping adjacent shots when a sample-aligned sum rounds up.
  return t + 1e-10 >= at && t + 1e-10 < at + duration;
}

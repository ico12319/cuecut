// The same pure functions run in Node, the downloadable editor and the frame renderer.
export function engine() {
  const fps = 30, rate = 24000, step = rate / fps;
  const actions = ["nod","shake","surprise","jump","still"];
  function check(ok, message) { if (!ok) throw Error(message); }
  const string = (s,n) => typeof s === "string" && s.trim() && s.length <= n;
  const color = x => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);
  function fields(obj, allowed) {
    check(Object.keys(obj).every(k=>allowed.includes(k)), "Unexpected field. Use the documented project schema.");
  }
  function validate(p) {
    check(string(p?.title,50) && color(p.background), "Use a title up to 50 characters and a #RRGGBB background.");
    check(Array.isArray(p.cast) && [1,2].includes(p.cast.length), "Choose one or two actors.");
    fields(p,["title","background","cast","lines"]);
    for (const a of p.cast) {
      check(string(a?.name,20) && color(a.color) && ["round","square"].includes(a.shape), "Check actor name, color and shape.");
      fields(a,["name","color","shape","voiceId"]);
      check(a.voiceId === undefined || (typeof a.voiceId === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(a.voiceId)), "Invalid voice ID.");
    }
    check(Array.isArray(p.lines) && p.lines.length && p.lines.length <= 80, "Use 1–80 lines.");
    for (const [i,l] of p.lines.entries()) {
      const bad = "Check line " + (i+1) + ".";
      check(Number.isInteger(l?.actor) && p.cast[l.actor] && string(l.text,100) && actions.includes(l.action),bad);
      fields(l,["actor","text","seconds","action","pause","audio"]);
      check(Number.isFinite(l.seconds) && l.seconds >= .3 && l.seconds <= 20, bad+" Draft duration must be 0.3–20 seconds.");
      check(l.pause === undefined || (Number.isFinite(l.pause) && l.pause>=0 && l.pause<=3),bad+" Pause must be 0–3 seconds.");
      check(l.audio === undefined || (typeof l.audio === "string" && /^[^/\\:\x00-\x1f]+\.(wav|mp3|m4a|ogg|flac)$/i.test(l.audio)),bad+" Audio must be a local filename.");
    }
  }
  function level(mix,t,start,end) {
    const a = Math.max(t-400,start), b = Math.min(t+800,end);
    let sum = 0;
    for(let i=a;i<b;i++) sum += mix[i]*mix[i];
    return Math.min(1,Math.max(0,(Math.sqrt(sum/(b-a))-180)/4200));
  }
  function compile(p, clips = []) {
    validate(p);
    let count = 0;
    const cues = p.lines.map((l,i) => {
      const pcm = clips[i];
      if (pcm) check(pcm.length > 0 && pcm.length <= 20*rate, "Empty or oversized recording for line "+(i+1));
      const length = pcm?.length ?? Math.round(l.seconds*rate);
      const start = count, end = start + length;
      count = end + Math.round((l.pause ?? .12)*rate);
      check(count <= 180*rate, "Maximum project length is three minutes.");
      return {...l, start, end, index:i, voiced:!!pcm};
    });
    const frames = Math.ceil(count/step);
    const mix = new Int16Array(frames*step);
    cues.forEach(c => {if(c.voiced) mix.set(clips[c.index], c.start);});
    function state(n) {
      const t = Math.max(0, Math.min(frames-1, Math.floor(n)))*step;
      const c = cues.findLast(q=>q.start<=t);
      const active = t < c.end;
      let mouth = 0;
      if (active && c.voiced) {
        mouth = level(mix,t,c.start,c.end);
      }
      return {c, active, mouth, elapsed:(t-c.start)/rate, time:t/rate};
    }
    return {cues,frames,mix,state};
  }
  return {fps,rate,step,actions,validate,compile,level};
}

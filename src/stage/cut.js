import { FPS } from "./timing.js";

export const rate = 24000;
export const samplesPerFrame = rate / FPS;

// Every interval is half open and addressed in PCM samples. Never round a shot
// length to a whole video frame before concatenating it with the next one.
export function editList(ranges, end) {
  if (!Number.isFinite(end) || end<=0 || end>180 || !Array.isArray(ranges) || !ranges.length || ranges.length>240)
    throw Error("Expected 1–240 cuts in a source up to 180 seconds.");
  let cursor=0;
  return ranges.map(pair=>{
    if (!Array.isArray(pair) || pair.length!==2 || !pair.every(Number.isFinite))
      throw Error("Each cut needs two times in seconds.");
    const [a,b]=pair.map(x=>Math.round(x*rate));
    if(a<0 || b>Math.round(end*rate) || b-a<samplesPerFrame) throw Error("Cut too short or outside source.");
    const start=cursor;
    cursor+=b-a;
    if(cursor>180*rate) throw Error("Edit exceeds 180 seconds.");
    return {start,stop:cursor,source:a};
  });
}

export function sourceTime(cuts, frame) {
  const pos = frame*samplesPerFrame;
  const cut = cuts.find(c=>pos>=c.start && pos<c.stop);
  if (!cut) throw Error("Frame outside edit.");
  return (cut.source+pos-cut.start)/rate;
}

export function spliceAudio(raw,cuts) {
  const dst=new Int16Array(cuts.at(-1).stop);
  for(const {start,stop,source} of cuts) {
    const length=stop-start;
    if(source+length>raw.length) throw Error("Recording ends before the cut.");
    dst.set(raw.subarray(source,source+length),start);
    for(let i=0;i<120;i++){
      dst[start+i]*=i/120;
      dst[stop-i-1]*=i/120;
    }
  }
  return dst;
}

export function markers(scenes,cuts) {
  const result=[];
  for(const {start,stop,source} of cuts) {
    for(const [a,b,kind,camera] of scenes) {
      const first=Math.max(start,start-source+Math.round(a*rate));
      const last=Math.min(stop,start-source+Math.round(b*rate));
      if(first<last)result.push([first/rate,last/rate,kind,camera]);
    }
  }
  return result;
}

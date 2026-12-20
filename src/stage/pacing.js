import {z} from "zod";
import {rate,samplesPerFrame} from "./cut.js";
import {speechKeys,stretch,tempoFor} from "./delivery.js";
import {unpack} from "./project.js";

const speed=z.enum(["fast","natural","slow"]);
export const pacingSchema=z.strictObject({
  preset:speed.describe("Edit rhythm. Recorded speech is unchanged by default."),
  voice:z.enum(["preserve","adaptive"]).default("preserve").describe("Adaptive allows modest pitch-preserving tempo edits to selected lines using local FFmpeg."),
  lines:z.array(z.strictObject({
    line:z.number().int().positive().describe("One-based dialogue line in the original stage"),
    preset:speed.optional().describe("Use natural to protect the original delivery"),
    pauseMs:z.number().int().min(0).max(3000).optional().describe("Exact silence after this line, overrides authored pauses")
  })).max(80).optional()
});

const samples=seconds=>Math.round(seconds*rate);
const seconds=n=>n/rate;
const motionNames=new Set(["age","push","jump","tilt"]);
const speechNames=new Set(["mouth","bnc","talkD"]);
const captionText=overlay=>overlay.children.filter(c=>c.kind==="text").at(-1)?.children.join("")??"";

export function supportsPacing(scene,pacing){
  return !pacing?.voiceModified && scene.cuts.length===1 && scene.cuts[0].source===0 &&
    scene.cuts[0].stop===samples(scene.end) &&
    scene.shots.length===scene.overlays.length && scene.shots.length<=80 &&
    scene.shots.every((shot,i)=>{
      const overlay=scene.overlays[i];
      return overlay.at===shot.at && overlay.duration===shot.duration &&
        shot.children[0]?.animate?.some(a=>speechNames.has(a.effectParam));
    });
}

// v0.2 snapshots lack recording lengths. Only exact digital zeros can be
// borrowed, never breaths or low-level signal. A long authored hold stays.
function legacyTiming(audio, surface) {
  const end=audio.findLastIndex(v=>v!==0)+1;
  const body=end || audio.length;
  const gap=audio.length-body;
  return {body,gap,voiced:end>0,locked:gap>samples(.2),
    actor:surface.effects[0].params.actor??surface.animate.find(a=>speechNames.has(a.effectParam)).effectParam};
}

function rhythm({preset,text,role,original,override}) {
  const {body,gap,locked,voiced}=original;
  const fast=preset==="fast", natural=preset==="natural";
  const words=text.trim().split(/\s+/u).length;
  const reading=Math.max(.48,words/(fast?5:3.1),Array.from(text).length/(fast?26:16));
  const take=voiced||natural||role==="reveal"?body:fast
    ?Math.min(body,Math.max(samples(reading),Math.round(body*.76)))
    :Math.max(body,samples(reading),Math.round(body*1.16));
  // Normal pauses react to the exchange, question, reading load and ending.
  // Never extend a fast cut to achieve a reading target. Report it instead.
  const target={
    exchange:fast ? .035 : .28, continuation:fast ? .055 : .34, question:fast ? .075 : .46,
    emphasis:fast ? .065 : .38, closing:fast ? .18 : .65, reveal:seconds(gap)
  }[role];
  let hold=gap;
  if(!natural && !locked && role!=="reveal"){
    hold=fast?Math.min(gap,samples(target)):Math.max(gap,samples(target),samples(reading)-take);
  }
  if(override?.pauseMs!==undefined)hold=override.pauseMs*(rate/1000);
  return {take,hold,reading:words>1 && take+hold<samples(words/5)};
}

function retimeMotion(layer,original,mode,duration) {
  // Always derive non-speech curves from the source so switching preset is reversible.
  const moving=layer.animate.filter(a=>motionNames.has(a.effectParam));
  original.motion??=structuredClone(moving);
  const base=seconds(original.body+original.gap);
  const fast=mode==="fast",natural=mode==="natural";
  for(const [j,curve] of moving.entries()){
    const source=original.motion[j];
    const a=structuredClone(source);
    if(!natural && a.effectParam==="age"){
      // Robot pose and dolly progress. Mouth energy has a separate channel.
      a.duration=duration;
      a.to=duration*(fast?1.32:.78);
    }else if(!natural && a.keyframes){
      const camera=a.effectParam==="push";
      const factor=camera ? duration/base*(fast ? .7 : 1) :
        Math.min(fast ? .78 : 1.2,duration/a.keyframes.at(-1).at);
      for(const k of a.keyframes)k.at*=factor;
    }
    Object.assign(curve,a);
  }
}

export function paceProject(snapshot,options){
  const config=pacingSchema.parse(options);
  const src=unpack(snapshot);
  if(!supportsPacing(src.scene,src.pacing))throw Error("Start from the original uncut dialogue stage with one caption per shot, before trimming or changing voice tempo.");
  const overrides=new Map();
  for(const entry of config.lines??[]){
    if(entry.line>src.scene.shots.length || overrides.has(entry.line) ||
       (entry.preset===undefined && entry.pauseMs===undefined))
      throw Error("Each override needs a unique existing line and a preset or pauseMs.");
    overrides.set(entry.line,entry);
  }
  const scene=structuredClone(snapshot.scene);
  const timing=scene.shots.map((shot,i)=>{
    const start=samples(shot.at),stop=samples(shot.at+shot.duration);
    const audio=src.mix.subarray(start,stop);
    const original=structuredClone(snapshot.timing?.[i]??legacyTiming(audio,shot.children[0]));
    const {body,gap,voiced}=original;
    if(!Number.isSafeInteger(body)||body<1||!Number.isSafeInteger(gap)||gap<0||
       (voiced && body>audio.length)||audio.subarray(voiced?body:0).some(x=>x!==0))
      throw Error("Cannot separate recorded speech from the pause on line "+(i+1));
    return original;
  });
  const lines=[],recordings=[];
  let cursor=0;
  for(const [i,shot] of scene.shots.entries()){
    const original=timing[i],override=overrides.get(i+1);
    const overlay=scene.overlays[i],text=captionText(overlay);
    const role=overlay.children.some(child=>child.kind==="rect")?"reveal":
      i===timing.length-1?"closing":/[?？]$/u.test(text)?"question":/[!！]/u.test(text)?"emphasis":
      original.actor===timing[i+1].actor?"continuation":"exchange";
    const preset=override?.preset??config.preset;
    const start=samples(snapshot.scene.shots[i].at);
    const tempo=config.voice==="adaptive" && original.voiced
      ? tempoFor(preset,role,text,seconds(original.body)) : 1;
    const pcm=original.voiced ? stretch(src.mix.subarray(start,start+original.body),tempo) : null;
    recordings.push(pcm);
    const source={...original,body:pcm?.length??original.body};
    const {take,hold,reading}=rhythm({preset,text,role,original:source,override});
    const length=take+hold;
    if(length<samplesPerFrame || cursor+length>180*rate)
      throw Error("Pacing needs at least one frame per line and at most 180 seconds total.");
    const at=seconds(cursor),duration=seconds(length);
    const layer=shot.children[0];
    retimeMotion(layer,original,role==="reveal"?"natural":preset,duration);
    // A take can end on an open vowel with no final rest key. Close the
    // mouth at its recorded endpoint instead of freezing it across a hold.
    const speech=layer.animate.find(a=>speechNames.has(a.effectParam));
    if(tempo!==1){
      speech.keyframes=speechKeys(pcm,cursor,speech.effectParam);
    }else if(original.voiced && speech.keyframes?.at(-1)?.value>0 &&
       speech.keyframes.at(-1).at<seconds(take)){
      speech.keyframes.push({at:seconds(take),value:0});
    }
    Object.assign(shot,{at,duration});
    Object.assign(overlay,{at,duration});
    scene.scenes[i][0]=at;
    scene.scenes[i][1]=seconds(cursor+length);
    lines.push({line:i+1,preset,role,tempo,start:at,body:seconds(take),pauseMs:Math.round(hold*1000/rate),
      voiced:original.voiced,protectedPause:override?.pauseMs===undefined && (original.locked||role==="reveal"),
      ...(reading?{note:"Dense caption. Consider shortening the wording."}:{})});
    cursor+=length;
  }
  // Copy each finished take once at its sample offset. Round only the
  // final output to a whole video frame, never each individual camera cut.
  const mix=new Int16Array(cursor);
  recordings.forEach((pcm,i)=>{
    if(pcm)mix.set(pcm,samples(scene.shots[i].at));
  });
  scene.end=seconds(cursor);
  const pacing={preset:config.preset,voice:config.voice,voiceModified:lines.some(l=>l.tempo!==1),lines};
  return {...snapshot,timing,pacing,scene,ranges:[[0,scene.end]],pcm:Buffer.from(mix.buffer).toString("base64")};
}

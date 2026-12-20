import {readFileSync,writeFileSync} from "node:fs";
import {editList, markers, samplesPerFrame, rate, spliceAudio} from "./cut.js";
import {plan} from "./timing.js";

export function pack(title,scene,ranges,recording) {
  const cuts=editList(ranges,scene.end);
  const audio=spliceAudio(recording,cuts);
  return {format:"cuecut-3d/1", title, scene, ranges, pcm:Buffer.from(audio.buffer).toString("base64")};
}

export function unpack(p) {
  if (p?.format!=="cuecut-3d/1" || typeof p.title!=="string" || !p.title.trim() || p.title.length>100)
    throw Error("Expected a Cuecut 3D v1 project.");
  const {scene}=p;
  const cuts=editList(p.ranges,scene.end);
  if(!Array.isArray(scene.shots)||!Array.isArray(scene.scenes)||scene.shots.length!==scene.scenes.length||
    !scene.shader?.includes("pixel(")||!Array.isArray(scene.overlays)) throw Error("Incomplete stage.");
  plan(scene.scenes,scene.end);
  for(const [i,s] of scene.shots.entries()){
    const [a,b]=scene.scenes[i];
    if(s.at!==a || !(Math.abs(s.duration-(b-a))<1e-6))throw Error("Misaligned shot "+i);
  }
  const bytes=Buffer.from(p.pcm,"base64"), length=cuts.at(-1).stop;
  if(bytes.length!==2*length)throw Error("Dialogue length disagrees with edit.");
  const frames=Math.ceil(length/samplesPerFrame);
  const mix=new Int16Array(frames*samplesPerFrame);
  mix.set(new Int16Array(bytes.buffer,bytes.byteOffset,length));
  const scenes=markers(scene.scenes,cuts);
  return {title:p.title, pacing:p.pacing, frames, mix, seconds:length/rate, scene:{...scene,cuts,scenes}};
}

export const load=file=>unpack(JSON.parse(readFileSync(file,"utf8")));

export function wav(mix) {
  const header=Buffer.alloc(44);
  header.write("RIFF");header.writeUInt32LE(36+mix.byteLength,4);header.write("WAVEfmt ",8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
  header.write("data",36);header.writeUInt32LE(mix.byteLength,40);
  return Buffer.concat([header,Buffer.from(mix.buffer,mix.byteOffset,mix.byteLength)]);
}

export async function output(project,file,mode,width=360) {
  const {resources,preview}=await import("./preview.js");
  const render=mode==="export";
  if(!["preview","export"].includes(mode)||!file?.endsWith(render?".mp4":".html"))throw Error("Choose a new .html preview or .mp4 export file.");
  const html=preview(resources(),project.scene,[{first:0,last:project.frames}],render?1080:width,
    render?undefined:wav(project.mix).toString("base64"));
  if(!render)writeFileSync(file,html,{flag:"wx",mode:0o600});
  else {
    const {exportMp4}=await import("../export.js");
    await exportMp4(html,project,file);
  }
}

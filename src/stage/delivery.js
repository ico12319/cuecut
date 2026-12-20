import {execFileSync} from "node:child_process";
import {engine} from "../engine.js";
import {rate,samplesPerFrame} from "./cut.js";

const {level}=engine();
export function tempoFor(preset,role,text,duration){
  if(preset==="natural" || duration<1 || role==="closing" || role==="reveal")return 1;
  const words=text.trim().split(/\s+/u).length;
  const density=Math.max(words/4.5,Array.from(text).length/23)/duration;
  if(preset==="slow")return density>.78 ? .92 : 1;
  const tempo=Math.min(role==="question"?1.1:1.14,1/density);
  return tempo<1.035 ? 1 : Math.floor(tempo*100)/100;
}

export function stretch(pcm,tempo){
  if(tempo===1)return pcm;
  // Give FFmpeg room to flush the last consonant. Discard only digital zeros.
  const raw=execFileSync("ffmpeg",["-v","error","-nostdin","-f","s16le","-ar",String(rate),
    "-ac","1","-i","pipe:0","-af","apad=pad_dur=0.16,atempo="+tempo,"-f","s16le","pipe:1"],
    {input:Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength),maxBuffer:12*1024*1024});
  const result=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2);
  const end=Math.max(Math.round(pcm.length/tempo),result.findLastIndex(x=>x!==0)+1);
  if(result.length<end)throw Error("Incomplete time-stretched dialogue.");
  return result.subarray(0,end);
}

export function speechKeys(pcm,start,channel){
  const keys=[];
  // Sample on the output frame grid, even for an off-grid line onset.
  const scale=channel==="bnc" ? .22 : 1;
  for(let t=(samplesPerFrame-start%samplesPerFrame)%samplesPerFrame;t<pcm.length;t+=samplesPerFrame)
    keys.push({at:t/rate,value:scale*level(pcm,t,0,pcm.length)});
  keys.push({at:pcm.length/rate,value:0});
  return keys;
}

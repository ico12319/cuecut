import {duet} from "./stage/duet.js";
import {parseArgs} from "node:util";
import {existsSync, readFileSync, writeFileSync, realpathSync} from "node:fs";
import {dirname, join, resolve, extname} from "node:path";
import {execFileSync} from "node:child_process";
import {engine} from "./engine.js";
import {page} from "./page.js";
import {planVoices,synthesize} from "./voice.js";
import {exportMp4} from "./export.js";

function decode(file){
  // Use one local file as a byte stream. No playlists, remote protocols or secondary inputs.
  const bytes=execFileSync("ffmpeg",["-nostdin","-v","error","-protocol_whitelist","file",
    "-format_whitelist","mp3,wav,flac,ogg,mov,mp4,m4a,3gp,3g2,mj2","-i",file,
    "-vn","-t","20.1","-ac","1","-ar","24000","-f","s16le","pipe:1"],{maxBuffer:1100000});
  return new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
}

async function main(){
  const {values,positionals:[cmd,path,out,...extra]}=parseArgs({
    options:{"generate-up-to":{type:"string"}},allowPositionals:true
  });
  const limit=values["generate-up-to"];
  if(!["plan","voices","preview","export","stage"].includes(cmd)||!path||extra.length||
    (cmd!=="voices" && limit!==undefined) || (["voices","plan"].includes(cmd) && out)){
    throw Error("Use plan/voices PROJECT.json or stage/preview/export PROJECT.json OUTPUT.");
  }
  const p=JSON.parse(readFileSync(path,"utf8"));
  const {compile,validate,fps}=engine();
  validate(p);
  const root=realpathSync(dirname(resolve(path))),cache=join(root,".cuecut");
  const {lines,requests}=planVoices(p,cache);
  if(cmd==="voices"){
    if(!requests.length)throw Error("Add voiceId to a speaker with at least one unrecorded line.");
    return synthesize(requests,cache,limit===undefined?undefined:Number(limit));
  }
  if(cmd!=="plan" && (!out || extname(out)!==(cmd==="stage"?".json":cmd==="preview"?".html":".mp4") || existsSync(out))){
    throw Error("Choose a new "+(cmd==="stage"?".json":cmd==="preview"?".html":".mp4")+" output filename.");
  }
  const clips=lines.map((l,i)=>{
    const file=l.audio?join(root,l.audio):l.cacheFile;
    if(!file || (!l.audio && !existsSync(file)))return null;
    if(realpathSync(file)!==file)throw Error("Use a regular local recording for line "+(i+1));
    return decode(file);
  });
  const t=compile(p,clips);
  console.table(t.cues.map(c=>({line:c.index+1,speaker:p.cast[c.actor].name,
    start:(c.start/24000).toFixed(3),seconds:((c.end-c.start)/24000).toFixed(3),audio:c.voiced?"recorded":"silent"})));
  console.log(t.frames+" frames, "+(t.frames/fps).toFixed(2)+" seconds.");
  if(cmd==="plan")return;
  if(cmd==="stage"){
    writeFileSync(out,JSON.stringify(duet(p,t)),{flag:"wx",mode:0o600});
    return;
  }
  const html=page(p,clips);
  if(cmd==="preview")writeFileSync(out,html,{flag:"wx",mode:0o600});
  else {
    if(clips.some(x=>!x))throw Error("Export needs a recording for every line. Use preview for silent drafts.");
    await exportMp4(html,t,resolve(out));
  }
  console.log("Created "+out);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

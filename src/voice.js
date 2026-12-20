import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {existsSync, mkdirSync, writeFileSync, renameSync, unlinkSync} from "node:fs";
import {join} from "node:path";

export function planVoices(project, cache) {
  const requests = new Map();
  const lines=project.lines.map(l=>{
    if(l.audio)return l;
    const voice = project.cast[l.actor].voiceId;
    if(!voice)return {...l,cacheFile:undefined};
    const body={text:l.text,model_id:"eleven_multilingual_v2"};
    const key=createHash("sha256").update(JSON.stringify([voice,body])).digest("hex");
    const file=join(cache,key+".mp3");
    requests.set(key,{file,body,voice});
    return {...l,cacheFile:file};
  });
  return {lines,requests:[...requests.values()]};
}

export function quote(pending, budget) {
  const total=pending.reduce((n,j)=>n+Array.from(j.body.text).length,0);
  if(budget!==undefined && (!Number.isSafeInteger(budget)||budget<total))throw Error("Character limit too low. No requests sent.");
  return {total,approved:pending.length>0 && budget!==undefined};
}

export async function synthesize(jobs, folder, budget) {
  const pending=jobs.filter(j=>!existsSync(j.file));
  const {total,approved}=quote(pending,budget);
  console.log(pending.length+" uncached requests, "+total+" text characters. Actual credits depend on your plan.");
  if(!approved)return;
  let key=process.env.ELEVENLABS_API_KEY;
  if(!key && process.platform==="darwin"){
    try{key=execFileSync("/usr/bin/security",["find-generic-password","-s","elevenlabs-api-key","-w"],
      {encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();}catch{}
  }
  if(!key)throw Error("Set ELEVENLABS_API_KEY or configure the macOS Keychain entry.");
  mkdirSync(folder,{recursive:true,mode:0o700});
  const lock=join(folder,"generating.lock");
  writeFileSync(lock,String(process.pid),{flag:"wx",mode:0o600});
  try {
    for(const job of pending){
      if(existsSync(job.file))continue;
      const response=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+job.voice+"?output_format=mp3_44100_128",{
        method:"POST",headers:{"xi-api-key":key,"Content-Type":"application/json"},
        body:JSON.stringify(job.body),redirect:"error",signal:AbortSignal.timeout(60000)
      });
      if(!response.ok||!response.headers.get("content-type")?.startsWith("audio/"))throw Error("Voice generation stopped at HTTP "+response.status);
      const bytes=Buffer.from(await response.arrayBuffer());
      if(!bytes.length)throw Error("Empty response. Check usage before retrying.");
      const part=job.file+"."+process.pid+".part";
      writeFileSync(part,bytes,{flag:"wx",mode:0o600});
      renameSync(part,job.file);
    }
  }finally{
    unlinkSync(lock);
  }
}

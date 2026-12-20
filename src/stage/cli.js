import {load,output,unpack} from "./project.js";
import {paceProject} from "./pacing.js";
import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";

const [mode,file,arg,destination]=process.argv.slice(2);
if(mode==="pace"){
  if(!file || !arg)throw Error("Use pace PROJECT.cue.json PRESET_OR_CONFIG [NEW.cue.json]");
  const json=path=>JSON.parse(readFileSync(path,"utf8"));
  const request=arg.endsWith(".json")?json(arg):{preset:arg};
  const source=json(file);
  const next=paceProject(source,request);
  const project=unpack(next);
  console.table(project.pacing.lines);
  console.log(source.scene.end,"→",project.seconds,"seconds,",project.frames,"frames");
  if(destination){
    if(!destination.endsWith(".cue.json"))throw Error("Use a new .cue.json output.");
    writeFileSync(destination,JSON.stringify(next),{flag:"wx",mode:0o600});
    console.log("Created",destination);
  }
}else{
  if(!file || !arg || destination || existsSync(arg))throw Error("Use preview or export followed by a project and new output path.");
  const project=load(file);
  console.log(project.title,project.frames,"frames",project.seconds,"seconds");
  await output(project,resolve(arg),mode);
  console.log("Created",arg);
}

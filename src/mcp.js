import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {z} from "zod";
import {mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync,lstatSync} from "node:fs";
import {join,resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {engine} from "./engine.js";
import {duet} from "./stage/duet.js";
import {unpack,output} from "./stage/project.js";
import {paceProject,pacingSchema} from "./stage/pacing.js";
import {projectId,storySchema,recut,summary} from "./stage/commands.js";

if(process.argv.length!==3)throw Error("Supply one dedicated Cuecut workspace directory.");
const base=resolve(process.argv[2]);
mkdirSync(base,{recursive:true,mode:0o700});
const root=realpathSync(base);
const server=new McpServer({name:"cuecut",version:"0.3.0"});
const file=id=>join(root,projectId.parse(id)+".cue.json");
function read(id) {
  const path=file(id);
  const st=lstatSync(path);
  if(!st.isFile() || st.size>32*1024*1024)throw Error("Choose a regular project file up to 32 MiB.");
  return JSON.parse(readFileSync(path,"utf8"));
}
function save(id,snapshot){
  const overview=summary(unpack(snapshot));
  writeFileSync(file(id),JSON.stringify(snapshot),{flag:"wx",mode:0o600});
  return {id,...overview};
}
function tool(name,description,inputSchema,readOnlyHint,fn){
  server.registerTool(name,{description,inputSchema,annotations:{
    readOnlyHint,destructiveHint:false,openWorldHint:false,idempotentHint:readOnlyHint
  }},async args=>{
    try{return {content:[{type:"text",text:JSON.stringify(await fn(args))}]};}
    catch(e){return {isError:true,content:[{type:"text",text:e.message}]};}
  });
}
tool("list_projects","List the available local 3D snapshot IDs.",{},true,()=>
  readdirSync(root,{withFileTypes:true}).filter(d=>d.isFile() && d.name.endsWith(".cue.json"))
    .map(d=>d.name.slice(0,-9)).filter(id=>projectId.safeParse(id).success));
tool("inspect_timeline","Get shots, cuts, duration and audio presence.",{id:projectId},true,
  ({id})=>summary(unpack(read(id))));
tool("create_project","Make a new silent 3D robot storyboard from original dialogue. Actors start at zero.",
  {id:projectId,story:storySchema,pacing:pacingSchema.optional()},false,({id,story,pacing})=>{
    const draft=duet(story,engine().compile(story));
    return save(id,pacing?paceProject(draft,pacing):draft);
  });
tool("pace_project","Plan fast, natural or slow delivery on an uncut dialogue stage. Omit newId to inspect only. Set newId to save a new version. Keeps every recorded word.",
  {id:projectId,newId:projectId.optional(),pacing:pacingSchema},false,({id,newId,pacing})=>{
    const source=read(id);
    const next=paceProject(source,pacing);
    const info=newId?save(newId,next):summary(unpack(next));
    return {...info,saved:Boolean(newId),originalSeconds:source.scene.end};
  });
tool("edit_timeline","Trim or reorder a project into a fresh ID. Use current playback times in seconds. Each kept piece must span at least one frame.",
  {id:projectId,newId:projectId,keep:z.array(z.strictObject({from:z.number().nonnegative(),to:z.number().positive()})).min(1).max(240)},
  false,({id,newId,keep})=>save(newId,recut(read(id),keep.map(x=>[x.from,x.to]))));
let busy=false;
async function render(id,mode) {
  if(busy)throw Error("Wait for the current render to finish.");
  busy=true;
  try{
    const p=unpack(read(id)), info=summary(p);
    if(mode==="export"&&!info.audio)throw Error("This is a silent draft. Add dialogue through the local CLI before exporting.");
    const path=join(root,id+"-"+randomUUID()+(mode==="export"?".mp4":".html"));
    await output(p,path,mode);
    return {path,seconds:p.seconds,frames:p.frames,audio:info.audio};
  }finally{busy=false;}
}
tool("render_preview","Write a self-contained offline WebGL preview with embedded audio.",{id:projectId},false,
  ({id})=>render(id,"preview"));
tool("render_video","Render a local 1080 × 1920 MP4. Uses Chrome and FFmpeg and may take minutes.",{id:projectId},false,
  ({id})=>render(id,"export"));
server.registerResource("Cuecut workflow","cuecut://studio/guide",{mimeType:"text/plain"},uri=>({
  contents:[{uri:uri.href,text:"List projects and inspect timing. If canPace, call pace_project before edit_timeline, then preview and export. Use one-based line numbers. Omit newId for a plan. Create silent one- or two-actor stories with create_project. For a voiced project, use the local stage CLI to compile story JSON with your own recordings. No provider, credential, upload or publishing tools are exposed."}]
}));
await server.connect(new StdioServerTransport());

import {test} from "node:test";
import assert from "node:assert/strict";
import {editList,sourceTime,spliceAudio,markers,rate} from "../src/stage/cut.js";
import {pack,unpack,wav} from "../src/stage/project.js";
import {projectId,recut,storySchema} from "../src/stage/commands.js";
import {fragmentSource} from "../src/stage/draw.js";
import {duet} from "../src/stage/duet.js";

const raw=new Int16Array(3*rate).fill(2000,0,rate).fill(3000,rate,2*rate).fill(5000,2*rate);
const scene={end:3,scenes:[[0,1,"3d","a"],[1,3,"3d","b"]],
  shots:[{at:0,duration:1},{at:1,duration:2}],shader:"vec4 pixel(vec2 uv){return vec4(uv,0.,1.);}",overlays:[]};
test("frame and audio switch source on the same half-open boundary",()=>{
  const cuts=editList([[2,3],[0,1]],3);
  assert.equal(sourceTime(cuts,30),0);
  assert.equal(spliceAudio(raw,cuts)[rate+200],2000);
  assert.deepEqual(markers(scene.scenes,cuts),[[0,1,"3d","b"],[1,2,"3d","a"]]);
});
test("sample-level edit points never accumulate frame rounding",()=>{
  const cuts=editList(Array.from({length:15},()=>[1,1.103]),3);
  assert.equal(cuts.at(-1).stop,37080);
  // 46 frames = 36,800 samples. The last take begins at 14 × 2,472.
  assert.equal(sourceTime(cuts,46),(rate+36800-14*2472)/rate);
  assert.throws(()=>sourceTime(cuts,47));
});
test("the last partial frame is padded to the same size as the video",()=>{
  const p=unpack(pack("Clip",scene,[[0,.503]],raw));
  assert.equal(p.frames,16);
  assert.equal(p.mix.length,12800);
  assert.equal(p.mix.at(-1),0);
  assert.equal(wav(p.mix).readUInt32LE(40),25600);
});
test("recutting across a prior edit preserves camera source, audio and original",()=>{
  const before=pack("Clip",scene,[[2,3],[0,1]],raw);
  const after=recut(before,[[.5,1.5]]);
  assert.deepEqual(after.ranges,[[2.5,3],[0,.5]]);
  assert.deepEqual(before.ranges,[[2,3],[0,1]]);
  assert.equal(unpack(after).mix[200],5000);
  assert.equal(unpack(after).mix[rate-200],2000);
});
test("bad media, cuts and lengths are rejected before rendering",()=>{
  for(const r of [[[0,.001]],[[0,4]],[[1,0]],[[1,NaN]],[]])assert.throws(()=>editList(r,3));
  assert.throws(()=>unpack({...pack("Clip",scene,[[0,1]],raw),pcm:""}),/length/);
});
test("MCP inputs restrict workspace paths, audio file selection and unexpected fields",()=>{
  for(const id of ["../other","a/b","/root","..","a.html",""])assert.equal(projectId.safeParse(id).success,false);
  assert.equal(projectId.parse("train-2"),"train-2");
  const story={title:"Sky",background:"#333333",cast:[{name:"A",color:"#00ffee",shape:"round"}],
    lines:[{actor:0,action:"shake",text:"A",seconds:1}]};
  assert.ok(storySchema.safeParse(story).success);
  story.lines[0].audio="secret.mp3";assert.ok(!storySchema.safeParse(story).success);
});
test("duet generates speech controls from frame values and camera labels for both actors",()=>{
  const t={mix:new Int16Array(48000),cues:[{actor:0,start:0,text:"Alpha",action:"nod"},{actor:1,start:24000,text:"Bravo",action:"jump"}],
    state(n){return {mouth:n===31?.6:0};}};
  const a={name:"A",shape:"round",color:"#ffffff"};
  const {scene}=duet({cast:[a,{...a,name:"B"}],background:"#000000",title:"Pair"},t);
  assert.equal(scene.scenes[1][3],"B · close");
  assert.equal(scene.shots[1].children[0].animate[1].keyframes[1].value,.6);
  assert.match(fragmentSource(scene.shader),/uniform float u_mouth;/);
});

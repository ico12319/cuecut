import {test} from "node:test";
import assert from "node:assert/strict";
import {engine} from "../src/engine.js";
import {duet} from "../src/stage/duet.js";
import {rate,samplesPerFrame as step} from "../src/stage/cut.js";
import {unpack} from "../src/stage/project.js";
import {paceProject} from "../src/stage/pacing.js";
import {speechKeys,tempoFor} from "../src/stage/delivery.js";
import {recut,summary} from "../src/stage/commands.js";
import {active} from "../src/stage/timing.js";

const cast=[{name:"A",color:"#ffaa00",shape:"round"},{name:"B",color:"#55aa99",shape:"square"}];
const line=(text,actor=0)=>({actor,text,seconds:2,action:"jump"});
const story={title:"Morning",cast,background:"#100915",lines:[
  line("Ready?"),line("Almost.",1),{...line("Wait."),pause:.45},line("Now!",1)
]};
const at=t=>Math.round(t*rate);
function project(voices=true){
  const clips=voices?story.lines.map((l,i)=>new Int16Array(rate+i*61).fill(2000+i*700)):[];
  return duet(story,engine().compile(story,clips));
}

test("all spoken samples move with their captions and poses including non-frame-aligned turns",()=>{
  const src=project(), original=structuredClone(src);
  const old=unpack(src);
  for(const preset of ["fast","natural","slow"]){
    const paced=paceProject(src,{preset});
    const {mix,scene,frames}=unpack(paced);
    for(const [i,s] of scene.shots.entries()){
      const a=at(old.scene.shots[i].at),b=at(s.at),n=src.timing[i].body;
      assert.deepEqual(mix.subarray(b,b+n),old.mix.subarray(a,a+n));
      assert.equal(scene.overlays[i].at,s.at);
      assert.equal(scene.overlays[i].duration,s.duration);
      const keys=s.children[0].animate.find(x=>x.effectParam==="mouth").keyframes;
      assert.equal(keys[0].value,old.scene.shots[i].children[0].animate[1].keyframes[0].value);
      assert.equal(keys.at(-1).value,0);
    }
    for(let n=0;n<frames;n++){
      const t=n*step/rate;
      assert.equal(scene.shots.filter(s=>active(s,t)).length,1);
      assert.equal(scene.overlays.filter(s=>active(s,t)).length,1);
    }
  }
  assert.deepEqual(src,original);
  assert.equal(paceProject(src,{preset:"natural"}).pcm,src.pcm);
});
test("presets distinguish questions, replies, authored pauses and exact line direction",()=>{
  const src=project();
  const fast=paceProject(src,{preset:"fast"}),slow=paceProject(src,{preset:"slow"});
  assert.ok(fast.scene.end<src.scene.end && slow.scene.end>src.scene.end);
  assert.ok(fast.pacing.lines[0].pauseMs>fast.pacing.lines[1].pauseMs);
  assert.equal(fast.pacing.lines[2].pauseMs,450);
  assert.equal(slow.pacing.lines[2].pauseMs,450);
  const directed=paceProject(src,{preset:"fast",lines:[{line:1,preset:"natural"},{line:3,pauseMs:750}]});
  assert.equal(directed.pacing.lines[0].pauseMs,120);
  assert.equal(directed.pacing.lines[2].pauseMs,750);
  assert.equal(directed.pacing.lines[2].protectedPause,false);
});
test("silent drafts respect reading time, and changing presets does not compound edits",()=>{
  const src=project(false);
  const fast=paceProject(src,{preset:"fast"});
  const slow=paceProject(fast,{preset:"slow"});
  assert.ok(fast.pacing.lines[0].body<2 && slow.pacing.lines[0].body>2);
  assert.deepEqual(slow.scene,paceProject(src,{preset:"slow"}).scene);
  const reset=paceProject(slow,{preset:"natural"});
  assert.equal(reset.pcm,src.pcm);
  assert.equal(reset.scene.end,src.scene.end);
  assert.deepEqual(reset.scene.shots[0],src.scene.shots[0]);
});
test("older snapshots only relinquish digital silence, preserving the reveal and its motion",()=>{
  const p=project();
  delete p.timing;
  const overlay=p.scene.overlays[0];
  overlay.children.unshift({kind:"rect"});
  const layer=p.scene.shots[1].children[0];
  layer.animate.push({effectParam:"push",keyframes:[{at:0,value:0},{at:1,value:1}]});
  layer.animate.push({effectParam:"tilt",keyframes:[{at:0,value:0},{at:.25,value:.2}]});
  const result=paceProject(p,{preset:"fast"});
  assert.equal(result.pacing.lines[0].role,"reveal");
  assert.equal(result.scene.shots[0].duration,p.scene.shots[0].duration);
  assert.equal(result.pacing.lines[2].pauseMs,450);
  const curves=result.scene.shots[1].children[0].animate;
  assert.ok(curves.at(-1).keyframes[1].at<.25);
  assert.ok(curves.at(-2).keyframes[1].at<1);
  assert.equal(paceProject(result,{preset:"natural"}).pcm,p.pcm);
});
test("rejects ambiguous direction, speech in planned padding and trim-first edits",()=>{
  const p=project();
  for(const lines of [[{line:2}],[{line:3,pauseMs:-1}],[{line:5,preset:"fast"}],
    [{line:1,pauseMs:20},{line:1,pauseMs:99}]]){
    assert.throws(()=>paceProject(p,{preset:"fast",lines}));
  }
  const clipped=recut(p,[[.5,2.5]]);
  assert.equal(summary(unpack(clipped)).canPace,false);
  assert.throws(()=>paceProject(clipped,{preset:"slow"}),/before trimming/);
  p.timing[0].body-=100;
  assert.throws(()=>paceProject(p,{preset:"fast"}),/separate/);
});
test("adaptive selection protects short replies, fast talkers, reveals and endings",()=>{
  assert.equal(tempoFor("fast","exchange","Okay.",.8),1);
  assert.equal(tempoFor("fast","exchange","One two three four five six",1.01),1);
  assert.equal(tempoFor("fast","reveal","Look up.",2.2),1);
  assert.equal(tempoFor("fast","closing","Good night.",2),1);
  assert.ok(tempoFor("fast","question","Is anyone home?",2)>1);
  assert.ok(tempoFor("slow","exchange","One two three four five six",1.1)<1);
});
test("recomputed motion follows audio at the new frame phase and closes during a hold",()=>{
  const pcm=new Int16Array(4000).fill(7000,1600,3200);
  const keys=speechKeys(pcm,400,"mouth");
  assert.equal(keys[0].at,400/rate);
  assert.equal(keys[0].value,0);
  assert.equal(keys[2].value,1);
  assert.equal(keys.at(-1).value,0);
  assert.equal(speechKeys(pcm,400,"bnc")[2].value,.22);
});
test("120 ms of explicit silence is protected even when it matches the default",()=>{
  const edited=structuredClone(story);
  edited.lines[1].pause=.12;
  const snapshot=duet(edited,engine().compile(edited));
  assert.equal(paceProject(snapshot,{preset:"fast"}).pacing.lines[1].pauseMs,120);
  assert.equal(paceProject(snapshot,{preset:"slow"}).pacing.lines[1].pauseMs,120);
});
test("no additional time-stretch passes on a modified take",()=>{
  const p=project();
  p.pacing={voiceModified:true};
  assert.equal(summary(unpack(p)).canPace,false);
  assert.throws(()=>paceProject(p,{preset:"slow"}),/original uncut/);
});

import {test} from "node:test";
import assert from "node:assert/strict";
import {engine} from "../src/engine.js";
import {planVoices,quote} from "../src/voice.js";
import {page} from "../src/page.js";
const {compile,validate,rate}=engine();
const line={actor:0,action:"jump",text:"A train!",seconds:1,pause:0};
const project=()=>({title:"Train",background:"#aacc00",cast:[{name:"A",color:"#aaaaaa",shape:"round"},
  {name:"B",color:"#112233",shape:"square"}],lines:[{...line},{...line,actor:1}]});

test("clips override the draft length without repeating rounded frame errors",()=>{
  const p=project();
  p.lines=Array.from({length:60},()=>line);
  const t=compile(p,p.lines.map(()=>new Int16Array(12001)));
  assert.equal(t.cues[59].start,59*12001);
  assert.equal(t.frames,901);
  assert.equal(t.mix.length,t.frames*800);
});
test("no speech leakage into the next actor or pause",()=>{
  const p=project();
  p.lines[0].pause=.1;
  const t=compile(p,[new Int16Array(rate).fill(8100),new Int16Array(rate)]);
  assert.equal(t.state(29).mouth,1);
  assert.equal(t.state(30).active,false);
  assert.equal(t.state(30).mouth,0);
  assert.equal(t.state(33).c.actor,1);
  assert.equal(t.state(33).mouth,0);
  assert.deepEqual(t.state(29),t.state(29));
});
test("a quiet lead-in and a silent draft keep mouths closed",()=>{
  const t=compile(project(),[new Int16Array(rate).fill(5000,12000)]);
  assert.equal(t.state(7).mouth,0);
  assert.equal(t.state(19).mouth,1);
  assert.equal(t.state(36).mouth,0);
});
test("input boundaries reject unsupported speakers, durations, files and voices",()=>{
  for(const field of [{actor:2},{seconds:-1},{action:"fly"},{pause:4},{audio:"../file.wav"},{audio:"https://site.test/a.mp3"}]){
    const p=project();Object.assign(p.lines[0],field);assert.throws(()=>validate(p));
  }
  const p=project();p.cast[0].voiceId="../bad";assert.throws(()=>validate(p));
  assert.throws(()=>compile(project(),[new Int16Array(21*rate)]));
});
test("voice requests deduplicate identical takes but separate actors and changed dialogue",()=>{
  const p=project();p.cast.forEach(a=>a.voiceId="myvoice");
  const plan=()=>planVoices(p,"cache");
  assert.equal(plan().requests.length,1);
  p.lines[1].text="Another train";assert.equal(plan().requests.length,2);
  p.lines[1].text=line.text;p.cast[1].voiceId="second";assert.equal(plan().requests.length,2);
  p.lines[1].audio="own.wav";assert.equal(plan().requests.length,1);
});
test("project data cannot select a cache path",()=>{
  const p=project();p.lines[0].cacheFile="/outside/file";
  assert.throws(()=>validate(p));
  assert.equal(planVoices(p,"cache").lines[0].cacheFile,undefined);
});
test("a script tag in dialogue remains text in the portable page",()=>{
  const p=project();p.lines[0].text="</script><script>1</script>";
  const html=page(p,[]);
  assert.equal(html.split("</script>").length,3);
  assert.equal(html.includes("https://"),false);
  new Function(html.split("<script>")[1].split("</script>")[0]);
});

test("a quote alone never authorizes voice generation",()=>{
  const jobs=[{body:{text:"Hello!"}},{body:{text:"Hi"}}];
  assert.deepEqual(quote(jobs),{total:8,approved:false});
  assert.deepEqual(quote([],100),{total:0,approved:false});
  assert.throws(()=>quote(jobs,7));
  assert.throws(()=>quote(jobs,NaN));
  assert.equal(quote(jobs,8).approved,true);
});
test("reject one oversized timeline even with individually valid lines",()=>{
  const p=project();p.lines=Array.from({length:10},()=>({...line,seconds:20}));
  assert.throws(()=>compile(p),/three minutes/);
});

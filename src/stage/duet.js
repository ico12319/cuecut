import {readFileSync} from "node:fs";
import {pack} from "./project.js";
import {rate,samplesPerFrame} from "./cut.js";

function rgb(hex) {
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
}

export function duet(story,timeline) {
  const [a,b=a]=story.cast;
  const [redA,greenA,blueA]=rgb(a.color),[redB,greenB,blueB]=rgb(b.color);
  const [bgR,bgG,bgB]=rgb(story.background);
  const params={redA,greenA,blueA,redB,greenB,blueB,bgR,bgG,bgB,
    pair:story.cast.length-1,formA:Number(a.shape==="round"),formB:Number(b.shape==="round")};
  const scene={shader:readFileSync(new URL("./duet.glsl",import.meta.url),"utf8"),
    shots:[],scenes:[],overlays:[],end:timeline.mix.length/rate};
  const {cues}=timeline;
  for(const [i,c] of cues.entries()){
    const at=c.start/rate, end=(cues[i+1]?.start??timeline.mix.length)/rate, duration=end-at;
    const focus=Number(!params.pair || (i>0 && i%3!==0));
    const v={...params,focus,actor:c.actor,age:0,mouth:0};
    for (const action of ["nod","shake","surprise","jump"])v[action]=Number(c.action===action);
    const keyframes=[];
    for(let n=Math.ceil(c.start/samplesPerFrame);n* samplesPerFrame<Math.round(end*rate);n++){
      keyframes.push({at:n*samplesPerFrame/rate-at,value:timeline.state(n).mouth});
    }
    if(!keyframes.length)throw Error("Recording too short to show a frame for line "+(i+1));
    const animate=[
      {property:"effectParam",effectParam:"age",from:0,to:duration,duration},
      {property:"effectParam",effectParam:"mouth",keyframes}
    ];
    scene.scenes.push([at,end,"3d",story.cast[c.actor].name+(focus?" · close":" · wide")]);
    scene.shots.push({kind:"frame",at,duration,children:[
      {kind:"rect",effects:[{kind:"shader",params:v}],animate}
    ]});
    const fontSize=c.text.length>68?48:60;
    const text={kind:"text",x:85,width:910,y:1320,align:"center",fontFamily:"Inter",
      fontWeight:800,fontSize,lineHeight:1.13,color:"#ffffff",shadow:{color:"#14182c",blur:10,y:4},children:[c.text]};
    scene.overlays.push({kind:"frame",at,duration,children:[
      {...text,y:180,fontSize:38,color:story.cast[c.actor].color,children:[story.cast[c.actor].name.toUpperCase()]},text
    ]});
  }
  const snapshot=pack(story.title,scene,[[0,scene.end]],timeline.mix);
  snapshot.timing=cues.map((c,i)=>({
    body:c.end-c.start, gap:(cues[i+1]?.start??timeline.mix.length)-c.end,
    actor:c.actor, voiced:c.voiced, locked:c.pause!==undefined
  }));
  return snapshot;
}

export function editor(project, encoded, core, draw) {
  const el=id=>document.getElementById(id);
  const {fps,rate,compile,actions}=core;
  const clips=encoded.map(s=>s?new Int16Array(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer):null);
  const canvas=el("stage");
  let timeline, pos=0, ctx, voice, playing=false, origin, raf, rows=[];
  const message=t=>el("message").textContent=t;
  function show(n){
    pos=Math.max(0,Math.min(timeline.frames-1,Math.floor(n)));
    const state=timeline.state(pos);
    draw(canvas,project,state);
    el("seek").value=pos;
    el("clock").textContent=(pos/fps).toFixed(2)+" / "+(timeline.frames/fps).toFixed(2)+" s";
    rows.forEach((row,i)=>row.classList.toggle("active",i===state.c.index));
  }
  function stop(){
    playing=false; cancelAnimationFrame(raf);
    if(voice){voice.stop();voice=null;}
    el("play").textContent="▶ Play";
  }
  function tick(){
    if(!playing)return;
    const n=(ctx.currentTime-origin)*fps;
    show(n);
    if(n>=timeline.frames)stop();else raf=requestAnimationFrame(tick);
  }
  el("play").onclick=async()=>{
    if(playing)return stop();
    ctx??=new AudioContext(); await ctx.resume();
    if(pos===timeline.frames-1)pos=0;
    const audio=ctx.createBuffer(1,timeline.mix.length,rate);
    const dst=audio.getChannelData(0);
    timeline.mix.forEach((v,i)=>dst[i]=v/32768);
    voice=ctx.createBufferSource();voice.buffer=audio;voice.connect(ctx.destination);
    origin=ctx.currentTime-pos/fps;
    voice.start(0,pos/fps);playing=true;el("play").textContent="Ⅱ Pause";tick();
  };
  el("seek").oninput=e=>{stop();show(+e.target.value);};
  function field(row,kind,value,title,change,options){
    const input=document.createElement(options?"select":"input");
    if(options)options.forEach(([val,label])=>input.add(new Option(label,val)));
    else input.type=kind;
    input.title=title;input.setAttribute("aria-label",title);input.value=value;
    if(kind==="number"){input.min=".3";input.max="20";input.step=".1";}
    input.onchange=()=>change(input.value);
    row.append(input);return input;
  }
  function button(row,title,fn){
    const b=document.createElement("button");b.textContent=title;b.onclick=fn;row.append(b);
  }
  function update(p,sounds,index=0){
    stop();
    let result;
    try{result=compile(p,sounds);}
    catch(e){refresh();message(e.message);return;}
    project=p;clips.splice(0,clips.length,...sounds);timeline=result;
    el("seek").max=timeline.frames-1;
    refresh();show(Math.ceil(timeline.cues[index].start/core.step));
    const total=clips.filter(Boolean).length;
    message(total?total+" voiced lines · Save recordings beside the project JSON.": "Silent draft · Add a recording to animate a speaking mouth.");
  }
  function edit(i,fn){
    const copy=structuredClone(project), sounds=clips.slice();
    fn(copy,sounds);update(copy,sounds,i);
  }
  function refresh(){
    el("title").value=project.title;el("bg").value=project.background;
    el("cast").replaceChildren();el("rows").replaceChildren();rows=[];
    project.cast.forEach((a,i)=>{
      const row=document.createElement("div");row.className="actor";el("cast").append(row);
      for(const key of ["color","name","shape"]){
        field(row,key==="color"?"color":"text",a[key],"Actor "+(i+1)+" "+key,
          value=>edit(0,p=>p.cast[i][key]=value),key==="shape"?[["round","Round"],["square","Square"]]:null);
      }
    });
    project.lines.forEach((l,i)=>{
      const row=document.createElement("section");rows.push(row);el("rows").append(row);
      const top=document.createElement("div");top.className="strip";row.append(top);
      button(top,(timeline.cues[i].start/rate).toFixed(2)+"s",()=>{stop();show(Math.ceil(timeline.cues[i].start/core.step));});
      const set=(key,v)=>edit(i,(p,s)=>{
        const line=p.lines[i];line[key]=v;
        if(key==="text"||key==="actor"){delete line.audio;s[i]=null;}
      });
      field(top,"",l.actor,"Speaker",v=>set("actor",+v),project.cast.map((a,j)=>[j,a.name]));
      field(top,"",l.action,"Gesture",v=>set("action",v),actions.map(x=>[x,x]));
      const duration=field(top,"number",clips[i]?(clips[i].length/rate).toFixed(2):l.seconds,"Seconds",v=>set("seconds",+v));
      duration.disabled=!!clips[i];
      const audio=document.createElement("input");audio.type="file";audio.accept="audio/*";
      audio.onchange=async()=>{
        const file=audio.files[0];if(!file)return;
        const before=project;
        try{
          const decoder=new OfflineAudioContext(1,1,rate);
          const data=await decoder.decodeAudioData(await file.arrayBuffer());
          if(project!==before)return message("Project changed. Choose the recording again.");
          const pcm=Int16Array.from(data.getChannelData(0),v=>Math.round(Math.max(-1,Math.min(1,v))*32767));
          edit(i,(p,s)=>{s[i]=pcm;p.lines[i].audio=file.name;});
        }catch(e){message("Cannot decode that file. Try a mono WAV.");}
      };
      button(top,clips[i]?"Detach":"+ Voice",()=>clips[i]?edit(i,(p,s)=>{delete p.lines[i].audio;s[i]=null;}):audio.click());
      if(project.lines.length>1)button(top,"×",()=>edit(Math.max(0,i-1),(p,s)=>{p.lines.splice(i,1);s.splice(i,1);}));
      field(row,"text",l.text,"Dialogue",v=>set("text",v)).maxLength=100;
    });
  }
  el("add").onclick=()=>edit(project.lines.length,(p,s)=>{
    p.lines.push({actor:p.lines.length%p.cast.length,text:"New line",action:"nod",seconds:2});s.push(null);
  });
  el("bg").onchange=e=>edit(0,p=>p.background=e.target.value);
  el("title").onchange=e=>edit(0,p=>p.title=e.target.value);
  function download(name,content,type){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([content],{type}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  el("save").onclick=()=>download("story.json",JSON.stringify(project,null,2),"application/json");
  el("portable").onclick=()=>{
    stop();
    const sounds=clips.map(pcm=>{
      if(!pcm)return null;
      const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength);
      let raw="";
      for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
      return btoa(raw);
    });
    const copy=document.documentElement.cloneNode(true);
    copy.querySelector("#data").textContent=JSON.stringify([project,sounds]).replaceAll("<","\\u003c");
    copy.querySelector("#rows").replaceChildren();
    copy.querySelector("#cast").replaceChildren();
    download("story.html","<!doctype html>"+copy.outerHTML,"text/html");
  };
  el("open").onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      const data=JSON.parse(await f.text());core.validate(data);
      update(data,data.lines.map(()=>null));
      if(data.lines.some(l=>l.audio))message("JSON opened silently. Reattach recordings or use the CLI preview.");
    }catch(err){message(err.message);}
    e.target.value="";
  };
  update(project,clips.slice());
  // Frame export is driven by frame number rather than interactive playback.
  window.cuecutFrame=n=>{
    if(canvas.width!==1080){canvas.width=1080;canvas.height=1920;}
    draw(canvas,project,timeline.state(n));
    return canvas.toDataURL("image/jpeg",.96).split(",")[1];
  };
}

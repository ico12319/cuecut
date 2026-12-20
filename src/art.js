// Frame functions depend only on the sampled time. Seeking never changes a pose.
export function draw(canvas, project, frame) {
  const g=canvas.getContext("2d"), {c,elapsed,time,mouth,active}=frame;
  const ink="#121729", white="#fffaf1", cast=project.cast;
  g.setTransform(canvas.width/540,0,0,canvas.height/960,0,0);
  function box(x,y,w,h,r,fill,line=0) {
    g.beginPath(); g.roundRect(x,y,w,h,r); g.fillStyle=fill; g.fill();
    if(line){g.lineWidth=line;g.strokeStyle=ink;g.stroke();}
  }
  function oval(x,y,w,h,fill) {
    g.fillStyle=fill; g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
  }
  function label(text,x,y,size,color,width) {
    g.fillStyle=color; g.textAlign="center";g.font="bold "+size+"px Arial,sans-serif";
    g.fillText(text,x,y,width);
  }
  const sky=g.createLinearGradient(0,0,0,700);
  sky.addColorStop(0,project.background); sky.addColorStop(.7,"#725ca1");sky.addColorStop(1,"#f59982");
  box(0,0,540,960,0,sky);
  for(let i=0;i<53;i++) oval(i*233%550,i*i*47%440,1.7,1.7,"#ffffff88");
  oval(386,234,61,61,"#fff4cc");
  for(let k=0;k<2;k++) for(let i=0;i<12;i++){
    const x=(i*64+768-(time*(k+1)*5)%768)%768-75, y=326+86*k+i*43%123;
    box(x,y,63,350,2,k?"#343056":"#56497b");
    for(let j=0;j<12;j++)if((i*3+j*5)%7<4)box(x+8+j%3*17,y+14+Math.floor(j/3)*23,9,12,2,"#ffcf9c88");
  }
  box(0,604,540,356,0,ink); box(0,604,540,7,0,"#aba6e0");
  box(22,39,496,60,30,"#10152caa");
  label(project.title.toUpperCase(),270,78,22,white,438);
  function character(person,i) {
    const speaking=active && i===c.actor;
    const age=speaking?elapsed:10;
    const action=c.action;
    const u=Math.min(1,age/.56);
    const jump=action==="jump" ? 280*u*(1-u):0;
    const shock=action==="surprise" && age<.55;
    const lean=action==="shake"?Math.sin(4*Math.PI*u)*.14:0;
    const nod=action==="nod" ? 13*Math.sin(u*Math.PI)**2:0;
    const x=cast.length===1?270:143+i*254;
    const face=cast.length===1?0:i===0?1:-1;
    const blink=(time+1.23*i)%3.5>3.38 && !shock;
    const y=504-jump+nod+Math.sin(time*3+i)*3;
    const color=person.color;
    g.save();g.translate(x,0);
    oval(0,641,99-jump*.35,14,"#070b1a99");
    for(const side of [-1,1]){
      box(side*42-10,y+65,20,60,10,ink);
      box(side*42-22,y+114,44,21,10,color,5);
    }
    g.translate(0,y);g.rotate(lean);
    const pulse=speaking?1+.045*Math.exp(-age*7)+.025*mouth:1;
    g.scale(pulse,pulse);
    for(const side of [-1,1]){
      const raised=shock||jump>10||(speaking && side===1 && action==="nod");
      g.save();g.translate(side*86,23);g.rotate(side*(raised?-2.45:-.45));
      box(-14,-4,28,65,14,color,6);g.restore();
    }
    const r=person.shape==="round"?98:47;
    box(-99,-102,198,202,r,color,7);
    box(-74,-79,148,151,r,"#ffffff20");
    for(const side of [-1,1]){
      const ex=side*37;
      oval(ex,-11,25,blink?3:shock?37:30,white);
      oval(ex+face*6,-10,11,blink?3:17,ink);
      if(!blink) oval(ex+face*6+3,-16,3,4,white);
      box(ex-13,shock?-67:-54,26,6,3,ink);
      oval(ex*1.52,25,12,5,"#d7465044");
    }
    const open=mouth*(speaking?1:0);
    if(open>.03 || (shock && !c.voiced)){
      const h=7+open*14;oval(0,42,18,h,ink);oval(0,42+h*.48,10,h*.34,"#ff8591");
    }else{
      g.beginPath();g.moveTo(-14,38);g.quadraticCurveTo(0,51,14,38);
      g.strokeStyle=ink;g.lineWidth=5;g.stroke();
    }
    g.restore();
  }
  cast.forEach(character);
  const speaker=cast[c.actor];
  box(172,684,196,40,20,speaker.color);
  label(speaker.name,270,712,23,ink,172);
  const words=c.text.trim().split(/\s+/u);
  let rows=[],line="";
  g.font="bold 38px Arial,sans-serif";
  for (const word of words){
    const next=line?line+" "+word:word;
    if(line && g.measureText(next).width>460){rows.push(line);line=word;}
    else line=next;
  }
  rows.push(line);
  const size=Math.min(38,Math.floor(153/rows.length));
  rows.forEach((s,i)=>label(s,270,753+size*.7+i*size*1.12,size,white,458));
}

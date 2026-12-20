// Two enamel robots on a midnight soundstage. Distances are in world units.
float roundedBox(vec3 p,vec3 halfSize,float radius){
  vec3 q=abs(p)-halfSize;
  return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-radius;
}
vec2 nearer(vec2 a,vec2 b){return a.x<b.x?a:b;}
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

vec2 bot(vec3 p,float id,float x,float roundness) {
  float speak=1.0-step(.5,abs(id-u_actor));
  float t=clamp(u_age*1.7,0.,1.);
  float beat=sin(t*3.141593)*speak;
  float lift=beat*u_jump*.33;
  p-=vec3(x,.86+lift+.018*sin(u_time*3.+id*1.7),0.);
  p.xz=spin(x*.26+u_shake*beat*.39*sin(t*12.566)+.035*sin(u_time*2.))*p.xz;
  p.xy=spin(.04*sin(u_time*2.+id)+.11*u_surprise*beat)*p.xy;
  vec3 feet=p;
  feet.x=abs(feet.x)-.185;
  vec2 hit=vec2(roundedBox(feet-vec3(0.,-.724,.06),vec3(.074,.015,.11),.108),1.+id);
  hit=nearer(hit,vec2(roundedBox(p-vec3(0.,-.485,0.),vec3(.155,.062,.105),.139),1.+id));
  vec3 hand=p;
  hand.x=abs(hand.x)-.428-.072*beat;
  hand.y+=.46-.31*beat;
  hit=nearer(hit,vec2(length(hand)-.109,1.+id));
  p.yz=spin(-.09+.29*beat*u_nod)*p.yz;
  float r=mix(.148,.345,roundness);
  hit=nearer(hit,vec2(roundedBox(p,vec3(.5,.4,.37)-r,r),1.+id));
  hit=nearer(hit,vec2(roundedBox(p-vec3(0.,.464,0.),vec3(.008,.066,.008),.021),3.));
  hit=nearer(hit,vec2(length(p-vec3(0.,.57,0.))-.072,4.+id));
  hit=nearer(hit,vec2(roundedBox(p-vec3(0.,0.,.287),vec3(.26,.108,.028),.122),3.));
  float blink=smoothstep(.02,.085,abs(fract((u_time+id*.66+.5)*.37)-.5));
  vec3 eyes=p-vec3(0.,.055,.44);
  eyes.x=abs(eyes.x)-.147;
  hit=nearer(hit,vec2(roundedBox(eyes,vec3(.013,blink*(.058+.029*beat*u_surprise),.003),.028),4.+id));
  float level=speak*u_mouth;
  hit=nearer(hit,vec2(roundedBox(p-vec3(0.,-.098,.442),vec3(.051-.019*level,.042*level,.003),.014),4.+id));
  return hit;
}
vec2 stageMap(vec3 p){
  vec2 h=bot(p,0.,-.67*u_pair,u_formA);
  if(u_pair>.5)h=nearer(h,bot(p,1.,.67,u_formB));
  return nearer(h,vec2(p.y,0.));
}
vec3 normalAt(vec3 p){
  vec2 e=vec2(.0015,0.);
  float d=stageMap(p).x;
  return normalize(vec3(stageMap(p+e.xyy).x,stageMap(p+e.yxy).x,stageMap(p+e.yyx).x)-d);
}
vec4 pixel(vec2 screen){
  vec2 q=(screen-.5)*vec2(u_resolution.x/u_resolution.y,-1.);
  float pan=u_focus*(u_actor*2.-1.)*u_pair;
  vec3 origin=vec3(.50*pan+.12*sin(u_time*.67),1.22,4.35-.93*u_focus-.1*min(u_age,1.));
  vec3 target=vec3(.68*pan,.73+.06*u_focus,0.);
  vec3 ahead=normalize(target-origin);
  vec3 right=normalize(cross(ahead,vec3(0.,1.,0.)));
  vec3 ray=normalize(ahead*.87+right*q.x+cross(right,ahead)*q.y);
  vec3 base=vec3(u_bgR,u_bgG,u_bgB);
  vec3 color=mix(base,vec3(.45,.32,.61),.65*smoothstep(-.4,.32,ray.y));
  vec2 arc=vec2(ray.x,ray.y+.082);
  color+=vec3(.16,.3,.38)*exp(-65.*abs(length(arc)-.31));
  float dist=0.;
  vec2 hit;
  for(int i=0;i<78;i++){
    hit=stageMap(origin+dist*ray);
    if(hit.x<.00075 || dist>12.)break;
    dist+=hit.x;
  }
  if(dist<12. && hit.x<.00075){
    vec3 p=origin+ray*dist;
    vec3 n=normalAt(p);
    vec3 light=normalize(vec3(-.6,.9,.55));
    vec3 a=vec3(u_redA,u_greenA,u_blueA), b=vec3(u_redB,u_greenB,u_blueB);
    vec3 paint=hit.y<1.5?a:b;
    if(hit.y==3.)paint=vec3(.047,.063,.12);
    if(hit.y==0.){
      float dx=u_pair>.5?abs(p.x)-.67:p.x;
      float shade=exp(-6.*(dx*dx+p.z*p.z));
      paint=mix(base,vec3(.47,.39,.62),.42)*(1.-.86*shade);
      paint+=.085*exp(-48.*abs(length(p.xz)-1.55));
    }
    color=paint*(.48+.65*max(dot(light,n),0.));
    color+=vec3(.31,.28,.27)*pow(max(dot(normalize(light-ray),n),0.),52.);
    color+=vec3(.21,.33,.41)*pow(1.-clamp(dot(-ray,n),0.,1.),3.);
    if(hit.y>3.5)color=mix(hit.y==4.?a:b,vec3(1.),.62);
    color=mix(color,base,smoothstep(5.,12.,dist));
  }
  return vec4(color*(1.-.5*dot(q,q)),1.);
}

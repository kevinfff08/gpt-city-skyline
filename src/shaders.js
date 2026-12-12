export const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec3 centre;
layout(location=3) in vec3 size;
layout(location=4) in vec3 rgb;
layout(location=5) in vec4 data;
uniform mat4 vp;
uniform mat4 lightVP;
uniform float time;
out vec3 world, normal, base, local;
out vec4 shadow;
flat out float m,seed,rot;
void main(){
  float a=data.y;
  mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 p=pos*size;
  p.xz=r*p.xz;
  p.y+=pos.x*data.z;
  world=p+centre;
  normal=nor;
  normal.xz=r*nor.xz;
  m=data.x;seed=data.w;rot=a;base=rgb;
  local=(pos+.5)*size;
  shadow=lightVP*vec4(world,1.);
  gl_Position=vp*vec4(world,1.);
}`

export const depth=`#version 300 es
precision highp float;
void main(){}`

const atmosphere=`
uniform vec3 eye, sun;
uniform float day, time;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 q=floor(p);
  return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
}
float fbm(vec2 p) {
  return .54*noise(p)+.27*noise(p*2.07)+.13*noise(p*4.11)+.06*noise(p*8.32);
}
vec3 sky(vec3 dir) {
  float v=clamp(dir.y,0.,1.);
  float s=max(dot(dir,sun),0.);
  vec3 horizon=mix(vec3(.095,.153,.245),vec3(.821,.902,.961),day);
  vec3 blue=mix(vec3(.012,.033,.089),vec3(.235,.575,.867),day);
  horizon+=4.*day*(1.-day)*vec3(.485,.124,-.055);
  vec3 c=mix(horizon,blue,smoothstep(0.,1.,pow(v,.52)));
  c+=day*vec3(1.,.84,.59)*(.19*pow(s,8.)+.35*pow(s,140.)+1.5*pow(s,1800.));
  return c;
}
`
export const screen=`#version 300 es
precision highp float;
out vec2 uv;
void main() {
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
export const skyFrag=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform vec3 right,up,front;
`+atmosphere+`
void main(){
  vec3 v=normalize(front+right*(2.*uv.x-1.)+up*(2.*uv.y-1.));
  vec3 c=sky(v);
  vec2 q=v.xz/(max(v.y,0.)+.065);
  float puff=fbm(q*1.7+time*.003)+.18*fbm(q*9.);
  c=mix(c,vec3(1.,.99,.97),.74*day*smoothstep(.55,.84,puff)*smoothstep(.015,.15,v.y));
  if(day<.1&&hash(floor(v.xy*980.))>.999)c+=.45;
  frag=vec4(c,1.);
}`
export const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world,normal,base,local;
in vec4 shadow;
flat in float m,seed,rot;
uniform sampler2DShadow shade;
uniform sampler2D mirror;
uniform vec2 resolution;
uniform int pass;
uniform float overlay;
out vec4 frag;
`+atmosphere+`
float visibility(vec3 n){
  vec3 q=shadow.xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.497)return 1.;
  q.z-=.000047+.000082*(1.-max(0.,dot(n,sun)));
  vec2 px=vec2(.55)/vec2(textureSize(shade,0));
  return .25*(texture(shade,q+vec3(-px,0))+texture(shade,q+vec3(px,0))+
    texture(shade,q+vec3(px.x,-px.y,0))+texture(shade,q+vec3(-px.x,px.y,0)));
}
void main(){
  if(pass==1 && world.y<-.15)discard;
  vec3 n=normalize(normal);
  vec3 delta=world-eye;
  float d=length(delta);
  vec3 view=delta/d;
  if(m==10.){frag=vec4(base,seed);return;}
  float vis=pass==1?1.:visibility(n);
  float diffuse=max(0.,dot(n,sun))*vis;
  vec3 reflection=reflect(view,n);
  vec3 albedo=base;
  vec3 emission=vec3(0.);
  float glass=0.;
  if(m==8.){
    vec2 q=world.xz*vec2(2.,5.);
    float wave=fbm(q+vec2(time*.62,time*-.7))-.5;
    float ripple=fbm(q*vec2(4.,7.)+vec2(-time*1.8,time*1.3))-.5;
    vec3 wn=normalize(vec3(wave*.36,1.,ripple*.45));
    vec3 r=reflect(view,wn);
    vec2 p=gl_FragCoord.xy/resolution;
    vec3 mir=texture(mirror,clamp(p+wn.xz*vec2(.12,.24)*clamp(28./d,.2,1.),.002,.998)).rgb;
    float fres=.33+.56*pow(1.-max(.0,-dot(view,wn)),3.);
    vec3 sea=mix(vec3(.018,.08,.14),vec3(.06,.385,.43),day)*(.66+.34*vis+.3*wave+.15*ripple);
    vec3 water=mix(sea,mir,fres);
    water+=mir*(1.-day)*.39;
    water+=day*vis*vec3(1.,.94,.82)*(.75*pow(max(0.,dot(r,sun)),120.)+.14*pow(max(0.,dot(r,sun)),16.));
    frag=vec4(mix(water,sky(view),smoothstep(36.,195.,d)*.9),1.);
    return;
  }
  if(m==9.||m==4.){
    vec2 p=world.xz;
    float t=fbm(p*.27);
    float grass=noise(p*19.);
    albedo=mix(vec3(.24,.425,.245),vec3(.634,.688,.405),t)*(.88+.22*grass);
    albedo=mix(albedo,vec3(.74,.71,.55),smoothstep(.04,.18,-world.y));
    if(world.y>.1)albedo=mix(albedo,vec3(.147,.303,.25)*(.6+.75*t),smoothstep(.05,2.6,world.y));
    if(m==4.)albedo*=base;
  }
  if(m==5.||m==12.) {
    vec2 p=world.xz;
    albedo*=.93+.13*hash(floor(p*132.))+.04*noise(p*6.);
    if(m==12.)albedo-=.04*step(.956,fract(p.x*4.));
  }
  if(m==6.)albedo*=.84+.26*noise(world.xz*26.+world.y*14.);
  if(m>0.&&m<=3.&&abs(n.y)<.45){
    float side=abs(n.x)>.6?local.z:local.x;
    if(abs(rot)>.8)side=abs(n.x)>.6?local.x:local.z;
    vec2 st=vec2(side*(m==2.?14.:10.),local.y*(m==2.?8.4:9.6));
    vec2 id=floor(st), f=fract(st);
    float rand=hash(id+seed);
    vec2 border=(m==2.?vec2(.043,.082):m==1.?vec2(.169,.161):vec2(.23,.23));
    vec2 aa=min(vec2(.28),fwidth(st)*.35);
    vec2 panes=smoothstep(border-aa,border+aa+.001,min(f,1.-f));
    float win=panes.x*panes.y;
    float band=m==2.?step(.85,fract(st.y*.25))*.10:0.;
    albedo*=1.-band;
    vec3 glazing=mix(vec3(.081,.143,.20),vec3(.535,.665,.733),clamp(.21+rand*.42+reflection.y*.53+world.y*.079,0.,1.));
    glazing*=.82+.26*hash(vec2(id.y,seed));
    if(m==2.)glazing=mix(glazing,base,.24);
    albedo=mix(albedo,glazing,win);
    glass=win*(m==2.?.93:.53);
    if(rand>.68)emission=mix(vec3(.9,.49,.2),vec3(1.,.88,.6),hash(id*2.))*win*(1.-day)*(.35+rand*.55);
    if(m==1.&&seed>.45)albedo*=.82+.18*smoothstep(.02,.25,f.y);
  }
  if(m==11.)glass=.7;
  if(m==12.&&n.y>.9){
    vec2 grout=fract(world.xz*11.);
    albedo*=.92+.08*smoothstep(.0,.065,min(grout.x,grout.y));
  }
  if(m==7.)emission=base*(.24+1.3*(1.-day));
  vec3 ambient=mix(vec3(.17,.245,.39),vec3(.49,.601,.76),day)*(.86+.14*n.y);
  vec3 lit=albedo*(ambient+diffuse*mix(vec3(.18,.27,.48),vec3(.85,.725,.525),day));
  if(glass>.01){
    float fres=pow(1.-abs(dot(n,view)),3.);
    vec3 env=mix(vec3(.10,.20,.253)*(.25+.75*day),sky(reflection),smoothstep(-.48,.26,reflection.y));
    float reflected=fbm(vec2(reflection.x+reflection.z,reflection.y)*3.+seed);
    env=mix(env,vec3(.82,.864,.876)*day,smoothstep(.51,.94,reflected)*.45);
    lit=mix(lit,env,glass*(.27+.49*fres));
    lit+=glass*vis*day*vec3(1.,.84,.62)*pow(max(dot(reflection,sun),0.),48.);
  }
  if(n.y>.99&&m<4.&&world.y>.09){
    lit*=.79+.062*noise(world.xz*19.);
  }
  if(m==5.){
    vec2 rel=fract(world.xz+.5)-.5;
    float lamp=exp(-dot(rel,rel)*5.2);
    lit+=(1.-day)*(.25+.75*lamp)*vec3(.44,.246,.076);
  }
  lit+=4.*day*(1.-day)*diffuse*albedo*vec3(.52,.16,-.09);
  lit+=emission;
  if(overlay>.5)lit=mix(lit,vec3(dot(lit,vec3(.27,.57,.16)))*vec3(.65,.78,.89),.73);
  float fog=1.-exp(-.000061*d*d);
  lit=mix(lit,mix(sky(view),vec3(.53,.735,.85)*(.22+.78*day),.33*smoothstep(48.,95.,d)*(1.-smoothstep(135.,195.,d))),min(.999,fog));
  frag=vec4(lit,1.);
}`

// Edge-aware depth obscurance and a small bloom kernel.
export const post=`#version 300 es
precision highp float;
uniform sampler2D frame,depthMap;
uniform vec2 resolution,clip;
in vec2 uv;
out vec4 frag;
float depthAt(vec2 p){
  float z=texture(depthMap,p).x;
  return clip.x*clip.y/(clip.y+z*(clip.x-clip.y));
}
void main(){
  vec2 px=1./resolution;
  vec3 c=texture(frame,uv).rgb;
  float d=depthAt(uv);
  float occ=0.;
  vec3 glow=vec3(0.);
  float radius=clamp(180./d,2.,14.);
  vec2 v=vec2(.707,.707);
  for(int i=0;i<8;i++){
    vec2 dir=v*px;
    v=mat2(.707,.707,-.707,.707)*v;
    float a=d-depthAt(uv+dir*radius);
    float b=d-depthAt(uv+dir*radius*.4);
    occ+=smoothstep(.025,.18,a)*(1.-smoothstep(.25,1.75,a))*.65+smoothstep(.012,.07,b)*(1.-smoothstep(.1,.66,b))*.35;
    glow+=max(vec3(0.),texture(frame,uv+dir*3.).rgb-.78);
  }
  c*=1.-occ*.044;
  c+=glow*.073;
  c=mix(vec3(dot(c,vec3(.23,.67,.10))),c,1.12);
  c=(c-.45)*1.062+.46;
  c*=1.-.23*dot(uv-.5,uv-.5);
  frag=vec4(c,1.);
}`

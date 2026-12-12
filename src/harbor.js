import { X,Z,key,N,bank,channel,width,hash,isRoad,clamp } from './world.js'

// The boardwalk follows built sections of shore road. Breaks are left at crossings.
export function promenade(m,city){
  for(const side of [-1,1]){
    const coast=x=>channel(x)+side*(width(x)-.05)
    for(let x=1;x<N-1;x++){
      const z=coast(x)
      if(![0,1,2].some(k=>isRoad(city.tiles[key(x,Math.round(z+side*k))])))continue
      if(isRoad(city.tiles[key(x,Math.round(z-side))]))continue
      const pt=(u,y,off=0)=>[u,y,coast(u)+side*off]
      for(const off of [-.25,.25]){
        const a=x+off-.25,b=x+off+.25
        m.bar(...pt(a,-.145),...pt(b,-.145),.36,0xc7c2ad,12,.32)
        m.bar(...pt(a,.035,.145),...pt(b,.035,.145),.024,0xe2e2da,0,.06)
      }
      m.box(...pt(x,.16,.095),.018,.27,.018,0x42525c)
      m.box(...pt(x,.3,.095),.055,.052,.055,0xffdf98,7)
      for(const q of [-.32,.28]){
        const a=x+q
        m.box(...pt(a,.12,-.073),.022,.23,.022,0x5d4635)
        m.leaf(...pt(a,.285,-.073),.237,.271,.234,0x597536,6)
        m.leaf(...pt(a+.048,.315,-.04),.205,.216,.21,0x779849,6)
      }
    }
  }
}
export function attraction(m,x,z,type){
  const white=0xe4e4d9
  if(type==='spire'){
    const drum=(y,h,w,c,mat=0)=>m.round(x,y+h*.5,z,w,h,w,c,mat)
    drum(0,.28,.96,0x426681,2)
    drum(.28,.07,.99,white)
    drum(.35,5.77,.36,0xb7b9b4)
    for(let s=0;s<6;s++){
      const a=s*Math.PI/3
      const u=Math.cos(a),v=Math.sin(a)
      m.bar(x+.34*u,.36,z+.34*v,x+.115*u,4.39,z+.115*v,.069,white)
      m.box(x+.182*u,3.22,z+.182*v,.018,5.36,.018,0x50b5d8,7)
    }
    for(let k=0;k<7;k++)drum(5.69+k*.067,.07,.48+k*.104,white)
    drum(6.16,.26,1.104,0x326f84,2)
    drum(6.43,.05,1.13,0x66d8ff,7)
    drum(6.48,.17,1.02,0x304c63,11)
    drum(6.65,.07,1.1,white)
    drum(6.72,.14,.8,0x375466,2)
    drum(6.86,.88,.315,white)
    drum(7.66,.081,.44,0x9ce7ff,7)
    m.cone(x,8.49,z,.223,1.58,.223,white)
    drum(9.09,.49,.035,white)
    drum(9.58,.06,.06,0xff6645,7)
    return 9.6
  }
  if(type==='wheel'){
    for(let j of [-1,1])for(let side of [-1,1])
      m.bar(x+j*.34,0,z+side*.22,x,1.19,z+side*.088,.062,white)
    m.box(x,.093,z,.83,.17,.58,0x7896a2,1)
    return 2.18
  }
  if(type!=='marina')return 0
  const side=z<channel(x)?-1:1
  const at=(u,v,y)=>[x+u,y,channel(x+u)+side*(width(x+u)+v)]
  m.box(x,.166,z,.8,.32,.62,white,2)
  m.roof(x,.406,z,.89,.18,.68,0x325671)
  const pier=clamp(width(x)*.32,1.03,2.22)
  m.bar(...at(0,-pier,-.055),...at(0,0,.019),.19,0xcba878,0,.055)
  m.bar(...at(-1.61,-pier,-.068),...at(1.61,-pier,-.068),.165,0xab967d,0,.074)
  for(let j=-4;j<=4;j++){
    if(j===0)continue
    const u=j*.327
    m.bar(...at(u-.146,-pier,-.063),...at(u-.146,-pier+.79,-.063),.048,0xcdba96,0,.046)
    for(const v of [-pier+.44,-pier-.47]){
      const l=.43+hash(171*j+x*2+Math.floor(v))*.29
      m.box(...at(u,v,-.11),.158,.106,l,white)
      m.box(...at(u,v,-.05),.113,.046,l*.65,0xb7956c)
      m.box(...at(u,v,-.008),.102,.045,l*.35,0x527687)
      m.box(...at(u,v,.029),.111,.025,l*.37,white)
      m.box(...at(u,v,l*.39),.012,l*.76,.012,white)
    }
  }
  return .5
}

export function observationWheel(m,x,z,time){
  const point=(angle,off)=>[x+Math.cos(angle)*.98,1.19+Math.sin(angle)*.98,z+off]
  for(let k=0;k<32;k++){
    const a=k*Math.PI/16+time*.147,b=a+Math.PI/16
    for(const s of [-.081,.081]){
      m.bar(...point(a,s),...point(b,s),.022,0xffddd7,7)
      if(!(k%2))m.bar(x,1.19,z+s,...point(a,s),.012,0xe8ecf1)
    }
    if(!(k%2)){
      const [u,y,v]=point(a,0)
      m.box(u,y-.041,v,.139,.14,.23,0xde6451)
      m.box(u,y-.017,v,.142,.066,.235,0x779fae,11)
      m.box(u,y+.028,v,.144,.025,.239,0xffd18d,7)
    }
  }
}

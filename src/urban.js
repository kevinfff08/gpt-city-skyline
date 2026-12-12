import { N,X,Z,COUNT,bank,channel,width,water,random,hash,clamp,zones,isRoad,colors,neighbors,capacity } from './world.js'
import { promenade,attraction } from './harbor.js'
import {Batch,tint,altitude} from './mesh.js'

const asphalt=0x53585d, pavement=0xb1b1a7
const treeColors=[0x527535,0x385d31,0x668734,0x456d34,0x719341,0x3c6229,0x698745,0x3a5e45]
const stone=[0xeee9d7,0xc3c3b8,0xe1d4c4,0xeae5df,0x9baab4,0xb1907c,0xc6b7a1,0xd0d9d8]
const steel=[0x376579,0x628597,0x437186,0x344e61,0x718d95,0x97b2b8,0x4c7178,0x345165]
const pick=(arr,r)=>arr[Math.floor(r()*arr.length)]
function tree(m,x,y,z,h,r,rich=false) {
  const w=h*(.48+r()*.27),c=pick(treeColors,r)
  if(rich)m.box(x,y+h*.25,z,.022,h*.5,.022,0x6e5540)
  m.leaf(x,y+h*.64,z,w,h*.78,w,c,6,r()*3)
  if(rich){
    for(let j=0;j<3;j++){
      const a=j*2+r()
      m.leaf(x+Math.sin(a)*w*.29,y+h*(.55+.24*r()),z+Math.cos(a)*w*.29,w*.65,h*.5,w*.68,tint(c,.9+r()*.3),6,a)
    }
  }
}
export function vegetation(city){
  const m=new Batch(),r=random(5831)
  for(let x=-42;x<148;x++)for(let z=-35;z<146;z++){
    const inside=x>=0&&x<N&&z>=0&&z<N,i=x+z*N
    if(inside&&city.tiles[i]||bank(x,z)<.3)continue
    const density=.48+.23*Math.cos(x*.31-z*.45)+.19*Math.cos(z*.8+x*.55)+.20*Math.sin(x*1.41+z*.31)
    const count=inside?Math.floor(density*4+hash(i)):Math.floor(density*2.9)
    for(let j=0;j<count;j++){
      const u=x+r()*.81-.4,v=z+r()*.81-.4,h=(inside?.26:.62)+r()*(inside?.35:.76)
      const y=altitude(u,v)
      if(y<-.04)continue
      if(!inside||r()<.23)m.cone(u,y+h*.33-.052,v,h*.59,h*1.09,h*.59,pick(treeColors,r),6)
      else tree(m,u,y-.052,v,h,r,true)
    }
  }
  return m
}
export const roadY=i=>water(i)?.112:.028
export function roadHeight(i,j,k){return roadY(i)*(1-k)+roadY(j)*k}
function road(m,f,city,i,r){
  const {tiles,net}=city,x=X(i),z=Z(i),avenue=tiles[i].type==='avenue'
  const w=avenue?.535:.335,y=roadY(i),bridge=water(i)
  const ways=net.adj[i], crossing=ways.length>2
  const half=w*.5
  if(!bridge)m.box(x,-.012,z,.998,.05,.998,0x99a282)
  m.box(x,y-.041,z,w+.133,.083,w+.133,pavement)
  m.box(x,y-.015,z,w,.04,w,asphalt,5)
  for(const j of ways) {
    const dx=X(j)-x,dz=Z(j)-z
    const a=Math.atan2(dz,dx)
    const slope=(roadY(j)-y)*.5
    const part=(b,l,v,off,h,w,color,mat=0,mesh=m)=>{
      const t=b+l*.5
      mesh.box(x+dx*t-dz*off,y+v+slope*t*2,z+dz*t+dx*off,l,h,w,color,mat,a,slope*l*2)
    }
    const wide=tiles[j].type==='avenue'&&avenue
    const size=wide?.535:.335
    part(0,.5,-.042,0,.083,size+.129,pavement)
    part(0,.501,-.0145,0,.04,size,asphalt,5)
    if(dx||dz) {
      const start=crossing?half+.034:0
      part(start,.5-start,.0067,0,.0025,.012,wide?0xe1b55a:0xe0dcae,0,f)
      if(wide)for(let s of [-1,1])for(let k=0;k<2;k++)if(!crossing||k)part(.095+.24*k,.108,.007,.132*s,.002,.009,0xe5e9e7,0,f)
      for(let s of [-1,1]){
        part(start,.50-start,.0069,s*(size/2-.018),.002,.009,0xd5d7d1,0,f)
        if(bridge)part(0,.5,-.005,s*(size/2+.055),.106,.025,0xdce1db)
      }
      if(crossing&&avenue)for(let k=-3;k<=3;k++)part(.315,.065,.008,k*.041,.003,.022,0xe3e4dd,0,f)
    }
  }
  if(crossing){
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const u=x+dx*(half+.065),v=z+dz*(half+.066)
      f.box(u,y+.151,v,.014,.3,.014,0x3e4548)
      f.box(u,y+.244,v,.036,.091,.035,0x272e33)
      f.box(u,y+.295,v,.054,.015,.054,0xffdf9a,7)
    }
  }
  if(bridge){
    if((x+z)%3===0)m.box(x,-.13,z,w*.61,.415,w*.66,0xada99a)
    return
  }
  if(!crossing){
    const along=ways.some(j=>Z(j)===z)
    for(let side of [-1,1]){
      const u=x+(along?-.27:.409)*side,v=z+(along?.409:-.27)*side
      if(r()<.79)tree(m,u,0,v,.24+r()*.14,r,true)
      else {
        f.box(u,.145,v,.012,.268,.012,0x525760)
        f.box(u,.28,v,.055,.02,.035,0xffe7a1,7)
      }
    }
  }
}
function crossings(m,city){
  const white=0xe3e3db
  for(const i of city.net.roads){
    if(!water(i))continue
    const dir=[N,1].find(d=>isRoad(city.tiles[i-d])&&!water(i-d)&&isRoad(city.tiles[i+d])&&water(i+d))
    if(!dir)continue
    let j=i
    while(water(j)&&isRoad(city.tiles[j])&&(dir===N||X(j)>0))j+=dir
    const length=(j-i)/dir
    if(length<7||!isRoad(city.tiles[j]))continue
    const across=dir===N
    const point=(d,h,w)=>[X(i)+(across?w:d),h,Z(i)+(across?d:w)]
    const size=city.tiles[i].type==='avenue'?.31:.215
    const height=Math.min(2.65,length*.155)
    for(let s of [-size,size]){
      for(const k of [Math.floor(length*.22),Math.ceil(length*.78)]){
        m.box(...point(k,height/2-.08,s),.098,height+.34,.125,white)
        m.box(...point(k,height+.09,s),.12,.043,.14,0xff9163,7)
        if(s>0)for(const h of [height*.6,height*.95])m.bar(...point(k,h,-size),...point(k,h,size),.079,white)
      }
      const u=Math.floor(length*.22),v=Math.ceil(length*.78)
      const cable=t=>.22+(height-.21)*(t<u?(t+1)/(u+1):t>v?(length-t)/(length-v):.16+.84*((2*t-u-v)/(v-u))**2)
      for(let k=-1;k<length;k+=.5){
        m.bar(...point(k,cable(k),s),...point(k+.5,cable(k+.5),s),.033,white)
        if(k>=0&&k<length)m.box(...point(k,(cable(k)+.13)*.5,s),.014,cable(k)-.13,.014,white)
      }
    }
  }
}
function house(m,f,x,z,r){
  const w=.35+r()*.29,d=.36+r()*.21,h=r()<.65?.195:.29
  const color=pick(stone,r),roof=pick([0x785147,0x4a5157,0x974d38,0x585865,0x383c42,0x776d5b],r)
  m.box(x,h*.5,z,w,h,d,color,3,0,0,r())
  m.roof(x,h+.074,z,w+.06,.16,d+.06,roof)
  m.box(x-.22,.079,z+.15,.2,.15,.29,color,3)
  m.roof(x-.22,.188,z+.15,.24,.081,.33,roof,0,0,r())
  f.box(x+.1,h+.071,z-.08,.046,.18,.052,0x93634c)
  f.box(x-.197,.01,z+.356,.213,.012,.285,0xaaaca9)
  f.box(x-.21,.054,z+.376,.071,.069,.141,pick(stone,r))
  f.box(x+.075,.063,z+d*.5,.064,.122,.021,0x675045)
  f.box(x+.075,.135,z+d*.5+.025,.124,.017,.105,0xbdb49b)
  f.box(x+.075,.011,z+.368,.111,.013,.26,0xc1c0a9)
  for(const j of [-1,1]){
    f.box(x+j*.47,.039,z,.031,.074,.94,0x66843b,6)
    f.box(x+j*.31,.042,z-.462,.29,.081,.042,0x587138,6)
  }
  tree(m,x+.34,0,z+.28,.31+r()*.17,r,true)
  tree(m,x-.32,0,z-.29,.35+r()*.19,r,true)
  return h+.17
}
function tower(m,f,x,z,r,type,level){
  let w=.5+r()*.29,d=.5+r()*.31
  const office=type==='office', shop=type==='shop'
  const h=(shop?.21:office?.70:.44)*[0,1,1.85,3.5,6.7][level]*(.72+r()*.68)
  const wall=pick(stone,r),glass=pick(steel,r),mat=office?2:1
  const colour=office?glass:wall
  const seed=r(),style=Math.floor(r()*7)
  const base=shop?.14:.225
  m.box(x,base*.5,z,.86,base,.855,shop?pick([0xbd8368,0xf1d9ab,0xd0d0c4],r):wall,3,0,0,r())
  m.box(x,base+.009,z,.878,.025,.876,shop?pick([0xbb493a,0x3b7f8d,0xe3a143],r):0xc1c8c6)
  if(h<base+.03)return base+.03
  const round=office&&style===1
  const body=(y,H,w,d,c,b=mat)=>{
    if(round)m.round(x,y+H*.5,z,w,H,d,c,b,0,0,seed)
    else m.box(x,y+H*.5,z,w,H,d,c,b,0,0,seed)
  }
  const step=style===2||style===5
  const levels=step&&h>1.35?3:1
  for(let k=0;k<levels;k++){
    const sy=base+(h-base)*k/levels,H=(h-base)/levels
    body(sy,H,w,d,colour)
    body(sy+H,.033,w+.031,d+.031,office?0x81929d:pick([0xada499,0xd2cfc5,0xb8c3ce,0x9a9995],r),0)
    if(style===0||style===4||style===6){
      for(const s of [-1,1])for(const t of [-1,1]){
        f.box(x+s*w*.48,sy+H*.5,z+t*d*.48,.046,H+.06,.046,style===0?wall:0xe4e2d9)
      }
      if(h>1){
        f.box(x,sy+H*.5,z,w*.19,H+.12,d+.02,office?0xadc1c8:glass,office?0:2)
      }
    }
    if(style===3||!office&&style===1){
      for(let j=.185;j<H;j+=.245)f.box(x,sy+j,z,w+.045,.023,d+.049,0xcfd1cd)
    }
    if(step){w*=.8;d*=.8}
  }
  if(h>1.3&&style===5){
    body(h,.16,w*.8,d*.8,glass,2);body(h+.16,.13,w*.46,d*.46,wall,0)
    m.box(x,h+.46,z,.02,.5,.02,0xc7c8c9)
    m.box(x,h+.72,z,.03,.03,.03,0xff6655,7)
  }else{
    body(h+.02,.071,w*.44,d*.48,0x8f979a,0)
    if(office&&level===4){
      f.box(x+.061,h+.23,z,.017,.41,.017,0xc0c5cb)
      f.box(x+.061,h+.45,z,.025,.027,.025,0xff5141,7)
    }
  }
  for(let k=0;k<3;k++)f.box(x-w*.27,h+.057,z+(k-1)*.087,.084,.062,.057,0xa8b3b8)
  if(!round){
    for(const s of [-1,1]){
      f.box(x+s*w*.492,h+.046,z,.017,.075,d,0xc3c5be)
      f.box(x,h+.046,z+s*d*.492,w,.075,.017,0xbebfb5)
    }
    if(level>1||shop){
      f.box(x+.197,h+.067,z-.08,.16,.047,.25,0x4a6577,11)
      for(let j=0;j<4;j++)f.box(x+.197,h+.094,z-.189+j*.063,.165,.007,.006,0xb0b5bc)
    }
  }
  f.box(x,.089,z+.433,.225,.156,.019,0x35475a,11)
  f.box(x,.172,z+.451,.31,.016,.081,0xa5b5b8)
  if(shop)f.box(x,.15,z+.435,.5,.058,.026,0xffdfa3,7)
  tree(m,x+.398,0,z+.405,.25+r()*.2,r,true)
  return Math.max(h+.11,base)
}
function facility(m,f,x,z,r,type){
  if(['marina','wheel','spire'].includes(type))return attraction(m,x,z,type)
  if(type==='wind'){
    m.cone(x,.77,z,.109,1.59,.109,0xe8e9dd)
    m.box(x,1.52,z,.14,.11,.19,0xf2f4f0)
    return 1.61
  }
  if(type==='park'){
    for(let k=0;k<2;k++)m.box(x,.012+k*.001,z,k?.12:1,.012,k?1:.12,0xd4c59d)
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3
      tree(m,x+Math.cos(a)*.33,0,z+Math.sin(a)*.35,.32+r()*.3,r,true)
    }
    m.round(x,.037,z,.185,.063,.185,0xc2c7be)
    m.round(x,.072,z,.159,.012,.159,0x63bdcd)
    return .17
  }
  if(type==='bus'){
    m.box(x,.109,z,.47,.2,.17,0x477286,11)
    m.box(x,.22,z,.53,.039,.222,0x36b9c9)
    m.box(x-.3,.14,z,.026,.26,.025,0x5b6473)
    m.box(x-.3,.275,z,.079,.1,.033,0x2b9ac9,7)
    return .29
  }
  if(type==='water'){
    for(const dx of [-.215,.215]){
      m.round(x+dx,.147,z,.398,.29,.398,0xe5e2d8)
      m.round(x+dx,.299,z,.354,.02,.354,0x3f8fa7)
      m.box(x+dx,.315,z,.39,.014,.024,0xc8caca)
    }
    m.box(x,.118,z-.33,.71,.24,.215,0x538ab1,1)
    return .34
  }
  if(type==='mill'||type==='power'){
    const h=.21+r()*.15
    m.box(x-.06,h*.5,z,.686,h,.756,pick([0xc2bbac,0xb0927c,0xd9d3be,0x959da4],r),3)
    for(let j=0;j<3;j++)m.roof(x-.06,h+.05,z+(j-1)*.25,.691,.104,.25,0xa0a8ab)
    if(type==='power'||r()<.27){
      const high=type==='power'?1.23:.68
      for(const d of [-.24,.06]){
        m.round(x+.335,high*.5,z+d,.103,high,.103,0xc9c4b8)
        for(const s of [.75,.93])m.round(x+.335,s*high,z+d,.108,.079,.108,0xba5440)
      }
      return high
    }
    m.round(x+.33,.136,z,.187,.272,.187,0xb9b6ae)
    return h+.1
  }
  const c={hospital:0xe25353,school:0xffad45,police:0x4676b5,fire:0xd6452b}[type]
  const h=type==='hospital'?.78:.35
  m.box(x,h*.5,z-.1,.79,h,.525,0xe4e0d6,1,0,0,.35)
  m.box(x,h-.064,z-.1,.815,.055,.539,c)
  m.box(x,.117,z+.215,.55,.232,.34,c,3)
  if(type==='hospital'){
    m.box(x,h+.01,z-.1,.26,.015,.081,c);m.box(x,h+.012,z-.1,.081,.015,.26,c)
  }
  tree(m,x+.366,0,z+.307,.36,r,true)
  return h+.02
}
// Infrastructure changes only after a user edit. Reuse its GPU buffers during growth.
export function infrastructure(city){
  const m=new Batch(),f=new Batch()
  city.heights=new Float32Array(COUNT)
  for(const i of city.net.roads)road(m,f,city,i,random(i*73))
  crossings(m,city)
  promenade(m,city)
  for(const i of city.net.props){
    const x=X(i),z=Z(i),t=city.tiles[i],r=random(i*373+29)
    const green=['park','home','wind'].includes(t.type)
    m.box(x,-.021,z,.995,.051,.995,green?0xc3d5aa:tint(pavement,.92+r()*.09),green?4:12)
    if(!zones.includes(t.type))city.heights[i]=facility(m,f,x,z,r,t.type)
  }
  return {m,f}
}

// Cache each parcel's instance data through changes in occupancy.
const meshes=new WeakMap()
export function buildings(city){
  const data=[]
  for(const i of city.net.lots){
    const x=X(i),z=Z(i),t=city.tiles[i]
    const entry=meshes.get(t)
    if(entry&&entry.level===t.level){
      data.push(entry)
      city.heights[i]=entry.height
      continue
    }
    const r=random(i*373+29),m=new Batch(),f=new Batch()
    if(t.type!=='home')r()
    let height=0
    if(!t.level){
      const col=parseInt(colors[t.type].slice(1),16)
      m.box(x,.01,z,.94,.012,.94,col)
      for(const s of [-1,1]){
        f.box(x+s*.46,.035,z,.021,.054,.94,0xeadfc6)
        f.box(x,.035,z+s*.46,.94,.054,.021,0xeadfc6)
      }
    }else height=t.type==='home'?house(m,f,x,z,r):
      t.type!=='mill'?tower(m,f,x,z,r,t.type,t.level):facility(m,f,x,z,r,t.type)
    const parcel={m,f,height,level:t.level}
    city.heights[i]=height
    meshes.set(t,parcel)
    data.push(parcel)
  }
  const join=name=>{
    const batch=new Batch()
    for(const part in batch.parts){
      let size=0
      for(const p of data)size+=p[name].parts[part].length
      if(!size)continue
      const values=batch.parts[part]=new Float32Array(size)
      let k=0
      for(const p of data){
        const src=p[name].parts[part]
        values.set(src,k);k+=src.length
      }
    }
    return batch
  }
  return {m:join('m'),f:join('f')}
}

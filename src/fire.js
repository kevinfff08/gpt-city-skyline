import { hash,clamp,X,Z } from './world.js'
import { roadHeight } from './urban.js'

// Incidents advance on simulation days. A wider coverage area is useful only
// if the engine can reach the parcel and the local grid still supplies water.
export function dispatch(city){
  const n=city.net
  city.fires=[]
  for(const i of n.lots){
    const t=city.tiles[i]
    if(!t.fire)continue
    const station=n.provider.fire[i],road=n.access[i]
    let path=[]
    if(station>=0)path=n.path(n.access[station],road)
    const distance=path.reduce((total,j)=>total+n.time(j),0)
    const group=n.group(i)
    const duration=path.length&&group.w>.32?Math.max(2,Math.ceil(1.2+distance/(5*city.budgets.services*group.w))):Infinity
    city.fires.push({i,path,station,duration})
  }
}
export function fireDay(city){
  const n=city.net
  let changed=false
  for(const {i,duration} of city.fires){
    const t=city.tiles[i],f=t.fire
    f.age++
    f.response+=1/duration
    if(f.response>=.999||f.aid){
      city.notice=f.aid?'Mutual aid contained the fire':'Fire crews protected the building'
      delete t.fire
    }else if(f.age>=7){
      t.level=Math.max(0,t.level-1)
      t.people=0;t.progress=0
      delete t.fire
      city.notice='Fire damage displaced occupants. Restore fire cover and water.'
      changed=true
    }
  }
  if(city.fires.length<3){
    for(const i of n.lots){
      const t=city.tiles[i]
      if(t.fire||!t.people)continue
      const hazard=(t.type==='mill'?3.1:1)*(1.45-.88*n.cover.fire[i])*(2-t.service)
      if(hash((city.day*175447)^Math.imul(t.id,87973))<hazard*t.people/1780000){
        t.fire={age:0,response:0}
        city.notice='Building fire reported'
        break
      }
    }
  }
  dispatch(city)
  return changed
}
export function fireScene(m,city,time,fraction){
  for(const {i,path,duration} of city.fires){
    const f=city.tiles[i].fire,h=city.heights[i]
    const x=X(i),z=Z(i)
    for(let k=0;k<10;k++){
      const p=(time*.41+k*.132)%1
      const size=.15+.42*p
      m.leaf(x+p*.44+Math.sin(k)*.11,h+p*1.53,z+p*.24+Math.cos(k)*.09,size,size*1.21,size,0x3e4349,10,k,0,(1-p)*.85)
      m.cone(x+Math.sin(k)*.19,h+.09,z+Math.cos(k)*.18,.13,.24+.29*Math.sin(k+time*9)**2,.13,k%2?0xff6933:0xffc845,7)
    }
    if(path.length){
      const step=clamp((f.response+fraction/duration)*1.35)*(path.length-1)
      const j=Math.floor(step),a=path[j],b=path[j+1]??a,p=step-j
      const u=X(a)*(1-p)+X(b)*p,v=Z(a)*(1-p)+Z(b)*p
      const y=roadHeight(a,b,p),angle=Math.abs(b-a)===1?0:Math.PI/2
      m.box(u,y+.06,v,.32,.103,.115,0xd62f25,0,angle)
      m.box(u,y+.124,v,.27,.027,.064,0xb9c2c3,0,angle)
      m.box(u,y+.149,v,.058,.034,.1,Math.sin(time*18)>0?0xff3b3b:0x61b8ff,7)
    }
  }
}

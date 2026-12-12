import { fireScene } from './fire.js'
import { observationWheel } from './harbor.js'
import { Batch } from './mesh.js'
import { X,Z,N,clamp,hash,channel,width } from './world.js'
import { roadHeight,roadY } from './urban.js'

const paint=[0xefeeeb,0x213449,0x9faeb2,0xf0efea,0x465155,0xb64d3e,0x265675,0xe4bc4d,0x556366,0x232b38,0xcfdbd8]
const dir=(a,b)=>Math.atan2(Z(b)-Z(a),X(b)-X(a))
const cycle=(t,n)=>((t%n)+n)%n

export class Motion {
  time=0
  cars=[]
  constructor(city){this.reset(city)}
  reset(city) {
    this.city=city
    this.wheels=city.net.props.filter(i=>city.tiles[i].type==='wheel')
    this.wind=city.net.props.filter(i=>city.tiles[i].type==='wind')
    this.cars=[]
    this.trips=null
    this.sync()
  }
  sync(){
    const {net}=this.city
    if(this.trips===net.trips)return
    this.trips=net.trips
    const next=[]
    for(const [j,t] of this.trips.entries()){
      const n=t.kind==='bus'?1:Math.ceil(Math.min(t.path.length*.62,1+t.weight/13))
      for(let k=0;k<n;k++){
        const r=hash(j*331+k*21)
        const path=k%2?[...t.path].reverse():t.path
        const old=this.cars[next.length]
        const car={path,kind:t.kind,color:paint[Math.floor(r*paint.length)],pos:r*(path.length-1),speed:.7+r*.42,lane:r>.51?1:0}
        if(old&&old.kind===t.kind)next.push({...old,next:car})
        else next.push(car)
      }
    }
    this.cars=next
  }
  advance(dt){
    this.sync()
    const {net,tiles}=this.city
    this.time+=dt
    const occupancy=new Map()
    const laneId=(a,b,l)=>a*100000+b*2+l
    for(let idx=0;idx<this.cars.length;idx++){
      let c=this.cars[idx]
      const i=Math.floor(c.pos),a=c.path[i],b=c.path[i+1],k=c.pos-i
      const avenue=tiles[a].type==='avenue'&&tiles[b].type==='avenue'
      const lane=laneId(a,b,avenue?c.lane:0)
      if(!occupancy.has(lane))occupancy.set(lane,[])
      occupancy.get(lane).push(c)
      let speed=(avenue?.62:.415)*c.speed/(1+net.load[a]**2*1.65)
      if(c.kind!=='car')speed*=.83
      const red=net.adj[b].length>2 && (Math.floor(this.time/3.8+hash(b)*4)%2===(X(a)===X(b)?0:1))
      c.nextPos=c.pos+Math.min(.12,dt*speed)
      if(red&&k<=.68)c.nextPos=Math.min(c.nextPos,i+.68)
    }
    for(const group of occupancy.values()) {
      if(group.length>1)group.sort((a,b)=>b.pos-a.pos)
      let limit=Infinity
      for(const car of group){
        car.pos=Math.max(car.pos,Math.min(limit,car.nextPos))
        limit=car.pos-(car.kind==='car'?.183:.31)
        if(car.pos>=car.path.length-1){
          if(car.next)Object.assign(car,car.next,{next:null,pos:0})
          else {car.path=[...car.path].reverse();car.pos=0}
        }
      }
    }
  }
  batch(cam,fraction){
    const m=new Batch(),{city,time}=this,[cx,cz,d]=cam.state
    for(const c of this.cars){
      const n=Math.floor(c.pos),a=c.path[n],b=c.path[n+1],k=c.pos-n
      if(Math.abs(X(a)-cx)>d*1.8+6||Math.abs(Z(a)-cz)>d*1.8+6)continue
      let angle=dir(a,b)
      const blend=(j,s)=>Math.atan2(Math.sin(j-angle),Math.cos(j-angle))*s
      if(k>.75&&n+2<c.path.length)angle+=blend(dir(b,c.path[n+2]),(k-.75)*2)
      if(k<.25&&n)angle+=blend(dir(c.path[n-1],a),(.25-k)*2)
      const dx=Math.cos(angle),dz=Math.sin(angle)
      const offset=i=>city.tiles[i].type==='avenue'?(c.lane?.185:.067):.084
      const off=offset(a)*(1-k)+offset(b)*k
      const x=X(a)+(X(b)-X(a))*k-dz*off,z=Z(a)+(Z(b)-Z(a))*k+dx*off
      const y=roadHeight(a,b,k)+.011
      const bus=c.kind==='bus',truck=c.kind==='truck',l=bus?.331:truck?.26:.144,w=truck||bus?.081:.065
      const col=bus?0x17bbd1:truck?0xe6e1cb:c.color
      m.box(x,y+.025,z,l,.043,w,col,0,angle)
      m.box(x-.008*dx,y+.054,z-.008*dz,l*(bus||truck?.91:.63),bus||truck?.048:.026,w*.94,truck?0xd8d9de:0x3e515a,11,angle)
      m.box(x-.008*dx,y+(bus||truck?.082:.066),z-.008*dz,l*(bus||truck?.9:.49),.009,w*.88,col,0,angle)
      if(d<14||cam.dark)for(const s of [-1,1]){
        for(const side of [-1,1])m.box(x+dx*s*l*.502-dz*side*.02,y+.022,z+dz*s*l*.502+dx*side*.02,.008,.011,.014,s===1?0xffeead:0xff3821,7,angle)
      }
    }
    // Foundations, scaffolding and cranes display each parcel's actual progress.
    for(const i of city.net.lots){
      const t=city.tiles[i]
      const building=!t.level&&t.progress>.04
      if(!building&&!(t.level&&t.level<4&&t.progress>.79))continue
      const x=X(i),z=Z(i),base=city.heights[i]
      const h=base+(building?t.progress*.46:.18)
      m.box(x,base+.04,z,.8,.055,.74,0xc6b499)
      for(let k=0;k<3;k++){
        for(const side of [-1,1])m.box(x+(k-1)*.32,h*.5,z+side*.32,.036,h,.034,0xbdb7a9)
        m.box(x,h*(k+1)/3,z,.7,.032,.68,0xb8baba)
      }
      if(t.type==='home'||t.type==='shop')continue
      const mast=h+.86,angle=.53*Math.sin(time*.33+i),u=x-.35,v=z-.36
      m.box(u,mast/2,v,.061,mast,.061,0xf3b439)
      m.box(u+Math.cos(angle)*.295,mast,v+Math.sin(angle)*.295,1.08,.052,.05,0xf4af27,0,angle)
      m.box(u,mast+.071,v,.119,.112,.095,0xffca49)
      m.box(u+Math.cos(angle)*.71,mast-.24,v+Math.sin(angle)*.71,.012,.495,.012,0x373030)
    }
    if(d<31)for(const i of city.net.roads){
      if(Math.abs(X(i)-cx)>d*1.5||Math.abs(Z(i)-cz)>d*1.5)continue
      if(city.net.adj[i].length>2){
        const w=(city.tiles[i].type==='avenue'?.2675:.1675)+.065
        for(const dx of [-1,1])for(const dz of [-1,1]){
          const red=Math.floor(time/3.8+hash(i)*4)%2===(dx===dz?1:0)
          const h=roadY(i)+(red?.273:.218)
          m.box(X(i)+dx*w,h,Z(i)+dz*w,.041,.021,.04,red?0xff4635:0x5cf474,7)
        }
      }
      for(const j of city.net.adj[i]) {
        if(j<i||!city.net.flow[i])continue
        const s=hash(i*811+j)>.5?1:-1
        const off=city.tiles[i].type==='avenue'?.293:.192
        const t=cycle(hash(i+j)*6+time*.048,2),p=1-Math.abs(1-t)
        const x=X(i)+p*(X(j)-X(i))-s*off*(Z(j)-Z(i)),z=Z(i)+p*(Z(j)-Z(i))+s*off*(X(j)-X(i))
        const y=roadHeight(i,j,p)
        m.box(x,y+.024,z,.018,.045,.017,paint[(i+j)%paint.length])
        m.box(x,y+.053,z,.014,.015,.014,0xd0a98c)
      }
    }
    for(const i of this.wheels)observationWheel(m,X(i),Z(i),time)
    for(const i of this.wind)for(let k=0;k<3;k++){
      const a=time*1.17+2.094395*k
      m.bar(X(i),1.52,Z(i)+.11,X(i)+.635*Math.cos(a),1.52+.635*Math.sin(a),Z(i)+.11,.044,0xe9e9e3)
    }
    // Small craft keep to separate parts of the channel under the spans.
    if(city.stats.pop>500)for(let k=0;k<10;k++){
      const x=cycle(k*18.82+time*(k%2?.27:-.19),140)-17
      const factor=(hash(k*18+71)*.32+.08)*(k%2?1:-1)
      const river=x=>channel(x)+width(x)*factor
      const z=river(x),a=Math.atan(river(x+.5)-river(x-.5))+(k%2?0:Math.PI)
      const l= k%3===0?1.18:.61
      m.box(x,-.125,z,l,.107,l*.27,k%3===0?0x355368:0xfaf7ed,0,a)
      m.box(x,-.056,z,l*.69,.067,l*.21,0xf3f2ec,0,a)
      m.box(x,-.012,z,l*.53,.041,l*.195,0x36586d,11,a)
      m.box(x,.015,z,l*.57,.024,l*.218,0xeeeeec,0,a)
      for(const s of [-1,1])for(let u=0;u<10;u++){
        const b=-l*.47-u*.115,side=s*(l*.13+u*.042+.037*hash(Math.floor(time*7)+u))
        m.box(x+Math.cos(a)*b-Math.sin(a)*side,-.156,z+Math.sin(a)*b+Math.cos(a)*side,.15,.006,.034,0xc0e7e9,10,a,0,.64-u*.055)
      }
    }
    fireScene(m,city,time,fraction)
    return m
  }
}

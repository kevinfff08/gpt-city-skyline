import { Soundscape } from './sound.js'
import { City } from './city.js'
import { Camera } from './camera.js'
import { Renderer } from './renderer.js'
import { vegetation,infrastructure,buildings } from './urban.js'
import { Motion } from './motion.js'
import { Batch } from './mesh.js'
import { X,Z,N,key,clamp,inMap,water,catalog,roads,zones,civic,colors,isRoad,frontage,coverage,capacity,residential } from './world.js'

const palette=s=>parseInt(s.slice(1),16)
const scale=v=>v<.2?0xe95349:v<.45?0xff9d51:v<.65?0xffdf75:v<.82?0x87db98:0x19d4b2
export function storageRead(key){
  try{return localStorage.getItem('azure.'+key)}catch{return null}
}
export class Game {
  constructor(canvas){
    this.canvas=canvas
    this.view=new Renderer(canvas)
    this.sound=new Soundscape()
    this.keys=new Set()
    this.speed=1
    this.timer=0
    this.load(new City())
    this.input()
  }
  load(city){
    this.city=city
    this.cam=new Camera(city.mode)
    this.motion=new Motion(city)
    this.speed=1;this.timer=0;this.tool=null;this.layer=null;this.selection=-1;this.route=null
    this.drag=null;this.pointer=null;this.plan=null;this.dirty=true
    this.photo=false;this.tour=false;this.rider=null
    this.redraw(true)
    this.ui?.reset()
  }
  save(slot='manual',quiet=false) {
    try{
      localStorage.setItem('azure.'+slot,JSON.stringify({city:JSON.parse(this.city.save()),cam:this.cam.target,night:this.view.night}))
      if(!quiet)this.ui.toast('City saved on this device')
      return true
    }catch{if(!quiet)this.ui.toast('Storage unavailable. Export a file from the city menu.');return false}
  }
  restore(raw){
    try{
      const {city,cam,night}=JSON.parse(raw)
      if(!city||!Array.isArray(city.tiles)||city.tiles.some(t=>t&&(!Object.hasOwn(catalog,t.type)||!Number.isInteger(t.level)||t.level<0||t.level>4||!Number.isFinite(t.people)))||typeof city.name!=='string'||!Array.isArray(cam)||cam.length!==5||!cam.every(Number.isFinite))throw Error()
      const c=new City(city.mode,city)
      this.load(c)
      this.cam.state=[...cam];this.cam.target=[...cam]
      this.view.night=night?1:0
      this.ui.toast('City restored')
    }catch{this.ui.toast('Could not read this city file')}
  }
  redraw(all){
    const c=this.city
    if(all){
      const base=infrastructure(c)
      this.view.set('base',base.m);this.view.set('furniture',base.f)
    }
    const {m,f}=buildings(c)
    this.view.set('city',m);this.view.set('detail',f)
    if(all)this.view.set('plants',vegetation(c))
    this.visual=c.visual
    this.guides()
  }
  selectTool(tool){
    this.tool=tool;this.rider=null;this.route=null;this.selection=-1;this.layer=null;this.drag=null;this.plan=null
    if(tool){
      this.tour=false
      if(this.cam.target[4]<.83)this.cam.target[4]=.92
      if(this.cam.target[2]>37)this.cam.target[2]=34
    }
    this.guides()
  }
  setLayer(layer){
    this.selectTool(null);this.layer=layer
    this.guides()
  }
  guides(){
    const b=new Batch(),layer=this.layer,c=this.city,n=c.net
    const cell=(i,y,col,alpha,w=.95)=>b.box(X(i),y,Z(i),w,.009,w,col,10,0,0,alpha)
    if(layer){
      for(const i of [...n.props,...n.roads]){
        const t=c.tiles[i],h=c.heights[i],g=n.group(i)
        if(isRoad(t)){
          if(layer==='traffic'||(layer==='bus'&&n.busRoads.has(i))){
            const col=layer==='traffic'?scale(1-n.load[i]*.86):0x4ce4ff
            const w=t.type==='avenue'?.54:.34,y=water(i)?.135:.055
            cell(i,y,col,.73,w)
            for(const j of n.adj[i]){
              if(layer==='bus'&&!n.busRoads.has(j))continue
              const dz=Z(j)-Z(i),dx=X(j)-X(i)
              const slope=((water(j)?.135:.055)-y)*.5
              b.box(X(i)+dx*.25,y+slope*.5,Z(i)+dz*.25,.505,.01,w,col,10,Math.atan2(dz,dx),slope,.72)
            }
          }
          continue
        }
        let v=layer==='value'?t.score:layer==='power'?g?.p:layer==='water'?g?.w:
          layer==='pollution'?1-n.pollution[i]:n.cover[layer]?.[i]
        let col=layer==='zones'?palette(colors[t.type]):scale(v||0)
        if(layer==='traffic'&&!['bus','mill'].includes(t.type))continue
        if(layer==='traffic')col=palette(colors[t.type])
        if(t.type===layer||layer==='power'&&t.type==='wind')col=0x70cfff
        if(layer==='value'&&!zones.includes(t.type))continue
        cell(i,.078,col,.76)
        if(h>.08)b.box(X(i),h*.5+.045,Z(i),.86,h+.08,.86,col,10,0,0,.55)
      }
    } else if(this.tool){
      if(zones.includes(this.tool))for(const i of n.lots)cell(i,c.heights[i]+.02,palette(colors[c.tiles[i].type]),.44,.83)
      for(let j=0;j<=N;j++){
        b.box(j-.5,.042,52.5,.014,.004,N,0xd7fcff,10,0,0,.34)
        b.box(52.5,.042,j-.5,N,.004,.014,0xd7fcff,10,0,0,.34)
      }
    }
    if(this.route){
      let a=null
      for(const i of this.route.path){
        if(a!=null)b.bar(X(a),water(a)?.19:.105,Z(a),X(i),water(i)?.19:.105,Z(i),.183,0x37ddff,7,.015)
        cell(i,water(i)?.19:.105,0x35e6ff,.97,.23)
        a=i
      }
      for(const i of [this.route.path[0],this.route.path.at(-1)]){
        b.box(X(i),.52,Z(i),.125,1,.125,0xffc964,10,0,0,.88)
        b.leaf(X(i),1.09,Z(i),.38,.38,.38,0xffc964,10,0,0,.9)
      }
    }
    this.view.set('guides',b)
    this.dirty=true
  }
  pick(x,y,build=false){
    const cam=this.cam,u=x/innerWidth,v=y/innerHeight,ray=cam.ray(u,v)
    if(ray[1]>=0)return -1
    const [a,b]=cam.ground(u,v),gx=Math.round(a),gz=Math.round(b)
    let id=inMap(gx,gz)?key(gx,gz):-1
    if(!build){
      // Slab intersection selects visible towers, not the ground behind them.
      let best=cam.eye[1]/-ray[1]
      for(const i of this.city.net.props){
        const h=this.city.heights[i]
        if(!h)continue
        const x1=(X(i)-.38-cam.eye[0])/(ray[0]||1e-9),x2=(X(i)+.38-cam.eye[0])/(ray[0]||1e-9)
        const z1=(Z(i)-.38-cam.eye[2])/(ray[2]||1e-9),z2=(Z(i)+.38-cam.eye[2])/(ray[2]||1e-9)
        const a=Math.max(Math.min(x1,x2),Math.min(z1,z2),(h-cam.eye[1])/ray[1],0)
        if(a<best&&a<Math.min(Math.max(x1,x2),Math.max(z1,z2))){best=a;id=i}
      }
    }
    return id
  }
  cursor(){
    const b=new Batch(), c=this.city
    let label=''
    const highlight=(i,col,alpha)=>{
      const h=c.heights[i]||.02
      b.box(X(i),h*.5+.06,Z(i),.98,h+.13,.98,col,10,0,0,alpha)
    }
    this.plan=null
    if(this.pointer&&this.tool){
      const [x,y]=this.pointer,i=this.pick(x,y,this.tool!=='clear')
      if(i>=0){
        const a=this.drag?.mode==='place'?this.drag.start:i
        const plan=this.plan=c.plan(this.tool,a,i)
        label=plan.error||('$'+plan.cost.toLocaleString('en-US')+(plan.items.length>1?'  ·  '+plan.items.length+' cells':''))
        const col=plan.error?0xff6648:palette(colors[this.tool])
        let isolated=0
        for(const j of plan.items){
          const noRoad=!roads.includes(this.tool)&&this.tool!=='clear'&&frontage(j,c.tiles)<0
          if(noRoad)isolated++
          highlight(j,noRoad?0xfba042:col,.61)
        }
        if(isolated)label+='  ·  '+(isolated===1?'Needs a road':isolated+' without access')
        if(coverage[this.tool]&&plan.items.length&&!isolated){
          const start=frontage(i,c.tiles)
          const n=c.net
          if(this.preview?.n!==n||this.preview.type!==this.tool||this.preview.start!==start){
            const costs=new Map([[start,0]]),q=[start]
            const reach=coverage[this.tool]*(this.tool==='bus'?c.budgets.transport:c.budgets.services)
            for(let k=0;k<q.length;k++)for(const j of n.adj[q[k]]){
              const cost=costs.get(q[k])+n.time(j)
              if(cost<reach&&cost<(costs.get(j)??Infinity)){costs.set(j,cost);q.push(j)}
            }
            this.preview={n,type:this.tool,start,costs}
          }
          for(const j of this.preview.costs.keys())b.box(X(j),water(j)?.14:.061,Z(j),.44,.02,.44,0x5af9c3,10,0,0,.69)
        }
        for(const j of plan.skipped)highlight(j,0xff5341,.4)
        if(!plan.items.length)highlight(i,0xff6441,.45)
      }
    } else if(this.selection>=0)highlight(this.selection,0x5dffff,.39)
    else if(this.pointer&&!this.drag&&!this.rider&&!this.photo&&!this.tour&&performance.now()-this.hoverTime>420){
      const i=this.pick(...this.pointer),t=c.tiles[i]
      if(t){
        highlight(i,0x77e3f5,.17)
        label=catalog[t.type][0]+'  ·  '
        if(isRoad(t))label+=Math.round(c.net.load[i]*100)+'% capacity used'
        else if(c.net.access[i]<0)label+='Needs road access'
        else if(t.fire)label+='Fire reported'
        else if(zones.includes(t.type))label+=!t.level?'Awaiting construction':t.people+' / '+capacity(t)+(residential(t.type)?' residents':' jobs')
        else if(t.visitors!==undefined)label+=t.visitors+' visitors'
        else label+='$'+catalog[t.type][2]+' / day'
      }
    }
    this.ui?.cursor(this.pointer,label,!!this.plan?.error)
    this.view.set('cursor',b,true)
  }
  showRoute(trip){
    this.rider=null
    this.route=trip
    const path=trip.path
    const x=path.map(X),z=path.map(Z)
    const cx=(Math.max(...x)+Math.min(...x))*.5,cz=(Math.max(...z)+Math.min(...z))*.5
    this.cam.target=[cx,cz,Math.max(11,Math.max(...x)-Math.min(...x),1.85*(Math.max(...z)-Math.min(...z))),0,1.41]
    this.guides()
  }
  edit(plan){
    if(!plan)return
    if(this.city.build(plan)){
      this.motion.reset(this.city)
      this.redraw(true)
      this.sound.chime(plan.type==='clear')
      this.ui.refresh()
      this.ui.toast((plan.type==='clear'?'Cleared':catalog[plan.type][0])+'  ·  −$'+plan.cost.toLocaleString('en-US'))
    }else this.ui.toast(plan.error)
  }
  undo(){
    if(this.city.undo()){
      this.route=null;this.rider=null
      this.motion.reset(this.city);this.redraw(true);this.ui.refresh();this.ui.toast('Construction undone')
    }else this.ui.toast('No construction to undo')
  }
  input(){
    const el=this.canvas
    el.addEventListener('contextmenu',e=>e.preventDefault())
    el.addEventListener('pointerdown',e=>{
      this.tour=false;this.rider=null
      el.setPointerCapture(e.pointerId)
      const x=e.clientX,y=e.clientY
      const mode=e.button===2||e.altKey?'orbit':e.button===1||e.shiftKey?'pan':this.tool?'place':'inspect'
      if(mode==='place')document.getElementById('tray').classList.add('ghost')
      this.drag={mode,x,y,ox:x,oy:y,start:this.pick(x,y,this.tool!=='clear')}
      if(mode==='place'&&this.drag.start<0)this.drag=null
      this.pointer=[x,y]
    })
    el.addEventListener('pointermove',e=>{
      const x=e.clientX,y=e.clientY,d=this.drag
      this.pointer=[x,y];this.hoverTime=performance.now()
      if(!d)return
      const dx=x-d.x,dy=y-d.y,t=this.cam.target
      if(Math.hypot(d.ox-x,d.oy-y)>4){
        d.moved=true
        if(d.mode==='inspect')d.mode='pan'
      }
      if(d.mode==='orbit'){
        t[3]-=dx*.005;t[4]+=dy*.005
      }
      if(d.mode==='pan'){
        const unit=t[2]*.82/innerHeight
        this.cam.pan(-dx*unit,-dy*unit/Math.max(.37,Math.sin(t[4])))
      }
      d.x=x;d.y=y
    })
    el.addEventListener('pointerleave',()=>{if(!this.drag)this.pointer=null})
    el.addEventListener('pointercancel',()=>{this.drag=null})
    el.addEventListener('lostpointercapture',()=>document.getElementById('tray').classList.remove('ghost'))
    el.addEventListener('pointerup',e=>{
      const d=this.drag
      if(!d)return
      this.pointer=[e.clientX,e.clientY]
      if(d.mode==='place'){
        this.cursor();this.edit(this.plan)
      }else if(!d.moved&&d.mode==='orbit')this.ui.cancel()
      else if(d.mode==='inspect'&&!this.photo){
        const i=this.pick(e.clientX,e.clientY)
        this.ui.inspect(i)
      }
      this.drag=null
    })
    el.addEventListener('wheel',e=>{
      e.preventDefault()
      this.tour=false;this.rider=null
      this.cam.zoom(clamp(e.deltaY,-180,180)*.0015,e.clientX/innerWidth,e.clientY/innerHeight)
    },{passive:false})
    window.addEventListener('keydown',e=>{
      if(['INPUT','TEXTAREA'].includes(e.target.tagName)&&e.key!=='Escape')return
      if(e.ctrlKey||e.metaKey){
        if(e.code==='KeyZ'){e.preventDefault();if(!this.ui.modal)this.undo()}
        return
      }
      if(e.code==='Space')e.preventDefault()
      if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Home'].includes(e.code))this.rider=null
      this.keys.add(e.code)
      if(!e.repeat)this.ui.shortcut(e.code)
    })
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>{this.keys.clear();this.drag=null})
  }
  run(ui){
    this.ui=ui
    let last=performance.now(),lastUI=0
    const frame=now=>{
      const dt=Math.min(.09,(now-last)/1000);last=now
      const c=this.city, t=this.cam.target,active=!ui.modal
      const held=(a,b)=>Number(this.keys.has(a))-Number(this.keys.has(b))
      if(active){
        const pan=dt*t[2]*(this.keys.has('ShiftLeft')?1.1:.48)
        this.cam.pan(pan*(held('KeyD','KeyA')+held('ArrowRight','ArrowLeft')),pan*(held('KeyS','KeyW')+held('ArrowDown','ArrowUp')))
        t[3]+=dt*(held('KeyE','KeyQ')+(this.tour?.065:0))
        t[4]+=dt*held('KeyR','KeyF')
        this.timer+=dt*this.speed
        if(this.timer>=2.4){
          this.timer-=2.4;c.tick()
          if(c.notice){ui.toast(c.notice);c.notice=null}
          if(c.day%20===0)this.save('auto-'+c.mode,true)
          if(this.visual!==c.visual)this.redraw(false)
          else if(this.layer)this.guides()
          ui.refresh()
        }
        if(this.speed)this.motion.advance(dt*Math.sqrt(this.speed))
      }
      if(this.rider){
        const r=this.rider
        if(!this.motion.cars.includes(r))this.rider=null
        else{
          const k=Math.floor(r.pos),a=r.path[k],b=r.path[k+1]
          const angle=Math.atan2(X(a)-X(b),Z(a)-Z(b))
          t[0]=X(a)+(X(b)-X(a))*(r.pos-k)
          t[1]=Z(a)+(Z(b)-Z(a))*(r.pos-k)
          t[2]=4.1
          t[3]+=Math.atan2(Math.sin(angle-t[3]),Math.cos(angle-t[3]))*Math.min(1,dt*4)
          t[4]=.94
        }
      }
      this.cam.update(innerWidth/innerHeight,dt)
      this.cam.dark=this.view.day<.6
      this.cursor()
      this.view.set('moving',this.motion.batch(this.cam,this.timer/2.4),true)
      this.view.render(this.cam,this.motion.time,dt,this.layer,c.day+this.timer/2.4)
      if(now-lastUI>90){ui.map();this.sound.mix(this);lastUI=now}
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
}

import { N,COUNT,X,Z,key,bank,landmarks,hash,water,random,clamp,metropolis,footprint,catalog,zones,roads,civic,isRoad,capacity,residential } from './world.js'
import { fireDay,dispatch } from './fire.js'
import { Network } from './network.js'


const zeroes=()=>Object.fromEntries(zones.map(z=>[z,0]))
const fields=['tiles','mode','name','day','money','history','serial','tax','budgets','policy','milestone','debt']
function validate(s){
  const int=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max
  const reject=()=>{throw Error('Invalid city data')}
  if(s.version!==1||!['metro','empty'].includes(s.mode)||typeof s.name!=='string'||s.name.length>24||
    !Number.isFinite(s.money)||!int(s.serial,1e9)||!int(s.day,1e9)||!int(s.milestone,5)||!int(s.debt,60000)||
    !Array.isArray(s.tiles)||s.tiles.length!==COUNT||!Array.isArray(s.history)||s.history.length>120||
    !s.history.every(row=>Array.isArray(row)&&row.length===4&&row.every(Number.isFinite)))reject()
  for(const k of ['housing','business','industry'])if(!int(s.tax[k],25)||s.tax[k]<3)reject()
  for(const k of ['utilities','services','transport'])if(!Number.isFinite(s.budgets[k])||s.budgets[k]<.5||s.budgets[k]>1.5)reject()
  for(const k of ['clean','fares'])if(typeof s.policy[k]!=='boolean')reject()
  for(const t of s.tiles){
    if(t===null)continue
    if(typeof t.type!=='string'||!Object.hasOwn(catalog,t.type)||!int(t.level,4)||!int(t.id,s.serial)||
      !int(t.people,200)||!Number.isFinite(t.progress)||Math.abs(t.progress)>1||
      (t.fire&&(!int(t.fire.age,6)||!Number.isFinite(t.fire.response))))reject()
  }
}

export class City {
  constructor(mode='metro',save=null) {
    this.mode=mode
    this.name=mode==='metro'?'Port Azure':'New Haven'
    this.tiles=Array(COUNT).fill(null)
    this.serial=0;this.day=0;this.debt=0;this.history=[];this.milestone=0
    this.money=mode==='metro'?1840200:65000
    this.budgets={utilities:1,services:1,transport:1}
    this.tax={housing:10,business:11,industry:10}
    this.policy={clean:false,fares:false}
    this.revision=0;this.visual=0;this.undoStack=[]
    if(save) {
      validate(save)
      for(const k of fields)this[k]=save[k]
    }else if(mode==='metro'){
      metropolis(this.tiles,(i,type,level=1)=>this.place(i,type,level))
      this.milestone=5
    }
    this.rebuild(save?.network)
  }
  place(i,type,level){
    const t={id:++this.serial,type,level,people:0,progress:0}
    if(level&&zones.includes(type))t.people=Math.ceil(capacity(t)*(.65+.34*hash(i*11)))
    this.tiles[i]=t
  }
  save(){
    const data={version:1,network:this.net.snapshot()}
    for(const k of fields)data[k]=this[k]
    return JSON.stringify(data)
  }
  rebuild(snapshot=null){
    this.net=new Network(this)
    if(snapshot)this.net.restore(snapshot)
    else{
      this.net.routeTrips(Math.floor(this.day/14))
      this.net.services()
    }
    this.assess()
    dispatch(this)
    this.revision++;this.visual++
  }
  plan(type,a,b=a){
    const line=roads.includes(type)
    const cells=civic.includes(type)?[b]:footprint(a,b,line)
    const items=[],skipped=[]
    let cost=0,error=''
    for(const i of cells) {
      const old=this.tiles[i], wet=water(i)
      if(type==='clear'?!old:old?.type===type || type==='street'&&old?.type==='avenue')continue
      if(type!=='clear' && ((wet&&!line)||(old && !(line&&isRoad(old)) && !(zones.includes(type)&&zones.includes(old.type))))) {
        skipped.push(i);continue
      }
      const c=catalog[type][1]
      cost+=line?(c-(old?80:0))*(wet?5:1):c
      items.push(i)
    }
    if(type==='marina' && bank(X(b),Z(b))>2.5)error='Choose a riverbank site'
    else if(landmarks.includes(type)&&this.net.props.some(i=>this.tiles[i].type===type&&Math.hypot(X(i)-X(b),Z(i)-Z(b))<6))error='Too close to another attraction'
    else if(!items.length)error=skipped.length?'Occupied land or water':'No changes'
    else if(cost>this.money&&type!=='clear')error='Insufficient funds'
    else if(line&&skipped.length)error='Clear buildings along the road first'
    return {type,items,cost,error,skipped}
  }
  build(p){
    if(p.error||!p.items.length)return false
    const previous=p.items.map(i=>[i,this.tiles[i]])
    for(const i of p.items){
      if(p.type==='clear')this.tiles[i]=null
      else this.place(i,p.type,zones.includes(p.type)?0:1)
    }
    this.money-=p.cost
    this.undoStack.push({previous,cost:p.cost,day:this.day})
    if(this.undoStack.length>20)this.undoStack.shift()
    this.rebuild()
    return true
  }
  undo(){
    const entry=this.undoStack.pop()
    if(!entry)return false
    for(const [i,t] of entry.previous)this.tiles[i]=t
    this.money+=entry.cost
    this.rebuild()
    return true
  }
  loan(){
    if(this.debt)return false
    this.money+=50000;this.debt=60000;this.assess();return true
  }
  assess(){
    const net=this.net,tiles=this.tiles, s=this.stats={
      visitors:0,admission:0,pop:0,jobs:0,workers:0,revenue:0,expenses:0,power:0,water:0,electric:0,waterUse:0,
      upkeep:{transport:0,services:0,utilities:0},tax:{housing:0,business:0,industry:0},
      happiness:0,riders:0,education:0,traffic:net.traffic,occupied:zeroes(),supply:zeroes(),demand:zeroes()
    }
    for(const g of net.groups) {
      Object.assign(g,{pop:0,jobs:0,power:0,water:0,electric:0,waterUse:0,educated:0,retail:0,goods:0})
      s.riders+=g.riders||0
    }
    for(const i of net.roads)s.upkeep.transport+=catalog[tiles[i].type][2]*(water(i)?2:1)
    for(const i of net.props) {
      const t=tiles[i],type=t.type,g=net.group(i)
      if(!zones.includes(type)){
        const category=['power','water','wind'].includes(type)?'utilities':type==='bus'?'transport':'services'
        s.upkeep[category]+=catalog[type][2]
        if(!g)continue
        if(type==='power')g.power+=6000
        if(type==='wind')g.power+=2100
        if(type==='water')g.water+=5000
        g.electric+=10;g.waterUse+=4
        continue
      }
      s.occupied[type]+=t.people
      s.supply[type]+=capacity(t)
      if(residential(type)){
        s.pop+=t.people;s.education+=t.people*net.cover.school[i]
        if(g){g.pop+=t.people;g.educated+=t.people*net.cover.school[i]}
      }else{
        s.jobs+=t.people
        if(g){g.jobs+=t.people;if(type==='shop')g.retail+=t.people;if(type==='mill')g.goods+=t.people}
      }
      const e=(type==='mill'?1.8:type==='office'?.9:.58)*t.people+(t.level?1:0),w=.49*t.people
      s.electric+=e;s.waterUse+=w
      if(g){g.electric+=e;g.waterUse+=w}
    }
    for(const g of net.groups){
      g.power*=this.budgets.utilities
      g.p=clamp(g.power/Math.max(1,g.electric))
      g.water*=this.budgets.utilities*g.p
      g.w=clamp(g.water/Math.max(1,g.waterUse))
      s.power+=g.power;s.water+=g.water

      const labor=g.pop*.55
      g.staff=clamp((labor+12)/Math.max(1,g.jobs))
      g.employment=clamp((g.jobs+15)/Math.max(1,labor))
      g.school=g.educated/Math.max(g.pop,1)
      g.trade=clamp((g.goods*1.4+(g.ports.length?g.retail*.55:0)+8)/Math.max(g.retail,1))
      s.workers+=Math.min(labor,g.jobs)
    }
    for(const i of net.props) if(!zones.includes(tiles[i].type)&&net.group(i)){s.electric+=10;s.waterUse+=4}
    for(const i of net.lots){
      const g=net.group(i),t=tiles[i],type=t.type
      if(!g){t.score=0;t.service=0;continue}
      const c=net.cover, noise=net.load[net.access[i]], service=Math.min(g.p,g.w)
      t.service=service
      const quality=.23+.08*c.school[i]+.1*c.hospital[i]+.06*c.fire[i]+.08*c.police[i]+.14*c.park[i]+.055*c.bus[i]+.26*service-.17*noise
      const cat=residential(type)?'housing':type==='mill'?'industry':'business'
      const tax=this.tax[cat]
      const appeal=quality-.026*(tax-10)-(t.fire?.55:0)
      const poll=net.pollution[i]*(.31-.12*c.hospital[i])
      t.score=clamp(appeal+(residential(type)?.16*g.employment-.06-poll:.12*g.staff-.02))
      if(residential(type))s.happiness+=t.score*t.people
      let productivity=residential(type)?.95+g.employment*.45:
        (type==='shop'?2.2*g.trade*(.8+.2*c.police[i]):type==='mill'?2*(.8+.2*c.fire[i]):2.25*(.7+.3*g.school))*g.staff*(.65+.35*net.traffic)
      s.tax[cat]+=(t.fire?0:t.people)*productivity*tax*.017*service
    }
    for(const k in s.upkeep){
      s.upkeep[k]=Math.round(s.upkeep[k]*this.budgets[k])
      s.expenses+=s.upkeep[k]
    }
    for(const k in s.tax){s.tax[k]=Math.round(s.tax[k]);s.revenue+=s.tax[k]}
    s.fares=this.policy.fares?0:Math.round(s.riders*.045)
    for(const i of net.props){
      const t=tiles[i]
      if(!landmarks.includes(t.type))continue
      const g=net.group(i)
      const waterfront=bank(X(i),Z(i))<4
      const attraction=t.type==='spire'?660:t.type==='wheel'?(waterfront?320:220):350
      const reach=g?(g.ports.length?1:.36)*clamp(g.retail/600)*clamp(g.pop/4200)*Math.min(g.p,g.w):0
      t.visitors=Math.floor(attraction*reach*clamp(.36+.5*net.traffic+.2*net.cover.bus[i]+.12*net.cover.police[i]))
      t.income=Math.floor(t.visitors*.51)
      s.visitors+=t.visitors;s.admission+=t.income
    }
    s.revenue+=s.fares+s.admission
    s.extras=Math.round((this.policy.clean?s.occupied.mill*.09:0)+(this.policy.fares?s.riders*.025:0))
    s.repayment=Math.min(this.debt,200)
    s.emergency=net.lots.reduce((a,i)=>a+(tiles[i].fire?115:0),0)
    s.expenses+=s.extras+s.repayment+s.emergency
    s.net=s.revenue-s.expenses
    s.education=s.pop?s.education/s.pop:0
    s.happiness=s.pop?s.happiness/s.pop:.65
    s.unemployment=s.pop?clamp(1-s.workers/(s.pop*.55)):0
    const homes=clamp(.58+(s.jobs-s.pop*.55)/(160+s.pop)*2+(s.happiness-.64)*.8-(this.tax.housing-10)*.054)
    const work=(s.pop*.58-s.jobs)/(180+s.pop)*1.8
    s.demand.home=homes
    s.demand.flat=clamp(homes+.19*s.education-.09)
    s.demand.shop=clamp(.6+work+(s.pop*.15-s.occupied.shop)/(s.pop+90)*1.5-(this.tax.business-11)*.06)
    s.demand.mill=clamp(.61+work+(s.pop*.22-s.occupied.mill)/(s.pop+90)-(this.tax.industry-10)*.06)
    s.demand.office=clamp(.28+work+.44*s.education-(this.tax.business-11)*.06)
  }
  tick(){
    this.day++
    const s=this.stats, n=this.net
    this.money+=s.net;this.debt-=s.repayment
    if(this.day%14===0 || this.day%3===0&&s.pop<2000){
      n.routeTrips(Math.floor(this.day/14));n.services()
    }
    let changed=fireDay(this)
    for(const i of n.lots) {
      const t=this.tiles[i],g=n.group(i),isHome=residential(t.type)
      if(t.fire)continue
      const demand=s.demand[t.type]
      const local=!g?0:isHome?.46+.54*g.employment:g.staff*(t.type==='shop'?g.trade:t.type==='office'?.45+.55*g.school:1)
      const potential=local*t.service*clamp(.52+t.score-.45)*(.48+demand*.83)
      if(!t.level){
        t.progress=clamp(t.progress+(potential>.14&&demand>.07&&g&&(isHome||g.pop>=3)?(.3+hash(i)*.38)*potential:-.08))
        if(t.progress>=1){t.level=1;t.progress=0;changed=true}
        continue
      }
      const target=capacity(t)*clamp(g&&t.service>0?.18+.85*potential:0)
      const gap=Math.round(target)-t.people
      if(gap&&hash(i*37+this.day*73)<.56)t.people+=Math.sign(gap)*Math.ceil(Math.abs(gap)*.14)
      const canGrow=t.score>.74 && potential>.9 && demand>.55 && t.people>=capacity(t)*.87 && t.level<4
      if(canGrow)t.progress+=.009+hash(i)*.008
      else if(!t.people)t.progress-=.055
      else t.progress*=.95
      if(t.progress>=1 || t.progress<=-1){
        t.level+=Math.sign(t.progress);t.progress=0;changed=true
      }
    }
    if(changed)this.visual++
    this.assess()
    const a=this.stats
    const goals=[100,500,2000,10000,50000]
    if(this.milestone<5&&a.pop>=goals[this.milestone]){
      const grant=[2500,5000,12000,20000,40000][this.milestone++]
      this.money+=grant;this.notice='Population milestone  ·  $'+grant.toLocaleString('en-US')+' grant'
    }
    this.history.push([a.pop,a.net,Math.round(a.happiness*100),Math.round(a.traffic*100)])
    if(this.history.length>120)this.history.shift()
  }
}

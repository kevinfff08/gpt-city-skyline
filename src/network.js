import { N, COUNT, X, Z, frontage, neighbors, isRoad, zones, landmarks, coverage, water, clamp, hash } from './world.js'

class MinHeap {
  a=[]
  push(node,cost) {
    let k=this.a.length
    while(k>0) {
      const p=(k-1)>>1
      if(this.a[p].cost<=cost)break
      this.a[k]=this.a[p];k=p
    }
    this.a[k]={node,cost}
  }
  pop(){
    const a=this.a, first=a[0],tail=a.pop()
    if(a.length) {
      let k=0
      while(k*2+1<a.length){
        let j=k*2+1
        if(j+1<a.length && a[j+1].cost<a[j].cost)j++
        if(a[j].cost>=tail.cost)break
        a[k]=a[j];k=j
      }
      a[k]=tail
    }
    return first
  }
}

// Shared weighted road graph for access, multi-source coverage and trip routing.
export class Network {
  constructor(city) {
    this.city=city
    const tiles=city.tiles
    this.adj=Array(COUNT)
    this.component=new Int32Array(COUNT).fill(-1)
    this.roads=[]; this.props=[]; this.lots=[]
    this.groups=[]
    this.load=new Float32Array(COUNT)
    this.flow=new Float32Array(COUNT)
    this.access=new Int32Array(COUNT).fill(-1)
    this.pollution=new Float32Array(COUNT)
    this.cover={}
    this.provider={}
    this.served=new Float32Array(COUNT)
    this.capacity=new Float32Array(COUNT)
    for(let i=0;i<COUNT;i++) if(tiles[i]) {
      const type=tiles[i].type
      if(isRoad(tiles[i])) {
        this.adj[i]=neighbors[i].filter(j=>isRoad(tiles[j]))
        this.roads.push(i)
      } else {
        this.props.push(i)
        if(zones.includes(type)) this.lots.push(i)
        this.access[i]=frontage(i,tiles)
      }
    }
    for(const start of this.roads){
      if(this.component[start]>=0)continue
      let id=this.groups.length
      const q=[start]
      this.groups.push({attractions:[],stops:[],homes:[],workplaces:[],mills:[],shops:[],ports:[]})
      this.component[start]=id
      for(let k=0;k<q.length;k++){
        const i=q[k]
        if([0,N-1].includes(X(i))||[0,N-1].includes(Z(i)))this.groups[id].ports.push(i)
        for(const j of this.adj[i]) if(this.component[j]<0){
          this.component[j]=id;q.push(j)
        }
      }
    }
    for(const i of this.props){
      const g=this.group(i)
      if(!g)continue
      const t=tiles[i]
      if(t.type==='bus')g.stops.push(i)
      if(landmarks.includes(t.type))g.attractions.push(i)
      if(zones.includes(t.type)){
        if(['home','flat'].includes(t.type)) g.homes.push(i)
        else g.workplaces.push(i)
        if(t.type==='mill')g.mills.push(i)
        if(t.type==='shop')g.shops.push(i)
      }
    }
    for(const g of this.groups)g.stops.sort((a,b)=>tiles[a].id-tiles[b].id)
    this.prev=new Int32Array(COUNT)
    this.cost=new Float32Array(COUNT)
    this.mark=new Uint32Array(COUNT)
    this.pass=0
    this.services()
  }
  group(i){return this.groups[this.component[this.access[i]]]}
  time(i){return (this.city.tiles[i].type==='avenue'?.68:1)*(1+1.85*this.load[i]**2)}
  services(occupants=null){
    this.populationSample=occupants||this.props.map(i=>this.city.tiles[i].people)
    const sampled=new Float32Array(COUNT)
    this.props.forEach((i,k)=>sampled[i]=this.populationSample[k])
    this.served.fill(0)
    const places={school:1750,hospital:2450,fire:3800,police:3800,park:1250,bus:2400}
    for(const [type,range] of Object.entries(coverage)){
      const budget=type==='bus'?this.city.budgets.transport:this.city.budgets.services
      const reach=range*budget
      const source=new Int32Array(COUNT).fill(-1)
      const provider=this.provider[type]=new Int32Array(COUNT).fill(-1)
      const heap=new MinHeap(),cost=new Float32Array(COUNT).fill(Infinity)
      this.cover[type]=new Float32Array(COUNT)
      for(const i of this.props) if(this.city.tiles[i].type===type && this.access[i]>=0 && (type!=='bus'||this.group(i).stops.length>1)){
        const j=this.access[i];cost[j]=0;source[j]=i;heap.push(j,0)
        this.capacity[i]=places[type]*budget
      }
      while(heap.a.length){
        const n=heap.pop(),i=n.node
        if(cost[i]<n.cost-.001)continue
        for(const j of this.adj[i]){
          const c=n.cost+this.time(j)
          if(c<cost[j]&&c<reach){cost[j]=c;source[j]=source[i];heap.push(j,c)}
        }
      }
      for(const i of this.props){
        const j=this.access[i]
        if(j<0||source[j]<0)continue
        const id=provider[i]=source[j], t=this.city.tiles[i]
        this.served[id]+=sampled[i]*(['home','flat'].includes(t.type)?1:type==='school'?0:.48)
        this.cover[type][i]=clamp(1.65-1.65*cost[j]/reach)
      }
      for(const i of this.props){
        const id=provider[i]
        if(id>=0)this.cover[type][i]*=clamp(this.capacity[id]/Math.max(1,this.served[id]))
      }
    }
    this.pollution.fill(0)
    for(const i of this.props){
      const t=this.city.tiles[i]
      const strength=t.type==='power'?1:t.type==='mill'&&sampled[i]>0?.12:0
      if(!strength)continue
      for(let x=Math.max(0,X(i)-7);x<=Math.min(N-1,X(i)+7);x++)
        for(let z=Math.max(0,Z(i)-7);z<=Math.min(N-1,Z(i)+7);z++){
          const j=x+z*N
          this.pollution[j]=clamp(this.pollution[j]+strength*Math.max(0,1-Math.hypot(x-X(i),z-Z(i))/7)*(this.city.policy.clean?.55:1))
        }
    }
  }
  snapshot(){
    return {
      load:this.roads.map(i=>this.load[i]),riders:this.groups.map(g=>g.riders),
      population:this.populationSample,trips:this.trips
    }
  }
  restore(state){
    const {load,riders,population,trips}=state
    const valid=(a,n,limit)=>a.length===n&&a.every(x=>Number.isFinite(x)&&x>=0&&x<=limit)
    if(!valid(load,this.roads.length,1.46)||!valid(riders,this.groups.length,1e7)||
       !valid(population,this.props.length,200)||!Array.isArray(trips))throw Error('Invalid demand sample')
    this.groups.forEach((g,k)=>g.riders=riders[k])
    for(const trip of trips){
      if(!['car','truck','bus'].includes(trip.kind)||!['Commute','Shopping','City bus','Freight','Visitors'].includes(trip.purpose)||
        !Number.isFinite(trip.weight)||trip.weight<0||trip.weight>10000||!Array.isArray(trip.path)||trip.path.length<2)throw Error('Invalid trip')
      trip.path.forEach((i,k)=>{
        if(!Number.isInteger(i)||!this.adj[i]||k&&!this.adj[i].includes(trip.path[k-1]))throw Error('Invalid path')
        this.flow[i]+=trip.weight
      })
    }
    this.roads.forEach((i,k)=>this.load[i]=load[k])
    this.finishTrips(trips)
    this.services(population)
  }
  path(start,end){
    if(start<0||end<0||this.component[start]!==this.component[end])return []
    const queue=new MinHeap(),pass=++this.pass
    this.cost[start]=0;this.mark[start]=pass;queue.push(start,0)
    while(queue.a.length){
      const i=queue.pop().node
      if(i===end){
        const out=[i]
        while(out.at(-1)!==start)out.push(this.prev[out.at(-1)])
        return out.reverse()
      }
      for(const j of this.adj[i]){
        const c=this.cost[i]+this.time(j)
        if(this.mark[j]!==pass||c<this.cost[j]-.0001){
          this.cost[j]=c;this.mark[j]=pass;this.prev[j]=i
          queue.push(j,c+.68*(Math.abs(X(j)-X(end))+Math.abs(Z(j)-Z(end))))
        }
      }
    }
    return []
  }
  routeTrips(salt) {
    const trips=[], flow=this.flow
    const add=(a,b,kind,w,purpose)=>{
      const path=this.path(a,b)
      if(path.length<2)return
      for(const i of path) flow[i]+=w
      trips.push({path,kind,weight:w,purpose})
    }
    flow.fill(0)
    for(const g of this.groups) {
      // Sample occupied origins deterministically and weight each trip by represented travellers.
      const occupied=list=>list.filter(i=>this.city.tiles[i].people>0)
      const jobs=occupied(g.workplaces),homes=occupied(g.homes),shops=occupied(g.shops),mills=occupied(g.mills)
      let seats=0,riders=0,work=0
      for(const j of jobs)work+=this.city.tiles[j].people
      const table=jobs.map(j=>[j,seats+=this.city.tiles[j].people])
      const jobFor=u=>{
        let lo=0,hi=table.length-1
        while(lo<hi) {const m=(lo+hi)>>1;if(table[m][1]<u)lo=m+1;else hi=m}
        return table[lo][0]
      }
      const step=Math.max(1,Math.ceil(homes.length/630))
      for(let k=0;k<homes.length;k++){
        const i=homes[k],h=this.city.tiles[i].people
        const j=hash(i*29+salt)<.22&&shops.length?shops[Math.floor(hash(i+580)*shops.length)]:jobs.length?jobFor(hash(i*73+salt)*work):null
        if(j==null)continue
        const board=this.provider.bus[i],alight=this.provider.bus[j]
        const transit=board!==alight?Math.sqrt(this.cover.bus[i]*this.cover.bus[j])*(this.city.policy.fares?.82:.59):0
        riders+=h*transit
        if(k%step!==salt%step&&h<75)continue
        add(this.access[i],this.access[j],'car',Math.min(80,h)*(1-transit)*(h>=75?1:step),this.city.tiles[j].type==='shop'?'Shopping':'Commute')
      }
      for(const i of mills)if((i+salt)%3===0||mills.length<12){
        const j=shops.length?this.access[shops[Math.floor(hash(i+salt)*shops.length)]]:g.ports[0]
        if(j!=null)add(this.access[i],j,'truck',this.city.tiles[i].people*1.45,'Freight')
      }
      if(g.stops.length>=2) for(let k=1;k<g.stops.length;k++)add(this.access[g.stops[k-1]],this.access[g.stops[k]],'bus',12,'City bus')
      for(const i of g.attractions){
        const visitors=this.city.tiles[i].visitors||0
        if(!visitors)continue
        const doors=g.ports.length?g.ports:homes.slice(0,3).map(j=>this.access[j])
        for(const j of doors)add(j,this.access[i],'car',visitors*.32/doors.length,'Visitors')
      }
      g.riders=Math.round(riders*.56)
    }
    for(const i of this.roads){
      const cap=(this.city.tiles[i].type==='avenue'?4200:1650)*this.city.budgets.transport
      const inertia=this.trips?.length ? .44 : 0
      this.load[i]=this.load[i]*inertia+clamp(flow[i]/cap,0,1.45)*(1-inertia)
    }
    this.finishTrips(trips)
  }
  finishTrips(trips){
    const flow=this.flow
    let slow=0,total=0
    for(const i of this.roads){
      slow+=flow[i]*clamp(this.load[i]**2*.62)
      total+=flow[i]
    }
    this.traffic=total?1-slow/total:1
    this.trips=trips
    this.busRoads=new Set(trips.filter(t=>t.kind==='bus').flatMap(t=>t.path))
  }
}

// Distances and coordinates are in 32 m cells. Integer coordinates are cell centres.
export const N = 106
export const COUNT = N * N
export const key = (x,z) => x + z*N
export const X = i => i%N
export const Z = i => Math.floor(i/N)
export const clamp = (n,lo=0,hi=1) => Math.max(lo,Math.min(hi,n))
export const inMap = (x,z) => x>=0 && z>=0 && x<N && z<N
export const DIR = [1,N,-1,-N]
export function random(seed) {
  let s = seed >>> 0
  return () => ((s = Math.imul(s,1664525)+1013904223 >>> 0) / 4294967296)
}
export function hash(n) {
  n = Math.imul(n ^ n>>>16,0x7feb352d)
  n = Math.imul(n ^ n>>>15,0x846ca68b)
  return ((n ^ n>>>16)>>>0) / 4294967296
}
export const dist = (a,b) => Math.hypot(X(a)-X(b),Z(a)-Z(b))
export const channel = x => 67 + Math.cos((x-52)*.094)*5 - (x-52)*.205 + 1.2*Math.sin(x*.21)
export const width = x => 6.3 + 1.55*Math.sin(x*.123+.6) + Math.max(0,(x-74)*.22)
export const bank = (x,z) => Math.abs(channel(x)-z)-width(x)
export const water = i => bank(X(i),Z(i)) < .3
export const neighbors = Array.from({length:COUNT},(_,i)=>DIR.map(d=>i+d).filter(j=>j>=0&&j<COUNT&&Math.abs(X(i)-X(j))<=1))

// Costs in city dollars. Upkeep and tax are assessed every simulation day.
export const catalog = {
 street: ['Street',80,1,'Two lanes for local access. Drag between cells to build.'],
 avenue: ['Avenue',200,2.5,'Four lanes. Upgrade busy streets for extra capacity and faster travel.'],
 home: ['Houses',12,0,'Low-density homes. Residents seek jobs and clean air.'],
 flat: ['Apartments',36,0,'Dense housing. Upgrades need jobs, amenities and spare utility capacity.'],
 shop: ['Retail',22,0,'Shops need local customers, workers and freight deliveries.'],
 office:['Offices',40,0,'High-value workplaces. Schools improve demand.'],
 mill: ['Industry',18,0,'Manufacturing provides jobs and freight but pollutes nearby homes.'],
 power:['Power plant',3800,52,'Gas turbines supply 6,000 units across connected roads. Keep away from housing.'],
 wind:['Wind farm',2200,26,'Produces 2,100 units of clean power.'],
 water:['Water works',2400,37,'Supplies 5,000 units of water. Requires power.'],
 school:['School',3000,48,'Improves education and supports offices and dense development.'],
 hospital:['Hospital',5000,72,'Improves health and shields homes against pollution.'],
 fire:['Fire station',2700,42,'Protects property and lowers industrial losses.'],
 police:['Police',2800,46,'Reduces crime and boosts retail productivity.'],
 park:['City park',850,12,'Raises local land value and happiness.'],
 spire:['Sky tower',23500,152,'Observation decks draw visitors. Connect to the map edge and provide power, water and local shopping.'],
 wheel:['Wheel',8200,65,'A moving observation wheel. Earn admission revenue from tourists. Stronger appeal by the river.'],
 marina:['Marina',11500,80,'A waterfront yacht harbor. Place on the riverbank near a road. Docks attract visitors.'],
 bus:['Bus stop',450,16,'Build two or more on the same network. Routes connect stops in build order.'],
 clear:['Demolish',10,0,'Remove roads, buildings and zones. Drag to clear an area.'],
}
export const zones = ['home','flat','shop','office','mill']
export const landmarks = ['spire','wheel','marina']
export const roads = ['street','avenue']
export const civic = ['power','wind','water','school','hospital','fire','police','park','bus','spire','wheel','marina']
export const coverage = {school:17,hospital:21,fire:20,police:20,park:10,bus:9}
export const colors = {
 home:'#8bd776',flat:'#32bf91',shop:'#55b6ff',office:'#bb9bf8',mill:'#f6ba54',
 street:'#a6bfce',avenue:'#a6bfce',power:'#fac554',wind:'#7ee2dc',water:'#45baff',
 school:'#edae63',hospital:'#ff8287',fire:'#ff8056',police:'#6ea3ff',park:'#84dd87',bus:'#66dded',spire:'#ffca75',wheel:'#eeb5cd',marina:'#58d7fa',clear:'#ff9662'
}
export const isRoad = t => t?.type==='street'||t?.type==='avenue'
export const residential = t => t==='home'||t==='flat'
export const baseCap = {home:6,flat:42,shop:10,office:32,mill:18}
export const capacity = t=> Math.round(baseCap[t.type]*[0,1,1.65,2.45,3.6][t.level])
export function footprint(a,b,line) {
  const path=[], x=X(a), z=Z(a), dx=X(b)-x,dz=Z(b)-z
  const sx=Math.sign(dx)||1, sz=Math.sign(dz)||1
  if(line) {
    const horizontal=Math.abs(dx)>=Math.abs(dz)
    for(let u=0;u<=Math.abs(horizontal?dx:dz);u++) path.push(horizontal?a+sx*u:a+sz*N*u)
    for(let u=1;u<=Math.abs(horizontal?dz:dx);u++) path.push(horizontal?key(X(b),z+u*sz):key(x+u*sx,Z(b)))
  } else {
    for(let u=0;u<=Math.abs(dx);u++) for(let v=0;v<=Math.abs(dz);v++) path.push(key(x+u*sx,z+v*sz))
  }
  return path
}
export function frontage(i,tiles) {
  for(const j of neighbors[i]) if(isRoad(tiles[j])) return j
  for(const j of neighbors[i]) {
    if(water(j)) continue
    for(const k of neighbors[j]) if(isRoad(tiles[k])) return k
  }
  return -1
}

export function metropolis(tiles,place) {
  const rng=random(1709)
  // Distinct street plans meet at the river. Three complete crossings.
  const road=(a,b,c,d,wide=false,bridge=false)=>{
    for(const i of footprint(key(a,b),key(c,d),true)){
      if(!bridge && water(i) || tiles[i]?.type==='avenue') continue
      place(i,wide?'avenue':'street')
    }
  }
  for(const x of [7,12,17,22,27,32,37,42,47,52,57,62,67,72,77,82,87,92,97]){
    const lo=x<22||x>87?34:x<37||x>72?24:14
    road(x,lo,x,Math.floor(channel(x)-width(x)-.4),[22,37,52,67,82].includes(x))
  }
  for(let z=14;z<=69;z+=5) {
    const start=z<24?37:z<34?22:7
    const cutoff=x=>channel(x)-width(x)-2.45
    for(let x=start;x<=104-start;x++)if(z<=cutoff(x))road(x,z,x,z,[24,39,54].includes(z))
  }
  for(let x=12;x<94;x+=5) road(x,Math.ceil(channel(x)+width(x)+.45),x, x>=32&&x<=72?99:89,x===37||x===67)
  for(let z=69;z<=99;z+=5)for(let x=z>89?32:12;x<=(z>89?72:92);x++)
    if(z>=channel(x)+width(x)+2.4)road(x,z,x,z,z===84)
  for(const x of [22,42,72,92]) road(x,39,x,89,true,true)
  // Shore roads step along the contour.
  for(const s of [-1,1]){
    const edge = x=>s<0?Math.floor(channel(x)-width(x)-.4):Math.ceil(channel(x)+width(x)+.4)
    for(let x=12;x<92;x++){
      const a=edge(x), b=edge(x+1)
      if((a-b)*s>=0)road(x,a,x+1,b)
      else road(x+1,b,x,a)
    }
  }
  road(0,39,105,39,true)
  road(52,0,52,24,true)
  road(67,94,67,105,true)
  road(0,84,105,84,true)
  // Remove short, isolated shoreline fragments before allocating parcels.
  const seen=new Set([key(52,39)])
  for(const i of seen)for(const j of neighbors[i])if(isRoad(tiles[j]))seen.add(j)
  for(let i=0;i<COUNT;i++) if(!seen.has(i))tiles[i]=null
  // Trim blind stretches at the waterline back to the nearest junction.
  const ends=[...seen].filter(i=>neighbors[i].length===4)
  for(const i of ends){
    let j=i
    while(tiles[j]&&neighbors[j].length===4&&bank(X(j),Z(j))<5.8&&!water(j)){
      const adj=neighbors[j].filter(k=>isRoad(tiles[k]))
      if(adj.length!==1)break
      tiles[j]=null
      j=adj[0]
    }
  }
  const free=(x,z)=>!tiles[key(x,z)]&&!water(key(x,z))&&frontage(key(x,z),tiles)>=0
  function near(x,z,type) {
    for(let r=0;r<10;r++)for(let u=x-r;u<=x+r;u++)for(let v=z-r;v<=z+r;v++)
      if(inMap(u,v)&&free(u,v))return place(key(u,v),type,1)
  }
  near(56,59,'spire')
  near(46,63,'wheel')
  for(const x of [31,49,61,81]){
    for(const offset of [0,-1,1,-2,2]){
      const u=x+offset, v=Math.floor(channel(u)-width(u)-1.4)
      if(free(u,v)){place(key(u,v),'marina',1);break}
    }
  }
  for(let x=14;x<=96;x+=16) for(let z=23;z<=95;z+=17){
    const v= z===74?84:z
    if((x<22||x>82)&&z<32||z>90&&(x<32||x>72)) continue
    for(const [t,dx,dz] of [['school',0,0],['fire',5,2],['hospital',-2,-4],['police',-4,3],['park',3,-3]]) near(x+dx,v+dz,t)
  }
  for(let x=13;x<97;x+=10) {
    near(x,48,'water')
    near(x,x<33?48:29,'power')
    if(x%20===13)near(x,87,'wind')
    near(x,37,'wind')
  }
  for(const z of [38,55,83]) for(let x=21;x<92;x+=10) near(z===55?102-x:x,z,'bus')
  for(let z=14;z<100;z++)for(let x=7;x<98;x++){
    if(!free(x,z))continue
    const i=key(x,z), north=z<channel(x)
    if(north && z < (x<22||x>87?34:x<37||x>72?24:14) || !north && (x<12||x>92||z>(x>=32&&x<=72?99:89)))continue
    const d=Math.hypot(x-51,(z-53)*1.2)
    const d2=Math.hypot(x-76,z-42)
    const dense=d<16||d2<9
    if(rng()<(dense?.022:.12)+(!north?.15:0))continue
    const p=rng(), u=rng()
    if(x>=44&&x<=48&&z>=62){place(i,'park',1);continue}
    if(d>10&&bank(x,z)<2.6&&north&&x>32&&x<65&&p>.55){place(i,'park',1);continue}
    const zone=(x<22&&z<62||x>=86&&z<52||x>80&&z>80)?(p<.84?'mill':'shop'):
      (d<7||d2<4)?(p<.73?'office':'flat'):
      dense?(p<.19?'shop':p<.46?'office':'flat'):
      (p<.14?'shop':p<(north?.37:.22)?'flat':'home')
    if((x>=44&&x<=46&&z>=50&&z<=53)||(x>52&&x<57&&z>=56&&z<59)||rng()<.028) place(i,'park',1)
    else place(i,zone,d<5?4:dense? (u<.16?4:u<.55?3:2):u<.17?2:1)
  }
}

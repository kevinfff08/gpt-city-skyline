import test from 'node:test'
import assert from 'node:assert/strict'
import { City } from '../src/city.js'
import { key as at, water } from '../src/world.js'

function setup(){
  const c=new City('empty')
  const draw=(t,x,z,x2=x,z2=z)=>assert.ok(c.build(c.plan(t,at(x,z),at(x2,z2))))
  draw('street',20,40,45,40)
  draw('wind',20,39)
  draw('water',21,39)
  draw('flat',33,39,43,39)
  draw('mill',33,41,43,41)
  return {c,draw}
}
test('growth requires road-connected water and power and responds to outages',()=>{
  const {c,draw}=setup()
  for(let k=0;k<30;k++)c.tick()
  assert.ok(c.stats.pop>70 && c.stats.jobs>15)
  const pop=c.stats.pop
  assert.ok(c.net.trips.length)
  draw('clear',29,40)
  for(let k=0;k<30;k++)c.tick()
  assert.ok(c.stats.pop<pop*.45)
  draw('street',29,40)
  for(let k=0;k<30;k++)c.tick()
  assert.ok(c.stats.pop>pop*.6)
})
test('construction charges, undo, invalidation and save roundtrip',()=>{
  const {c,draw}=setup(), start=c.money
  draw('avenue',22,40,26,40)
  assert.equal(c.money,start-600)
  assert.ok(c.undo())
  assert.equal(c.money,start)
  assert.equal(c.tiles[at(23,40)].type,'street')
  assert.ok(c.plan('street',at(21,37),at(21,41)).error)
  assert.ok(water(at(52,70)))
  assert.ok(c.plan('office',at(52,70)).error)
  for(let i=0;i<20;i++)c.tick()
  const copy=new City('empty',JSON.parse(c.save()))
  assert.equal(copy.stats.pop,c.stats.pop)
  assert.equal(copy.money,c.money)
})
test('metropolis routes traverse roads, services operate, finances reconcile',()=>{
  const c=new City()
  assert.equal(c.net.groups.length,1)
  for(const {path} of c.net.trips) for(let i=1;i<path.length;i++)assert.ok(c.net.adj[path[i-1]].includes(path[i]))
  assert.ok(c.net.trips.some(t=>t.kind==='bus'))
  const start=c.money
  let delta=0
  for(let n=0;n<100;n++){delta+=c.stats.net;c.tick()}
  assert.equal(c.money,start+delta)
  assert.ok(c.stats.pop>30000&&c.stats.education>0&&c.stats.riders>0)
  assert.ok(c.stats.traffic<1 && c.stats.traffic>0)
})

test('fire response follows access and water, with damage on failure',()=>{
  const {c,draw}=setup()
  for(let k=0;k<27;k++)c.tick()
  const i=at(34,39)
  draw('fire',34,38)
  c.tiles[i].fire={age:0,response:0}
  c.rebuild()
  assert.ok(c.fires[0].path.length)
  assert.equal(c.stats.emergency,115)
  const level=c.tiles[i].level
  for(let k=0;k<5;k++)c.tick()
  assert.equal(c.tiles[i].fire,undefined)
  assert.equal(c.tiles[i].level,level)
  c.tiles[i].fire={age:0,response:0}
  draw('clear',21,39)
  assert.equal(c.fires[0].duration,Infinity)
  for(let k=0;k<7;k++)c.tick()
  assert.equal(c.tiles[i].level,level-1)
})
test('transit demand requires reachable stops and a destination, policies affect receipts',()=>{
  const {c,draw}=setup()
  for(let k=0;k<38;k++)c.tick()
  assert.equal(c.stats.riders,0)
  draw('bus',32,39)
  assert.equal(c.stats.riders,0)
  draw('bus',44,41)
  assert.ok(c.stats.riders>0)
  const paid=c.stats.riders
  c.policy.fares=true;c.rebuild()
  assert.ok(c.stats.riders>paid)
  assert.equal(c.stats.fares,0)
  assert.ok(c.net.busRoads.size>5)
})
test('landmarks earn revenue only with local demand and utility connections',()=>{
  const c=new City()
  assert.ok(c.stats.admission>0)
  assert.ok(c.plan('marina',at(4,4)).error)
  c.net.props.filter(i=>c.tiles[i].type==='water').forEach(i=>{c.tiles[i]=null})
  c.rebuild()
  assert.equal(c.stats.admission,0)
})
test('a loan is unique and amortizes over 300 ticks',()=>{
  const c=new City('empty')
  assert.ok(c.loan())
  assert.ok(!c.loan())
  for(let i=0;i<300;i++)c.tick()
  assert.equal(c.debt,0)
  assert.equal(c.money,55000)
})

test('a mid-cycle save preserves service loads, traffic and future balances',()=>{
  const a=new City()
  for(let k=0;k<47;k++)a.tick()
  const b=new City('metro',JSON.parse(a.save()))
  assert.deepEqual(a.stats,b.stats)
  for(let k=0;k<36;k++){a.tick();b.tick()}
  assert.deepEqual(a.stats,b.stats)
  assert.equal(a.money,b.money)
  const wrong=JSON.parse(b.save())
  wrong.network.trips[0].path=[-1,-2]
  assert.throws(()=>new City('metro',wrong))
})

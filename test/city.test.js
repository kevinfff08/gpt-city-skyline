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

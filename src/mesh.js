import {cross,norm} from './camera.js'
import {bank,hash,clamp,N} from './world.js'

// Each instance carries centre, dimensions, RGB, material, yaw, rise, variation.
export const rgb = hex=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255]
export const tint = (hex,v)=>rgb(hex).map(c=>c*v)
export class Batch {
  constructor(){ this.parts={box:[],leaf:[],roof:[],round:[],cone:[]} }
  add(shape,x,y,z,w,h,d,color,mat=0,angle=0,slope=0,id=0){
    const c=typeof color==='number'?rgb(color):color
    this.parts[shape].push(x,y,z,w,h,d,...c,mat,angle,slope,id)
  }
  box(...a){this.add('box',...a)}
  round(...a){this.add('round',...a)}
  leaf(...a){this.add('leaf',...a)}
  cone(...a){this.add('cone',...a)}
  roof(...a){this.add('roof',...a)}
  bar(x,y,z,u,v,w,thick,c,mat=0,h=thick){
    this.box((x+u)*.5,(y+v)*.5,(z+w)*.5,Math.hypot(x-u,z-w),h,thick,c,mat,Math.atan2(w-z,u-x),v-y)
  }
}
const sub=(a,b)=>a.map((x,i)=>x-b[i])
function tri(out,a,b,c,normal=null){
  const n=normal||norm(cross(sub(b,a),sub(c,a)))
  for(const v of [a,b,c])out.push(...v,...n)
}
function quad(out,a,b,c,d){
  tri(out,a,b,c);tri(out,a,c,d)
}
export function shape(name){
  const m=[]
  if(name==='box'||name==='roof'){
    const a=[-.5,-.5,.5],b=[.5,-.5,.5],c=[.5,.5,.5],d=[-.5,.5,.5]
    const e=[-.5,-.5,-.5],f=[.5,-.5,-.5],g=[.5,.5,-.5],h=[-.5,.5,-.5]
    quad(m,a,e,f,b)
    if(name==='roof'){
      const l=[-.5,.5,0],r=[.5,.5,0]
      quad(m,a,b,r,l);quad(m,f,e,l,r);tri(m,e,a,l);tri(m,b,f,r)
    }else{
      quad(m,a,b,c,d);quad(m,f,e,h,g);quad(m,d,c,g,h)
      quad(m,e,a,d,h);quad(m,b,f,g,c)
    }
  } else {
    const leaf=name==='leaf',count=leaf?6:16
    const ring=(j,y,r,offset=0)=>[Math.cos(j*2*Math.PI/count+offset)*r,y,Math.sin(j*2*Math.PI/count+offset)*r]
    for(let i=0;i<count;i++){
      const a=ring(i,leaf?-.2:-.5,.5),b=ring(i+1,leaf?-.2:-.5,.5)
      const c=ring(i,leaf?.22:.5,leaf?.45:.5,leaf?.37:0),d=ring(i+1,leaf?.22:.5,leaf?.45:.5,leaf?.37:0)
      tri(m,[0,-.5,0],a,b)
      if(name==='cone')tri(m,b,a,[0,.5,0])
      else {
        tri(m,[0,.5,0],d,c)
        tri(m,b,a,c);tri(m,c,d,b)
      }
    }
  }
  return new Float32Array(m)
}
export function altitude(x,z){
  const bd=Math.max(-x,-z,x-N+1,z-N+1,0)
  const shore=bank(x,z)
  const hills=clamp((bd-1)/53)**1.9*(4+3.7*Math.sin(x*.073+z*.066)+1.9*Math.sin(x*.15-z*.067)+1.1*Math.cos(x*.29+z*.21)+Math.min(bd*.145,21)+4.1*Math.cos(x*.029-z*.04)+.38*Math.cos(x*.63+z*.46))
  return -.02+Math.max(0,hills)*clamp(shore/36)*clamp((173-Math.abs(x-53))/58)*.64+clamp((shore-.1)*.49,-.65,0)
}
export function terrain(){
  const m=[]
  const axis=[]
  for(let x=-202;x<308;){
    axis.push(x)
    x+=x< -16||x>122?1.5:x<0||x>106?1:.5
  }
  const point=(x,z)=>[x,altitude(x,z),z]
  for(let i=1;i<axis.length;i++)for(let j=1;j<axis.length;j++){
    const x=axis[i-1],z=axis[j-1],u=axis[i],v=axis[j]
    const a=point(x,z),b=point(u,z),c=point(x,v),d=point(u,v)
    if(Math.max(a[1],b[1],c[1],d[1])<-.32)continue
    tri(m,a,c,b);tri(m,c,d,b)
  }
  return new Float32Array(m)
}

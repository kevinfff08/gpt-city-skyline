import {clamp,N} from './world.js'

export const dot=([a,b,c],[d,e,f])=>a*d+b*e+c*f
export const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
export const norm=a=>a.map(x=>x/Math.hypot(...a))
export function mul(a,b){
  const m=new Float32Array(16)
  for(let i=0;i<16;i++)for(let j=0;j<4;j++)m[i]+=a[i%4+j*4]*b[(i&12)+j]
  return m
}
function view(eye,r,u,b){
  return [r[0],u[0],b[0],0,r[1],u[1],b[1],0,r[2],u[2],b[2],0,-dot(eye,r),-dot(eye,u),-dot(eye,b),1]
}
export function sunMatrix(sun,x,z,radius) {
  const r=norm(cross([0,1,0],sun)),u=cross(sun,r)
  return mul([1/radius,0,0,0,0,1/radius,0,0,0,0,-1/155,0,0,0,0,1],view([x,0,z],r,u,sun))
}
export class Camera {
  constructor(mode) {
    this.target=mode==='metro'?[51,58,31,-.737,.263]:[53,52,24,-.25,.84]
    this.state=[...this.target]
    this.update(1.7,1)
  }
  update(aspect,dt){
    this.aspect=aspect
    const a=this.state,t=this.target
    t[0]=clamp(t[0],0,N-1);t[1]=clamp(t[1],0,N-1)
    t[2]=clamp(t[2],2,128);t[4]=clamp(t[4],.18,1.555)
    for(let j=0;j<5;j++)a[j]+=(t[j]-a[j])*(1-Math.exp(-dt*13))
    const [x,z,d,yaw,pitch]=a
    const b=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]
    this.eye=[x+d*b[0],d*b[1],z+d*b[2]]
    this.right=[Math.cos(yaw),0,-Math.sin(yaw)]
    this.up=cross(b,this.right)
    this.back=b
    const n=this.near=Math.max(.023,d*.004),f=this.far=460
    const h=this.h=.41
    this.matrix=mul([1/(aspect*h),0,0,0,0,1/h,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0],
      view(this.eye,this.right,this.up,b))
  }
  ray(px,py){
    return this.back.map((a,i)=>-a+(px*2-1)*this.h*this.aspect*this.right[i]+(1-2*py)*this.h*this.up[i])
  }
  ground(px,py,height=0) {
    const ray=this.ray(px,py), k=(height-this.eye[1])/Math.min(-.001,ray[1])
    return [this.eye[0]+k*ray[0],this.eye[2]+k*ray[2]]
  }
  pan(dx,dz){
    const yaw=this.state[3]
    this.target[0]+=dx*Math.cos(yaw)+dz*Math.sin(yaw)
    this.target[1]+=dz*Math.cos(yaw)-dx*Math.sin(yaw)
  }
  zoom(n,x=.5,y=.5){
    const a=this.target,d=a[2],next=clamp(d*Math.exp(n),2,128)
    const [u,v]=this.ground(x,y)
    if(Math.hypot(u-a[0],v-a[1])<2*a[2]){
      a[0]+=(u-this.state[0])*(1-next/d);a[1]+=(v-this.state[1])*(1-next/d)
    }
    a[2]=next
  }
}

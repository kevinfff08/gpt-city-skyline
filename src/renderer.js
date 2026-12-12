import { shape,terrain,Batch } from './mesh.js'
import { norm,mul,sunMatrix } from './camera.js'
import { clamp } from './world.js'
import { vertex,fragment,depth,screen,skyFrag,post } from './shaders.js'

function program(gl,vs,fs) {
  const p=gl.createProgram()
  for(const [code,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
    const s=gl.createShader(type)
    gl.shaderSource(s,code);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const uniforms={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const {name,type}=gl.getActiveUniform(p,i)
    const loc=gl.getUniformLocation(p,name)
    uniforms[name]=v=>{
      switch(type){
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc,false,v);break
        case gl.FLOAT_VEC3: gl.uniform3fv(loc,v);break
        case gl.FLOAT_VEC2: gl.uniform2fv(loc,v);break
        case gl.FLOAT: gl.uniform1f(loc,v);break
        default:gl.uniform1i(loc,v)
      }
    }
  }
  return obj=>{
    gl.useProgram(p)
    for(const key in obj)uniforms[key]?.(obj[key])
  }
}
function target(gl,w,h,shadow=false){
  const f=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,f)
  function texture(isDepth){
    const t=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1,isDepth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h)
    for(const param of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,isDepth&&!shadow?gl.NEAREST:gl.LINEAR)
    for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
    if(shadow)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,isDepth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
    return t
  }
  const color=shadow?null:texture(false),depth=texture(true)
  if(shadow){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Render target unavailable')
  return {color,depth,bind(){
    gl.bindFramebuffer(gl.FRAMEBUFFER,f)
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  },dispose(){gl.deleteTexture(color);gl.deleteTexture(depth);gl.deleteFramebuffer(f)}}
}
export class Renderer {
  constructor(canvas){
    const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
    if(!gl)throw Error('WebGL 2 is required. Enable graphics acceleration and reload.')
    this.canvas=canvas
    this.main=program(gl,vertex,fragment)
    this.shadows=program(gl,vertex,depth)
    this.sky=program(gl,screen,skyFrag)
    this.post=program(gl,screen,post)
    this.shadow=target(gl,3072,3072,true)
    this.models={}
    this.batches={}
    this.night=0;this.day=1;this.quality=1.48
    for(const name of ['box','leaf','round','roof','cone','terrain']){
      const a=name==='terrain'?terrain():shape(name)
      const buf=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buf)
      gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW)
      this.models[name]=[buf,a.length/6]
    }
    const t=new Batch()
    t.parts.terrain=[0,0,0,1,1,1,1,1,1,9,0,0,0]
    this.set('terrain',t)
    const water=new Batch()
    water.box(53,-.18,53,460,.04,460,0xffffff,8)
    this.set('water',water)
  }
  set(label,batch,dynamic=false){
    if(!dynamic&&['city','plants','detail'].includes(label))this.invalid=true
    const gl=this.gl, map=this.batches[label]??={}
    for(const [shape,instances] of Object.entries(batch.parts)){
      let mesh=map[shape]
      if(!mesh&&!instances.length)continue
      if(!mesh){
        const [vbo,verts]=this.models[shape]
        const vao=gl.createVertexArray(),buf=gl.createBuffer()
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
        for(let i=0;i<2;i++){
          gl.enableVertexAttribArray(i)
          gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,buf)
        for(let i=2;i<6;i++){
          gl.enableVertexAttribArray(i)
          gl.vertexAttribPointer(i,i===5?4:3,gl.FLOAT,false,52,(i-2)*12)
          gl.vertexAttribDivisor(i,1)
        }
        gl.bindVertexArray(null)
        mesh=map[shape]={vao,buf,verts}
      }
      mesh.count=instances.length/13
      if(mesh.count){
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf)
        gl.bufferData(gl.ARRAY_BUFFER,instances instanceof Float32Array?instances:new Float32Array(instances),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
      }
    }
  }
  draw(...names){
    const gl=this.gl
    for(const name of names) for(const {vao,verts,count} of Object.values(this.batches[name]||{})){
      if(count){gl.bindVertexArray(vao);gl.drawArraysInstanced(gl.TRIANGLES,0,verts,count)}
    }
    gl.bindVertexArray(null)
  }
  render(cam,time,dt,overlay,date){
    const gl=this.gl
    const scale=Math.min(1.55,Math.max(1,devicePixelRatio)*this.quality,Math.sqrt(4300000/(innerWidth*innerHeight)))
    const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
    if(!this.frame||this.canvas.width!==w||this.canvas.height!==h){
      this.canvas.width=w;this.canvas.height=h;this.invalid=true
      this.frame?.dispose();this.mirror?.dispose()
      this.frame=target(gl,w,h);this.mirror=target(gl,Math.ceil(w*.5),Math.ceil(h*.5))
    }
    const phase=date*Math.PI/15
    const light=this.cycle?clamp(.49+.79*Math.cos(phase)):1-this.night
    this.day+=(light-this.day)*Math.min(1,dt*2.9)
    const bind=(i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)}
    const [x,z,d]=cam.state
    const twilight=4.*this.day*(1-this.day)
    const sun=norm([-1,.92-.61*twilight,.24-.78*twilight])
    const radius=clamp(d*1.2,15,110)
    // Cache static passes at a settled camera. Keep near-field vehicle shadows live.
    const lightKey=[Math.round(x*16/radius),Math.round(z*16/radius),Math.round(radius*2),Math.round(twilight*40)].join()
    const refreshLight=this.invalid||d<14||lightKey!==this.lightKey
    if(refreshLight){this.lightVP=sunMatrix(sun,x,z,radius);this.lightKey=lightKey}
    const lightVP=this.lightVP
    const common={eye:cam.eye,sun,day:this.day,time,lightVP,mirror:1,shade:0,overlay:overlay?1:0,resolution:[w,h]}
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
    gl.cullFace(gl.BACK)
    if(refreshLight){
      this.shadow.bind()
      this.shadows({vp:lightVP})
      gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,1.7)
      this.draw('base','furniture','city','plants','detail')
      if(d<14)this.draw('moving')
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }
    bind(0,this.shadow.depth)
    const sky=(flip)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE)
      const scale=(v,k)=>v.map((a,i)=>a*k*(i===1?flip:1))
      this.sky({...common,right:scale(cam.right,cam.aspect*cam.h),up:scale(cam.up,cam.h),front:scale(cam.back,-1)})
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
    }
    const mirrorKey=cam.state.map(v=>v.toFixed(4)).join()+':'+this.day.toFixed(2)+':'+overlay
    if(this.invalid||this.mirrorKey!==mirrorKey){
      this.mirror.bind()
      bind(1,null)
      sky(-1)
      gl.cullFace(gl.FRONT)
      this.main({...common,pass:1,vp:mul(cam.matrix,[1,0,0,0,0,-1,0,0,0,0,1,0,0,-.32,0,1]),eye:[cam.eye[0],-.32-cam.eye[1],cam.eye[2]]})
      this.draw('terrain','base','city','plants')
      this.mirrorKey=mirrorKey
    }
    this.invalid=false
    this.frame.bind()
    sky(1)
    gl.cullFace(gl.BACK)
    bind(1,this.mirror.color)
    this.main({...common,pass:0,vp:cam.matrix})
    this.draw('terrain','water','base','city','plants','furniture','detail','moving')
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    this.draw('guides','cursor')
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h)
    gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST)
    bind(0,this.frame.color);bind(1,this.frame.depth)
    this.post({resolution:[w,h],frame:0,depthMap:1,clip:[cam.near,cam.far]})
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

import {bank,clamp,X,Z} from './world.js'

// A small synthesized ambience mix. No microphone, media or network requests.
export class Soundscape {
  enabled=false
  next=0
  init(){
    const ctx=this.ctx=new AudioContext()
    this.master=ctx.createGain()
    this.master.gain.value=0
    this.master.connect(ctx.destination)
    const source=ctx.createBufferSource()
    const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let k=0;k<samples.length;k++)samples[k]=Math.random()*2-1
    source.buffer=buffer
    source.loop=true
    this.wind=this.band(source,450,.65)
    this.surf=this.band(source,1400,.45)
    this.road=this.band(source,112,1.7)
    source.start()
  }
  band(source,hz,q){
    const ctx=this.ctx,b=ctx.createBiquadFilter(),gain=ctx.createGain()
    b.type='bandpass'
    b.frequency.value=hz;b.Q.value=q
    gain.gain.value=0
    source.connect(b);b.connect(gain);gain.connect(this.master)
    return gain
  }
  toggle(){
    if(!this.ctx)this.init()
    this.enabled=!this.enabled
    this.ctx.resume()
    this.master.gain.setTargetAtTime(this.enabled?.29:0,this.ctx.currentTime,.06)
    if(this.enabled)this.chime()
  }
  note(hz,delay,length,volume,type='sine',end=hz){
    if(!this.enabled)return
    const ctx=this.ctx,o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
    o.type=type
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(g);g.connect(this.master)
    o.start(t);o.stop(t+length)
  }
  chime(down=false){
    this.note(down?252:392,0,.23,.18,'triangle')
    this.note(down?147:587,.07,.37,.12)
  }
  mix(game){
    if(!this.enabled)return
    const [x,z,d]=game.cam.state,t=this.ctx.currentTime
    const river=clamp(1-bank(x,z)/6),near=clamp(1-d/47)
    let activity=0
    for(const i of game.city.net.roads){
      const r=Math.hypot(X(i)-x,Z(i)-z)
      if(r<6)activity+=game.city.net.flow[i]/(2+r*r)
    }
    const street=clamp(activity/4500)
    this.wind.gain.setTargetAtTime(.16+.03*Math.sin(t*.39),t,.22)
    this.surf.gain.setTargetAtTime(river*(.114+.056*Math.sin(t*1.35)),t,.4)
    this.road.gain.setTargetAtTime(street*(.23+.46*near),t,.3)
    if(t>this.next&&game.speed){
      this.next=t+3+Math.random()*9
      if(street>.38&&near>.3){
        this.note(352,0,.33,.052,'triangle')
        this.note(436,0,.36,.038,'triangle')
      }else if(!game.view.night){
        this.note(2440,0,.127,.03,'sine',3560)
        this.note(2700,.132,.166,.02,'sine',3100)
      }
    }
  }
}

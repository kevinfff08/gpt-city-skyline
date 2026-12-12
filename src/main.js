import { City } from './city.js'
import { Renderer } from './renderer.js'
import { Camera } from './camera.js'
import { vegetation,buildings } from './urban.js'
try{
 const canvas=document.getElementById('world')
 const game=window.game={city:new City(),cam:new Camera('metro'),view:new Renderer(canvas)}
 const {city,cam,view}=game
 const {m,f}=buildings(city)
 view.set('city',m);view.set('detail',f);view.set('plants',vegetation(city))
 let frames=0,then=performance.now()
 function frame(now){
  cam.update(innerWidth/innerHeight,.08)
  view.render(cam,now*.001,.08,false)
  frames++
  if(now-then>=1000){console.log('fps',frames*1000/(now-then));frames=0;then=now}
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}catch(e){document.querySelector('#error').textContent=e.stack;console.error(e)}

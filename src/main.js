import { Game } from './game.js'
import { UI } from './ui.js'

function error(e){
  document.getElementById('error').textContent=e.message
  console.error(e)
}
try {
  const game=new Game(document.getElementById('world'))
  game.run(new UI(game))
  if(location.hash==='#debug')window.game=game
} catch(e){error(e)}

import { icon,logo,illustration } from './icons.js'
import { X,Z,N,key,water,colors,zones,roads,civic,catalog,isRoad,capacity,residential,clamp,bank } from './world.js'
import { City } from './city.js'
import { storageRead } from './game.js'

const $=id=>document.getElementById(id)
const num=x=>Math.round(x).toLocaleString('en-US')
const cash=x=>(x<0?'−':'')+'$'+num(Math.abs(x))
const pct=v=>Math.round(100*v)+'%'
const signed=x=>(x>0?'+':'')+num(x)
const net=x=>(x>=0?'+':'')+cash(x)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const actions={
 roads:['Roads','street','avenue'], zones:['Zoning',...zones], utilities:['Utilities','wind','power','water'],
 services:['Services','school','hospital','fire','police'],parks:['Parks & landmarks','park','spire','wheel','marina'],transit:['Transit','bus'],clear:['Demolish','clear']
}
const layers={zones:'Land use',traffic:'Traffic',power:'Electricity',water:'Water',value:'Desirability',pollution:'Air quality',school:'Education',hospital:'Health',police:'Safety',fire:'Fire cover',park:'Recreation',bus:'Transit'}
const speed=[0,1,3,8]
const button=(id,label,title='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+id+'"'+(title?' aria-label="'+esc(title)+'" data-tip="'+esc(title)+'"':'')+'>'+label+'</button>'
const small=(id,name,label)=>button(id,icon(name),label,'square')
const line=(a,b,cls='')=>'<div class="line"><span>'+a+'</span><b class="'+cls+'">'+b+'</b></div>'
const bar=(label,value,col='#53dfc6')=>line(label,pct(value))+'<div class="bar"><i style="background:'+col+';width:'+pct(clamp(value))+'"></i></div>'
const heading=s=>'<h4>'+s+'</h4>'
const badge=(color,label)=>'<i class="dot" style="background:'+color+'"></i>'+label
const row=(id,name,text,detail='')=>button(id,icon(name,19)+'<span>'+text+(detail?'<small>'+detail+'</small>':'')+'</span>'+icon('arrow',15),'','row')
const message=s=>'<p>'+s+'</p>'
const date=d=>new Date(Date.UTC(2032,3,1+d)).toLocaleDateString('en-GB',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const noneConnected=c=>c.net.props.some(i=>c.net.access[i]<0)
const arrowColor=x=>x<0?'bad':'good'
const fine=(t)=>'<span class="sub">'+t+'</span>'
function graph(data,color){
  const l=Math.min(...data),h=Math.max(...data)
  const points=data.map((v,i)=>i*300/(data.length-1)+','+(59-(v-l)*54/(h-l||1))).join(' ')
  return '<svg class="plot" viewBox="0 0 300 64"><path d="M0 59H300M0 32H300M0 5H300" stroke="white" stroke-opacity=".09"/><polygon points="0,64 '+points+' 300,64" fill="'+color+'" opacity=".12"/><polyline points="'+points+'" stroke="'+color+'" stroke-width="2" fill="none"/></svg>'
}
function sliders(g,section,labels){
  return Object.keys(labels).map(k=>{
    const tax=section==='tax',v=Math.round(g.city[section][k]*(tax?1:100))
    return '<label class="slider"><span>'+labels[k]+'</span><input aria-label="'+labels[k]+'" type="range" data-section="'+section+'" data-key="'+k+'" min="'+(tax?3:50)+'" max="'+(tax?25:150)+'" step="'+(tax?1:5)+'" value="'+v+'"><b>'+v+'%</b></label>'
  }).join('')
}
export class UI {
  constructor(g){
    this.g=g
    $('hud').innerHTML=`
      <div id="top">
        <div class="glass group brand">${button('menu',logo+'<span><b id="name"></b><small id="rank"></small></span>'+icon('down',14),'City menu, new game and saves')}</div>
        <div class="glass group stats">
          ${button('stats',icon('people',22)+'<span id="population"></span>','Population and jobs')}
          ${button('budget',icon('cash',23)+'<span id="funds"></span>','Budget and taxes')}
          ${button('happy',icon('happy',22)+'<span id="mood"></span>','Resident happiness')}
          ${button('demand','<div id="demand"></div>','Zoning demand')}
        </div>
      </div>
      <div class="glass group tools" id="topright">
        ${button('switch',icon('plus',16)+'<span id="mode"></span>','','switch')}
        ${small('day','sun','Toggle daylight · N')}${small('save','save','Quick save')}${small('help','help','How to play · ?')}${small('menu','menu','City menu · Esc')}
      </div>
      <div id="alerts"></div>
      <div class="glass tools" id="rail">
        ${small('layers','layers','Map layers · L')}${small('budget','budget','Budget · B')}${small('stats','chart','City statistics')}${small('traffic','car','Traffic flow')}${small('photo','camera','Photo mode · H')}
      </div>
      <div id="side" class="glass" hidden></div>
      <div id="clock" class="glass">
        <div><i id="pulse"></i><b id="date"></b><span id="tempo"></span></div>
        <div class="group">${['pause','play','fast','fastest'].map((name,k)=>button('speed-'+k,icon(name,17),['Pause · Space','Normal · 1','Fast · 2','Very fast · 3'][k],'time')).join('')}</div>
      </div>
      <div id="center">
        <div id="toast" class="glass" hidden></div>
        <div id="tray" class="glass" hidden></div>
        <div id="dock" class="glass group">
          ${button('inspect',icon('inspect',24)+'<span>Inspect</span>','Inspect and pan · Esc','tool')}
          <i class="divider"></i>
          ${Object.entries(actions).map(([k,[name]])=>button('cat-'+k,illustration(k)+'<span>'+(k==='parks'?'Parks':name)+'</span>',name+(k==='roads'?' · T':k==='zones'?' · Z':k==='clear'?' · X':''),'tool')).join('')}
          <i class="divider"></i>
          ${button('undo',icon('undo',23)+'<span>Undo</span>','Undo construction · Ctrl+Z','tool')}
        </div>
      </div>
      <div id="navigation">
        <div class="glass" id="navigator">${button('north','<span id="arrow"><b>N</b><svg viewBox="0 0 20 20"><path d="m10 0 7 18-7-4-7 4Z" fill="#e3edf7"/><path d="M10 0v14l7 4Z" fill="#63dcca"/></svg></span>','Face north')}${small('home','focus','Return to city centre · Home')}${small('in','plus','Zoom in')}${small('out','minus','Zoom out')}</div>
        <div class="glass" id="minimap"><canvas id="map" width="320" height="232" aria-label="City map"></canvas></div>
      </div>
      <div id="cursor" hidden></div><div id="tooltip" hidden></div>
      <div id="veil" hidden><div class="glass" id="dialog"></div></div>
      <input type="file" accept="application/json,.json" id="import" hidden>
    `
    $('hud').addEventListener('click',e=>{
      const b=e.target.closest('button')
      if(b){$('tooltip').hidden=true;this.action(b.dataset.action)}
      if(e.target===$('veil'))this.cancel()
    })
    $('hud').addEventListener('input',e=>{
      const t=e.target
      if(t.type==='range'){
        const {section,key}=t.dataset
        g.city[section][key]=Number(t.value)/(section==='tax'?1:100)
        t.nextElementSibling.textContent=t.value+'%'
      }
    })
    $('hud').addEventListener('change',e=>{
      const t=e.target
      if(t.type==='range')this.recalculate()
      if(t.id==='import'&&t.files.length){t.files[0].text().then(raw=>g.restore(raw));t.value=''}
    })
    $('hud').addEventListener('pointerover',e=>{
      const b=e.target.closest('[data-tip]')
      if(!b)return
      const tip=$('tooltip'),r=b.getBoundingClientRect()
      tip.textContent=b.dataset.tip;tip.hidden=false
      tip.style.left=clamp(r.left+r.width*.5-tip.offsetWidth*.5,8,innerWidth-tip.offsetWidth-8)+'px'
      tip.style.top=(r.top<90?r.bottom+8:r.top-tip.offsetHeight-8)+'px'
    })
    $('hud').addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))$('tooltip').hidden=true})
    const jump=e=>{
      g.rider=null
      const r=$('map').getBoundingClientRect()
      g.cam.target[0]=(e.clientX-r.left)/r.width*N
      g.cam.target[1]=(e.clientY-r.top)/r.height*N
    }
    $('map').onpointerdown=jump
    $('map').onpointermove=e=>{if(e.buttons)jump(e)}
    this.reset()
  }
  reset(){
    this.modal=null;this.panel=null;this.category=null;this.previous=1
    $('hud').classList.remove('photo');$('veil').hidden=true
    $('toast').hidden=true
    this.refresh();this.tray()
    if(this.g.city.mode==='empty'&&!this.g.city.net.roads.length)this.open('guide')
  }
  toast(s){
    clearTimeout(this.timeout)
    $('toast').textContent=s;$('toast').hidden=false
    this.timeout=setTimeout(()=>$('toast').hidden=true,2550)
  }
  cursor(p,text,bad){
    const el=$('cursor')
    el.hidden=!text
    if(!text)return
    el.textContent=text;el.className=bad?'invalid':''
    el.style.left=Math.min(p[0]+19,innerWidth-el.offsetWidth-10)+'px'
    el.style.top=(p[1]-48)+'px'
  }
  refresh(){
    const g=this.g,c=g.city,s=c.stats
    $('mode').textContent=c.mode==='metro'?'New sandbox':'Port Azure'
    $('name').textContent=c.name
    $('rank').textContent=['Settlement','Village','Town','Borough','City','Metropolis'][c.milestone]
    const change=s.pop-(c.history.at(-2)?.[0]??s.pop)
    $('population').innerHTML='<b>'+num(s.pop)+'</b><small class="'+arrowColor(change)+'">'+(change?signed(change)+' today':'Population')+'</small>'
    $('funds').innerHTML='<b class="'+(c.money<0?'bad':'')+'">'+cash(c.money)+'</b><small class="'+arrowColor(s.net)+'">'+net(s.net)+' / day</small>'
    $('mood').innerHTML='<b>'+pct(s.happiness)+'</b><small>Happiness</small>'
    $('demand').innerHTML=zones.map(t=>'<i style="--c:'+colors[t]+';--p:'+pct(s.demand[t])+'"></i>').join('')
    $('date').textContent=date(c.day)
    $('tempo').textContent=g.speed?g.speed+'×':'Paused'
    $('pulse').className=g.speed?'':'paused'
    $('hud').querySelectorAll('.time').forEach((el,i)=>el.classList.toggle('active',speed[i]===g.speed))
    $('hud').querySelector('[data-action="day"]').innerHTML=icon(g.view.night||g.view.cycle&&g.view.day<.5?'moon':'sun')
    const issues=[]
    if(c.fires.length)issues.push(['fire-alert','Fire · '+(c.fires[0].duration<Infinity?'Crew dispatched':'No local response')])
    if(c.money<0)issues.push(['budget','City in debt'])
    if(noneConnected(c))issues.push(['isolated','Disconnected lots'])
    const activeGrids=c.net.groups.filter(group=>group.homes.length||group.workplaces.length)
    if(activeGrids.some(group=>group.p<1))issues.push(['power','Power shortage'])
    if(activeGrids.some(group=>group.w<1&&group.p>0))issues.push(['water','Water shortage'])
    if(s.traffic<.47)issues.push(['traffic','Heavy traffic'])
    if(s.unemployment>.24&&s.pop>50)issues.push(['stats','Unemployment '+pct(s.unemployment)])
    if(s.pop&&s.happiness<.5)issues.push(['happy','Low happiness'])
    if(c.mode==='empty'&&!this.panel&&!this.category&&s.pop<100)issues.unshift(['guide','Getting started'])
    $('alerts').innerHTML=issues.slice(0,2).map(([id,s])=>button(id,icon(id==='guide'?'help':'alert',15)+s,'','alert glass')).join('')
    if(!$('side').querySelector('input:active'))this.side()
    if(this.category)this.tray()
  }
  open(id){
    this.panel=id
    this.refresh()
  }
  inspect(i){
    if(this.g.route){this.g.rider=null;this.g.route=null;this.g.guides()}
    this.g.selection=i
    if(i<0){this.cancel();return}
    this.open('parcel')
  }
  side(){
    const g=this.g,c=g.city,n=c.net,s=c.stats,el=$('side')
    el.hidden=!this.panel
    if(!this.panel)return
    const old=el.scrollTop
    let title='',body=''
    if(this.panel==='budget'){
      title='City budget'
      body=line('Daily balance',net(s.net),arrowColor(s.net))+line('Revenue',cash(s.revenue))+line('Expenditure',cash(s.expenses))+
        heading('Tax rates')+sliders(g,'tax',{housing:'Residential',business:'Business',industry:'Industrial'})+
        heading('Funding')+sliders(g,'budgets',{utilities:'Utilities',services:'Services',transport:'Transport'})+
        heading('Daily accounts')+line('Residential tax',cash(s.tax.housing))+line('Business & industry',cash(s.tax.business+s.tax.industry))+line('Fares',cash(s.fares))+line('Admission fees',cash(s.admission))+
        line('Roads & transit',cash(-s.upkeep.transport))+line('Utilities',cash(-s.upkeep.utilities))+line('Public services',cash(-s.upkeep.services))+line('Policies & debt',cash(-s.extras-s.repayment))+line('Emergency response',cash(-s.emergency))+
        heading('Policies')+['clean','fares'].map((k,j)=>button('policy-'+k,(j?'Free transit':'Clean industry')+'<b>'+(c.policy[k]?'On':'Off')+'</b>','','toggle '+(c.policy[k]?'chosen':''))).join('')+
        message('Clean industry cuts emissions by 45%. Free transit attracts more riders. Both policies cost money.')+
        (c.debt?line('Loan outstanding',cash(c.debt)):row('loan','budget','Borrow $50,000','Repay $200 daily for 300 days'))
    }
    if(this.panel==='stats'){
      title='City statistics'
      body=line('Population',num(s.pop))+line('Filled jobs',num(s.workers))+line('Active positions',num(s.jobs))+line('Unemployment',pct(s.unemployment))+line('Daily transit riders',num(s.riders))+line('Daily visitors',num(s.visitors))+
        heading('Quality of life')+bar('Happiness',s.happiness)+bar('School access',s.education)+bar('Traffic flow',s.traffic)+
        heading('Utilities used')+line('Power',num(s.electric)+' / '+num(s.power))+line('Water',num(s.waterUse)+' / '+num(s.water))+
        heading('Development demand')+zones.map(t=>bar(catalog[t][0],s.demand[t],colors[t])).join('')+
        (c.history.length>1?heading('Population · '+c.history.length+' days')+graph(c.history.map(a=>a[0]),'#6ae6ce')+heading('Daily balance')+graph(c.history.map(a=>a[1]),'#e9c882'):'')
    }
    if(this.panel==='layers'){
      title='Map layers'
      const k=g.layer
      body='<div class="layers">'+Object.entries(layers).map(([id,label])=>button('layer-'+id,label,'','chip '+(id===k?'chosen':''))).join('')+'</div>'
      if(k){
        body+=heading(layers[k])
        if(k==='traffic')body+=bar('Traffic flow',s.traffic)+line('Sampled trips',num(n.trips.length))+message('Widen busy red streets, add bus stops or build another crossing. Congestion also reduces service reach.')
        if(k==='zones')body+=zones.map(t=>line(badge(colors[t],catalog[t][0]),num(s.occupied[t])+' / '+num(s.supply[t]))).join('')
        else if(k==='bus')body+=line('Daily riders',num(s.riders))+message('Blue roads carry buses. Build stops in sequence along connected roads.')
        else{
          if(['power','water'].includes(k))body+=line('Usage',num(k==='power'?s.electric:s.waterUse)+' / '+num(s[k]))
          body+='<div class="legend"></div>'+line(k==='traffic'?'Gridlock':'Poor',k==='traffic'?'Free flow':'Excellent')
          if(k!=='traffic')body+=message('Blue marks providers. Select a building to inspect its access and occupancy.')
        }
        body+=button('layers-off','Hide layer','','secondary')
      }else body+=message('Choose a layer to compare districts. Press L to return to the city.')
    }
    if(this.panel==='parcel'){
      const i=g.selection,t=c.tiles[i],group=n.group(i)
      title=t?catalog[t.type][0]:water(i)?'River':'Open land'
      body=line('Map coordinate',X(i)+' / '+Z(i))
      if(t){
        if(isRoad(t)){
          body+=line('Connections',n.adj[i].length)+line('Trip volume',num(n.flow[i]))+bar('Capacity used',n.load[i],n.load[i]>.9?'#ff936a':'#66dfce')+line('Daily upkeep',cash(catalog[t.type][2]*(water(i)?2:1)*c.budgets.transport))
          const trips=n.trips.filter(t=>t.path.includes(i))
          if(trips.length){
            body+=heading('Sampled journeys')
            const seen=new Set()
            for(const trip of trips){
              if(seen.has(trip.purpose))continue
              seen.add(trip.purpose)
              body+=row('trace-'+n.trips.indexOf(trip),'pin',trip.purpose,num((trip.path.length-1)*32)+' m · Show route')
            }
            if(g.route)body+=button('ride',g.rider?'Stop following':'Follow vehicle','','primary')+button('end-trace','Hide journey','','secondary')
          }
          if(t.type==='street')body+=row('upgrade','plus','Upgrade to avenue',cash(c.plan('avenue',i).cost))
        }else{
          if(t.fire){
            const fire=c.fires.find(f=>f.i===i)
            body+=heading('Building fire')+line('Fire service',fire.duration===Infinity?'Unreachable':'En route',fire.duration===Infinity?'bad':'good')+
              bar('Response',t.fire.response)+line('Damage in',(7-t.fire.age)+' days')
            if(!t.fire.aid)body+=row('aid','plus','Request mutual aid','Next day · $1,500')
            else body+=message('Mutual aid arrives tomorrow.')
          }
          if(n.capacity[i])body+=bar('Provider load',n.served[i]/n.capacity[i])+line('Demand / capacity',num(n.served[i])+' / '+num(n.capacity[i]))
          if(zones.includes(t.type)){
            body+=line('Building level',t.level?'Level '+t.level:'Vacant')+line(residential(t.type)?'Residents':'Positions',t.people+' / '+capacity(t))+
              bar('Desirability',t.score||0)+bar('Development',Math.max(0,t.progress))
            if(!group)body+=message('Build a road within two cells.')
            else if(!group.p||!group.w)body+=message('Connect a power source and water works on this road network.')
            else if(!t.level)body+=message('Construction depends on demand, local jobs and workers.')
            body+=heading('Neighborhood')+bar('Clean air',1-n.pollution[i])+Object.keys(n.cover).map(k=>bar(layers[k],n.cover[k][i])).join('')
          }else body+=message(catalog[t.type][3])+line('Base upkeep',cash(catalog[t.type][2])+' / day')
          if(t.visitors!=null)body+=line('Daily visitors',num(t.visitors))+line('Ticket revenue',cash(t.income))
          body+=heading('Network')+line('Road access',group?'Connected':'Isolated',group?'good':'bad')+bar('Power',group?.p??0)+bar('Water',group?.w??0)
        }
        body+=row('delete','close','Demolish','Cost $10')
      }else body+=message(water(i)?'Drag a road across the river to build a bridge.':'Choose a construction tool from the dock below.')
      body+=button('focus','Centre here','','secondary')
    }
    if(this.panel==='guide'){
      title='Found your city'
      const items=[
        ['roads','Build a street','Drag across open land.',n.roads.length>0],
        ['utilities','Supply electricity','Place a wind farm near the street.',s.power>0],
        ['utilities','Add water works','Connect to the same street.',s.water>0],
        ['zones','Zone homes','Drag houses or apartments within two cells of a road.',n.lots.some(i=>residential(c.tiles[i].type))],
        ['zones','Create jobs','Paint retail or industry. Keep factories away from homes.',n.lots.some(i=>!residential(c.tiles[i].type))]]
      body=items.map(([id,a,b,done])=>row('cat-'+id,done?'check':'arrow',a,b)).join('')+bar('First 100 residents',s.pop/100)+message('Let time run for construction. At 100 residents you earn $2,500. Open the city menu to return to this guide.')
    }
    el.innerHTML='<div class="title"><h2>'+title+'</h2>'+small('close','close','Close')+'</div>'+body
    el.scrollTop=old
  }
  tray(){
    const el=$('tray'),cat=this.category,g=this.g
    $('dock').querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.action===(cat?'cat-'+cat:'inspect')))
    $('world').classList.toggle('placing',!!cat)
    el.hidden=!cat
    if(!cat)return
    const [name,...list]=actions[cat],t=g.tool,[label,price,upkeep,description]=catalog[t]
    el.innerHTML='<div class="title"><h3>'+name+'</h3>'+small('cancel','close','Exit construction · Esc')+'</div>'+
      (list.length>1?'<div class="choices">'+list.map(k=>button('tool-'+k,badge(colors[k],catalog[k][0])+(cat==='zones'?'<i class="meter" style="width:'+pct(g.city.stats.demand[k])+';background:'+colors[k]+'"></i>':''),'','chip '+(t===k?'chosen':''))).join('')+'</div>':'')+
      '<div class="price"><strong>'+label+'</strong><b>'+cash(price)+(civic.includes(t)?'':' / cell')+'</b>'+(upkeep?fine('$'+upkeep+' / day'):'')+'</div>'+
      message(description)+fine((cat==='roads'?'Bridges cost 5×. ':cat==='zones'?'Drag within two cells of a road. ':civic.includes(t)?'Gold means no access. ':'')+'Shift + drag to pan · Right-click to exit')
  }
  choose(cat,tool=actions[cat][1]){
    this.category=cat
    this.panel=null
    this.g.selectTool(tool)
    this.refresh();this.tray()
  }
  cancel(){
    if(this.modal){this.modal=null;$('veil').hidden=true;return}
    if(this.g.photo){this.g.photo=false;this.g.tour=false;$('hud').classList.remove('photo');return}
    this.category=null;this.panel=null
    this.g.selectTool(null);this.refresh();this.tray()
  }
  recalculate(){
    const c=this.g.city
    c.net.routeTrips(Math.floor(c.day/14));c.net.services();c.assess()
    this.g.guides();this.refresh()
  }
  dialog(which){
    this.modal=which
    $('veil').hidden=false
    const g=this.g,c=g.city
    let title,body
    if(which==='menu'){
      title='City menu'
      body='<div class="rename"><input id="cityname" value="'+esc(c.name)+'" maxlength="24" aria-label="City name">'+button('rename','Rename','','chip')+'</div>'+
        row('new-empty','plus','New sandbox','Start with $65,000 and an empty valley')+row('new-metro','globe','Explore Port Azure','Start a fresh metropolis')+
        heading('Saved cities')+row('save','save','Save current city','Replace the quick save on this device')
      for(const [id,title] of [['manual','Quick save'],['auto-metro','Metropolis autosave'],['auto-empty','Sandbox autosave']]){
        const raw=storageRead(id)
        if(raw)try{const {city}=JSON.parse(raw);body+=row('load-'+id,'folder',esc(city.name)+' · '+date(city.day),title)}catch{}
      }
      body+='<div class="choices">'+button('export',icon('export',16)+' Export JSON','','chip')+button('import',icon('folder',17)+' Import JSON','','chip')+'</div>'+
        heading('Game')+row('guide','pin','Sandbox guide')+row('help','help','How to play')+
        row('sound','sound','City sounds',g.sound.enabled?'On':'Off')+
        row('cycle','moon','Automatic lighting',g.view.cycle?'On · 30 days per cycle':'Off')+
        row('quality','sun','Render quality',g.view.quality===1?'Standard':g.view.quality>1?'High':'Performance')
    }else if(which==='help'){
      title='How to play'
      body=message('Grow a thriving city by balancing jobs, housing, public services and taxes. Click the city name to create a sandbox or load a save.')+
        heading('Camera & editing')+
        [['Move','Drag · WASD'],['Orbit & tilt','Right drag · Q E · R F'],['Zoom','Scroll wheel'],['Pan while building','Shift + drag'],['Exit tool','Right-click · Esc'],['Undo construction','Ctrl + Z'],['Time','Space · 1 · 2 · 3'],['Layers & budget','L · B'],['Day / night','N'],['Photo mode / orbit','H · O']].map(([a,b])=>line(a,b)).join('')+
        heading('City planning')+message('Drag a road, then connect power and water. Each parcel needs a road within two cells. Services follow streets and suffer in traffic. Paint zones beside roads and allow several days for development.')+
        message('Demand bars show houses, apartments, retail, offices and industry. Dense buildings upgrade with sustained high occupancy, amenities and demand. Inspect a building to find local problems. Select a busy road to trace a journey or follow a vehicle. Gold previews need a road. Green marks streets within service reach.')+
        row('guide','pin','Open sandbox guide')
    }else{
      title='Switch cities?'
      body=message('Your current city will be saved to its autosave slot. The quick save will stay unchanged.')+
        button('confirm-'+which,'Continue','','primary')+button('close','Cancel','','secondary')
    }
    $('dialog').innerHTML='<div class="title"><h2>'+title+'</h2>'+small('close','close','Close')+'</div>'+body
    $('dialog').scrollTop=0
  }
  action(a){
    const g=this.g,c=g.city
    const dismiss=()=>{this.modal=null;$('veil').hidden=true}
    if(a.startsWith('trace-')){
      const trip=c.net.trips[+a.slice(6)]
      if(trip){g.showRoute(trip);this.side()}
      return
    }
    if(a.startsWith('speed-')){
      g.speed=speed[+a.slice(6)]
      if(g.speed)this.previous=g.speed
      this.refresh();return
    }
    if(a.startsWith('cat-')){this.choose(a.slice(4));return}
    if(a.startsWith('tool-')){this.choose(this.category,a.slice(5));return}
    if(a.startsWith('layer-')){
      const k=a.slice(6);g.setLayer(g.layer===k?null:k)
      this.open('layers');return
    }
    if(a.startsWith('policy-')){
      const k=a.slice(7)
      c.policy[k]=!c.policy[k];this.recalculate();return
    }
    if(a.startsWith('new-')||a.startsWith('load-')){this.dialog(a);return}
    if(a.startsWith('confirm-')){
      const id=a.slice(8)
      const raw=id.startsWith('load-')?storageRead(id.slice(5)):null
      if(!g.save('auto-'+c.mode,true)&&!this.storageWarned){
        this.storageWarned=true;dismiss();this.toast('Storage full. Export first or repeat to switch without saving.');return
      }
      this.storageWarned=false
      dismiss()
      if(raw)g.restore(raw)
      else g.load(new City(id.slice(4)))
      return
    }
    switch(a){
      case 'inspect':case 'cancel':case 'close':this.cancel();return
      case 'sound':g.sound.toggle();this.dialog('menu');return
      case 'cycle':g.view.cycle=!g.view.cycle;this.dialog('menu');return
      case 'day':g.view.cycle=false;g.view.night=g.view.day>.5?1:0;this.refresh();return
      case 'save':g.save();dismiss();return
      case 'switch':this.dialog(c.mode==='metro'?'new-empty':'new-metro');return
      case 'menu':case 'help':this.dialog(a);return
      case 'rename':c.name=$('cityname').value.trim().slice(0,24)||c.name;this.refresh();dismiss();return
      case 'export':{
        const data=JSON.stringify({city:JSON.parse(c.save()),cam:g.cam.target,night:g.view.night})
        const url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
        const link=document.createElement('a')
        link.href=url;link.download='Port-Azure-day-'+c.day+'.json';link.click()
        setTimeout(()=>URL.revokeObjectURL(url),2000);return
      }
      case 'import':$('import').click();return
      case 'quality':g.view.quality=g.view.quality===1?1.48:g.view.quality>1?.75:1;this.dialog('menu');return
      case 'guide':case 'budget':case 'happy':case 'stats':case 'demand':case 'layers':case 'traffic':case 'power':case 'water':{
        const id=['happy','demand'].includes(a)?'stats':['power','water','traffic'].includes(a)?'layers':a
        dismiss()
        const close=this.panel===id&&a===id
        this.cancel()
        if(close)return
        if(id==='layers'&&id!==a)g.setLayer(a)
        this.open(id);return
      }
      case 'layers-off':g.setLayer(null);this.side();return
      case 'isolated':this.cancel();this.inspect(c.net.props.find(i=>c.net.access[i]<0));this.action('focus');return
      case 'fire-alert':{
        this.cancel();this.inspect(c.fires[0].i);this.action('focus');return
      }
      case 'aid':{
        const t=c.tiles[g.selection]
        if(c.money<1500){this.toast('Insufficient funds');return}
        if(t?.fire&&!t.fire.aid){c.money-=1500;t.fire.aid=true;this.refresh()}
        return
      }
      case 'ride':{
        if(g.rider)g.rider=null
        else{
          const match=g.route.path.join()
          g.rider=g.motion.cars.find(c=>c.path.join()===match||c.path.slice().reverse().join()===match)
          if(!g.rider)g.rider=g.motion.cars.find(c=>c.path.includes(g.selection))
          if(!g.rider)this.toast('This vehicle has completed its trip.')
        }
        this.side();return
      }
      case 'end-trace':g.rider=null;g.route=null;g.guides();this.side();return
      case 'focus':g.cam.target[0]=X(g.selection);g.cam.target[1]=Z(g.selection);g.cam.target[2]=Math.max(7,c.heights[g.selection]*3);return
      case 'delete':case 'upgrade':g.edit(c.plan(a==='delete'?'clear':'avenue',g.selection));this.cancel();return
      case 'undo':g.undo();return
      case 'home':g.cam.target=g.city.mode==='metro'?[51,58,31,-.737,.263]:[53,52,24,-.25,.84];return
      case 'north':g.cam.target[3]=0;return
      case 'in':g.cam.zoom(-.32);return
      case 'out':g.cam.zoom(.32);return
      case 'loan':if(c.loan())this.refresh();return
      case 'photo':if(g.photo)this.cancel();else{this.cancel();g.photo=true;$('hud').classList.add('photo')}return
    }
  }
  shortcut(code){
    const g=this.g
    if(code==='Escape'){
      if(!this.modal&&!this.panel&&!this.category&&!g.photo)this.dialog('menu')
      else this.cancel()
      return
    }
    if(this.modal)return
    if(code==='KeyO'){g.tour=!g.tour;return}
    if(code==='Space'){g.speed=g.speed?0:this.previous;this.refresh();return}
    if(g.photo&&code!=='KeyH'&&code!=='KeyN')return
    const a={Digit1:'speed-1',Digit2:'speed-2',Digit3:'speed-3',KeyB:'budget',KeyL:'layers',KeyH:'photo',KeyN:'day',KeyT:'cat-roads',KeyZ:'cat-zones',KeyX:'cat-clear',Home:'home',Slash:'help',Equal:'in',Minus:'out'}[code]
    if(a)this.action(a)
  }
  map(){
    const g=this.g
    if(g.photo)return
    const c=g.city,canvas=$('map'),ctx=canvas.getContext('2d')
    if(g.dirty||!this.base){
      this.base=document.createElement('canvas')
      this.base.width=N;this.base.height=N
      const map=this.base.getContext('2d')
      for(let i=0;i<N*N;i++){
        const t=c.tiles[i]
        map.fillStyle=isRoad(t)?g.layer==='traffic'&&c.net.load[i]>.8?'#ff775c':t.type==='avenue'?'#edf4e4':'#a1b6b0':
          t?colors[t.type]:water(i)?'#285677':'#38645a'
        map.fillRect(X(i),Z(i),1,1)
      }
      g.dirty=false
    }
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(this.base,0,0,canvas.width,canvas.height)
    ctx.strokeStyle='white';ctx.fillStyle='#d1edff20';ctx.lineWidth=3;ctx.beginPath()
    for(const [u,v] of [[.17,.24],[.83,.24],[.83,.83],[.17,.83]]){
      const [x,z]=g.cam.ground(u,v)
      ctx.lineTo(x/N*canvas.width,z/N*canvas.height)
    }
    ctx.closePath();ctx.fill();ctx.stroke()
    $('arrow').style.transform='rotate('+(-g.cam.state[3])+'rad)'
  }
}

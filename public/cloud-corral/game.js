'use strict'
const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const dot=id=>'<i class="dot" style="background:'+Ranch.colors[id]+'"></i>'
const read=(key,fallback)=>{try{return localStorage.getItem('cc-'+key)||fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem('cc-'+key,value)}catch{}}
let nameTag=cleanName(read('name','Rookie')), best=+read('best','0')||0
let muted=read('muted','0')==='1',audio
let view,game,room=null,stage='menu',myId=0,paused=false,screen='',version=0
const modal=$('modal'), home=$('home'), field=$('field'), nav=document.querySelector('nav')
const held=new Set(), arrows={KeyA:1,ArrowLeft:1,KeyD:2,ArrowRight:2,KeyW:4,ArrowUp:4,KeyS:8,ArrowDown:8,Space:16}
let tipTimer, countdown, lastTime=0, carry=0, sinceSync=0, lastKeys=0, lastBoard='',sinceKeys=0
$('playerName').textContent=nameTag
for(let i=0;i<24;i++){
  const el=document.createElement('i')
  el.style.cssText='left:'+(2+Math.random()*95)+'%;top:'+(4+Math.random()*91)+'%;animation-delay:-'+Math.random()*4+'s;animation-duration:'+(3+Math.random()*4)+'s'
  $('glints').append(el)
}
function initAudio(){
  if(muted)return
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)()
    if(audio.state==='suspended')audio.resume().catch(()=>{})
  }catch{}
}
function tone(freq,to,length=.14,delay=0,wave='sine',gain=.064){
  if(!audio||muted)return
  const start=audio.currentTime+delay
  const osc=audio.createOscillator(),vol=audio.createGain()
  osc.type=wave;osc.frequency.setValueAtTime(freq,start)
  osc.frequency.exponentialRampToValueAtTime(to,start+length)
  vol.gain.setValueAtTime(.0001,start);vol.gain.exponentialRampToValueAtTime(gain,start+.009)
  vol.gain.exponentialRampToValueAtTime(.0001,start+length)
  osc.connect(vol).connect(audio.destination);osc.start(start);osc.stop(start+length+.01)
}
function sound(kind,n){
  if(kind==='catch'){tone(640,920);tone(n===3?1536:1050,1152,.2,.075)}
  if(kind==='score'||kind==='win')[523,659,784,1047].forEach((v,i)=>tone(v,v,.39,i*.08,'triangle',.125))
  if(kind==='hop')tone(200,655,.24)
  if(kind==='bonk')tone(214,52,.29,0,'triangle',.14)
  if(kind==='click')tone(440,660,.12)
}
function speaker(){
  $('audio').innerHTML=icon(muted?'mute':'sound')
  $('audio').title=muted?'Turn on sound':'Mute sound'
  $('audio').setAttribute('aria-label',$('audio').title)
}
function toggleAudio(){
  muted=!muted;save('muted',muted?'1':'0');speaker();initAudio()
  sound('click')
  if($('muteGame'))$('muteGame').textContent=muted?'Turn sound on':'Mute sound'
}
speaker()
document.addEventListener('click',e=>{if(e.target.closest('button')){initAudio();sound('click')}},true)
$('audio').onclick=toggleAudio
$('expand').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Use your browser’s full screen shortcut.')}
}
document.addEventListener('fullscreenchange',()=>{
  $('expand').innerHTML=icon(document.fullscreenElement?'small':'full')
  $('expand').title=document.fullscreenElement?'Exit full screen':'Full screen'
  $('expand').setAttribute('aria-label',$('expand').title)
})
function toast(text){
  clearTimeout(tipTimer)
  $('toast').textContent=text;$('toast').className='show'
  tipTimer=setTimeout(()=>$('toast').className='',2800)
}
function dialog(key,title,html,back=dismissModal){
  screen=key
  $('heading').textContent=title;$('content').innerHTML=html
  $('dismiss').hidden=!back;$('dismiss').onclick=back
  if(!modal.open)modal.showModal()
  modal.oncancel=e=>{e.preventDefault();if(back)back()}
  $('content').scrollTop=0
}
function dismissModal(){screen='';modal.close()}
function button(id,title,color='gold'){
  return '<button class="big '+color+'" id="'+id+'">'+title+'</button>'
}
function menu(){
  version++
  room?.close();room=null;game=null;myId=0
  paused=false;stage='menu';held.clear()
  field.hidden=true;home.hidden=nav.hidden=false;dismissModal()
  if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function errorBox(message){
  menu()
  dialog('error','Hold your horses','<p id="reason"></p>'+button('okay','Got it'))
  $('reason').textContent=message
  $('okay').onclick=dismissModal
}
function guide(back=dismissModal){
  dialog('help','How to play',
    '<div class="guide"><p>Run close to a sheep to rope it. Bring your flock into the yellow circle at the center to score.</p>'+
    '<div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows <strong>Move</strong></div>'+
    '<div><kbd>Space</kbd><strong>Dash and jump</strong></div><div><kbd>Esc</kbd><strong>Game menu</strong></div>'+
    '<p>White sheep score 1 point, gold sheep score 3. Bring 4 at once for a 2-point bonus. Jump over rolling hay or lose a sheep.</p>'+
    '<p>Score '+Ranch.goal+' points to win solo. With friends, the highest score after 90 seconds wins.</p></div>'+button('got','Got it'),back)
  $('got').onclick=back
}
$('how').onclick=()=>guide()
$('profile').onclick=()=>{
  dialog('profile','Your rancher','<form id="nameForm"><input id="name" placeholder="Rancher name" aria-label="Rancher name" maxlength="12" required autocomplete="nickname">'+button('save','Save name')+'</form><small>Solo best · '+best+' points</small>')
  $('name').value=nameTag;$('name').select()
  $('nameForm').onsubmit=e=>{
    e.preventDefault();nameTag=cleanName($('name').value)
    $('playerName').textContent=nameTag;save('name',nameTag);dismissModal()
  }
}
function join(code=''){
  dialog('join','Join room','<p>Enter your host’s six-character code.</p>'+
    '<form id="joinForm"><input id="code" spellcheck="false" autocomplete="off" placeholder="ABC234" aria-label="Room code" minlength="6" maxlength="6" pattern="[a-zA-Z2-9]{6}" required>'+
    button('enterRoom','Join room')+'</form><small>Joining as '+nameTag+'</small>',menu)
  $('code').value=code;$('code').focus()
  $('code').oninput=()=>{$('code').value=$('code').value.toUpperCase().replace(/[^A-Z2-9]/g,'')}
  $('joinForm').onsubmit=e=>{e.preventDefault();connect($('code').value.toUpperCase())}
}
$('join').onclick=()=>join()
$('solo').onclick=()=>connect(null)
$('create').onclick=()=>connect('')
const modules={}
function lib(key,path){
  if(window[key])return Promise.resolve(window[key])
  if(modules[key])return modules[key]
  return modules[key]=new Promise((resolve,reject)=>{
    function load(base){
      const el=document.createElement('script')
      const timeout=setTimeout(()=>el.onerror(),10000)
      el.src=base+path
      el.onload=()=>{
        clearTimeout(timeout)
        if(window[key])resolve(window[key])
        else el.onerror()
      }
      el.onerror=()=>{
        clearTimeout(timeout);el.remove()
        if(base.includes('jsdelivr'))load('https://unpkg.com/')
        else{delete modules[key];reject(new Error('Can’t download the game library. Check your connection and try again.'))}
      }
      document.head.append(el)
    }
    load('https://cdn.jsdelivr.net/npm/')
  })
}
const load3D=()=>lib('THREE','three@0.158.0/build/three.min.js')
load3D().catch(()=>{})
async function connect(code){
  const serial=++version
  stage='connecting'
  dialog('wait',code===null?'Saddling up':code?'Joining room':'Creating room','<p>Getting the ranch ready…</p>'+button('cancel','Cancel','cream'),menu)
  $('cancel').onclick=menu
  try{
    const [T,Peer]=await Promise.all([load3D(),code===null?null:lib('Peer','peerjs@1.5.4/dist/peerjs.min.js')])
    if(serial!==version)return
    if(!view) {
      try{view=makePasture(T,$('world'),$('overlay'))}
      catch(e){console.error(e);throw new Error('The 3D view couldn’t start. Enable WebGL and hardware acceleration in your desktop browser, then reload.')}
    }
    if(code===null){begin(Ranch.create([{name:nameTag,id:0}]));return}
    room=new Room(Peer,nameTag,code,(kind,v)=>{
      if(serial!==version)return
      if(kind==='error')errorBox(v)
      if(kind==='lobby')lobby()
      if(kind==='start')begin(v)
      if(kind==='state' && stage==='playing')game=v
      if(kind==='over'){game=v;finish()}
      if(kind==='left'){
        if(game)Ranch.remove(game,v.id)
        if(stage==='playing')toast(v.name+' left the ranch')
      }
    })
  }catch(e){if(serial===version)errorBox(e.message)}
}
function rows(players,ranked){
  return '<div class="players">'+players.map(p=>'<div class="'+(p.id===myId?'mine':'')+'">'+dot(p.id)+cleanName(p.name)+(p.id===myId?' (you)':'')+
    '<span>'+(ranked?p.score+' pts':p.id===0?'Host':'Ready')+'</span></div>').join('')+'</div>'
}
function lobby(){
  stage='lobby';paused=false;game=null;myId=room.id
  field.hidden=true;home.hidden=nav.hidden=false
  const list=room.players,can=list.length>=2
  dialog('lobby','Room lobby','Room code<div id="pin">'+room.code+'</div>'+
    '<button class="link" id="invite">'+icon('copy')+' Copy invite link</button>'+
    rows(list,false)+'<small>'+list.length+' / 5 players · '+(room.host?can?'Ready to race':'Waiting for friends':'Waiting for the host')+'</small>'+
    (room.host?'<small>Keep this tab active while hosting.</small>':'')+
    (room.host?button('start','Start round'):'')+button('leave','Leave room','cream'),leaveRoom)
  $('invite').onclick=async()=>{
    const url=location.href.split('#')[0]+'#'+room.code
    try{await navigator.clipboard.writeText(url);if($('invite'))$('invite').textContent='Link copied!'}
    catch{window.prompt('Copy this invite link',url)}
  }
  $('leave').onclick=leaveRoom
  if(room.host){
    $('start').disabled=!can
    $('start').onclick=()=>{if(room.players.length>=2)begin(Ranch.create(room.players))}
  }
}
function leaveRoom(){
  if(room?.host && room.players.length>1){
    if(!confirm('Close this room for everyone?'))return
  }
  menu()
}
function begin(state){
  dismissModal();view.reset()
  stage='playing';home.hidden=nav.hidden=true;field.hidden=false
  game=state;held.clear();paused=false;lastTime=0;carry=0;sinceSync=sinceKeys=0;lastBoard=''
  countdown=null;lastKeys=0;myId=room?.id??0
  if(room?.host){room.keys={};room.sync('start',game)}
  document.activeElement?.blur()
  render(0,performance.now()/1000)
}
function finish(){
  stage='over';paused=false;held.clear()
  const ordered=game.players.slice().sort((a,b)=>b.score-a.score)
  const me=ordered.find(p=>p.id===myId)
  const top=me.score===ordered[0].score, tie=ordered.filter(p=>p.score===ordered[0].score).length>1
  const win=room?top:me.score>=Ranch.goal,record=me.score>best
  if(!room&&record){best=me.score;save('best',best)}
  if(win)sound('win');else tone(430,250,.49)
  const title=room?(tie?'It’s a tie!':top?'You win!':ordered[0].name+' wins!'):win?'Goal reached!':'Time’s up!'
  const stats=room?rows(ordered,true):'<p>'+me.score+' / '+Ranch.goal+' points · '+me.banked+' sheep</p><p>'+(record?'New best! ':'Personal best · ')+best+' points</p>'
  dialog('over',title,stats+(room?room.host?button('again','Back to lobby'):'<p>Waiting for the host…</p>':button('again','Play again'))+
    button('quit',room?'Leave room':'Main menu','cream'),null)
  if($('again'))$('again').onclick=()=>room?room.roster():begin(Ranch.create([{id:0,name:nameTag}]))
  $('quit').onclick=leaveRoom
}
function resume(){
  dismissModal();paused=false;lastTime=0;held.clear();document.activeElement?.blur()
}
function pause(){
  if(stage!=='playing')return
  held.clear();room?.control(0)
  paused=!room
  dialog('pause',room?'Game menu':'Paused',(room?'<p>The round is still running.</p>':'')+
    '<button id="muteGame" class="link">'+(muted?'Turn sound on':'Mute sound')+'</button>'+
    button('resume','Resume')+button('tutorial','How to play','teal')+button('quit',room?'Leave room':'Main menu','cream'),resume)
  $('resume').onclick=resume;$('tutorial').onclick=()=>guide(pause)
  $('quit').onclick=leaveRoom;$('muteGame').onclick=toggleAudio
}
$('pauseGame').onclick=pause
function mini(g){
  const ctx=$('map').getContext('2d')
  ctx.clearRect(0,0,346,346);ctx.save();ctx.translate(173,173)
  function disc(x,z,r,c,stroke=false){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x*9.5,z*9.5,r,0,Math.PI*2);ctx.fill()
    if(stroke){ctx.strokeStyle='#142645';ctx.lineWidth=3;ctx.stroke()}
  }
  disc(0,0,161,'#4c9860')
  disc(0,0,32,'#ffcf45');disc(0,0,26,'#b5823d')
  for(const b of g.bales)disc(b.x,b.z,9,'#ed5523',true)
  for(const s of g.herd)if(s.owner<0)disc(s.x,s.z,s.gold?8:6,s.gold?'#ffe328':'white',true)
  for(const p of g.players){
    if(p.id===myId)disc(p.x,p.z,18,'white')
    disc(p.x,p.z,13,Ranch.colors[p.id],true)
  }
  ctx.restore()
}
function render(dt,t){
  view.frame(game,myId,dt,t,sound)
  const p=game.players.find(p=>p.id===myId)
  if(!p)return
  const time=Math.ceil(Ranch.duration-Math.max(0,game.time))
  const sec=Math.ceil(-game.time)
  const set=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
  set('clock',Math.floor(time/60)+':'+String(time%60).padStart(2,'0'))
  $('clock').style.color=time<=10?'#ff995a':'#fff'
  set('points',p.score+(room?'':' / '+Ranch.goal))
  set('countdown',sec>0?String(sec):game.time<.68?'GO!':'')
  if(countdown!==sec){
    countdown=sec
    if(sec>=0 || time<=5)tone(sec===0?880:440,sec===0?1200:445,sec===0 ? .4 : .16,0,'triangle',.15)
  }
  const msg=game.time<0?'WASD to move · Space to dash':p.load.length===4?'Flock full! Return to the corral':p.load.length?'Round up more or follow the arrow':game.time<8?'Run near sheep to rope them':time<=15?'Last chance to score!':''
  $('task').hidden=!msg;set('task',msg)
  set('cargo',p.load.length+' / 4')
  const board=[...game.players].sort((a,b)=>b.score-a.score)
  const key=board.map(a=>a.id+'-'+a.score).join(',')+';'+p.load.join(',')
  if(key!==lastBoard){
    lastBoard=key
    $('rank').innerHTML=room?board.map(a=>'<div>'+dot(a.id)+(a.id===myId?'You':cleanName(a.name))+'<b>'+a.score+'</b></div>').join(''):''
    $('slots').innerHTML=Array.from({length:4},(_,i)=>i<p.load.length?'<i style="background:'+(game.herd[p.load[i]].gold?'#ffce22':'white')+'"></i>':'<i></i>').join('')
  }
  $('jump').querySelector('i').style.transform='scaleX('+(1-p.cool/1.55)+')'
  mini(game)
}
function keys(){
  let k=0
  for(const code of held)k|=arrows[code]
  return k
}
function controls(){
  if(!room||stage!=='playing')return
  const k=keys()
  if(lastKeys!==k||sinceKeys>.25){
    room.control(k);lastKeys=k;sinceKeys=0
  }
}
document.addEventListener('keydown',e=>{
  if(stage!=='playing'||modal.open)return
  if(e.code==='Escape'){e.preventDefault();pause();return}
  if(arrows[e.code]){
    e.preventDefault()
    held.add(e.code);controls()
  }
})
document.addEventListener('keyup',e=>{held.delete(e.code);controls()})
window.addEventListener('blur',()=>{
  held.clear();controls()
  if(stage==='playing'&&!room&&!modal.open)pause()
})
window.addEventListener('pagehide',()=>room?.close())
function loop(now){
  requestAnimationFrame(loop)
  if(stage!=='playing'||paused)return
  const dt=lastTime?Math.min(.25,(now-lastTime)/1000):0
  lastTime=now;sinceKeys+=dt
  controls()
  if(!room||room.host){
    const inputs=room?room.keys:{0:keys()}
    carry+=dt;sinceSync+=dt
    while(carry>=1/60){
      Ranch.step(game,inputs,1/60)
      carry-=1/60
    }
    if(game.time>=Ranch.duration){
      room?.sync('over',game)
      finish();return
    }
    if(room&&sinceSync>=.05){
      room.sync('state',game);sinceSync%=.05
    }
  }
  render(Math.min(.08,Math.max(.001,dt)),now/1000)
}
requestAnimationFrame(loop)
const invite=location.hash.slice(1).toUpperCase()
if(/^[A-HJ-NP-Z2-9]{6}$/.test(invite))join(invite)

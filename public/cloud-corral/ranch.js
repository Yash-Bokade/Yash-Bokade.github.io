// Pure simulation. Only the host advances the ranch and awards points.
const Ranch = (() => {
  const TAU = Math.PI * 2, radius = 17, pen = 3.3, goal = 30, duration = 90
  const colors = ['#ff5b42','#289bff','#a869ff','#25c792','#ff72ae']
  const len = Math.hypot, sin = Math.sin, cos = Math.cos
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x))
  const spawn = (g, id, first=false) => {
    let x,z
    for(let j=0;j<20;j++) {
      const a=first ? id*2.4+.1 : Math.random()*TAU
      const r=first ? 7+((id*7)%11)*.82 : 9+Math.random()*6.7
      x=sin(a)*r; z=cos(a)*r
      if(first || (!g.players.some(p=>len(x-p.x,z-p.z)<4) && !g.herd.some(s=>len(x-s.x,z-s.z)<1.65))) break
    }
    const gold=id%10===6
    return {id,x,z,a:Math.random()*TAU,gold,owner:-1,free:0}
  }
  function create(roster) {
    const g={time:-3,players:[],herd:[],bales:[],events:[],seq:0}
    roster.forEach(({name,id},i)=>{
      const a=i*TAU/roster.length
      g.players.push({id,name,x:sin(a)*4.25,z:cos(a)*4.25,a,dx:0,dz:0,
        load:[],score:0,banked:0,cool:0,hop:0,stun:0,shield:0})
    })
    for(let i=0;i<16+roster.length*3;i++) g.herd.push(spawn(g,i,true))
    for(let i=0;i<3;i++) g.bales.push({x:0,z:0,a:0,spin:0})
    roll(g)
    return g
  }
  function roll(g){
    g.bales.forEach((b,i)=>{
      const t=Math.max(0,g.time), r=[8.2,12.7,15.2][i], dir=i===1?-1:1
      const a=dir*(t*(5.6+i*.5)/r+.85+i*2.08)
      b.x=sin(a)*r; b.z=cos(a)*r; b.a=a+Math.PI/2*dir; b.spin=t*(5.6+i*.5)/.8
    })
  }
  function emit(g,kind,p,n=0){
    g.events.push({kind,x:p.x,z:p.z,id:p.id,seq:++g.seq,n})
    if(g.events.length>14) g.events.shift()
  }
  function drop(g,p) {
    const s = g.herd[p.load.pop()]
    if(!s) return
    s.owner=-1; s.free=1.2; s.a=Math.atan2(p.x,p.z)
  }
  function remove(g,id){
    const p=g.players.find(v=>v.id===id)
    if(!p) return
    while(p.load.length) drop(g,p)
    g.players=g.players.filter(v=>v.id!==id)
  }
  function step(g,inputs,dt){
    if(g.time>=duration) return
    g.time=Math.min(duration,g.time+dt)
    if(g.time<0) return
    roll(g)
    for (const p of g.players) {
      const k=inputs[p.id]||0
      const ix=Number(!!(k&2))-Number(!!(k&1)), iz=Number(!!(k&8))-Number(!!(k&4))
      const h=len(ix,iz)
      p.stun=Math.max(0,p.stun-dt); p.cool=Math.max(0,p.cool-dt)
      p.hop=Math.max(0,p.hop-dt); p.shield=Math.max(0,p.shield-dt)
      if(!p.stun && !p.hop && h) p.a=Math.atan2(ix,iz)
      if(!p.stun && !p.cool && (k&16)){
        p.hop=.46; p.cool=1.55; emit(g,'hop',p)
      }
      const v=p.hop ? 13 : (h ? 7.65-.26*p.load.length : 0)
      if(!p.stun){
        const ease=Math.min(1,dt*(p.hop?38:16))
        p.dx+=(v*sin(p.a)-p.dx)*ease
        p.dz+=(v*cos(p.a)-p.dz)*ease
      }
      p.x+=p.dx*dt; p.z+=p.dz*dt
      const d=len(p.x,p.z)
      if(d>radius-.7){p.x*=(radius-.7)/d; p.z*=(radius-.7)/d}
      if(!p.hop && !p.shield) {
        for(const b of g.bales) if(len(p.x-b.x,p.z-b.z)<1.26) {
          p.stun=.28; p.shield=1.45
          p.dx=sin(b.a)*8; p.dz=cos(b.a)*8
          const lost=p.load.length?1:0
          drop(g,p); emit(g,'bonk',p,lost)
          break
        }
      }
      if(d<pen && p.load.length) {
        let value=p.load.length===4?2:0
        for(const i of p.load){
          value+=g.herd[i].gold?3:1
          g.herd[i]=spawn(g,i)
        }
        p.banked+=p.load.length; p.load=[]; p.score+=value
        emit(g,'score',p,value)
      }
    }
    for(const s of g.herd){
      if(s.owner!==-1)continue
      s.free=Math.max(0,s.free-dt)
      let target=null, near=5
      for(const p of g.players){
        const d=len(s.x-p.x,s.z-p.z)
        if(!p.stun && p.load.length<4 && d<near){near=d;target=p}
      }
      if(near<2.12 && !s.free){
        target.load.push(s.id); s.owner=target.id
        emit(g,'catch',target,s.gold?3:1)
        continue
      }
      const r=len(s.x,s.z), t=g.time+s.id*1.4
      let speed=.68+.38*sin(t*1.6)
      s.a+=sin(t*1.69)*dt*1.8
      if(target && near<4.2){
        s.a=Math.atan2(s.x-target.x,s.z-target.z)+.44*sin(t*2)
        speed=s.gold?4.25:2.45
      }
      if(s.free) speed=4
      if(r<5.25) s.a=Math.atan2(s.x,s.z)
      if(r>radius-1.15) s.a=Math.atan2(-s.x,-s.z)+.28*sin(t)
      s.x+=sin(s.a)*speed*dt; s.z+=cos(s.a)*speed*dt
    }
    for(const p of g.players){
      let prev=p
      for(const i of p.load){
        const s=g.herd[i], x=prev.x-s.x,z=prev.z-s.z,d=len(x,z)
        if(d>.1) s.a=Math.atan2(x,z)
        const follow=clamp((d-1.22)*dt*10,-.18,.46)
        s.x+=sin(s.a)*follow; s.z+=cos(s.a)*follow
        prev=s
      }
    }
  }
  // Compact snapshots include a short sequence of recent events for sound and particles.
  function packet(g){
    return JSON.stringify(g,(key,n)=>typeof n==='number'?Math.round(n*1000)/1000:n)
  }
  return {create,step,packet,remove,colors,goal,duration,radius,pen}
})()

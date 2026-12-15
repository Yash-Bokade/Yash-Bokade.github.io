// Decorative meshes are built once. Repeated forms share instanced draws.
function makePasture(T, canvas, labels) {
  const {sin,cos,PI,abs,hypot}=Math, tau=2*PI
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(49,1,.12,180)
  const sun=new T.DirectionalLight(0xfff1ce,2.22)
  sun.position.set(-18,32,12)
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xf1b793,1.75))
  const rim=new T.DirectionalLight(0xfff5cb,1.1)
  rim.position.set(4,5,-16); scene.add(rim)
  scene.fog=new T.FogExp2(0x98e5ff,.0137)
  const ballGeo=new T.SphereGeometry(1,14,10), boxGeo=new T.BoxGeometry(1,1,1)
  const drumGeo=new T.CylinderGeometry(1,1,1,20), puffGeo=new T.SphereGeometry(1,9,7)
  const wheelGeo=new T.TorusGeometry(1,.065,6,32)
  const plain=new T.MeshLambertMaterial(), unlit=new T.MeshBasicMaterial()
  const group=(par,x=0,y=0,z=0)=>{
    const o=new T.Group()
    o.position.set(x,y,z); par.add(o)
    return o
  }
  const props=group(scene), actors=group(scene), sky=group(scene)
  function shape(par,geo,color,x,y,z,w,h,d,mat=plain){
    const o=new T.Mesh(geo,mat)
    o.position.set(x,y,z);o.scale.set(w,h,d);par.add(o);o.userData.tint=new T.Color(color)
    return o
  }
  const ball=(par,c,x,y,z,w,h=w,d=w)=>shape(par,ballGeo,c,x,y,z,w,h,d)
  const puff=(par,c,x,y,z,w,h=w,d=w)=>shape(par,puffGeo,c,x,y,z,w,h,d)
  const box=(par,c,x,y,z,w,h,d)=>shape(par,boxGeo,c,x,y,z,w,h,d)
  const drum=(par,c,x,y,z,w,h,d=w)=>shape(par,drumGeo,c,x,y,z,w,h,d)
  function ring(par,c,x,y,z,r,flat=true){
    const o=shape(par,wheelGeo,c,x,y,z,r,r,r,unlit)
    if(flat)o.rotation.x=PI/2
    return o
  }
  const batches=new Map()
  // Render one matrix and tint per visible piece, grouped by geometry and material.
  function bake(root,live=false){
    const key=live?'actors':root.uuid
    if(!batches.has(key)) batches.set(key,new Map())
    const map=batches.get(key)
    for(const b of map.values()) b.count=0
    root.updateMatrixWorld(true)
    root.traverseVisible(o=>{
      if(!o.isMesh) return
      const k=o.geometry.uuid+o.material.uuid
      if(!map.has(k)){
        const mesh=new T.InstancedMesh(o.geometry,o.material,live?2400:6500)
        mesh.frustumCulled=false
        mesh.setColorAt(0,o.userData.tint)
        mesh.count=0; scene.add(mesh);map.set(k,mesh)
        if(live) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      }
      const b=map.get(k)
      b.setMatrixAt(b.count,o.matrixWorld)
      b.setColorAt(b.count++,o.userData.tint)
    })
    for(const b of map.values()){
      b.instanceMatrix.needsUpdate=true
      if(b.instanceColor)b.instanceColor.needsUpdate=true
    }
    if(root.parent)root.removeFromParent()
  }
  let seed=14501
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(rand()*a.length)]
  function texture(size,paint){
    const c=document.createElement('canvas');c.width=c.height=size
    paint(c.getContext('2d'),size)
    const t=new T.CanvasTexture(c)
    t.colorSpace=T.SRGBColorSpace
    return t
  }
  const shade=new T.MeshBasicMaterial({map:texture(64,(c,n)=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'rgba(34,36,69,.48)');g.addColorStop(.55,'rgba(38,40,63,.32)');g.addColorStop(1,'rgba(38,40,63,0)')
    c.fillStyle=g;c.fillRect(0,0,n,n)
  }),transparent:true,depthWrite:false})
  const plane=new T.PlaneGeometry(1,1)
  const shadow=(p,x,z,w,d=w,y=.033)=>{
    const o=shape(p,plane,'white',x,y,z,w,d,1,shade)
    o.rotation.x=-PI/2
    return o
  }
  const field=texture(1536,(c,n)=>{
    c.fillStyle='#83c942';c.fillRect(0,0,n,n)
    c.translate(n/2,n/2)
    for(let i=0;i<2900;i++){
      c.fillStyle=pick(['#70bf492b','#d6ee5b26','#2da9611b'])
      c.beginPath();c.ellipse((rand()-.5)*n,(rand()-.5)*n,20+rand()*80,15+rand()*33,rand(),0,tau);c.fill()
    }
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      for(let j=0;j<128;j++){
        const r=135+j*4.28
        c.fillStyle='rgba(247,213,110,'+(.022+rand()*.05)+')'
        c.beginPath();c.arc(30*sin(j*.043)+rand()*42-21,r,20+rand()*25,0,tau);c.fill()
      }
    }
    for(let i=0;i<12000;i++){
      const x=(rand()-.5)*n,y=(rand()-.5)*n
      c.fillStyle=pick(['#408a353b','#faf59c61','#7cb73769'])
      c.beginPath();c.ellipse(x,y,1.55,2+rand()*4,rand()-.5,0,tau);c.fill()
    }
    for(let j=0;j<2;j++){
      c.fillStyle=j?'#e6ad62':'#bc823c'
      c.beginPath();c.arc(0,0,153-j*9,0,tau);c.fill()
    }
    c.strokeStyle='#fff7b7';c.lineWidth=4;c.setLineDash([17,13]);c.beginPath();c.arc(0,0,125,0,tau);c.stroke()
    for(let i=0;i<220;i++){
      const a=rand()*tau,r=rand()*140
      c.fillStyle='#b3722c42';c.beginPath();c.arc(r*sin(a),r*cos(a),1+rand()*2,0,tau);c.fill()
    }
  })
  field.anisotropy=4
  const ground=new T.Mesh(new T.CircleGeometry(17.08,112),new T.MeshLambertMaterial({map:field}))
  ground.rotation.x=-PI/2; scene.add(ground)
  const rock=new T.CylinderGeometry(16.95,9,9,24)
  shape(props,rock,0xb6784d,0,-4.65,0,1,1,1)
  drum(props,0x70a53b,0,-.62,0,17.04,1.2)
  function tree(root,x,y,z,k){
    const v=group(root,x,y,z);v.scale.setScalar(k)
    drum(v,0x955234,0,1,0,.26,2)
    for(let j=0;j<5;j++) puff(v,[0x379955,0x4ba837,0x92c638,0x88c137,0xafdc39][j],
      .56*sin(j*4),1.75+j*.27,.45*cos(j*4),1.05,1.06,1.03)
  }
  function fence(parent,x,z,a,w,pen=false){
    const f=group(parent,x,0,z);f.rotation.y=a
    for(const i of [-1,1]){
      const x=i*w/2
      box(f,pen?0xa45422:0x92522f,x,.5,0,.2,1,.21)
      box(f,pen?0xffdc52:0xf3ba69,x,1,0,.23,.11,.24)
      ball(f,0x5d3831,x,.74,-.116,.045)
    }
    for(const y of [.38,.75])box(f,pen?0xffe4a3:0xd48a46,0,y,0,w,.146,.115)
  }
  for(let i=0;i<64;i++){
    const a=i*tau/64,x=sin(a),z=cos(a)
    puff(props,pick([0x73b832,0x89c633,0x93cd3b]),x*16.98,-.46,z*16.98,1.05,.5,1.05)
    puff(props,pick([0xbf8758,0x945539,0xae724c]),x*16.1,-2.5,z*16.1,1.55,1.85+rand(),1.5)
    if(i%8<5)fence(props,x*16.89,z*16.89,a,1.66)
    if(i%8===6 && z<.5)tree(props,x*17.65,-.7,z*17.65,.8+rand()*.44)
    if(i%8>=5)for(let j=0;j<4;j++)puff(props,pick([0x298f51,0x4ca84a,0x6dba3e]),x*17+rand()-.5,.15,z*17+rand()-.5,.48,.4+rand()*.34,.5)
  }
  for(let j=0;j<8;j++){
    const a=j*PI/4
    if(j%2) fence(props,3.13*sin(a),3.13*cos(a),a,1.63,true)
    const flag=group(props,sin(a+.25)*3.19,0,cos(a+.25)*3.19)
    if(j%2){
      drum(flag,0xa35228,0,.87,0,.048,1.74)
      ball(flag,0xffbd20,0,1.78,0,.102)
      box(flag,0xff5228,.23,1.55,0,.45,.25,.05)
    }
  }
  const mark=shape(props,new T.TorusGeometry(3.31,.068,6,72),0xfff981,0,.095,0,1,1,1,unlit)
  mark.rotation.x=PI/2
  for(let i=0;i<250;i++){
    const a=rand()*tau,r=4.3+rand()*12.3,x=sin(a)*r,z=cos(a)*r
    for(let j=0;j<3;j++)puff(props,pick([0x559d32,0xb8da44,0x53ae33]),x+j*.068,.066,z,.047,.115+rand()*.068,.034).rotation.z=(1-j)*.37
    if(i%3===0){
      const c=pick([0xfff8dd,0xfffff8,0xffbe0d,0xff8864])
      for(let j=0;j<5;j++)puff(props,c,x+.07*sin(j*1.26),.21,z+.07*cos(j*1.26),.065,.038,.066)
      puff(props,0xffaa03,x,.24,z,.054)
    }
  }
  // Beyond the rim, neighboring sky farms and a sea of clouds.
  for(let i=0;i<22;i++){
    const a=i*2.4, r=29+rand()*25
    const island=group(sky,r*sin(a),-4-rand()*8,r*cos(a))
    island.scale.setScalar(.45+rand()*.74)
    for(let j=0;j<5;j++)puff(island,0x9e7859,cos(j*1.26)*2,-3.5,sin(j*1.26)*2,2.1,3.4,2.45)
    puff(island,0x84c734,0,-.92,0,4.5,1.3,4.4)
    tree(island,2.15,0,1,.8);tree(island,2.9,0,-.3,.65)
    if(i%2===0){
      box(island,0xe44425,-.75,1,0,2.85,1.96,2.45)
      for(const side of [-1,1]){
        box(island,0x34476a,-.75+side*.78,2.36,0,2.06,.21,2.92).rotation.z=-side*.56
        box(island,0xffdfb6,-.75+side*1.34,1,1.26,.15,2,.14)
        box(island,0xfffbde,-.75,.92,1.28,.15,2,.11).rotation.z=side*.67
      }
    }else tree(island,-1.5,0,-.5,1.3)
  }
  for(let i=0;i<132;i++){
    const a=rand()*tau,r=25+rand()*55
    const c=group(sky,r*sin(a),-6-rand()*14,r*cos(a))
    for(let j=0;j<7;j++)puff(c,0xfffaff,rand()*10-5,rand()*3,rand()*6-3,2+rand()*4,2+rand()*3,3+rand()*2)
  }
  bake(props);bake(sky)
  function cowboy(id){
    const base=group(actors), body=group(base), limbs=[]
    const c=Ranch.colors[id]
    shadow(base,0,0,1.92,1.45)
    ball(body,0x236ac1,0,.8,0,.434,.47,.32)
    for(const side of [-1,1]){
      const foot=group(body,side*.206,.51,0);limbs.push(foot)
      ball(foot,0x235698,0,-.119,0,.173,.193,.17)
      ball(foot,0x6d3726,0,-.32,.055,.194,.172,.253)
      ball(foot,0x502933,0,-.424,.06,.184,.078,.24)
      const arm=group(body,.39*side,1.05,0);limbs.push(arm)
      arm.rotation.z=side*.34
      ball(arm,0xffe3a3,0,-.145,0,.165,.27,.17)
      ball(arm,0x934527,0,-.387,.03,.177,.2,.185)
      ball(body,0xffdc48,side*.21,.93,.282,.056)
    }
    ball(body,c,0,1.184,0,.48,.18,.43)
    ball(body,c,-.206,1.1,-.45,.14,.1,.454).rotation.y=.45
    ball(body,0xffbd3a,0,1.68,0,.638,.594,.589)
    for(const side of [-1,1]){
      ball(body,0x281c27,.219*side,1.635,.554,.057,.121,.042)
      ball(body,0xffffff,.21*side,1.68,.589,.016)
      ball(body,0xff8a49,.374*side,1.532,.463,.099,.053,.023)
      ball(body,0xffbc37,side*.59,1.66,0,.118,.129,.142)
      ball(body,0x7b3c19,side*.48,1.88,-.114,.158,.24,.335)
    }
    ball(body,0x52252b,0,1.457,.546,.108,.081,.038)
    ball(body,0xff7374,0,1.43,.574,.072,.04,.02)
    const hat=group(body,0,2.1,0)
    hat.rotation.x=-.1;hat.rotation.z=-.09
    ball(hat,0xc26928,0,0,0,.904,.108,.79)
    for(const side of [-1,1])ball(hat,0xc26928,.675*side,.084,0,.303,.093,.532).rotation.z=side*.4
    ball(hat,0xbb6022,0,.198,0,.591,.425,.548)
    drum(hat,c,0,.182,0,.603,.17,.56)
    for(let j=0;j<5;j++){
      const a=tau*j/5
      puff(hat,0xffdf36,.062*sin(a),.204+.062*cos(a),.563,.061,.1,.04).rotation.z=-a
    }
    ring(body,0xffc64c,.606,.82,.223,.22,false).rotation.y=1
    const halo=ring(base,c,0,.06,0,1.05)
    return {base,body,limbs,halo}
  }
  function sheep(gold){
    const base=group(actors),body=group(base), wings=[]
    const wool=gold?0xffc11b:0xfff9eb, face=0x393346
    shadow(base,0,0,1.57,1.23)
    ball(body,wool,0,0,0,.53,.47,.53)
    for(let i=0;i<10;i++){
      const a=i*tau/10
      puff(body,wool,.38*sin(a),.1*cos(a*3),.394*cos(a),.231,.26,.225)
      if(i%2)puff(body,wool,.289*sin(a),.29,.289*cos(a),.223,.22,.231)
    }
    for(const side of [-1,1]){
      for(const d of [-1,1])ball(body,face,.23*side,-.38,d*.27,.102,.143,.122)
      ball(body,face,.354*side,.145,.457,.19,.102,.091).rotation.z=side*.38
      ball(body,0xff958a,.388*side,.147,.51,.12,.059,.055).rotation.z=side*.38
      const wing=group(body,side*.48,.14,-.1)
      for(let i=0;i<3;i++)ball(wing,0xfffef5,(.17-i*.035)*side,.12,-i*.117,.24-i*.037,.089,.086).rotation.z=side*.41
      wings.push(wing)
    }
    ball(body,face,0,.036,.481,.334,.316,.246)
    for(const side of [-1,1]){
      ball(body,0xfffdeb,side*.125,.084,.691,.101,.114,.057)
      ball(body,0x201933,side*.117,.083,.739,.051,.067,.029)
      puff(body,wool,side*.139,.321,.51,.154,.12,.145)
    }
    ball(body,0x211e2d,0,-.029,.731,.071,.045,.027)
    ball(body,0xffbe13,0,-.296,.506,.093)
    if(gold) ring(body,0xffde2a,0,.692,0,.32)
    return {base,body,wings}
  }
  function bale(){
    const base=group(actors),body=group(base,0,.79,0)
    shadow(base,0,0,3.14,2.24)
    const roll=group(body);roll.rotation.z=PI/2
    drum(roll,0xf29521,0,0,0,.81,1.68)
    for(const d of [-1,1]){
      drum(roll,0xa04920,0,.56*d,0,.837,.132)
      drum(roll,0xffc64b,0,.85*d,0,.802,.042)
      for(const r of [.23,.5,.71]) ring(roll,0xcf7123,0,.875*d,0,r)
    }
    for(let j=0;j<13;j++)box(roll,0xffcc4a,0,.01,.01,.06,1.65,1.625).rotation.y=PI*j/13
    return {base,body:roll}
  }
  const people=[],flock=[],hay=[],ropes=[],particles=[]
  const burstGeo=new T.OctahedronGeometry(.155)
  const ui=labels.getContext('2d')
  let w=0,h=0,pixel=1,lastTag=0,notices=[],start=true
  function reset(){
    actors.clear();people.length=flock.length=hay.length=ropes.length=particles.length=0
    start=true;lastTag=0;notices=[]
  }
  function fit(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(w===width&&h===height)return
    w=width;h=height;pixel=Math.min(window.devicePixelRatio||1,1.65,2000/w)
    renderer.setPixelRatio(pixel); renderer.setSize(w,h,false)
    labels.width=w*pixel; labels.height=h*pixel; ui.setTransform(pixel,0,0,pixel,0,0)
    camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  function move(o,p,f){
    const v=o.base
    if(start||hypot(p.x-v.position.x,p.z-v.position.z)>4) f=1
    v.position.x+=(p.x-v.position.x)*f; v.position.z+=(p.z-v.position.z)*f
    const a=p.a-v.rotation.y
    v.rotation.y+=Math.atan2(sin(a),cos(a))*f
  }
  const vec=new T.Vector3()
  function project(x,y,z){
    vec.set(x,y,z).project(camera)
    return [(vec.x+1)*w/2,(1-vec.y)*h/2]
  }
  function label(s,x,y,color,size=17){
    ui.textAlign='center';ui.textBaseline='middle'
    ui.lineJoin='round';ui.fillStyle=color;ui.strokeStyle='#15284b';ui.lineWidth=size*.25
    ui.font='900 '+size+'px Nunito, system-ui, sans-serif'
    ui.strokeText(s,x,y);ui.fillText(s,x,y)
  }
  function frame(g,id,dt,t,sfx) {
    const me=g.players.find(p=>p.id===id)
    if(!me)return
    fit()
    const f=1-Math.exp(-dt*20)
    let used=0
    for(const a of people)if(a)a.base.visible=false
    for(const p of g.players){
      const o=people[p.id] ||= cowboy(p.id)
      o.base.visible=true;move(o,p,f)
      const airborne=sin(p.hop/.46*PI)
      const stride=p.hop?1:sin(t*18+p.id)*Math.min(1,hypot(p.dx,p.dz)*.16)
      o.body.position.y=airborne*1.55+abs(stride)*.105
      o.body.rotation.z=p.stun? .42*sin(t*30):stride*.065
      o.body.rotation.x=p.hop? .24:0
      o.limbs.forEach((v,j)=>v.rotation.x=(j===0||j===3?1:-1)*stride*.69)
      o.halo.visible=p.id===id||p.shield>0
      o.halo.scale.setScalar(1+.045*sin(t*6))
    }
    for(const s of g.herd){
      const o=flock[s.id] ||= sheep(s.gold)
      move(o,s,f)
      o.body.position.y=(s.owner===-1? .73:.91)+.131*sin(t*5+s.id)
      o.wings[0].rotation.z=sin(t*12+s.id)*.48
      o.wings[1].rotation.z=-o.wings[0].rotation.z
    }
    for(const p of g.players){
      let prev=people[p.id].base.position
      for(const index of p.load){
        const b=flock[index].base.position
        const rope=ropes[used++] ||= drum(actors,0xffc44d,0,0,0,.038,1)
        rope.visible=true;rope.position.set((prev.x+b.x)/2,.7,(prev.z+b.z)/2)
        rope.scale.y=hypot(b.x-prev.x,b.z-prev.z)
        rope.rotation.set(PI/2,Math.atan2(b.x-prev.x,b.z-prev.z),0,'YXZ')
        prev=b
      }
    }
    for(let i=used;i<ropes.length;i++)ropes[i].visible=false
    g.bales.forEach((b,i)=>{
      const o=hay[i] ||= bale()
      move(o,b,f);o.body.rotation.y=-b.spin
    })
    for(const e of g.events){
      if(e.seq<=lastTag)continue
      lastTag=e.seq
      const col={score:'#ffdc30',catch:'#fffede',hop:'#fff9df',bonk:'#ff694b'}[e.kind]
      if(e.id===id)sfx(e.kind,e.n)
      if(e.kind==='score'||(e.kind==='bonk'&&e.id===id)||(e.kind==='catch'&&e.n===3)){
        const msg=e.kind==='score'?'+'+e.n:e.kind==='catch'?'GOLD!':e.n?'LOST ONE!':'BONK!'
        notices.push({...e,msg,col,t})
      }
      for(let j=e.kind==='score'?27:9;j>0;j--){
        const o=shape(actors,burstGeo,col,e.x,.65,e.z,1,1,1,unlit)
        particles.push({o,dx:(rand()-.5)*6,dz:(rand()-.5)*6,dy:2+rand()*5,life:.63})
      }
    }
    for(let i=particles.length-1;i>=0;i--){
      const a=particles[i],v=a.o.position
      a.life-=dt; a.dy-=dt*14; v.x+=dt*a.dx; v.y+=dt*a.dy; v.z+=dt*a.dz
      a.o.scale.setScalar(Math.max(0,a.life*1.74))
      if(a.life<=0){actors.remove(a.o);particles.splice(i,1)}
    }
    bake(actors,true)
    const pos=people[id].base.position, k=start?1:1-Math.exp(-8*dt)
    const zoom=Math.max(1,1.25/camera.aspect)
    camera.position.x+=(pos.x*.92-camera.position.x)*k
    camera.position.y=11.9*zoom
    camera.position.z+=(pos.z*.93+13.1*zoom-camera.position.z)*k
    camera.lookAt(camera.position.x,0,camera.position.z-14.2*zoom)
    renderer.render(scene,camera)
    ui.clearRect(0,0,w,h)
    const [px,py]=project(0,.45,0)
    const size=Math.max(15,Math.min(h/46,22))
    if(hypot(me.x,me.z)>4.9 && py>60 && py<h-80 && px>45 && px<w-45){
      label('CORRAL',px,py-6,'#fff4a1',size)
    }
    for(const p of g.players){
      const o=people[p.id],v=o.base.position
      const [x,y]=project(v.x,2.98+o.body.position.y,v.z)
      if(id!==p.id||g.time<0){
        label(id===p.id?'YOU':p.name,x,y,'#fff',size)
        ui.fillStyle=Ranch.colors[p.id];ui.beginPath();ui.moveTo(x-7,y+13);ui.lineTo(x+7,y+13);ui.lineTo(x,y+21);ui.fill()
      }
    }
    if(me.load.length&&hypot(pos.x,pos.z)>Ranch.pen){
      const [x,y]=project(pos.x,0,pos.z)
      const angle=Math.atan2(-pos.z*.74,-pos.x)
      ui.save();ui.translate(x,y);ui.rotate(angle);ui.translate(Math.min(h*.12,110),0)
      ui.beginPath();ui.moveTo(17,0);ui.lineTo(-9,-13);ui.lineTo(-4,0);ui.lineTo(-9,13);ui.closePath()
      ui.fillStyle='#ffdb30';ui.lineWidth=4;ui.strokeStyle='#673c21';ui.stroke();ui.fill();ui.restore()
    }
    notices=notices.filter(n=>t-n.t<1)
    for(const n of notices){
      const [x,y]=project(n.x,3.15+(t-n.t)*1.86,n.z)
      label(n.msg,x,y,n.col,size*1.46)
    }
    start=false
  }
  return {reset,frame}
}

import {createExplorer,stepExplorer,placeExplorer,exteriorBlueprint,exteriorAnchors,exteriorHeight,dryExteriorAnchor,mapNames,exteriorBootcampArrival,exteriorBootcampLayout,exteriorPaiNanArrival,exteriorPaiNan,paiNanProfileBounds,paiNanToWorld,exteriorQuarryArrival,exteriorParadiseLayout,exteriorParadiseArrival,exteriorRuinsArrival,exteriorRuinsFocus,exteriorDocksArrival,exteriorDocksFocus,exteriorCaveArrival,exteriorCampAlphaFocus,exteriorCampAlphaArrival,exteriorCampBravoFocus,exteriorCampBravoArrival,exteriorCampCharlieFocus,exteriorCampCharlieArrival,exteriorKhaoFocus,exteriorKhaoArrival,exteriorMongnaiFocus,exteriorMongnaiArrival,exteriorKampongFocus,exteriorKampongArrival,exteriorSahmeeFocus,exteriorSahmeeArrival,exteriorTatMokFocus,exteriorTatMokArrival,exteriorLakawiFocus,exteriorLakawiArrival,exteriorTambangFocus,exteriorTambangArrival,exteriorSchoolArrival,exteriorSchoolPoolArrival,exteriorSchoolEastArrival,exteriorSchoolFocus,exteriorGeorgopolArrival,exteriorGeorgopolNorthArrival,exteriorAirfield,exteriorAirfieldArrival,exteriorPochinki,exteriorPochinkiArrival,exteriorRozhokArrival,exteriorYasnayaFocus,exteriorYasnayaArrival,exteriorMyltaPowerFocus,exteriorMyltaPowerArrival,exteriorMyltaFocus,exteriorMyltaArrival,exteriorNovorepnoyeFocus,exteriorNovorepnoyeArrival,exteriorPrimorskFocus,exteriorPrimorskArrival,exteriorHospitalFocus,exteriorHospitalArrival,exteriorPrisonFocus,exteriorPrisonArrival,exteriorShelterFocus,exteriorShelterArrival,exteriorQuarryWater,
  type BrMap,type ExplorerInput,type ExplorerState} from '@rift/game'
import {ExteriorView} from './exteriorView.js'
import {exteriorChartNetwork} from './exteriorChartNetwork.js'
import {language,t} from './i18n.js'
import {el,esc,icon} from './ui.js'

const oldCoordinates=768
const erangelLabels:Readonly<Record<string,string>>={
  Georgopol:'G 港',Pochinki:'P 城',Stalber:'圣山',School:'学校','Sosnovka Military Base':'军事基地',
  'Mylta Power':'核电站',Novorepnoye:'N 港',Primorsk:'P 港',Rozhok:'R 城','Yasnaya Polyana':'Y 城',
  Severny:'S 城',Zharki:'Z 城',Kameshki:'K 城',Lipovka:'L 城',Mylta:'M 城',Gatka:'G 镇',
  Hospital:'医院','Ferry Pier':'渡口',Mansion:'洋房',Prison:'监狱',Shelter:'防空洞',
  Farm:'农场','Shooting Range':'靶场',Boatyard:'船坞',
}
const landmarkLabel=(map:BrMap,name:string)=>
  map==='br'&&language==='zh-CN'?(erangelLabels[name]??t(name)):t(name)
const walkDestinations={
  sanhok:[
    {id:'ruins',title:'Walk the Ruins',arrival:exteriorRuinsArrival},
    {id:'docks',title:'Walk the Docks',arrival:exteriorDocksArrival},
    {id:'cave',title:'Walk the Cave',arrival:exteriorCaveArrival},
    {id:'camp-alpha',title:'Walk Camp Alpha',arrival:exteriorCampAlphaArrival},
    {id:'camp-bravo',title:'Walk Camp Bravo',arrival:exteriorCampBravoArrival},
    {id:'camp-charlie',title:'Walk Camp Charlie',arrival:exteriorCampCharlieArrival},
    {id:'khao',title:'Walk Khao',arrival:exteriorKhaoArrival},
    {id:'mongnai',title:'Walk Mongnai',arrival:exteriorMongnaiArrival},
    {id:'kampong',title:'Walk Kampong',arrival:exteriorKampongArrival},
    {id:'sahmee',title:'Walk Sahmee',arrival:exteriorSahmeeArrival},
    {id:'tat-mok',title:'Walk Tat Mok',arrival:exteriorTatMokArrival},
    {id:'lakawi',title:'Walk Lakawi',arrival:exteriorLakawiArrival},
    {id:'tambang',title:'Walk Tambang',arrival:exteriorTambangArrival},
  ],
  br:[
    {id:'school',title:'Walk the School',arrival:exteriorSchoolArrival},
    {id:'school-pool',title:'Walk the School pool',arrival:exteriorSchoolPoolArrival},
    {id:'school-apartments',title:'Walk the School apartments',arrival:exteriorSchoolEastArrival},
    {id:'georgopol',title:'Walk Georgopol Freight Yard',arrival:exteriorGeorgopolArrival},
    {id:'georgopol-north',title:'Walk Georgopol North Bank',arrival:exteriorGeorgopolNorthArrival},
    {id:'airfield',title:'Walk the Sosnovka Airfield',arrival:exteriorAirfieldArrival},
    {id:'pochinki',title:'Walk Pochinki',arrival:exteriorPochinkiArrival},
    {id:'rozhok',title:'Walk Rozhok',arrival:exteriorRozhokArrival},
    {id:'yasnaya',title:'Walk Yasnaya Polyana',arrival:exteriorYasnayaArrival},
    {id:'mylta-power',title:'Walk Mylta Power',arrival:exteriorMyltaPowerArrival},
    {id:'mylta',title:'Walk Mylta',arrival:exteriorMyltaArrival},
    {id:'novorepnoye',title:'Walk Novorepnoye',arrival:exteriorNovorepnoyeArrival},
    {id:'primorsk',title:'Walk Primorsk',arrival:exteriorPrimorskArrival},
    {id:'hospital',title:'Walk the Hospital',arrival:exteriorHospitalArrival},
    {id:'prison',title:'Walk the Prison',arrival:exteriorPrisonArrival},
    {id:'shelter',title:'Walk the Shelter hillside',arrival:exteriorShelterArrival},
  ],
} as const
const keys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight'])
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))

function paintChart(canvas:HTMLCanvasElement,map:BrMap){
  const flat=document.createElement('canvas')
  flat.width=flat.height=oldCoordinates
  const c=flat.getContext('2d')!
  const model=exteriorBlueprint[map],extent=model.extent
  // A small independent terrain raster keeps the chart tied to the actual
  // heights without allocating a pixel for every metre of either island.
  const samples=256,atlas=document.createElement('canvas')
  atlas.width=atlas.height=samples
  const terrain=atlas.getContext('2d')!,pix=terrain.createImageData(samples,samples)
  const above=new Float32Array(samples),delta=extent/samples
  for(let j=0;j<samples;j++){
    let left=0
    for(let i=0;i<samples;i++){
      const x=(i+.5)*delta-extent/2,z=(j+.5)*delta-extent/2
      const y=exteriorHeight(map,x,z)
      const flooded=y<0||exteriorQuarryWater(map,x,z)!==undefined
      const ridge=clamp((j?y-above[i]:0)+(i?y-left:0),-13,13)*.82
      above[i]=left=y
      const k=(j*samples+i)*4,alt=clamp(y/128,0,1),shore=clamp((y+6)/6,0,1)
      pix.data[k]=flooded?17+12*shore:(map==='br'?64:46)+60*alt+ridge
      pix.data[k+1]=flooded?45+19*shore:(map==='br'?81:87)+52*alt+ridge
      pix.data[k+2]=flooded?58+20*shore:54+32*alt+ridge
      pix.data[k+3]=255
    }
  }
  terrain.putImageData(pix,0,0)
  c.drawImage(atlas,0,0,oldCoordinates,oldCoordinates)
  const path=(points:readonly (readonly [number,number])[],closed=false)=>{
    c.beginPath()
    points.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v))
    if(closed)c.closePath()
  }
  if(map==='sanhok'){
    // Supersample only the affected patch. The ordinary chart is 15.6 m
    // per sample; it erases a ~22 m river or a thin space between houses.
    const bounds=paiNanProfileBounds,pad=24,scale=oldCoordinates/extent
    const w=bounds.w+2*pad,d=bounds.d+2*pad
    const x=bounds.x-w*.5,z=bounds.z-d*.5
    const patch=document.createElement('canvas')
    patch.width=Math.ceil(w/2.5);patch.height=Math.ceil(d/2.5)
    const local=patch.getContext('2d')!,buf=local.createImageData(patch.width,patch.height)
    const prior=new Float32Array(patch.width)
    for(let j=0;j<patch.height;j++){
      let last=0
      for(let i=0;i<patch.width;i++){
        const east=x+(i+.5)*w/patch.width,south=z+(j+.5)*d/patch.height
        const y=exteriorHeight(map,east,south),wet=y<0
        const ridge=clamp((j?y-prior[i]:0)+(i?y-last:0),-13,13)*.82
        prior[i]=last=y
        const k=(j*patch.width+i)*4,alt=clamp(y/128,0,1),shore=clamp((y+6)/6,0,1)
        buf.data[k]=wet?17+12*shore:46+60*alt+ridge
        buf.data[k+1]=wet?45+19*shore:87+52*alt+ridge
        buf.data[k+2]=wet?58+20*shore:54+32*alt+ridge
        buf.data[k+3]=255*clamp(Math.min(i,j,patch.width-1-i,patch.height-1-j)*2.5/pad,0,1)
      }
    }
    local.putImageData(buf,0,0)
    c.drawImage(patch,(x+extent*.5)*scale,(z+extent*.5)*scale,w*scale,d*scale)
    // The local cover and roof silhouettes share the navigation
    // geometry's frame, including the offset seam on the west group.
    for(const b of exteriorPaiNan())for(const {box:{x,z,w,d},role} of b.roofPieces??[{box:b.footprint,role:'body'}]){
      const outline=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
        const p=paiNanToWorld(x+u*w*.5,z+v*d*.5)
        return [(p.x+extent*.5)*scale,(p.z+extent*.5)*scale] as const
      })
      path(outline,true)
      c.fillStyle=role==='cover'?'#8eae9c':b.finish==='timber'?'#bbb095':b.finish==='rust'?'#be9b86':'#bac5b2'
      c.fill()
    }
  }
  const network=exteriorChartNetwork(map,oldCoordinates)
  c.lineCap='round';c.lineJoin='round';c.lineWidth=2;c.strokeStyle='#cead83'
  for(const road of network.roads){path(road);c.stroke()}
  // Flat caps stop the bright span at the true deck joints, even on a diagonal.
  c.save()
  c.lineCap='butt'
  for(const bridge of network.bridges){
    path(bridge)
    c.lineWidth=4;c.strokeStyle='#16262a';c.stroke()
    c.lineWidth=2;c.strokeStyle='#ffe4af';c.stroke()
  }
  c.restore()
  c.lineWidth=1;c.strokeStyle='#ecf2d633'
  const span=extent/1000
  for(let i=1;i<span;i++){
    const s=i*oldCoordinates/span
    path([[0,s],[oldCoordinates,s]]);c.stroke()
    path([[s,0],[s,oldCoordinates]]);c.stroke()
  }
  c.fillStyle='#edeee5';c.font='700 13px Barlow, sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='#142820'
  for(const mark of exteriorAnchors(map)){
    const x=oldCoordinates*(mark.east/extent+.5),z=oldCoordinates*(mark.south/extent+.5)
    c.beginPath();c.arc(x,z,2.8,0,Math.PI*2);c.fill()
    const name=landmarkLabel(map,mark.name)
    c.strokeText(name,x,z+11);c.fillText(name,x,z+11)
  }
  const scale=oldCoordinates/span
  c.lineWidth=3;c.strokeStyle='#fff';path([[18,740],[18+scale,740]]);c.stroke()
  c.textAlign='left';c.fillText('1 km',18,724);c.fillText('N ↑',720,25)
  canvas.width=canvas.height=oldCoordinates
  const ctx=canvas.getContext('2d')!
  return (s:ExplorerState)=>{
    ctx.drawImage(flat,0,0)
    const u=oldCoordinates*(s.x/extent+.5),v=oldCoordinates*(s.z/extent+.5)
    ctx.save();ctx.translate(u,v);ctx.rotate(s.yaw)
    ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,6);ctx.lineTo(0,3);ctx.lineTo(-8,6);ctx.closePath()
    ctx.strokeStyle='#101d25';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#fff3b4';ctx.fill()
    ctx.restore()
  }
}

export function launchExterior(map:BrMap,returnHome:()=>void){
  const state=createExplorer(map)
  const title=t(mapNames[map])
  const landmarks=exteriorAnchors(map)
  const scene=document.createElement('section')
  scene.id='exteriorExplorer'
  scene.className='exteriorExplorer'
  scene.setAttribute('aria-label',t('Full-size exploration'))
  scene.innerHTML=`
    <canvas id="exteriorCanvas" tabindex="0" aria-label="${esc(t('Full-size exploration'))}"></canvas>
    <header>
      <div><small>${t('Local · Exterior preview')}</small><h1>${esc(title)} <span>${map==='br'?'8 × 8 km':'4 × 4 km'}</span></h1></div>
      <div class="extTopTools">
        <button type="button" id="exteriorMap" title="M">${icon('MapPin')}${t('Map')}</button>
        <button type="button" id="exteriorFlight" title="F" aria-pressed="true">${icon('Plane')}${t('Flight')}</button>
        <button type="button" id="exteriorExit">${icon('LogOut')}${t('Exit exploration')}</button>
      </div>
    </header>
    <div class="extStatus" id="exteriorStatus" aria-live="off"></div>
    <p class="extHint">${t('WASD · Look with mouse · Space / Ctrl · Shift to boost · M for map')}</p>
    <div class="extTouch">
      <div class="extDpad">
        <button type="button" data-ext-key="KeyW" aria-label="${t('Forward')}">↑</button>
        <button type="button" data-ext-key="KeyA" aria-label="${t('Left')}">←</button>
        <button type="button" data-ext-key="KeyS" aria-label="${t('Back')}">↓</button>
        <button type="button" data-ext-key="KeyD" aria-label="${t('Right')}">→</button>
      </div>
      <div class="extElevate">
        <button type="button" data-ext-key="Space" aria-label="${t('Rise')}">↑</button>
        <button type="button" data-ext-key="ControlLeft" aria-label="${t('Descend')}">↓</button>
        <button type="button" data-ext-key="ShiftLeft" aria-label="${t('Boost')}">»</button>
      </div>
    </div>
    <div class="extChart" id="exteriorChart" hidden>
      <section role="dialog" aria-label="${t('Map')}">
        <div class="extChartHeader"><div><strong>${esc(title)}</strong><p>${t('Choose a point on the map or select a landmark.')}</p></div><button type="button" id="exteriorMapClose" aria-label="${t('Close')}">${icon('X')}</button></div>
        <canvas id="exteriorChartCanvas" aria-label="${t('Map')}"></canvas>
        <div class="extChartTravel">
        <label>${t('Landmark')} <select id="exteriorLandmarks"><option value="">${t('Choose a landmark')}</option>${landmarks.map((p,i)=>`<option value="${i}">${esc(landmarkLabel(map,p.name))}</option>`).join('')}</select></label>
          ${map==='sanhok'?`<div class="extChartWalk"><button type="button" id="exteriorCampDoor">${t('Visit the Bootcamp main hall')}</button><button type="button" id="exteriorPaiNanDoor">${t('Walk the Pai Nan riverbank')}</button><button type="button" id="exteriorQuarryDoor">${t('Walk the Quarry')}</button><button type="button" id="exteriorParadiseDoor">${t('Walk Paradise Resort')}</button></div>`:''}
          <label>${t('More on foot')} <select id="exteriorWalkLandmarks"><option value="">${t('Choose a landmark')}</option>${walkDestinations[map].map(({id,title})=>`<option value="${id}">${t(title)}</option>`).join('')}</select></label>
        </div>
      </section>
    </div>
  `
  document.body.append(scene)
  const canvas=el<HTMLCanvasElement>('exteriorCanvas')
  const chart=el('exteriorChart'),chartCanvas=el<HTMLCanvasElement>('exteriorChartCanvas')
  const status=el('exteriorStatus'),flight=el('exteriorFlight')
  let renderer:ExteriorView
  try { renderer=new ExteriorView(canvas,map) }
  catch(error){scene.remove();throw error}
  let chartPainter:ReturnType<typeof paintChart>|undefined
  const drawChart=()=>{(chartPainter??=paintChart(chartCanvas,map))(state)}
  const stop=new AbortController(),signal=stop.signal
  const input=new Set<string>(),touchKeys=new Map<number,string>()
  let frame=0,previous=0,info=0,chartRefresh=0,jump=false,toggle=false,done=false
  let drag:{id:number;x:number;y:number}|undefined
  const clear=()=>{input.clear();touchKeys.clear();drag=undefined;jump=toggle=false}
  let closing=false
  function dispose(){
    if(done)return
    done=true
    clear()
    stop.abort()
    cancelAnimationFrame(frame)
    if(document.pointerLockElement===canvas)document.exitPointerLock?.()
    try{renderer.dispose()} finally{scene.remove()}
  }
  function exit(){
    if(closing)return
    closing=true
    try{dispose()}finally{returnHome()}
  }
  function mapOpen(open:boolean){
    clear()
    chart.hidden=!open
    el('exteriorMap').setAttribute('aria-expanded',String(open))
    if(open){
      if(document.pointerLockElement===canvas)document.exitPointerLock?.()
      drawChart()
      el('exteriorMapClose').focus()
    }else canvas.focus({preventScroll:true})
  }
  function travel(x:number,z:number){
    placeExplorer(state,x,z,80)
    state.pitch=-.95
    mapOpen(false)
  }
  el('exteriorExit').addEventListener('click',exit,{signal})
  el('exteriorFlight').addEventListener('click',()=>{if(chart.hidden)toggle=true},{signal})
  el('exteriorMap').addEventListener('click',()=>mapOpen(chart.hidden),{signal})
  el('exteriorMapClose').addEventListener('click',()=>mapOpen(false),{signal})
  if(map==='sanhok')el('exteriorCampDoor').addEventListener('click',()=>{
    const {x,z,yaw}=exteriorBootcampArrival()
    placeExplorer(state,x,z,0)
    state.yaw=yaw
    state.pitch=0
    mapOpen(false)
  },{signal})
  if(map==='sanhok')el('exteriorPaiNanDoor').addEventListener('click',()=>{
    const {x,z,yaw}=exteriorPaiNanArrival()
    placeExplorer(state,x,z,0)
    state.yaw=yaw
    state.pitch=0
    mapOpen(false)
  },{signal})
  if(map==='sanhok')el('exteriorQuarryDoor').addEventListener('click',()=>{
    const {x,z,yaw}=exteriorQuarryArrival()
    placeExplorer(state,x,z,0)
    state.yaw=yaw
    state.pitch=-.08
    mapOpen(false)
  },{signal})
  if(map==='sanhok')el('exteriorParadiseDoor').addEventListener('click',()=>{
    const {x,z,yaw}=exteriorParadiseArrival()
    placeExplorer(state,x,z,0)
    state.yaw=yaw
    state.pitch=-.04
    mapOpen(false)
  },{signal})
  el<HTMLSelectElement>('exteriorWalkLandmarks').addEventListener('change',e=>{
    const menu=e.currentTarget as HTMLSelectElement
    const arrival=walkDestinations[map].find(({id})=>id===menu.value)?.arrival
    if(!arrival)return
    const {x,z,yaw}=arrival()
    placeExplorer(state,x,z,0)
    state.yaw=yaw
    state.pitch=0
    menu.value=''
    mapOpen(false)
  },{signal})
  chartCanvas.addEventListener('click',e=>{
    const r=chartCanvas.getBoundingClientRect()
    if(!r.width||!r.height)return
    const width=state.radius*2
    travel((clamp((e.clientX-r.left)/r.width,0,1)-.5)*width,(clamp((e.clientY-r.top)/r.height,0,1)-.5)*width)
  },{signal})
  el<HTMLSelectElement>('exteriorLandmarks').addEventListener('change',e=>{
    const select=e.currentTarget as HTMLSelectElement
    if(!select.value)return
    const mark=landmarks[Number(select.value)]
    if(mark){
      const dry=dryExteriorAnchor(mark,(x,z)=>exteriorHeight(map,x,z))
      travel(dry?.east??mark.east,dry?.south??mark.south)
      // Several walks lie off their dry markers. Aim at the buildings without moving the flight.
      const focus=map==='br'
        ?mark.name==='School'?exteriorSchoolFocus()
          :mark.name==='Sosnovka Military Base'?exteriorAirfield().bounds
          :mark.name==='Pochinki'?exteriorPochinki().bounds
          :mark.name==='Yasnaya Polyana'?exteriorYasnayaFocus
          :mark.name==='Mylta Power'?exteriorMyltaPowerFocus
          :mark.name==='Mylta'?exteriorMyltaFocus
          :mark.name==='Novorepnoye'?exteriorNovorepnoyeFocus
          :mark.name==='Primorsk'?exteriorPrimorskFocus
          :mark.name==='Hospital'?exteriorHospitalFocus
          :mark.name==='Prison'?exteriorPrisonFocus
          :mark.name==='Shelter'?exteriorShelterFocus:undefined
        :mark.name==='Camp Alpha'?exteriorCampAlphaFocus
        :mark.name==='Camp Bravo'?exteriorCampBravoFocus
        :mark.name==='Camp Charlie'?exteriorCampCharlieFocus
        :mark.name==='Khao'?exteriorKhaoFocus
        :mark.name==='Mongnai'?exteriorMongnaiFocus
        :mark.name==='Kampong'?exteriorKampongFocus
        :mark.name==='Sahmee'?exteriorSahmeeFocus
        :mark.name==='Tat Mok'?exteriorTatMokFocus
        :mark.name==='Lakawi'?exteriorLakawiFocus
        :mark.name==='Tambang'?exteriorTambangFocus
        :mark.name==='Bootcamp'?exteriorBootcampLayout().focus
        :mark.name==='Paradise Resort'?exteriorParadiseLayout().courtyard.centre
        :mark.name==='Ruins'?exteriorRuinsFocus()
        :mark.name==='Docks'?exteriorDocksFocus():undefined
      if(focus){
        state.yaw=Math.atan2(focus.x-state.x,state.z-focus.z)
        state.pitch=-Math.atan2(65,Math.max(5,Math.hypot(focus.x-state.x,focus.z-state.z)))
      }
    }
    select.value=''
  },{signal})
  const key=(e:KeyboardEvent,down:boolean)=>{
    if(!down)input.delete(e.code)
    if((e.ctrlKey&&!keys.has(e.code))||e.metaKey||e.altKey)return
    if(down&&e.code==='Escape'){
      e.preventDefault()
      if(!chart.hidden)mapOpen(false)
      else exit()
      return
    }
    if(!e.repeat&&down&&e.code==='KeyM'){
      e.preventDefault();mapOpen(chart.hidden);return
    }
    if(!chart.hidden)return
    if(!e.repeat&&down&&e.code==='KeyF'){
      e.preventDefault();toggle=true;return
    }
    if(!keys.has(e.code))return
    e.preventDefault()
    if(e.repeat)return
    if(down){if(e.code==='Space')jump=true;input.add(e.code)}
    else input.delete(e.code)
  }
  window.addEventListener('keydown',e=>key(e,true),{signal})
  window.addEventListener('keyup',e=>key(e,false),{signal})
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},{signal})
  const look=(dx:number,dy:number)=>{
    state.yaw=(state.yaw+dx*.003)%(Math.PI*2)
    state.pitch=clamp(state.pitch-dy*.003,-1.53,1.53)
  }
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas&&chart.hidden)look(e.movementX,e.movementY)
  },{signal})
  canvas.addEventListener('pointerdown',e=>{
    canvas.focus({preventScroll:true})
    if(e.pointerType==='mouse'&&e.button===0&&canvas.requestPointerLock&&document.pointerLockElement!==canvas){
      try{void Promise.resolve(canvas.requestPointerLock()).catch(()=>{})}catch{/* drag fallback */}
    }
    if(document.pointerLockElement!==canvas){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY}
      // Chromium can retire the pointer during the lock transition. Keep
      // in-canvas drag fallback even if capture is no longer available.
      try{canvas.setPointerCapture(e.pointerId)}catch(error){
        if(!(error instanceof DOMException&&['InvalidStateError','NotFoundError'].includes(error.name)))throw error
      }
    }
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId&&document.pointerLockElement!==canvas){
      look(e.clientX-drag.x,e.clientY-drag.y)
      drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    }
  },{signal})
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas)drag=undefined},{signal})
  const release=(e:PointerEvent)=>{if(drag?.id===e.pointerId)drag=undefined;touchKeys.delete(e.pointerId)}
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)scene.addEventListener(type,release,{signal})
  for(const button of scene.querySelectorAll<HTMLElement>('[data-ext-key]'))button.addEventListener('pointerdown',e=>{
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    const key=button.dataset.extKey!
    touchKeys.set(e.pointerId,key)
    if(key==='Space')jump=true
  },{signal})
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();exit()},{signal})
  const has=(...list:string[])=>list.some(k=>input.has(k)||[...touchKeys.values()].includes(k))
  function tick(ms:number){
    if(done)return
    const dt=previous?Math.min(.05,(ms-previous)/1000):0
    previous=ms
    if(chart.hidden&&!document.hidden){
      const motion:ExplorerInput={
        forward:+has('KeyW','ArrowUp')-+has('KeyS','ArrowDown'),
        right:+has('KeyD','ArrowRight')-+has('KeyA','ArrowLeft'),
        up:+has('Space')-+has('ControlLeft','ControlRight'),
        fast:has('ShiftLeft','ShiftRight'),toggleFlight:toggle,jump,
      }
      stepExplorer(state,motion,dt)
    }
    jump=toggle=false
    // A full chart covers the scene. Let initial chunk loading drain first,
    // then avoid issuing new draws until the 3D view is visible again.
    if(!document.hidden&&(chart.hidden||!renderer.stats.ready||renderer.stats.pending>0)){
      try{renderer.render(state,dt)}catch(error){console.error(error);exit();return}
    }
    if(!chart.hidden&&ms-chartRefresh>130){drawChart();chartRefresh=ms}
    if(ms-info>180){
      const {tiles,triangles,pending,ready}=renderer.stats
      flight.setAttribute('aria-pressed',String(state.flying))
      status.textContent=ready?`${state.flying?t('Flying'):t('On foot')} · ${Math.round(state.y)} m · ${tiles} ${t('terrain tiles')} · ${Math.round(triangles/1000)}k △${pending?' · '+t('Loading terrain…'):''}`:t('Loading terrain…')
      scene.dataset.flight=String(state.flying)
      scene.dataset.ready=String(ready)
      // Read-only coordinates let the browser smoke test check travel at
      // world scale without reaching into the simulation.
      scene.dataset.position=[state.x,state.y,state.z].map(v=>v.toFixed(1)).join(',')
      info=ms
    }
    frame=requestAnimationFrame(tick)
  }
  canvas.focus({preventScroll:true})
  frame=requestAnimationFrame(tick)
  return dispose
}

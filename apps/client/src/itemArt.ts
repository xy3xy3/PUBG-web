import {items,modType,optics} from '@rift/game'

// Miniatures are drawn at 64 units. Each SVG is an isolated image, so paint
// references can be reused even when multiple inventories are visible.
const metal='url(#alloy)',dark='#22292c',linen='#f4e5ca',gold='#ffbb42'
const path=(d:string,c=metal)=>`<path d="${d}" fill="${c}"/>`
const box=(x:number,y:number,w:number,h:number,c=metal,r=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const oval=(x:number,y:number,rx:number,ry:number,c=metal)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`
const turn=(deg:number,shape:string)=>`<g transform="rotate(${deg} 32 32)">${shape}</g>`
const cross=(c:string)=>path('M28 22h8v9h9v8h-9v9h-8v-9h-9v-8h9z',c)
const ribs=(n:number,x:number,y:number,w:number,dy:number,c=dark)=>Array.from({length:n},(_,i)=>box(x,y+i*dy,w,2,c,1)).join('')
const label=(s:string,x:number,y:number)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#fff">${s}</text>`
const art:Record<string,string>={
  aurora:turn(-23,path('M2 26H34L46 29H63V33H42L34 36H22L19 43H15L16 35H10L3 40Z',dark)+
    path('M17 25H36L46 30H22Z',linen)+box(5,28,10,2,'#54efe9')+box(24,31,16,2,'#54efe9')+box(24,34,5,7,metal)),
  onyx:turn(-19,path('M1 23H45L52 28H63V34H49L43 38H24L20 44H16L17 36H7L2 41Z',dark)+
    path('M3 25H22L17 32H3Z','#6e5a92')+box(23,25,24,10,'#51496c')+ribs(2,28,27,14,4,'#c5a4ff')+box(57,27,6,8,metal)),
  ember:turn(-24,path('M4 23H42L51 28H62V33H48L45 40H40L37 34H31L28 45H23L24 34H17L21 48H15L10 34L4 41Z',dark)+
    box(7,24,28,9,'#b35631')+box(11,27,20,2,'#ffbf60')+box(35,25,14,8,metal)+box(54,28,3,5,'#ff9b33')),
  iris:turn(-22,path('M3 24H17V18H45V24L53 27H63V31H48L43 36H33L30 45H25L26 33H20L21 47H14L12 35H7L3 41ZM21 21V24H41V21Z',dark)+
    box(6,24,19,10,'#596f57')+box(8,28,15,2,'#c2e553')+box(30,28,16,3,linen)+box(56,27,3,5,'#c2e553')),
  starCharge:path('M32 4L54 15V46L32 60L10 46V15Z',dark)+path('M32 7L50 17V44L32 56L14 44V17Z','#376a75')+
    path('M32 10L36 26L47 30L36 34L32 51L28 34L16 30L28 26Z','#97ffef')+oval(32,30,4,4,linen),
  repairKit:box(20,7,24,17,dark,4)+box(24,11,16,9,metal)+box(5,17,54,40,dark,5)+box(7,19,50,35,'#d78028',4)+
    box(7,31,50,4,dark)+box(14,28,6,10,metal)+box(44,28,6,10,metal)+box(25,38,14,11,dark,1)+ribs(2,27,40,10,4,gold),
  spareTire:oval(32,32,28,28,dark)+oval(32,32,23,23,'#4c555b')+oval(32,32,17,17,metal)+oval(32,32,12,12,dark)+
    Array.from({length:12},(_,i)=>turn(i*30,box(30,4,4,7,'#6b7579',1))).join('')+oval(32,32,5,5,metal),
  orb:turn(32,box(26,24,12,37,'#242443',4)+ribs(3,27,42,10,6,'#f2b557')+
    oval(32,24,21,21,'#383365')+oval(32,24,18,18,'#f4ba60')+oval(32,24,15,15,'#203452')+
    oval(32,24,10,10,'#33cee1')+path('M32 12L35 21L44 24L35 27L32 36L29 27L20 24L29 21Z','#ebffff')+
    '<ellipse cx="32" cy="24" rx="28" ry="7" stroke="#ab92ff" stroke-width="3" fill="none"/>'),
  gasCan:box(28,5,22,19,dark,4)+box(32,9,14,9,metal)+box(13,10,10,9,dark)+box(10,16,44,43,'#cd522e',6)+
    path('M14 20H20L32 32L44 20H50L36 37L50 54H44L32 42L20 54H14L28 37Z','#8c3120')+
    path('M32 25Q45 39 37 44Q32 48 27 44Q19 39 32 25Z',linen),
  pan:turn(37,box(28,31,8,32,'#87969b')+box(29,42,6,19,dark)+box(29,55,6,3,gold)+oval(32,21,20,20)+oval(32,21,17,17,dark)+oval(32,21,12,12,'#d89149')+oval(32,21,10,10,'#4a555c')+oval(32,21,6,6,'#354047')),
  crowbar:turn(35,path('M23 59L28 45V15C28 0 49 0 49 15L45 24 40 23 42 14C42 8 35 8 35 15V47L29 62Z','#c9563e')+path('M23 59L27 49 33 52 29 62Z')+path('M42 16L49 17 45 24 40 23Z')+box(27,33,9,14,dark)+ribs(2,27,34,9,9,'#71cec0')+ribs(2,28,18,7,5,gold)),
  pickaxe:turn(31,box(28,12,8,51,'#c28a54')+ribs(4,27,43,10,5,dark)+path('M4 23Q16 6 34 7L54 11 59 23 36 17 19 17Z')+path('M4 23L17 11 20 15Z',linen)+path('M51 11L54 11 59 23 54 21Z',linen)+box(26,6,12,14,dark)+oval(32,13,4,4,gold)),
  mist:turn(-12,box(10,26,11,28,dark,4)+box(9,48,13,6,'#13adbe')+box(3,14,51,22,'#183947',8)+
    box(5,14,43,19,'#e3f2e9',7)+oval(29,24,15,12,'#13adbe')+box(18,17,22,14,'#183947',5)+
    path('M21 28L25 20H28L24 28ZM27 28L31 20H34L30 28ZM33 28L37 20H40L36 28Z','#8af6ef')+
    box(45,17,16,15,'#8af6ef',6)+[44,49,54].map(x=>box(x,14,3,20,dark)).join('')+box(9,25,5,4,gold)),
  mistPod:turn(16,oval(32,32,21,27,'#e3f2e9')+box(11,20,42,25,'#183947',4)+box(10,24,44,16,'#13adbe',4)+
    ribs(2,11,22,42,18,'#8af6ef')+[24,30,36].map(x=>box(x,28,4,8,gold)).join('')),
  bike:[16,48].map(x=>oval(x,42,15,15,dark)+oval(x,42,12,12)+oval(x,42,10,10,'#273842')).join('')+
    '<path d="M16 42L25 25L32 42H16M25 25L43 21L32 42M48 42L41 14H47M25 25L22 18" fill="none" stroke="#ffac35" stroke-width="3.7" stroke-linejoin="round"/>'+
    box(15,14,15,5,linen)+box(42,11,9,5,linen)+oval(32,42,4,4,linen),
  raft:turn(37,box(12,2,40,60,'#ee9d32',19)+box(18,8,28,48,dark,13)+box(22,11,20,42,'#38747a',10)+
    box(16,21,32,6,linen)+box(16,38,32,6,linen)+[11,48].map(x=>box(x,16,5,32,metal)+box(x-1,41,7,13,gold)).join('')),
  aid:turn(-9,box(7,14,50,42,'#939174',8)+box(8,12,48,39,'#e5d3a6',7)+box(13,15,38,34,'#f9edd2',5)+cross('#b94439')+box(8,20,5,25,'#776747')),
  med:turn(6,box(22,5,20,14)+box(26,8,12,6,dark)+box(4,13,56,43,'#832c26',5)+box(5,14,54,37,'#da4436',5)+box(5,19,54,4,'#ff8b61')+box(12,13,5,42,dark)+box(47,13,5,42,dark)+cross('#fff')),
  bandage:turn(-24,box(6,38,50,10,'#b49a73')+box(9,24,42,19,linen)+oval(30,25,21,11,'#fff7db')+oval(30,25,13,7,'#c3ac89')+oval(30,25,10,5,linen)+oval(30,25,6,3,'#67472c')+box(18,35,12,10,'#a16848')),
  drink:turn(14,box(18,7,28,50,'#17508a',6)+box(21,8,12,47,'#2d92d6',4)+box(19,6,26,5,metal)+box(19,53,26,5)+path('M34 13L20 35h10l-5 16 19-24H33z',gold)+box(21,13,2,34,'#cbeeff88')),
  pain:turn(-13,box(16,14,32,43,'#b14a16',7)+box(19,15,22,40,'#e9862b',5)+box(15,26,34,21,'#fff1cd')+box(17,6,30,11,'#e7ebdc')+ribs(2,18,8,28,5,'#aba999')+box(29,29,6,15,'#bd4120')+box(24,34,16,5,'#bd4120')),
  stim:turn(39,box(29,6,6,15)+box(24,5,16,4,linen)+box(23,17,18,30,'#d6e9eb')+box(26,24,12,22,'#7cd8ca')+ribs(4,32,25,7,5)+box(19,16,26,4,metal)+box(28,47,8,9,gold)+box(31,55,2,7,linen)),
  fire:turn(25,path('M26 16l-1 8Q16 28 16 37v19q16 6 32 0V37q0-9-10-13l-1-8Z','#396b44')+box(25,8,13,13,'#639155')+box(16,34,32,14,'#efd49a')+path('M24 11L37 5 55 16 40 14 49 28 29 17Z','#dd5d2d')+box(21,30,3,21,'#ffffe37c')),
  dot:turn(-15,box(8,43,49,10)+box(14,16,36,30,dark,10)+box(19,20,26,20,'#90bed1',6)+box(21,22,22,16,'#29444b',5)+oval(32,30,3,3,'#ff3624')),
  holo:turn(-10,box(8,40,48,14)+box(11,11,41,33,'#ba9c6d',5)+box(16,14,32,26,dark,5)+box(19,18,26,19,'#4b7884')+oval(32,28,7,7,'#ff734f')+oval(32,28,5,5,dark)+oval(32,28,2,2,'#ff6345')),
  scope:turn(-28,box(19,28,26,16,dark)+box(5,22,55,17)+box(23,18,10,8)+path('M36 24L49 17h10v27H49L36 37Z')+box(5,19,9,23)+oval(57,31,4,13,dark)+oval(57,30,2,9,'#7ce4ec')+box(20,42,25,5)),
  stock:turn(-12,path('M7 11h10l3 6h33l5 9-5 6H38L17 53h-9z')+path('M18 29h15L18 44z',dark)+box(7,12,6,40,dark)+box(20,19,30,4,'#bbc7c5')),
  heavy:turn(-9,path('M6 9h12l7 6h31l3 14-12 4-8 14-22 7H7Z','#7e6549')+box(5,9,9,46,metal)+box(16,16,38,12,'#cfac7a',4)+path('M17 31h24l-6 12-18 5Z',dark)+ribs(3,20,33,14,4,'#958b75')+box(47,20,10,5,metal)),
  cheek:turn(-15,box(6,15,52,30,'#75634d',6)+box(8,14,48,15,'#b19b7b',5)+box(13,18,5,35,dark)+box(45,18,5,35,dark)+box(21,31,20,8,'#453d31')),
  loops:turn(12,box(6,15,52,36,'#755542',4)+[11,22,33,44].map(x=>box(x,12,8,37,'#e4ad50')+box(x,13,8,9,'#944131')+box(x,25,8,18,dark)).join(''))
}

// Give each inventory tile a legible rating, even when names are hidden.
const baseScope=art.scope
for(const [id,{max}] of Object.entries(optics)){
  art[id]=baseScope+box(32,41,31,21,'#101a20',4)+label(max+'×',47,57)
}

for(const [id,c,n] of [['cell','#38805b','5.56'],['core','#ac692f','7.62'],['spark','#ce932b','9'],['shard','#b64038','12']]){
  art[id]=turn(-9,path('M4 20l13-10h42L46 20z',linen)+path('M46 20l13-10v32L46 53z','#998261')+box(4,20,43,33,c)+box(5,23,41,4,linen)+box(5,45,41,5,dark)+label(n,25,41)+box(49,20,4,23,gold))
}
for(const [id,c] of [['frag','#788455'],['flash','#4469ae'],['smoke','#e4ede9'],['rift','#53dec7']]){
  const body=id==='frag'?oval(32,39,19,21,c)+ribs(3,16,29,32,8,'#414a2d')+box(27,20,5,36,'#414a2d'):
    box(16,17,30,41,metal,5)+box(16,26,30,23,c)+ribs(2,18,28,26,16,dark)+box(21,32,9,11,linen)
  art[id]=turn(15,body+box(22,11,16,9)+box(26,7,22,6)+path('M45 8l6 4 4 28h-5L44 14Z')+oval(22,12,8,8,'#c7c8bc')+oval(22,12,5,5,dark))
}
for(const [id,h,c] of [['quick',33,'#4fc5dc'],['extended',44,'#db9f42'],['combo',44,'#72d99b']] as const){
  art[id]=turn(-15,box(19,57-h,27,h,metal,3)+box(18,53,29,6,dark)+box(24,62-h,3,h-13,dark)+box(38,62-h,3,h-13,dark)+box(18,44,29,6,c)+(id==='extended'?'':path('M35 19L24 34h7l-3 9 13-15h-8z',linen)))
}
for(const [id,angle,h,c] of [['grip',0,41,'#919fa1'],['thumb',33,26,'#c69e64'],['half',-12,23,'#db6548'],['tilted',-39,38,'#8fbc8d'],['light',15,39,'#d2dcd7']] as const){
  art[id]=turn(-12,box(11,9,42,11)+box(16,16,32,6,dark)+`<g transform="rotate(${angle} 32 18)">`+box(22,17,20,h,c,5)+box(25,19,14,h-5,metal,4)+
    (id==='light'?box(29,24,7,24,dark):ribs(Math.floor(h/7),25,22,14,6))+box(21,13+h,22,5,c)+'</g>')
}
for(const [id,h,w,n] of [['suppressor',51,17,0],['compensator',35,22,3],['shroud',38,17,1],['brake',32,28,2],['duck',30,32,1],['choke',39,13,0]] as const){
  const x=32-w/2,y=32-h/2
  art[id]=turn(39,box(x,y,w,h)+oval(32,y,w/2,4,'#b3bfc4')+oval(32,y,w/3,2.7,dark)+box(x-2,y+h-7,w+4,5,dark)+
    (id==='shroud'?box(x+4,y,4,19,dark)+box(x+10,y,4,19,dark):ribs(n,x+3,y+8,w-6,6))+
    box(x,28+h/2,w,3,id==='suppressor'?'#a1afb3':gold))
}


const cache=new Map<string,string>()
export function itemArt(id:string){
  id=modType(id)
  const saved=cache.get(id)
  if(saved)return saved
  const kit=items[id].kind==='weapon'
  const image=(kit&&!art[id])||items[id].kind==='gear'?'/kits/'+id+'.webp':'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>
    <linearGradient id="alloy"><stop stop-color="#4e595e"/><stop offset=".32" stop-color="#acbec2"/><stop offset=".64" stop-color="#728089"/><stop offset="1" stop-color="#404b54"/></linearGradient>
    <linearGradient id="light" x2=".28" y2="1"><stop stop-color="#fff" stop-opacity=".21"/><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity=".31"/></linearGradient>
    <mask id="shape" mask-type="alpha">${art[id]}</mask></defs>${art[id]}<rect width="64" height="64" fill="url(#light)" mask="url(#shape)"/></svg>`)
  const tag=`<img class="itemArt${kit?' kitArt':''}" draggable="false" alt="" src="${image}">`
  cache.set(id,tag)
  return tag
}

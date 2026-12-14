import {architecture,createGame,type Player,type Vec} from '@rift/game'

export function clinicSamples(){
  const s=createGame({mode:'training',seed:1,bots:false,difficulty:'normal',teamSize:1},
    [{id:'listener',name:'Listener',team:0},{id:'source',name:'Source',team:0}])
  // These are local actors around the same three-storey practice house.
  // The wall sample puts the source indoors so floors comparable in sound.
  const b=architecture('training').find(b=>b.levels===3)!
  const stair=b.parts.filter(part=>part.kind==='step')[5]
  const [listener,source]=s.players
  const position=(actor:Player,at:Vec)=>({...actor,...at,yaw:0,pitch:0,vx:0,vy:0,vz:0,motion:'ground' as const,stance:'stand' as const})
  const inside={x:b.x,y:b.y,z:b.z+1}
  const indoorListener=position(listener,inside)
  return {s,scenes:{
    wall:{listener:position(listener,{x:b.x,y:b.y,z:b.z+b.d/2+1}),source:position(source,inside)},
    above:{listener:indoorListener,source:position(source,{x:b.x+1,y:b.y+b.h,z:b.z+1})},
    stairs:{listener:indoorListener,source:position(source,{x:stair.x,y:stair.y+stair.h,z:stair.z})}
  }}
}

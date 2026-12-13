import {CapsuleGeometry,type Group,type Mesh} from 'three'
import {STROKE_SECONDS,seatMount,type Car,type State} from '@rift/game'
import {Batch,padded,soft,tube} from './geometry.js'
import {type Fleet,black,iron,aluminium,orange,bone,sides} from './fleet.js'

const rubber=0x475642,dark=0x27352e,webbing=0x9d925f
// Separate soft chambers, closed transom and two removable benches.
// No lamps, wheels, helm, propeller or outboard.
export function raftHull(far=false){
  const b=new Batch()
  const chamber=far?new CapsuleGeometry(.219,2.65,1,6):new CapsuleGeometry(.219,2.65,4,16)
  b.box(dark,0,.246,.016,1.425,.143,3.08)
  for(const side of sides){
    const x=side*.77
    b.part(chamber,rubber,x,.394,.035,1,1,1,Math.PI/2)
    if(far){
      b.box(rubber,0,.403,side*1.519,1.518,.375,.436)
      continue
    }
    b.beam(rubber,[x,.394,-1.289],[.375*side,.485,-1.798],.438)
      .part(padded,rubber,.303*side,.485,-1.789,.624,.446,.449)
      .beam(rubber,[x,.394,1.354],[.488*side,.397,1.633],.43)
      .part(padded,rubber,.31*side,.402,1.612,.679,.438,.433)
      .beam(black,[.971*side,.354,-1.255],[.971*side,.354,1.305],.049)
    for(const z of [-1.217,-.34,.541,1.222]){
      b.part(tube,dark,x,.394,z,.452,.083,.452,Math.PI/2)
        .part(soft,black,x,.623,z,.079,.065,.103)
    }
    for(const z of [-.78,.10,.94]){
      b.beam(webbing,[x,.654,z-.242],[x,.678,z],.024)
        .beam(webbing,[x,.678,z],[x,.654,z+.242],.024)
    }
    b.part(tube,orange,x,.394,-1.088,.447,.135,.447,Math.PI/2)
      .part(soft,bone,.99*side,.44,-.717,.012,.068,.284)
  }
  return b
}

export function raftCabin(){
  const b=new Batch()
  for(const z of [-.47,.62])b.part(soft,webbing,0,.518,z,1.413,.096,.413)
    .box(dark,0,.402,z,1.302,.134,.282)
  for(let k=-3;k<=3;k++)b.box(rubber,k*.144,.319,0,.124,.024,2.68)
  b.part(padded,dark,0,.46,1.199,.746,.248,.322)
  for(const x of [-.196,.196])b.box(webbing,x,.472,1.195,.044,.256,.325)
  return b
}

// Right-side rig, mirrored at the port seats. Both hands, shaft and blade
// share one shoulder pivot so no independent animation can detach a grip.
export function paddleRig(){
  const b=new Batch()
  b.beam(aluminium,[-.065,.17,-.276],[1.105,-.852,-.382],.039)
    .beam(black,[-.104,.128,-.272],[-.025,.222,-.272],.04)
    .part(soft,orange,1.026,-.79,-.372,.173,.448,.049,.11,0,.845)
    .part(soft,black,1.162,-.913,-.39,.17,.044,.052,.11,0,.845)
  for(const s of sides){
    const shoulder=[s*.205,0,0],elbow=[s*.246,-.114,-.153]
    const hand=s<0?[-.046,.158,-.276]:[.277,-.131,-.304]
    b.part(padded,orange,shoulder[0],0,0,.177,.17,.173)
      .beam(iron,shoulder,elbow,.129).beam(iron,elbow,hand,.111)
      .part(padded,black,hand[0],hand[1],hand[2],.104,.107,.115)
  }
  return b
}

export class Paddles{
  private rigs:Mesh[]=[]
  constructor(parent:Group,fleet:Fleet){
    for(let seat=0;seat<4;seat++){
      const rig=fleet.get('paddle',paddleRig,fleet.rubber)
      const {x,y,forward}=seatMount(seat,'raft')
      rig.position.set(x,y+.46,-forward)
      rig.scale.x=seat%2?1:-1
      this.rigs.push(rig)
      parent.add(rig)
    }
  }
  update(s:State,c:Car,range:number){
    for(const rig of this.rigs)rig.visible=false
    if(range>=32||!c.hp)return
    for(const p of s.players){
      if(p.car!==c.id||!p.alive||p.down||p.aim!=='hip'||p.task)continue
      const rig=this.rigs[p.seat]
      if(!rig)continue
      rig.visible=true
      const stroke=c.strokes?.find(r=>r.seat===p.seat&&r.id===p.id)
      const phase=p.seat?(stroke?.left?1-stroke.left/STROKE_SECONDS:0):c.rowing?s.time/STROKE_SECONDS:0
      const wave=phase*2*Math.PI
      const direction=!p.seat&&(c.rowing??0)<0?-1:1
      rig.rotation.x=direction*.402*Math.sin(wave)
      rig.rotation.z=rig.scale.x*(.117+.14*Math.cos(wave))
    }
  }
}

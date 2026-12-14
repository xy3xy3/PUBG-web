import * as T from 'three'
import {seatMount} from '@rift/game'
import {Batch,soft,padded,tube} from './geometry.js'
import {loft,aluminium,black,iron,bone,orange,PI,sides} from './fleet.js'

const teal=0x385968,gold=0xc29754,axis=PI/2

// Segmented fabric sail, swept back at the tips. The same panel edges form
// the striped silhouette at distance, without the cords or cockpit detail.
function panel(side:number,inner:number,outer:number,distant:boolean){
  const geo=new T.BoxGeometry(1,1,1,1,1,distant?1:4)
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const t=p.getX(i)*side+.5
    const span=inner+(outer-inner)*t
    const trailing=p.getZ(i)+.5
    // Camber the fabric over the front spar and taper the trailing edge.
    // Far silhouettes retain their original single chord.
    const rise=distant?0:.083*Math.sin(Math.PI*trailing)*(1-.42*trailing)
    const thickness=distant?.085:.082-.064*trailing
    p.setXYZ(i,span*side,2.44-span*.047+thickness*p.getY(i)-.083*trailing+rise,
      -.99+span*.34+trailing*(2.02-.247*span))
  }
  geo.computeVertexNormals()
  return geo
}

export function sailBody(distant=false){
  const b=new Batch()
  for(const sign of sides){
    b.part(panel(sign,0,.53,distant),teal,0,0,0)
      .part(panel(sign,.53,2.56,distant),gold,0,0,0)
      .part(panel(sign,2.56,2.83,distant),bone,0,0,0)
      .part(panel(sign,2.83,3.51,distant),orange,0,0,0)
      .part(panel(sign,3.51,3.7,distant),teal,0,0,0)
      .box(teal,sign*.49,.63,0,.065,.21,2.37)
      .box(gold,sign*.66,1.12,2.04,.97,.063,.48,0,-sign*.09)
    if(distant){
      b.box(iron,sign*.36,1.48,.13,.09,1.76,.084)
        .box(black,sign*.78,.24,.71,.18,.47,.48)
      continue
    }
    b.beam(aluminium,[sign*.42,.59,.84],[sign*.19,2.38,-.56],.058)
      .beam(iron,[sign*.42,.59,-.29],[sign*.24,2.36,.74],.05)
      .beam(iron,[sign*.45,.5,.46],[sign*2.5,2.27,.14],.029)
      .beam(black,[sign*.47,.51,.36],[sign*.78,.24,.71],.075)
      .beam(black,[sign*.46,.57,-1.04],[sign*.46,.79,.86],.046)
      .part(soft,orange,sign*.456,.574,.04,.11,.113,1.83)
      .part(soft,teal,sign*.68,1.23,2.09,.069,.42,.362,-.27)
  }
  if(distant)return b.box(teal,0,.57,-.22,1,.49,3.23)
    .box(iron,0,1.08,1.34,.64,.9,.4)
    .box(orange,0,.9,1.77,.18,.2,1.3)
    .box(black,0,.23,-1.32,.18,.45,.46)
  b.part(loft([[-1.95,.025,.02,.85],[-1.72,.3,.23,.8],[-1.24,.485,.34,.699],
    [-.96,.47,.21,.55],[.89,.45,.15,.43],[1.44,.18,.07,.59]],14),teal,0,0,0)
    .part(padded,gold,0,.84,-1.416,.778,.32,.599,.23)
    .beam(iron,[0,.47,-1.02],[0,.23,-1.32],.091)
    .part(soft,iron,0,1.16,1.24,.48,.56,.35)
    .beam(orange,[0,.42,.69],[0,1.11,2.2],.095)
    .part(new T.TorusGeometry(.684,.024,5,40),iron,0,1.43,1.6)
    .part(tube,aluminium,0,1.43,1.43,.19,.39,.19,axis)
  for(const [x,z] of [[0,-1.32],[-.78,.71],[.78,.71]]){
    b.part(tube,black,x,.24,z,.48,.18,.48,0,0,axis)
      .part(tube,aluminium,x,.24,z,.246,.195,.246,0,0,axis)
  }
  return b
}

export function sailCockpit(){
  const b=new Batch()
  for(const seat of [0,1]){
    const {y,forward}=seatMount(seat,'glider')
    b.part(padded,black,0,y-.048,-forward,.547,.14,.59)
      .part(padded,iron,0,y+.19,.246-forward,.55,.54,.13,.14)
      .part(padded,black,0,y+.205,.219-forward,.437,.47,.122,.14)
  }
  return b.part(soft,iron,0,1.023,-1.164,.746,.227,.103)
    .part(tube,teal,0,1.046,-1.097,.17,.046,.17,axis)
    .box(gold,0,1.05,-1.072,.128,.011,.009)
}

export function sailRotor(){
  const b=new Batch().part(tube,orange,0,0,0,.176,.12,.176,axis)
  for(let i=0;i<3;i++){
    const a=i*2*PI/3
    b.part(soft,black,-Math.sin(a)*.33,Math.cos(a)*.33,0,.083,.574,.026,0,0,a)
      .box(gold,-Math.sin(a)*.582,Math.cos(a)*.582,0,.085,.068,.029,0,0,a)
  }
  return b
}
export function sailLights(){
  return new Batch().box(0xff674f,-3.68,2.21,.63,.08,.077,.182)
    .box(0x79ffbd,3.68,2.21,.63,.08,.077,.182)
}

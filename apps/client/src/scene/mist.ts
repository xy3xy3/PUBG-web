import {Batch,hoop,oval,padded,soft,tube} from './geometry.js'

const navy=0x183947,cyan=0x13adbe,ice=0x8af6ef,ceramic=0xe3f2e9,amber=0xffb851

// Fictional field gadget. The same three flowing highlights identify it
// in both camera passes, in its pickup and on its charge icon.
export function mistProjector(){
  const b=new Batch()
  b.part(soft,navy,0,-.007,0,.047,.148,.055,.15)
    .part(padded,cyan,0,-.076,.01,.057,.026,.063)
    .part(padded,navy,0,.041,-.074,.089,.086,.264)
    .part(padded,ceramic,0,.045,-.077,.095,.072,.245)
    .part(oval,cyan,0,.048,-.102,.099,.088,.15)
    .part(oval,ice,0,.046,-.215,.074,.073,.07)
  for(const z of [-.18,-.204,-.228]){
    b.part(hoop,navy,0,.046,z,.096,.096,.12)
    b.part(hoop,ice,0,.046,z+.006,.094,.094,.061)
  }
  for(const side of [-1,1]){
    b.part(soft,navy,side*.046,.044,-.098,.013,.05,.105)
    for(let i=-1;i<=1;i++)b.part(soft,ice,side*.053,.046,-.093+i*.019,.005,.027,.009,.4)
    b.part(soft,amber,side*.047,.035,-.012,.007,.012,.025)
  }
  b.part(padded,navy,0,.047,.044,.067,.056,.033)
  for(const x of [-.016,0,.016])b.box(ice,x,.048,.061,.008,.012,.003)
  return b
}

export function mistCapsule(){
  const b=new Batch()
  b.part(oval,ceramic,0,.073,0,.108,.146,.108)
    .part(tube,navy,0,.07,0,.11,.06,.11)
    .part(tube,cyan,0,.075,0,.112,.034,.112)
  for(const y of [.041,.093])b.part(tube,ice,0,y,0,.112,.006,.112)
  for(let i=0;i<3;i++)b.part(tube,amber,(i-1)*.018,.074,.054,.008,.018,.008)
  return b
}

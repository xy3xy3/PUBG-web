import type {Paint} from './kitModels.js'

// Original graphic silhouettes for the four supply cards. The glowing
// side inlays and negative spaces are also visible in their inventory icons.
const ink=0x1c2331,alloy=0x4d5968,ivory=0xe4e7d6
const ice=0x54efe9,indigo=0x49426c,lilac=0xc5a4ff,hot=0xff9b33,lime=0xc2e553
export function paintSupply(p:Paint,id:string){
  switch(id){
    case 'aurora':
      p.panel(ink,6.9,[-32,2,-24,4,5,4,10,-5,-14,-6,-25,-14,-32,-14])
      p.panel(0x375b66,7.25,[-29,3,-6,3,-11,-3,-22,-5,-28,-11])
      p.mark(ice,-20,.2,15,1.25,7.4)
      p.handle(alloy)
      p.panel(alloy,7.9,[-6,1,-2,5,34,5,58,2,58,-3,35,-6,19,-6,16,-9,7,-9,4,-5,-6,-4])
      p.panel(ivory,8.3,[8,5,35,5,58,2,50,-2,37,-1,9,-1])
      p.mark(ice,25,-2.3,27,1.15,8.4)
      p.stripes(32,48,2,8.49,5,2.7,alloy,-.43)
      p.rivet(2,.3,8.2,1.5)
      p.rod(ink,73,0,32,2.6)
      p.rod(0x375b66,85,0,7.8,4.2)
      p.rod(ice,82.2,0,1.3,4.42)
      p.block(ink,9,5.3,19,1.45,5.16)
      break
    case 'onyx':
      p.panel(ink,9.24,[-33,4,43,4,59,1,59,-5,15,-5,7,-8,-22,-8,-26,-14,-33,-14])
      p.handle(indigo)
      p.panel(indigo,9.9,[-32,1,-13,5,12,5,7,-4,-19,-4,-29,-12,-32,-12])
      p.mark(lilac,-12,.2,14,1.3,10.1)
      p.stripes(-30,-22,-4,10.1,3,5,ink,-.32)
      p.panel(alloy,10.4,[8,5,57,5,62,1,53,-6,30,-6,24,-9,8,-9])
      p.panel(ink,10.68,[23,3,57,3,52,-4,28,-4])
      p.stripes(29,52,-.46,10.75,6,4.8,indigo,.35)
      p.stripes(31,46,-.33,10.9,3,2.1,lilac,.35)
      p.rivet(16,-2,10.91,1.92)
      p.block(ink,10,5.6,25,1.6,5)
      p.rod(ink,71,-.3,22,3.6)
      p.block(indigo,78,-.3,8,6.3,7.5)
      p.stripes(75,81,-.5,7.7,3,4.7,lilac,-.4)
      break
    case 'ember':
      p.panel(ink,7.7,[-28,4,27,4,37,1,36,-4,29,-7,21,-7,16,-5,1,-6,-22,-6,-24,-13,-28,-13])
      p.handle(0x884634)
      p.panel(0xa74c2f,8.2,[-25,3,-3,5,15,5,19,0,12,-4,-23,-4])
      p.mark(hot,-8,1,24,1.85,8.4)
      p.stripes(-23,-14,-1,8.56,4,3,ink,-.51)
      p.panel(alloy,8.85,[17,4,33,4,38,1,32,-7,21,-7,14,-4])
      p.stripes(20,33,-.28,9,4,4.9,ink,.38)
      p.block(ink,7,5.5,21,1.91,5.5)
      p.rod(ink,42,-.5,12,3.55)
      p.rod(hot,44,-.5,1.55,4.1)
      p.block(ink,25,-9,6,5,5.3,-.23)
      break
    case 'iris':
      p.panel(0x4b6050,7.8,[-31,4,-17,5,25,4,36,1,32,-5,13,-6,5,-4,-8,-4,-13,-8,-25,-8,-29,-13,-31,-13])
      p.handle(ink)
      p.block(ink,-30,-4,2.3,18,8.1)
      p.mark(lime,-17,-1,16,1.6,8)
      p.panel(ink,8.45,[-7,3,8,4,13,2,35,2,33,-4,24,-7,12,-6,-4,-2])
      p.mark(ivory,20,-2,20,2.25,8.62)
      p.stripes(14,28,-2,8.8,5,2.2,0x4b6050,.46)
      p.block(lime,2,.16,8,1.62,8.82)
      // Open central arch sits below the clear first-person overlay.
      p.block(ink,8,6.3,33,1.55,4.2)
      for(const x of [-7,23])p.block(ink,x,4.55,2.4,4.1,4.2)
      p.rod(alloy,44,0,18,3.05)
      p.rod(lime,47,0,1.72,3.4)
      p.block(ink,51,0,4,4.12,4.2)
      break
  }
}

import type {Player} from './types.js'

// A half turn maps one side of Breakwater's courtyard to the other.
// The public practice map has walk-in gates. In a duel the painted edges
// are the playable limits on both the predicting client and the server.
const cx=166,halfWidth=23,halfDepth=20
export function duelPad(team:number,deaths:number){
  const side=team===0?-1:1
  return {x:cx+side*18,z:side*[0,9,-9][deaths%3]}
}

export function confineDuel(p:Player){
  const bound=halfDepth-.6
  if(Math.abs(p.z)>bound){
    p.z=Math.sign(p.z)*bound
    p.vz=0
  }
  if(Math.abs(p.x-cx)>halfWidth-.6){
    p.x=cx+Math.sign(p.x-cx)*(halfWidth-.6)
    p.vx=0
  }
}

export function buildDuelHall(box:(kind:string,x:number,z:number,w:number,d:number,h:number,elev?:number)=>void){
  for(const side of [-1,1]){
    box('fence',cx+side*halfWidth,0,.45,2*halfDepth,4.6)
    for(const flank of [-1,1]){
      box('fence',cx+flank*12.5,side*halfDepth,21,.45,4.6)
      box('crate',cx+side*13,flank*9,2,2,1.25)
    }
    box('cargo',cx+side*12,0,2.6,7,2.7)
    box('cargo',cx+side*6,side*11,6,2.65,2.7)
    box('crate',cx+side*4,-side*5,1.7,1.7,1.26)
    box('fence',cx+side*2,side*halfDepth,.42,.75,5.2)
  }
  box('cargo',cx,0,3,4,2.7)
}

import type {Gun} from './items.js'

// Game catalog labels, not a source of physical specifications. All scores,
// clocks and resource budgets are local to Riftfall. PC 22.2 added the three
// modes for iris; 32.1 added its capacity slot and expanded the onyx drop pool.
// https://pubg.com/en/news/4555 / https://pubg.com/en/news/7810
export const supplyGear={
  aurora:{name:'AWM',category:'Sniper',ammo:'starCharge',mag:5,extended:7,modes:['single'],slot:1,supplyOnly:true,
    damage:104,interval:1.86,reload:4.1,partial:3.2,speed:840,recoil:.029,spread:.061},
  onyx:{name:'Lynx AMR',category:'Sniper',ammo:'',mag:10,modes:['single'],slot:1,supplyOnly:true,selfCycle:true,
    damage:112,interval:.56,reload:0,partial:0,speed:810,recoil:.046,spread:.075},
  ember:{name:'Groza',category:'Assault',ammo:'core',mag:30,extended:40,modes:['auto','single'],slot:1,supplyOnly:true,
    damage:46,interval:.08,reload:3.2,partial:2.5,speed:740,recoil:.014,spread:.033},
  iris:{name:'FAMAS',category:'Assault',ammo:'cell',mag:30,extended:40,modes:['auto','burst','single'],slot:1,supplyOnly:true,
    damage:39,interval:1/15,reload:3,partial:2.4,speed:780,recoil:.011,spread:.029}
} satisfies Record<string,Gun>

export const supplyIds=Object.keys(supplyGear) as (keyof typeof supplyGear)[]

// A private, repeatable shuffle. No calls into the world's RNG stream, no
// dependence on whether earlier packages have already been looted.
export function supplyOrder(seed:number){
  const deck=supplyIds.slice()
  // Mix adjacent seed numbers before taking the high bits of each roll.
  let n=Math.imul(seed^0x52af408b,0x9e3779b1)
  n^=n>>>16
  for(let i=deck.length-1;i>0;i--){
    n=(Math.imul(1664525,n)+1013904223)>>>0
    const j=Math.floor(n/4294967296*(i+1))
    const prev=deck[i]
    deck[i]=deck[j]
    deck[j]=prev
  }
  return deck
}

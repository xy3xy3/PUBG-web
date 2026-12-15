import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Platform=Bounds&Readonly<{level:number}>
type Kind=CampHallBox['kind']
type Opening=readonly [mid:number,width:number,sill?:number,head?:number]
export type AirfieldSurvey=CampHall&Readonly<{
  centre:Point;bounds:Bounds;apron:Platform;strip:Bounds;
  hangar:Platform&Readonly<{head:number}>;
  service:Platform&Readonly<{roof:number}>;
  paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

// Use the original western bench next to the naturally level saddle.
// The wide shed and low service room are original walking geometry, not
// a survey of the PC base's plans. No runway, road or terrain is added.
const marker=exteriorAnchors('br').find(a=>a.name==='Sosnovka Military Base')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
export const exteriorAirfieldArea:Bounds={...at(-123,36),w:90,d:162}

function buildSite():AirfieldSurvey{
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  const base=7.40,apron=6.53,service=6.58,serviceRoof=9.86,cap=13.70
  const box=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
  const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('br',p.x,p.z)}
  function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const group=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
    group.push({kind,...box(l,r,n,s),y:(lo+hi)*.5,h:hi-lo})
  }
  function run(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
    stairs.push({...box(l,r,n,s),low:lo,high:hi,up})
  }
  function face(axis:'x'|'z',at:number,l:number,r:number,y:number,top:number,
      openings:readonly Opening[]=[],kind:Kind='wall',thick=.24){
    const span=(a:number,b:number,lo:number,hi:number,k:Kind)=>{
      if(axis==='x')solid(k,a,b,at-thick/2,at+thick/2,lo,hi)
      else solid(k,at-thick/2,at+thick/2,a,b,lo,hi)
    }
    let last=l
    for(const [mid,w,sill=0,head=sill?2.51:2.64] of openings){
      const a=mid-w/2,b=mid+w/2
      span(last,a,y,top,kind);span(a,b,y,y+sill,'sill');span(a,b,y+head,top,'lintel')
      last=b
    }
    span(last,r,y,top,kind)
  }

  solid('foundation',-153,-120,52,69,6.10,base)
  solid('foundation',-120,-96,49,72,6.10,apron)
  solid('foundation',-117,-102,72,74,6.12,apron)
  solid('foundation',-117,-102,74,83,6.10,service)
  run(-120,-112.9,56.2,64.8,apron,base,'-x')
  run(-157.5,-153,57.93,61.67,Math.min(base-.07,ground(-157.5,59.8)+.025),base,'x')
  run(-138.45,-133.55,69,75.1,ground(-136,75.1)+.025,base,'-z')

  // Wide loading face with side pedestrian exits, high horizontal
  // openings and little material storage. All arches are split panels.
  face('z',-120.13,52.26,68.74,base,cap,[[54.05,2.17,3.23,4.65],[60.5,8.56,0,4.98],[66.99,2.19,3.23,4.65]])
  face('z',-152.87,52.26,68.74,base,cap,[[54.68,2.4,3.18,4.66],[59.8,2.95,0,2.96],[66.07,3.38,3.18,4.66]])
  face('x',52.13,-153,-120,base,cap,[[-147.77,5.62,3.38,4.90],[-137.04,5.9,3.38,4.90],[-126.6,5.7,3.38,4.90]])
  face('x',68.87,-153,-120,base,cap,[[-146.9,5.8,3.38,4.90],[-136,3.9,0,3.08],[-125.69,5.34,3.38,4.90]])
  for(const [l,r,n,s,lo,hi] of [[-153.37,-119.64,51.66,69.34,cap-.28,cap],
    [-152.63,-120.37,54.15,66.85,cap,cap+.24],[-152.12,-120.88,57.25,63.75,cap+.24,cap+.52]] as const)
    solid('roof',l,r,n,s,lo,hi)
  for(const x of [-148.23,-142.35,-135.62,-128.9,-123.89]){
    for(const z of [52.61,68.39])if(z<60||Math.abs(x+136)>2.17)
      solid('column',x-.15,x+.15,z-.17,z+.17,base,cap-.28)
    solid('lintel',x-.14,x+.14,52.36,68.64,cap-.79,cap-.28)
  }
  for(const [l,r,n,s,height] of [[-151.97,-148.56,52.94,54.63,1.09],
    [-127.42,-123.17,53.24,54.93,.86],[-150.80,-147.36,67.03,68.27,1.50],
    [-125.22,-121.28,66.88,68.11,1.19]]){
    solid('partition',l,r,n,s,base,base+height)
  }

  // A separate low service room, front and rear doors, a work bench, and
  // an external stair to a standable flat roof with a protected landing.
  const header=serviceRoof-.22
  face('x',74.12,-117,-102,service,header,[[-114.67,2.26,1.02,2.51],[-109.48,2.78,0,2.55],[-104.7,2.58,1.02,2.51]])
  face('x',82.88,-117,-102,service,header,[[-114.46,2.44,1.02,2.51],[-109.48,2.78,0,2.55],[-104.45,2.48,1.02,2.51]])
  face('z',-116.88,74.24,82.76,service,header,[[77.21,2.33,1.05,2.49],[80.38,1.82,1.05,2.49]])
  face('z',-102.12,74.24,82.76,service,header,[[76.71,2.55,1.05,2.48],[80.55,2.14,0,2.47]])
  face('z',-111.92,74.24,82.76,service,header,[[77.98,2.22]],'partition',.19)
  solid('sill',-116.36,-114.18,75.13,78.16,service,service+.78)
  solid('sill',-107.92,-105.19,76.23,77.82,service,service+.71)
  solid('roof',-117.23,-101.77,73.78,83.78,header,serviceRoof)
  solid('floor',-122.17,-117.23,80.95,83.78,header+.012,serviceRoof)
  run(-121.80,-118.80,74.20,81.2,ground(-120.30,74.20)+.024,serviceRoof,'z')
  solid('column',-117.67,-117.39,83.23,83.53,ground(-117.52,83.37)-.07,header+.012)
  solid('column',-121.84,-121.48,83.21,83.58,ground(-121.66,83.39)-.07,header+.012)
  for(const [axis,p,l,r] of [
    ['x',73.89,-117.12,-101.88],['x',83.67,-122.09,-101.88],['z',-101.88,73.89,83.66],
    ['z',-117.11,73.91,80.87],['z',-122.09,81.03,83.68],['x',81.03,-122.08,-121.81],
    ['x',81.03,-118.79,-117.15],
  ] as const)face(axis,p,l,r,serviceRoof,serviceRoof+1.00,[],'rail',.14)
  const paving=[box(-121,-95,49,73),box(-117.5,-101.5,73,85),box(-100,-94.4,67,92)]
  const clearings=[box(-157.5,-119,51.66,75.1),box(-122.17,-101.77,73.78,83.78),...paving]
  const waypoints=[
    [-97.5,88],[-97.5,68],[-109,60.5],[-137,60.5],[-136,66],[-136,76],
    [-123.5,73],[-120.3,73.2],[-120.3,82.13],[-113.7,82.13],[-109.7,77.6],
  ].map(([i,j])=>at(i,j))
  return {centre,bounds:box(-158,-95.5,48.8,85.1),apron:{...box(-120,-96,49,72),level:apron},
    strip:box(-90,-66,-66,104),hangar:{...box(-153,-120,52,69),level:base,head:cap-base-.28},
    service:{...box(-117,-102,74,83),level:service,roof:serviceRoof},paving,clearings,
    walls,floors,stairs,entry:at(-97.5,88),waypoints}
}

let site:AirfieldSurvey|undefined
export function exteriorAirfield():AirfieldSurvey{return site??=buildSite()}
export function exteriorAirfieldArrival(){return {...exteriorAirfield().entry,yaw:0}}

import {bootcampAt,exteriorBootcampCoreParts,exteriorBootcampLayout,exteriorCampOutworks} from '@rift/game'
import {bootcampArtSite,type BootcampArtPart,type BootcampGroundPatch} from './exteriorBootcampArt.js'

const footprint=(b:{x:number;z:number;w:number;d:number},pad=0)=>{
  const a=b.x-b.w*.5-pad,c=b.x+b.w*.5+pad,n=b.z-b.d*.5-pad,s=b.z+b.d*.5+pad
  const e=Math.min(b.w,b.d)*.15
  return [{x:a,z:n+e},{x:a+e,z:n},{x:c-e*.56,z:n},{x:c,z:n+e*1.21},
    {x:c,z:s-e*.74},{x:c-e*1.08,z:s},{x:a+e*1.27,z:s},{x:a,z:s-e*.75}]
}

export function bootcampSites(){
  const layout=exteriorBootcampLayout(),all=exteriorCampOutworks()
  const principal=exteriorBootcampCoreParts()
  const coreOut=all.filter(x=>x.district!=='perimeter'),outer=all.filter(x=>x.district==='perimeter')
  const side=(b:(typeof all)[number]):BootcampArtPart=>({
    model:b,key:b.id,roof:b.roof,pitch:b.pitch,accents:b.roofAccents,
    kind:b.prefab==='short-flat'?'gray-short':b.prefab==='long-flat'?'gray-long':b.prefab==='setback'?'gray-setback':b.district==='east-halls'?'east-warehouse':b.district==='north-pad'?'north-warehouse':
      b.district==='inner'?'service':b.finish==='timber'?'village-timber':'village',
  })
  const parts:BootcampArtPart[]=[
    ...principal.map(model=>({model,key:model.id,roof:model.roof,
      kind:model.role==='low-annex'?'main-annex' as const:'main' as const,roofForm:model.roofForm,
      opening:model.role==='low-annex'?model.roofForm.openings[0]?.area:undefined})),
    ...coreOut.map(side),
  ]
  const grass=layout.clearings.filter(b=>!layout.paving.includes(b))
  const patch=(ink:number,edge:number,points:readonly (readonly [number,number])[]):BootcampGroundPatch=>
    ({outline:points.map(([x,z])=>bootcampAt(x,z)),ink,edge})
  const coreGround:BootcampGroundPatch[]=[
    {outline:footprint(layout.paving[4]),ink:112,edge:3.1},
    {outline:layout.mainPad,ink:217,edge:4.1},
    {outline:layout.northPad,ink:209,edge:3.35},
    // Ordinary resurfacing and foot paths. These low-contrast markings
    // have uneven ends and never add a second mesh above native terrain.
    patch(236,2.2,[[-77,20],[-52,18],[-52,29],[-65,31],[-77,29]]),
    patch(247,2.37,[[-61,77],[-49,75],[-46,92],[-53,104],[-61,104],[-66,90]]),
    patch(244,1.97,[[38,-7],[58,-9],[64,-2],[54,5],[36,4]]),
    patch(252,2.3,[[-14,103],[8,102],[30,106],[30,112],[16,114],[-16,114]]),
    patch(235,1.86,[[27,53],[73,48],[91,53],[90,60],[71,62],[34,62],[27,61]]),
    patch(242,2.1,[[-31,112],[-24,123],[-31,132],[-53,127],[-56,118]]),
    patch(251,2.02,[[51,76],[68,74],[80,79],[82,91],[69,92],[52,86]]),
    patch(232,2.16,[[-53,-116],[-31,-115],[-15,-105],[-21,-100],[-41,-104]]),
  ]
  const core=bootcampArtSite({parts,patches:coreGround,cutouts:[
    {outline:layout.greenNotch,ink:0,edge:3.1},{outline:layout.courtyard,ink:196,edge:1.62},
    patch(47,1.75,[[-95,71],[-86,74],[-84,81],[-89,86],[-96,87]]),
    patch(25,1.94,[[-94,110],[-84,111],[-86,122],[-89,130],[-95,126]]),
    patch(36,1.59,[[94,1],[104,-1],[104,18],[97,20],[95,15]]),
    patch(22,1.67,[[16,151],[24,153],[34,155],[31,168],[15,165]]),
    patch(50,1.7,[[-35,-29],[-21,-26],[-23,-20],[-32,-19],[-39,-22]]),
    // Sun-faded earthen strips wind around the original concrete apron,
    // and retain dry gaps from the registered walk, warehouses and roads.
    patch(107,3.42,[[-75,42],[-64,37],[-53,40],[-49,44],[-55,48],[-62,46],[-75,53],[-82,51]]),
    patch(116,2.92,[[-53,66],[-48,63],[-43,65],[-46,73],[-50,80],[-49,85],[-57,85],[-60,79]]),
    patch(104,2.83,[[28,31],[40,26],[48,26],[49,30],[40,32],[37,37],[32,38]]),
    patch(107,2.71,[[28,74],[39,72],[42,78],[48,84],[44,88],[34,85],[29,80]]),
    patch(119,2.81,[[-42,96],[-31,91],[-21,95],[-10,96],[-10,100],[-21,102],[-38,101]]),
  ],clearings:[...layout.paving,...principal.map(b=>b.bounds),...coreOut.map(b=>b.bounds)]})
  const perimeter=bootcampArtSite({parts:outer.map(side),
    patches:outer.map((b,i)=>({outline:footprint(b.roof,i%3===1?2:2.65),ink:i%3===0?117:93,edge:2.4})),
    clearings:[...grass,...outer.map(b=>b.bounds)]})
  return {core,perimeter}
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorHeight,exteriorTile} from '../src/exteriorElevation.js'
import {exteriorBridges} from '../src/exteriorRoads.js'

for(const map of ['br','sanhok'] as const){
  test(map+': dry bridge fills taper into the water without a wall through the survey camera',()=>{
    // Reconstruct the nearest terrain LOD's NE–SW split independently of
    // the camera guard. A high triangle here can hide the channel on foot.
    const cell=exteriorTile(map,0,0,0).delta
    const ground=(x:number,z:number)=>exteriorHeight(map,x,z)
    function mesh(x:number,z:number){
      const a=Math.floor(x/cell)*cell,b=Math.floor(z/cell)*cell
      const u=(x-a)/cell,v=(z-b)/cell
      const ne=ground(a+cell,b),sw=ground(a,b+cell)
      return u+v<=1?ground(a,b)*(1-u-v)+ne*u+sw*v
        :ground(a+cell,b+cell)*(u+v-1)+ne*(1-v)+sw*(1-u)
    }
    for(const b of exteriorBridges(map))for(const end of [-1,1]){
      let ledge=0,excess=0
      for(let d=-40;d<=0;d+=.5){
        const along=end*(b.length/2+d)
        let prev:number|undefined
        for(let side=-16;side<=16;side++){
          const x=b.x+along*b.dx-side*b.dz,z=b.z+along*b.dz+side*b.dx
          const y=ground(x,z)
          if(prev!==undefined)ledge=Math.max(ledge,Math.abs(y-prev))
          prev=y
          if(Math.abs(side)>b.width/2)excess=Math.max(excess,mesh(x,z)-Math.max(y,-1))
        }
      }
      assert.ok(ledge<1,b.id+' lateral step per metre: '+ledge)
      assert.ok(excess<1,b.id+' rendered bank above foot surface: '+excess)
    }
  })
}

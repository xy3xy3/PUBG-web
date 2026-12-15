import type {Box,World} from './types.js'

// A sparse index: adding empty terrain adds no cells. The stride is in
// 10 m cells, not metres; keep north and south distinct on long crossings.
export const cell=(v:number)=>Math.floor(v/10)
export const cellKey=(i:number,j:number)=>i*65536+j
type Bins=Map<number,Box[]>
const grids=new WeakMap<World,{solids:Bins;doors:Bins}>()
export const DOOR_REACH=2.4

function insert(bins:Bins,b:Box,rx:number,rz:number){
  const right=cell(b.x+rx),front=cell(b.z+rz)
  for(let i=cell(b.x-rx);i<=right;i++)for(let j=cell(b.z-rz);j<=front;j++){
    const key=cellKey(i,j),row=bins.get(key)
    if(row)row.push(b)
    else bins.set(key,[b])
  }
}

// Only immutable geometry is shared. Which doors are open or gone is a
// property of the room; callers must still check that room's current state.
export function worldGrid(map:World){
  let grid=grids.get(map)
  if(!grid){
    grid={solids:new Map(),doors:new Map()}
    for(const b of map.boxes){
      insert(grid.solids,b,b.w/2,b.d/2)
      // Expand around the centre once. A single cell then returns all
      // candidates in original map order, even across negative seams.
      if(b.kind==='door')insert(grid.doors,b,DOOR_REACH,DOOR_REACH)
    }
    grids.set(map,grid)
  }
  return grid
}

export function doorCandidates(map:World,x:number,z:number){
  return worldGrid(map).doors.get(cellKey(cell(x),cell(z)))
}

// A terrain edit cannot intersect even an open door. Test only the cells
// touched by the footprint, without allocating an array of overlapping walls.
export function overlapsStatic(map:World,x:number,z:number,r:number){
  const bins=worldGrid(map).solids
  const right=cell(x+r),back=cell(z-r),front=cell(z+r)
  for(let i=cell(x-r);i<=right;i++)for(let j=back;j<=front;j++){
    const row=bins.get(cellKey(i,j))
    if(row)for(const b of row)
      if(Math.abs(b.x-x)<r+b.w/2&&Math.abs(b.z-z)<r+b.d/2)return true
  }
  return false
}

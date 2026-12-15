/** The town is authored in one common orthogonal frame. Local x is across
 * the river toward the northeast; local z follows the river southeast. */
const slope=Math.hypot(48.35,57.13)
const vx=48.35/slope,vz=57.13/slope
export const paiNanFrame={x:-157.9677450980393,z:637.9428431372547,
  ux:vz,uz:-vx,vx,vz,yaw:Math.atan2(vx,vz)} as const

export function paiNanToWorld(u:number,v:number){
  const {x,z,ux,uz,vx,vz}=paiNanFrame
  return {x:x+ux*u+vx*v,z:z+uz*u+vz*v}
}

export function paiNanToLocal(worldX:number,worldZ:number){
  const {x,z,ux,uz,vx,vz}=paiNanFrame
  const i=worldX-x,j=worldZ-z
  return {x:i*ux+j*uz,z:i*vx+j*vz}
}

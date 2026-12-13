import type {Point} from '@rift/game'

// Input coordinates are fractions of the visible canvas, independent of pixel density.
export class MapCamera {
  factor=1
  center={x:0,z:0}
  constructor(readonly radius:number){}
  get halfSpan(){return this.radius/this.factor}
  position(u:number,v:number):Point{
    return {x:this.center.x+(2*u-1)*this.halfSpan,z:this.center.z+(2*v-1)*this.halfSpan}
  }
  move(point:Point){
    const edge=this.radius-this.halfSpan
    const clamp=(n:number)=>Math.max(-edge,Math.min(edge,n))
    this.center={x:clamp(point.x),z:clamp(point.z)}
  }
  pan(du:number,dv:number){
    this.move(this.position(.5-du,.5-dv))
  }
  zoom(multiplier:number,u=.5,v=.5){
    const anchor=this.position(u,v)
    this.factor=Math.max(1,Math.min(6,this.factor*multiplier))
    const after=this.position(u,v)
    this.move({x:this.center.x+anchor.x-after.x,z:this.center.z+anchor.z-after.z})
  }
}

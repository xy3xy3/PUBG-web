import * as T from 'three'

// Individual houses supply the same ridge extents and rise used by the
// walker. The hip planes and their UVs do not depend on the local paint.
export function hippedRoof(b:{w:number,d:number},{h,a,c}:{h:number,a:number,c:number},ridgeAlongX=b.w>=b.d){
  const w=b.w/2,d=b.d/2
  const n=[-w,0,-d],e=[w,0,-d],s=[w,0,d],l=[-w,0,d]
  const p=[-a,h,-c],q=[a,h,c]
  const faces=ridgeAlongX?[n,p,q,n,q,e,e,q,s,s,q,p,s,p,l,l,p,n]:
    [n,p,e,e,p,q,e,q,s,s,q,l,l,q,p,l,p,n]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(faces.flat(),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(faces.flatMap(v=>[0,h-v[1]]),2))
  g.computeVertexNormals()
  return g
}

import * as T from 'three'
import {exteriorGeorgopolNorth,type CampHallBox,type NorthResidence} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,quad} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

const paints={
  'red-brick':     {wall:0xb3644e,roof:0x414345,trim:0xe1d3b8,shutter:0x3f554b},
  'white-plaster': {wall:0xd7cbb7,roof:0x958f80,trim:0x435b59,shutter:0x455654},
  'grey-plaster':  {wall:0xadb5ad,roof:0x7d4d40,trim:0x404643,shutter:0x694a38},
  'ochre-plaster': {wall:0xce9c64,roof:0x434e55,trim:0xf2ddb2,shutter:0x4e6163},
}

// Pale concrete instead of the neighbouring cottage's terracotta hip.
const lantern={...paints['grey-plaster'],wall:0xbcbebc,roof:0x787977,trim:0x526766}
const palette=(h:NorthResidence)=>h.id==='lantern-flats'?lantern:paints[h.finish]

// The depth chart accepts boxes. Stack narrowing bands just for the
// pitched shadows, not as visible or collidable roof geometry.
function ridgeShade(house:NorthResidence):Box[]{
  if(!house.pitch)return []
  const {h,a,c}=house.pitch,b=house.roof,tiers=10
  return Array.from({length:tiers},(_,i)=>{
    const t=(i+.5)/tiers
    return {x:b.x,z:b.z,y:b.y+b.h/2+h*t,h:h/tiers,w:b.w*(1-t)+2*a*t,d:b.d*(1-t)+2*c*t}
  })
}

export function northBankSite(north=exteriorGeorgopolNorth()){
  const parts=north.houses.map(h=>({model:{...h,walls:h.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const site=surveySite(parts,north.paving,north.clearings,true,north.houses.flatMap(ridgeShade),0,undefined,512)
  // Keep the street's plaster and tile coordinates fixed as the chart
  // grows northward. The shadow projection uses its own enlarged bounds.
  const front=north.houses.filter(h=>h.id!=='lantern-flats')
  const near=Math.min(...front.map(h=>h.bounds.z-h.bounds.d/2))
  const far=Math.max(...front.map(h=>h.bounds.z+h.bounds.d/2))
  site.uniforms.courtyard.value.y=(near+far)/2
  return {...site,street:north.street}
}

function residenceMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float grooves(vec2 p,float width){
        vec2 delta=abs(fract(p+.5)-.5);
        float px=length(fwidth(p));
        return (1.-smoothstep(.0,width+.35*px,min(delta.x,delta.y)))*(1.-smoothstep(.19,.86,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 xy=world.xz-courtyard.xy;
        float t=world.y-level;
        vec2 vertical=vec2(abs(n.x)>.5?xy.y:xy.x,t);
        vec2 p=abs(n.y)>.66?xy:vertical;
        float grain=texture2D(grit,p*.185).g;
        float stain=texture2D(stone,p*.22).r;
        vec3 paint=tint*clamp(.51+1.64*grain+2.83*stain,.64,1.19);
        if(finish<.5){
          paint*=1.-.28*grooves(p*vec2(.9,1.6),.017);
        }else if(finish<2.5){
          if(finish>1.5){
            vec2 tile=vertical*vec2(3.,7.2);
            tile.x+=.5*mod(floor(tile.y),2.);
            paint=mix(paint,vec3(.484,.395,.305),.65*grooves(tile,.078));
          }
          if(t<.46)paint=mix(paint,vec3(.055,.081,.076),.63);
          if(t<.12||abs(t-.45)<.029)paint*=.55;
          paint*=.74+.26*smoothstep(.0,.85,t);
        }else if(finish<3.5){
          // Lapped tiles turn with each hip and run parallel to the eaves.
          vec2 tiles=vec2(abs(n.x)>abs(n.z)?xy.y:xy.x,t)*vec2(3.25,9.);
          paint*=1.-.42*grooves(tiles,.065);
          paint*=1.-.14*fract(tiles.y)*(1.-smoothstep(.12,.47,fwidth(tiles.y)));
        }else if(finish<4.5){
          if(n.y>.68){
            vec2 board=xy*vec2(.54,4.75);
            board.x+=floor(board.y)*.39;
            paint*=1.-.49*grooves(board,.035);
          }else if(n.y<-.68)paint=vec3(.42,.37,.31);
          else paint=vec3(.27,.236,.189)*(.54+2.95*grain);
        }else if(finish>5.5){
          float row=t*10.;
          paint*=1.-.37*smoothstep(.46,.97,fract(row))*(1.-smoothstep(.28,.89,fwidth(row)));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.231,.264,.282),vec3(.65,.652,.624),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.55*shade)+sun*vec3(1.185,1.062,.899)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function northBankGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[],datum:number[]=[]
  const homes=exteriorGeorgopolNorth().houses,metal=0x465250
  let count=0,level=0
  function mark(finish:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(finish);datum.push(level)}
  }
  function box(b:Box,color:number,finish=5){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(finish,36)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const house=homes[i],paint=palette(house)
    const solids=[...model.walls,...model.floors]
    // Only omit a wall face if another box touches its plane and covers
    // the entire face. Partial contacts at reveals and slab edges stay.
    function panel(b:Box,color:number,finish:number){
      const {x,y,z,w,h,d}=b,eps=1e-7
      let west=false,east=false,top=false,bottom=false,north=false,south=false
      for(const a of solids){
        if(a===b)continue
        const dx=2*Math.abs(x-a.x),dy=2*Math.abs(y-a.y),dz=2*Math.abs(z-a.z)
        const fullX=dx+w<=a.w+eps,fullY=dy+h<=a.h+eps,fullZ=dz+d<=a.d+eps
        if(fullX&&fullY&&Math.abs(dz-d-a.d)<eps){if(a.z>z)south=true;else north=true}
        if(fullY&&fullZ&&Math.abs(dx-w-a.w)<eps){if(a.x>x)east=true;else west=true}
        if(fullX&&fullZ&&Math.abs(dy-h-a.h)<eps){if(a.y>y)top=true;else bottom=true}
      }
      const q=Math.PI/2,start=batch.vertexCount
      if(!south)batch.part(quad,color,x,y,z+d/2,w,h)
      if(!north)batch.part(quad,color,x,y,z-d/2,w,h,1,0,Math.PI)
      if(!east)batch.part(quad,color,x+w/2,y,z,d,h,1,0,q)
      if(!west)batch.part(quad,color,x-w/2,y,z,d,h,1,0,-q)
      if(!top)batch.part(quad,color,x,y+h/2,z,w,d,1,-q)
      if(!bottom)batch.part(quad,color,x,y-h/2,z,w,d,1,q)
      mark(finish,(batch.vertexCount-start)/4*6)
    }
    level=house.base
    for(const b of model.floors){
      if(b.kind==='roof'){
        box(b,house.pitch?0x695947:paint.roof,0)
        if(b===house.roof&&house.pitch){
          const g=hippedRoof(b,house.pitch)
          batch.part(g,paint.roof,b.x,b.y+b.h/2,b.z)
          mark(3,g.attributes.position.count)
          g.dispose()
        }
      }else if((b.w>7&&b.d>7)||(b.kind==='floor'&&b.z<house.roof.z+house.roof.d/2))
        box(b,0xa58664,4)
      else box(b,0xa69a84,0)
    }
    for(const b of steps)box(b,0x9f9179,0)
    for(const b of model.walls){
      if(b.kind==='rail')box(b,metal)
      else if(b.kind==='column')box(b,paint.trim)
      else if(b.kind==='sill'&&Math.min(b.w,b.d)>.5)box(b,0x74533f,4)
      else if(Math.min(b.d,b.w)<.20)panel(b,0xc6b8a4,1)
      else panel(b,paint.wall,house.finish==='red-brick'?2:1)
    }
  }
  const shell=count
  for(const [i,{model}] of site.sections.entries()){
    const {base,upper,roof,pitch}=homes[i],paint=palette(homes[i])
    level=base
    // A narrow fascia sits against the existing eave, not atop the roof.
    box({...roof,d:roof.d+.08,w:roof.w+.08,y:roof.y+.031,h:.102},paint.trim)
    // Recessed edges, a return pipe on each facade and a short plinth at
    // porch posts stay clear of all apertures and the full width of steps.
    const body=model.floors.find(b=>b.kind==='foundation'&&b.w>7&&b.d>7)!
    const drop=roof.y-roof.h/2-base
    for(const sign of [-1,1]){
      const pipe={x:body.x+sign*(body.w/2-.23),z:body.z+sign*(body.d/2+.045),w:.09,d:.09}
      box({...pipe,y:base+drop*.5,h:drop},metal)
      for(const y of [.68,drop-.61])box({...pipe,y:base+y,w:.14,d:.13,h:.07},paint.trim)
    }
    for(const b of model.walls){
      if(b.kind==='column'){
        box({...b,y:b.y+b.h/2-.087,w:b.w+.069,h:.17,d:b.d+.069},paint.trim)
        box({...b,y:base+.09,w:b.w+.045,h:.18,d:b.d+.045},0x796f60,0)
      }
      if(b.kind!=='lintel'||Math.min(b.w,b.d)<.20)continue
      const across=b.w>b.d,span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d)
      const high=b.y-b.h/2,foot=upper&&high>upper?upper:base
      const sill=model.walls.find(q=>q.kind==='sill'&&q.x===b.x&&q.z===b.z&&Math.abs(q.y-q.h/2-foot)<.01)
      const low=foot+(sill?.h??0),height=high-low
      const side=Math.sign(across?b.z-roof.z:b.x-roof.x)
      function trim(u:number,v:number,w:number,d:number,y:number,h:number,color:number,mode=5){
        box({x:b.x+(across?u:v),z:b.z+(across?v:u),w:across?w:d,d:across?d:w,y,h},color,mode)
      }
      trim(0,0,span+.19,depth+.108,high+.05,.10,paint.trim)
      if(sill)trim(0,.045*side,span+.22,depth+.161,low-.061,.122,paint.trim)
      for(const dir of [-1,1]){
        trim(dir*(span/2+.041),0,.082,depth+.084,(high+low)/2,height,paint.trim)
        if(sill&&pitch)trim(dir*(span/2+.293),side*(depth/2+.038),.37,.076,(high+low)/2,height,paint.shutter,6)
      }
    }
  }
  const mesh=batch.mesh(residenceMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}

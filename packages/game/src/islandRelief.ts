// Original landforms, in the same local metres as the authored settlements.
// A spine is a tilted, tapered ridge, not a cone centred on a grid point.
// The shared simulation and renderer both sample the same continuous surface.
type Spur=readonly [x:number,z:number,halfWidth:number,halfDepth:number,skew:number,rise:number]
const uplands:Spur[]=[
  // Northern divide and a lower saddle between the two western summits.
  [-230,-249,79,75,-.09,31],[-170,-281,91,43,-.15,9],
  [-87,-252,79,78,-.34,25],[-47,-196,66,39,.06,5],
  [53,-311,113,49,.32,11],[138,-253,91,68,.62,12],
  [237,-215,74,73,-.28,14],[294,-160,70,95,.3,5],
  // Low farmland broken up by a wooded spur and the eastern escarpment.
  [-343,-36,54,119,.59,7],[-147,-12,65,88,.18,6],
  [235,-68,68,55,-.43,29],[302,-82,68,47,.3,6],
  [-307,107,58,72,.44,7],[-168,57,74,36,-.31,5],
  [-85,133,80,40,.69,11],[61,99,37,75,-.18,8],
  [273,79,52,100,-.24,11],[171,148,43,71,.12,6],
  // Windward headland and a shallow apron inland of the southern airfield.
  [222,282,66,54,.3,7],[116,273,74,60,-.12,9],[-57,251,68,44,.77,6]
]
const monsoon:Spur[]=[
  // A narrow high spine behind the north-west harbour and its parallel folds.
  [-209,-275,87,64,-.43,33],[-235,-227,48,60,-.06,13],
  [-155,-271,55,72,-.12,10],[-228,-92,67,64,-.46,6],
  [-31,-212,54,136,.21,9],[68,-195,88,55,.41,18],
  [121,-207,71,54,-.27,9],[145,-310,101,47,.26,8],
  [221,-78,55,84,-.5,24],[185,-46,52,54,.19,8],
  [260,-98,48,82,-.24,5],[-279,40,45,95,.4,8],
  [-173,175,44,62,-.2,9],[-107,179,46,105,.3,17],
  [-39,151,28,59,.24,4],[67,46,61,43,.37,5],
  [198,34,90,73,.26,11],[85,226,94,46,.79,12],[134,316,55,63,-.44,7]
]
const {abs,floor,imul,max,min}=Math
const ease=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
function hash(i:number,j:number) {
  let v=imul(i,0x374761b1)+imul(j,0x668265263)
  v=imul(v^(v>>>13),0x5bd1e995)
  return (v^(v>>>15))/2147483648
}
function grain(x:number,z:number) {
  const i=floor(x),j=floor(z),u=ease(x-i),v=ease(z-j)
  return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
}
function shape(x:number,z:number,tropical:boolean) {
  // Bend contours at two wavelengths so ridgelines branch into irregular
  // drainage folds instead of a repeating checkerboard of peaks.
  const a=grain(x*.014+z*.009,z*.012-x*.009)
  const b=grain(x*.019-z*.012+37,z*.02+x*.01)
  const u=x+9*a+3*b,v=z+8*b-2*a
  let rise=0
  for(const [cx,cz,w,d,tilt,gain] of tropical?monsoon:uplands){
    const rz=v-cz
    if(abs(rz)>=d)continue
    const rx=u-cx-rz*tilt
    if(abs(rx)>=w)continue
    const q=1-(rx/w)**2-(rz/d)**2
    if(q>0)rise+=gain*q*q
  }
  const c=grain(.033*u+.016*v,.026*v-.02*u)
  const cuts=grain(.067*x-.025*z,.045*z+.039*x)
  const detail=(tropical?1.26:1)*(2.35*a+1.55*b+1.05*c+.42*cuts)
  // Channels follow the dip on the uplands, but die out in low fields.
  const scour=ease(rise/14)*(1.2-abs(c)*2.5+cuts*.55)
  const level=tropical?8:9+7*ease((-z-40)/130)-2.6*ease((z-140)/95)
  return max(3,level+rise+detail-scour)
}

// Cache only the natural surface (4 m cells, ~210 KiB per visited island).
// Roads, foundations, river cuts and all gameplay edits are applied analytically
// afterwards, so narrow lanes and entrances never move onto grid boundaries.
const stride=229
function landscape(tropical:boolean){
  let samples:Float32Array|undefined
  return (x:number,z:number)=>{
    if(!samples){
      samples=new Float32Array(stride**2)
      for(let j=0;j<stride;j++)for(let i=0;i<stride;i++)samples[j*stride+i]=shape(i*4-456,j*4-456,tropical)
    }
    const u=min(227,max(0,x*.25+114)),v=min(227,max(0,z*.25+114))
    const i=floor(u),j=floor(v),key=j*stride+i,du=u-i,dv=v-j
    return (1-dv)*((1-du)*samples[key]+du*samples[key+1])+
      dv*((1-du)*samples[key+stride]+du*samples[key+stride+1])
  }
}
export const highlandRelief=landscape(false)
export const tropicalRelief=landscape(true)

// Original shore cross-sections in metres. Bake the long profiles once;
// there is no angle wrap, per-pixel segment search or traced atlas. The
// short interpolation interval preserves beaches wide enough to launch on.
type Knot=readonly [station:number,reach:number]
function profile(knots:Knot[]){
  const curve=new Float32Array(901)
  let k=0
  for(let i=0;i<=900;i++){
    const s=i-450
    while(k+2<knots.length&&knots[k+1][0]<s)k++
    const [a,h]=knots[k],[b,j]=knots[k+1]
    const [l,u]=knots[max(0,k-1)],[r,v]=knots[min(knots.length-1,k+2)]
    const t=(s-a)/(b-a),slope=(j-h)/(b-a)
    const m0=slope*(h-u)>0?(j-u)/(b-l):0,m1=slope*(v-j)>0?(v-h)/(r-a):0
    curve[i]=h+(j-h)*ease(t)+(b-a)*t*(1-t)*((1-t)*m0-t*m1)
  }
  return (s:number)=>{
    const t=min(900,max(0,450+s)),i=min(899,floor(t))
    return curve[i]+(curve[i+1]-curve[i])*(t-i)
  }
}
// The high headland, harbour coves, a windward spit and two deep approaches
// keep the mainland shore distinct from the small island's tidal flats.
const north=profile([
  [-450,171],[-374,202],[-344,218],[-313,248],[-295,278],[-271,299],
  [-247,307],[-221,340],[-200,349.4],[-174,361],[-152,391],[-116,409],
  [-91,400],[-60,367],[-41,358],[-17,379],[0,383],[31,391],[56,375],
  [94,385],[122,369],[139,338],[161,344],[186,323.6],[204,311],
  [246,298],[273,261],[302,233],[326,213],[365,150],[450,125]
])
const west=profile([
  [-450,81],[-348,225],[-312,239],[-275,291],[-260,306],[-245,306.4],[-227,334],
  [-191,370],[-160,374],[-132,355],[-100,331],[-75,363],[-44,398],
  [-26,404],[5,373],[47,386],[84,358],[106,389],[135,375],[158,339],
  [192,328],[212,316],[241,318],[258,280],[450,263]
])
const east=profile([
  [-450,42],[-347,186],[-310,227],[-246,285],[-222,311],[-188,326.4],[-162,349],
  [-139,350],[-119,393],[-92,404],[-67,383],[-39,355],[-24,362],
  [-10,371.6],[9,366.6],[23,354],[43,373],[61,398],[90,383],[114,350],
  [136,340],[160,346],[178,337],[189,327.2],[204,321],[238,279],
  [268,288],[305,277],[358,261],[450,250]
])
export const southShore=profile([
  [-450,268],[-210,277],[-161,302],[-144,320],[-114,330],[-94,351.65],
  [-75,363],[-48,393],[-27,381],[0,370],[26,381],[58,399],[84,413],
  [105,410],[122,387],[146,381],[160,364],[178,354],[194,362],
  [221,341],[233,319],[252,326],[289,284],[450,262]
])

// A rounded intersection avoids the sharp corner where two shores meet.
const apron=(a:number,b:number)=>min(a,b)-max(0,14-abs(a-b))**2/56
export function tidalShelf(x:number,z:number,y:number,noise:number){
  if(abs(x)<200&&abs(z)<210)return y
  const face=apron(north(x)+z,x<0?west(z)+x:east(z)-x)
  if(face>56)return y
  const edge=face+.72*noise
  const shelf=-9+15*ease((edge+20)/35)+2*ease((edge-9)/8)
  return shelf+(y-8)*ease((edge-3)/52)
}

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

// The outer surfline was also used to place boat moorings and slipways.
// Honour its shallows, but bench the inland rock smoothly into a broad
// shelf instead of letting the old repeated peaks reach the water.
export function tidalShelf(x:number,z:number,y:number,noise:number,coast:number){
  if(coast<=320)return y
  const {sin,cos}=Math
  const swell=10+3*sin(x*.026)+3*cos(z*.024)+2*noise+(sin(x*.019)*sin(z*.018))**2*(38+8*noise)
  const edge=swell+(-9-swell)*ease((coast-346)/98)
  const shoulder=max(0,edge-1)
  const bank=edge-shoulder+shoulder/(1+.125*shoulder)
  // The high western headland falls seawards across the prevailing grain.
  // Measure its foreshore perpendicular to the ridge, not the beach ripples.
  const head=ease((-x-203)/46)*ease((-z-176)/52)*ease((coast-320)/24)*ease((432-coast)/30)
  const ramp=ease((coast-320)/54)
  return y+(bank-y)*(ramp+(ease((abs(x)*.93+abs(z)*.18-288)/50)-ramp)*head)
}

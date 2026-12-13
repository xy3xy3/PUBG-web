import * as T from 'three'
import {Batch,hoop,oval,padded,soft,suitProfile,tube} from './geometry.js'

const graphite=0x23272a, rubber=0x15191c, shell=0x52585b, canvas=0x5f625f
const buckle=0x949396,orange=0xf15c17,white=0xdad7cd
const {sin,cos}=Math

// Loft fabric through measured rings and gather it asymmetrically at joints.
function fabric(profile:number[][], amplitude=.042) {
  const rows:number[][]=[]
  for(let i=1;i<profile.length;i++) {
    const a=profile[i-1],b=profile[i]
    const n=Math.max(1,Math.round((a[0]-b[0])/.022))
    for(let j=0;j<n;j++) rows.push(a.map((x,k)=>x+(b[k]-x)*j/n))
  }
  rows.push(profile.at(-1)!)
  const geom=suitProfile(rows),p=geom.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const ripple=sin(y*103+x*19+z*14)+.51*cos(y*206-z*36)+.36*sin(x*71+z*58)
    const r=1+amplitude*ripple
    p.setXYZ(i,r*x,y+amplitude*.072*sin(z*67+x*45+y*43),r*z)
  }
  geom.computeVertexNormals()
  return geom
}

function bucklePlate(b:Batch,x:number,y:number,z:number,s=1) {
  b.part(soft,buckle,x,y,z,.062,.069,.017)
    .box(rubber,x,y,z+s*.01,.048,.047,.013)
    .box(graphite,x,y,z+s*.019,.057,.012,.008)
}
export function jacket(){
  const b=new Batch()
  b.part(fabric([[.593,.24,.201],[.551,.399,.222],[.478,.431,.266],[.417,.406,.273],[.267,.36,.228],[.181,.34,.202],[.095,.346,.25],[.057,.34,.261],[-.011,.361,.265],[-.091,.327,.245]],.031),shell,0,0,0)
  b.part(padded,graphite,0,.35,-.09,.336,.354,.121)
    .part(soft,canvas,0,.356,-.145,.297,.297,.048)
    .part(padded,rubber,0,.044,0,.378,.091,.286)
    .part(soft,graphite,0,.348,.087,.335,.37,.119)
  for(let i=0;i<5;i++){
    b.part(tube,[rubber,graphite,shell,rubber,graphite][i],0,.548+i*.016,.008,.272-i*.014,.029,.249-i*.013)
    b.box(graphite,0,.272+i*.037,-.169,.279,.026,.014)
    for(const x of [-.1,-.06,-.02,.02,.06,.1])b.box(shell,x,.272+i*.037,-.177,.004,.024,.002)
  }
  for(const s of [-1,1]) {
    b.part(soft,rubber,s*.127,.402,0,.072,.36,.323,0,0,-s*.126)
    for(const f of [-1,1]){
      b.part(soft,shell,s*.126,.406,f*.16,.057,.318,.025,0,0,-s*.126)
      b.part(soft,graphite,s*.126,.406,f*.173,.041,.318,.011,0,0,-s*.126)
      bucklePlate(b,s*.133,.426,f*.184,f)
      b.box(orange,s*.13,.382,f*.185,.037,.009,.008)
    }
    b.part(soft,graphite,s*.174,.079,0,.077,.133,.127)
    b.part(soft,shell,s*.174,.103,0,.079,.052,.133)
    b.part(soft,canvas,s*.107,.188,-.124,.103,.158,.098)
    b.part(soft,graphite,s*.107,.222,-.133,.11,.078,.107)
    b.part(tube,buckle,s*.107,.212,-.19,.014,.012,.014,1.57)
    b.box(shell,s*.135,.318,.155,.079,.093,.039)
    b.box(orange,s*.151,.309,.178,.013,.067,.008)
    b.beam(rubber,[s*.13,.51,.18],[s*.14,.604,.073],.019)
  }
  for(let i=0;i<3;i++)b.box(orange,(i-1)*.021,.499,-.177,.013,.041,.009,0,0,-.34)
  return b
}
export function pack(){
  const b=new Batch()
  b.part(padded,rubber,0,.342,.187,.323,.496,.154)
    .part(fabric([[.58,.221,.105],[.523,.319,.171],[.311,.334,.182],[.155,.306,.193],[.106,.245,.158]],.023),canvas,0,0,.232)
    .part(padded,graphite,0,.444,.271,.315,.198,.153)
    .part(soft,shell,0,.428,.342,.272,.108,.03)
    .part(soft,rubber,0,.424,.355,.215,.068,.022)
    .part(soft,orange,0,.424,.367,.174,.041,.008)
    .part(padded,shell,0,.231,.292,.259,.238,.126)
    .part(tube,rubber,.131,.565,.214,.011,.282,.011,0,0,-.094)
  for(let i=0;i<4;i++){
    b.box(graphite,0,.157+i*.049,.353,.231,.033,.021)
    for(let j=-2;j<=2;j++) b.box(shell,j*.04,.157+i*.049,.365,.005,.033,.004)
  }
  for(const s of [-1,1]){
    b.part(soft,rubber,s*.103,.329,.362,.036,.427,.023)
      .part(soft,shell,s*.103,.329,.376,.021,.42,.008)
      .part(tube,rubber,s*.172,.261,.226,.064,.243,.064)
      .part(tube,shell,s*.172,.274,.226,.067,.106,.067)
      .part(tube,orange,s*.172,.263,.226,.068,.058,.068)
    bucklePlate(b,s*.103,.332,.382)
    b.beam(graphite,[s*.11,.526,.373],[s*.11,.575,.284],.032)
    b.beam(graphite,[s*.11,.122,.377],[s*.11,.092,.228],.031)
  }
  const cable=new T.CatmullRomCurve3([new T.Vector3(.175,.361,.238),new T.Vector3(.182,.478,.231),new T.Vector3(.126,.591,.155),new T.Vector3(.141,.584,.035)])
  b.part(new T.TubeGeometry(cable,18,.012,7),rubber,0,0,0)
  return b
}

export function helmet() {
  const b=new Batch()
  b.part(oval,graphite,0,-.012,.008,.239,.284,.253)
    .part(oval,white,0,.026,.017,.258,.257,.284)
    .part(oval,rubber,0,.013,-.064,.261,.183,.214)
    .part(padded,graphite,0,-.079,-.101,.128,.104,.092)
    .part(soft,shell,0,-.082,-.145,.11,.067,.04)
    .part(soft,canvas,0,-.029,.133,.168,.091,.05)
    .part(soft,graphite,0,-.021,.157,.137,.05,.025)
    .box(orange,0,-.015,.172,.102,.014,.005)
    .part(soft,graphite,0,.116,-.068,.071,.047,.064,.54)
    .part(soft,buckle,0,.115,-.099,.047,.024,.015,.54)
  for(let i=0;i<4;i++) b.box(rubber,0,-.104+i*.012,-.166,.086,.006,.004)
  for(const s of [-1,1]){
    b.part(tube,rubber,s*.116,-.007,.006,.138,.037,.134,0,0,1.57)
      .part(tube,shell,s*.14,-.007,.006,.109,.019,.109,0,0,1.57)
      .part(tube,graphite,s*.151,-.007,.006,.089,.014,.089,0,0,1.57)
      .part(tube,orange,s*.16,-.007,.006,.038,.004,.038,0,0,1.57)
      .part(soft,graphite,s*.09,.08,.048,.044,.087,.134,.51)
      .part(soft,buckle,s*.09,.086,.061,.029,.045,.137,.51)
      .beam(rubber,[s*.046,-.109,-.137],[s*.118,-.043,-.012],.039)
      .beam(shell,[s*.132,.016,-.017],[s*.055,.134,-.045],.021)
    for(let i=0;i<3;i++)b.box(graphite,s*.051,.04+i*.013,.147-i*.002,.049,.006,.014)
    b.part(soft,graphite,s*.115,-.069,.039,.048,.13,.075,.28)
  }
  b.beam(rubber,[.143,-.064,.038],[.159,-.088,-.147],.008)
  b.beam(rubber,[.159,-.088,-.147],[.048,-.091,-.179],.008)
  return b
}

// Slightly curved polarised flight lens, reflecting the same alpine skyline as the arena.
export function visor() {
  const geo=new T.SphereGeometry(1,28,13,Math.PI*.181,Math.PI*.638,Math.PI*.309,Math.PI*.364)
  geo.rotateY(Math.PI)
  geo.scale(.137,.112,.132)
  geo.translate(0,.019,-.059)
  const mat=new T.MeshStandardMaterial({color:0xfe9f46,metalness:.68,roughness:.15})
  const map=new T.TextureLoader().load('/art/alps.jpg')
  map.colorSpace=T.SRGBColorSpace
  mat.userData.sky=map
  mat.onBeforeCompile=shader=>{
    shader.uniforms.sky={value:map}
    shader.fragmentShader='uniform sampler2D sky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec2 st=vec2(atan(ray.z,ray.x)/6.283+.5,asin(clamp(ray.y,-1.,1.))/3.14+.5);
      vec3 env=texture2D(sky,st).rgb;
      float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.);
      outgoingLight=.53*outgoingLight+env*vec3(2.1,1.07,.34)+vec3(.15,.42,.5)*rim;
      #include <opaque_fragment>
    `)
  }
  return new T.Mesh(geo,mat)
}

export function thigh(){
  return new Batch()
    .part(fabric([[.051,.141,.187],[-.032,.185,.214],[-.139,.177,.191],[-.25,.165,.177],[-.339,.145,.157],[-.404,.125,.147],[-.461,.091,.108]]),canvas,0,0,0)
    .part(tube,graphite,0,-.237,0,.176,.047,.185)
    .part(soft,graphite,0,-.162,.072,.152,.137,.059)
    .part(soft,shell,0,-.156,.077,.147,.104,.057)
    .part(soft,graphite,0,-.143,.084,.153,.045,.057)
    .part(tube,rubber,0,-.351,0,.15,.039,.157)
}
export function shin(){
  return new Batch()
    .part(fabric([[.031,.132,.169],[-.048,.134,.152],[-.106,.148,.173],[-.163,.141,.154],[-.288,.116,.143],[-.346,.117,.126]]),canvas,0,0,0)
    .part(padded,graphite,0,-.008,-.062,.143,.155,.087)
    .part(soft,shell,0,-.007,-.095,.117,.111,.04)
    .part(tube,graphite,0,-.335,0,.134,.169,.147)
    .part(tube,rubber,0,-.268,0,.146,.051,.164)
    .part(tube,shell,0,-.358,0,.135,.031,.151)
}
export function boot(){
  const b=new Batch()
    .part(padded,graphite,0,-.019,-.039,.139,.137,.257)
    .part(padded,rubber,0,-.042,-.121,.146,.078,.134)
    .part(soft,rubber,0,-.077,-.052,.148,.046,.286)
    .part(soft,shell,0,.013,.051,.102,.095,.052)
  for(let i=0;i<5;i++){
    b.box(shell,0,-.098,.064-i*.053,.143,.014,.027)
    b.box(shell,0,.041-i*.008,-.047-i*.016,.087,.01,.011,.3,0,.18)
  }
  return b
}
export function sleeve(){
  const b=new Batch()
    .part(fabric([[.072,.124,.146],[.027,.167,.178],[-.097,.153,.167],[-.179,.148,.152],[-.27,.124,.134],[-.324,.127,.124]],.047),shell,0,0,0)
    .part(padded,white,0,-.029,0,.178,.211,.199)
    .part(padded,orange,0,.02,0,.189,.137,.207)
    .part(soft,graphite,0,.014,0,.189,.037,.215)
    .part(tube,graphite,0,-.212,0,.154,.036,.155)
  for(const s of [-1,1]){
    b.part(soft,rubber,s*.077,-.123,0,.022,.098,.105)
    for(let i=0;i<3;i++)b.box(white,s*.089,-.123,(i-1)*.021,.008,.053,.011,-.31)
  }
  return b
}
export function forearm(){
  return new Batch()
    .part(fabric([[.028,.117,.133],[-.019,.143,.155],[-.082,.145,.138],[-.149,.128,.133],[-.213,.119,.116],[-.276,.105,.106],[-.324,.086,.093]],.051),shell,0,0,0)
    .part(padded,graphite,0,-.047,.058,.111,.166,.072)
    .part(tube,rubber,0,-.236,0,.134,.076,.139)
    .part(tube,orange,0,-.235,0,.136,.017,.141)
    .part(tube,graphite,0,-.313,0,.113,.085,.113)
}
export function glove() {
  const b=new Batch().part(padded,rubber,0,0,.007,.087,.112,.109)
    .part(padded,graphite,-.031,.002,.023,.06,.102,.107)
    .part(padded,shell,-.048,.005,.019,.024,.081,.074)
    .part(padded,canvas,.034,.032,.013,.045,.055,.087,-.4)
    .part(padded,graphite,.043,.052,-.017,.041,.038,.074,-.46)
  for(let i=0;i<4;i++) {
    const y=-.037+i*.026
    b.part(padded,shell,-.02,y,-.041,.048,.029,.046,-.07)
     .part(padded,graphite,.011,y,-.056,.067,.026,.036,.09)
     .part(padded,rubber,.04,y,-.03,.035,.024,.077,-.09)
     .part(padded,rubber,-.04,y,-.019,.03,.021,.037)
  }
  return b
}
export function neck(){
  // The folded collar stretches between the jacket and the base of the hood.
  const b=new Batch()
  b.part(suitProfile([[1,.139,.154],[.8,.155,.167],[.68,.18,.172],[.56,.169,.17],
    [.45,.19,.181],[.29,.182,.186],[.15,.212,.2],[0,.22,.218]]),0x343b3b,0,0,0)
  b.part(tube,0x474f4c,0,.42,0,.194,.095,.192,0,0,.075)
  return b
}

export function consumable(kind:string) {
  const b=new Batch()
  if(kind==='boost'){
    b.part(tube,0x287783,0,0,0,.066,.149,.066)
      .part(tube,buckle,0,.078,0,.062,.012,.062)
      .part(hoop,graphite,0,.086,0,.029,.023,.034,1.57)
      .part(tube,white,0,.048,0,.067,.024,.067)
      .part(tube,orange,0,-.048,0,.068,.021,.068)
  }else {
    b.part(soft,orange,0,0,0,.167,.112,.079)
      .part(soft,graphite,0,.029,0,.173,.019,.085)
      .box(white,0,-.009,.041,.067,.021,.007)
      .box(white,0,-.009,.041,.021,.067,.007)
  }
  return b
}

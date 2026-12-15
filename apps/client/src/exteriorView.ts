import * as T from 'three'
import {exteriorTile,exteriorTileSize} from '@rift/game'
import {DistantIsland,farLod,makeTerrainPage,pageHeight,planTiles,stitchPage,type Detail,type Island,type TilePlan} from './exteriorGrid.js'
import {bridges,islandSkin,landCover} from './exteriorSkin.js'
import {FieldHall} from './exteriorHall.js'
import {bootcampSites} from './exteriorBootcamp.js'
import {bootcampArtGeometry} from './exteriorBootcampArt.js'
import {riverTownGeometry,riverTownSite} from './exteriorRiverTown.js'
import {paradiseGeometry,paradiseSite} from './exteriorParadise.js'
import {ruinsGeometry,ruinsSite} from './exteriorRuins.js'
import {docksGeometry,docksSite} from './exteriorDocks.js'
import {caveGeometry,caveSite} from './exteriorCave.js'
import {schoolEastSite,schoolGeometry,schoolSite} from './exteriorSchool.js'
import {georgopolGeometry,georgopolSite} from './exteriorGeorgopol.js'
import {airfieldGeometry,airfieldSite} from './exteriorAirfield.js'
import {northBankGeometry,northBankSite} from './exteriorGeorgopolNorth.js'
import {pochinkiGeometry,pochinkiSite,pochinkiSouthSite} from './exteriorPochinki.js'
import {campAlphaGeometry,campAlphaSite} from './exteriorCampAlpha.js'
import {campBravoGeometry,campBravoSite} from './exteriorCampBravo.js'
import {campCharlieGeometry,campCharlieSite} from './exteriorCampCharlie.js'
import {mongnaiGeometry,mongnaiSite} from './exteriorMongnai.js'
import {khaoGeometry,khaoSite} from './exteriorKhao.js'
import {rozhokGeometry,rozhokSite,rozhokTerracesSite} from './exteriorRozhok.js'
import {yasnayaGeometry,yasnayaSite} from './exteriorYasnaya.js'
import {myltaPowerGeometry,myltaPowerSite} from './exteriorMyltaPower.js'
import {primorskGeometry,primorskSite} from './exteriorPrimorsk.js'
import {myltaTownGeometry,myltaTownSite} from './exteriorMylta.js'
import {hospitalGeometry,hospitalSite} from './exteriorHospital.js'
import {lakawiGeometry,lakawiSite} from './exteriorLakawi.js'
import {shelterGeometry,shelterSite} from './exteriorShelter.js'
import {tambangGeometry,tambangSite} from './exteriorTambang.js'
import {prisonGeometry,prisonSite} from './exteriorPrison.js'
import {sahmeeGeometry,sahmeeSite} from './exteriorSahmee.js'
import {tatMokGeometry,tatMokSite} from './exteriorTatMok.js'
import {kampongGeometry,kampongSite} from './exteriorKampong.js'
import {novorepnoyeGeometry,novorepnoyeSite} from './exteriorNovorepnoye.js'
import {QuarryPools} from './exteriorQuarry.js'
import {IslandTrees} from './exteriorTrees.js'

type CameraPose={x:number,y:number,z:number,yaw:number,pitch:number}
type Page={lod:Detail,tile:ReturnType<typeof exteriorTile>,mesh:T.Mesh,edges:number}

/** A metric terrain viewer, not a second match renderer. No match, avatar,
 * authoritative world or networking is instantiated here. */
export class ExteriorView{
  private readonly renderer:T.WebGLRenderer
  private readonly scene=new T.Scene()
  private readonly camera=new T.PerspectiveCamera(65,1,.22,19000)
  private readonly overview:DistantIsland
  private readonly cover:ReturnType<typeof landCover>
  private readonly skin:ReturnType<typeof islandSkin>
  private readonly crossings:ReturnType<typeof bridges>
  private readonly trees:IslandTrees
  private readonly hall?:FieldHall
  private readonly schoolEast?:FieldHall
  private readonly bootcampOutskirts?:FieldHall
  private readonly riverfront?:FieldHall
  private readonly grounds?:FieldHall
  private readonly north?:FieldHall
  private readonly alpha?:FieldHall
  private readonly bravo?:FieldHall
  private readonly charlie?:FieldHall
  private readonly khao?:FieldHall
  private readonly mongnai?:FieldHall
  private readonly pochinki?:FieldHall
  private readonly pochinkiSouth?:FieldHall
  private readonly rozhok?:FieldHall
  private readonly rozhokTerraces?:FieldHall
  private readonly yasnaya?:FieldHall
  private readonly mylta?:FieldHall
  private readonly novo?:FieldHall
  private readonly kampong?:FieldHall
  private readonly sahmee?:FieldHall
  private readonly tatMok?:FieldHall
  private readonly hospital?:FieldHall
  private readonly prison?:FieldHall
  private readonly lakawi?:FieldHall
  private readonly shelter?:FieldHall
  private readonly tambang?:FieldHall
  private readonly myltaTown?:FieldHall
  private readonly primorsk?:FieldHall
  private readonly ruins?:FieldHall
  private readonly docks?:FieldHall
  private readonly cave?:FieldHall
  private readonly quarry?:QuarryPools
  private readonly fog=new T.FogExp2(0xc8d6dc,.0005)
  private readonly pages=new Map<number,Page>()
  private pending:TilePlan[]=[]
  private cx=Infinity
  private cz=Infinity
  private closed=false
  readonly stats={tiles:0,triangles:0,calls:0,pending:0,ready:false}

  constructor(private readonly canvas:HTMLCanvasElement,private readonly map:Island){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    try{
      this.overview=new DistantIsland(map)
      const bootcamp=map==='sanhok'?bootcampSites():undefined
      const site=bootcamp?.core??schoolSite()
      const edge=bootcamp?.perimeter
      const schoolEast=map==='br'?schoolEastSite():undefined
      const town=map==='sanhok'?riverTownSite():georgopolSite()
      const grounds=map==='sanhok'?paradiseSite():airfieldSite()
      const north=map==='br'?northBankSite():undefined
      const pochinki=map==='br'?pochinkiSite():undefined
      const pochinkiSouth=map==='br'?pochinkiSouthSite():undefined
      const alpha=map==='sanhok'?campAlphaSite():undefined
      const bravo=map==='sanhok'?campBravoSite():undefined
      const charlie=map==='sanhok'?campCharlieSite():undefined
      const khao=map==='sanhok'?khaoSite():undefined
      const kampong=map==='sanhok'?kampongSite():undefined
      const sahmee=map==='sanhok'?sahmeeSite():undefined
      const tatMok=map==='sanhok'?tatMokSite():undefined
      const hospital=map==='br'?hospitalSite():undefined
      const prison=map==='br'?prisonSite():undefined
      const lakawi=map==='sanhok'?lakawiSite():undefined
      const shelter=map==='br'?shelterSite():undefined
      const tambang=map==='sanhok'?tambangSite():undefined
      const myltaTown=map==='br'?myltaTownSite():undefined
      const mongnai=map==='sanhok'?mongnaiSite():undefined
      const rozhok=map==='br'?rozhokSite():undefined
      const rozhokTerraces=map==='br'?rozhokTerracesSite():undefined
      const yasnaya=map==='br'?yasnayaSite():undefined
      const mylta=map==='br'?myltaPowerSite():undefined
      const novo=map==='br'?novorepnoyeSite():undefined
      const primorsk=map==='br'?primorskSite():undefined
      const ruins=map==='sanhok'?ruinsSite():undefined
      const docks=map==='sanhok'?docksSite():undefined
      const cave=map==='sanhok'?caveSite():undefined
      this.cover=landCover(map,site,town,grounds,ruins,docks,cave,north,pochinki,alpha,rozhok,bravo,yasnaya,charlie,mylta,khao,novo,mongnai,primorsk,kampong,hospital,sahmee,myltaTown,tatMok,prison,lakawi,shelter,tambang,edge,schoolEast,pochinkiSouth,rozhokTerraces)
      this.skin=islandSkin(map,this.cover.mask,this.overview.depth,site,town,grounds,docks,cave,north,pochinki,bravo,charlie,mylta,khao,novo,mongnai,primorsk,kampong,hospital,sahmee,myltaTown,tatMok,prison,lakawi,shelter,tambang,edge,schoolEast,ruins,pochinkiSouth,rozhokTerraces)
      const {dome,sea,land,common}=this.skin
      const terrainArt={base:land.uniforms.stone.value,detail:land.uniforms.grit.value}
      this.hall=bootcamp?new FieldHall(site,common,bootcampArtGeometry,false,terrainArt):
        new FieldHall(site,common,schoolGeometry,true,terrainArt)
      if(schoolEast)this.schoolEast=new FieldHall(schoolEast,common,schoolGeometry,true,terrainArt)
      if(edge)this.bootcampOutskirts=new FieldHall(edge,common,bootcampArtGeometry,true,terrainArt)
      if(town)this.riverfront=map==='sanhok'?new FieldHall(town,common,riverTownGeometry,true):new FieldHall(town,common,georgopolGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      this.grounds=map==='sanhok'?new FieldHall(grounds,common,paradiseGeometry,true):
        new FieldHall(grounds,common,airfieldGeometry,true,
          {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(north)this.north=new FieldHall(north,common,northBankGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(pochinki)this.pochinki=new FieldHall(pochinki,common,pochinkiGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(pochinkiSouth)this.pochinkiSouth=new FieldHall(pochinkiSouth,common,pochinkiGeometry,true,terrainArt)
      if(rozhok)this.rozhok=new FieldHall(rozhok,common,rozhokGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(rozhokTerraces)this.rozhokTerraces=new FieldHall(rozhokTerraces,common,rozhokGeometry,true,terrainArt)
      if(yasnaya)this.yasnaya=new FieldHall(yasnaya,common,yasnayaGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(mylta)this.mylta=new FieldHall(mylta,common,myltaPowerGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(primorsk)this.primorsk=new FieldHall(primorsk,common,primorskGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(myltaTown)this.myltaTown=new FieldHall(myltaTown,common,myltaTownGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(hospital)this.hospital=new FieldHall(hospital,common,hospitalGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(tambang)this.tambang=new FieldHall(tambang,common,tambangGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(shelter)this.shelter=new FieldHall(shelter,common,shelterGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(lakawi)this.lakawi=new FieldHall(lakawi,common,lakawiGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(prison)this.prison=new FieldHall(prison,common,prisonGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(sahmee)this.sahmee=new FieldHall(sahmee,common,sahmeeGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(tatMok)this.tatMok=new FieldHall(tatMok,common,tatMokGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(kampong)this.kampong=new FieldHall(kampong,common,kampongGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(novo)this.novo=new FieldHall(novo,common,novorepnoyeGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(alpha)this.alpha=new FieldHall(alpha,common,campAlphaGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(bravo)this.bravo=new FieldHall(bravo,common,campBravoGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(charlie)this.charlie=new FieldHall(charlie,common,campCharlieGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(mongnai)this.mongnai=new FieldHall(mongnai,common,mongnaiGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(khao)this.khao=new FieldHall(khao,common,khaoGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(ruins)this.ruins=new FieldHall(ruins,common,ruinsGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.turf.value})
      if(docks)this.docks=new FieldHall(docks,common,docksGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(cave)this.cave=new FieldHall(cave,common,caveGeometry,true,
        {base:land.uniforms.stone.value,detail:land.uniforms.grit.value})
      if(map==='sanhok')this.quarry=new QuarryPools(common)
      this.trees=new IslandTrees(map,common.density,common.fogTint)
      this.crossings=bridges(map)
      this.scene.background=common.fogTint.value
      this.scene.fog=this.fog
      const sun=new T.DirectionalLight(0xfff4dc,2.05)
      sun.position.set(-.74,1,-.47)
      this.scene.add(new T.Mesh(this.overview.geometry,land),dome,sea,this.crossings,this.trees.mesh,
        new T.HemisphereLight(0xe9f5ff,0x888570,1.63),sun)
    }catch(error){
      // Even failures before the first RAF must not retain a GL context.
      this.renderer.dispose()
      this.renderer.forceContextLoss()
      throw error
    }
  }

  private stream(x:number,z:number){
    const cx=Math.round(x/40),cz=Math.round(z/40)
    let changed=false
    if(cx!==this.cx||cz!==this.cz){
      this.cx=cx;this.cz=cz
      const plan=planTiles(this.map,x,z,this.pages)
      const wanted=new Set(plan.map(t=>t.key))
      for(const [key,p] of this.pages)if(!wanted.has(key)){
        this.overview.cover(key,false)
        this.scene.remove(p.mesh);p.mesh.geometry.dispose()
        this.pages.delete(key)
        changed=true
      }
      this.pending=plan.filter(t=>this.pages.get(t.key)?.lod!==t.lod)
    }
    const start=performance.now()
    for(let i=0;i<6&&this.pending.length&&(i===0||performance.now()-start<4);i++){
      const {column,row,key,lod}=this.pending.shift()!
      const tile=exteriorTile(this.map,column,row,lod)
      const mesh=new T.Mesh(makeTerrainPage(tile,this.map),this.skin.landAt(tile.origin))
      const old=this.pages.get(key)
      if(old){this.scene.remove(old.mesh);old.mesh.geometry.dispose()}
      else this.overview.cover(key,true)
      this.scene.add(mesh)
      this.pages.set(key,{tile,mesh,lod,edges:-1})
      changed=true
    }
    if(!changed)return
    const n=this.overview.count
    const level=(k:number)=>this.pages.get(k)?.lod??farLod
    for(const [key,p] of this.pages){
      const ns=[level(key-n),key%n===n-1?farLod:level(key+1),level(key+n),key%n===0?farLod:level(key-1)]
      const edge=ns[0]|ns[1]<<2|ns[2]<<4|ns[3]<<6
      if(edge!==p.edges){
        stitchPage(p.mesh.geometry,p.tile,p.lod,ns)
        p.edges=edge
      }
    }
    this.trees.update(this.cover.forest,this.pages.keys())
  }

  render(state:CameraPose,dt:number){
    if(this.closed)return
    const {canvas,camera,renderer,skin}=this
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1
    const scale=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(2150000/(w*h)))
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
    if(camera.aspect!==w/h){camera.aspect=w/h;camera.updateProjectionMatrix()}
    this.stream(state.x,state.z)
    const n=this.overview.count
    const cell=(p:number)=>Math.max(0,Math.min(n-1,Math.floor(n/2+p/exteriorTileSize)))
    const local=this.pages.get(cell(state.z)*n+cell(state.x))
    const eye=local?Math.max(state.y,pageHeight(local.tile,local.mesh.geometry,state.x,state.z)+.32):state.y
    camera.position.set(state.x,eye,state.z)
    camera.rotation.set(state.pitch,-state.yaw,0,'YXZ')
    skin.dome.position.copy(camera.position)
    skin.common.clock.value+=Math.min(.1,dt)
    this.fog.density=skin.common.density.value=1/(1710+Math.max(0,state.y)*2.42)
    this.hall?.update(this.scene,camera.position)
    this.schoolEast?.update(this.scene,camera.position)
    this.bootcampOutskirts?.update(this.scene,camera.position)
    this.riverfront?.update(this.scene,camera.position)
    this.grounds?.update(this.scene,camera.position)
    this.north?.update(this.scene,camera.position)
    this.alpha?.update(this.scene,camera.position)
    this.bravo?.update(this.scene,camera.position)
    this.charlie?.update(this.scene,camera.position)
    this.khao?.update(this.scene,camera.position)
    this.mongnai?.update(this.scene,camera.position)
    this.pochinki?.update(this.scene,camera.position)
    this.pochinkiSouth?.update(this.scene,camera.position)
    this.rozhok?.update(this.scene,camera.position)
    this.rozhokTerraces?.update(this.scene,camera.position)
    this.yasnaya?.update(this.scene,camera.position)
    this.mylta?.update(this.scene,camera.position)
    this.novo?.update(this.scene,camera.position)
    this.kampong?.update(this.scene,camera.position)
    this.sahmee?.update(this.scene,camera.position)
    this.tatMok?.update(this.scene,camera.position)
    this.hospital?.update(this.scene,camera.position)
    this.prison?.update(this.scene,camera.position)
    this.lakawi?.update(this.scene,camera.position)
    this.shelter?.update(this.scene,camera.position)
    this.tambang?.update(this.scene,camera.position)
    this.myltaTown?.update(this.scene,camera.position)
    this.primorsk?.update(this.scene,camera.position)
    this.ruins?.update(this.scene,camera.position)
    this.docks?.update(this.scene,camera.position)
    this.cave?.update(this.scene,camera.position)
    this.quarry?.update(this.scene,camera.position)
    renderer.render(this.scene,camera)
    const stats=this.stats
    stats.tiles=this.pages.size
    stats.pending=this.pending.length
    stats.calls=renderer.info.render.calls
    stats.triangles=renderer.info.render.triangles
    // The far mesh is complete even before local refinement is finished.
    stats.ready=stats.tiles>0&&stats.triangles>0
  }

  dispose(){
    if(this.closed)return
    this.closed=true
    this.pending.length=0
    for(const p of this.pages.values())p.mesh.geometry.dispose()
    this.pages.clear()
    this.hall?.dispose()
    this.schoolEast?.dispose()
    this.bootcampOutskirts?.dispose()
    this.riverfront?.dispose()
    this.grounds?.dispose()
    this.north?.dispose()
    this.alpha?.dispose()
    this.bravo?.dispose()
    this.charlie?.dispose()
    this.khao?.dispose()
    this.mongnai?.dispose()
    this.pochinki?.dispose()
    this.pochinkiSouth?.dispose()
    this.rozhok?.dispose()
    this.rozhokTerraces?.dispose()
    this.yasnaya?.dispose()
    this.mylta?.dispose()
    this.novo?.dispose()
    this.kampong?.dispose()
    this.sahmee?.dispose()
    this.tatMok?.dispose()
    this.hospital?.dispose()
    this.prison?.dispose()
    this.lakawi?.dispose()
    this.shelter?.dispose()
    this.tambang?.dispose()
    this.myltaTown?.dispose()
    this.primorsk?.dispose()
    this.ruins?.dispose()
    this.docks?.dispose()
    this.cave?.dispose()
    this.quarry?.dispose()
    this.overview.dispose();this.skin.dispose();this.trees.dispose()
    this.cover.mask.dispose();this.cover.forest.length=0
    this.crossings.geometry.dispose();this.crossings.material.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}

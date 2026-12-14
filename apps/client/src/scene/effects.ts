import * as T from 'three'
import {items,guns,modType,trajectory,terrainHeight,smokeGapRadius,SMOKE_RADIUS,type State,type Player,type Vec,type Weapon} from '@rift/game'
import {radial,quad,tube} from './geometry.js'
import {Models,podColors} from './pilot.js'
import {flare,plume} from './plumes.js'
import {supplies,canopy} from './supplies.js'
import {preparingThrow} from './throwVisual.js'
import {limitThrowCue} from './throwCue.js'
import {ImpactMarks} from './impactMarks.js'

const {sin,cos,min,max}=Math
function infer(id:string,container?:string){
  if(container)return container.startsWith('drop')?'air':'crate'
  const kind=items[id]?.kind
  // Preserve the medicine ID so a bottle, a roll and a case don't share the same cached mesh.
  return kind==='portable'||kind==='gear'||kind==='heal'||kind==='boost'||guns[id]||podColors[id]||id==='mistPod'?id:kind
}

const billboardAxis=new T.Vector3(0,0,1)
const flatShadow=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0))

// Each pass rewrites a contiguous prefix. Clear even if the renderer skipped
// the last frame, so pending ranges don't grow while the tab is hidden.
function upload(attribute:T.InstancedBufferAttribute,count:number){
  attribute.clearUpdateRanges()
  if(!count)return
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

export class Effects {
  private fields=new T.InstancedMesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`varying vec3 p;varying vec3 n;
      void main(){
        vec4 v=modelMatrix*instanceMatrix*vec4(position,1.);
        p=v.xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:`varying vec3 p;varying vec3 n;uniform float clock;
      void main(){
        float edge=pow(1.-abs(dot(normalize(cameraPosition-p),normalize(n))),3.);
        vec3 wave=p*1.45+.032*sin(p.yzx*4.+clock*4.);
        vec3 cell=abs(fract(wave)-.5);
        float grid=1.-smoothstep(.0,.025,min(min(cell.x,cell.y),cell.z));
        float surge=pow(.5+.5*cos(p.y*3.-clock*4.),12.);
        gl_FragColor=vec4(.06,.53+.3*surge,1.,.07+.55*edge+.21*grid+.22*surge);
        #include <colorspace_fragment>
      }`
  }),64)
  private blue=new T.Mesh(new T.CylinderGeometry(1,1,204,128,1,true),
    new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{time:{value:0}},
      vertexShader:`varying vec3 v;
        void main(){vec4 pos=modelMatrix*vec4(position,1.0);v=pos.xyz;gl_Position=projectionMatrix*viewMatrix*pos;}`,
      fragmentShader:`varying vec3 v;uniform float time;
        void main(){float pulse=sin(2.*v.y-time*6.)*.032+sin((v.x+v.z)*.2+time)*.08;
          gl_FragColor=vec4(.1,.64,.96,.37+pulse);
          #include <colorspace_fragment>
        }`
    }))
  private active=new Map<string,T.Mesh>()
  private cache=new Map<string,T.Mesh>()
  private sprites=new Map<string,T.InstancedMesh>()
  private center=new T.Vector3()
  private size=new T.Vector3()
  private facing=new T.Quaternion()
  private spin=new T.Quaternion()
  private matrix=new T.Matrix4()
  private groups=new T.InstancedBufferAttribute(new Float32Array(384),1).setUsage(T.DynamicDrawUsage)
  private disc=radial()
  private marks=new ImpactMarks()
  private smokeGaps={value:Array.from({length:32},()=>new T.Vector4())}
  private smokeOwners={value:new Float32Array(32)}
  private smokeCount={value:0}
  constructor(private scene:T.Scene,private library:Models) {
    this.fields.frustumCulled=false
    this.fields.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.blue,this.marks.mesh,this.fields)
    const vapor=plume(),flame=plume(true),burst=flare()
    for(const [key,tint,opacity,map,additive] of [
      ['shadow',0x151824,.59,this.disc,false],['smoke',0xc1c7ca,.87,vapor,false],
      ['soot',0x726863,.62,vapor,false],['signal',0xe83d18,.79,vapor,false],
      ['hitMist',0x48f579,.65,vapor,false],
      ['aura',0x46feff,.9,this.disc,true],['echo',0xb66bff,.96,this.disc,true],
      ['fire',0xffffff,.98,flame,false],['heat',0xff700c,.37,this.disc,true],
      ['glow',0xffce78,.94,burst,true],['spark',0xffe3a7,.98,this.disc,true],
      ['rift',0x3c9cff,.59,this.disc,true],['path',0xff1915,1,this.disc,false],
      ['case',0xe8bd74,1,null,false]
    ] as const){
      const material=new T.MeshBasicMaterial({map,color:tint,transparent:true,depthWrite:false,opacity,
        blending:additive?T.AdditiveBlending:T.NormalBlending})
      const geometry=key==='case'?tube:key==='smoke'?quad.clone():quad
      if(key==='smoke'){
        geometry.setAttribute('smokeGroup',this.groups)
        material.onBeforeCompile=shader=>{
          shader.uniforms.smokeGaps=this.smokeGaps
          shader.uniforms.smokeOwners=this.smokeOwners
          shader.uniforms.smokeCount=this.smokeCount
          shader.vertexShader='attribute float smokeGroup; varying float vSmokeGroup; varying vec3 vSmokeWorld;\n'+shader.vertexShader.replace(
            '#include <project_vertex>',`vSmokeGroup=smokeGroup;
             vec4 vSmoke=vec4(transformed,1.);
             #ifdef USE_INSTANCING
               vSmoke=instanceMatrix*vSmoke;
             #endif
             vSmokeWorld=(modelMatrix*vSmoke).xyz;
             #include <project_vertex>`)
          shader.fragmentShader='uniform vec4 smokeGaps[32]; uniform float smokeOwners[32]; uniform int smokeCount; varying float vSmokeGroup; varying vec3 vSmokeWorld;\n'+shader.fragmentShader.replace(
            '#include <alphatest_fragment>',`for(int k=0;k<32;k++){
              if(k>=smokeCount)break;
              if(abs(smokeOwners[k]-vSmokeGroup)>.1)continue;
              vec4 hole=smokeGaps[k];
              diffuseColor.a*=smoothstep(max(0.,hole.w-.8),hole.w,length(vSmokeWorld-hole.xyz));
            }
            #include <alphatest_fragment>`)
        }
        material.customProgramCacheKey=()=>'interactive-smoke'
      }
      const group=new T.InstancedMesh(geometry,material,384)
      group.renderOrder=key==='shadow'?1:key==='smoke'?5:additive?4:key==='fire'?3:2
      group.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.frustumCulled=false
      this.sprites.set(key,group)
      scene.add(group)
    }
  }
  private draw(kind:string,x:number,y:number,z:number,w:number,h=w,r=0,smokeGroup=0) {
    const set=this.sprites.get(kind)!
    if(set.count>=set.instanceMatrix.count)return
    // Compose directly: an Object3D would also convert every billboard
    // rotation back to Euler angles, which the instance buffer never uses.
    let rotation=kind==='shadow'?flatShadow:this.camera.quaternion
    if(r&&kind!=='shadow')rotation=this.facing.multiplyQuaternions(rotation,this.spin.setFromAxisAngle(billboardAxis,r))
    this.matrix.compose(this.center.set(x,y,z),rotation,this.size.set(w,h,w))
    if(kind==='smoke')this.groups.setX(set.count,smokeGroup)
    set.setMatrixAt(set.count++,this.matrix)
  }
  private camera!:T.PerspectiveCamera
  private loot(key:string,type:string,pos:Vec,j:number,spin=0,thrown=false,w?:Weapon) {
    if(!type)return
    let obj=this.active.get(key)
    const tool=guns[type]||podColors[type]
    const modelKey=w&&guns[type]?type+'.'+w.mods.join('.'):type
    if(!obj||obj.userData.type!==modelKey) {
      if(obj)this.scene.remove(obj)
      if(!this.cache.has(modelKey)){
        const mesh=tool?this.library.tool(w??type):items[type]?.kind==='gear'?this.library.gear(type):
          this.library.get('pickup:'+type,()=>type==='canopy'?canopy():supplies(type))
        if(guns[type]||items[type]?.kind==='gear'){
          mesh.geometry.computeBoundingBox()
          const box=mesh.geometry.boundingBox!
          mesh.userData.lift=guns[type]?-box.min.x:-box.min.y
          mesh.userData.centerZ=(box.min.z+box.max.z)/2
        }
        this.cache.set(modelKey,mesh)
      }
      obj=this.cache.get(modelKey)!.clone()
      obj.userData.type=modelKey
      this.active.set(key,obj)
      this.scene.add(obj)
    }
    obj.visible=true
    const {x,y,z}=pos
    if(thrown){
      obj.matrixAutoUpdate=true
      obj.userData.pose=undefined
      obj.position.copy(pos)
      obj.rotation.set(spin,spin*.7,0)
      return
    }
    // A snapshot may replace every object or mutate one stack in place.
    // The pose depends on coordinates and current fan order, not identity.
    const pose=obj.userData.pose
    if(!pose||pose.x!==x||pose.y!==y||pose.z!==z||pose.index!==j){
      const r=j?.375*Math.sqrt(j):0
      const offset=podColors[type]?.085:obj.userData.lift??0
      const front=items[type]?.kind==='gear'&&!type.startsWith('pack')?Math.PI+.34:0
      const yaw=guns[type]?Math.PI*.5-j*2.4:front+j*1.12
      const center=obj.userData.centerZ??0
      obj.position.set(x+sin(j*2.4)*r-sin(yaw)*center,y+.015+offset,z+cos(j*2.4)*r-cos(yaw)*center)
      obj.rotation.set(0,yaw,guns[type]?Math.PI*.5:0,'YXZ')
      obj.matrixAutoUpdate=false
      obj.updateMatrix()
      obj.userData.pose={x,y,z,index:j}
    }
    if(type==='canopy')return
    const width=type==='air'?2.9:type==='crate'?1.24:.59
    this.draw('shadow',obj.position.x,y+.035,obj.position.z,width,width*.91)
  }
  update(s:State,camera:T.PerspectiveCamera,p:Player) {
    this.camera=camera
    this.marks.update(s)
    this.blue.visible=s.config.mode==='br'&&s.zone.radius<405
    this.blue.material.uniforms.time.value=s.time
    this.blue.position.set(s.zone.x,78,s.zone.z)
    this.blue.scale.set(s.zone.radius,1,s.zone.radius)
    for(const set of this.sprites.values())set.count=0
    for(const obj of this.active.values())obj.visible=false
    const count=new Map<string,number>()
    for(const l of s.loot){
      const drop=l.container?.startsWith('drop')
      const limit=l.container?54:34
      if(!drop&&(Math.abs(l.x-camera.position.x)>limit||Math.abs(l.z-camera.position.z)>limit))continue
      const range=drop?0:camera.position.distanceTo(l)
      if(range>limit)continue
      const key=l.container||l.id
      if(this.active.get(key)?.visible)continue
      const site=l.x+','+l.z
      const i=count.get(site)??0
      if(i>0 && range>20 && !l.container)continue
      this.loot(key,infer(l.item,l.container),l,l.container?0:i,0,false,l.weapon)
      if(drop){
        const altitude=l.y-terrainHeight(s,l.x,l.z)
        if(altitude>.4)this.loot(key+'-canopy','canopy',l,0)
        else for(let j=0;j<24;j++){
          const a=(s.time*.16+j/24)%1
          const width=(1.1+6*a)*min(1,(1-a)*5)
          this.draw('signal',l.x+sin(j)*a+.5,l.y+1+a*15,l.z+a*3+cos(j)*a,width,width,sin(j)+s.time*.19)
        }
      }
      count.set(site,i+1)
    }
    for(const [i,q] of s.projectiles.entries()) {
      if(q.kind==='orb'){
        // Never paint a trail past the start of its path.
        for(let n=0;n<11;n++){
          const r=min(q.travel??0,3.2)*n/10
          const d=(1-n/11)*.56
          this.draw(n%2?'echo':'aura',q.x-q.vx*r,q.y-q.vy*r,q.z-q.vz*r,d)
        }
        this.draw('aura',q.x,q.y,q.z,.16,.94,s.time*9)
        continue
      }
      if(q.thrown&&guns[q.kind]?.slot===4)this.loot('prop:'+q.kind+':'+i,q.kind,q,0,(q.travel??0)*.88,true)
      else if(guns[q.kind])this.draw('spark',q.x,q.y,q.z,.073,.17)
      else this.loot('shot'+i,q.mistPod?'mistPod':q.kind,q,0,q.mistPod&&q.landed?0:q.time*6,true)
    }
    for(const [k,obj] of this.active)if(!obj.visible){
      this.scene.remove(obj)
      this.active.delete(k)
    }
    for(const u of s.players){
      if(u.alive&&u.motion==='ground')this.draw('shadow',u.x,u.y+.031,u.z,1.5,1.18)
      if(u.alive&&u.burn&&u.id!==p.id)for(let i=0;i<5;i++)
        this.draw('fire',u.x+.22*sin(i*4),u.y+.55+.17*i,u.z+.2*cos(i*4),.38,.63+.19*sin(s.time*12+i))
    }
    if(preparingThrow(p)){
      const {points:path,clipped}=limitThrowCue(trajectory(s,p))
      for(let i=1;i<path.length;i++){
        const u=path[i-1],v=path[i]
        const size=.067+camera.position.distanceTo(v)*.005
        for(let j=0;j<2;j++){
          const t=j*.5
          const width=clipped?size*Math.min(1,.3+(path.length-i-t)*.16):size
          this.draw('path',u.x+(v.x-u.x)*t,u.y+(v.y-u.y)*t,u.z+(v.z-u.z)*t,width)
        }
        if(!clipped&&i===path.length-1)this.draw('path',v.x,v.y,v.z,size*4.5)
      }
    }
    this.fields.material.uniforms.clock.value=s.time
    this.fields.count=0
    this.smokeCount.value=0
    for(const [areaIndex,a] of s.areas.entries()){
      const {kind,x,y,z,radius}=a
      const range=camera.position.distanceTo(a)
      if(range>180)continue
      if(kind==='smoke')for(const g of a.gaps??[]){
        const radius=smokeGapRadius(g,s.time),index=this.smokeCount.value
        if(radius<=.01||index>=this.smokeGaps.value.length)continue
        this.smokeGaps.value[index].set(g.x,g.y,g.z,radius)
        this.smokeOwners.value[index]=areaIndex
        this.smokeCount.value++
      }
      if(kind==='rift'&&radius>0&&this.fields.count<this.fields.instanceMatrix.count){
        this.matrix.makeScale(radius,radius,radius).setPosition(x,y,z)
        this.fields.setMatrixAt(this.fields.count++,this.matrix)
      }
      const wait=min(1,a.time*1.4)
      const density=range>48?18:kind==='smoke'?34:64
      for(let i=0;i<density;i++){
        const phase=i*2.4
        const r=radius*Math.sqrt((i+.1)/density)
        const X=x+sin(phase)*r,Z=z+cos(phase)*r
        const t=s.time+i*.372
        if(kind==='smoke'){
          const fill=a.mist?min(1,radius/SMOKE_RADIUS):1
          const billow=sin(t*.65+i)*.56
          const size=(4.48+billow)*wait*fill
          this.draw('smoke',x+(X-x)*.75+billow*fill,y+1.56+sin(phase*12+s.time*.46)*1.08*fill,z+(Z-z)*.75,size,size,.38*sin(t*.6),areaIndex)
        }else if(kind==='rift'){
          const theta=i*6.283/density+t*.022
          const d=sin(i*3.1+s.time*4)
          const u=x+sin(theta)*radius,v=z+cos(theta)*radius
          this.draw('rift',u,y+.37,v,radius*12/density,1.45*wait)
          this.draw('rift',u,y+.9,v,.16*wait,(2.9+d)*wait,.13*sin(t))
          this.draw('rift',X,y+(t%1)*2,Z,.065,.21*wait)
        }else{
          const pulse=.5+.5*sin(t*11+phase)
          const h=(.6+1.3*pulse)*wait
          this.draw('fire',X,y+.46*h,Z,.65+.48*pulse,h,.19*sin(t*6))
          this.draw('heat',X,y+.21,Z,1.64*wait,.96)
          if(i%4===0) {
            const u=(t*.51)%1
            this.draw('soot',X+u,y+1+u*2,Z,1+u,2*wait,u*.4)
          }
          this.draw('spark',X+(t%1)*.62,y+.28+t%1*2,Z,.048,.16*wait,.45)
        }
      }
    }
    upload(this.groups,this.sprites.get('smoke')!.count)
    this.fields.visible=this.fields.count>0
    upload(this.fields.instanceMatrix,this.fields.count)
    for(const e of s.events){
      const t=s.time-e.time
      if(t<0||t>1.3)continue
      const {kind,x,y,z}=e
      if(camera.position.distanceTo(e)>165)continue
      if(kind==='orbEcho'||kind==='orbBloom'){
        const phase=min(1,t/.47),size=(e.value??1)*(.12+phase*.88)
        if(phase===1)continue
        const tint=kind==='orbEcho'?'echo':'aura'
        this.draw(tint,x,y,z,size*(1-phase)*3.5)
        // Six alternating petals, entirely independent of ordinary impact FX.
        for(let n=0;n<6;n++){
          const a=n*Math.PI/3+phase*1.6
          this.draw(tint,x,y,z,.26*size*(1-phase),size*(1-phase)*2.8,a)
        }
        continue
      }
      if(kind==='blast'||kind==='crash'){
        const color=e.item==='flash'?'spark':e.item==='rift'?'rift':'glow'
        const scale=kind==='crash'?.37:e.item==='smoke'?.29:1
        if(t<.34)this.draw(color,x,y+.61,z,min(.8+t*58,14-t*41)*scale)
        for(let i=0;i<20;i++){
          const phi=i*2.4+e.id
          const speed=(3+i%7)*scale
          const dx=sin(phi)*speed,dz=cos(phi)*speed
          if(i%2===0) {
            const h=(.52+8*t)*(1.31-t)*scale
            this.draw('soot',x+dx*t*.33,y+t*(1+i%4),z+dz*t*.33,h,h,t*.81)
          }
          if(t<.71)this.draw('spark',x+dx*t,y+t*(4+i%6)-11*t*t,z+dz*t,.069,.34*(1-t),phi)
        }
      } else if(kind==='shot'&&t<.45) {
        const u=s.players.find(v=>v.id===e.owner)
        if(!u)continue
        const dx=sin(u.yaw),dz=-cos(u.yaw)
        if(u.id!==p.id&&t<.086&&!u.slots[u.slot]?.mods.map(modType).some(id=>id==='suppressor'||id==='shroud')){
          if(u.wallPose)this.draw('glow',x-dz*.16,y-.22+u.wallPose*.53,z+dx*.16,.38,.44,e.id)
          else this.draw('glow',x+dx*.96-dz*.16,y+u.pitch-.11,z+dz*.96+dx*.16,.44,.57,e.id)
        }
        this.draw('case',x+dx*.56-dz*(.25+2*t),y-.05+.96*t-5*t*t,z+dz*.56+dx*(.25+2*t),.019,.045,t*24)
      } else if(kind==='impact'&&t<.36){
        if(e.target){
          const range=camera.position.distanceTo(e)
          if(range<.75)continue
          // Keep the puff just in front of the animated mesh, anchored to the hit.
          const lift=.13/range
          for(let i=0;i<6;i++){
            const angle=e.id+i*2.4
            const age=t/(.32+.04*cos(angle))
            if(age>=1)continue
            const radius=.035+.25*age
            const size=(.29+.32*age+.066*sin(angle))*min(1,(1-age)*1.8)
            this.draw('hitMist',x+(camera.position.x-x)*lift+sin(angle)*radius,
              y+(camera.position.y-y)*lift+cos(angle)*radius+.17*age,
              z+(camera.position.z-z)*lift+sin(angle*1.78)*radius,
              size,size*.83,angle+age*.55)
          }
          continue
        }
        for(let i=0;i<6;i++){
          const theta=i*2.4+e.id
          this.draw('spark',x+sin(theta)*t*1.7,y+t*(i+1)-7*t*t,z+cos(theta)*t*1.7,max(.01,.053-t*.14),.19*(1-t),theta)
        }
        this.draw('soot',x,y+t,z,.22+t,.34+t,e.id+t)
      }
    }
    for(const set of this.sprites.values()){
      set.visible=set.count>0
      upload(set.instanceMatrix,set.count)
    }
  }
}

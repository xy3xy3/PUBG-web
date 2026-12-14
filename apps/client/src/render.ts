import * as T from 'three'
import {slideCarry} from './slideStep.js'
import {AerialCamera,aerialArm,aerialPitch} from './aerialCamera.js'
import type {DrillTarget} from './rangeDrill.js'
import {DrillBeacon} from './scene/drillBeacon.js'
import {PilotVisibility} from './scene/pilotVisibility.js'
import {CROUCH_CARRY_SECONDS,mapId,landingHeight,trace,eye,leanPose,tuning,viewPulse,type MapId,type State,type Player,type Vec} from '@rift/game'
import {focusSway,clearanceStance,trainingRanges} from '@rift/game'
import {focusZoom} from './focusZoom.js'
import {Landscape} from './scene/landscape.js'
import {fieldGrade} from './scene/fieldGrade.js'
import {cameraEye,cameraReach,compressedView,coverContact,coverMarker,followArm,leftShoulderWeight,fitPivot,rememberShoulder,type ShoulderHistory} from './camera.js'
import {graphicsInfo} from './diagnostics.js'
import {Sites} from './scene/sites.js'
import {duelPaint} from './scene/duelPaint.js'
import {Rides,cabinView,cabinLook,clipsBuggy} from './scene/rides.js'
import {Models,Pilot,ViewModel,retireSandboxPilots} from './scene/pilot.js'
import {meleePose} from './scene/meleePose.js'
import {Effects} from './scene/effects.js'
import {trackAssets} from './scene/geometry.js'
import type {CameraSide,ShadowLevel} from './controls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {Pass} from 'three/addons/postprocessing/Pass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'

export type View={fpp:boolean; yaw:number; pitch:number; fov:number; zoom:number; quality:'low'|'medium'|'high'
  sandbox?:boolean; drillTarget?:DrillTarget; cameraSide?:CameraSide; aerialLookPitch?:number; aerialTurn?:number; shadows:boolean; shadowLevel?:ShadowLevel; distance:number; scale:number; aa:boolean; post:boolean}

const {damp,lerp}=T.MathUtils
const vec=(p:Vec)=>new T.Vector3(p.x,p.y,p.z)

class Foreground extends Pass {
  draw?:()=>void
  constructor(){
    super()
    this.needsSwap=false
  }
  render(renderer:T.WebGLRenderer,_write:T.WebGLRenderTarget,read:T.WebGLRenderTarget){
    if(!this.draw)return
    renderer.setRenderTarget(read)
    this.draw()
  }
}

class SmoothEdges extends ShaderPass {
  constructor(){super(FXAAShader)}
  setSize(width:number,height:number){
    this.uniforms.resolution.value.set(1/width,1/height)
  }
}

// GTAO's default normal pass loses alpha masks and vertex animation when it
// replaces scene materials. Reconstruct normals from the actual shaded depth,
// following the composer's read target as the buffers swap between frames.
class SceneOcclusion extends GTAOPass {
  override render(renderer:T.WebGLRenderer,write:T.WebGLRenderTarget,read:T.WebGLRenderTarget,dt:number,mask:boolean) {
    if(read.depthTexture&&read.depthTexture!==this.depthTexture)this.setGBuffer(read.depthTexture)
    super.render(renderer,write,read,dt,mask)
  }
}

// A compressed chase camera, a cabin and a sight transition can all report
// "first". Only show feet for a deliberate, downward, on-foot look.
export function showFirstPersonLegs(p:Player,v:Pick<View,'fpp'|'pitch'>,first:boolean){
  // Below the horizon let the frustum reveal the toes continuously at any FOV.
  return first&&v.fpp&&v.pitch<0&&p.alive&&!p.down&&!p.launched&&!p.car&&
    p.motion==='ground'&&p.aim!=='ads'&&p.task?.kind!=='revive'&&meleePose(p)?.id!=='kick'
}

class MatchScene {
  scene=new T.Scene()
  landscape:Landscape
  sites:Sites
  rides:Rides
  effects:Effects
  private beacon?:DrillBeacon
  people=new Map<string,Pilot>()
  private sandboxRoster:string[]=[]
  private pilotVisibility=new PilotVisibility()
  lib=new Models()
  viewModel=new ViewModel(this.lib)
  constructor(readonly mode:MapId) {
    this.landscape=new Landscape(this.scene,mode)
    this.sites=new Sites(this.scene,mode)
    if(mode==='training')this.scene.add(duelPaint())
    this.rides=new Rides(this.scene,this.lib)
    this.effects=new Effects(this.scene,this.lib)
  }
  update(s:State,camera:T.PerspectiveCamera,p:Player,first:boolean,v:View,dt:number,reflecting:boolean) {
    const groundAnchor=p.motion==='ground'?p:undefined
    // A low view-distance preset must not make a scheduled target disappear.
    // Lift fog gradually near the firing lines, not in the rest of the game.
    let targetDistance=v.distance
    if(s.config.mode==='training')for(const {pad,lanes} of trainingRanges){
      const edge=Math.max(Math.abs(p.x-pad.x)-20,Math.abs(p.z-pad.z)-9)
      if(edge>=15)continue
      const reach=lanes[lanes.length-1][1]*1.6
      targetDistance=Math.max(targetDistance,reach*(1-T.MathUtils.smoothstep(edge,0,15)))
    }
    this.landscape.animate(camera.position,s.time,v.shadows,targetDistance,v.quality==='high',s.config.seed,v.shadowLevel,s,
      groundAnchor)
    this.sites.animate(s,camera.position,dt,v.distance,groundAnchor)
    this.rides.update(s,camera,dt,p.id,first)
    this.effects.update(s,camera,p)
    if(this.mode==='training'&&v.drillTarget){
      if(!this.beacon)this.scene.add(this.beacon=new DrillBeacon())
      this.beacon.show(v.drillTarget)
    }else if(this.beacon)this.beacon.visible=false
    const perspective=Math.tan(camera.fov*Math.PI/360)/.68
    this.pilotVisibility.begin(camera,this.landscape.sun,reflecting)
    if(v.sandbox)retireSandboxPilots(this.people,this.sandboxRoster,s.players)
    // A snapshot can lose a player without replacing the whole scene.
    for(const pilot of this.people.values())pilot.root.visible=false
    for(const player of s.players){
      if(!(player.alive||player.launched)||player.motion==='plane'||player.motion==='drive')continue
      const local=player.id===p.id
      const legsOnly=first&&local
      if(legsOnly&&!showFirstPersonLegs(player,v,first))continue
      const range=camera.position.distanceTo(player)
      if(range>=(player.bot?targetDistance:v.distance)||!local&&!this.pilotVisibility.needed(player))continue
      let pilot=this.people.get(player.id)
      if(!pilot){
        pilot=new Pilot(this.lib,this.mode)
        this.people.set(player.id,pilot)
        this.scene.add(pilot.root)
      }
      pilot.root.visible=true
      pilot.update(player,dt,s.time,range*perspective,s,legsOnly)
    }
  }
  dispose() {
    this.landscape.dispose()
    this.lib.dispose()
    const released=new Set<T.Material>()
    const textures=new Set<T.Texture>()
    const geometries=new Set<T.BufferGeometry>()
    const release=(node:T.Object3D)=>{
      const m=node as T.Mesh<T.BufferGeometry,T.Material>
      if(!m.material) return
      if(node instanceof T.InstancedMesh)node.dispose()
      if(m.geometry&&!geometries.has(m.geometry)){
        geometries.add(m.geometry)
        m.geometry.dispose()
      }
      if(released.has(m.material))return
      released.add(m.material)
      const props=[...Object.values(m.material),...Object.values(m.material.userData)]
      for(const prop of props)if(prop instanceof T.Texture&&!textures.has(prop)){
        textures.add(prop)
        prop.dispose()
      }
      m.material.dispose()
    }
    this.scene.traverse(release)
    this.rides.dispose(release)
    this.scene.clear()
  }
}

export class Renderer {
  private webgl:T.WebGLRenderer
  private effects?:EffectComposer
  private foreground=new Foreground()
  private pipeline=''
  private match?:MatchScene
  private camera=new T.PerspectiveCamera(65,1,.043,2800)
  private offset=1
  private ads=0
  private shoulder=0
  private carry=0
  private leftShoulder=0
  private shoulderHistory:ShoulderHistory={peek:0,aim:0}
  private compressed=false
  private runOut=0
  private stepLead=0
  coverDot:{x:number;z:number}|null=null
  private gliding=0
  private spread=0
  private aerialCamera=new AerialCamera()
  private height=1.66
  private stride=0
  private angle=0
  private observer=''
  private reach=Infinity
  get bearing(){return -this.camera.rotation.y}
  private viewportHeight=1
  get focalLength(){return this.viewportHeight*.5/Math.tan(this.camera.fov*Math.PI/360)}
  private clearEffects(){
    for(const pass of this.effects?.passes??[])pass.dispose()
    this.effects?.dispose()
    this.effects=undefined
    this.pipeline=''
    this.foreground.draw=undefined
  }
  private compose(scene:T.Scene,v:View,w:number,h:number){
    const hdr=this.webgl.extensions.has('EXT_color_buffer_float')
    const premium=hdr&&v.quality==='high'&&v.post
    const key=[premium,v.aa,v.post].join(':')
    if(this.effects&&this.pipeline===key)return this.effects
    this.clearEffects()
    const target=new T.WebGLRenderTarget(w,h,{type:hdr?T.HalfFloatType:T.UnsignedByteType})
    if(premium)target.depthTexture=new T.DepthTexture(w,h)
    const stack=this.effects=new EffectComposer(this.webgl,target)
    stack.addPass(new RenderPass(scene,this.camera))
    const output=new OutputPass()
    if(premium){
      const ao=new SceneOcclusion(scene,this.camera,w,h)
      ao.updateGtaoMaterial({radius:1.35,thickness:.45,samples:8})
      fieldGrade(ao,output)
      stack.addPass(ao)
      stack.addPass(new UnrealBloomPass(new T.Vector2(w,h),.19,.42,.91))
    }
    // Draw the near model after world-space occlusion, before tone mapping.
    stack.addPass(this.foreground)
    if(v.post&&!premium){
      output.material.fragmentShader=output.material.fragmentShader.replace('// color space',`
        float luma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
        gl_FragColor.rgb=mix(vec3(luma),gl_FragColor.rgb,.94);
        gl_FragColor.rgb*=mix(vec3(.94,1.,1.06),vec3(1.045,1.,.944),smoothstep(.16,.77,luma));
        vec2 corner=vUv*(1.-vUv);
        gl_FragColor.rgb*=.89+.115*smoothstep(.0,.045,corner.x*corner.y);
      `)
    }
    stack.addPass(output)
    if(v.aa)stack.addPass(new SmoothEdges())
    this.pipeline=key
    return stack
  }
  private software=false
  prepare(id:MapId,progress:(loaded:number,total:number)=>void){
    return trackAssets(()=>{this.match=new MatchScene(id)},progress)
  }
  constructor(private canvas:HTMLCanvasElement) {
    this.webgl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
    this.software=graphicsInfo(this.webgl.getContext()).kind==='software'
    this.webgl.autoClear=false
    this.webgl.shadowMap.type=T.PCFShadowMap
  }
  private frame(s:State,p:Player,v:View,dt:number) {
    const cam=this.camera
    const ads=p.aim==='ads', vehicle=p.motion==='drive', plane=p.motion==='plane'
    const car=vehicle?s.cars.find(c=>c.id===p.car):undefined
    const passengerAim=!!car&&p.seat>0&&p.aim!=='hip'&&!car.flip
    const interior=car&&v.fpp&&!car.flip
    const falling=p.motion==='fall'||p.motion==='chute'
    const chute=p.motion==='chute'
    // The avatar still interpolates his transform; the local view can follow
    // the most recently simulated turn without waiting for that extra tick.
    const clearance=chute?p.y-landingHeight(s,p.x,p.z,p.y):Infinity
    const aerialView=this.aerialCamera.sample(chute,chute?(v.aerialTurn??p.wing?.turn??0):0,clearance,p.deploy??1,dt,this.observer!==p.id)
    const orbit=plane||vehicle||falling
    const origin=cameraEye(p)
    // The eye for collision switches immediately. Only the rendered pivot
    // follows the same presentation clock as the body and foreground.
    const pose=p.motion==='ground'&&!p.down&&p.task?.kind!=='revive'?clearanceStance(s,p):undefined
    const tilt=p.lean*(1-(pose?.prone??0))
    const lean=leanPose(tilt)
    const viewHeight=pose?1.66*pose.stand+1.10*pose.crouch+.49*pose.prone:origin.y-p.y+lean.lower
    if(this.observer!==p.id)this.shoulderHistory={peek:0,aim:0}
    this.shoulderHistory=rememberShoulder(this.shoulderHistory,tilt,!v.fpp&&!orbit&&p.motion==='ground'&&!p.down,p.aim)
    const left=leftShoulderWeight(v.cameraSide??'follow',tilt,this.shoulderHistory)
    const held=p.slots[p.slot]
    // -1 relaxed, 0 equipped, 1 active hip. Bridge short gaps between
    // individual taps so the camera never pulses on each shot.
    const carry=p.aim!=='hip'||p.motion!=='ground'||p.down?0:
      !held||p.slot>3?-1:!p.task&&!p.sprint&&(p.trigger||p.chain>0&&p.sinceShot<.16)?1:0
    if(this.observer!==p.id){
      this.observer=p.id
      this.reach=Infinity
      this.ads=+ads
      this.shoulder=+(p.aim==='shoulder')
      this.carry=carry
      this.leftShoulder=left
      this.compressed=false
      this.runOut=+p.sprint
      this.stepLead=0
      this.offset=+(orbit||(!v.fpp&&!ads))
      this.height=viewHeight
      this.gliding=+falling
      this.spread=aerialView.opening
    }
    const mods=held?tuning(held):null
    const focus=ads?mods?.ads??1:1
    this.ads=damp(this.ads,+ads,21*focus,dt)
    this.shoulder=damp(this.shoulder,+(p.aim==='shoulder'),16,dt)
    this.carry=damp(this.carry,carry,carry===1?14:9,dt)
    this.leftShoulder=damp(this.leftShoulder,left,24,dt)
    this.offset=damp(this.offset,+(orbit||(!v.fpp&&!ads)),18*focus,dt)
    this.gliding=damp(this.gliding,+falling,10,dt)
    this.spread=aerialView.opening
    this.height=pose?viewHeight:damp(this.height,viewHeight,18,dt)
    // The chase pivot leads a running crouch by a few frames. Start on
    // the accepted first edge, release as the body folds, and never add a
    // second dip on top of a held crouch. Eye, aim and inputs are untouched.
    const strideView=pose&&!v.fpp&&p.aim==='hip'&&p.alive&&!p.task&&!p.launched&&!pose.prone&&!p.lean&&!this.compressed
    const pressing=p.crouchWindow&&p.stance==='crouch'
    const lead=pressing?1:p.stance==='stand'?T.MathUtils.smoothstep(slideCarry(p)/CROUCH_CARRY_SECONDS,.5,.9):0
    this.stepLead=strideView?damp(this.stepLead,.92*lead,lead?16:24,dt):0
    if(pose&&this.stepLead>pose.crouch)this.height=1.66-.56*this.stepLead
    const speed=Math.min(1,Math.hypot(p.vx,p.vz)*.21)
    // Releasing sprint for a short crouch pair should not pump the lens.
    const running=p.sprint||!!(strideView&&p.sprintStop&&speed>.95)
    this.runOut=damp(this.runOut,running?speed:0,9,dt)
    this.stride+=dt*speed*13
    const bounce=pose?1-.37*pose.crouch-.72*pose.prone:1
    const step=p.motion==='ground'&&!(v.fpp&&held?.id==='orb')?Math.sin(this.stride*2)*.014*speed*bounce*(1-this.ads*.78):0
    const sway=focusSway(p,mods?.sway)
    const aerial=aerialPitch(v.pitch,this.spread,v.aerialLookPitch,aerialView.approach)
    const pitch=plane?-.46+v.pitch*.7:vehicle?T.MathUtils.clamp(v.pitch-.21,-1.46,.83):
      lerp(v.pitch+p.recoil+sway.pitch,aerial,this.gliding)
    const yaw=plane ? v.yaw+.46 : v.yaw+aerialView.turn+p.drift+sway.yaw
    cam.rotation.set(pitch,-yaw,0,'YXZ')
    if(p.shock){
      cam.rotateZ(p.shock*.041*Math.sin(s.time*67))
      cam.rotateX(p.shock*.028*Math.cos(s.time*87))
    }
    const center=plane?vec(s.plane):vec(car??p)
    if(!plane) {
      center.x+=lean.head*Math.cos(p.yaw)
      center.z+=lean.head*Math.sin(p.yaw)
      center.y+=(car?.kind==='bike'?1.48:car?.kind==='motorcycle'?1.72:vehicle?2.2:lerp(this.height-lean.lower,1,this.gliding))+step
      if(p.chain&&held&&mods)center.y+=viewPulse(held.id,p.sinceShot)*mods.shake
    }
    if(p.motion==='ground')fitPivot(s,origin,center)
    const {back:aerialBack,lift}=aerialArm(cam.aspect,pitch,this.spread,aerialView.approach)
    const displacement=orbit?new T.Vector3(0,0,plane?Math.max(28,24/cam.aspect):car?.kind==='bike'?Math.max(3.8,2.55/cam.aspect):car?.kind==='motorcycle'?Math.max(4.65,2.65/cam.aspect):vehicle?7:lerp(2.55,aerialBack,this.gliding)):
      followArm(cam.aspect,v.fov,pitch,this.height,this.shoulder,this.leftShoulder,this.runOut,this.carry,tilt,pose)
    if(!orbit)displacement.z=lerp(displacement.z,aerialBack,this.gliding)
    if(!vehicle&&!plane)displacement.y+=lift*this.gliding
    displacement.multiplyScalar(this.offset).applyQuaternion(cam.quaternion)
    if(p.motion==='swim'&&this.offset>0){
      // Pitch and the sprint extension must not dip the chase camera through
      // the surface. Sweep the adjusted arm below, rather than moving the
      // camera after collision. As the eye dives, let both cross together.
      const gap=Math.abs(center.y)
      if(center.y*displacement.y<=0){
        const travel=Math.max(0,gap-.14)
        displacement.y=T.MathUtils.clamp(displacement.y,-travel,travel)
      }else displacement.y*=T.MathUtils.smoothstep(gap,0,.4)
      // At steep pitch the vertical clamp can collapse or even reverse
      // the arm. Preserve rear reach along yaw, fading it out for FPP.
      const x=-Math.sin(yaw),z=Math.cos(yaw)
      const push=Math.max(0,.9*this.offset-(x*displacement.x+z*displacement.z))
      displacement.x+=x*push
      displacement.z+=z*push
    }
    let distance=displacement.length()
    if(!orbit&&distance>.01){
      distance=this.reach=cameraReach(s,center,displacement,this.reach,dt)
    }else if(distance>.01&&!plane){
      this.reach=Infinity
      const limit=trace(s,center,displacement.clone().add(center),.11)
      distance=Math.max(0,Math.min(distance,limit-.065))
    }else this.reach=Infinity
    cam.position.copy(center).add(displacement.setLength(distance))
    this.compressed=!orbit&&!v.fpp&&!ads&&compressedView(distance,this.compressed)
    // Converge at a fixed distance. Using the nearest surface here would
    // turn the camera as the center ray crosses an edge during a strafe.
    let contact=null
    if(!orbit&&distance>.01&&this.gliding<.05) {
      const ray=cam.getWorldDirection(new T.Vector3())
      cam.lookAt(center.clone().addScaledVector(ray,42))
      if(!v.fpp&&!ads&&!this.compressed&&p.motion==='ground'&&p.alive&&!p.down&&held&&p.slot<=3){
        contact=coverContact(s,center,ray,cam)
      }
    }
    // Stay inside the cabin rather than looking through the car when a wall blocks the chase camera.
    const inside=car&&!car.flip&&(interior||distance<1.85||passengerAim||clipsBuggy(car,cam.position))
    if(passengerAim){
      cam.position.copy(eye(p))
      cam.rotation.set(p.pitch+p.recoil,-p.yaw-p.drift,0,'YXZ')
    }else if(car&&inside){
      const rotation=new T.Euler(car.pitch??0,-car.yaw,car.roll??0,'YXZ')
      cam.position.copy(cabinView(p.seat,car.kind)).applyEuler(rotation).add(vec(car))
      cam.rotation.copy(rotation)
      const look=cabinLook(car,p.seat,yaw,v.pitch)
      cam.rotateY(-look.yaw)
      cam.rotateX(look.pitch)
    }
    // A small head tilt about the viewing axis only. Keep the horizon level
    // in third person and never move the eye point to create the tilt.
    if(v.fpp&&p.motion==='ground'&&p.lean)cam.rotateZ(lean.roll*.115*(1-this.ads)*(1-this.offset))
    const zoom=vehicle&&!passengerAim?1:lerp(1,Math.max(1.2,focusZoom(p,v.zoom)),this.ads)+this.shoulder*.22
    const target=inside?v.fov:(orbit?66:v.fov)+(running?4:0)+Math.min(5,Math.abs(car?.speed??0)*.3)
    this.angle=this.angle?damp(this.angle,target,13,dt):target
    cam.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(this.angle)*.5)/zoom))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    return {first:!!inside||this.compressed||distance<.68&&!orbit,contact}
  }
  render(s:State,p:Player,v:View,dt:number) {
    const {webgl,canvas,camera}=this
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
    const cap=this.software&&v.quality!=='high'?Math.min(1,980/w):v.quality==='high'?1.75:1.2
    const ratio=Math.min(devicePixelRatio,cap)*v.scale
    const W=Math.max(1,Math.floor(w*ratio)),H=Math.max(1,Math.floor(h*ratio))
    if(canvas.width!==W||canvas.height!==H){
      webgl.setSize(W,H,false)
      this.effects?.setSize(W,H)
    }
    if(!this.match||this.match.mode!==mapId(s.config)){
      this.clearEffects()
      this.match?.dispose()
      this.match=new MatchScene(mapId(s.config))
    }
    webgl.shadowMap.enabled=v.shadows
    webgl.toneMapping=v.post?T.ACESFilmicToneMapping:T.NoToneMapping
    webgl.toneMappingExposure=1.08
    this.viewportHeight=h
    camera.aspect=w/h
    const elapsed=Math.min(dt,.16)
    const {first,contact}=this.frame(s,p,v,elapsed)
    this.match.landscape.environment(webgl,v.quality!=='low')
    const reflecting=this.match.landscape.willReflect(webgl,camera,v.quality==='high',s.time)
    this.match.update(s,camera,p,first,v,elapsed,reflecting)
    const helmet=contact&&this.match.people.get(p.id)?.helmet
    this.coverDot=contact&&helmet?coverMarker(s,camera,contact,helmet,h):null
    if(reflecting)this.match.landscape.reflect(webgl,camera,v.quality==='high',s.time,true)
    webgl.clear()
    const draw=first&&(p.motion!=='drive'||p.aim!=='hip')?()=>this.match!.viewModel.render(webgl,p,camera.aspect,this.ads,elapsed,s.time,s,camera,this.match!.scene,this.match!.landscape.sun):undefined
    if(v.post||v.aa){
      const composer=this.compose(this.match.scene,v,W,H)
      this.foreground.draw=draw
      composer.render(elapsed)
    }else{
      if(this.effects)this.clearEffects()
      webgl.render(this.match.scene,camera)
      draw?.()
    }
  }
  project(point:Vec) {
    const p=vec(point).project(this.camera)
    return p.z>1||p.z< -1?null:{x:p.x*.5+.5,z:.5-p.y*.5}
  }
  dispose() {
    this.clearEffects()
    this.match?.dispose()
    this.webgl.dispose()
  }
}

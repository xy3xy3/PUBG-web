import {listeningPad,practiceFootstep} from './movementCourse.js'
import {mapId, submerged, eye, trace, type Effect, type Player, type State, type Vec } from '@rift/game'
import {fakePinCues,footMaterial,hitCues,reloadCues,stepCues,toolDrawCues,type Burst} from './fieldAudio.js'
import {stepLayer,stepTransmission,type StepLayer} from './spatialSteps.js'
import {vehicleMix,type VehicleVoice} from './vehicleAudio.js'
import {monsoonAmbience,monsoonShelter,monsoonWater,type MonsoonWater} from './monsoonAudio.js'
import {forecast} from './scene/weather.js'
import {cycleCues,shotCues,spriteSeconds,supplyNotes} from './shotCues.js'

const distance = (a: Vec, b: Vec) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
const pitch: Record<string, number> = {
  bolt:220, pulse:164, flux:280, arc:138, storm:99, scatter:85, surge:110,
  helix:194,forge:126,vectora:305,drift:241,prism:169,zenith:88,frost:106,atlas:116,nova:152,relay:210,echo:178
}
const vary = () => Math.random()*.16+.92

// Reuse one decoded sprite across matches. Each item has two adjacent takes.
let shotBuffer:AudioBuffer|undefined
let loadingShots=false
let retryAt=0
async function loadShots(c:AudioContext) {
  if (shotBuffer || loadingShots || performance.now()<retryAt) return
  loadingShots=true
  try {
    const response=await fetch(new URL('./shots.mp3',import.meta.url),{cache:retryAt?'reload':'default'})
    if (!response.ok)throw Error('Audio unavailable')
    const buffer=await c.decodeAudioData(await response.arrayBuffer())
    if(Math.abs(buffer.duration-spriteSeconds)>.1)throw Error('Incomplete audio')
    shotBuffer=buffer
  } catch {
    retryAt=performance.now()+5000
  } finally {
    loadingShots=false
  }
}

function target(param: AudioParam, value: number, t: number, tau=.045) {
  param.setTargetAtTime(value,t,tau)
}

function noise(c: AudioContext, seconds: number, decay=0) {
  const buffer=c.createBuffer(2, Math.floor(c.sampleRate*seconds),c.sampleRate)
  for(let channel=0;channel<2;channel++) {
    const data=buffer.getChannelData(channel)
    for(let n=0;n<data.length;n++) data[n]=(Math.random()*2-1)*(decay ? (1-n/data.length)**decay : 1)
  }
  return buffer
}

// The practice player needs the same short cues but no weather, streaming
// assets, ambient loops or live listener state.
class Foley {
  readonly c=new AudioContext({latencyHint:'interactive'})
  protected hiss=noise(this.c,2)

  protected burst(out:AudioNode, time:number, duration:number, hz:number, gain:number, endHz?:number) {
    const envelope=new GainNode(this.c,{gain:0})
    envelope.connect(out)
    envelope.gain.setValueAtTime(0,time)
    envelope.gain.linearRampToValueAtTime(gain,time+.003)
    envelope.gain.exponentialRampToValueAtTime(.0001,time+duration)
    if (endHz) {
      const osc=new OscillatorNode(this.c,{type:'triangle',frequency:hz})
      osc.frequency.setValueAtTime(hz,time)
      osc.frequency.exponentialRampToValueAtTime(endHz,time+duration)
      osc.connect(envelope)
      osc.start(time)
      osc.stop(time+duration)
    } else {
      const src=new AudioBufferSourceNode(this.c,{buffer:this.hiss,loop:true})
      const filter=new BiquadFilterNode(this.c,{type:'lowpass',frequency:hz})
      src.connect(filter).connect(envelope)
      src.start(time,Math.random())
      src.stop(time+duration)
    }
  }

  protected foley(out:AudioNode,time:number,cues:readonly Burst[],gain=1){
    const speed=vary()
    for(const a of cues)this.burst(out,time+a.at,a.seconds,a.hz*speed,a.gain*gain,a.end)
  }

  footstep(out:AudioNode,t:number,layer:StepLayer,cues:readonly Burst[],volume:number,range=0){
    const {gain,cutoff,resonance}=stepTransmission[layer]
    const frequency=cutoff||(range>20?Math.max(1400,125000/range):0)
    if(frequency){
      const low=new BiquadFilterNode(this.c,{type:'lowpass',frequency,Q:0})
      low.connect(out)
      out=low
    }
    this.foley(out,t,cues,volume*gain)
    if(resonance){
      const {at,seconds,hz,gain,end}=resonance
      this.burst(out,t+at,seconds,hz*vary(),volume*gain,end)
    }
  }
}

class Mixer extends Foley {
  readonly master=new GainNode(this.c,{gain:0})
  private damp=new BiquadFilterNode(this.c,{type:'lowpass',frequency:19000})
  private world=new GainNode(this.c,{gain:1})
  private ambient=new GainNode(this.c)
  private wind=this.loop(600,undefined,70,this.ambient)
  private rain=this.loop(5600,undefined,70,this.ambient)
  private surf=this.loop(1200,undefined,70,this.ambient)
  private foliage=this.loop(1750,undefined,70,this.ambient)
  private stream=this.loop(1040,undefined,70,this.ambient)
  private jungleWater?:{x:number;z:number;sample:MonsoonWater}
  private nextBird=0
  private cabin=this.vehicleLoops()
  private traffic=this.vehicleLoops()
  private ring=this.loop(4800,'sine',3100)
  private storm=this.loop(950,'triangle',74)
  private timer=this.loop(6100)
  private current=this.loop(1500,'sawtooth',96)
  private lastEvent=0
  private alternate=new Set<string>()
  private steps=new Map<string,number>()
  private lastState:State['phase']|null=null
  private lastTool=''
  private lastMotion:Player['motion']|null=null
  private lastTime=-Infinity
  private lessonBeat=-1

  constructor() {
    super()
    void loadShots(this.c)
    this.ambient.connect(this.damp)
    const limiter=new DynamicsCompressorNode(this.c,{threshold:-13,knee:8,ratio:10,attack:.002,release:.15})
    this.world.connect(this.damp).connect(this.master).connect(limiter).connect(this.c.destination)
    const space=new ConvolverNode(this.c,{buffer:noise(this.c,.72,4)})
    this.world.connect(space).connect(new GainNode(this.c,{gain:.25})).connect(this.damp)
  }

  private loop(filter: number, type?: OscillatorType, hz=70, bus:AudioNode=this.world) {
    const gain=new GainNode(this.c,{ gain:0 })
    const low=new BiquadFilterNode(this.c,{type:'lowpass', frequency:filter})
    const src=type ? new OscillatorNode(this.c,{type,frequency:hz}) :
      new AudioBufferSourceNode(this.c,{buffer:this.hiss, loop:true})
    src.connect(low).connect(gain).connect(type==='sine' ? this.master : bus)
    src.start()
    return {gain:gain.gain, frequency:src instanceof OscillatorNode ? src.frequency : low.frequency}
  }

  private vehicleLoops(){
    const engine=new StereoPannerNode(this.c),road=new StereoPannerNode(this.c)
    engine.connect(this.world)
    road.connect(this.world)
    const motor=this.loop(190,'sawtooth',70,engine)
    const rumble=this.loop(175,undefined,70,engine)
    const tires=this.loop(500,undefined,70,road)
    return (voice:VehicleVoice,t:number,plane=false)=>{
      target(engine.pan,voice.enginePan,t)
      target(road.pan,voice.roadPan,t)
      target(motor.frequency,plane?48:voice.hz,t)
      // Short de-click on ignition cut; road noise isn't on the motor bus.
      const tau=voice.engine||plane?.045:.008
      target(motor.gain,plane?.11:.13*voice.engine,t,tau)
      target(rumble.gain,plane?.52:.39*voice.engine,t,tau)
      target(tires.gain,voice.rolling,t)
      target(tires.frequency,voice.cutoff,t,.08)
    }
  }

  private spatial(v:Vec,reach:number) {
    const spatial=new PannerNode(this.c,{
      panningModel:'equalpower',distanceModel:'inverse',refDistance:reach,
      positionX:v.x,positionY:v.y,positionZ:v.z
    })
    spatial.connect(this.world)
    return spatial
  }

  // Local feedback stays centred; world effects attenuate and lose treble behind geometry.
  private at(s:State,p:Player,v:Vec,reach=5):AudioNode {
    const origin=eye(p)
    const d=distance(origin,v)
    const spatial=this.spatial(v,reach)
    const blocked=d>2 && trace(s,origin,v)<d-.3
    if (blocked || d>20) {
      const low=new BiquadFilterNode(this.c,{ type:'lowpass',frequency:blocked?680:Math.max(1400,125000/d) })
      low.connect(spatial)
      return low
    }
    return spatial
  }

  private play(s:State,p:Player,e:Effect) {
    const me=e.owner===p.id
    const d=distance(p,e)
    const t=this.c.currentTime
    if (e.kind==='hit') {
      if (e.target===p.id) {
        this.foley(this.world,t,hitCues(e))
      } else if (me) this.burst(this.world,t,.09,1300,.085,790)
      return
    }
    if (e.kind==='kill' && me) {
      this.burst(this.world,t,.2,720,.12,1020)
      this.burst(this.world,t+.075,.26,1440,.07,1290)
      return
    }
    if (d>175 || e.kind==='impact' && d>18 || e.kind==='pickup' && !me) return
    const out=me && e.kind!=='mist' && e.kind!=='impact' && e.kind!=='blast' && e.kind!=='bounce' ? this.world : this.at(s,p,e,e.kind==='blast'?12:5)
    const start=t+(me ? 0 : d/430)
    switch(e.kind) {
      case 'mist':
        this.burst(out,start,.94,2150,.34)
        break
      case 'orbEcho':
        this.burst(out,start,.27,330,.18,990)
        this.burst(out,start+.04,.38,660,.11,1320)
        break
      case 'orbBloom':
        this.burst(out,start,.47,830,.33,246)
        this.burst(out,start+.05,.61,1245,.19,370)
        break
      case 'pin_pull':
        this.burst(out,start,.065,5500,.21)
        this.burst(out,start+.036,.16,2450,.074,1880)
        this.burst(out,start+.087,.12,3460,.048,2680)
        break
      case 'pin_reset':
        this.foley(out,start,fakePinCues)
        break
      case 'spoon_release':
        this.burst(out,start,.105,4000,.36)
        this.burst(out,start+.013,.14,960,.18,260)
        break
      case 'bounce': {
        const weight=Math.min(1,(e.value??0)/12)
        this.burst(out,start,.18,1250,.33*weight)
        this.burst(out,start,.106,590*vary(),.18*weight,210)
        break
      }
      case 'bodyContact':
        this.burst(out,start,.14,120,.36*Math.min(1,(e.value??0)/17),62)
        break
      case 'crash': {
        const force=Math.min(1,(e.value??9)/17)
        this.burst(out,start,.41,96,.87*force,38)
        this.burst(out,start,.42,1670,.68*force)
        this.burst(out,start+.033,.21,487,.27*force,175)
        break
      }
      case 'shot': {
        const id=e.item??''
        const takes=shotCues.get(id)
        const v=e.value??1
        if (shotBuffer && takes) {
          const second=this.alternate.has(id)
          if (second) this.alternate.delete(id)
          else this.alternate.add(id)
          const cue=takes[Number(second)]
          const src=new AudioBufferSourceNode(this.c,{buffer:shotBuffer,playbackRate:cycleCues.has(id)?1:.975+Math.random()*.05})
          if (v<1) {
            const low=new BiquadFilterNode(this.c,{type:'lowpass',frequency:5100*v})
            src.connect(low).connect(new GainNode(this.c,{gain:v})).connect(out)
          } else src.connect(out)
          src.start(start,cue.offset,cue.duration)
          break
        }
        const note=supplyNotes.get(id)
        if(note){
          const second=this.alternate.has(id)
          if(second)this.alternate.delete(id)
          else this.alternate.add(id)
          const hz=note*(second?1.04:1)
          this.burst(out,start,.074,hz*12,.52*v,hz*3)
          this.burst(out,start+.01,.22,hz*1.5,.41*v,hz*.7)
          this.burst(out,start+.032,.14,hz*4,.18*v,hz*3)
          break
        }
        const root=(pitch[id]??150)*vary()
        this.burst(out,start,.085,5100*v,.76*v)
        this.burst(out,start,.24,root,.55*v,root*.27)
        this.burst(out,start+.021,.38,930,.54*v)
        if (me) this.burst(out,start+.095,.065,4700,.09)
        break
      }
      case 'blast':
        if (e.item==='smoke') this.burst(out,start,1.4,2500,.44)
        else {
          this.burst(out,start,.34,2900,1.1)
          this.burst(out,start,.77,125,.94,26)
          this.burst(out,start+.04,1.2,430,1.7)
        }
        break
      case 'impact':
        if(e.surface==='pan'){
          // A short, spatial two-tone ring instead of the default dull impact.
          this.burst(out,start,.032,5100,.22)
          this.burst(out,start,.41,1052,.12,1025)
          this.burst(out,start+.002,.23,2181,.056,2162)
          break
        }
        this.burst(out,start,.14,3200,.24)
        this.burst(out,start,.12,640*vary(),.075,280)
        break
      case 'cycle': {
        const cue=cycleCues.get(e.item??'')
        if(shotBuffer&&cue){
          const src=new AudioBufferSourceNode(this.c,{buffer:shotBuffer})
          src.connect(out)
          src.start(start+.16,cue.offset,cue.duration)
          break
        }
        this.burst(out,start+.18,.23,3400,.15)
        this.burst(out,start+.28,.11,600,.11,170)
        this.burst(out,start+.77,.16,1800,.18)
        this.burst(out,start+.91,.12,350,.14,130)
        break
      }
      case 'reload':
        this.foley(out,start,reloadCues(e.item))
        break
      case 'land': case 'jump': case 'door': case 'throw':
        this.burst(out,start,.29,800,.41)
        this.burst(out,start,.19,e.kind==='door'?84:127,.19,45)
        break
      case 'pickup': case 'revive':
        this.burst(out,start,.14,480,.06,930)
        this.burst(out,start+.04,.12,2900,.1)
    }
  }

  private footfalls(s:State,p:Player) {
    const pad=listeningPad(s,p)
    const beat=Math.floor(s.time/.43)
    if(pad&&beat!==this.lessonBeat){
      this.lessonBeat=beat
      const v=practiceFootstep(p,pad,beat)
      this.footstep(this.spatial(v,2),this.c.currentTime,stepLayer(s,p,v),stepCues[footMaterial(s,v)],1,distance(eye(p),v))
    }
    for (const v of s.players) {
      if (!v.alive || distance(p,v)>24 || (v.motion!=='ground' && v.motion!=='swim')) continue
      const speed=Math.hypot(v.vx,v.vz)
      if (speed<.95 || (this.steps.get(v.id)??-1)>s.time) continue
      this.steps.set(v.id,s.time+Math.max(.24,1.56/speed))
      const local=v.id===p.id
      const vol=Math.min(1,speed/5)*(v.stance==='prone'?.45:v.stance==='crouch'?.66:1)
      const cues=stepCues[footMaterial(s,v)]
      if(local)this.foley(this.world,this.c.currentTime,cues,vol)
      else this.footstep(this.spatial(v,2),this.c.currentTime,stepLayer(s,p,v),cues,vol,distance(eye(p),v))
    }
  }

  private updateMonsoon(s:State,p:Player,origin:Vec,rain:number,t:number,audible:boolean){
    const active=s.phase==='playing'&&p.motion!=='plane'&&p.motion!=='fall'&&p.motion!=='chute'
    if(active&&(!this.jungleWater||Math.hypot(this.jungleWater.x-p.x,this.jungleWater.z-p.z)>3)){
      this.jungleWater={x:p.x,z:p.z,sample:monsoonWater(p.x,p.z)}
    }
    const wet=this.jungleWater?.sample??{near:0,open:0}
    const cover=active&&monsoonShelter(s,origin)
    const voice=monsoonAmbience({cover,water:wet,y:origin.y,
      rain,active,immersed:submerged(p),insideVehicle:!!p.car})
    target(this.foliage.gain,voice.forest*(.81+.19*Math.sin(1.23*t)),t,.55)
    target(this.stream.gain,voice.stream,t,.55)
    target(this.surf.gain,voice.surf*(.84+.16*Math.sin(.92*t)),t,.55)
    target(this.rain.gain,voice.rain,t,.29)
    target(this.rain.frequency,voice.rainCutoff,t,.20)
    if(t>=this.nextBird){
      this.nextBird=t+6+Math.random()*9
      if(audible&&voice.chirps>.24){
        // Very quiet, infrequent original two-note cue; no audio assets.
        const peak=1800+Math.random()*440
        const side=new StereoPannerNode(this.c,{pan:(Math.random()-.5)*1.3})
        side.connect(this.ambient)
        const start=t+.02
        this.burst(side,start,.115,peak*.83,.016*voice.chirps,peak)
        this.burst(side,start+.145,.14,peak,.010*voice.chirps,peak*.69)
        const tail=new ConstantSourceNode(this.c,{offset:0})
        tail.connect(side)
        tail.onended=()=>side.disconnect()
        tail.start(start)
        tail.stop(start+.34)
      }
    }
    return cover?.39:p.car?.53:1
  }

  update(s:State,p:Player,volume:number,bearing:number,effects:number,ambient:number) {
    if(!shotBuffer&&!loadingShots&&volume>0&&effects>0&&performance.now()>=retryAt)void loadShots(this.c)
    const t=this.c.currentTime
    const listener=this.c.listener, origin=eye(p)
    listener.positionX.value=origin.x
    listener.positionY.value=origin.y
    listener.positionZ.value=origin.z
    listener.forwardX.value=Math.sin(bearing)
    listener.forwardZ.value=-Math.cos(bearing)
    target(this.master.gain,Math.max(0,Math.min(1,volume)),t)
    target(this.ambient.gain,ambient,t)
    target(this.world.gain,effects,t)
    const stun=Math.max(p.flash,p.ringing??0)
    const muffled=stun>.1 || submerged(p)
    target(this.damp.frequency,muffled ? 450 : 19000,t,muffled?.015:.16)
    target(this.ring.gain,Math.min(.04,stun*.015)*effects,t)
    target(this.timer.gain,p.task?.kind==='cook'&&p.task.armed?.042+.013*Math.sin(t*43):0,t)
    target(this.current.gain,s.areas.some(a=>a.kind==='rift'&&distance(p,a)<=a.radius)?.055+.025*Math.sin(t*44):0,t)
    const flight=p.motion==='plane', chute=p.motion==='chute'
    const map=mapId(s.config),rain=forecast(map,s.config.seed,s.time).rain
    let windShelter=1
    if(map==='sanhok')windShelter=this.updateMonsoon(s,p,origin,rain,t,volume>0&&ambient>0)
    else {
      target(this.foliage.gain,0,t,.22)
      target(this.stream.gain,0,t,.22)
      target(this.rain.frequency,5600,t,.20)
      target(this.rain.gain,rain*(p.car?.018:.048),t,.25)
      target(this.surf.gain,p.motion==='swim'?.21:origin.y<5?.037:.01,t)
    }
    const airspeed=Math.hypot(p.vx,p.vy,p.vz)
    target(this.wind.frequency,p.motion==='fall'?440+airspeed*23:chute?480+airspeed*20:600,t,.16)
    target(this.wind.gain,p.motion==='fall'?.16+airspeed*.006:chute?.12+airspeed*.009:(.07+.02*Math.sin(.5*t))*windShelter,t,.13)
    const outside=s.config.mode==='br' && p.alive && !!p.zoneExposure
    target(this.storm.gain,outside?.09+.045*Math.sin(t*7):0,t)
    const mix=vehicleMix(s,p,bearing)
    this.cabin(mix.cabin,t,flight)
    this.traffic(mix.outside,t)
    if (s.time<this.lastTime-.5) { this.lastEvent=0; this.lastTool='';this.steps.clear() }
    this.lastTime=s.time
    for (const e of s.events) if (e.id>this.lastEvent) {
      this.lastEvent=e.id
      if (s.time-e.time<.45 && volume>0 && effects>0) this.play(s,p,e)
    }
    const tool=p.alive&&!p.down&&(p.slot===4||p.slot===5)?(p.slot===4?p.slots[4]?.id??'':p.throwable):''
    if(tool&&tool!==this.lastTool&&s.phase==='playing'&&volume>0)
      this.foley(this.world,t,toolDrawCues)
    this.lastTool=tool
    if (s.phase==='playing' && volume>0) this.footfalls(s,p)
    if (this.lastMotion==='fall' && chute) this.burst(this.world,t,.64,1650,.66)
    if (s.phase==='over' && this.lastState!=='over') {
      const tones=s.winner===p.team ? [220,330,440,550] : [220,165,110]
      tones.forEach((f,n)=>this.burst(this.world,t+n*.14,.94,f,.14,f))
    }
    this.lastMotion=p.motion
    this.lastState=s.phase
  }
}

export class Sound {
  private mixer?:Mixer
  private preview?:AbortController

  // Centre every practice example at the same apparent range. Don't move
  // the real listener, advance the cadence, or unmute the live game bus.
  async previewFootsteps(s:State,listener:Player,source:Player,volume:number):Promise<void>{
    this.preview?.abort()
    if(!(volume>0)||!Number.isFinite(volume))throw Error('Preview muted')
    if(typeof AudioContext==='undefined')throw Error('Web Audio unavailable')
    const live=this.mixer, voice=live??new Foley()
    const {c}=voice
    const bus=new GainNode(c,{gain:Math.min(1,volume)*.5,channelCount:1,channelCountMode:'explicit'})
    const preview=this.preview=new AbortController()
    let timeout=0
    try{
      await new Promise<void>((resolve,reject)=>{
        // A browser may leave resume() pending if playback was blocked.
        timeout=window.setTimeout(()=>reject(Error('Preview timed out')),3000)
        preview.signal.addEventListener('abort',()=>{
          bus.disconnect()
          reject(Error('Preview stopped'))
        },{once:true})
        const schedule=()=>{
          if(this.preview!==preview)return
          if(c.state!=='running')throw Error('Audio context unavailable')
          const layer=stepLayer(s,listener,source),cues=stepCues[footMaterial(s,source)]
          bus.connect(c.destination)
          const t=c.currentTime+.015
          for(let i=0;i<3;i++)voice.footstep(bus,t+.38*i,layer,cues,1)
          // Complete on the audio clock, not a wall timer racing playback.
          const tail=new ConstantSourceNode(c,{offset:0})
          tail.connect(bus)
          tail.onended=()=>resolve()
          tail.start(t)
          tail.stop(t+1.1)
        }
        if(c.state==='running')schedule()
        else void c.resume().then(schedule).catch(reject)
      })
    }finally{
      window.clearTimeout(timeout)
      bus.disconnect()
      if(this.preview===preview)this.preview=undefined
      if(!live&&c.state!=='closed')await c.close()
    }
  }

  start() {
    if (!window.AudioContext) return
    this.mixer ??= new Mixer()
    if (this.mixer.c.state==='suspended') void this.mixer.c.resume()
  }
  update(s:State,p:Player,volume:number,bearing=p.yaw,effects=1,ambient=1) {
    this.mixer?.update(s,p,volume,bearing,effects,ambient)
  }
  stop() {
    this.preview?.abort()
    if (!this.mixer) return
    const {master,c}=this.mixer
    target(master.gain,0,c.currentTime,.01)
    window.setTimeout(()=>void c.close(),70)
    this.mixer=undefined
  }
}

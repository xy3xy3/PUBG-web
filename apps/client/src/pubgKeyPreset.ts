import {assign,keys,share,type Behavior,type Key,type Prefs} from './controls.js'

// Creator's PC profile, not PUBG's factory settings. Unsupported actions
// are not mapped to similar-looking controls that do something different.
// https://www.bilibili.com/video/BV1RpL9zcE7p/
const tutorial:Partial<Record<Key,[string,Behavior]>>={
  vault:['ControlLeft','tap'],jump:['Space','tap'],walk:['AltLeft','hold'],
  leanL:['KeyQ','hold'],leanR:['KeyE','hold'],crouch:['KeyC','toggle'],prone:['KeyZ','toggle'],
  ads:['Mouse2','hold'],shoulder:['Mouse4','hold'],free:['Mouse3','hold'],
  slot1:['Digit3','tap'],slot3:['Digit2','tap'],slot2:['Digit1','tap'],
  selectFlash:['Digit4','tap'],selectFrag:['Digit5','tap'],selectSmoke:['Digit6','tap'],
  selectFire:['KeyT','tap'],selectRift:['Digit7','tap'],
  useAid:['KeyG','tap'],useDrink:['KeyH','tap'],useBandage:['KeyY','tap'],useMed:['KeyU','tap'],
  holster:['KeyX','tap'],pov:['KeyV','tap'],sprint:['ShiftLeft','hold'],map:['KeyM','tap']
}

const fallback:Partial<Record<Key,string[]>>={
  slot4:['Digit8','Numpad8'],slot5:['Digit9','Numpad9'],cycle:['KeyL','Numpad1'],
  toss:['KeyO','Numpad2'],seat:['Comma','Numpad3'],heal:['BracketLeft','Numpad4'],
  boost:['BracketRight','Numpad5']
}

export function pubgKeyboardPreset(prefs:Prefs):Prefs{
  const p=structuredClone(prefs)
  p.aimStyle='separate'
  // A custom separate focus key would intercept Shift's normal dual use.
  // Blank focus inherits sprint. The UI backs up the original profile.
  p.bind.focus.keys=['','']
  for(const action of keys){
    const entry=tutorial[action]
    if(!entry)continue
    const [code,behavior]=entry
    assign(p,action,0,code)
    p.bind[action].behavior=behavior
    // Do not also keep a shared Space secondary on climb.
    if(action==='vault')p.bind[action].keys=p.bind[action].keys.map(k=>k==='Space'?'':k)
  }
  // The tutorial uses direct vehicle seats. Preserve the previous
  // passenger shortcut as a secondary when it does not conflict.
  assign(p,'seat1',0,'Shift+KeyW')
  assign(p,'seat1',1,'Shift+KeyS')
  p.bind.seat1.behavior='tap'
  for(const [action,code] of [['seat2','KeyE'],['seat3','KeyQ']] as const){
    const alternative=p.bind[action].keys.find(k=>k&&k!==code)
    assign(p,action,0,code)
    p.bind[action].behavior='tap'
    if(alternative)assign(p,action,1,alternative)
  }
  for(const action of keys){
    if(p.bind[action].keys.some(Boolean)||!prefs.bind[action].keys.some(Boolean))continue
    const free=fallback[action]?.find(code=>keys.every(k=>share(action,k)||!p.bind[k].keys.includes(code)))
    if(free)assign(p,action,0,free)
  }
  return p
}

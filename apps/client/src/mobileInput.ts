// Choose once on entry; rotating a phone or resizing a desktop window must
// not destroy active pointer captures. Touch support alone is not phone UI.
type Device={points:number;ua:string;platform:string;coarse:boolean;mobileViewport:boolean}
export function handheld(d:Device){
  if(!d.points)return false
  // iPadOS can advertise desktop Safari, even with a trackpad attached.
  if(d.platform==='MacIntel'&&d.points>1)return true
  if(/Android|iPhone|iPad|iPod|Mobile|Silk\//i.test(d.ua))return true
  // A mobile viewport can have a desktop UA (e.g. request-desktop-site).
  return d.coarse&&d.mobileViewport&&!/Windows NT|CrOS/i.test(d.ua)
}

export function touchMode(){
  return handheld({
    points:navigator.maxTouchPoints,ua:navigator.userAgent,platform:navigator.platform,
    coarse:matchMedia('(pointer: coarse)').matches,mobileViewport:'onorientationchange' in window
  })
}

export function thumbstick(dx:number,dy:number,width:number){
  const limit=width*.34,dist=Math.hypot(dx,dy),dead=limit*.1
  if(dist<=dead)return {x:0,z:0,limit,sprint:false}
  const scale=Math.min(1,(dist-dead)/(limit-dead))/dist
  return {x:dx*scale,z:-dy*scale,limit,sprint:-dy>limit*1.48&&-dy>Math.abs(dx)}
}

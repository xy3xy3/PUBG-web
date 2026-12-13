// Keep the collar below the head on both sides. The left pose tucks the
// elbow and shifts less weight through the hips than the right pose.
export function leanPose(lean:number){
  const tuck=Math.max(0,-lean)
  const reach=Math.max(0,lean)
  return {
    head:.49*reach-.38*tuck,
    lower:.115*reach+.086*tuck,
    hip:.122*reach-.052*tuck,
    chest:.32*reach-.19*tuck,
    arm:.34*reach-.115*tuck,
    armWidth:.296-.084*tuck,
    roll:.44*tuck-.52*reach
  }
}

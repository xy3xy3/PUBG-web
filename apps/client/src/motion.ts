export const motionModes=['system','reduce','full'] as const
export type MotionMode=typeof motionModes[number]
export const reduceMotion=(mode:MotionMode,system:boolean)=>mode==='system'?system:mode==='reduce'

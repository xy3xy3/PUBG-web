import {Batch,hoop,oval,padded,soft} from './geometry.js'

// A little orrery: three orbital bands, two grip pads and a floating aqua core.
// The same mesh is used on the rack, between the hands and in first person.
export function bloomModel(){
  const b=new Batch()
  const violet=0x503a82,indigo=0x202139,brass=0xffbb62,aqua=0x67f6fc
  b.part(padded,indigo,0,.02,-.12,.085,.066,.42)
  for(const z of [0,-.25]){
    b.part(soft,violet,0,-.03,z,.063,.155,.085)
    for(const y of [-.088,-.045,.011])b.part(soft,brass,0,y,z,.068,.014,.088)
  }
  b.part(oval,0x1d92c5,0,.091,-.135,.132,.132,.132)
  b.part(hoop,aqua,0,.091,-.135,.149,.149,.149,0,.26,.1)
  b.part(hoop,brass,0,.091,-.135,.245,.245,.165,0,1.29,.06)
  b.part(hoop,violet,0,.091,-.135,.264,.264,.204,.5,-.57)
  b.part(hoop,aqua,0,.091,-.135,.223,.223,.12,1.22,.3)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    b.part(oval,i%2?brass:aqua,.11*Math.sin(a),.091+.095*Math.cos(a),-.135+.06*Math.cos(a),.036,.036,.036)
  }
  return b
}

// Keep sample ordering/scoring independent of rendering and device audio.
export const footstepAnswers=['wall','above','stairs'] as const
export type FootstepAnswer=typeof footstepAnswers[number]
export type FootstepResult={expected:FootstepAnswer;answer:FootstepAnswer}

export class FootstepQuiz {
  readonly order:FootstepAnswer[]
  readonly results:FootstepResult[]=[]
  played=false
  constructor(random=Math.random){
    this.order=Array.from({length:3},()=>[...footstepAnswers]).flat()
    for(let i=this.order.length-1;i>0;i--){
      const j=Math.min(i,Math.floor(random()*(i+1)))
      ;[this.order[i],this.order[j]]=[this.order[j],this.order[i]]
    }
  }
  get next(){return this.order[this.results.length]}
  get score(){return this.results.reduce((n,r)=>n+ +(r.expected===r.answer),0)}
  submit(answer:FootstepAnswer){
    if(!this.next||!this.played||!footstepAnswers.includes(answer))return false
    this.results.push({expected:this.next,answer})
    this.played=false
    return true
  }
}

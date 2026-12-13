import type {Player,State} from '@rift/game'

type Credit={id:number; time:number; target:string; name:string; kind:'down'|'kill'}

// A snapshot contains a rolling history, not a delta. Keep the original event
// time even if the same snapshot is received again or its events roll off.
export class PersonalNotices{
  private match=''
  private owner=''
  private lastId=0
  private rows:Credit[]=[]
  read(s:State,me:Player){
    if(this.match!==s.matchId||this.owner!==me.id){
      this.match=s.matchId
      this.owner=me.id
      this.lastId=0
      this.rows=[]
    }
    const cutoff=s.time-3
    while(this.rows.length&&this.rows[0].time<=cutoff)this.rows.shift()
    if((s.events.at(-1)?.id??0)<=this.lastId)return this.rows
    for(const event of s.events){
      const {id,kind,owner,time}=event
      if(id<=this.lastId)continue
      this.lastId=id
      if(time<=cutoff||owner!==me.id||(kind!=='down'&&kind!=='kill'))continue
      const target=s.players.find(p=>p.id===event.target)
      if(!target||target.team===me.team)continue
      // A confirmation replaces its knock, but a simultaneous team wipe
      // must not collapse distinct targets into one message.
      this.rows=this.rows.filter(row=>row.target!==target.id)
      this.rows.push({id,kind,time,target:target.id,name:target.name})
      if(this.rows.length>2)this.rows.shift()
    }
    return this.rows
  }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,forfeit,type Config,type Room} from '@rift/game'
import {canReport,canWatchPack,galleryViewer,Observer,record,result,spectators,updateRecord} from '../src/standings.js'

const config:Config={mode:'br',bots:false,difficulty:'normal',teamSize:4,seed:229}
function squad(){
  return createGame(config,[0,0,0,1,2].map((team,i)=>({id:String(i),team,name:'Pilot '+i})))
}

test('spectating is locked to the squad until all members are out and tracks IDs through changes',()=>{
  const s=squad()
  const [me,one,two,other]=s.players
  const observer=new Observer()
  assert.deepEqual(spectators(s,me),[])
  forfeit(s,me)
  assert.equal(canReport(s,me),false)
  assert.deepEqual(spectators(s,me),[one,two])
  assert.equal(observer.follow(s,me),one)
  assert.equal(observer.follow(s,me,-1),two)
  forfeit(s,one)
  assert.equal(observer.follow(s,me),two)
  forfeit(s,two)
  assert.equal(canReport(s,me),true)
  assert.equal(observer.follow(s,me),other)
  assert.equal(result(s,me).placement,3)
  forfeit(s,other)
  assert.deepEqual(spectators(s,me),[])
})

test('career merges one match across elimination, later stats and reconnection, preserving old totals',()=>{
  const s=squad()
  const p=s.players[0]
  p.kills=2
  p.revives=1
  p.damage=204.8
  s.time=68.3
  for(const a of s.players.slice(0,3))forfeit(s,a)
  const saved=record('{"matches":4,"wins":2,"kills":8,"damage":1632,"deaths":2}')
  const first=updateRecord(saved,result(s,p))
  assert.equal(first.recent[0].seconds,68)
  assert.equal(first.revives,1)
  assert.equal(first.matches,5)
  s.time=120
  p.kills++
  p.damage+=85
  forfeit(s,s.players[3])
  const final=updateRecord(record(JSON.stringify(first)),result(s,p))
  assert.equal(final.recent[0].seconds,68)
  assert.equal(final.recent.length,1)
  assert.equal(final.matches,5)
  assert.equal(final.kills,11)
  assert.equal(final.damage,1922)
  assert.equal(final.wins,2)
  assert.deepEqual(updateRecord(final,result(s,p)),final)
  assert.deepEqual(record('invalid JSON'),record(null))
})

test('a whole-team forfeit has an explicit reason even at tied score',()=>{
  const s=createGame({...config,mode:'tdm',teamSize:5},[{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  forfeit(s,s.players[1])
  assert.equal(s.endReason,'forfeit')
  assert.equal(result(s,s.players[0]).outcome,'Victory')
  assert.equal(s.scores[0],s.scores[1])
})

test('private training gallery follows either competitor without adding a third player or exposing packs',()=>{
  const duel:Config={...config,mode:'ffa',arena:'duel',teamSize:1}
  const members=[0,1,2,3].map(team=>({id:String(team),name:'Pilot '+team,team,connected:true,ready:team<2}))
  const room:Room={code:'4TEST',members,config:duel,host:'0',private:true,capacity:4,managed:true,countdown:null}
  const s=createGame(duel,members)
  const view=galleryViewer(s,'2',room)!
  assert.equal(galleryViewer(s,'1',room),undefined)
  assert.equal(galleryViewer(s,'2',null),undefined)
  assert.equal(galleryViewer(squad(),'2',room),undefined)
  assert.equal(view.id,'2')
  assert.equal(view.alive,false)
  assert.equal(s.players.length,2)
  const observer=new Observer()
  const [a,b]=s.players
  assert.equal(observer.follow(s,view),a)
  assert.equal(observer.follow(s,view,1),b)
  assert.equal(observer.follow(s,view,-1),a)
  assert.equal(canWatchPack(s,view,a),false)
  assert.equal(canWatchPack(s,view,b),false)
  assert.deepEqual(spectators(s,a),[])
  forfeit(s,a)
  assert.equal(canReport(s,view),true)
  assert.deepEqual(spectators(s,view),[])
})

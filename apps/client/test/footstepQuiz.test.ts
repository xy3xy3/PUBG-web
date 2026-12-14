import test from 'node:test'
import assert from 'node:assert/strict'
import {FootstepQuiz,footstepAnswers} from '../src/footstepQuiz.js'

test('nine blind trials balance all routes, reject skipped audio and do not double score a trial',()=>{
  const q=new FootstepQuiz(()=>.5)
  assert.deepEqual(footstepAnswers.map(a=>q.order.filter(x=>x===a).length),[3,3,3])
  assert.equal(q.submit('above'),false)
  for(let i=0;i<q.order.length;i++){
    q.played=true
    const current=q.next
    const choice=i===0?(current==='wall'?'above':'wall'):current
    assert.equal(q.submit(choice),true)
    assert.equal(q.submit(choice),false)
  }
  assert.equal(q.score,8)
  assert.equal(q.next,undefined)
  assert.notDeepEqual(q.order,new FootstepQuiz(()=>0).order)
})

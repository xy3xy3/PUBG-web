import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {guns} from '@rift/game'
import shots from '../src/shots.json'
import {cycleCues,shotCues,spriteSeconds,supplyNotes} from '../src/shotCues.js'

test('every ranged game item has two sprite takes or a unique synthesized supply cue',()=>{
  const ids=Object.keys(guns).filter(id=>guns[id].mag&&guns[id].category!=='Utility')
  assert.deepEqual([...Object.keys(shots.clips),...supplyNotes.keys()].sort(),ids.sort())
  assert.deepEqual([...supplyNotes.keys()].sort(),ids.filter(id=>guns[id].supplyOnly))
  assert.equal(new Set(supplyNotes.values()).size,supplyNotes.size)
  for(const [id,takes] of Object.entries(shots.clips)){
    assert.equal(takes.length,2,id)
    assert.notDeepEqual(takes[0],takes[1],id)
  }
  const bytes=statSync(new URL('../src/shots.mp3',import.meta.url)).size
  // 56 kbit/s mono CBR plus MP3 metadata and encoder padding.
  const payload=spriteSeconds*7000
  assert.ok(bytes>=payload && bytes<payload+2048 && bytes<=128*1024)
})

test('variable sample lengths keep the two long tails and action sounds separate',()=>{
  const cues=[...Array.from(shotCues.values()).flat(),...cycleCues.values()]
  let end=0
  for(const cue of cues){
    assert.ok(Math.abs(cue.offset-end)<1e-6)
    end+=cue.duration
  }
  assert.ok(Math.abs(end-spriteSeconds)<1e-6)
  for(const id of ['surge','zenith'] as const){
    assert.ok(shotCues.get(id)!.every(take=>take.duration>=.65))
    assert.notEqual(shots.clips[id][0][0],shots.clips[id][1][0])
    assert.ok(cycleCues.has(id))
  }
})

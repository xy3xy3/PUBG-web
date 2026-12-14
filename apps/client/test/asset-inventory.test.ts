import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {checkAssets,checkOutput} from '../../../scripts/assets.js'

test('reviewed client media files match the source inventory',async()=>{
  const entries=await checkAssets()
  assert.ok(entries.has('apps/client/public/lobby/pilot.glb'))
  assert.ok(entries.has('apps/client/src/shots.mp3'))
})

test('build checks preserve public paths, allow Vite fingerprints, reject missing, altered or extra media',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'riftfall-asset-check-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const digest=(data:string)=>createHash('sha256').update(data).digest('hex')
  const entries=new Map([['apps/client/public/sky.jpg',digest('sky')],['apps/client/src/audio.mp3',digest('sound')]])
  await mkdir(join(dir,'assets'))
  await writeFile(join(dir,'sky.jpg'),'sky')
  await assert.rejects(checkOutput(entries,dir),/Missing media/)
  await writeFile(join(dir,'assets/audio-0123.mp3'),'sound')
  await checkOutput(entries,dir)
  await writeFile(join(dir,'sky.jpg'),'changed')
  await assert.rejects(checkOutput(entries,dir),/changed media.*sky.jpg/)
  await writeFile(join(dir,'sky.jpg'),'sky')
  await writeFile(join(dir,'other.webp'),'extra')
  await assert.rejects(checkOutput(entries,dir),/Unlisted.*other.webp/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {mapId,type Config} from '@rift/game'
import {parseConfig} from '../src/validation.js'

const original:Config={mode:'br',seed:1,bots:true,difficulty:'normal',teamSize:1}

test('legacy island packets, explicit map IDs and team presets resolve independently',()=>{
  assert.equal(mapId(original),'br')
  for(const brMap of [undefined,'br','sanhok'] as const)for(const teamSize of [1,2,4]){
    const config=parseConfig({...original,brMap,teamSize})
    assert.ok(config)
    assert.equal(config.mode,'br')
    assert.equal(config.brMap,brMap??'br')
    assert.equal(mapId(config),brMap??'br')
    assert.equal(config.teamSize,teamSize)
  }
  const tdm=parseConfig({...original,mode:'tdm',arena:'foundry',brMap:'sanhok'})
  assert.ok(tdm)
  assert.equal(tdm.brMap,undefined)
  assert.equal(mapId(tdm),'foundry')
  assert.equal(mapId({...original,mode:'training',brMap:'sanhok'}),'training')
})

test('malformed island and party selections never silently join a different queue',()=>{
  for(const brMap of [null,false,'','ffa','tdm','training','foundry','unknown',{},['br']])
    assert.equal(parseConfig({...original,brMap} as Config),null)
  for(const teamSize of [null,0,'1',3,5,24,[],NaN])
    assert.equal(parseConfig({...original,teamSize} as Config),null)
})

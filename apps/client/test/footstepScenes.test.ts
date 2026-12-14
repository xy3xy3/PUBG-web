import test from 'node:test'
import assert from 'node:assert/strict'
import {footMaterial} from '../src/fieldAudio.js'
import {clinicSamples} from '../src/footstepScenes.js'
import {stepLayer} from '../src/spatialSteps.js'

test('listening samples have three distinct live routes in the same material and building',()=>{
  const {s,scenes}=clinicSamples()
  for(const [answer,{listener,source}] of Object.entries(scenes)){
    assert.equal(stepLayer(s,listener,source),answer,answer)
    assert.equal(footMaterial(s,source),'wood',answer)
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createArena} from '../src/http.js'

test('a production host can serve a new client release without interrupting the room server',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'rift-static-'))
  const initial=process.env.NODE_ENV
  process.env.NODE_ENV='production'
  const host=createArena(5,dir)
  t.after(async()=>{
    host.close()
    host.server.closeAllConnections()
    if(initial===undefined)delete process.env.NODE_ENV
    else process.env.NODE_ENV=initial
    await rm(dir,{recursive:true,force:true})
  })
  host.server.listen(0,'127.0.0.1')
  await once(host.server,'listening')
  const address=host.server.address()
  assert(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port
  await mkdir(join(dir,'assets'))
  let etag=''
  for(const name of ['first','replacement']){
    await writeFile(join(dir,'assets',name+'.js'),name)
    await writeFile(join(dir,'index.html'),'<script src="/assets/'+name+'.js"></script>')
    const res=await fetch(url,{headers:{'if-none-match':etag}})
    assert.equal(res.status,200)
    assert.match(await res.text(),new RegExp(name))
    etag=res.headers.get('etag')!
    assert(etag)
    const js=await fetch(url+'/assets/'+name+'.js')
    assert.equal(await js.text(),name)
    assert.match(js.headers.get('cache-control')??'',/immutable/)
  }
})

import {createHash} from 'node:crypto'
import {readdir,readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {join,sep} from 'node:path'
import {releaseAssets} from './assets.js'

const dist='apps/client/dist'
const worker='apps/client/src/offline.ts'
await releaseAssets(dist)
const names=(await readdir(dist,{recursive:true}))
  .filter(file=>file==='ASSET-NOTICES.txt'||(/\.(html|js|css|woff2?|glb|jpg|webp|mp3)$/.test(file)&&file!=='offline.js')).sort()
const hash=createHash('sha256').update(await readFile(worker))
for(const file of names)hash.update(file).update(await readFile(join(dist,file)))
await build({
  entryPoints:[worker],outfile:join(dist,'offline.js'),bundle:true,minify:true,
  platform:'browser',target:'es2022',
  define:{
    OFFLINE_VERSION:JSON.stringify(hash.digest('hex').slice(0,20)),
    OFFLINE_ASSETS:JSON.stringify(names.map(file=>'/'+file.split(sep).join('/')))
  }
})
console.log('Offline game files:',names.length)

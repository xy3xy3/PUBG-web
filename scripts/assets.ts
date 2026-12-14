import {createHash} from 'node:crypto'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {extname,join,relative,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const client='apps/client'
const manifest=join(root,'docs/assets.sha256')
const fonts=[['anton',400],['barlow',600],['barlow-condensed',700]] as const
const media=/\.(?:webp|png|jpe?g|avif|gif|svg|glb|gltf|bin|ogg|mp3|wav|mp4|webm|woff2?|ttf)$/i
const digest=async(file:string)=>createHash('sha256').update(await readFile(file)).digest('hex')

async function files(dir:string){
  return (await readdir(dir,{recursive:true,withFileTypes:true}))
    .filter(f=>f.isFile()&&media.test(f.name))
    .map(f=>relative(dir,join(f.parentPath,f.name)).split(sep).join('/'))
}

async function inventory(){
  const paths:string[]=[]
  for(const folder of ['public','src']){
    const dir=client+'/'+folder
    for(const name of await files(join(root,dir)))paths.push(dir+'/'+name)
  }
  for(const [font,weight] of fonts)for(const ext of ['woff','woff2'])
    paths.push(`${client}/node_modules/@fontsource/${font}/files/${font}-latin-${weight}-normal.${ext}`)
  const entries=new Map<string,string>()
  for(const file of paths.sort())entries.set(file,await digest(join(root,file)))
  return entries
}

const format=(entries:Map<string,string>)=>[...entries].map(([file,hash])=>hash+'  '+file+'\n').join('')

export async function checkAssets(){
  const entries=await inventory()
  if(format(entries)!==(await readFile(manifest,'utf8')).replaceAll('\r\n','\n'))
    throw Error('Client media changed. Review sources and update docs/assets.md and docs/assets.sha256.')
  return entries
}

export async function checkOutput(entries:Map<string,string>,dist:string){
  const expected=new Map<string,string>()
  const prefix=client+'/public/'
  for(const [file,hash] of entries){
    // Public URLs are stable. Vite fingerprints imported media under assets/.
    expected.set(file.startsWith(prefix)?file.slice(prefix.length):'assets/'+hash+extname(file),hash)
  }
  for(const name of await files(dist)){
    const hash=await digest(join(dist,name))
    const key=name.startsWith('assets/')&&!expected.has(name)?'assets/'+hash+extname(name):name
    if(expected.get(key)!==hash)
      throw Error('Unlisted or changed media in build: '+name)
    expected.delete(key)
  }
  if(expected.size)throw Error('Missing media in build: '+[...expected.keys()].join(', '))
}

export async function releaseAssets(dist:string){
  const entries=await checkAssets()
  await checkOutput(entries,dist)
  const notices=['docs/assets.md',client+'/public/art/LICENSE.md',client+'/public/lobby/CREDITS.md',
    'docs/assets.sha256',...['lucide','three',...fonts.map(([font])=>'@fontsource/'+font)]
      .map(pkg=>client+'/node_modules/'+pkg+'/LICENSE')]
  const sections=await Promise.all(notices.map(async path=>'## '+path+'\n\n'+await readFile(join(root,path),'utf8')))
  await writeFile(join(dist,'ASSET-NOTICES.txt'),sections.join('\n\n'))
  console.log('Verified client media:',entries.size)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv[2]==='--write')await writeFile(manifest,format(await inventory()))
  console.log('Verified client media:',(await checkAssets()).size)
}

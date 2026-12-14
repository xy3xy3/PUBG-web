import {defineConfig} from 'vite'
export default defineConfig({
  server: { host:'0.0.0.0', proxy:{'/ws':{target:'ws://127.0.0.1:3000',ws:true},'/peer':{target:'ws://127.0.0.1:3000',ws:true}} },
  build: {target:'es2022'}
})

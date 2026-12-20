import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {existsSync} from 'node:fs'
const source = existsSync('../pearl/web') ? '../pearl/web' : '/web'
const read = file => readFileSync(source + '/' + file, 'utf8')
function replace(input, marker, value) {
  if(input.split(marker).length !== 2) throw Error('Check Pearl integration: ' + marker)
  return input.replace(marker, () => value)
}
let html = replace(read('rooms.html'), '<html lang="ru">', '<html lang="ru"><head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'none\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; media-src blob:">')
html = replace(html, '<svg width="0" height="0" aria-hidden="true"', '</head><body><svg width="0" height="0" aria-hidden="true"')
html = replace(html, '</html>', '</body></html>')
let js = replace(read('rooms.js'), 'async function api(path,body={}){', readFileSync('demo.js','utf8') + '\nasync function api(path,body={}){')
js = replace(js, "const r=await fetch('/'+path,", 'const r=await demoRequest(path,')
const connection = js.match(/function connect\(\)\{[\s\S]*?\nfunction reset\(\)/)
if (!connection) throw Error('Check Pearl WebSocket lifecycle')
js = replace(js, connection[0], 'function connect(){if(!document.hidden)sync()}\nfunction reset()')
js = replace(js, "fetch('/media',", "demoRequest('media',")
mkdirSync('www',{recursive:true})
if (/\bfetch\(|new WebSocket\(/.test(js)) throw Error('Unexpected network call in demo')
writeFileSync('www/index.html',html)
writeFileSync('www/rooms.js',js)

import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
for (const file of ['index.html','rooms.js']) {
  const expected = readFileSync('www/'+file)
  for (const dir of ['android/app/src/main/assets/public','ios/App/App/public'])
    assert.deepEqual(readFileSync(dir+'/'+file),expected)
}
const js = readFileSync('www/rooms.js','utf8')
new vm.Script(js)
const context = {Response,AbortSignal}
vm.runInNewContext(js.slice(js.indexOf('// Only synthetic'),js.indexOf('function error(e)')),context)
const {api} = context
const start = await api('sync')
await api('post',{dest:start.people[1].id,body:'Привет'})
const end = await api('sync')
assert.deepEqual(end.posts.slice(-2).map(p=>[p.author,p.body]),[['self','Привет'],['echo','Привет']])
await assert.rejects(api('invite'))
console.log('Android and iOS assets match. Offline echo passed.')

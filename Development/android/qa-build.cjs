const fs=require('fs')
let s=fs.readFileSync('qa.mjs','utf8').split('async function run()')[0]
s=s.replace("'--headless=new'", "'--headless=new','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'")
s=s.replace('tasks.get(x.id)',`if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')console.log(x.params.args[0]?.description?.slice(0,200));if(x.method==='Network.webSocketFrameError')console.log(x.params.errorMessage);if(x.method==='Log.entryAdded')console.log(x.params.entry.text.slice(0,175));if(x.method==='Runtime.exceptionThrown')console.log(x.params.exceptionDetails.exception?.description?.slice(0,180));if(x.method==='Fetch.requestPaused'){console.log(new URL(x.params.request.url).pathname);
 const {requestId,request}=x.params
 const f=new URL(request.url).pathname.slice(1)||'index.html'
 const mime={'js':'application/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml'}[f.split('.').pop()]
 const body=execFileSync('tar',['-xOf','../APK/Volna-Spiral-0.13-preview.apk','assets/'+f],{maxBuffer:3000000}).toString('base64')
 call('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:mime+'; charset=utf-8'}],body},x.sessionId)
 }
 tasks.get(x.id)`).replace(" await cmd('Page.navigate'",` await cmd('Log.enable');await cmd('Network.enable');await cmd('Runtime.enable');await cmd('Fetch.enable',{patterns:['/rooms.js','/app.js','/style.css','/fish.svg'].map(p=>({urlPattern:origin+p}))})
 await cmd('Page.navigate'`)
fs.writeFileSync('android/qa-ui.mjs',s+fs.readFileSync('android/ui-test-tail.txt','utf8'))




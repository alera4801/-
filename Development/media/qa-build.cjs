const fs=require('fs')
let s=fs.readFileSync('../profile/qa.mjs','utf8').split(' const click=(p,s)')[0].replace('profile/web/','media/web/').replace("writeFileSync('profile/","writeFileSync('media/").replace("async function run(){","async function run(){").replace('await sleep(900)','await sleep(1200)')
s=s.replace('expression,returnByValue','expression,userGesture:true,returnByValue').replace('if(x.method===\'Log.entryAdded\')','if(false)')
s+=fs.readFileSync('qa.inc','utf8')
fs.writeFileSync('qa.mjs',s)
fs.writeFileSync('qa-apk.mjs',s.replace("readFileSync('media/web/'+f)","execFileSync('tar',['-xOf','../APK/Volna-0.13-media.apk','assets/'+f],{maxBuffer:3000000})").replace("writeFileSync('media/","writeFileSync('media/apk-"))


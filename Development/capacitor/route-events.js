// Report transport failures only. Never replay a write after an uncertain result.
function routeFailure(){
 if(!document.hidden)window.VolnaRoute?.postMessage('lost')
}
async function routeFetch(path,options){
 let response
 try{
  response=await fetch(path,options)
 }catch(e){
  if(e.name==='TypeError'||e.name==='TimeoutError')routeFailure()
  throw e
 }
 if(response.status>=500){
  routeFailure()
  if(path==='/me')throw Object.assign(Error('Сервер недоступен'),{routeOffline:true})
 }
 return response
}

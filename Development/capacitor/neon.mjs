// Preserve the supplied paths and use their actual silhouettes as the rim.
export function neon(svg,{group,subgroup,emoji}){
 const hand=group===1&&(subgroup>=16&&subgroup<=21||emoji==="💪")
 let defs='<defs><linearGradient id="pearlIce" x2="30%" y2="100%"><stop stop-color="#c5fffe" stop-opacity=".47"/><stop offset=".47" stop-color="#33eae9" stop-opacity=".12"/><stop offset="1" stop-color="#29ceef" stop-opacity=".34"/></linearGradient>'
 const glazes=new Map()
 function glaze(color){
  if(!glazes.has(color)){
   const id='tint'+glazes.size
   defs+='<linearGradient id="'+id+'" x2="30%" y2="100%"><stop stop-color="'+color+'" stop-opacity=".89"/><stop offset=".5" stop-color="'+color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+color+'" stop-opacity=".61"/></linearGradient>'
   glazes.set(color,'fill="url(#'+id+')"')
  }
  return glazes.get(color)
 }
 const line=svg.match(/<g id="line">([\s\S]+)<\/g>\s*<\/svg>$/)
 const shade=(s)=>s.replace(/fill="(#[\da-f]{6})"/gi,(all,col)=>{
  const c=col.toLowerCase()
  if(c==='#072f43'||c==='#3f3f3f')return 'fill="#083648"'
  if(hand&&['#ffd57f','#ffc770','#e97047','#247689'].includes(c))return 'fill="url(#pearlIce)"'
  if(group===9)return all
  if(['#87e4e7','#55edee','#65c6cd','#96c6ce','#b1f6ee'].includes(c))return 'fill="url(#pearlIce)"'
  return glaze(({'#ff677d':'#ff719c','#c54969':'#e54787','#ffd57f':'#ffda79','#4daf75':'#22cdab','#247689':'#24b9cc'}[c]||col))
 })
 if(!line)return shade(svg).replaceAll('stroke="#072f43"','stroke="#61ede9"').replace('</svg>',defs+'</defs></svg>')
 const body=shade(svg.slice(0,line.index))
 const rim=line[1].replace(/stroke="#072f43"/gi,'stroke="currentColor"')
  .replace(/stroke-width="([\d.]+)"/g,(_,n)=>'stroke-width="'+Math.min(4,+n*(hand?1.72:1.32))+'"')
 const shine=line[1].replace(/stroke="#072f43"/gi,'stroke="#e5ffff"')
  .replace(/stroke-width="([\d.]+)"/g,(_,n)=>'stroke-width="'+Math.min(1.4,+n*.56)+'"')
 return body+defs+'</defs><g color="'+(hand?'#32efe9':group===9?'#329aaa':'#25cdd3')+'">'+rim+'</g><g opacity="'+(hand?1:.8)+'">'+shine+'</g></svg>'
}

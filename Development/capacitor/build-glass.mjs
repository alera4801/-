// Optional art build: node build-glass.mjs /path/to/openmoji-17.0.0
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const source=resolve(process.argv[2],'color/svg')
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const files=new Map(readdirSync(source).map(f=>[f.replaceAll('-FE0F','').replace('.svg',''),f]))
const data=JSON.parse(readFileSync('node_modules/emojibase-data/ru/data.json','utf8'))
const cyan='#55edee',cream='#fff0cf',pink='#ff8798',mint='#91ef9b',blue='#0f5065'
const path=(d,stroke=cream,fill='none')=>'<path stroke="'+stroke+'" fill="'+fill+'" d="'+d+'"/>'
const pair=x=>x+'<g transform="translate(72 0) scale(-1 1)">'+x+'</g>'
const brows=pair(path('M14 23Q21 24 28 17'))
const close=pair(path('M15 32Q21 39 28 32'))
const tired=pair(path('M15 32Q21 25 28 32'))
const cross=pair(path('M16 27L27 37M27 27L16 37'))
const squint=pair(path('M16 24L27 30L16 35'))
const frown=path('M26 53Q36 43 46 53')
const drop=path('M54 32Q64 43 58 47Q48 49 54 32Z',cyan,cyan)
const sick=brows+tired+path('M22 51Q26 43 32 49T43 49Q48 45 51 51',mint)
const thumb=path('M50 19H32Q27 19 25 25H8Q1 30 8 35H22L19 50Q20 55 25 55H48ZM50 22H62V55H50Z',cream,'#137282')+path('M22 36H31M21 43H30M21 50H29')
const wing=path('M35 34Q16 4 7 17Q4 27 20 39Q6 54 20 60Q30 62 35 43Z',cream,'#eb8846')+path('M12 20L34 39L19 55M20 39H34')
const own={
 '🤢':sick+pair(path('M13 39H20',mint)),
 '🤮':squint+path('M20 48Q36 37 52 48L55 63Q47 55 43 63T31 60T16 64Z',mint,'#4daf75')+path('M29 49V56M40 47V52',cream),
 '🥵':brows+tired+drop+path('M20 51Q33 38 49 48')+path('M29 48L30 57Q37 68 43 56L43 47Z',pink,pink)+path('M36 48V55','#c54969'),
 '🥶':brows+pair(path('M16 31L20 27L24 31L28 27',cyan))+path('M20 43H52Q58 48 52 55H20Q14 48 20 43ZM18 49H54M28 43V54M36 43V54M44 43V54',cream)+path('M21 57L24 66L27 57M44 56L47 61L50 56',cyan),
 '🤕':tired+frown+path('M10 20L52 7L62 16L12 29Z',cream,'#96c6ce')+path('M27 16L32 21M34 13L39 18',blue),
 '😷':close+path('M16 42L8 37M56 42L64 37M16 43Q36 34 56 43V56Q36 65 16 56Z',cream,'#247689')+path('M24 46H48M26 52H46',cyan),
 '🤧':squint+path('M12 53L32 39L50 53L42 65L32 58L25 63Z',cream,'#478b99')+path('M51 44L61 40M55 49H65M54 54L62 58',cyan),
 '😵':cross+path('M29 53A7 6 0 1 0 43 53A7 6 0 1 0 29 53'),
 '🥴':path('M13 29Q21 21 28 28M44 30Q50 38 58 28M24 52Q28 43 36 51T52 48M14 19L25 16M45 19L55 23')+path('M18 34H22',cyan),
 '🫫':tired+frown+path('M39 3L30 19L38 24L30 39L39 43L34 68',cyan),
 '🫹':thumb,'🫺':'<g transform="translate(72 0) scale(-1 1)">'+thumb+'</g>',
 '🫌':pair(wing)+path('M36 49V29L29 20M36 29L43 20'),
 '🫝':path('M15 49Q47 40 44 14C52 4 63 12 62 25Q59 54 24 63Q7 65 15 49Z',mint,'#329579')+path('M27 53H28M46 44H47M53 27H54'),
 '🛙':path('M19 61H53L46 30H26ZM23 29V17L36 8L49 17V29ZM31 18V28M41 18V28')+path('M25 42L46 33M23 55L49 44',pink)+path('M6 17L16 21M56 21L66 17',cyan),
 '🪋':path('M10 16L42 30L36 16L60 43Q63 64 41 61L12 36L28 39Z','#ffc770','#e97047')+path('M38 46Q43 33 53 44Q58 55 45 56Z',cream,blue),
 '🪌':path('M10 43L40 12L62 33L36 60H26Z',cream,pink)+path('M25 28L46 49L35 60H27L10 43Z',cream,blue),
 '🪍':path('M10 62L32 40M27 36L14 14L47 9L61 25L46 48Z',cyan)+path('M26 35Q27 19 45 24Q64 39 46 47Q35 48 26 35Z')
}
const wrap=body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'
// OpenMoji 17.0.0 sometimes splits a head outline into several arcs.
// Remove only those strokes because the glass rim already defines the head.
const outlines={"😇": [0], "🥰": [7, 8, 9], "🤩": [6, 7], "😘": [4], "😋": [1], "🤭": [0], "🫣": [5], "🤫": [0, 1], "🤐": [3], "🤥": [3], "😪": [1], "😴": [0], "🤒": [4], "🥳": [5], "🧐": [5], "🥺": [0], "😰": [7], "😥": [0], "😱": [11, 12], "😞": [0], "😓": [4], "😤": [2, 4], "🫡": [2], "🤠": [4]}
const output={}
for(const {emoji,group,order} of data.filter(e=>e.group!=null&&e.group!==2)){
 if(own[emoji]){output[emoji]=wrap(own[emoji]);continue}
 const key=Array.from(emoji,c=>c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join('-').replaceAll('-FE0F','')
 let svg=readFileSync(source+'/'+files.get(key),'utf8')
 const face=group===0&&order<=115
 if(face){
  svg=svg.replace('<svg ', '<svg fill="'+cream+'" ')
   .replace(/<ellipse\b[^>]*\bry="2[234](?:\.\d+)?"[^>]*\/>/gi,'')
   .replace(/<path\b[^>]*\bd="[^"]*(?:[aA]2[23](?:\.\d+)?[ ,]2[23]|12\.7-10\.3-23|12\.3-3\.3,19\.5-15\.9)[^"]*"[^>]*\/>/g,'')
   .replace(/<circle\b[^>]*\br="2[234](?:\.\d+)?"[^>]*\/>/gi,'')
   .replace(/fill="#(?:fcea2b|fcea2c)"/gi,'fill="none"')
   .replace(/<path\b[^>]*\bd="m36(?:\.\d+)?[ ,]+1[23](?:\.\d+)?(?:c|a)[^>]*\/>/gi,'')
 }
 svg=svg.replace(/#(?:000000|000)\b/gi,face?cream:'#072f43')
  .replace(/#(?:fff|ffffff)\b/gi,face?'#87e4e7':cream)
  .replace(/#(?:92d3f5|61b2e4)\b/gi,cyan).replace(/#ea5a47/gi,'#ff677d')
  .replace(/#(?:fcea2b|f1b31c)\b/gi,'#ffd57f')
  .replace(/#9b9b9a/gi,'#65c6cd').replace(/#d0cfce/gi,'#b1f6ee')
  .replace(/stroke-width="2"/g,face?'stroke-width="2.7"':'stroke-width="2"')
  .replace(/>\s+</g,'><').trim()
 if(outlines[emoji]){
  let index=0
  svg=svg.replace(/<path\b[^>]*\/>/g,element=>outlines[emoji].includes(index++)?'':element)
 }
 if(!svg.startsWith('<svg')||/<script|<image|<foreignObject|href="http/i.test(svg))throw Error(key)
 output[emoji]=svg
}
writeFileSync('../../Assets/Emoji/VolnaLine/graphics.json',JSON.stringify(output,null,1))

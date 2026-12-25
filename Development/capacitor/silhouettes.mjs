// The outline belongs to the character, including its ears, horns or antenna.
const ice='#e2ffff',aqua='#43fbfa',rose='#ff87b1',blue='#23d6ff',ink='#092d42'
const path=(d,c=ice,fill='none',w=3)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${fill}"/>`
const dot=(x,y,r=3,c=ice)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const pair=x=>x+'<g transform="translate(72 0) scale(-1 1)">'+x+'</g>'
const svg=body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'
const edge=d=>path(d,aqua,'#32e5ed18',3.6)+path(d,ice,'none',1.25)
const wink=pair(path('M17 37Q22 28 27 37'))
const eyes=pair(dot(22,35,3.8))
const heart=pair(path('M22 42C4 30 18 23 22 30C27 23 40 30 22 42Z',rose,rose,1))
const tear=path('M18 41Q10 51 18 52Q25 51 18 41Z',blue,blue,1.5)
const smile=path('M26 50Q36 61 46 50')
const unhappy=path('M28 55Q36 46 44 55')
const grin=path('M24 49Q36 53 48 49Q36 68 24 49Z',ice,'none',2.4)
const head=edge('M8 32L8 9Q8 5 12 8L26 19Q36 16 46 19L60 8Q64 5 64 9L64 32C75 77 -3 77 8 32Z')
 +pair(path('M13 24L13 16L20 22',rose,'none',2.2)+path('M15 46L3 43M15 50L4 53',aqua,'none',2.3))
 +path('M31 19L32 24M40 19L39 24',aqua, 'none',2.2)
 +path('M33 42H39L36 45Z',rose,rose,1.6)
const cats={
 '😺':eyes+grin,'😸':wink+grin,'😹':wink+grin+pair(tear),'😻':heart+smile,
 '😼':pair(path('M17 32L27 35Q21 39 17 32Z',ice,ice,2))+path('M29 52Q43 57 49 47'),
 '😽':pair(path('M17 34Q22 40 27 34'))+path('M32 49Q41 48 36 53Q41 58 32 57')+pair(path('M16 41L18 39M20 41L22 39',rose,'none',1.8)),
 '🙀':pair(path('M16 34a6 7 0 1 0 12 0a6 7 0 1 0-12 0',ice,'none',2.5))+path('M31 54a5 6 0 1 0 10 0a5 6 0 1 0-10 0'),
 '😿':eyes+tear+unhappy+pair(path('M16 29L24 25',ice,'none',2.4)),
 '😾':pair(path('M15 29L28 35M22 35v3'))+unhappy
}
const horns=edge('M12 25Q4 19 5 6Q14 15 23 12Q36 6 49 12Q58 15 67 6Q68 19 60 25C76 78 -4 78 12 25Z')+
 pair(path('M17 27L29 33M21 34Q24 40 28 34','#efaaff')+path('M10 15L15 20','#ba84ff'))
const skull=edge('M23 52Q7 48 10 29C13 0 59 0 62 29Q65 48 49 52V59Q49 64 44 64H28Q23 64 23 59Z')+
 pair(path('M17 34C17 24 32 27 32 34C32 45 17 47 17 34Z',ice,'#15dce957',2.5))+
 path('M33 48L36 43L39 48M31 58V64M41 58V64')
export const silhouettes={
 ...Object.fromEntries(Object.entries(cats).map(([v,art])=>[v,svg(head+art)])),
 '😈':svg(horns+path('M22 45Q37 61 50 45','#f3b2ff')),
 '👿':svg(horns+unhappy),
 '💀':svg(skull),
 '☠️':svg(pair(path('M10 53Q3 50 4 57Q1 65 10 61L60 45Q69 47 66 40Q68 34 61 37Z',aqua,ink,2.1))+'<g transform="translate(9 -1) scale(.75)">'+skull+'</g>'),
 '👻':svg(edge('M11 33C9 0 63 0 61 33L67 54Q68 64 57 59Q49 55 44 62Q36 69 28 62Q23 55 15 59Q4 64 5 54Z')+
 dot(25,30,4)+dot(46,27,6)+path('M23 39Q36 49 49 37')+path('M34 44Q37 60 44 42',rose,rose,2)+path('M18 23Q20 16 28 15',ice,'none',2.4)),
 '👽':svg(edge('M8 28C9 -1 63 -1 64 28Q63 43 44 61Q36 68 28 61Q9 43 8 28Z')+pair(path('M16 29Q31 30 31 44Q17 44 16 29Z',aqua,'#3cfcd75c',2.4))+path('M32 53H40')),
 '🤖':svg(edge('M15 18H57Q64 18 64 25V53Q64 61 56 61H16Q8 61 8 53V25Q8 18 15 18Z')+
 path('M36 17V9M3 32V46M69 32V46',aqua)+dot(36,7,4,rose)+
 pair(path('M18 33a5 5 0 1 0 10 0a5 5 0 1 0-10 0',ice,'#2ee4db',2))+
 path('M24 46H48V53H24ZM32 46V53M40 46V53',ice,'none',2.2)),
 '👾':svg(pair(path('M36 19H26V12H18V5H12V15H19V23H10V31H4V51H11V39H17V51H25V59H16V65H27V55H36',aqua,'#b075ec',2))+pair(path('M21 30H28V38H21Z',ink,ink,1)))
}

const monkey=pair(edge('M13 25C-1 16 -1 46 13 43'))+edge('M11 35C8 -3 64 -3 61 35C65 73 7 73 11 35Z')
 +path('M36 28C22 14 11 32 22 42C12 62 60 62 50 42C61 32 50 14 36 28Z','#ffc592','#ffaf8033',2)
 +pair(dot(26,35,3.3))+path('M34 42H38',rose)
const palm=pair(path('M10 60L6 40Q5 35 10 38L11 29Q13 24 16 29L17 25Q20 21 22 27Q26 23 27 30L29 40Q35 34 34 41L26 54L23 62','#ffbc85','#633f45',2.6)
 +path('M11 36L12 42M16 29L18 39M22 27L23 37','#ffd6ab','none',1.8))
Object.assign(silhouettes,{
 '🙈':svg(monkey+smile+palm),
 '🙉':svg(monkey+grin+pair(path('M10 58Q1 44 5 25Q7 17 10 27L12 18Q16 14 16 23L14 56','#ffbc85','#633f45',2.6))),
 '🙊':svg(monkey+'<g transform="translate(36 24) scale(.8 .69) translate(-36 0)">'+palm+'</g>')
})

// Translucent tinted glass with a bright edge and small specular highlights.
function glassShape(d,color,light){
 return path(d,color,color+'30',4.6)+path(d,light,'none',1.9)
}
const love='M36 63C29 57 5 42 5 25C5 7 26 3 36 18C46 3 67 7 67 25C67 42 43 57 36 63Z'
const flame='M30 5C47 11 54 23 50 33Q57 30 58 23C75 54 51 67 36 67C14 67 1 46 16 26Q16 36 23 38C19 24 36 21 30 5Z'
const like='M20 31C30 23 32 19 34 9C35 3 45 5 45 15Q45 20 42 27H58C66 27 68 35 62 39C67 43 64 49 60 50Q64 56 57 60Q57 66 48 66H36Q30 66 20 61Z'
Object.assign(silhouettes,{
 '❤️':svg(glassShape(love,'#ff477f','#ffe2ef')+path('M13 25Q14 16 23 16',ice,'none',3.7)+dot(13,32,1.8)+path('M43 49Q54 41 58 33','#ff91ba','none',2.6)),
 '🔥':svg(glassShape(flame,'#ff784a','#fff0b3')+path('M36 66C23 64 21 53 30 44Q29 50 34 51Q40 44 37 35C54 49 49 64 36 66Z','#ffe581','#ffb02e88',3.5)+path('M34 25Q39 21 38 16',ice,'none',3)+dot(30,31,1.8)),
 '👍':svg(glassShape(like,'#4bf3ef','#e2ffff')+path('M62 39H51M60 50H49M57 60H47',aqua,'none',2.8)+glassShape('M9 29H16Q20 29 20 33V60Q20 64 16 64H9Q5 64 5 60V33Q5 29 9 29Z','#31d9ff','#ddffff')+dot(12.5,56,2.3)+path('M28 35Q34 30 37 25',ice,'none',3.1))
})

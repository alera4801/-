import {readFileSync} from 'node:fs'

// These IDs are permanent. Old clients display the descriptive text instead.
export function stickerPacks(){
 const load=(path,id,label)=>({
  id,label,src:'data:image/webp;base64,'+readFileSync(new URL('../../Assets/Stickers/'+path+'.webp',import.meta.url)).toString('base64')
 })
 return [
  {name:'Котёнок',items:['Радость','Сердце','Смех','Слёзы','Сердится','Удивление','Сон','Смущение','Праздник']
   .map((label,i)=>load('Kitten/cat-0'+i,'cat-'+i,label))},
  {name:'Сладкая парочка',items:[
   ...['Объятие','Поцелуй','Утренний кофе','Букет','Вместе','Танец','Сердце','Сон','День рождения']
    .map((label,i)=>load('Sweet-Couple/pair-0'+i,'pair-'+i,label)),
   ...['Спор','Обида','Примирение','Крик','Рука у лица','С любовью','Сердится','Недовольство','Воздушный поцелуй']
    .map((label,i)=>load('Sweet-Couple/'+i,'sweet-'+i,label))
  ]}
 ]
}

import fs from 'node:fs';
import assert from 'node:assert/strict';
import {math} from './final-math.mjs';

const lines=file=>fs.readFileSync(new URL('./final-'+file+'.txt',import.meta.url),'utf8').trim().split(/\r?\n/);
const decks=new Map();
for(const source of ['cards','words']){
 let id;
 for(const line of lines(source)){
  if(/^\d+$/.test(line)){ id=+line; decks.set(id,[]);continue; }
  const triples=line.split('|').map(x=>x.split('/'));
  assert(triples.length===3&&triples.every(x=>x.length===(source==='cards'?2:3)),line);
  decks.get(id).push(triples);
 }
}
const stories=['cases','junior','life','wild'].flatMap(f=>lines(f)).map(row=>row.split('|'));
const clean=s=>s.replace(/\s+/g,' ').trim();
const reasons=new Map(['notes','notes-senior'].flatMap(lines).map(line=>{
 const [title,...notes]=line.split('|');
 assert.equal(notes.length,5,title);
 return [title,notes];
}));
assert.equal(reasons.size,stories.length);
export function expand(u){
 const prefix='u'+u.id+'-f115-x';
 const card=(title,text)=>u.cards.push({id:prefix+'tip'+u.cards.length,title,text,group:Math.floor(u.cards.length/5)});
 let index=0;
 const add=q=>u.questions.push({unit:u.id,id:prefix+(++index),topic:u.cards.length-1,...q});
 if(u.subject==='數學')math(u,card,add);
 else{
  u.literacyAvailable=true;
  const language=!!u.readingSetSize;
  const rows=decks.get(u.id);
  assert.equal(rows.length,5);
  rows.forEach((row,k)=>{
   if(language){
    for(const [word,prompt,note] of row){
     const example=prompt.includes('□')?prompt.replace('□',word):prompt;
     card(word,note+'。 '+example);
     add({type:'single',concept:u.subject==='英語'?'單字與句型':'詞語與句型',text:prompt,options:[word,...row.map(r=>r[0]).filter(w=>w!==word)],answer:0,explanation:word+'：'+note+'。'+(prompt.includes('□')?example:'')});
    }
    return;
   }
   for(const [title,text] of row)card(title,text);
   const names=row.map(r=>r[0]),detail=row.map(r=>r[1]);
   const concept=names.join('、');
   const pos=(u.id+k)%3;
   const truth=(u.id+k)%2===0;
   add({type:'boolean',concept:'判斷敘述',text:'「'+names[pos]+'」的說明是「'+detail[truth?pos:(pos+1)%3]+'」這個說法正確嗎？',answer:truth?0:1,options:['○ 正確','× 錯誤'],explanation:names[pos]+'：'+detail[pos]});
   if(k%2===0)add({type:'matching',concept:'概念配對',text:'將「'+concept+'」分別配對到正確的說明。',pairs:row,explanation:row.map(([t,d])=>t+'：'+d).join(' ')});
   else{
    const other=rows[(k+1)%5][0];
    const options=[...row,other].map(([t],j)=>t+' — '+[detail[0],detail[1],other[1],detail[2]][j]);
    add({type:'multiple',concept:'對照說明',text:'下列關於「'+concept+'」的配對，哪兩項正確？',options,answer:[0,1],explanation:'請核對容易混淆的兩項。'+names[2]+'：'+detail[2]+' '+other[0]+'：'+other[1]});
   }
   const j=(pos+2)%3;
   add({type:'single',concept:'概念辨識',text:'「'+detail[j]+'」最符合哪一項？',options:names,answer:j,explanation:row.map(([t,d])=>t+'：'+d).join(' ')});
  });
  let group=0;
  for(const [id,title,passage,...items] of stories.filter(x=>+x[0]===u.id)){
   assert.equal(items.length,5,title);
   const passageId=prefix+'read'+(++group);
   items.forEach((item,i)=>{
    const [text,...options]=item.split('/').map(clean);
    assert.equal(options.length,3,item);
    add({type:'single',concept:title,passageTitle:title,passageId,passage,readingOrder:i+1,readingSkill:'閱讀理解',text,options,answer:0,explanation:reasons.get(title)[i]+'。'});
   });
  }
 }
 assert.equal(u.cards.length,20,u.name);
}

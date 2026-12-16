import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=file=>fs.readFileSync(new URL(file+'.txt',import.meta.url),'utf8').trim().replace(/\r/g,'');
function blocks(file){
 return new Map(read(file).split(/^#/m).filter(Boolean).map(block=>{
  const [id,...rows]=block.trim().split('\n');
  return [Number(id),rows];
 }));
}
const mathExtra=new Map([
 ['一樣大,變大,變小','還要知道兩邊原來的長度'],
 ['頂點和一條邊,兩邊的末端,紙張中心','只要對齊頂點'],
 ['乙,甲,一樣大','還要比較邊的長短'],
 ['較小,相等,較大','須知道圖形原本的方向才能比較'],
 ['不一定,一定是,一定是二分之一','一定是八分之一'],
 ['三分之一,六分之一,一樣大','要知道餅的重量才能比較'],
 ['九分之一,五分之一,二分之一','三分之一'],
 ['乙,甲,一樣多','還要知道整張紙的面積'],
 ['甲,乙,同樣長','還要知道繩子的實際長度'],
 ['半徑,直徑,弧','圓周'],['圓心,弧長,圓周','直徑']
]);
function mathChoice(q){
 const extra=q.options.includes('銳角')?'平角':mathExtra.get(q.options.join());
 assert(extra,q.text);
 q.options.push(extra);
 if(q.figure)q.text='美術課上，小組將畫好的角轉動後貼在展示板上。'+q.text.replace('這個角轉正後','只看圖中兩條邊張開的大小，這個角');
 q.text=q.text.replace('把角的兩邊都畫長，角會怎樣？','小華沿原來的方向，把一個角的兩條邊各延長三公分，頂點沒有移動。這個角的大小會有什麼變化？')
 .replace('三角板轉半圈，原來的角會怎樣？','小組先在紙上描出三角板的一個角，再把整塊三角板旋轉半圈。三角板上原來那個角的大小會怎樣？')
 .replace('疊合比較角，先對齊哪裡？','想用透明紙描下兩個角，再以疊合的方式比較開口大小。重疊時應先讓哪些部分對齊？')
 .replace('同方向疊好，','把甲、乙兩角的頂點和一條邊對齊，讓開口朝同一側。若')
 .replace('同一張紙平分','美勞課把同一張色紙平均分成')
 .replace('兩條等長繩，','兩位同學各拿到一條同樣長的緞帶。')
 .replace('一個扇形的兩條直邊都是什麼？','把圓形色紙沿著從圓心到圓周的兩條直線剪出一塊扇形。這塊扇形的兩條直邊都是原來圓形的什麼？')
 .replace('扇形兩條半徑相交的點叫什麼？','設計圓形轉盤時，小美畫出兩條半徑圍成扇形。這兩條半徑共同的一端，在原來的圓上叫作什麼？');
}
export function examStyle(units,papers){
 const stems=new Map(read('reading-questions').split('\n').map(line=>{
  const [title,...questions]=line.split('|');
  assert.equal(questions.length,5,title);
  return [title,questions];
 }));
 const extras=new Map(read('fourth-options').split('\n').map(line=>{
  const [key,...values]=line.split('|');
  return [key,values];
 }));
 const language=blocks('language-prompts');
 const choices=blocks('scenario-choice'),judgments=blocks('judgment');
 for(const u of units){
  let n=0;
  const subjectUnit=judgments.has(u.id);
  for(const q of u.questions){
   if(q.type!=='single')continue;
   if(q.passage||u.readingSetSize){
    const values=extras.get(q.passageTitle||String(u.id));
    const i=q.passage?q.readingOrder-1:n++;
    const extra=values[i];
    if(!q.passage){
     const [text,explanation]=language.get(u.id)[i].split('|');
     assert(text&&explanation,text);
     Object.assign(q,{text,explanation});
    }
    if(subjectUnit)q.text=stems.get(q.passageTitle)[i];
    assert(extra&&!q.options.includes(extra),q.text+' '+extra);
    q.options.push(extra);
    values[i]=null;
   }else if(subjectUnit){
    const [text,...options]=choices.get(u.id)[n++].split('/');
    q.text=text;q.options=options;q.answer=0;
   }else mathChoice(q);
   assert.equal(new Set(q.options).size,4,q.text);
  }
  if(!subjectUnit)continue;
  assert.equal(n,15);
  for(const q of u.questions.filter(q=>q.passage))assert(q.text.length>=20,q.text);
  // Retire the five definition swaps. Do not reuse their answer IDs.
  u.questions=u.questions.filter(q=>q.type!=='boolean');
  const rows=judgments.get(u.id);
  assert.equal(rows.length,20);
  rows.forEach((row,i)=>{
   const [text,explanation]=row.slice(1).split('|');
   assert(/^[+-]/.test(row)&&text&&explanation,row);
   u.questions.push({unit:u.id,id:'u'+u.id+'-t'+(51+i)+'-tf',topic:i,concept:'情境判斷',type:'boolean',
    text,options:['○ 正確','× 錯誤'],answer:row[0]==='+'?0:1,explanation});
  });
 }
 for(const [name,values] of extras)assert(values.every(v=>v===null),name);
 for(const paper of papers){
  if(['自然','社會'].includes(paper.subject)){
   for(const [i,s] of paper.sections.entries()){
    const u=units.find(x=>x.id===paper.coverage[i].unit);
    const start={A:0,B:5,C:10}[paper.variant];
    const tf=u.questions.filter(q=>q.type==='boolean').slice(start,start+5);
    s.pointsEach/=2;
    s.entries=[...tf.map(q=>({questionId:q.id,section:s.id})),...s.entries].map(e=>({...e,points:s.pointsEach}));
    s.instructions='先判斷前五題的敘述是否正確，再從後五題的四個選項中各選出一個最適合的答案。';
    s.count=paper.coverage[i].count=s.entries.length;
   }
   paper.entries=paper.sections.flatMap(s=>s.entries);
   paper.count=paper.entries.length;
  }
  // A draft contains the old option arrays and must not be mixed with this edition.
  paper.signature=createHash('sha256').update(paper.signature+'-exam25').digest('hex').slice(0,20);
 }
}

import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const source = name => fs.readFileSync(new URL('./deep-'+name+'.txt', import.meta.url),'utf8').trim().replace(/\r/g,'');
function item(meta, line, order, skill) {
 const fields=line.split('/');
 assert.equal(fields.length,5,line);
 const [text,correct,b,c,explanation]=fields;
 assert(fields.every(Boolean),line);
 return {...meta,id:meta.passageId+'-v22-'+order,type:'single',text,options:[correct,b,c],answer:0,explanation,
         readingOrder:order,readingSkill:skill,concept:meta.passageTitle};
}

export function enrich(units,papers) {
 const edits=new Map();
 for(const name of ['junior','life','wild','cases','senior','english']){
  for(const line of source(name).split('\n').filter(Boolean)){
   const [title,...parts]=line.split('|');
   assert.equal(parts.length,5,title);
   assert(!edits.has(title),title);
   edits.set(title,parts);
  }
 }
 const replacement=new Map();
 for(const u of units){
  const groups=Object.groupBy(u.questions.filter(q=>q.passageId),q=>q.passageId);
  for(const g of Object.values(groups)){
   g.sort((a,b)=>a.readingOrder-b.readingOrder);
   const {passageTitle,passageId,unit,topic}=g[0];
   assert(edits.has(passageTitle),passageTitle);
   const [keep,p2,p3,q4,q5]=edits.get(passageTitle);
   edits.delete(passageTitle);
   const passage=[g[0].passage,p2,p3].join('\n\n');
   const meta={passageTitle,passageId,unit,topic,passage};
   const next=g.filter(q=>keep.includes(q.readingOrder)).map((q,i)=>({
    ...q,passage,readingOrder:i+1,text:/最後|結尾/.test(q.text)?'讀第 1 段，'+q.text:q.text
   }));
   assert.equal(next.length,3,passageTitle);
   next.push(item(meta,q4,4,'線索推論'),item(meta,q5,5,'整合判斷'));
   g.forEach((q,i)=>{
    replacement.set(q.id,next[i].id);
    u.questions[u.questions.indexOf(q)]=next[i];
   });
  }
 }
 assert.equal(edits.size,0,[...edits.keys()].join());
 // Fixed language papers keep their original articles and use the revised five questions.
 for(const paper of papers.filter(p=>p.unitReading)){
  for(const slot of paper.entries)slot.questionId=replacement.get(slot.questionId);
  for(const s of paper.sections)s.instructions='讀完本篇後回答五個問題。';
  paper.signature=createHash('sha256').update(JSON.stringify([paper.signature,'reading22',paper.entries])).digest('hex').slice(0,20);
 }
 const extra=new Map();
 for(const grade of [3,5]){
  const data=fs.readFileSync(new URL('./lesson-'+grade+'.txt',import.meta.url),'utf8');
  for(const block of data.split(/^#/m).filter(Boolean)){
   const [key,...lines]=block.trim().split(/\r?\n/);
   assert.equal(lines.length,15,key);
   assert(!extra.has(key),key);
   extra.set(key,lines);
  }
 }
 for(const name of ['lessons','math']){
  for(const block of source(name).split(/^#/m).filter(Boolean)){
   const [header,body,...lines]=block.trim().split('\n');
   const [id,...parts]=header.split('|');
   const unit=Number(id),u=units.find(x=>x.id===unit);
   const lesson=name==='lessons'?Number(parts.shift()):0;
   const [title,lead,reflection,example]=parts;
   const passageTitle=lesson?'第 '+lesson+' 課｜'+title:title;
   const passageId='u'+id+(lesson?'-lesson'+lesson:'-math');
   const passage=[lead,...body.split('|')].filter(Boolean).join('\n\n');
   const meta={unit,topic:19,passageId,passageTitle,passage,...(lesson?{lesson,reflection,example}:{})};
   assert.equal(lines.length,5,title);
   u.literacyAvailable=true;
   lines.forEach((line,i)=>u.questions.push(item(meta,line,i+1,lesson?'課文理解':'數學閱讀')));
   if(lesson){
    const key=id+'-'+lesson;
    const skills=['文意推論','情感體會','作者用意'];
    extra.get(key).forEach((line,i)=>u.questions.push(item(meta,line,i+6,skills[Math.floor(i/5)])));
    extra.delete(key);
   }
  }
 }
 assert.equal(extra.size,0);
}

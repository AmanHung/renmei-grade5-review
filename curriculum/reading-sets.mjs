import fs from 'node:fs';
import assert from 'node:assert/strict';

function read(key) {
 return fs.readFileSync(new URL('./sets-'+key+'.txt',import.meta.url),'utf8').trim().replace(/\r/g,'');
}
function parseTable(line) {
 const [caption,...data]=line.split(';');
 const rows=data.map(row=>row.split(','));
 assert(caption&&rows.length>=3&&rows.every(row=>row.length===rows[0].length&&row.every(Boolean)),line);
 return {caption,rows};
}
export function addReadingSets(units) {
 const original=new Map(read('tables').split('\n').map(row=>row.split('|')));
 const targets=units.filter(u=>['自然','社會','數學'].includes(u.subject));
 const titles=new Set();
 for(const u of targets){
  for(const q of u.questions.filter(q=>q.passageId)){
   assert(original.has(q.passageTitle),q.passageTitle);
   q.dataTable=parseTable(original.get(q.passageTitle));
   titles.add(q.passageTitle);
  }
 }
 assert.equal(titles.size,28);
 for(const file of ['3','5','math3','math5']){
  for(const block of read(file).split(/^#/m).filter(Boolean)){
   const [head,body,table,...lines]=block.trim().split('\n');
   const [id,slot,passageTitle]=head.split('|');
   const u=targets.find(x=>x.id===Number(id));
   assert(u&&u.grade===Number(file.at(-1))&&!titles.has(passageTitle),head);
   titles.add(passageTitle);
   const passageId='u'+id+'-t'+slot;
   const passage=body.split('|').join('\n\n');
   const dataTable=parseTable(table);
   assert.equal(lines.length,5,head);
   lines.forEach((line,i)=>{
    const fields=line.split('/');
    assert(fields.length===5&&fields.every(Boolean),line);
    const [text,answer,b,c,explanation]=fields;
    u.questions.push({unit:u.id,topic:19,id:passageId+'-r'+(i+1),type:'single',concept:passageTitle,
     passageTitle,passageId,passage,dataTable,readingOrder:i+1,readingSkill:i===0?'讀表找線索':i<3?'整合資訊':'推論與應用',
     text,options:[answer,b,c],answer:0,explanation});
   });
  }
 }
 assert.equal(titles.size,95);
}

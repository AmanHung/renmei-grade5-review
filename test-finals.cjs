const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
require('./dist/content');
require('./dist/finals');
const E=require('./dist/engine'),M=require('./dist/mock-engine'),C=require('./dist/mock-c-engine');
const units=REVIEW_UNITS.filter(u=>u.active!==false),bank=units.flatMap(u=>u.questions);
assert.equal(units.length,27);
assert.equal(new Set(bank.map(q=>q.id)).size,270);
assert.equal(REVIEW_EXAMS.length,30);
for(const u of units){
 assert.equal(REVIEW_UNITS[u.id],u);
 assert.equal(u.cards.length,5);
 assert.equal(u.questions.length,10);
 const draw=E.sample(u.questions,5),last=draw.map(q=>q.id);
 const next=E.sample(u.questions,5,{last,seen:last});
 assert.equal(new Set([...last,...next.map(q=>q.id)]).size,10);
 if(u.readingSetSize)assert.equal(E.readingGroups(draw).length,1);
 for(const q of u.questions){
  const p=E.prepare(q);
  if(q.type==='single')assert.equal(p.options[p.answer],q.options[0]);
  assert(E.correct(p,p.answer));
 }
}
for(const t of REVIEW_EXAMS){
 const paper=t.adaptive?C.select(t,bank,REVIEW_UNITS,[],'test'):t;
 const d=M.create(paper,bank,'test',()=>paper.id);
 assert(M.compatible(d,t,'test'));
 assert.equal(d.questions.length,t.count);
 for(const q of d.questions){
  const u=REVIEW_UNITS[q.unit];
  assert.equal(u.grade,t.grade);assert.equal(u.subject,t.subject);
  d.answers[q.id]=q.answer;
 }
 for(const g of E.readingGroups(d.questions))assert.equal(g.length,t.unitReading?5:1);
 assert.equal(M.grade(d).score,100);
 if(t.adaptive){
  const q=bank.filter(q=>REVIEW_UNITS[q.unit].grade===t.grade&&REVIEW_UNITS[q.unit].subject===t.subject).at(-1);
  const retake=C.select(t,bank,REVIEW_UNITS,[{kind:'answer',learner:'test',questionId:q.id,correct:false}],'test');
  assert(retake.entries.some(e=>e.questionId===q.id));
 }
}
for(const file of ['index','parent']){
 const html=fs.readFileSync('dist/'+file+'.html','utf8');
 assert(html.includes('finals.js'));
 if(file==='index')assert(html.includes('mock-c-engine.js'));
}
console.log('PASS finals: 27 units, 270 questions, 30 papers');

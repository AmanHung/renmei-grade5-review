const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
require('./dist/content');
require('./dist/finals');
const E=require('./dist/engine'),M=require('./dist/mock-engine'),C=require('./dist/mock-c-engine');
const units=REVIEW_UNITS.filter(u=>u.active!==false),bank=units.flatMap(u=>u.questions);
assert.equal(units.length,27);
assert.equal(new Set(bank.map(q=>q.id)).size,2085);
assert.equal(REVIEW_EXAMS.length,30);
for(const u of units){
 assert.equal(REVIEW_UNITS[u.id],u);
 assert.equal(u.cards.length,20);
 assert.equal(new Set(u.cards.map(c=>c.id)).size,20);
 assert.equal(new Set(u.cards.map(c=>c.title)).size,20);
 assert.equal(u.questions.length,({國語:u.grade===5?130:60,英語:40,自然:35,社會:35,數學:123})[u.subject]);
 assert.equal(new Set(u.questions.map(q=>JSON.stringify([q.passage,q.text,q.figure]))).size,u.questions.length);
 const groups=E.readingGroups(u.questions.filter(q=>q.passageId));
 assert.equal(groups.length,({國語:u.grade===5?23:9,英語:5,自然:2,社會:2,數學:1})[u.subject]);
 for(const group of groups){
  const first=group[0];
  assert(first.passage.split('\n\n').length>=3,first.passageTitle);
  if(first.lesson){
   assert(first.reflection&&first.example);
   assert.equal(E.practiceBank(u,'lesson'+first.lesson).length,5);
   assert(!E.practiceBank(u,'reading').includes(first));
  }
  assert.deepEqual(group.map(q=>q.readingOrder),[1,2,3,4,5]);
  assert.equal(new Set(group.map(q=>q.passage)).size,1);
  assert.equal(E.quizOrder([group[2]],bank,true).length,5);
 }
 for(const mode of u.literacyAvailable?['reading','concept']:['concept']){
  const pool=E.practiceBank(u,mode),counts=E.practiceCounts(pool);
  assert(counts.includes(5));
  for(const n of counts){
   const draw=E.sample(pool,n),last=draw.map(q=>q.id);
   const next=E.sample(pool,n,{last,seen:last});
   assert.equal(new Set([...last,...next.map(q=>q.id)]).size,Math.min(pool.length,2*n));
   if(mode==='reading')assert.equal(E.readingGroups(draw).length,n/5);
  }
 }
 for(const q of u.questions){
  assert(q.explanation&&q.text&&!q.explanation.includes('undefined'));
  const p=E.prepare(q);
  if(q.type==='single'||q.type==='boolean')assert.equal(p.options[p.answer],q.options[q.answer]);
  if(p.options)assert.equal(new Set(p.options).size,p.options.length,q.text);
  if(q.type==='multiple')assert.equal(p.answer.length,2);
  if(q.type==='matching')assert.deepEqual(p.answer.map(j=>p.options[j]),q.pairs.map(r=>r[1]));
  if(q.figure)assert.equal(q.answer,q.figure.opening<90?0:q.figure.opening===90?1:2);
  assert(E.correct(p,p.answer));
 }
}
for(const t of REVIEW_EXAMS){
 const paper=t.adaptive?C.select(t,bank,REVIEW_UNITS,[],'test'):t;
 const d=M.create(paper,bank,'test',()=>paper.id);
 assert(M.compatible(d,t,'test'));
 assert.equal(d.questions.length,t.count);
 for(const q of d.questions){
  assert(!q.lesson);const u=REVIEW_UNITS[q.unit];
  assert.equal(u.grade,t.grade);assert.equal(u.subject,t.subject);
  d.answers[q.id]=q.answer;
 }
 for(const g of E.readingGroups(d.questions))assert.equal(g.length,t.unitReading?5:1);
 assert.equal(M.grade(d).score,100);
 if(t.adaptive){
  const slots=t.entries.map(e=>bank.find(q=>q.id===e.questionId));
  const q=bank.filter(q=>!q.lesson&&slots.some(x=>x.unit===q.unit&&x.type===q.type&&!!x.passageId===!!q.passageId)).at(-1);
  const retake=C.select(t,bank,REVIEW_UNITS,[{kind:'answer',learner:'test',questionId:q.id,correct:false}],'test');
  assert(retake.entries.some(e=>e.questionId===q.id));
 }
}
for(const file of ['index','parent']){
 const html=fs.readFileSync('dist/'+file+'.html','utf8');
 assert(html.includes('finals.js'));
 if(file==='index')assert(html.includes('mock-c-engine.js'));
}
console.log('PASS finals: 27 units, 2085 questions, 30 papers');

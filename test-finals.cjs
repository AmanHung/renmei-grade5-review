const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
require('./dist/content');
require('./dist/finals');
const E=require('./dist/engine'),M=require('./dist/mock-engine'),C=require('./dist/mock-c-engine');
const units=REVIEW_UNITS.filter(u=>u.active!==false),bank=units.flatMap(u=>u.questions);
assert.equal(units.length,27);
assert.equal(new Set(bank.map(q=>q.id)).size,2735);
assert.equal(REVIEW_EXAMS.length,30);
const logServer={};
require('node:vm').runInNewContext(fs.readFileSync('gas/Code.gs','utf8'),logServer);
const added=bank.filter(q=>q.dataTable&&/^u\d+-t8[1-4]-r[1-5]$/.test(q.id));
assert.equal(added.length,335);
for(const q of added)logServer.normalizeEvent_({id:'event-test-000001',sessionId:'session-test-0001',learner:'測試',kind:'answer',questionId:q.id,questionType:q.type,elapsedSeconds:2,correct:true});
for(const u of units){
 assert.equal(REVIEW_UNITS[u.id],u);
 assert.equal(u.cards.length,20);
 assert.equal(new Set(u.cards.map(c=>c.id)).size,20);
 assert.equal(new Set(u.cards.map(c=>c.title)).size,20);
 assert.equal(u.questions.length,({國語:u.grade===5?175:105,英語:40,自然:65,社會:65,數學:143})[u.subject]);
 assert.equal(new Set(u.questions.map(q=>JSON.stringify([q.passage,q.text,q.figure]))).size,u.questions.length);
 const groups=E.readingGroups(u.questions.filter(q=>q.passageId));
 assert.equal(groups.length,({國語:u.grade===5?23:9,英語:5,自然:5,社會:5,數學:5})[u.subject]);
 if(['自然','社會','數學'].includes(u.subject)){
  const pool=E.practiceBank(u,'reading');
  assert.deepEqual(E.practiceCounts(pool),[5,10]);
  for(const sequence of [[5],[10],[10,5,10,10,5]]){
   let prior={},cycle=[];
   for(let i=0;i<100;i++){
    const n=sequence[i%sequence.length],round=E.readingRound(pool,n,prior);
    const draw=E.quizOrder(round.picked,pool,false);
    assert.equal(draw.length,n);
    assert(draw.every(q=>!prior.last?.includes(q.id)));
    for(const q of draw.filter(q=>q.readingOrder===1)){
     assert(!cycle.includes(q.passageId));
     cycle.push(q.passageId);
     if(cycle.length===5)cycle=[];
    }
    prior={last:draw.map(q=>q.id),passages:round.passages};
   }
  }
  for(const q of pool){
   assert(q.dataTable.caption&&q.dataTable.rows.length>=3);
   assert(q.passage.length>=160&&q.passage.length>=(u.grade===5?200:160),q.passageTitle);
  }
 }
 for(const group of groups){
  const first=group[0];
  assert(first.passage.split('\n\n').length>=3,first.passageTitle);
  if(first.lesson){
   assert(first.reflection&&first.example);
   const pool=E.practiceBank(u,'lesson'+first.lesson);
   assert.equal(pool.length,20);
   assert.equal(new Set(pool.map(q=>q.text)).size,20);
   assert.deepEqual(E.practiceCounts(pool),[5]);
   // Include an upgrade from the former fixed five-question session.
   let last=pool.slice(0,5).map(q=>q.id);
   for(let i=0;i<25;i++){
    const cycle=[];
    for(let round=0;round<4;round++){
     const draw=E.sample(pool,5,{cycle,last});
     assert.equal(draw.length,5);
     for(const skill of ['文意推論','情感體會','作者用意'])
      assert(draw.some(q=>q.readingSkill===skill));
     assert(draw.every(q=>!last.includes(q.id)));
     last=draw.map(q=>q.id);
     cycle.push(...last);
    }
    assert.equal(new Set(cycle).size,20);
   }
   assert(!E.practiceBank(u,'reading').includes(first));
  }
  assert.deepEqual(group.map(q=>q.readingOrder),Array.from({length:first.lesson?20:5},(_,i)=>i+1));
  assert.equal(new Set(group.map(q=>q.passage)).size,1);
  assert.equal(E.quizOrder([group[2]],bank,true).length,first.lesson?1:5);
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
 if(['自然','社會'].includes(u.subject)){
  const tf=E.practiceBank(u,'judgment');
  assert.equal(tf.length,20);
  assert.equal(tf.filter(q=>q.answer===0).length,10);
  assert.deepEqual(E.practiceCounts(tf),[5,10,20]);
  for(const q of tf){
   assert(q.text.length>=23&&q.explanation.length>=10,q.text);
   logServer.normalizeEvent_({id:'event-test-000001',sessionId:'session-test-0001',learner:'測試',kind:'answer',questionId:q.id,questionType:q.type,elapsedSeconds:2,correct:true});
  }
  for(const n of [5,10,20]){
   let cycle=[],last=[];
   while(cycle.length<20){
    last=E.sample(tf,n,{last,cycle}).map(q=>q.id);
    cycle.push(...last);
   }
   assert.equal(new Set(cycle).size,20);
  }
 }
 for(const q of u.questions){
  if(q.type==='single')assert.equal(q.options.length,4,q.text);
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
 if(['自然','社會'].includes(t.subject))assert.equal(d.questions.filter(q=>q.type==='boolean').length,t.count/2);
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
console.log('PASS finals: 27 units, 2735 questions, 30 papers');

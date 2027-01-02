const test=require('node:test'),assert=require('node:assert/strict'),calc=require('./calculation.js'),E=require('./exam.js');
test('8 fields × 500 cases independently computed from the amounts shown',()=>{
 for(let i=0;i<8;i++)for(let seed=0;seed<500;seed++){
  const q=calc.generate(i,seed),[a,b,c]=q.rows.map(([,v])=>Number(v.replace(/[^\d]/g,'')));
  const expected=[a+b-c,a+b-c,a/b,a*b/100-c,a*(c-b),a/12*(12-b),a*(c-b),a-b-c][i];
  assert.equal(q.value,expected);assert.ok(Number.isSafeInteger(q.value)&&q.value>0);
 }
});
test('graded questions keep their original numbers after a reload and on a retry',()=>{
 const b=calc.bank(['有形固定資産'],12),q=E.sample(b,10,[]),r=E.create(q,10,1000);
 assert.equal(q[0].area,'有形固定資産');assert.equal(new Set(q.map(t=>t.area)).size,8);
 r.items[0].text=q[0].value.toLocaleString('ja-JP');r.items[1].text='5';E.score(r,q,6000);
 assert.equal(E.missed(E.results(r,q,6000)).length,9);
 const restored=E.resolve(r,calc.bank([],9876),id=>calc.generate(...id.split('-').map(Number)));
 assert.deepEqual(restored.map(t=>t.rows),q.map(t=>t.rows));
});

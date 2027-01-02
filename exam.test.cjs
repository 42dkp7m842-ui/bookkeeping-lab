const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const E=require('./exam.js');
const source=fs.readFileSync(__dirname+'/exam.js','utf8');
const bank=()=>Array.from({length:6},(_,i)=>({id:'x'+i,area:'area'+i%3,focus:'x'+i,prompt:'prompt '+i,reference:'ref '+i,keys:['A','B']}));
test('selection handles a short bank, keeps questions unique and prefers recent gaps',()=>{
 const qs=bank();assert.equal(E.sample([],10,[]).length,0);
 const r=E.sample(qs,10,[{items:[{focus:'x5',grade:0}]}]);
 assert.equal(r[0].id,'x5');assert.equal(new Set(r.slice(0,3).map(t=>t.area)).size,3);
 assert.equal(new Set(r.map(t=>t.id)).size,6);
});
test('skip invalid attempts or a stale reference after a deck change',()=>{
 const b=bank(),r=E.create(b,5,1000);assert.deepEqual(E.resolve(r,b),b);
 assert.equal(E.resolve({...r,i:300},b),null);
 assert.equal(E.resolve(r,b.slice(1)),null);
 b[0].reference='changed';assert.equal(E.resolve(r,b),null);
});
test('unanswered and partial responses stay in the retry list, drafts do not enter history',()=>{
 const b=bank().slice(0,2),r=E.create(b,10,1000);
 r.items[0].text='private text';E.score(r,b,61000);
 assert.equal(E.results(r,b,62000),null);r.items[0].grade=1;
 const report=E.results(r,b,65000);assert.equal(report.secs,60);assert.equal(E.missed(report).length,2);
 assert.doesNotMatch(JSON.stringify(report),/private text|ref |prompt /);
});
test('Japanese amount input with grouping and full-width digits',()=>{
 for(const v of ['１２３，０００','123000円','123,000 円'])assert.equal(E.amount(v),123000);
 for(const v of ['','1,23','1e6','1.25','-1','7,0,1'])assert.equal(E.amount(v),null);
});
function mount(memory,kind='theory'){
 let events={},entry,opener,html='',visible=false,stage;
 const mock={style:{},focus(){},toggleAttribute(){},setAttribute(){},classList:{toggle(){}},querySelector(){return mock},querySelectorAll(){return []}};
 const dlg={...mock,addEventListener(k,f){events[k]=f},get innerHTML(){return html},set innerHTML(s){html=s},showModal(){visible=true},close(){visible=false},get open(){return visible}};
 class Element{
  attachShadow(){return this.shadowRoot={querySelector(){return dlg},addEventListener(k,f){opener=f}}}
  setAttribute(){}toggleAttribute(){}
 }
 const ctx={document:{body:{append(){}},createElement:()=>new Element(),documentElement:{dataset:{},style:{}},querySelectorAll:()=>entry?[entry]:[]},
  window:{addEventListener(){}},HTMLElement:Element,MutationObserver:class{observe(){}},customElements:{define(k,El){stage=El}},matchMedia:()=>({matches:false}),
  localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},confirm:()=>true,setInterval(){},clearInterval(){}};
 vm.runInNewContext(source,ctx);ctx.ExamRoom.setup({kind,name:'test',heading:'test',tagline:'test',bank});
 entry=new stage();entry.connectedCallback();
 function button(cmd){return {target:{closest(){return {dataset:{cmd},getRootNode:()=>({host:entry}),isConnected:true}}}}}
 return {open(cmd='open'){opener(button(cmd));return html},click(cmd){events.click(button(cmd));return html},input(text){events.input({target:{id:'answer',value:text}})},html:()=>html};
}
test('write, flag, pause, reload, inspect, submit, self-grade, inspect history and retry',()=>{
 const m=new Map();let room=mount(m);room.open();room.click('start');room.input('<b>AB</b>');room.click('flag');room.click('close');
 room=mount(m);assert.match(room.open(),/見直し中/);assert.match(room.html(),/&lt;b&gt;AB/);
 assert.match(room.click('check'),/未解答 2 問/);assert.match(room.click('submit'),/重要語の照合/);
 room.click('grade:2');room.click('next');room.click('next');assert.match(room.click('finish'),/演習結果/);
 assert.doesNotMatch([...m.values()][0],/<b>AB/);
 assert.match(room.click('history'),/分野別/);room.click('record:0');assert.match(room.click('retry'),/01　\/　2/);
 room.click('discard');assert.equal(JSON.parse([...m.values()][0]).run,null);
});
test('detect changes by a second tab without overwriting them',()=>{
 const m=new Map(),a=mount(m);a.open();a.click('start');const b=mount(m);b.open();b.input('newer');
 a.input('stale');assert.match([...m.values()][0],/newer/);assert.doesNotMatch([...m.values()][0],/stale/);
});

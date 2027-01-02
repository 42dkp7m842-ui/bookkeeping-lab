/* Standalone, local rehearsal. No writes to the host application's learning records. */
(function(root){
 'use strict';
 const fmt=n=>n.toLocaleString('ja-JP'),esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const norm=s=>String(s).normalize('NFKC').replace(/\s/g,'').toLowerCase();
 const amount=s=>{
  const v=String(s).normalize('NFKC').trim().replace(/\s*円$/,'');
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v))return null;
  const n=Number(v.replace(/,/g,''));return Number.isSafeInteger(n)?n:null;
 };
 const duration=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 const spent=(run,now=Date.now())=>run.ms+(run.start?Math.max(0,now-run.start):0);
 function sample(bank,count,records,rand=Math.random){
  const seen=new Map();
  for(const row of records)for(const mark of row.items)if(!seen.has(mark.focus))seen.set(mark.focus,mark.grade);
  const pool=bank.map(q=>({q,score:(seen.has(q.focus)?(seen.get(q.focus)<2?6:-2):0)+(Number(q.priority)||0),shuffle:rand()}))
    .sort((a,b)=>b.score-a.score||a.shuffle-b.shuffle);
  const out=[],used=new Set();
  while(out.length<count&&pool.length){
   const i=pool.findIndex(x=>!used.has(x.q.area));
   if(i<0){used.clear();continue}
   const {q}=pool.splice(i,1)[0];used.add(q.area);out.push(q);
  }
  return out;
 }
 // Check that the same local prompt and key are still available after an import.
 function signature(q){
  const str=JSON.stringify([q.prompt,q.reference,q.rows,q.value]);
  let h=5381;for(let i=0;i<str.length;i++)h=Math.imul(h,33)^str.charCodeAt(i);
  return str.length+'-'+(h>>>0);
 }
 function create(items,minutes,now,custom=null){
  return {items:items.map(q=>({id:q.id,sig:signature(q),text:'',flag:false,grade:null,reason:''})),custom,
   minutes,ms:0,start:now,stage:'write',i:0};
 }
 function resolve(run,bank,regenerate){
  try{
   if(!run||!['write','mark'].includes(run.stage)||!Array.isArray(run.items)||!run.items.length||run.items.length>10||
    !Number.isInteger(run.i)||!run.items[run.i]||!Number.isFinite(run.ms)||run.ms<0||![0,5,10,20].includes(run.minutes))return null;
   const lookup=new Map(bank.map(q=>[q.id,q])),items=run.items.map(x=>{
    if(typeof x.text!=='string'||![null,0,1,2].includes(x.grade))throw Error();
    const q=run.custom||lookup.get(x.id)||regenerate?.(x.id);
    if(!q||typeof q.reference!=='string'||typeof q.prompt!=='string'||q.id!==x.id||signature(q)!==x.sig)throw Error();
    return q;
   });
   return items;
  }catch{return null}
 }
 function score(run,bank,now){
  run.ms=spent(run,now);run.start=null;run.i=0;run.stage='mark';
  run.items.forEach((x,i)=>{
   if(!x.text.trim()){x.grade=0;x.reason='未解答'}
   else if(bank[i].value!=null)x.grade=amount(x.text)===bank[i].value?2:0;
  });
 }
 function results(run,bank,at){
  if(run.stage!=='mark'||run.items.some(x=>x.grade==null))return null;
  const items=run.items.map(({grade,reason,flag,id,sig},i)=>({id,sig,grade,reason,flag,focus:bank[i].focus,area:bank[i].area}));
  return {at,secs:Math.floor(run.ms/1000),minutes:run.minutes,items,custom:!!run.custom};
 }
 const missed=row=>row.items.filter(x=>x.grade<2);
 const perfect=row=>row.items.length-missed(row).length;
 const logic={sample,signature,amount,create,resolve,spent,score,results,missed};
 if(typeof module==='object'){module.exports=logic;return}
 const svg=(d,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${d}"/></svg>`;
 const arrow=svg('M4 12h16m-7-7 7 7-7 7'),back=svg('M20 12H4m7 7-7-7 7-7'),clock=svg('M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',17),flag=svg('M5 21V4c5-4 8 4 14 0v10c-6 4-9-4-14 0',18);
 const grades=['要復習','一部再現','再現できた'];
 const btn=(a,t,c='',attrs='')=>`<button type="button" data-cmd="${a}" class="${c}" ${attrs}>${t}</button>`;
 const chip=(a,t,on)=>btn(a,t,'chip',`aria-pressed="${on}"`);
 const options=(k,data,current)=>`<div class="chips">${data.map(([val,label])=>chip(k+':'+val,label,current===val)).join('')}</div>`;
 const label=(key,t)=>`<div class="eyebrow">${key}</div><h2>${t}</h2>`;
 const date=at=>new Date(at).toLocaleDateString('ja-JP',{month:'short',day:'numeric'});
 function illustration(kind){
  const line='<path d="M14 28h54M14 39h46M14 50h52M14 61h30"/>';
  const paper=`<rect width="84" height="98" rx="5" fill="var(--cover)"/><path d="M14 14h20" stroke-width="4" stroke="var(--pop)"/>${line}<circle cx="60" cy="78" r="12" stroke="var(--pop)"/><path stroke="var(--pop)" d="m54 78 4 4 8-9"/>`;
  const calc='<rect width="82" height="100" rx="9" fill="var(--cover)"/><rect x="9" y="9" width="64" height="20" rx="3"/><path d="M40 15v8m8-8v8m8-8v8m8-8v8" stroke="var(--pop)"/>'+Array.from({length:12},(_,i)=>`<rect x="${10+i%4*16}" y="${38+Math.floor(i/4)*19}" width="12" height="14" rx="3" ${i===11?'fill="var(--pop)"':''}/>`).join('')+'</g>';
  const books=`<g transform="translate(0 33)">${[20,10,0].map((y,i)=>`<path d="M8 ${y+12} 63 ${y-16} 120 ${y+11} 66 ${y+39}Z M8 ${y+12}v9l58 28 54-28v-10M66 ${y+39}v10" fill="var(--cover)" stroke="${i===1?'var(--pop)':'currentColor'}"/>`).join('')}<path d="m34 1 24 12v22l6-3 6 10V18L46 -5Z" fill="var(--pop)" stroke="none"/></g>`;
  return `<svg class="art" viewBox="0 0 150 140" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><circle cx="76" cy="69" r="61" opacity=".22" stroke-dasharray="2 5"/>${kind==='law'?books:kind==='calc'?'<g transform="translate(14 28) rotate(-13 41 50)">'+paper+'</g><g transform="translate(49 17) rotate(11 41 50)">'+calc:'<g transform="translate(18 28) rotate(-10 42 49)">'+paper+'</g><g transform="translate(48 13) rotate(10 42 49)">'+paper+'</g>'}</svg>`
 }
 const styles=`
:host{display:block;min-width:0;grid-column:1/-1;--cover:#152e4c;--pop:#bde4ff;--ink:#172a31;--quiet:#50616a;--paper:#fff;--page:#f3f5f6;--line:#d7dfe2;--accent:#235e91;--tint:#e6f1fa;--warn:#9a431e;--shade:#ffede0;font:500 15px/1.65 system-ui,-apple-system,sans-serif;letter-spacing:normal;text-align:left;overflow-wrap:anywhere;color:var(--ink)}
:host([kind=calc]){--cover:#103d35;--pop:#d0ebad;--accent:#136858;--tint:#def3e7}
:host([kind=law]){--cover:#262943;--pop:#f6dba2;--accent:#505595;--tint:#ededfb}
:host([night]){--ink:#f0f5f4;--quiet:#b5c5cc;--page:#10181f;--paper:#1b2731;--line:#394952;--accent:var(--pop);--tint:#293d48;--warn:#ffc49a;--shade:#432f28;color-scheme:dark}
*,*:after,*:before{box-sizing:border-box}button,input,textarea,select{font:inherit;letter-spacing:inherit;color:inherit}
button,summary,select{cursor:pointer;touch-action:manipulation}
button,select{min-height:46px;background:var(--paper);border:1px solid var(--line);border-radius:11px;padding:9px 15px;font-size:14px;font-weight:650}
button{display:inline-flex;justify-content:center;align-items:center;gap:7px;line-height:1.45}button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid #319bd4;outline-offset:3px}
button:active:not(:disabled){transform:translateY(1px)}
svg{flex:none;vertical-align:middle}p,h2,h3,fieldset{margin:0}p{white-space:pre-wrap}p+p{margin-top:12px}
small,.muted,.hint{color:var(--quiet);font-size:13px}h2{font-size:clamp(22px,3vw,29px);letter-spacing:-.035em;line-height:1.45}h3{font-size:17px;line-height:1.55}
.eyebrow,.num{font-variant-numeric:tabular-nums}.eyebrow{font-size:11px;letter-spacing:.14em;font-weight:750;color:var(--accent)}
.primary{background:var(--accent);color:var(--paper);border-color:transparent}
.ghost{border:none;background:none;color:var(--accent);padding:6px 8px}
.full{width:100%}.row,.split,.actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.split{justify-content:space-between}
.actions{margin-top:18px}.actions>*{flex:1 1 auto}.actions .primary{flex:3 1 auto}
.entry{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) 148px;gap:18px;position:relative;background:var(--cover);color:#fff;border-radius:19px;padding:24px clamp(18px,4vw,34px);overflow:hidden;margin:14px 0 20px}
.entry .eyebrow{color:var(--pop)}.entry h2{font-size:clamp(20px,3.2vw,28px);margin:4px 0}.entry p{font-size:14px;line-height:1.7;color:#e6efef}
.art{width:100%;color:#f3f8f9;pointer-events:none}
.entry .row{margin-top:16px}.entry .primary{color:var(--cover);background:var(--pop);font-size:15px;padding-inline:18px}.entry .ghost{color:#fff}
dialog{margin:0 auto;border:none;background:var(--page);color:var(--ink);width:100%;height:100%;max-height:100dvh;max-width:100%;padding:0;overscroll-behavior:contain;font:inherit;text-align:left;overflow:auto;scrollbar-gutter:stable}
dialog::backdrop{background:#10191c99}
header{z-index:4;position:sticky;top:0;padding-top:env(safe-area-inset-top);border-bottom:1px solid var(--line);background:var(--paper)}
header>div,main{margin:auto;width:min(100%,880px);padding:8px clamp(15px,4vw,32px)}
header b{font-size:15px}header .split{flex-wrap:nowrap}
main{padding-top:clamp(19px,4vw,40px);padding-bottom:calc(60px + env(safe-area-inset-bottom))}main:focus{outline:0}
.block,.sheet{background:var(--paper);border:1px solid var(--line);border-radius:17px;padding:clamp(16px,3vw,26px);margin-top:18px;min-width:0}
.sheet{line-height:1.9}.sheet p{font-size:16px}.sheet h3{margin:10px 0}
.chips{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0 16px}
.chip{min-width:44px;flex:1;padding:7px 9px}
[aria-pressed=true],.chosen{background:var(--tint);border-color:var(--accent);color:var(--accent)}
select,textarea,input{display:block;width:100%;padding:12px;font-size:16px;border:1px solid var(--line);border-radius:11px;background:var(--paper);margin:8px 0 12px;min-width:0}
textarea{resize:vertical;line-height:1.8;min-height:142px}
input{font:600 24px/1.5 ui-monospace,monospace;font-variant-numeric:tabular-nums}
label,legend{font-size:14px;font-weight:650}fieldset{padding:0;border:0;min-width:0}
summary{padding:10px 0;min-height:46px;font-weight:650}
.strip{padding:12px 15px;border-radius:11px;background:var(--tint);color:var(--accent);font-size:14px;margin:14px 0}
.warn{color:var(--warn);background:var(--shade)}.issue:not(:empty){background:var(--shade);color:var(--warn);padding:10px 16px;position:sticky;top:65px;z-index:4}
.track{height:5px;background:var(--line);border-radius:5px;overflow:hidden}.track i{display:block;height:100%;background:var(--accent)}
.tick{font-weight:700;display:inline-flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums;padding:4px 8px;border-radius:8px;font-size:16px}
.pager{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.pager button{position:relative;min-width:47px;padding:7px 11px}
.pager [aria-current=step]{outline:2px solid var(--accent);outline-offset:1px}.pager .pin:before{content:"";position:absolute;right:4px;top:4px;width:7px;height:7px;background:#e28e33;border-radius:50%}
.fact{border-bottom:1px solid var(--line);padding:10px 0}.fact:last-child{border:0}.fact strong{font-variant-numeric:tabular-nums}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.grid>div{min-width:0}
.quote{white-space:pre-wrap;border-left:3px solid var(--line);padding:4px 0 4px 13px;font-size:16px;line-height:1.95}
.quote.key{border-color:var(--accent)}
.tag{display:inline-block;font-size:13px;border-radius:7px;padding:4px 9px;margin:3px;background:var(--page);color:var(--quiet)}
.tag.good{background:var(--tint);color:var(--accent)}
.score{font-size:42px;letter-spacing:-.04em;font-weight:580;font-variant-numeric:tabular-nums}.score small{font-size:18px}
.ring{display:grid;place-items:center;width:100px;height:100px;border-radius:50%;background:conic-gradient(var(--accent) var(--v),var(--line) 0)}
.ring b{display:grid;place-items:center;border-radius:50%;background:var(--paper);width:83px;height:83px;font-size:22px}
.review{margin-top:14px}.review summary{font-size:14px}.review .quote{font-size:14px}
@media(max-width:630px){.grid{grid-template-columns:1fr}.entry{grid-template-columns:1fr;gap:0;padding:18px}.entry h2{max-width:calc(100% - 67px)}.entry p{max-width:calc(100% - 62px)}.art{position:absolute;right:6px;top:10px;width:78px}.entry .row{gap:7px}.entry .primary{padding-inline:13px}.ring{width:75px;height:75px}.ring b{width:61px;height:61px;font-size:18px}.chip{font-size:13px}.actions button{padding-inline:10px}}
@media(max-width:350px){.art{display:none}.entry h2,.entry p{max-width:none}.ring{display:none}header b{font-size:13px}.tick{font-size:14px}}
`;
function setup({kind,name,heading,tagline,bank,regenerate,notice='',empty=false}){
  const numeric=kind==='calc',key='rehearsal-v1-'+kind;
  const read=()=>localStorage.getItem(key);
  let disk=null,data={run:null,records:[]},locked=false,error='',list=[],pool=[],page='plan',area='',size=3,minutes=10,custom=false,manual={prompt:'',reference:''},report=null,solutions=null;
  let timer,focusBack,overflow;
  const host=document.createElement('div'),shadow=host.attachShadow({mode:'open'});
  host.setAttribute('kind',kind);
  shadow.innerHTML='<style>'+styles+'</style><dialog aria-label="'+esc(name)+' 実戦演習"></dialog>';
  document.body.append(host);
  const dlg=shadow.querySelector('dialog'),$=s=>dlg.querySelector(s);
  const dark=()=>document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  function theme(){[host,...document.querySelectorAll('exam-entry')].forEach(x=>x.toggleAttribute('night',dark()))}
  new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',theme);
  function load(){
   error='';locked=false;
   try{
    disk=read();const d=disk?JSON.parse(disk):{run:null,records:[]};
    if(!Array.isArray(d.records)||d.records.some(r=>!r||!Array.isArray(r.items)||!r.items.length||r.items.some(x=>!x||![0,1,2].includes(x.grade))))throw Error();
    data=d;
   }catch{data={run:null,records:[]};locked=true;error='途中の記録を読み込めません。上書き保護のため保存を止めています。'}
  }
  function warn(s){error=s;if($('.issue'))$('.issue').textContent=s}
  function save(){
   if(locked)return false;
   try{
    if(read()!==disk){locked=true;warn('別の画面で更新されました。上書きを停止しました。閉じて開き直してください。');return false}
    const next=JSON.stringify(data);localStorage.setItem(key,next);disk=next;warn('');return true;
   }catch{warn('この端末に保存できません。画面を閉じる前に答案を控えてください。');return false}
  }
  load();
  function entry(el){
   const run=data.run,latest=data.records[0],n=run?.items?.length||0;
   const lead=n?(run.stage==='mark'?'採点の続き':'演習の続き')+'　'+(run.i+1)+' / '+n+' 問':heading;
   const summary=n?'途中の答案をこのブラウザに保存しています。':tagline;
   el.shadowRoot.innerHTML=`<style>${styles}</style><section class="entry" aria-label="実戦演習">
    <div><div class="eyebrow">実戦演習　/　${numeric?'CALCULATION':'WRITTEN'}</div><h2>${esc(lead)}</h2><p>${esc(summary)}</p>
    <div class="row">${btn('open', (n?'再開する':'演習を設定')+arrow,'primary') }${btn('history','成績を見る','ghost')}</div>
    ${latest?`<p style="font-size:12px;margin-top:10px">前回　${date(latest.at)}　${numeric?'正解':'再現'} ${perfect(latest)} / ${latest.items.length} 問　·　${duration(latest.secs)}</p>`:''}</div>${illustration(kind)}</section>`;
  }
  customElements.define('exam-entry',class extends HTMLElement{
   constructor(){
    super();this.attachShadow({mode:'open'});
    this.shadowRoot.addEventListener('click',e=>{
     const b=e.target.closest('button');if(!b)return;focusBack=b;
     open(b.dataset.cmd==='history'?'history':'plan');
    });
   }
   connectedCallback(){this.setAttribute('kind',kind);this.toggleAttribute('night',dark());entry(this)}
  });
  const refresh=()=>document.querySelectorAll('exam-entry').forEach(entry);
  window.addEventListener('storage',e=>{if(e.key===key&&!dlg.open){load();refresh()}});
  window.addEventListener('pageshow',()=>{if(!dlg.open){load();refresh()}});
  function open(target){
   load();area='';report=null;solutions=null;manual={prompt:'',reference:''};
   pool=bank().filter(q=>q&&q.prompt&&q.reference);
   custom=empty&&!pool.length;page=target;
   if(data.run&&page==='plan'){
    list=resolve(data.run,pool,regenerate);
    if(!list)page='invalid';
    else{page=data.run.stage;if(page==='write'){data.run.start=data.run.start||Date.now();save()}}
   }
   overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
   theme();dlg.showModal();draw();timer=setInterval(tick,1000);
  }
  function pause(){
   const r=data.run;
   if(r?.start){r.ms=spent(r);r.start=null;save()}
  }
  function close(){
   pause();clearInterval(timer);dlg.close();document.documentElement.style.overflow=overflow;
   const el=focusBack?.getRootNode()?.host;
   if(locked)load();refresh();el?.shadowRoot.querySelector('button')?.focus({preventScroll:true});
   dlg.innerHTML='';pool=[];list=[];solutions=null;manual={prompt:'',reference:''};
  }
  dlg.addEventListener('cancel',e=>{e.preventDefault();if(!error)close();else if(confirm('未保存の内容があれば失われます。閉じますか？'))close()});
  window.addEventListener('pagehide',()=>{if(dlg.open&&['write','review'].includes(page))pause()});
  window.addEventListener('pageshow',()=>{if(dlg.open&&['write','review'].includes(page)&&data.run){data.run.start=Date.now();save()}});
  function tick(){
   const r=data.run,box=$('.tick');if(!box||!r)return;
   const sec=Math.floor(spent(r)/1000),limit=r.minutes*60,late=limit>0&&sec>=limit;
   box.classList.toggle('warn',late);
   box.querySelector('span').textContent=(late?'超過 ':limit?'残り ':'経過 ')+duration(limit?Math.abs(limit-sec):sec);
  }
  const gradeName=k=>numeric?(k===2?'正解':'不正解'):grades[k];
  const filtered=()=>area===''?pool:pool.filter(x=>x.area===area);
  const fields=()=>[...new Set(pool.map(x=>x.area))];
  const noticeBar=()=>notice?`<p class="strip warn">${esc(notice)}</p>`:'';
  function plan(){
   const total=custom?1:Math.min(size,filtered().length),source=fields();
   return `${label('PRACTICE SET　 /　'+name,'実戦演習を組む')}
   <p class="muted">${numeric?'数値を変えて出題します。全問を解いてから計算式と正答を確認します。':'手がかりを見ずに書き、最後にまとめて見本と照合します。'}</p>
   ${noticeBar()}
   <div class="grid"><div class="block">
   ${empty&&pool.length?options('source',[['deck','登録教材'],['own','手元の一題']],custom?'own':'deck'):''}
   ${custom?`<h3>手元の一題で試す</h3><p class="muted">教材の取り込みは不要です。自分の問と答えを用意してください。</p>
   <label>問題文<textarea id="prompt" maxlength="3000" placeholder="説明したい論点を入力">${esc(manual.prompt)}</textarea></label>
   <label>照合用の答案<textarea id="reference" maxlength="8000" placeholder="演習中は隠れます">${esc(manual.reference)}</textarea></label>`:
   `<label>出題範囲<select id="area"><option value="">全分野から選ぶ</option>${source.map((v,i)=>`<option value="${i}" ${area===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
   <fieldset><legend>問題数</legend>${options('size',[3,5,10].map(n=>[n,n+'問']),size)}</fieldset>
   <p class="hint">${numeric?'全8分野。登録問題でつまずいた分野も優先します。':'解答のある教材が対象です。範囲内の問題が少ない場合は出題数を調整します。'} 誤答のあった問題や分野を優先し、出題の偏りを抑えます。</p>`}
   </div><div class="block">
   <fieldset><legend>目安時間</legend>${options('minutes',[[5,'5分'],[10,'10分'],[20,'20分'],[0,'なし']],minutes)}</fieldset>
   <h3>${total}問　·　${minutes?minutes+'分':'時間制限なし'}</h3>
   <p class="muted">時間を過ぎても続けられます。中断中は時計が止まります。</p>
   <div class="actions">${btn('start','演習を始める '+arrow,'primary',!total||locked?'disabled':'')}</div>
   <p class="strip">通常の成績・復習日${numeric?'・自力2問の目標':''}とは別に記録します。</p>
   <small>途中の答案はこのブラウザに1件保存し、採点完了後に消去します。成績は直近30回分を保存。同期・バックアップの対象外です。</small>
   </div></div>${btn('history','これまでの成績を見る','ghost')}`
  }
  function start(questions,customCard=null){
   if(!questions.length||data.run||locked)return;
   list=questions;data.run=create(list,minutes,Date.now(),customCard);page='write';save();draw();
  }
  function pager(r){
   return `<div class="pager" role="group" aria-label="問題番号">${r.items.map((x,i)=>{
    const done=page==='mark'?x.grade!=null:!!x.text.trim();
    return btn('jump:'+i,(i+1)+(done?' ✓':''),(done?'chosen ':'')+(x.flag?'pin':''),`aria-label="${i+1}問目 ${done?(page==='mark'?'採点済み':'記入済み'):'未完了'} ${x.flag?'見直し':''}" ${r.i===i?'aria-current="step"':''}`)
   }).join('')}</div>`
  }
  const facts=q=>(q.rows||[]).map(([k,v])=>`<div class="fact split"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
  const crumbs=(r,q)=>`<div class="eyebrow">QUESTION　${String(r.i+1).padStart(2,'0')}　/　${r.items.length}</div><h2>${esc(q.area)}</h2>`;
  function write(){
   const r=data.run,x=r.items[r.i],q=list[r.i];
   return `<div class="split"><div>${crumbs(r,q)}</div>${btn('flag',flag+(x.flag?'見直し中':'見直す'),'chip',`aria-pressed="${x.flag}"`)}</div>
   ${pager(r)}
   <div class="sheet"><p>${esc(q.prompt)}</p>${facts(q)}</div>
   <div class="block"><label>${numeric?'解答額（円）':'あなたの答案'}
   ${numeric?`<input id="answer" inputmode="numeric" autocomplete="off" maxlength="24" value="${esc(x.text)}" placeholder="金額を入力">`:`<textarea id="answer" rows="6" maxlength="10000" placeholder="要件や根拠も含め、自分の言葉で再現してください。">${esc(x.text)}</textarea>`}</label>
   <div class="split"><small id="length"></small><small id="local" role="status"></small></div>
   <div class="actions">${btn('prev',back+' 前へ','',r.i?'':'disabled')}${r.i===list.length-1?'':btn('check','見直し一覧')}${r.i===list.length-1?btn('check','提出前の確認','primary'):btn('next','次の問題 '+arrow,'primary')}</div></div>
   <p class="hint">閉じると時計が止まります。未解答のままでも次に進めます。</p>`
  }
const bad=x=>numeric&&!!x.text.trim()&&amount(x.text)===null;
  function review(){
   const r=data.run,blank=r.items.filter(x=>!x.text.trim()).length,flagged=r.items.filter(x=>x.flag).length,invalid=r.items.some(bad);
   return `${label('REVIEW','提出前の確認')}<div class="strip">記入済み ${list.length-blank} / ${list.length} 問　·　未解答 ${blank} 問　·　見直し ${flagged} 問</div>
   <div class="block">${list.map((q,i)=>{
    const x=r.items[i];
    return `<div class="fact split"><div><strong>${i+1}. ${esc(q.area)}</strong><p class="muted">${x.flag?'見直し　':''}${bad(x)?'金額の形式を確認':x.text.trim()?esc(x.text.trim().slice(0,46))+(x.text.trim().length>46?'…':''):'未解答'}</p></div>${btn('jump:'+i,'戻る '+arrow,'ghost','aria-label="'+(i+1)+'問目に戻る"')}</div>`
   }).join('')}</div>
   <p class="strip ${blank||invalid?'warn':''}">${invalid?'金額は整数で入力してください。':(blank?'未解答は'+gradeName(0)+'になります。':'')+'提出後は答案を変更できません。'}</p>
   <div class="actions">${btn('write','演習に戻る') }${btn('submit','提出して採点へ '+arrow,'primary',invalid||locked?'disabled':'')}</div>`
  }
  function compare(q,x){
   const words=[...new Set((q.keys||[]).filter(w=>typeof w==='string'&&w.trim()))];
   return `<div class="grid"><div><h3>あなたの答案</h3><p class="quote">${esc(x.text.trim()||'未解答')}</p></div><div><h3>${numeric?'計算式と正答':'照合用の答案'}</h3><p class="quote key">${esc(q.reference)}</p></div></div>
   ${words.length?`<div class="review"><h3>重要語の照合</h3>${words.map(w=>norm(x.text).includes(norm(w))?`<span class="tag good">✓ ${esc(w)}</span>`:`<span class="tag">未検出　${esc(w)}</span>`).join('')}<p class="hint">文字の一致のみを示します。正誤は文意や条件から判断してください。</p></div>`:''}`;
  }
  function marking(){
   const r=data.run,x=r.items[r.i],q=list[r.i],n=r.items.filter(t=>t.grade===null).length;
   const choices=numeric?['式の選択','計算','転記','時間不足']:['知識不足','条件の見落とし','表現','時間不足'];
   return `${crumbs(r,q)}${pager(r)}
   <div class="sheet"><details><summary>問題文を確認</summary><p>${esc(q.prompt)}</p>${facts(q)}</details>${compare(q,x)}</div>
   <div class="block">${numeric||!x.text.trim()?`<h3>${x.text.trim()?'自動採点':'未解答'}　·　${gradeName(x.grade)}</h3>`:
    `<fieldset><legend>要件と結論を再現できましたか？</legend>${options('grade',grades.map((g,i)=>[i,g]),x.grade)}</fieldset>`}
   ${x.grade!==null&&x.grade<2&&x.text.trim()?`<fieldset><legend>つまずいた理由（任意）</legend>${options('reason',choices.map(v=>[v,v]),x.reason)}</fieldset>`:''}
   <div class="actions">${btn('prev',back+' 前へ','',!r.i?'disabled':'')}
   ${r.i<list.length-1?btn('next','次の答案 '+arrow,'primary'):n?btn('unmarked','未採点へ（'+n+'問）','primary'):btn('finish','結果を見る '+arrow,'primary',locked?'disabled':'')}</div></div>`
  }
  function retryable(row){
   return missed(row).map(x=>{
    const q=pool.find(t=>t.id===x.id)||regenerate?.(x.id);
    return q&&signature(q)===x.sig?q:null;
   }).filter(Boolean)
  }
  function summary(row){
   const n=row.items.length,ok=perfect(row),pct=Math.round(ok*100/n);
   return `<div class="split"><div><strong>${numeric?'正解':'再現できた問題'}</strong><div class="score">${ok} <small>/ ${n} 問</small></div><small>解答時間　${duration(row.secs)}　${row.minutes?'目安 '+row.minutes+'分':''}</small></div>
   <div class="ring" style="--v:${pct}%"><b>${pct}%</b></div></div>`
  }
  function result(){
   const wrong=missed(report),again=retryable(report),reason=wrong.find(x=>x.reason&&x.reason!=='未解答')?.reason;
   const advice={'式の選択':'金額を入れる前に、必要な式を書き出しましょう。','計算':'式を一行ずつ分けて、もう一度計算しましょう。','転記':'単位と桁を先に確認しましょう。','知識不足':'見本を読んだ後、答えを隠して要件を言い直しましょう。','条件の見落とし':'問題にある条件を先に箇条書きにしましょう。','表現':'重要な用語を先に挙げ、結論まで書き切りましょう。','時間不足':'目安時間を外し、最後まで解きましょう。'};
   const detail=report.items.map((x,i)=>{
    const head=`${i+1}. ${esc(x.area)}　·　${gradeName(x.grade)}${x.flag?'　⚑':''}${x.reason?'　/ '+esc(x.reason):''}`;
    return solutions?`<details class="review"><summary>${head}</summary><p>${esc(list[i].prompt)}</p>${facts(list[i])}${compare(list[i],solutions[i])}</details>`:`<div class="fact">${head}</div>`;
   }).join('');
   return `${label(date(report.at)+'　 /　RESULTS','演習結果')}<div class="block">${summary(report)}
   <p class="strip">${wrong.length?esc(wrong[0].area)+'から復習しましょう。'+(advice[reason]||''):'全問'+(numeric?'正解':'再現')+'。次は別の分野にも取り組んでみましょう。'}</p>
   <div class="actions">${data.run?btn('resume','中断した演習に戻る','primary'):((again.length?btn('retry','解き直す　'+again.length+' 問 '+arrow,'primary'):'')+btn('plan','次の演習を組む',again.length?'':'primary'))}</div>
   ${!data.run&&wrong.length>again.length?'<small>手入力の一題や、変更・削除された教材は解き直しの対象外です。</small>':''}</div>
   <div class="block"><h3>問題ごとの結果</h3>${detail}</div><p class="hint">${solutions?'この画面を離れると答案は残りません。':''}通常の成績とは別の記録です。</p>${btn('history','成績の一覧へ','ghost')}`
  }
  function history(){
   const rows=data.records,areas=new Map();
   rows.forEach(r=>r.items.forEach(x=>{
    const t=areas.get(x.area)||{n:0,ok:0};t.n++;if(x.grade===2)t.ok++;areas.set(x.area,t);
   }));
   const ranking=[...areas].sort((a,b)=>a[1].ok/a[1].n-b[1].ok/b[1].n);
   return `${label('PRACTICE HISTORY','実戦演習の成績')}<p class="muted">このブラウザの直近30回。解き直しも1回として集計します。</p>
   ${rows.length?`<div class="block"><h3>分野別の${numeric?'正解':'再現'}率</h3>
   ${ranking.map(([name,t])=>`<div class="fact"><div class="split"><b>${esc(name)}</b><small>${t.ok} / ${t.n} 問　${Math.round(t.ok*100/t.n)}%</small></div><div class="track"><i style="width:${100*t.ok/t.n}%"></i></div></div>`).join('')}</div><div class="block"><h3>実施履歴</h3>
   ${rows.map((r,i)=>`<div class="fact split"><div><b>${date(r.at)}　${perfect(r)} / ${r.items.length} 問</b><p class="hint">${duration(r.secs)}　·　要復習 ${missed(r).length}問</p></div>${btn('record:'+i,'詳細 '+arrow,'ghost')}</div>`).join('')}</div>`:'<div class="block"><h3>まだ演習の記録がありません</h3><p>採点を終えると分野別の結果がここに残ります。</p></div>'}
   <div class="actions">${data.run?btn('resume','続きに戻る','primary'):btn('plan','演習を設定','primary')}${rows.length?btn('clear','成績を消去','ghost'):''}</div>`
  }
function update(){
   if(page!=='write')return;
   const x=data.run.items[data.run.i];
   $('#length').textContent=numeric?(bad(x)?'整数で入力してください':'カンマ・全角数字に対応'):Array.from(x.text).length+' 文字';
   $('#local').textContent=error?'未保存':'この端末に保存済み';
  }
  function draw(){
   const active=['write','mark','review'].includes(page);
   const view={plan,write,mark:marking,result,history,review,invalid:()=>'<div class="block">教材の内容が変わったため、この演習を再開できません。元の教材に戻すか、中断した演習を破棄してください。</div>'};
   const showTime=page==='write'||page==='review';
   dlg.innerHTML=`<header><div class="split"><b>${name}</b>${showTime?`<div class="tick">${clock}<span></span></div>`:'<small>実戦演習</small>'}${btn('close',active?'中断':'閉じる','ghost')}</div></header>
   <div class="issue" role="alert">${esc(error)}</div><main tabindex="-1">
   ${view[page]()}${active||page==='invalid'?`<div class="actions">${btn('discard','この演習を破棄','ghost')}</div>`:''}</main>`;
   update();tick();dlg.scrollTop=0;$('main').focus({preventScroll:true});
  }
  function step(i){
   if(!list[i])return;
   data.run.i=i;save();draw();
  }
  dlg.addEventListener('input',e=>{
   const el=e.target;
   if(el.id==='answer'){data.run.items[data.run.i].text=el.value;save();update()}
   else if(['prompt','reference'].includes(el.id))manual[el.id]=el.value;
  });
  dlg.addEventListener('change',e=>{if(e.target.id==='area'){area=fields()[e.target.value]||'';draw()}});
  dlg.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled||!b.isConnected)return;
   const [a,v]=b.dataset.cmd.split(':'),r=data.run,x=r?.items?.[r.i];
   if(a==='close'){
    if(error&&!confirm('保存できていない内容があります。閉じますか？'))return;
    return close()
   }
   if(a==='history'){page='history';solutions=null;list=[];return draw()}
   if(a==='record'){report=data.records[+v];solutions=null;page='result';return draw()}
   if(a==='plan'){page='plan';solutions=null;list=[];manual={prompt:'',reference:''};return draw()}
   if(a==='resume'){
    list=resolve(r,pool,regenerate);page=list?r.stage:'invalid';
    if(page==='write'){r.start=Date.now();save()}return draw();
   }
   if(a==='retry'){minutes=report.minutes;return start(retryable(report))}
   if(a==='size'||a==='minutes'||a==='source'){
    if(a==='size')size=+v;else if(a==='minutes')minutes=+v;else custom=v==='own';
    draw();const node=[...dlg.querySelectorAll('button')].find(z=>z.dataset.cmd===b.dataset.cmd);
    node?.focus();return;
   }
   if(a==='start'){
    if(custom){
     if(!manual.prompt.trim()||!manual.reference.trim()){warn('問題文と照合用の答案を入力してください。');return}
     const q={id:'own',area:'手元の一題',focus:'own',...manual};return start([q],q)
    }
    return start(sample(filtered(),size,data.records))
   }
   if(a==='discard'||a==='clear'){
    if(!confirm(a==='discard'?'この演習と途中の答案を破棄しますか？ 過去の成績は残ります。':'実戦演習の成績をすべて消去しますか？ 通常学習の記録は残ります。'))return;
    const prev=data;data=a==='discard'?{...data,run:null}:{...data,records:[]};
    if(!save()){data=prev;return}
    if(a==='discard')return close();
    return draw()
   }
   if(!r)return;
   if(a==='jump'){page=r.stage;return step(+v)}
   if(a==='prev'||a==='next')return step(r.i+(a==='prev'?-1:1));
   if(a==='unmarked')return step(r.items.findIndex(it=>it.grade===null));
   if(a==='flag'){x.flag=!x.flag;save();draw();return}
   if(a==='grade'){x.grade=+v;if(+v===2)x.reason='';save();draw();return}
   if(a==='reason'){x.reason=x.reason===v?'':v;save();draw();return}
   if(a==='check'||a==='write'){page=a==='check'?'review':'write';return draw()}
   if(a==='submit'&&r.stage==='write'&&!r.items.some(bad)){
    score(r,list,Date.now());page='mark';save();return draw();
   }
   if(a==='finish'){
    const row=results(r,list,Date.now());if(!row)return;
    const prev=data;data={run:null,records:[row,...data.records].slice(0,30)};
    if(!save()){data=prev;return}
    solutions=r.items;report=row;manual={prompt:'',reference:''};page='result';refresh();draw()
   }
  });
 }
 root.ExamRoom={setup};
})(globalThis);

/* Daily practice — one local, bounded checklist per app. No learning or finance records. */
(function(){
'use strict';
const profile={"id": "bookkeeping", "title": "簿記論演習", "url": "/bookkeeping-lab/", "mount": "main#main", "nav": "#nav [data-tab=\"@\"]", "color": "#254967", "plans": [["計算の精度を上げる", 10, [["today", "演習を決める", "実戦演習で分野と問題数を選びます。"], ["today", "解いて見直す", "解答額と桁を見直してから採点します。"], ["today", "ミスを分類", "成績から間違えた問題を確認し、式と転記のどちらで誤ったか分けます。"]]], ["登録問題を解き直す", 20, [["library", "教材を確認", "対象の問題と解答を用意します。"], ["practice", "手を動かす", "解き方を思い出してから資料を見直します。"], ["notes", "記録する", "次に同じミスを避けるための確認点を一つ残します。"]]]]}, directory=[];
const prefix='daily-steps.v1.';
function day(offset=0,now=new Date()){
 const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset,12);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const week=()=>Array.from({length:7},(_,i)=>day(i-6));
const count=m=>(m&1)+((m>>1)&1)+((m>>2)&1);
const initial=()=>({choice:0,mini:false,days:{}});
function clean(obj){
 if(!obj||![0,1].includes(obj.choice)||typeof obj.mini!=='boolean'||typeof obj.days!=='object'||!obj.days||Array.isArray(obj.days))throw Error('invalid record');
 const s=initial();s.choice=obj.choice;s.mini=obj.mini;
 for(const k of week()){
  const v=obj.days[k];if(v===undefined)continue;
  if(!Array.isArray(v)||v.length!==2||!v.every(n=>Number.isInteger(n)&&n>=0&&n<8))throw Error('invalid progress');
  s.days[k]=v.slice()
 }
 return s
}
function advance(s,cmd,n){
 const next=clean(s);
 if(cmd==='plan'&&(n===0||n===1))next.choice=n;
 if(cmd==='mini')next.mini=!next.mini;
 if(cmd==='toggle'&&[0,1,2].includes(n)){
  const row=next.days[day()]??=[0,0];row[next.choice]^=1<<n;
 }
 return next
}
function combine(current,imported){
 const next=clean(imported),local=clean(current);
 for(const [d,row] of Object.entries(local.days)){
  const prior=next.days[d]??=[0,0];
  prior[0]|=row[0];prior[1]|=row[1]
 }
 return next
}
if(typeof document==='undefined'){if(typeof module==='object')module.exports={day,week,count,clean,advance,initial,combine,profile};return}
const app=profile.id,key=prefix+app,root=document.createElement('div'),panel=document.createElement('div');
if(document.querySelector('[data-daily-steps]'))return;
const view=root.attachShadow({mode:'open'}),portal=panel.attachShadow({mode:'open'});
root.dataset.dailySteps=app;panel.setAttribute('data-daily-overlay',app);
const style=`<style>
:host{display:block;min-width:0;grid-column:1/-1;flex:0 0 auto;max-width:100%;--brand:#214769;--bg:#fff;--ink:#17231f;--muted:#52635f;--line:#dce4e0;--tint:color-mix(in srgb,var(--brand) 7%,white);--accent:var(--brand);font:400 16px/1.55 -apple-system,BlinkMacSystemFont,"Hiragino Sans","Yu Gothic",sans-serif;letter-spacing:normal;text-align:left;color:var(--ink)}
:host([night]){--bg:#182320;--ink:#f2f6f3;--muted:#bacbc6;--line:#3e514b;--tint:#253630;--accent:#bde4d2}
*,*:before,*:after{box-sizing:border-box}svg{display:block;flex-shrink:0}button,input,a{font:inherit;color:inherit;touch-action:manipulation}button,a{display:inline-flex;justify-content:center;align-items:center;min-height:44px;min-width:44px;background:none;border:0;cursor:pointer;gap:6px;font-weight:650;text-decoration:none;padding:4px;border-radius:10px}button:disabled{opacity:.5;cursor:default}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #cc8739;outline-offset:2px}
button:hover,a:hover{background:var(--tint)}button:active{opacity:.78}
.line{display:flex;align-items:center;gap:10px}.grow{flex:1;min-width:0;overflow-wrap:anywhere}
.ribbon{margin:0 auto 16px;border:1px solid var(--line);border-radius:16px;color:var(--ink);background:var(--bg);max-width:1100px;box-shadow:0 3px 9px #13291a04;display:flex;align-items:center;padding:4px 6px;gap:2px}
.ribbon button{font-size:14px}.ribbon .primary{flex-shrink:0}.ribbon .over{font-variant-numeric:tabular-nums}.rmain{text-align:left;justify-content:flex-start;gap:11px;padding:6px 8px;flex:1;min-width:0;line-height:1.4}
.rmain strong{display:block;font-size:16px;letter-spacing:-.02em}.over{display:block;font-size:12px;font-weight:600;letter-spacing:.035em;color:var(--muted);margin-bottom:2px}
.ring{color:var(--accent);flex:none}.primary,.primary:hover{background:var(--brand);color:white;padding:8px 14px}
.mini{justify-content:space-between;gap:8px;background:none;border:0;box-shadow:none;padding:0;margin-bottom:6px}
.mini button{color:var(--accent);padding:4px 9px;background:var(--tint)}
dialog{background:var(--bg);color:var(--ink);border:none;border-radius:24px;margin:auto;width:min(520px,calc(100vw - 24px));max-width:none;max-height:90vh;max-height:90dvh;padding:0;overscroll-behavior:contain;box-shadow:0 22px 80px #02120d36;overflow:auto}
dialog::backdrop{background:#09181380;backdrop-filter:blur(4px)}
header{color:white;background:var(--brand);padding:16px 22px 22px;position:relative;isolation:isolate;overflow:hidden}
header small{font-weight:600;color:#fff;letter-spacing:.05em;font-size:13px}
header h2{font-size:clamp(20px,5vw,26px);letter-spacing:-.03em;margin:5px 0;line-height:1.4}header p{font-size:14px;margin:0;color:#ffffffef}
header button{background:#ffffff1c;border-radius:50%}header button:hover{background:#ffffff35}
.decor{position:absolute;z-index:-1;bottom:-65px;right:-69px;transform:rotate(-28deg);opacity:.18}
.body{padding:18px 22px 24px}.tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;border-radius:14px;padding:4px;background:var(--tint)}
.tabs button{font-size:14px;font-weight:600;line-height:1.45;color:var(--muted);overflow-wrap:anywhere;flex-direction:column;gap:2px}.tabs [aria-pressed=true]{background:var(--bg);color:var(--accent);box-shadow:0 1px 5px #0001}
.steps{list-style:none;margin:10px 0 14px;padding:0}.step{border-bottom:1px solid var(--line);display:grid;grid-template-columns:44px 1fr;align-items:start;gap:4px;padding:13px 0}
.step b{display:block;font-size:16px;line-height:1.45}.step p{margin:4px 0;font-size:15px;line-height:1.65;color:var(--muted)}.step>button{margin-left:-6px;margin-top:-9px}
.tick{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;border:1px solid var(--muted);color:var(--muted);font-size:14px}
[aria-pressed=true] .tick{color:white;background:var(--brand);border-color:var(--brand)}
.launch{background:var(--tint);color:var(--accent);font-size:14px;padding:6px 14px;margin-top:5px}
h3{font-size:16px;margin:0}.fine,summary,.foot button,.data button{font-size:14px;color:var(--muted)}.fine{margin:8px 0 0}.chart{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin:13px 0;text-align:center}
.chart span{font-size:12px;color:var(--muted);display:grid;gap:3px;line-height:1.7}.chart i{display:block;border-radius:4px;height:7px;background:var(--tint)}.chart i.on{background:var(--accent)}
summary{cursor:pointer;min-height:44px;line-height:1.6;padding:10px 0}.foot,.data{flex-wrap:wrap;justify-content:space-between}.data button{text-decoration:underline;text-underline-offset:3px}
.alert{font-size:14px;color:var(--accent);background:var(--tint);padding:10px;border-radius:9px;overflow-wrap:anywhere}.alert:empty,[hidden]{display:none}
@media(max-width:540px){dialog{margin:auto auto 0;border-radius:22px 22px 0 0;width:100%;max-height:94dvh}.body{padding:14px 16px calc(18px + env(safe-area-inset-bottom))}header{padding:12px 16px 19px}.rmain{padding-inline:5px;gap:7px}.ribbon .primary{padding-inline:10px}}
@media(prefers-reduced-motion:no-preference){dialog[open]{animation:enter .17s ease-out}@keyframes enter{from{opacity:.35;transform:translateY(12px)}}}

.signature{width:32px;height:32px}
header .signature{width:38px;height:38px;box-shadow:inset 0 0 0 1px #ffffff55;border-radius:12px}
header{background:linear-gradient(120deg,var(--brand) 35%,color-mix(in srgb,var(--brand),black 18%));padding:14px 18px 18px}
header .watermark{position:absolute;z-index:-1;right:-18px;bottom:-38px;width:155px;height:155px;opacity:.09;transform:rotate(-12deg);pointer-events:none}
header h2{margin:10px 0 5px;text-wrap:balance}
.intro{padding:0 14px;margin:0 0 14px;border-radius:14px;background:var(--tint)}
.intro summary{color:var(--accent);font-weight:700}
.intro p{margin:0;font-size:15px;line-height:1.7;overflow-wrap:anywhere}
.intro .primary{width:100%;font-size:15px;margin:12px 0}
.week-view{border-top:1px solid var(--line);padding:14px 0 8px}
.week-view .line{flex-wrap:wrap}
.history{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin-top:10px}
.history button{font-size:12px;line-height:1.5;color:var(--muted);display:grid;justify-items:center;min-width:0;border-radius:10px;padding:6px 0;gap:4px;font-variant-numeric:tabular-nums}
.history button[aria-pressed=true]{color:var(--accent);background:var(--tint);box-shadow:inset 0 0 0 1.5px currentColor}
.history b{font-size:14px}.history span{display:flex;align-items:end;border-radius:6px;width:12px;height:54px;background:var(--line);overflow:hidden}
.history i{display:block;background:var(--accent);width:100%;border-radius:5px}
.day-detail{background:var(--tint);margin:12px 0 8px;border-radius:12px;padding:12px 14px;font-size:14px}
.day-detail strong{display:block;font-weight:650;font-variant-numeric:tabular-nums}
.day-detail p{margin:6px 0 0;font-size:14px;overflow-wrap:anywhere;color:var(--muted)}
.stats-link{margin:0 0 0 auto;flex:none;color:var(--accent);font-weight:600}
.stats-link svg{width:18px;height:18px}
@media(prefers-reduced-motion:no-preference){
 .intro[open] p,.day-detail,.steps{animation:show-part .18s ease-out}
 @keyframes show-part{from{opacity:.55;transform:translateY(4px)}}
 .step .tick,.tabs button,.history button,.rail button{transition:color .15s,background .15s,box-shadow .15s}
}
</style>`;
portal.innerHTML=style+'<dialog aria-labelledby="plan-title"></dialog><input type="file" accept=".json,application/json" hidden>';
const dlg=portal.querySelector('dialog'),file=portal.querySelector('input');
document.body.append(panel);
const query=s=>document.querySelector(s);
let storageError=false,notice='',staged=null,ref=day(),raw=null;
function read(){
 try{raw=localStorage.getItem(key);storageError=false;return raw===null?initial():clean(JSON.parse(raw))}
 catch{storageError=true;return initial()}
}
let state=read();
const mask=()=>state.days[day()]?.[state.choice]||0;
const nextStep=()=>[0,1,2].find(i=>!(mask()&(1<<i)));
const level=(o,d)=>Math.max(...(o.days[d]||[0,0]).map(count));
const status=()=>storageError?'端末に保存できません。この画面の間のみ有効です。':notice;
function commit(next){
 if(!storageError){
  try{
   if(localStorage.getItem(key)!==raw){state=read();notice='別の画面で更新されました。表示を確認し、もう一度操作してください。';return false}
   const s=JSON.stringify(next);localStorage.setItem(key,s);raw=s
  }catch{storageError=true}
 }
 state=next;return true
}
const icon=p=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const ring=n=>`<svg class="ring" width="38" height="38" aria-hidden="true" viewBox="0 0 40 40" fill="none">${[0,1,2].map(i=>`<circle cx="20" cy="20" r="16" stroke-width="3.5" stroke="${i<n?'currentColor':'var(--line)'}" stroke-dasharray="28.5 100" transform="rotate(${i*120-81} 20 20)" stroke-linecap="round"/>`).join('')}<path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${n===3?'M13 20l5 5 9-10':'M14 16h12m-12 4h9m-9 4h6'}"/></svg>`;

const [destination,shortcut,secondary]=["#todayProblems, #dailySteps", "問題・演習"];
function bar(){
 const n=count(mask()),idx=nextStep(),steps=profile.plans[state.choice][2];
 const prompt=n===3?'完了':n?steps[idx][1]:raw===null?'はじめ方':'今日の手順';
 view.innerHTML=style+`<style>
 .rail{display:flex;align-items:center;justify-content:space-between;gap:6px;max-width:1100px;margin:0 auto 8px;font-size:13px;line-height:1.35;letter-spacing:0}
 .rail button{min-width:0;padding:4px 8px;color:var(--accent);font-variant-numeric:tabular-nums}
 .rail .check{padding-left:4px}.check span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rail .check b{font-weight:600;font-size:12px;color:var(--muted)}
 .rail .ring{width:25px;height:25px}.rail .stats-link{padding:0;min-width:44px}.rail .jump{flex:none;gap:4px}.rail .jump[hidden]{display:none}
 .rail .jump svg{width:16px;height:16px}.check.mini-check{background:var(--tint);padding-inline:10px}
 </style><div class="rail" role="region" aria-label="今日の手順"><button type="button" class="check ${state.mini?'mini-check':''}" aria-label="手順を見る" aria-describedby="steps-state" data-do="open">${n||state.mini?ring(n):'<svg class="signature" viewBox="0 0 40 40" aria-hidden="true" width="40" height="40"><rect width="40" height="40" rx="12" fill="#214769"/><path transform="translate(8 8)" d="M4 3h16v18H4zM4 9h16M12 9v12M7 6h5m-5 7h2m6 0h2m-10 4h2m6 0h2" stroke="#ffda96" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'}<span id="steps-state">${state.mini?'手順':prompt}</span><b>${n}/3</b></button>
 <button type="button" class="stats-link" data-do="stats" aria-label="直近7日の記録を見る">${icon('M4 20h16M6 16v-6m6 6V4m6 12v-4')}</button>
 <button type="button" class="jump" hidden><span></span>${icon('M12 4v15m-6-6 6 6 6-6')}</button></div>`;
 updateJump()
}
function jumpTarget(){
 return Array.from(document.querySelectorAll(destination)).find(el=>el.getClientRects().length);
}
function updateJump(){
 const btn=view.querySelector('.jump');if(!btn)return;
 const target=jumpTarget();
 btn.hidden=!target;
 if(target)btn.firstChild.textContent=secondary&&!target.matches('.app-directory')?secondary:shortcut
}
view.addEventListener('click',e=>{
 if(!e.target.closest('.jump'))return;
 const el=jumpTarget();if(!el)return;
 if(!el.matches('input,button,a,select,textarea,[tabindex]')){
  el.tabIndex=-1;el.addEventListener('blur',()=>el.removeAttribute('tabindex'),{once:true})
 }
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
});

let selectedDay=day();
function dayDetail(d){
 const row=state.days[d]||[0,0];
 const parts=profile.plans.map(([title,,steps],i)=>{
  const labels=steps.filter((_,j)=>row[i]&(1<<j)).map(x=>x[1]);
  return labels.length?`<p><b>${title}　${labels.length}/3</b><br>${labels.join('・')}</p>`:''
 }).join('');
 return `<strong>${+d.slice(5,7)}月${+d.slice(-2)}日</strong>${parts||'<p>この日のチェックはありません。</p>'}`
}
function historyChart(days,totals){
 if(!days.includes(selectedDay))selectedDay=day();
 return `<section class="week-view" aria-label="手順の履歴">
 <div class="line"><h3 class="grow">直近7日</h3><span class="fine" style="margin:0">${totals.filter(n=>n===3).length}日完了</span></div>
 <p class="fine">その日に多く進んだ方の手順を表示します。日を選ぶと両方の記録を確認できます。</p>
 <div class="history" role="group" aria-label="日別チェック数">${days.map((d,i)=>`<button type="button" data-do="history" data-n="${i}" aria-pressed="${d===selectedDay}" aria-label="${d}　3つのうち${totals[i]}件完了"><b>${totals[i]}</b><span><i style="height:${totals[i]/3*100}%"></i></span>${i===6?'今日':+d.slice(-2)+'日'}</button>`).join('')}</div>
 <div class="day-detail" role="status">${dayDetail(selectedDay)}</div></section>`
}
function draw(){
 const [title,mins,steps]=profile.plans[state.choice],n=count(mask()),days=week();
 const totals=days.map(d=>level(state,d));
 dlg.innerHTML=`<header>
 <svg class="watermark" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v18H4zM4 9h16M12 9v12M7 6h5m-5 7h2m6 0h2m-10 4h2m6 0h2" stroke="#ffda96" stroke-linejoin="round" fill="none" stroke-width="1.5"/></svg>
 <div class="line"><svg class="signature" viewBox="0 0 40 40" aria-hidden="true" width="40" height="40"><rect width="40" height="40" rx="12" fill="#214769"/><path transform="translate(8 8)" d="M4 3h16v18H4zM4 9h16M12 9v12M7 6h5m-5 7h2m6 0h2m-10 4h2m6 0h2" stroke="#ffda96" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><small class="grow">${profile.title}</small><button data-do="close" aria-label="閉じる">${icon('M6 6l12 12M6 18L18 6')}</button></div>
 <h2 id="plan-title">${title}</h2><p role="status">${n===3?'3つの手順が完了しました。':'今日の手順　'+n+' / 3 完了　·　目安 '+mins+'分'}</p></header>
 <section class="body">
 <details class="intro" ${raw===null?'open':''}><summary>はじめ方</summary>
 <p>最初は1問だけ。解き終わったら、計算を間違えた場所を一つ書き残します。</p>
 <button class="primary" type="button" data-do="start">${profile.plans[0][2][0][1]}</button></details>
 <div class="tabs" role="group" aria-label="目的を選ぶ">${profile.plans.map(([t,m],i)=>`<button data-do="plan" data-n="${i}" aria-pressed="${state.choice===i}">${t}<span>${m}分</span></button>`).join('')}</div>
 <p class="fine">作業を終えたら、左の丸を押して記録します。もう一度押すと取り消せます。</p>
 <div class="alert" role="status">${status()}</div>
 <ol class="steps">${steps.map(([dest,t,description],i)=>{
 const done=!!(mask()&(1<<i));
 return `<li class="step"><button data-do="toggle" data-n="${i}" aria-label="完了　${t}" aria-pressed="${done}"><span class="tick">${done?icon('M5 12l4 4 10-10'):i+1}</span></button><div><b>${t}</b><p>${description}</p>
 <button class="launch" data-do="route" data-n="${i}" aria-label="画面を開く　${t}">${done?'もう一度開く':'この画面を開く'}</button></div></li>`}).join('')}</ol>
 ${historyChart(days,totals)}
 <details class="backup"><summary>記録の仕組み・バックアップ</summary>
 <p class="fine">進み具合は目的別です。グラフは各日で多く進んだ方を表示します。日付は端末の時刻に従います。手順のチェックでアプリ本体の記録や予定は変わりません。</p>
 <p class="fine">手順の選択・表示設定と直近7日分のチェックをこのブラウザだけに保存します。通常の同期・バックアップとは別です。別端末では同じアプリでファイルを読み込めます。</p>
 <div class="line data"><button data-do="export">手順の記録を保存</button><button data-do="import">読み込む</button></div>
 <div role="status" class="alert">${staged?`直近7日間に${Object.keys(staged.days).length}日分の記録があります。表示設定を置き換え、チェックは両方を残します。<div class="line"><button data-do="cancel">やめる</button><button class="primary" data-do="merge">統合する</button></div>`:status()}</div>
 </details><div class="line foot"><button data-do="mini">${state.mini?'通常の表示に戻す':'小さく表示する'}</button><button data-do="close">閉じて戻る</button></div></section>`
}
function restoreFocus(){view.querySelector('[data-do=open]')?.focus({preventScroll:true})}
function show(history=false){
 selectedDay=day();
 if(!storageError)state=read();notice='';staged=null;ref=day();bar();draw();dlg.showModal();dlg.scrollTop=0;
 if(history){
  const focus=dlg.querySelector('.history [aria-pressed=true]');
  focus.focus({preventScroll:true});
  dlg.scrollTop=dlg.querySelector('.week-view').getBoundingClientRect().top-dlg.getBoundingClientRect().top-12
 }
}
function refresh(cmd,n,expand=false){
 const y=dlg.scrollTop;
 bar();summary();
 if(!dlg.open)return;
 draw();dlg.querySelector('.backup').open=expand;
 const focus=dlg.querySelector(`[data-do="${cmd}"]${Number.isInteger(n)?'[data-n="'+n+'"]':''}`);
 focus?.focus({preventScroll:true});dlg.scrollTop=y
}
function route(i){
 const id=profile.plans[state.choice][2][i][0];
 const el=query(profile.nav.replace('@',id));
 const needsDeck=app==='zaim'&&state.choice===1&&query('.theory-start');
 if(needsDeck||!el||el.disabled){
  notice=needsDeck?'先にホームで教材を読み込むか、白紙から再現する手順をお試しください。':'この画面はまだ開けません。読み込み後にホームからお試しください。';
  refresh('route',i);dlg.scrollTop=0;return
 }
 dlg.close();
 if(!el.matches('[aria-current=page],.active,.here,.on')||el.matches('a[href^="#"]')&&el.hash!==location.hash)el.click();
 requestAnimationFrame(()=>{
  if((app==='zaim'||app==='bookkeeping'||app==='kokucho')&&id===(app==='bookkeeping'?'today':'home')){
   const exam=query('exam-entry');
   if(exam){const b=exam.shadowRoot?.querySelector(app!=='kokucho'&&i===2?'[data-cmd=history]':'[data-cmd=open]');if(b){b.click();return}}
  }
  const dest=query(profile.mount);
  if(dest){if(!dest.hasAttribute('tabindex'))dest.tabIndex=-1;dest.focus({preventScroll:true});dest.scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-84)}
 })
}
view.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('[data-do=open]'))show();else if(e.target.closest('[data-do=stats]'))show(true)});
dlg.addEventListener('close',()=>{staged=null;if(!query('dialog[open]')&&!document.activeElement?.shadowRoot?.querySelector('dialog[open]')&&document.activeElement===document.body)restoreFocus()});
portal.addEventListener('click',e=>{
 e.stopPropagation();
 const b=e.target.closest('button');if(!b)return;
 const cmd=b.dataset.do,n=Number(b.dataset.n);
 notice='';
 if(cmd==='close'){dlg.close();restoreFocus();return}
 if(day()!==ref){sync();return}
 if(cmd==='history'){
  selectedDay=week()[n];
  for(const dayBtn of dlg.querySelectorAll('.history button'))dayBtn.setAttribute('aria-pressed',String(dayBtn===b));
  dlg.querySelector('.day-detail').innerHTML=dayDetail(selectedDay);
  return
 }
 if(cmd==='start'){
  if(!commit(advance(state,'plan',0))){refresh('start');return}
  bar();route(0);return
 }
 if(cmd==='route'){route(n);return}
 if(cmd==='export'){
  const blob=new Blob([JSON.stringify({version:1,app,state:clean(state)})],{type:'application/json'});
  const a=document.createElement('a');a.download='steps-'+app+'-'+day()+'.json';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return
 }
 if(cmd==='import'){file.value='';file.click();return}
 if(cmd==='merge'||cmd==='cancel'){
  if(staged&&cmd==='merge'&&commit(combine(state,staged)))notice='手順の記録を統合しました。';
  staged=null;refresh('import',NaN,true);return
 }
 if(['mini','plan','toggle'].includes(cmd)){
  staged=null;const ok=commit(advance(state,cmd,n));
  if(cmd==='mini'&&ok){dlg.close();bar();restoreFocus();return}
  refresh(cmd,n);if(!ok)dlg.scrollTop=0
 }
});
file.addEventListener('change',async()=>{
 const f=file.files?.[0];if(!f)return;
 staged=null;
 try{
  if(f.size>16384)throw Error();
  const data=JSON.parse(await f.text());
  if(data.version!==1||data.app!==app)throw Error();
  staged=clean(data.state);notice=''
 }catch{notice='このアプリの手順バックアップ（JSON）を選んでください。'}
 refresh(staged?'merge':'import',NaN,true);
 if(dlg.open)dlg.scrollTop=dlg.scrollHeight
});
function sync(){
 const changed=ref!==day();ref=day();state=storageError?clean(state):read();
 notice=changed?'日付が変わりました。今日の手順を表示します。':'別の画面の変更を反映しました。';
 staged=null;refresh('close');if(dlg.open)dlg.scrollTop=0
}
function summary(){
 if(app!=='guide')return;
 const list=query('.app-directory');if(!list)return;
 let element=query('[data-overview]');
 if(!element){element=document.createElement('div');element.setAttribute('data-overview','');element.attachShadow({mode:'open'});list.before(element)}
 const rows=[];
 for(const [id,title,url] of directory){
  if(id==='guide')continue;
  try{const v=JSON.parse(localStorage.getItem(prefix+id));if(!v)continue;
   const n=level(clean(v),day());if(n)rows.push({title,url,n})
  }catch{}
 }
 const done=rows.filter(r=>r.n===3).length;
 const html=rows.length?style+`<div style="margin:16px 0;border-block:1px solid var(--line);padding:14px 0"><h3>今日の手順　${done} / ${rows.length} アプリ完了</h3>
 <div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0">${rows.sort((a,b)=>a.n-b.n).map(r=>`<a class="launch" href="${r.url}">${r.title}　${r.n}/3</a>`).join('')}</div><p class="fine">このブラウザでチェックしたアプリのみ。各アプリで進んだ方の手順を表示します。</p></div>`:'';
 element.toggleAttribute("night",root.hasAttribute("night"));element.shadowRoot.innerHTML=html;
}
function mount(){
 const parent=query(profile.mount);if(!parent)return;
 if(root.parentNode!==parent){
  const anchor=app==='recipe'?parent.querySelector(':scope > .mast'):app==='rhythm'?parent.querySelector(':scope > header'):null;
  if(anchor)anchor.after(root);else parent.prepend(root);
  if(app==='life')root.style.paddingTop='14px';
  if(app==='guide')summary()
 }
 if(app==='guide'&&query('.app-directory')&&!query('[data-overview]'))summary();
 let night=false;
 for(let el=parent;el;el=el.parentElement){
  const c=getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
  if(c&&c.length>=3&&(c.length===3||+c[3]>.6)){night=(+c[0]*.25+c[1]*.65+c[2]*.1)<140;break}
 }
 updateJump();root.toggleAttribute('night',night);panel.toggleAttribute('night',night);if(app==='guide')query('[data-overview]')?.toggleAttribute('night',night)
}
bar();mount();
let frame=0;const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;mount()})};
const observer=new MutationObserver(schedule);

for(const el of [document.body,document.documentElement])observer.observe(el,{childList:true,subtree:el===document.body,attributes:true,attributeFilter:['data-theme','data-mode','class']});
window.addEventListener('storage',e=>{if(e.key===key||!e.key)sync();else if(e.key.startsWith(prefix))summary()});
window.addEventListener('pageshow',()=>{if(!dlg.open)sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ref!==day())sync()});
function midnight(){const now=new Date(),next=new Date(now);next.setHours(24,0,0,100);setTimeout(()=>{if(day()!==ref)sync();midnight()},Math.max(100,next-now))}
midnight()
})();

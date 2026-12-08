export const SCHEMA='bookkeeping-lab-v1';
export const topics=['現金預金','商品売買・棚卸資産','売上債権・貸倒引当金','有価証券','有形固定資産','無形固定資産・繰延資産','リース','減損','資産除去債務','引当金','退職給付','税効果会計','純資産','外貨換算','収益認識','連結会計','企業結合・事業分離','帳簿組織・特殊仕訳帳','本支店会計','総合問題','その他'];
export const today=(date=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function plusDays(day,n){const d=new Date(day+'T12:00:00+09:00');d.setUTCDate(d.getUTCDate()+n);return today(d)}
export const fresh=()=>({schema:SCHEMA,events:[]});
export function validate(s){if(s?.schema!==SCHEMA||!Array.isArray(s.events)||s.events.length>30000)throw Error('データ形式が不正です');const ids=new Set;for(const e of s.events){if(!e||typeof e.id!=='string'||ids.has(e.id)||!['problem','attempt','note','review','setting'].includes(e.kind)||typeof e.key!=='string'||typeof e.at!=='string'||!e.value||typeof e.value!=='object'||Array.isArray(e.value))throw Error('記録形式が不正です');ids.add(e.id)}return s}
export function merge(a,b){validate(a);validate(b);const map=new Map(a.events.map(e=>[e.id,e]));for(const e of b.events){if(map.has(e.id)&&JSON.stringify(map.get(e.id))!==JSON.stringify(e))throw Error('同じ記録IDに異なる内容があります');map.set(e.id,e)}return {schema:SCHEMA,events:[...map.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))}}
export function latest(s,kind){const m=new Map;for(const e of s.events.filter(x=>x.kind===kind).sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id)))m.set(e.key,{...e.value,id:e.key});return [...m.values()].filter(x=>!x.deleted)}
export function schedule(prior,result,confidence,day){const intervals=[1,3,7,14,30,60];const pass=result==='correct'&&confidence==='high';const step=pass?Math.min((prior?.step??-1)+1,intervals.length-1):0;return {step,due:plusDays(day,intervals[step]),interval:intervals[step]}}
export function dailyCount(s,day=today()){return new Set(latest(s,'attempt').filter(a=>a.day===day&&a.independent).map(a=>a.problemId)).size}
export function queues(s,day=today()){const p=latest(s,'problem'),a=latest(s,'attempt'),by=new Map;for(const x of a.sort((a,b)=>a.at.localeCompare(b.at)))by.set(x.problemId,x);return {due:p.filter(x=>by.has(x.id)&&by.get(x.id).due<=day).sort((x,y)=>by.get(x.id).due.localeCompare(by.get(y.id).due)),new:p.filter(x=>!by.has(x.id)),by}}

// Knowledge gaps are different from mechanical mistakes. Explicit choices override the default.
export function needsNote(a){
 if(a.noteDecision==='yes')return true;
 if(a.noteDecision==='no')return false;
 if(a.result==='correct'&&a.confidence==='high')return false;
 if(['計算ミス','転記ミス','時間不足'].includes(a.cause)&&a.confidence!=='low')return false;
 return true;
}
export function unresolvedNotes(attempts,notes){const linked=new Set(notes.flatMap(n=>n.attemptIds||[]));return attempts.filter(a=>needsNote(a)&&!linked.has(a.id))}
export function normalizeTitle(s){return String(s??'').normalize('NFKC').toLowerCase().replace(/[\s・･、。:：()（）]/g,'')}
export function matchingNote(notes,incoming){return notes.find(n=>n.topic===incoming.topic&&normalizeTitle(n.title)===normalizeTitle(incoming.title))}
export function combineNote(old,incoming){
 const out={...incoming,id:old.id,title:old.title,verified:false,attemptIds:[...new Set([...(old.attemptIds||[]),...(incoming.attemptIds||[])])]};
 for(const k of ['chapter','principle','procedure','example','comparison','trap','connections','source','uncertainty','question','answer']){
  const a=String(old[k]||'').trim(),b=String(incoming[k]||'').trim();out[k]=!a?b:!b||a===b?a:`${a}\n\n【今回の追記候補・要照合】\n${b}`;
 }
 return out;
}

export function scheduleAttempt(prior,a,day){const pass=a.independent&&a.result==='correct'&&a.confidence==='high';if(pass&&prior?.day===day)return schedule({step:Math.max(-1,(prior.step??0)-1)},'correct','high',day);return schedule(prior,a.independent?a.result:'wrong',a.confidence,day)}
export function matchingProblem(problems,incoming){
 const name=normalizeTitle(incoming.title),source=normalizeTitle(incoming.source);
 if(!name||!source)return undefined;
 return problems.find(p=>normalizeTitle(p.title)===name&&normalizeTitle(p.source)===source&&p.topic===incoming.topic&&normalizeTitle(p.pages)===normalizeTitle(incoming.pages));
}

export function history(s,kind,key){return s.events.filter(e=>e.kind===kind&&e.key===key).sort((a,b)=>b.at.localeCompare(a.at)||b.id.localeCompare(a.id))}
export function stats(s,day=today()){
 const as=latest(s,'attempt'),weekStart=plusDays(day,-((new Date(day+'T12:00:00+09:00').getUTCDay()+6)%7)),month=day.slice(0,7),dates=[...new Set(as.filter(a=>a.independent).map(a=>a.day))],first=dates.sort()[0];
 const eligible=dates.filter(d=>d>=weekStart&&d<=day),monthDates=dates.filter(d=>d.startsWith(month)&&d<=day);
 const mastered=topics.map(topic=>{const a=as.filter(a=>a.topic===topic&&a.independent),lasts=new Map;for(const x of a.sort((a,b)=>a.at.localeCompare(b.at)))lasts.set(x.problemId,x);const l=[...lasts.values()];return {topic,count:a.length,correct:a.filter(x=>x.result==='correct').length,unique:l.length,status:!l.length?'未学習':l.some(x=>x.result!=='correct'||x.confidence!=='high'||x.due<=day)?'要復習':l.every(x=>x.step>=3)?'定着':'習得中'}});
 return {week:as.filter(a=>a.independent&&a.day>=weekStart&&a.day<=day).length,month:as.filter(a=>a.independent&&a.day.startsWith(month)&&a.day<=day).length,weekGoal:eligible.filter(d=>dailyCount(s,d)>=2).length,weekDays:Math.min(7,Math.round((Date.parse(day)-Date.parse(weekStart))/86400000)+1),monthGoal:monthDates.filter(d=>dailyCount(s,d)>=2).length,monthDays:Number(day.slice(-2)),mastered};
}
export function parsePageRange(raw,max){let pages=new Set;for(const token of String(raw).trim().split(/[,、\s]+/)){if(!token)continue;const m=/^(\d+)(?:[-–〜~](\d+))?$/.exec(token);if(!m)throw Error('ページは 1,3-5 の形式で指定してください');const a=+m[1],b=+(m[2]||m[1]);if(a<1||b<a||b>max||b-a>19)throw Error('ページ範囲が不正です（最大20ページ）');for(let i=a;i<=b;i++){pages.add(i);if(pages.size>20)throw Error('一度に最大20ページまで')}}if(!pages.size)throw Error('ページを指定してください');return [...pages].sort((a,b)=>a-b)}
export function noteSuggestions(notes,incoming){const title=normalizeTitle(incoming.title);return notes.filter(n=>n.topic===incoming.topic&&normalizeTitle(n.title)!==title).filter(n=>{const t=normalizeTitle(n.title);return t&&title&&(t.includes(title)||title.includes(t))}).slice(0,5)}

export function materialDeletionPlan(s,fileIds){
 const ids=new Set(fileIds),attempted=new Set(latest(s,'attempt').map(a=>a.problemId)),settings=latest(s,'setting').filter(x=>['materialIndex','pdfMeta'].includes(x.type)&&ids.has(x.fileId)),changes=[];
 for(const id of ids){for(const key of new Set(['material:'+id,'pdf:'+id,...settings.filter(x=>x.fileId===id).map(x=>x.id)]))changes.push({kind:'setting',key,value:{deleted:true,fileId:id}})}
 let removed=0,retained=0;
 for(const p of latest(s,'problem')){if(!ids.has(p.fileId)&&!ids.has(p.answerFileId))continue;
  if(ids.has(p.fileId)&&['auto-index','bank'].includes(p.origin)&&!attempted.has(p.id)){changes.push({kind:'problem',key:p.id,value:{deleted:true}});removed++}
  else retained++;
 }
 return {changes,removed,retained};
}
export function materialIsDeleted(s,id){const h=history(s,'setting','material:'+id);return !!h[0]?.value.deleted}

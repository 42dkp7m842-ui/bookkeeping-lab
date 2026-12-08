export function classify(text){
 const rules=[['現金預金','現金預金|現金過不足|当座預金|銀行勘定調整'],['商品売買・棚卸資産','商品売買|棚卸資産|売上原価|商品評価損|棚卸減耗'],['売上債権・貸倒引当金','売上債権|貸倒引当金|貸倒損失|受取手形'],['有価証券','有価証券|満期保有|その他有価証券'],['有形固定資産','有形固定資産|減価償却|固定資産売却|建設仮勘定'],['無形固定資産・繰延資産','無形固定資産|繰延資産|ソフトウェア'],['リース','リース|使用権資産'],['減損','減損'],['資産除去債務','資産除去債務'],['引当金','修繕引当金|賞与引当金|製品保証引当金|引当金'],['退職給付','退職給付'],['税効果会計','税効果|繰延税金'],['純資産','純資産|資本金|資本剰余金|利益剰余金|自己株式'],['外貨換算','外貨換算|為替予約|為替差損益'],['収益認識','収益認識|履行義務|契約資産'],['連結会計','連結会計|連結財務諸表|非支配株主持分'],['企業結合・事業分離','企業結合|事業分離|合併'],['帳簿組織・特殊仕訳帳','帳簿組織|特殊仕訳帳'],['本支店会計','本支店会計|本店勘定|支店勘定'],['総合問題','総合問題']];
 const scores=rules.map(([topic,re])=>[topic,[...String(text).matchAll(new RegExp(re,'g'))].length]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);return scores.length&&(!scores[1]||scores[0][1]>scores[1][1])?scores[0][0]:'その他'
}

export function scanPage(text,page,filename,role){
 const t=String(text).normalize('NFKC'),topic=classify(t)||'その他',headings=[...new Set([...t.matchAll(/(?:^|\n)\s*((?:第\s*\d+\s*[問章節]|(?:個別)?問題\s*(?:No\.?\s*)?\d+)[^\n]{0,45})/g)].map(m=>m[1].trim()))];
 const problems=role==='problem'?headings.filter(h=>/^(?:第\s*\d+\s*問|(?:個別)?問題)/.test(h)).map(title=>({title,topic,source:filename,pages:'PDF p.'+page,chapter:'',url:'',goodnotesRef:'',answerPages:'',fileId:'',answerFileId:'',origin:'auto-index',verified:false})):[];return {topic,problems,hasText:!!t.trim()}
}

export function roleOf(name,text=''){const n=String(name).normalize('NFKC');if(/解答|解説|答案/.test(n))return 'answer';if(/レジュメ|テキスト|講義|要点|基本書/.test(n))return 'lecture';if(/問題|過去問|演習|答練/.test(n))return 'problem';const h=String(text).slice(0,500);if(/解答・解説|模範解答/.test(h))return 'answer';if(/(?:^|\n)\s*(?:第\s*\d+\s*問|(?:個別)?問題\s*\d+)/.test(h))return 'problem';return 'lecture'}

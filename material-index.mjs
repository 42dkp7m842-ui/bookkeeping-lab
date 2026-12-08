export function classify(text){
 const rules=[['現金預金','現金預金|現金過不足|当座預金|銀行勘定調整'],['商品売買・棚卸資産','商品売買|棚卸資産|売上原価|商品評価損|棚卸減耗'],['売上債権・貸倒引当金','売上債権|貸倒引当金|貸倒損失|受取手形'],['有価証券','有価証券|満期保有|その他有価証券'],['有形固定資産','有形固定資産|減価償却|固定資産売却|建設仮勘定'],['無形固定資産・繰延資産','無形固定資産|繰延資産|ソフトウェア'],['リース','リース|使用権資産'],['減損','減損'],['資産除去債務','資産除去債務'],['引当金','修繕引当金|賞与引当金|製品保証引当金|(?<!貸倒)引当金'],['退職給付','退職給付'],['税効果会計','税効果|繰延税金'],['純資産','純資産|資本金|資本剰余金|利益剰余金|自己株式'],['外貨換算','外貨換算|為替予約|為替差損益'],['収益認識','収益認識|履行義務|契約資産'],['連結会計','連結会計|連結財務諸表|非支配株主持分'],['企業結合・事業分離','企業結合|事業分離|合併'],['帳簿組織・特殊仕訳帳','帳簿組織|特殊仕訳帳'],['本支店会計','本支店会計|本店勘定|支店勘定'],['総合問題','総合問題']];
 const scores=rules.map(([topic,re])=>[topic,[...String(text).matchAll(new RegExp(re,'g'))].length]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);return scores.length&&(!scores[1]||scores[0][1]>scores[1][1])?scores[0][0]:'その他'
}

export function scanPage(text,page,filename,role){
 const t=normalizePDFText(text),topic=classify(t)==='その他'?classify(normalizePDFText(filename)):classify(t),headings=[...new Set([...t.matchAll(/(?:^|\n|[ \t])\s*((?:第\s*\d+\s*問|(?:個別|練習|基本|応用)?問題\s*(?:No\.?\s*)?\d+(?:\s*[-‐–.]\s*\d+)?))(?=\s|[（(:：、。]|$)/g)].map(m=>m[1].replace(/\s+/g,'').trim()))];
 const problems=role==='problem'?headings.filter(h=>/^(?:第\s*\d+\s*問|(?:個別|練習|基本|応用)?問題)/.test(h)).map(title=>({title,topic,source:filename,pages:'PDF p.'+page,chapter:'',url:'',goodnotesRef:'',answerPages:'',fileId:'',answerFileId:'',origin:'auto-index',verified:false})):[];const concepts=conceptTags(t);return {topic,problems,concepts,hasText:!!t.trim()}
}

export function roleOf(name,text=''){const n=normalizePDFText(name);if(/解答|解説|答案/.test(n))return 'answer';if(/レジュメ|テキスト|講義|要点|基本書/.test(n))return 'lecture';if(/問題|過去問|演習|答練/.test(n))return 'problem';const h=normalizePDFText(text).slice(0,500);if(/解答・解説|模範解答/.test(h))return 'answer';if(/(?:^|\n)\s*(?:第\s*\d+\s*問|(?:個別)?問題\s*\d+)/.test(h))return 'problem';return 'lecture'}

export function conceptTags(text){const keys=['取得原価','付随費用','減価償却','定額法','定率法','残存価額','耐用年数','月割計算','資本的支出','修繕費','固定資産売却','減損損失','回収可能価額','棚卸減耗','商品評価損','売上原価','先入先出法','移動平均法','総平均法','低価法','貸倒引当金','貸倒損失','償却原価法','時価評価','評価差額','満期保有','使用権資産','リース負債','現在価値','割引率','利息法','資産除去債務','退職給付債務','年金資産','一時差異','繰延税金資産','繰延税金負債','履行義務','取引価格','契約資産','契約負債','外貨換算','為替差損益','為替予約','自己株式','利益剰余金','資本剰余金','連結修正仕訳','非支配株主持分','未実現利益','のれん','内部取引','相殺消去','決算整理','経過勘定','銀行勘定調整','現金過不足'];return keys.filter(k=>String(text).includes(k))}

export function normalizePDFText(text){return String(text??'').normalize('NFKC').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[ \t]+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'$1').replace(/[\u200b\ufeff]/g,'')}

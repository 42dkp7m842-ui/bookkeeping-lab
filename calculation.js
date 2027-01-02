/* Generated arithmetic drills. A seed identifies the exact amounts for a second attempt. */
(function(root){
 'use strict';
 const fmt=n=>n.toLocaleString('ja-JP'),yen=n=>fmt(n)+'円';
 const forms=[
 ['商品売買・棚卸資産',(a,b,c)=>['期末の商品はすべて原価で評価します。期首商品に当期の純仕入を加え、期末商品を差し引いて売上原価を求めてください。',[['期首商品',a],['純仕入',b],['期末商品',c]],a+b-c,`${fmt(a)} ＋ ${fmt(b)} − ${fmt(c)}`]],
 ['現金預金',(a,b,c)=>['帳簿残高を銀行からの連絡に合わせて修正します。未記帳の入金と未記帳の振込手数料を反映した後の預金残高はいくらですか。',[['帳簿残高',a],['入金',b],['振込手数料',c/100]],a+b-c/100,`${fmt(a)} ＋ ${fmt(b)} − ${fmt(c/100)}`]],
 ['有形固定資産',(a,b,c,k)=>{const years=4+k%5,base=a*years;return ['期首に取得し、その日から使用した備品です。残存価額ゼロ、定額法で、当期の減価償却費を求めてください。',[['取得原価',base],['耐用年数',years+'年']],a,`${fmt(base)} ÷ ${years}`]}],
 ['売上債権・貸倒引当金',(a,b,c,k)=>{const rate=k%3+1,amt=b*10,res=c/100;return ['売掛金だけを対象に差額補充法で処理します。期末の貸倒引当金繰入額を求めてください。',[['売掛金残高',amt],['見積率',rate+'%'],['引当金の貸方残高',res]],amt*rate/100-res,`${fmt(amt)} × ${rate}％ − ${fmt(res)}`]}],
 ['外貨換算',(a,b,c,k)=>{const usd=a/100,diff=2+k%8,rate=130+c%11;return ['外貨建売掛金を全額回収しました。手数料なしとして、発生した為替差益を円で求めてください。',[['回収額',fmt(usd)+'米ドル'],['計上時',rate+'円 / 米ドル'],['回収時',(rate+diff)+'円 / 米ドル']],usd*diff,`${fmt(usd)} × (${rate+diff} − ${rate})`]}],
 ['経過勘定',(a,b,c,k)=>{const months=1+k%10;return ['1年分の保険料を契約開始日に全額支払い、費用として記帳しました。月割りで、決算時の前払保険料を求めてください。',[['支払額',a*12],['経過期間',months+'か月']],a*(12-months),`${fmt(a*12)} ÷ 12 × (12 − ${months})`]}],
 ['有価証券',(a,b,c,k)=>{const shares=100*(1+k%8),buy=a/100,delta=c/1000;return ['同一銘柄を一度だけ取得し、その全部を売却しました。手数料なしとして売却益を求めてください。',[['株数',fmt(shares)+'株'],['取得単価',buy],['売却単価',buy+delta]],shares*delta,`(${fmt(buy+delta)} − ${fmt(buy)}) × ${fmt(shares)}`]}],
 ['売上総利益',(a,b,c)=>['売上高は返品控除前の金額です。返品を差し引いた後の純売上高から売上原価を引き、売上総利益を求めてください。',[['総売上高',b+a+c],['売上返品',c],['売上原価',b]],a,`${fmt(b+a+c)} − ${fmt(c)} − ${fmt(b)}`]]
 ];
 function generate(index,seed){
  let n=seed>>>0;
  function pick(max){n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n/4294967296*max)}
  const [area,make]=forms[index], [prompt,rows,value,formula]=make((80+pick(260))*1000,(400+pick(450))*1000,(10+pick(65))*1000,pick(450));
  return {id:index+'-'+seed,area,focus:area,prompt,rows:rows.map(([k,v])=>[k,typeof v==='number'?yen(v):v]),value,reference:formula+' ＝ '+yen(value)};
 }
 function bank(weak=[],seed=Date.now()>>>0){
  return Array.from({length:80},(_,i)=>{
   const q=generate(i%forms.length,(seed+i*557)>>>0);
   q.priority=weak.includes(q.area)?1:0;return q
  });
 }
 const api={bank,generate};
 if(typeof module==='object')module.exports=api;else root.Calculation=api;
})(globalThis);

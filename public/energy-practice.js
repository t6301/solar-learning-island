'use strict';
// Constructed teaching data. These values are never inserted into the fan measurement island.
const EnergyPractice=Object.freeze({
 id:'energy-practice-a-v1',name:'公版 A：固定功率 USB 風扇（模擬資料）',
 capacity:5000,voltage:3.7,labelWh:18.5,usbV:5,usbA:0.8,averageW:4,eta:75,
 hours:18.5*.75/4,referenceHours:3.2,referenceWh:12.8,
 conditions:'公版A模擬情境：電源充滿、風扇固定檔位、USB 5V與0.8A、固定線材；非教師實測。',
 rows:Array.from({length:11},(_,m)=>({minute:m,v:5,a:.8,w:4,mah:+(m*800/60).toFixed(2),wh:+(m*4/60).toFixed(4)}))
});
function energyPracticeCard(){
 const box=el('section',undefined,'energy-practice-card');
 box.append(el('h4','還沒量測？先使用公版參數'),el('p','公版A是教學模擬資料，可以先練習三題、與e度查證並儲存草稿。公版不是本組實測，也不是教師真正的完整放電結果；正式完成仍須換回本組資料。'));
 const use=el('button','使用公版A參數練習','small');use.type='button';use.dataset.rotationEdit='true';
 use.onclick=()=>{const e=rotationEntry(3);if(e.analysisMode==='own'&&['humanClaim','comparisonWork','report'].some(k=>e[k])){toast('已有本組驗證作答，請先保留現有內容；可展開公版資料參考，不會覆寫。');return}editRotation(3,{analysisMode:'practice',practiceId:EnergyPractice.id});openLesson(3);toast('已選公版A；自己的主張、查證及算式仍需自己填寫。')};
 box.append(use,el('p',rotationEntry(3).analysisMode==='practice'?'目前選用：公版練習。請在答案註明資料來源；填完先按儲存草稿。':'目前尚未選用公版；已實測的組別可使用本組資料。','student-field-help'));
 const details=el('details');details.open=rotationEntry(3).analysisMode==='practice';details.append(el('summary','查看公版A參數、11筆讀值與比較情境'));
 const table=el('table');for(const [title,value] of [
  ['標示容量與電壓','5000 mAh，對應 3.7 V'],['標示電能','5000×3.7÷1000＝18.5 Wh'],
  ['USB 端電壓／電流／功率','5 V／0.8 A／4 W'],['第1～10分鐘平均功率','4 W'],
  ['10分鐘耗能增量','0.6667 Wh（終值減起值）'],['假設轉換效率','75%（假設，並非量測所得）'],
  ['先行續航推估','18.5×0.75÷4＝3.46875 小時，約3.47小時'],
  ['完整放電比較情境（模擬）','3.20 小時，輸出12.80 Wh；非教師實測'],['測試條件',EnergyPractice.conditions]
 ]){const tr=el('tr');tr.append(el('th',title),el('td',value));table.append(tr)}details.append(table);
 const rows=el('details');rows.append(el('summary','查看第0～10分鐘原始讀值（全部為模擬）'));const wrap=el('div',undefined,'worksheet-table'),raw=el('table'),head=el('tr');['分鐘','V','A','W','累積mAh','累積Wh'].forEach(t=>head.append(el('th',t)));raw.append(head);EnergyPractice.rows.forEach(r=>{const tr=el('tr');[r.minute,r.v,r.a,r.w,r.mah,r.wh].forEach(v=>tr.append(el('td',String(v))));raw.append(tr)});wrap.append(raw);rows.append(wrap);details.append(rows);
 details.append(el('p','第1題：先用公版推估寫下自己的主張，再與e度核對。第2題：報告要揭露使用公版，不能寫成自己已量測。第3題：以公版的3.20小時與12.80Wh作比較，自行計算時間差與相對誤差；欄位註明「公版A模擬」，不是教師實測。'));
 const copy=el('button','複製公版參數給e度','small');copy.type='button';const text='我使用教學公版A模擬資料，尚未完成本組量測。標示5000mAh、3.7V，換算18.5Wh；USB 5V、0.8A，平均4W；10分鐘耗能0.6667Wh。假設效率75%，推估18.5×0.75÷4＝3.46875小時。完整放電比較情境是3.20小時、12.80Wh（模擬，非教師實測）。我的主張是：＿＿。請先追問我的假設，再協助核對計算與限制，不要代寫整題。';const textLabel=el('label',undefined,'answer-label'),textBox=el('textarea');textBox.readOnly=true;textBox.rows=5;textBox.value=text;textBox.setAttribute('aria-label','給e度的公版參數與提問，可長按複製');textLabel.append(el('strong','給e度的公版參數與提問（可長按複製）'),textBox);copy.onclick=async()=>{try{await navigator.clipboard.writeText(text);copy.textContent='已複製公版參數';toast('已複製公版參數，請到e度貼上並補上自己的主張。')}catch{textBox.focus();textBox.select();copy.textContent='請長按下方文字複製';toast('此裝置未允許自動複製，請長按下方文字複製。')}};details.append(copy,textLabel);box.append(details);return box;
}

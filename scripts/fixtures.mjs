export function goodLab(){const answers={
 '0-0':'陽光轉換成電能，供給風扇運轉。',
 '0-1':'光照增加，輸出功率提升，因為日照充足。',
 '0-2':'改變角度，固定負載，量測並記錄功率。',
 '1-0':'5000mAh、3.7V，輸出5V。',
 '1-1':'電能：5000×3.7÷1000＝18.5Wh。',
 '1-2':'假設效率75%，推估可用3.47小時。',
 '2-0':'操作計時分工，中檔位，護網接線歸零確認。',
 '2-2':'平均功率4W，耗能約0.67Wh，效率75%估3.5小時。',
 '3-0':'AI說法以手算證據核對，修正錯誤單位。',
 '3-1':'結果4W，AI協助潤飾，自己完成量測。',
 '3-2':'教師實測與推估有差異，原因可能是發熱。'
};const rows={};for(let m=0;m<=10;m++){rows[m+'-v']='5';rows[m+'-a']='0.8';rows[m+'-w']='4';rows[m+'-mah']=String(Math.round(m*.8*1000/60*1000)/1000);rows[m+'-wh']=String(Math.round(m*4/60*10000)/10000)}rows['5-obs']='第五分鐘溫度正常，風扇沒有異常的聲音';rows['10-obs']='第十分鐘稍微發熱但沒有異味，已完成拍照';return {answers,rows,aiUse:Object.fromEntries(Array.from({length:5},(_,i)=>Array.from({length:i===4?1:3},(_,j)=>[i+'-'+j,[0]])).flat())}}
export function submitStage(lab,rules,i){lab.submissions=lab.submissions||{};lab.submissions[i]={version:rules.version,fingerprint:rules.fingerprint(i,lab),submittedAt:'2026-11-24T00:00:00Z'}}

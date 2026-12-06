(function(root){
 'use strict';
 const version='rotation-v1',names=['太陽發電島','儲能解密島','風扇量測島','能源驗證島','電池島','安全能量島'];
 const route=group=>Array.from({length:6},(_,r)=>((Number(group)-1+r)%6+6)%6);
 const initialClock=()=>({status:'ready',round:0,phase:'work',remainingMs:300000,deadline:null,revision:0});
 function clock(value,now=Date.now()){
  const c={...initialClock(),...value};
  while(c.status==='running'&&c.deadline<=now){
   const at=c.deadline;
   if(c.phase==='work'){c.phase='move';c.remainingMs=60000;c.deadline=at+60000}
   else if(c.round<5){c.round++;c.phase='work';c.remainingMs=300000;c.deadline=at+300000}
   else{c.status='finished';c.remainingMs=0;c.deadline=null}
  }
  if(c.status==='running')c.remainingMs=Math.max(0,c.deadline-now);
  return c;
 }
 function control(value,action,now=Date.now()){
  const c=clock(value,now);
  if(action==='start'&&c.status==='ready'){c.status='running';c.deadline=now+c.remainingMs}
  else if(action==='pause'&&c.status==='running'){c.status='paused';c.deadline=null}
  else if(action==='resume'&&c.status==='paused'){c.status='running';c.deadline=now+c.remainingMs}
  else if(action==='extend'&&['running','paused'].includes(c.status)){c.remainingMs+=60000;if(c.status==='running')c.deadline+=60000}
  else if(action==='next'&&['running','paused'].includes(c.status)){
   if(c.phase==='work'){c.phase='move';c.remainingMs=60000}
   else if(c.round<5){c.round++;c.phase='work';c.remainingMs=300000}
   else{c.status='finished';c.remainingMs=0}
   c.deadline=c.status==='running'?now+c.remainingMs:null;
  }
  else if(action==='supplement'){c.status='supplement';c.deadline=null;c.remainingMs=0}
  else if(action==='restart'){Object.assign(c,initialClock())}
  else throw new Error('目前狀態無法執行此操作。');
  c.revision=Number(value?.revision||0)+1;return c;
 }
 const assigned=(group,c)=>route(group)[c.round];
 const editable=(group,i,c)=>c.status==='supplement'||c.status==='running'&&c.phase==='work'&&assigned(group,c)===i;
 const accessible=(group,i,c)=>c.status==='supplement'||c.status==='finished'||route(group).slice(0,c.round+1).includes(i);
 const count=value=>(typeof value==='string'?value.match(/[\p{L}\p{N}]/gu):null)?.length||0;
 const lengthIssue=v=>count(v)<11?'內容太少，請增加一些內容，寫成 11～24 字。':count(v)>24?'內容太多，請修正得更簡潔，縮為 11～24 字。':'';
 const finite=(v,min=0)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=min;
 function review(i,entry={},images=[]){
  const issues=[],strengths=[];let score=25;
  if(!root.SolarProgress.aiComplete(entry.ai))issues.push('請勾選本題 AI 使用情形；沒有用不可與工具同選。');
  if(i!==4&&lengthIssue(entry.answer))issues.push(lengthIssue(entry.answer));
  if(i===0){
   if(entry.watched!==true)issues.push('請先完整觀看指定影片，再記錄自己的觀察。');
   if(lengthIssue(entry.observation))issues.push('影片初步觀察：'+lengthIssue(entry.observation));
   if(!/陽光|光能|光子|太陽/.test(entry.answer||'')||!/電能|電子|電流|發電/.test(entry.answer||''))issues.push('請說明光與電之間的關係，或以遮光前後的現象解釋。');
  }
  if(i===1){
   if(!finite(entry.wh)||Math.abs(Number(entry.wh)-18.5)>.02)issues.push('請先手算教學示例 5000 mAh × 3.7 V ÷ 1000，以 Wh 填入。');
   if(!/電壓|伏特|V|Wh|電能|電量|mAh/i.test(entry.answer||''))issues.push('摘要請說明對應電壓或 Wh 單位的意義。');
  }
  if(i===2){
   const rows=entry.rows||[];
   if(!Array.isArray(rows)||rows.length!==4||rows.some(r=>!r||!['v','a','w','wh'].every(k=>finite(r[k],k==='v'?.001:0))))issues.push('請填妥第 0、1、2、3 分鐘共四筆 V、A、W、累積 Wh，V 須大於 0。');
   else{
    if(rows.some(r=>Math.abs(+r.w-(+r.v)*(+r.a))>Math.max(.05,+r.v*+r.a*.2)))issues.push('W 與 V×A 差距偏大，請核對同一時間的數值。');
    if(rows.some((r,j)=>j>0&&+r.wh+.001<+rows[j-1].wh))issues.push('累積 Wh 不應倒退。');
    const avg=rows.slice(1).reduce((s,r)=>s+(+r.w),0)/3,energy=+rows[3].wh-(+rows[0].wh);
    if(avg<=0||energy<=0||Math.abs(energy-avg*3/60)>Math.max(.02,avg*3/60*.35))issues.push('三分鐘耗能須大致符合平均 W × 3 ÷ 60；確認風扇實際運轉及計量精度。');
   }
   if(lengthIssue(entry.observation))issues.push('安全觀察：'+lengthIssue(entry.observation));
   if(entry.safe!==true)issues.push('請確認護網、線材與異常停機檢查。');
  }
  if(i===3){
   if(!finite(entry.correctPower)||Math.abs(+entry.correctPower-4)>.01)issues.push('教學示例為 5 V、0.8 A，請核對其功率，不能採用錯寫的 40 W。');
   if(!/功率|乘|V|電壓|電流|算式|計算|單位/i.test(entry.answer||''))issues.push('請用功率關係或單位說明查證理由。');
  }
  if(i===4){
   const ids=entry.imageIds;
   if(!Array.isArray(ids)||ids.length<1||ids.length>5||new Set(ids).size!==ids.length||!ids.every(id=>images.some(img=>img.id===id)))issues.push('請選取並送出至少一張本人的 e度 互動截圖。');
  }
  if(i===5){
   if(entry.safety!=='stop')issues.push('遇到異味或葉片卡住，應停止供電並通知教師。');
   if(entry.energy!=='light-electric-motion')issues.push('請重新排列太陽光供風扇運轉的能量路徑。');
   if(!/停止|斷電|教師|老師|安全|護網|電能|動能|光能/.test(entry.answer||''))issues.push('請以安全處置或能量轉換說明理由。');
  }
  const passed=issues.length===0;score=passed?(i===4||/因為|因此|所以|由於|證據|假設|推估/.test(entry.answer||'')?100:75):Math.max(0,100-issues.length*25);
  const bonus=passed&&entry.ai.some(n=>[1,2,3].includes(n))?5:0;
  if(passed)strengths.push(i===4?'已收件；圖片內容由教師檢視。':'已符合本站基本規準；教師仍須核對理解與資料真實性。');
  return {passed,baseScore:score,bonus,score:Math.min(100,score+bonus),issues,strengths};
 }
 function fingerprint(entry={}){const e={...entry};delete e.submission;const sorted=Object.fromEntries(Object.keys(e).sort().map(k=>[k,e[k]]));const raw=JSON.stringify(sorted);let h=2166136261;for(let k=0;k<raw.length;k++)h=Math.imul(h^raw.charCodeAt(k),16777619);return (h>>>0).toString(16)}
 function progress(lab={},images=[]){const reports=Array.from({length:6},(_,i)=>review(i,lab.stations?.[i],images));const counts=reports.map((r,i)=>r.passed&&lab.stations?.[i]?.submission?.version===version&&lab.stations[i].submission.fingerprint===fingerprint(lab.stations[i])?1:0);return {reports,counts}}
 root.Rotation={version,names,route,initialClock,clock,control,assigned,editable,accessible,count,lengthIssue,review,fingerprint,progress};
})(typeof window==='undefined'?globalThis:window);

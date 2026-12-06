(function(root){
 'use strict';
 const R=root.Rotation,W=root.Worksheet;
 const nonempty=v=>typeof v==='string'&&R.count(v)>=2;
 const number=(v,min=0)=>v!==''&&v!==undefined&&v!==null&&Number.isFinite(+v)&&+v>=min;
 const close=(a,b)=>number(a,-Infinity)&&Math.abs(+a-b)<=Math.max(.02,Math.abs(b)*.03);
 const ownImages=(ids,images)=>Array.isArray(ids)&&ids.length>=1&&ids.length<=5&&new Set(ids).size===ids.length&&ids.every(id=>images.some(img=>img.id===id));
 function review(i,entry={},images=[],lab={},reference=null){
  const tasks=W.tasks[i].map((task,j)=>{const issues=[];
   for(const field of task.fields){const v=entry[field.key];let valid=true;
    if(field.kind==='check')valid=v===true;
    else if(field.kind==='number'||field.kind==='signed')valid=number(v,field.kind==='signed'?-Infinity:0);
    else if(field.kind==='select')valid=field.options.some(([key])=>key===v);
    else if(field.kind==='short')valid=!R.lengthIssue(v);
    else if(field.kind==='open')valid=typeof v==='string'&&v.trim().length>0;
    else valid=typeof v==='string'&&R.count(v)>=(field.kind==='long'?20:field.kind==='math'?8:2);
    if(!valid)issues.push(field.label+'：請完整填寫'+(field.kind==='long'?'自己的說明，至少20個中文字或英數字，不限24字。':field.kind==='math'?'算式、數值、結果與單位。':'。'));
   }
   if(i===0&&task.fields.some(f=>f.kind==='short'&&R.lengthIssue(entry[f.key])))issues.push(R.lengthIssue(entry[task.fields.find(f=>f.kind==='short').key]));
   if(![0,4].includes(i)&&R.lengthIssue(entry['summary'+j]))issues.push('本題重點摘要：'+R.lengthIssue(entry['summary'+j]));
   if(!root.SolarProgress.aiComplete(entry.aiUse?.[j]))issues.push('請如實勾選本題的 AI 使用情形。');
   return {title:task.title,issues,passed:false};
  });
  if(i===1){
   if(!number(entry.capacity,.001)||!number(entry.voltage,.001))tasks[0].issues.push('容量與對應電壓須大於0，請依實物或標示資料卡填寫。');
   const wh=+entry.capacity*+entry.voltage/1000;
   if(!close(entry.labelWh,wh))tasks[1].issues.push('標示Wh應等於容量mAh×對應電壓V÷1000，請重算並核對單位。');
   if(!number(entry.eta,.001)||+entry.eta>100||!number(entry.assumedW,.001))tasks[2].issues.push('效率須大於0且不超過100%，負載功率須大於0。');
   if(!close(entry.predictedHours,wh*(+entry.eta)/100/(+entry.assumedW)))tasks[2].issues.push('請核對標示Wh×假設效率÷預測功率的時間結果。');
  }
  if(i===2){
   if(!number(entry.capacity,.001)||!number(entry.voltage,.001))tasks[0].issues.push('實測器材的容量與對應電壓須大於0。');
   const rows=entry.rows||[],numeric=Array.isArray(rows)&&rows.length===11&&rows.every(r=>r&&['v','a','w','mah','wh'].every(k=>number(r[k],k==='v'?.001:0)));
   if(!numeric){tasks[1].issues.push('表A須填第0～10分鐘共11筆，每筆V、A、W、累積mAh、累積Wh，共55個數值。');tasks[2].issues.push('請先完成11筆原始數據，才能核對完整手算。');}
   else{
    if(rows.some(r=>Math.abs(+r.w-(+r.v)*(+r.a))>Math.max(.05,+r.v*+r.a*.2)))tasks[1].issues.push('有功率與V×A差距偏大的讀值，請核對抄錄與取樣時間。');
    if(rows.some((r,m)=>m>0&&['mah','wh'].some(k=>+r[k]+.001<+rows[m-1][k])))tasks[1].issues.push('累積mAh或Wh倒退，請確認是否抄錯或中途歸零。');
    const avg=rows.slice(1).reduce((s,r)=>s+(+r.w),0)/10,energy=+rows[10].wh-(+rows[0].wh),wh=+entry.capacity*+entry.voltage/1000;
    if(avg<=0||energy<=0||Math.abs(energy-avg/6)>Math.max(.03,avg/6*.35))tasks[1].issues.push('10分鐘耗能增量應大致符合平均W×10÷60；不能把累積終值一律當增量。');
    for(const [key,expected,title] of [['labelWh',wh,'標示Wh'],['averageW',avg,'第1～10分鐘平均W'],['energyWh',energy,'耗能增量'],['crossWh',avg/6,'交叉核對耗能'],['fractionPercent',energy/wh*100,'耗能占標示比例'],['hours',wh*(+entry.eta)/100/avg,'推估時間']])if(!close(entry[key],expected))tasks[2].issues.push(title+'與原始數據或算式不一致，請保留算式並重算。');
   }
   if(!ownImages(entry.evidenceIds,images))tasks[1].issues.push('請附第10分鐘電力計照片，並選取為本次量測證據。');
   if(!number(entry.eta,.001)||+entry.eta>100)tasks[2].issues.push('假設效率須大於0且不超過100%，並說明理由。');
  }
  if(i===3){
   const measurement=lab.stations?.[2]||{},measurementReport=review(2,measurement,images,lab,reference);
   if(entry.analysisMode!=='own'||!measurementReport.passed)tasks[0].issues.push('可先存教師資料練習；正式完成須回到本組十分鐘實測與完整手算，不能以示例替代。');
   if(entry.measurementAnchor!==R.fingerprint(measurement))tasks[0].issues.push('請按「帶入本組量測」連結最新原始數據；數據修改後須重新核對。');
   if(!reference)tasks[2].issues.push('等待教師公布完整放電資料；草稿保留，不捏造教師實測值。');
   else{
    if(!close(entry.teacherDuration,+reference.durationHours)||!close(entry.teacherWh,+reference.outputWh))tasks[2].issues.push('教師時間或輸出Wh與已公布資料不同，請重新帶入核對。');
    const difference=(+measurement.hours)-(+reference.durationHours);
    if(!close(entry.differenceHours,difference)||!close(entry.errorPercent,Math.abs(difference)/(+reference.durationHours)*100))tasks[2].issues.push('請依本組推估與教師實測，重算時間差及相對誤差。');
   }
  }
  if(i===4&&!ownImages(entry.imageIds,images))tasks[0].issues.push('請附本人e度互動連續截圖，最多5張；圖片內容由教師檢視。');
  if(i===0&&entry.activity!=='wsq-v1')tasks[0].issues.push('請完成本次WSQ學習單；舊版作答保留於歷史紀錄。');
  if(i===5){if(entry.safety!=='stop')tasks[0].issues.push('異味或葉片卡住時應停止供電並通知教師。');if(entry.energy!=='light-electric-motion')tasks[1].issues.push('請核對光能、電能、動能的轉換順序。');}
  tasks.forEach(t=>t.passed=t.issues.length===0);
  const passed=tasks.every(t=>t.passed),bonus=passed&&tasks.some((_,j)=>entry.aiUse?.[j]?.some(n=>[1,2,3].includes(n)))?5:0;
  return {passed,tasks,issues:tasks.flatMap((t,j)=>t.issues.map(s=>'第'+(j+1)+'題：'+s)),strengths:passed?['資料完整性與可重算的數值已檢核；推理、AI查證品質及正式成績由教師判讀。']:[],bonus,teacherReview:true};
 }
 function progress(lab={},images=[],reference=null){const reports=Array.from({length:6},(_,i)=>review(i,lab.stations?.[i],images,lab,reference));const counts=reports.map((r,i)=>(i!==3||lab.stations?.[i]?.analysisMode==='own')&&W.entryPassed(lab,images)&&lab.stations?.[i]?.submission?.version===R.version&&lab.stations[i].submission.fingerprint===R.fingerprint(lab.stations[i])?r.tasks.filter(t=>t.passed).length:0);return {reports,counts}}
 R.review=review;R.progress=progress;
})(typeof window==='undefined'?globalThis:window);

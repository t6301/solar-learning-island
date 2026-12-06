(function(root){
 'use strict';
 const version='worksheet-v2',names=['太陽發電島','儲能解密島','風扇量測島','能源驗證島','電池島','安全能量島'];
 const route=group=>Array.from({length:6},(_,r)=>((Number(group)-1+r)%6+6)%6);
 const initialClock=()=>({status:'ready',round:0,phase:'work',remainingMs:600000,workMs:600000,configVersion:2,deadline:null,revision:0});
 function clock(value,now=Date.now()){
  const c={...initialClock(),...value};if(value?.configVersion!==2){c.workMs=600000;c.configVersion=2;if(c.status==='ready')c.remainingMs=c.workMs;}
  while(c.status==='running'&&c.deadline<=now){
   const at=c.deadline;
   if(c.phase==='work'){c.phase='move';c.remainingMs=60000;c.deadline=at+60000}
   else if(c.round<5){c.round++;c.phase='work';c.remainingMs=c.workMs;c.deadline=at+c.workMs}
   else{c.status='finished';c.remainingMs=0;c.deadline=null}
  }
  if(c.status==='running')c.remainingMs=Math.max(0,c.deadline-now);
  return c;
 }
 function control(value,action,now=Date.now(),options={}){
  const c=clock(value,now);
  if(action==='configure'&&['ready','paused'].includes(c.status)){const minutes=Number(options.workMinutes);if(!Number.isInteger(minutes)||minutes<5||minutes>10)throw new Error('每站請設定5～10分鐘。');c.workMs=minutes*60000;if(c.status==='ready')c.remainingMs=c.workMs;}
  else if(action==='reference'){const r=options.reference;if(!r||!(Number(r.durationHours)>0)||!(Number(r.outputWh)>0)||typeof r.conditions!=='string'||r.conditions.length<2||r.conditions.length>2000)throw new Error('請填入教師實際完整放電時間、輸出Wh與測試條件。');c.reference={durationHours:+r.durationHours,outputWh:+r.outputWh,conditions:r.conditions,publishedAt:new Date(now).toISOString()};}
  else if(action==='start'&&c.status==='ready'){c.status='running';c.deadline=now+c.remainingMs}
  else if(action==='pause'&&c.status==='running'){c.status='paused';c.deadline=null}
  else if(action==='resume'&&c.status==='paused'){c.status='running';c.deadline=now+c.remainingMs}
  else if(action==='extend'&&['running','paused'].includes(c.status)){throw new Error('每站最多10分鐘，請使用暫停處理器材準備。')}
  else if(action==='next'&&['running','paused'].includes(c.status)){
   if(c.phase==='work'){c.phase='move';c.remainingMs=60000}
   else if(c.round<5){c.round++;c.phase='work';c.remainingMs=c.workMs}
   else{c.status='finished';c.remainingMs=0}
   c.deadline=c.status==='running'?now+c.remainingMs:null;
  }
  else if(action==='supplement'){c.status='supplement';c.deadline=null;c.remainingMs=0}
  else if(action==='restart'){Object.assign(c,initialClock(),{workMs:c.workMs,remainingMs:c.workMs,reference:c.reference})}
  else throw new Error('目前狀態無法執行此操作。');
  c.revision=Number(value?.revision||0)+1;return c;
 }
 const assigned=(group,c)=>route(group)[c.round];
 const editable=(group,i,c)=>c.status==='supplement'||c.status==='running'&&route(group).slice(0,c.round+1).includes(i);
 const accessible=(group,i,c)=>c.status==='supplement'||c.status==='finished'||route(group).slice(0,c.round+1).includes(i);
 // Draft entry is independent of the teacher timer; submission still uses editable.
 const writable=(group,i,c)=>accessible(group,i,c);
 const count=value=>(typeof value==='string'?value.match(/[\p{L}\p{N}]/gu):null)?.length||0;
 const lengthIssue=v=>count(v)<11?'內容太少，請增加一些內容，寫成 11～24 字。':count(v)>24?'內容太多，請修正得更簡潔，縮為 11～24 字。':'';
 function fingerprint(entry={}){const e={...entry};delete e.submission;const sorted=Object.fromEntries(Object.keys(e).sort().map(k=>[k,e[k]]));const raw=JSON.stringify(sorted);let h=2166136261;for(let k=0;k<raw.length;k++)h=Math.imul(h^raw.charCodeAt(k),16777619);return (h>>>0).toString(16)}
 root.Rotation={version,names,route,initialClock,clock,control,assigned,editable,accessible,writable,count,lengthIssue,fingerprint};
})(typeof window==='undefined'?globalThis:window);

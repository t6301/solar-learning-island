'use strict';
data=window.SOLAR_COURSES.map(course=>({...course}));
let rotationContext=null,rotationClock=Rotation.initialClock(),rotationOffset=0,rotationSaveTimer=null,rotationSaving=false,rotationConflict=false,rotationImages=[],rotationPollBusy=false,rotationOpened=-1;
const rotationPanel=el('section',undefined,'rotation-panel');$('.intro').after(rotationPanel);
function rotationNow(){return Rotation.clock(rotationClock,Date.now()+rotationOffset)}
function rotationStudent(){return classroomSession?.student}
function rotationKey(id){return 'solar-lab-rotation-student-'+id}
function cachedRotation(id){try{return JSON.parse(localStorage.getItem(rotationKey(id))||'null')}catch{return null}}
function rotationCache(){if(rotationContext)localStorage.setItem(rotationKey(rotationContext.id),JSON.stringify(rotationContext))}
readLab=function(){return rotationContext&&rotationContext.id===rotationStudent()?.id?rotationContext.lab:{version:Rotation.version,stations:{}}};
writeLab=function(lab){if(!rotationContext||rotationContext.id!==rotationStudent()?.id)return;rotationContext.lab=lab;rotationContext.dirty=true;rotationCache();clearTimeout(rotationSaveTimer);rotationSaveTimer=setTimeout(()=>saveRotation(),900)};
function rotationEntry(i){return readLab().stations?.[i]||{}}
function editRotation(i,patch){const lab=readLab();lab.stations=lab.stations||{};lab.stations[i]={...lab.stations[i],...patch};writeLab(lab)}
async function rotationRequest(path,body,token=classroomSession?.token){const r=await fetch(new URL(path,window.SOLAR_API_BASE||location.origin),{method:body?'POST':'GET',headers:{Authorization:'Bearer '+(token||''),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const result=await r.json();if(!r.ok){if(result.resetVersion!==undefined)applyClassroomReset(result.resetVersion);const error=new Error(result.error||'輪站服務暫時無法使用');error.status=r.status;error.revision=result.revision;throw error}return result}
function acceptRotationSummary(result){if(result.clock){rotationClock=result.clock;rotationOffset=(result.serverNow||Date.now())-Date.now()}useClassroomSummary(result);paintRotationPanel()}
window.loadRotationStudent=async function(){
 if(!classroomSession)return;const id=classroomSession.student.id,token=classroomSession.token;rotationContext=null;rotationConflict=false;rotationImages=[];
 try{const remote=await rotationRequest('/api/rotation/state',null,token);if(classroomSession?.student.id!==id)return;applyClassroomReset(remote.resetVersion);if(!classroomSession)return;
  const cached=cachedRotation(id);rotationContext={id,lab:Worksheet.upgrade(remote.lab),revision:remote.revision,dirty:false};
  if(cached?.dirty){rotationContext={...cached,lab:Worksheet.upgrade(cached.lab)};if(cached.revision!==remote.revision){rotationConflict=true;rotationContext.remoteRevision=remote.revision}}
  rotationImages=remote.images;rotationCache();classroomStatus.textContent='已讀取本人的線上作答與分組路線。';selected=Rotation.assigned(classroomSession.student.group,Rotation.clock(remote.clock));acceptRotationSummary(remote);render();
  if(rotationConflict)toast('另一台裝置有更新，本機草稿保留中，請先處理版本衝突。');else if(rotationContext.dirty)saveRotation();
 }catch(e){const cached=cachedRotation(id);if(cached&&classroomSession?.student.id===id)rotationContext={...cached,lab:Worksheet.upgrade(cached.lab)};classroomStatus.textContent=e.message+'；本機草稿保留，請重新同步。';paintRotationPanel()}
};
async function saveRotation(island=null){
 if(!rotationContext||!classroomSession)return false;if(rotationConflict){toast('請先處理另一台平板的資料更新。');return false}
 if(rotationSaving){if(island!==null)toast('正在儲存草稿，請稍後再送出。');return false}
 if(!rotationContext.dirty&&island===null)return true;
 rotationSaving=true;const id=rotationContext.id,token=classroomSession.token,lab=JSON.parse(JSON.stringify(rotationContext.lab)),revision=rotationContext.revision,snapshot=JSON.stringify(rotationContext.lab);classroomStatus.textContent='正在儲存線上學習紀錄…';
 try{const result=await rotationRequest(island===null?'/api/rotation/draft':'/api/rotation/submit',{lab,revision,...(island===null?{}:{island})},token);if(rotationContext?.id!==id||classroomSession?.student.id!==id)return false;
  rotationContext.revision=result.revision;const changed=JSON.stringify(rotationContext.lab)!==snapshot;
  if(!changed){rotationContext.lab=result.lab;rotationContext.dirty=false}else if(island!==null){const stamp=result.lab.stations?.[island]?.submission;if(stamp&&Rotation.fingerprint(rotationContext.lab.stations?.[island])===Rotation.fingerprint(result.lab.stations[island]))rotationContext.lab.stations[island].submission=stamp}
  rotationCache();acceptRotationSummary(result);classroomStatus.textContent=changed?'線上已儲存，正在同步最新修改…':'作答已存到線上；可在其他平板重新登入讀取。';
  if(island!==null){showRotationReport(island,result.report);toast(result.report.passed?'本站已完成；請依教師看板統一換站。':'已保存作答，請依建議修正。')}
  render();return true;
 }catch(e){if(rotationContext?.id===id){if(e.status===409&&Number.isInteger(e.revision)){rotationConflict=true;rotationContext.remoteRevision=e.revision}classroomStatus.textContent=e.message+' 本機草稿仍保留。';paintRotationPanel()}return false}
 finally{rotationSaving=false;if(rotationContext?.id===id&&rotationContext.dirty&&!rotationConflict){clearTimeout(rotationSaveTimer);rotationSaveTimer=setTimeout(()=>saveRotation(),2000)}}
}
syncClassroom=()=>saveRotation();
refreshClassroom=async function(){if(rotationPollBusy)return;rotationPollBusy=true;try{acceptRotationSummary(await rotationRequest('/api/rotation/islands'));if(!rotationContext&&classroomSession)await window.loadRotationStudent()}catch(e){classroomStatus.textContent='目前離線或服務暫停；草稿保留，時間以教師看板為準。'}finally{rotationPollBusy=false}};
count=function(i){return Rotation.progress(readLab(),rotationImages,rotationNow().reference).counts[i]||0};
const rotationBaseRender=render;
render=function(){rotationBaseRender();const student=rotationStudent(),c=rotationNow(),assigned=student?Rotation.assigned(student.group,c):0;$$('#cards .course').forEach(b=>{const i=+b.dataset.island,locked=student&&!Rotation.accessible(student.group,i,c);b.classList.toggle('locked',!!locked);b.classList.toggle('assigned',!!student&&i===assigned);b.setAttribute('aria-disabled',String(!!locked));b.querySelector('.status').textContent=count(i)===data[i].tasks.length?'已完成':locked?'尚未輪到':student&&i===assigned?'本組本站':'待補／可查看';b.setAttribute('aria-label',data[i].name+(locked?'，尚未輪到':i===assigned?'，本組本站':'，開啟課程'))});const start=$('#detail .primary');if(start){start.disabled=!!student&&!Rotation.accessible(student.group,selected,c);if(start.disabled)start.textContent='尚未輪到本站'}paintRotationPanel()};
function paintRotationPanel(){
 const c=rotationNow(),student=rotationStudent(),seconds=Math.ceil(c.remainingMs/1000),mm=Math.floor(seconds/60),ss=seconds%60;rotationPanel.replaceChildren();const stateText={ready:'課前準備',running:c.phase==='work'?'作答中':'換站時間',paused:'教師已暫停',finished:'六回合已結束',supplement:'補交模式'}[c.status];rotationPanel.append(el('strong','第 '+(c.round+1)+'／6 回合 · '+stateText),el('span',['running','paused'].includes(c.status)?String(mm).padStart(2,'0')+':'+String(ss).padStart(2,'0'):'每站 '+c.workMs/60000+' 分鐘 · 換站 1 分鐘','rotation-clock'));
 if(student){const i=Rotation.assigned(student.group,c);rotationPanel.append(el('p','第 '+student.group+' 組 · '+student.seat+' 號｜本站：'+data[i].name+'｜下一站：'+data[(i+1)%6].name));const enter=el('button',c.status==='supplement'?'查看待補島嶼':'進入本組本站','primary');enter.onclick=()=>openLesson(i);rotationPanel.append(enter)}else rotationPanel.append(el('p','選擇自己的姓名登入，系統依組別安排不同起點。'));
 rotationPanel.append(el('small','統一換站；時間到不會自動打勾。未完成的保留草稿，最後補交。'));
 if(rotationConflict){const box=el('div',undefined,'conflict-message');box.append(el('p','另一台平板已有較新資料。本機草稿未刪除，請選擇要保留的版本。'));const remote=el('button','讀取線上版本','small'),local=el('button','確認保留此平板草稿','small');remote.onclick=()=>{if(confirm('以線上版本取代此平板草稿？')){rotationContext.dirty=false;rotationCache();window.loadRotationStudent().then(()=>{if($('#lesson').open)openLesson(rotationOpened)})}};local.onclick=()=>{if(confirm('以此平板草稿覆寫線上版本？')){rotationContext.revision=rotationContext.remoteRevision;rotationConflict=false;rotationCache();saveRotation()}};box.append(remote,local);rotationPanel.append(box)}
 updateRotationAvailability();
}
function aiDisclosure(i,j,onchange=()=>{}){
 const field=el('fieldset',undefined,'ai-disclosure');field.append(el('legend','本題是否使用 AI（必填，可複選工具）'),el('p','鼓勵先提出自己的想法，再用自然學科 e度、通用型 e度或學科領域夥伴 e度查證。通過本站檢核後，每島最多加 5 分，總分上限 100 分。沒有用不扣分。'));const status=el('small'),inputs=[];
 SolarProgress.aiOptions.forEach((name,n)=>{const label=el('label'),input=el('input');input.type='checkbox';input.dataset.rotationEdit='true';input.setAttribute('aria-label',name);input.checked=(rotationEntry(i).ai||[]).includes(n);input.onchange=()=>{let choices=rotationEntry(i).ai||[];choices=input.checked?(n===0?[0]:[...new Set([...choices.filter(v=>v!==0),n])].sort()):choices.filter(v=>v!==n);editRotation(i,{ai:choices});inputs.forEach((b,k)=>b.checked=choices.includes(k));status.textContent=choices.length?'已記錄：'+choices.map(k=>SolarProgress.aiOptions[k]).join('、'):'請如實勾選一項。';onchange()};inputs.push(input);label.append(input,el('span','('+(n+1)+') '+name));field.append(label)});status.textContent='沒有用與其他工具互斥；更改後須重新送出。';field.append(status);return field;
}
function rotationText(body,i,key,title,limit=true){const label=el('label',undefined,'answer-label');label.append(el('strong',title));const input=el('textarea');input.rows=key==='note'?4:2;input.value=rotationEntry(i)[key]||'';input.dataset.rotationEdit='true';input.setAttribute('aria-label',title);input.placeholder=limit?'11～24 字，空白與標點不計':'完整算式、推理或查證筆記可寫在這裡，不受短答字數限制';const status=el('small',undefined,'answer-status');const paint=()=>{status.textContent=limit?'目前 '+Rotation.count(input.value)+' 字｜'+(Rotation.lengthIssue(input.value)||'字數符合；請再確認內容。'):'完整筆記會隨作答存到線上。';input.setAttribute('aria-invalid',String(limit&&!!Rotation.lengthIssue(input.value)))};input.oninput=()=>{editRotation(i,{[key]:input.value});paint();updateRotationAvailability()};paint();label.append(input,status);body.append(label);return input}
function rotationNumber(body,i,key,title){const label=el('label',undefined,'rotation-number');label.append(el('span',title));const input=el('input');input.type='number';input.min=0;input.step='any';input.value=rotationEntry(i)[key]??'';input.setAttribute('aria-label',title);input.dataset.rotationEdit='true';input.oninput=()=>editRotation(i,{[key]:input.value});label.append(input);body.append(label)}
function rotationCheck(body,i,key,title){const label=el('label',undefined,'rotation-check'),input=el('input');input.type='checkbox';input.checked=rotationEntry(i)[key]===true;input.dataset.rotationEdit='true';input.setAttribute('aria-label',title);input.onchange=()=>{editRotation(i,{[key]:input.checked});updateRotationAvailability()};label.append(input,el('span',title));body.append(label)}
function rotationChoice(body,i,key,title,options){const label=el('label',undefined,'login-label'),select=el('select');label.append(el('span',title));select.setAttribute('aria-label',title);select.dataset.rotationEdit='true';select.append(option('','請選擇'));options.forEach(([value,text])=>select.append(option(value,text)));select.value=rotationEntry(i)[key]||'';select.onchange=()=>editRotation(i,{[key]:select.value});label.append(select);body.append(label)}
function showRotationReport(i,report){const box=$('#rotationFeedback');if(!box||rotationOpened!==i)return;box.replaceChildren();if(!report)return;box.append(el('h3',report.passed?'本站已通過基本檢核':'本站仍需修正'),el('p',i===4?'截圖收件結果；互動品質由教師判讀。':'基礎 '+report.baseScore+' 分＋e度 鼓勵 '+report.bonus+' 分＝'+report.score+'／100 分'));if(i===4)box.append(el('p','e度 使用鼓勵 '+report.bonus+' 分；每島最多 5 分。'));const list=el('ul');[...report.issues,...report.strengths].forEach(t=>list.append(el('li',t)));box.append(list)}
function updateRotationAvailability(){
 if(rotationOpened<0||!$('#lesson').open)return;
 const student=rotationStudent(),editable=student&&Rotation.editable(student.group,rotationOpened,rotationNow())&&!rotationConflict;
 $$('#lessonBody [data-rotation-edit]').forEach(node=>node.disabled=!editable);
 const completed=$('#lessonBody input[aria-label="本站完成狀態（系統自動判定）"]');
 if(completed){completed.checked=count(rotationOpened)===data[rotationOpened].tasks.length;completed.parentElement.querySelector('span').textContent=completed.checked?'已送出並通過本站檢核':'待完成與送出'}
 const submit=$('#rotationSubmit');if(submit)submit.disabled=!editable||rotationSaving;
 const status=$('#rotationGate');if(status)status.textContent=editable?'可填寫與送出；換站時停止器材操作，可補登讀值及照片。通過檢核後才會自動打勾。':'目前為準備、暫停或尚未到訪的島嶼。草稿保留，請依教師看板操作。';
 const ready=rotationEntry(0).watched===true&&Rotation.count(rotationEntry(0).observation)>=20;
 $$('#lessonBody [data-solar-ai]').forEach(node=>{node.setAttribute('aria-disabled',String(!ready));if(node.tagName==='BUTTON')node.disabled=!editable||!ready});
}
openLesson=async function(i){
 if(!classroomSession){classroomPending=i;openStudentLogin();return}
 if(!rotationContext||rotationContext.id!==classroomSession.student.id){await window.loadRotationStudent();if(!rotationContext)return}
 const c=rotationNow();if(!Rotation.accessible(classroomSession.student.group,i,c)){toast('尚未輪到本站，請依組別與教師看板進站。');i=Rotation.assigned(classroomSession.student.group,c)}
 selected=i;rotationOpened=i;render();const body=$('#lessonBody');body.replaceChildren();body.append(el('div','第 '+(i+1)+' 站 · '+data[i].tag,'tags'),el('h2',data[i].name),el('p',data[i].desc));const doneLabel=el('label',undefined,'task'),doneCheck=el('input');doneCheck.type='checkbox';doneCheck.disabled=true;doneCheck.checked=!!count(i);doneCheck.setAttribute('aria-label','本站完成狀態（系統自動判定）');doneLabel.append(doneCheck,el('span',count(i)?'已送出並通過本站檢核':'待完成與送出'));body.append(doneLabel);
 const tips=[
  '室內活動：影片觀察與光電轉換解釋。太陽能板可供外觀辨識，不以室內照明數據推論戶外角度效率。',
  '本站資料為教學示例，並非你的實測：容量 5000 mAh，該容量對應電壓 3.7 V。先手算容量 × 電壓 ÷ 1000。',
  '一分鐘準備、三分鐘實測、一分鐘整理。行動電源→USB 電力計→有護網的風扇。固定檔位，第0分鐘起每分鐘讀一次，共四筆。護網、接線由教師先確認。',
  '本站為教學示例，任何組別都能獨立開始：電壓5 V、電流0.8 A；有人把功率寫成40 W。請自己先核算，再向 e度 查證。',
  '先提出一個你想查證的能源問題，寫出自己的猜想，再與 e度 短回合互動。可用本站獨立問題：「為何5000 mAh在不同電壓下不能直接比較？」不必先完成其他島。',
  '本島直接在平板完成。情境：風扇葉片卡住、電源出現異味。先判斷安全處置，再排列太陽光供風扇運轉的能量路徑。'
 ];body.append(el('p',tips[i],'station-notice'));
 rotationChoice(body,i,'role','本回合我的小組角色',[['operator','操作／讀值'],['timer','計時'],['recorder','紀錄／核算'],['safety','安全觀察']]);
 if(i===0){
  body.append(el('h3','先看影片，再提出自己的觀察'));const frame=el('iframe');frame.src='https://www.youtube-nocookie.com/embed/McFZA6NsetM';frame.title='太陽能電池怎麼發電？｜60秒看懂化學 #04';frame.allowFullscreen=true;frame.allow='encrypted-media; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';frame.className='solar-video';body.append(frame);
  const link=el('a','在 YouTube 開啟指定影片（1分9秒）','small');link.href='https://www.youtube.com/watch?v=McFZA6NsetM';link.target='_blank';link.rel='noopener noreferrer';body.append(link,el('p','影片：化學視 ChemViz 劉泓其。若內嵌影片無法播放，請用上方連結；仍無法播放時通知教師，不要勾選已看完。'));
  rotationCheck(body,i,'watched','我已完整觀看影片，並準備記錄自己的觀察');rotationText(body,i,'observation','不使用 AI 的影片初步觀察');
 }
 if(i===1)rotationNumber(body,i,'wh','示例標示電能（Wh）');
 if(i===2){
  rotationCheck(body,i,'safe','已檢查護網、線材與電源；異常時停止並通知教師');const wrap=el('div',undefined,'lab-scroll'),table=el('table'),head=el('tr');['分鐘','V','A','W','累積Wh'].forEach(t=>head.append(el('th',t)));table.append(head);
  for(let m=0;m<4;m++){const row=el('tr');row.append(el('th',String(m)));for(const k of ['v','a','w','wh']){const cell=el('td'),input=el('input');input.type='number';input.step='any';input.min=k==='v'?.001:0;input.value=rotationEntry(i).rows?.[m]?.[k]??'';input.dataset.rotationEdit='true';input.setAttribute('aria-label','第 '+m+' 分鐘 '+k);input.oninput=()=>{const rows=JSON.parse(JSON.stringify(rotationEntry(i).rows||Array.from({length:4},()=>({}))));rows[m]=rows[m]||{};rows[m][k]=input.value;editRotation(i,{rows})};cell.append(input);row.append(cell)}table.append(row)}wrap.append(table);body.append(wrap,el('p','只填本組實測值。第二台風扇可供組員比較另一檔位的即時功率，完整比較記在筆記。若數值太小讀不到累積Wh，請通知教師調整量測方式或延長本站，不要代填示例。'));
  rotationText(body,i,'observation','本組安全觀察');body.append(el('p','先自行核算：平均功率＝第1～3分鐘W總和÷3；三分鐘耗能＝末次累積Wh－起始累積Wh；以平均W×3÷60交叉檢查。短時耗能占比不是完整放電效率。'));
 }
 if(i===3)rotationNumber(body,i,'correctPower','我核算的正確示例功率（W）');
 if(i===5){rotationChoice(body,i,'safety','異味或葉片卡住時怎麼做？',[['stop','停止供電，通知教師'],['touch','繼續通電並用手排除'],['ignore','不影響就繼續']]);rotationChoice(body,i,'energy','太陽光供風扇運轉的能量順序',[['light-electric-motion','光能、電能、動能'],['electric-light-motion','電能、光能、動能'],['motion-electric-light','動能、電能、光能']])}
 if(i!==4)rotationText(body,i,'answer',i===0?'查證後的光電轉換短答':'本站核心短答');
 rotationText(body,i,'note','完整算式與查證筆記',false);
 const ai=el('section',undefined,'ai-helper');ai.append(el('h3','用自己的想法請 e度 查證'));const prompt=i===0?'我看完太陽能電池影片，自己的觀察是：'+(rotationEntry(0).observation||'＿＿')+'。請先問我一個問題，再協助我核對光如何轉成電，不要直接代寫短答。':'我正在學習'+data[i].name+'。我的想法或算式是：'+(rotationEntry(i).answer||'＿＿')+'。請先追問我，再協助我查證理由。';const text=el('textarea');text.value=prompt;text.readOnly=true;text.setAttribute('aria-label','e度 查證提問範例');ai.append(text);const copy=el('button','複製提問範例','small');copy.onclick=async()=>{text.value=i===0?'我的影片觀察是：'+(rotationEntry(0).observation||'')+'。請先追問，再協助我核對光如何轉成電。':'我的想法是：'+(rotationEntry(i).answer||'')+'。請先追問，再協助我查證理由。';try{await navigator.clipboard.writeText(text.value);toast('提問已複製，請到因材網貼上。')}catch{text.select();toast('請長按範例文字複製。')}};const adl=el('a','開啟因材網 e度','small');adl.href='https://adl.edu.tw/';adl.target='_blank';adl.rel='noopener noreferrer';if(i===0){copy.dataset.solarAi='true';adl.dataset.solarAi='true';adl.onclick=e=>{if(rotationEntry(0).watched!==true||Rotation.lengthIssue(rotationEntry(0).observation)){e.preventDefault();toast('請先看完影片並寫下自己的觀察。')}}}ai.append(copy,adl,el('p','選用自然學科、通用型或學科領域夥伴 e度。先保留自己的想法，再核對；量測讀值不可由 AI 代填。'));body.append(ai);
 body.append(aiDisclosure(i,0,()=>{render();showRotationReport(i,null)}));
 if(i===4)await rotationScreenshotForm(body);
 const feedback=el('section',undefined,'review-feedback');feedback.id='rotationFeedback';const footer=el('div',undefined,'gate-footer'),gate=el('p');gate.id='rotationGate';const submit=el('button',i===4?'送出截圖與本站紀錄':'送出本站作答','primary');submit.id='rotationSubmit';submit.onclick=()=>saveRotation(i);footer.append(gate,submit);body.append(feedback,footer);if(!$('#lesson').open)$('#lesson').showModal();$('#lesson').scrollTop=0;showRotationReport(i,Rotation.review(i,rotationEntry(i),rotationImages));updateRotationAvailability();
};
async function rotationScreenshotForm(body,i=4,field="imageIds"){
 const zone=el('div',undefined,'screenshot-drop');zone.tabIndex=0;zone.append(el('h3',''+(i===2?'上傳第10分鐘電力計照片':'貼上自己的 e度 互動截圖')+''),el('p','Ctrl＋V、拖放或選擇檔案；最多5張，每張8MB，PNG／JPG／WebP。圖片只供本人與教師查看。'));const file=el('input');file.type='file';file.multiple=true;file.accept='image/png,image/jpeg,image/webp';file.dataset.rotationEdit='true';file.setAttribute('aria-label','選擇自己的 e度 截圖');zone.append(file);const status=el('p'),gallery=el('div',undefined,'screenshot-gallery');body.append(zone,status,gallery);const id=rotationStudent().id;let busy=false,urls=[];
 async function paint(){urls.forEach(URL.revokeObjectURL);urls=[];gallery.replaceChildren();for(const image of rotationImages){const card=el('article',undefined,'screenshot-card'),check=el('input');check.type='checkbox';check.dataset.rotationEdit='true';check.checked=(rotationEntry(i)[field]||[]).includes(image.id);check.setAttribute('aria-label','將此截圖納入本次送出 '+image.id);check.onchange=()=>{const ids=new Set(rotationEntry(i)[field]||[]);check.checked?ids.add(image.id):ids.delete(image.id);editRotation(i,{[field]:[...ids]})};const label=el('label');label.append(check,el('span','納入本次送出'));const img=el('img');img.alt='本人的 e度 互動截圖';card.append(label,img);gallery.append(card);const view=el('button','放大檢視','small'),remove=el('button','移除此圖','small');remove.dataset.rotationEdit='true';view.onclick=()=>showScreenshotImage(image,false);remove.onclick=async()=>{if(!confirm('移除此張截圖？如已送出，本站將需要重新送出。'))return;try{await imageRequest('/api/screenshots/'+image.id,{method:'DELETE'});rotationImages=rotationImages.filter(s=>s.id!==image.id);editRotation(i,{[field]:(rotationEntry(i)[field]||[]).filter(v=>v!==image.id)});await paint();render()}catch(e){status.textContent=e.message}};card.append(view,remove);imageRequest('/api/screenshots/'+image.id).then(r=>r.blob()).then(blob=>{if(rotationOpened!==i||rotationStudent()?.id!==id)return;const url=URL.createObjectURL(blob);urls.push(url);img.src=url}).catch(e=>{img.alt=e.message})}updateRotationAvailability()}
 async function upload(files){if(busy||!Rotation.editable(rotationStudent().group,i,rotationNow()))return;busy=true;status.textContent='正在上傳截圖…';try{for(const image of files){if(!['image/png','image/jpeg','image/webp'].includes(image.type)||image.size>8*1024*1024)throw new Error('請選擇8MB以內的PNG、JPG或WebP圖片。');const r=await imageRequest('/api/screenshots',{method:'POST',headers:{'Content-Type':image.type},body:image});const result=await r.json();if(rotationStudent()?.id!==id)return;const previous=new Set(rotationImages.map(i=>i.id));rotationImages=result.images;const added=result.images.filter(i=>!previous.has(i.id)).map(i=>i.id);editRotation(i,{[field]:[...new Set([...(rotationEntry(i)[field]||[]),...added])]})}status.textContent='圖片已上傳；確認預覽及 AI 勾選後，仍須按「送出截圖與本站紀錄」。'}catch(e){status.textContent=e.message}finally{busy=false;file.value='';await paint()}}
 file.onchange=()=>upload([...file.files]);zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();upload([...e.dataTransfer.files])};const paste=e=>{if(rotationOpened!==i)return;const files=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();upload(files)}};zone.addEventListener('paste',paste);const lessonPaste=e=>{if(!zone.contains(e.target))paste(e)};body.addEventListener('paste',lessonPaste);$('#lesson').addEventListener('close',()=>{urls.forEach(URL.revokeObjectURL);body.removeEventListener('paste',lessonPaste)},{once:true});await paint();
}
$('#lesson').addEventListener('close',()=>{rotationOpened=-1;saveRotation()});
$('#edit').hidden=true;$('.save-note').textContent='個人作答線上保存';$('.tab[data-filter="all"] span').textContent='6';$('.intro p').textContent='六組不同起點，室內六站輪轉；先觀察、再實測與查證。';
$('#clear').onclick=()=>toast('輪站資料已在線上保存。如需重設測試資料，請由教師管理操作。');
setInterval(()=>{if(!document.hidden)paintRotationPanel()},1000);setInterval(()=>{if(!document.hidden)refreshClassroom()},3000);if(classroomSession)window.loadRotationStudent();else refreshClassroom();render();


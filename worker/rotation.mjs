async function rotationClock(env){const row=await env.DB.prepare('SELECT state_json, revision FROM rotation_clock WHERE id = 1').first();return Rotation.clock({...JSON.parse(row.state_json),revision:row.revision})}
async function rotationSummary(env){const rows=(await env.DB.prepare('SELECT student_id, island, completed_at FROM worksheet_completions ORDER BY completed_at, student_id').all()).results||[];const islands=Array.from({length:6},()=>[]);const drafts=(await env.DB.prepare('SELECT student_id, lab_json FROM rotation_drafts').all()).results||[],images=(await env.DB.prepare('SELECT id, student_id FROM screenshots').all()).results||[];for(const row of rows){const saved=drafts.find(d=>d.student_id===row.student_id),lab=saved?JSON.parse(saved.lab_json):{};if(!Worksheet.entryPassed(lab,images.filter(img=>img.student_id===row.student_id))||(row.island===0&&lab.stations?.[0]?.activity!=='wsq-v1'))continue;const s=ROSTER.find(s=>s.id===row.student_id);if(s&&islands[row.island])islands[row.island].push({id:s.id,seat:s.seat,name:s.name,group:s.group})}return {islands,clock:await rotationClock(env),serverNow:Date.now(),resetVersion:await resetVersion(env)}}
async function rotationDraft(env,id){const row=await env.DB.prepare('SELECT lab_json, revision FROM rotation_drafts WHERE student_id = ?').bind(id).first();return {lab:row?Worksheet.upgrade(JSON.parse(row.lab_json)):{version:Rotation.version,stations:{}},revision:row?.revision||0}}
async function rotationRoute(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api/rotation/islands'&&request.method==='GET')return json(await rotationSummary(env));
 const teacher=path.startsWith('/api/teacher/rotation')?await teacherSession(request,env):null;
 const student=teacher?null:await screenshotStudent(request,env);
 if(path.startsWith('/api/teacher/rotation')&&!teacher)return json({error:'請先登入教師管理。'},401);
 if(!teacher&&!student)return json({error:'登入已到期，請重新選擇自己的姓名。',resetVersion:await resetVersion(env)},401);
 if(path==='/api/rotation/state'&&request.method==='GET')return json({...await rotationSummary(env),...await rotationDraft(env,student.student_id),images:await ownScreenshots(env,student.student_id)});
 if(path==='/api/teacher/rotation'&&request.method==='GET'){
  const rows=(await env.DB.prepare('SELECT student_id, lab_json, revision, updated_at FROM rotation_drafts ORDER BY student_id').all()).results||[];
  const allImages=(await env.DB.prepare('SELECT id, student_id, mime_type, size FROM screenshots').all()).results||[];
  const currentClock=await rotationClock(env);const records=ROSTER.map(s=>{const row=rows.find(r=>r.student_id===s.id),lab=row?Worksheet.upgrade(JSON.parse(row.lab_json)):{stations:{}};const images=allImages.filter(img=>img.student_id===s.id);return {student:s,lab,revision:row?.revision||0,updatedAt:row?.updated_at||null,entryPassed:Worksheet.entryPassed(lab,images),...Rotation.progress(lab,images,currentClock.reference)}});
  return json({...await rotationSummary(env),records});
 }
 if(request.method!=='POST')return json({error:'找不到輪站功能。'},404);
 if(!allowedOrigin(request))return json({error:'請從教學島網站操作。'},403);
 if(Number(request.headers.get('Content-Length')||0)>250000)return json({error:'學習紀錄過長，請精簡後再儲存。'},413);
 const raw=await request.text();if(raw.length>250000)return json({error:'學習紀錄過長。'},413);let body;try{body=JSON.parse(raw)}catch{return json({error:'資料格式錯誤。'},400)}
 if(teacher&&path==='/api/teacher/rotation'){
  const current=await rotationClock(env);if(body.revision!==current.revision)return json({error:'輪站狀態已更新，請重新讀取看板。'},409);
  let next;try{next=Rotation.control(current,body.action,Date.now(),body)}catch(e){return json({error:e.message},400)}
  const changed=await env.DB.prepare('UPDATE rotation_clock SET state_json = ?, revision = revision + 1 WHERE id = 1 AND revision = ? AND EXISTS (SELECT 1 FROM teacher_sessions WHERE token_hash = ? AND expires_at > ?)').bind(JSON.stringify(next),current.revision,teacher.token_hash,Date.now()).run();
  if(Number(changed.meta?.changes??changed.changes)!==1)return json({error:'狀態已變更或教師登入到期，請重新讀取。'},409);if(body.action==='reference')await env.DB.prepare('DELETE FROM worksheet_completions WHERE island = 3').run();return json(await rotationSummary(env));
 }
 if(!student||!['/api/rotation/draft','/api/rotation/submit','/api/rotation/entry'].includes(path))return json({error:'找不到輪站功能。'},404);
 let lab=body.lab;
 if(!lab||lab.version!==Rotation.version||typeof lab.stations!=='object'||!lab.stations||Array.isArray(lab.stations)||Object.keys(lab.stations).some(k=>!['0','1','2','3','4','5'].includes(k)))return json({error:'學習紀錄格式不正確。'},400);
 lab=Worksheet.upgrade(lab);
 if(!Number.isInteger(body.revision)||body.revision<0)return json({error:'缺少草稿版本，請先重新讀取。'},400);
 for(const entry of Object.values(lab.stations))if(!entry||typeof entry!=='object'||Array.isArray(entry)||['answer','observation','note'].some(k=>entry[k]!==undefined&&(typeof entry[k]!=='string'||entry[k].length>6000)))return json({error:'作答格式不正確或文字過長。'},400);
 const images=await ownScreenshots(env,student.student_id),s=ROSTER.find(s=>s.id===student.student_id),c=await rotationClock(env),old=await rotationDraft(env,s.id),isSubmit=path.endsWith('/submit');
 if(body.revision!==old.revision)return json({error:'另一台平板已更新此學生資料。此平板草稿仍保留，請重新讀取或確認後保留此平板版本。',revision:old.revision},409);
 // A client cannot forge submission stamps. Only this endpoint issues a new stamp.
 for(let i=0;i<6;i++){const entry=lab.stations[i];if(!entry)continue;delete entry.submission;const previous=old.lab.stations?.[i];if(previous?.submission&&Rotation.fingerprint(previous)===Rotation.fingerprint(entry))entry.submission=previous.submission}
 // Entry receipts, like island submissions, are issued only by this server.
 if(lab.entryGate){delete lab.entryGate.submission;const previous=old.lab.entryGate;if(previous?.submission&&Rotation.fingerprint(previous)===Rotation.fingerprint(lab.entryGate))lab.entryGate.submission=previous.submission}
 let report=null;const isEntry=path.endsWith('/entry');if(isEntry){lab.entryGate||={};report=Worksheet.entryReview(lab.entryGate,images);if(report.passed)lab.entryGate.submission={version:'entry-designer-v1',fingerprint:Rotation.fingerprint(lab.entryGate),submittedAt:new Date().toISOString()}}
 if(isSubmit&&!Worksheet.entryPassed(lab,images))return json({error:'請先完成專屬e度設計師互動，送出最後答對截圖後再進入六島。'},403);
 if(isSubmit){const i=body.island;if(!Number.isInteger(i)||i<0||i>5)return json({error:'站別不正確。'},400);if(!Rotation.editable(s.group,i,c))return json({error:'現在不是本組的本站作答時間。草稿已保留，請在本站回合或教師補交模式送出。'},409);lab.stations[i]||={};report=Rotation.review(i,lab.stations[i],images,lab,c.reference);lab.stations[i].submission={version:Rotation.version,fingerprint:Rotation.fingerprint(lab.stations[i]),submittedAt:new Date().toISOString()}}
 const now=Date.now();await env.DB.prepare('INSERT INTO rotation_drafts (student_id, lab_json, revision, updated_at) SELECT ?, ?, 0, ? WHERE EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?) ON CONFLICT(student_id) DO NOTHING').bind(s.id,JSON.stringify({version:Rotation.version,stations:{}}),now,student.tokenHash,now).run();
 const updated=await env.DB.prepare('UPDATE rotation_drafts SET lab_json = ?, revision = revision + 1, updated_at = ? WHERE student_id = ? AND revision = ? AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?)').bind(JSON.stringify(lab),now,s.id,body.revision,student.tokenHash,now).run();
 if(Number(updated.meta?.changes??updated.changes)!==1)return json({error:'資料版本或登入已變更，請重新讀取；本機草稿仍保留。'},409);
 const state=Rotation.progress(lab,images,c.reference),statements=[env.DB.prepare('DELETE FROM worksheet_completions WHERE student_id = ? AND EXISTS (SELECT 1 FROM rotation_drafts WHERE student_id = ? AND revision = ?)').bind(s.id,s.id,body.revision+1)];
 for(let i=0;i<6;i++)if(state.counts[i]===Worksheet.tasks[i].length)statements.push(env.DB.prepare('INSERT INTO worksheet_completions (student_id, island, completed_at) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?) AND EXISTS (SELECT 1 FROM rotation_drafts WHERE student_id = ? AND revision = ?) ON CONFLICT(student_id, island) DO NOTHING').bind(s.id,i,now,student.tokenHash,now,s.id,body.revision+1));
 await env.DB.batch(statements);
 return json({revision:body.revision+1,lab,report,counts:state.counts,...await rotationSummary(env)});
}

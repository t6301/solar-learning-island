import fs from 'node:fs';import path from 'node:path';import readline from 'node:readline';import assert from 'node:assert/strict';
import '../dist/server/index.js';import {simulationEntry} from './simulation-fixtures.mjs';
// Authorized integration test against the real site. Config/password arrive through stdin only.
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const input=readline.createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity}),lines=input[Symbol.asyncIterator]();
console.log('Ready for simulation config on stdin.');
const cfg=JSON.parse((await lines.next()).value),origin=new URL(cfg.origin).origin;
assert.ok(['http://127.0.0.1:8766','https://learning-islands-master-1124.nearbycress1.chatgpt.site'].includes(origin));
assert.equal(cfg.authorizedSixGroups,true);const out=path.resolve(cfg.outputDir);assert.ok(!out.startsWith(process.cwd()+path.sep));fs.mkdirSync(out,{recursive:true});
const R=globalThis.Rotation,W=globalThis.Worksheet,png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM6sAAAAASUVORK5CYII=','base64');
const report={startedAt:new Date().toISOString(),origin,mode:'SYNTHETIC FUNCTIONAL TEST ONLY; no physical measurements or actual ADL completion',students:[],rounds:[],cleanup:null};
function write(name,obj){fs.writeFileSync(path.join(out,name),JSON.stringify(obj,null,2),'utf8')}
async function call(url,body,token=''){const r=await fetch(origin+url,{method:body?'POST':'GET',headers:{Origin:origin,Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok){const e=new Error(url+' HTTP '+r.status+': '+data.error);e.status=r.status;throw e}return data}
let teacher=(await call('/api/teacher/login',{password:cfg.teacherPassword})).token;
async function control(action,extra={}){const b=await call('/api/teacher/rotation',null,teacher);return call('/api/teacher/rotation',{action,revision:b.clock.revision,...extra},teacher)}
async function backup(prefix){const b=await call('/api/teacher/rotation',null,teacher),s=await call('/api/teacher/screenshots',null,teacher);write(prefix+'-records.json',b);write(prefix+'-images.json',s);const folder=path.join(out,prefix+'-images');fs.mkdirSync(folder,{recursive:true});for(const img of s.images){const r=await fetch(origin+'/api/screenshots/'+img.id,{headers:{Authorization:'Bearer '+teacher}});assert.equal(r.status,200);fs.writeFileSync(path.join(folder,img.id+'.'+(img.type==='image/png'?'png':img.type==='image/jpeg'?'jpg':'webp')),Buffer.from(await r.arrayBuffer()))}return {recordCount:b.records.filter(r=>r.updatedAt).length,imageCount:s.images.length}}
async function upload(student){const r=await fetch(origin+'/api/screenshots',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+student.token,'Content-Type':'image/png'},body:png});assert.equal(r.status,201);const d=await r.json();const id=d.images.at(-1).id;const read=await fetch(origin+'/api/screenshots/'+id,{headers:{Authorization:'Bearer '+student.token}});assert.equal(read.status,200);assert.deepEqual(Buffer.from(await read.arrayBuffer()),png);return id}
async function postStudent(s,endpoint,extra={}){const d=await call('/api/rotation/'+endpoint,{lab:s.lab,revision:s.revision,...extra},s.token);s.lab=d.lab;s.revision=d.revision;return d}
async function run(){
 report.before=await backup('before');await control('restart');await control('reference',{reference:{durationHours:3.5,outputWh:14,conditions:'TEST ONLY：固定四瓦模擬比較資料，非真實教師完整放電'}});
 const selected=['5','4','14','1','10','2'],students=[];
 for(const id of selected){const login=await call('/api/login',{studentId:id}),remote=await call('/api/rotation/state',null,login.token),s={...login.student,token:login.token,revision:remote.revision,lab:{version:R.version,stations:{}}};s.lab.entryGate={completed:true,correctShown:true,privacy:true,imageIds:[await upload(s)]};const receipt=await postStudent(s,'entry');assert.equal(receipt.report.passed,true);students.push(s);report.students.push({id:s.id,seat:s.seat,name:s.name,group:s.group,route:R.route(s.group).map(i=>R.names[i])})}
 assert.equal(new Set(students.map(s=>s.group)).size,6);
 // Exercise the exact ready-state bug reported for group 1 before starting.
 const first=students.find(s=>s.group===1);first.lab.stations[0]=simulationEntry(W,0,1);let ready=await postStudent(first,'draft');assert.equal(ready.clock.status,'ready');assert.equal(ready.counts[0],0);const reloaded=await call('/api/rotation/state',null,first.token);assert.equal(reloaded.lab.stations[0].watchNotes,first.lab.stations[0].watchNotes);report.readyDraftPassed=true;
 await control('start');
 for(let round=0;round<6;round++){
  const result={round:round+1,visits:[]};
  for(const s of students){const i=R.route(s.group)[round];s.lab.stations[i]=simulationEntry(W,i,s.group);const e=s.lab.stations[i];if(i===2)e.evidenceIds=[await upload(s)];if(i===4)e.imageIds=[await upload(s)];if(i===3)e.measurementAnchor=R.fingerprint(s.lab.stations[2]);
   if(i===3&&!s.lab.stations[2]){e.analysisMode='practice';e.practiceId='energy-practice-a-v1';await postStudent(s,'draft');result.visits.push({group:s.group,island:i+1,status:'practice_saved_pending_measurement'});continue}
   const d=await postStudent(s,'submit',{island:i});assert.equal(d.report.passed,true,JSON.stringify(d.report));assert.equal(d.counts[i],W.tasks[i].length);result.visits.push({group:s.group,island:i+1,status:'passed',tasks:d.counts[i]});
  }
  report.rounds.push(result);write('simulation-report.json',report);console.log('Round '+(round+1)+': all six group visits checked.');
  if(round<5){await control('next');await control('next')}
 }
 await control('supplement');
 for(const s of students){s.lab.stations[3]=simulationEntry(W,3,s.group);s.lab.stations[3].measurementAnchor=R.fingerprint(s.lab.stations[2]);const d=await postStudent(s,'submit',{island:3});assert.equal(d.report.passed,true);assert.deepEqual(d.counts,[3,3,3,3,1,3]);const fresh=await call('/api/rotation/state',null,s.token);assert.equal(fresh.lab.stations[2].rows.length,11)}
 const b=await call('/api/teacher/rotation',null,teacher);for(const s of students)assert.deepEqual(b.records.find(r=>r.student.id===s.id).counts,[3,3,3,3,1,3]);for(const island of b.islands)for(const s of students)assert.ok(island.some(r=>r.id===s.id));
 report.after=await backup('after-simulation');report.statusBeforeCleanup='6 groups x 6 islands = 36 completed islands, 96 completed tasks; waiting for cleanup';report.completedAt=new Date().toISOString();write('simulation-report.json',report);console.log(JSON.stringify({tested:report.students,completedIslands:36,completedTasks:96,before:report.before,after:report.after}));
 console.log('Simulation complete. Awaiting cleanup command on stdin.');
 const next=cfg.cleanupImmediately?{action:'clear-all-authorized'}:JSON.parse((await lines.next()).value);assert.equal(next.action,'clear-all-authorized');
 const status=await call('/api/teacher/status',null,teacher);const reset=await call('/api/teacher/reset',{confirmation:'清除所有學習資料',resetNonce:status.resetNonce,resetVersion:status.resetVersion},teacher);assert.equal(reset.ok,true);
 for(const s of students){let invalid=false;try{await call('/api/rotation/state',null,s.token)}catch(e){invalid=e.status===401}assert.equal(invalid,true)}
 teacher=(await call('/api/teacher/login',{password:cfg.teacherPassword})).token;const clean=await call('/api/teacher/status',null,teacher),clock=await call('/api/rotation/islands'),images=await call('/api/teacher/screenshots',null,teacher),board=await call('/api/teacher/rotation',null,teacher),roster=await call('/api/roster');
 assert.deepEqual(clean.currentCounts,[0,0,0,0,0,0]);assert.deepEqual(clean.currentRecords,{drafts:0,screenshots:0,completedIslands:0,entryReceipts:0,aiTasks:0});assert.equal(images.images.length,0);assert.equal(board.records.filter(r=>r.updatedAt).length,0);assert.equal(clock.clock.status,'ready');assert.equal(clock.clock.reference,undefined);assert.equal(roster.students.length,22);
 report.cleanup={passed:true,resetVersion:reset.resetVersion,status:clean.currentRecords,counts:clean.currentCounts,studentsPreserved:22,clock:'ready',oldStudentSessionsRejected:true,completedAt:new Date().toISOString()};write('simulation-report.json',report);write('cleanup-verification.json',report.cleanup);console.log('Cleanup verified: all records/images/completions cleared; 22 students retained; clock ready.');await call('/api/teacher/logout',{},teacher);input.close();process.exit(0);
}
try{await run()}catch(e){report.failure={message:e.message,at:new Date().toISOString()};write('simulation-report.json',report);console.error(e.message);console.log('Failure recorded. Test data may remain; cleanup required.');input.close();process.exitCode=1;}

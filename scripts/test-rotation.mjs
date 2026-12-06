import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
import worker from '../dist/server/index.js';
import {localDatabase} from './local-db.mjs';import {localBucket} from './local-bucket.mjs';
const R=globalThis.Rotation,env={DB:localDatabase(),BUCKET:localBucket(),TEACHER_PASSWORD:'rotation-test-only'},origin='https://classroom.test';
// Exercise the actual browser read function for a fresh, signed-out tab, not only student fixtures.
const ui=fs.readFileSync('public/rotation-ui.js','utf8'),readSource=ui.split('\n').find(line=>line.startsWith('readLab=function'));
const anonymous={rotationContext:null,rotationStudent:()=>undefined,Rotation:R};vm.createContext(anonymous);vm.runInContext(readSource,anonymous);assert.equal(anonymous.readLab().version,R.version);assert.equal(Object.keys(anonymous.readLab().stations).length,0);
async function call(path,body,token=''){const r=await worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{Origin:origin,Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);return {status:r.status,data:await r.json()}}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM6sAAAAASUVORK5CYII=','base64');
function fixture(i){return [
 {watched:true,observation:'陽光被遮住時風扇會慢下來',answer:'陽光轉換成電能驅動風扇運轉',ai:[2]},
 {wh:'18.5',answer:'換算電能前應先確認容量對應電壓',ai:[0]},
 {safe:true,rows:Array.from({length:4},(_,m)=>({v:'5',a:'0.8',w:'4',wh:String(m*.2/3)})),observation:'護網完整線材正常沒有異味',answer:'三分鐘耗能由末次讀值減去起點',ai:[0]},
 {correctPower:'4',answer:'功率由電壓乘電流計算得到四瓦',ai:[3]},
 {imageIds:[],ai:[1]},
 {safety:'stop',energy:'light-electric-motion',answer:'出現異味應立即停止供電通知教師',ai:[0]}
 ][i]}
let c=R.control(R.initialClock(),'start',1000);assert.equal(R.clock(c,301000).phase,'move');assert.equal(R.clock(c,361000).round,1);assert.equal(R.clock(c,2161000).status,'finished');c=R.control(c,'pause',2000);assert.equal(R.clock(c,500000).remainingMs,299000);c=R.control(c,'extend',500000);assert.equal(c.remainingMs,359000);c=R.control(c,'resume',600000);assert.equal(c.deadline,959000);
for(let g=1;g<=6;g++)assert.equal(new Set(R.route(g)).size,6);for(let r=0;r<6;r++)assert.equal(new Set(Array.from({length:6},(_,g)=>R.route(g+1)[r])).size,6);
for(const n of [10,11,24,25])assert.equal(!R.lengthIssue('字'.repeat(n)),n>10&&n<25);
const notWatched=fixture(0);notWatched.watched=false;assert.equal(R.review(0,notWatched).passed,false);const badPower=fixture(2);badPower.rows[2].w='40';assert.match(R.review(2,badPower).issues.join(''),/V×A/);assert.equal(R.review(2,{...fixture(2),rows:'abcd'}).passed,false);
assert.equal(R.review(0,fixture(0)).bonus,5);assert.equal(R.review(1,fixture(1)).bonus,0);
assert.equal((await call('/api/rotation/state')).status,401);assert.equal((await call('/api/teacher/rotation')).status,401);
const teacher=(await call('/api/teacher/login',{password:env.TEACHER_PASSWORD})).data.token;
let board=(await call('/api/teacher/rotation',null,teacher)).data;assert.equal(board.records.length,22);assert.equal(board.islands.length,6);
assert.equal((await call('/api/teacher/rotation',{action:'start',revision:100},teacher)).status,409);
let control=await call('/api/teacher/rotation',{action:'start',revision:board.clock.revision},teacher);assert.equal(control.status,200);
const students=[];for(const id of ['5','4','14','1','10','2']){const s=(await call('/api/login',{studentId:id})).data;const remote=(await call('/api/rotation/state',null,s.token)).data;students.push({id,group:s.student.group,token:s.token,revision:remote.revision,lab:remote.lab});assert.equal(R.assigned(s.student.group,control.data.clock),s.student.group-1)}
for(let round=0;round<6;round++){
 for(const s of students){const i=R.route(s.group)[round],entry=fixture(i);if(i===4){const response=await worker.fetch(new Request(origin+'/api/screenshots',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+s.token,'Content-Type':'image/png'},body:png}),env);assert.equal(response.status,201);entry.imageIds=(await response.json()).images.map(img=>img.id)}s.lab.stations[i]=entry;const r=await call('/api/rotation/submit',{lab:s.lab,island:i,revision:s.revision},s.token);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.report.passed,true,JSON.stringify(r.data.report));s.revision=r.data.revision;s.lab=r.data.lab;assert.equal(r.data.counts[i],1)}
 if(round<5){for(let phase=0;phase<2;phase++){board=(await call('/api/teacher/rotation',null,teacher)).data;control=await call('/api/teacher/rotation',{action:'next',revision:board.clock.revision},teacher);assert.equal(control.status,200)}}
}
board=(await call('/api/teacher/rotation',null,teacher)).data;assert.ok(students.every(s=>board.records.find(row=>row.student.id===s.id).counts.every(n=>n===1)));
const s=students[0],remote=(await call('/api/rotation/state',null,s.token)).data;assert.equal(remote.revision,s.revision);assert.equal(remote.lab.stations[0].answer,s.lab.stations[0].answer,'A fresh device can recover its own draft');
const other=(await call('/api/rotation/state',null,students[1].token)).data;assert.notDeepEqual(other.lab.stations[4].imageIds,s.lab.stations[4].imageIds,'Screenshot IDs are isolated by student');
let blocked=await call('/api/rotation/submit',{lab:s.lab,island:R.route(s.group)[0],revision:s.revision},s.token);assert.equal(blocked.status,409,'Cannot submit a station outside assigned work round');
const changed=structuredClone(s.lab);changed.stations[0].answer='字'.repeat(25);let saved=await call('/api/rotation/draft',{lab:changed,revision:s.revision},s.token);assert.equal(saved.status,200);s.revision=saved.data.revision;s.lab=saved.data.lab;assert.equal(saved.data.counts[0],0,'Editing removes previous completion');
assert.equal((await call('/api/rotation/draft',{lab:s.lab,revision:s.revision-1},s.token)).status,409,'Stale devices cannot overwrite newer answers');
const forged=structuredClone(s.lab);forged.stations[0]={...fixture(0),submission:{version:R.version,fingerprint:R.fingerprint(fixture(0))}};saved=await call('/api/rotation/draft',{lab:forged,revision:s.revision},s.token);assert.equal(saved.data.counts[0],0,'Server refuses client-forged completion stamps');
assert.equal((await call('/api/teacher/rotation',null,s.token)).status,401,'Students cannot read other students through teacher board');
board=(await call('/api/teacher/rotation',null,teacher)).data;assert.equal((await call('/api/teacher/rotation',{action:'supplement',revision:board.clock.revision},teacher)).status,200);
const imageId=other.lab.stations[4].imageIds[0];const forbidden={version:R.version,stations:{4:{ai:[2],imageIds:[imageId]}}};const fresh=(await call('/api/login',{studentId:'7'})).data;const rejected=await call('/api/rotation/submit',{lab:forbidden,island:4,revision:0},fresh.token);assert.equal(rejected.data.report.passed,false,'Screenshots must belong to the submitting student');
const status=(await call('/api/teacher/status',null,teacher)).data;assert.equal((await call('/api/teacher/reset',{confirmation:'清除所有學習資料',resetNonce:status.resetNonce,resetVersion:status.resetVersion},teacher)).status,200);assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM rotation_drafts').first()).n,0);assert.equal((await call('/api/rotation/state',null,s.token)).status,401);assert.equal((await call('/api/rotation/islands')).data.clock.status,'ready');
console.log('Passed: six distinct group starts, 36-minute clock, pause/extend, all six cyclic routes, independent stations, server-only completion, cross-device drafts, revision conflicts, screenshot ownership, teacher access and reset.');

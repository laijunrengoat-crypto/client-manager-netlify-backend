const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const d=require('../cloudfunctions/novaApi/domain');const harness=require('./api-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../cloudfunctions/novaApi/index.js'),'utf8');
test('后台授权、幂等写入、分笔收款与作废串联',async()=>{
 const h=harness(source,d);let seq=0;
 const save=(entity,value,old,requestId)=>h.api({action:'save',entity,value,id:old&&old._id,version:old&&old.version,requestId:requestId||'request_'+(++seq)});
 const client=await save('clients',{name:'测试客户',status:'trial'});assert.equal(client.ok,true);
 const due=await save('finance',{kind:'receivable',title:'尾款',clientId:client.data._id,amountCents:10000,currency:'CNY',date:'2026-10-01'});assert.equal(due.ok,true);
 const value={kind:'income',title:'分笔到账',clientId:client.data._id,amountCents:4000,currency:'CNY',date:'2026-10-02',dueId:due.data._id};
 const paid=await save('finance',value,null,'fixed_request');assert.equal(paid.ok,true);
 const retry=await save('finance',value,null,'fixed_request');assert.equal(retry.data._id,paid.data._id);
 const tooMuch=await save('finance',{...value,amountCents:7000});assert.equal(tooMuch.ok,false);
 assert.equal((await h.api({action:'void',entity:'finance',id:due.data._id,version:due.data.version,requestId:'void_due_1'})).ok,false);
 assert.equal((await h.api({action:'void',entity:'finance',id:paid.data._id,version:paid.data.version,requestId:'void_paid_1'})).ok,true);
 assert.equal(h.records()[due.data._id].paidCents,0);
 assert.equal((await save('finance',{...value,amountCents:10000})).ok,true);
 h.setActor('unknown');assert.equal((await h.api({action:'snapshot'})).ok,false);
});
test('合作人数据隔离与任务字段权限',async()=>{
 const h=harness(source,d);let seq=0;const save=(entity,value,old)=>h.api({action:'save',entity,value,id:old&&old._id,version:old&&old.version,requestId:'staff_request_'+(++seq)});
 const person=(await save('people',{name:'测试剪辑',role:'剪辑',openid:'worker'})).data;
 const task=(await save('tasks',{title:'剪辑任务',personId:person._id,type:'edit',status:'todo'})).data;
 const other=(await save('tasks',{title:'他人任务',type:'edit',status:'todo'})).data;
 h.setActor('worker');const snapshot=await h.api({action:'snapshot'});assert.equal(snapshot.ok,true);
 assert.deepEqual(snapshot.data.records.tasks.map(x=>x._id),[task._id]);assert.deepEqual(snapshot.data.records.finance,[]);
 assert.equal((await save('tasks',{...task,status:'doing'},task)).ok,true);
 assert.equal((await save('tasks',{...other,status:'doing'},other)).ok,false);
 assert.equal((await save('finance',{kind:'income',title:'伪造到账',amountCents:100,currency:'CNY',date:'2026-10-01'})).ok,false);
});

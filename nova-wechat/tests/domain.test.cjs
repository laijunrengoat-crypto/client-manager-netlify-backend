const test=require('node:test');const assert=require('node:assert/strict');const d=require('../miniprogram/utils/domain');
test('金额精确到分，拒绝空、负数、零流水和多于两位小数',()=>{
 assert.equal(d.cents('12.34'),1234);assert.equal(d.cents('12.3'),1230);
 for(const s of ['','-1','0','1.001','1e3'])assert.throws(()=>d.cents(s));
});
test('未知合同额保持空，免费试拍可记零',()=>{
 const project={name:'试拍',clientId:'c1',status:'draft',currency:'CNY'};
 assert.equal(d.normalize('projects',project).contractCents,null);
 assert.equal(d.normalize('projects',{...project,contractCents:0}).contractCents,0);
});
test('无效日期与危险链接被拒绝，身份字段不被接受',()=>{
 assert.throws(()=>d.date('2026-99-99'));assert.throws(()=>d.date('2025-02-29'));
 assert.throws(()=>d.normalize('tasks',{title:'t',type:'edit',status:'todo',link:'javascript:alert(1)'}));
 assert.equal(d.normalize('clients',{name:'客户',status:'lead',role:'owner'}).role,undefined);
});
function sample(){
 const s=d.empty();s.clients=[{_id:'c1',name:'测试客户'},{_id:'c2',name:'测试客户2'}];s.projects=[{_id:'p1',clientId:'c1'}];
 s.tasks=[{_id:'t1',personId:'w1',clientId:'c1',status:'todo',dueDate:'2026-10-01'},{_id:'t2',personId:'w2',status:'done'}];
 s.finance=[{_id:'due',kind:'receivable',amountCents:10000,currency:'CNY',clientId:'c1',projectId:'p1',personId:'',date:'2026-10-02'},{_id:'receipt',kind:'income',amountCents:4000,currency:'CNY',clientId:'c1',projectId:'p1',personId:'',dueId:'due',date:'2026-10-03'},{_id:'expense',kind:'expense',amountCents:1000,currency:'CNY',date:'2026-10-03'},{_id:'myr',kind:'income',amountCents:9900,currency:'MYR',date:'2026-10-03'},{_id:'void',kind:'income',amountCents:99999,currency:'CNY',date:'2026-10-03',voided:true}];return s;
}
test('实际收支、待收、币种与作废记录分开汇总',()=>{
 const s=sample(),r=d.summary(s,'2026-10-20','CNY');
 assert.deepEqual([r.income,r.expense,r.netCash,r.receivable,r.overdueTasks],[4000,1000,3000,6000,1]);
 assert.equal(d.summary(s,'2026-10-01','CNY').receivable,0);
 assert.equal(d.summary(s,'2026-10-20','MYR').income,9900);
});
test('部分结清支持，超额、跨币种、跨客户分配被拒绝',()=>{
 const s=sample(),p={kind:'income',clientId:'c1',projectId:'p1',personId:'',amountCents:6000,currency:'CNY',dueId:'due'};
 d.validateRefs('finance',p,s);
 for(const change of [{amountCents:6001},{currency:'MYR'},{clientId:'c2'},{kind:'expense'}])assert.throws(()=>d.validateRefs('finance',{...p,...change},s));
});
test('合作人只能看自己的任务并更新允许字段',()=>{
 const s=sample();assert.deepEqual(d.scope(s,'worker','w1').tasks.map(x=>x._id),['t1']);assert.deepEqual(d.scope(s,'worker','w1').finance,[]);
 const old={title:'t',status:'todo',link:'',notes:'',personId:'w1'};
 d.authorize('worker','tasks',old,{...old,status:'doing'},'w1');
 assert.throws(()=>d.authorize('worker','tasks',old,{...old,personId:'w2'},'w1'));
 assert.throws(()=>d.authorize('worker','tasks',old,old,'w2'));
 assert.throws(()=>d.authorize('guest','clients',null,{},''));
});

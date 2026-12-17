'use strict';
const ENTITIES=['clients','projects','people','tasks','finance','publishing'];
const enums={
 clientStatus:['lead','trial','active','paused','closed'],
 taskStatus:['todo','doing','review','revision','done'],
 taskType:['shoot','edit','review','publish','other'],
 financeKind:['income','expense','receivable','payable'],
 currency:['CNY','MYR'],
 projectStatus:['draft','confirmed','complete','closed'],
 publishStatus:['draft','approved','manual_published']
};
function fail(message){throw new Error(message);}
function text(v,max,required){if(v===undefined||v===null)v='';if(typeof v!=='string')fail('字段格式错误');v=v.trim();if(v.length>(max||500))fail('内容过长');if(required&&!v)fail('请补全必填项');return v;}
function choice(v,options){if(!options.includes(v))fail('请选择有效选项');return v;}
function date(v,required){v=text(v,10,required);if(!v)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||(!Number.isFinite(new Date(v+'T00:00:00Z').getTime())||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v))fail('日期无效');return v;}
function money(v,optional){if(optional&&(v===''||v===null||v===undefined))return null;if(optional&&v===0)return 0;if(!Number.isSafeInteger(v)||v<=0||v>100000000000)fail('金额必须是有效正数，最多两位小数');return v;}
function cents(v){const s=String(v).trim();if(!/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(s))fail('请输入正数金额，最多两位小数');const p=s.split('.');return money(Number(p[0])*100+Number((p[1]||'').padEnd(2,'0')));}
function amount(v){return Number.isSafeInteger(v)?(v/100).toFixed(2):'待核对';}
function id(v,required){v=text(v,120,required);if(v&&!/^[a-zA-Z0-9_-]+$/.test(v))fail('记录标识无效');return v;}
function link(v){v=text(v,1000);if(v&&!/^https:\/\/[^\s]+$/.test(v))fail('作品链接请使用 https 地址');return v;}
function normalize(entity,p){
 if(!ENTITIES.includes(entity)||!p||typeof p!=='object'||Array.isArray(p))fail('记录类型无效');
 let v={};
 if(entity==='clients')v={name:text(p.name,80,true),status:choice(p.status,enums.clientStatus),market:text(p.market,40),contact:text(p.contact,120),followUp:date(p.followUp),notes:text(p.notes,2000)};
 if(entity==='projects')v={name:text(p.name,80,true),clientId:id(p.clientId,true),status:choice(p.status,enums.projectStatus),contractCents:money(p.contractCents,true),currency:choice(p.currency,enums.currency),startDate:date(p.startDate),endDate:date(p.endDate),notes:text(p.notes,2000)};
 if(entity==='people')v={name:text(p.name,60,true),role:text(p.role,40,true),openid:text(p.openid,128),contact:text(p.contact,120),notes:text(p.notes,1000)};
 if(entity==='tasks')v={title:text(p.title,100,true),clientId:id(p.clientId),projectId:id(p.projectId),personId:id(p.personId),type:choice(p.type,enums.taskType),status:choice(p.status,enums.taskStatus),dueDate:date(p.dueDate),link:link(p.link),notes:text(p.notes,2000)};
 if(entity==='finance')v={kind:choice(p.kind,enums.financeKind),title:text(p.title,100,true),clientId:id(p.clientId),projectId:id(p.projectId),personId:id(p.personId),amountCents:money(p.amountCents),currency:choice(p.currency,enums.currency),date:date(p.date,true),dueId:id(p.dueId),notes:text(p.notes,1000)};
 if(entity==='publishing')v={title:text(p.title,100,true),clientId:id(p.clientId,true),accountLabel:text(p.accountLabel,100,true),videoLink:link(p.videoLink),plannedDate:date(p.plannedDate),status:choice(p.status,enums.publishStatus),notes:text(p.notes,2000)};
 return v;
}
function validateRefs(entity,v,s,excludeId){
 for(const pair of [['clientId','clients'],['projectId','projects'],['personId','people']])if(v[pair[0]]&&!s[pair[1]].some(x=>x._id===v[pair[0]]&&!x.voided))fail('关联记录不存在，请刷新后重试');
 const project=s.projects.find(x=>x._id===v.projectId);
 if(project&&project.clientId!==v.clientId)fail('项目与客户不匹配');
 if(entity==='finance'&&v.dueId){
   if(!['income','expense'].includes(v.kind))fail('只有实际收支可以关联待收待付');
   const d=s.finance.find(x=>x._id===v.dueId&&!x.voided);
   if(!d||d.kind!==(v.kind==='income'?'receivable':'payable'))fail('收支方向与待收待付不匹配');
   if(d.currency!==v.currency||d.clientId!==v.clientId||d.projectId!==v.projectId||d.personId!==v.personId)fail('关联款项的客户、项目、人员和币种必须一致');
   const paid=s.finance.filter(x=>!x.voided&&x.dueId===v.dueId&&x._id!==excludeId).reduce((a,x)=>a+x.amountCents,0);
   if(paid+v.amountCents>d.amountCents)fail('本次金额超过未结清余额');
 }
}
function remaining(d,finance){return Math.max(0,d.amountCents-finance.filter(x=>!x.voided&&x.dueId===d._id).reduce((a,x)=>a+x.amountCents,0));}
function summary(s,today,currency){
 const month=today.slice(0,7);const valid=s.finance.filter(x=>!x.voided&&x.currency===currency);
 const sum=k=>valid.filter(x=>x.kind===k&&x.date.slice(0,7)===month).reduce((a,x)=>a+x.amountCents,0);
 const overdue=k=>valid.filter(x=>x.kind===k&&x.date<=today).reduce((a,x)=>a+remaining(x,valid),0);
 return {income:sum('income'),expense:sum('expense'),netCash:sum('income')-sum('expense'),receivable:overdue('receivable'),payable:overdue('payable'),openTasks:s.tasks.filter(x=>x.status!=='done').length,overdueTasks:s.tasks.filter(x=>x.status!=='done'&&x.dueDate&&x.dueDate<today).length};
}
function authorize(role,entity,old,v,personId){
 if(role==='owner')return;
 if(role!=='worker'||entity!=='tasks'||!old||old.personId!==personId)fail('没有操作权限');
 for(const k of Object.keys(v))if(!['status','link','notes'].includes(k)&&v[k]!==old[k])fail('只能更新自己任务的进度、作品链接和备注');
}
function empty(){return Object.fromEntries(ENTITIES.map(k=>[k,[]]));}
function scope(s,role,personId){
 if(role==='owner')return s;
 const out=empty();out.tasks=s.tasks.filter(x=>x.personId===personId);
 const ids=new Set(out.tasks.map(x=>x.clientId));out.clients=s.clients.filter(x=>ids.has(x._id)).map(x=>({_id:x._id,name:x.name,status:x.status}));
 out.people=s.people.filter(x=>x._id===personId).map(x=>({_id:x._id,name:x.name,role:x.role}));
 return out;
}
module.exports={ENTITIES,enums,normalize,cents,amount,validateRefs,remaining,summary,authorize,empty,scope,date,id};

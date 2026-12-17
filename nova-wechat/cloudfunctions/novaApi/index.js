'use strict';
const cloud=require('wx-server-sdk');
const crypto=require('node:crypto');
const d=require('./domain');
cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
const db=cloud.database();
const collection='nova_records';
async function getSnapshot(source){
 const out=d.empty();
 for(const entity of d.ENTITIES){
  let offset=0;
  for(;;){
   const r=await source.collection(collection).where({entity}).skip(offset).limit(100).get();
   out[entity].push(...r.data);
   if(r.data.length<100)break;
   offset+=100;if(offset>=5000)throw new Error('数据超过第一版单类5000条限制，请先扩充分页再汇总');
  }
 }
 return out;
}
function ownerIds(){return (process.env.NOVA_OWNER_OPENID||'').split(',').map(x=>x.trim()).filter(Boolean);}
async function identity(openid){
 if(ownerIds().includes(openid))return {role:'owner',personId:''};
 if(!ownerIds().length)return {role:'unconfigured',personId:''};
 const r=await db.collection(collection).where({entity:'people',openid}).limit(2).get();
 if(r.data.length===1)return {role:'worker',personId:r.data[0]._id};
 return {role:'guest',personId:''};
}
exports.main=async function(event){
 try{
  const openid=cloud.getWXContext().OPENID;
  if(!openid)throw new Error('请从微信小程序登录');
  const who=await identity(openid);
  if(event.action==='whoami')return {ok:true,data:{...who,openid,configured:ownerIds().length>0}};
  if(!['owner','worker'].includes(who.role))throw new Error('尚未开通访问权限，请由管理员配置账号');
  if(event.action==='snapshot'){
   if(who.role==='worker'){
    const tasks=(await db.collection(collection).where({entity:'tasks',personId:who.personId}).limit(100).get()).data;
    if(tasks.length===100)throw new Error('任务较多，请管理员扩充分页后继续，避免遗漏');
    const out=d.empty();out.tasks=tasks;
    for(const cid of new Set(tasks.map(x=>x.clientId).filter(Boolean))){
     const r=await db.collection(collection).doc(cid).get();
     if(r.data&&r.data.entity==='clients')out.clients.push({_id:r.data._id,name:r.data.name,status:r.data.status});
    }
    const p=await db.collection(collection).doc(who.personId).get();
    out.people=[{_id:p.data._id,name:p.data.name,role:p.data.role}];
    return {ok:true,data:{identity:who,records:out}};
   }
   return {ok:true,data:{identity:who,records:await getSnapshot(db)}};
  }
  if(!['save','void'].includes(event.action))throw new Error('暂不支持该操作，自动发布尚未接入');
  const entity=event.entity;d.id(entity,true);
  if(!d.ENTITIES.includes(entity))throw new Error('记录类型无效');
  const requestId=d.id(event.requestId,true);
  const recordId=event.id?d.id(event.id,true):entity+'_'+requestId;
  const result=await db.runTransaction(async tx=>{
   const ref=tx.collection(collection).doc(recordId);let old=null;
   try{old=(await ref.get()).data;}catch(e){if(!/not exist|not found|-1|不存在/i.test(String(e.message)))throw e;}
   if(old&&old.entity!==entity)throw new Error('记录类型不匹配');
   if(old&&old.lastRequestId===requestId)return old;
   if(event.id&&!old)throw new Error('记录不存在');
   if(!event.id&&old)throw new Error('请求标识重复，请刷新后重试');
   if(event.action==='void'){
    if(who.role!=='owner'||entity!=='finance'||!old||old.voided)throw new Error('不能作废此记录');
    if((old.paidCents||0)>0)throw new Error('请先处理关联的实际收支');
    if(old.dueId){
     const dueRef=tx.collection(collection).doc(old.dueId);
     const due=(await dueRef.get()).data;
     if(!due||due.entity!=='finance'||due.voided)throw new Error('关联款项无效');
     await dueRef.update({data:{paidCents:Math.max(0,(due.paidCents||0)-old.amountCents),settlementRevision:(due.settlementRevision||0)+1}});
    }
   }else{
    if(old&&entity==='finance')throw new Error('账务记录不可直接覆盖，请作废后重记');
    if(old&&old.voided)throw new Error('该记录已作废');
   }
   let v=event.action==='void'?old:d.normalize(entity,event.value);
   d.authorize(who.role,entity,old,v,who.personId);
   if(event.action==='save'){
    for(const [key,type] of [['clientId','clients'],['projectId','projects'],['personId','people'],['dueId','finance']]){
     if(!v[key])continue;
     const linked=(await tx.collection(collection).doc(v[key]).get()).data;
     if(!linked||linked.entity!==type||linked.voided)throw new Error('关联记录无效');
     if(key==='projectId'&&linked.clientId!==v.clientId)throw new Error('项目与客户不匹配');
     if(key==='dueId'){
      if(!['income','expense'].includes(v.kind)||linked.kind!==(v.kind==='income'?'receivable':'payable'))throw new Error('关联款项方向不匹配');
      for(const field of ['currency','clientId','projectId','personId'])if(linked[field]!==v[field])throw new Error('关联款项信息不一致');
      const paid=linked.paidCents||0;
      if(paid+v.amountCents>linked.amountCents)throw new Error('金额超过未结余额');
      await tx.collection(collection).doc(v.dueId).update({data:{paidCents:paid+v.amountCents,settlementRevision:(linked.settlementRevision||0)+1}});
     }
    }
   }
   if(old&&event.version!==old.version)throw new Error('记录已更新，请刷新后重新编辑');
   const now=new Date().toISOString();
   const next={...v,entity,version:(old?old.version:0)+1,createdAt:old?old.createdAt:now,updatedAt:now,lastRequestId:requestId,voided:event.action==='void',paidCents:old?(old.paidCents||0):0,updatedBy:openid};
   delete next._id;
   await ref.set({data:next});
   await tx.collection(collection).doc('audit_'+crypto.randomBytes(16).toString('hex')).set({data:{entity:'audit',recordId,action:event.action,actor:openid,at:now,version:next.version}});
   return {...next,_id:recordId};
  });
  return {ok:true,data:result};
 }catch(e){
  console.error('novaApi failure',e.errCode||e.code||'request-error');
  return {ok:false,error:/权限|开通|配置|请|记录|金额|关联|字段|选项|格式|日期|内容|超过|类型|任务|暂不|不能|账务/.test(e.message||'')?e.message:'操作未完成，请稍后重试；数据库需先按部署说明配置'};
 }
};

const api=require('../../utils/api');const d=require('../../utils/domain');const v=require('../../utils/view');
const select=(key,label,options,required)=>({key,label,type:'select',options,required});
const input=(key,label,required,type)=>({key,label,type:type||'text',required});
const choices=(values,labels)=>values.map((value,i)=>({value,label:labels[i]}));
const defs={
 clients:[input('name','客户名称',true),select('status','客户阶段',choices(d.enums.clientStatus,['线索','试拍','在合作','暂停','结束']),true),input('market','城市 / 市场'),input('contact','联系人与联系方式'),input('followUp','下次跟进日期',false,'date'),input('notes','沟通与下一步',false,'textarea')],
 projects:[input('name','项目名称',true),select('clientId','所属客户',[],true),select('status','项目状态',choices(d.enums.projectStatus,['待确认','已确认合作','服务完成','结束']),true),input('contractCents','合同金额（未知留空）',false,'money'),select('currency','币种',choices(d.enums.currency,['人民币 CNY','马币 MYR']),true),input('startDate','服务开始',false,'date'),input('endDate','服务结束',false,'date'),input('notes','约定交付范围',false,'textarea')],
 people:[input('name','姓名',true),input('role','工种 / 职责',true),input('contact','联系方式'),input('openid','微信身份标识（选填，用于云端任务授权）'),input('notes','备注',false,'textarea')],
 tasks:[input('title','任务名称',true),select('clientId','客户',[]),select('projectId','项目',[]),select('personId','负责人',[]),select('type','工序',choices(d.enums.taskType,['拍摄','剪辑','审片','发布','其他']),true),select('status','进度',choices(d.enums.taskStatus,['待开始','进行中','待审核','需修改','已完成']),true),input('dueDate','截止日期',false,'date'),input('link','作品链接（https）'),input('notes','任务要求与审片意见',false,'textarea')],
 finance:[select('kind','记录类型',choices(d.enums.financeKind,['实际到账','实际支出','待收款','待付款']),true),input('title','款项说明',true),select('clientId','客户',[]),select('projectId','项目',[]),select('personId','收付款相关人员',[]),input('amountCents','金额',true,'money'),select('currency','币种',choices(d.enums.currency,['人民币 CNY','马币 MYR']),true),input('date','实际发生日 / 约定到期日',true,'date'),select('dueId','关联待收待付（可分次结清）',[]),input('notes','备注 / 凭证说明',false,'textarea')],
 publishing:[input('title','视频 / 选题名称',true),select('clientId','所属客户',[],true),input('accountLabel','目标抖音账号名称或账号ID',true),input('videoLink','已审核视频链接（https）'),input('plannedDate','计划发布日期',false,'date'),select('status','人工确认状态',choices(d.enums.publishStatus,['待审核','已批准','已人工发布']),true),input('notes','发布文案 / 审核记录',false,'textarea')]
};
Page({data:{entity:'',fields:[],values:{},error:'',saving:false,role:'',blocked:false,mode:api.mode()},
 async onLoad(q){
  const entity=q.entity;if(!defs[entity]){this.setData({error:'未知记录类型',blocked:true});return;}
  this.setData({entity});this.requestId=api.rid();
  try{
   const r=await api.snapshot();this.records=r.records;this.old=q.id?(r.records[entity]||[]).find(x=>x._id===q.id):null;
   if(q.id&&!this.old)throw new Error('记录不存在或没有查看权限');
   if(r.identity.role!=='owner'&&(entity!=='tasks'||!this.old))throw new Error('没有编辑权限');
   const values={};for(const field of defs[entity]){
    values[field.key]=this.old?this.old[field.key]:'';
    if(field.type==='money')values[field.key]=Number.isSafeInteger(values[field.key])?(values[field.key]/100).toFixed(2):'';
    if(!this.old&&field.type==='select'&&field.required&&field.options.length)values[field.key]=field.options[0].value;
   }
   if(!this.old&&entity==='finance')values.date=v.today();
   const dueId=entity==='finance'?wx.getStorageSync('nova-settle-due'):'';
   if(dueId){wx.removeStorageSync('nova-settle-due');const due=r.records.finance.find(x=>x._id===dueId&&!x.voided);
    if(due){Object.assign(values,{kind:due.kind==='receivable'?'income':'expense',clientId:due.clientId,projectId:due.projectId,personId:due.personId,currency:due.currency,dueId:due._id,title:due.title,amountCents:(d.remaining(due,r.records.finance)/100).toFixed(2)});}
   }
   this.setData({values,role:r.identity.role,blocked:entity==='finance'&&!!this.old});this.buildFields();
  }catch(e){this.setData({error:e.message,blocked:true});}
 },
 buildFields(){
  const s=this.records,values=this.data.values;
  const refs={clientId:s.clients,projectId:s.projects.filter(x=>!values.clientId||x.clientId===values.clientId),personId:s.people,dueId:s.finance.filter(x=>!x.voided&&x.kind===(values.kind==='income'?'receivable':'payable')&&d.remaining(x,s.finance)>0)};
  const fields=defs[this.data.entity].map(x=>{
   const field={...x};if(refs[field.key])field.options=refs[field.key].map(r=>({value:r._id,label:r.name||r.title}));
   if(field.type==='select'){
    if(!field.required)field.options=[{value:'',label:'未指定'}].concat(field.options);
    field.labels=field.options.map(x=>x.label);
    field.index=Math.max(0,field.options.findIndex(x=>x.value===values[field.key]));
    field.display=field.options.find(x=>x.value===values[field.key])?.label||'请选择';
   }
   field.value=values[field.key]||'';
   field.disabled=this.data.role!=='owner'&&!['status','link','notes'].includes(field.key);
   if(this.data.entity==='finance'&&field.key==='dueId')field.hidden=!['income','expense'].includes(values.kind);
   return field;
  });this.setData({fields});
 },
 input(e){this.setData({['values.'+e.currentTarget.dataset.key]:e.detail.value});},
 choose(e){
  const key=e.currentTarget.dataset.key,field=this.data.fields.find(x=>x.key===key);if(field.disabled)return;
  const next=field.options[Number(e.detail.value)];if(!next)return;this.setData({['values.'+key]:next.value});
  if(key==='clientId')this.setData({'values.projectId':'','values.dueId':''});
  if(key==='kind')this.setData({'values.dueId':''});
  if(key==='dueId'&&next.value){
   const due=this.records.finance.find(x=>x._id===next.value);
   this.setData({'values.clientId':due.clientId,'values.projectId':due.projectId,'values.personId':due.personId,'values.currency':due.currency,'values.amountCents':(d.remaining(due,this.records.finance)/100).toFixed(2)});
  }
  this.buildFields();
 },
 date(e){this.setData({['values.'+e.currentTarget.dataset.key]:e.detail.value});this.buildFields();},
 async submit(){
  if(this.data.saving||this.data.blocked)return;this.setData({error:'',saving:true});
  try{
   const value={...this.data.values};for(const field of defs[this.data.entity])if(field.type==='money')value[field.key]=value[field.key]===''?null:(this.data.entity==='projects'&&/^0(?:\.0{1,2})?$/.test(String(value[field.key]).trim())?0:d.cents(value[field.key]));
   if(this.data.entity==='finance'&&!['income','expense'].includes(value.kind))value.dueId='';
   await api.save(this.data.entity,value,this.old,this.requestId);wx.showToast({title:'已保存'});wx.navigateBack();
  }catch(e){this.setData({error:e.message,saving:false});}
 }
});

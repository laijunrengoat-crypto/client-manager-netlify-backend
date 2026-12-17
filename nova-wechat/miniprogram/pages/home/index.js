const api=require('../../utils/api');const d=require('../../utils/domain');const v=require('../../utils/view');
Page({
 data:{mode:api.mode(),currency:'CNY',currencyLabel:'人民币',error:'',busy:false,role:'',metrics:[],tasks:[],followups:[]},
 onShow(){this.load();},onPullDownRefresh(){this.load().finally(()=>wx.stopPullDownRefresh());},
 async load(){this.setData({busy:true,error:'',mode:api.mode(),tasks:[],followups:[],metrics:[]});try{
 const r=await api.snapshot(),s=r.records,today=v.today();this.records=s;const summary=d.summary(s,today,this.data.currency);
 this.setData({busy:false,role:r.identity.role,metrics:r.identity.role==='owner'?[['本月已录到账',summary.income],['本月已录支出',summary.expense],['到期未收',summary.receivable],['到期待付',summary.payable]].map(x=>({label:x[0],value:d.amount(x[1])})):[],tasks:v.enrich(s).tasks.filter(x=>x.status!=='done').sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0,8),followups:s.clients.filter(x=>x.followUp&&x.followUp<=today&&['lead','trial'].includes(x.status)).slice(0,5)});
 }catch(e){v.error(this,e);}},
 currency(e){const val=e.detail.value==='1'?'MYR':'CNY';this.setData({currency:val,currencyLabel:val==='CNY'?'人民币':'马币'});this.load();},
 settings(){wx.navigateTo({url:'/pages/settings/index'});},addClient(){v.edit('clients');},addFinance(){v.edit('finance');},
 openTask(e){v.edit('tasks',e.currentTarget.dataset.id);},openClient(e){v.edit('clients',e.currentTarget.dataset.id);}
});

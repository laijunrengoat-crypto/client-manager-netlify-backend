const api=require('../../utils/api');const d=require('../../utils/domain');const v=require('../../utils/view');
Page({data:{tab:'income',currency:'CNY',shown:[],role:'',error:'',tabs:[{key:'income',label:'到账'},{key:'expense',label:'支出'},{key:'receivable',label:'待收'},{key:'payable',label:'待付'}]},
 onShow(){this.load();},onPullDownRefresh(){this.load().finally(()=>wx.stopPullDownRefresh());},
 async load(){this.setData({error:'',shown:[]});try{const r=await api.snapshot();this.rows=v.enrich(r.records).finance;this.setData({role:r.identity.role});this.filter();}catch(e){v.error(this,e);}},
 filter(){this.setData({shown:(this.rows||[]).filter(x=>x.kind===this.data.tab&&x.currency===this.data.currency).sort((a,b)=>b.date.localeCompare(a.date))});},
 tab(e){this.setData({tab:e.currentTarget.dataset.key});this.filter();},currency(e){this.setData({currency:e.detail.value==='1'?'MYR':'CNY'});this.filter();},
 add(){v.edit('finance');},
 async voidRow(e){const row=(this.rows||[]).find(x=>x._id===e.currentTarget.dataset.id);if(!row)return;
 const r=await wx.showModal({title:'作废这笔记录？',content:'记录会保留并标记作废，汇总将重新计算。若是实际退款，请另记对应支出，不要作废原本正确的到账。'});
 if(!r.confirm)return;try{await api.voidFinance(row);await this.load();}catch(err){wx.showModal({title:'未完成',content:err.message,showCancel:false});}},
 settle(e){wx.setStorageSync('nova-settle-due',e.currentTarget.dataset.id);v.edit('finance');}
});

const api=require('../../utils/api');const v=require('../../utils/view');
Page({data:{tab:'tasks',shown:[],role:'',error:'',tabs:[{key:'tasks',label:'任务'},{key:'people',label:'人员'},{key:'publishing',label:'发布排期'}]},
 onShow(){this.load();},onPullDownRefresh(){this.load().finally(()=>wx.stopPullDownRefresh());},
 async load(){this.setData({error:'',shown:[]});try{const r=await api.snapshot();this.rows=v.enrich(r.records);this.setData({role:r.identity.role,tab:r.identity.role==='owner'?this.data.tab:'tasks'});this.filter();}catch(e){v.error(this,e);}},
 filter(){this.setData({shown:this.rows?this.rows[this.data.tab]:[]});},
 tab(e){this.setData({tab:e.currentTarget.dataset.key});this.filter();},
 add(){v.edit(this.data.tab);},edit(e){v.edit(this.data.tab,e.currentTarget.dataset.id);}
});

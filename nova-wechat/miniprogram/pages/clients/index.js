const api=require('../../utils/api');const v=require('../../utils/view');
Page({data:{tab:'clients',clients:[],projects:[],shown:[],query:'',filter:'all',role:'',error:''},
 onShow(){this.load();},onPullDownRefresh(){this.load().finally(()=>wx.stopPullDownRefresh());},
 async load(){this.setData({error:'',clients:[],projects:[],shown:[]});try{const r=await api.snapshot(),s=v.enrich(r.records);this.setData({clients:s.clients,projects:s.projects,role:r.identity.role});this.filter();}catch(e){v.error(this,e);}},
 search(e){this.setData({query:e.detail.value});this.filter();},
 filter(){const q=this.data.query.trim().toLowerCase();this.setData({shown:this.data[this.data.tab].filter(x=>(x.name+' '+(x.market||'')).toLowerCase().includes(q))});},
 tab(e){this.setData({tab:e.currentTarget.dataset.tab});this.filter();},
 add(){v.edit(this.data.tab);},edit(e){if(this.data.role==='owner')v.edit(this.data.tab,e.currentTarget.dataset.id);}
});

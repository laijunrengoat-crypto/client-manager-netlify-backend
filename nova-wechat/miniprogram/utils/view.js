const d=require('./domain');
const maps={
status:{lead:'线索',trial:'试拍',active:'在合作',paused:'暂停',closed:'结束',draft:'待确认',confirmed:'已确认',complete:'已完成',todo:'待开始',doing:'进行中',review:'待审核',revision:'需修改',done:'已完成',approved:'已批准',manual_published:'已人工发布'},
type:{shoot:'拍摄',edit:'剪辑',review:'审片',publish:'发布',other:'其他'},
kind:{income:'实际到账',expense:'实际支出',receivable:'待收款',payable:'待付款'},
currency:{CNY:'人民币',MYR:'马币'}
};
function today(){const n=new Date();return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');}
function enrich(s){
 const name=(kind,id)=>{const row=s[kind].find(x=>x._id===id);return row?row.name:'';};
 const out={...s};
 out.clients=s.clients.map(x=>({...x,statusLabel:maps.status[x.status]||x.status}));
 out.projects=s.projects.map(x=>({...x,statusLabel:maps.status[x.status],clientName:name('clients',x.clientId),amountText:d.amount(x.contractCents)}));
 out.tasks=s.tasks.map(x=>({...x,statusLabel:maps.status[x.status],typeLabel:maps.type[x.type],clientName:name('clients',x.clientId),personName:name('people',x.personId)||'未分配',overdue:x.status!=='done'&&x.dueDate&&x.dueDate<today()}));
 out.finance=s.finance.map(x=>({...x,kindLabel:maps.kind[x.kind],clientName:name('clients',x.clientId),amountText:d.amount(x.amountCents),remainingText:d.amount(d.remaining(x,s.finance)),remainingCents:d.remaining(x,s.finance)}));
 out.publishing=s.publishing.map(x=>({...x,statusLabel:maps.status[x.status],clientName:name('clients',x.clientId)}));
 return out;
}
function error(page,e){page.setData({error:e.message||'暂时无法加载',busy:false});}
function edit(entity,id){wx.navigateTo({url:'/pages/edit/index?entity='+entity+(id?'&id='+encodeURIComponent(id):'')});}
module.exports={maps,today,enrich,error,edit};

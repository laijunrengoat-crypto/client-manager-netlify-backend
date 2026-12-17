const api=require('../../utils/api');
Page({data:{mode:api.mode(),environment:api.env(),identity:'',error:'',exporting:false},
 onShow(){this.setData({mode:api.mode(),environment:api.env(),identity:'',error:''});},
 env(e){this.setData({environment:e.detail.value});},
 async cloud(){
  try{api.setMode('cloud',this.data.environment);this.setData({mode:'cloud',error:''});await this.identity();}
  catch(e){this.setData({error:e.message});}
 },
 async local(){const r=await wx.showModal({title:'切换到本机试用？',content:'这是独立的设备内数据，不会下载或同步云端账本。'});if(!r.confirm)return;api.setMode('local');this.setData({mode:'local',identity:'',error:''});},
 async identity(){try{const r=await api.whoami();this.setData({identity:r.openid,error:r.role==='guest'?'此微信尚未获授权，请由管理员绑定人员档案':r.role==='unconfigured'?'后台尚未配置管理员微信身份':''});}catch(e){this.setData({error:e.message});}},
 copy(){if(this.data.identity)wx.setClipboardData({data:this.data.identity});},
 async backup(){this.setData({error:'',exporting:true});try{
  const r=await api.snapshot();if(r.identity.role!=='owner')throw new Error('只有管理员可以导出完整记录');
  const file=wx.env.USER_DATA_PATH+'/nova-backup-'+Date.now()+'.json';
  const content=JSON.stringify({format:'nova-backup-v1',exportedAt:new Date().toISOString(),mode:api.mode(),records:r.records},null,2);
  wx.getFileSystemManager().writeFileSync(file,content,'utf8');
  if(!wx.shareFileMessage)throw new Error('当前微信版本不支持分享文件，请更新微信');
  await wx.shareFileMessage({filePath:file,fileName:file.split('/').pop()});
 }catch(e){this.setData({error:e.message||'导出未完成'});}finally{this.setData({exporting:false});}}
});

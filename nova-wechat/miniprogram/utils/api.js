const d=require('./domain');const config=require('../config');
const DATA_KEY='nova-v1-records',MODE_KEY='nova-v1-mode',ENV_KEY='nova-v1-env';
function mode(){return wx.getStorageSync(MODE_KEY)||'local';}
function env(){return wx.getStorageSync(ENV_KEY)||config.cloudEnvId;}
function local(){return Object.assign(d.empty(),wx.getStorageSync(DATA_KEY)||{});}
function rid(){return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);}
async function call(action,args){
 const environment=env();if(!environment)throw new Error('请先在设置中填写微信云环境ID');
 if(!wx.cloud)throw new Error('当前基础库不支持微信云开发');
 wx.cloud.init({env:environment,traceUser:true});
 const r=await wx.cloud.callFunction({name:config.functionName,data:{...args,action}});
 if(!r.result||!r.result.ok)throw new Error(r.result&&r.result.error||'后台暂时不可用');
 return r.result.data;
}
async function snapshot(){
 if(mode()==='cloud')return call('snapshot',{});
 return {identity:{role:'owner',personId:''},records:local()};
}
async function whoami(){return mode()==='cloud'?call('whoami',{}):{role:'owner',openid:'本机试用，不是微信账号授权',configured:false};}
async function save(entity,value,old,requestId){
 requestId=requestId||rid();
 if(mode()==='cloud')return call('save',{entity,value,id:old&&old._id,version:old&&old.version,requestId});
 const s=local(),v=d.normalize(entity,value);d.validateRefs(entity,v,s,old&&old._id);
 const id=old?old._id:entity+'_'+requestId;
 const found=s[entity].find(x=>x._id===id);
 if(found&&found.lastRequestId===requestId)return found;
 if(old&&(!found||found.version!==old.version))throw new Error('记录已变化，请刷新重试');
 if(old&&entity==='finance')throw new Error('账务记录请作废后重记');
 const now=new Date().toISOString();const next={...v,_id:id,version:(old?old.version:0)+1,createdAt:old?old.createdAt:now,updatedAt:now,lastRequestId:requestId,voided:false};
 if(old)s[entity]=s[entity].map(x=>x._id===id?next:x);else s[entity].push(next);
 wx.setStorageSync(DATA_KEY,s);return next;
}
async function voidFinance(old){
 const requestId=rid();
 if(mode()==='cloud')return call('void',{entity:'finance',id:old._id,version:old.version,requestId});
 const s=local(),entry=s.finance.find(x=>x._id===old._id);
 if(!entry||entry.voided||entry.version!==old.version)throw new Error('记录已变化，请刷新重试');
 if(s.finance.some(x=>!x.voided&&x.dueId===entry._id))throw new Error('请先处理关联的实际收支');
 entry.voided=true;entry.version++;entry.updatedAt=new Date().toISOString();
 wx.setStorageSync(DATA_KEY,s);
}
function setMode(next,environment){
 if(!['local','cloud'].includes(next))throw new Error('模式无效');
 if(next==='cloud'&&!/^[a-zA-Z0-9_-]{5,100}$/.test(environment))throw new Error('请填写有效云环境ID');
 if(environment)wx.setStorageSync(ENV_KEY,environment);wx.setStorageSync(MODE_KEY,next);
}
module.exports={snapshot,save,voidFinance,mode,env,setMode,whoami,rid};

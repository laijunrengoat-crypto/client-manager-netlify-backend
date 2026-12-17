module.exports=function harness(source,domain){
 let actor='owner',records={},serial=Promise.resolve(),seq=0;
 const clone=x=>JSON.parse(JSON.stringify(x));
 function collection(data,inTx){
  const doc=id=>({
   async get(){if(!data[id])throw new Error('record not found');return {data:{...clone(data[id]),_id:id}};},
   async set({data:value}){data[id]=clone(value);return {};},
   async update({data:value}){if(!data[id])throw new Error('record not found');data[id]={...data[id],...clone(value)};return {};}
  });
  const query=(where={},skip=0,limit=100)=>({
   where(w){return query(w,skip,limit);},skip(n){return query(where,n,limit);},limit(n){return query(where,skip,n);},
   async get(){return {data:Object.entries(data).filter(([,v])=>Object.keys(where).every(k=>v[k]===where[k])).slice(skip,skip+limit).map(([id,v])=>({...clone(v),_id:id}))};}
  });
  // Cloud database transactions only use document-level operations here.
  return inTx?{doc}:{doc,where:w=>query(w)};
 }
 const db={collection:()=>collection(records,false),runTransaction(fn){
  const job=serial.then(async()=>{const next=clone(records),r=await fn({collection:()=>collection(next,true)});records=next;return r;});
  serial=job.catch(()=>{});return job;
 }};
 const cloud={DYNAMIC_CURRENT_ENV:'test',init(){},database:()=>db,getWXContext:()=>({OPENID:actor})};
 const exports={};const req=name=>name==='wx-server-sdk'?cloud:name==='./domain'?domain:name==='node:crypto'?{randomBytes:()=>({toString:()=>String(++seq).padStart(32,'0')})}:(()=>{throw Error(name)})();
 new Function('require','exports','process','console',source)(req,exports,{env:{NOVA_OWNER_OPENID:'owner'}},{error(){}});
 return {api:exports.main,setActor(id){actor=id;},records:()=>clone(records)};
};

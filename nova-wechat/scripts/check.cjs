const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');let count=0;
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 if(['node_modules','.git'].includes(item.name))continue;const p=path.join(dir,item.name);
 if(item.isDirectory()){walk(p);continue;}
 const code=fs.readFileSync(p,'utf8');
 if(p.endsWith('.json')){JSON.parse(code);count++;}
 if(p.endsWith('.js')||p.endsWith('.cjs')){new Function(code);count++;}
}}
walk(root);
const config=JSON.parse(fs.readFileSync(path.join(root,'miniprogram/app.json'),'utf8'));
for(const page of config.pages)for(const ext of ['.js','.json','.wxml'])if(!fs.existsSync(path.join(root,'miniprogram',page+ext)))throw Error('Missing '+page+ext);
const a=fs.readFileSync(path.join(root,'miniprogram/utils/domain.js'),'utf8'),b=fs.readFileSync(path.join(root,'cloudfunctions/novaApi/domain.js'),'utf8');
if(a!==b)throw Error('客户端与服务端规则不一致');
console.log('Static checks passed: '+count+' JS/JSON files. Native WeChat rendering not checked.');

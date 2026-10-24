import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const real = process.argv.includes('--real');
const port = real ? 5174 : 5173;
const project = real ? 'sip-finance' : 'demo-sip-finance';
const base = 'http://127.0.0.1:8080/v1/projects/demo-sip-finance/databases/(default)/documents';
const auth = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const password = 'TesteLocal123!';
const accounts = [ ['owner','proprietario'], ['seller','vendedor'], ['active','cliente'], ['pending','pendente'], ['blocked','bloqueado'] ];
async function json(url, body, owner=false) {
  const response = await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(owner?{Authorization:'Bearer owner'}:{})},body:JSON.stringify(body)});
  const data=await response.json(); if(!response.ok)throw Error(JSON.stringify(data));return data;
}
async function write(collection,uid,fields) {
  const response=await fetch(`${base}/${collection}/${uid}`,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer owner'},body:JSON.stringify({fields})});
  if(!response.ok)throw Error(await response.text());
}
const str = stringValue=>({stringValue});
const stamp = {timestampValue:new Date().toISOString()};
if (!real) {
for(const [kind,name] of accounts){
  const email=`${name}@teste.local`;
  let account;
  try {account=await json(`${auth}/accounts:signUp?key=demo-key`,{email,password,returnSecureToken:true});}
  catch(e){if(!e.message.includes('EMAIL_EXISTS'))throw e;account=await json(`${auth}/accounts:signInWithPassword?key=demo-key`,{email,password,returnSecureToken:true});}
  await json(`${auth}/accounts:update`,{localId:account.localId,emailVerified:true,displayName:name},true);
  await write('accessProfiles',account.localId,{displayName:str(name),email:str(email),createdAt:stamp,updatedAt:stamp});
  if(['owner','seller'].includes(kind))await write('admins',account.localId,{role:str(kind),createdAt:stamp,createdBy:str('local-seed')});
  if(['active','blocked'].includes(kind))await write('licenses',account.localId,{status:str(kind==='active'?'active':'blocked'),createdAt:stamp,createdBy:str('local-seed'),updatedAt:stamp,updatedBy:str('local-seed'),revision:{integerValue:'1'},lastEventId:str('local-seed')});
}
}
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
http.createServer(async(req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname==='/.netlify/functions/reset-client-password'){
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>1024){res.writeHead(413);res.end();return;}chunks.push(chunk);}
      const {default:reset}=await import('../../netlify/functions/reset-client-password.mjs');
      const method=req.method;
      const result=await reset(new Request(`http://${req.headers.host}${pathname}`,{method,headers:req.headers,...(!['GET','HEAD'].includes(method)?{body:Buffer.concat(chunks)}:{})}));
      res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());return;
    }
    if(pathname==='/runtime-config.json'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({mode:real?'production':'emulator'}));return;}
    const parts=pathname.split('/');
    if(parts.some(p=>p.startsWith('.')||['infra','docs','node_modules'].includes(p))) {res.writeHead(403);res.end();return;}
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    const content=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(content);
  }catch{res.writeHead(404);res.end('Não encontrado');}
}).listen(port,'127.0.0.1',()=>{
  console.log(`\nS.I.P Finance local: http://127.0.0.1:${port}`);
  if(!real) console.log(`Contas: proprietario, vendedor, cliente, pendente, bloqueado @teste.local | senha: ${password}`);
  console.log(real ? 'FIREBASE REAL: sip-finance. Alterações feitas no app serão gravadas no banco real. Nenhum emulador ou seed executado.' : `Projeto fictício: ${project}. Ctrl+C encerra o servidor e os emuladores.`);
});

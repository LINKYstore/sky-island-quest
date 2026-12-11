import {readFile, rename, writeFile, rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

const files=new Map([2,3].map(level=>[
  '/api/director/level'+level+'-dialogue',new URL('../src/data/level'+level+'-dialogue.json',import.meta.url)
]));

function reject(status,message){throw Object.assign(new Error(message),{status});}

async function readChanges(req){
  if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)reject(403,'请从游戏页面保存。');
  if(req.headers['content-type']?.split(';')[0]!=='application/json')reject(415,'需要使用 JSON 格式。');
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>128*1024)reject(413,'本次修改过大。');
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{reject(400,'台词数据格式有误。');}
}

async function save(file,changes){
  const script=JSON.parse(await readFile(file,'utf8'));
  if(!Array.isArray(changes)||!changes.length)reject(400,'没有可保存的修改。');
  const seen=new Set(),conflicts=[];
  for(const change of changes){
    const {id,before,text}=change??{};
    if(!Object.hasOwn(script,id)||seen.has(id)||typeof before!=='string'||typeof text!=='string'||!text.trim())reject(400,'台词条目或内容无效。');
    seen.add(id);
    if(script[id].text!==before && script[id].text!==text)conflicts.push(id);
  }
  if(conflicts.length)return {status:409,body:{conflicts,script}};
  for(const {id,text} of changes)script[id].text=text;
  const tmp=new URL('.director-dialogue-'+randomUUID()+'.tmp',file);
  try{
    await writeFile(tmp,JSON.stringify(script,null,2)+'\n','utf8');
    await rename(tmp,file);
  }finally{await rm(tmp,{force:true});}
  return {status:200,body:script};
}

export function levelDialoguePlugin(){
  let pending=Promise.resolve();
  function attach(server){
    server.middlewares.use(async(req,res,next)=>{
      const file=files.get(req.url?.split('?')[0]);
      if(!file)return next();
      let status=200,body;
      try{
        if(req.method==='GET')body=JSON.parse(await readFile(file,'utf8'));
        else if(req.method==='PATCH'){
          const changes=await readChanges(req);
          const write=pending.then(()=>save(file,changes));
          pending=write.catch(()=>{});
          ({status,body}=await write);
        }else reject(405,'请求方式无效。');
      }catch(error){
        status=error.status??500;
        body={error:error.status?error.message:'无法读写项目台词文件，请稍后重试。'};
      }
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify(body));
    });
  }
  return {
    name:'level-dialogue',
    configureServer:attach,configurePreviewServer:attach,
    // 编辑器会在保存后刷新当前对白。保留正在播放的场景和未保存的输入。
    config(){return {server:{watch:{ignored:['**/src/data/level[23]-dialogue.json','**/src/data/.director-dialogue-*.tmp']}}};}
  };
}

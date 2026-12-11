import snowLines from './data/level2-dialogue.json';
import forestLines from './data/level3-dialogue.json';

function createScript(level,title,defaults,changed){
  const key='level'+level+'-dialogue',endpoint='/api/director/'+key,localKey='director:'+key;
  let script=defaults,storage='project';

  function localScript(){
    const saved=JSON.parse(localStorage.getItem(localKey)??'{}');
    return Object.fromEntries(Object.entries(defaults).map(([id,entry])=>[id,{
      ...entry,text:typeof saved[id]==='string'?saved[id]:entry.text
    }]));
  }

  function apply(next){
    if(!Object.keys(defaults).every(id=>typeof next?.[id]?.text==='string'))throw new Error('台词文件格式有误。');
    script=next;
    window.dispatchEvent(new Event(changed));
  }

  async function loadDialogue(){
    const reply=await fetch(endpoint,{cache:'no-store'});
    if(reply.status===404||reply.status===405||(reply.ok&&reply.headers.get('content-type')?.includes('text/html'))){
      storage='browser';apply(localScript());return;
    }
    if(!reply.ok)throw new Error('读取项目台词失败，请重新打开台词编辑器。');
    apply(await reply.json());storage='project';
  }

  async function saveDialogue(changes){
    if(storage==='browser'){
      const next=localScript();
      const conflicts=changes.filter(({id,before,text})=>next[id].text!==before&&next[id].text!==text);
      if(conflicts.length){apply(next);return conflicts.map(c=>c.id);}
      for(const {id,text} of changes)next[id].text=text;
      const edits=Object.entries(next).filter(([id,row])=>row.text!==defaults[id].text);
      localStorage.setItem(localKey,JSON.stringify(Object.fromEntries(edits.map(([id,row])=>[id,row.text]))));
      apply(next);return [];
    }
    const reply=await fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)});
    const data=await reply.json();
    if(reply.status===409){apply(data.script);return data.conflicts;}
    if(!reply.ok)throw new Error(data.error||'保存失败，请重试。');
    apply(data);return [];
  }

  return {title,changed,line:id=>script[id].text,dialogueScript:()=>script,browserDialogue:()=>storage==='browser',loadDialogue,saveDialogue};
}

export const dialogueScripts={
  2:createScript(2,'第二关台词',snowLines,'morning-dialogue-changed'),
  3:createScript(3,'第三关台词',forestLines,'forest-dialogue-changed')
};

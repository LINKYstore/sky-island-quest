export function makeDialogueEditor(scope,{title,browserDialogue,dialogueScript,loadDialogue,saveDialogue}){
  const dialog=document.createElement('dialog');
  dialog.className='dialogue-editor';
  dialog.setAttribute('aria-labelledby','dialogue-editor-title');
  dialog.innerHTML=`<header><h2 id="dialogue-editor-title"></h2><button type="button" data-close>关闭</button></header>
    <div class="dialogue-tools"><label>剧情场景 <select><option value="">全部场景</option></select></label><span data-count></span></div>
    <div class="dialogue-list"></div>
    <footer><output aria-live="polite"></output><button type="button" data-save>保存修改</button></footer>`;
  dialog.querySelector('h2').textContent=title;
  document.body.append(dialog);
  scope.add(()=>dialog.remove());
  const list=dialog.querySelector('.dialogue-list'),select=dialog.querySelector('select');
  const status=dialog.querySelector('output'),save=dialog.querySelector('[data-save]');
  const groups=new Map(),rows=new Map();
  let busy=false;
  function changes(){
    return [...rows].filter(([,r])=>r.input.value!==r.base)
      .map(([id,r])=>({id,before:r.base,text:r.input.value}));
  }
  function update(message){
    const edits=changes();
    save.disabled=busy||!edits.length;
    status.textContent=message??(edits.length?'有 '+edits.length+' 处未保存':browserDialogue()?'保存位置：此浏览器':'保存位置：项目台词文件');
  }
  function filter(){
    let count=0;
    for(const [scene,group] of groups){
      group.hidden=!!select.value&&select.value!==scene;
      if(!group.hidden)count+=group.querySelectorAll('textarea').length;
    }
    dialog.querySelector('[data-count]').textContent=count+' 条';
    list.scrollTop=0;
  }
  for(const [id,{scene,speaker,text}] of Object.entries(dialogueScript())){
    if(!groups.has(scene)){
      const section=document.createElement('section'),title=document.createElement('h3');
      title.textContent=scene;section.append(title);list.append(section);
      groups.set(scene,section);select.add(new Option(scene,scene));
    }
    const label=document.createElement('label'),caption=document.createElement('span');
    const input=document.createElement('textarea'),original=document.createElement('small');
    caption.textContent=speaker;input.name=id;input.rows=2;input.value=text;
    label.append(caption,input,original);groups.get(scene).append(label);
    rows.set(id,{input,original,base:text});
  }
  function sync(conflicts=[]){
    for(const [id,row] of rows){
      const latest=dialogueScript()[id].text;
      const dirty=row.input.value!==row.base && row.input.value!==latest;
      const conflict=dirty&&(conflicts.includes(id)||row.base!==latest||!!row.original.textContent);
      row.original.textContent=conflict?'其他设备已保存：'+latest:'';
      if(!dirty)row.input.value=latest;
      row.base=latest;
    }
  }
  async function persist(){
    const edits=changes();
    if(!edits.length||busy)return;
    const empty=edits.find(c=>!c.text.trim());
    if(empty){
      select.value=dialogueScript()[empty.id].scene;filter();
      rows.get(empty.id).input.focus();update('请填写台词后再保存。');return;
    }
    busy=true;list.inert=true;update('正在保存…');
    let message;
    try{
      const conflicts=await saveDialogue(edits);
      sync(conflicts);
      message=conflicts.length?'同一句有其他修改。请核对下方原文，再决定是否保存。'
        :browserDialogue()?'已保存到此浏览器':'已保存到项目';
      if(conflicts.length){
        const row=rows.get(conflicts[0]);select.value=dialogueScript()[conflicts[0]].scene;filter();row.input.scrollIntoView({block:'center'});
      }
    }catch(error){message='保存失败，草稿已保留。'+error.message;}
    finally{busy=false;list.inert=false;update(message);}
  }
  scope.listen(list,'input',()=>update());
  scope.listen(select,'change',filter);
  scope.listen(save,'click',persist);
  scope.listen(dialog.querySelector('[data-close]'),'click',()=>dialog.close());
  // 保留浏览器的输入法、Tab 和 Esc 行为，让编辑按键留在对话框内。
  scope.listen(dialog,'keydown',e=>{
    e.stopPropagation();
    if(!e.isComposing && (e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();void persist();}
  });
  scope.listen(window,'beforeunload',e=>{if(changes().length){e.preventDefault();e.returnValue='';}});
  return {
    get open(){return dialog.open;},
    async show(){
      if(dialog.open)return;
      dialog.showModal();filter();
      if(busy)return;
      busy=true;list.inert=true;update('正在读取台词…');
      let message;
      try{await loadDialogue();sync();}catch(error){message=error.message;}
      finally{busy=false;list.inert=false;update(message);}
    }
  };
}

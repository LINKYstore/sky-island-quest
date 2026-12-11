import {clearPreview} from './progressStore.js';
import {makeDialogueEditor} from './dialogueEditor.js';
import {dialogueScripts} from './dialogueScripts.js';
import {directorEnabled} from './playableLevels.js';
import './director.css';

export function mountDirector(level,nodes,actions,adjustLens,previewNode,scope){
  if(!directorEnabled)return null;
  const panel=document.createElement('details');
  panel.id='director';
  panel.innerHTML='<summary>🛠 导演调试</summary><section><h3>本关关键过场直达播放</h3></section><section><h3>开发者状态快捷操作</h3></section>';
  document.body.append(panel);
  scope.add(() => panel.remove());
  const sections=panel.querySelectorAll('section');
  function navigate(node){
    const url=new URL(location.href);
    url.searchParams.delete('director');
    if(node)url.searchParams.set('preview',node);else url.searchParams.delete('preview');
    if(url.href===location.href)location.reload();else location.replace(url.href);
  }
  function button(section,label,act){
    const b=document.createElement('button');b.textContent=label;b.onclick=act;
    section.append(b);
  }
  const script=dialogueScripts[level];
  const editor=script?makeDialogueEditor(scope,script):null;
  if(editor){
    const scriptSection=document.createElement('section');
    panel.insertBefore(scriptSection,sections[0]);
    button(scriptSection,'编辑本关台词',()=>editor.show());
    if(new URL(location.href).searchParams.get('director')==='dialogue'){
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(scope.active)void editor.show();}));
    }
  }
  for(const [id,label] of nodes)button(sections[0],label,()=>navigate(id));
  button(sections[0],'奇偶函数入门演示',()=>navigate('parity'));
  button(sections[1],level===2?'赋予隐形的翅膀 + 解锁冲击波(V键)':'💥 赋予光之翼 + 解锁冲击波(V键)',()=>previewNode?actions('skills'):navigate('skills'));
  if(level===2)button(sections[1],'🌿 快进3分钟融雪完成',()=>actions('melt'));
  button(sections[1],'🔄 重置本关状态',()=>{clearPreview(level);navigate('reset');});
  for(const [id,label] of [['coins','💰 +5 金币'],...(level<=2?[['item',level===2?'🎒 赋予双生光镜':'🎒 赋予金手套']]:[])]){
    button(sections[1],label,()=>previewNode?actions(id):navigate(id));
  }
  if(previewNode){
    const lens=document.createElement('label');
    const range=document.createElement('input');
    range.type='range';range.min='-16';range.max='16';range.value='0';
    range.setAttribute('aria-label','预览镜头视角偏移');
    const value=document.createElement('output');value.textContent='0°';
    range.oninput=()=>{value.textContent=range.value+'°';adjustLens(Number(range.value));};
    lens.append('镜头视角 ',value,range);sections[1].append(lens);
  }
  if(previewNode)button(sections[1],'返回正式游玩',()=>navigate(null));
  panel.hidden=localStorage.getItem('director:hidden')==='1';
  scope.listen(window,'keydown',e=>{
    if(editor?.open||e.code!=='Backquote'||e.repeat)return;
    e.preventDefault();e.stopImmediatePropagation();
    panel.hidden=!panel.hidden;panel.open=false;
    localStorage.setItem('director:hidden',panel.hidden?'1':'0');
    if(panel.hidden && previewNode)navigate(null);
  },true);
  const volume=document.querySelector('#volumePanel');
  function place(){
    const r=volume.getBoundingClientRect();
    panel.style.top=Math.min(r.bottom+6,innerHeight-56)+'px';
    panel.style.right=Math.max(5,innerWidth-r.right)+'px';
  }
  scope.observe(new ResizeObserver(place),volume);scope.listen(window,'resize',place);place();
  // Native modal dialogs sit above ordinary overlays. Keep the toolbox usable there too.
  scope.observe(new MutationObserver(()=>{
    const host=document.querySelector('dialog[open]:not(.dialogue-editor,.mirror-atlas,.mirror-proof)')||document.body;
    if(panel.parentNode!==host)host.append(panel);
  }),document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  return editor;
}


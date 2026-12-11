import { celebrate } from './finale.js';
import { sound } from './audio.js';
import { mountMirrorProof } from './parity/mirrorProof.js';
import { playableLevels } from './playableLevels.js';
import './scroll.css';

export function createScroll(reset,render,level,previewMode,complete,scope) {
  const dialog=document.createElement('dialog');
  dialog.id='scroll';
  dialog.setAttribute('aria-labelledby','scroll-title');
  dialog.innerHTML='<h2 id="scroll-title">✧ 星光心法拆解卷轴 ✧</h2><section></section><footer><button>再看一遍拆解动画</button><button>进入下一关</button></footer>';
  document.body.append(dialog);
  const [replay,continueGame]=dialog.querySelectorAll('button');
  scope.add(() => { dialog.onclose=null; dialog.remove(); });
  let all=false;
  const mirrorProof=level===4?mountMirrorProof(dialog,replay,scope,()=>{
    if(all&&!dialog.querySelector('.celebration'))celebrate(dialog);
  }):null;
  function play(){
    dialog.querySelector('.celebration')?.remove();
    dialog.scrollTop=0;
    if(mirrorProof){mirrorProof.play();return;}
    dialog.querySelector('section').innerHTML=render();
    const answer=dialog.querySelector('.answer');
    answer.addEventListener('animationend',()=>{
      if(all&&dialog.open&&answer.isConnected)celebrate(dialog);
    },{once:true});
    answer.addEventListener('animationstart',()=>{
      if(dialog.open)sound('success');
    },{once:true});
  }
  if(!mirrorProof)replay.onclick=play;
  const next=new URL(location.href);
  const nextLevel=playableLevels[playableLevels.indexOf(level)+1];
  if(nextLevel)next.searchParams.set('level',String(nextLevel));
  if(previewMode)next.searchParams.set('preview','reset');
  else next.searchParams.delete('preview');
  continueGame.onclick=()=>location.assign(next.href);
  dialog.onclose=()=>{mirrorProof?.stop();reset();};
  return {dialog,open(){all=complete();dialog.showModal();play();}};
}




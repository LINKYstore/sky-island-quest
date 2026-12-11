import {createLattice} from './lattice.js';
import {rewardSound} from './audio.js';
import './photons.css';

export function mountPuzzle(scene,camera,canvas,target,bloom,renderer,onReveal,twin,onRoots,progressStore,scope,tasks){
  const slot=twin?2:1;
  const game=document.querySelector('#game');
  const nav=game.querySelector('.levels');
  const menu=document.createElement('details');
  menu.className='levelMenu';
  menu.innerHTML='<summary>'+(twin?'晨岛双生光桥':'云野断裂石桥')+'　⌄</summary>';
  menu.append(nav);
  game.append(menu);
  const hud=document.createElement('div');
  hud.id='cloak';
  hud.innerHTML='<div class="diamonds">'+Array.from({length:10},()=>'<i></i>').join('')+'</div><strong>✧</strong><span></span>';
  game.append(hud);
  const storageKey=slot=>'sky-island-quest:cloak:'+slot;
  const slots=[...hud.querySelectorAll('i')];
  const earned=new Set();
  function sync(){
    slots.forEach((slot,index)=>{
      const id=index+1;
      try{
        if(progressStore.getItem(storageKey(id))==='1')earned.add(id);
        else earned.delete(id);
      }catch{
        // Keep the current session usable when storage is disabled.
      }
      slot.classList.toggle('charged',earned.has(id));
    });
    hud.querySelector('span').textContent=earned.size+'/'+slots.length;
  }
  sync();
  scope.listen(window,'storage',sync);
  scope.listen(window,'pageshow',sync);
  const box=document.createElement('section');
  box.id='photons';
  box.innerHTML='<p></p><div class="runes"></div><output aria-live="polite"></output>';
  game.append(box);
  scope.add(() => { menu.remove(); hud.remove(); box.remove(); });
  const lattice=createLattice(scene,camera,canvas,target,box,bloom,renderer,onReveal,twin,onRoots,scope,tasks);
  return {
    ignite:lattice.ignite,previewPiers:lattice.previewPiers,projectFactors:lattice.projectFactors,
    finish:lattice.finish,
    get busy(){return lattice.busy;},
    get solved(){return lattice.solved;},
    get dragging(){return lattice.dragging;},
    get visible(){return lattice.visible;},
    update:lattice.update,
    show:lattice.show,
    charge(){
      if(earned.has(slot))return;
      earned.add(slot);
      try{progressStore.setItem(storageKey(slot),'1');}catch{}
      slots[slot-1].classList.add('charged');
      hud.querySelector('span').textContent=earned.size+'/'+slots.length;
      rewardSound('charge');
      hud.classList.add('ignited');
      for(let i=0;i<52;i++){
        const spark=document.createElement('b');
        hud.append(spark);
        const motion=spark.animate([{transform:'translate('+ (Math.random()-.5)*80+'vw,'+(25+Math.random()*55)+'vh)',opacity:0},{opacity:1,offset:.25},{transform:'translate(0,0)',opacity:1}],{duration:1100,delay:Math.random()*400,easing:'ease-in'});
        motion.onfinish=()=>spark.remove();
      }
    }
  };
}


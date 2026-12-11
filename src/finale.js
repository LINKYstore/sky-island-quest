import {rewardSound} from './audio.js';
import {completionKey} from './progressStore.js';
import {playableLevels} from './playableLevels.js';

export function mountProgress(scope, store, levelId, onComplete) {
  const cleared = new Set();
  function sync() {
    document.querySelectorAll('.levels a[data-level-id]').forEach(link => {
      const id=Number(link.dataset.levelId);
      try {
        if (store.getItem(completionKey(id))) cleared.add(id);
      } catch {}
      link.classList.toggle('lit', cleared.has(id));
    });
  }
  scope.listen(window, 'storage', sync);
  scope.listen(window, 'pageshow', sync);
  return {
    sync,
    get cleared(){return cleared.has(levelId);},
    complete() {
      const first = !cleared.has(levelId);
      cleared.add(levelId);
      try { onComplete?.({levelId}); } catch {}
      sync();
      const all=playableLevels.every(id=>cleared.has(id));
      if (first) rewardSound(all?'finale':'badge');
      return all;
    }
  };
}

export function celebrate(dialog){
  const badge=document.createElement('div');
  badge.className='celebration';
  badge.innerHTML='<strong>✦ 全部关卡完成 · 点亮云岛盛典 ✦</strong><div>五道心法 · 独立试炼五题全对</div>';
  dialog.querySelector('footer').before(badge);
  const sky=document.createElement('div');
  sky.className='fireworks';
  sky.setAttribute('aria-hidden','true');
  badge.append(sky);
  for(let burst=0;burst<9;burst++){
    const x=burst%2?80+Math.random()*15:5+Math.random()*15;
    const y=12+Math.random()*55;
    for(let j=0;j<40;j++){
      const spark=document.createElement('i');
      const a=j*Math.PI/20;
      const radius=(j%2?10:17)*(.8+Math.random()*.35);
      spark.style.left=x+'%';
      spark.style.top=y+'%';
      sky.append(spark);
      const dx=Math.cos(a)*radius,dy=Math.sin(a)*radius;
      spark.animate([
        {opacity:0,transform:'translateY(26vh)'},
        {opacity:1,transform:'translateY(0)',offset:.25},
        {opacity:1,transform:'translate('+dx*.84+'vmin,'+dy*.84+'vmin)',offset:.57},
        {opacity:0,transform:'translate('+dx+'vmin,'+(dy+9)+'vmin)'}
      ],{duration:2000,delay:burst*350,easing:'ease-out'});
    }
  }

  badge.scrollIntoView({block:'nearest'});
}

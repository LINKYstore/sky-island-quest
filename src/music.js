import {effectsVolume,setEffectsVolume,musicOutput} from './audio.js';
import {readVolume,volumeSlider} from './volume.js';
export function mountMusic(scope){
  const button=document.querySelector('#music');
  const label=button.querySelector('span');
  const audio=new Audio(import.meta.env.BASE_URL+'audio/相信光.mp3');
  audio.preload='none';
  audio.loop=true;
  const panel=document.createElement('details');
  panel.id='volumePanel';
  panel.innerHTML='<summary>音量</summary><div></div>';
  button.after(panel);
  let musicVolume=readVolume('music',.096),bus;
  function apply(v){
    musicVolume=v;
    if(bus)bus.volume.gain.setTargetAtTime(v,bus.ctx.currentTime,.015);
    else audio.volume=v;
  }
  apply(musicVolume);
  volumeSlider(panel.lastChild,'music','音乐',musicVolume,apply);
  volumeSlider(panel.lastChild,'effects','音效',effectsVolume,setEffectsVolume);
  scope.listen(document,'pointerdown',e=>{if(!panel.contains(e.target))panel.open=false;});
  function show(playing){
    button.setAttribute('aria-pressed',String(playing));
    label.textContent=playing?'暂停':'播放';
  }
  scope.listen(audio,'playing',()=>show(true));
  scope.listen(audio,'pause',()=>show(false));
  button.onclick=async()=>{
    if(!audio.paused){audio.pause();return;}
    try{
      if(!bus){bus=musicOutput(audio);if(bus){audio.volume=1;bus.volume.gain.value=musicVolume;}}
      if(bus && bus.ctx.state!=='running')bus.ctx.resume().catch(()=>{});
      await audio.play();
    }
    catch{if(scope.active){show(false);label.textContent='重试';}}
  };
  const sound=document.querySelector('#sound');
  function place(){
    const rect=sound.getBoundingClientRect();
    panel.style.top=(rect.bottom+50)+'px';panel.style.right=(innerWidth-rect.right)+'px';
    button.style.top=rect.top+'px';
    button.style.right=(innerWidth-rect.left+6)+'px';
  }
  scope.observe(new ResizeObserver(place),sound);
  scope.listen(window,'resize',place);
  place();
  scope.add(() => {
    button.onclick = null;
    audio.pause();
    show(false);
    audio.removeAttribute('src');
    audio.load();
    bus?.volume.disconnect();
    panel.remove();
  });
}

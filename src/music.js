import {effectsVolume,setEffectsVolume} from './audio.js';
import {volumeSlider} from './volume.js';

export function mountMusic(scope){
  const button=document.querySelector('#music');
  const sound=document.querySelector('#sound');
  button.hidden=true;
  const panel=document.createElement('details');
  panel.id='volumePanel';
  panel.innerHTML='<summary>音量</summary><div></div>';
  button.after(panel);
  volumeSlider(panel.lastChild,'effects','音效',effectsVolume,setEffectsVolume);
  function place(){
    const rect=sound.getBoundingClientRect();
    panel.style.top=(rect.bottom+50)+'px';
    panel.style.right=(innerWidth-rect.right)+'px';
  }
  scope.observe(new ResizeObserver(place),sound);
  scope.listen(window,'resize',place);
  scope.listen(document,'pointerdown',e=>{if(!panel.contains(e.target))panel.open=false;});
  place();
  scope.add(()=>{panel.remove();button.hidden=false;});
}

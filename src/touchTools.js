import './touchTools.css';

export function mountTouchTools(controls,scope){
  const mobile=matchMedia('(pointer: coarse), (max-width: 660px)');
  const dock=document.createElement('div');
  dock.className='touch-tools';
  dock.hidden=true;
  dock.innerHTML='<button type="button" aria-controls="touch-tools-panel" aria-expanded="false">动作与外观</button><div id="touch-tools-panel" class="touch-tools-panel" role="group" aria-label="动作与外观"></div>';
  const toggle=dock.firstElementChild,panel=dock.lastElementChild;
  const anchors=controls.map(control=>{
    const anchor=document.createComment('original HUD position');
    control.before(anchor);
    return anchor;
  });
  const volume=document.querySelector('#volumePanel summary');
  document.body.append(dock);
  function open(value){
    dock.dataset.open=String(value);
    toggle.setAttribute('aria-expanded',String(value));
  }
  function place(){
    if(dock.hidden)return;
    const bottom=volume?.getBoundingClientRect().bottom||132;
    dock.style.setProperty('--tools-top',Math.round(bottom+8)+'px');
  }
  function adapt(){
    open(false);
    dock.hidden=!mobile.matches;
    document.body.classList.toggle('touch-tools-layout',mobile.matches);
    controls.forEach((control,i)=>{
      if(mobile.matches)panel.append(control);
      else anchors[i].after(control);
    });
    place();
  }
  toggle.onclick=()=>{place();open(dock.dataset.open!=='true');};
  scope.listen(dock,'click',event=>{
    if(event.target.closest('button')===toggle||!event.target.closest('button')||dock.dataset.open!=='true')return;
    open(false);
    if(!document.body.matches('.wardrobe-open,.player-photo-open')&&event.target.matches(':focus-visible'))toggle.focus();
  });
  const dismiss=event=>{if(!dock.contains(event.target))open(false);};
  scope.listen(document,'pointerdown',dismiss,true);
  scope.listen(document,'focusin',dismiss);
  scope.listen(dock,'keydown',event=>{
    if(event.key==='Escape'&&dock.dataset.open==='true'){
      event.preventDefault();open(false);toggle.focus();
    }
  });
  scope.listen(mobile,'change',adapt);
  scope.listen(window,'resize',place);
  if(volume)scope.observe(new ResizeObserver(place),volume);
  scope.add(()=>{
    document.body.classList.remove('touch-tools-layout');
    anchors.forEach((anchor,i)=>{
      if(controls[i].isConnected)anchor.after(controls[i]);
      anchor.remove();
    });
    dock.remove();
  });
  adapt();
}

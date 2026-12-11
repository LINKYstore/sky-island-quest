import './photoMode.css';

const poses=[['heart','比心'],['greet01','问候 01'],['greet04','问候 04'],['cheer','欢呼']];

export function mountPhotoMode(canvas,canOpen,stopMovement,scope){
  const button=document.createElement('button');
  button.className='photo-mode-toggle';
  button.textContent='旅拍';
  const panel=document.createElement('section');
  panel.className='photo-mode-controls';
  panel.setAttribute('aria-label','旅拍动作');
  panel.hidden=true;
  const controls=poses.map(([id,label])=>{
    const control=document.createElement('button');
    control.type='button';
    control.textContent=label;
    control.onclick=()=>select(id);
    panel.append(control);
    return control;
  });
  const capture=document.createElement('button');
  capture.textContent='拍照';
  capture.onclick=()=>{pending=true;};
  const exit=document.createElement('button');
  exit.textContent='退出旅拍';
  exit.onclick=()=>close();
  panel.append(capture,exit);
  document.body.append(button,panel);
  let motion='heart',pending=false;
  function select(next){
    motion=next;
    controls.forEach((control,index)=>control.setAttribute('aria-pressed',String(poses[index][0]===motion)));
  }
  function close(restoreFocus=true){
    if(panel.hidden)return;
    panel.hidden=true;
    pending=false;
    document.body.classList.remove('player-photo-open');
    if(restoreFocus){
      button.hidden=!canOpen();
      (button.closest('.touch-tools')?.firstElementChild??button).focus();
    }
  }
  button.onclick=()=>{
    if(!canOpen())return;
    stopMovement();
    panel.hidden=false;
    document.body.classList.add('player-photo-open');
    select('heart');
    controls[0].focus();
  };
  scope.listen(window,'keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden){event.preventDefault();close();}
  });
  scope.add(()=>{close(false);button.remove();panel.remove();});
  return {
    element:button,
    get open(){return !panel.hidden;},
    get motion(){return motion;},
    close,
    update(){button.hidden=!panel.hidden||!canOpen();},
    afterRender(){
      if(!pending)return;
      pending=false;
      canvas.toBlob(blob=>{
        if(!blob||!scope.active)return;
        const url=URL.createObjectURL(blob);
        const download=document.createElement('a');
        download.href=url;
        download.download='云岛寻迹-旅拍.png';
        download.click();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
      });
    }
  };
}

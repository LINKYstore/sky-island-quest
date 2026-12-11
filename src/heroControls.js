import {mountCapeThemePicker} from './utils/capeThemes.js';
import './heroControls.css';

const quickActions=[
  ['flight','起飞','F'],['dive','俯冲加速','X'],['jump','跳跃','Space'],
  ['heart','比心','1'],['greet01','挥手','2'],['cheer','欢呼','3'],['cast','星之光','4']
];
export const actionKeys={KeyF:'flight',KeyX:'dive',Digit1:'heart',Digit2:'greet01',Digit3:'cheer',Digit4:'cast'};

export function mountHeroActions(trigger,scope){
  const bar=document.createElement('div');
  bar.className='hero-actions';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','主角快捷动作');
  const buttons=new Map();
  for(const [id,label,key] of quickActions){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.title=label+' · '+key;
    button.setAttribute('aria-keyshortcuts',key);
    button.onclick=()=>{
      trigger(id);
      if(!button.matches(':focus-visible'))button.blur();
    };
    bar.append(button);
    buttons.set(id,button);
  }
  document.body.append(bar);
  scope.add(()=>bar.remove());
  const cast=buttons.get('cast'),defaultCastLabel=cast.textContent;
  let previous='',castPrompt=null;
  function setCastPrompt(label){
    if(castPrompt===label)return;
    castPrompt=label;
    cast.textContent=label??defaultCastLabel;
    cast.title=cast.textContent+' · '+cast.getAttribute('aria-keyshortcuts');
    cast.classList.toggle('prompted',label!==null);
    previous='';
  }
  function draw(visible,mode,inAir,emote,allowFlight){
    const signature=[visible,mode,inAir,emote,allowFlight].join('|');
    if(signature===previous)return;
    previous=signature;
    bar.hidden=!visible;
    const flight=buttons.get('flight'),dive=buttons.get('dive');
    flight.textContent=mode==='ground'?'起飞':mode==='landing'?'正在降落':'降落';
    flight.disabled=!allowFlight||mode==='landing';
    flight.setAttribute('aria-pressed',String(mode==='glide'||mode==='dive'));
    dive.disabled=!['glide','dive'].includes(mode);
    dive.setAttribute('aria-pressed',String(mode==='dive'));
    dive.textContent=mode==='dive'?'恢复滑翔':'俯冲加速';
    buttons.get('jump').disabled=inAir;
    for(const [id] of quickActions.slice(3)){
      buttons.get(id).disabled=inAir&&!(id==='cast'&&castPrompt!==null);
      buttons.get(id).setAttribute('aria-pressed',String(emote===id));
    }
  }
  return {draw,setCastPrompt,element:bar};
}

export function mountWardrobe(traveler,canOpen,onOpen,scope){
  const entry=document.createElement('button');
  entry.className='wardrobe-entry';
  entry.textContent='衣橱';
  entry.title='打开更衣室 · C';
  entry.setAttribute('aria-keyshortcuts','C');
  const panel=document.createElement('section');
  panel.className='wardrobe-panel';
  panel.hidden=true;
  panel.setAttribute('aria-label','主角更衣室');
  const header=document.createElement('div');
  const title=document.createElement('h2');
  title.textContent='更衣室';
  const closeButton=document.createElement('button');
  closeButton.textContent='关闭';
  closeButton.onclick=()=>close();
  header.append(title,closeButton);
  const outfit=document.createElement('select');
  outfit.setAttribute('aria-label','时装模型');
  for(const [id,label] of traveler.outfits)outfit.add(new Option(label,id));
  traveler.ready?.then(()=>{if(traveler.outfitId)outfit.value=traveler.outfitId;});
  const status=document.createElement('output');
  status.setAttribute('aria-live','polite');
  outfit.onchange=async()=>{
    outfit.disabled=true;
    status.textContent='正在载入时装';
    const loaded=await traveler.setOutfit(outfit.value);
    outfit.value=traveler.outfitId;
    status.textContent=loaded?'':'时装载入失败';
    outfit.disabled=false;
  };
  const hint=document.createElement('p');
  hint.textContent='左右拖动旋转角色';
  panel.append(header,outfit,status,hint);
  document.body.append(entry,panel);
  const setTheme=Object.assign(id=>traveler.setCapeTheme(id),{current:()=>traveler.capeTheme});
  const themePicker=mountCapeThemePicker(setTheme,scope);
  function close(restoreFocus=true){
    if(panel.hidden)return;
    panel.hidden=true;
    document.body.classList.remove('wardrobe-open');
    document.body.append(themePicker);
    if(restoreFocus)(entry.closest('.touch-tools')?.firstElementChild??entry).focus();
  }
  function toggle(){
    if(!panel.hidden){close();return;}
    if(!canOpen())return;
    onOpen();
    panel.hidden=false;
    document.body.classList.add('wardrobe-open');
    panel.insertBefore(themePicker,hint);
    outfit.focus();
  }
  entry.onclick=toggle;
  scope.listen(window,'keydown',event=>{
    if(event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.target instanceof HTMLElement&&event.target.matches('input,textarea,[contenteditable]'))return;
    if(event.code==='KeyC'){event.preventDefault();toggle();}
    if(event.code==='Escape'&&!panel.hidden){event.preventDefault();close();}
  });
  scope.add(()=>{close(false);entry.remove();panel.remove();});
  return {element:entry,get open(){return !panel.hidden;}, close, update(){entry.hidden=panel.hidden&&!canOpen();}};
}

export function readVolume(key,fallback){
  try{
    const value=localStorage.getItem('sky-island-quest:volume:'+key);
    if(value!==null && value.trim() && Number.isFinite(Number(value)))return Math.max(0,Math.min(1,Number(value)));
  }catch{}
  return fallback;
}
export function volumeSlider(parent,key,title,value,apply){
  const label=document.createElement('label'),range=document.createElement('input'),output=document.createElement('output');
  range.type='range';range.min=0;range.max=100;range.step=.1;range.value=(value*100).toFixed(1);
  range.setAttribute('aria-label',title+'音量');
  output.textContent=range.value+'%';
  range.oninput=()=>{
    const v=Number(range.value)/100;apply(v);output.textContent=range.value+'%';
    try{localStorage.setItem('sky-island-quest:volume:'+key,v);}catch{}
  };
  label.append(title,range,output);parent.append(label);
}

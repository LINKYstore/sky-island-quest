/** Rasterize thin strokes once per line into softly glowing grains. */
export function photonWords(host,text){
  host.setAttribute('aria-label',text);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const lines=text.split(/\r?\n/).flatMap(row=>row.match(/.{1,20}/gu)||['']);
  ctx.font='300 48px "Microsoft YaHei Light","Microsoft YaHei",sans-serif';
  canvas.width=Math.ceil(Math.max(...lines.map(v=>ctx.measureText(v).width)))+18;
  canvas.height=lines.length*64+8;
  ctx.font='300 48px "Microsoft YaHei Light","Microsoft YaHei",sans-serif';
  ctx.textAlign='center';ctx.fillStyle='white';
  lines.forEach((s,i)=>ctx.fillText(s,canvas.width/2,50+i*64));
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff0cf';
  for(let y=0;y<canvas.height;y+=2)for(let x=0;x<canvas.width;x+=2){
    const alpha=pixels[(y*canvas.width+x)*4+3]/255;
    if(alpha<.08)continue;
    ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(x,y,.99,0,2*Math.PI);ctx.fill();
  }
  canvas.style.cssText='width:'+canvas.width/2+'px;max-width:100%;height:auto;vertical-align:middle;filter:drop-shadow(0 1px 2px #292a39) drop-shadow(0 0 3px #ffe5b477)';
  host.replaceChildren(canvas);
}

export function makePhotonDialogue(host,scope,changed='morning-dialogue-changed'){
  const words=document.createElement('div');
  const confirm=document.createElement('button');
  confirm.type='button';
  confirm.className='dialogue-confirm';
  confirm.textContent='确定';
  host.append(words,confirm);
  host.hidden=true;
  let onConfirm,current;
  function refresh(){
    if(!host.hidden && typeof current==='function')photonWords(words,current());
  }
  scope?.listen(window,changed,refresh);
  function hide(){
    host.hidden=true;
    onConfirm=undefined;
  }
  confirm.onclick=()=>{
    const next=onConfirm;
    hide();
    next?.();
  };
  function display(text,next){
    onConfirm=next;
    current=text;
    photonWords(words,typeof text==='function'?text():text);
    host.hidden=false;
  }
  return {
    get open(){return !host.hidden;},
    show(text,next){
      if(!confirm.parentNode)host.append(confirm);
      display(text,next);
      if(next)confirm.focus({preventScroll:true});
    },
    caption(text){confirm.remove();display(text);},
    hide
  };
}

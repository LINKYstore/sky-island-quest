import {sound} from '../audio.js';
import './mirrorProof.css';

const goal='核心目标：证明奇函数 ⇔ 证明 f(−x) = −f(x)';
const names=['总目标','倒数差型','先写定义域','代入与变形','锁定结论'];
const branch=Array.from({length:180},(_,i)=>{
  const x=.29+3.25*i/179;
  return (i?'L':'M')+(x*36).toFixed(2)+' '+(-(x-1/x)*36).toFixed(2);
}).join(' ');

function graph(domain=false){
  return `<svg class="mp-graph" viewBox="-175 -128 350 256" role="img" aria-label="${domain?'原点排除。左、右两侧无限延伸，对称。':'倒数差图像，右支绕 O 旋转半周与左支重合。'}">
    <path class="mp-axis" d="M-158 0H158m-8 -4 8 4 -8 4 M-158 0l8 -4m-8 4 8 4 M0 111V-111l-4 8m4-8 4 8"/>
    <text x="163" y="15">x</text><text x="12" y="-101">y</text><text x="13" y="17">O</text>
    ${domain?`<g class="mp-rays"><path pathLength="1" d="M-9 0H-150"/><path pathLength="1" d="M9 0H150"/></g>
      <circle r="7" class="mp-hole"/><circle r="10" class="mp-ring"/><text class="mp-forbidden" y="51">x ≠ 0</text>`
      :`<path class="mp-curve" d="${branch}"/><path class="mp-curve mp-left" transform="rotate(180)" d="${branch}"/>
      <path class="mp-curve mp-orbit" d="${branch}"/><path class="mp-track" pathLength="1" d="M52 -22A56 56 0 0 1 -52 22"/>
      <circle class="mp-ring" r="12"/>`}
  </svg>`;
}

const frac=(bottom,klass='')=>`<span class="mp-frac ${klass}"><span>1</span><span>${bottom}</span></span>`;
const equation=(sub)=>[
  '② f(−x) = <mark class="mp-replace">(−x)</mark> <mark class="mp-minus">−</mark> '+frac('<mark class="mp-replace">(<span class="mp-minus">−</span>x)</mark>'),
  '= −x <mark class="mp-plus">+</mark> '+frac('x'),
  '= <mark class="mp-extract">−</mark><mark class="mp-lparen">(</mark>x − '+frac('x')+'<mark class="mp-rparen">)</mark>'
][sub];

function stage(step){
  switch(step){
    case 0:return `<h3 class="mp-hero">${goal}</h3><p class="mp-caption">只要把 f(−x) 一步步变形，最终凑出 −f(x) 的模样，证明就成功了！</p>
      <p class="mp-note">先验证定义域关于原点对称，再证明这个等式。</p>`;
    case 1:return `<h3 class="mp-medal">母型识别：<strong>倒数差</strong>型（x − 1/x）</h3>${graph()}
      <p class="mp-caption">右支绕原点旋转 180° 与左支重合。倒数差由 x 减去它的倒数 1/x 得到。</p>`;
    case 2:return `<h3 class="mp-alert">⚠ 考场铁律：证明奇偶性，绝对不能漏掉先写定义域！</h3>${graph(true)}
      <p class="mp-domain"><span>① 定义域 D = (−∞, 0) ∪ (0, +∞)</span><span>（x ≠ 0），关于原点对称</span></p>`;
    case 3:return `<h3>② 对任意 x ∈ D，代入 −x</h3><p class="mp-note">由定义域对称可知 −x ∈ D。</p>
      <div class="mp-live" aria-live="polite"></div><div class="mp-rows"></div>`;
    default:return `<h3 class="mp-medal">${goal}</h3>
      <div class="mp-final" aria-label="f(−x) 等于负 f(x)">f(−x) = −<span class="mp-morph"><span>(x − 1/x)</span><strong>f(x)</strong></span></div>
      <p class="mp-stamp">结论达成：f(−x) = −f(x)，故 f(x) = x − 1/x 为奇函数！</p>`;
  }
}

export function mountMirrorProof(dialog,replay,scope,onConclusion){
  dialog.classList.add('mirror-proof');
  const section=dialog.querySelector('section'), footer=dialog.querySelector('footer');
  const nav=document.createElement('nav');
  nav.setAttribute('aria-label','证明分镜');
  dialog.insertBefore(nav,section);
  const steps=names.map((name,i)=>{
    const button=document.createElement('button');button.type='button';button.textContent=(i+1)+'. '+name;
    nav.append(button);return button;
  });
  const previous=document.createElement('button'), next=document.createElement('button');
  previous.type=next.type='button';
  previous.textContent='上一步';next.textContent='下一步';
  footer.prepend(previous,next);replay.textContent='从头看';
  let current=0,algebraLine=0;
  const pending=new Set();
  function later(ms,fn){
    const id=window.setTimeout(()=>{
      pending.delete(id);if(dialog.open)fn();
    },ms);
    pending.add(id);
  }
  function stop(){for(const id of pending)clearTimeout(id);pending.clear();}
  function mergeSigns(rows,destination){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const bounds=rows.getBoundingClientRect();
    const end=destination.getBoundingClientRect();
    const center=rect=>[rect.left+rect.width/2,rect.top+rect.height/2];
    const [toX,toY]=center(end);
    rows.querySelectorAll('.mp-row-0 .mp-minus').forEach((source,i)=>{
      const [x,y]=center(source.getBoundingClientRect());
      const glyph=document.createElement('span');
      glyph.className='mp-sign-flight';glyph.setAttribute('aria-hidden','true');glyph.textContent='−';
      glyph.style.left=(x-bounds.left)+'px';glyph.style.top=(y-bounds.top)+'px';
      rows.append(glyph);
      const dx=toX-x,dy=toY-y,bend=i?23:-23;
      glyph.animate([
        {transform:'translate(-50%,-50%)',opacity:1},
        {transform:`translate(calc(-50% + ${dx*.5+bend}px),calc(-50% + ${dy*.45-16}px))`,opacity:1},
        {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.55)`,opacity:0}
      ],{duration:900,easing:'cubic-bezier(.35,0,.2,1)'}).onfinish=()=>glyph.remove();
    });
  }
  scope.add(stop);
  function show(step){
    stop();current=step;dialog.scrollTop=0;
    section.dataset.step=String(step+1);section.innerHTML=stage(step);
    steps.forEach((button,i)=>button.setAttribute('aria-current',i===step?'step':'false'));
    previous.disabled=step===0;next.disabled=step===4;
    next.textContent='下一步';
    sound(step===4?'success':'catBell');
    if(step===1)later(2750,()=>sound('heart'));
    if(step===2)later(1850,()=>sound('wing'));
    if(step===4)later(2900,onConclusion);
    if(step===3){
      section.querySelector('.mp-rows').innerHTML='<div class="mp-original">f(x) = <mark>x</mark> − 1/<mark>x</mark></div>';
      algebraLine=0;showAlgebraLine();
    }
  }
  function showAlgebraLine(){
    const i=algebraLine++;
    const rows=section.querySelector('.mp-rows'), note=section.querySelector('.mp-live');
    const captions=['每一个 x 都替换成带括号的 (−x)。','负负得正，这里最容易写错！','把负号提到括号外，括号内两项都变号。'];
    const row=document.createElement('div');row.className='mp-row mp-row-'+i;
    row.innerHTML=equation(i);
    row.insertAdjacentHTML('beforeend','<span class="mp-dust" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>');
    rows.append(row);note.textContent=captions[i];
    if(i===1){mergeSigns(rows,row.querySelector('.mp-plus'));later(920,()=>sound('heart'));}
    sound(i===1?'wing':'catBell');
    next.textContent=algebraLine<3?'下一行':'下一步';
  }
  steps.forEach((button,i)=>scope.listen(button,'click',()=>show(i)));
  scope.listen(previous,'click',()=>show(current-1));
  scope.listen(next,'click',()=>{
    if(current===3&&algebraLine<3)showAlgebraLine();
    else show(current+1);
  });
  scope.listen(replay,'click',()=>play());
  function play(){dialog.querySelector('.celebration')?.remove();show(0);}
  return {play,stop};
}

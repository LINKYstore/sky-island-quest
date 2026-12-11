import {sound} from '../audio.js';
import {xCatToken} from './xCatToken.js';
import './mirrorAtlas.css';

const cat=xCatToken();
const negCat=xCatToken({negative:true,mirror:true});
const reciprocal=x=>`<span class="atlas-fraction"><span>1</span><span>${x}</span></span>`;
const exponent=(x,sign='')=>`2<sup>${sign}${x}</sup>`;
const absolute=x=>`<span class="atlas-abs"><span aria-hidden="true">|</span>${x}<span aria-hidden="true">|</span></span>`;
const families=[
  {title:'奇函数', rule:'绕原点旋转 180° 重合', cards:[
    {name:'奇次幂',formula:'f(x) = x³',expression:x=>x+'<sup>3</sup>',fn:x=>x**3,scale:6},
    {name:'倒数差',formula:'f(x) = x − 1/x',expression:x=>x+' − '+reciprocal(x),fn:x=>x-1/x,scale:12,gap:.035,target:true},
    {name:'指数差',formula:'f(x) = 2ˣ − 2⁻ˣ',expression:x=>exponent(x)+' − '+exponent(x,'−'),fn:x=>2**x-2**(-x),scale:11}
  ]},
  {title:'偶函数', rule:'沿 y 轴对折重合', cards:[
    {name:'偶次幂',formula:'f(x) = x²',expression:x=>x+'<sup>2</sup>',fn:x=>x*x,scale:9},
    {name:'绝对值',formula:'f(x) = |x|',expression:absolute,fn:Math.abs,scale:17},
    {name:'指数和',formula:'f(x) = 2ˣ + 2⁻ˣ',expression:x=>exponent(x)+' + '+exponent(x,'−'),fn:x=>2**x+2**(-x),scale:8}
  ]}
];

function branch(card,side){
  return Array.from({length:120},(_,i)=>{
    const x=side*((card.gap??0)+(2.45-(card.gap??0))*i/119);
    return (i?'L':'M')+(x*28).toFixed(2)+' '+(-card.fn(x)*card.scale).toFixed(2);
  }).join(' ');
}

export function mountMirrorAtlas(scope,{onBegin,onOpen,canOpen}){
  const dialog=document.createElement('dialog');
  dialog.className='mirror-atlas';
  dialog.setAttribute('aria-labelledby','mirror-atlas-title');
  dialog.innerHTML=`
    <header><h2 id="mirror-atlas-title">星光镜像图鉴</h2><p>奇偶函数母型 · 点击卡片，观察式子与图形如何对应</p></header>
    <div class="atlas-columns"></div>
    <aside><strong>奇 ± 奇 = 奇 ｜ 偶 ± 偶 = 偶 ｜ 奇 ± 偶 = 非奇非偶</strong>
      <span>在共同的对称定义域上，${cat} 和 ${reciprocal(cat)} 都是奇函数，所以 ${cat} − ${reciprocal(cat)} 是奇函数。最后一条适用于奇、偶两部分均非零的情形。</span></aside>
    <footer><a href="?level=4&preview=parity">打开完整奇偶动画实验室 ↗</a><button type="button" class="atlas-confirm">记住了，进入霞谷圣殿开始证明</button></footer>`;
  document.body.append(dialog);
  scope.add(()=>dialog.remove());
  const columns=dialog.querySelector('.atlas-columns');
  const confirm=dialog.querySelector('.atlas-confirm');
  const rewatch=document.createElement('button');
  rewatch.type='button';rewatch.className='atlas-entry';
  rewatch.textContent='📖 奇偶图鉴';
  document.querySelector('.heading').append(rewatch);
  scope.add(()=>rewatch.remove());

  let opening=false,closing=false,active;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  for(const [index,family] of families.entries()){
    const odd=index===0;
    const symmetry=`${odd?'−':''}f(${cat})`;
    const identity=`f(${xCatToken({negative:true})}) = ${symmetry}`;
    const section=document.createElement('section');
    section.innerHTML=`<h3>${family.title}</h3><p>${family.rule} · <span class="atlas-identity">${identity}</span></p>`;
    columns.append(section);
    for(const card of family.cards){
      const button=document.createElement('button');button.type='button';
      button.className='atlas-card';button.dataset.odd=String(odd);
      const action=odd?'绕原点旋转 180°':'沿 y 轴对折';
      button.setAttribute('aria-label',card.formula+'，'+(card.target?'本关目标，':'')+action);
      const right=branch(card,1);
      button.innerHTML=`
        <span><small>${card.name}</small><b class="atlas-formula">
          <span class="atlas-normal">f(${cat}) = ${card.expression(cat)}</span>
          <span class="atlas-reflected">f(${negCat}) = ${card.expression('('+negCat+')')}</span>
        </b>${card.target?'<em>✦ 本关目标</em>':''}</span>
        <svg class="atlas-graph" viewBox="-82 -52 164 104" aria-hidden="true">
          <path class="atlas-axes" d="M-78 0H78 M0 -48V48"/>
          ${card.gap?'':'<circle r="1.6" class="atlas-origin"/>'}
          <path class="atlas-left" d="${branch(card,-1)}"/>
          <path class="atlas-ghost" d="${right}"/>
          <path class="atlas-right" d="${right}"/>
          <path class="atlas-stars" d="M-65 -34v8m-4 -4h8 M63 27v6m-3 -3h6"/>
          <circle class="atlas-wave" cx="-26" r="16"/>
        </svg>
        <span class="atlas-substitution" aria-live="polite">代入后：<span>f(${negCat}) = ${card.expression('('+negCat+')')}</span> <span>= ${symmetry}</span></span>`;
      if(card.target)button.classList.add('atlas-target');
      section.append(button);
      scope.listen(button,'click',()=>{
        active?.classList.remove('atlas-active');
        button.classList.remove('atlas-active');
        void button.offsetWidth;
        active=button;button.classList.add('atlas-active');
        sound('catBell');
        const run=String(performance.now());button.dataset.run=run;
        scope.timeout(()=>{if(active===button&&dialog.open&&button.dataset.run===run)sound('heart');},reduced.matches?0:1250);
      });
    }
  }

  function show(intro=false){
    if(dialog.open)return;
    opening=intro;closing=false;
    dialog.classList.remove('atlas-closing');
    confirm.textContent=intro?'记住了，进入霞谷圣殿开始证明':'合上图鉴，继续证明';
    onOpen();
    dialog.showModal();
  }
  function finish(){
    if(closing)return;
    closing=true;sound('wing');
    dialog.classList.add('atlas-closing');
    scope.timeout(()=>{
      dialog.close();
      active?.classList.remove('atlas-active');active=undefined;
      if(opening){onBegin();opening=false;}
      else rewatch.focus({preventScroll:true});
    },reduced.matches?0:340);
  }
  scope.listen(confirm,'click',finish);
  scope.listen(dialog,'cancel',event=>{event.preventDefault();finish();});
  scope.listen(rewatch,'click',()=>{if(canOpen()){sound('catBell');show();}});
  return {show,get open(){return dialog.open;}};
}

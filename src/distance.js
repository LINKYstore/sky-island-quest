import {center,radius,left,right} from './forest.js';

export function distanceArtwork(){
  const at=n=>330+(n-center)*46;
  const ticks=Array.from({length:13},(_,i)=>{
    const n=left-1+i;
    return `<g transform="translate(${at(n)} 281)"><path d="M0 -6V8"/><text y="35" font-size="20">${n}</text></g>`;
  }).join('');
  return `<svg class="distance" viewBox="0 0 660 470" role="img" aria-label="到4的距离不超过5，包含负一和九两个端点">
    <g class="sun shine" font-size="38"><text x="279" y="60" class="oldAbs">|4 − x|</text><text x="279" y="60" class="newAbs">|x − 4|</text><text x="391" y="60">≤ 5</text></g>
    <text class="appear" style="--delay:1s" x="330" y="107" font-size="25">你（x）与先祖（4）之间的距离 ≤ 5 步</text>
    <text class="caption appear" style="--delay:1.42s" x="330" y="143">用距离法秒杀，彻底无视负号移项变号陷阱！</text>
    <g class="appear" style="--delay:1.8s"><path d="M32 281H630l-9 -6m9 6-9 6"/>${ticks}</g>
    <g class="sun shine">
      <circle class="appear" style="--delay:2s" cx="330" cy="281" r="9"/>
      <text class="appear caption" style="--delay:2s" x="330" y="214">先祖 · 4</text>
      ${[left,right].map(n=>`<g>
        <path class="measure" pathLength="1" d="M330 257H${at(n)}V275"/>
        <text class="calc" x="${(330+at(n))/2}" y="236" font-size="24">4 ${n<center?'−':'+'} ${radius} = ${n}</text>
        <circle class="endpoint" cx="${at(n)}" cy="281" r="9"/>
      </g>`).join('')}
      <path class="safe" d="M100 281H560"/>
      <ellipse class="echo" cx="330" cy="281" rx="230" ry="17"/>
    </g>
    <text class="caption appear" style="--delay:4.4s" x="330" y="369">距离可以等于 5，两端都用实心点</text>
    <text class="answer sun" style="animation-delay:5.5s" x="330" y="433" font-size="45">[−1, 9]</text>
  </svg>`;
}

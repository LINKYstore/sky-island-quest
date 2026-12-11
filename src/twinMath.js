export function twinArtwork(){
  const ticks=Array.from({length:6},(_,i)=>`<text x="${80+100*i}" y="306" font-size="18">${i-3}</text>`).join('');
  return `<svg class="twinMath" viewBox="0 0 660 612" role="img" aria-label="因式分解，得到开口向上的二次函数，负值在负二和一之间">
    <text x="330" y="38">x² + x − 2 &lt; 0</text>
    
    
    
    <g class="appear caption" style="--delay:1.25s">
      <text x="330" y="82">(x + 2)(x − 1) &lt; 0</text>
      <text x="330" y="108">两因式异号时，乘积小于零</text>
    </g>
    <g class="sun shine">
      <path class="ray" pathLength="1" d="M319 56 Q176 62 180 133 M207 56 Q484 56 480 133"/>
      <g class="appear" style="--delay:2.35s"><text x="180" y="159">x₁ = −2</text><text x="480" y="159">x₂ = 1</text></g>
    </g>
    <g class="appear" style="--delay:2.85s">
      <path d="M36 280H624l-9 -5m9 5-9 5M380 356V180l-5 9m5-9 5 9"/>
      ${ticks}
      <text x="636" y="287" font-size="20">x</text>
      <text x="272" y="205" font-size="21">y = (x − 1)(x + 2)</text>
    </g>
    <g class="sun shine">
      <path class="curve" pathLength="1" d="M80 184 Q330 484 580 184"/>
      <path class="negative" d="M180 280 Q330 388 480 280Z"/>
      <g class="appear" style="--delay:3.35s"><circle cx="180" cy="280" r="8"/><circle cx="480" cy="280" r="8"/></g>
    </g>
    <text class="caption appear" style="--delay:3.45s" x="330" y="375">严格小于零，两端乘积为零，都不取</text>
    <text class="caption sun appear" style="--delay:5.2s" x="330" y="405">对照：√(2 − x − x²) 允许根号内为零，定义域为 [−2, 1]</text>
    <text class="answer sun" style="animation-delay:5.85s" x="330" y="460" font-size="42">(−2, 1)</text>
    <g class="appear caption" style="--delay:5.85s">
      <rect x="34" y="482" width="592" height="120" rx="15" fill="#263943" stroke="#ac9674"/>
      <text class="sun" x="330" y="510">【括号取舍铁律】</text>
      <text x="330" y="545">右边是 0 留括号，右边非 0 拆括号。</text>
    </g>
  </svg>`;
}

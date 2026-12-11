function card(right) {
  const x = right ? 490 : 170;
  return `<g transform="translate(${x} 172)" class="${right?'sun':'ruby'}">
    <rect class="appear" style="--delay:.85s" x="-148" y="-59" width="296" height="123" rx="18"/>
    <text class="caption appear" style="--delay:1s" y="-31">${right?'安全边界':'红石禁区'}</text>
    <g class="appear" style="--delay:1.05s">
      <g class="${right?'swap':''}">
        <text x="-76" y="24">${right?'2':'x'}</text>
        <text x="18" y="24">${right?'≥':'≠'}</text>
        <text class="zero" x="84" y="24">0</text>
        <path class="arc" pathLength="1" d="M-32 14 Q25 -64 84 14"/>
        <g class="fly"><text class="before" x="-32" y="24">${right?'−x':'+1'}</text>
        <text class="after" x="-32" y="24">${right?'<tspan class=plus>+</tspan>x':'−1'}</text></g>
      </g>
      ${right?'<text class="turn" y="24">x ≤ 2</text>':''}
    </g></g>`;
}

export function bridgeArtwork() {
  const ticks = Array.from({length:7},(_,i)=>`<g transform="translate(${90+i*80} 340)"><path d="M0 -6V8"/><text y="34" font-size="21">${i-3}</text></g>`).join('');
  return `<svg viewBox="0 0 660 565" role="img" aria-label="分母不能为零，得到 x 不等于负一。根号内非负，得到二大于等于 x，即 x 小于等于二。取交集，负一排除用圆括号，二包含用中括号。">
    <text x="207" y="54">y =</text><text x="291" y="33">1</text>
    <path d="M246 42H336 M390 43l8 12 9 -30H501"/>
    <text x="291" y="73" class="ruby shine">x + 1</text>
    <text x="362" y="54">+</text><text x="454" y="55" class="sun shine">2 − x</text>
    <text x="291" y="73" class="ruby split" style="--dx:-151px;--dy:123px">x + 1</text>
    <text x="454" y="55" class="sun split" style="--dx:-18px;--dy:141px">2 − x</text>
    ${card(false)}${card(true)}
    <text class="caption appear" x="330" y="269" style="--delay:2.65s">−x 搬家到右边变正号，不用乘除负数也不会错啦！</text>
    <g class="appear" style="--delay:4s">
      <text class="sun caption" x="490" y="298">2 可取 · 实心落脚石</text>
      <path d="M35 340H624l-9 -6m9 6-9 6"/>${ticks}
      <text x="40" y="374" font-size="20">−∞</text>
      <g class="sun shine">
        <circle class="appear" style="--delay:4.15s" cx="490" cy="340" r="8"/>
        <path class="beam" d="M490 340H35" pathLength="1"/>
        <path class="bridge" pathLength="1" d="M222 340 Q250 285 278 340"/>
      </g>
      <circle class="drop" cx="250" cy="340" r="10"/>
    </g>
    <g class="ruby shine appear" style="--delay:5.92s" font-size="39">
      <text x="229" y="351">)</text><text x="271" y="351">(</text>
    </g>
    <text class="ruby caption appear" style="--delay:6.15s" x="330" y="407">不带等号空心圈，圆括号 ( ) 止步门前（不等于）</text>
    <g class="sun shine gateBrick"><path d="M481 350H505V330H481Z" style="fill:currentColor"/></g>
    <path class="sun shine gateLatch" pathLength="1" d="M501 322H514V358H501"/>
    <text class="sun caption appear" style="--delay:7.45s" x="330" y="440">自带等号 = 实心点，中括号 [ ] 把边界收进来（可等于）</text>
    <text class="caption appear" style="--delay:8.6s" x="330" y="475">−∞ 和 +∞ 永远取不到，只用圆括号 ( 或 )</text>
    <g class="answer sun" style="animation-delay:9.8s" font-size="39">
      <text x="468" y="536" style="text-anchor:end">(−∞, −1) ∪ (−1, 2</text>
      <text class="lastBracket" x="477" y="536">]</text>
    </g>
  </svg>`;
}


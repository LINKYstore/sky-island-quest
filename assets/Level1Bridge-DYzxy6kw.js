import{Pt as e,Rt as t,U as n,s as r,vt as i,yr as a}from"./three-core-D1zJm8H2.js";import{mountLevel as o,n as s,r as c,t as l}from"./levelRuntime-DohYEyZB.js";function u(o,u,{routes:d,circle:f,glow:p,mesh:m,stoneShape:h,stone:g,dark:_,gold:v,brightGold:y,random:b,tube:x}){let S=[],C=s(-1),w=[],T=new n;o.add(T),T.visible=!1;let E=f(o,1,p(`#ffe6a8`,3.2),0,.18,C);E.material.transparent=!0,E.material.depthWrite=!1,E.visible=!1;let D=!1,O=!1,k=null,A={supports(e,t){return Math.abs(e)<1.79&&t<=-5&&t>=s(2)-.05&&(O||Math.abs(t-C)>=2)},reconnect(){O||(D=!0)}};function j(e){if(!D)return;k??=e;let t=e-k;if(w.forEach((e,n)=>{let r=i.smoothstep(t,n*.13,.78+n*.13);e.visible=r>0,e.position.y=-.62-3.8*(1-r),e.rotation.x=(n%2?1:-1)*.48*(1-r)}),t<1.17)return;O=!0,T.visible=!0;let n=Math.min(1,(t-1.17)/.63);E.visible=n<1,E.scale.setScalar(.48+3.5*n),E.material.opacity=(1-n)*.92,n===1&&(D=!1)}for(let e=-3;e<=4;e++){let t=s(e);if(e<=2){for(let n=0;n<(e===2?2:4);n++){let r=m(o,h(3.85,1.25,.48,.14),e===-1?_:g,(b()-.5)*.15,-.62,t+1.47-n*.98,!0);e===-1&&(w.push(r),r.visible=!1),e===2&&S.push(r),r.rotation.y=(b()-.5)*.12}for(let n of[-1.38,1.38])m(e===-1?T:o,new r(.025,.015,e===-1?2.45:3.74),e===-1?p(`#fa6365`):v,n,.035,t);m(e===-1?T:o,new r(.55,.01,.034),v,1.12,.04,t)}u(e<0?`−`+Math.abs(e):String(e),new a(e>2?2.5:1.13,e>2?.12:.32,t),`tick`,e>2?`#f6e2cb`:void 0)}let M=new n;M.position.set(0,.77,s(-1)),o.add(M);let N=p(`#ff403e`,2.6),P=l(.75);M.add(P);let F=Array.from({length:3},()=>{let e=N.clone();return e.transparent=!0,e.depthWrite=!1,f(o,1,e,0,.08,s(-1))});u(`−1 · 红石禁区`,new a(0,2.5,s(-1)),`portal`,`#ffb1a4`);let I=new n,L=s(2);I.position.z=L,o.add(I);let R=e=>Array.from({length:17},(t,n)=>{let r=Math.PI*n/16;return new a(Math.cos(r)*(1.5+e),2.05+Math.sin(r)*(2.15+e),0)});for(let e of[-1.52,1.52])m(I,h(1.22,1,.28,.1),g,e,-.02,0,!0),m(I,h(.52,.55,2.05,.12),g,e,.15,0,!0),m(I,new r(.065,1.85,.07),y,e,1.16,.29);x(I,R(0),.16,g),x(I,R(.115).map(e=>e.setZ(.14)),.045,y),x(I,R(.39).map(e=>e.setZ(.04)),.033,v);let z=m(I,new e(.26),y,0,4.72,0);z.scale.y=1.55,u(`2 · 光翼终点`,new a(0,5.45,L),`portal`,`#ffe2a2`);let B=c({transparent:!0,side:2,depthWrite:!1,blending:2,uniforms:{time:{value:0}},vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float time;varying vec2 st;void main(){vec2 p=st*2.-1.;float edge=pow(max(0.,1.-abs(p.x)),1.7);float rays=.52+.24*sin(st.x*55.+sin(st.y*8.-time*2.))+.19*sin(st.x*120.+time);float end=smoothstep(1.,.49,st.y);gl_FragColor=vec4(2.1,1.2,.31,edge*rays*end*.49);}`});m(I,new t(2.9,11),B,0,5.52,.04);let V=d.map((t,r)=>{let i=new n;o.add(i),i.visible=!1;let c=p(t.color,2.15),l=s(-3)+.9,u=s(2),d=s(-1),f=r===1?[[l,u]]:[[l,d+1.8],[d-1.8,u+(r===2?.55:0)]];for(let[t,n]of f){x(i,[new a(0,.16,t),new a(0,.19,(t+n)*.5),new a(0,.16,n)],.032,c,16);for(let r=t;r>n;r-=.62)m(i,new e(.047),c,0,.19,r)}return i});return{bridge:A,endSlabs:S,rock:M,update(e,t){j(e),P.rotation.set(e*.65,e*.92,.21),P.position.y=Math.sin(e*2)*.13,F.forEach((t,n)=>{let r=(e*.74+n/3)%1;t.visible=M.visible,t.scale.setScalar(.54+r*1.6),t.material.opacity=(1-r)*.75}),B.uniforms.time.value=e,V.forEach((e,n)=>{e.visible=n===t}),z.rotation.y=e*.6}}}function d(e){return`<g transform="translate(${e?490:170} 172)" class="${e?`sun`:`ruby`}">
    <rect class="appear" style="--delay:.85s" x="-148" y="-59" width="296" height="123" rx="18"/>
    <text class="caption appear" style="--delay:1s" y="-31">${e?`安全边界`:`红石禁区`}</text>
    <g class="appear" style="--delay:1.05s">
      <g class="${e?`swap`:``}">
        <text x="-76" y="24">${e?`2`:`x`}</text>
        <text x="18" y="24">${e?`≥`:`≠`}</text>
        <text class="zero" x="84" y="24">0</text>
        <path class="arc" pathLength="1" d="M-32 14 Q25 -64 84 14"/>
        <g class="fly"><text class="before" x="-32" y="24">${e?`−x`:`+1`}</text>
        <text class="after" x="-32" y="24">${e?`<tspan class=plus>+</tspan>x`:`−1`}</text></g>
      </g>
      ${e?`<text class="turn" y="24">x ≤ 2</text>`:``}
    </g></g>`}function f(){let e=Array.from({length:7},(e,t)=>`<g transform="translate(${90+t*80} 340)"><path d="M0 -6V8"/><text y="34" font-size="21">${t-3}</text></g>`).join(``);return`<svg viewBox="0 0 660 565" role="img" aria-label="分母不能为零，得到 x 不等于负一。根号内非负，得到二大于等于 x，即 x 小于等于二。取交集，负一排除用圆括号，二包含用中括号。">
    <text x="207" y="54">y =</text><text x="291" y="33">1</text>
    <path d="M246 42H336 M390 43l8 12 9 -30H501"/>
    <text x="291" y="73" class="ruby shine">x + 1</text>
    <text x="362" y="54">+</text><text x="454" y="55" class="sun shine">2 − x</text>
    <text x="291" y="73" class="ruby split" style="--dx:-151px;--dy:123px">x + 1</text>
    <text x="454" y="55" class="sun split" style="--dx:-18px;--dy:141px">2 − x</text>
    ${d(!1)}${d(!0)}
    <text class="caption appear" x="330" y="269" style="--delay:2.65s">−x 搬家到右边变正号，不用乘除负数也不会错啦！</text>
    <g class="appear" style="--delay:4s">
      <text class="sun caption" x="490" y="298">2 可取 · 实心落脚石</text>
      <path d="M35 340H624l-9 -6m9 6-9 6"/>${e}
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
  </svg>`}var p=`(−∞, −1) ∪ (−1, 2]`,m=[{from:1,to:[-3,7.1],copy:`x + 1`,result:`x + 1 ≠ 0`,prompt:`按住 (x + 1)，往下拖到第二行左侧`,ask:`分母必须满足什么条件？`,answers:[`≠ 0`,`= 0`],error:`分母不能为 0，否则分式没有意义。`},{from:3,to:[3,7.1],copy:`2 − x`,result:`2 − x ≥ 0`,prompt:`把 (2 − x) 拖到第二行右侧`,ask:`根号里面能等于 0 吗？`,answers:[`≥ 0`,`> 0`],error:`√0 = 0，根号里面可以等于 0，别漏掉等号。`},{from:4,to:[-3,5.35],copy:`x + 1 ≠ 0`,result:`x ≠ −1`,prompt:`把 x + 1 ≠ 0 拖到第三行左侧`,ask:`两边同时减 1，禁区在哪里？`,answers:[`+1 移项变 −1，x ≠ −1`,`x ≠ 1`],error:`两边同时减 1，右边是 0 − 1 = −1。`},{from:5,to:[3,5.35],copy:`2 − x ≥ 0`,result:`x ≤ 2`,prompt:`把 2 − x ≥ 0 拖到第三行右侧`,ask:`两边同时加 x，飞行极限是多少？`,answers:[`2 ≥ x，即 x ≤ 2`,`x ≥ 2`],error:`2 ≥ x 表示 x 不超过 2。交换左右两边，符号也要转向。`},{from:6,to:[0,3.6],copy:`x ≠ −1`,prompt:`把 x ≠ −1 拖到第四行中央，留下禁区`},{from:7,to:[0,3.6],copy:`x ≤ 2`,result:p,prompt:`再把 x ≤ 2 拖到同一处，合并两个条件`,ask:`哪条航线排除 −1，同时包含 2？`,answers:[p,`(−∞, −1) ∪ (−1, 2)`,`(−∞, 2]`],error:`2 是实心落脚石，必须用 ] 收进来。圆括号 ) 会漏掉 2。`}],h={mount(e,t){if(t.levelId!==1)throw RangeError(`Level1Bridge requires levelId 1.`);return o(e,t,{build:u,artwork:f,tasks:m})}};export{h as level1Bridge};
const frame=body=>`<svg class="lesson" viewBox="0 0 660 480">${body}</svg>`;
const appear=(delay,body)=>`<g class="appear" style="--delay:${delay}s">${body}</g>`;
const label=(y,text,size=24,x=330)=>`<text x="${x}" y="${y}" font-size="${size}">${text}</text>`;
const answer=(text,time)=>`<text x="330" y="456" font-size="32" class="answer sun" style="animation-delay:${time}s">${text}</text>`;

export function balance(){
  return frame(`
    ${label(30,'借 1 还 1，凑出与分母一模一样的双胞胎！',21)}
    ${label(101,'y = x',28,173)}${label(101,'+ 1/(x − 1) +',28,370)}
    <text x="475" y="101" class="oldFive">5</text>
    ${appear(1.12,label(101,'6',30,475))}
    <text class="borrow sun shine" x="475" y="101">− 1</text>
    ${appear(2.2,label(155,'y = (x − 1) + 1/(x − 1) + 6',28))}
    ${appear(3.1,label(197,'x > 1，两项均为正数，可用基本不等式',20))}
    <g class="sun shine">${appear(3.8,'<g class="cancelPair">'+label(240,'(x − 1) × 1/(x − 1)')+'</g>')}
    ${appear(5.15,label(240,'1',30))}
    ${appear(4.1,'<path class="beamLevel" d="M165 264H495"/><path d="M330 264l-10 17h20Z"/>')}</g>
    ${appear(5.6,label(321,'y ≥ 2√1 + 6 = 8',31))}
    ${appear(6.55,label(365,'等号成立 ⇔ x − 1 = 1/(x − 1) ⇔ x = 2',22))}
    ${appear(7.5,label(402,'第 18 题长方体造价也能用同样的双胞胎配凑法。',19))}
    ${answer('最小值为 8',7.5)}`);
}

export function covers(){
  return frame(`
    ${label(40,'x ∈ A ⇒ x ∈ B')}
    ${appear(1,'<g class="sun">'+label(92,'A ⊆ B',35)+'</g>')}
    ${appear(1.6,label(134,'A 中每个数都要落在 B 内。右端 3 < 6，检查左端。',20))}
    ${appear(2,`<path d="M28 285H636l-10 -6m10 6-10 6"/>
      <g class="sun"><path class="stretchB" d="M60 285 Q330 35 600 285"/>
      <g class="moveM"><circle cx="60" cy="285" r="9"/>${label(260,'m',22,60)}</g>
      <circle cx="600" cy="285" r="9"/>${label(321,'6',22,600)}${label(188,'B',20,415)}</g>
      <g style="color:#80ffd1"><path d="M150 285 Q307.5 151 465 285"/>
      <circle cx="150" cy="285" r="6"/><circle cx="465" cy="285" r="6"/>
      ${label(321,'−4',22,150)}${label(321,'3',22,465)}${label(249,'A',20,310)}</g>`)}
    ${appear(5.1,'<g class="checkEqual">'+label(367,'✓  m = −4 时，两个左端点都不取，仍完全包含。',21)+'</g>')}
    ${appear(6.2,label(405,'m 再往右，A 就有一部分落在 B 外。',19))}
    ${answer('m ≤ −4',7)}`);
}

export function pools(){
  const leaves=['∅','{5}','{7}','{5, 7}'];
  return frame(`
    <defs><clipPath id="onlyA"><circle cx="268" cy="104" r="86"/></clipPath></defs>
    <rect class="outside" x="29" y="7" width="602" height="194" rx="18"/>
    <g class="union"><circle cx="268" cy="104" r="86"/><circle cx="392" cy="104" r="86"/>
    <circle class="lens" clip-path="url(#onlyA)" cx="392" cy="104" r="86"/>
    ${label(86,'A',19,237)}${label(86,'B',19,422)}${label(125,'2, 4',21,237)}${label(125,'1, 9',21,422)}
    ${label(96,'5',21)}${label(128,'7',21)}</g>
    <g class="outsideNumbers">${label(65,'0',22,85)}${label(117,'3',22,135)}${label(164,'6',22,77)}${label(75,'8',22,554)}${label(149,'10',22,535)}</g>
    ${appear(.7,label(235,'A ∩ B = {5, 7}，共 2 个元素',23))}
    ${appear(2,'<path d="M330 247L188 272M330 247L472 272"/>'+label(294,'不选 7',19,188)+label(294,'选 7',19,472))}
    ${appear(3,leaves.map((word,i)=>{
      const x=117+i*142;
      return `<path d="M${i<2?188:472} 301L${x} 320"/>`+label(340,i%2?'选 5':'不选 5',17,x)+label(370,word,22,x);
    }).join(''))}
    ${appear(4.15,label(408,'每个元素有两种选择，子集共有 2² = 4 个。',21))}
    ${answer('并集的补集  {0, 3, 6, 8, 10}',6.6)}`);
}


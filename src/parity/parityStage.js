const gold='#ffd398', blue='#81eaff', rose='#ff8fa6', white='#f9f3ff';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
const stars=Array.from({length:155},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);

export function makeParityStage(canvas){
  const ctx=canvas.getContext('2d');
  let W,H,scale,ox,oy;
  const resize=()=>{
    const r=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio,2);
    W=r.width;H=r.height;
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    scale=Math.min(W/760,H/395);ox=W*.5;oy=H*.57;
    ctx.setTransform(dpr,0,0,dpr,0,0);
  };
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();

  function stroke(points,color,width=1.5,glow=0){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.shadowColor=color;ctx.shadowBlur=glow;
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.shadowBlur=0;
  }
  function dot(x,y,r,color,hollow=false){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=hollow?'#111631':color;ctx.fill();
    if(hollow){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();}
  }
  function label(value,x,y,color=white,size=18){
    ctx.fillStyle=color;ctx.font='500 '+size+'px "Microsoft YaHei",system-ui';ctx.textAlign='center';ctx.fillText(value,x,y);
  }
  function burst(x,y,t,color,shards=false){
    if(t<0||t>1.75)return;
    ctx.save();ctx.globalAlpha=1-clamp(t/1.75);
    for(let i=0;i<64;i++){
      const a=i*2.399963,r=(32+(i%19)*6)*t;
      const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r+12*t*t;
      if(shards)stroke([[px,py],[px+5*Math.cos(a),py+5*Math.sin(a)]],color,1.8,8);
      else dot(px,py,1+i%3*.35,i%2?white:color);
    }
    if(!shards){
      ctx.beginPath();ctx.arc(x,y,9+98*t,0,Math.PI*2);ctx.strokeStyle=color;
      ctx.lineWidth=2;ctx.shadowColor=color;ctx.shadowBlur=10;ctx.stroke();
    }
    ctx.restore();
  }

  function domain(mode,age,elapsed,left=-2,right=3){
    const axis=right===5?53:83, hole=mode==='hole', symmetric=mode==='symmetric';
    stroke([[-318,0],[318,0]],'#737b9d');stroke([[0,-115],[0,107]],'#627397');
    label('y',14,-103,white,15);label('x',325,6,white,15);
    for(let i=right===5?-5:-3;i<=right;i++){
      stroke([[i*axis,-6],[i*axis,6]],'#a7a9c4',1);
      label(i,i*axis,29,'#bdc7e1',16);
    }
    if(hole){
      stroke([[-297,0],[-10,0]],gold,4,17);stroke([[10,0],[297,0]],blue,4,17);
      stroke([[-288,-6],[-302,0],[-288,6]],gold,2);stroke([[288,-6],[302,0],[288,6]],blue,2);
      dot(0,0,7,white,true);label('(−∞, 0) ∪ (0, +∞)',0,-58,gold,24);
      burst(0,0,elapsed,gold);return;
    }
    const rightX=right*axis;
    const leftX=symmetric?-(2+ease(elapsed/1.15))*axis:left*axis;
    const matched=Math.min(-leftX,rightX);
    const scan=ease((age-.45)/2.1);
    stroke([[leftX,0],[age<3.1||symmetric?rightX:matched,0]],'#56688a',4);
    stroke([[-matched*scan,0],[0,0]],gold,5,15);
    stroke([[0,0],[matched*scan,0]],symmetric?gold:blue,5,15);
    if(!symmetric&&age<4.45){
      ctx.save();ctx.globalAlpha=ease(age/1.15)*(1-ease((age-3.1)/1.35));
      const extra=rightX-matched;
      stroke([[matched,0],[rightX,0]],rose,5,16);
      dot(rightX,0,5,rose);label('无配对',matched+extra*.5,-22,rose,14);
      ctx.restore();
      if(age>3.1)burst((rightX+matched)*.5,0,age-3.1,rose,true);
    }
    if(symmetric){
      stroke([[-matched,0],[matched,0]],gold,4,16);
      burst(0,0,elapsed-1.15,gold);
    }
    dot(leftX,0,5,gold);dot(matched,0,5,symmetric?gold:blue);
    label(symmetric?'[−3, 3]':right===5?'[−1, 5]':'[−2, 3]',0,-65,symmetric?gold:white,24);
    if(!symmetric&&age>.45&&age<2.55){
      for(const x of [-matched*scan,matched*scan])stroke([[x,-38],[x,38]],gold,2,19);
    }
  }

  function graph(fn,vertical,mode,time,fractional=false,quiz=false){
    const sx=84,sy=vertical,angle=Math.PI*ease(time/1.65);
    const spin=mode==='spin',fold=mode==='fold';
    const project=(x,y,a)=>{
      if(spin)return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
      const depth=x*Math.sin(a),perspective=850/(850-depth);
      return [x*Math.cos(a)*perspective,y*perspective];
    };
    if(!quiz){
      for(let x=-3;x<=3;x++)stroke([[x*sx,-143],[x*sx,136]],x===0?'#8d84a8':'#7d7da22d',x===0?1.4:1);
      for(let y=-120;y<=120;y+=30)stroke([[-285,y],[285,y]],y===0?'#8d84a8':'#7d7da22d',y===0?1.4:1);
      label('y',13,-131,'#ccc3e8',15);label('x',296,5,'#ccc3e8',15);label('O',13,19,'#ccc3e8',15);
      for(const n of [-2,2])label(n,n*sx,18,'#bfc6df',14);
    }
    const samples=side=>Array.from({length:210},(_,i)=>{
      const x=side*(fractional?.02+i*2.83/209:i*2.85/209);
      return [sx*x,-sy*fn(x)];
    });
    const left=samples(-1),right=samples(1);
    const progress=ease(time/1.65),move=fold||spin;
    ctx.save();ctx.beginPath();
    ctx.rect(-290,quiz?-90:-145,580,quiz?176:289);ctx.clip();
    if(move&&time<1.65){
      ctx.globalAlpha=.18;stroke(right,blue,1,0);ctx.globalAlpha=1;
      for(let j=4;j>0;j--){
        const a=Math.PI*ease((time-j*.065)/1.65);
        ctx.globalAlpha=.18-j*.025;
        stroke(right.map(([x,y])=>project(x,y,a)),blue,2,6);
      }
      ctx.globalAlpha=1;
      for(let i=1;i<right.length;i+=8){
        const [x,y]=right[i],p=project(x,y,angle);
        dot(...p,1.7,i%3?blue:white);
      }
    }
    stroke(left,gold,3.2,12);
    stroke(move?right.map(([x,y])=>project(x,y,angle)):right,progress>=1&&move?gold:blue,3,12);
    if(!quiz){
      for(const side of [-1,1]){
        const value=fn(2*side),x=side*2*sx,b=-sy*value,color=side<0?gold:blue;
        const height=b*ease((time+.66)/.65);
        stroke([[x,0],[x,height]],color,2,11);
        dot(x,height,4,color);
        const text=String(value).replace('-', '−');
        label(text,x+(side<0?-18:18),height+(value>0?-6:16),color,15);
      }
      if(fractional)dot(0,0,4,white,true);
    }
    ctx.restore();
    if(move)burst(-88,-34,time-1.65,gold);
  }

  return {draw(state,now){
    if(!scale)return;
    ctx.clearRect(0,0,W,H);
    const t=now/1000,age=(now-state.start)/1000,elapsed=(now-state.effect)/1000;
    for(const [x,y,n,m] of stars){
      ctx.globalAlpha=.16+.36*(.5+.5*Math.sin(t*(.35+n)+y*40));
      dot((x*W+t*(.8+n*.9))%W,y*H+Math.sin(t*.22+n*30)*4,.65+m*1.35,n>.6?gold:blue);
    }
    ctx.globalAlpha=1;ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
    if(state.step===0)domain(state.mode,age,elapsed);
    if(state.step===1)graph(x=>x*x,15,state.mode,state.effect?elapsed:Math.min(0,age-.66));
    if(state.step===2){
      const fn=state.example?x=>x-1/x:x=>x*x*x;
      graph(fn,state.example?38:11,state.mode,state.effect?elapsed:Math.min(0,age-.66),!!state.example);
    }
    if(state.step===3&&state.feedback>=0){
      ctx.translate(0,(H*(W<=680?.78:.73)-oy)/scale);ctx.scale(.72,.72);
      if(state.wrong)burst(0,3,elapsed,rose,true);
      else if(state.feedback===2)domain('initial',elapsed+3.1,elapsed,-1,5);
      else graph(state.feedback===0?x=>x**4+2:x=>x**3-x,state.feedback===0?5:8,state.mode,elapsed,false,true);
    }
    ctx.restore();
  }};
}

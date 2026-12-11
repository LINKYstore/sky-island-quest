import {morning} from './morningIsland.js';
import {twinWarningIds} from './twinLesson.js';
import {line,dialogueChanged} from './morningDialogue.js';
import * as T from 'three';
import {tickZ,start} from './scenery.js';
import {sound} from './audio.js';

const messages=[
  [],
  ['忘记跳过 -1！','分母 x + 1 ≠ 0，此处是红石禁区！'],
  ['错用小括号 )！','2 - x ≥ 0 带等号，','终点 2 必须用中括号 ] 踩实！'],
  ['数字 2 是界限，你飞出界了。','2 - x ≥ 0 要求 x ≤ 2，飞过终点光门 2 就会坠入云海深渊哦！']
];

// Sample coverage as well as position so fine strokes keep their soft edges.
function sampleInk(ctx,width,height,spacing){
  const pixels=ctx.getImageData(0,0,width,height).data,dots=[];
  for(let y=0;y<height;y+=spacing)for(let x=0;x<width;x+=spacing){
    const coverage=pixels[(y*width+x)*4+3]/255;
    if(coverage>.08)dots.push([x,y,coverage,Math.random()*2-1,Math.random()]);
  }
  return dots;
}

function drawInk(ctx,dots,drift,opacity,radius){
  ctx.fillStyle='#efdfc6';
  for(const [x,y,coverage,a,b] of dots){
    ctx.globalAlpha=opacity*coverage;
    ctx.beginPath();ctx.arc(x+drift*a*85,y-drift*b*50,radius,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
}

function photonCaption(scope,twin){
  const panel=document.createElement('div'),confirm=document.createElement('button');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  canvas.width=920;canvas.height=240;
  canvas.style.cssText='display:block;width:100%;background:radial-gradient(ellipse at 50% 58%,rgba(43,46,58,.78) 5%,rgba(47,46,56,.58) 42%,transparent 73%);filter:drop-shadow(0 0 2px #e8d5b722)';
  panel.style.cssText='position:fixed;transform:translate(-50%,-50%);width:min(95vw,920px);pointer-events:none;z-index:24';
  panel.hidden=true;
  confirm.type='button';confirm.className='dialogue-confirm';
  confirm.textContent='确定';
  confirm.style.cssText='position:absolute;left:50%;transform:translateX(-50%);margin:0';
  canvas.setAttribute('role','img');panel.append(canvas,confirm);document.body.append(panel);
  scope.add(() => panel.remove());
  let dots=[],current;
  function render(){
    const lines=typeof current==='function'?current():current;
    canvas.setAttribute('aria-label',lines.join(twin?'\n':''));
    const rows=[];
    for(const [i,text] of lines.entries()){
      const font='300 '+(i===0?52:36)+'px "Microsoft YaHei Light","Microsoft YaHei", sans-serif';
      ctx.font=font;
      if(!twin){rows.push({row:text,font});continue;}
      for(const paragraph of text.split('\n')){
        let row='';
        for(const char of paragraph){
          if(row&&ctx.measureText(row+char).width>850){rows.push({row,font});row='';}
          row+=char;
        }
        rows.push({row,font});
      }
    }
    canvas.height=Math.max(240,146+(rows.length-1)*47);
    confirm.style.top=(117+(rows.length-1)*47)/canvas.height*100+'%';
    ctx.fillStyle='white';ctx.textAlign='center';
    rows.forEach(({row,font},i)=>{ctx.font=font;ctx.fillText(row,460,94+i*47,850);});
    dots=sampleInk(ctx,920,canvas.height,2);
  }
  const caption={
    show(lines,onConfirm){
      panel.style.top=twin?"73%":"50%";panel.style.left="50%";
      current=lines;render();panel.hidden=false;
      confirm.onclick=()=>{
        const bounds=confirm.getBoundingClientRect();
        panel.hidden=true;
        onConfirm(bounds);
      };
      confirm.focus({preventScroll:true});
    },
    anchor(world,camera){
      const screen=world.clone().project(camera);
      panel.style.left=T.MathUtils.clamp(50+50*screen.x,12,88)+'%';
      panel.style.top=T.MathUtils.clamp(54-50*screen.y,20,72)+'%';
    },
    draw(age){
      const fade=T.MathUtils.smoothstep(age,1.25,1.95);
      const drift=1-T.MathUtils.smoothstep(age,0,.22)+fade;
      ctx.clearRect(0,0,920,canvas.height);
      drawInk(ctx,dots,drift,1-fade,1.05);
    },
    hide(){panel.hidden=true;}
  };
  if(twin)scope.listen(window,dialogueChanged,()=>{
    if(!panel.hidden){render();caption.draw(.3);}
  });
  return caption;
}

export function makeExperiment(scene,clone,gray,hero,scenery,onAccept,camera,sparks,twin,routes,scope){
  const caption=photonCaption(scope,twin),from=new T.Vector3(),altar=new T.Vector3(),fault=new T.Vector3();
  const geometry=new T.BufferGeometry(),count=520;
  const positions=new Float32Array(count*3),seeds=new Float32Array(count*3),colors=[];
  for(let i=0;i<count;i++){
    seeds.set([Math.random()-.5,Math.random(),Math.random()-.5],i*3);
    colors.push(...(i%4?[.56,.53,.54]:[.85,.12,.10]));
  }
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const dust=new T.Points(geometry,new T.PointsMaterial({size:.052,vertexColors:true,transparent:true,depthWrite:false}));
  dust.visible=false;dust.frustumCulled=false;scene.add(dust);
  let index=0,t=0,warned=false,rockVisible=false;
  let frozen=false,rescue=false,contact=false,cry=false;
  const catPosition=new T.Vector3(),cryPoint=new T.Vector3();
  const shock=new T.Mesh(new T.TorusGeometry(1,.055,8,64),new T.MeshBasicMaterial({
    color:0xad3249,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  shock.rotation.x=Math.PI/2;shock.visible=false;scene.add(shock);
  function acknowledge(bounds){
    if(!frozen)return;
    frozen=false;
    document.body.classList.remove('faultFrozen');
    onAccept(index,bounds);
    t=4.05;
  }
  const s=T.MathUtils.smoothstep;
  return {
    caption,
    seekFault(){t=2.8;},
    get cameraCut(){return rescue&&index!==0&&t===0;},
    get frozen(){return frozen;},
    get carriedCat(){return rescue&&contact?catPosition:null;},
    get swallowed(){return rescue&&cry&&t>=5.1;},
    get subject(){return clone.root.position;},
    get active(){return index!==0;},
    get lit(){return t>=1 && index?index:-1;},
    start(i,departure=hero.position,withCat=false){
      rescue=withCat;contact=cry=false;
      index=i;t=0;warned=false;
      from.copy(departure);altar.set(routes[i].x,0,routes[i].z);
      fault.set(0,i===1?.83:.12,tickZ(i===1?-1:2)+(i===3?-5:.4));
      if(twin)fault.set([0,-7,0,-7/3][i],i===1?4:3.1,morning.bridgeZ);
      clone.root.position.copy(from);clone.root.visible=true;
      rockVisible=scenery.rock.visible;if(i===1)scenery.rock.visible=true;
    },
    camera(eye,aim){
      if(!index||t>5.15)return;
      const p=clone.root.position,k=s(t,1.95,2.85);
      eye.set(p.x+2.4-.9*k,p.y+2.35-.72*k,p.z+4.8-1.95*k);
      if(rescue)eye.y=Math.max(eye.y,3.7);
      aim.set(p.x,p.y+.8,p.z);
    },
    update(dt,time){
      t+=dt;
      const meet=rescue?.52:1;
      const p=clone.root.position,flight=s(t,meet,2.8);
      if(t<meet){
        p.lerpVectors(from,altar,s(t,0,meet));
        if(rescue)p.y+=1.4*s(t,0,meet);
        clone.root.rotation.y=Math.atan2(from.x-altar.x,from.z-altar.z);
      }else{
        p.lerpVectors(altar,fault,flight);
        p.y+=(index===3?5:2.8)*Math.sin(Math.PI*flight);
        if(twin && index===2)p.x+=7.8*Math.sin(flight*Math.PI);
        if(rescue){
          p.y+=1.4*(1-flight);
          if(!contact){
            contact=true;shock.visible=true;shock.position.set(altar.x,1.6,altar.z);
            sparks.burst(shock.position,64,new T.Color(1.2,.09,.16));sound('warning');
          }
          const pulse=s(t,meet,meet+.6);shock.scale.setScalar(.15+2.1*pulse);
          shock.material.opacity=.85*(1-pulse);shock.visible=pulse<1;
        }
        clone.root.rotation.y=Math.atan2(altar.x-fault.x,altar.z-fault.z);
      }
      const age=t-2.8,fall=s(age,1.25,2.35);
      if(age>=0){
        if(!warned){
          frozen=true;document.body.classList.add('faultFrozen');
          warned=true;sound('warning');caption.show(twin?()=>twinWarningIds[index].map(line):messages[index],acknowledge);
          if(twin?index===1:index===2){
            scenery.endSlabs.forEach(m=>m.visible=false);
            if(twin)sparks.burst(fault,56,new T.Color(.65,1.3,1.6));
          }
        }
        if(frozen&&!cry)caption.draw(.3);
        p.x+=fall*(index===1?2.2:.6);p.y-=fall*fall*4.6;p.z-=fall*.65;
        if(rescue && t>=4.40){
          if(!cry){
            cry=true;frozen=true;document.body.classList.add('faultFrozen');
            caption.show(['救我'],()=>{
              frozen=false;document.body.classList.remove('faultFrozen');
            });
            cryPoint.copy(p);cryPoint.y+=1.48;
            caption.anchor(cryPoint,camera);
            caption.draw(.3);
          }
        }
        gray.opacity=.64*(1-fall);
        dust.visible=fall>0;
        if(dust.visible){
          dust.position.copy(p);dust.material.opacity=Math.sin(Math.PI*fall);
          for(let i=0;i<positions.length;i+=3){
            positions[i]=seeds[i]*(.55+fall*3)+fall*fall;
            positions[i+1]=seeds[i+1]*(1.6+fall*2);
            positions[i+2]=seeds[i+2]*(.45+fall*2);
          }
          geometry.attributes.position.needsUpdate=true;
        }
      }
      if(rescue && contact){
        catPosition.copy(p);catPosition.x+=.53*flight;catPosition.y+=.29;
      }
      if(fall===1)hero.position.copy(start);
      const flying=t>=meet||rescue;
      clone.pose(time,dt,{
        motion:flying?(fall>0?'fall':'dive'):'run',
        groundSpeed:flying?0:2.5,capeFlying:flying,lean:flying?.56:0,tumble:-fall*1.45
      });
      if(t>=5.8){
        clone.root.visible=dust.visible=false;gray.opacity=.64;caption.hide();
        scenery.endSlabs.forEach(m=>m.visible=true);scenery.rock.visible=rockVisible;
        index=0;rescue=false;return true;
      }
    }
  };
}

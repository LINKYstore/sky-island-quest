import {sound,toggleAudio} from '../audio.js';
import {makeParityStage} from './parityStage.js';
import './parity.css';

const steps=['定义域对称门槛','偶函数：y 轴折纸','奇函数：原点风车','一秒口算实战测验'];
const summaries=[
  '第一步必看定义域：左右不对称，直接淘汰（非奇非偶）！',
  '偶函数：f(−x) = f(x) —— 负号被吃掉，沿 y 轴左右对折重合。偶次幂 x²、x⁴ 都是偶函数。',
  '奇函数：f(−x) = −f(x) —— 负号跑到最外面，绕原点转 180° 重合。x、x³、1/x 都是奇函数。'
];
const questions=[
  {formula:'f(x) = x⁴ + 2', answer:0, reason:'f(−x) = (−x)⁴ + 2 = f(x)，沿 y 轴对折重合。'},
  {formula:'f(x) = x³ − x', answer:1, reason:'f(−x) = −x³ + x = −f(x)，绕原点旋转 180° 重合。'},
  {formula:'f(x) = x²，x ∈ [−1, 5]', answer:2, reason:'5 在定义域内，−5 不在，定义域不关于 0 对称。'}
];
const types=['偶函数','奇函数','非奇非偶'];

export function mountParityIntroDemo(level) {
  document.title='奇偶函数入门演示 · 云岛寻迹';
  const game=document.querySelector('#game');
  game.hidden=true;
  game.querySelector('#sound')?.removeAttribute('id');
  const root=document.createElement('main');
  root.className='parity';
  root.innerHTML=`
    <header class="parity-header">
      <div><small>云岛寻迹</small><h1>奇偶函数入门演示</h1></div>
      <div class="parity-actions"><button id="sound" aria-pressed="false"><span aria-hidden="true">♫</span> <span>开启声音</span></button>
      <a href="?level=${level}">返回正式游玩 ↗</a></div>
    </header>
    <nav aria-label="演示步骤"></nav>
    <section class="parity-stage" aria-label="函数动画">
      <canvas aria-hidden="true"></canvas>
      <div class="parity-stage-head"><h2></h2><div class="parity-examples"></div></div>
      <div class="parity-quiz" hidden></div>
      <div class="parity-timer" hidden></div>
    </section>
    <section class="parity-caption" aria-live="polite"></section>
    <footer><div class="parity-actions parity-lesson"></div><div class="parity-actions">
      <button data-replay>重播本幕</button><button data-auto aria-pressed="false">顺序播放</button><button data-next>下一幕 →</button>
    </div></footer>`;
  document.body.append(root);
  const find=selector=>root.querySelector(selector);
  const canvas=find('canvas'), stage=makeParityStage(canvas);
  const nav=find('nav'), title=find('h2'), examples=find('.parity-examples');
  const caption=find('.parity-caption'), lesson=find('.parity-lesson');
  const quiz=find('.parity-quiz'), timer=find('.parity-timer'), autoplay=find('[data-auto]');
  const next=find('[data-next]');
  const state={step:0,example:0,mode:'initial',start:0,effect:0,feedback:-1,wrong:false};
  let auto=false, deadline=0, deadlineQuiz=0, score=0, answered=0, results=[], raf=0;
  let cue=0;

  function button(parent,label,action,pressed){
    const control=document.createElement('button');
    control.type='button';control.textContent=label;control.onclick=action;
    if(pressed!==undefined)control.setAttribute('aria-pressed',String(pressed));
    parent.append(control);return control;
  }

  const navButtons=steps.map((label,i)=>button(nav,(i+1)+'. '+label,()=>go(i)));
  find('#sound').onclick=toggleAudio;
  find('[data-replay]').onclick=()=>go(state.step,state.example);
  next.onclick=()=>go((state.step+1)%steps.length);
  autoplay.onclick=()=>{
    auto=!auto;autoplay.setAttribute('aria-pressed',String(auto));
    autoplay.textContent=auto?'暂停顺序播放':'顺序播放';
    if(auto)go(state.step,state.example);
  };

  function effect(mode){
    state.mode=mode;state.effect=performance.now();cue=0;
    if(auto&&state.step<3)deadline=state.effect+5500;
    sound(mode==='fold'||mode==='spin'?'jump':'wing');
  }

  function go(step,example=0,audible=true){
    Object.assign(state,{step,example,start:performance.now(),mode:'initial',effect:0,feedback:-1,wrong:false});
    if(audible)sound('heart');
    cue=0; deadline=state.start+10100;deadlineQuiz=0;
    next.textContent=step===3?'回到第一幕':'下一幕 →';
    navButtons.forEach((item,i)=>item.setAttribute('aria-current',i===step?'step':'false'));
    title.textContent=['定义域 D 关于 0 对称？','f(x) = x²',example?'f(x) = x − 1/x':'f(x) = x³','10 秒快问快答'][step];
    quiz.hidden=timer.hidden=step!==3;
    root.dataset.step=String(step);
    quiz.replaceChildren();examples.replaceChildren();lesson.replaceChildren();
    caption.textContent=['先找每个 x 的镜像 −x。','比较 f(−2) 与 f(2)。','比较 f(−2) 与 f(2)。','给三张函数卡片分类。'][step];
    if(step===0){
      button(lesson,'补全对称区间',()=>domain('symmetric'));
      button(lesson,'查看挖空原点',()=>domain('hole'));
    }else if(step===1||step===2){
      if(step===2){
        button(examples,'A · x³',()=>go(2,0),!example);
        button(examples,'B · x − 1/x',()=>go(2,1),!!example);
      }
      const mode=step===1?'fold':'spin';
      button(lesson,step===1?'沿 y 轴对折':'绕原点旋转 180°',()=>effect(mode));
    }else{
      score=0;answered=0;results=[];
      button(lesson,'开始 10 秒挑战',startQuiz);
      drawCards();
    }
  }

  function domain(mode){
    effect(mode);
    caption.textContent=mode==='hole'
      ? 'D = (−∞, 0) ∪ (0, +∞)。0 被挖掉，其他每个 x 仍找得到 −x。'
      : 'D = [−3, 3]。两边都补齐，定义域关于 0 对称，可以继续比较函数值。';
    deadline=performance.now()+4300;
  }

  function startQuiz(){
    if(deadlineQuiz)return;
    deadlineQuiz=performance.now()+10000;
    lesson.querySelector('button').disabled=true;
    caption.textContent='开始计时。选错也会显示原因，继续判断下一张。';
    drawCards();
  }

  function answer(i,choice){
    if(results[i]!==undefined)return;
    if(!deadlineQuiz)startQuiz();
    results[i]=choice;answered++;
    const q=questions[i],correct=choice===q.answer;
    if(correct&&performance.now()<=deadlineQuiz)score++;
    state.feedback=i;state.wrong=!correct;
    effect(correct?['fold','spin','shatter'][i]:'shatter');
    if(!correct)sound('warning');
    caption.textContent=(correct?'答对了。':'正确分类是'+types[q.answer]+'。')+q.reason;
    drawCards(i);
  }

  function drawCards(focusIndex){
    quiz.replaceChildren();
    questions.forEach((q,i)=>{
      const card=document.createElement('article');
      const label=document.createElement('h3');label.textContent=q.formula;card.append(label);
      const choices=document.createElement('div');card.append(choices);quiz.append(card);
      types.forEach((type,choice)=>{
        const item=button(choices,type,()=>answer(i,choice));
        if(results[i]!==undefined){
          item.disabled=true;
          if(choice===q.answer)item.dataset.correct='true';
          else if(choice===results[i])item.dataset.wrong='true';
        }
      });
      if(results[i]!==undefined)card.setAttribute('aria-label',q.formula+'。'+q.reason);
      if(i===focusIndex){card.tabIndex=-1;card.focus({preventScroll:true});}
    });
  }

  function frame(now){
    const age=(now-state.start)/1000;
    const elapsed=(now-state.effect)/1000;
    if(state.step===0&&state.mode==='initial'&&age>=3.1&&cue===0){
      cue=1;sound('warning');caption.textContent=summaries[0];
    }
    if(auto&&state.step===0&&state.mode==='initial'&&age>=6.85)domain('symmetric');
    if((state.step===1||state.step===2)&&state.mode==='initial'&&age>=4.2){
      effect(state.step===1?'fold':'spin');
    }
    if(state.effect&&elapsed>=1.65&&cue<2&&state.mode!=='symmetric'&&state.mode!=='hole'){
      cue=2;
      if(!state.wrong)sound(state.mode==='shatter'?'catBell':'success');
      if(state.step===1||state.step===2){
        caption.textContent=summaries[state.step];deadline=now+3750;
      }
    }
    if(state.step===3){
      const remaining=deadlineQuiz?Math.max(0,Math.ceil((deadlineQuiz-now)/1000)):10;
      const status=answered===questions.length?'限时得分 · '+score+' / 3':!deadlineQuiz?'限时 10 秒':remaining?'剩余 '+remaining+' 秒 · '+answered+' / 3':'时间到 · 可以继续练习';
      if(timer.textContent!==status)timer.textContent=status;
    }
    if(auto&&state.step<3&&now>=deadline)go(state.step+1);
    stage.draw(state,now);
    raf=requestAnimationFrame(frame);
  }
  go(0,0,false);
  raf=requestAnimationFrame(frame);
  window.addEventListener('pagehide',event=>{if(!event.persisted)cancelAnimationFrame(raf);});
}

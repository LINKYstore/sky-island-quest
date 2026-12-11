const questions=[
  ['求 y = 1/(x − 3) + √(7 − x) 的定义域。',['(−∞, 3) ∪ (3, 7]','(−∞, 7]','(−∞, 3) ∪ (3, 7)']],
  ['解不等式 (x + 5)/(x − 2) < 0。',['(−5, 2)','(−∞, −5) ∪ (2, +∞)','[−5, 2)']],
  ['已知 f(x − 2) = 4x − 7，求 f(x)。',['4x + 1','4x − 15','4x − 7']],
  ['x > 3 时，求 x + 4/(x − 3) + 2 的最小值。',['9','6','7']],
  ['A = (−6, 2)，B = (m, 8)。若 x ∈ A 是 x ∈ B 的充分条件，求 m 的范围。',['m ≤ −6','m < −6','m ≥ −6']]
];
export function mountTrial(onPass,scope){
  const dialog=document.createElement('dialog');
  dialog.id='trial';
  document.body.append(dialog);
  scope.add(()=>dialog.remove());
  let index,answers,orders;
  function start(){
    index=0;
    answers=[];
    orders=questions.map(()=>{
      const order=[0,1,2];
      for(let i=2;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [order[i],order[j]]=[order[j],order[i]];
      }
      return order;
    });
    render();
    if(!dialog.open)dialog.showModal();
  }
  function render(){
    const [prompt,options]=questions[index];
    dialog.innerHTML=`<small>终极试炼　${index+1} / 5</small><h2>${prompt}</h2>
      <section></section><footer><button>上一题</button><button disabled>${index===4?'交卷':'下一题'}</button></footer><button class="exit">退出试炼</button>`;
    const [prev,next]=dialog.querySelectorAll('footer button');
    prev.disabled=index===0;
    prev.onclick=()=>{index--;render();};
    next.disabled=answers[index]===undefined;
    next.onclick=()=>{if(index===4)finish();else{index++;render();}};
    dialog.querySelector('.exit').onclick=()=>dialog.close();
    for(const value of orders[index]){
      const choice=document.createElement('button');
      choice.textContent=options[value];
      choice.setAttribute('aria-pressed',String(answers[index]===value));
      choice.onclick=()=>{
        answers[index]=value;
        for(const button of dialog.querySelectorAll('section button'))button.setAttribute('aria-pressed',String(button===choice));
        next.disabled=false;
      };
      dialog.querySelector('section').append(choice);
    }
  }
  function finish(){
    const score=answers.filter(v=>v===0).length;
    const passed=score===5;
    if(passed){
      dialog.close();
      onPass();
      return;
    }
    dialog.innerHTML=`<div class="sigil">✧</div><h2>试炼成绩</h2><p>${score} / 5　五题全对即可开启城堡结界</p><footer><button>重新试炼</button><button>返回云岛</button></footer>`;
    const [again,leave]=dialog.querySelectorAll('button');
    again.onclick=start;
    leave.onclick=()=>dialog.close();
  }
  dialog.start=start;
  dialog.preview=(indexOrResult)=>{
    start();
    if(indexOrResult==='result'){answers=questions.map(()=>0);finish();}
    else{index=indexOrResult;render();}
  };
  return dialog;
}

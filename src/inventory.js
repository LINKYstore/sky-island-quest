import './inventory.css';
import {rewardSound} from './audio.js';

export const townGoods={
  sword:{name:'星辉木剑',price:2,group:'冒险装备',lore:'工坊以星纹木削成的练习剑，购入即佩在背上。'},
  shield:{name:'光羽轻盾',price:3,group:'冒险装备',lore:'以光羽包边的轻盾，购入即佩在手边。'},
  fireworks:{name:'星尘烟花卷轴',price:1,group:'魔法消耗品',lore:'在头顶绽放一束多彩的星光烟花。',consumable:true},
  butterfly:{name:'蝶翼幻化药水',price:3,group:'魔法消耗品',lore:'获得 20 秒的发光蝶翼幻化。',consumable:true}
};
export const items={
  ...townGoods,
  absoluteLight:{name:'绝对之光',group:'奇术道具',lore:'蓝宝石两侧的光纹凝成的魔法。两条光纹之间，距离只看远近。'},
  mirror:{name:'双生光镜',group:'奇术道具',lore:'映照双根之间的负值光带，可收集双生光晶。'},
  prism:{name:'双生光晶',group:'战利品收藏',lore:'两因式异号，光晶凝于 (−2, 1) 内。'},
  glove:{name:'金手套',group:'奇术道具',lore:'先祖赠予的换翼奇术。悬停在禁区上方时，可牵引并封印红石。'},
  ruby:{name:'暴风眼红宝石',group:'战利品收藏',lore:'分母 x + 1 ≠ 0 的排除点 −1，已由你用金手套亲手封印收服！'}
};
const paths={
  absoluteLight:'<path d="M8 7v26M32 7v26M20 11l6 9-6 9-6-9z"/>',
  sword:'<path d="M31 5 19 12 9 25l6 6 15-15zM5 23l12 12M10 29l-5 5"/>',
  shield:'<path d="M20 5c5 4 10 5 14 5v10c0 7-6 13-14 16C12 33 6 27 6 20V10c4 0 9-1 14-5zM20 11v18m-7-9 7-7 7 7"/>',
  fireworks:'<path d="M9 6h23l-5 7v16l-5 5H6l4-6V11zM16 19l4-6 4 6-4 5z"/>',
  butterfly:'<path d="M15 5h10m-8 1v8c0 4-8 6-8 13 0 11 22 11 22 0 0-7-8-9-8-13V6m-3 22q-9-12-9-2 0 5 9 2 9 3 9-2 0-10-9 2z"/>',
  mirror:'<ellipse cx="20" cy="17" rx="12" ry="14"/><ellipse cx="20" cy="17" rx="8" ry="10"/><path d="M20 31v7M14 21l9-12"/>',
  prism:'<path d="m20 3 12 17-12 17L8 20zM8 20h24M20 3v34"/>',
  bag:'<path d="M13 8l4 5h6l4-5-5 1-2-4-2 4zM16 15c-2 4-9 9-8 15 1 7 23 7 24 0 1-6-6-11-8-15z"/><path d="m20 20 3 5-3 5-3-5z"/>',
  glove:'<path d="m10 23-4-6q0-3 3-2l6 5-2-13q1-4 4-1l2 11-1-13q2-3 4 0l1 13 1-11q2-3 4 0l-1 13 3-8q3-2 4 1l-4 16-6 7-10-2z"/><path d="m18 23 3-3 3 3-3 5z"/>',
  ruby:'<path d="m20 3 12 10-3 12-11 12-10-17 3-10z" fill="#b03055"/><path d="m20 3 4 12-6 22-2-23z" fill="#ff825a"/><path d="m8 20 8-6 8 1 8-2"/>'
};
export const icon=id=>'<svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">'+paths[id]+'</svg>';
export function makeInventory(level,progressStore,scope){
  const coinKey=i=>level===2?"coins:twin:"+i:"coins:"+i;
  const game=document.querySelector('#game');
  const bag=document.createElement('button');
  bag.id='bag';bag.setAttribute('aria-label','储物袋');bag.setAttribute('aria-expanded','false');
  bag.innerHTML=icon('bag')+'<i></i>';
  const panel=document.createElement('aside');
  panel.id='storage';panel.hidden=true;
  const toast=document.createElement('output');
  toast.id='lootToast';toast.setAttribute('aria-live','polite');
  game.append(bag,panel,toast);
  const coins=document.createElement('output');
  coins.id='starCoins';coins.setAttribute('aria-label','星光金币');
  game.append(coins);
  scope.add(() => [bag,panel,toast,coins].forEach(element => element.remove()));
  const memory=new Map();
  const key=id=>'sky-island-quest:inventory:'+id;
  function state(id){
    try{return progressStore.getItem(key(id))??memory.get(id);}catch{return memory.get(id);}
  }
  function save(id,value){
    memory.set(id,value);
    try{progressStore.setItem(key(id),value);}catch{}
  }
  let selected=null,timer;
  const wildChests=()=>new Set((state('wildChests')||'').split(';').filter(Boolean));
  function earnings(){return wildChests().size+Number(state('bonus')||0)+[1,2,3].reduce((sum,i)=>sum+coinCount('coins:'+i)+coinCount('coins:twin:'+i),0);
  }
  function rpg(){
    try{return JSON.parse(state('townRpg')||'{}')||{};}catch{return {};}
  }
  const quantity=id=>rpg().goods?.[id]||0;
  const balance=()=>Math.max(0,earnings()-Number(state('torchPayment')||0)+(rpg().quest==='completed'?2:0)-(rpg().spent||0));
  let useMagic, tab=0;
  function commitRpg(next){
    save('townRpg',JSON.stringify(next));draw();
  }
  function draw(){
    const total=balance();
    coins.innerHTML='<i class="coinStar">✧</i>'+total;
    bag.classList.toggle('unread',Object.keys(items).some(id=>state(id)==='new'));
    if(panel.hidden)return;
    panel.innerHTML='<header><h2>储物空间</h2><button aria-label="关闭储物空间">×</button></header>';
    panel.querySelector('button').onclick=close;
    panel.insertAdjacentHTML('beforeend','<p>✧ 星光金币　'+total+' 枚</p>');
    const ownedGroups=[...new Set(Object.entries(items)
      .filter(([id])=>!townGoods[id]||quantity(id)).map(([, item])=>item.group))];
    const group=selected ? items[selected].group : ownedGroups[tab % ownedGroups.length];
    const nav=document.createElement('button');
    nav.className='storage-category';
    nav.textContent=group+' ▸';
    nav.setAttribute('aria-label',group+'，切换储物分类');
    nav.onclick=()=>{tab=(ownedGroups.indexOf(group)+1)%ownedGroups.length;selected=null;draw();panel.querySelector('.storage-category').focus();};
    panel.append(nav);
    {
      const section=document.createElement('section');
      section.innerHTML='<div class="slots"></div>';
      const slots=section.lastChild;
      for(const [id,item] of Object.entries(items)){
        if(item.group!==group)continue;
        const slot=document.createElement('button');
        slot.disabled=townGoods[id]?!quantity(id):!state(id);
        slot.innerHTML=slot.disabled?'◇':icon(id);
        slot.setAttribute('aria-label',slot.disabled?'空格':item.name);
        slot.classList.toggle('active',selected===id);
        slot.onclick=()=>{selected=id;if(!townGoods[id])save(id,'seen');draw();panel.querySelector('.active')?.focus();};
        slots.append(slot);
      }
      while(slots.childElementCount<4)slots.append(document.createElement('i'));
      panel.append(section);
    }
    if(selected&&(townGoods[selected]?quantity(selected):state(selected))){
      const detail=document.createElement('article');
      detail.innerHTML=icon(selected)+'<strong>'+items[selected].name+'</strong><p>'+items[selected].lore+'</p>';
      const good=townGoods[selected];
      if(good?.consumable){
        const use=document.createElement('button');
        use.textContent='使用 · 持有 '+quantity(selected);
        use.disabled=!useMagic;
        use.onclick=()=>{
          const id=selected, current=rpg();
          if(!current.goods?.[id]||!useMagic)return;
          useMagic(id);
          current.goods[id]--;
          if(current.goods[id]===0){selected=null;tab=0;}
          commitRpg(current);rewardSound('item');close();
        };
        detail.append(use);
      }else if(good){
        const equipped=document.createElement('span');
        equipped.textContent=' · 已装备';detail.append(equipped);
      }
      panel.append(detail);
    }
    place();
  }
  function close(){panel.hidden=true;bag.setAttribute('aria-expanded','false');bag.focus();}
  bag.onclick=()=>{
    if(!panel.hidden){close();return;}
    panel.hidden=false;bag.setAttribute('aria-expanded','true');draw();panel.querySelector('button').focus();
  };
  scope.listen(document,'keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close();});
  scope.listen(document,'pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!bag.contains(e.target))close();},true);
  const sound=document.querySelector('#sound');
  function place(){
    const r=sound.getBoundingClientRect();
    bag.style.top=(r.bottom+7)+'px';bag.style.right=(innerWidth-r.right)+'px';
    coins.style.top=(r.bottom+10)+'px';coins.style.right=(innerWidth-r.right+bag.offsetWidth+7)+'px';
    panel.style.top=Math.min(r.bottom+50,innerHeight*.26,Math.max(6,innerHeight-panel.offsetHeight-6))+'px';
  }
  place();scope.observe(new ResizeObserver(place),sound);scope.listen(window,'resize',place);
  scope.listen(window,'storage',draw);draw();
  function coinCount(key){return Math.min(3,Math.max(0,parseInt(state(key),10)||0));}
  function reward(i,origin){
    const n=coinCount(coinKey(i));
    scope.clearTimeout(timer);
    if(n<3){
      save(coinKey(i),String(n+1));draw();rewardSound('coin');
      const star=document.createElement('i');star.className='earnedStar';star.textContent='✧';
      const end=coins.getBoundingClientRect(),x=origin.left+origin.width/2,y=origin.top;
      star.style.left=x+'px';star.style.top=y+'px';document.body.append(star);
      scope.animateTransient(star,[{transform:'translate(-50%,-50%) scale(1.3)'},{transform:'translate('+(end.left+12-x)+'px,'+(end.top-y)+'px) scale(.5)'}],{duration:800,easing:'ease-in-out'});
    }
    toast.textContent=n<3?'星光金币 +1':'该禁区规律已完全掌握，前 3 次奖励已领完哦～';
    toast.classList.add('visible');timer=scope.timeout(()=>toast.classList.remove('visible'),3000);
  }
  function notifyItem(id,receipt){
    scope.clearTimeout(timer);
    toast.textContent=receipt??'获得 '+items[id].name+'　+1';toast.classList.add('visible');
    bag.animate([{filter:'brightness(3)',transform:'scale(1.22)'},{filter:'brightness(1)',transform:'scale(1)'}],800);
    timer=scope.timeout(()=>toast.classList.remove('visible'),2900);
  }
  return {bag,reward,balance,quantity,notifyItem,
    fountainCoin(){
      save('bonus',String(Number(state('bonus')||0)+1));draw();rewardSound('coin');
      const gain=document.createElement('b');gain.className='coin-increment';gain.textContent='+1';coins.append(gain);
      scope.animateTransient(gain,[{opacity:1,transform:'translateY(3px)'},{opacity:0,transform:'translateY(-19px)'}],{duration:760});
      coins.animate([{transform:'scale(1.16)'},{transform:'scale(1)'}],300);
    },
    setMagicHandler(handler){useMagic=handler;},
    get quest(){return rpg().quest;},
    advanceQuest(from,to){
      const current=rpg();
      if(current.quest!==from)return false;
      const valid={accepted:undefined,found:'accepted',completed:'found'};
      if(!Object.hasOwn(valid,to)||valid[to]!==from)return false;
      current.quest=to;commitRpg(current);
      if(to==='completed')rewardSound('coin');
      return true;
    },
    buy(id){
      const good=townGoods[id],current=rpg();
      if(!good||balance()<good.price||(!good.consumable&&quantity(id)))return false;
      current.spent=(current.spent||0)+good.price;
      current.goods??={};
      current.goods[id]=(current.goods[id]||0)+1;
      commitRpg(current);rewardSound('item');
      return true;
    },
    hasWildChest:id=>wildChests().has(id),claimWildChest(id){
    const opened=wildChests();
    if(opened.has(id))return false;
    opened.add(id);save('wildChests',[...opened].join(';'));
    draw();rewardSound('coin');scope.clearTimeout(timer);
    toast.textContent='星光金币 +1';toast.classList.add('visible');
    timer=scope.timeout(()=>toast.classList.remove('visible'),3000);
    return true;
  },buyTorch(){
    if(state('torchPayment')==null)save('torchPayment',String(balance()));
    draw();rewardSound('item');
  },bonus(){save('bonus',String(Number(state('bonus')||0)+5));draw();rewardSound('coin');},has:id=>!!state(id),get open(){return !panel.hidden;},gain(id,receipt){
    if(state(id))return false;
    save(id,'new');draw();rewardSound(id==='ruby'?'gem':'item');notifyItem(id,receipt);
    return true;
  }};
}







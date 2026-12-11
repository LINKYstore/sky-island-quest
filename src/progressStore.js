const prefix='director:';
export const completionKey=levelId=>'sky-island-quest:cleared:'+(levelId-1);

export function createProgressStore(previewNode){
  return {
    getItem(key){return previewNode?sessionStorage.getItem(prefix+key):localStorage.getItem(key);},
    setItem(key,value){if(previewNode)sessionStorage.setItem(prefix+key,value);else localStorage.setItem(key,value);}
  };
}
export function clearPreview(level){
  const keys=['cleared:'+(level-1)];
  if(level===3)keys.push('forest:rescued','inventory:absoluteLight');
  if(level===9)keys.push('trial:passed','trial:bloom');
  if(level===1)keys.push('cloak:1','inventory:glove','inventory:ruby',...['1','2','3'].map(n=>'inventory:coins:'+n));
  if(level===2)keys.push('twinSkills','cloak:2','inventory:torchPayment','inventory:mirror','inventory:prism',...['1','2','3'].map(n=>'inventory:coins:twin:'+n));
  keys.push('inventory:bonus');
  keys.forEach(k=>sessionStorage.removeItem(prefix+'sky-island-quest:'+k));
}


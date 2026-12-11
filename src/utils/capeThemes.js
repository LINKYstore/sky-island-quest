export const defaultCapeTheme='wasteland';
export const capeThemes={
  dawn:{label:'晨曦白羽',collar:'#fff7e8',hem:'#d2deec',edge:'#ffce73',light:'#ffe3a7'},
  sky:{label:'云野青纱',collar:'#c4f0ea',hem:'#6fb9c9',edge:'#f2fff9',light:'#c9fff4'},
  wasteland:{label:'暮土赤金',collar:'#48403f',hem:'#211b22',edge:'#ffb64e',light:'#ff9a58'},
  vault:{label:'禁阁星靛',collar:'#454f92',hem:'#242748',edge:'#c6b8ed',light:'#b7a5ff'},
  forest:{label:'雨林翡翠',collar:'#447f68',hem:'#184b42',edge:'#d3d886',light:'#8cffd7'},
  valley:{label:'霞谷樱粉',collar:'#ffc1d9',hem:'#b94d83',edge:'#ffca82',light:'#ff9dcb'},
  ocean:{label:'云海月青',collar:'#a7d9ea',hem:'#396c91',edge:'#fff1b5',light:'#a6e9ff'}
};

export function mountCapeThemePicker(setCapeTheme,scope){
  const picker=document.createElement('fieldset');
  picker.className='cape-theme-picker';
  const label=document.createElement('legend');
  label.textContent='斗篷配色';
  const swatches=document.createElement('div');
  const current=document.createElement('output');
  current.setAttribute('aria-live','polite');
  const buttons=new Map();
  for(const [id,theme] of Object.entries(capeThemes)){
    const button=document.createElement('button');
    button.type='button';
    button.title=theme.label;
    button.setAttribute('aria-label',theme.label);
    button.style.setProperty('--cape-swatch',`linear-gradient(${theme.collar}, ${theme.hem})`);
    button.style.setProperty('--cape-edge',theme.edge);
    button.onclick=()=>choose(id);
    buttons.set(id,button);
    swatches.append(button);
  }
  function choose(id){
    if(!setCapeTheme(id))return;
    for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===id));
    current.textContent=capeThemes[id].label;
  }
  picker.append(label,swatches,current);
  document.body.append(picker);
  choose(setCapeTheme.current?.()??defaultCapeTheme);
  scope.add(()=>picker.remove());
  return picker;
}

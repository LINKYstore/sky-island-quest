import { WebGLRenderer } from 'three';
import { version } from '../package.json';
import { completionKey, createProgressStore } from './progressStore.js';
import { playableLevels, directorEnabled } from './playableLevels.js';
import './style.css';

async function start() {
  const params = new URLSearchParams(window.location.search);
  const requested = Number(params.get('level'));
  const retired=Number.isInteger(requested)&&requested>=6&&requested<=8;
  const levelId = playableLevels.includes(requested)?requested:retired?9:1;
  const requestedPreview=params.get('preview');
  const previewMode=directorEnabled?requestedPreview:null;
  if(retired||!directorEnabled&&(params.has('director')||params.has('preview')&&requestedPreview!=='parity')){
    if(retired)params.set('level',String(levelId));
    if(!directorEnabled)params.delete('director');
    if(!directorEnabled&&requestedPreview!=='parity')params.delete('preview');
    const search=params.toString();
    history.replaceState(history.state,'',location.pathname+(search?'?'+search:'')+location.hash);
  }
  if (requestedPreview === 'parity') {
    const {mountParityIntroDemo} = await import('./parity/ParityIntroDemo.js');
    mountParityIntroDemo(levelId);
    return;
  }
  const canvas = document.getElementById('world');
  document.getElementById('game-version').textContent = 'v'+version;
  const renderer = new WebGLRenderer({
    canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance'
  });
  try {
    const store = createProgressStore(previewMode);
    const config = {
      levelId, previewMode,
      onComplete({levelId: completedLevel}) {
        store.setItem(completionKey(completedLevel),'1');
      }
    };
    if (levelId === 1) {
      const {level1Bridge} = await import('./levels/Level1Bridge.tsx');
      const runtime = level1Bridge.mount(renderer, config);
      window.addEventListener('pagehide', function release(event) {
        if (event.persisted) return;
        window.removeEventListener('pagehide', release);
        runtime.unmount();
        renderer.dispose();
      });
    } else {
      if(levelId===2||levelId===3){
        const {dialogueScripts}=await import('./dialogueScripts.js');
        try{await dialogueScripts[levelId].loadDialogue();}catch(error){console.warn(error);}
      }
      const {mountLevel} = await import('./levelRuntime.js');
      mountLevel(renderer, config);
    }
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}

start().catch(error => {
  document.getElementById('error').hidden = false;
  console.error(error);
});

import { createElement, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useGLTF } from '@react-three/drei/core/Gltf.js';

// Load with Drei's cache while sharing the game's existing scene and render loop.
function CatAsset({ ready }) {
  const { scene } = useGLTF(import.meta.env.BASE_URL+'models/cute-cat.glb', false, false);
  useEffect(() => { ready(scene.clone(true)); }, [scene, ready]);
  return null;
}
export function loadCat(ready) {
  const loader = createRoot(document.createDocumentFragment());
  let mounted = true;
  const dispose = () => {
    if (!mounted) return;
    mounted = false;
    loader.unmount();
  };
  loader.render(createElement(Suspense, {fallback:null}, createElement(CatAsset, {
    ready(model) { ready(model); queueMicrotask(dispose); }
  })));
  return dispose;
}


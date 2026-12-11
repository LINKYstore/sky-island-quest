export function createSceneScope() {
  const controller = new AbortController();
  const cleanups = [];
  const timers = new Set();
  const transient = new Map();
  const resources = new Set();
  const {signal} = controller;
  return {
    get active() { return !signal.aborted; },
    add(cleanup) {
      if (signal.aborted) cleanup();
      else cleanups.push(cleanup);
    },
    listen(target, type, listener, options) {
      const settings = typeof options === 'boolean' ? {capture:options} : options;
      target.addEventListener(type, listener, {...settings, signal});
    },
    observe(observer, target, options) {
      observer.observe(target, options);
      this.add(() => observer.disconnect());
    },
    timeout(callback, delay) {
      if (signal.aborted) return;
      const timer = setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) {
      clearTimeout(timer);
      timers.delete(timer);
    },
    animateTransient(element, frames, options) {
      const animation = element.animate(frames, options);
      transient.set(animation, element);
      animation.onfinish = () => {
        transient.delete(animation);
        element.remove();
      };
    },
    own(resource) { resources.add(resource); },
    dispose() {
      if (signal.aborted) return;
      controller.abort();
      timers.forEach(clearTimeout);
      timers.clear();
      for (const [animation, element] of transient) {
        animation.cancel();
        element.remove();
      }
      transient.clear();
      for (const cleanup of cleanups.reverse()) {
        try { cleanup(); } catch (error) { console.error('场景清理失败', error); }
      }
      cleanups.length = 0;
      for (const resource of resources) {
        try { resource.dispose(); } catch (error) { console.error('场景资源释放失败', error); }
      }
      resources.clear();
    }
  };
}

// Level 1 creates its own geometry and materials. Texture producers register ownership
// separately because cloned cat materials still reference textures in the GLTF cache.
export function disposeBridgeScene(scene, scope) {
  scene.traverse(object => {
    if (object.isInstancedMesh || object.isBatchedMesh) scope.own(object);
    if (object.geometry) scope.own(object.geometry);
    for (const material of [].concat(object.material ?? [], object.customDepthMaterial ?? [], object.customDistanceMaterial ?? [])) {
      scope.own(material);
    }
  });
  scene.clear();
}

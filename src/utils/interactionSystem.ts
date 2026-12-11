import { MathUtils, Object3D, Vector3 } from 'three';
import type { Camera } from 'three';
import { photonWords } from '../photonWords.js';
import './interactionSystem.css';

export type InteractionChoice = { label: string; action: string; disabled?: boolean };
export type InteractionPage = { title: string; text: string | readonly string[]; choices?: readonly InteractionChoice[] };
export type InteractableEntity = InteractionPage & {
  id: string;
  type: 'npc_chat' | 'shop_trade' | 'lore_sign' | 'quest_giver';
  position: readonly [number, number, number];
  radius?: number;
  available?: (player: Vector3) => boolean;
  promptHeight?: number;
  facingOffset?: number;
};

export function makeInteractionSystem(
  entities: readonly InteractableEntity[],
  actors: ReadonlyMap<string, Object3D>,
  onAction: (id: string, action: string) => InteractionPage | void,
  onOpen: (entity: InteractableEntity) => InteractionPage | void,
) {
  const dialog = document.createElement('dialog');
  dialog.className = 'world-dialog';
  const hint = document.createElement('button');
  hint.className = 'world-interaction-hint';
  hint.hidden = true;
  document.body.append(dialog, hint);

  const points = entities.map(entity => ({ entity, position: new Vector3(...entity.position) }));
  let nearest: InteractableEntity | undefined;
  let active: InteractableEntity | undefined;
  let anchor: Vector3 | undefined;
  let page: InteractionPage | undefined;
  let pageIndex = 0;
  const projected = new Vector3();
  const world = new Vector3();
  const cameraSpace = new Vector3();
  const worldTarget = new Vector3();

  function render(focus?: string) {
    if (!page) return;
    const current = page;
    const pageSize = innerHeight < 450 ? 40 : 60;
    const paragraphs = typeof current.text === 'string' ? [current.text] : current.text;
    const pages = paragraphs.flatMap(paragraph => {
      const chars = Array.from(paragraph);
      return Array.from({ length: Math.max(1, Math.ceil(chars.length / pageSize)) },
        (_, index) => chars.slice(index * pageSize, (index + 1) * pageSize).join(''));
    });
    pageIndex = Math.min(pageIndex, Math.max(0, pages.length - 1));
    const title = document.createElement('h2');
    title.textContent = current.title;
    title.id = 'world-dialog-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const body = document.createElement('p');
    body.setAttribute('aria-live', 'polite');
    photonWords(body, pages[pageIndex] ?? '');
    const controls = document.createElement('div');
    controls.className = 'world-dialog-controls';
    function button(label: string, action: string, click: () => void, disabled = false) {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = label;
      element.dataset.action = action;
      element.disabled = disabled;
      element.onclick = click;
      controls.append(element);
    }
    if (pageIndex > 0) button('◂ 上一页', 'back', () => { pageIndex--; render('back'); });
    if (pageIndex + 1 < pages.length) {
      button('继续 ▸', 'next', () => { pageIndex++; render('next'); });
    } else {
      for (const choice of current.choices ?? []) {
        button(choice.label, choice.action, () => {
          const next = onAction(active?.id ?? '', choice.action);
          if (next) show(next);
        }, choice.disabled);
      }
    }
    button(current.choices?.length?'告别':'确定', 'close', () => dialog.close());
    dialog.replaceChildren(title, body, controls);
    if (!dialog.open) dialog.showModal();
    const buttons = Array.from(controls.querySelectorAll('button:not(:disabled)'));
    (buttons.find(button => button.dataset.action === focus)
      ?? buttons.find(button => button.dataset.action !== 'back') ?? buttons[0])?.focus();
  }

  function show(next: InteractionPage, point = anchor) {
    page = next;
    anchor = point;
    pageIndex = 0;
    if (!dialog.open) {
      dialog.style.left = '6px';
      dialog.style.top = '6px';
    }
    hint.hidden = true;
    render();
  }

  function interact() {
    if (!nearest || dialog.open) return false;
    active = nearest;
    const actor = actors.get(active.id);
    const point = points.find(point => point.entity === active)!;
    show(onOpen(active) ?? active, actor?.position ?? point.position);
    return true;
  }

  dialog.addEventListener('close', () => {
    active = undefined;
    anchor = undefined;
    page = undefined;
  });
  window.addEventListener('resize', () => { if (dialog.open) render(); });

  return {
    get open() { return dialog.open; },
    get anchor() { return dialog.open ? anchor : undefined; },
    setFallback(handler: () => void) { hint.onclick = handler; },
    interact,
    show,
    close() {
      dialog.close();
      nearest = undefined;
      hint.hidden = true;
    },
    update(player: Vector3, camera: Camera, dt: number, fallback?: { position: Vector3; title: string }, suppressHint = false) {
      const actor = dialog.open && active ? actors.get(active.id) : undefined;
      if (actor) {
        const angle = Math.atan2(player.x - actor.position.x, player.z - actor.position.z) + (active?.facingOffset ?? 0) - actor.rotation.y;
        actor.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-8 * dt));
      }

      let distance = Infinity;
      nearest = undefined;
      let target: Vector3 | undefined;
      for (const { entity, position } of points) {
        if (entity.available && !entity.available(player)) continue;
        const actor = actors.get(entity.id);
        const point = actor ? actor.getWorldPosition(world) : position;
        const range = player.distanceTo(point);
        if (range > (entity.radius ?? 2.6) || range >= distance) continue;
        distance = range;
        nearest = entity;
        target = worldTarget.copy(point);
      }
      if (fallback && player.distanceTo(fallback.position) < distance) {
        nearest = undefined;
        target = fallback.position;
      }

      if (dialog.open && anchor) {
        projected.copy(anchor);
        projected.y += active?.promptHeight ?? 2;
        projected.project(camera);
        const width = dialog.offsetWidth, height = dialog.offsetHeight;
        dialog.style.left = MathUtils.clamp((projected.x * .5 + .5) * innerWidth - width / 2, 6, Math.max(6, innerWidth - width - 6)) + 'px';
        dialog.style.top = MathUtils.clamp((.5 - projected.y * .5) * innerHeight - height, 6, Math.max(6, innerHeight - height - 6)) + 'px';
      }
      if (!target || dialog.open || suppressHint) {
        hint.hidden = true;
        return;
      }
      projected.copy(target);
      projected.y += nearest?.promptHeight ?? 2;
      cameraSpace.copy(projected).applyMatrix4(camera.matrixWorldInverse);
      projected.project(camera);
      hint.hidden = cameraSpace.z >= 0 || Math.abs(projected.x) > .94 || Math.abs(projected.y) > .96 || projected.z > 1;
      const text = (nearest?.title ?? fallback?.title ?? '') + '  [按 E 互动]';
      if (hint.getAttribute('aria-label') !== text) photonWords(hint, text);
      hint.style.left = (50 + projected.x * 50) + '%';
      hint.style.top = (50 - projected.y * 50) + '%';
    },
    camera(eye: Vector3, aim: Vector3, player: Vector3) {
      if (!active || !anchor || !dialog.open) return;
      world.copy(anchor).lerp(player, .45);
      world.y += 1.2;
      eye.lerp(world, .27);
      aim.lerp(world, .78);
    }
  };
}




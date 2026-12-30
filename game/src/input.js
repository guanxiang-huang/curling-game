// Mouse and keyboard input, translated into game-space callbacks. The canvas is scaled
// to fit the window, so pointer positions are mapped back into 1280x720 logical space
// here and the rest of the game never thinks about device pixels.

import { VIEW } from './config.js';

export function attachInput(canvas, handlers) {
  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * VIEW.width / rect.width,
      y: (event.clientY - rect.top) * VIEW.height / rect.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    handlers.onMove(toGame(event));
  });
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    handlers.onPress(toGame(event));
  });
  canvas.addEventListener('pointerup', (event) => {
    handlers.onRelease(toGame(event));
  });
  canvas.addEventListener('pointercancel', () => handlers.onRelease(null));
  canvas.addEventListener('lostpointercapture', () => handlers.onRelease(null));
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    handlers.onWheel(event.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const held = new Set();
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    handlers.onKeyDown(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    held.delete(key);
    handlers.onKeyUp(key);
  });
  window.addEventListener('blur', () => {
    held.clear();
    handlers.onBlur();
  });

  return { isHeld: (key) => held.has(key) };
}

export function inside(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

// input.js — mouse and keyboard for the desktop browser: pointer
// coordinates are scaled from the displayed canvas to the 1280x720
// world, and keys switch tools or drive the simulation.

import { TOOL_KEYS } from './tools.js';

export function bindInput(canvas, game) {
  const toWorld = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = toWorld(e);
    game.onPointerDown(x, y);
  });
  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toWorld(e);
    game.onPointerMove(x, y);
  });
  canvas.addEventListener('pointerup', (e) => {
    const { x, y } = toWorld(e);
    game.onPointerUp(x, y);
  });
  canvas.addEventListener('pointerleave', () => game.onPointerLeave());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    game.sound.unlock();
    const key = e.key.toLowerCase();
    if (TOOL_KEYS[e.key]) { game.setTool(TOOL_KEYS[e.key]); return; }
    if (key === ' ') { e.preventDefault(); game.togglePause(); }
    else if (key === 'r') game.resetScene();
    else if (key === 'g') game.toggleGravity();
    else if (key === 'w') game.windGust();
    else if (key === 'x') game.shakeWorld();
    else if (key === 'c') game.clearParts();
    else if (key === 'm') game.toggleMute();
  });
}

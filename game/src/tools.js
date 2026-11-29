// tools.js — the build toolbar's tools: what a click or a drag does in
// the world. Beam, rope and spring are drawn by dragging; boxes, balls,
// wheels and pins drop on click; the bomb explodes; delete removes a
// whole part; drag grabs a particle and throws it.

import { makeBox, makeBall, makeWheel, makeBeam, makeRope, makeSpring, makePin } from './parts.js';

export const TOOL_KEYS = {
  1: 'beam', 2: 'box', 3: 'ball', 4: 'wheel', 5: 'rope',
  6: 'spring', 7: 'pin', 8: 'bomb', 9: 'delete', 0: 'drag',
};

export class Tools {
  constructor(world, parts, fx) {
    this.world = world;
    this.parts = parts;   // the game's live part list (mutated in place)
    this.fx = fx;         // {dust, flash, sound, onPlace}
    this.current = 'beam';
    this.dragStart = null;
    this.grabbed = null;  // {particle, x, y}
    this.mouse = { x: 0, y: 0, inside: false };
  }

  setTool(name) {
    this.current = name;
    this.dragStart = null;
    this.grabbed = null;
  }

  nearestParticle(x, y, maxD = 34) {
    let best = null, bestD = maxD;
    for (const p of this.world.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  partOf(particle) {
    return this.parts.find((part) => part.pts.includes(particle)) || null;
  }

  pointerDown(x, y) {
    this.mouse.x = x; this.mouse.y = y;
    const tool = this.current;
    if (tool === 'drag') {
      const p = this.nearestParticle(x, y, 46);
      if (p && !p.fixed) this.grabbed = { particle: p };
      return;
    }
    if (tool === 'bomb') {
      this.world.explode(x, y, 190, 34);
      this.fx.flash(x, y);
      this.fx.dust(x, y, 26, '#f0836f');
      this.fx.sound('boom');
      return;
    }
    if (tool === 'delete') {
      const p = this.nearestParticle(x, y, 60);
      const part = p && this.partOf(p);
      if (part) {
        this.fx.dust(part.cx(), part.cy(), 14, '#cdd8e2');
        this.world.removeBody(part.pts);
        const i = this.parts.indexOf(part);
        if (i >= 0) this.parts.splice(i, 1);
        this.fx.sound('pop');
      }
      return;
    }
    if (tool === 'beam' || tool === 'rope' || tool === 'spring') {
      this.dragStart = { x, y };
      return;
    }
    // Single-click placements.
    let part = null;
    if (tool === 'box') part = makeBox(this.world, x, y, 70, 54, 'wood');
    else if (tool === 'ball') part = makeBall(this.world, x, y, 20, 'steel');
    else if (tool === 'wheel') part = makeWheel(this.world, x, y, 20);
    else if (tool === 'pin') part = makePin(this.world, x, y);
    if (part) {
      this.parts.push(part);
      this.fx.dust(x, y, 6, '#e0c48f');
      this.fx.sound('place');
      this.fx.onPlace();
    }
  }

  pointerMove(x, y) {
    this.mouse.x = x; this.mouse.y = y; this.mouse.inside = true;
    if (this.grabbed) {
      const p = this.grabbed.particle;
      // Drag the particle toward the mouse with a soft spring.
      p.x += (x - p.x) * 0.55;
      p.y += (y - p.y) * 0.55;
      p.ox = p.x - (x - p.x) * 0.1;
      p.oy = p.y - (y - p.y) * 0.1;
    }
  }

  pointerUp(x, y) {
    if (this.grabbed) { this.grabbed = null; return; }
    if (!this.dragStart) return;
    const { x: x1, y: y1 } = this.dragStart;
    this.dragStart = null;
    const len = Math.hypot(x - x1, y - y1);
    if (len < 18) return;
    const tool = this.current;
    let part = null;
    if (tool === 'beam') {
      const cl = Math.min(len, 280);
      const t = cl / len;
      part = makeBeam(this.world, x1, y1, x1 + (x - x1) * t, y1 + (y - y1) * t, 'wood');
    } else if (tool === 'rope') {
      part = makeRope(this.world, x1, y1, x, y, Math.max(4, Math.min(14, Math.round(len / 26))));
    } else if (tool === 'spring') {
      part = makeSpring(this.world, x1, y1, x, y);
    }
    if (part) {
      this.parts.push(part);
      this.fx.sound('place');
      this.fx.onPlace();
    }
  }

  // Ghost preview for the tool in hand, drawn under the mouse.
  ghost() {
    const { x, y } = this.mouse;
    if (!this.mouse.inside) return null;
    if (this.dragStart) {
      return { kind: 'beam', x1: this.dragStart.x, y1: this.dragStart.y, x2: x, y2: y };
    }
    if (this.current === 'box') return { kind: 'box', x, y };
    if (this.current === 'ball') return { kind: 'ball', x, y, r: 20 };
    if (this.current === 'wheel') return { kind: 'wheel', x, y, r: 20 };
    if (this.current === 'pin') return { kind: 'pin', x, y, r: 10 };
    if (this.current === 'bomb') return { kind: 'bomb', x, y, r: 26 };
    return null;
  }

  dragLine() {
    if (!this.grabbed) return null;
    const p = this.grabbed.particle;
    return { x1: p.x, y1: p.y, x2: this.mouse.x, y2: this.mouse.y };
  }
}

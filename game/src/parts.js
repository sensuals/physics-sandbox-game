// parts.js — factories that build playable parts out of particles and
// constraints: wood boxes, steel balls, wheels, beams, ropes, springs,
// pins and the little rover vehicle. Every part is original art drawn
// from its own particles, with a material name the renderer textures.

import { Particle, Constraint } from './physics.js';

export const MATERIALS = {
  wood:   { fill: '#b5773a', dark: '#8a5424', light: '#d99a55', grain: '#7c4a1e' },
  steel:  { fill: '#9aa7b5', dark: '#5f6d7c', light: '#cdd8e2', grain: '#6d7d8d' },
  stone:  { fill: '#8d8d96', dark: '#5f5f68', light: '#b9b9c2', grain: '#6a6a73' },
  rubber: { fill: '#33383f', dark: '#17191d', light: '#565e68', grain: '#22262b' },
  rope:   { fill: '#c9a86a', dark: '#8f7442', light: '#e0c48f', grain: '#a08048' },
  red:    { fill: '#d94f3d', dark: '#96301f', light: '#f0836f', grain: '#a83a2a' },
  blue:   { fill: '#3d7bd9', dark: '#24509c', light: '#6ea3ef', grain: '#2c5ea8' },
  yellow: { fill: '#f2c230', dark: '#b8891a', light: '#ffd94d', grain: '#c79a20' },
  green:  { fill: '#4da34d', dark: '#2f6b2f', light: '#7cc47c', grain: '#3a7d3a' },
};

function link(world, a, b, type, stiffness, breakAt) {
  return world.addConstraint(new Constraint(a, b, type, stiffness, breakAt));
}

// A wood box: four corner particles, stiff edges + diagonals so it holds
// its shape until a hard hit snaps a joint.
export function makeBox(world, cx, cy, w, h, mat = 'wood') {
  const hw = w / 2, hh = h / 2;
  const pts = [
    world.addParticle(new Particle(cx - hw, cy - hh, 5, mat)),
    world.addParticle(new Particle(cx + hw, cy - hh, 5, mat)),
    world.addParticle(new Particle(cx + hw, cy + hh, 5, mat)),
    world.addParticle(new Particle(cx - hw, cy + hh, 5, mat)),
  ];
  const cons = [];
  for (let i = 0; i < 4; i++) cons.push(link(world, pts[i], pts[(i + 1) % 4], 'frame', 1, 26));
  cons.push(link(world, pts[0], pts[2], 'frame', 1, 26));
  cons.push(link(world, pts[1], pts[3], 'frame', 1, 26));
  return { kind: 'box', pts, cons, mat, cx: () => avg(pts, 'x'), cy: () => avg(pts, 'y') };
}

// A solid ball: one heavy particle that rolls and bounces.
export function makeBall(world, x, y, r, mat = 'steel') {
  const p = world.addParticle(new Particle(x, y, r, mat));
  return { kind: 'ball', pts: [p], cons: [], mat, cx: () => p.x, cy: () => p.y };
}

// A wheel: a hub particle with a rolling radius; spin is drawn from travel.
export function makeWheel(world, x, y, r, mat = 'rubber') {
  const p = world.addParticle(new Particle(x, y, r, mat));
  return { kind: 'wheel', pts: [p], cons: [], mat, cx: () => p.x, cy: () => p.y };
}

// A beam between two points: two particles, one stiff stick. Long beams sag.
export function makeBeam(world, x1, y1, x2, y2, mat = 'wood') {
  const a = world.addParticle(new Particle(x1, y1, 4, mat));
  const b = world.addParticle(new Particle(x2, y2, 4, mat));
  const c = link(world, a, b, 'beam', 1, 22);
  return { kind: 'beam', pts: [a, b], cons: [c], mat };
}

// A rope: a chain of small particles, slack links that only pull.
export function makeRope(world, x1, y1, x2, y2, segments = 8) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(world.addParticle(new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, 'rope')));
  }
  const cons = [];
  for (let i = 0; i < segments; i++) cons.push(link(world, pts[i], pts[i + 1], 'rope', 1, 14));
  return { kind: 'rope', pts, cons, mat: 'rope' };
}

// A spring between two points: soft, stretchy, bouncy.
export function makeSpring(world, x1, y1, x2, y2) {
  const a = world.addParticle(new Particle(x1, y1, 4, 'yellow'));
  const b = world.addParticle(new Particle(x2, y2, 4, 'yellow'));
  const c = link(world, a, b, 'spring', 0.45, 60);
  return { kind: 'spring', pts: [a, b], cons: [c], mat: 'yellow' };
}

// A fixed anchor point the player can hang things from.
export function makePin(world, x, y) {
  const p = world.addParticle(new Particle(x, y, 6, 'steel', true));
  return { kind: 'pin', pts: [p], cons: [], mat: 'steel' };
}

// The rover: a box chassis on two wheels, axles stiff, body red.
export function makeRover(world, x, y) {
  const chassis = makeBox(world, x, y - 16, 96, 30, 'red');
  const w1 = makeWheel(world, x - 32, y + 8, 17);
  const w2 = makeWheel(world, x + 32, y + 8, 17);
  const cons = [
    ...chassis.cons,
    link(world, chassis.pts[3], w1.pts[0], 'axle', 1, Infinity),
    link(world, chassis.pts[2], w2.pts[0], 'axle', 1, Infinity),
    link(world, chassis.pts[0], w1.pts[0], 'axle', 0.6, Infinity),
    link(world, chassis.pts[1], w2.pts[0], 'axle', 0.6, Infinity),
  ];
  return {
    kind: 'rover', pts: [...chassis.pts, ...w1.pts, ...w2.pts], cons,
    mat: 'red', chassis, wheels: [w1, w2],
    cx: () => avg(chassis.pts, 'x'), cy: () => avg(chassis.pts, 'y'),
  };
}

// A wrecking ball on a rope, hung from a pin — the tower's worst enemy.
export function makeWrecker(world, x, y) {
  const pin = makePin(world, x, y - 190);
  const rope = makeRope(world, x, y - 190, x, y - 30, 6);
  const ball = makeBall(world, x, y, 26, 'stone');
  const c1 = link(world, pin.pts[0], rope.pts[0], 'rope', 1, Infinity);
  const c2 = link(world, rope.pts[rope.pts.length - 1], ball.pts[0], 'rope', 1, Infinity);
  return {
    kind: 'wrecker', pts: [...pin.pts, ...rope.pts, ...ball.pts],
    cons: [...rope.cons, c1, c2], mat: 'stone',
    cx: () => ball.pts[0].x, cy: () => ball.pts[0].y,
  };
}

export function avg(pts, key) {
  return pts.reduce((s, p) => s + p[key], 0) / pts.length;
}

// scenes.js — the pre-built worlds: ground, ramps, cliffs and pads as
// static segments, plus the parts that fill each scene. Every scene is
// deterministic: the same scene always starts the same way, so a
// screenshot preset (?shot=tower|flight|bridge|build) is reproducible.

import { StaticSegment, Constraint } from './physics.js';
import { makeBox, makeBall, makeWheel, makeBeam, makeRope, makeSpring, makePin, makeRover, makeWrecker } from './parts.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 660;

// Flat ground with a back wall the eye can read.
export function groundStatics() {
  return [
    new StaticSegment(-40, GROUND_Y, WORLD_W + 40, GROUND_Y, 'grass'),
    new StaticSegment(-40, GROUND_Y, -40, -40, 'stone'),
    new StaticSegment(WORLD_W + 40, GROUND_Y, WORLD_W + 40, -40, 'stone'),
  ];
}

// A stacked tower of wood boxes with a wrecker ball above it.
export function buildTower(world) {
  const parts = [];
  const bx = 640, bw = 74, bh = 54;
  for (let row = 0; row < 6; row++) {
    const y = GROUND_Y - bh / 2 - row * (bh + 2);
    for (let i = 0; i < 3; i++) {
      const x = bx + (i - 1) * (bw + 2);
      parts.push(makeBox(world, x, y, bw, bh, row % 2 ? 'wood' : 'yellow'));
    }
  }
  parts.push(makeBox(world, bx, GROUND_Y - bh / 2 - 6 * (bh + 2), 90, 40, 'red'));
  parts.push(makeBall(world, 300, 120, 22, 'blue'));
  parts.push(makeBall(world, 980, 100, 18, 'green'));
  const wrecker = makeWrecker(world, 640, 300);
  parts.push(wrecker);
  // Give the wrecker a swing so the tower is mid-collapse within a second.
  for (const p of wrecker.pts) { p.ox = p.x + 60; }
  return { parts, towerBlocks: parts.filter((p) => p.kind === 'box') };
}

// A launch ramp, a rover flying off it, and a landing pad in the sky.
export function buildFlight(world) {
  const statics = [
    ...groundStatics(),
    new StaticSegment(120, GROUND_Y, 420, 470, 'ramp'),   // the ramp
    new StaticSegment(420, 470, 560, 470, 'ramp'),        // ramp lip
    new StaticSegment(880, 470, 1080, 470, 'pad'),        // sky pad
    new StaticSegment(880, 470, 880, 540, 'pad'),
    new StaticSegment(1080, 470, 1080, 540, 'pad'),
  ];
  const parts = [];
  const rover = makeRover(world, 330, 420);
  parts.push(rover);
  // Launch velocity: up the ramp and into the air (~780 px/s right, ~480 up).
  for (const p of rover.pts) { p.ox = p.x - 6; p.oy = p.y + 4; }
  parts.push(makeBall(world, 700, 150, 16, 'yellow'));
  parts.push(makeBall(world, 1150, 120, 20, 'blue'));
  parts.push(makeBox(world, 150, 600, 60, 44, 'wood'));
  return { parts, rover, statics };
}

// Two cliffs, a plank bridge sagging between them, balls rolling over it,
// and a domino row toppling on the far side.
export function buildBridge(world) {
  const statics = [
    new StaticSegment(-40, GROUND_Y, 380, GROUND_Y, 'grass'),
    new StaticSegment(900, GROUND_Y, WORLD_W + 40, GROUND_Y, 'grass'),
    new StaticSegment(-40, GROUND_Y - 190, 380, GROUND_Y - 190, 'grass'),
    new StaticSegment(900, GROUND_Y - 190, WORLD_W + 40, GROUND_Y - 190, 'grass'),
    new StaticSegment(380, GROUND_Y, 380, GROUND_Y - 190, 'stone'),
    new StaticSegment(900, GROUND_Y, 900, GROUND_Y - 190, 'stone'),
  ];
  const parts = [];
  // Bridge deck: planks chained edge to edge, pinned at both cliffs.
  const deckY = GROUND_Y - 190;
  let prev = null;
  for (let i = 0; i < 9; i++) {
    const x = 400 + i * 58;
    const beam = makeBeam(world, x, deckY, x + 58, deckY, 'wood');
    parts.push(beam);
    if (i === 0) {
      const pin = makePin(world, 380, deckY);
      parts.push(pin);
      world.addConstraint(new Constraint(pin.pts[0], beam.pts[0], 'beam', 1, Infinity));
    }
    if (prev) world.addConstraint(new Constraint(prev.pts[1], beam.pts[0], 'beam', 1, 18));
    if (i === 8) {
      const pin = makePin(world, 900, deckY);
      parts.push(pin);
      world.addConstraint(new Constraint(pin.pts[0], beam.pts[1], 'beam', 1, Infinity));
    }
    prev = beam;
  }
  // Balls rolling onto the bridge from the left cliff.
  const colors = ['red', 'blue', 'yellow', 'green', 'steel'];
  colors.forEach((c, i) => {
    const b = makeBall(world, 120 + i * 46, deckY - 60 - i * 8, 17, c);
    for (const p of b.pts) { p.ox = p.x - 14; }
    parts.push(b);
  });
  // Domino row on the right cliff, first one tipped.
  for (let i = 0; i < 7; i++) {
    const d = makeBox(world, 950 + i * 44, GROUND_Y - 40, 16, 80, i % 2 ? 'red' : 'wood');
    if (i === 0) for (const p of d.pts) { p.x += 14; p.ox = p.x + 20; }
    parts.push(d);
  }
  const rover = makeRover(world, 200, deckY - 60);
  parts.push(rover);
  return { parts, rover, statics };
}

// The build yard: a crane with a hanging load, a half-built house frame,
// and a pile of spare parts waiting to be placed.
export function buildBuildYard(world) {
  const statics = [
    ...groundStatics(),
    new StaticSegment(120, GROUND_Y, 420, GROUND_Y, 'grass'),
  ];
  const parts = [];
  // Crane mast + jib (static-drawn in render) with a rope + hanging box.
  const pin = makePin(world, 180, 180);
  parts.push(pin);
  const rope = makeRope(world, 180, 180, 330, 330, 6);
  parts.push(rope);
  const load = makeBox(world, 330, 380, 70, 50, 'yellow');
  parts.push(load);
  world.addConstraint(new Constraint(pin.pts[0], rope.pts[0], 'rope', 1, Infinity));
  world.addConstraint(new Constraint(rope.pts[rope.pts.length - 1], load.pts[0], 'rope', 1, Infinity));
  // Half-built house frame: two wall stacks, a tied roof ridge, all pinned
  // together so the frame stands while the player finishes it. The two
  // foundation boxes are anchored to the ground like footings.
  const wallA = makeBox(world, 700, GROUND_Y - 27, 60, 54, 'wood');
  parts.push(wallA);
  const wallB = makeBox(world, 700, GROUND_Y - 83, 60, 54, 'wood');
  parts.push(wallB);
  const wallD = makeBox(world, 940, GROUND_Y - 27, 60, 54, 'wood');
  parts.push(wallD);
  const wallE = makeBox(world, 940, GROUND_Y - 83, 60, 54, 'wood');
  parts.push(wallE);
  for (const p of [wallA.pts[2], wallA.pts[3], wallD.pts[2], wallD.pts[3]]) {
    p.fixed = true; p.invMass = 0; p.ox = p.x; p.oy = p.y;
  }
  const roof1 = makeBeam(world, 700, GROUND_Y - 110, 820, GROUND_Y - 170, 'wood');
  parts.push(roof1);
  const roof2 = makeBeam(world, 820, GROUND_Y - 170, 940, GROUND_Y - 110, 'wood');
  parts.push(roof2);
  const tie = makeBeam(world, 730, GROUND_Y - 110, 910, GROUND_Y - 110, 'wood');
  parts.push(tie);
  world.addConstraint(new Constraint(wallB.pts[1], roof1.pts[0], 'beam', 1, Infinity));
  world.addConstraint(new Constraint(roof1.pts[1], roof2.pts[0], 'beam', 1, Infinity));
  world.addConstraint(new Constraint(roof2.pts[1], wallE.pts[0], 'beam', 1, Infinity));
  world.addConstraint(new Constraint(wallB.pts[1], tie.pts[0], 'beam', 1, Infinity));
  world.addConstraint(new Constraint(tie.pts[1], wallE.pts[0], 'beam', 1, Infinity));
  // Spare parts pile.
  parts.push(makeBall(world, 1050, 620, 20, 'red'));
  parts.push(makeBall(world, 1100, 600, 16, 'blue'));
  parts.push(makeBox(world, 1150, 620, 56, 44, 'green'));
  parts.push(makeWheel(world, 1000, 630, 20));
  return { parts, statics };
}

// Free play: a small starter set so the canvas is never empty.
export function buildFree(world) {
  const parts = [];
  parts.push(makeBox(world, 500, 600, 70, 54, 'wood'));
  parts.push(makeBox(world, 580, 600, 70, 54, 'yellow'));
  parts.push(makeBox(world, 540, 545, 70, 54, 'red'));
  parts.push(makeBall(world, 800, 500, 22, 'blue'));
  parts.push(makeBall(world, 900, 550, 18, 'green'));
  parts.push(makeWheel(world, 300, 620, 22));
  const pin = makePin(world, 1050, 200);
  parts.push(pin);
  const rope = makeRope(world, 1050, 200, 1050, 380, 7);
  parts.push(rope);
  const load = makeBall(world, 1050, 410, 20, 'steel');
  parts.push(load);
  world.addConstraint(new Constraint(pin.pts[0], rope.pts[0], 'rope', 1, Infinity));
  world.addConstraint(new Constraint(rope.pts[rope.pts.length - 1], load.pts[0], 'rope', 1, Infinity));
  return { parts };
}

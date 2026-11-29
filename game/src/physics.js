// physics.js — a small Verlet point-and-stick physics engine.
// Bodies are built from particles joined by distance constraints, so beams,
// boxes, ropes, wheels and bridges all share one solver: gravity pulls,
// constraints hold shapes together, and joints snap when over-stressed.

export class Particle {
  constructor(x, y, radius, material, fixed = false) {
    this.x = x; this.y = y; this.ox = x; this.oy = y;
    this.r = radius; this.mat = material;
    this.fixed = fixed;
    this.invMass = fixed ? 0 : 1;
    this.id = Particle.nextId++;
    this.spin = 0; this.spinV = 0;
  }
}
Particle.nextId = 1;

export class Constraint {
  // type: 'beam' | 'rope' | 'spring' | 'axle' | 'frame'
  constructor(a, b, type = 'beam', stiffness = 1, breakAt = Infinity) {
    this.a = a; this.b = b; this.type = type;
    this.stiffness = stiffness; this.breakAt = breakAt;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.alive = true;
    this.id = Constraint.nextId++;
  }
  strain() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return Math.abs(d - this.rest);
  }
}
Constraint.nextId = 1;

// A static line segment the world collides with: ground, ramps, pads, cliffs.
export class StaticSegment {
  constructor(x1, y1, x2, y2, material = 'stone') {
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2; this.mat = material;
  }
}

export class World {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.particles = [];
    this.constraints = [];
    this.statics = [];
    this.gravity = 1500;       // px / s^2
    this.gravityOn = true;
    this.wind = 0;             // px / s^2, decays toward 0
    this.damping = 0.999;
    this.iterations = 5;
    this.substeps = 2;
    this.time = 0;
    this.onBreak = null;       // (constraint, x, y) => void
    this.onImpact = null;      // (x, y, strength) => void
  }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  addStatic(s) { this.statics.push(s); return s; }
  clearStatics() { this.statics = []; }

  removeBody(particles) {
    const set = new Set(particles);
    this.particles = this.particles.filter((p) => !set.has(p));
    this.constraints = this.constraints.filter((c) => !set.has(c.a) && !set.has(c.b));
  }

  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.fixed) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const f = (1 - d / radius) * power;
      p.ox -= (dx / d) * f; p.oy -= (dy / d) * f;
    }
  }

  step(dt) {
    const h = dt / this.substeps;
    for (let s = 0; s < this.substeps; s++) {
      this.integrate(h);
      for (let i = 0; i < this.iterations; i++) this.solveConstraints();
      this.collide();
      this.breakOverstressed();
    }
    this.wind *= Math.pow(0.4, dt);
    this.time += dt;
  }

  integrate(h) {
    const g = this.gravityOn ? this.gravity : 0;
    const gx = this.wind, gy = g;
    for (const p of this.particles) {
      if (p.fixed) { p.ox = p.x; p.oy = p.y; continue; }
      const vx = (p.x - p.ox) * this.damping;
      const vy = (p.y - p.oy) * this.damping;
      p.ox = p.x; p.oy = p.y;
      p.x += vx + gx * h * h;
      p.y += vy + gy * h * h;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (!c.alive) continue;
      const a = c.a, b = c.b;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - c.rest) / d;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      // Ropes only pull, never push. Springs are soft.
      if (c.type === 'rope' && d < c.rest) continue;
      const k = c.type === 'spring' ? c.stiffness * 0.35 : c.stiffness;
      const offX = dx * diff * k, offY = dy * diff * k;
      a.x += offX * (a.invMass / w); a.y += offY * (a.invMass / w);
      b.x -= offX * (b.invMass / w); b.y -= offY * (b.invMass / w);
    }
  }

  collide() {
    // Particles against static segments.
    for (const p of this.particles) {
      if (p.fixed) continue;
      for (const s of this.statics) {
        const hit = collideParticleSegment(p, s);
        if (hit > 0.6 && this.onImpact) this.onImpact(p.x, p.y, hit);
      }
      // Walls and ceiling.
      if (p.x < p.r) { p.x = p.r; }
      if (p.x > this.w - p.r) { p.x = this.w - p.r; }
      if (p.y < p.r) { p.y = p.r; }
    }
    // Particle against particle (balls, box corners, wheels).
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.fixed && b.fixed) continue;
        const minD = a.r + b.r;
        if (minD <= 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        a.x -= dx * push * (a.invMass / w) * 0.8;
        a.y -= dy * push * (a.invMass / w) * 0.8;
        b.x += dx * push * (b.invMass / w) * 0.8;
        b.y += dy * push * (b.invMass / w) * 0.8;
      }
    }
  }

  breakOverstressed() {
    for (const c of this.constraints) {
      if (!c.alive || c.breakAt === Infinity) continue;
      if (c.strain() > c.breakAt) {
        c.alive = false;
        if (this.onBreak) this.onBreak(c, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
      }
    }
    if (this.constraints.some((c) => !c.alive)) {
      this.constraints = this.constraints.filter((c) => c.alive);
    }
  }
}

// Push a particle out of a static segment; returns impact strength 0..~3.
export function collideParticleSegment(p, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
  let px = p.x - cx, py = p.y - cy;
  const d = Math.hypot(px, py);
  const minD = p.r;
  if (d >= minD) return 0;
  const nx = d === 0 ? 0 : px / d, ny = d === 0 ? -1 : py / d;
  const depth = minD - d;
  p.x += nx * depth; p.y += ny * depth;
  // Friction + a little bounce: damp the velocity along the surface.
  const vx = p.x - p.ox, vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    p.ox = p.x - (vx - vn * nx * 1.25) * 0.985;
    p.oy = p.y - (vy - vn * ny * 1.25) * 0.985;
    return Math.min(3, -vn / 90);
  }
  return 0.05;
}

// main.js — TUMBLEWORKS: wires the engine, parts, scenes, tools, renderer
// and goals into one playable game loop. Also reads ?shot= presets so a
// screenshot run can open a scene already mid-collapse, mid-flight,
// mid-bridge-crossing or mid-build.

import { World } from './physics.js';
import { Renderer } from './render.js';
import { Tools } from './tools.js';
import { SoundBank } from './audio.js';
import { bindInput } from './input.js';
import { GROUND_Y, groundStatics, buildTower, buildFlight, buildBridge, buildBuildYard, buildFree } from './scenes.js';
import { makeRover, makeBall } from './parts.js';

const SCENE_NAMES = {
  tower: 'TOPPLE TOWER — knock it down!',
  rover: 'RAMP FLIGHT — land on the pad!',
  bridge: 'BRIDGE TEST — get the rover across!',
  build: 'BUILD YARD — finish the house!',
  free: 'FREE PLAY — build anything!',
};

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.world = new World(1280, 720);
    this.renderer = new Renderer(this.canvas);
    this.sound = new SoundBank();
    this.parts = [];
    this.scene = 'tower';
    this.paused = false;
    this.partsPlaced = 0;
    this.stars = 0;
    this.goalState = { tower: 0, bridge: 0, pad: 0 };
    this.goalDone = { tower: false, bridge: false, pad: false };
    this.towerStart = [];
    this.rover = null;
    this.shot = new URLSearchParams(location.search).get('shot') || null;
    this.frame = 0;
    this.last = performance.now();
    this.fps = 60;

    this.world.onBreak = (c, x, y) => {
      this.renderer.addDust(x, y, 10, '#c9a86a');
      this.renderer.addFlash(x, y);
      this.sound.play('break');
    };
    this.world.onImpact = (x, y, s) => {
      if (s > 1.1) { this.renderer.addDust(x, y, 3, '#d8cdb8'); this.sound.thud(s); }
    };

    this.tools = new Tools(this.world, this.parts, {
      dust: (x, y, n, c) => this.renderer.addDust(x, y, n, c),
      flash: (x, y) => this.renderer.addFlash(x, y),
      sound: (n) => this.sound.play(n),
      onPlace: () => { this.partsPlaced++; },
    });

    bindInput(this.canvas, this);
    this.bindChrome();
    this.loadScene(this.shotScene() || 'tower');
    if (this.shot === 'build') this.tools.setTool('beam');
    requestAnimationFrame((t) => this.loop(t));
  }

  shotScene() {
    if (this.shot === 'collapse') return 'tower';
    if (this.shot === 'flight') return 'rover';
    if (this.shot === 'bridge') return 'bridge';
    if (this.shot === 'build') return 'build';
    return null;
  }

  bindChrome() {
    document.querySelectorAll('#buildTools button').forEach((b) => {
      b.addEventListener('click', () => this.setTool(b.dataset.tool));
    });
    document.querySelectorAll('#scenes button').forEach((b) => {
      b.addEventListener('click', () => this.loadScene(b.dataset.scene));
    });
    document.getElementById('btnPause').addEventListener('click', () => this.togglePause());
    document.getElementById('btnGravity').addEventListener('click', () => this.toggleGravity());
    document.getElementById('btnWind').addEventListener('click', () => this.windGust());
    document.getElementById('btnShake').addEventListener('click', () => this.shakeWorld());
    document.getElementById('btnClear').addEventListener('click', () => this.clearParts());
  }

  setTool(name) {
    this.tools.setTool(name);
    document.querySelectorAll('#buildTools button').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === name);
    });
  }

  loadScene(name) {
    this.scene = name;
    this.world = new World(1280, 720);
    this.parts = [];
    this.tools.world = this.world;
    this.tools.parts = this.parts;
    this.world.onBreak = (c, x, y) => {
      this.renderer.addDust(x, y, 10, '#c9a86a');
      this.renderer.addFlash(x, y);
      this.sound.play('break');
    };
    this.world.onImpact = (x, y, s) => {
      if (s > 1.1) { this.renderer.addDust(x, y, 3, '#d8cdb8'); this.sound.thud(s); }
    };
    this.towerStart = [];
    this.rover = null;
    let built;
    if (name === 'tower') {
      this.world.statics = groundStatics();
      built = buildTower(this.world);
      this.towerStart = built.towerBlocks.map((b) => ({ x: b.cx(), y: b.cy(), part: b }));
    } else if (name === 'rover') {
      built = buildFlight(this.world);
      this.world.statics = built.statics;
      this.rover = built.rover;
    } else if (name === 'bridge') {
      built = buildBridge(this.world);
      this.world.statics = built.statics;
      this.rover = built.rover;
    } else if (name === 'build') {
      built = buildBuildYard(this.world);
      this.world.statics = built.statics;
    } else {
      this.world.statics = groundStatics();
      built = buildFree(this.world);
    }
    this.parts.push(...built.parts);
    this.goalState = { tower: 0, bridge: 0, pad: 0 };
    this.goalDone = { tower: false, bridge: false, pad: false };
    this.updateGoalsUI();
    this.setTool(this.tools.current);
  }

  resetScene() { this.loadScene(this.scene); this.banner('Scene reset'); }
  togglePause() {
    this.paused = !this.paused;
    document.getElementById('btnPause').textContent = this.paused ? '▶ Play' : '⏸ Pause';
  }
  toggleGravity() {
    this.world.gravityOn = !this.world.gravityOn;
    document.getElementById('btnGravity').textContent = this.world.gravityOn ? '🌍 Gravity: ON' : '🌍 Gravity: OFF';
  }
  windGust() {
    this.world.wind = (Math.random() > 0.5 ? 1 : -1) * 900;
    this.renderer.addDust(640, 300, 20, '#ffffff');
    this.banner('💨 WIND!');
  }
  shakeWorld() {
    this.world.explode(640, 360, 900, 10);
    this.renderer.addFlash(640, 360);
    this.sound.play('boom');
  }
  clearParts() {
    for (const part of [...this.parts]) this.world.removeBody(part.pts);
    this.parts.length = 0;
    this.rover = null;
    this.banner('Cleared!');
  }
  toggleMute() { this.sound.muted = !this.sound.muted; }

  onPointerDown(x, y) { this.sound.unlock(); this.tools.pointerDown(x, y); }
  onPointerMove(x, y) { this.tools.pointerMove(x, y); }
  onPointerUp(x, y) { this.tools.pointerUp(x, y); }
  onPointerLeave() { this.tools.mouse.inside = false; }

  banner(text) {
    const el = document.getElementById('banner');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => el.classList.remove('show'), 1600);
  }

  score() { return this.stars * 100 + this.partsPlaced * 2; }

  updateGoalsUI() {
    const set = (id, frac, done) => {
      const el = document.getElementById('goal-' + id);
      if (!el) return;
      el.querySelector('.prog i').style.width = Math.round(Math.min(1, frac) * 100) + '%';
      el.classList.toggle('done', done);
    };
    set('tower', this.goalState.tower, this.goalDone.tower);
    set('bridge', this.goalState.bridge, this.goalDone.bridge);
    set('pad', this.goalState.pad, this.goalDone.pad);
    document.getElementById('score').textContent = `★ ${this.stars} · ${this.score()} pts`;
    document.getElementById('statLine').textContent =
      `parts ${this.parts.length} · joints ${this.world.constraints.length} · ${Math.round(this.fps)} fps`;
  }

  checkGoals() {
    // 1 — Topple the tower: blocks knocked far from their start spots.
    if (this.towerStart.length) {
      let knocked = 0;
      for (const s of this.towerStart) {
        const dx = Math.abs(s.part.cx() - s.x);
        const fell = s.part.cy() > GROUND_Y - 40;
        if (dx > 90 || fell) knocked++;
      }
      this.goalState.tower = knocked / 8;
      if (knocked >= 8) this.completeGoal('tower', '★ TOWER TOPPLED!');
    }
    // 2 + 3 — the rover, wherever it is.
    const rover = this.rover;
    if (rover) {
      const rx = rover.cx(), ry = rover.cy();
      if (this.scene === 'bridge') {
        this.goalState.bridge = Math.max(0, Math.min(1, (rx - 380) / 520));
        if (rx > 880) this.completeGoal('bridge', '★ BRIDGE CROSSED!');
      }
      if (this.scene === 'rover') {
        const onPad = rx > 880 && rx < 1080 && ry < 480;
        this.goalState.pad = onPad ? 1 : Math.max(0, Math.min(0.9, (rx - 300) / 700));
        if (onPad) this.completeGoal('pad', '★ LANDED ON THE PAD!');
      }
    }
  }

  completeGoal(id, text) {
    if (this.goalDone[id]) return;
    this.goalDone[id] = true;
    this.stars++;
    this.sound.play('goal');
    this.banner(text);
    this.renderer.addDust(640, 300, 30, '#ffd94d');
  }

  loop(t) {
    const dt = Math.min(1 / 30, (t - this.last) / 1000 || 1 / 60);
    this.last = t;
    this.fps = this.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
    if (!this.paused) {
      this.world.step(dt);
      this.checkGoals();
    }
    this.frame++;
    // Build shot: keep a beam ghost visible over the half-built house.
    let ghost = this.tools.ghost();
    if (this.shot === 'build' && !ghost) ghost = { kind: 'beam', x1: 760, y1: 550, x2: 940, y2: 490 };
    this.renderer.draw(this.world, this.parts, {
      ghost,
      dragLine: this.tools.dragLine(),
      sceneName: SCENE_NAMES[this.scene] || 'TUMBLEWORKS',
      paused: this.paused,
      gravityOn: this.world.gravityOn,
      hint: this.shot ? '' : 'Drag with the mouse to throw parts · Build with the toolbar above',
    });
    if (this.frame % 15 === 0) this.updateGoalsUI();
    requestAnimationFrame((nt) => this.loop(nt));
  }
}

new Game();

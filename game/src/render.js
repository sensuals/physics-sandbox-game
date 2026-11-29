// render.js — draws the world on canvas: sky, textured materials, dust,
// force flashes and the ghost preview for the tool in hand. Everything is
// drawn from the live physics state, so a screenshot is always a real
// render of the game running.

import { MATERIALS } from './parts.js';

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dust = [];      // {x,y,vx,vy,life,color,size}
    this.flashes = [];   // {x,y,life}
    this.shake = 0;
    this.time = 0;
  }

  addDust(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x, y,
        vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 140 - 20,
        life: 0.5 + Math.random() * 0.5, color, size: 2 + Math.random() * 4,
      });
    }
    if (this.dust.length > 300) this.dust.splice(0, this.dust.length - 300);
  }

  addFlash(x, y) { this.flashes.push({ x, y, life: 0.35 }); this.shake = Math.max(this.shake, 6); }

  draw(world, parts, ui) {
    const ctx = this.ctx;
    const W = this.cv.width, H = this.cv.height;
    this.time += 1 / 60;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this.drawSky(ctx, W, H);
    if (ui.sceneName && ui.sceneName.indexOf('BUILD YARD') === 0) this.drawCrane(ctx);
    this.drawStatics(ctx, world.statics);
    this.drawConstraints(ctx, world.constraints);
    for (const part of parts) this.drawPart(ctx, part);
    this.drawDust(ctx);
    this.drawFlashes(ctx);
    if (ui.ghost) this.drawGhost(ctx, ui.ghost);
    if (ui.dragLine) this.drawDragLine(ctx, ui.dragLine);
    ctx.restore();
    this.drawHud(ctx, W, ui);
  }

  drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7ec3ee'); g.addColorStop(0.55, '#bfe3f7'); g.addColorStop(1, '#e8f3d8');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    // Sun + drifting clouds.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffedb0';
    ctx.beginPath(); ctx.arc(1120, 90, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const [cx, cy, s] of [[220, 90, 1], [520, 60, 0.7], [820, 130, 0.85]]) {
      const drift = ((this.time * 6 + cx) % 1400) - 100;
      ctx.beginPath();
      ctx.ellipse(drift, cy, 62 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(drift + 40 * s, cy + 6, 44 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#9ccb8e';
    ctx.beginPath(); ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(300, 470, 640, 545);
    ctx.quadraticCurveTo(980, 610, 1280, 520);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
  }

  drawCrane(ctx) {
    // The build yard's tower crane: mast, jib, counter-jib and cab.
    ctx.strokeStyle = '#e8b23a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(180, 660); ctx.lineTo(180, 180); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(180, 180); ctx.lineTo(470, 180); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(180, 180); ctx.lineTo(110, 180); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
    for (let y = 220; y < 660; y += 44) {
      ctx.beginPath(); ctx.moveTo(168, y); ctx.lineTo(192, y + 22); ctx.stroke();
    }
    ctx.fillStyle = '#2c3a4c';
    ctx.fillRect(150, 190, 60, 46);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CRANE', 180, 218);
  }

  drawStatics(ctx, statics) {
    for (const s of statics) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      const len = Math.hypot(dx, dy);
      const nx = -dy / (len || 1), ny = dx / (len || 1);
      if (s.mat === 'grass') {
        ctx.strokeStyle = '#5d8a4a'; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        ctx.strokeStyle = '#79b264'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 5); ctx.lineTo(s.x2, s.y2 - 5); ctx.stroke();
      } else if (s.mat === 'ramp') {
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 14; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        ctx.strokeStyle = '#c98d4e'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 4); ctx.lineTo(s.x2, s.y2 - 4); ctx.stroke();
        // Ramp chevrons.
        ctx.fillStyle = '#ffd94d';
        for (let t = 0.25; t < 1; t += 0.25) {
          ctx.beginPath();
          ctx.arc(s.x1 + dx * t, s.y1 + dy * t - 8, 5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (s.mat === 'pad') {
        ctx.strokeStyle = '#24509c'; ctx.lineWidth = 12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        ctx.fillStyle = '#ffd94d';
        ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
        if (Math.abs(s.y2 - s.y1) < 2 && len > 100) ctx.fillText('★ LANDING PAD ★', (s.x1 + s.x2) / 2, s.y1 + 26);
      } else {
        ctx.strokeStyle = '#7c7c88'; ctx.lineWidth = 12; ctx.lineCap = 'square';
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        ctx.strokeStyle = '#a9a9b4'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 4); ctx.lineTo(s.x2, s.y2 - 4); ctx.stroke();
      }
      void nx; void ny;
    }
  }

  drawConstraints(ctx, constraints) {
    for (const c of constraints) {
      const a = c.a, b = c.b;
      if (c.type === 'rope') {
        ctx.strokeStyle = '#a08048'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (c.type === 'spring') {
        ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 3;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const dx = b.x - a.x, dy = b.y - a.y;
        const px = -dy * 0.12, py = dx * 0.12;
        ctx.beginPath(); ctx.moveTo(a.x, a.y);
        ctx.lineTo(mx - px, my - py); ctx.lineTo(mx + px, my + py); ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (c.type === 'beam') {
        const m = MATERIALS.wood;
        ctx.strokeStyle = m.dark; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = m.fill; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.fillStyle = m.dark;
        ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      // frame/axle constraints are drawn by the part itself.
    }
  }

  drawPart(ctx, part) {
    const m = MATERIALS[part.mat] || MATERIALS.wood;
    if (part.kind === 'box') {
      const [a, b, c, d] = part.pts;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fillStyle = m.fill; ctx.fill();
      ctx.strokeStyle = m.dark; ctx.lineWidth = 3; ctx.stroke();
      // Wood grain + bolts.
      ctx.strokeStyle = m.grain; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo((a.x + d.x) / 2, (a.y + d.y) / 2);
      ctx.lineTo((b.x + c.x) / 2, (b.y + c.y) / 2);
      ctx.stroke();
      ctx.fillStyle = m.dark;
      for (const p of part.pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
      if (part.mat === 'red') {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('★', (a.x + c.x) / 2, (a.y + c.y) / 2 + 5);
      }
    } else if (part.kind === 'ball') {
      const p = part.pts[0];
      const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.15, p.x, p.y, p.r);
      g.addColorStop(0, m.light); g.addColorStop(1, m.dark);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = m.dark; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55, 0.5, 2.2); ctx.stroke();
    } else if (part.kind === 'wheel') {
      const p = part.pts[0];
      ctx.fillStyle = m.fill;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = m.dark; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = m.light;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      // Spokes rotate with travel.
      p.spin += (p.x - p.ox) * 0.06;
      ctx.strokeStyle = m.dark; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const an = p.spin + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(an) * p.r * 0.9, p.y - Math.sin(an) * p.r * 0.9);
        ctx.lineTo(p.x + Math.cos(an) * p.r * 0.9, p.y + Math.sin(an) * p.r * 0.9);
        ctx.stroke();
      }
    } else if (part.kind === 'pin') {
      const p = part.pts[0];
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#7a4d00';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (part.kind === 'beam' || part.kind === 'spring' || part.kind === 'rope') {
      // Beams/ropes/springs are drawn as constraints; draw end bolts.
      for (const p of part.pts) {
        ctx.fillStyle = m.dark;
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Rover: draw the chassis box, then the wheels, then a cab + flag.
    if (part.kind === 'rover') {
      const ch = part.chassis.pts;
      const m2 = MATERIALS.red;
      ctx.beginPath();
      ctx.moveTo(ch[0].x, ch[0].y); ctx.lineTo(ch[1].x, ch[1].y);
      ctx.lineTo(ch[2].x, ch[2].y); ctx.lineTo(ch[3].x, ch[3].y);
      ctx.closePath();
      ctx.fillStyle = m2.fill; ctx.fill();
      ctx.strokeStyle = m2.dark; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = m2.dark;
      for (const p of ch) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
      for (const w of part.wheels) {
        const p = w.pts[0];
        ctx.fillStyle = '#33383f';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#17191d'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#565e68';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
        p.spin += (p.x - p.ox) * 0.06;
        ctx.strokeStyle = '#17191d'; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const an = p.spin + (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(p.x - Math.cos(an) * p.r * 0.9, p.y - Math.sin(an) * p.r * 0.9);
          ctx.lineTo(p.x + Math.cos(an) * p.r * 0.9, p.y + Math.sin(an) * p.r * 0.9);
          ctx.stroke();
        }
      }
      const cx = (ch[0].x + ch[2].x) / 2, cy = (ch[0].y + ch[2].y) / 2;
      ctx.fillStyle = '#24509c';
      ctx.fillRect(cx - 16, cy - 26, 32, 22);
      ctx.strokeStyle = '#16283e'; ctx.lineWidth = 2;
      ctx.strokeRect(cx - 16, cy - 26, 32, 22);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(cx + 14, cy - 44, 3, 20);
      ctx.beginPath(); ctx.moveTo(cx + 17, cy - 44); ctx.lineTo(cx + 34, cy - 39); ctx.lineTo(cx + 17, cy - 34); ctx.fill();
    }
  }

  drawDust(ctx) {
    for (const d of this.dust) {
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = d.color;
      ctx.fillRect(d.x - d.size / 2, d.y - d.size / 2, d.size, d.size);
    }
    ctx.globalAlpha = 1;
    for (const d of this.dust) { d.x += d.vx / 60; d.y += d.vy / 60; d.vy += 260 / 60; d.life -= 1 / 60; }
    this.dust = this.dust.filter((d) => d.life > 0);
  }

  drawFlashes(ctx) {
    for (const f of this.flashes) {
      ctx.globalAlpha = Math.max(0, f.life * 2.4);
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, (0.35 - f.life) * 130 + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      f.life -= 1 / 60;
    }
    this.flashes = this.flashes.filter((f) => f.life > 0);
  }

  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff';
    ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
    if (ghost.kind === 'beam') {
      ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
    } else if (ghost.kind === 'box') {
      ctx.strokeRect(ghost.x - 35, ghost.y - 27, 70, 54);
    } else {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.r || 20, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  drawDragLine(ctx, line) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
    ctx.setLineDash([]);
  }

  drawHud(ctx, W, ui) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillStyle = 'rgba(10,20,30,.75)';
    const label = ui.sceneName + (ui.paused ? '  ·  PAUSED' : '') + (ui.gravityOn ? '' : '  ·  ZERO-G');
    const w = ctx.measureText(label).width + 22;
    ctx.fillRect(10, 10, w, 26);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, 21, 28);
    if (ui.hint) {
      ctx.font = '13px Trebuchet MS, sans-serif';
      ctx.fillStyle = 'rgba(10,20,30,.75)';
      const hw = ctx.measureText(ui.hint).width + 22;
      ctx.fillRect(10, 42, hw, 24);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(ui.hint, 21, 58);
    }
  }
}

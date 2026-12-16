// 音效：WebAudio 合成，无需素材
(function () {
  "use strict";
  const Sound = {
    ctx: null, muted: false, rainNode: null,
    ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); return this.ctx; },
    tone(f, t, d, type, vol) {
      const c = this.ensure(); if (!c || this.muted) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, c.currentTime + t); g.gain.linearRampToValueAtTime(vol || 0.15, c.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + d);
      o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + d + 0.05);
    },
    coin() { this.tone(1568, 0, 0.12, "triangle", 0.12); this.tone(2093, 0.07, 0.18, "triangle", 0.1); },
    stamp() { this.tone(110, 0, 0.12, "sine", 0.3); this.tone(70, 0.01, 0.15, "square", 0.05); },
    no() { this.tone(330, 0, 0.12, "sawtooth", 0.05); this.tone(247, 0.1, 0.18, "sawtooth", 0.05); },
    boss() { this.tone(196, 0, 0.15, "square", 0.05); this.tone(185, 0.12, 0.15, "square", 0.05); this.tone(175, 0.24, 0.3, "square", 0.05); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.3, "triangle", 0.1)); },
    pay() { [784, 659, 523].forEach((f, i) => this.tone(f, i * 0.08, 0.12, "triangle", 0.08)); },
    noise(dur, vol, freq) {
      const c = this.ensure(); if (!c || this.muted) return null;
      const len = c.sampleRate * dur, buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      src.connect(f).connect(g).connect(c.destination); src.start();
      return { src, g };
    },
    rain(on) {
      if (on) { this.rainNode = this.noise(4, 0.08, 1800); }
      else if (this.rainNode) { try { this.rainNode.src.stop(); } catch (e) {} this.rainNode = null; }
    },
    thunder() { const n = this.noise(1.6, 0.35, 220); if (n) n.g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.6); },
  };
  window.Sound = Sound;
})();

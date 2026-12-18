// De stem van Jarvis: een bol van lichtpunten, verbonden als een netwerk.
// Toestanden: rust, luistert, denkt, spreekt. Bij spreken volgt de bol het volume.
(function () {
  const TAU = Math.PI * 2;
  function Orb(canvas) {
    this.c = canvas; this.x = canvas.getContext("2d");
    this.state = "idle"; this.level = 0; this.target = 0; this.t = 0;
    this.analyser = null; this.buf = null;
    const N = 420, pts = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.39996;
      pts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, j: Math.random() * TAU });
    }
    this.pts = pts;
    const pairs = [];
    for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) {
      const a = pts[i], b = pts[k], d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
      if (d < 0.028) pairs.push([i, k]);
    }
    this.pairs = pairs;
    this.dust = Array.from({ length: 90 }, () => ({ a: Math.random() * TAU, b: Math.random() * TAU, r: 1.15 + Math.random() * 0.9, s: 0.2 + Math.random() }));
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    window.addEventListener("resize", this.resize); this.resize();
    this.reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(this.frame);
  }
  Orb.prototype.resize = function () {
    const r = this.c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    this.c.width = Math.max(1, r.width * d); this.c.height = Math.max(1, r.height * d); this.d = d;
  };
  Orb.prototype.set = function (s) { this.state = s; };
  Orb.prototype.listenTo = function (analyser) { this.analyser = analyser; this.buf = analyser ? new Uint8Array(analyser.fftSize) : null; };
  Orb.prototype.frame = function (now) {
    if (!this.c.isConnected) { window.removeEventListener("resize", this.resize); return; }
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.t += this.reduced ? dt * 0.25 : dt;
    let lvl = 0;
    if (this.state === "speaking") {
      if (this.analyser) { this.analyser.getByteTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += ((v - 128) / 128) ** 2; lvl = Math.min(1, Math.sqrt(s / this.buf.length) * 4.5); }
      else lvl = 0.35 + 0.3 * Math.abs(Math.sin(this.t * 7)) * Math.abs(Math.sin(this.t * 2.3));
    } else if (this.state === "thinking") lvl = 0.18 + 0.12 * Math.sin(this.t * 3);
    else if (this.state === "listening") lvl = 0.08;
    this.level += (lvl - this.level) * 0.18;
    const { x: g, c } = this, W = c.width, H = c.height;
    const fx = +(c.dataset.x || 0.5), fy = +(c.dataset.y || 0.5), cx = W * fx, cy = H * fy;
    const base = Math.min(W, H) * +(c.dataset.r || 0.3);
    const R = base * (this.state === "listening" ? 0.82 : 1) * (1 + this.level * 0.28);
    g.clearRect(0, 0, W, H);
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.6);
    const L = c.dataset.theme === "light";
    glow.addColorStop(0, L ? `rgba(63,191,196,${0.16 + this.level * 0.25})` : `rgba(236,205,158,${0.14 + this.level * 0.22})`); glow.addColorStop(1, L ? "rgba(63,191,196,0)" : "rgba(236,205,158,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const ry = this.t * (this.state === "thinking" ? 0.9 : 0.25), rx = 0.35 + Math.sin(this.t * 0.2) * 0.15;
    const cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(rx), sxR = Math.sin(rx);
    const P = this.pts.map(p => {
      const wob = 1 + this.level * 0.22 * Math.sin(p.j + this.t * 6) + (this.state === "listening" ? 0.03 * Math.sin(p.j + this.t * 9) : 0);
      let x = p.x * wob, y = p.y * wob, z = p.z * wob;
      const x1 = x * cyR + z * syR, z1 = -x * syR + z * cyR;
      const y2 = y * cxR - z1 * sxR, z2 = y * sxR + z1 * cxR;
      const s = 2.6 / (2.6 + z2);
      return { X: cx + x1 * R * s, Y: cy + y2 * R * s, z: z2 };
    });
    g.globalCompositeOperation = L ? "source-over" : "lighter"; g.lineWidth = 0.6 * this.d;
    for (const [i, k] of this.pairs) {
      const a = P[i], b = P[k], depth = (2 - (a.z + b.z) / 2) / 3;
      g.strokeStyle = L ? `rgba(10,116,130,${(0.06 + depth * 0.3) * (0.75 + this.level)})` : `rgba(226,200,160,${(0.08 + depth * 0.32) * (0.75 + this.level)})`;
      g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(b.X, b.Y); g.stroke();
    }
    for (const p of P) {
      const depth = (1 - p.z) / 2;
      g.fillStyle = L ? `rgba(40,40,110,${0.2 + depth * 0.7})` : `rgba(250,238,218,${0.25 + depth * 0.75})`;
      g.beginPath(); g.arc(p.X, p.Y, (0.8 + depth * 1.6) * this.d, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = "source-over";
    for (const q of this.dust) {
      q.a += dt * 0.15 * q.s; q.b += dt * 0.11 * q.s;
      const rr = R * (q.r + this.level * 0.6);
      const X = cx + Math.cos(q.a) * Math.cos(q.b) * rr, Y = cy + Math.sin(q.b) * rr * 0.9;
      g.fillStyle = L ? `rgba(112,103,207,${0.12 + this.level * 0.4})` : `rgba(236,214,180,${0.12 + this.level * 0.4})`;
      g.beginPath(); g.arc(X, Y, 1.1 * this.d, 0, TAU); g.fill();
    }
  };
  window.JarvisOrb = Orb;
})();

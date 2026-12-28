/* Two plants to control. Level: a row of flotation cells, Kampjarvi and Jamsa-Jounela 2003. Mill: a closed ore mill circuit, Hulbert's model in Le Roux and others 2013.
   Tuning: the SIMC rules of Skogestad. Every controller is PI or PID with limits, and stops adding up its error while the valve or pump is at a limit. */
const Control = (() => {
  const cl = (x, a, b) => x < a ? a : x > b ? b : x;
  // One controller. K in output units for each unit of error, Ti and Td in the time unit of the plant. dir -1: more output lowers the reading
  class PID {
    constructor(o) { Object.assign(this, { K: 1, Ti: Infinity, Td: 0, u0: 0, lo: 0, hi: 1, dir: 1, auto: true }, o); this.u = this.u0; this.I = 0; this.last = null; this.d = 0; }
    step(sp, y, dt, ff = 0) {
      if (!this.auto) { this.last = y; this.I = this.u - this.u0 - ff; this.d = 0; return this.u; }
      const e = this.dir * (sp - y), P = this.K * e;
      if (this.Td > 0 && this.last !== null) { const raw = -this.dir * (y - this.last) / dt, a = dt / (this.Td / 10 + dt); this.d += a * (raw - this.d); } else this.d = 0;
      this.last = y; const dI = this.Ti < 1e6 && this.Ti > 0 ? this.K * e * dt / this.Ti : 0, v = this.u0 + ff + P + this.I + dI + this.K * this.Td * this.d;
      this.u = cl(v, this.lo, this.hi); if (v === this.u || (v - this.u) * dI < 0) this.I += dI;
      return this.u;
    }
  }
  /* ---- Tuning ---- first order with delay: gain k, time constant T, delay h. Integrating plants: slope ks = k / T */
  const simc = (k, T, h, tc) => ({ K: T / (k * (tc + h)), Ti: Math.min(T, 4 * (tc + h)) }), simcI = (ks, h, tc) => ({ K: 1 / (ks * (tc + h)), Ti: 4 * (tc + h) });
  // Margins of PI or PID with a plant g(s) = k e^-hs / (T s + 1), or ks e^-hs / s when T is Infinity. Found on a fine frequency grid, then refined
  function margins(pl, c) {
    const L = w => { const [gr, gi] = pl.T === Infinity ? [0, -pl.ks / w] : (d => [pl.k / d, -pl.k * pl.T * w / d])(1 + (pl.T * w) ** 2), cr = c.K, ci = c.K * ((c.Td || 0) * w - (c.Ti < 1e6 ? 1 / (c.Ti * w) : 0)), a = gr * cr - gi * ci, b = gr * ci + gi * cr, x = Math.cos(pl.h * w), y = -Math.sin(pl.h * w); return [a * x - b * y, a * y + b * x]; };
    const abs = w => Math.hypot(...L(w)), base = w => { const [gp] = [pl.T === Infinity ? -Math.PI / 2 : -Math.atan(pl.T * w)]; return gp + Math.atan((c.Td || 0) * w - (c.Ti < 1e6 ? 1 / (c.Ti * w) : 0)) - pl.h * w; };
    const h = pl.h || 1e-6, lo = 1e-4 / h, N = 4000, W = i => lo * 1e6 ** (i / N); let pm = null, gm = Infinity, wc = 0, Ms = 0, a0 = abs(W(0)), p0 = base(W(0)); const root = (f, a, b) => { for (let i = 0; i < 60; i++) { const m = Math.sqrt(a * b); f(a) * f(m) <= 0 ? b = m : a = m; } return Math.sqrt(a * b); };
    for (let i = 1; i <= N; i++) { const w0 = W(i - 1), w = W(i), a = abs(w), p = base(w), [x, y] = L(w); Ms = Math.max(Ms, 1 / Math.hypot(1 + x, y));
      if (a0 >= 1 && a < 1) { wc = root(v => abs(v) - 1, w0, w); pm = 180 + base(wc) * 180 / Math.PI; } if (p0 > -Math.PI && p <= -Math.PI) { const wg = root(v => base(v) + Math.PI, w0, w), g = 1 / abs(wg); if (g < gm) gm = g; } a0 = a; p0 = p; }
    return { gm, pm, wc, Ms, stable: pm !== null && pm > 0 && gm > 1 };
  }
  /* ---- Row of cells ---- seconds, metres, m3/s. Flow i = kv f(u) sqrt(level i - level next + drop). The valve passes twice the normal flow when fully open */
  const CELL = { V: 50, y: 4.1, q: 2000 / 3600, drop: 0.8, open: 0.5, lag: 3, n: 6 };
  class Cells {
    constructor(o = {}) {
      const c = Object.assign(this, { ...CELL, eq: 0, ff: 0, dec: 0, K: 1, Ti: 30, Td: 0, dt: 0.25 }, o); c.A = c.V / c.y; c.n0 = c.n; c.t = 0; c.feed = 1; c.sp = Array(c.n).fill(c.y); c.lv = Array(c.n).fill(c.y);
      c.open = c.eq ? 1 + Math.log(0.5) / Math.log(30) : 0.5;            // equal percentage valve with a range of 30: half of the full flow at 80% open
      c.kv = c.q / (0.5 * Math.sqrt(c.drop)); c.pid = c.sp.map(() => new PID({ K: c.K, Ti: c.Ti, Td: c.Td, u0: c.open, dir: -1 })); c.q0 = c.q; c.buf = c.sp.map(() => Array(Math.max(1, Math.round(c.lag / c.dt))).fill(c.open)); c.u = c.pid.map(p => p.u); c.iae = Array(c.n).fill(0); c.ise = Array(c.n).fill(0);
    }
    f(u) { return this.eq ? u <= 0 ? 0 : 30 ** (u - 1) : u; }
    fi(x) { return this.eq ? 1 + Math.log(Math.max(x, 1e-3)) / Math.log(30) : x; }
    head(i, lv = this.lv) { return Math.max(0, lv[i] - (i < this.n - 1 ? lv[i + 1] : this.y) + this.drop); }
    step() {
      const c = this, dt = c.dt, qin = c.q0 * c.feed; let before = qin; const F = [];
      for (let i = 0; i < c.n; i++) {
        // Feedforward: the first valve opens for the measured feed. Decoupling: every valve also opens for what the valve above it lets through
        let ff = 0; if ((i === 0 && (c.ff || c.dec)) || (i > 0 && c.dec)) ff = cl(c.fi(before / (c.kv * Math.sqrt(Math.max(0.05, c.head(i))))), 0, 1) - c.open;
        const u = c.pid[i].step(c.sp[i], c.lv[i], dt, ff); c.buf[i].push(u); c.u[i] = c.buf[i].shift(); F[i] = c.kv * c.f(c.u[i]) * Math.sqrt(c.head(i)); before = c.kv * c.f(u) * Math.sqrt(c.head(i));
      }
      for (let i = 0; i < c.n; i++) { const e = c.lv[i] - c.sp[i]; c.iae[i] += Math.abs(e) * dt; c.ise[i] += e * e * dt; c.lv[i] = cl(c.lv[i] + ((i ? F[i - 1] : qin) - F[i]) / c.A * dt, 0, c.y + 1.1); }
      c.F = F; c.t += dt;
    }
  }
  // Change of flow for a change of valve, divided by the area of the cell: the slope that the tuning rule needs, 1/s for each unit of valve opening times metres
  const slope = o => { const c = new Cells({ n: 1, ...o }), d = 1e-4; return c.kv * Math.sqrt(c.drop) * (c.f(c.open + d) - c.f(c.open - d)) / (2 * d) / c.A; };
  /* ---- Mill circuit ---- hours, m3, t/h */
  const MP = { af: 0.055, ar: 0.465, aP: 1, asp: 0.712, aphi: 0.01, dPs: 0.5, dPv: 0.5, DB: 7.85, DS: 3.2, ev: 0.6, fb: 90, ff: 29.6, fr: 6.03, phP: 0.57, Pmax: 1662, vm: 59.12, vP: 0.34, VV: 84, X: 0, asu: 0.87, C1: 0.6, C2: 0.7, C3: 4, C4: 4, ec: 129, area: 1.1 * 3.2 };
  const NOM = { MIW: 4.64, MFS: 65.2, MFB: 5.69, SFW: 140.5, CFF: 374 }, X0 = { mw: 4.85, ms: 4.90, mf: 1.09, mr: 1.82, mb: 8.51, sw: 4.11, ss: 1.88, sf: 0.42 };
  function mill(x, u, P = MP) {
    const fe = P.fe || P.ff, ph = Math.sqrt(Math.max(0, 1 - (1 / P.ev - 1) * x.ms / Math.max(1e-9, x.mw))), load = x.mw + x.mr + x.ms + x.mb, Zx = load / (P.vm * P.vP) - 1, Zr = ph / P.phP - 1;
    const pw = P.Pmax * (1 - P.dPv * Zx * Zx - 2 * P.X * P.dPv * P.dPs * Zx * Zr - P.dPs * Zr * Zr) * P.asp ** P.aP, hard = P.hard || 1;
    const RC = pw * ph / (P.DS * P.fr * hard) * x.mr / (x.mr + x.ms), BC = pw * ph / P.fb * x.mb / (P.DS * (x.mr + x.ms) + P.DB * x.mb), FP = pw / (P.DS * fe * hard * (1 + P.aphi * (load / P.vm - P.vP))), q = P.VV * ph * x.mw / (x.ms + x.mw);
    const mo = { w: q * x.mw, s: q * x.ms, f: q * x.mf, }; const sv = x.sw + x.ss, su = { w: u.CFF * x.sw / sv, s: u.CFF * x.ss / sv, f: u.CFF * x.sf / sv };
    // Hydrocyclone: su.s is all the solids, and the fines su.f are part of them
    const Fi = su.s / u.CFF, Pi = su.f / su.s, ci = su.s - su.f, cu = ci * (1 - P.C1 * Math.exp(-u.CFF / P.ec)) * (1 - (Fi / P.C2) ** P.C3) * (1 - Pi ** P.C4), Fu = 0.6 - (0.6 - Fi) * Math.exp(-cu / (P.asu * P.ec)), den = Fu * su.w + Fu * su.f - su.f, wu = su.w * (cu - Fu * cu) / den, fu = su.f * (cu - Fu * cu) / den;
    const co = ci - cu, fo = su.f - fu, pse = fo / (co + fo);
    const d = { mw: u.MIW + wu - mo.w, ms: u.MFS / P.DS * (1 - (P.arF ?? P.ar)) + cu + fu - mo.s + RC, mf: u.MFS / P.DS * P.af + fu - mo.f + FP, mr: u.MFS / P.DS * (P.arF ?? P.ar) - RC, mb: u.MFB / P.DB - BC, sw: mo.w - su.w + u.SFW, ss: mo.s - su.s, sf: mo.f - su.f };
    return { d, pse, power: pw, load, fill: load / P.vm, phi: ph, sv, level: sv / P.area, out: (co + fo) * P.DS, under: (cu + fu) * P.DS, circ: (cu + fu) * P.DS / Math.max(1, u.MFS), water: su.w - wu, dens: 100 * (co + fo) * P.DS / ((co + fo) * P.DS + su.w - wu), Fi };
  }
  const KEYS = Object.keys(X0);
  class Mill {
    constructor(o = {}) { this.x = { ...X0 }; this.u = { ...NOM, ...o.u }; this.P = { ...MP, ...o.P }; this.dt = o.dt || 2 / 3600; this.t = 0; this.pid = o.pid || {}; this.sp = o.sp || {}; this.r = mill(this.x, this.u, this.P); this.iae = {}; this.water = this.u.MIW / this.u.MFS; this.balls = this.u.MFB / this.u.MFS; }
    // Loops: feed holds the filling, pump holds the sump, water holds the product size
    step() {
      const m = this, dt = m.dt, y = { load: m.r.fill, sump: m.r.level, size: m.r.pse }, out = { load: 'MFS', sump: 'CFF', size: 'SFW' };
      for (const k in m.pid) { m.u[out[k]] = m.pid[k].step(m.sp[k], y[k], dt); m.iae[k] = (m.iae[k] || 0) + Math.abs(m.sp[k] - y[k]) * dt; }
      if (m.pid.load) { m.u.MIW = m.water * m.u.MFS; m.u.MFB = m.balls * m.u.MFS; }
      const r = m.r = mill(m.x, m.u, m.P); for (const k of KEYS) m.x[k] = Math.max(k === 'mr' || k === 'mf' || k === 'sf' ? 1e-4 : 1e-2, m.x[k] + r.d[k] * dt);
      m.t += dt; return m.r = mill(m.x, m.u, m.P);
    }
  }
  // Survey results: Le Roux and others 2013. MIW, MFS, MFB, SFW, CFF, measured power kW and share below 75 um, and the energy phi_f fitted to that survey
  const SURVEYS = [[4.71, 66.9, 6.43, 67.1, 267, 1142, 0.60, 31.5], [4.45, 61.7, 5.38, 67.1, 224, 1120, 0.55, 36.9], [4.64, 65.2, 5.69, 140.5, 374, 1183, 0.67, 29.6], [3.66, 46.7, 6.77, 69.3, 294, 1093, 0.68, 37.6], [4.22, 57.2, 6.58, 70.4, 305, 1071, 0.58, 35.7]];
  return { PID, simc, simcI, margins, CELL, Cells, slope, MP, NOM, X0, mill, Mill, SURVEYS, KEYS };
})();
if (typeof module !== 'undefined') module.exports = Control;

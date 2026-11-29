// ---------- ветер: переменный, с порывами, затишьями и плавной сменой направления ----------
// Сила складывается из медленной «погоды» (минуты), порывов (секунды) и редких шквалов; направление гуляет на десятки градусов.
// В шейдер уходят направление, сила и две фазы — путь, пройденный длинной и короткой волнами: по ним качаются кроны, стебли и цветы,
// по траве бегут светлые и тёмные полосы, быстрее плывут облака. Фазы растут тем быстрее, чем сильнее ветер.
const WIND_NAMES = [tr('нет', 'off'), tr('слабый', 'light'), tr('обычный', 'normal'), tr('сильный', 'strong')];
const Wind = {
  lvl: store.get('wind', 2), t: Math.random() * 600, dir0: Math.random() * TAU, dir: 0, s: 0, gust: 0, gustT: 8,
  u: new Float32Array(4), ph: new Float32Array(2), cl: new Float32Array(2),
  tick(dt) {
    this.t += dt; const t = this.t, k = [0, .5, 1, 1.7][this.lvl];
    const base = .4 + .26 * Math.sin(t * .021 + 1.3) + .17 * Math.sin(t * .057 + 4.1);                                              // «погода»: то тише, то ветренее
    const gusts = .2 * Math.sin(t * .31 + 2 * Math.sin(t * .13)) + .12 * Math.sin(t * .83 + 1.7) + .06 * Math.sin(t * 2.3 + .5);     // порывы
    this.gustT -= dt; if (this.gustT <= 0) { this.gustT = 14 + Math.random() * 45; this.gust = .5 + Math.random() * .8; }             // шквал: резко налетает и стихает
    this.gust *= Math.exp(-dt * .3);
    const target = clamp((base + gusts) * (1 + this.gust), .04, 1.9) * k;
    this.s += (target - this.s) * Math.min(1, dt * (target > this.s ? 2.2 : .9));                                                     // налетает быстрее, чем стихает
    this.dir = this.dir0 + .9 * Math.sin(t * .008 + 2.1) + .35 * Math.sin(t * .031) + .12 * Math.sin(t * .19 + 1);
    const s = this.s, dx = Math.cos(this.dir), dz = Math.sin(this.dir), W = TAU * 4096;
    this.ph[0] = (this.ph[0] + dt * (.45 + s * 1.5)) % W; this.ph[1] = (this.ph[1] + dt * (1.1 + s * 3.4)) % W;
    this.cl[0] += dx * dt * (.1 + s * .45); this.cl[1] += dz * dt * (.1 + s * .45);
    this.u[0] = dx; this.u[1] = dz; this.u[2] = s; this.u[3] = t % 4096;
  },
};

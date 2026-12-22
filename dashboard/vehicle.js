// Illustrative coupe geometry in metres. The anonymized data has no ECU locations.
let azimuth = 30,
  elevation = 15;
function vehicle(canvas) {
  const { sin, cos, PI, sqrt, abs, max, min } = Math;
  const c = canvas.getContext('2d');
  const sample = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const clip = (n, l, h) => min(h, max(l, n));
  // Longitudinal stations: position, half-track, shoulder, crown and crown width.
  const profile = [
    [-2.33, 0.68, 0.49, 0.54, 0.5],
    [-2.23, 0.83, 0.59, 0.61, 0.58],
    [-2.06, 0.935, 0.7, 0.66, 0.62],
    [-1.82, 0.974, 0.8, 0.72, 0.65],
    [-1.49, 0.99, 0.858, 0.77, 0.67],
    [-1.22, 0.974, 0.848, 0.811, 0.69],
    [-1, 0.945, 0.83, 0.845, 0.74],
    [-0.88, 0.935, 0.822, 0.893, 0.738],
    [-0.63, 0.92, 0.827, 1.038, 0.71],
    [-0.34, 0.91, 0.835, 1.202, 0.654],
    [-0.11, 0.91, 0.845, 1.296, 0.617],
    [0.15, 0.919, 0.856, 1.333, 0.606],
    [0.5, 0.948, 0.879, 1.33, 0.605],
    [0.8, 0.982, 0.905, 1.282, 0.607],
    [1.1, 1.008, 0.935, 1.182, 0.61],
    [1.4, 1.018, 0.945, 1.053, 0.634],
    [1.68, 1.015, 0.925, 0.963, 0.663],
    [2, 0.995, 0.87, 0.91, 0.71],
    [2.21, 0.925, 0.83, 0.903, 0.735],
    [2.3, 0.799, 0.75, 0.81, 0.684],
  ];
  const wheels = [-1.45, 1.42];
  function section(x) {
    let i = 0;
    while (i < profile.length - 2 && x > profile[i + 1][0]) i++;
    let a = profile[i],
      b = profile[i + 1],
      p = profile[max(0, i - 1)],
      q = profile[min(i + 2, profile.length - 1)];
    const t = (x - a[0]) / (b[0] - a[0]);
    const [_, w, h, z, r] = a.map(
      (v, k) =>
        v +
        (b[k] - v) * t * t * (3 - 2 * t) +
        t *
          (1 - t) *
          (b[0] - a[0]) *
          (((1 - t) * (b[k] - p[k])) / (b[0] - p[0]) - (t * (q[k] - v)) / (q[0] - a[0])),
    );
    const d = min(...wheels.map((u) => abs(x - u)));
    const floor = d < 0.422 ? 0.378 + sqrt(0.422 ** 2 - d * d) : 0.135;
    return (u, s = 1) => {
      let y, H;
      if (u <= 1) {
        y = u * r;
        H = z - 0.042 * u * u;
      } else if (u <= 2) {
        let t = u - 1;
        y = r + (w - r) * (0.15 * t + 0.85 * sin((t * PI) / 2));
        H = (z - 0.042) * (1 - t) + h * t + 0.022 * sin(PI * t);
      } else {
        let t = u - 2;
        y = w + 0.012 * sin(t * PI * 2) - 0.044 * t + 0.01 * t ** 6;
        H = h * (1 - t) + floor * t;
      }
      return [x, s * y, H];
    };
  }
  function paint() {
    if (!canvas.isConnected) return;
    const W = canvas.clientWidth,
      H = canvas.clientHeight,
      dpr = min(devicePixelRatio, 2.5);
    if (!W || !H) return;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const light = document.documentElement.dataset.theme === 'light';
    const a = (azimuth * PI) / 180,
      b = (elevation * PI) / 180;
    const scale = min(W / 5.45, H / (1.65 + sin(b) * (1.9 * cos(a) + 3.2 * abs(sin(a)))));
    const ink = light ? '4,103,109' : '97,236,215',
      white = light ? '4,77,90' : '200,255,248';
    const shell = light ? '224,246,244' : '12,36,39',
      glass = light ? '185,222,221' : '7,21,26';
    const rgba = (color, alpha) => 'rgba(' + color + ',' + alpha + ')';
    const project = ([x, y, z]) => [
      x * cos(a) + y * sin(a),
      (0.68 - z) * cos(b) + (y * cos(a) - x * sin(a)) * sin(b),
    ];
    c.setTransform(dpr, 0, 0, dpr, canvas.width * 0.49, canvas.height * 0.49);
    c.scale(scale, scale);
    c.lineJoin = 'round';
    function path(points, opacity = 0.4, width = 0.7, color = ink, fill = null) {
      c.beginPath();
      for (const p of points) c.lineTo(...project(p));
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (opacity) {
        c.lineWidth = width / scale;
        c.strokeStyle = rgba(color, opacity);
        c.stroke();
      }
    }
    function dot(p, r = 1, alpha = 0.8) {
      c.beginPath();
      c.arc(...project(p), r / scale, 0, PI * 2);
      c.fillStyle = rgba(white, alpha);
      c.fill();
    }
    // Project a datum grid on the same plane as the contact patches.
    for (let i = -16; i <= 16; i++) {
      path(
        [
          [i * 0.33, -6, 0],
          [i * 0.33, 6, 0],
        ],
        0.105,
        0.65,
      );
      path(
        [
          [-7, i * 0.33, 0],
          [7, i * 0.33, 0],
        ],
        0.105,
        0.65,
      );
    }
    for (let i = -5; i <= 5; i++)
      for (let j = -2; j <= 2; j++) dot([i * 0.66, j * 0.66, 0], 0.8, 0.36);
    path(
      [
        [-2.3, -1, 0.01],
        [2.25, -1, 0.01],
        [2.25, 1, 0.01],
        [-2.3, 1, 0.01],
      ],
      0.2,
      0.8,
      ink,
      rgba(glass, 0.55),
    );
    function wheel(x, s) {
      const f = (r, t, u = 0) => [x + r * cos(t), s * (0.955 + u), 0.373 + r * sin(t)];
      const loop = (r, u, alpha, width = 0.65, color = ink, fill = null) =>
        path(
          sample(68, (t) => f(r, t * 2 * PI, u)),
          alpha,
          width,
          color,
          fill,
        );
      loop(0.369, -0.24, 0.35, 0.8, ink, rgba(glass, 0.94));
      for (let i = 0; i < 54; i++) {
        const t = (i / 27) * PI;
        path([f(0.369, t, -0.24), f(0.371, t + 0.03, -0.105), f(0.358, t, 0)], 0.26, 0.65);
      }
      loop(0.362, 0, 0.67, 1, ink, rgba(glass, 0.98));
      for (let r of [0.352, 0.34, 0.308, 0.25, 0.212, 0.187, 0.135, 0.086]) loop(r, 0, 0.48);
      loop(0.29, 0.002, 0.91, 1.3, white);
      loop(0.27, 0.002, 0.82, 0.75);
      for (let i = 0; i < 10; i++) {
        const t = (i / 5) * PI;
        path(
          [
            f(0.067, t),
            f(0.265, t + 0.17),
            f(0.278, t + 0.26),
            f(0.127, t + 0.16),
            f(0.066, t + 0.35),
          ],
          0.83,
          0.8,
          ink,
          rgba(ink, 0.15),
        );
        dot(f(0.169, t + 0.4), 0.8, 0.68);
      }
      loop(0.064, 0, 1, 1, white);
      loop(0.037, 0, 0.95, 1);
    }
    for (const x of wheels) wheel(x, -1);
    const X = sample(84, (t) => -2.33 + 4.63 * t);
    const sections = X.map(section);
    const longitudinal = (u, s, alpha, width = 1, color = ink) =>
      path(
        sections.map((f) => f(u, s)),
        alpha,
        width,
        color,
      );
    function panel(s, lo, hi, tone, alpha) {
      const arc = sample(20, (t) => lo + (hi - lo) * t);
      const border = [
        ...sections.map((f) => f(lo, s)),
        ...arc.map((t) => sections.at(-1)(t, s)),
        ...sections.map((f) => f(hi, s)).reverse(),
        ...arc.map((t) => sections[0](t, s)).reverse(),
      ];
      path(border, 0.45, 0.7, ink, rgba(tone, alpha));
      for (const u of sample(12, (t) => lo + t * (hi - lo))) longitudinal(u, s, 0.22, 0.62);
      for (const [i, f] of sections.entries())
        path(
          arc.map((t) => f(t, s)),
          i % 4 === 0 ? 0.43 : 0.25,
          0.64,
        );
    }
    panel(-1, 2, 3, glass, 0.62);
    for (const s of [-1, 1]) {
      panel(s, 0, 2, shell, 0.87);
      for (const u of [0.94, 1, 1.17, 1.7, 1.91, 2]) longitudinal(u, s, 0.58, 0.8);
      const edge = (x, u) => section(x)(u, s);
      const line = (x1, x2, u1, u2, n = 25) =>
        sample(n, (t) => edge(x1 + (x2 - x1) * t, u1 + (u2 - u1) * t));
      const side = [
        ...line(-0.825, -0.09, 1.74, 1.105),
        ...line(-0.09, 0.66, 1.105, 1.105),
        ...line(0.66, 1.34, 1.105, 1.63),
        ...line(1.34, -0.825, 1.63, 1.74),
      ];
      path(side, 0.85, 1, ink, rgba(glass, 0.85));
      path(line(0.46, 0.58, 1.12, 1.66), 0.93, 2.5);
      path(line(0.51, 0.63, 1.12, 1.66), 0.92, 0.65);
      for (const [l, r] of [
        [-0.91, -0.12],
        [0.74, 1.71],
      ]) {
        const cross = (x) => sample(15, (u) => edge(x, u * 0.987));
        path(
          [...cross(l), ...line(l, r, 0.987, 0.987), ...cross(r).reverse(), edge(l, 0)],
          0.82,
          1,
          ink,
          rgba(glass, 0.78),
        );
        for (const u of [0.14, 0.28, 0.42, 0.56, 0.7, 0.84]) path(line(l, r, u, u), 0.21, 0.55);
        for (let i = 1; i < 11; i++) path(cross(l + ((r - l) * i) / 11), 0.28, 0.6);
      }
      for (const x of [-0.9, -0.12, 0.73, 1.71])
        path(
          sample(25, (t) => edge(x, t * 1.06)),
          0.94,
          1,
          white,
        );
      path(line(-2.24, -0.93, 0.63, 0.93), 0.84, 1, white);
      path(line(-2.19, -1, 0.59, 0.84), 0.7, 0.7);
      longitudinal(2, s, 0.91, 1.15, white);
    }
    for (const x of wheels) wheel(x, 1);
    panel(1, 2, 3, shell, 0.86);
    longitudinal(2.2, 1, 0.96, 1.1, white);
    longitudinal(2.82, 1, 0.89, 1);
    longitudinal(3, 1, 0.87, 1, white);
    for (const x of wheels) {
      for (const r of [0.419, 0.445])
        path(
          sample(54, (t) => [x + r * cos(t * PI), 0.985, 0.378 + r * sin(t * PI)]),
          0.97,
          1.1,
        );
    }
    const side = (x, u) => section(x)(u, 1);
    path(
      [
        side(-0.83, 1.73),
        side(-0.866, 2.28),
        side(-0.799, 2.8),
        side(0.29, 2.8),
        side(0.65, 2.64),
        side(0.77, 2.26),
        side(0.69, 1.66),
      ],
      0.86,
      1,
    );
    path([side(0.4, 2.09), side(0.59, 2.09)], 1, 2, white);
    path(
      [side(-0.92, 2.88), side(0.95, 2.88), side(1, 2.64), side(0.18, 2.8)],
      0.83,
      1,
      ink,
      rgba(ink, 0.19),
    );
    path(
      [
        side(-0.63, 1.7),
        [-0.59, 1.106, 0.93],
        [-0.675, 1.118, 0.989],
        [-0.766, 1.032, 0.99],
        [-0.75, 0.963, 0.951],
        side(-0.63, 1.7),
      ],
      1,
      1,
      white,
      rgba(shell, 1),
    );
    // Front valance, intake fins and running lights.
    for (const s of [-1, 1]) {
      const nose = (y, z) => [-2.338 + 0.16 * y ** 4, s * y, z];
      const row = (w, z) => sample(23, (t) => nose(t * w, z + 0.04 * t * t));
      path(
        [...row(0.74, 0.536), nose(0.792, 0.17), ...row(0.77, 0.127).reverse()],
        0.75,
        0.85,
        ink,
        rgba(glass, 0.95),
      );
      for (let i = 0; i < 9; i++) path(row(0.745, 0.14 + i * 0.045), 0.41, 0.7);
      path(
        [nose(0.01, 0.19), nose(0.435, 0.185), nose(0.31, 0.393), nose(0.01, 0.4)],
        0.9,
        1,
        ink,
        rgba(glass, 1),
      );
      for (let i = 1; i < 11; i++) path([nose(0.039 * i, 0.2), nose(0.028 * i, 0.39)], 0.64, 0.6);
      path(
        [nose(0.49, 0.207), nose(0.73, 0.212), nose(0.74, 0.434), nose(0.38, 0.432)],
        0.91,
        0.95,
        ink,
        rgba(shell, 1),
      );
      for (const z of [0.26, 0.32, 0.38]) path([nose(0.49, z), nose(0.714, z + 0.015)], 0.79, 0.86);
      path(
        [
          nose(0.32, 0.5),
          nose(0.688, 0.548),
          [-2.096, 0.899 * s, 0.675],
          [-2.207, 0.713 * s, 0.615],
          nose(0.32, 0.5),
        ],
        1,
        1,
        white,
        rgba(ink, 0.39),
      );
      path([nose(0.35, 0.51), nose(0.674, 0.549), [-2.096, 0.899 * s, 0.675]], 1, 2.2, white);
      path(row(0.79, 0.12), 1, 1.3, white);
      path(
        [
          [2.098, s * 0.966, 0.775],
          [2.247, s * 0.856, 0.775],
        ],
        0.96,
        2,
        white,
      );
    }
  }
  let drag = null;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, azimuth, elevation];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    azimuth = clip(drag[2] - (e.clientX - drag[0]) * 0.24, 1, 62);
    elevation = clip(drag[3] + (e.clientY - drag[1]) * 0.22, 5, 44);
    paint();
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.ondblclick = () => {
    azimuth = 30;
    elevation = 15;
    paint();
  };
  canvas.onkeydown = (e) => {
    if (e.key === 'Home') canvas.ondblclick();
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    azimuth = clip(azimuth + (e.key === 'ArrowLeft' ? 4 : e.key === 'ArrowRight' ? -4 : 0), 1, 62);
    elevation = clip(elevation + (e.key === 'ArrowUp' ? 4 : e.key === 'ArrowDown' ? -4 : 0), 5, 44);
    paint();
  };
  paint();
  return paint;
}

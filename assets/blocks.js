(() => {
  const puzzle = document.querySelector('#puzzle');
  const scene = puzzle?.querySelector('.scene');
  const button = puzzle?.querySelector('button');
  const hint = puzzle?.querySelector('[aria-live]');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || !scene || !button || !hint) return;

  // Paint the Profile's 16 × 16 textures once, keeping their pixel edges at any angle.
  function texture(base, details) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 16;
    const brush = tile.getContext('2d');
    if (typeof base === 'string') {
      brush.fillStyle = base;
      brush.fillRect(0, 0, 16, 16);
    } else {
      brush.drawImage(base, 0, 0);
    }
    for (const [color, path] of Object.entries(details)) {
      brush.fillStyle = color;
      brush.fill(new Path2D(path));
    }
    return tile;
  }
  const dirt = texture('#985334', {
    '#733d30': 'M0 2h3v3H0zM6 1h2v2H6zM3 8h3v2H3zM11 5h5v2h-5zM9 11h3v3H9zM0 14h4v2H0zM14 13h2v3h-2z',
    '#ca8250': 'M3 1h3v2H3zM9 3h2v2H9zM12 8h3v2h-3zM1 11h2v2H1zM6 12h2v3H6zM7 6h2v2H7z',
    '#99918a': 'M3 6h2v1H3zM6 10h1v1H6zM12 12h2v1h-2z'
  });
  const turf = texture(dirt, {
    '#39671f': 'M0 0h16v5h-2v2h-2V5h-2V4H8v2H6v2H4V5H0z',
    '#70b02c': 'M0 0h16v4h-3v1h-1V3H7v2H5v1H4V4H0z',
    '#afdf43': 'M0 0h16v1H0zM1 1h3v1H1zM9 1h2v2H9zM5 3h1v1H5zM14 2h2v1h-2z'
  });
  const grass = texture('#8aca37', {
    '#639a2a': 'M2 3h3v3H2zM8 5h3v3H8zM10 11h4v2h-4zM2 11h2v3H2z',
    '#bded58': 'M6 1h4v2H6zM12 6h2v3h-2zM5 9h3v2H5zM6 14h3v2H6z'
  });
  const ore = texture('#596278', {
    '#384058': 'M0 3h6v6H0zM8 0h7v6H8zM7 10h6v5H7z',
    '#069cbb': 'M1 3h5v5H1zM9 1h5v4H9zM8 10h4v4H8zM3 12h2v2H3zM13 7h3v2h-3z',
    '#6cf8fe': 'M1 3h4v2H1zM1 5h2v2H1zM9 1h4v2H9zM8 10h3v3H8zM3 12h2v1H3zM13 7h2v2h-2z'
  });

  // The three ore blocks sit one layer behind the first two columns.
  const blocks = [[0, 0, -1, ore], [1, 0, -1, ore], [1, 1, -1, ore]];
  [1, 2, 3, 1].forEach((height, x) => {
    for (let y = 0; y < height; y++) blocks.push([x, y, 0, y === height - 1 ? turf : dirt]);
  });

  let angle = 0, rear = false;
  let frame, drag;
  function draw() {
    const { width, height } = canvas;
    const c = Math.cos(angle), s = Math.sin(angle);
    // Looking straight ahead hides the entire second layer. Tilt down as we orbit.
    const tilt = 0.5 * Math.abs(Math.sin(angle / 2));
    const rise = Math.sqrt(1 - tilt * tilt);
    function project(x, y, z) {
      const depth = z * c - x * s;
      return [x * c + z * s, depth * tilt - y * rise, depth * rise + y * tilt];
    }
    const view = blocks.map(([x, y, z, tile]) => ({ x, y, z, tile, point: project(x, y, z) }));
    view.sort((a, b) => a.point[2] - b.point[2]);
    const xs = view.map(({ point }) => point[0]), ys = view.map(({ point }) => point[1]);
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    const span = Math.abs(c) + Math.abs(s);
    const scale = 0.93 * Math.min(width / (right - left + span), height / (bottom - top + rise + tilt * span));

    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    ctx.translate((width - (right + left) * scale) / 2, (height - (bottom + top) * scale) / 2);
    ctx.scale(scale, scale);
    function face(tile, center, across, down, shade = 0) {
      ctx.save();
      ctx.transform(across[0], across[1], down[0], down[1], center[0], center[1]);
      ctx.drawImage(tile, -0.5, -0.5, 1, 1);
      if (shade > 0) {
        ctx.fillStyle = `rgba(25,15,51,${shade * 0.35})`;
        ctx.fillRect(-0.5, -0.5, 1, 1);
      }
      ctx.strokeStyle = '#312335';
      ctx.lineWidth = 0.043;
      ctx.strokeRect(-0.5, -0.5, 1, 1);
      ctx.restore();
    }
    const dx = Math.sign(c) || 1, dz = Math.sign(s) || 1;
    const alongX = project(dx, 0, 0), alongZ = project(0, 0, dz);
    const down = project(0, -1, 0);
    for (const { x, y, z, tile } of view) {
      if (tilt > 1e-6) face(tile === turf ? grass : tile, project(x, y + 0.5, z), alongX, alongZ);
      if (Math.abs(c) > 1e-6) face(tile, project(x, y, z + dx / 2), alongX, down, dx * s);
      if (Math.abs(s) > 1e-6) face(tile, project(x - dz / 2, y, z), alongZ, down, -dz * c);
    }
  }

  function rotate(next) {
    angle = next;
    draw();
    const degrees = (Math.round(angle * 180 / Math.PI) % 360 + 360) % 360;
    rear = degrees >= 90 && degrees <= 270;
    const label = rear ? '回到正面' : '转到背面';
    const text = rear ? '背后还藏着 3 块钻石矿' : '拖动方块，换个角度看';
    if (button.textContent !== label) button.textContent = label;
    if (hint.textContent !== text) hint.textContent = text;
    canvas.setAttribute('aria-valuenow', degrees);
    canvas.setAttribute('aria-valuetext', `${degrees}°，${rear ? '背面有 3 块钻石矿' : '正面四列高度为 1、2、3、1'}`);
  }
  button.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    const from = Math.atan2(Math.sin(angle), Math.cos(angle));
    const to = rear ? 0 : (from < 0 ? -1 : 1) * Math.PI * 0.75;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return rotate(to);
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / 500);
      rotate(from + (to - from) * (1 - Math.cos(Math.PI * t)) / 2);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  });

  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'slider');
  canvas.setAttribute('aria-label', '方块旋转角度，左右方向键旋转');
  canvas.setAttribute('aria-valuemax', '360');
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y pinch-zoom';
  canvas.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    cancelAnimationFrame(frame);
    rotate(step ? angle + step * Math.PI / 12 : event.key === 'Home' ? 0 : Math.PI);
  });
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, angle };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    rotate(drag.angle + (event.clientX - drag.x) * Math.PI * 2 / canvas.clientWidth);
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    canvas.style.cursor = 'grab';
  });

  function resize() {
    canvas.width = Math.round(scene.clientWidth * devicePixelRatio);
    canvas.height = Math.round(scene.clientHeight * devicePixelRatio);
    rotate(angle);
  }
  scene.replaceChildren(canvas);
  button.hidden = false;
  resize();
  new ResizeObserver(resize).observe(scene);
})();

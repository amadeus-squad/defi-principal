import * as THREE from 'three';


export function mountBook(container, options = {}) {
  const item = options.item || {};
  const onClose = options.onClose || (() => {});
  const width = () => container.clientWidth || window.innerWidth;
  const height = () => container.clientHeight || window.innerHeight;

  // ---------------------------------------------------------------------------
  // Book geometry
  // ---------------------------------------------------------------------------
  const W = 3;
  const H = 3.6;
  const SEG = 28;
  const GAP = 0.006;
  const CW = 1024;
  const CH = Math.round((CW * H) / W);
  const N = 7;

  const FAMILY = "'JetBrains Mono'";
  const FONT = `${FAMILY}, 'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace`;
  const f = (weight, size) => `${weight} ${size}px ${FONT}`;
  const X = 90;
  const WIDTH = CW - X * 2;

  // Archive-terminal palette (matches the reference plate)
  const C = {
    ink: '#ece8db',
    body: '#cfccc0',
    soft: '#9c9e9a',
    muted: '#7f8184',
    dim: '#55585b',
    cyan: '#4db6df',
    orange: '#e8582b',
    line: 'rgba(236,232,219,.17)',
  };

  // Reveal timing (seconds). Instant reveal for performance.
  const REVEAL_DELAY = 0;
  const REVEAL_TIME = 0;

  // ---------------------------------------------------------------------------
  // Content
  // ---------------------------------------------------------------------------
  const title = item.title || 'Archive Record';
  const year = String(item.year || '');
  const kind = item.kind === 'prospective' ? 'PROSPECTIVE SCENARIO' : 'HISTORICAL RECORD';
  const countries = item.countries || '';
  const domain = item.domain || '';
  const summary = item.summary || item.brief || '';
  const impact = item.impact || '';

  const INTRO = [
    summary || `A ${kind.toLowerCase()} from ${year}.`,
    countries || domain ? `Countries: ${countries || '—'} · Domain: ${domain || '—'}` : year,
  ];

  const PROBLEM = impact || summary || 'No impact details recorded yet.';

  const FEATURES = [
    { name: 'Summary', text: summary || '—', replaces: 'WHAT IT IS' },
    { name: 'Impact', text: impact || '—', replaces: 'WHY IT MATTERS' },
    { name: 'Context', text: `Year: ${year}\n${countries ? `Countries: ${countries}\n` : ''}${domain ? `Domain: ${domain}` : ''}`.trim(), replaces: 'WHERE & WHEN' },
  ];

  const FINAL = impact || summary || title;

  const FIGURES = [
    {
      image: item.image || '/images/discovery/image1.jpg',
      caption: item.title || 'Archive record',
      label: 'FIG. 01',
    },
    {
      image: item.image || '/images/discovery/image1.jpg',
      caption: item.title || 'Archive record',
      label: 'FIG. 02',
    },
  ];

  const TABS = ['01 INVENTION', '02 PROBLEM', '03 MECHANISM', '04 FUTURE'];

  // ---------------------------------------------------------------------------
  // Reveal state — every drawing helper below reads this, so one page function
  // can render at any progress p (0 = empty page, 1 = finished page).
  // ---------------------------------------------------------------------------
  let S = { p: 1, budget: Infinity, used: 0, cursor: null };

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const grow = (a = 0, b = 0.4) => clamp01((S.p - a) / (b - a));
  const fade = () => clamp01(S.p * 4);
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const fontSize = (font) => parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);

  function roman(n) {
    const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
    return s || '0';
  }

  // ---------------------------------------------------------------------------
  // Canvas helpers
  // ---------------------------------------------------------------------------
  function cv() {
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    return [c, c.getContext('2d')];
  }

  const bgCache = {};
  function drawBg(ctx, side) {
    if (!bgCache[side]) {
      const [c, g] = cv();
      const base = g.createLinearGradient(0, 0, CW * 0.4, CH);
      base.addColorStop(0, '#151618');
      base.addColorStop(1, '#0c0c0d');
      g.fillStyle = base;
      g.fillRect(0, 0, CW, CH);

      const glow = g.createRadialGradient(CW * 0.35, CH * 0.22, 40, CW * 0.35, CH * 0.22, CW);
      glow.addColorStop(0, 'rgba(120,170,200,.05)');
      glow.addColorStop(1, 'rgba(120,170,200,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, CW, CH);

      // faint dot grid
      g.fillStyle = 'rgba(236,232,219,.07)';
      for (let x = 58; x < CW - 40; x += 32) {
        for (let y = 58; y < CH - 40; y += 32) g.fillRect(x, y, 2, 2);
      }

      // inset frame
      g.strokeStyle = 'rgba(236,232,219,.13)';
      g.lineWidth = 1.5;
      g.strokeRect(26, 26, CW - 52, CH - 52);

      // spine shadow + hairline
      const spineX = side === 'L' ? CW : 0;
      const sh = g.createLinearGradient(spineX, 0, side === 'L' ? CW - 220 : 220, 0);
      sh.addColorStop(0, 'rgba(0,0,0,.65)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh;
      g.fillRect(0, 0, CW, CH);
      g.fillStyle = 'rgba(236,232,219,.2)';
      g.fillRect(side === 'L' ? CW - 2 : 0, 0, 2, CH);

      bgCache[side] = c;
    }
    ctx.drawImage(bgCache[side], 0, 0);
  }

  // Typewriter text: draws only as many characters as the page's budget allows.
  function typed(ctx, s, x, y, font, tracking, color, align = 'left') {
    ctx.save();
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = tracking + 'px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;

    const full = ctx.measureText(s).width;
    const sx = align === 'center' ? x - full / 2 : align === 'right' ? x - full : x;
    const n = Math.max(0, Math.min(s.length, Math.floor(S.budget - S.used)));
    const sub = s.slice(0, n);
    if (n > 0) ctx.fillText(sub, sx, y);
    if (n < s.length && !S.cursor) {
      S.cursor = { x: sx + (n > 0 ? ctx.measureText(sub).width : 0), y, h: fontSize(font) };
    }
    S.used += s.length;
    ctx.restore();
    return full;
  }

  function measure(ctx, s, font, tracking = 0) {
    ctx.save();
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = tracking + 'px';
    const w = ctx.measureText(s).width;
    ctx.restore();
    return w;
  }

  function wrap(ctx, text, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawWrapped(ctx, text, x, y, maxWidth, o = {}) {
    const { font = f(300, 27), lh = 44, color = C.body, tracking = 0, align = 'left' } = o;
    ctx.save();
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = tracking + 'px';
    const lines = wrap(ctx, text, maxWidth);
    ctx.restore();
    lines.forEach((line, i) => typed(ctx, line, x, y + i * lh, font, tracking, color, align));
    return y + lines.length * lh;
  }

  // Hairline that draws itself from left to right.
  function rule(ctx, x, y, width, color = C.line, thickness = 1.5) {
    const w = width * grow(0, 0.4);
    if (w <= 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
    ctx.restore();
  }

  function cross(ctx, x, y, size = 9, alpha = fade(), color = C.cyan) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x, y - size);
    ctx.lineTo(x, y + size);
    ctx.stroke();
    ctx.restore();
  }

  function dot(ctx, x, y, r, color, alpha = fade()) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function stamp(ctx, text, x, y, { withDot = false } = {}) {
    const font = f(400, 15);
    const tr = 2.5;
    const padX = 22;
    const off = withDot ? 26 : 0;
    const w = measure(ctx, text, font, tr) + padX * 2 + off;
    const h = 52;
    ctx.save();
    ctx.globalAlpha = fade();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - h / 2, w, h);
    ctx.restore();
    if (withDot) dot(ctx, x + padX + 5, y, 5, C.orange);
    typed(ctx, text, x + padX + off, y + 5, font, tr, C.ink);
  }

  function drawPulse(ctx, x, y, width, color = C.cyan) {
    const prog = grow(0.15, 0.85);
    if (prog <= 0) return;
    const pts = [
      [0, 0], [0.22, 0], [0.28, -5], [0.34, 0], [0.42, 0], [0.47, -46],
      [0.52, 54], [0.57, -20], [0.62, 0], [0.72, 0], [0.78, -9], [0.84, 0], [1, 0],
    ];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 4, y - 90, (width + 8) * prog, 180);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(x + px * width, y + py);
      else ctx.lineTo(x + px * width, y + py);
    });
    ctx.stroke();
    ctx.restore();
  }

  function kicker(ctx, text, y) {
    return typed(ctx, text, X, y, f(400, 15), 3, C.cyan);
  }

  function heading(ctx, text, y, size = 54) {
    return drawWrapped(ctx, text, X, y, WIDTH, {
      font: f(300, size),
      lh: Math.round(size * 1.22),
      color: C.ink,
    });
  }

  function body(ctx, text, y, color = C.body) {
    return drawWrapped(ctx, text, X, y, WIDTH, { font: f(300, 27), lh: 44, color });
  }

  function splitCaption(caption) {
    const i = caption.indexOf('Source:');
    if (i === -1) return { description: caption, source: '' };
    return { description: caption.slice(0, i).trim(), source: caption.slice(i + 7).trim() };
  }

  // Page furniture: header / tabs, spine ticks, footer.
  function tabsRow(ctx, active) {
    const font = f(400, 14);
    const labels = TABS.map((t, i) => (i === active ? `[ ${t} ]` : t));
    const widths = labels.map((l) => measure(ctx, l, font, 2));
    const gap = (WIDTH - widths.reduce((a, b) => a + b, 0)) / (TABS.length - 1);
    let x = X;
    labels.forEach((l, i) => {
      typed(ctx, l, x, 92, font, 2, i === active ? C.ink : C.muted);
      if (i === active) rule(ctx, x, 111, widths[i], C.cyan, 3);
      if (i < labels.length - 1) typed(ctx, '|', x + widths[i] + gap / 2 - 3, 92, font, 0, C.dim);
      x += widths[i] + gap;
    });
  }

  function chrome(ctx, o) {
    const { side, n } = o;
    drawBg(ctx, side);
    rule(ctx, X, 112, WIDTH, C.line);

    if (side === 'R' && typeof o.chapter === 'number') {
      tabsRow(ctx, o.chapter);
    } else {
      typed(ctx, o.label, X, 92, f(400, 14), 2.5, C.muted);
      const right = o.right ?? `${side === 'L' ? 'VERSO' : 'RECTO'} · FOL. ${roman(n)}`;
      typed(ctx, right, CW - X, 92, f(400, 14), 2.5, C.cyan, 'right');
    }

    // tick marks along the spine edge
    ctx.save();
    ctx.globalAlpha = fade();
    ctx.lineWidth = 1.5;
    [[430, C.dim], [570, C.dim], [710, C.dim], [1010, C.orange]].forEach(([y, col]) => {
      ctx.strokeStyle = col === C.dim ? 'rgba(236,232,219,.4)' : col;
      ctx.beginPath();
      ctx.moveTo(side === 'L' ? CW - 40 : 0, y);
      ctx.lineTo(side === 'L' ? CW : 40, y);
      ctx.stroke();
    });
    ctx.restore();

    // footer
    rule(ctx, X, CH - 104, WIDTH, C.line);
    if (side === 'L') typed(ctx, '← PREV', X, CH - 64, f(400, 14), 3, C.muted);
    else typed(ctx, 'NEXT →', CW - X, CH - 64, f(400, 14), 3, C.muted, 'right');
  }

  function lineage(ctx, y) {
    typed(ctx, 'LINEAGE THREAD — CONNECTED EXHIBITS', X, y, f(400, 13), 2.5, C.muted);
    const fy = y + 46;
    const font = f(400, 15);
    const tr = 1.5;
    let x = X;

    ['WIRED PACING ↗', '2025 · 1.8 MM DEVICE ↗'].forEach((s, i) => {
      dot(ctx, x + 5, fy - 5, 4.5, C.orange);
      x += 18;
      typed(ctx, s, x, fy, font, tr, C.body);
      x += measure(ctx, s, font, tr) + 16;
      if (i === 0) {
        ctx.save();
        ctx.globalAlpha = fade();
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, fy - 5);
        ctx.lineTo(x + 56, fy - 5);
        ctx.stroke();
        ctx.restore();
        x += 74;
      }
    });

    ctx.save();
    ctx.globalAlpha = fade();
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(x, fy - 5);
    ctx.lineTo(x + 60, fy - 5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x + 78, fy - 5, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    dot(ctx, x + 78, fy - 5, 2.5, C.cyan);
    typed(ctx, 'INJECTABLE', x + 98, fy, font, tr, C.cyan);
  }

  // ---------------------------------------------------------------------------
  // Pages — each is { side, draw(ctx) }. L = left page (verso), R = right (recto)
  // ---------------------------------------------------------------------------
  function coverPage() {
    return {
      side: 'R',
      draw(ctx) {
        chrome(ctx, { side: 'R', n: 0, label: 'ARCHIVE RECORD', right: year });
        cross(ctx, X, 300, 10);
        cross(ctx, CW - X, 300, 10);
        kicker(ctx, kind, 380);
        const words = title.split(' ');
        const mid = Math.ceil(words.length / 2);
        const line1 = words.slice(0, mid).join(' ').toUpperCase();
        const line2 = words.slice(mid).join(' ').toUpperCase();
        typed(ctx, line1, X, 530, f(300, 88), 0, C.ink);
        if (line2) typed(ctx, line2, X, 660, f(300, 88), 0, C.ink);
        typed(ctx, (countries || domain || '').toUpperCase().slice(0, 60), X, 770, f(400, 18), 3, C.muted);
        rule(ctx, X, 815, 120, C.orange, 3);
        drawPulse(ctx, X, 940, 620);
        cross(ctx, X, 1040, 10);
        cross(ctx, CW - X, 1040, 10);
        stamp(ctx, `${kind} · ${year}`, X, 990, { withDot: true });
      },
    };
  }

  function introPage(n) {
    return {
      side: 'L',
      draw(ctx) {
        chrome(ctx, { side: 'L', n, label: `PLATE 01 · ${year}` });
        kicker(ctx, `${kind} · ${year}`, 300);
        let y = heading(ctx, title, 372);
        y = body(ctx, INTRO[0], y + 24, C.body);
        body(ctx, INTRO[1], y + 30, C.soft);
        stamp(ctx, domain || year, X, 1010, { withDot: true });
        typed(ctx, countries || '', X + 370, 1015, f(400, 13), 3, C.muted);
      },
    };
  }

  function figurePage(figure, n, chapter) {
    return {
      side: 'R',
      draw(ctx) {
        chrome(ctx, { side: 'R', n, chapter });
        const { description, source } = splitCaption(figure.caption);
        kicker(ctx, `${figure.label} · EXHIBIT PLATE`, 166);

        const ax = X, ay = 205, aw = WIDTH, ah = 600;
        const img = figure.loadedImage;
        let iw = aw, ih = ah;
        if (img) {
          const s = Math.min((aw - 40) / img.naturalWidth, ah / img.naturalHeight);
          iw = img.naturalWidth * s;
          ih = img.naturalHeight * s;
        }

        // image grows from a single point to full size
        const k = easeOut(grow(0, 0.7));
        const cx = ax + aw / 2;
        const cy = ay + ah / 2;
        const w = iw * k;
        const h = ih * k;
        if (img) ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
        else {
          ctx.fillStyle = 'rgba(236,232,219,.06)';
          ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
        }
        if (k > 0.02) {
          ctx.save();
          ctx.strokeStyle = 'rgba(77,182,223,.4)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
          ctx.restore();
        }
        if (k < 0.08) dot(ctx, cx, cy, 4, C.cyan, 1);

        // registration frame follows the image
        const pad = 18 * k;
        const fx0 = cx - w / 2 - pad, fx1 = cx + w / 2 + pad;
        const fy0 = cy - h / 2 - pad, fy1 = cy + h / 2 + pad;
        const fa = clamp01(k * 3);
        [[fx0, fy0], [fx1, fy0], [fx0, fy1], [fx1, fy1]].forEach(([x, y]) => cross(ctx, x, y, 9, fa));
        if (fa > 0) {
          ctx.save();
          ctx.globalAlpha = fa;
          ctx.strokeStyle = 'rgba(236,232,219,.45)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 7]);
          ctx.beginPath();
          ctx.moveTo(fx1, fy0 + 14);
          ctx.lineTo(fx1, fy1 - 14);
          ctx.stroke();
          ctx.restore();
        }

        const cy2 = drawWrapped(ctx, `${figure.label} — ${description.toUpperCase()}`, X, 880, WIDTH, {
          font: f(300, 17),
          lh: 28,
          tracking: 1.2,
          color: C.soft,
        });
        if (source) {
          drawWrapped(ctx, `CREDIT: ${source.toUpperCase()}`, X, cy2 + 10, WIDTH, {
            font: f(300, 15),
            lh: 26,
            tracking: 1.2,
            color: C.muted,
          });
        }
      },
    };
  }

  function problemPage(n) {
    return {
      side: 'L',
      draw(ctx) {
        chrome(ctx, { side: 'L', n, label: 'PLATE 02 / 07 · THE PROBLEM' });
        kicker(ctx, 'CHAPTER 02 OF 04 · THE PROBLEM', 300);
        const y = heading(ctx, 'Beyond the Wires', 372);
        body(ctx, PROBLEM, y + 52, C.body);
        lineage(ctx, 990);
      },
    };
  }

  function quotePage(n) {
    return {
      side: 'R',
      draw(ctx) {
        chrome(ctx, { side: 'R', n, chapter: 1 });
        kicker(ctx, 'CHAPTER 02 OF 04 · THE NORTHWESTERN APPROACH', 270);
        typed(ctx, 'No wires.', X, 410, f(300, 76), 0, C.ink);
        typed(ctx, 'No extraction', X, 500, f(300, 76), 0, C.ink);
        typed(ctx, 'surgery.', X, 590, f(300, 76), 0, C.cyan);
        rule(ctx, X, 660, 100, C.orange, 3);
        body(
          ctx,
          'Traditional temporary pacemakers leave wires exiting the chest. Removing them can tear scar tissue and cause dangerous internal bleeding.',
          740,
          C.soft,
        );
        drawPulse(ctx, X, 990, 620);
      },
    };
  }

  function featurePage(feature, index, n, side) {
    return {
      side,
      draw(ctx) {
        const label = `PLATE 0${index + 3} / 07 · MECHANISM 0${index + 1}`;
        chrome(ctx, { side, n, label, chapter: 2 });
        kicker(ctx, `CHAPTER 03 OF 04 · MECHANISM 0${index + 1} / 03`, 270);
        typed(ctx, `0${index + 1}`, X, 430, f(300, 130), 0, C.cyan);
        const y = heading(ctx, feature.name, 540, 50);
        rule(ctx, X, y - 18, 100, C.orange, 3);
        body(ctx, feature.text, y + 40, C.body);
        stamp(ctx, feature.replaces, X, 1010, { withDot: true });
      },
    };
  }

  function finalPage(n) {
    return {
      side: 'L',
      draw(ctx) {
        chrome(ctx, { side: 'L', n, label: 'PLATE 06 / 07 · WHAT COMES NEXT' });
        kicker(ctx, 'CHAPTER 04 OF 04 · WHAT COMES NEXT', 300);
        const y = heading(ctx, 'One Syringe, Many Devices', 372);
        body(ctx, FINAL, y + 24, C.body);
        drawPulse(ctx, X, 900, 620);
        stamp(ctx, 'INDEPENDENT WAVELENGTH CONTROL', X, 1010, { withDot: true });
      },
    };
  }

  function summaryPage(n) {
    return {
      side: 'R',
      draw(ctx) {
        chrome(ctx, { side: 'R', n, chapter: 3 });
        kicker(ctx, 'CHAPTER 04 OF 04 · THE SHORT VERSION', 270);
        heading(ctx, 'Three Things to Remember', 345, 50);

        const rows = [
          ['Injectable', 'Small enough to pass through a syringe.'],
          ['Wireless', 'Triggered by infrared light through the skin.'],
          ['Dissolvable', 'Absorbed by the body after recovery.'],
        ];
        let y = 520;
        rows.forEach(([word, detail], i) => {
          typed(ctx, `0${i + 1}`, X, y - 40, f(400, 14), 3, C.cyan);
          typed(ctx, word, X, y + 10, f(300, 58), 0, C.ink);
          rule(ctx, X, y + 38, WIDTH, C.line);
          typed(ctx, detail, X, y + 82, f(300, 21), 0.3, C.soft);
          y += 170;
        });
        typed(ctx, 'A pacemaker with nothing to remove.', X, 1068, f(300, 25), 0, C.cyan);
      },
    };
  }

  function numbersPage(n) {
    return {
      side: 'L',
      draw(ctx) {
        chrome(ctx, { side: 'L', n, label: 'PLATE 07 / 07 · BY THE NUMBERS' });
        kicker(ctx, 'CHAPTER 04 OF 04 · BY THE NUMBERS', 270);
        heading(ctx, 'The Scale of It', 345, 50);

        const rows = [
          ['1.8 mm', 'WIDE'],
          ['3.5 mm', 'LONG'],
          ['1 mm', 'THICK'],
          ['2025', 'YEAR INTRODUCED'],
          ['0', 'SURGICAL REMOVALS'],
        ];
        let y = 500;
        rows.forEach(([value, label]) => {
          typed(ctx, value, X, y, f(300, 54), 0, C.ink);
          typed(ctx, label, X + 380, y - 8, f(400, 15), 3, C.cyan);
          rule(ctx, X, y + 30, WIDTH, C.line);
          y += 104;
        });
        drawWrapped(ctx, 'Smaller than a grain of rice, and no surgical removal required.', X, y + 38, WIDTH, {
          font: f(300, 19),
          lh: 28,
          color: C.muted,
        });
      },
    };
  }

  function sourcesPage(n) {
    return {
      side: 'R',
      draw(ctx) {
        chrome(ctx, { side: 'R', n, label: 'SOURCES & CREDITS', right: 'RECTO · FOL. XII' });
        kicker(ctx, 'SOURCES & DOCUMENTATION', 270);
        let y = heading(ctx, 'The Details', 345, 50) + 40;

        const credits = [
          ['Tiny pacemaker next to a grain of rice.', 'Wearable Technologies'],
          ['Traditional pacemaker (left) vs. millimeter pacemaker (right).', 'Northwestern Now — Northwestern University'],
        ];
        credits.forEach(([description, source], i) => {
          typed(ctx, `0${i + 1}.`, X, y, f(400, 15), 2, C.cyan);
          y = drawWrapped(ctx, description, X + 70, y, WIDTH - 70, { font: f(300, 24), lh: 36, color: C.body });
          y = drawWrapped(ctx, source.toUpperCase(), X + 70, y + 4, WIDTH - 70, {
            font: f(300, 15),
            lh: 26,
            tracking: 1.2,
            color: C.muted,
          });
          y += 36;
        });

        rule(ctx, X, 900, WIDTH, C.line);
        typed(ctx, 'Thank you for reading', X, 975, f(300, 38), 0, C.ink);
        typed(ctx, `${title.toUpperCase()} · ${year}`, X, 1020, f(400, 14), 3, C.cyan);
        typed(ctx, 'Archive record.', X, 1065, f(300, 18), 0.3, C.muted);
      },
    };
  }

  function backCoverPage() {
    return {
      side: 'L',
      draw(ctx) {
        chrome(ctx, { side: 'L', n: 13, label: 'END OF RECORD', right: year });
        kicker(ctx, title.toUpperCase().slice(0, 40), 380);
        typed(ctx, 'THE END', X, 540, f(300, 110), 0, C.ink);
        typed(ctx, kind, X, 610, f(400, 18), 3, C.muted);
        rule(ctx, X, 655, 120, C.orange, 3);
        drawPulse(ctx, X, 900, 620);
        stamp(ctx, `${year} · ${domain || 'ARCHIVE'}`, X, 1010, { withDot: true });
      },
    };
  }

  function makeSides() {
    return [
      [coverPage(), introPage(1)],
      [figurePage(FIGURES[0], 2, 0), problemPage(3)],
      [quotePage(4), featurePage(FEATURES[0], 0, 5, 'L')],
      [featurePage(FEATURES[1], 1, 6, 'R'), featurePage(FEATURES[2], 2, 7, 'L')],
      [figurePage(FIGURES[1], 8, 2), finalPage(9)],
      [summaryPage(10), numbersPage(11)],
      [sourcesPage(12), backCoverPage()],
    ];
  }

  // ---------------------------------------------------------------------------
  // Three.js scene
  // ---------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const dl = new THREE.DirectionalLight(0xffffff, 0.3);
  dl.position.set(-3, 4, 6);
  scene.add(dl);

  const root = new THREE.Group();
  root.rotation.x = -0.28;
  scene.add(root);

  const book = new THREE.Group();
  root.add(book);

  // Soft contact shadow beneath the book.
  const [shadowCanvas, shadowCtx] = cv();
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowGradient = shadowCtx.createRadialGradient(64, 64, 10, 64, 64, 64);
  shadowGradient.addColorStop(0, 'rgba(0,0,0,.6)');
  shadowGradient.addColorStop(1, 'rgba(0,0,0,0)');
  shadowCtx.fillStyle = shadowGradient;
  shadowCtx.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  );
  shadow.position.z = -0.08;
  root.add(shadow);

  const leaves = [];
  const pageSides = []; // pageSides[leaf][0 = front, 1 = back]
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // Draw one page at reveal progress p (1 = complete).
  function renderSide(s, p) {
    S = { p, budget: p >= 1 ? Infinity : s.total * p, used: 0, cursor: null };
    s.ctx.clearRect(0, 0, CW, CH);
    s.def.draw(s.ctx);
    if (p < 1 && S.cursor) {
      const { x, y, h } = S.cursor;
      s.ctx.fillStyle = C.cyan;
      s.ctx.fillRect(x + 2, y - h * 0.82, h * 0.55, h);
    }
    s.tex.needsUpdate = true;
  }

  function makeSide(def, back) {
    const [canvas, ctx] = cv();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    if (back) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.x = -1;
      tex.offset.x = 1;
    }
    const s = { def, canvas, ctx, tex, total: 1 };
    renderSide(s, 1);
    s.total = Math.max(1, S.used); // character count of the finished page
    s.material = new THREE.MeshLambertMaterial({
      map: tex,
      side: back ? THREE.BackSide : THREE.FrontSide,
    });
    return s;
  }

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function pose(leaf) {
    const te = ease(leaf.t);
    const th = te * Math.PI;
    const bend = leaf.stiff * Math.sin(th);
    const dx = W / SEG;
    const z0 = (N - leaf.i) * GAP * (1 - te) + leaf.i * GAP * te;
    const position = leaf.geo.attributes.position;
    let px = 0;
    let pz = 0;

    for (let k = 0; k <= SEG; k++) {
      if (k > 0) {
        const phi = th - (bend * (k - 0.5)) / SEG;
        px += Math.cos(phi) * dx;
        pz += Math.sin(phi) * dx;
      }
      position.setXYZ(k, px, H / 2, pz + z0);
      position.setXYZ(k + SEG + 1, px, -H / 2, pz + z0);
    }

    position.needsUpdate = true;
    leaf.geo.computeVertexNormals();
  }

  function build() {
    const defs = makeSides();
    defs.forEach((pair, i) => {
      const geo = new THREE.PlaneGeometry(W, H, SEG, 1);
      geo.translate(W / 2, 0, 0);
      const front = makeSide(pair[0], false);
      const back = makeSide(pair[1], true);
      pageSides.push([front, back]);
      book.add(new THREE.Mesh(geo, front.material), new THREE.Mesh(geo, back.material));

      leaves.push({
        i,
        geo,
        t: 0,
        target: 0,
        stiff: i === 0 || i === N - 1 ? 0.22 : 0.75,
      });
      pose(leaves[i]);
    });
  }

  // ---------------------------------------------------------------------------
  // Page-reveal animation (typewriter text + images growing from a point)
  // ---------------------------------------------------------------------------
  const reveals = [];

  function finishReveals() {
    while (reveals.length) renderSide(reveals.pop().s, 1);
  }

  function startReveal(s) {
    renderSide(s, 1);
  }

  // The two pages that are visible after the current turn.
  function revealSpread(delay = REVEAL_DELAY) {
    finishReveals();
    if (cur >= 1) startReveal(pageSides[cur - 1][1], delay);
    if (cur < N) startReveal(pageSides[cur][0], delay);
  }

  // ---------------------------------------------------------------------------
  // Interaction
  // ---------------------------------------------------------------------------
  let cur = 0;
  let lab = container.querySelector('#lab');
  let hint = container.querySelector('#hint');
  if (!lab || !hint) {
    const ui = document.createElement('div');
    ui.className = 'museum-book__ui';
    ui.innerHTML = '<b id="lab"></b><span id="hint"></span>';
    container.appendChild(ui);
    lab = ui.querySelector('#lab');
    hint = ui.querySelector('#hint');
  }

  function ui() {
    if (!lab || !hint) return;
    if (cur === 0) {
      lab.textContent = 'Cover';
      hint.textContent = 'Click the cover to open';
    } else if (cur === N) {
      lab.textContent = 'Back cover';
      hint.textContent = 'Click to turn back';
    } else {
      lab.textContent = `Pages ${cur * 2 - 1}–${cur * 2}`;
      hint.textContent = 'Click right to turn · left to go back · or use ← →';
    }
  }

  function next() {
    if (cur < N) {
      leaves[cur].target = 1;
      cur++;
      ui();
      revealSpread();
    }
  }

  function prev() {
    if (cur > 0) {
      cur--;
      leaves[cur].target = 0;
      ui();
      revealSpread();
    }
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowRight') next();
    if (event.key === 'ArrowLeft') prev();
    if (event.key === 'Escape') onClose();
  }
  window.addEventListener('keydown', onKeyDown);

  let mx = 0;
  let my = 0;
  function onPointerMove(event) {
    mx = event.clientX / window.innerWidth - 0.5;
    my = event.clientY / window.innerHeight - 0.5;
  }
  window.addEventListener('pointermove', onPointerMove);

  function onClick(event) {
    if (cur === 0) next();
    else if (cur === N) prev();
    else if (event.clientX > window.innerWidth / 2) next();
    else prev();
  }
  window.addEventListener('click', onClick);

  function resize() {
    const w = width();
    const h = height();
    const aspect = w / h;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(17.5)) * 2;
    renderer.setSize(w, h);
    cam.aspect = aspect;
    cam.position.z = Math.max((H * 1.55) / tanHalfFov, (2 * W * 1.22) / (tanHalfFov * aspect));
    cam.updateProjectionMatrix();
  }

  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  let raf = 0;
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    for (const leaf of leaves) {
      if (leaf.t !== leaf.target) {
        const step = dt / 1.05;
        leaf.t = leaf.target > leaf.t ? Math.min(leaf.target, leaf.t + step) : Math.max(leaf.target, leaf.t - step);
        pose(leaf);
      }
    }

    for (let i = reveals.length - 1; i >= 0; i--) {
      const r = reveals[i];
      const p = clamp01((now - r.t0) / (REVEAL_TIME * 1000));
      if (p !== r.p) {
        renderSide(r.s, p);
        r.p = p;
      }
      if (p >= 1) reveals.splice(i, 1);
    }

    const t0 = ease(leaves[0].t);
    const tl = ease(leaves[N - 1].t);
    const target = (-W / 2) * (1 - t0) + (W / 2) * tl;
    book.position.x += (target - book.position.x) * Math.min(1, dt * 14);

    const left = -W * t0;
    const right = W * (1 - tl);
    shadow.position.x = (left + right) / 2 + book.position.x;
    shadow.scale.set(right - left + 1.6, H + 1.4, 1);

    root.rotation.y += (mx * 0.25 - root.rotation.y) * 0.06;
    root.rotation.x += (-0.28 + my * 0.12 - root.rotation.x) * 0.06;

    renderer.render(scene, cam);
    raf = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function boot() {
    const fonts = Promise.all([
      document.fonts.load(`300 30px ${FAMILY}`),
      document.fonts.load(`400 30px ${FAMILY}`),
    ]).catch(() => {});

    await Promise.race([fonts, new Promise((resolve) => setTimeout(resolve, 1800))]);

    const imgUrl = item.image || '/images/discovery/image1.jpg';
    const detailUrl = item.detailImage || item.image || '/images/discovery/image1.jpg';
    const [image1, image2] = await Promise.all([loadImage(imgUrl), loadImage(detailUrl)]);
    FIGURES[0].loadedImage = image1;
    FIGURES[1].loadedImage = image2;

    build();
    ui();
    revealSpread(0);
    raf = requestAnimationFrame(loop);
  }

  boot();

  return function dispose() {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKeyDown);
    renderer.dispose();
    scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach(m => { m.map?.dispose?.(); m.dispose?.(); });
      else { mat?.map?.dispose?.(); mat?.dispose?.(); }
    });
    if (renderer.domElement.parentNode) renderer.domElement.remove();
  };
}

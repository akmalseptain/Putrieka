(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Canvas Constants & Timeline Configuration (Exact 42/30 vertical split)
  // ---------------------------------------------------------------------------
  const W = 1080;
  const H = 1920;
  const TOP_H = 1120; // 42/72 of 1920
  const CODE_Y = 1120;
  const CODE_H = H - TOP_H; // 800

  const LETTER_PARAGRAPHS = [
    { text: "Dear Putri,", accent: false },
    {
      text: "Terima kasih sudah jadi teman cerita selama ini, sudah mau mendengarkan segala keluh kesah dan cerita-cerita kecilku. Semoga kita tetap berteman, meskipun KKN sudah berakhir, ya.",
      accent: false,
    },
    {
      text: "Dan ini janji terakhir yang aku buat untukmu. Karena laki-laki itu harus bisa dipegang omongannya, wkwwkwk.",
      accent: false,
    },
    {
      text: "Oh iya, semangat untuk semua hal yang sudah dan akan kamu lalui, ya. Jangan mudah putus asa. Kalau capek, istirahat dulu. Ingat, umur kamu masih panjang, nggak cuma sampai umur 23 doang. Masih banyak hal baik yang menunggu kamu di depan.",
      accent: false,
    },
    { text: "Take care, Putri!", accent: true },
    { text: "TUNGGU NANTI ADA BUNGA", accent: true },
  ];

  const INTRO_CAPTION = "coded a letter for Putri.";
  const CODE_HEADER = "for_putri.py";
  const FINAL_COMMENT_1 = "# Some memories stay.";
  const FINAL_COMMENT_2 = "# take care, Putri.";

  const T = {
    CAPTION_FADE_START: 1.75,
    CAPTION_FADE_END: 2.65,
    HEART_SPLIT_START: 1.9,
    HEART_SPLIT_END: 2.85,
    FLAP_OPEN_START: 2.55,
    FLAP_OPEN_END: 3.45,
    CARD_SLIDE_START: 3.4,
    CARD_SLIDE_END: 4.45,
    TYPE_START: 4.55,
    TYPE_END: 18.5,
    HOLD_END: 20.5,
    DISSOLVE_START: 20.5,
    DISSOLVE_WAVE_END: 21.1,
    COLUMNS_END: 21.65,
    FUNNEL_END: 22.15,
    BEAM_END: 22.6,
    BUD_FORM_END: 23.0,
    BLOOM_START: 23.0,
    BLOOM_END: 26.6,
    SCROLL_END: 26.6,
    COMMENT1_START: 26.6,
    COMMENT1_END: 27.3,
    COMMENT2_START: 27.1,
    COMMENT2_END: 28.2,
  };

  // ---------------------------------------------------------------------------
  // 2. Deterministic PRNG & Math Helpers
  // ---------------------------------------------------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    const u = clamp((x - e0) / (e1 - e0), 0, 1);
    return u * u * (3 - 2 * u);
  }

  function easeOutCubic(u) {
    const c = clamp(u, 0, 1);
    return 1 - Math.pow(1 - c, 3);
  }

  function easeInOutCubic(u) {
    const c = clamp(u, 0, 1);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  // ---------------------------------------------------------------------------
  // 3. DOM Setup & DPR-Aware Canvas Sizing
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d", { alpha: false });
  const frameWrap = document.getElementById("frameWrap");
  const pausePill = document.getElementById("pausePill");
  const hudControls = document.getElementById("hudControls");
  const btnPause = document.getElementById("btnPause");
  const btnReplay = document.getElementById("btnReplay");
  const btnAudio = document.getElementById("btnAudio");
  const iconPause = document.getElementById("iconPause");
  const iconPlay = document.getElementById("iconPlay");
  const iconMuted = document.getElementById("iconMuted");
  const iconSound = document.getElementById("iconSound");

  let renderScaleX = 1;
  let renderScaleY = 1;

  function resizeCanvas() {
    const rect = frameWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(rect.width * dpr));
    const ph = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    renderScaleX = pw / W;
    renderScaleY = ph / H;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // Offscreen additive bloom buffer for glowing columns & velvet ruby rose halo
  const GLOW_SCALE = 0.25;
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = Math.round(W * GLOW_SCALE);
  glowCanvas.height = Math.round(TOP_H * GLOW_SCALE);
  const glowCtx = glowCanvas.getContext("2d");

  // ---------------------------------------------------------------------------
  // 4. Pre-rendered Background Sprites (Blurred Crimson Petals & Warm Dust Motes)
  // ---------------------------------------------------------------------------
  const petalSprites = [];
  function buildBlurredPetalSprites() {
    const configs = [
      { size: 50, r1: "#a61634", r2: "#4d0615", blur: 1.5 },
      { size: 46, r1: "#8a1028", r2: "#3b040f", blur: 2.8 },
      { size: 42, r1: "#720c20", r2: "#2c030b", blur: 4.0 },
      { size: 54, r1: "#b81a3c", r2: "#550718", blur: 1.0 },
    ];
    for (const cfg of configs) {
      const c = document.createElement("canvas");
      c.width = cfg.size;
      c.height = cfg.size;
      const g = c.getContext("2d");
      const mid = cfg.size / 2;
      g.save();
      g.translate(mid, mid);
      g.filter = `blur(${cfg.blur}px)`;
      const grad = g.createRadialGradient(-2, -4, 1, 0, 0, mid * 0.68);
      grad.addColorStop(0, cfg.r1);
      grad.addColorStop(1, cfg.r2);
      g.fillStyle = grad;
      g.beginPath();
      const s = cfg.size * 0.27;
      g.moveTo(0, -s * 1.15);
      g.bezierCurveTo(s * 1.28, -s * 0.88, s * 1.15, s * 0.78, 0, s * 1.18);
      g.bezierCurveTo(-s * 1.12, s * 0.78, -s * 1.28, -s * 0.88, 0, -s * 1.15);
      g.closePath();
      g.fill();
      g.restore();
      petalSprites.push(c);
    }
  }
  buildBlurredPetalSprites();

  const bgRand = mulberry32(42019);
  const dustMotes = Array.from({ length: 62 }, () => ({
    x: bgRand() * W,
    y: bgRand() * TOP_H,
    r: 1.3 + bgRand() * 2.4,
    vx: (bgRand() - 0.5) * 6,
    vy: -2 - bgRand() * 7,
    phase: bgRand() * Math.PI * 2,
    speed: 0.9 + bgRand() * 1.6,
    hue: bgRand(),
    alpha: 0.24 + bgRand() * 0.62,
  }));

  const bgPetals = Array.from({ length: 24 }, (_, i) => ({
    x: bgRand() * W,
    y: bgRand() * TOP_H,
    vx: (bgRand() - 0.5) * 14,
    vy: 14 + bgRand() * 24,
    swayAmp: 14 + bgRand() * 30,
    swayFreq: 0.45 + bgRand() * 0.85,
    swayPhase: bgRand() * Math.PI * 2,
    rot: bgRand() * Math.PI * 2,
    rotSpeed: (bgRand() - 0.5) * 0.9,
    scale: 0.45 + bgRand() * 0.78,
    alpha: 0.34 + bgRand() * 0.58,
    spriteIdx: i % petalSprites.length,
  }));

  const capRand = mulberry32(1337);
  const captionChars = INTRO_CAPTION.split("").map((ch, idx) => ({
    ch,
    idx,
    threshold: 0.08 + capRand() * 0.78,
  }));

  // ---------------------------------------------------------------------------
  // 5. ASCII Envelope & 3D Glossy Crimson Heart Seal Pre-rendering
  // ---------------------------------------------------------------------------
  const ENV_W = 594;
  const ENV_H = 374;
  const ENV_CX = W * 0.5;
  const ENV_BASE_CY = 628;
  const FLAP_TIP_Y = ENV_H * 0.55;

  const ASCII_GLYPHS = "@#%&WM8BHkdqpbmwoa0QLCJUYXzcvunxrjft/|~:;.,";

  const envPocketCanvas = document.createElement("canvas");
  envPocketCanvas.width = ENV_W;
  envPocketCanvas.height = ENV_H;

  const envBackCanvas = document.createElement("canvas");
  envBackCanvas.width = ENV_W;
  envBackCanvas.height = ENV_H;

  const envFlapFrontCanvas = document.createElement("canvas");
  envFlapFrontCanvas.width = ENV_W;
  envFlapFrontCanvas.height = Math.ceil(FLAP_TIP_Y) + 4;

  const envFlapBackCanvas = document.createElement("canvas");
  envFlapBackCanvas.width = ENV_W;
  envFlapBackCanvas.height = Math.ceil(FLAP_TIP_Y) + 4;

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function buildAsciiEnvelope() {
    const rand = mulberry32(7731);
    const cellW = 7.4;
    const cellH = 9.2;
    const cols = Math.floor(ENV_W / cellW);
    const rows = Math.floor(ENV_H / cellH);

    const pCtx = envPocketCanvas.getContext("2d");
    const bCtx = envBackCanvas.getContext("2d");
    const ffCtx = envFlapFrontCanvas.getContext("2d");
    const fbCtx = envFlapBackCanvas.getContext("2d");

    pCtx.fillStyle = "#171412";
    pCtx.fillRect(0, 0, ENV_W, ENV_H);

    bCtx.fillStyle = "#12100f";
    bCtx.fillRect(0, 0, ENV_W, ENV_H);

    const setupFont = (g) => {
      g.font = '700 9.6px "Courier Prime", "JetBrains Mono", monospace';
      g.textAlign = "center";
      g.textBaseline = "middle";
    };
    setupFont(pCtx);
    setupFont(bCtx);
    setupFont(ffCtx);
    setupFont(fbCtx);

    const drawFlapTriangle = (g, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(ENV_W, 0);
      g.lineTo(ENV_W * 0.5, FLAP_TIP_Y);
      g.closePath();
      g.fill();
    };
    drawFlapTriangle(ffCtx, "#191614");
    drawFlapTriangle(fbCtx, "#131110");

    const midX = ENV_W * 0.5;
    const bApexY = ENV_H * 0.48;

    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * cellW;
        const grain =
          (rand() - 0.5) * 0.22 +
          Math.sin(c * 1.9 + r * 0.35) * 0.05 +
          Math.cos(r * 1.7) * 0.04;

        const backLum = clamp(0.16 + grain * 0.35 + (y / ENV_H) * 0.08, 0.08, 0.3);
        const bgChar =
          ASCII_GLYPHS[Math.floor((1 - backLum) * (ASCII_GLYPHS.length - 1))];
        const bVal = Math.round(backLum * 200);
        bCtx.fillStyle = `rgb(${bVal + 6}, ${bVal + 1}, ${bVal - 3})`;
        bCtx.fillText(bgChar, x, y);

        const dBotLeft = distToSegment(x, y, 0, ENV_H, midX, bApexY);
        const dBotRight = distToSegment(x, y, ENV_W, ENV_H, midX, bApexY);
        const dTopLeft = distToSegment(x, y, 0, 0, midX, FLAP_TIP_Y);
        const dTopRight = distToSegment(x, y, ENV_W, 0, midX, FLAP_TIP_Y);

        let lum = 0.62 + grain;
        const inBottom = y > bApexY + Math.abs(x - midX) * ((ENV_H - bApexY) / midX);
        lum += inBottom ? -0.03 : 0.03;

        const botCrease = Math.min(dBotLeft, dBotRight);
        if (botCrease < 16) lum -= (1 - botCrease / 16) * 0.24;

        const topCrease = Math.min(dTopLeft, dTopRight);
        if (topCrease < 20) lum -= (1 - topCrease / 20) * 0.22;

        const edgeDist = Math.min(x, ENV_W - x, y, ENV_H - y);
        if (edgeDist < 6) lum += 0.1;

        const nx = (x - midX) / midX;
        const ny = (y - ENV_H * 0.5) / (ENV_H * 0.5);
        lum -= (nx * nx + ny * ny) * 0.06;
        lum = clamp(lum, 0.14, 0.94);

        const ch =
          ASCII_GLYPHS[
            clamp(Math.floor(rand() * 24 + (1 - lum) * 14), 0, ASCII_GLYPHS.length - 1)
          ];
        pCtx.fillStyle = `rgb(${Math.round(lum * 224)}, ${Math.round(
          lum * 214
        )}, ${Math.round(lum * 204)})`;
        pCtx.fillText(ch, x, y);

        const flapEdgeY = FLAP_TIP_Y * (1 - Math.abs(x - midX) / midX);
        if (y <= flapEdgeY) {
          let fLum = 0.67 + grain;
          const dEdge = flapEdgeY - y;
          if (dEdge < 14) fLum -= (1 - dEdge / 14) * 0.24;
          if (y < 7) fLum += 0.1;
          const dHeart = Math.hypot((x - midX) / 86, (y - FLAP_TIP_Y * 0.92) / 72);
          if (dHeart < 1.15) fLum -= (1 - dHeart / 1.15) * 0.25;
          fLum = clamp(fLum, 0.15, 0.94);

          const fCh =
            ASCII_GLYPHS[
              clamp(Math.floor(rand() * 22 + (1 - fLum) * 14), 0, ASCII_GLYPHS.length - 1)
            ];
          ffCtx.fillStyle = `rgb(${Math.round(fLum * 226)}, ${Math.round(
            fLum * 217
          )}, ${Math.round(fLum * 207)})`;
          ffCtx.fillText(fCh, x, y);

          const fbLum = clamp(fLum * 0.66, 0.12, 0.65);
          fbCtx.fillStyle = `rgb(${Math.round(fbLum * 218)}, ${Math.round(
            fbLum * 208
          )}, ${Math.round(fbLum * 198)})`;
          fbCtx.fillText(fCh, x, y);
        }
      }
    }
  }
  buildAsciiEnvelope();

  // Pre-render 3D glossy crimson wax heart seal
  const HEART_SIZE = 166;
  const heartCanvas = document.createElement("canvas");
  heartCanvas.width = HEART_SIZE;
  heartCanvas.height = HEART_SIZE;

  function buildCrimsonHeartSeal() {
    const hCtx = heartCanvas.getContext("2d");
    const img = hCtx.createImageData(HEART_SIZE, HEART_SIZE);
    const data = img.data;
    const rand = mulberry32(9911);

    const cx = HEART_SIZE * 0.5;
    const cy = HEART_SIZE * 0.48;
    const scale = HEART_SIZE * 0.36;

    const field = new Float32Array(HEART_SIZE * HEART_SIZE);
    for (let py = 0; py < HEART_SIZE; py++) {
      const my = -(py - cy) / scale;
      for (let px = 0; px < HEART_SIZE; px++) {
        const mx = (px - cx) / scale;
        const x = mx * 1.02;
        const y = my * 1.08 + 0.14;
        const a = x * x + y * y - 1;
        field[py * HEART_SIZE + px] = a * a * a - x * x * y * y * y;
      }
    }

    const lx = -0.44;
    const ly = -0.52;
    const lz = 0.73;

    for (let py = 1; py < HEART_SIZE - 1; py++) {
      for (let px = 1; px < HEART_SIZE - 1; px++) {
        const idx = py * HEART_SIZE + px;
        const f = field[idx];
        const o = idx * 4;

        const sf = field[Math.max(0, py - 5) * HEART_SIZE + px];
        if (f > 0.04) {
          if (sf < 0.22) {
            const sh = clamp((0.22 - sf) / 0.35, 0, 1);
            data[o] = 10;
            data[o + 1] = 2;
            data[o + 2] = 4;
            data[o + 3] = Math.round(sh * sh * 175);
          }
          continue;
        }

        const alpha = clamp((0.04 - f) / 0.075, 0, 1);
        const depth = clamp(-f * 1.55, 0, 1.35);
        const h = Math.pow(clamp(depth / 1.15, 0, 1), 0.46);

        const fL = clamp(-field[idx - 1] * 1.55, 0, 1.35);
        const fR = clamp(-field[idx + 1] * 1.55, 0, 1.35);
        const fU = clamp(-field[idx - HEART_SIZE] * 1.55, 0, 1.35);
        const fD = clamp(-field[idx + HEART_SIZE] * 1.55, 0, 1.35);

        const dhdx =
          (Math.pow(clamp(fR / 1.15, 0, 1), 0.46) -
            Math.pow(clamp(fL / 1.15, 0, 1), 0.46)) *
          4.5;
        const dhdy =
          (Math.pow(clamp(fD / 1.15, 0, 1), 0.46) -
            Math.pow(clamp(fU / 1.15, 0, 1), 0.46)) *
          4.5;

        const mx = (px - cx) / scale;
        const my = (py - cy) / scale;
        const lobeX = mx > 0 ? mx - 0.52 : mx + 0.52;
        const nx0 = -dhdx + lobeX * 0.42;
        const ny0 = -dhdy + (my + 0.1) * 0.36;
        const nLen = Math.hypot(nx0, ny0, 1.0);
        const nx = nx0 / nLen;
        const ny = ny0 / nLen;
        const nz = 1.0 / nLen;

        const ndl = clamp(nx * lx + ny * ly + nz * lz, 0, 1);
        const hLen = Math.hypot(lx, ly, lz + 1);
        const ndh = clamp((nx * lx + ny * ly + nz * (lz + 1)) / hLen, 0, 1);
        const spec = Math.pow(ndh, 16) * 0.52 + Math.pow(ndh, 5) * 0.16;

        const leftLobeGlow = Math.exp(
          -((mx + 0.54) * (mx + 0.54) * 5.2 + (my + 0.38) * (my + 0.38) * 6.5)
        );
        const rightLobeGlow =
          0.62 *
          Math.exp(
            -((mx - 0.52) * (mx - 0.52) * 5.6 + (my + 0.36) * (my + 0.36) * 6.8)
          );

        const stipple =
          ((px % 3 === 0 && py % 3 === 0 ? 0.08 : 0) + (rand() - 0.5) * 0.09) *
          (0.4 + 0.6 * h);

        const bevel = clamp(h * 1.15, 0.16, 1.0);
        const shade =
          (0.18 + 0.68 * ndl) * bevel +
          spec +
          leftLobeGlow * 0.36 +
          rightLobeGlow * 0.24 +
          stipple;

        data[o] = clamp(Math.round(34 + shade * 165), 18, 232);
        data[o + 1] = clamp(Math.round(4 + Math.pow(shade, 1.65) * 78), 2, 118);
        data[o + 2] = clamp(Math.round(9 + Math.pow(shade, 1.55) * 90), 5, 132);
        data[o + 3] = Math.round(alpha * 255);
      }
    }
    hCtx.putImageData(img, 0, 0);
  }
  buildCrimsonHeartSeal();

  // ---------------------------------------------------------------------------
  // 6. Cream Parchment Letter Card (Zero-Clip Framing!) + Typewriter Engine
  // ---------------------------------------------------------------------------
  // At reading zoom = 1.24 around (540, 560), visible logical Y is [108.4 .. 1011.6].
  // Envelope top rests at y = 800, Card rests from y = 148 to y = 818 (height = 670),
  // leaving ~50px pure black margin at top and ~262px ASCII envelope pocket at bottom!
  const CARD_W = 566;
  const CARD_H = 670;
  const CARD_PAD_X = 36;
  const CARD_PAD_Y = 38;
  const CARD_BORDER_INSET = 13;

  const cardBgCanvas = document.createElement("canvas");
  cardBgCanvas.width = CARD_W + 8;
  cardBgCanvas.height = CARD_H + 8;

  function buildParchmentCardTexture() {
    const cCtx = cardBgCanvas.getContext("2d");
    const rand = mulberry32(55123);
    const ox = 4;
    const oy = 4;

    // Subtle stippled ASCII edge halo matching zoom_letter.png
    cCtx.fillStyle = "rgba(182, 174, 162, 0.56)";
    for (let x = 2; x < CARD_W + 6; x += 4) {
      if (rand() > 0.25) cCtx.fillRect(x, 1 + (rand() > 0.5 ? 1 : 0), 2, 2);
      if (rand() > 0.25) cCtx.fillRect(x, CARD_H + 5, 2, 2);
    }
    for (let y = 2; y < CARD_H + 6; y += 4) {
      if (rand() > 0.25) cCtx.fillRect(1 + (rand() > 0.5 ? 1 : 0), y, 2, 2);
      if (rand() > 0.25) cCtx.fillRect(CARD_W + 5, y, 2, 2);
    }

    const grad = cCtx.createLinearGradient(ox, oy, ox, oy + CARD_H);
    grad.addColorStop(0, "#ebe3d5");
    grad.addColorStop(0.55, "#e6ddd0");
    grad.addColorStop(1, "#ddd3c3");
    cCtx.fillStyle = grad;
    cCtx.fillRect(ox, oy, CARD_W, CARD_H);

    // Subtle woven paper grain
    const img = cCtx.getImageData(ox, oy, CARD_W, CARD_H);
    const d = img.data;
    for (let y = 0; y < CARD_H; y++) {
      const hWeave = Math.sin(y * 1.55) * 3.0;
      for (let x = 0; x < CARD_W; x++) {
        const vWeave = Math.sin(x * 1.55) * 2.6;
        const n = (rand() - 0.5) * 10.5 + hWeave + vWeave;
        const idx = (y * CARD_W + x) * 4;
        d[idx] = clamp(d[idx] + n, 0, 255);
        d[idx + 1] = clamp(d[idx + 1] + n * 0.96, 0, 255);
        d[idx + 2] = clamp(d[idx + 2] + n * 0.9, 0, 255);
      }
    }
    cCtx.putImageData(img, ox, oy);

    // Clean inset thin muted-taupe frame line
    cCtx.strokeStyle = "rgba(170, 158, 142, 0.8)";
    cCtx.lineWidth = 1.4;
    cCtx.strokeRect(
      ox + CARD_BORDER_INSET + 0.5,
      oy + CARD_BORDER_INSET + 0.5,
      CARD_W - CARD_BORDER_INSET * 2 - 1,
      CARD_H - CARD_BORDER_INSET * 2 - 1
    );
  }
  buildParchmentCardTexture();

  let wrappedLetterLines = [];
  let letterCharSchedule = [];
  let letterFontPx = 20.5;

  function layoutLetterText() {
    const maxTextW = CARD_W - CARD_PAD_X * 2;
    const maxTextH = CARD_H - CARD_PAD_Y * 2 - 14; // keep extra bottom clearance above envelope rim

    const measureCtx = document.createElement("canvas").getContext("2d");
    let chosenFont = 19.5;
    let chosenLines = [];

    for (let fs = 23.0; fs >= 15.0; fs -= 0.4) {
      measureCtx.font = `400 ${fs}px "Courier Prime", "Courier New", monospace`;
      const lh = fs * 1.42;
      const pGap = fs * 0.72;
      const lines = [];
      let y = 0;

      for (let pi = 0; pi < LETTER_PARAGRAPHS.length; pi++) {
        const para = LETTER_PARAGRAPHS[pi];
        if (pi > 0) y += pGap;
        const words = para.text.split(" ");
        let cur = "";
        for (const word of words) {
          const test = cur ? `${cur} ${word}` : word;
          if (measureCtx.measureText(test).width <= maxTextW) {
            cur = test;
          } else {
            if (cur) {
              lines.push({ text: cur, y, accent: para.accent, paraIdx: pi });
              y += lh;
            }
            cur = word;
          }
        }
        if (cur) {
          lines.push({ text: cur, y, accent: para.accent, paraIdx: pi });
          y += lh;
        }
      }

      if (y <= maxTextH) {
        chosenFont = fs;
        chosenLines = lines;
        break;
      }
    }

    letterFontPx = chosenFont;
    const totalHeight =
      chosenLines.length > 0
        ? chosenLines[chosenLines.length - 1].y + letterFontPx
        : 0;
    const topOffset = Math.max(CARD_PAD_Y, (CARD_H - 18 - totalHeight) * 0.46);

    wrappedLetterLines = chosenLines.map((ln) => ({
      ...ln,
      y: topOffset + ln.y,
    }));

    const weights = [];
    let totalWeight = 0;
    let prevPara = 0;

    for (let li = 0; li < wrappedLetterLines.length; li++) {
      const ln = wrappedLetterLines[li];
      if (ln.paraIdx !== prevPara) {
        totalWeight += 9.5;
        prevPara = ln.paraIdx;
      }
      for (let ci = 0; ci < ln.text.length; ci++) {
        const ch = ln.text[ci];
        let w = 1.0;
        if (ch === "." || ch === "!" || ch === "?") w = 4.2;
        else if (ch === ",") w = 2.4;
        else if (ch === " ") w = 0.65;
        totalWeight += w;
        weights.push({ li, ci: ci + 1, tWeight: totalWeight });
      }
    }

    const span = T.TYPE_END - T.TYPE_START;
    letterCharSchedule = weights.map((item) => ({
      li: item.li,
      ci: item.ci,
      time: T.TYPE_START + (item.tWeight / Math.max(1, totalWeight)) * span,
    }));
  }
  layoutLetterText();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      layoutLetterText();
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Sculpted 3D Mathematical Particle Rose + Stem + Dense Serrated Compound Leaves
  // ---------------------------------------------------------------------------
  const ROSE_BASE_X = 540;
  const ROSE_HEAD_Y = 432;
  const STEM_TOP_Y = 468;
  const STEM_BOT_Y = 1044;

  // 34 golden-angle parametric petals with solid dark-velvet silhouette occlusion + dense (u,v) dot mesh!
  const PETAL_COUNT = 34;
  const GOLDEN_ANGLE = 2.399963229728653;
  const rosePetalTemplates = [];

  function buildRoseGeometry() {
    const rand = mulberry32(314159);
    for (let p = 0; p < PETAL_COUNT; p++) {
      const layer = p / (PETAL_COUNT - 1); // 0 = innermost heart, 1 = sweeping outer petal
      const phi = p * GOLDEN_ANGLE + (rand() - 0.5) * 0.12;
      const nu = Math.round(lerp(16, 33, layer));
      const nv = Math.round(lerp(14, 26, layer));
      const delay = lerp(0.0, 0.16, Math.pow(layer, 0.85));
      const rufflePhase = rand() * Math.PI * 2;
      const ruffleAmp = lerp(0.015, 0.075, layer);
      const lengthScale = lerp(0.94, 1.08, rand());
      const rimWaveFreq = 2 + Math.floor(rand() * 2);

      // Pre-compute normalized (u, v) mesh coordinates + boundary indices for solid dark occlusion polygon
      const grid = [];
      for (let iv = 0; iv < nv; iv++) {
        const v = iv / (nv - 1);
        // Classic pointed-shoulder rose petal width profile
        const widthProfile = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.64)), 0.72);
        const row = [];
        for (let iu = 0; iu < nu; iu++) {
          const u = (iu / (nu - 1)) * 2 - 1;
          row.push({
            u,
            v,
            widthProfile,
            jitter: (rand() - 0.5) * 0.03,
          });
        }
        grid.push(row);
      }

      rosePetalTemplates.push({
        p,
        layer,
        phi,
        nu,
        nv,
        delay,
        rufflePhase,
        ruffleAmp,
        lengthScale,
        rimWaveFreq,
        grid,
      });
    }
  }
  buildRoseGeometry();

  // Calyx sepals (5 green pointed sepals directly beneath outer petals)
  const sepalTemplates = [];
  function buildSepals() {
    const rand = mulberry32(271828);
    for (let s = 0; s < 5; s++) {
      const phi = (s / 5) * Math.PI * 2 + 0.55;
      const pts = [];
      for (let iv = 0; iv < 12; iv++) {
        const v = iv / 11;
        const w = (1 - v) * (0.26 + 0.18 * Math.sin(v * Math.PI));
        const cols = Math.max(2, Math.round((1 - v) * 7));
        for (let iu = 0; iu < cols; iu++) {
          const u = cols === 1 ? 0 : (iu / (cols - 1)) * 2 - 1;
          pts.push({ u, v, w, jitter: (rand() - 0.5) * 0.06 });
        }
      }
      sepalTemplates.push({ phi, pts });
    }
  }
  buildSepals();

  // Curved 3D stippled stem + thorns
  function stemCurveX(s) {
    return -13 * Math.sin(s * Math.PI * 0.95) + 6 * Math.sin(s * Math.PI * 1.85);
  }
  function stemCurveZ(s) {
    return 7 * Math.sin(s * Math.PI);
  }

  const stemPoints = [];
  function buildStemAndThorns() {
    const rand = mulberry32(88421);
    const rings = 128;
    for (let i = 0; i < rings; i++) {
      const s = i / (rings - 1); // 0 = top, 1 = bottom
      const y = lerp(STEM_TOP_Y, STEM_BOT_Y, s);
      const cx = stemCurveX(s);
      const cz = stemCurveZ(s);
      const rad = lerp(9.5, 13.8, Math.pow(s, 0.72));
      const dotsInRing = 15;
      for (let k = 0; k < dotsInRing; k++) {
        const ang =
          (k / dotsInRing) * Math.PI * 2 +
          (i % 2) * 0.22 +
          (rand() - 0.5) * 0.14;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        // Cylindrical lighting: bright emerald-sage on lit face, deep dark green on edges
        const frontLight = clamp(0.5 + 0.5 * Math.cos(ang + 0.65), 0, 1);
        const shade = clamp(0.18 + 0.74 * Math.pow(frontLight, 1.2) + (rand() - 0.5) * 0.14, 0.1, 1.0);
        stemPoints.push({
          s,
          x,
          y,
          z,
          shade,
          size: 1.7 + rand() * 0.85,
        });
      }
    }

    const thornSpecs = [
      { s: 0.16, dir: -1 },
      { s: 0.31, dir: 1 },
      { s: 0.54, dir: -1 },
      { s: 0.73, dir: 1 },
      { s: 0.87, dir: -1 },
    ];
    for (const th of thornSpecs) {
      const baseY = lerp(STEM_TOP_Y, STEM_BOT_Y, th.s);
      const baseX = stemCurveX(th.s);
      const baseZ = stemCurveZ(th.s);
      for (let t = 0; t < 18; t++) {
        const u = t / 17;
        const spread = (1 - u) * 5.0;
        stemPoints.push({
          s: th.s,
          x: baseX + th.dir * (10 + u * 15),
          y: baseY + u * 5.5 + (rand() - 0.5) * spread,
          z: baseZ + (rand() - 0.5) * spread,
          shade: 0.28 + u * 0.3,
          size: 1.6,
        });
      }
    }
  }
  buildStemAndThorns();

  // Dense lush serrated compound rose leaves (each leaflet rendered with dark emerald silhouette + bright dense stippling!)
  const leafletTemplates = [];
  const petiolePoints = [];

  function buildCompoundLeaves() {
    const rand = mulberry32(602214);

    function addPetiole(attachS, angle, len, zTilt, delay) {
      const rootY = lerp(STEM_TOP_Y, STEM_BOT_Y, attachS);
      const rootX = stemCurveX(attachS);
      const rootZ = stemCurveZ(attachS);
      for (let i = 0; i < 48; i++) {
        const u = i / 47;
        const x = rootX + Math.cos(angle) * len * u;
        const y = rootY + Math.sin(angle) * len * u + u * u * 8;
        const z = rootZ + zTilt * len * u * 0.2;
        petiolePoints.push({
          rootX,
          rootY,
          rootZ,
          x,
          y,
          z,
          shade: 0.36 + (rand() - 0.5) * 0.16,
          size: 1.9,
          delay: delay + u * 0.1,
        });
      }
    }

    function addLeaflet(spec) {
      const {
        attachS,
        petioleAngle,
        offsetDist,
        angle,
        length,
        width,
        droop,
        zTilt,
        side,
        leafGroupDelay,
      } = spec;

      const rootY = lerp(STEM_TOP_Y, STEM_BOT_Y, attachS);
      const rootX = stemCurveX(attachS);
      const rootZ = stemCurveZ(attachS);

      const px = rootX + Math.cos(petioleAngle) * offsetDist;
      const py = rootY + Math.sin(petioleAngle) * offsetDist + 3;
      const pz = rootZ + zTilt * 14;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const perpX = -sinA;
      const perpY = cosA;

      const nv = 24;
      const nu = 17;
      const grid = [];

      for (let iv = 0; iv < nv; iv++) {
        const v = iv / (nv - 1);
        const baseWidth = Math.sin(Math.PI * Math.pow(v, 0.72));
        const serration = 1 + 0.06 * Math.sin(v * Math.PI * 15);
        const halfW = width * baseWidth * serration;
        const row = [];

        for (let iu = 0; iu < nu; iu++) {
          const u = (iu / (nu - 1)) * 2 - 1;
          const along = v * length;
          const across = u * halfW;
          const midFold = Math.abs(u) * 7.5 * Math.sin(v * Math.PI);
          const tipDroop = v * v * droop;

          const x = px + cosA * along + perpX * across;
          const y = py + sinA * along + perpY * across + tipDroop;
          const z = pz + zTilt * along * 0.22 + midFold - u * 5 * side;

          // Rich emerald shading with upper-left lit glow & crisp vein lines matching zoom_rose.png
          const isMidrib = Math.abs(u) < 0.09;
          const lateralVein =
            Math.abs(Math.sin((v * 8.0 - Math.abs(u) * 2.2) * Math.PI)) < 0.2;
          const topLit = clamp(0.55 - u * 0.28 * side + Math.sin(v * Math.PI) * 0.25, 0, 1);
          let shade = 0.24 + 0.56 * topLit + (rand() - 0.5) * 0.14;
          if (isMidrib) shade += 0.22;
          else if (lateralVein) shade += 0.1;
          if (Math.abs(u) > 0.86) shade -= 0.1;

          row.push({
            x,
            y,
            z,
            u,
            v,
            shade: clamp(shade, 0.14, 1.0),
            size: 1.65 + rand() * 0.75,
          });
        }
        grid.push(row);
      }

      leafletTemplates.push({
        rootX,
        rootY,
        rootZ,
        centerX: px + cosA * length * 0.5,
        centerY: py + sinA * length * 0.5,
        centerZ: pz + zTilt * length * 0.1,
        delay: leafGroupDelay,
        nv,
        nu,
        grid,
      });
    }

    // LEFT compound leaf (3 compact lush serrated leaflets, mid-stem — matching zoom_rose.png!)
    const leftS = 0.43;
    const leftPetAngle = Math.PI - 0.26;
    addPetiole(leftS, leftPetAngle, 92, 0.35, 0.0);
    // Terminal left leaflet
    addLeaflet({
      attachS: leftS,
      petioleAngle: leftPetAngle,
      offsetDist: 86,
      angle: Math.PI - 0.14,
      length: 122,
      width: 50,
      droop: 18,
      zTilt: 0.4,
      side: -1,
      leafGroupDelay: 0.12,
    });
    // Upper-left lateral leaflet
    addLeaflet({
      attachS: leftS,
      petioleAngle: leftPetAngle,
      offsetDist: 44,
      angle: -Math.PI * 0.65,
      length: 100,
      width: 42,
      droop: 8,
      zTilt: 0.2,
      side: -1,
      leafGroupDelay: 0.07,
    });
    // Lower-left lateral leaflet
    addLeaflet({
      attachS: leftS,
      petioleAngle: leftPetAngle,
      offsetDist: 42,
      angle: Math.PI * 0.62,
      length: 88,
      width: 38,
      droop: 14,
      zTilt: -0.25,
      side: -1,
      leafGroupDelay: 0.1,
    });

    // RIGHT compound leaf (3 compact lush serrated leaflets, lower-stem — matching zoom_rose.png!)
    const rightS = 0.61;
    const rightPetAngle = 0.25;
    addPetiole(rightS, rightPetAngle, 82, -0.25, 0.06);
    // Terminal right leaflet
    addLeaflet({
      attachS: rightS,
      petioleAngle: rightPetAngle,
      offsetDist: 78,
      angle: 0.28,
      length: 112,
      width: 47,
      droop: 20,
      zTilt: -0.35,
      side: 1,
      leafGroupDelay: 0.16,
    });
    // Upper-right lateral leaflet
    addLeaflet({
      attachS: rightS,
      petioleAngle: rightPetAngle,
      offsetDist: 38,
      angle: -0.82,
      length: 92,
      width: 38,
      droop: 8,
      zTilt: -0.18,
      side: 1,
      leafGroupDelay: 0.11,
    });
    // Lower-right lateral leaflet
    addLeaflet({
      attachS: rightS,
      petioleAngle: rightPetAngle,
      offsetDist: 38,
      angle: 1.28,
      length: 84,
      width: 36,
      droop: 12,
      zTilt: 0.22,
      side: 1,
      leafGroupDelay: 0.14,
    });
  }
  buildCompoundLeaves();

  // Detaching 3D stippled crimson petals right beneath the rose (matching zoom_rose.png!)
  const detachingPetals = Array.from({ length: 5 }, (_, idx) => {
    const r = mulberry32(4400 + idx * 197);
    const pts = [];
    for (let iv = 0; iv < 8; iv++) {
      const v = iv / 7;
      const w = Math.sin(v * Math.PI);
      for (let iu = 0; iu < 8; iu++) {
        const u = (iu / 7) * 2 - 1;
        pts.push({
          x: u * 24 * w,
          y: (v - 0.5) * 34,
          z: (u * u * 7 + (v - 0.5) * (v - 0.5) * 9) * (r() > 0.5 ? 1 : -1),
          rim: Math.max(Math.abs(u), v),
        });
      }
    }
    return {
      offset: idx * 2.1,
      period: 8.5 + r() * 3.5,
      startX: (idx % 2 === 0 ? -1 : 1) * (105 + r() * 115),
      startY: 505 + r() * 68,
      driftX: (idx % 2 === 0 ? -1 : 1) * (45 + r() * 75),
      fallDist: 280 + r() * 190,
      rotSpeedX: (r() - 0.5) * 1.4,
      rotSpeedY: (r() - 0.5) * 1.8,
      phase: r() * Math.PI * 2,
      scale: 0.78 + r() * 0.45,
      pts,
    };
  });

  // ---------------------------------------------------------------------------
  // 8. Luminous Particle Dissolve System (Envelope & Letter -> Columns -> Crimson Funnel -> Bud)
  // ---------------------------------------------------------------------------
  const DISSOLVE_COUNT = 6400;
  const dissolveParticles = [];

  function buildDissolveParticles() {
    const rand = mulberry32(202612);
    for (let i = 0; i < DISSOLVE_COUNT; i++) {
      const isCard = i < DISSOLVE_COUNT * 0.72;
      let sx, sy;
      if (isCard) {
        sx = 540 + (rand() - 0.5) * 700;
        sy = lerp(52, 854, rand());
      } else {
        sx = 540 + (rand() - 0.5) * 740;
        sy = lerp(844, 1094, rand());
      }

      // Three luminous vertical column bands matching zoom_dissolve.png (6.6s)
      const colRoll = rand();
      let colTargetX;
      if (colRoll < 0.42) {
        colTargetX = 540 - 102 + (rand() - 0.5) * 130;
      } else if (colRoll < 0.74) {
        colTargetX = 540 + 18 + (rand() - 0.5) * 118;
      } else {
        colTargetX = 540 + 162 + (rand() - 0.5) * 105;
      }

      const colTargetY = lerp(220, 920, Math.pow(rand(), 0.94));
      const beamTargetY = lerp(345, 920, rand());

      // Tapered teardrop rosebud condensation coordinates (NOT boxy!)
      const budV = rand(); // 0 = bottom of bud, 1 = pointed tip
      const budWidthProfile = Math.sin(Math.PI * Math.pow(budV, 0.72));
      const budAng = rand() * Math.PI * 2;
      const budR = Math.pow(rand(), 0.55) * 38 * budWidthProfile;
      const budX = ROSE_BASE_X + Math.cos(budAng) * budR;
      const budY = lerp(ROSE_HEAD_Y + 34, ROSE_HEAD_Y - 56, budV);

      const isOuterSpark = rand() < 0.19;

      dissolveParticles.push({
        sx,
        sy,
        waveOffset: (rand() - 0.5) * 125,
        colTargetX,
        colTargetY,
        beamTargetY,
        beamOffsetX: (rand() - 0.5) * 28,
        budX,
        budY,
        driftPhase: rand() * Math.PI * 2,
        driftFreq: 1.6 + rand() * 3.4,
        sparkX: (rand() - 0.5) * 520,
        sparkY: (rand() - 0.5) * 420,
        isOuterSpark,
        size: 1.6 + rand() * 2.5,
        pinkBias: rand(),
        brightCore: rand() < 0.42,
      });
    }
  }
  buildDissolveParticles();

  // ---------------------------------------------------------------------------
  // 9. Bottom Scrolling Syntax-Highlighted Python Code (Lines 2097 - 2237)
  // ---------------------------------------------------------------------------
  const CODE_START_LINE = 2097;
  const CODE_LINES_RAW = [
    "# Procedural envelope, typewriter letter & 3D parametric rose",
    "def build_ascii_envelope(width: int, height: int) -> np.ndarray:",
    "    grid = np.zeros((height, width, 3), dtype=np.float32)",
    "    mid_x, flap_y = width * 0.5, height * 0.55",
    "    for row in range(0, height, 9):",
    "        for col in range(0, width, 7):",
    "            grain = hash_noise(col, row) * 0.22",
    "            crease = min(dist_fold(col, row, 0, height, mid_x, height * 0.48),",
    "                         dist_fold(col, row, width, height, mid_x, height * 0.48))",
    "            shade = clamp(0.62 + grain - max(0.0, 1.0 - crease / 16.0) * 0.24, 0.14, 0.94)",
    "            glyph = ASCII_RAMP[int((1.0 - shade) * (len(ASCII_RAMP) - 1))]",
    "            stamp_glyph(grid, col, row, glyph, tone=(shade * 224, shade * 214, shade * 204))",
    "    return grid",
    "",
    "def shade_wax_heart(size: int = 166) -> np.ndarray:",
    '    """Implicit 3D heart surface with dual-lobe specular highlights."""',
    "    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)",
    "    mx = (xx - size * 0.5) / (size * 0.36)",
    "    my = -(yy - size * 0.48) / (size * 0.36) * 1.08 + 0.14",
    "    implicit = (mx * mx + my * my - 1.0) ** 3 - (mx * mx) * (my ** 3)",
    "    height_map = np.power(np.clip(-implicit * 1.35, 0.0, 1.0), 0.46)",
    "    nx, ny = np.gradient(height_map)",
    "    light = np.clip(-nx * 0.44 - ny * 0.52 + 0.73, 0.0, 1.0)",
    "    return compose_crimson(height_map, light, rim_dark=(34, 4, 9))",
    "",
    "LETTER_FOR_PUTRI = [",
    '    "Dear Putri,",',
    '    "Terima kasih sudah jadi teman cerita selama ini,",',
    '    "sudah mau mendengarkan segala keluh kesah dan cerita-cerita kecilku.",',
    '    "Semoga kita tetap berteman, meskipun KKN sudah berakhir, ya.",',
    '    "Dan ini janji terakhir yang aku buat untukmu.",',
    '    "Karena laki-laki itu harus bisa dipegang omongannya, wkwwkwk.",',
    '    "Oh iya, semangat untuk semua hal yang sudah dan akan kamu lalui, ya.",',
    '    "Jangan mudah putus asa. Kalau capek, istirahat dulu.",',
    '    "Ingat, umur kamu masih panjang, nggak cuma sampai umur 23 doang.",',
    '    "Masih banyak hal baik yang menunggu kamu di depan.",',
    '    "Take care, Putri!",',
    '    "TUNGGU NANTI ADA BUNGA",',
    "]",
    "",
    "def render_parchment_card(canvas, progress: float, elapsed: float):",
    "    card_y = lerp(ENV_CENTER_Y, CARD_TARGET_Y, ease_out_cubic(progress))",
    "    draw_linen_paper(canvas, x=CARD_X, y=card_y, w=566, h=670, tone=(232, 224, 210))",
    "    draw_inset_frame(canvas, inset=13, color=(170, 158, 142))",
    "    typed_chars = schedule_typewriter(LETTER_FOR_PUTRI, elapsed)",
    "    for line_idx, text, is_closing in typed_chars:",
    "        ink = (158, 50, 60) if is_closing else (54, 47, 41)",
    "        draw_monospace(canvas, text, line_idx, fill=ink)",
    "",
    "def update_dissolve_field(particles, t: float):",
    "    wave_y = lerp(1110.0, 20.0, smoothstep(20.5, 21.10, t))",
    "    col_u = smoothstep(20.7, 21.65, t)",
    "    funnel_u = smoothstep(21.65, 22.15, t)",
    "    beam_u = smoothstep(22.15, 22.60, t)",
    "    bud_u = smoothstep(22.60, 23.00, t)",
    "    for pt in particles:",
    "        if wave_y > pt.sy + pt.wave_offset:",
    "            continue",
    "        x = lerp(pt.sx, pt.col_x, col_u)",
    "        x = lerp(x, 540.0 + pt.beam_dx, max(funnel_u * 0.65, beam_u))",
    "        x = lerp(x, pt.bud_x, bud_u)",
    "        y = lerp(pt.sy, pt.col_y, col_u)",
    "        y = lerp(y, pt.bud_y, bud_u)",
    "        emit_glow_particle(x, y, crimson_shift=funnel_u)",
    "",
    "def parametric_rose_petal(layer: float, u: float, v: float, bloom: float):",
    '    """Golden-angle spiral rose surface with reflex outer petal curl."""',
    "    profile = math.sin(math.pi * (v ** 0.64)) ** 0.72",
    "    r_base = 6.0 + layer * 40.0 * (0.25 + 0.75 * bloom)",
    "    length = (64.0 + layer * 172.0) * (0.50 + 0.50 * bloom)",
    "    tilt = lerp(0.14 + layer * 0.10, 0.22 + layer * 1.32, bloom)",
    "    curl = (max(0.0, v - 0.45) / 0.55) ** 1.85 * (layer ** 1.3) * bloom",
    "    theta = tilt * v + curl * 0.78",
    "    rad = r_base + length * math.sin(theta) * (0.86 + 0.14 * profile)",
    "    height = length * math.cos(theta) - curl * 78.0 * v",
    "    return rad, height, profile",
    "",
    "def build_compound_leaves(stem_fn, attach_left=0.43, attach_right=0.61):",
    "    leaves = []",
    "    for side, s_pos in ((-1, attach_left), (1, attach_right)):",
    "        root = stem_fn(s_pos)",
    "        for leaflet_angle, length, width in LEAFLET_LAYOUT[side]:",
    "            mesh = sample_serrated_leaflet(root, leaflet_angle, length, width)",
    "            leaves.extend(mesh)",
    "    return leaves",
    "",
    "def project_3d_petals(petals, rot_y: float, pitch: float = 0.42):",
    "    cy, sy = math.cos(rot_y), math.sin(rot_y)",
    "    cp, sp = math.cos(pitch), math.sin(pitch)",
    "    ordered = sort_petals_back_to_front(petals, cy, sy, cp, sp)",
    "    for petal in ordered:",
    "        fill_velvet_silhouette(petal, fill=(24, 2, 8))",
    "        stamp_parametric_dots(petal, rim_highlight=(248, 64, 118))",
    "    return ordered",
    "",
    "def render_frame(frame_idx: int) -> np.ndarray:",
    "    t = frame_idx / FPS",
    "    top_img = render_scene_stage(t)",
    "    hold = smoothstep(25.6, 27.0, t)",
    "    bloom_gain = 1.0 + 0.30 * hold + 0.10 * math.sin((t - 26.6) * 1.85)",
    "    glow = gaussian_blur(top_img, radius=12) * (0.28 * bloom_gain)",
    "    composited_top = np.clip(top_img + glow, 0, 255).astype(np.uint8)",
    "    fade_edge = np.linspace(1.0, 0.0, 24, dtype=np.float32)[:, None, None]",
    "    composited_top[-24:] = (composited_top[-24:] * fade_edge).astype(np.uint8)",
    "",
    "    # Assemble full 1080x1920 frame (exact 42/30 split + subtle bottom fade)",
    "    frame = np.zeros((1920, 1080, 3), dtype=np.uint8)",
    "    frame[:1120] = composited_top",
    "    scroll_u = clamp(t / 26.6, 0.0, 1.0)",
    "    scroll_ease = 1.0 - (1.0 - scroll_u) ** 1.65",
    "    scroll_y = int(round(START_SCROLL + scroll_ease * (END_SCROLL - START_SCROLL)))",
    "    code_view = slice_code_panel(scroll_y)",
    "",
    "    # Final poetic notes fading & typing once the rose is in full bloom",
    "    if t >= 26.60:",
    "        c1_alpha = smoothstep(26.60, 27.30, t)",
    '        draw_comment(code_view, 2236, "# Some memories stay.", alpha=c1_alpha)',
    "    if t >= 27.10:",
    '        cue_text = "# take care, Putri."',
    "        n_chars = int(clamp((t - 27.10) / 1.10, 0.0, 1.0) * len(cue_text))",
    "        draw_typed_comment(code_view, 2237, cue_text[:n_chars], cursor=True)",
    "    frame[1120:] = code_view",
    "    return frame",
    "",
    "def main():",
    "    t_start = time.time()",
    '    out_file = Path(__file__).parent / "dear_putri.mp4"',
    "    workers = max(1, min(8, os.cpu_count() or 4))",
    "    with mp.Pool(processes=workers) as pool:",
    "        for idx, frame_bytes in enumerate(pool.imap(render_frame, range(TOTAL_FRAMES))):",
    "            write_stream(frame_bytes)",
    "            if (idx + 1) % 45 == 0 or idx + 1 == TOTAL_FRAMES:",
    "                elapsed = time.time() - t_start",
    '                print(f"Frame {idx + 1:04d}/{TOTAL_FRAMES} ({elapsed:5.1f}s)")',
    '    print(f"Finished: {out_file} ({time.time() - t_start:.1f}s)")',
    "",
    'if __name__ == "__main__":',
    "    main()",
  ];

  const PY_KEYWORDS = new Set([
    "def",
    "return",
    "for",
    "in",
    "if",
    "else",
    "elif",
    "with",
    "as",
    "or",
    "and",
    "not",
    "range",
    "min",
    "max",
    "int",
    "float",
    "len",
    "print",
    "continue",
    "True",
    "False",
    "None",
  ]);

  const SYNTAX_COLORS = {
    keyword: "#a84450",
    string: "#7c9166",
    number: "#b2905c",
    comment: "#5e5852",
    text: "#c2bab0",
  };

  function tokenizePythonLine(line) {
    const tokens = [];
    let i = 0;
    const n = line.length;
    while (i < n) {
      if (line[i] === "#") {
        tokens.push({ text: line.slice(i), color: SYNTAX_COLORS.comment });
        break;
      }
      if (
        line[i] === '"' ||
        line[i] === "'" ||
        (line[i] === "f" && (line[i + 1] === '"' || line[i + 1] === "'"))
      ) {
        const start = i;
        if (line[i] === "f") i++;
        const q = line[i];
        const triple = line.slice(i, i + 3) === q + q + q;
        i += triple ? 3 : 1;
        while (i < n) {
          if (line[i] === "\\") {
            i += 2;
            continue;
          }
          if (triple) {
            if (line.slice(i, i + 3) === q + q + q) {
              i += 3;
              break;
            }
            i++;
          } else {
            if (line[i] === q) {
              i++;
              break;
            }
            i++;
          }
        }
        tokens.push({ text: line.slice(start, i), color: SYNTAX_COLORS.string });
        continue;
      }
      if (/[0-9]/.test(line[i]) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
        const start = i;
        while (i < n && /[0-9._eE]/.test(line[i])) i++;
        tokens.push({ text: line.slice(start, i), color: SYNTAX_COLORS.number });
        continue;
      }
      if (/[A-Za-z_]/.test(line[i])) {
        const start = i;
        while (i < n && /[A-Za-z0-9_]/.test(line[i])) i++;
        const word = line.slice(start, i);
        tokens.push({
          text: word,
          color: PY_KEYWORDS.has(word) ? SYNTAX_COLORS.keyword : SYNTAX_COLORS.text,
        });
        continue;
      }
      const start = i;
      while (
        i < n &&
        line[i] !== "#" &&
        line[i] !== '"' &&
        line[i] !== "'" &&
        !/[A-Za-z0-9_]/.test(line[i])
      ) {
        i++;
      }
      tokens.push({ text: line.slice(start, i), color: SYNTAX_COLORS.text });
    }
    return tokens;
  }

  const TOKENIZED_CODE = CODE_LINES_RAW.map((line, idx) => ({
    lineNo: CODE_START_LINE + idx,
    tokens: tokenizePythonLine(line),
  }));

  // ---------------------------------------------------------------------------
  // 10. Optional Generative Late-Night Ambient Web Audio Synth (Muted by Default)
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  let audioMaster = null;
  let audioEnabled = false;
  let audioTimer = null;
  let chordStep = 0;

  const CHORD_VOICINGS = [
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [196.0, 246.94, 293.66, 392.0, 440.0],
    [164.81, 196.0, 246.94, 293.66, 392.0],
  ];

  function scheduleWarmChord() {
    if (!audioEnabled || !audioCtx || !audioMaster) return;
    const now = audioCtx.currentTime;
    const notes = CHORD_VOICINGS[chordStep % CHORD_VOICINGS.length];
    chordStep++;

    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();

      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 2) * 3.5, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(820, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 4.4);

      const startAt = now + i * 0.085;
      const peak = i === 0 ? 0.055 : 0.028;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(peak, startAt + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 4.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioMaster);

      osc.start(startAt);
      osc.stop(startAt + 4.9);
    });
  }

  function toggleAudio() {
    audioEnabled = !audioEnabled;
    iconMuted.style.display = audioEnabled ? "none" : "block";
    iconSound.style.display = audioEnabled ? "block" : "none";

    if (audioEnabled) {
      if (!audioCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtor();
        audioMaster = audioCtx.createGain();
        audioMaster.gain.value = 0.72;
        audioMaster.connect(audioCtx.destination);
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      scheduleWarmChord();
      if (audioTimer) clearInterval(audioTimer);
      audioTimer = setInterval(scheduleWarmChord, 4300);
    } else {
      if (audioTimer) {
        clearInterval(audioTimer);
        audioTimer = null;
      }
      if (audioMaster && audioCtx) {
        audioMaster.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
        setTimeout(() => {
          if (!audioEnabled && audioMaster && audioCtx) {
            audioMaster.gain.value = 0.72;
          }
        }, 700);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 11. Rendering Sub-Routines
  // ---------------------------------------------------------------------------
  function drawBackgroundAtmosphere(t) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, TOP_H);

    // Warm golden bokeh dust motes
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      const x = ((m.x + m.vx * t) % W + W) % W;
      const y = ((m.y + m.vy * t) % TOP_H + TOP_H) % TOP_H;
      const twinkle = 0.48 + 0.52 * Math.sin(t * m.speed + m.phase);
      const a = m.alpha * twinkle;
      ctx.fillStyle =
        m.hue < 0.65
          ? `rgba(226, 208, 146, ${a.toFixed(3)})`
          : `rgba(244, 232, 194, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting soft-blurred deep crimson petals
    const petalRamp = smoothstep(0.0, 2.5, t) * 0.4 + 0.6;
    for (let i = 0; i < bgPetals.length; i++) {
      const p = bgPetals[i];
      const rawX = p.x + p.vx * t + Math.sin(t * p.swayFreq + p.swayPhase) * p.swayAmp;
      const x = ((rawX + 80) % (W + 160) + (W + 160)) % (W + 160) - 80;
      const y = ((p.y + p.vy * t + 80) % (TOP_H + 160) + (TOP_H + 160)) % (TOP_H + 160) - 80;
      const rot = p.rot + p.rotSpeed * t;
      const sprite = petalSprites[p.spriteIdx];
      const sz = sprite.width * p.scale;

      ctx.save();
      ctx.globalAlpha = p.alpha * petalRamp;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
  }

  function drawIntroCaption(t) {
    if (t >= T.CAPTION_FADE_END) return;
    const fadeU = clamp(
      (t - T.CAPTION_FADE_START) / (T.CAPTION_FADE_END - T.CAPTION_FADE_START),
      0,
      1
    );

    ctx.save();
    ctx.font = '400 26px "Courier Prime", "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const charW = ctx.measureText("M").width * 1.03;
    const totalW = charW * captionChars.length;
    const startX = (W - totalW) * 0.5;
    const y = 198;

    for (let i = 0; i < captionChars.length; i++) {
      const item = captionChars[i];
      let alpha = 0.84;
      if (fadeU > 0) {
        const local = clamp((fadeU - item.threshold * 0.65) / 0.35, 0, 1);
        alpha *= 1 - easeInOutCubic(local);
      }
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(154, 146, 138, ${alpha.toFixed(3)})`;
      ctx.fillText(item.ch, startX + i * charW, y);
    }
    ctx.restore();
  }

  function computeCameraForLetter(t) {
    // At scale = 1.24 around (540, 560), visible logical Y is [108.4 .. 1011.6].
    // Envelope top rests at 800, card top at 148 -> 49px black top margin & zero drift during dissolve!
    const amount = easeInOutCubic(
      clamp((t - T.CARD_SLIDE_START) / (T.CARD_SLIDE_END - T.CARD_SLIDE_START), 0, 1)
    );
    const scale = lerp(1.0, 1.24, amount);
    const envCy = lerp(ENV_BASE_CY, 800 + ENV_H * 0.5, amount);
    return { scale, envCy, amount };
  }

  function drawEnvelopeAndLetter(t) {
    if (t >= T.DISSOLVE_WAVE_END + 0.08) return;

    const cam = computeCameraForLetter(t);
    const dissolveU = clamp(
      (t - T.DISSOLVE_START) / (T.DISSOLVE_WAVE_END - T.DISSOLVE_START),
      0,
      1
    );
    const waveScreenY = lerp(1110, 20, dissolveU);

    ctx.save();
    if (dissolveU > 0) {
      ctx.beginPath();
      ctx.rect(0, 0, W, Math.max(0, waveScreenY));
      ctx.clip();
    }

    ctx.translate(W * 0.5, TOP_H * 0.5);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-W * 0.5, -TOP_H * 0.5);

    const envLeft = ENV_CX - ENV_W * 0.5;
    const envTop = cam.envCy - ENV_H * 0.5;

    const flapU = easeInOutCubic(
      clamp((t - T.FLAP_OPEN_START) / (T.FLAP_OPEN_END - T.FLAP_OPEN_START), 0, 1)
    );
    const flapAngle = flapU * Math.PI;
    const flapCos = Math.cos(flapAngle);

    const slideU = easeOutCubic(
      clamp((t - T.CARD_SLIDE_START) / (T.CARD_SLIDE_END - T.CARD_SLIDE_START), 0, 1)
    );

    if (flapU > 0.01) {
      ctx.drawImage(envBackCanvas, envLeft, envTop);
    }

    if (flapCos < 0) {
      ctx.save();
      ctx.translate(ENV_CX, envTop);
      ctx.scale(1, flapCos);
      ctx.drawImage(envFlapBackCanvas, -ENV_W * 0.5, 0);
      ctx.restore();
    }

    if (flapU > 0.45) {
      const peekOffset = lerp(ENV_H * 0.2, 0, smoothstep(0.45, 1.0, flapU));
      const cardHiddenTop = envTop + 34 + peekOffset;
      // Card rests cleanly from envTop - 652 (= 148 when open!) down to envTop + 18
      const cardShownTop = envTop - CARD_H + 18;
      const cardTop = lerp(cardHiddenTop, cardShownTop, slideU);
      const cardLeft = ENV_CX - CARD_W * 0.5;

      ctx.save();
      ctx.beginPath();
      ctx.rect(cardLeft - 10, -400, CARD_W + 20, envTop + 404);
      ctx.clip();

      ctx.drawImage(cardBgCanvas, cardLeft - 4, cardTop - 4);

      const lipShadow = ctx.createLinearGradient(0, envTop - 24, 0, envTop + 4);
      lipShadow.addColorStop(0, "rgba(22, 16, 12, 0)");
      lipShadow.addColorStop(1, "rgba(22, 16, 12, 0.26)");
      ctx.fillStyle = lipShadow;
      ctx.fillRect(cardLeft, envTop - 24, CARD_W, 28);

      if (t >= T.TYPE_START) {
        drawLetterTextOnCard(t, cardLeft, cardTop);
      }
      ctx.restore();
    }

    ctx.drawImage(envPocketCanvas, envLeft, envTop);

    if (flapCos >= 0) {
      ctx.save();
      ctx.translate(ENV_CX, envTop);
      ctx.scale(1, Math.max(0.001, flapCos));
      ctx.drawImage(envFlapFrontCanvas, -ENV_W * 0.5, 0);
      ctx.restore();
    }

    if (t < T.HEART_SPLIT_END + 0.1) {
      const splitU = easeOutCubic(
        clamp((t - T.HEART_SPLIT_START) / (T.HEART_SPLIT_END - T.HEART_SPLIT_START), 0, 1)
      );
      const heartAlpha = 1 - smoothstep(0.45, 1.0, splitU);
      const heartCx = ENV_CX;
      const heartCy = envTop + FLAP_TIP_Y - 2;
      const half = HEART_SIZE * 0.5;

      if (heartAlpha > 0.005) {
        if (splitU <= 0.001) {
          ctx.save();
          ctx.globalAlpha = heartAlpha;
          ctx.drawImage(heartCanvas, heartCx - half, heartCy - half);
          ctx.restore();
        } else {
          const dx = splitU * 96;
          const dy = splitU * 20;
          const rot = splitU * 0.19;

          ctx.save();
          ctx.globalAlpha = heartAlpha;
          ctx.translate(heartCx - dx, heartCy + dy);
          ctx.rotate(-rot);
          ctx.drawImage(heartCanvas, 0, 0, half, HEART_SIZE, -half, -half, half, HEART_SIZE);
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = heartAlpha;
          ctx.translate(heartCx + dx, heartCy + dy);
          ctx.rotate(rot);
          ctx.drawImage(heartCanvas, half, 0, half, HEART_SIZE, 0, -half, half, HEART_SIZE);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  function drawLetterTextOnCard(t, cardLeft, cardTop) {
    let revealedCount = 0;
    let lo = 0;
    let hi = letterCharSchedule.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (letterCharSchedule[mid].time <= t) {
        revealedCount = mid + 1;
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    if (revealedCount === 0) return;

    const lastStep = letterCharSchedule[revealedCount - 1];
    const activeLineIdx = lastStep.li;
    const activeCharCount = lastStep.ci;

    ctx.save();
    ctx.font = `400 ${letterFontPx}px "Courier Prime", "Courier New", monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    const textX = cardLeft + CARD_PAD_X;
    let cursorX = textX;
    let cursorY = cardTop + wrappedLetterLines[0].y;
    let cursorAccent = false;

    for (let li = 0; li <= activeLineIdx && li < wrappedLetterLines.length; li++) {
      const ln = wrappedLetterLines[li];
      const str = li < activeLineIdx ? ln.text : ln.text.slice(0, activeCharCount);
      ctx.fillStyle = ln.accent ? "#9c303c" : "#352e28";
      ctx.fillText(str, textX, cardTop + ln.y);

      if (li === activeLineIdx) {
        cursorX = textX + ctx.measureText(str).width + 2.5;
        cursorY = cardTop + ln.y;
        cursorAccent = ln.accent;
      }
    }

    const isTyping = t < T.TYPE_END + 0.1;
    const blinkOn = isTyping || Math.sin((t - T.TYPE_END) * 5.8) > -0.15;
    if (blinkOn && t < T.DISSOLVE_START + 0.15) {
      ctx.fillStyle = cursorAccent
        ? "rgba(156, 48, 60, 0.85)"
        : "rgba(62, 54, 48, 0.78)";
      ctx.fillRect(cursorX, cursorY + 1, 2.2, letterFontPx * 0.98);
    }
    ctx.restore();
  }

  function drawDissolveTransition(t) {
    if (t < T.DISSOLVE_START || t > T.BUD_FORM_END + 0.08) return;

    const waveU = clamp(
      (t - T.DISSOLVE_START) / (T.DISSOLVE_WAVE_END - T.DISSOLVE_START),
      0,
      1
    );
    const waveY = lerp(1110, 20, waveU);

    const colStart = lerp(T.DISSOLVE_START, T.DISSOLVE_WAVE_END, 0.35);
    const colU = easeInOutCubic(
      clamp((t - colStart) / (T.COLUMNS_END - colStart), 0, 1)
    );
    const funnelU = easeInOutCubic(
      clamp((t - T.COLUMNS_END) / (T.FUNNEL_END - T.COLUMNS_END), 0, 1)
    );
    const beamU = easeInOutCubic(
      clamp((t - T.FUNNEL_END) / (T.BEAM_END - T.FUNNEL_END), 0, 1)
    );
    const budU = easeInOutCubic(
      clamp((t - T.BEAM_END) / (T.BUD_FORM_END - T.BEAM_END), 0, 1)
    );
    const fadeOut =
      1 - smoothstep(lerp(T.BEAM_END, T.BUD_FORM_END, 0.4), T.BUD_FORM_END + 0.04, t);

    glowCtx.clearRect(0, 0, glowCanvas.width, glowCanvas.height);

    // Paint luminous glowing vertical curtains during columns -> crimson funnel -> vortex beam!
    if (colU > 0.1 && budU < 0.92) {
      const curtainAlpha =
        smoothstep(0.1, 0.7, colU) * (1 - smoothstep(0.35, 0.95, budU));
      const pillars = [
        { dx: -102, w: 32, strength: 0.75 },
        { dx: 18, w: 28, strength: 0.65 },
        { dx: 162, w: 24, strength: 0.52 },
      ];
      for (const pil of pillars) {
        const px =
          lerp(ROSE_BASE_X + pil.dx, ROSE_BASE_X, clamp(funnelU * 0.62 + beamU * 0.38, 0, 1)) *
          GLOW_SCALE;
        const topY = lerp(250, ROSE_HEAD_Y - 35, budU) * GLOW_SCALE;
        const botY = lerp(905, ROSE_HEAD_Y + 30, budU) * GLOW_SCALE;
        const width = lerp(pil.w, 12, beamU) * (1 - budU * 0.55);

        const g = glowCtx.createLinearGradient(px, topY, px, botY);
        const cr = Math.round(lerp(255, 255, funnelU));
        const cg = Math.round(lerp(205, 42, funnelU * (1 - beamU * 0.38)));
        const cb = Math.round(lerp(222, 102, funnelU * (1 - beamU * 0.35)));
        g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        g.addColorStop(0.25, `rgba(${cr}, ${cg}, ${cb}, ${(0.55 * pil.strength * curtainAlpha).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255, ${Math.min(255, cg + 60)}, ${Math.min(255, cb + 55)}, ${(0.72 * pil.strength * curtainAlpha).toFixed(3)})`);
        g.addColorStop(0.85, `rgba(${cr}, ${cg}, ${cb}, ${(0.45 * pil.strength * curtainAlpha).toFixed(3)})`);
        g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

        glowCtx.strokeStyle = g;
        glowCtx.lineWidth = width;
        glowCtx.lineCap = "round";
        glowCtx.beginPath();
        glowCtx.moveTo(px, topY);
        glowCtx.lineTo(px, botY);
        glowCtx.stroke();
      }
    }

    // Extra blazing white-pink core filament during 29.3s - 30.1s (matching 7.7s!)
    if (beamU > 0.05 && budU < 0.88) {
      const bi = Math.sin(clamp(beamU, 0, 1) * Math.PI * 0.9) * (1 - budU);
      const gx = ROSE_BASE_X * GLOW_SCALE;
      const topY = lerp(345, ROSE_HEAD_Y - 25, budU) * GLOW_SCALE;
      const botY = lerp(925, ROSE_HEAD_Y + 30, budU) * GLOW_SCALE;
      const gGrad = glowCtx.createLinearGradient(gx, topY, gx, botY);
      gGrad.addColorStop(0, `rgba(255, 232, 242, ${(0.95 * bi).toFixed(3)})`);
      gGrad.addColorStop(0.45, `rgba(255, 85, 145, ${(0.98 * bi).toFixed(3)})`);
      gGrad.addColorStop(1, `rgba(220, 24, 82, ${(0.62 * bi).toFixed(3)})`);
      glowCtx.strokeStyle = gGrad;
      glowCtx.lineWidth = lerp(22, 8, beamU);
      glowCtx.lineCap = "round";
      glowCtx.beginPath();
      glowCtx.moveTo(gx, topY);
      glowCtx.lineTo(gx, botY);
      glowCtx.stroke();
    }

    for (let i = 0; i < DISSOLVE_COUNT; i++) {
      const p = dissolveParticles[i];
      const triggerY = p.sy + p.waveOffset;
      if (waveY > triggerY) continue;

      const localAge = clamp((triggerY - waveY) / 240, 0, 1);

      let x = lerp(p.sx, p.colTargetX, easeOutCubic(localAge) * lerp(0.45, 1.0, colU));
      let y = lerp(p.sy, p.colTargetY, easeOutCubic(localAge) * colU * 0.85);

      const swirl = (1 - budU) * (12 + 16 * (1 - beamU));
      x += Math.sin(t * p.driftFreq + p.driftPhase) * swirl;
      y +=
        Math.cos(t * (p.driftFreq * 0.8) + p.driftPhase) * (swirl * 0.5) -
        localAge * 16 * (1 - colU);

      // Crimson funnel & outward ruby sparks (matching 7.2s!)
      if (funnelU > 0) {
        if (p.isOuterSpark) {
          const sparkBurst = Math.sin(clamp(funnelU * 0.72 + beamU * 0.28, 0, 1) * Math.PI);
          x = lerp(x, ROSE_BASE_X + p.sparkX * (0.48 + 0.82 * sparkBurst), funnelU * 0.82);
          y = lerp(y, 580 + p.sparkY * (0.5 + 0.65 * sparkBurst), funnelU * 0.72);
        } else {
          const funnelX = ROSE_BASE_X + (p.colTargetX - ROSE_BASE_X) * 0.28;
          x = lerp(x, funnelX, funnelU);
        }
      }

      if (beamU > 0) {
        const bx =
          ROSE_BASE_X + (p.isOuterSpark ? p.sparkX * 0.48 * (1 - budU) : p.beamOffsetX);
        const by = p.isOuterSpark ? y : p.beamTargetY;
        x = lerp(x, bx, beamU);
        y = lerp(y, by, beamU * 0.88);
      }

      if (budU > 0) {
        x = lerp(x, p.budX, budU);
        y = lerp(y, p.budY, budU);
      }

      // Rich incandescent blush-white (6.6s) -> vivid ruby-magenta (7.2s) -> glowing hot-pink beam (7.7s) -> deep bud crimson (8.2s)
      const crimsonPhase = clamp(funnelU * 0.88 + beamU * 0.12, 0, 1);
      const budDarken = budU;
      let r, g, b;

      if (p.brightCore && budDarken < 0.72) {
        r = 255;
        g = lerp(240, 118, crimsonPhase * (1 - beamU * 0.58));
        b = lerp(246, 158, crimsonPhase * (1 - beamU * 0.54));
      } else {
        r = lerp(250, 240, crimsonPhase);
        g = lerp(194 + p.pinkBias * 44, 18 + p.pinkBias * 58, crimsonPhase);
        b = lerp(208 + p.pinkBias * 36, 62 + p.pinkBias * 68, crimsonPhase);
      }

      r = lerp(r, 118 + p.pinkBias * 52, budDarken);
      g = lerp(g, 10 + p.pinkBias * 18, budDarken);
      b = lerp(b, 26 + p.pinkBias * 28, budDarken);

      const alpha =
        clamp(localAge * 1.7, 0, 1) *
        fadeOut *
        (p.isOuterSpark ? 0.76 : 0.92);
      if (alpha <= 0.01) continue;

      const sz = p.size * (1 - budDarken * 0.3);
      ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha.toFixed(3)})`;
      ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);

      if ((i & 2) === 0 && budDarken < 0.82) {
        glowCtx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${(alpha * 0.42).toFixed(3)})`;
        glowCtx.fillRect(x * GLOW_SCALE, y * GLOW_SCALE, 1.9, 1.9);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(10px)";
    ctx.globalAlpha = 0.85 * fadeOut;
    ctx.drawImage(glowCanvas, 0, 0, W, TOP_H);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 3D Sculpted Rose, Stem, Dense Compound Leaves & Detaching Stippled Petals
  // Uses true depth-ordered per-surface dark velvet silhouettes + crisp (u, v) dot meshes
  // so front petals & leaflets cleanly occlude back layers and stem — exact match to zoom_rose.png!
  // ---------------------------------------------------------------------------
  function draw3DRoseAndStem(t) {
    const stemStart = lerp(T.DISSOLVE_WAVE_END, T.COLUMNS_END, 0.15);
    if (t < stemStart) return;

    const stemGrow = easeOutCubic(
      clamp((t - stemStart) / (T.BUD_FORM_END - stemStart), 0, 1)
    );
    const leafStart = lerp(T.COLUMNS_END, T.FUNNEL_END, 0.45);
    const leafGrow = easeOutCubic(
      clamp((t - leafStart) / (T.BLOOM_START + 0.35 - leafStart), 0, 1)
    );
    const budAlpha = smoothstep(lerp(T.BEAM_END, T.BUD_FORM_END, 0.25), T.BUD_FORM_END, t);
    const globalBloom = smoothstep(T.BLOOM_START, T.BLOOM_END, t);

    const aliveTime = Math.max(0, t - T.BLOOM_START);
    const rotY = 0.35 + Math.sin(aliveTime * 0.34) * 0.15;
    const breezeX = Math.sin(aliveTime * 0.82) * 4.0 * globalBloom;
    const pitch = 0.42 + Math.sin(aliveTime * 0.42) * 0.02;

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const FOV = 940;
    const Z_CAM = 940;

    function project3D(x, y, z) {
      const dy = y - ROSE_HEAD_Y;
      const rx = x * cosY - z * sinY;
      const rz = x * sinY + z * cosY;

      const pitchFactor = clamp(1 - Math.max(0, dy) / 560, 0.16, 1.0);
      const effCosP = lerp(1, cosP, pitchFactor);
      const effSinP = lerp(0, sinP, pitchFactor);

      const py = dy * effCosP - rz * effSinP;
      const pz = dy * effSinP + rz * effCosP;

      const depth = Z_CAM + pz;
      const persp = FOV / Math.max(180, depth);
      return {
        sx: ROSE_BASE_X + (rx + breezeX * pitchFactor) * persp,
        sy: ROSE_HEAD_Y + py * persp,
        depth,
        persp,
        rz,
      };
    }

    // Collect depth-sortable render primitives (stem, petioles, leaflets, sepals, 34 sculpted petals, detaching petals)
    const drawList = [];

    // 1) Curved Green Stem + Thorns (rendered at center depth Z_CAM + 6 so front rose petals cleanly occlude its top!)
    const minVisibleS = 1 - stemGrow;
    drawList.push({
      depth: Z_CAM + 8,
      draw: () => {
        // Dark green solid stem core silhouette so stem feels tactile and opaque
        const topVisibleY = lerp(STEM_BOT_Y, STEM_TOP_Y, stemGrow);
        ctx.save();
        ctx.strokeStyle = "rgba(5, 18, 8, 0.92)";
        ctx.lineCap = "round";
        ctx.lineWidth = 20;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const s = lerp(1, minVisibleS, i / 24);
          const p = project3D(stemCurveX(s), lerp(STEM_TOP_Y, STEM_BOT_Y, s), stemCurveZ(s));
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.stroke();
        ctx.restore();

        // Crisp emerald-sage stipple dots across cylindrical stem surface
        for (let i = 0; i < stemPoints.length; i++) {
          const sp = stemPoints[i];
          if (sp.s < minVisibleS) continue;
          const tipFade = clamp((sp.s - minVisibleS) / 0.08, 0, 1);
          const p = project3D(sp.x, sp.y, sp.z);
          if (p.rz > 14 && sp.s < 0.96) continue; // front hemisphere bias for clean depth
          const sh = sp.shade;
          const r = Math.round(lerp(8, 66, sh));
          const g = Math.round(lerp(32, 152, sh));
          const b = Math.round(lerp(15, 78, sh));
          const sz = sp.size * p.persp;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(tipFade * 0.95).toFixed(3)})`;
          ctx.fillRect(p.sx - sz * 0.5, p.sy - sz * 0.5, sz, sz);
        }

        // Petiole stalks
        if (leafGrow > 0.01) {
          for (let i = 0; i < petiolePoints.length; i++) {
            const pt = petiolePoints[i];
            const u = easeOutCubic(clamp((leafGrow - pt.delay) / 0.5, 0, 1));
            if (u <= 0.01) continue;
            const p = project3D(
              lerp(pt.rootX, pt.x, u),
              lerp(pt.rootY, pt.y, u),
              lerp(pt.rootZ, pt.z, u)
            );
            const sh = pt.shade;
            const sz = pt.size * p.persp;
            ctx.fillStyle = `rgba(${Math.round(lerp(12, 62, sh))}, ${Math.round(
              lerp(42, 144, sh)
            )}, ${Math.round(lerp(20, 74, sh))}, ${(u * 0.94).toFixed(3)})`;
            ctx.fillRect(p.sx - sz * 0.5, p.sy - sz * 0.5, sz, sz);
          }
        }
        void topVisibleY;
      },
    });

    // 2) Dense Serrated Compound Leaflets (each with dark emerald backing silhouette + bright veined dot grid!)
    if (leafGrow > 0.005) {
      for (let li = 0; li < leafletTemplates.length; li++) {
        const lf = leafletTemplates[li];
        const u = easeOutCubic(clamp((leafGrow - lf.delay) / 0.65, 0, 1));
        if (u <= 0.02) continue;

        const cProj = project3D(
          lerp(lf.rootX, lf.centerX, u),
          lerp(lf.rootY, lf.centerY, u),
          lerp(lf.rootZ, lf.centerZ, u)
        );

        drawList.push({
          depth: cProj.depth,
          draw: () => {
            const projGrid = [];
            for (let iv = 0; iv < lf.nv; iv++) {
              const row = lf.grid[iv];
              const pRow = [];
              for (let iu = 0; iu < lf.nu; iu++) {
                const pt = row[iu];
                const p = project3D(
                  lerp(lf.rootX, pt.x, u),
                  lerp(lf.rootY, pt.y, u),
                  lerp(lf.rootZ, pt.z, u)
                );
                pRow.push({ sx: p.sx, sy: p.sy, persp: p.persp, shade: pt.shade, size: pt.size });
              }
              projGrid.push(pRow);
            }

            // Opaque dark-emerald silhouette backing so overlapping leaflets look solid & lush
            ctx.save();
            ctx.fillStyle = `rgba(6, 22, 10, ${(u * 0.92).toFixed(3)})`;
            ctx.beginPath();
            for (let iv = 0; iv < lf.nv; iv++) {
              const pt = projGrid[iv][0];
              if (iv === 0) ctx.moveTo(pt.sx, pt.sy);
              else ctx.lineTo(pt.sx, pt.sy);
            }
            for (let iv = lf.nv - 1; iv >= 0; iv--) {
              const pt = projGrid[iv][lf.nu - 1];
              ctx.lineTo(pt.sx, pt.sy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Crisp dense stippled veined emerald-sage dots
            for (let iv = 0; iv < lf.nv; iv++) {
              const pRow = projGrid[iv];
              for (let iu = 0; iu < lf.nu; iu++) {
                const pt = pRow[iu];
                const sh = pt.shade;
                const r = Math.round(lerp(12, 82, sh));
                const g = Math.round(lerp(42, 168, sh));
                const b = Math.round(lerp(20, 90, sh));
                const sz = pt.size * pt.persp;
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(u * 0.94).toFixed(3)})`;
                ctx.fillRect(pt.sx - sz * 0.5, pt.sy - sz * 0.5, sz, sz);
              }
            }
          },
        });
      }
    }

    // 3) Green Calyx Sepals directly underneath outer petals
    if (budAlpha > 0.01) {
      for (let si = 0; si < sepalTemplates.length; si++) {
        const sep = sepalTemplates[si];
        const cAngle = sep.phi;
        const cProj = project3D(
          Math.cos(cAngle) * 42,
          ROSE_HEAD_Y + 42,
          Math.sin(cAngle) * 42
        );
        drawList.push({
          depth: cProj.depth + 22,
          draw: () => {
            const openAngle = lerp(0.35, 1.48, globalBloom);
            const len = lerp(48, 76, globalBloom);
            for (let i = 0; i < sep.pts.length; i++) {
              const sp = sep.pts[i];
              const ang = sep.phi + sp.u * sp.w;
              const rad = 11 + Math.sin(openAngle * sp.v) * len;
              const y =
                ROSE_HEAD_Y +
                38 -
                Math.cos(openAngle * sp.v) * len * 0.55 +
                sp.v * sp.v * 34 * globalBloom;
              const p = project3D(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
              const sh = clamp(0.28 + (1 - sp.v) * 0.42 + sp.jitter, 0.14, 0.92);
              const sz = 1.85 * p.persp;
              ctx.fillStyle = `rgba(${Math.round(lerp(10, 62, sh))}, ${Math.round(
                lerp(38, 146, sh)
              )}, ${Math.round(lerp(18, 72, sh))}, ${(budAlpha * 0.94).toFixed(3)})`;
              ctx.fillRect(p.sx - sz * 0.5, p.sy - sz * 0.5, sz, sz);
            }
          },
        });
      }
    }

    // Prepare additive bloom buffer for luminous rose petal rims
    glowCtx.clearRect(0, 0, glowCanvas.width, glowCanvas.height);

    // 4) 34 Sculpted Upright Golden-Angle Rose Petals (Opaque dark velvet core + dense luminous ruby-magenta (u, v) dot meshes!)
    if (budAlpha > 0.01) {
      const calyxBaseY = ROSE_HEAD_Y + 34;
      for (let pi = 0; pi < rosePetalTemplates.length; pi++) {
        const petal = rosePetalTemplates[pi];
        const layer = petal.layer;
        const pBloom = easeOutCubic(
          clamp((globalBloom - petal.delay) / (1 - petal.delay), 0, 1)
        );

        // Distinct sculpted petal width so every layered spiral petal reads crisply in 3D relief
        const angularSpan = lerp(0.54, 0.64, layer) * (0.76 + 0.24 * pBloom);
        const budBelly = 16 + layer * 28;
        const budHeight = 76 + layer * 22;

        // Wide majestic crown (flat-topped lush velvet rosette + compact reflex outer petals matching reel 1:1)
        const rStart = lerp(7, 34, layer);
        const rMaxOpen = lerp(42, 214, Math.pow(layer, 0.88)) * petal.lengthScale;
        const hPeakOpen = lerp(88, 108, Math.sin(layer * Math.PI * 0.72)) * petal.lengthScale;

        const projGrid = [];
        let sumDepth = 0;
        let ptCount = 0;

        for (let iv = 0; iv < petal.nv; iv++) {
          const srcRow = petal.grid[iv];
          const pRow = [];
          for (let iu = 0; iu < petal.nu; iu++) {
            const pt = srcRow[iu];
            const u = pt.u;
            const v = pt.v;

            // 1) Closed sleek teardrop rosebud coordinates (pBloom = 0)
            const rBud =
              lerp(5, 15, layer) * (1 - v * 0.45) +
              budBelly * Math.sin(Math.PI * Math.pow(v, 0.76));
            const hBud = budHeight * Math.pow(v, 0.92);

            // 2) Full open sculpted rose coordinates (pBloom = 1)
            const outerWeight = clamp((layer - 0.5) / 0.5, 0, 1);
            const cusp =
              Math.pow(1 - Math.abs(u), 1.5) * 18 * Math.pow(v, 2.2) * outerWeight;

            const lipU = clamp((v - 0.52) / 0.48, 0, 1);
            const ruffle =
              Math.sin(u * Math.PI * petal.rimWaveFreq + petal.rufflePhase) *
              10 *
              petal.ruffleAmp *
              10 *
              lipU *
              outerWeight;

            const rCupIn =
              u * u * lerp(10, 24, layer) * Math.sin(v * Math.PI) * (1 - lipU * 0.65);
            const rOpen =
              rStart +
              (rMaxOpen - rStart) * Math.pow(v, lerp(0.75, 0.84, layer)) +
              cusp +
              ruffle -
              rCupIn;

            const riseOpen = hPeakOpen * Math.pow(v, 0.72);
            const reflexDrop =
              Math.pow(lipU, 1.85) * lerp(4, 78, Math.pow(layer, 1.35)) +
              cusp * 0.35;
            const wingFold = u * u * 18 * Math.pow(v, 2.0) * outerWeight;
            const hOpen = riseOpen - reflexDrop - wingFold;

            // Smooth monotonic expansion: sleek bud -> lush mid chalice -> majestic full bloom!
            const rad = lerp(rBud, rOpen, pBloom);
            const gobletLift =
              Math.sin(pBloom * Math.PI) * 18 * Math.pow(v, 1.1) * (0.35 + 0.65 * layer);
            const h = lerp(hBud, hOpen, pBloom) + gobletLift;

            const theta = petal.phi + u * angularSpan * pt.widthProfile;
            const x = Math.cos(theta) * rad;
            const z = Math.sin(theta) * rad;
            const y = calyxBaseY - h;

            const proj = project3D(x, y, z);
            if (iv >= Math.floor(petal.nv * 0.42)) {
              sumDepth += proj.depth;
              ptCount++;
            }

            // Deep dark velvet inner heart -> rich ruby crimson body -> bright rose-magenta curled rims!
            const rimEdge =
              Math.pow(v, 2.55) * 0.8 + Math.pow(Math.abs(u), 2.8) * 0.2;
            const innerDepth = lerp(0.08, 1.0, Math.pow(layer, 1.18));
            const verticalLit = lerp(0.24, 1.0, Math.pow(v, 0.72));
            const dirLit = clamp(0.68 + 0.32 * Math.cos(theta + rotY - 0.55), 0.32, 1.0);

            const light = clamp(
              innerDepth * verticalLit * dirLit * 0.92 +
                rimEdge * lerp(0.22, 1.02, Math.pow(layer, 0.72)) * (0.42 + 0.58 * pBloom) +
                pt.jitter,
              0.06,
              1.26
            );

            const r = clamp(Math.round(36 + light * 214), 24, 255);
            const g = clamp(
              Math.round(3 + Math.pow(Math.max(0, light - 0.34), 1.72) * 108),
              2,
              130
            );
            const b = clamp(
              Math.round(11 + Math.pow(Math.max(0, light - 0.18), 1.45) * 154),
              8,
              176
            );

            pRow.push({
              sx: proj.sx,
              sy: proj.sy,
              persp: proj.persp,
              r,
              g,
              b,
              rimEdge,
              isGlow: rimEdge > 0.62 && layer > 0.25,
            });
          }
          projGrid.push(pRow);
        }

        // True camera-space painter's depth ordering
        const avgDepth = ptCount > 0 ? sumDepth / ptCount : Z_CAM;
        const rotAngle = petal.phi + rotY;
        const zDir = Math.sin(rotAngle);
        const sortDepth = avgDepth + zDir * layer * 32;

        drawList.push({
          depth: sortDepth,
          draw: () => {
            const backR = Math.round(lerp(18, 46, layer));
            const backG = Math.round(lerp(2, 5, layer));
            const backB = Math.round(lerp(7, 16, layer));
            ctx.save();
            ctx.fillStyle = `rgba(${backR}, ${backG}, ${backB}, ${(budAlpha * 0.96).toFixed(3)})`;
            ctx.beginPath();
            for (let iv = 0; iv < petal.nv; iv++) {
              const p0 = projGrid[iv][0];
              if (iv === 0) ctx.moveTo(p0.sx, p0.sy);
              else ctx.lineTo(p0.sx, p0.sy);
            }
            for (let iu = 1; iu < petal.nu; iu++) {
              const pt = projGrid[petal.nv - 1][iu];
              ctx.lineTo(pt.sx, pt.sy);
            }
            for (let iv = petal.nv - 2; iv >= 0; iv--) {
              const pt = projGrid[iv][petal.nu - 1];
              ctx.lineTo(pt.sx, pt.sy);
            }
            for (let iu = petal.nu - 2; iu >= 1; iu--) {
              const pt = projGrid[0][iu];
              ctx.lineTo(pt.sx, pt.sy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            const baseDot = lerp(1.95, 2.55, layer);
            for (let iv = 0; iv < petal.nv; iv++) {
              const pRow = projGrid[iv];
              for (let iu = 0; iu < petal.nu; iu++) {
                const pt = pRow[iu];
                const sz = baseDot * pt.persp * (0.88 + pt.rimEdge * 0.25);
                ctx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${(budAlpha * 0.99).toFixed(3)})`;
                ctx.fillRect(pt.sx - sz * 0.5, pt.sy - sz * 0.5, sz, sz);

                if (pt.isGlow && ((iv + iu) & 1) === 0) {
                  glowCtx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${(budAlpha * 0.36).toFixed(3)})`;
                  glowCtx.fillRect(pt.sx * GLOW_SCALE, pt.sy * GLOW_SCALE, 1.8, 1.8);
                }
              }
            }
          },
        });
      }
    }

    // 5) Detaching 3D Stippled Crimson Petals floating gently near the rose
    if (globalBloom > 0.45) {
      const detachAlphaBase = smoothstep(0.45, 0.95, globalBloom);
      for (let d = 0; d < detachingPetals.length; d++) {
        const dp = detachingPetals[d];
        const cycleT = ((aliveTime + dp.offset) % dp.period) / dp.period;
        const fade = Math.sin(cycleT * Math.PI) * detachAlphaBase;
        if (fade <= 0.02) continue;

        const cx =
          dp.startX +
          dp.driftX * cycleT +
          Math.sin(cycleT * Math.PI * 3 + dp.phase) * 24;
        const cy = dp.startY + dp.fallDist * Math.pow(cycleT, 1.12);
        const cz = Math.cos(cycleT * Math.PI * 2 + dp.phase) * 70;
        const cProj = project3D(cx, cy, cz);

        drawList.push({
          depth: cProj.depth,
          draw: () => {
            const rxA = cycleT * dp.rotSpeedX * 4 + dp.phase;
            const ryA = cycleT * dp.rotSpeedY * 4;
            const crx = Math.cos(rxA);
            const srx = Math.sin(rxA);
            const cry = Math.cos(ryA);
            const sry = Math.sin(ryA);

            for (let k = 0; k < dp.pts.length; k++) {
              const lp = dp.pts[k];
              const px0 = lp.x * dp.scale;
              const py0 = lp.y * dp.scale;
              const pz0 = lp.z * dp.scale;

              const y1 = py0 * crx - pz0 * srx;
              const z1 = py0 * srx + pz0 * crx;
              const x2 = px0 * cry - z1 * sry;
              const z2 = px0 * sry + z1 * cry;

              const p = project3D(cx + x2, cy + y1, cz + z2);
              const rim = lp.rim;
              const r = Math.round(lerp(122, 245, rim));
              const g = Math.round(lerp(10, 62, rim));
              const b = Math.round(lerp(30, 108, rim));
              const sz = 2.0 * p.persp;
              ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(fade * 0.94).toFixed(3)})`;
              ctx.fillRect(p.sx - sz * 0.5, p.sy - sz * 0.5, sz, sz);
            }
          },
        });
      }
    }

    // Sort all 3D surfaces strictly back-to-front (largest depth first)
    drawList.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < drawList.length; i++) {
      drawList[i].draw();
    }

    // Soft breathing velvet ruby bloom glow (exact bloom_gain cadence from the reel!)
    if (budAlpha > 0.05) {
      const hold = smoothstep(T.BLOOM_END - 1.1, T.BLOOM_END + 0.5, t);
      const bloomGain =
        (0.28 + 0.22 * hold + 0.08 * Math.sin(Math.max(0, t - T.BLOOM_END) * 1.85)) *
        budAlpha;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = "blur(9px)";
      ctx.globalAlpha = bloomGain;
      ctx.drawImage(glowCanvas, 0, 0, W, TOP_H);
      ctx.restore();
    }
  }

  function drawTopStageFadeEdge() {
    const grad = ctx.createLinearGradient(0, TOP_H - 28, 0, TOP_H);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, "rgba(0, 0, 0, 1)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, TOP_H - 28, W, 30);
  }

  function drawBottomCodePanel(t) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, CODE_Y, W, CODE_H);

    ctx.save();
    ctx.font = '400 26px "JetBrains Mono", "Courier Prime", monospace';
    ctx.fillStyle = "#b8b1a7";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(CODE_HEADER, 48, CODE_Y + 42);

    const viewTop = CODE_Y + 114;
    const viewBottom = H - 32;
    const viewH = viewBottom - viewTop;
    const lineH = 26.5;

    const scrollU = clamp(t / T.SCROLL_END, 0, 1);
    const scrollEase = 1.0 - Math.pow(1.0 - scrollU, 1.65);

    const totalLinesIncludingFinale = TOKENIZED_CODE.length + 3;
    const endScrollPx = Math.max(0, totalLinesIncludingFinale * lineH - (viewH - 26));
    const scrollPx = lerp(0, endScrollPx, scrollEase);

    ctx.beginPath();
    ctx.rect(0, viewTop, W, viewH);
    ctx.clip();

    ctx.font = '400 18.2px "JetBrains Mono", "Courier Prime", monospace';
    ctx.textBaseline = "top";

    const gutterRightX = 104;
    const codeX = 132;

    const firstIdx = Math.max(0, Math.floor(scrollPx / lineH) - 1);
    const lastIdx = Math.min(
      TOKENIZED_CODE.length - 1,
      Math.ceil((scrollPx + viewH) / lineH) + 1
    );

    for (let i = firstIdx; i <= lastIdx; i++) {
      const entry = TOKENIZED_CODE[i];
      const y = viewTop + i * lineH - scrollPx;

      ctx.textAlign = "right";
      ctx.fillStyle = "#3c3733";
      ctx.fillText(String(entry.lineNo), gutterRightX, y);

      ctx.textAlign = "left";
      let x = codeX;
      for (let k = 0; k < entry.tokens.length; k++) {
        const tok = entry.tokens[k];
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, x, y);
        x += ctx.measureText(tok.text).width;
      }
    }

    const c1Idx = TOKENIZED_CODE.length + 1;
    const c2Idx = TOKENIZED_CODE.length + 2;
    const c1LineNo = CODE_START_LINE + c1Idx;
    const c2LineNo = CODE_START_LINE + c2Idx;
    const c1Y = viewTop + c1Idx * lineH - scrollPx;
    const c2Y = viewTop + c2Idx * lineH - scrollPx;

    if (t >= T.COMMENT1_START) {
      const a1 = smoothstep(T.COMMENT1_START, T.COMMENT1_END, t);
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(60, 55, 51, ${a1.toFixed(3)})`;
      ctx.fillText(String(c1LineNo), gutterRightX, c1Y);

      ctx.textAlign = "left";
      ctx.fillStyle = `rgba(122, 114, 106, ${a1.toFixed(3)})`;
      ctx.fillText(FINAL_COMMENT_1, codeX, c1Y);
    }

    if (t >= T.COMMENT2_START) {
      const typeU = clamp(
        (t - T.COMMENT2_START) / (T.COMMENT2_END - T.COMMENT2_START),
        0,
        1
      );
      const nChars = Math.floor(typeU * FINAL_COMMENT_2.length + 1e-6);
      const typed = FINAL_COMMENT_2.slice(0, nChars);
      const numAlpha = smoothstep(T.COMMENT2_START, T.COMMENT2_START + 0.3, t);

      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(60, 55, 51, ${numAlpha.toFixed(3)})`;
      ctx.fillText(String(c2LineNo), gutterRightX, c2Y);

      ctx.textAlign = "left";
      ctx.fillStyle = "#948c82";
      ctx.fillText(typed, codeX, c2Y);

      const blink =
        nChars < FINAL_COMMENT_2.length ||
        Math.sin((t - T.COMMENT2_END) * 5.2) > -0.25;
      if (blink) {
        const cx = codeX + ctx.measureText(typed).width + 3;
        ctx.fillStyle = "#948c82";
        ctx.fillRect(cx, c2Y + 1, 9, 19);
      }
    }

    const topFade = ctx.createLinearGradient(0, viewTop, 0, viewTop + 44);
    topFade.addColorStop(0, "rgba(0, 0, 0, 1)");
    topFade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, viewTop, W, 44);

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 12. Main Render Loop & Interactive Playback Controls
  // ---------------------------------------------------------------------------
  const params = new URLSearchParams(window.location.search);
  const queryTime = params.has("t") ? parseFloat(params.get("t")) : null;
  const startPaused = params.get("paused") === "1";

  let timelineT = Number.isFinite(queryTime) && queryTime >= 0 ? queryTime : 0;
  let isPaused = startPaused;
  let lastNow = performance.now();

  function syncHudState() {
    iconPause.style.display = isPaused ? "none" : "block";
    iconPlay.style.display = isPaused ? "block" : "none";
    iconMuted.style.display = audioEnabled ? "none" : "block";
    iconSound.style.display = audioEnabled ? "block" : "none";
    pausePill.classList.toggle("visible", isPaused && !startPaused);
    hudControls.classList.toggle("is-finished", timelineT >= T.COMMENT2_END);
  }

  function renderFrame(t) {
    ctx.save();
    ctx.setTransform(renderScaleX, 0, 0, renderScaleY, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, TOP_H);
    ctx.clip();

    drawBackgroundAtmosphere(t);
    drawIntroCaption(t);
    drawEnvelopeAndLetter(t);
    draw3DRoseAndStem(t);
    drawDissolveTransition(t);
    drawTopStageFadeEdge();
    ctx.restore();

    drawBottomCodePanel(t);
    ctx.restore();
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    if (!isPaused) {
      timelineT += dt;
    }
    syncHudState();
    renderFrame(timelineT);
    requestAnimationFrame(tick);
  }

  function togglePause() {
    isPaused = !isPaused;
    lastNow = performance.now();
    syncHudState();
  }

  function replayAnimation() {
    timelineT = 0;
    isPaused = false;
    lastNow = performance.now();
    syncHudState();
  }

  canvas.addEventListener("click", () => {
    if (timelineT >= T.COMMENT2_END + 1.0 && !isPaused) {
      hudControls.classList.add("awake");
      setTimeout(() => hudControls.classList.remove("awake"), 2400);
      return;
    }
    togglePause();
  });

  btnPause.addEventListener("click", (e) => {
    e.stopPropagation();
    togglePause();
  });

  btnReplay.addEventListener("click", (e) => {
    e.stopPropagation();
    replayAnimation();
  });

  btnAudio.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleAudio();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      togglePause();
    } else if (e.key === "r" || e.key === "R") {
      replayAnimation();
    } else if (e.key === "m" || e.key === "M") {
      toggleAudio();
    }
  });

  window.__setSceneTime = (sec, pause = true) => {
    timelineT = Math.max(0, Number(sec) || 0);
    isPaused = !!pause;
    syncHudState();
    renderFrame(timelineT);
  };

  syncHudState();
  renderFrame(timelineT);
  requestAnimationFrame(tick);
})();

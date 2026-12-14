import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "../context/ThemeContext.jsx";

/* ============================================================
   Adaptasi komponen "Lanyard" (ReactBits / alfari.my.id) untuk
   portofolio Agung Pandu — vanilla Three.js, fisika tali elastis
   kustom, kartu glossy dengan cincin + klem metal, drag & flip.
   ============================================================ */

const CARD_SIZES = { portrait: [1.6, 2.25], landscape: [2.25, 1.6] };
const ANCHORS = { left: 0.27, center: 0.5, right: 0.73 };
const THICKNESS = 0.018;
const BEVEL = 0.007;
const JOINTS = 4;
const NODE_WEIGHT = 1 / 0.05;
const MAX_STEP = 1 / 960;
const ITERATIONS = 2;
const SAMPLES = 72;
const FOV = 24;
const STRAP_WIDTH = 0.36;
const RING_RADIUS = 0.095;
const RING_TUBE = 0.0135;
const EYELET_RADIUS = 0.036;
const CLAMP_BODY = 0.15;
const FACE_WIDTH = 1024;
const FLIP_SPIN = 9;

const BAND_COLUMNS = [0, 0.07, 0.93, 1];
const BAND_BEND = [-0.95, -0.28, 0.28, 0.95];

const METALS = {
  silver: { color: "#d9dce2", roughness: 0.16 },
  gold: { color: "#dfc07d", roughness: 0.18 },
  graphite: { color: "#4d4f55", roughness: 0.28 }
};

/* -- palet poster/zine ala alfari.my.id (matte black frame + cream paper + deep navy) -- */
const PALETTES = {
  light: {
    card: "#141416",
    paper: "#ebe5d5",
    navy: "#132238",
    navyDeep: "#0d1829",
    cream: "#f2ede0",
    muted: "#5f6775",
    strap: "#151517",
    strapText: "#f2ede0"
  },
  dark: {
    card: "#141416",
    paper: "#ebe5d5",
    navy: "#132238",
    navyDeep: "#0d1829",
    cream: "#f2ede0",
    muted: "#5f6775",
    strap: "#151517",
    strapText: "#f2ede0"
  }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, t) => a + (b - a) * t;

const parseColor = (value, fallback) => {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return fallback;
    ctx.fillStyle = "#000000";
    ctx.fillStyle = value;
    const resolved = ctx.fillStyle;
    if (resolved.startsWith("#")) {
      const n = parseInt(resolved.slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    const parts = resolved.match(/[\d.]+/g);
    if (!parts || parts.length < 3) return fallback;
    return [Number(parts[0]) / 255, Number(parts[1]) / 255, Number(parts[2]) / 255];
  } catch {
    return fallback;
  }
};

const luminance = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
const toCss = (rgb, alpha = 1) =>
  `rgba(${Math.round(rgb[0] * 255)}, ${Math.round(rgb[1] * 255)}, ${Math.round(
    rgb[2] * 255
  )}, ${alpha})`;

const seeded = (start) => {
  let state = start >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const traceRoundedRect = (path, x, y, width, height, radius) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const k = r * 0.4477;
  path.moveTo(x + r, y);
  path.lineTo(x + width - r, y);
  path.bezierCurveTo(x + width - k, y, x + width, y + k, x + width, y + r);
  path.lineTo(x + width, y + height - r);
  path.bezierCurveTo(x + width, y + height - k, x + width - k, y + height, x + width - r, y + height);
  path.lineTo(x + r, y + height);
  path.bezierCurveTo(x + k, y + height, x, y + height - k, x, y + height - r);
  path.lineTo(x, y + r);
  path.bezierCurveTo(x, y + k, x + k, y, x + r, y);
};

const loadImage = (cache, url) => {
  if (!url) return Promise.resolve(null);
  const cached = cache.get(url);
  if (cached) return cached;
  const promise = new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
  cache.set(url, promise);
  return promise;
};

const loadFirst = async (cache, urls) => {
  for (const url of urls) {
    const img = await loadImage(cache, url);
    if (img) return img;
  }
  return null;
};

const cardLayout = (orientation, cornerRadius) => {
  const [width, height] = CARD_SIZES[orientation] || CARD_SIZES.portrait;
  const radius = mix(0.03, Math.min(width, height) * 0.2, clamp(cornerRadius, 0, 1));
  const slot = { width: 0.34, height: 0.07, y: height / 2 - 0.13 };
  const ringY = height / 2 - 0.055;
  return { width, height, radius, slot, ringY, hangY: ringY + RING_RADIUS };
};

const buildCardGeometry = (layout) => {
  const { width, height, radius, slot } = layout;
  const outline = new THREE.Shape();
  traceRoundedRect(
    outline,
    -width / 2 + BEVEL,
    -height / 2 + BEVEL,
    width - BEVEL * 2,
    height - BEVEL * 2,
    Math.max(radius - BEVEL, 0.005)
  );
  const hole = new THREE.Path();
  traceRoundedRect(
    hole,
    -slot.width / 2 - BEVEL,
    slot.y - slot.height / 2 - BEVEL,
    slot.width + BEVEL * 2,
    slot.height + BEVEL * 2,
    slot.height / 2 + BEVEL
  );
  outline.holes.push(hole);
  const body = new THREE.ExtrudeGeometry(outline, {
    depth: THICKNESS,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 5,
    curveSegments: 24
  });
  body.translate(0, 0, -THICKNESS / 2);
  const face = new THREE.ShapeGeometry(outline, 24);
  const position = face.getAttribute("position");
  const uv = face.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + width / 2) / width, (position.getY(i) + height / 2) / height);
  }
  uv.needsUpdate = true;
  return { body, face };
};

const buildClampGeometry = (width) => {
  const shape = new THREE.Shape();
  const w = width * 1.16;
  traceRoundedRect(shape, -w / 2 + 0.014, -CLAMP_BODY / 2 + 0.014, w - 0.028, CLAMP_BODY - 0.028, 0.024);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 6,
    curveSegments: 10
  });
  geometry.translate(0, 0, -0.01);
  return geometry;
};

const buildBandGeometry = (count) => {
  const columns = BAND_COLUMNS.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * columns * 2), 2));
  const index = [];
  for (let i = 0; i < count - 1; i++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = i * columns + c;
      index.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
  geometry.setIndex(index);
  return geometry;
};

const buildEnvironment = (renderer) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.035, 0.035, 0.04);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const materials = [];
  const panel = (intensity, position, scale, rotation = 0) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(intensity, intensity, intensity),
      side: THREE.DoubleSide
    });
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(scale[0], scale[1], 1);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(rotation);
    scene.add(mesh);
  };
  panel(2.6, [0, 4.5, 8], [9, 4]);
  panel(6, [-5.5, 0.5, 7], [0.9, 14]);
  panel(4, [5, -0.5, 8], [0.6, 14]);
  panel(3.5, [0, -1, 9], [24, 0.35], Math.PI / 3);
  panel(2.5, [1, 2.5, 9], [24, 0.2], Math.PI / 3);
  panel(1.4, [0, 6, -6], [12, 4]);
  panel(0.5, [0, -7, 1], [16, 6]);
  panel(0.9, [8, 0, -2], [4, 10]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.035);
  pmrem.dispose();
  geometry.dispose();
  materials.forEach((material) => material.dispose());
  return target;
};

const makeCanvasTexture = (canvas, anisotropy) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
};

const buildGrainTexture = () => {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const random = seeded(7);
  const field = Float32Array.from({ length: size * size }, () => random());
  const height = (x, y) => {
    let sum = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) sum += field[((y + j + size) % size) * size + ((x + i + size) % size)];
    }
    return (sum / 9) * 1.6;
  };
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = height((x - 1 + size) % size, y) - height((x + 1) % size, y);
      const ny = height(x, (y - 1 + size) % size) - height(x, (y + 1) % size);
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      image.data[i] = ((nx / length) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 7);
  return texture;
};

const buildWeaveTexture = () => {
  const size = 128;
  const threads = 8;
  const random = seeded(19);
  const fiber = Float32Array.from({ length: size * size }, () => random());
  const profile = (f) => Math.sqrt(Math.max(0, 1 - 4 * f * f));
  const height = (x, y) => {
    const px = ((x % size) + size) % size;
    const py = ((y % size) + size) % size;
    const u = (px / size) * threads;
    const v = (py / size) * threads;
    const cu = Math.floor(u);
    const cv = Math.floor(v);
    const fu = u - cu - 0.5;
    const fv = v - cv - 0.5;
    const lift = (cu + cv) % 2 === 0;
    const warp = profile(fu) * (0.55 + 0.45 * Math.cos(fv * Math.PI * (lift ? 1 : 0.6)));
    const weft = profile(fv) * (0.55 + 0.45 * Math.cos(fu * Math.PI * (lift ? 0.6 : 1)));
    return (lift ? Math.max(warp, weft * 0.7) : Math.max(weft, warp * 0.7)) + fiber[py * size + px] * 0.08;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (height(x - 1, y) - height(x + 1, y)) * 1.6;
      const ny = (height(x, y - 1) - height(x, y + 1)) * 1.6;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      data[i] = ((nx / length) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};

/* ============================================================
   Desain wajah kartu (canvas) — menggantikan frontImage/backImage
   ============================================================ */

const drawCover = (ctx, image, x, y, w, h) => {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(
    image,
    (image.width - sw) / 2,
    (image.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h
  );
};

const drawPaperBase = (ctx, w, h, palette) => {
  /* bingkai luar hitam matte */
  ctx.fillStyle = palette.card;
  ctx.fillRect(0, 0, w, h);

  /* insert kertas krem vintage */
  const pad = 28;
  ctx.save();
  ctx.beginPath();
  traceRoundedRectCtx(ctx, pad, pad, w - pad * 2, h - pad * 2, 26);
  ctx.clip();

  ctx.fillStyle = palette.paper;
  ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

  /* tekstur kertas halus */
  const rand = seeded(42);
  ctx.fillStyle = "rgba(19, 34, 56, 0.045)";
  for (let i = 0; i < 650; i++) {
    const rx = pad + rand() * (w - pad * 2);
    const ry = pad + rand() * (h - pad * 2);
    ctx.fillRect(rx, ry, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.restore();
};

/* helper teks super-tebal (fill + micro-stroke agar ekstra bold & tajam) */
const fillBoldText = (ctx, text, x, y, strokeW = 3) => {
  ctx.lineJoin = "round";
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
};

/* auto-fit ukuran font agar teks selalu proporsional & tak pernah meluber */
const fitBoldFont = (ctx, text, maxW, maxSize, minSize = 20, family = "Syne, sans-serif") => {
  let size = maxSize;
  ctx.font = `800 ${size}px ${family}`;
  while (ctx.measureText(text).width > maxW && size > minSize) {
    size -= 2;
    ctx.font = `800 ${size}px ${family}`;
  }
  return size;
};

const drawFront = (canvas, palette, photo) => {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  const pad = 28;

  drawPaperBase(ctx, w, h, palette);

  ctx.save();
  ctx.beginPath();
  traceRoundedRectCtx(ctx, pad, pad, w - pad * 2, h - pad * 2, 26);
  ctx.clip();

  /* grid teknis blueprint + titik simpul bulat ala alfari.my.id */
  ctx.strokeStyle = "rgba(19, 34, 56, 0.24)";
  ctx.lineWidth = 2;
  const gxList = [70, 390, 748, 952];
  const gyList = [175, 360, 620, 900, 1170];
  gxList.forEach((gx) => {
    ctx.beginPath();
    ctx.moveTo(gx, pad);
    ctx.lineTo(gx, h - 190);
    ctx.stroke();
  });
  gyList.forEach((gy) => {
    ctx.beginPath();
    ctx.moveTo(pad, gy);
    ctx.lineTo(w - pad, gy);
    ctx.stroke();
  });
  ctx.fillStyle = palette.navy;
  gxList.forEach((gx) => {
    gyList.forEach((gy) => {
      ctx.beginPath();
      ctx.arc(gx, gy, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  /* badge kiri-atas miring: BACKEND (auto-fit rapi dalam kotak) */
  ctx.save();
  ctx.translate(188, 118);
  ctx.rotate(-0.07);
  ctx.fillStyle = palette.navy;
  ctx.fillRect(-114, -30, 228, 60);
  ctx.fillStyle = palette.cream;
  ctx.textAlign = "center";
  fitBoldFont(ctx, "BACKEND", 190, 29, 18);
  fillBoldText(ctx, "BACKEND", 0, 10, 1.4);
  ctx.restore();

  /* aksen strip diagonal dipindahkan ke kanan-atas (menyeimbangkan badge BACKEND) */
  ctx.save();
  ctx.translate(806, 118);
  ctx.rotate(0.05);
  ctx.beginPath();
  ctx.rect(-108, -24, 216, 48);
  ctx.clip();
  ctx.fillStyle = palette.navy;
  ctx.fillRect(-108, -24, 216, 48);
  ctx.strokeStyle = palette.cream;
  ctx.lineWidth = 7;
  for (let sx = -130; sx < 140; sx += 22) {
    ctx.beginPath();
    ctx.moveTo(sx, 28);
    ctx.lineTo(sx + 24, -28);
    ctx.stroke();
  }
  ctx.restore();

  /* judul besar DENGVELOPER — condensed ekstra tebal & pas dengan margin grid */
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = palette.navy;
  ctx.scale(0.75, 1.32);
  fitBoldFont(ctx, "DENGVELOPER", (w - 136) / 0.75, 134, 60);
  fillBoldText(ctx, "DENGVELOPER", (w / 2) / 0.75, 252, 4);
  ctx.restore();

  /* panel foto di kiri-tengah dengan latar navy gelap bertekstur */
  const px = 70;
  const py = 372;
  const pw = 660;
  const ph = 815;
  ctx.save();
  ctx.beginPath();
  traceRoundedRectCtx(ctx, px, py, pw, ph, 10);
  ctx.clip();

  const seaGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
  seaGrad.addColorStop(0, "#1c3352");
  seaGrad.addColorStop(0.5, "#112238");
  seaGrad.addColorStop(1, "#0a1524");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(px, py, pw, ph);

  /* gelombang halus di latar foto */
  ctx.strokeStyle = "rgba(242, 237, 224, 0.08)";
  ctx.lineWidth = 4;
  for (let wy = py + 30; wy < py + ph; wy += 28) {
    ctx.beginPath();
    ctx.moveTo(px, wy);
    ctx.bezierCurveTo(px + pw * 0.3, wy - 14, px + pw * 0.7, wy + 14, px + pw, wy);
    ctx.stroke();
  }

  if (photo) {
    drawCover(ctx, photo, px, py, pw, ph);
    const scrim = ctx.createLinearGradient(0, py + ph - 200, 0, py + ph);
    scrim.addColorStop(0, "rgba(13, 24, 41, 0)");
    scrim.addColorStop(1, "rgba(13, 24, 41, 0.55)");
    ctx.fillStyle = scrim;
    ctx.fillRect(px, py + ph - 200, pw, 200);
  }
  ctx.restore();

  ctx.strokeStyle = palette.navy;
  ctx.lineWidth = 3;
  ctx.beginPath();
  traceRoundedRectCtx(ctx, px, py, pw, ph, 10);
  ctx.stroke();

  /* pita nama miring warna krem melintang di bagian bawah foto (auto-fit rapi) */
  ctx.save();
  ctx.translate(px + pw * 0.5, py + ph - 122);
  ctx.rotate(0.065);
  const bannerW = pw * 0.88;
  const bannerH = 82;
  ctx.fillStyle = palette.cream;
  ctx.shadowColor = "rgba(13, 24, 41, 0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = palette.navy;
  ctx.lineWidth = 3;
  ctx.strokeRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH);
  ctx.fillStyle = palette.navy;
  ctx.textAlign = "center";
  fitBoldFont(ctx, "AGUNG PANDU", bannerW - 56, 44, 24);
  fillBoldText(ctx, "AGUNG PANDU", 0, 15, 1.8);
  ctx.restore();

  /* teks vertikal di kolom kanan: ENGINEERING (auto-fit sesuai tinggi kolom) */
  ctx.save();
  ctx.translate(852, 780);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = palette.navy;
  ctx.textAlign = "center";
  fitBoldFont(ctx, "ENGINEERING", 720, 68, 36);
  fillBoldText(ctx, "ENGINEERING", 0, 22, 2.6);
  ctx.restore();

  /* footer navy miring di bagian bawah */
  ctx.fillStyle = palette.navy;
  ctx.beginPath();
  ctx.moveTo(pad, h - 226);
  ctx.lineTo(w - pad, h - 186);
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(pad, h - pad);
  ctx.closePath();
  ctx.fill();

  /* aksen cincin metalik di sudut kiri-bawah & kanan-bawah */
  const drawChromeLink = (cx, cy, r) => {
    ctx.save();
    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.4, "#8e99a8");
    grad.addColorStop(0.75, "#f5f7fa");
    grad.addColorStop(1, "#3b434f");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawChromeLink(68, h - 208, 72);
  drawChromeLink(w - 64, h - 140, 76);

  /* teks PORTFOLIO di kiri bawah (auto-fit agar tak menabrak kanan) */
  ctx.textAlign = "left";
  ctx.fillStyle = palette.cream;
  ctx.save();
  ctx.scale(0.82, 1.15);
  fitBoldFont(ctx, "PORTFOLIO", 450 / 0.82, 70, 40);
  fillBoldText(ctx, "PORTFOLIO", 98 / 0.82, (h - 76) / 1.15, 2.2);
  ctx.restore();

  /* motto "I'm still standing" di kanan bawah */
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(242, 237, 224, 0.92)";
  ctx.font = "700 28px 'Space Grotesk', sans-serif";
  ctx.fillText("I'm still", w - 134, h - 106);
  ctx.fillText("standing", w - 134, h - 72);

  ctx.restore();
};

/* traceRoundedRect pada 2D context */
function traceRoundedRectCtx(ctx, x, y, width, height, radius) {
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + width, y, radius);
}

const drawBack = (canvas, palette) => {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  const pad = 28;

  drawPaperBase(ctx, w, h, palette);

  ctx.save();
  ctx.beginPath();
  traceRoundedRectCtx(ctx, pad, pad, w - pad * 2, h - pad * 2, 26);
  ctx.clip();

  /* sudut kanan-atas berstrip diagonal navy */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w - 230, pad);
  ctx.lineTo(w - pad, pad);
  ctx.lineTo(w - pad, 240);
  ctx.closePath();
  ctx.fillStyle = palette.navy;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 10;
  for (let s = w - 260; s < w + 80; s += 28) {
    ctx.beginPath();
    ctx.moveTo(s, pad);
    ctx.lineTo(s + 180, 240);
    ctx.stroke();
  }
  ctx.restore();

  /* label SCAN HERE miring di kiri atas + bar garis miring (auto-fit pas lebar bar) */
  ctx.save();
  ctx.translate(225, 134);
  ctx.rotate(0.05);
  ctx.fillStyle = palette.navy;
  ctx.textAlign = "center";
  fitBoldFont(ctx, "SCAN HERE", 296, 44, 26);
  fillBoldText(ctx, "SCAN HERE", 0, 8, 1.8);
  /* bar garis miring di bawah SCAN HERE */
  ctx.beginPath();
  ctx.rect(-154, 22, 308, 26);
  ctx.clip();
  ctx.fillStyle = palette.navy;
  for (let sx = -180; sx < 180; sx += 34) {
    ctx.beginPath();
    ctx.moveTo(sx, 48);
    ctx.lineTo(sx + 18, 22);
    ctx.lineTo(sx + 34, 22);
    ctx.lineTo(sx + 16, 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  /* blok tengah deep navy untuk QR + CONNECT OUR SOSMED */
  ctx.save();
  ctx.translate(w * 0.41, h * 0.52);
  ctx.rotate(0.065);
  const bx = -305;
  const by = -360;
  const bw = 610;
  const bh = 720;

  ctx.fillStyle = palette.navy;
  ctx.beginPath();
  traceRoundedRectCtx(ctx, bx, by, bw, bh, 14);
  ctx.fill();

  /* 5 strip jajar genjang krem di sisi kiri panel navy */
  ctx.fillStyle = palette.paper;
  for (let k = 0; k < 5; k++) {
    const sy = by + 95 + k * 64;
    ctx.beginPath();
    ctx.moveTo(bx - 10, sy + 32);
    ctx.lineTo(bx + 54, sy);
    ctx.lineTo(bx + 54, sy + 28);
    ctx.lineTo(bx - 10, sy + 60);
    ctx.closePath();
    ctx.fill();
  }

  /* teks CONNECT OUR — SOSMED — (auto-fit lega di atas QR) */
  ctx.textAlign = "center";
  ctx.fillStyle = palette.cream;
  fitBoldFont(ctx, "CONNECT OUR", 435, 38, 24);
  fillBoldText(ctx, "CONNECT OUR", 22, by + 104, 1.4);
  ctx.font = "700 30px 'Space Grotesk', sans-serif";
  ctx.fillText("— SOSMED —", 22, by + 150);

  /* QR code krem-di-atas-navy yang tajam dengan 3 finder square */
  const qrSize = 416;
  const qrX = 22 - qrSize / 2;
  const qrY = by + 200;
  const cells = 17;
  const cell = qrSize / cells;
  const drawFinder = (r0, c0) => {
    ctx.fillStyle = palette.cream;
    ctx.fillRect(qrX + c0 * cell, qrY + r0 * cell, cell * 5, cell * 5);
    ctx.fillStyle = palette.navy;
    ctx.fillRect(qrX + (c0 + 1) * cell, qrY + (r0 + 1) * cell, cell * 3, cell * 3);
    ctx.fillStyle = palette.cream;
    ctx.fillRect(qrX + (c0 + 2) * cell, qrY + (r0 + 2) * cell, cell, cell);
  };
  const rand = seeded(2026);
  ctx.fillStyle = palette.cream;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTL = r < 6 && c < 6;
      const inTR = r < 6 && c >= cells - 6;
      const inBL = r >= cells - 6 && c < 6;
      if (!inTL && !inTR && !inBL && rand() > 0.45) {
        ctx.fillRect(qrX + c * cell + 1, qrY + r * cell + 1, cell - 2, cell - 2);
      }
    }
  }
  drawFinder(0, 0);
  drawFinder(0, cells - 5);
  drawFinder(cells - 5, 0);
  ctx.restore();

  /* pita vertikal deep navy di tepi kanan: ENGINEERING (auto-fit pas pita) */
  ctx.save();
  ctx.translate(w - 118, h * 0.56);
  ctx.rotate(0.065);
  ctx.fillStyle = palette.navy;
  ctx.fillRect(-58, -420, 116, 840);
  /* dua garis miring krem di puncak pita */
  ctx.fillStyle = palette.cream;
  ctx.fillRect(-32, -390, 64, 12);
  ctx.fillRect(-32, -366, 64, 12);
  /* teks vertikal top-to-bottom */
  ctx.rotate(Math.PI / 2);
  ctx.textAlign = "center";
  fitBoldFont(ctx, "ENGINEERING", 650, 50, 30);
  fillBoldText(ctx, "ENGINEERING", 30, 16, 1.8);
  ctx.restore();

  /* ornamen geometris halus di sudut kiri-bawah */
  ctx.strokeStyle = palette.navy;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(pad + 18, h - 140, 96, -Math.PI * 0.5, Math.PI * 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pad + 18, h - 140, 68, -Math.PI * 0.5, Math.PI * 0.15);
  ctx.stroke();

  /* pita nama miring deep navy di bagian bawah (auto-fit rapi) */
  ctx.save();
  ctx.translate(w * 0.48, h - 156);
  ctx.rotate(0.065);
  ctx.fillStyle = palette.navy;
  ctx.fillRect(-355, -72, 710, 144);
  ctx.strokeStyle = palette.cream;
  ctx.lineWidth = 2;
  ctx.strokeRect(-341, -58, 682, 116);
  ctx.textAlign = "center";
  ctx.fillStyle = palette.cream;
  fitBoldFont(ctx, "AGUNG PANDU", 580, 40, 24);
  fillBoldText(ctx, "AGUNG PANDU", 0, -4, 1.4);
  ctx.font = "600 26px 'Space Grotesk', sans-serif";
  ctx.fillStyle = "rgba(242, 237, 224, 0.88)";
  ctx.fillText("— Backend Mentor —", 0, 36);
  ctx.restore();

  ctx.restore();
};

/* ============================================================
   Strap matte black dengan monogram bulat "AP" + "Agung Pandu"
   (menyerupai strap alfari.my.id)
   ============================================================ */

const paintStrap = (canvas, color, textColor) => {
  const across = 192;
  const along = across * 3.1;
  canvas.width = across;
  canvas.height = along;
  const ctx = canvas.getContext("2d");
  if (!ctx) return along / across;

  ctx.fillStyle = toCss(color);
  ctx.fillRect(0, 0, across, along);

  const ink = luminance(color) > 0.5 ? [0, 0, 0] : [1, 1, 1];
  ctx.fillStyle = toCss(ink, 0.05);
  for (let y = 0; y < along; y += 4) ctx.fillRect(0, y, across, 1);

  /* jahitan tepi halus */
  ctx.fillStyle = toCss(ink, 0.18);
  for (let y = 0; y < along; y += 14) {
    ctx.fillRect(across * 0.08, y, 2, 8);
    ctx.fillRect(across * 0.92 - 2, y, 2, 8);
  }

  /* ikon lingkaran AP + teks "Agung Pandu" berulang di sepanjang strap */
  ctx.save();
  ctx.translate(across / 2, along / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = textColor || "#f2ede0";
  ctx.strokeStyle = textColor || "#f2ede0";
  ctx.lineWidth = 4;

  /* lingkaran monogram di sisi kiri teks */
  ctx.beginPath();
  ctx.arc(-150, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "800 20px Syne, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("AP", -150, 1);

  /* nama Agung Pandu */
  ctx.textAlign = "left";
  ctx.font = "700 34px 'Space Grotesk', sans-serif";
  ctx.fillText("Agung Pandu", -108, 2);
  ctx.restore();

  return along / across;
};

/* ============================================================
   SIMULASI FISIKA — tali elastis + kartu rigid-body
   ============================================================ */

const createSimulation = () => {
  const vectors = () => Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
  return {
    nodes: vectors(),
    previous: vectors(),
    velocities: vectors(),
    lengths: new Float64Array(JOINTS),
    impulses: new Float64Array(JOINTS),
    rest: 1,
    anchor: new THREE.Vector3(),
    body: {
      position: new THREE.Vector3(),
      previous: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      previousQuaternion: new THREE.Quaternion(),
      angular: new THREE.Vector3(),
      mass: 1,
      inverseInertia: new THREE.Vector3(1, 1, 1),
      hang: new THREE.Vector3()
    },
    grab: null,
    turn: 0,
    twist: 0,
    twistRaw: 0,
    calm: 0
  };
};

const scratch = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
  e: new THREE.Vector3(),
  f: new THREE.Vector3(),
  g: new THREE.Vector3(),
  pin: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  r: new THREE.Quaternion()
};

const applyInverseInertia = (body, vector, out) => {
  scratch.r.copy(body.quaternion).invert();
  out.copy(vector).applyQuaternion(scratch.r);
  out.set(out.x * body.inverseInertia.x, out.y * body.inverseInertia.y, out.z * body.inverseInertia.z);
  return out.applyQuaternion(body.quaternion);
};

const rotateBody = (q, w) => {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  q.x += 0.5 * (w.x * qw + w.y * qz - w.z * qy);
  q.y += 0.5 * (w.y * qw + w.z * qx - w.x * qz);
  q.z += 0.5 * (w.z * qw + w.x * qy - w.y * qx);
  q.w += 0.5 * (-w.x * qx - w.y * qy - w.z * qz);
  q.normalize();
};

const bodyWeight = (body, r, normal) => {
  const rn = scratch.c.crossVectors(r, normal);
  return 1 / body.mass + rn.dot(applyInverseInertia(body, rn, scratch.d));
};

const pushBody = (body, r, impulse) => {
  body.position.addScaledVector(impulse, 1 / body.mass);
  rotateBody(body.quaternion, applyInverseInertia(body, scratch.e.crossVectors(r, impulse), scratch.f));
};

const solveSegment = (sim, i, h, physics) => {
  const { nodes, body } = sim;
  const a = nodes[i];
  const wa = i === 0 ? 0 : NODE_WEIGHT;
  const last = i === JOINTS - 1;
  const r = scratch.g;
  let b = nodes[i + 1];
  if (last) {
    r.copy(body.hang).applyQuaternion(body.quaternion);
    b = scratch.b.copy(body.position).add(r);
  }
  const delta = scratch.a.subVectors(b, a);
  const length = delta.length();
  const stretch = length - sim.rest;
  if (stretch <= 0 || length < 1e-9) return;
  const normal = delta.divideScalar(length);
  const wb = last ? bodyWeight(body, r, normal) : NODE_WEIGHT;
  const rate = (length - sim.lengths[i]) / h;
  const tension =
    physics.hold * Math.tanh((physics.stiffness * stretch) / physics.hold) +
    physics.spring * stretch +
    physics.bandDamping * Math.max(0, rate);
  const room = tension * h * h - sim.impulses[i];
  if (room <= 0) return;
  const lambda = Math.min(stretch / (wa + wb), room);
  sim.impulses[i] += lambda;
  if (wa) a.addScaledVector(normal, lambda * wa);
  if (last) pushBody(body, r, normal.multiplyScalar(-lambda));
  else b.addScaledVector(normal, -lambda * wb);
};

const solvePin = (body, grab, target) => {
  const r = scratch.g.copy(grab.local).applyQuaternion(body.quaternion);
  const delta = scratch.a.copy(target).sub(body.position).sub(r);
  const distance = delta.length();
  if (distance < 1e-9) return;
  const normal = delta.divideScalar(distance);
  const lambda = distance / bodyWeight(body, r, normal);
  pushBody(body, r, normal.multiplyScalar(lambda));
};

const placeHanging = (sim, layout, intro) => {
  const { nodes, previous, velocities, body, anchor } = sim;
  nodes[0].copy(anchor);
  for (let i = 1; i <= JOINTS; i++) {
    nodes[i].copy(nodes[i - 1]);
    if (intro) nodes[i].x += sim.rest;
    else nodes[i].y -= sim.rest;
  }
  body.quaternion.identity();
  if (intro) body.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  body.hang.set(0, layout.hangY, 0);
  const offset = scratch.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[JOINTS]).sub(offset);
  body.previous.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0);
  body.angular.set(0, 0, 0);
  for (let i = 0; i <= JOINTS; i++) {
    previous[i].copy(nodes[i]);
    velocities[i].set(0, 0, 0);
  }
  sim.lengths.fill(sim.rest);
  sim.turn = 0;
  sim.twist = 0;
  sim.twistRaw = 0;
  sim.calm = 0;
};

const configureSimulation = (sim, layout, length) => {
  sim.rest = length / JOINTS;
  const { width, height } = layout;
  const body = sim.body;
  const t = THICKNESS + BEVEL * 2;
  body.mass = 1;
  body.inverseInertia.set(
    12 / (height * height + t * t),
    12 / (width * width + t * t),
    12 / (width * width + height * height)
  );
  body.hang.set(0, layout.hangY, 0);
};

const stepSimulation = (sim, dt, physics, time) => {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
  const h = dt / steps;
  const { nodes, previous, velocities, body } = sim;
  const windX = physics.breeze * (Math.sin(time * 0.53) * 0.7 + Math.sin(time * 1.31 + 1.7) * 0.3) * 3;
  const windZ = physics.breeze * Math.sin(time * 0.37 + 0.6) * 2;
  const grab = sim.grab;
  const pin = scratch.pin;
  const nodeDrag = Math.exp(-physics.nodeDrag * h);
  const linearDrag = Math.exp(-physics.linearDrag * h);
  const angularDrag = Math.exp(-physics.angularDrag * h);

  for (let s = 0; s < steps; s++) {
    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i];
      v.y -= physics.gravity * h;
      v.x += windX * h;
      v.z += windZ * h;
      previous[i].copy(nodes[i]);
      nodes[i].addScaledVector(v, h);
    }

    body.previous.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    if (grab) {
      const turn = scratch.q.copy(grab.rotation).multiply(scratch.r.copy(q).invert());
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const torque = scratch.a.set(turn.x, turn.y, turn.z).multiplyScalar(2 * physics.grip);
      torque.addScaledVector(body.angular, -physics.gripDamping);
      body.angular.addScaledVector(applyInverseInertia(body, torque, scratch.b), h);
    }
    const up = scratch.a.set(0, 1, 0).applyQuaternion(q);
    const front = scratch.b.set(-up.x * up.z, -up.y * up.z, 1 - up.z * up.z);
    if (front.lengthSq() > 1e-3) {
      const facing = scratch.d.set(0, 0, 1).applyQuaternion(q);
      const raw = Math.atan2(scratch.e.crossVectors(front, facing).dot(up), front.dot(facing));
      let turned = raw - sim.twistRaw;
      if (turned > Math.PI) turned -= Math.PI * 2;
      else if (turned < -Math.PI) turned += Math.PI * 2;
      sim.twist += turned;
      sim.twistRaw = raw;
    }
    if (!grab) {
      const spin = body.angular.dot(up);
      body.angular.addScaledVector(up, (physics.twist * (sim.turn - sim.twist) - physics.twistDamping * spin) * h);
    }
    body.velocity.y -= physics.gravity * h;
    body.velocity.x += windX * 0.35 * h;
    body.velocity.z += windZ * 0.35 * h;
    body.position.addScaledVector(body.velocity, h);
    rotateBody(body.quaternion, scratch.f.copy(body.angular).multiplyScalar(h));

    sim.impulses.fill(0);
    if (grab) pin.lerpVectors(grab.from, grab.target, (s + 1) / steps);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      for (let i = 0; i < JOINTS; i++) solveSegment(sim, i, h, physics);
      if (grab) solvePin(body, grab, pin);
    }

    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(nodeDrag);
      v.multiplyScalar(1 / (1 + physics.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = scratch.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));

    const normal = scratch.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const across = body.velocity.dot(normal);
    const along = scratch.b.copy(body.velocity).addScaledVector(normal, -across);
    along.multiplyScalar(1 / (1 + physics.air * along.length() * h));
    body.velocity
      .copy(along)
      .addScaledVector(normal, across / (1 + physics.broadside * Math.abs(across) * h))
      .multiplyScalar(linearDrag);
    body.angular.multiplyScalar(angularDrag / (1 + physics.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);

    nodes[JOINTS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < JOINTS; i++) sim.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }

  if (grab) grab.from.copy(grab.target);

  let energy = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < JOINTS; i++) energy += velocities[i].lengthSq() * 0.05;
  sim.calm = energy < 2e-4 ? sim.calm + dt : 0;
};

/* ============================================================
   KOMPONEN UTAMA
   ============================================================ */

const Lanyard = () => {
  const containerRef = useRef(null);
  const settingsRef = useRef(null);
  const applyRef = useRef(null);

  const { theme } = useTheme();
  const palette = PALETTES[theme] || PALETTES.light;

  /* kertas mode responsif (≤1023px): tali memanjang agar kartu
     menggantung lebih rendah — persis seperti referensi alfari */
  const [compact, setCompact] = useState(
    () => window.matchMedia("(max-width: 1023.98px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023.98px)");
    const onChange = (e) => setCompact(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  settingsRef.current = {
    cardColor: palette.card,
    strapColor: palette.strap,
    palette,
    orientation: "portrait",
    finish: "glossy",
    cornerRadius: 0.22,
    size: 0.62,
    anchor: "center",
    strapLength: compact ? 0.8 : 0.55,
    strapWidth: 0.95,
    metal: "silver",
    gravity: 1,
    damping: 0.5,
    elasticity: 0.7,
    breeze: 0.3,
    interactive: true,
    intro: true
  };

  useEffect(() => {
    applyRef.current?.();
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch {
      return undefined;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    const canvas = renderer.domElement;
    canvas.className = "lanyard-canvas";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const scene = new THREE.Scene();
    const environment = buildEnvironment(renderer);
    scene.environment = environment.texture;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(-2.5, 4, 6);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.35);
    fillLight.position.set(3, -1, 4);
    scene.add(keyLight, fillLight);

    const imageCache = new Map();
    const images = { front: null };
    const frontCanvas = document.createElement("canvas");
    const backCanvas = document.createElement("canvas");
    const strapCanvas = document.createElement("canvas");
    const frontTexture = makeCanvasTexture(frontCanvas, anisotropy);
    const backTexture = makeCanvasTexture(backCanvas, anisotropy);
    const strapTexture = makeCanvasTexture(strapCanvas, anisotropy);
    strapTexture.wrapS = THREE.ClampToEdgeWrapping;
    strapTexture.wrapT = THREE.RepeatWrapping;
    const grain = buildGrainTexture();
    const weave = buildWeaveTexture();

    const finishCur = { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 };

    const frontMaterial = new THREE.MeshPhysicalMaterial({
      map: frontTexture,
      normalMap: grain,
      normalScale: new THREE.Vector2(0.06, 0.06)
    });
    const backMaterial = new THREE.MeshPhysicalMaterial({
      map: backTexture,
      normalMap: grain,
      normalScale: new THREE.Vector2(0.06, 0.06)
    });
    const edgeMaterial = new THREE.MeshPhysicalMaterial();
    const metalMaterial = new THREE.MeshStandardMaterial({ metalness: 1 });
    const bandMaterial = new THREE.MeshPhysicalMaterial({
      map: strapTexture,
      normalMap: weave,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.68,
      sheen: 1,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0.32, 0.32, 0.34),
      side: THREE.DoubleSide
    });

    const cardGroup = new THREE.Group();
    const bodyMesh = new THREE.Mesh(undefined, edgeMaterial);
    const frontMesh = new THREE.Mesh(undefined, frontMaterial);
    const backMesh = new THREE.Mesh(undefined, backMaterial);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 18, 72), metalMaterial);
    ring.rotation.y = Math.PI / 2 - 0.7;
    cardGroup.add(bodyMesh, frontMesh, backMesh, ring);
    scene.add(cardGroup);

    const bandGeometry = buildBandGeometry(SAMPLES);
    const band = new THREE.Mesh(bandGeometry, bandMaterial);
    band.frustumCulled = false;
    scene.add(band);

    const clampGroup = new THREE.Group();
    const clampMesh = new THREE.Mesh(buildClampGeometry(STRAP_WIDTH), metalMaterial);
    clampMesh.position.y = EYELET_RADIUS + CLAMP_BODY / 2 - 0.004;
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(EYELET_RADIUS, 0.0105, 14, 40), metalMaterial);
    clampGroup.add(clampMesh, eyelet);
    scene.add(clampGroup);

    const sim = createSimulation();
    const controls = [];
    const mouth = new THREE.Vector3();
    const tuck = new THREE.Vector3();
    const curve = new THREE.CatmullRomCurve3(controls, false, "centripetal");
    const view = { width: 1, height: 1 };
    let layout = cardLayout("portrait", 0.22);
    let applied = {};
    let strapScale = STRAP_WIDTH;
    let tileRatio = 2;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let visible = true;
    let alive = true;
    let placed = false;
    let hovering = false;
    let press = null;
    let imageToken = 0;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const paintFaces = () => {
      const s = settingsRef.current;
      const width = FACE_WIDTH;
      const height = Math.round((FACE_WIDTH * layout.height) / layout.width);
      if (frontCanvas.width !== width || frontCanvas.height !== height) {
        frontCanvas.width = width;
        frontCanvas.height = height;
        backCanvas.width = width;
        backCanvas.height = height;
        frontTexture.dispose();
        backTexture.dispose();
      }
      drawFront(frontCanvas, s.palette, images.front);
      drawBack(backCanvas, s.palette);
      frontTexture.needsUpdate = true;
      backTexture.needsUpdate = true;
      start();
    };

    const repaintStrap = () => {
      const s = settingsRef.current;
      tileRatio = paintStrap(
        strapCanvas,
        parseColor(s.strapColor, [0.13, 0.11, 0.08]),
        s.palette?.strapText
      );
      weave.repeat.set(2, 2 * tileRatio);
      strapTexture.dispose();
      strapTexture.needsUpdate = true;
      start();
    };

    const frameView = () => {
      const s = settingsRef.current;
      const aspect = view.width / view.height;
      let viewHeight = layout.height / clamp(s.size, 0.15, 0.9);
      const minimumWidth = layout.width / 0.72;
      if (viewHeight * aspect < minimumWidth) viewHeight = minimumWidth / aspect;
      const viewWidth = viewHeight * aspect;
      camera.aspect = aspect;
      camera.position.set(0, 0, viewHeight / 2 / Math.tan((FOV * Math.PI) / 360));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const anchorX = ((ANCHORS[s.anchor] ?? 0.5) - 0.5) * viewWidth;
      const anchorY = viewHeight / 2 + 0.2;
      const cardTop = viewHeight / 2 - viewHeight * mix(0.12, 0.42, clamp(s.strapLength, 0, 1));
      const hangTop = cardTop + (layout.hangY - layout.height / 2);
      sim.anchor.set(anchorX, anchorY, 0);
      configureSimulation(sim, layout, anchorY - hangTop);
      sim.nodes[0].copy(sim.anchor);
      sim.previous[0].copy(sim.anchor);
    };

    const apply = () => {
      const s = settingsRef.current;
      const layoutKey = `${s.orientation}|${s.cornerRadius}`;
      if (layoutKey !== applied.layoutKey) {
        layout = cardLayout(s.orientation, s.cornerRadius);
        const geometry = buildCardGeometry(layout);
        bodyMesh.geometry?.dispose();
        frontMesh.geometry?.dispose();
        backMesh.geometry?.dispose();
        bodyMesh.geometry = geometry.body;
        frontMesh.geometry = geometry.face;
        backMesh.geometry = geometry.face.clone();
        frontMesh.position.z = THICKNESS / 2 + BEVEL + 0.0006;
        backMesh.rotation.y = Math.PI;
        backMesh.position.z = -(THICKNESS / 2 + BEVEL + 0.0006);
        ring.position.set(0, layout.ringY, 0);
        applied.framingKey = "";
      }
      const framingKey = `${layoutKey}|${s.size}|${s.strapLength}|${view.width}|${view.height}`;
      if (framingKey !== applied.framingKey) {
        frameView();
        if (!placed) {
          placeHanging(sim, layout, s.intro && !reducedMotion);
          placed = true;
        } else if (layoutKey !== applied.layoutKey) {
          placeHanging(sim, layout, false);
        }
      }

      const imageKey = "portrait";
      if (imageKey !== applied.imageKey) {
        const token = ++imageToken;
        loadFirst(imageCache, ["/images/portrait.jpg", "/images/portrait.svg"]).then((photo) => {
          if (!alive || token !== imageToken) return;
          images.front = photo;
          paintFaces();
        });
      }
      const faceKey = `${layoutKey}|${s.cardColor}`;
      if (faceKey !== applied.faceKey) paintFaces();
      if (s.strapColor !== applied.strapColor) repaintStrap();

      const card = parseColor(s.cardColor, [1, 1, 1]);
      [frontMaterial, backMaterial].forEach((material) => {
        material.roughness = finishCur.roughness;
        material.metalness = finishCur.metalness;
        material.clearcoat = finishCur.clearcoat;
        material.clearcoatRoughness = finishCur.clearcoatRoughness;
      });
      edgeMaterial.color.setRGB(card[0] * 0.92, card[1] * 0.92, card[2] * 0.92);
      edgeMaterial.roughness = Math.min(finishCur.roughness, 0.35);
      edgeMaterial.metalness = finishCur.metalness;
      edgeMaterial.clearcoat = 1;
      edgeMaterial.clearcoatRoughness = 0.08;
      const metalLook = METALS[s.metal] || METALS.silver;
      metalMaterial.color.set(metalLook.color);
      metalMaterial.roughness = metalLook.roughness;
      strapScale = STRAP_WIDTH * clamp(s.strapWidth, 0.4, 2);
      if (strapScale !== applied.strapScale) {
        clampMesh.geometry?.dispose();
        clampMesh.geometry = buildClampGeometry(strapScale);
      }
      canvas.style.touchAction = s.interactive ? "pan-y" : "auto";

      applied = {
        layoutKey,
        framingKey,
        imageKey,
        faceKey,
        strapColor: s.strapColor,
        strapScale
      };
      start();
    };

    const points = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
    const sides = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
    const bends = BAND_BEND.map((angle) => [Math.cos(angle), Math.sin(angle)]);
    const work = {
      tangent: new THREE.Vector3(),
      toCamera: new THREE.Vector3(),
      basis: new THREE.Matrix4(),
      up: new THREE.Vector3(),
      across: new THREE.Vector3(),
      facing: new THREE.Vector3(),
      end: new THREE.Vector3()
    };

    const updateBand = () => {
      const hang = sim.nodes[JOINTS];
      const reach = EYELET_RADIUS + CLAMP_BODY + 0.05;
      let guide = JOINTS - 1;
      while (guide > 0 && sim.nodes[guide].distanceTo(hang) < reach * 1.1) guide--;
      const axis = work.up.subVectors(sim.nodes[guide], hang);
      if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).applyQuaternion(sim.body.quaternion);
      axis.normalize();
      mouth.copy(hang).addScaledVector(axis, reach);
      tuck.copy(hang).addScaledVector(axis, EYELET_RADIUS + CLAMP_BODY * 0.35);
      controls.length = 0;
      for (let i = 0; i <= guide; i++) controls.push(sim.nodes[i]);
      controls.push(mouth, tuck);
      curve.updateArcLengths();
      for (let i = 0; i < SAMPLES; i++) curve.getPointAt(i / (SAMPLES - 1), points[i]);
      const length = curve.getLength();
      const held = 1 - mouth.distanceTo(tuck) / Math.max(length, 0.001);
      const position = bandGeometry.getAttribute("position");
      const normal = bandGeometry.getAttribute("normal");
      const uv = bandGeometry.getAttribute("uv");
      const columns = BAND_COLUMNS.length;
      const restLength = sim.rest * JOINTS;
      const repeats = restLength / (strapScale * tileRatio);
      const width = strapScale / Math.pow(Math.max(1, length / Math.max(restLength, 0.001)), 0.35);
      const { tangent, toCamera, across, facing } = work;
      for (let i = 0; i < SAMPLES; i++) {
        tangent.subVectors(points[Math.min(SAMPLES - 1, i + 1)], points[Math.max(0, i - 1)]);
        if (tangent.lengthSq() < 1e-12) tangent.set(0, -1, 0);
        tangent.normalize();
        toCamera.subVectors(camera.position, points[i]).normalize();
        const side = sides[i].crossVectors(toCamera, tangent);
        if (side.lengthSq() < 1e-10) side.copy(i > 0 ? sides[i - 1] : scratch.a.set(1, 0, 0));
        side.normalize();
        if (i > 0 && side.dot(sides[i - 1]) < 0) side.negate();
        const angle = -sim.twist * Math.pow(Math.min(1, i / (SAMPLES - 1) / held), 1.3);
        facing.crossVectors(tangent, side);
        across.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(facing, Math.sin(angle));
        facing.crossVectors(tangent, across);
        const p = points[i];
        const v = (1 - i / (SAMPLES - 1)) * repeats;
        for (let c = 0; c < columns; c++) {
          const k = i * columns + c;
          const offset = (BAND_COLUMNS[c] - 0.5) * width;
          const [bendCos, bendSin] = bends[c];
          position.setXYZ(
            k,
            p.x + across.x * offset,
            p.y + across.y * offset,
            p.z + across.z * offset
          );
          normal.setXYZ(
            k,
            facing.x * bendCos + across.x * bendSin,
            facing.y * bendCos + across.y * bendSin,
            facing.z * bendCos + across.z * bendSin
          );
          uv.setXY(k, BAND_COLUMNS[c], v);
        }
      }
      work.end.copy(across);
      position.needsUpdate = true;
      normal.needsUpdate = true;
      uv.needsUpdate = true;

      across.copy(work.end).addScaledVector(axis, -work.end.dot(axis)).normalize();
      facing.crossVectors(across, axis).normalize();
      work.basis.makeBasis(across, axis, facing);
      clampGroup.quaternion.setFromRotationMatrix(work.basis);
      clampGroup.position.copy(hang);
    };

    const render = () => {
      cardGroup.position.copy(sim.body.position);
      cardGroup.quaternion.copy(sim.body.quaternion);
      updateBand();
      renderer.render(scene, camera);
    };

    const physics = () => {
      const s = settingsRef.current;
      const gravity = 40 * clamp(s.gravity, 0, 3);
      const weight = Math.max(gravity, 20);
      const springy = clamp(s.elasticity, 0, 1);
      const settle = clamp(s.damping, 0, 1);
      return {
        gravity,
        hold: weight * mix(2.2, 5.5, springy),
        stiffness: weight * 10 * JOINTS,
        spring: weight * mix(0.1, 0.4, springy) * JOINTS,
        bandDamping: weight * mix(0.3, 0.08, springy) * JOINTS,
        linearDrag: 0.25 * Math.pow(16, settle),
        angularDrag: 0.5 * Math.pow(12, settle),
        air: 0.15,
        broadside: 0.5,
        spinAir: 0.03,
        nodeDrag: 2,
        nodeAir: 0.2,
        twist: 30,
        twistDamping: 3,
        grip: 40,
        gripDamping: 6,
        breeze: reducedMotion ? 0 : clamp(s.breeze, 0, 1)
      };
    };

    const tick = (now) => {
      raf = 0;
      if (!alive) return;
      const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
      last = now;
      time += dt;
      const current = physics();
      stepSimulation(sim, dt, current, time);
      const body = sim.body;
      if (!Number.isFinite(body.position.x + body.position.y + body.position.z + body.quaternion.w)) {
        sim.grab = null;
        placeHanging(sim, layout, false);
      }
      render();
      const resting = sim.calm > 1.2 && !sim.grab && current.breeze === 0;
      if (visible && !resting) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || !visible || !alive) return;
      sim.calm = 0;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const toPointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointer, camera);
    };

    const pickCard = () => {
      cardGroup.updateMatrixWorld();
      const hits = raycaster.intersectObjects([bodyMesh, frontMesh, backMesh], false);
      return hits[0] || null;
    };

    const setCursor = (value) => {
      if (canvas.style.cursor !== value) canvas.style.cursor = value;
    };

    const flip = (point) => {
      const body = sim.body;
      const up = scratch.a.set(0, 1, 0).applyQuaternion(body.quaternion);
      let direction = sim.turn > 0 ? -1 : 1;
      if (sim.turn === 0) {
        const away = scratch.c.subVectors(point, camera.position).normalize();
        direction =
          scratch.b.subVectors(point, body.position).cross(away).dot(up) < 0 ? -1 : 1;
      }
      sim.turn = sim.turn === 0 ? Math.PI * direction : 0;
      body.angular.addScaledVector(up, FLIP_SPIN * direction);
    };

    const onPointerDown = (event) => {
      if (!settingsRef.current.interactive || event.button > 0) return;
      toPointer(event);
      const hit = pickCard();
      if (!hit) return;
      sim.grab = {
        local: hit.point
          .clone()
          .sub(sim.body.position)
          .applyQuaternion(sim.body.quaternion.clone().invert()),
        rotation: sim.body.quaternion.clone(),
        reach: hit.distance,
        from: hit.point.clone(),
        target: hit.point.clone()
      };
      press = {
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        point: hit.point.clone()
      };
      canvas.setPointerCapture?.(event.pointerId);
      setCursor("grabbing");
      event.preventDefault();
      start();
    };

    const onPointerMove = (event) => {
      if (!settingsRef.current.interactive) return;
      toPointer(event);
      if (sim.grab) {
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) press = null;
        raycaster.ray.at(sim.grab.reach, sim.grab.target);
        start();
        return;
      }
      if (event.pointerType === "touch") return;
      hovering = !!pickCard();
      setCursor(hovering ? "grab" : "");
    };

    const onPointerUp = (event) => {
      if (!sim.grab) return;
      sim.grab = null;
      if (press && event.type === "pointerup" && performance.now() - press.time < 450) {
        flip(press.point);
      }
      press = null;
      canvas.releasePointerCapture?.(event.pointerId);
      setCursor(hovering && event.pointerType !== "touch" ? "grab" : "");
      start();
    };

    const onTouchStart = (event) => {
      if (!settingsRef.current.interactive || event.touches.length !== 1) return;
      toPointer(event.touches[0]);
      if (pickCard()) event.preventDefault();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("lostpointercapture", onPointerUp);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });

    const resize = () => {
      view.width = Math.max(1, container.clientWidth);
      view.height = Math.max(1, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(view.width, view.height, false);
      apply();
      render();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    intersectionObserver.observe(container);
    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    applyRef.current = apply;

    /* repaint setelah font web siap */
    document.fonts?.ready?.then(() => {
      if (alive) {
        paintFaces();
        repaintStrap();
      }
    });

    resize();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      applyRef.current = null;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("lostpointercapture", onPointerUp);
      canvas.removeEventListener("touchstart", onTouchStart);
      [bodyMesh, frontMesh, backMesh, ring, clampMesh, eyelet, band].forEach((mesh) =>
        mesh.geometry?.dispose()
      );
      [frontMaterial, backMaterial, edgeMaterial, metalMaterial, bandMaterial].forEach((material) =>
        material.dispose()
      );
      [frontTexture, backTexture, strapTexture, grain, weave].forEach((texture) =>
        texture.dispose()
      );
      environment.dispose();
      renderer.dispose();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }, []);

  return <div ref={containerRef} className="lanyard3d" />;
};

export default Lanyard;

import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTexture(maxAnisotropy: number, isHorizontal: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  if (isHorizontal) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 246, 512, 6);
    ctx.fillRect(0, 260, 512, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 22, 512, 6);
    ctx.fillRect(0, 484, 512, 6);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    for (let x = 16; x < 512; x += 64) {
      ctx.fillRect(x, 134, 34, 5);
      ctx.fillRect(x, 372, 34, 5);
    }
  } else {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(246, 0, 6, 512);
    ctx.fillRect(260, 0, 6, 512);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(22, 0, 6, 512);
    ctx.fillRect(484, 0, 6, 512);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(134, y, 5, 34);
      ctx.fillRect(372, y, 5, 34);
    }
  }

  return finalizeColorTexture(canvas, isHorizontal ? 42 : 1, isHorizontal ? 1 : 42, maxAnisotropy);
}

export function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#1f242d';
  ctx.fillRect(0, 0, 512, 512);

  // Edge stripes
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 18, 512, 10);
  ctx.fillRect(0, 484, 512, 10);

  // Dashed runway centerline
  for (let x = 20; x < 512; x += 96) {
    ctx.fillRect(x, 248, 56, 16);
  }
  return finalizeColorTexture(canvas, 6, 1, maxAnisotropy);
}

export function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#7c8491';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#5e6673';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  for (let i = 0; i < 1200; i++) {
    const shade = 110 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  return finalizeColorTexture(canvas, 76, 76, maxAnisotropy);
}

export function createBuildingFacadeTexture(
  style: 'skyscraper' | 'commercial' | 'residential' | 'warehouse',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);

  if (style === 'skyscraper') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 8; col++) {
        const lit = Math.random() > 0.42;
        ctx.fillStyle = lit
          ? Math.random() > 0.25
            ? '#7dd3fc'
            : '#fde68a'
          : '#0f172a';
        ctx.fillRect(col * 32 + 5, row * 16 + 3, 22, 10);
      }
    }
    return finalizeColorTexture(canvas, 2, 4, maxAnisotropy);
  }

  if (style === 'warehouse') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? '#3f4b5b' : '#526074';
      ctx.fillRect(x, 0, 14, 256);
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(40, 140, 176, 116);
    return finalizeColorTexture(canvas, 2, 1, maxAnisotropy);
  }

  if (style === 'residential') {
    ctx.fillStyle = '#d6c7b2';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(col * 64 + 14, row * 42 + 10, 36, 24);
        ctx.fillStyle = Math.random() > 0.5 ? '#bae6fd' : '#fed7aa';
        ctx.fillRect(col * 64 + 17, row * 42 + 13, 30, 18);
      }
    }
    return finalizeColorTexture(canvas, 2, 2, maxAnisotropy);
  }

  ctx.fillStyle = '#8b5e4b';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillStyle = row === 7 ? '#fef08a' : Math.random() > 0.35 ? '#93c5fd' : '#1e293b';
      ctx.fillRect(col * 42 + 7, row * 32 + 6, 28, 20);
    }
  }
  return finalizeColorTexture(canvas, 2, 2, maxAnisotropy);
}

export function createSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#e4ca96';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const shade = Math.random() > 0.5 ? '#d6b87f' : '#eedab0';
    ctx.fillStyle = shade;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finalizeColorTexture(canvas, 18, 65, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

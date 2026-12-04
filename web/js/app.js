/* global MiuraCore, MiuraSTL */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const ui = {
    theta: $('theta'), alpha: $('alpha'), a: $('edgeA'), b: $('edgeB'), light: $('light'),
    thetaOut: $('thetaOut'), alphaOut: $('alphaOut'), aOut: $('aOut'), bOut: $('bOut'), lightOut: $('lightOut'),
    readout: $('readout'), fold: $('foldCanvas'), plot: $('poissonCanvas'), animate: $('animate')
  };
  let running = true;
  let phaseDirection = 1;

  function values() {
    return {
      theta: Number(ui.theta.value), alpha: Number(ui.alpha.value),
      a: Number(ui.a.value), b: Number(ui.b.value), light: Number(ui.light.value) / 100
    };
  }

  function project(x, y, z, cx, cy, scale) {
    const xx = x * 0.88 - y * 0.32;
    const yy = -z * 0.92 - y * 0.20 + x * 0.04;
    return [cx + xx * scale, cy + yy * scale];
  }

  function sheetPoints(v) {
    const k = MiuraCore.kinematics(v.a, v.b, v.alpha, v.theta);
    const cols = 16;
    const rows = 10;
    const pts = [];
    const widthFlat = cols * v.b;
    const heightFlat = rows * v.a * Math.sin(v.alpha * Math.PI / 180);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const zig = (i + j) % 2 ? -1 : 1;
        const x0 = i * v.b + (j % 2) * v.b * 0.5 - widthFlat * 0.5;
        const y0 = j * v.a * Math.sin(v.alpha * Math.PI / 180) - heightFlat * 0.5;
        const x = x0 * k.ratioY;
        const y = y0 * k.ratioX;
        const z = zig * k.H * (0.7 + 0.3 * Math.sin(i * 0.7));
        pts.push({ i, j, x, y, z, lum: Math.max(0, Math.min(1, v.light * (0.45 + 0.55 * (z / Math.max(1e-9, k.H) + 1) / 2))) });
      }
    }
    return { pts, cols, rows, k };
  }

  function drawFolding() {
    const v = values();
    const canvas = ui.fold;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createRadialGradient(canvas.width * .5, canvas.height * .55, 20, canvas.width * .5, canvas.height * .55, 390);
    gradient.addColorStop(0, `rgba(255,190,76,${0.22 * v.light})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const sheet = sheetPoints(v);
    const at = (i, j) => sheet.pts[j * (sheet.cols + 1) + i];
    const scale = 3.5;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + 20;
    for (let j = 0; j < sheet.rows; j++) {
      for (let i = 0; i < sheet.cols; i++) {
        const p = [at(i,j), at(i+1,j), at(i+1,j+1), at(i,j+1)];
        const q = p.map(s => project(s.x, s.y, s.z, cx, cy, scale));
        const lum = p.reduce((sum, s) => sum + s.lum, 0) / 4;
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        for (let n = 1; n < 4; n++) ctx.lineTo(q[n][0], q[n][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(${Math.round(80 + 175*lum)},${Math.round(72 + 128*lum)},${Math.round(55 + 40*lum)},0.68)`;
        ctx.fill();
        ctx.strokeStyle = (i + j) % 2 ? 'rgba(70,145,255,.78)' : 'rgba(255,92,105,.82)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#dfe7ff';
    ctx.font = '15px ui-monospace, monospace';
    ctx.fillText(`θ=${v.theta}°  α=${v.alpha}°  H=${sheet.k.H.toFixed(2)}mm  ν=${sheet.k.nu.toFixed(3)}`, 18, 28);
    ctx.fillStyle = '#9aa6c4';
    ctx.fillText('red/blue crease tint = mountain/valley scoring families; brightness = idealized LED backlight transmission', 18, canvas.height - 18);
  }

  function drawPoisson() {
    const v = values();
    const canvas = ui.plot;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pad = 42;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;
    ctx.strokeStyle = '#4a5576';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, pad); ctx.lineTo(pad, pad+h); ctx.lineTo(pad+w, pad+h); ctx.stroke();
    ctx.fillStyle = '#9aa6c4';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText('0°', pad - 4, pad + h + 22);
    ctx.fillText('90°', pad + w - 14, pad + h + 22);
    ctx.fillText('ν', 14, pad + 6);
    let minNu = Infinity;
    const samples = [];
    for (let i = 0; i <= 90; i++) {
      const k = MiuraCore.kinematics(v.a, v.b, v.alpha, i);
      samples.push(k.nu);
      minNu = Math.min(minNu, k.nu);
    }
    minNu = Math.min(minNu, -0.05);
    function xy(i, nu) {
      return [pad + (i / 90) * w, pad + h - (nu / minNu) * h];
    }
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    samples.forEach((nu, i) => {
      const p = xy(i, nu);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    });
    ctx.stroke();
    const nuNow = MiuraCore.kinematics(v.a, v.b, v.alpha, v.theta).nu;
    const p = xy(v.theta, nuNow);
    ctx.fillStyle = '#62a7ff';
    ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#edf1ff';
    ctx.fillText(`ν(θ)=-cos²θ tan²α, current ${nuNow.toFixed(4)}`, pad + 12, pad + 18);
  }

  function updateReadout() {
    const v = values();
    const k = MiuraCore.kinematics(v.a, v.b, v.alpha, v.theta);
    const kaw = MiuraCore.verifyKawasaki(v.alpha);
    ui.readout.innerHTML = [
      ['Kawasaki alternating sums', `${kaw.even.toFixed(6)}° / ${kaw.odd.toFixed(6)}°`],
      ['Lx expansion ratio', k.ratioX.toFixed(5)],
      ['Ly expansion ratio', k.ratioY.toFixed(5)],
      ['Unit cell X × Y', `${k.unitCellX.toFixed(2)} × ${k.unitCellY.toFixed(2)} mm`],
      ['Out-of-plane height H', `${k.H.toFixed(2)} mm`],
      ['Poisson ratio ν', k.nu.toFixed(5)]
    ].map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join('');
  }

  function render() {
    ui.thetaOut.value = `${ui.theta.value}°`;
    ui.alphaOut.value = `${ui.alpha.value}°`;
    ui.aOut.value = `${ui.a.value} mm`;
    ui.bOut.value = `${ui.b.value} mm`;
    ui.lightOut.value = `${ui.light.value}%`;
    updateReadout();
    drawFolding();
    drawPoisson();
  }

  function tick() {
    if (running) {
      const next = Number(ui.theta.value) + phaseDirection * 0.35;
      if (next >= 90 || next <= 0) phaseDirection *= -1;
      ui.theta.value = String(Math.max(0, Math.min(90, next)));
      render();
    }
    requestAnimationFrame(tick);
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  for (const el of [ui.theta, ui.alpha, ui.a, ui.b, ui.light]) el.addEventListener('input', render);
  ui.animate.addEventListener('click', () => {
    running = !running;
    ui.animate.textContent = running ? 'Pause folding animation' : 'Resume folding animation';
  });
  $('exportStl').addEventListener('click', () => {
    const mesh = MiuraSTL.pleatedShell({});
    download(MiuraSTL.encodeBinary(mesh, 'miura-pleated-shade'), 'miura-pleated-shade.stl');
  });
  $('exportSvg').addEventListener('click', () => {
    const v = values();
    const svg = MiuraCore.creaseSvg(v.a, v.b, v.alpha, 6, 5);
    download(new Blob([svg], { type: 'image/svg+xml' }), 'miura-crease-pattern.svg');
  });

  render();
  requestAnimationFrame(tick);
}());

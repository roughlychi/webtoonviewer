/* 마우스를 따라다니는 배경 그라데이션 */

// Smooth wavy mouse-following iridescent gradient (no dots)
const hoverGlowLayer = document.getElementById('canvas-hover-glow');
if (hoverGlowLayer) {
  let targetX = -999, targetY = -999;
  let g1x = -999, g1y = -999;
  let g2x = -999, g2y = -999;
  let g3x = -999, g3y = -999;
  let glowRaf = 0;

  function stepWavyGlow(now) {
    glowRaf = 0;
    const t = (now || performance.now()) * 0.0014;
    if (g1x < -500) {
      g1x = g2x = g3x = targetX;
      g1y = g2y = g3y = targetY;
    } else {
      const tx1 = targetX + Math.sin(t) * 65;
      const ty1 = targetY + Math.cos(t * 0.85) * 45;
      const tx2 = targetX + Math.cos(t * 0.75 + 2.1) * 90;
      const ty2 = targetY + Math.sin(t * 0.95 + 1.2) * 70;
      const tx3 = targetX + Math.sin(t * 0.6 + 4.2) * 110;
      const ty3 = targetY + Math.cos(t * 0.7 + 3.4) * 60;

      g1x += (tx1 - g1x) * 0.14;
      g1y += (ty1 - g1y) * 0.14;
      g2x += (tx2 - g2x) * 0.09;
      g2y += (ty2 - g2y) * 0.09;
      g3x += (tx3 - g3x) * 0.06;
      g3y += (ty3 - g3y) * 0.06;
    }

    hoverGlowLayer.style.setProperty('--gx1', g1x.toFixed(1) + 'px');
    hoverGlowLayer.style.setProperty('--gy1', g1y.toFixed(1) + 'px');
    hoverGlowLayer.style.setProperty('--gx2', g2x.toFixed(1) + 'px');
    hoverGlowLayer.style.setProperty('--gy2', g2y.toFixed(1) + 'px');
    hoverGlowLayer.style.setProperty('--gx3', g3x.toFixed(1) + 'px');
    hoverGlowLayer.style.setProperty('--gy3', g3y.toFixed(1) + 'px');

    if (Math.abs(targetX - g3x) > 1.5 || Math.abs(targetY - g3y) > 1.5) {
      glowRaf = requestAnimationFrame(stepWavyGlow);
    }
  }

  document.addEventListener('pointermove', function (e) {
    targetX = e.clientX;
    targetY = e.clientY;
    hoverGlowLayer.classList.remove('opacity-0');
    hoverGlowLayer.classList.add('opacity-100');
    if (!glowRaf) {
      glowRaf = requestAnimationFrame(stepWavyGlow);
    }
  });

  document.addEventListener('pointerleave', function () {
    hoverGlowLayer.classList.remove('opacity-100');
    hoverGlowLayer.classList.add('opacity-0');
  });
}

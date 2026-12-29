/* 확대/축소 동기화 */

const grid = document.getElementById('columns-grid');

// Browser zoom sync (keeps fixed header unzoomed and column headers aligned)
let zoomScale = 1.0;

const baseDpr = window.devicePixelRatio || 1;
function getBrowserZoom() {
  const dprRatio = (window.devicePixelRatio || 1) / baseDpr;
  const vvScale = window.visualViewport ? window.visualViewport.scale : 1;
  return dprRatio * vvScale;
}

export function applyZoom(nextScale) {
  zoomScale = Math.max(0.5, Math.min(2.0, Math.round(nextScale * 10) / 10));
  grid.style.transform = zoomScale === 1 ? '' : 'scale(' + zoomScale + ')';
  const browserScale = getBrowserZoom();
  const effectiveZoom = zoomScale * browserScale;
  document.documentElement.style.setProperty('--browser-zoom', String(browserScale));
  document.documentElement.style.setProperty('--inv-browser-zoom', String(1 / browserScale));
  document.documentElement.style.setProperty('--grid-zoom', String(zoomScale));
  document.documentElement.style.setProperty('--effective-zoom', String(effectiveZoom));
  document.documentElement.style.setProperty('--inv-zoom', String(1 / effectiveZoom));
}

window.addEventListener('resize', function () {
  applyZoom(zoomScale);
});

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', function () {
    applyZoom(zoomScale);
  });
}

export function stepZoom(delta) {
  applyZoom(zoomScale + delta);
}

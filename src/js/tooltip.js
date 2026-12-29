/* 이미지 파일명 툴팁 */
import { isDragging } from './drag.js';

const grid = document.getElementById('columns-grid');

// Cursor-following immediate image filename tooltip
const imgTooltip = document.getElementById('img-hover-tooltip');
let lastPointerX = -999;
let lastPointerY = -999;

function updateImageTooltip(targetEl, clientX, clientY) {
  if (!imgTooltip || isDragging()) {
    if (imgTooltip) imgTooltip.setAttribute('hidden', '');
    return;
  }
  const item = targetEl && targetEl.closest ? targetEl.closest('.col-img-item') : null;
  if (!item || !item.dataset.imgName) {
    imgTooltip.setAttribute('hidden', '');
    return;
  }
  if (imgTooltip.textContent !== item.dataset.imgName) {
    imgTooltip.textContent = item.dataset.imgName;
  }
  imgTooltip.removeAttribute('hidden');
  const tipRect = imgTooltip.getBoundingClientRect();
  let x = clientX + 14;
  let y = clientY + 14;
  if (x + tipRect.width > window.innerWidth - 8) {
    x = Math.max(8, clientX - tipRect.width - 12);
  }
  if (y + tipRect.height > window.innerHeight - 8) {
    y = Math.max(8, clientY - tipRect.height - 12);
  }
  imgTooltip.style.left = x + 'px';
  imgTooltip.style.top = y + 'px';
}

document.addEventListener('pointermove', function (e) {
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  updateImageTooltip(e.target, e.clientX, e.clientY);
});

document.addEventListener('pointerleave', function () {
  lastPointerX = -999;
  lastPointerY = -999;
  if (imgTooltip) imgTooltip.setAttribute('hidden', '');
});

grid.addEventListener('scroll', function () {
  if (lastPointerX < 0 || lastPointerY < 0) return;
  updateImageTooltip(document.elementFromPoint(lastPointerX, lastPointerY), lastPointerX, lastPointerY);
}, true);

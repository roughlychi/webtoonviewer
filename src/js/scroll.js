/* 휠 스크롤 동기화, 맨 위/아래 이동 버튼 */
import { stepZoom } from './zoom.js';

const grid = document.getElementById('columns-grid');

document.addEventListener('wheel', function (e) {
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 0.1 : -0.1);
    return;
  }

  if (e.target.closest('#fixed-top-bar')) {
    if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      e.preventDefault();
    }
    return;
  }

  if (!e.target.closest('#studio-canvas')) return;

  const stacks = Array.from(grid.querySelectorAll('.col-strip-stack'));
  if (!stacks.length) return;

  if (e.shiftKey) {
    const hoveredCol = e.target.closest('.webtoon-col');
    if (!hoveredCol) return;
    const hoveredStack = hoveredCol.querySelector('.col-strip-stack');
    if (!hoveredStack) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    hoveredStack.scrollTop += delta;
    return;
  }

  if (Math.abs(e.deltaY) > 0) {
    e.preventDefault();
    stacks.forEach(function (stack) {
      stack.scrollTop += e.deltaY;
    });
  }
}, { passive: false });

// Top & Bottom smooth scroll motion buttons (scroll column strips only)
const btnScrollTop = document.getElementById('btn-scroll-top');
const btnScrollBottom = document.getElementById('btn-scroll-bottom');

if (btnScrollTop) {
  btnScrollTop.addEventListener('click', function () {
    Array.from(grid.querySelectorAll('.col-strip-stack')).forEach(function (stack) {
      stack.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

if (btnScrollBottom) {
  btnScrollBottom.addEventListener('click', function () {
    Array.from(grid.querySelectorAll('.col-strip-stack')).forEach(function (stack) {
      stack.scrollTo({ top: stack.scrollHeight, behavior: 'smooth' });
    });
  });
}

/* 컬럼 헤더 드래그로 순서 변경 */
import { reorderColumns } from './state.js';

const grid = document.getElementById('columns-grid');

// Click-and-drag the column header ("Column 001") to reorder smoothly
let dragState = null;

grid.addEventListener('pointerdown', function (e) {
  if (e.button !== 0) return;
  if (e.target.closest('button, a, input')) return;
  const header = e.target.closest('.col-drag-header');
  if (!header) return;
  const col = header.closest('.webtoon-col');
  if (!col) return;

  e.preventDefault();
  const rect = col.getBoundingClientRect();
  dragState = {
    col: col,
    startX: e.clientX,
    origLeft: rect.left,
    width: rect.width,
    lastSwapAt: 0
  };
  col.classList.add('is-dragging');
  if (header.setPointerCapture) {
    try { header.setPointerCapture(e.pointerId); } catch { /* 포인터 캡처를 지원하지 않으면 무시 */ }
  }
});

window.addEventListener('pointermove', function (e) {
  if (!dragState) return;
  const col = dragState.col;
  const offsetBefore = col.offsetLeft;
  const dx = e.clientX - dragState.startX;
  col.style.transform = 'translate3d(' + dx + 'px, 0, 0)';

  const now = Date.now();
  if (now - dragState.lastSwapAt < 140) return;

  const draggedCenterX = dragState.origLeft + dragState.width / 2 + dx;
  const visibleCols = Array.from(grid.querySelectorAll('.webtoon-col'));
  const myIdx = visibleCols.indexOf(col);

  let swapTarget = null;
  let insertAfter = false;

  if (myIdx > 0) {
    const prev = visibleCols[myIdx - 1];
    const prevRect = prev.getBoundingClientRect();
    if (draggedCenterX < prevRect.left + prevRect.width * 0.45) {
      swapTarget = prev;
      insertAfter = false;
    }
  }
  if (!swapTarget && myIdx < visibleCols.length - 1) {
    const next = visibleCols[myIdx + 1];
    const nextRect = next.getBoundingClientRect();
    if (draggedCenterX > nextRect.left + nextRect.width * 0.55) {
      swapTarget = next;
      insertAfter = true;
    }
  }

  if (swapTarget) {
    const siblings = visibleCols.filter(function (c) { return c !== col; });
    const firstRects = new Map();
    siblings.forEach(function (s) { firstRects.set(s, s.getBoundingClientRect()); });

    if (insertAfter) {
      grid.insertBefore(col, swapTarget.nextElementSibling);
    } else {
      grid.insertBefore(col, swapTarget);
    }

    const offsetDelta = col.offsetLeft - offsetBefore;
    dragState.startX += offsetDelta;
    dragState.origLeft += offsetDelta;
    const updatedDx = e.clientX - dragState.startX;
    col.style.transform = 'translate3d(' + updatedDx + 'px, 0, 0)';
    dragState.lastSwapAt = now;

    siblings.forEach(function (s) {
      const first = firstRects.get(s);
      const last = s.getBoundingClientRect();
      const sdx = first.left - last.left;
      if (sdx !== 0) {
        s.style.transition = 'none';
        s.style.transform = 'translate3d(' + sdx + 'px, 0, 0)';
        s.offsetHeight;
        s.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
        s.style.transform = '';
      }
    });
  }
});

function endDrag() {
  if (!dragState) return;
  const col = dragState.col;
  dragState = null;
  col.classList.remove('is-dragging');
  col.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
  col.style.transform = '';
  setTimeout(function () {
    col.style.transition = '';
  }, 210);

  // Sync reordered DOM back to active slot's columns array
  const orderedCols = Array.from(grid.querySelectorAll('.webtoon-col'));
  reorderColumns(orderedCols.map(function (c) {
    return c.getAttribute('data-col-uid');
  }));
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

export function isDragging() {
  return dragState !== null;
}

/* 컬럼 렌더링, 개수 조절, 이미지 불러오기, 삭제 */
import {
  MIN_COLUMNS, MAX_COLUMNS, clampColumnCount, getActiveSlot,
  setColumnCount, removeColumn, setColumnImages, setColumnScroll
} from './state.js';
import { renderSlotTabs } from './slots.js';

const grid = document.getElementById('columns-grid');
const imageLoader = document.getElementById('col-image-loader');
const pillCount = document.getElementById('pill-col-count');
const pillDec = document.getElementById('pill-col-dec');
const pillInc = document.getElementById('pill-col-inc');

function getColumnHeaderTitle(colData) {
  if (colData.images && colData.images.length > 0) {
    const topImg = colData.images[0];
    if (topImg.name) return topImg.name;
    if (topImg.src) {
      const parts = topImg.src.split('/');
      return parts[parts.length - 1] || 'Empty column';
    }
  }
  return 'Empty column';
}

function createColumnElement(colData, canDelete) {
  const section = document.createElement('section');
  section.setAttribute('data-col-uid', colData.uid);
  section.className = 'webtoon-col relative group flex flex-col select-none';

  // Column header row: left = draggable filename title, right = Load images & Trash buttons
  const headerRow = document.createElement('div');
  headerRow.className = 'col-header-row relative z-20 flex items-center justify-between gap-2 min-h-[28px]';

  const headerTitleText = getColumnHeaderTitle(colData);
  const headerBar = document.createElement('div');
  headerBar.className = 'col-drag-header min-w-0 inline-flex items-center gap-0 group-hover:gap-1.5 h-7 px-2 rounded-lg text-[11.5px] font-medium text-air-muted dark:text-dark-air-muted group-hover:text-black dark:group-hover:text-white group-hover:bg-air-recessed/45 dark:group-hover:bg-dark-air-recessed/45 cursor-grab active:cursor-grabbing transition-all duration-150';
  headerBar.title = headerTitleText + ' — Drag to reorder column';
  headerBar.innerHTML =
    '<span class="material-symbols-outlined text-[14px] max-w-0 opacity-0 overflow-hidden group-hover:max-w-[18px] group-hover:opacity-100 transition-all duration-150 shrink-0" aria-hidden="true">drag_indicator</span>' +
    '<span class="col-label-text truncate"></span>';
  headerBar.querySelector('.col-label-text').textContent = headerTitleText;

  const headerActions = document.createElement('div');
  headerActions.className = 'col-header-actions inline-flex items-center gap-0.5 shrink-0 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto hover:opacity-100 hover:pointer-events-auto transition-opacity duration-150';

  const loadBtn = document.createElement('button');
  loadBtn.type = 'button';
  loadBtn.className = 'col-load-images-btn w-7 h-7 rounded-full inline-flex items-center justify-center text-black dark:text-white hover:bg-air-recessed/45 dark:hover:bg-dark-air-recessed/45 transition-colors';
  loadBtn.setAttribute('aria-label', 'Load images');
  loadBtn.title = 'Load images';
  loadBtn.innerHTML = '<span class="material-symbols-outlined text-[17px]" aria-hidden="true">add_photo_alternate</span>';

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.disabled = !canDelete;
  delBtn.className = 'col-delete-btn w-7 h-7 rounded-full inline-flex items-center justify-center text-black dark:text-white hover:bg-air-recessed/45 dark:hover:bg-dark-air-recessed/45 disabled:opacity-30 disabled:pointer-events-none transition-colors';
  delBtn.setAttribute('aria-label', 'Delete column');
  delBtn.title = 'Delete column';
  delBtn.innerHTML = '<span class="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>';

  headerActions.appendChild(loadBtn);
  headerActions.appendChild(delBtn);

  headerRow.appendChild(headerBar);
  headerRow.appendChild(headerActions);

  const stack = document.createElement('div');
  stack.className = 'col-strip-stack strip-scroll flex flex-col gap-0 border border-air-border dark:border-dark-air-border rounded-none overflow-y-auto overflow-x-hidden bg-air-surface dark:bg-dark-air-surface shadow-[0_2px_14px_rgba(31,32,36,0.05)]';

  if (colData.images && colData.images.length > 0) {
    colData.images.forEach(function (imgInfo) {
      const imgWrap = document.createElement('div');
      imgWrap.className = 'col-img-item w-full shrink-0';
      imgWrap.dataset.imgName = imgInfo.name || (imgInfo.src ? imgInfo.src.split('/').pop() : '') || imgInfo.alt || 'Image';

      const img = document.createElement('img');
      img.src = imgInfo.src;
      img.alt = imgInfo.alt || 'Webtoon panel';
      img.className = 'w-full h-auto block object-cover pointer-events-none select-none';

      imgWrap.appendChild(img);
      stack.appendChild(imgWrap);
    });
  } else {
    const emptyState = document.createElement('div');
    emptyState.className = 'flex-1 min-h-0 w-full flex flex-col items-center justify-center p-6 text-center bg-air-surface dark:bg-dark-air-surface overflow-hidden';
    emptyState.innerHTML =
      '<div class="flex flex-col items-center justify-center gap-3 whitespace-nowrap origin-center col-empty-content">' +
        '<div class="w-11 h-11 rounded-full stitch-soft-badge flex items-center justify-center text-air-accent dark:text-dark-air-accent shrink-0">' +
          '<span class="material-symbols-outlined text-[20px]" aria-hidden="true">add_photo_alternate</span>' +
        '</div>' +
        '<div class="flex flex-col gap-1">' +
          '<span class="text-[13px] font-medium text-air-ink dark:text-dark-air-ink whitespace-nowrap">Empty column</span>' +
          '<span class="text-[12px] text-air-muted dark:text-dark-air-muted whitespace-nowrap">Load vertical images to view</span>' +
        '</div>' +
        '<button type="button" class="col-load-images-btn px-3.5 py-1.5 rounded-full bg-air-recessed dark:bg-dark-air-recessed hover:bg-air-border/60 dark:hover:bg-dark-air-border text-[12px] font-medium text-air-ink dark:text-dark-air-ink whitespace-nowrap transition-colors">Load images</button>' +
      '</div>';
    stack.appendChild(emptyState);
  }

  stack.addEventListener('scroll', function () {
    setColumnScroll(colData, stack.scrollTop);
  });
  if (colData.scrollTop) {
    requestAnimationFrame(function () {
      stack.scrollTop = colData.scrollTop;
    });
  }

  section.appendChild(headerRow);
  section.appendChild(stack);
  return section;
}

export function renderActiveColumns() {
  const slot = getActiveSlot();
  const count = clampColumnCount(slot.columns.length);

  grid.innerHTML = '';
  const canDelete = slot.columns.length > 1;
  slot.columns.forEach(function (colData) {
    grid.appendChild(createColumnElement(colData, canDelete));
  });

  pillCount.textContent = String(count);
  pillDec.disabled = count <= MIN_COLUMNS;
  pillInc.disabled = count >= MAX_COLUMNS;

  renderSlotTabs();
}

function updateColumns(n) {
  setColumnCount(n);
  renderActiveColumns();
}

// Per-column load images and delete handlers
let pendingLoadUid = null;

grid.addEventListener('click', function (e) {
  const loadBtn = e.target.closest('.col-load-images-btn');
  const delBtn = e.target.closest('.col-delete-btn');
  const col = e.target.closest('.webtoon-col');
  if (!col) return;
  const uid = col.getAttribute('data-col-uid');

  if (loadBtn) {
    pendingLoadUid = uid;
    imageLoader.value = '';
    imageLoader.click();
  } else if (delBtn) {
    if (removeColumn(uid)) renderActiveColumns();
  }
});

imageLoader.addEventListener('change', function () {
  if (!pendingLoadUid || !imageLoader.files || !imageLoader.files.length) return;
  if (setColumnImages(pendingLoadUid, imageLoader.files)) renderActiveColumns();
  pendingLoadUid = null;
});

pillDec.addEventListener('click', function () { updateColumns(getActiveSlot().columns.length - 1); });
pillInc.addEventListener('click', function () { updateColumns(getActiveSlot().columns.length + 1); });

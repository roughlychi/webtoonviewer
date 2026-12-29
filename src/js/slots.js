/* 슬롯(탭) 렌더링, 이름 변경, 전환, 생성, 삭제 */
import {
  getSlots, getActiveSlotId, setActiveSlot, addSlot, renameSlot, removeSlot
} from './state.js';

const slotTabsList = document.getElementById('slot-tabs-list');
const btnAddSlot = document.getElementById('btn-add-slot');

// 컬럼 모듈과의 순환 참조를 피하기 위해 main.js 에서 주입받는다
let onSlotChange = function () {};
export function setSlotChangeHandler(handler) {
  onSlotChange = handler;
}

function startRenameSlot(slot, titleSpan) {
  const mirror = document.createElement('span');
  mirror.className = 'invisible fixed -top-[9999px] left-0 whitespace-pre text-[13px] font-medium pointer-events-none';
  mirror.textContent = slot.name || ' ';
  document.body.appendChild(mirror);

  const measure = function (val) {
    mirror.textContent = val || ' ';
    return Math.max(36, Math.ceil(mirror.getBoundingClientRect().width) + 2);
  };

  const input = document.createElement('input');
  input.type = 'text';
  input.value = slot.name;
  input.style.width = measure(slot.name) + 'px';
  input.className = 'h-6 p-0 m-0 bg-transparent border-0 border-b border-air-accent dark:border-dark-air-accent rounded-none text-[13px] font-medium text-air-ink dark:text-dark-air-ink focus:outline-none text-center';
  titleSpan.replaceWith(input);
  input.focus();
  input.select();

  input.addEventListener('input', function () {
    input.style.width = measure(input.value) + 'px';
    syncActiveSlotPill();
  });

  let committed = false;
  function commit(save) {
    if (committed) return;
    committed = true;
    mirror.remove();
    if (save) renameSlot(slot, input.value);
    renderSlotTabs();
  }

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      commit(false);
    }
  });
  input.addEventListener('blur', function () { commit(true); });
}

let prevActivePillRect = null;
export function renderSlotTabs() {
  const existingActive = slotTabsList.querySelector('[data-active-tab="true"]');
  if (existingActive) {
    prevActivePillRect = { left: existingActive.offsetLeft, width: existingActive.offsetWidth };
  }
  slotTabsList.innerHTML = '';

  const activePill = document.createElement('div');
  activePill.id = 'slot-active-pill';
  activePill.setAttribute('aria-hidden', 'true');
  activePill.className = 'absolute top-1 left-0 h-8 rounded-full bg-air-surface dark:bg-dark-air-surface shadow-sm pointer-events-none z-0';
  slotTabsList.appendChild(activePill);

  let activeTabEl = null;
  getSlots().forEach(function (slot) {
    const isActive = slot.id === getActiveSlotId();
    const tabWrap = document.createElement('div');
    tabWrap.setAttribute('data-active-tab', isActive ? 'true' : 'false');
    tabWrap.className = isActive
      ? 'relative z-10 inline-flex items-center gap-1.5 h-8 pl-4 pr-1.5 rounded-full text-air-ink dark:text-dark-air-ink shrink-0 transition-colors'
      : 'relative z-10 inline-flex items-center gap-1.5 h-8 pl-4 pr-1.5 rounded-full text-air-muted dark:text-dark-air-muted hover:text-air-ink dark:hover:text-dark-air-ink shrink-0 transition-colors';
    if (isActive) activeTabEl = tabWrap;

    const switchBtn = document.createElement('button');
    switchBtn.type = 'button';
    switchBtn.setAttribute('role', 'tab');
    switchBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    switchBtn.title = 'Double-click to rename slot';
    switchBtn.className = 'inline-flex items-center px-1.5 text-[13px] font-medium whitespace-nowrap';

    const titleSpan = document.createElement('span');
    titleSpan.textContent = slot.name;

    switchBtn.appendChild(titleSpan);

    switchBtn.addEventListener('click', function () {
      if (slot.id !== getActiveSlotId()) switchToSlot(slot.id);
    });
    switchBtn.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      startRenameSlot(slot, titleSpan);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Delete ' + slot.name);
    closeBtn.title = 'Close slot';
    closeBtn.disabled = getSlots().length <= 1;
    closeBtn.className = 'w-6 h-6 rounded-full inline-flex items-center justify-center text-air-muted dark:text-dark-air-muted hover:bg-air-recessed dark:hover:bg-dark-air-recessed hover:text-air-ink dark:hover:text-dark-air-ink disabled:opacity-25 disabled:pointer-events-none transition-colors';
    closeBtn.innerHTML = '<span class="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>';
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      deleteSlot(slot.id);
    });

    tabWrap.appendChild(switchBtn);
    tabWrap.appendChild(closeBtn);
    slotTabsList.appendChild(tabWrap);
  });

  if (activeTabEl) {
    const targetLeft = activeTabEl.offsetLeft;
    const targetWidth = activeTabEl.offsetWidth;
    if (!prevActivePillRect) {
      snapPill(activePill, targetLeft, targetWidth);
    } else if (prevActivePillRect.left !== targetLeft || prevActivePillRect.width !== targetWidth) {
      snapPill(activePill, prevActivePillRect.left, prevActivePillRect.width);
      placePill(activePill, targetLeft, targetWidth);
    } else {
      placePill(activePill, targetLeft, targetWidth);
    }
  }
}

function placePill(pill, left, width) {
  pill.style.width = width + 'px';
  pill.style.transform = 'translateX(' + left + 'px)';
}

// 애니메이션 없이 즉시 위치 지정
function snapPill(pill, left, width) {
  pill.style.transition = 'none';
  placePill(pill, left, width);
  pill.offsetWidth; // 강제 리플로우
  pill.style.transition = '';
}

function syncActiveSlotPill() {
  const activePill = document.getElementById('slot-active-pill');
  const activeTabEl = slotTabsList.querySelector('[data-active-tab="true"]');
  if (!activePill || !activeTabEl) return;
  snapPill(activePill, activeTabEl.offsetLeft, activeTabEl.offsetWidth);
}
window.addEventListener('load', syncActiveSlotPill);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(syncActiveSlotPill);
}

export function switchToSlot(slotId) {
  setActiveSlot(slotId);
  onSlotChange();
}

function createSlot() {
  switchToSlot(addSlot().id);
}

function deleteSlot(slotId) {
  if (removeSlot(slotId)) switchToSlot(getActiveSlotId());
}

btnAddSlot.addEventListener('click', createSlot);

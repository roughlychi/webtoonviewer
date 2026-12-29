/* 데이터 모델: 슬롯과 컬럼 상태. 상태 변경은 모두 이 파일의 함수로만 한다. */

export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 4;

let nextSlotNum = 1;
let nextColUid = 1;

function createColumnData() {
  return { uid: 'c-' + (nextColUid++), images: [] };
}

function createSlotData() {
  const num = nextSlotNum++;
  return { id: 'slot-' + num, name: 'Slot ' + num, columns: [createColumnData()] };
}

const slots = [createSlotData()];
let activeSlotId = slots[0].id;

let changeListener = function () {};

// 저장이 필요한 변경이 생길 때마다 호출된다
export function onStateChange(listener) {
  changeListener = listener;
}

// 화면에서 완전히 버려지는 컬럼의 이미지 주소만 해제한다
function releaseImages(columns) {
  columns.forEach(function (column) {
    column.images.forEach(function (image) {
      URL.revokeObjectURL(image.src);
    });
  });
}

// key 는 브라우저 저장소에서 이미지를 찾는 이름
function createImage(blob, name, key, driveId) {
  return {
    key: key || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    src: URL.createObjectURL(blob), alt: name, name: name, file: blob, driveId: driveId
  };
}

/* ---- 조회 ---- */

export function getSlots() {
  return slots;
}

export function getActiveSlotId() {
  return activeSlotId;
}

export function getActiveSlot() {
  return slots.find(function (s) { return s.id === activeSlotId; }) || slots[0];
}

export function clampColumnCount(n) {
  return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, n));
}

/* ---- 슬롯 변경 ---- */

export function setActiveSlot(slotId) {
  if (activeSlotId === slotId) return;
  activeSlotId = slotId;
  changeListener(true);
}

export function addSlot() {
  const slot = createSlotData();
  slots.push(slot);
  changeListener();
  return slot;
}

// 빈 이름은 무시하고 기존 이름을 유지한다
export function renameSlot(slot, name) {
  const trimmed = name.trim();
  if (!trimmed || trimmed === slot.name) return;
  slot.name = trimmed;
  changeListener();
}

// 마지막 남은 슬롯은 지우지 않는다. 삭제했으면 true
export function removeSlot(slotId) {
  if (slots.length <= 1) return false;
  const idx = slots.findIndex(function (s) { return s.id === slotId; });
  if (idx === -1) return false;
  const removed = slots.splice(idx, 1)[0];
  releaseImages(removed.columns);
  if (activeSlotId === slotId) {
    activeSlotId = slots[Math.max(0, idx - 1)].id;
  }
  changeListener();
  return true;
}

/* ---- 컬럼 변경 (활성 슬롯 기준) ---- */

export function setColumnCount(n) {
  const slot = getActiveSlot();
  const target = clampColumnCount(Number(n) || MIN_COLUMNS);
  if (target === slot.columns.length) return;
  while (slot.columns.length < target) {
    slot.columns.push(createColumnData());
  }
  while (slot.columns.length > target) {
    releaseImages([slot.columns.pop()]);
  }
  changeListener();
}

// 마지막 남은 컬럼은 지우지 않는다. 삭제를 처리했으면 true
export function removeColumn(uid) {
  const slot = getActiveSlot();
  if (slot.columns.length <= 1) return false;
  releaseImages(slot.columns.filter(function (c) { return c.uid === uid; }));
  slot.columns = slot.columns.filter(function (c) { return c.uid !== uid; });
  changeListener();
  return true;
}

// 컬럼의 이미지를 선택한 파일들로 교체한다. 교체했으면 true
export function setColumnImages(uid, files) {
  const column = getActiveSlot().columns.find(function (c) { return c.uid === uid; });
  if (!column) return false;
  releaseImages([column]);
  column.images = Array.from(files).map(function (file) {
    return createImage(file, file.name);
  });
  changeListener();
  return true;
}

export function reorderColumns(orderedUids) {
  const slot = getActiveSlot();
  const byUid = {};
  slot.columns.forEach(function (c) { byUid[c.uid] = c; });
  const before = slot.columns.map(function (c) { return c.uid; }).join();
  slot.columns = orderedUids.map(function (uid) { return byUid[uid]; }).filter(Boolean);
  if (slot.columns.map(function (c) { return c.uid; }).join() !== before) changeListener();
}

export function setColumnScroll(column, scrollTop) {
  column.scrollTop = scrollTop;
}

/* ---- 저장 / 복원 ---- */

export function getAllImages() {
  return slots.flatMap(function (slot) {
    return slot.columns.flatMap(function (column) { return column.images; });
  });
}

export function setImageDriveId(image, driveId) {
  image.driveId = driveId;
}

export function serializeState() {
  return {
    version: 1,
    nextSlotNum: nextSlotNum,
    nextColUid: nextColUid,
    activeSlotId: activeSlotId,
    slots: slots.map(function (slot) {
      return {
        id: slot.id,
        name: slot.name,
        columns: slot.columns.map(function (column) {
          return {
            uid: column.uid,
            images: column.images.map(function (image) {
              return { key: image.key, driveId: image.driveId, name: image.name };
            })
          };
        })
      };
    })
  };
}

// findBlob(image) 가 Blob 을 주지 않는 이미지(드라이브에서 삭제됨)는 건너뛴다
export function restoreState(data, findBlob) {
  const restored = data.slots.map(function (slot) {
    return {
      id: slot.id,
      name: slot.name,
      columns: slot.columns.map(function (column) {
        return {
          uid: column.uid,
          images: column.images.filter(findBlob).map(function (image) {
            return createImage(findBlob(image), image.name, image.key, image.driveId);
          })
        };
      })
    };
  });
  slots.forEach(function (slot) { releaseImages(slot.columns); });
  slots.splice.apply(slots, [0, slots.length].concat(restored));
  nextSlotNum = data.nextSlotNum;
  nextColUid = data.nextColUid;
  activeSlotId = data.activeSlotId;
}

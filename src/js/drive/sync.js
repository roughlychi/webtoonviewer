/* 화면 상태와 Google Drive 동기화 */
import * as drive from './client.js';
import { MANIFEST_NAME } from './config.js';
import {
  getAllImages, getActiveSlotId, setImageDriveId, serializeState, restoreState, onStateChange
} from '../state.js';
import { switchToSlot } from '../slots.js';

const SAVE_DELAY = 800;

const button = document.getElementById('btn-drive');
const status = document.getElementById('drive-status');

let connected = false;   // 복원이 끝나 저장해도 안전한 상태
let busy = false;        // 연결(로그인/복원) 진행 중
let saving = false;
let dirty = false;       // 아직 드라이브에 반영되지 않은 변경이 있음
let changedSinceStart = false;
let conflicted = false;  // 다른 창/기기에서 저장함
let timer = 0;
let folderId = null;
let manifest = null;     // { id, headRevisionId }
const storedIds = new Set(); // 드라이브에 올라가 있는 이미지 ID

function show(text, detail) {
  status.textContent = text;
  button.title = detail || text;
}

function fail(error) {
  console.error(error);
  if (error instanceof drive.AuthError) show('Sign in again', error.message);
  else show('Retry', error.message);
}

function manifestImageIds(data) {
  return data.slots.flatMap(function (slot) {
    return slot.columns.flatMap(function (column) {
      return column.images.map(function (image) { return image.driveId; });
    });
  });
}

// 한 번에 4개씩 처리
async function inBatches(items, task) {
  for (let i = 0; i < items.length; i += 4) {
    await Promise.all(items.slice(i, i + 4).map(task));
  }
}

async function restore() {
  const data = JSON.parse(await (await drive.download(manifest.id)).text());
  if (data.version !== 1 || !data.slots.length) throw new Error('저장 파일 형식이 올바르지 않습니다.');

  if (changedSinceStart && !window.confirm('드라이브에 저장된 내용을 불러올까요?\n지금 화면의 내용은 사라집니다.')) {
    return false;
  }

  const ids = manifestImageIds(data);
  const blobs = new Map();
  let done = 0;
  await inBatches(ids, async function (id) {
    try {
      blobs.set(id, await drive.download(id));
    } catch (error) {
      if (error.status !== 404) throw error; // 일부만 복원한 채 저장하지 않는다
    }
    show('Loading ' + (++done) + '/' + ids.length);
  });

  restoreState(data, blobs);
  blobs.forEach(function (_blob, id) { storedIds.add(id); });
  switchToSlot(getActiveSlotId());
  return true;
}

async function connect() {
  folderId = await drive.ensureFolder();
  manifest = await drive.findManifest(folderId);
  if (manifest) {
    // 복원 중에 화면을 조작하면 덮어써지므로 잠시 잠근다
    const areas = document.querySelectorAll('#fixed-top-bar > div, #studio-canvas');
    areas.forEach(function (el) { el.inert = true; });
    try {
      if (!await restore()) {
        manifest = null;
        show('Connect Drive');
        return;
      }
    } finally {
      areas.forEach(function (el) { el.inert = false; });
    }
    connected = true;
    show('Saved');
  } else {
    connected = true;
    dirty = true;
    await save();
  }
}

async function uploadNewImages() {
  let pending = getAllImages().filter(function (image) { return !image.driveId; });
  while (pending.length) {
    let done = 0;
    const total = pending.length;
    show('Saving 0/' + total);
    await inBatches(pending, async function (image) {
      const result = await drive.upload(image.file, {
        name: image.name, mimeType: image.file.type, parents: [folderId]
      });
      setImageDriveId(image, result.id);
      storedIds.add(result.id);
      show('Saving ' + (++done) + '/' + total);
    });
    // 업로드하는 동안 추가된 이미지
    pending = getAllImages().filter(function (image) { return !image.driveId; });
  }
}

async function writeManifest() {
  if (manifest) {
    const current = await drive.getRevision(manifest.id);
    if (current.trashed || current.headRevisionId !== manifest.headRevisionId) {
      conflicted = true;
      throw new Error('다른 곳에서 저장 내용이 바뀌었습니다. 새로고침 후 다시 연결하세요.');
    }
  }
  // 직전에 추가된 이미지가 있으면 다음 차례에 저장한다
  if (getAllImages().some(function (image) { return !image.driveId; })) {
    dirty = true;
    return null;
  }
  const data = serializeState();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const metadata = manifest ? {} : { name: MANIFEST_NAME, parents: [folderId] };
  manifest = await drive.upload(blob, metadata, manifest && manifest.id);
  return data;
}

async function trashUnused(data) {
  const used = new Set(manifestImageIds(data));
  const unused = Array.from(storedIds).filter(function (id) { return !used.has(id); });
  await inBatches(unused, async function (id) {
    try {
      await drive.trash(id);
      storedIds.delete(id);
    } catch (error) {
      if (error.status === 404) storedIds.delete(id);
      else console.warn(error); // 다음 저장 때 다시 시도
    }
  });
}

async function save() {
  clearTimeout(timer);
  if (!connected || saving || conflicted) return;
  if (!drive.hasToken()) {
    show('Sign in again', '로그인이 만료되었습니다.');
    return;
  }
  saving = true;
  try {
    while (dirty) {
      dirty = false;
      show('Saving…');
      await uploadNewImages();
      const data = await writeManifest();
      if (data) await trashUnused(data);
    }
    show('Saved');
  } catch (error) {
    dirty = true;
    fail(error);
  } finally {
    saving = false;
  }
}

function handleChange() {
  changedSinceStart = true;
  dirty = true;
  if (!connected) return;
  clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY);
}

async function handleClick() {
  if (busy || saving) return;
  if (conflicted) {
    window.alert(button.title);
    return;
  }
  busy = true;
  try {
    if (!window.google) {
      await drive.loadGoogleScript();
      show('Connect Drive'); // 스크립트를 늦게 불러왔으면 한 번 더 클릭
      return;
    }
    if (!drive.hasToken()) await drive.requestToken();
    if (connected) await save();
    else await connect();
  } catch (error) {
    fail(error);
  } finally {
    busy = false;
  }
}

export function initDriveSync() {
  onStateChange(handleChange);
  button.addEventListener('click', handleClick);
  drive.loadGoogleScript().catch(function (error) { console.warn(error); });

  // 저장이 끝나기 전에 창을 닫으면 경고
  window.addEventListener('beforeunload', function (e) {
    if (connected && (dirty || saving)) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

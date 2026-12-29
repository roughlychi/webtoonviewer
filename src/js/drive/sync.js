/* 화면 상태와 Google Drive 동기화 */
import * as drive from './client.js';
import * as local from './local.js';
import { MANIFEST_NAME } from './config.js';
import {
  getAllImages, getActiveSlotId, setImageDriveId, serializeState, restoreState, onStateChange
} from '../state.js';
import { switchToSlot } from '../slots.js';

const SAVE_DELAY = 800;

const button = document.getElementById('btn-drive');
const status = document.getElementById('drive-status');
const indicator = document.getElementById('drive-indicator');
const icon = document.getElementById('drive-icon');

let connected = false;   // 복원이 끝나 저장해도 안전한 상태
let busy = false;        // 연결(로그인/복원) 진행 중
let saving = false;
let dirty = false;       // 드라이브에 저장할 것이 있음
let unsynced = false;    // 드라이브에 없는 변경이 있음 (브라우저에도 기록)
let synced = {};         // 마지막으로 맞춘 저장 파일 { manifestId, revision }
let localReady = false;  // 브라우저 저장 사용 가능
let localPending = 0;    // 끝나지 않은 브라우저 저장
let localQueue = Promise.resolve();
let localTimer = 0;
let otherTab = false;    // 다른 탭이 먼저 열려 있음
let conflicted = false;  // 다른 창/기기에서 저장함
let timer = 0;
let message = '';        // 마지막 상태의 상세 내용
let folderId = null;
let manifest = null;     // { id, headRevisionId }
const storedIds = new Set(); // 드라이브에 올라가 있는 이미지 ID

// 계정 버튼 왼쪽의 상태 표시. 연결 전에는 버튼만 보인다
function show(text, detail) {
  const idle = text === 'Connect Drive';
  const working = text.startsWith('Saving') || text.startsWith('Loading');
  status.textContent = text.startsWith('Saving') ? 'Saving...' : text;
  icon.textContent = working ? 'progress_activity' : text === 'Saved' ? 'check' : 'error';
  icon.classList.toggle('animate-spin', working);
  indicator.classList.toggle('hidden', idle);
  indicator.classList.toggle('flex', !idle);
  message = detail || text;
  button.setAttribute('aria-label', message);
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

// 브라우저에 현재 상태 저장. 순서가 섞이지 않게 하나씩 처리
function saveLocal() {
  clearTimeout(localTimer);
  localTimer = 0;
  if (!localReady) return localQueue;
  localPending++;
  localQueue = localQueue.then(function () {
    const sync = {
      manifestId: synced.manifestId, revision: synced.revision,
      unsynced: unsynced, storedIds: Array.from(storedIds)
    };
    return local.save(serializeState(), sync, getAllImages());
  }).catch(function (error) {
    console.error(error);
    show('Local save failed', '브라우저에 저장하지 못했습니다. 저장 공간을 확인하세요.');
  }).finally(function () { localPending--; });
  return localQueue;
}

// 이전에 브라우저에 저장한 내용을 로그인 없이 바로 표시
async function restoreLocal() {
  await local.open();
  const saved = await local.load();
  localReady = true;
  if (!saved) return;
  restoreState(saved.state, function (image) { return saved.blobs.get(image.key); });
  synced = { manifestId: saved.sync.manifestId, revision: saved.sync.revision };
  unsynced = saved.sync.unsynced;
  saved.sync.storedIds.forEach(function (id) { storedIds.add(id); });
  switchToSlot(getActiveSlotId());
}

// 드라이브에 새로 올려야 하는 이미지로 표시
function forgetDriveIds(keep) {
  getAllImages().forEach(function (image) {
    if (!keep.has(image.driveId)) setImageDriveId(image, undefined);
  });
}

// 한 번에 4개씩 처리
async function inBatches(items, task) {
  for (let i = 0; i < items.length; i += 4) {
    await Promise.all(items.slice(i, i + 4).map(task));
  }
}

async function readManifest() {
  const data = JSON.parse(await (await drive.download(manifest.id)).text());
  if (data.version !== 1 || !data.slots.length) throw new Error('저장 파일 형식이 올바르지 않습니다.');
  return data;
}

// 브라우저에 없는 이미지만 내려받는다
async function restore(data) {
  const blobs = new Map();
  getAllImages().forEach(function (image) {
    if (image.driveId) blobs.set(image.driveId, image.file);
  });
  const missing = manifestImageIds(data).filter(function (id) { return !blobs.has(id); });
  let done = 0;
  await inBatches(missing, async function (id) {
    try {
      blobs.set(id, await drive.download(id));
    } catch (error) {
      if (error.status !== 404) throw error; // 일부만 복원한 채 저장하지 않는다
    }
    show('Loading ' + (++done) + '/' + missing.length);
  });

  restoreState(data, function (image) { return blobs.get(image.driveId); });
  storedIds.clear();
  manifestImageIds(data).forEach(function (id) { if (blobs.has(id)) storedIds.add(id); });
  switchToSlot(getActiveSlotId());
}

// 반환값: 연결했으면 true
async function syncWithDrive() {
  if (!manifest || manifest.id !== synced.manifestId) {
    // 저장 파일이 없거나 다른 계정/파일: 예전 드라이브 ID 는 믿을 수 없다
    storedIds.clear();
  }
  if (!manifest) {
    forgetDriveIds(new Set());
    dirty = true;
    return true;
  }
  if (manifest.id === synced.manifestId && manifest.headRevisionId === synced.revision) {
    dirty = unsynced; // 그대로이므로 내려받지 않는다
    return true;
  }

  const data = await readManifest();
  if (!unsynced || window.confirm('드라이브에 저장된 내용을 불러올까요?\n지금 화면의 내용은 사라집니다.')) {
    await restore(data);
    synced = { manifestId: manifest.id, revision: manifest.headRevisionId };
    unsynced = false;
    dirty = false;
    await saveLocal();
    return true;
  }
  if (window.confirm('그럼 지금 화면의 내용을 드라이브에 저장할까요?\n드라이브의 기존 저장 구성은 덮어씁니다. (이미지 파일은 남습니다)')) {
    storedIds.clear(); // 기존 드라이브 이미지는 휴지통에 보내지 않는다
    forgetDriveIds(new Set(manifestImageIds(data)));
    dirty = true;
    return true;
  }
  return false;
}

async function connect() {
  folderId = await drive.ensureFolder();
  manifest = await drive.findManifest(folderId);
  // 동기화 중에 화면을 조작하면 덮어써지므로 잠시 잠근다
  setLocked(true);
  let ok;
  try {
    ok = await syncWithDrive();
  } finally {
    setLocked(false);
  }
  if (!ok) {
    manifest = null;
    show('Connect Drive');
    return;
  }
  connected = true;
  if (dirty) await save();
  else show('Saved');
}

function setLocked(locked) {
  document.querySelectorAll('#fixed-top-bar > div, #studio-canvas').forEach(function (el) {
    el.inert = locked;
  });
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
      if (data) {
        synced = { manifestId: manifest.id, revision: manifest.headRevisionId };
        unsynced = dirty; // 저장하는 동안 바뀌었으면 아직 남아 있음
        await trashUnused(data);
        await saveLocal();
      }
    }
    show('Saved');
  } catch (error) {
    dirty = true;
    fail(error);
  } finally {
    saving = false;
  }
}

function handleChange(viewOnly) {
  if (!viewOnly) unsynced = true;
  dirty = true;
  clearTimeout(localTimer);
  localTimer = setTimeout(saveLocal, 200);
  if (!connected) return;
  clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY);
}

async function handleClick() {
  if (busy || saving) return;
  if (conflicted || otherTab) {
    window.alert(message);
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

// 두 탭이 서로의 저장 내용을 지우지 않도록 먼저 연 탭만 저장한다
function claimTab() {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise(function (resolve) {
    navigator.locks.request('webtoon-viewer', { ifAvailable: true }, function (lock) {
      resolve(Boolean(lock));
      if (lock) return new Promise(function () {}); // 탭이 닫힐 때까지 유지
    });
  });
}

export async function initDriveSync() {
  button.addEventListener('click', handleClick);
  drive.loadGoogleScript().catch(function (error) { console.warn(error); });

  // 저장이 끝나기 전에 창을 닫으면 경고
  window.addEventListener('beforeunload', function (e) {
    if (localTimer || localPending || (connected && (dirty || saving))) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  setLocked(true);
  busy = true;
  try {
    const first = await claimTab();
    await restoreLocal();
    if (first) {
      onStateChange(handleChange);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } else {
      otherTab = true;
      localReady = false;
      show('Other tab', '다른 탭에서 사용 중이라 이 탭은 저장하지 않습니다. 다른 탭을 닫고 새로고침하세요.');
    }
  } catch (error) {
    console.error(error);
    onStateChange(handleChange); // 브라우저 저장 없이 드라이브만 사용
  } finally {
    setLocked(false);
    busy = false;
  }
}

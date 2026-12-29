/* 브라우저(IndexedDB) 저장: 이미지 원본과 화면 상태 */
const DB_NAME = 'webtoon-viewer';
let db = null;
const savedKeys = new Set(); // 이미 저장한 이미지 키

function done(request) {
  return new Promise(function (resolve, reject) {
    request.onsuccess = function () { resolve(request.result); };
    request.onerror = function () { reject(request.error); };
  });
}

export async function open() {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = function () {
    request.result.createObjectStore('images');
    request.result.createObjectStore('meta');
  };
  db = await done(request);
}

// 저장된 적이 없으면 null
export async function load() {
  const tx = db.transaction(['images', 'meta']);
  const images = tx.objectStore('images');
  const results = await Promise.all([
    done(tx.objectStore('meta').get('app')),
    done(images.getAllKeys()),
    done(images.getAll())
  ]);
  if (!results[0]) return null;
  const blobs = new Map(results[1].map(function (key, i) { return [key, results[2][i]]; }));
  results[1].forEach(function (key) { savedKeys.add(key); });
  return { state: results[0].state, sync: results[0].sync, blobs: blobs };
}

// 상태와 이미지를 한 트랜잭션으로 저장한다 (중간에 끊기면 이전 내용 유지)
export function save(state, sync, images) {
  return new Promise(function (resolve, reject) {
    const tx = db.transaction(['images', 'meta'], 'readwrite');
    const store = tx.objectStore('images');
    const used = new Set();
    images.forEach(function (image) {
      used.add(image.key);
      if (!savedKeys.has(image.key)) store.put(image.file, image.key);
    });
    savedKeys.forEach(function (key) {
      if (!used.has(key)) store.delete(key);
    });
    tx.objectStore('meta').put({ state: state, sync: sync }, 'app');
    tx.oncomplete = function () {
      savedKeys.clear();
      used.forEach(function (key) { savedKeys.add(key); });
      resolve();
    };
    tx.onabort = function () { reject(tx.error); };
  });
}

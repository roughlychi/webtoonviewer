/* Google 로그인과 Drive REST API 호출 */
import { CLIENT_ID, SCOPE, FOLDER_NAME, MANIFEST_NAME } from './config.js';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

let token = null;
let tokenExpiresAt = 0;
let tokenClient = null;
let pending = null;

export class AuthError extends Error {}

export function loadGoogleScript() {
  return new Promise(function (resolve, reject) {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = function () {
      script.remove();
      reject(new Error('Google 로그인 스크립트를 불러오지 못했습니다.'));
    };
    document.head.appendChild(script);
  });
}

export function hasToken() {
  return token !== null && Date.now() < tokenExpiresAt;
}

// 팝업 차단을 피하려면 클릭 이벤트 안에서 바로 호출해야 한다
export function requestToken() {
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: function (response) {
        if (response.error || !window.google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) {
          pending.reject(new AuthError('Drive 권한이 허용되지 않았습니다.'));
          return;
        }
        token = response.access_token;
        tokenExpiresAt = Date.now() + (Number(response.expires_in) - 60) * 1000;
        pending.resolve();
      },
      error_callback: function () {
        pending.reject(new AuthError('로그인 창이 닫혔거나 차단되었습니다.'));
      }
    });
  }
  return new Promise(function (resolve, reject) {
    pending = { resolve: resolve, reject: reject };
    tokenClient.requestAccessToken();
  });
}

async function request(url, options) {
  if (!hasToken()) throw new AuthError('로그인이 만료되었습니다.');
  const init = Object.assign({}, options);
  init.headers = Object.assign({ Authorization: 'Bearer ' + token }, init.headers);
  const response = await fetch(url, init);
  if (response.status === 401) {
    token = null;
    throw new AuthError('로그인이 만료되었습니다.');
  }
  if (!response.ok) {
    const error = new Error('Drive 요청 실패 (' + response.status + ')');
    error.status = response.status;
    throw error;
  }
  return response;
}

async function findFile(query) {
  const params = new URLSearchParams({
    q: query + ' and trashed = false',
    orderBy: 'modifiedTime desc',
    fields: 'files(id, headRevisionId)',
    pageSize: '1'
  });
  const response = await request(API + '?' + params);
  return (await response.json()).files[0] || null;
}

export async function ensureFolder() {
  const found = await findFile("name = '" + FOLDER_NAME + "' and mimeType = '" + FOLDER_TYPE + "'");
  if (found) return found.id;
  const response = await request(API + '?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_TYPE })
  });
  return (await response.json()).id;
}

export function findManifest(folderId) {
  return findFile("name = '" + MANIFEST_NAME + "' and '" + folderId + "' in parents");
}

export async function getRevision(fileId) {
  const response = await request(API + '/' + fileId + '?fields=headRevisionId,trashed');
  return response.json();
}

export async function download(fileId) {
  const response = await request(API + '/' + fileId + '?alt=media');
  return response.blob();
}

// 큰 이미지도 올릴 수 있도록 resumable 업로드 사용. fileId 가 있으면 내용만 갱신
export async function upload(blob, metadata, fileId) {
  const url = UPLOAD + (fileId ? '/' + fileId : '') + '?uploadType=resumable&fields=id,headRevisionId';
  const session = await request(url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(metadata || {})
  });
  const response = await request(session.headers.get('Location'), { method: 'PUT', body: blob });
  return response.json();
}

// 영구 삭제가 아니라 휴지통으로 보낸다
export async function trash(fileId) {
  await request(API + '/' + fileId + '?fields=id', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true })
  });
}

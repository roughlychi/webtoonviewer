# WebtoonViewer

## GitHub Pages 배포
1. 이 폴더의 **내용물**을 저장소 최상위에 올립니다 (`.github` 폴더 포함).
2. 저장소 Settings → Pages → Source 를 **GitHub Actions** 로 바꿉니다.
3. `main` 브랜치에 푸시하면 자동으로 빌드·배포됩니다.

`index.html` 을 더블클릭해서 여는 방식은 동작하지 않습니다.

## 로컬 실행 (선택)
    npm ci
    npm run dev

## Google Drive 저장
- 오른쪽 위 **Connect Drive** 로 연결하면 내 드라이브의 `WebtoonViewer` 폴더에 자동 저장됩니다.
- 다시 접속하면 같은 버튼으로 연결해 복원합니다. 로그인은 약 1시간 뒤 만료됩니다.
- 화면에서 뺀 이미지는 드라이브 휴지통으로 이동합니다.
- 두 창이나 두 기기에서 동시에 사용하지 마세요.

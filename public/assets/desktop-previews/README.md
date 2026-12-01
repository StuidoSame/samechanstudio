# Desktop previews

Mapary와 PULTO의 기존 공식 첫 번째 Phone 스크린샷을 너비 680px의 WebP(quality 84)로 최적화했다. 앱 UI를 합성하거나 변경하지 않았다.

원본과 로케일 fallback은 `app/lib/appScreenshots.ts` 및 `app/lib/screenshotFiles.json`을 따른다. `mapary`와 `runtronome`의 각 지원 로케일 Phone 첫 이미지가 원천이다. 원본 에셋은 보존한다.

ZESTOC은 사용자 요청에 따라 빈 창으로 유지하며 공식 이미지를 대신하는 가상 화면을 만들지 않는다.

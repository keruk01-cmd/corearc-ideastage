# 2026-12-08 — 표면 표시·Rhino 마우스·스케치 카드

기본 뷰는 윤곽선 중첩을 제거하고 면 사이 45도 crease normal을 적용한다. 다각형 캡과 측면의 잘못된 평균 음영을 분리한다. 모델 크기/카메라 거리에 따라 near/far를 조절하고 객체별 작은 polygon depth offset으로 같은 평면의 깊이 경쟁을 안정화한다. 이 변경은 표시용이며 기존 모델의 정점/면이나 Rhino 내보내기 데이터를 이동·삭제하지 않는다. 사용자 원본 줄무늬는 직접 확보하지 못했으므로 모든 증상 해결을 단정하지 않는다.

마우스: 좌클릭 선택, 좌드래그 카메라 회전 없음. 우드래그는 투시/2점투시 회전, 평행뷰 이동. Shift+우드래그 이동, Ctrl+우드래그 확대축소, Ctrl+Shift+우드래그 회전. 휠 확대축소. 가운데 버튼은 Rhino의 Manipulate View/Pan 프로필: 드래그 이동, Shift/Alt 회전, Ctrl 확대축소. Rhino의 사용자 지정 팝업/명령 재실행은 구현 범위 밖이다. 터치와 더블클릭 탐색은 유지.

참고: [Rhino Mouse](https://docs.mcneel.com/rhino/8/help/en-us/options/mouse.htm), [Rhino shortcuts](https://docs.mcneel.com/rhino/8/help/en-us/user_interface/shortcuts.htm).

스케치 카드는 192×128 썸네일과 우측 상단 삭제 X만 표시한다. 이전 스케치 개수 라벨 및 계속그리기 문구 삭제. 썸네일 클릭 편집과 저장된 초안 삭제 유지.

검증: TypeScript/Vite 로컬 빌드, Node 39개 통과. 브라우저 관련 8개 통과 후 추가 표면 시나리오와 강화한 삭제/새로고침 시나리오 2개 통과(고유 시나리오 9개). 30개 다각형 fixture 두 시점 및 스케치 썸네일 스크린샷 직접 확인. 실제 사용자 원본 모델/GPU/Rhino 수동 비교/iPad 검증은 미실시. Phase 00와 전체 AI MVP는 BLOCKED. 로컬 정적 자산만 갱신, 인증 서버 재시작과 Sites 배포 없음.

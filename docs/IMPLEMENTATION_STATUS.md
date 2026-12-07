# 구현 현황

최종 정리: 2026-12-07. **실제 AI·고급 CAD Phase 00 Gate는 BLOCKED**.
사용자 요청에 따라 기초 CAD 생성·수정과 설치형 PWA는 먼저 구현했다.
전체 AI MVP 완료로 취급하지 않는다.

## 현재 배포

- [앱 열기](https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site)
- 앱 0.2.0 / 빌드 `20261207100453256-fed6ff` / Sites 배포 succeeded.
- 본인 계정만 허용. 대표님 계정은 이메일·초대 확인 대기. 외부 HTTPS 접속 가능.
- 최신 배포 식별자와 소스 SHA: [deployment.json](TEST_REPORTS/pwa-preview/deployment.json).
  이 SHA는 Sites 전용 저장소의 커밋이며 개발용 GitHub 저장소 커밋과 별개다.

## 구현 범위

| 영역 | 현재 동작 | 제한 |
|---|---|---|
| 화면 | 전체 화면 3D, 작은 반투명 플로팅 버튼·패널 | 실제 iPad/Pencil 미검증 |
| 최초 생성 | 너비·깊이·높이·매스 수·층별 회전으로 실제 box Brep 생성 | 자유 스케치·자연어 해석 미연결 |
| 수정 | 선택 객체/전체 높이·수평 회전·X/Y/Z 이동·배율 수정 | 수치 연산만 적용, Boolean/Loft 미지원 |
| 마크업 | 고정 시점 스케치와 글을 수정 의도로 연결 | AI 자동 형상 해석은 BLOCKED |
| 변경안 | 원본 비교·취소·적용, 부모/대상 ID·카메라·스케치 보존 | 적용 전 후보는 미발행 상태 |
| 저장·이력 | 새 버전으로 IndexedDB 저장, 재접속 복원, 부모 복귀 | 기기 로컬, 계정 간 동기화 없음 |
| 측정 | 표면 두 점 사이 3D 직선 거리(mm), 16px 내 꼭짓점 스냅 | 곡선 길이·치수 객체 아님 |
| 내보내기 | 현재 버전 3DM·GLB, 모델 화면 PNG | 파일 재가져오기 미지원 |
| 설치 | standalone manifest, apple-touch-icon, 첫 iPad 방문 안내 | Safari 공유 메뉴 단계 필요 |
| 업데이트 | 실행/복귀 시 확인, 자산 검증, 안전한 자동 적용·보류·재시도 | 최소 버전 강제 차단 미구현 |

초기 샘플 검토용 헤더·사이드바·메모 영역·설명문은 제거했다. 마크업은 독립 메모 저장이
아니라 모델을 발전시키는 수정 입력으로 다룬다. 스케치/텍스트와 수치 연산을 함께
보존하지만, 현재 수치 연산을 AI 해석 결과라고 표시하지 않는다.

## CAD 경로

### 브라우저

rhino3dm 8.17.0 WASM을 자체 호스팅하고 매 작업을 별도 Web Worker에서 실행한다.
45초 시간 제한과 입력 범위 검사가 있다. 새 3DM을 저장한 뒤 다시 읽어 유효한
솔리드인지 확인하고 그 CAD 정점에서 GLB를 파생한다. CAD는 mm/Z-up, GLB는 m/Y-up.

볼록 메시 생성은 compiler가 만든 직육면체와 검증된 볼록 평면 샘플 4개에만 사용한다.
임의 곡면·오목 CAD에 convex hull을 대신 적용하지 않는다. 실패 시 기존 모델 유지.
지원 범위의 생성·수정·내보내기는 외부 AI/Compute 서버를 호출하지 않는다.

### Python Phase 00

- Pydantic IR·validator, 기초 box/볼록 planar extrusion, 회전·이동·스케일.
- 실제 CAD에서 GLB 파생, 단위·축·ID·경계 검증, 검증 후 불변 버전 디렉터리 발행.
- OpenAI Responses 어댑터, 복수 PNG/JPEG 입력 보존, 명시적 Fake 어댑터 분리.
- Rhino.Compute Boolean/Loft/tessellation 어댑터. 실제 서버·라이선스·키는 미구성.
- CLI hard timeout, 오류/확인 질문/미지원 응답, 실패 시 이전 파일 해시 유지.

## 검증 기록

| 검증 | 결과 | 증거 |
|---|---|---|
| 최신 PWA E2E | 10 passed, 49.3s | 이전 작업의 실행 출력; 아래 추가 테스트와 별도 실행 |
| 선택 대상 격리 수정 E2E | 1 passed, 5.8s | [targeted-revision-test.json](TEST_REPORTS/pwa-preview/targeted-revision-test.json) |
| 업데이트 정책 | 6 passed | `apps/web/tests/update.test.mjs` 실행 |
| 브라우저 CAD 독립 검사 | 통과 | [browser-cad.json](TEST_REPORTS/pwa-preview/browser-cad.json) |
| 배포 자산 HTTP/무결성 | 28개, 실패 0 | [hosted-assets.json](TEST_REPORTS/pwa-preview/hosted-assets.json) |
| Python | 42 passed, 6 skipped | [pytest.xml](TEST_REPORTS/pytest.xml) |
| 기존 fixture GLB 규격 | 4개, 오류 0·경고 0 | [glb-validator.json](TEST_REPORTS/glb-validator.json) |
| 로컬 fixture | F01/F02/F04/F08 성공 | [phase00-fixtures.json](TEST_REPORTS/phase00-fixtures.json) |
| Rhino 수동 편집 | NOT_VERIFIED | [체크리스트](TEST_REPORTS/RHINO_MANUAL.md) |

브라우저 검사 범위: 전체 화면·플로팅 패널, 새 CAD 생성, 스케치 첨부 수정,
원본 비교/적용/이력 복원, 실패·취소 원본 보존, 측정, 좁은 화면·설치 안내,
오프라인 생성, 자동 업데이트와 초안 보존, 손상 업데이트 거부, 다중 창·마크업 보류.
독립 Python 검사로 4m→6m 높이 변경과 선택 매스만 X 1000mm 이동, 비선택 객체 보존,
유효 솔리드·mm 단위·안정적 ID·CAD/GLB 정점 일치를 확인했다.

`pwa-preview/results.json`은 초기 샘플 프리뷰 테스트의 보존 기록이며 최신 UI 결과가
아니다. 최신 스크린샷은 [전체 화면](TEST_REPORTS/pwa-preview/studio-ipad.png),
[수정 패널](TEST_REPORTS/pwa-preview/floating-revision.png),
[측정](TEST_REPORTS/pwa-preview/measurement.png),
[모바일](TEST_REPORTS/pwa-preview/studio-mobile.png)에 있다.
모두 Windows Chrome 검증이며 실제 iPad Safari 검증을 대체하지 않는다.

## 남은 작업

1. 승인된 API 프로젝트·서버 측 키·모델을 연결해 최초 스케치/자연어 생성과 수정 검증.
   API 프로젝트 보유 여부 확인을 요청했으며 비밀값은 채팅/클라이언트에 넣지 않는다.
2. 승인된 Rhino.Compute 환경에서 Boolean/Loft·실제 메시·실패 사례를 검증하여 Gate 해소.
   곡면·오목 형상, 전체 표면 동등성, Rhino 수동 편집을 별도로 확인한다.
3. 대표님 계정 접근 허용 및 실제 iPad 설치·인증 지속·Pencil·내보내기·업데이트 검증.
4. 두 계정의 프로젝트/파일 동기화, 서버 저장·작업 큐·비용 한도·백업.
5. 음성·영상 입력, 임의 CAD 가져오기, 고급 수정과 공유 기능.

Python 파일 버전과 브라우저 로컬 버전은 각각의 저장 경로다. OS 수준 불변성,
SaaS 격리·동시 편집·기기 간 백업을 보장하지 않는다. CLI 강제 중단 후 남는
`.pending-*` 정리도 후속 작업이다.

재현 명령은 [루트 README](../README.md), 앱 운영은 [PWA 안내](PWA_PREVIEW.md),
설계 결정은 [ADR 001](ADR/001-phase00-geometry.md)·[ADR 002](ADR/002-ipad-delivery.md),
비용 전제는 [비용 검토](COSTS.md)를 참고한다. 원본 [개발 명세](DEVELOPMENT_SPEC.md)는
목표 요구사항이며 그 안의 모든 기능이 현재 구현됐다는 뜻은 아니다.

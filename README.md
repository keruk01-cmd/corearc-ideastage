# IDEASTAGE

## ChatGPT 플러그인 · IDEASTAGE 1.17.0

ChatGPT에서 **IDEASTAGE**를 선택하고 사진이나 스케치로 모델 생성·수정을 요청하세요. ChatGPT가 완성한 Rhino 3DM을 같은 답변에서 열도록 설정했습니다. 채팅 뷰어는 NURBS 곡면과 Brep을 지원하며 독립 메시가 섞인 파일은 열지 않습니다.

| 하려는 작업 | 사용 방법 |
| --- | --- |
| ChatGPT에서 그림으로 수정 요청 | 원하는 구도를 잡고 오른쪽 **캡처**를 누른 뒤 채팅 입력창에 **붙여넣기**를 선택하세요. 이미지 편집 도구가 제공되면 그 위에 그릴 수 있습니다. |
| 뷰어에서 그린 선까지 전달 | 왼쪽 **스케치 → 복사**를 누른 뒤 채팅 입력창에 붙여넣으세요. |
| Rhino 파일 보내기 | **3DM 공유**에서 수신처를 선택하세요. 직접 공유가 제한되면 **3DM 링크 만들기 → 링크 복사**를 사용하세요. 링크를 가진 누구나 7일간 다운로드할 수 있습니다. |
| 이전 모델 다시 열기 | 기존 대화를 다시 열고 뷰어 오른쪽의 버전을 확인하세요. 카드가 없거나 구버전이 계속 보이면 같은 대화에서 “기존 3DM을 다시 만들지 말고 IDEASTAGE 최신 뷰어로 열어줘”라고 요청하세요. |

2026-12-16에 개인 플러그인 게시와 기존 ChatGPT 웹 대화 두 곳의 최신 뷰어 표시를 확인했습니다. 새 사진 요청의 자동 호출과 iPad 앱의 복사·붙여넣기는 실사용 확인이 남아 있습니다.

**다음 작업은 [공개 디렉터리 심사 준비](apps/web/chatgpt/README.md#3-공개-디렉터리-심사)입니다.** 2026-12-18 마지막 확인 당시 개인 개발자 신원은 검토 중이었고, 심사 포털에 ZIP을 올리거나 심사를 접수하지 않았습니다. THE SYSTEM LAB 사내 배포는 별도 업로드 권한이 필요합니다.

[뷰어 사용법과 배포 절차](apps/web/chatgpt/README.md) · [ChatGPT 작업 지침](apps/web/chatgpt/project-instructions.md) · [버전별 검증 기록](docs/IMPLEMENTATION_STATUS.md)

## 기존 독립 웹앱

스케치·사진·영상으로 **건축 스터디 모델을 생성·수정**하는 앱입니다. 모델 위에 바꿀 부분을 직접 그리고, 필요한 치수나 재질은 짧은 설명으로 덧붙일 수 있습니다.
[운영 iPad 웹앱](https://corearc.kr/ideastage)의 [2026-12-10 배포 기록](docs/COREARC_DEPLOYMENT.md)에는 회사 Google 로그인과 [관리자 채팅 기록](docs/ADR/012-google-auth-chat-records.md)이 포함됩니다. 로그인 없는 접속 목표는 [ADR 011](docs/ADR/011-company-managed-ai.md)에 정리했습니다.
GLB는 내부 뷰어와 버전 저장에 사용합니다. NURBS/Brep 자동 생성이나 스캔 재구성을 의미하지 않습니다.

## 현재 기능

- 하단 입력창: 텍스트, 음성 인식, 사진·영상, 직접 촬영, 스케치.
- 모델 유무로 생성/수정을 판단. 추가·삭제 및 전체 개수/배치 수정, 원본 비교·적용·불변 버전 이력.
- ISO/투시/2점투시, 면 정렬, 개체 더블클릭 확대·회전 중심, Rhino 방식 마우스 탐색.
- 라이브 3D 위 스케치, 큰 썸네일과 삭제 X, 원거리 포인트 그리드 페이드.
- Rhino 8 파일 저장 및 기기의 파일 공유 메뉴. 공유 미지원 브라우저는 다운로드 후 첨부.

## PC와 iPad에서 같은 작업 열기

운영 웹앱은 채팅, 프로젝트 구성, 모델 버전과 초안을 기기의 IndexedDB에 보관하고 계정별로 Supabase에 동기화합니다. 다른 기기에서 열거나 iPad 홈 화면에 웹앱을 다시 추가한 뒤에는 같은 회사 Google 계정으로 로그인하세요. 최근 채팅과 프로젝트 목록이 먼저 나타나고, 채팅을 선택하면 해당 대화와 모델을 우선 불러옵니다.

기기 데이터를 지우기 전에는 설정에서 **계정 동기화 완료**를 확인하세요. **재시도 대기**가 표시되면 **지금 동기화**를 누르세요. 새 기기에서는 서버에 저장된 작업까지 복원할 수 있습니다.

## 로컬 실행

로컬 모델·UI 개발은 기존 ChatGPT 로그인 시연판을 사용합니다. 운영 웹앱의 AI 요청은 서버에 연결한 회사 API를 사용합니다.

Node.js 24와 WebGL 지원 브라우저가 필요합니다.

```powershell
cd apps/web
npm ci
npm run build:local
npm run demo:chatgpt
```

같은 PC에서 http://127.0.0.1:8789 를 열고 로그인합니다. 화면·브라우저 모델링 코드 업데이트는 로그인 서버를 실행한 채 별도 터미널에서 `npm run build:local`만 실행합니다. 인증 서버 프로세스를 종료하면 메모리의 세션이 종료됩니다.
[시연 순서·제약](docs/DEMO_THIS_WEEK.md) · [웹 개발 안내](apps/web/README.md)

## 검증과 배포 범위

12월 11일 개발판에서는 한 획 또는 여러 획으로 그린 평면이 하나의 닫힌 외곽으로 이어지면 기기에서 바로 매스로 만들 수 있습니다. **채팅 히스토리 → 모델 피드백 → 피드백 MD 받기**에서 선택한 버전까지의 요청, 결과, 검토 메모를 내려받을 수 있습니다. 두 기능은 운영 배포 전입니다. [사용 흐름과 측정 결과](docs/ARCHITECTURAL_SKETCH_STRATEGY.md)

채팅 복구 릴리스에서 Node 테스트 65개가 통과했습니다. 빈 iPad WebKit 테스트 환경에서 다른 다운로드가 대기 중이어도 목록이 표시되고 선택한 모델이 열리는 것을 확인했습니다. 실물 iPad에서의 복원 시간은 아직 측정하지 않았습니다. 릴리스별 결과는 [구현 현황](docs/IMPLEMENTATION_STATUS.md)에 기록합니다.
실제 로컬 AI 요청 완료 기록은 있으나 복잡한 요청 품질 및 모든 입력 경로를 보장하지 않습니다.
자동 테스트의 fixture는 AI 생성 결과가 아닙니다.

**원래 CAD Phase 00 및 전체 AI MVP gate는 BLOCKED**입니다.
Rhino 8 데스크톱 수동 열기, iPad 실기기·음성·공유 앱·LiDAR 검증은 남아 있습니다.
[LiDAR 동반 앱 소스](apps/capture/README.md)는 Xcode·실기기 미검증입니다.

[기존 비공개 Sites 배포](https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site)는 과거 0.3.0입니다.
최신 로컬 로그인/UI 변경이 반영된 원격 서비스가 아닙니다. Git push와 서비스 배포는 별개입니다.
별도 오픈소스 공개 후보는 준비 단계이며 기존 저장소 푸시가 후보의 공개 발행을 의미하지 않습니다.

## 문서

- [ChatGPT 프로젝트에서 Rhino 모델을 보고 수정하는 흐름](docs/CHATGPT_RHINO_WORKFLOW.md) — 계란판 원본·수정본 비교, PC·iPad 연동 범위, 마킹 시제품 검증.
- [건축 스케치 생성 전략과 첫 성능 측정](docs/ARCHITECTURAL_SKETCH_STRATEGY.md)
- [건축가의 손스케치가 건물로 이어지는 과정과 IDEASTAGE의 해석](docs/research/architectural-references/sketch-to-idea.md) — 후지모토·쿠마의 원도, 건축가 설명, 준공작, 실제 생성 메시를 함께 읽습니다.
- [14개 건축가·사무소의 사례 목록과 출처](docs/research/architectural-references/practice-intent.md)
- [개발 명세와 결정 우선순위](docs/DEVELOPMENT_SPEC.md)
- [구현·검증 현황](docs/IMPLEMENTATION_STATUS.md)
- [로그인·Rhino 출력](docs/ADR/006-login-composer-rhino-export.md)
- [선택 문맥·추가/삭제 수정](docs/ADR/007-contextual-revision-focus.md)
- [표면·Rhino 마우스·스케치 카드](docs/ADR/008-view-surface-mouse-sketch.md)
- [iPad 전달 설계](docs/ADR/002-ipad-delivery.md) · [비용](docs/COSTS.md)

## 과거 Phase 00 CLI — 보존 기록

아래는 독립적인 초기 CAD 실험 경로이며 현재 앱 실행이나 3D 메시 생성의 전제 조건이 아닙니다.

### Phase 00 Python CLI

Python 3.12 권장. Python 3.9 이상 지원 선언; 이번 로컬 검증은 기존 환경의 3.9에서 수행.
Rhino 데스크톱과 유료 계정 없이 아래 로컬 box/extrude 테스트를 실행할 수 있습니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -e ".[test]"
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts/run_fixture_report.py
```

Linux/macOS에서는 `.venv/bin/python`을 사용합니다. CI 설정은 Ubuntu/Python 3.12이며,
이 세션에서는 원격 CI를 실행하지 않았습니다. 환경변수는 `.env.example`에 설명되어
있습니다. CLI는 `.env`를 자동 로드하지 않으므로 셸/비밀관리 도구에서 주입합니다.

## 실제 CAD 생성

```powershell
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F01-box.json
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F02-rotated-masses.json
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F04-sloped-prism.json
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F08-scale-and-move.json --scale 2
```

출력은 `output/<version UUID>/`의 독립 버전 디렉터리입니다.

| 파일 | 의미 |
|---|---|
| master.3dm | IR 변환이 반영된 base CAD, mm Z-up |
| model.3dm | export 배율을 한 번 적용한 CAD |
| model.glb | model.3dm을 다시 읽어 파생한 mesh, m Y-up |
| design-ir.json | 안정적 UUID를 적용한 모델 계약 |
| manifest.json | CAD GUID / GLB node / object ID / 경계·단위 |
| validation.json | 자동 검증, 한계, 제공자, 사용량, 원본 해시 |
| checksums.json | 최상위 산출물 SHA-256 |
| sources/ | CLI 입력 원본, 복수 스케치와 텍스트(제공 시) |

`CAD_VALIDATED`는 자동 검증 상태입니다. Rhino에서 실제 열고 편집했다는 뜻이 아닙니다.
실패한 작업은 이전 버전을 덮어쓰지 않습니다. 별도의 current 포인터나 DB는 없습니다.
강제 중단된 작업의 `.pending-*` 디렉터리는 미발행 상태이며 사용하지 않습니다.

## Fake와 실제 AI

```powershell
# 명시적 테스트 모드. 자연어를 해석하지 않습니다.
.\.venv\Scripts\python.exe -m ideation.cli generate --fake-plan packages/geometry-fixtures/fake-plan.json

# 모순 입력 응답 검증: CAD 생성 없이 needs_clarification, exit 2
.\.venv\Scripts\python.exe -m ideation.cli generate --fake-plan packages/geometry-fixtures/F06-conflicting-dimensions.json

# OPENAI_API_KEY, OPENAI_MODEL을 서버 환경변수에 주입한 후 실제 API 호출
.\.venv\Scripts\python.exe -m ideation.cli generate --prompt "폭 12000 깊이 12000 높이 4000mm 매스" --image sketch1.png --image sketch2.jpg
```

PNG/JPEG 8장까지, 합계 기본 10MB, 이미지당 2천만 픽셀 제한입니다. 원본은 보존하고
AI 입력만 EXIF 보정·2048px 리사이즈합니다. HEIC/영상/음성은 후속 단계입니다.
AI response는 plan/needs_clarification/unsupported로 구분하고 refusal/incomplete를
오류 처리합니다. API 실패 뒤 Fake로 전환하지 않습니다. 실제 API 연결은 미검증입니다.

CLI exit: 0 성공, 1 오류/BLOCKED, 2 확인 질문/미지원. MAX_JOB_SECONDS(기본 120)는
전체 CLI 하위 프로세스 시간 제한입니다. SDK 자동 재시도는 꺼져 있습니다.

## Rhino.Compute (고급 연산)

승인된 Compute 서버와 라이선스를 준비하고 `RHINO_COMPUTE_URL`, `RHINO_COMPUTE_KEY`를
서버 환경변수로 설정합니다. HTTPS를 사용하며 로컬 테스트만 loopback HTTP를 허용합니다.
서버 API나 Rhino 포트를 iPad에 직접 공개하지 않습니다.

```powershell
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F03-courtyard.json --backend compute
.\.venv\Scripts\python.exe -m ideation.cli generate --ir packages/geometry-fixtures/F05-loft.json --backend compute
# 별도 실제 엔진 검증을 의도적으로 켠 후 실행 (서버 비용이 발생할 수 있음)
$env:IDEATION_LIVE_COMPUTE = "1"
.\.venv\Scripts\python.exe -m pytest tests/test_live_compute.py -q
```

공식 Compute API의 Boolean/Loft/meshing 어댑터는 작성했지만 실제 서비스가 구성되지
않아 연동은 BLOCKED입니다. 로컬 형상으로 고급 연산 결과를 가장하지 않습니다.
범위·제한은 [ADR 001](docs/ADR/001-phase00-geometry.md)에 있습니다.

## 계약과 검증 자료

```powershell
.\.venv\Scripts\python.exe -m ideation.cli schema
```

`packages/contracts/`에 JSON Schema를 생성합니다. 샘플 IR은
`packages/geometry-fixtures/`, 결과 요약은 `docs/TEST_REPORTS/phase00-fixtures.json`입니다.
Rhino 수동 검증은 [체크리스트](docs/TEST_REPORTS/RHINO_MANUAL.md)를 따릅니다.

독립 GLB 규격 검사 재현(선택, Node.js 필요):

```powershell
npm install --prefix .local/glb-validation --no-audit --no-fund gltf-validator@2.0.0-dev.3.10
node scripts/validate-glb.cjs
```

검증 결과: Python 42 passed / 실제 Compute 6 skipped, 기존 GLB 4개 오류·경고 0.
최신 PWA는 브라우저 테스트 10개와 추가 대상 격리 테스트 1개, 업데이트 정책 6개 통과.
브라우저 생성 3DM의 치수·솔리드·객체 ID·GLB 정점 일치도 독립 검증했습니다.
실제 iPad/Pencil·Rhino 수동 편집·실제 AI 및 고급 CAD Gate는 아직 미검증입니다.

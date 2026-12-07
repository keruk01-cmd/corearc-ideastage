# IDEATION STUDIO

iPad 기반 건축 매스 생성·수정 앱입니다. 전체 화면 3D와 반투명 플로팅 UI,
치수 기반 매스 생성, 대상별 높이·회전·이동·배율 수정, 변경안 비교·적용·이력,
길이 측정, 3DM/GLB 내보내기를 제공합니다. Safari 홈 화면에 설치하는 PWA입니다.

마크업은 수정 의도를 전달하는 스케치입니다. **현재 실제 형상 변경은 명시한 수치로
수행하며, 자유 스케치·자연어의 AI 해석은 아직 연결하지 않았습니다.**
CAD와 이력은 현재 기기에만 저장됩니다. 두 사용자 간 동기화는 미구현입니다.

[비공개 앱 열기](https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site) ·
[사용·설치·업데이트 안내](docs/PWA_PREVIEW.md)

원본 요구사항: [개발 명세](docs/DEVELOPMENT_SPEC.md).
현재 범위와 장애: [구현 현황](docs/IMPLEMENTATION_STATUS.md).
대표님 배포: [iPad 설치·업데이트 설계](docs/ADR/002-ipad-delivery.md), [비용 검토](docs/COSTS.md).

## 설치

### PWA 개발

```powershell
cd apps/web
npm ci
npm run build
npm run preview
```

로컬 미리보기: http://127.0.0.1:4173. 새 터미널의 `apps/web`에서 `npm test`와
`npx playwright test`로 검증합니다. Playwright는 설치된 Chrome을 사용합니다.
브라우저 출력 CAD의 독립 검증은 루트에서
`.\.venv\Scripts\python.exe scripts/check-browser-cad.py`를 실행합니다.
E2E가 만든 `apps/web/test-results/cad/`와 아래 Python 의존성이 먼저 필요합니다.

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

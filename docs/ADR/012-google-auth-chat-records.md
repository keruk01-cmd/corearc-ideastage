# ADR 012 · 운영 Google 로그인과 제출한 채팅 기록

운영 앱은 corearc.kr/ideastage에서 Google로 로그인한다. 회사 Supabase Auth로 사용자를 확인하고, 인증된 이메일의 도메인이 정확히 `thesystemlab.com`인 계정에 회사 AI 호출을 허용한다. 개인 ChatGPT 로그인은 로컬 개발에서 유지한다.

## 관리자용 요청 기록

운영 요청이 모델 처리 대상으로 접수되면 Supabase에 사용자 ID, 이메일, 대화 ID, 요청 ID, 제출한 텍스트, 시간, 처리 상태를 기록한다. 성공 시 사용한 AI 모델과 토큰 사용량을 기록한다. 운영 관리자는 Supabase Table Editor의 `public.ideastage_chat_inputs`에서 `email`과 `chat_id`로 조회한다. 로그인 화면에 수집 항목과 관리자 열람을 안내하며 원문 테이블 조회 권한은 관리자로 제한한다.

초안, 이미지·영상·음성 파일, 인증 정보는 관리자용 요청 테이블의 수집 대상에서 제외한다.

## 사용자 작업 복원

모델 버전, 대화 메모, 초안, 스케치와 참고 자료, 프로젝트 구성은 계정별 작업 데이터로 IndexedDB와 Supabase에 저장한다. 새 기기는 같은 계정의 목록에서 제목과 프로젝트 구성을 먼저 읽는다. 사용자가 채팅을 선택하면 그 모델과 대화 메모를 우선 내려받고, 나머지 자료는 백그라운드에서 동기화한다.

모델 버전은 마지막 데이터 조각까지 저장된 뒤에 목록에 반영된다. 목록 정보가 없는 구버전 데이터도 본문을 내려받아 복원할 수 있다. 관련 SQL은 [모델 저장 기록](../../supabase/model-records.sql)과 [작업 목록](../../supabase/workspace-directory.sql)에 있다.

## 운영 구성

관리자용 요청 테이블의 초기 스키마는 seumauto의 `supabase/migrations/20261210090000_ideastage_chat.sql`에 있다. 운영 프로젝트 flxwmafcbzrpwhtpnzzc에서 Edge Function ideastage가 서버 비밀값 IDEASTAGE_OPENAI_API_KEY를 사용한다. 운영 키는 프런트엔드 빌드 변수에 넣지 않는다.

운영 빌드는 apps/web에서 IDEASTAGE_HOSTED=1 및 COREARC의 공개 키 VITE_IDEASTAGE_ANON_KEY를 설정한 뒤 npm run build:local을 실행한다. dist/hosted를 corearc_web의 ideastage 디렉터리에 반영한다. 기존 해시 자산을 유지해 열려 있는 앱이 안전하게 업데이트되도록 한다.

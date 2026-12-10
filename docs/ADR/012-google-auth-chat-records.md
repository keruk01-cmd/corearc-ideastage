# ADR 012 · 운영 Google 로그인과 제출한 채팅 기록

운영 앱은 corearc.kr/ideastage에서 Google로 로그인한다. 회사 Supabase의 Auth 사용자 확인과 인증된 이메일의 정확한 thesystemlab.com 도메인 검사을 모두 통과한 계정만 회사 AI를 호출할 수 있다. 개인 ChatGPT 로그인은 로컬 개발에서 유지한다.

운영 요청이 모델 처리 대상으로 접수되면 Supabase에 사용자 ID, 이메일, 대화 ID, 요청 ID, 제출한 텍스트, 시간, 처리 상태를 기록한다. 성공 시 모델과 토큰 사용량을 기록한다. 운영 관리자는 Supabase Table Editor의 public.ideastage_chat_inputs에서 email과 chat_id로 조회한다. 초안·이미지·영상·음성 파일·인증 정보는 이 테이블에 기록하지 않는다. 로그인 화면에 수집 항목과 관리자 열람을 안내한다. 일반 앱 사용자에게 원문 테이블 조회 권한을 부여하지 않는다. 모델 버전 및 초안은 계정별로 구분한 기기의 IndexedDB에 보관한다.

DB 스키마 정본은 seumauto의 supabase/migrations/20261210090000_ideastage_chat.sql이다. 운영 프로젝트 flxwmafcbzrpwhtpnzzc에서 Edge Function ideastage가 서버 비밀값 IDEASTAGE_OPENAI_API_KEY를 사용한다. 운영 키는 프런트엔드 빌드 변수에 넣지 않는다.

운영 빌드는 apps/web에서 IDEASTAGE_HOSTED=1 및 COREARC의 공개 키 VITE_IDEASTAGE_ANON_KEY를 설정한 뒤 npm run build:local을 실행한다. dist/hosted를 corearc_web의 ideastage 디렉터리에 반영한다. 기존 해시 자산을 유지해 열려 있는 앱이 안전하게 업데이트되도록 한다.

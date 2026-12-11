# 건축 스케치의 의도와 준공 사례

[원본 손스케치를 IDEASTAGE에 넣고, 실제 생성 메시와 건축가의 설명을 함께 읽은 두 사례](sketch-to-idea.md)

2026-12-11. 초기 매스 스케치에서 무엇을 반드시 입체로 옮겨야 하는지 조사했다. 예를 들어 하나의 지붕선이 여러 실을 연결한다면, 모델을 돌려 보아도 그 연속성과 실 사이의 빈 곳이 유지되어야 한다. 이후 준공 단계에 추가된 창틀과 마감은 초기 스케치에 그 세부가 있었음을 입증하지 않는다.

## 수집과 검토 범위

| 자료 | 이번 조사량 | 기록 및 사용 범위 |
|---|---:|---|
| 프로젝트 갤러리 | 14곳, 35개 프로젝트, 도판 909점 | 갤러리 안에서 고유 도판 주소를 세었다. 도면·다이어그램·모형·사진을 포함한다. [프로젝트별 도판 색인](practice-galleries.jsonl) |
| 미술관 소장품 | MoMA 건축 자료 123건 | 공개 CSV에서 건축으로 분류되고 참여 작가·사무소의 이름이 일치하며 소장품 URL이 있는 레코드를 추출했다. 공동 저자, 매체, 연도, 작품명을 보존했다. 미실현안도 포함한다. [색인](practice-collection.jsonl) · [원본 데이터](https://github.com/MuseumofModernArt/collection) |
| 설계 자료와 준공 상태 비교 | 프로젝트 30건 | 갤러리 28건은 같은 프로젝트의 도판 두 장을 열어 대조했다. 빌라 코스모스와 2013 서펜타인 파빌리온 2건은 운영사·전시기관 자료로 보완했다. 각 항목에 도판의 종류, 두 출처와 해석 범위를 기록했다. [비교 기록 30건](../../../apps/web/server/sketch-precedents.json) |

갤러리의 자료 종류는 캡션·파일명의 단서에 따른 1차 분류다. 비교 사례에서는 실제 도판을 보고 종류를 다시 판독했다. 서로 다른 목록에는 같은 프로젝트가 등장하므로 위 수치는 합산하지 않는다. 원본 이미지의 열람 링크와 분석을 보관했다. MoMA의 공개 메타데이터로 이미지의 학습 이용 권한을 추정하지 않았다.

## 14곳의 비교 결과

아래의 ‘읽을 관계’는 도판을 비교한 작업자의 해석이다. 건축가가 설명한 의도는 발언이나 기관 자료를 별도로 표시했다. 갤러리 규모는 프로젝트 수와 도판 수 순이다.

| 건축가·사무소 | 갤러리 규모 | 읽을 관계와 그 근거 |
|---|---:|---|
| 안도 다다오 | 2 / 22 | 빛의 교회에서 벽을 가르는 선은 빛이 통과하는 틈이다. 고시노 주택의 단면은 매스 사이 접근로와 대지의 고저차를 함께 보여 준다. [일본 국립근현대건축자료관 원도 전시](https://www.bunka.go.jp/nama/global/eng/exhibitions/1906/index.html?menu=3-10) |
| SANAA | 3 / 72 | 그레이스 팜스에서 지형을 따라 이어지는 지붕과 그 아래 떨어져 있는 실을 각각 읽는다. 시설이 공개한 설계 모형도 검토 가능한 별도 자료다. [Grace Farms](https://gracefarms.org/sanaa) |
| 켄고 쿠마 | 2 / 29 | 아사쿠사 문화관광센터는 층마다 달라지는 지붕의 경사와 수평 바닥 사이 공간이 중요하다. MoMA는 해당 입면 스케치의 작가와 매체를 연필·트레이싱지로 명시한다. [입면 스케치](https://www.moma.org/collection/works/180407) · [준공 프로젝트](https://kkaa.co.jp/en/project/asakusa-culture-tourist-information-center/) |
| 김찬중 / 더시스템랩 | 2 / 73 | 빌라 코스모스의 운영사 자료는 해와 달의 움직임을 설계 배경으로 설명한다. 곡선을 따라가는 설명 표시와 사진에서 보이는 지붕의 끝을 구별했다. [설계 배경과 스케치, PDF 6쪽](https://www.thekosmos.co.kr/files/press-kit/73102161-7544-4f97-8124-a98f860e3d96.pdf#page=6) · [건물 사진, PDF 8쪽](https://www.thekosmos.co.kr/files/press-kit/73102161-7544-4f97-8124-a98f860e3d96.pdf#page=8) |
| 조민석 / 매스스터디스 | 3 / 98 | 다음 스페이스원의 모듈 아래 열린 공간을 도판과 사진에서 대조했다. 2024 서펜타인 파빌리온에서는 주최 기관이 다섯 부분이 중앙의 빈 곳을 둘러싼다고 명시한다. [다음 스페이스원](https://www.archdaily.com/347457/daum-space-1-mass-studies) · [서펜타인](https://shop.serpentinegalleries.org/collections/exhibition-catalogues/products/pavilion-2024-publication) |
| 최욱 / 원오원 아키텍스 | 3 / 46 | 현대카드 쿠킹 라이브러리의 손그림은 사람·도구·조리대의 관계를 설명한다. 실내 사진과 비교해 활동의 도식을 벽의 배치로 잘못 읽을 위험을 기록했다. 원오원과 Blacksheep의 협업이며 개별 손그림의 작가는 확인되지 않았다. [프로젝트 도판과 공동 크레디트](https://www.archdaily.com/873627/hyundai-card-cooking-library-blacksheep) |
| 소우 후지모토 | 2 / 40 | House N에서는 겹겹의 경계, House NA에서는 높이가 다른 바닥판이 읽힌다. 2013 파빌리온은 설계자가 설명한 투과성과 스케치를 함께 확인할 수 있다. [기관 소장 스케치](https://artsandculture.google.com/asset/serpentine-gallery-pavilion-designed-by-sou-fujimoto-concept-sketch/pwGtvP3NbgTbrA) · [설계자 설명과 실현작](https://www.serpentinegalleries.org/whats-on/serpentine-gallery-pavilion-2013-sou-fujimoto/) |
| 자하 하디드 아키텍츠 | 2 / 49 | 비트라 소방서의 도면에서 길게 뻗은 선이 완공 사진의 어느 면에 대응하는지 비교했다. 재단은 설계 도면, 종이 부조 모형, 1993년 건물 사진을 각각 식별한다. [자하 하디드 재단 소장품](https://zhfoundation.com/collections/vitra-fire-station/) |
| 비야르케 잉엘스 / BIG | 3 / 122 | 8 House에서 경사 동선이 서로 다른 높이를 잇는다. 색칠된 띠는 그 흐름을 읽는 단서다. Mountain Dwellings의 공동 설계 크레디트는 PLOT의 BIG와 JDS에 있다. [8 House](https://eumiesawards.com/heritageobject/8-house/) · [Mountain Dwellings](https://www.archdaily.com/15022/mountain-dwellings-big) |
| OMA | 3 / 139 | 시애틀 중앙도서관의 프로그램 단면은 어긋난 플랫폼과 그 사이 공간을 보여 준다. CCTV 본사는 두 다리 위에서 연결되는 매스 아래로 관통부가 남는다. [OMA 시애틀 중앙도서관](https://www.oma.com/projects/seattle-central-library) · [CCTV 도판](https://www.archdaily.com/236175/cctv-headquarters-oma) |
| MVRDV | 2 / 88 | 마르크탈은 아치 윤곽 안에서 홀이 실제로 열려 있어야 한다. Valley는 큰 단차와 실루엣이 먼저 읽히며, 설계자는 초기 손그림이 이후 작업의 기준이 되었다고 설명한다. [마르크탈 도판](https://www.archdaily.com/553933/markthal-rotterdam-mvrdv) · [비니 마스 인터뷰](https://zuidas.nl/en/blog/2021/05/04/architect-winy-maas-on-his-design-for-valley/) |
| 프랭크 게리 | 3 / 65 | 월트 디즈니 콘서트홀의 곡선은 여러 번 다시 그려졌다. 서로 다른 안을 한 모델에 합치지 않도록 같은 단계의 평면과 외피를 확인한다. [게티의 설계 아카이브](https://gehry.getty.edu/) |
| 노먼 포스터 / Foster + Partners | 2 / 17 | 독일 연방의회 돔 단면은 중앙부와 경사로, 기존 건물의 경계를 보여 준다. 홍콩상하이은행 자료는 한 장에 여러 투영이 들어간 별도 사례다. [의사당 돔 단면과 사진](https://www.archdaily.com/775601/ad-classics-new-german-parliament-reichstag-foster-plus-partners) · [MoMA 소장 도면](https://www.moma.org/collection/works/361) |
| 리처드 마이어 | 3 / 49 | 스미스 하우스의 손그림과 외관으로 열리는 방향을 대조했다. 더글러스 하우스에서는 경사지 위쪽 진입교가 어느 층과 만나는지가 중요하다. [스미스 하우스](https://www.archdaily.com/889769/ad-classics-smith-house-richard-meier-and-partners) · [더글러스 하우스](https://www.archdaily.com/61276/ad-classics-douglas-house-richard-meier) |

## 생성과 검증에 반영한 사항

- 새 스케치에서는 먼저 보존할 관계를 읽고, 결과 요약에 그 관계를 짧게 남긴다. 한 획이어도 명확한 단차나 관통부는 반영한다. 두께·깊이처럼 형상 생성에 필요한 값은 추정할 수 있고, 근거가 없는 창 분할과 난간·마감은 생략한다.
- 사용자가 특정 건물의 비교·복원을 요청하면 해당 작품의 설계 도판과 준공 출처를 검색 단서로 제공한다. 출처 인용은 실제로 회수한 자료에서만 만든다. 사용자 스케치의 표시와 상세 수준이 새 설계를 결정한다. 설명 없이 첨부만 보낸 새 작업에서는 웹 검색 도구를 호출할 수 없게 했다.
- 자체 제작한 합성 스케치로 다섯 조건을 검사한다. 시선이 그려진 단면, 한 장의 평면·입면, 오른쪽에 틈 하나가 있는 벽, 같은 두 사각형을 중정 또는 솟은 매스로 지시한 두 조건이다. 고정 메시에서 틈을 메우거나 옥상 구조물·발코니를 덧붙이면 실패한다. 중정과 솟은 매스의 결과를 서로 바꿔 넣어도 실패한다. 이 검사는 정면·평면 투영의 표본점에서 보이는 형상을 측정한다.
- 아래 실모델 평가에서는 동일 스케치와 동일 모델 버전을 사용해 다섯 조건의 실제 출력을 비교했다. 다음 검증 대상은 아카이브에 없는 익명 스케치와 기존 매스의 한 부분만 표시한 수정이다. 자유 스케치에서는 그린 사람이 어느 해석을 발전시키고 싶은지와 그 이유를 기록한다.

평가기는 `apps/web`에서 `node scripts/eval-architectural-views.mjs --self-check`로 오프라인 검증한다. 실제 전후 비교는 `node scripts/eval-architectural-views.mjs --ideastage <이전-media-modeling.md> <이전-model-api.mjs>`로 실행한다. 두 경로는 의존성을 함께 보존한 이전 개발판의 파일이어야 한다. 이 옵션은 서버 측 IDEASTAGE 자격증명을 사용한다.

## IDEASTAGE 회사 API로 실행한 결과

2026-12-11에 운영 Supabase 비밀값과 평가용 IDEASTAGE 전용 키의 SHA-256 지문이 일치함을 확인했다. 이 키로 `gpt-6.2-astra`에 로컬 평가기에서 직접 추론을 요청했다. 변경 전은 커밋 `3e05c43`, 변경 후는 스케치 의도 해석 지침이 적용된 개발판이다. 동일 합성 도면·지시·모델·추론 강도 `low`로 조건당 버전별 한 번씩 총 10회 실행해 모두 메시를 생성했다. 운영 배포와 iPad 실기기 동작은 이 측정에 포함되지 않았다.

| 조건 | 변경 전 통과 표본점 | 변경 후 통과 표본점 |
|---|---:|---:|
| 시선이 표시된 단면 | 6/6 | 6/6 |
| 같은 건물의 평면과 입면 | 6/6 | 6/6 |
| 치우친 틈 하나가 있는 벽 | 52/52 | 52/52 |
| 안쪽 사각형을 비운 중정 | 10/10 | 10/10 |
| 안쪽 사각형을 높인 매스 | 11/12 | 12/12 |

모든 표본점을 만족한 조건은 변경 전 4/5, 변경 후 5/5였다. 차이는 솟은 매스의 정면에서 X=-1.6m, Y=4.6m 위치에 형상이 있었는지였다. 이 한 조건의 한 차례 차이로 자유 스케치 전반의 개선 폭을 추정하기는 어렵다.

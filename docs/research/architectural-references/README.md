# 건축 스케치와 실제 건물 비교 조사

요청한 동아시아·유럽·북미 건축가와 사무소 14곳의 추가 조사 및 모델 적용 결과는 [건축 스케치의 의도와 준공 사례](practice-intent.md)에 정리했다.

2026년 12월 11일 개발판 기준. 세 공식 아카이브에서 프로젝트 페이지 174개를 열어 자료 항목 4,379개를 색인했다. 이 중 스케치가 명시된 서로 다른 프로젝트 38개에서 스케치 1장과 비교 사진 1장을 골라 공개 미리보기 76장을 직접 대조했다. 이 문서의 판단은 작업용 시각 분석이다. 건축가의 의도나 설계 변경 사유는 문헌에 근거가 있을 때만 건축가에게 귀속한다.

## 수집 범위

| 기관 | 확인한 프로젝트 페이지 | 색인한 자료 항목 | 직접 대조한 프로젝트 |
|---|---:|---:|---:|
| [렌초 피아노 재단](https://www.fondazionerenzopiano.org/en/project/?mode=box) | 47 | 2,819 | 15 |
| [알바 알토 재단](https://www.alvaraalto.fi/en/works/architecture/) | 49 | 467 | 23 |
| [르 코르뷔지에 재단](https://www.fondationlecorbusier.fr/work_architecture-sitemap.xml) | 78 | 1,093 | 0 |
| 합계 | 174 | 4,379 | 38 |

프로젝트의 키는 기관의 정식 페이지 URL이다. 피아노 재단의 도면·모형·이미지 카드, 알토 재단의 설명이 붙은 갤러리 슬라이드, 르 코르뷔지에 재단의 영어 프로젝트 페이지 중 일반 프로젝트 접두사 `projects-`를 제외한 페이지의 슬라이드를 읽었다. 같은 페이지의 동일 이미지와 크기만 바뀐 르 코르뷔지에 재단의 썸네일은 한 번만 센다. 4개 페이지에는 이 방식으로 읽을 수 있는 갤러리 자료가 없었다. 한 도면에 복수의 투영이 있어도 자료 한 건이다. 여러 페이지에 걸쳐 동일 건물의 증축·개수 기록이 있을 수 있다.

각 항목에 원자료를 다시 찾을 수 있는 식별자를 남겼다. 자료 종류는 제목·설명·갤러리 분류를 기준으로 부여했다. 피아노와 알토 자료에서 스케치로 표시된 항목은 각각 56개와 28개였다. 르 코르뷔지에 자료의 사진가 표기와 일반 캡션만으로는 초기 스케치를 안정적으로 식별하기 어려웠다. 이 아카이브는 향후 수동 검토 대상으로 남겼다. [프로젝트별 자료 색인](catalogue.jsonl)

## 모델에 반영한 판단

- **한 장 안에서 도면의 역할을 판독한다.** 평면, 단면, 입면, 접합 상세가 함께 있으면 공통 모서리·축·층 레벨을 찾아 하나의 건물로 결합한다. 부분 상세를 건물 전체의 윤곽으로 확대하는 오류를 점검한다.
- **그린 선과 만들 부재를 구분한다.** 햇빛·시선·동선은 공간을 설명한다. 광선은 개구부의 위치를 읽는 데 쓰고, 구조 부재로 만들 때는 두께·지지점·반복 같은 근거를 찾는다. 무게를 받는 방사형 팔은 실제로 존재할 수 있으므로 대각선 전체를 지우는 규칙도 피한다.
- **빈 공간을 형상 검사의 대상으로 삼는다.** 중정·출입 통로·테라스는 건물 외곽이 비슷해도 소실될 수 있다. 단면과 두 번째 투영에서 하늘이나 통로가 실제로 열려 있는지 점검한다.
- **스케치와 사진의 시기·범위를 맞춘다.** 초기 설계 복원, 준공 상태 재현, 사용자 스케치에 따른 새 설계는 서로 다른 목표다. 현장 골조 사진, 증축 후 사진, 시공되지 않은 안에는 그 성격을 표시한다. 나무·담장·시점 때문에 가려진 부분은 추정으로 남긴다.

공개 건물을 명시해 비교·재현하도록 요청하면 서버는 검토한 사례에서 최대 두 건의 출처 후보, 도판 위치, 관찰 범위를 전달한다. 실제 웹 검색에서 얻은 출처가 있어야 해당 경로의 모델 계획을 확정한다. 일반 스케치 요청에는 건물별 자료를 일괄 삽입하지 않는다. 시각 자료에서 얻은 공통 판단은 개발판의 건축 모델링 지침에 반영했다. 재단 원본 이미지의 학습·재배포 권한은 확인되지 않았다. 저장소에는 자료 식별자와 자체 관찰을 수록했고, API 시험 입력은 자체 제작한 합성 도면을 사용했다.

## 직접 대조한 38개 프로젝트

비교의 주된 성격을 한 건당 하나로 기록했다. 공간 관계를 직접 확인한 쌍이 10개, 일부만 대조할 수 있었던 쌍이 21개, 축척이나 대상이 달랐던 쌍이 5개, 시공 중 사진이 1개, 초기안과 실현안의 차이를 문헌에서도 확인한 쌍이 1개였다. 이 수치는 모델 정답률과 별개다. 피아노 재단 식별자는 상세 페이지의 섹션이고, 알토 재단 숫자는 갤러리에 표시되는 슬라이드 순번이다.

| 프로젝트와 원자료 | 스케치 / 비교 사진 | 판단 | 관찰 |
|---|---|---|---|
| [Centro Botin](https://www.fondazionerenzopiano.org/en/project/centro-botin/) | section-drawings-1378 / section-images-1372 | 부분 비교 | 두 상부 볼륨 사이가 벌어져 있다. 해의 경로와 각도 표시는 지붕 부재의 윤곽으로 쓸 수 없다. |
| [Stavros Niarchos Foundation Cultural Center](https://www.fondazionerenzopiano.org/en/project/stavros-niarchos-foundation-cultural-center/) | section-drawings-1209 / section-images-1177 | 부분 비교 | 한 장에 배치·단면·부분 연구가 함께 있다. 항공사진은 공원과 건물의 배치를 보여 주지만 지붕 단면 치수는 읽기 어렵다. |
| [MUSE, Le Albere Area and University Library](https://www.fondazionerenzopiano.org/en/project/muse-le-albere-area-and-university-library/) | section-drawings-1061 / section-images-1054 | 비교 범위 다름 | 스케치는 지붕 접합부, 사진은 건물 전체의 꺾인 지붕선이다. 사진 속 실루엣으로 접합 상세를 검증할 수 없다. |
| [Valletta City Gate](https://www.fondazionerenzopiano.org/en/project/valletta-city-gate/) | section-drawings-1332 / section-images-1271 | 부분 비교 | 배치 스케치의 접근축은 입구 사진과 함께 볼 수 있다. 사진 한 장에서 성벽 뒤의 배치까지 추적하기는 어렵다. |
| [Intesa Sanpaolo office building](https://www.fondazionerenzopiano.org/en/project/intesa-sanpaolo-office-building/) | section-drawings-1347 / section-images-1300 | 부분 비교 | 가늘고 높은 주 볼륨은 비교 가능하다. 스케치에 겹쳐 그린 대안들의 선을 최종 입면 격자로 세기 어렵다. |
| [Pirelli Tyre Factory Expansion](https://www.fondazionerenzopiano.org/en/project/pirelli-tyre-factory-expansion/) | section-drawings-1295 / section-images-1246 | 관계 확인 | 스케치의 긴 연결축과 사진에서 길게 이어지는 캐노피가 대응한다. 가운데 축을 독립된 또 하나의 동으로 세지 않는다. |
| [LACMA Expansion: Broad Contemporary Art Museum, Resnick Pavilion](https://www.fondazionerenzopiano.org/en/project/lacma-expansion-broad-contemporary-art-museum-resnick-pavilion/) | section-drawings-1235 / section-images-1210 | 부분 비교 | 배치안은 여러 동의 관계를 다룬다. 보행 시점 사진은 일부 동과 반복 지붕을 보여 주며 전체 평면을 확정하지 않는다. |
| [Central St.Giles Court](https://www.fondazionerenzopiano.org/en/project/central-st-giles-court/) | section-drawings-498 / section-images-205 | 관계 확인 | 단면 중앙의 외부 광장이 사진에서도 하늘로 열려 있다. 광장을 둘러싼 매스 사이를 하나의 슬래브로 덮으면 이 관계가 깨진다. |
| [High Museum of Art Expansion](https://www.fondazionerenzopiano.org/en/project/high-museum-of-art-expansion/) | section-drawings-1286 / section-images-1233 | 부분 비교 | 배치 스케치와 항공사진에서 여러 동의 조합을 확인할 수 있다. 동 사이 연결부의 닫힘 여부는 확대 자료가 필요하다. |
| [Recupero del Porto Antico di Genova](https://www.fondazionerenzopiano.org/en/project/recupero-del-porto-antico-di-genova/) | section-drawings-1375 / section-images-1329 | 관계 확인 | 한 지점에서 팔이 방사상으로 벌어지는 구조가 사진에 보인다. 방향선과 실제 구조 부재를 가르는 데 지지점이 유용하다. |
| [Cy Twombly Pavilion](https://www.fondazionerenzopiano.org/en/project/cy-twombly-pavilion/) | section-drawings-1135 / section-images-1130 | 부분 비교 | 낮고 긴 지붕선은 두 자료에서 비교할 수 있다. 수목과 담장이 가린 구간의 벽 길이는 보류한다. |
| [IRCAM - Institut de Recherche et Coordination Acoustique/Musique](https://www.fondazionerenzopiano.org/en/project/ircam-institut-de-recherche-et-coordination-acoustique-musique/) | section-drawings-561 / section-images-251 | 비교 범위 다름 | 지하층 평면과 실험실 내부 사진이다. 방 하나의 내부 사진으로 지하층 전체의 외곽을 정할 수 없다. |
| [UNESCO Laboratorio di quartiere a Otranto](https://www.fondazionerenzopiano.org/en/project/unesco-laboratorio-di-quartiere-a-otranto/) | section-drawings-307 / section-images-449 | 관계 확인 | 광장에 설치된 작업소의 넓게 펼쳐지는 덮개가 보인다. 주변 기존 건물은 이 임시 구조물의 일부가 아니다. |
| [Abitazioni a pianta libera a Cusago](https://www.fondazionerenzopiano.org/en/project/abitazioni-a-pianta-libera-a-cusago/) | section-drawings-1302 / section-images-1266 | 부분 비교 | 여러 평면·단면 스터디와 주택의 한쪽 외관을 대조했다. 반복되는 상부 프레임이 보이지만 내부 칸막이 배치는 판독하기 어렵다. |
| [B&B Italia Offices](https://www.fondazionerenzopiano.org/en/project/b-b-italia-offices/) | section-drawings-577 / section-images-331 | 부분 비교 | 접합 스케치와 외부 구조 상세 사진을 함께 볼 수 있다. 국소 상세에서 건물 전체 베이 수를 추정할 근거는 부족하다. |
| [Wolfsburg Cultural Centre](https://www.alvaraalto.fi/en/architecture/wolfsburg-cultural-centre/) | 2 / 1 | 관계 확인 | 여러 상부 매스가 단차를 이루고 하부층이 그 뒤로 물러난 관계가 두 자료에서 읽힌다. |
| [Maison Louis Carré](https://www.alvaraalto.fi/en/architecture/maison-louis-carre/) | 1 / 4 | 부분 비교 | 한 장에 평면과 단면이 겹쳐 있다. 현관 사진은 처마 아래의 비워진 공간을 보여 주며 전체 지붕 높이 변화는 담지 않는다. |
| [Finlandia Hall](https://www.alvaraalto.fi/en/architecture/finlandia-hall/) | 4 / 1 | 부분 비교 | 평면의 공연장 배치와 완성 외관의 솟은 공연장 매스를 대조했다. 평면의 가장 넓은 부분이 곧 가장 높은 부분이라는 보장은 없다. |
| [Säynätsalo Town Hall](https://www.alvaraalto.fi/en/architecture/saynatsalo-town-hall/) | 12 / 11 | 부분 비교 | 의회실 단면의 천장 구조 스케치에 비해 이 실내 사진은 벽과 개구부가 중심이다. 트러스 형상을 검증하려면 천장 시점이 필요하다. |
| [Paimio Sanatorium](https://www.alvaraalto.fi/en/architecture/paimio-sanatorium/) | 5 / 4 | 비교 범위 다름 | 환자 위치와 광선을 그린 단면과 병동 테라스 외관이다. 외관으로 병상에 닿는 광선 각도를 확인할 수 없다. |
| [Studio Aalto](https://www.alvaraalto.fi/en/architecture/studio-aalto/) | 3 / 2 | 관계 확인 | 스케치의 휜 경계와 계단식 마당이 실제 마당에서도 읽힌다. 곡선을 실내의 채워진 매스로 바꾸면 마당이 사라진다. |
| [Muuratsalo Experimental House](https://www.alvaraalto.fi/en/architecture/muuratsalo-experimental-house/) | 2 / 7 | 부분 비교 | 건물·파티오 스케치와 파티오를 향한 실내 사진을 연결했다. 창 너머로 보이는 벽만으로 마당 전체 비례를 재기 어렵다. |
| [Terraced house](https://www.alvaraalto.fi/en/architecture/terraced-house/) | 2 / 5 | 관계 확인 | 계단처럼 밀리는 상부의 집과 아래쪽 테라스가 경사면을 따라 이어진다. 수평 기단 위에 층을 정렬하면 이 관계가 사라진다. |
| [Villa Kokkonen](https://www.alvaraalto.fi/en/architecture/villa-kokkonen/) | 3 / 5 | 부분 비교 | 스케치에서 여러 실의 배치가 보이지만 정원 쪽 외관에 드러나는 것은 일부다. 내부 연결을 검증하려면 평면이 필요하다. |
| [Muurame church](https://www.alvaraalto.fi/en/architecture/muurame-church/) | 2 / 1 | 부분 비교 | 박공지붕과 탑의 조합은 두 자료에 보인다. 정면 사진에서는 탑이 중첩되므로 깊이 방향 간격을 잴 수 없다. |
| [Riola church and parish centre](https://www.alvaraalto.fi/en/architecture/riola-church-and-parish-centre/) | 2 / 3 | 시공 중 비교 | 곡선 리브의 반복이 스케치와 골조 사진에서 확인된다. 사진을 준공 상태로 취급하면 외피와 천장을 누락하게 된다. |
| [Church of the Cross](https://www.alvaraalto.fi/en/architecture/church-of-the-cross/) | 4 / 7 | 비교 범위 다름 | 외형·배치 스터디와 제단 방향 실내 사진이다. 실내 사진은 공간 높이의 단서를 주지만 외부의 전체 윤곽은 보여 주지 않는다. |
| [Wolfsburg church (Heilig-Geist-Kirche) and parish centre](https://www.alvaraalto.fi/en/architecture/wolfsburg-church-and-parish-centre/) | 4 / 7 | 부분 비교 | 여러 대안이 한 장에 놓여 있다. 실내의 휜 천장은 보이지만 어느 대안의 모든 선을 채택했는지는 이 사진으로 정할 수 없다. |
| [Youth association building](https://www.alvaraalto.fi/en/architecture/youth-association-building/) | 3 / 1 | 관계 확인 | 좌우 대칭과 지붕 중앙의 작은 탑이 대응한다. 완성 사진에서 전면의 돌출과 지붕 깊이가 더 명확하다. |
| [Museum of Central Finland](https://www.alvaraalto.fi/en/architecture/museum-of-central-finland/) | 2 / 1 | 부분 비교 | 매스의 높이차가 스케치와 사진에 보인다. 촬영 방향과 주변 식생이 달라 창의 정확한 위치까지 대응하기 어렵다. |
| [Enso-Gutzeit Headquarters building 1959–62](https://www.alvaraalto.fi/en/architecture/enso-gutzeit-headquarters-building-1959-62/) | 3 / 1 | 비교 범위 다름 | 입구의 국소 스케치와 건물 전체 정면 사진이다. 반복 입면의 수와 출입부 상세는 별도의 증거로 읽어야 한다. |
| [Alajärvi Municipal Centre](https://www.alvaraalto.fi/en/architecture/alajarvi-municipal-centre/) | 1 / 2 | 부분 비교 | 배치 스케치에 나타난 여러 동 중 사진에는 시청사의 일부 입면만 보인다. 단일 입면으로 동 사이 각도를 확정할 수 없다. |
| [Villa Väinölä](https://www.alvaraalto.fi/en/architecture/villa-vainola/) | 2 / 1 | 부분 비교 | 평면과 작은 외관 연구가 함께 있다. 수목 사이 정면 사진에서는 중앙 돌출부가 확인되지만 측면 윤곽은 가려져 있다. |
| [Rautatalo Office Building](https://www.alvaraalto.fi/en/architecture/rautatalo-office-building/) | 4 / 5 | 관계 확인 | 투시 스케치와 내부 사진은 모두 중앙의 열린 홀을 둘러싼 상층 가장자리를 보여 준다. 평면 중앙을 모든 층의 바닥으로 채우면 안 된다. |
| [Jyväskylä Workers' Club](https://www.alvaraalto.fi/en/architecture/jyvaskyla-workers-club/) | 2 / 4 | 설계 변경 | 재단은 초기 스케치의 긴 열주 앞마당이 지어지지 않았다고 기록한다. 준공 사진에서 보이는 열주는 건물 하부에 있어 앞마당의 열주와 구분할 수 있다. |
| [Villa Skeppet](https://www.alvaraalto.fi/en/architecture/villa-skeppet/) | 2 / 1 | 부분 비교 | 평면과 단면을 한 장에 그렸다. 준공 사진은 지붕의 높이차를 보여 주지만 후면의 전체 평면을 검증할 수 없다. |
| [Aira building](https://www.alvaraalto.fi/en/architecture/aira-building/) | 2 / 1 | 부분 비교 | 스케치와 외관 사진에서 반복 창을 가진 긴 동이 읽힌다. 정면 일부만 담긴 사진에서 끝단 형태까지 복원하기는 어렵다. |
| [House of Culture](https://www.alvaraalto.fi/en/architecture/house-of-culture/) | 7 / 10 | 관계 확인 | 객석이 무대를 향해 부채꼴로 펼쳐지는 관계가 평면 스케치와 실내 사진에서 보인다. 스케치의 여러 곡선을 겹친 벽으로 만들 이유는 없다. |

## 효과 측정과 다음 수집

개발판에서 한·영 프로젝트명을 찾아 올바른 공식 기록을 요청에 넣는지, 검색 근거가 없을 때 결과를 확정하지 않는지, 일반 설계 요청을 특정 건물로 유도하지 않는지 테스트했다. 자체 제작한 단면과 평면·입면 합본 두 건에는 빈 공간과 재료의 투영 위치를 각각 여섯 곳 지정했다. 기준 메시와 빈 공간을 잘못 채운 메시로 채점기를 검증했다. 실제 추론에서는 로컬 서버 환경의 키에 대해 공급자가 HTTP 401 `invalid_api_key`를 반환했다. 생성 결과, 정확도 변화, 사용자 수정 횟수 및 운영 반영은 미검증이다.

다음 수집은 **공개 건물 100개 이상의 시각 검토, 최소 10개 설계사무소**를 목표로 한다. 이는 아직 달성하지 않은 목표다. 한국·동아시아 등 현재 표본 밖의 지역, 소규모 주거·학교·산업시설, 초기안이 바뀐 사례를 함께 수집한다. 개별 자료의 작성자·설계 단계·영구 식별자·이용 범위를 확인한 다음 건물별로 묶는다. 재단 설명에서 나온 사실, 시각적 관찰, 건축가 검토자의 해석을 별도 필드에 기록한다.

같은 건물의 다른 시점이나 증축 자료를 서로 다른 평가 집합에 넣지 않는다. 이 38건은 개발에 이미 사용했다. 검토에 사용하지 않은 설계사무소·건물과 새로 그린 익명 스케치에서 기존판과 개선판을 같은 조건으로 반복 비교한다. 평가자는 결과 순서를 가린 상태에서 중정·개구부 보존, 가려진 부분의 과잉 생성, 수정 범위 밖 형상 유지와 채택까지 걸린 수정 횟수를 기록한다.

자료 색인은 저장소 루트에서 `python scripts/index_architecture_archives.py --cache .local/architecture-pages`로 재생성할 수 있다. 새로 수집할 때는 새 캐시 디렉터리를 지정한다. 형상 채점기는 `apps/web`에서 `node scripts/eval-architectural-views.mjs --self-check`로 검증한다. 유효한 회사 API 키로 이전 지침 파일 경로를 인자로 주면 같은 합성 입력의 변경 전후 유료 비교를 실행한다.

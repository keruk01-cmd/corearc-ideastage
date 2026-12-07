# IDEATION LiDAR Capture

LiDAR 지원 iPad의 ARKit 메시를 촬영하고 무채색 GLB로 Files에 저장하는 동반 앱 소스.
임의 메시를 convex hull 또는 CAD로 변환하지 않는다. 정밀 모형 복원, 자동 배경 제거,
텍스처, 포토그래메트리는 구현하지 않았다. 작은 모형의 세부는 센서에서 누락될 수 있다.

현재 Windows에서 소스 작성만 수행했다. **Xcode 빌드·서명·실제 iPad 검증은 BLOCKED**.
사용자 iPad Pro 3의 LiDAR 지원을 추정하지 않으며 런타임에서 검사한다.

Mac에서 Xcode와 XcodeGen 준비 후 이 폴더에서 `xcodegen generate`를 실행한다.
생성된 IdeationCapture.xcodeproj를 열어 Signing Team을 지정하고 LiDAR iPad에 설치한다.
시뮬레이터는 LiDAR 검증을 대체하지 않는다. 장기 배포 방식과 Apple 개발자 계정은 미확정.

새 촬영 → 주변 이동 → 촬영 완료 → GLB 저장 → Files에 저장 → PWA 라이브러리의
`3D·스캔 GLB 가져오기`에서 파일을 선택한다. 위치와 크기는 미터·Y-up 그대로 보존한다.
입력 한도는 250,000 삼각형, 내보내기는 32MB다. 캡처 중 앱 전환은 촬영을 중지한다.

실기기 확인: 카메라 거부, LiDAR 미지원, 촬영 중단, 한도 도달, GLB 파일 저장,
동일 모델 PWA 가져오기, 100mm 기준 물체와 크기 비교, 빠진 면·배경 수집 여부.

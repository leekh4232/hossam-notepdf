# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

정적 HTML/CSS (hossam-main 저장소의 `apps/hossam-notepdf/` 폴더, 주소 `https://hossam.kr/apps/hossam-notepdf/`). 디자인 자산은 그 폴더 안에 둔다. 맨 위 「hossam.kr · 블로그」 메뉴의 모양만 `apps/hossam-nav.css`에서 불러온다.

## Users

- 수강생: 아이티윌 수업에서 강사의 교안·노트북을 PDF로 받고 필기하는 학생 (최우선)
- 강사·교육자: 교안을 PDF로 배포하고 필기 영역을 붙이려는 사람
- 일반 VS Code 사용자: Marketplace에서 확장을 찾다 들어온 개발자
- 채용 담당자: hossam.kr 브랜딩 사이트를 타고 들어와 제작자의 작업물을 보는 사람

## Product Purpose

Hossam NotePDF는 Jupyter 노트북(.ipynb)·마크다운(.md)·HTML(.html)을 우클릭 한 번으로 종이 규격 PDF로 바꾸고, PDF 페이지마다 줄노트 필기 영역을 붙이는 VS Code 확장이다. 소개 페이지는 hossam.kr 브랜딩 사이트의 하위 제품 페이지 중 첫 샘플이다. 제품마다 서로 다른 디자인을 적용한다(2026-12-09 사용자 결정). 나머지 제품 페이지(ipynb-md-view, open-with-slidev, vsmdir, repo-sync, soriamp)는 각자 다른 디자인 세계를 고른다. 모든 제품 페이지는 단일 페이지다.

## Positioning

Python·nbconvert·Playwright·Chromium 없이 VS Code 안에서 렌더링부터 저장까지 끝낸다. 변환한 PDF에 글자 복사·검색, 제목 개요(책갈피), 비밀번호, 줄노트 필기 영역이 함께 들어간다.

## Operating Context

- 배포: VS Code Marketplace `leekh.ipynb-pdf-converter` (ext install leekh.ipynb-pdf-converter), 요구 VS Code 1.84+
- 입력: .ipynb · .md · .html (필기 영역은 .pdf도), 탐색기·에디터 탭·셀·명령 팔레트의 우클릭 메뉴
- 용지: A3·A4·A5·B4·B5·Letter·Legal·16:9·태블릿 7종, 세로/가로
- 명령줄·vscode:// 링크로 스크립트·AI 에이전트가 변환을 맡길 수 있다

## Capabilities and Constraints

- 페이지 테마 3종, 코드 하이라이트 11종, 마크다운 미리보기(PDF와 같은 테마)
- 글줄·표 행·그림 중간에서 자르지 않는 페이지 나누기
- 필기 영역 레이아웃: 가로 원본은 아래, 세로 원본은 오른쪽, 피드백 모드는 배너와 분리선
- AES-256 비밀번호와 인쇄·복사·수정·주석 권한
- 소개 페이지는 기능 설명만 짧게 쓴다. 설정 이름·기본값·내부 동작은 README에 둔다 (저장소 CLAUDE.md 규칙)
- 제거된 기능은 소개 페이지에서 언급하지 않는다
- 기능 항목은 짝수 개를 유지한다 (현재 8개)
- 한국어 페이지. 라이선스 MIT, 무료

## Brand Commitments

- 이름: Hossam NotePDF, 제작자 이광호(아이티윌 강사), 도메인 hossam.kr 계열
- 사용자가 원하는 방향: 모던하고 단정할 것. 너무 파격적이지 않을 것. 클로드가 만든 티가 나지 않을 것 (바인딩 제약으로만 기록하며 확장하지 않음)
- Hossam NotePDF 페이지의 방향은 사용자가 "필기 여백"으로 고름 (2026-12-09). 페이지가 Hossam NotePDF 결과물 한 장처럼 놓이고, 왼쪽이 원본, 오른쪽이 줄노트 필기 영역임. 사용자가 완성본을 승인함 (2026-12-09)
- 바이마르 카바레 전단 방향은 사용자가 철회함 (2026-12-09, 너무 파격적)
- 미정: 제품 페이지들이 공유할 요소(hossam.kr 공통 메뉴의 모양과 위치)
- 애플 감성은 사용자가 철회함 (2026-12-09). 방향 후보에 넣지 않는다

## Evidence on Hand

- 아이콘: `apps/hossam-notepdf/assets/icon.png`
- 그림: `apps/hossam-notepdf/assets/pipeline.png`(og:image로 씀), `layout.png`, `themes.png` (다크 버전. 새 페이지는 그림을 인라인 SVG로 그려서 `layout.png`·`themes.png`를 쓰지 않음)
- README 원본 그림: `media/readme/*.svg`·`*.png`
- Marketplace 배지·설치 수는 라이브 값만 사용한다. 후기·고객사·벤치마크는 없으며 지어내지 않는다.
- 스크린샷: 실제 제품 화면 캡처는 아직 없음 (필요하면 사용자가 제공)

## Product Principles

- 우클릭 한 번이라는 단순함이 제품의 약속이다. 페이지도 그만큼 단순해야 한다
- 설치할 것이 없다는 점(의존성 0)을 가장 먼저 믿게 한다
- 설명보다 결과물(PDF와 필기 영역)을 보여 준다
- 제품마다 디자인은 다르되, 각 페이지는 단일 페이지이고 hossam.kr로 돌아가는 길을 둔다

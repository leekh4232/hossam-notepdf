---
version: 1
slug: "docs-index-html"
primary_target: "docs/index.html"
related_targets: []
---

# NotePDF 소개 페이지 (docs/index.html)

- 범위: `docs/index.html` 단일 페이지. 방문자 모드는 Persuade
- 독자: 수강생(최우선), 강사·교육자, 일반 VS Code 사용자, 채용 담당자
- 할 일: 우클릭 한 번으로 노트북·마크다운·HTML이 필기 영역 붙은 PDF가 된다는 것을 이해하고 Marketplace에서 설치한다
- 증거: 실제 우클릭 메뉴 명령 이름, 필기 영역 배치 규칙(세로 원본은 오른쪽, 가로 원본은 아래, 피드백 모드는 배너와 분리선), 기존 페이지의 기능 설명 8가지
- 제약: 기능 설명만 짧게, 기능 항목은 짝수 개(8개), 후기·수치 지어내지 않음, 한국어, 모던하고 단정하게
- 빌드 경로: code-led (이미지 생성 도구 없음)
- 고른 스케치: `.impeccable/mocks/decision/r5-margin.html` (빌드가 맞춰야 할 구성). 비평 기준 이미지: `.impeccable/mocks/decision/r5-margin.png`
- 미정: hossam.kr 공통 메뉴의 모양과 위치. 지금은 hossam.kr로 가는 링크 하나만 둔다
- 알려진 차이: 본문을 넓게 쓰려고 원본 8 : 줄노트 4로 나눴다. 실제 제품의 세로 원본 결과는 1:1이다. 2쪽 그림은 실제 비율로 그린다

## Direction contract

THESIS: 이 웹 페이지가 NotePDF 결과물 한 장처럼 놓인다. 왼쪽은 원본, 오른쪽은 줄노트다. 설명을 읽기 전에 배치가 먼저 제품을 보여 준다. 가운데 제목 아래 같은 크기 기능 카드가 줄 선 소개 페이지의 기본형을 거부한다.

OWN-WORLD: 연회색 책상 위의 흰 종이, 푸른 기가 도는 검정 잉크, 강조색은 남색 하나. 32px 간격의 점선 줄노트가 페이지 전체의 세로 박자다. 글꼴은 Wanted Sans 하나이고 줄노트 위 메모에만 손글씨를 쓴다. 종이마다 꼬릿말에 쪽 번호가 있고, 종이는 그림자 없이 1px 테두리만 가진다.

STORY: 방문자는 배치만 보고 PDF 옆에 필기 칸이 붙는다는 것을 이해하고, Python도 Chromium도 필요 없다는 것을 읽고, VS Code Marketplace에서 설치한다.

FIRST VIEWPORT: 머릿말 줄 아래 흰 종이 한 장. 왼쪽 8/12에 80px 제목 두 줄, 소개 두 줄, 안심 문장, 남색 설치 단추와 GitHub 단추, 복사할 수 있는 설치 명령. 오른쪽 4/12에 줄노트와 남색 손글씨 메모 세 줄. 종이 아래에 꼬릿말 "1 / 4"와 다음 장의 윗부분. 대표 상호작용은 줄노트 칸에 마우스나 펜으로 직접 필기하는 것이다. 연출된 움직임은 없고, 쓰는 대로 잉크가 남는 것이 유일한 움직임이다.

FORM: 필기 여백. 단정한 쪽으로 다시 받은 후보 세 장과 표준형 가운데 사용자가 직접 골랐다(이 회차는 배정 순위가 없음). seed:434321bf997f5ff2

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## 상태

- 사용자가 완성본을 승인해 `docs/index.html`에 반영함 (2026-12-09)
- 남은 일: `DESIGN.md`와 `.impeccable/design.json` 작성

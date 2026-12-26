# 변경 이력

이 프로젝트의 주요 변경 사항을 기록합니다.

형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를, 버전은 [유의적 버전](https://semver.org/lang/ko/)을 따릅니다.

## [0.26.4] - 2026-12-26

### 수정
- 표의 오른쪽 맞춤(`--:`)과 가운데 맞춤(`:-:`)이 PDF와 마크다운 미리보기에서 왼쪽으로 나오던 문제를 고쳤습니다. 노트북의 HTML 출력 표에 적힌 `align`도 그대로 나옵니다.
- 폴더나 파일 이름에 `#` · `?` · `%`가 들어 있으면(예: `C# 자료`) 그림이 나오지 않던 문제를 고쳤습니다.

### 변경
- 설치 파일에서 실행에 쓰지 않는 개발용 파일을 뺐습니다.

## [0.26.3] - 2026-12-26

### 수정
- VS Code를 한국어로 쓸 때 확장 자동 업데이트를 켤지 묻는 알림과 `vscode://` 링크 오류 알림이 영어로 나오던 문제를 고쳤습니다.

## [0.26.2] - 2026-12-26

### 변경
- **도움말**이 여는 사용법 매뉴얼의 주소를 [hossam.kr/apps/hossam-notepdf](https://hossam.kr/apps/hossam-notepdf/usage.html)로 바꿨습니다.
- 신뢰하지 않은 폴더(제한 모드)에서도 우클릭 메뉴가 보입니다. 변환 · 필기 영역 추가 · 미리보기를 고르면 폴더를 신뢰해야 한다고 알리고, **작업 영역 신뢰 관리** 단추로 신뢰 화면을 엽니다. 도움말과 불편한 점 보내기는 그대로 쓸 수 있습니다.

### 수정
- VS Code를 밝은 색 테마로 쓸 때 마크다운 코드 블록의 이름과 괄호가 미리보기와 PDF에서 거의 보이지 않던 문제를 고쳤습니다.
- VS Code 표시 언어가 한국어일 때 변환 알림, 비밀번호 입력창, **로그 보기** 단추가 영어로 나오던 문제를 고쳤습니다.
- 마크다운 미리보기의 개요에서 제목을 누르면 다른 제목이 강조되던 문제를 고쳤습니다.
- 노트북을 연 직후 셀을 누르기 전에는 셀의 **…** 메뉴에 변환과 필기 영역 추가가 나오지 않던 문제를 고쳤습니다.

## [0.26.1] - 2026-12-26

### 추가
- **도움말** 메뉴를 넣었습니다. 우클릭 메뉴 **PDF로 변환** · **필기 영역 추가**의 맨 아래나 명령 팔레트의 **Hossam NotePDF: 도움말**을 고르면 [사용법 매뉴얼](https://hnp.hossam.kr/usage.html)이 기본 브라우저에 열립니다.

### 변경
- 소개 페이지의 [사용법](https://hnp.hossam.kr/usage.html)을 실제 화면 그림과 예제 파일로 따라 하는 매뉴얼로 넓혔습니다.

## [0.26.0] - 2026-12-23

### 추가
- 명령 **불편한 점 보내기**(Send Feedback)를 추가했습니다. 제목과 내용을 적어 전송하면 [이 저장소](https://github.com/leekh4232/hossam-notepdf/issues)의 공개 이슈로 등록됩니다. 처음 보낼 때 브라우저에서 GitHub에 로그인하며, 로그인 정보는 VS Code의 비밀 저장소에만 보관합니다. 함께 보내는 정보는 확장 이름 · 버전과 운영체제 이름 · 버전뿐이고, 보내지 못하면 쓴 글이 그대로 남습니다.

## [0.25.3] - 2026-12-23

### 변경
- GitHub 저장소 이름을 [leekh4232/hossam-notepdf](https://github.com/leekh4232/hossam-notepdf)로 바꿨습니다. 옛 주소는 새 주소로 자동으로 넘어갑니다.

## [0.25.2] - 2026-12-23

### 변경
- 소개 페이지 주소를 [hnp.hossam.kr](https://hnp.hossam.kr/)로 옮겼습니다. 옛 주소 notepdf.hossam.kr은 더 이상 열리지 않습니다.

## [0.25.1] - 2026-12-23

### 변경
- **확장 이름을 Hossam NotePDF로 바꿨습니다.** 명령 범주, 설정 섹션, 마크다운 뷰어, 출력 창 이름도 Hossam NotePDF입니다. 확장 ID(`leekh.ipynb-pdf-converter`)와 설정 이름(`notepdf.*`)은 그대로라 업데이트만 하면 됩니다.

## [0.25.0] - 2026-12-21

### 추가
- `.md` 파일을 미리보기 화면으로 바로 여는 편집기 **NotePDF 마크다운 뷰어**(`notepdf.markdownViewer`)를 추가했습니다. **Reopen Editor With…**에서 고를 수 있고, 기본 편집기로 지정하면 `.md`를 열 때마다 이 화면이 열립니다. 텍스트 편집기는 그대로 기본값입니다.
- 명령 **NotePDF를 마크다운 기본 뷰어로 설정**(Use NotePDF as Default Markdown Viewer)을 추가했습니다. 사용자 설정 `workbench.editorAssociations`에 `"*.md": "notepdf.markdownViewer"`를 넣습니다.

## [0.24.0] - 2026-12-14

### 추가
- 함께 들어 있는 라이브러리 · 글꼴 · 코드 테마의 라이선스를 모은 `THIRD_PARTY_NOTICES.md`를 추가했습니다. 나눔고딕의 OFL 전문도 넣었습니다.

### 변경
- 페이지 테마 `light` · `dark`를 새로 만들었습니다. 청록 강조색 제목, 가로줄만 있는 표, 얇은 테두리 출력 상자를 씁니다. 본문 글꼴은 Noto Sans KR 계열, 코드 글꼴은 D2Coding입니다. 설정 값 이름은 그대로입니다.
- 기본 코드 테마를 새로 만들고 이름을 바꿨습니다. `mdr-dark`는 `notepdf-dark`(NotePDF Dark), `mdr-light`는 `notepdf-light`(NotePDF Light)입니다. 저장해 둔 예전 값은 확장을 켤 때 새 이름으로 바뀌고, 명령줄에서도 예전 이름을 그대로 쓸 수 있습니다.
- `indigo` 테마의 제목 · 본문 · 표 · 인용문은 그대로이고, 실행 출력 상자의 왼쪽 굵은 선이 없어졌습니다.

### 제거
- 크롬 확장 Markdown Reader에서 가져온 스타일과 색을 모두 뺐습니다.

## [0.23.0] - 2026-12-02

### 추가
- 미리보기에서 문단 · 목록 항목 · 표 칸 · 코드 줄 · 제목을 더블클릭하면 같은 편집기 그룹에 `.md` 파일이 열리고, 원본의 그 줄로 커서가 가서 더블클릭한 낱말이 선택됩니다. PDF 출력은 바뀌지 않습니다.

### 수정
- 다른 프로그램에서 `.md`를 고쳐도 미리보기 탭에 바로 반영되지 않고, 소스 탭으로 갔다가 돌아와야 반영되던 문제를 고쳤습니다. 이제 미리보기가 열려 있는 동안 0.5초마다 파일을 확인해 1초 안에 반영합니다. 저장하지 않은 편집이 있으면 그 편집 내용을 보여 줍니다.

## [0.22.1] - 2026-12-02

### 변경
- **PDF 테마로 마크다운 미리보기**가 화면을 나누지 않고 지금 편집기 그룹의 새 탭으로 열립니다. 예전에는 옆 창으로 화면을 나눠 열었습니다.

### 수정
- 미리보기가 열려 있는 `.md` 파일을 다른 프로그램에서 고치면 미리보기에 바로 반영됩니다. 그 파일의 편집기를 닫아 둔 경우에도 반영됩니다.

## [0.22.0] - 2026-12-01

### 추가
- `.md` 파일을 PDF와 같은 페이지 테마 · 코드 테마로 미리 보는 **PDF 테마로 마크다운 미리보기**(Preview Markdown in PDF Theme) 명령을 추가했습니다. 에디터 탭 제목 줄의 미리보기 단추, 우클릭 메뉴(하위 메뉴 없이 바로), 명령 팔레트에서 실행합니다. 옆 창에 열리고, 저장하지 않은 편집과 `notepdf.*` 설정 변경을 0.3초 뒤 바로 반영합니다. 쪽 나누기와 머릿말 · 꼬릿말 없이 PDF 본문 폭 그대로 이어서 보여 주며, 창이 그보다 좁으면 줄바꿈을 유지한 채 축소합니다.
- 미리보기 툴바: 확대/축소(폭에 맞춤 · 50~200%, `Ctrl/Cmd` + 휠 · `+` · `-` · `0`), 오른쪽 개요 사이드바(처음부터 열림. 제목을 누르면 이동, 스크롤하면 지금 보는 절을 강조), 우클릭 메뉴의 변환 명령과 같은 **PDF 변환** · **필기 영역** 단추 묶음(기본 · 비밀번호, `notepdf.teacherMode`를 켜면 강사 마크 · 강사 마크·비밀번호. 결과는 원본과 같은 폴더에 생기고, 저장하지 않은 편집은 먼저 저장). 마지막으로 고른 배율은 VS Code를 다시 열어도 새 미리보기에 적용됩니다. 사이드바 상태 · 스크롤 위치는 다시 그려도 유지됩니다.

### 변경
- 명령 팔레트에서 모든 명령이 `NotePDF:` 범주로 보입니다. 예전에는 변환 명령이 `Jupyter:`, 필기 영역 명령이 `Note:`였습니다.

## [0.21.0] - 2026-12-01

### 추가
- 피드백 문서의 `<!-- feedback ... kind=… -->` 주석 바로 뒤 인용문을 종류별 색 상자로 그립니다(`indigo` 테마). `verdict`는 파랑, `critical`은 빨강, `note`와 일반 인용문은 노랑입니다. 상자 첫 줄(`✏️ Feedback Note` 같은 이름표)은 9.5pt, 판정(`verdict`) 첫 줄은 11pt입니다.

### 변경
- 페이지 테마 `indigo`의 글자 크기를 하나의 기준으로 다시 맞췄습니다. 예전에는 문단 · 목록(0.9배), 표(0.75배), 인라인 코드(고정 크기)의 배율이 겹쳐 요소마다 크기가 제각각이었습니다. 이제 기본 글자 크기(`notepdf.baseFontSize` 16px) 기준으로 본문 10.5pt, 제목 20pt, 절 제목 14pt, 소제목 11.5pt, 표 9.2pt이고, 인라인 코드는 둘러싼 글자의 0.92배입니다. 문단 · 목록 · 제목 · 표 · 인용 상자의 간격도 함께 고쳤습니다.
- `indigo` 테마의 글꼴을 본문 Noto Sans KR, 코드 D2Coding으로 바꿨습니다. 설치되어 있지 않으면 Noto Sans CJK KR · Apple SD Gothic Neo · 맑은 고딕(코드는 Menlo · Consolas)으로 그립니다.
- `indigo` 테마의 표가 열 너비를 내용에 맞춰 나눕니다. 첫 열을 최소 너비로 줄이지 않습니다(`notepdf.tableNowrap`의 줄바꿈 규칙은 그대로).
- `indigo` 테마의 글머리 기호를 브라우저와 같은 원(중첩 목록은 빈 원)으로 그리고, 글자와 간격을 띄웠습니다.
- `indigo` 테마의 제목 위 여백을 넓혀 직전 문단과 더 띄웠습니다. h1 36px, h2 30px, h3 22px, h4 20px, h5 · h6 18px입니다(문서 맨 앞의 h1은 0).
- `indigo` 테마의 인용 상자는 쪽 사이에서 나뉘지 않고 통째로 다음 쪽으로 넘어갑니다. 한 쪽보다 긴 상자만 나뉩니다.

## [0.20.1] - 2026-12-01

### 수정
- 인용문(`>`)이 있는 문서를 페이지 테마 `indigo` · `light` · `dark`로 변환하면 쪽이 바뀌는 자리에서 글자 한 줄이 위아래로 잘려, 앞쪽 맨 아래와 다음 쪽 맨 위에 나뉘어 보이던 문제를 고쳤습니다. 번호 목록이나 문단으로 끝나는 인용문이 하나 있을 때마다 그 아래 내용이 계산한 위치보다 10px쯤 아래에 그려졌고, 문서 맨 끝도 그만큼 잘렸습니다. 쪽이 나뉘는 위치는 그대로입니다.
- 인라인 코드가 있는 줄 바로 아래나 위에서 쪽이 나뉠 때 코드 칩의 테두리 · 배경이나 글자의 아래 끝이 가는 선처럼 옆 쪽에 남던 문제를 고쳤습니다. 쪽 끝이 글자 줄 바로 아래 2px 안에 걸리면 그 줄을 다음 쪽으로 넘깁니다(모든 페이지 테마). 이런 자리에서는 쪽 나눔이 한 줄 달라질 수 있습니다.

## [0.20.0] - 2026-12-01

### 추가
- 페이지 테마 `indigo`를 추가했습니다(`notepdf.pdfTheme: "indigo"`). 밝은 종이에 남색 강조선이 붙은 제목, 머리 줄만 옅게 칠한 표, 둥근 색 박스로 보이는 인용문, 칩 모양의 인라인 코드로 문서를 그립니다. 코드 셀은 `codeTheme`을 따릅니다.

### 변경
- `notepdf.pdfTheme`의 기본값을 `light`에서 `indigo`로 바꿨습니다. 예전 모양을 쓰려면 `"notepdf.pdfTheme": "light"`로 설정합니다.

## [0.19.1] - 2026-11-30

### 변경
- 확장 설명(Marketplace · 확장 목록)과 파이프라인 그림에 명령줄 변환을 반영했습니다. 기능은 바뀌지 않았습니다.

## [0.19.0] - 2026-11-30

### 추가
- **VS Code를 띄우지 않고 명령줄에서 변환할 수 있습니다.** 확장 폴더의 `out/cli.js`를 Node.js로 실행합니다. `node cli.js convert <파일…>`은 `.ipynb` · `.md` · `.html`을 PDF로 바꾸고, `node cli.js note <파일…>`은 `.pdf`(또는 먼저 변환한 `.ipynb` · `.md` · `.html`)에 필기 영역을 붙입니다. 페이지는 PC에 설치된 Chrome · Chromium · Edge를 창 없이 띄워 그리며, VS Code에서 변환한 것과 같은 PDF가 나옵니다(텍스트 층 · 개요 · 페이지 나누기 포함). `.pdf`에 필기 영역만 붙일 때는 브라우저도 필요 없습니다. 설정은 VS Code 사용자 `settings.json`과 파일 위쪽의 가장 가까운 `.vscode/settings.json`에서 `notepdf.*`를 읽고, `--set <이름>=<값>`으로 덮어씁니다. 그 밖의 옵션은 `--password[=<비밀번호>]` · `--mark <all|hossam|jussam>` · `--source-password <비밀번호>` · `--no-user-settings` · `--chrome <경로>`(또는 환경 변수 `NOTEPDF_CHROME`)입니다. 저장한 PDF 경로를 표준 출력에 한 줄씩 찍고, 하나라도 실패하면 종료 코드 1로 끝납니다. 스크립트나 AI 에이전트가 VS Code 없이 변환할 때 씁니다. Node.js 18 이상이 필요합니다.

## [0.18.0] - 2026-11-27

### 추가
- **링크로 변환을 시작할 수 있습니다.** `vscode://leekh.ipynb-pdf-converter/convert?file=<절대 경로>`를 열면(터미널에서 macOS `open`, Windows `start`) 그 파일을 PDF로 변환합니다. `file`을 여러 번 쓰면 차례로 변환합니다. `&password=<비밀번호>`를 붙이면 그 비밀번호로 암호화하고, 값 없이 `&password`만 붙이면 **(비밀번호)** 명령과 같이 기본 비밀번호(`pdfPassword`)를 씁니다(비어 있으면 팝업으로 입력). `&mark=all`(통합) · `hossam`(호쌤) · `jussam`(쭈쌤)을 붙이면 **(강사 마크)** 명령처럼 그 강사 마크를 넣습니다. `teacherMode` 설정과 상관없이 쓸 수 있습니다. 스크립트나 AI 에이전트가 VS Code 밖에서 변환을 맡길 때 씁니다. 외부 웹 페이지가 이 링크를 열 수도 있으므로, VS Code에 열린 작업 폴더 안의 `.ipynb` · `.md` · `.html`만 변환합니다.

### 수정
- **마크다운 코드 블록 안의 코드 블록에 색이 입혀집니다.** ` ````md ` 블록 안에 든 ` ```python ` 같은 블록이 회색 한 덩어리로 나오던 것을, 적힌 언어의 색으로 칠합니다.
- **마크다운 코드 블록의 색이 중간부터 모두 회색으로 바뀌던 문제를 고쳤습니다.** `my_var`처럼 낱말 안의 `_`를 기울임 시작으로 읽어 다음 `_`까지 여러 줄을 기울임으로 칠하던 것을, 표준 마크다운처럼 낱말 안의 `_`로는 시작하지 않고 같은 줄 안에서 닫힐 때만 기울임 · 굵게로 칠합니다.

## [0.17.2] - 2026-11-19

### 수정
- **두 줄에 걸친 인라인 코드가 주변 글자를 가리던 문제를 고쳤습니다.** 바탕색이나 테두리가 있는 인라인 요소(인라인 코드 등)가 줄 끝에서 다음 줄로 넘어가면, 두 줄을 한꺼번에 감싸는 상자로 칠해져 그 문단의 글자가 보이지 않았습니다. 이제 브라우저에서 보이는 대로 줄마다 따로 칠합니다. `.html` · `.md` · `.ipynb` 모두 해당합니다.
- `.html`을 변환할 때 문서를 담는 프레임에 스크롤바가 생기면 그 폭만큼 오른쪽 끝이 잘리던 문제를 고쳤습니다.

### 제거
- **`.html`을 변환할 때 페이지 여백을 묻던 팝업을 없앴습니다.** `.html`도 `.ipynb` · `.md`와 똑같이 언제나 `pdfPageMargin`을 씁니다. 머릿말 · 꼬릿말 · 강사 마크도 항상 들어갑니다.

## [0.17.1] - 2026-11-19

### 변경
- **`.html`을 인쇄 기준으로 변환합니다.** 문서의 `@media print` 규칙은 적용하고 `@media screen` 규칙은 적용하지 않습니다(`not screen`, `screen and (...)`, `<link media="...">`도 같은 기준). 브라우저에서 볼 때만 쓰는 여백을 `@media screen` 안에 둔 문서는 그 여백이 PDF에 들어가지 않으므로, **설정대로**를 고르면 모든 쪽의 네 방향에 `pdfPageMargin`만 들어갑니다.

## [0.17.0] - 2026-11-19

### 추가
- **`.html`을 변환할 때 페이지 여백을 고릅니다.** 선택한 파일에 `.html`이 있으면 **PDF로 변환**과 **필기 영역 추가** 명령이 팝업을 띄우고, **여백 없음 (0 px)** 과 **설정대로 (`pdfPageMargin` 값)** 중 하나를 고릅니다. 스스로 여백을 가진 문서(본문 `padding`, 가운데 놓인 카드 등)는 **여백 없음**을 고르면 문서의 여백과 페이지 여백이 겹치지 않습니다. 여러 파일을 선택했으면 한 번만 묻고, 함께 선택한 `.ipynb` · `.md`에는 언제나 `pdfPageMargin`을 씁니다. 팝업을 닫으면 변환하지 않습니다.
- **여백 없음**으로 변환한 `.html`에는 머릿말 · 꼬릿말 · 강사 마크를 넣지 않습니다(넣을 여백 띠가 없음). 문서의 화면 폭은 용지 폭 그대로(A4 세로면 794 px)가 됩니다. **필기 영역 추가**의 머릿말 · 꼬릿말 · 강사 마크는 새 페이지에 따로 그리므로 그대로 나옵니다.

## [0.16.0] - 2026-11-19

### 추가
- **`.html` 파일을 PDF로 변환합니다.** `.html`을 우클릭하면 **PDF로 변환**과 **필기 영역 추가** 메뉴가 나옵니다. 페이지 테마(`pdfTheme`) · 코드 테마(`codeTheme`) · 글꼴 설정을 입히지 않고 **문서 자체의 스타일 그대로** 변환하며, 페이지 여백의 색도 문서의 배경색을 따릅니다. 문서가 연결한 CSS 파일(`@import` · 배경 그림 · 글꼴 포함) · 스크립트 파일 · 이미지를 함께 넣고, 문서 안의 스크립트를 실행한 뒤 캡처합니다. 용지 크기 · 방향 · 여백, 머릿말 · 꼬릿말, `pageBreakBefore`, 텍스트 층, 제목 개요(책갈피), 비밀번호, 강사 마크는 `.ipynb` · `.md`와 똑같이 적용됩니다. 표지(`coverPage`)와 워터마크(`watermarkImage`)는 `.html`에 넣지 않습니다.
- `.html`의 `prefers-color-scheme` 미디어 쿼리는 VS Code 색 테마와 상관없이 항상 밝은 쪽으로 적용됩니다(인쇄와 같음).

### 변경
- `allowRemoteImages`가 `.html` 문서의 http(s) CSS · 스크립트 · 글꼴에도 적용됩니다. 기본값은 그대로 `true`이고, 끄면 원격 자원을 불러오지 않습니다.
- 변환 명령 이름이 **노트북/마크다운/HTML을 PDF로 변환**(Convert Notebook/Markdown/HTML to PDF)으로 바뀌었습니다. 명령 ID는 그대로입니다.

## [0.15.2] - 2026-11-13

### 변경
- **강사 마크 선택 팝업의 순서를 통합 · 호쌤 · 쭈쌤으로 바꿨습니다.** `teacherMode`의 **(강사 마크)** 명령을 실행하면 **통합**이 맨 위에 올라와 바로 Enter로 고를 수 있습니다.

## [0.15.1] - 2026-11-13

### 수정
- **닫는 `**` 앞에 공백이 있는 굵은 글씨(`**해설: **`)가 굵게 변환됩니다.** 표준 마크다운 문법으로는 굵은 글씨가 아니어서 `**`가 글자 그대로 찍히던 것을, 닫는 `**` 뒤가 공백 · 문장 부호 · 줄 끝이면 굵게 처리합니다. 끝의 공백은 굵은 글씨에서 빠집니다. `.md`와 노트북의 마크다운 셀에 모두 적용됩니다. 코드 블록 · 인라인 코드 안의 `**`와 `2 ** 3` 같은 식은 그대로입니다.

## [0.15.0] - 2026-11-12

### 추가
- **`.ipynb` · `.md`의 제목이 PDF 개요(책갈피)로 들어갑니다.** 1~6수준 제목(`#` ~ `######`, 노트북은 마크다운 셀의 제목)을 수준대로 접고 펼 수 있는 목차로 넣어, PDF 뷰어의 개요 · 책갈피 창에서 누르면 그 제목이 있는 위치로 이동합니다. 수준을 건너뛴 제목(`#` 다음 `###`)은 바로 앞의 상위 제목 아래에 들어갑니다. 표지(`coverPage`)의 제목은 개요에 넣지 않습니다. 비밀번호를 건 PDF에도 들어갑니다. 설정은 따로 없고 변환 명령으로 만든 PDF에 항상 적용됩니다. **필기 영역 추가**로 만든 PDF에는 개요가 들어가지 않습니다.

## [0.14.0] - 2026-11-12

### 변경
- **`teacherMode`의 hossam · jussam 명령을 하나로 합쳤습니다.** 변환과 필기 영역 추가 메뉴에 각각 `(hossam)` · `(hossam, 비밀번호)` · `(jussam)` · `(jussam, 비밀번호)` 네 개씩 있던 것이 **(강사 마크)** · **(강사 마크, 비밀번호)** 두 개씩으로 줄었습니다. 명령을 실행하면 팝업에서 **호쌤 · 쭈쌤 · 통합** 중 하나를 고릅니다. 여러 파일을 선택했으면 한 번만 묻습니다. 비밀번호 규칙은 그대로입니다.
- **`light` · `dark` 페이지 테마의 좌우 여백을 줄였습니다.** 페이지 여백 안쪽에 더하던 본문 좌우 여백이 30 px에서 7 px가 되어, 기본 설정(`pdfPageMargin` `48`)에서 좌우 여백이 78 px에서 55 px(약 70%)로 줄고 본문이 그만큼 넓어집니다. 위아래 여백과 `default` 테마는 그대로입니다.
- 강사 마크 그림을 바꿨습니다. 호쌤은 이광호 강사, 쭈쌤은 주영아 강사, 통합은 두 강사가 함께 적힌 마크입니다. 확장에 들어 있어 인터넷 연결 없이 그려지고, 높이 20 px로 모든 페이지 우측 상단(페이지 여백 안쪽 끝)에 머릿말 대신 표시됩니다.

### 수정
- 변환하는 동안 미리보기 창을 스크롤하면 그 뒤에 캡처한 페이지의 그림이 스크롤한 만큼 밀려, 내용이 잘리고 PDF 끝에 빈 페이지가 생기던 문제를 고쳤습니다.

### 제거
- 명령 `convertToPdfHossam` · `convertToPdfHossamWithPassword` · `convertToPdfJussam` · `convertToPdfJussamWithPassword` · `addNotesHossam` · `addNotesHossamWithPassword` · `addNotesJussam` · `addNotesJussamWithPassword`. 대신 `convertToPdfTeacher` · `convertToPdfTeacherWithPassword` · `addNotesTeacher` · `addNotesTeacherWithPassword`를 씁니다. 예전 명령에 단축키를 걸어 두었다면 새 명령 ID로 바꿔 주세요.

## [0.13.0] - 2026-11-11

### 변경
- **설정 이름 앞부분을 `ipynb-pdf-converter.`에서 `notepdf.`로 바꿨습니다.** 예: `ipynb-pdf-converter.pdfTheme` → `notepdf.pdfTheme`, `ipynb-pdf-converter.note.lineGap` → `notepdf.note.lineGap`. 설정 항목과 기본값은 그대로입니다. 예전 이름으로 저장해 둔 값(사용자 · 작업 영역 설정)은 업데이트 후 처음 실행할 때 새 이름으로 자동으로 옮기고 예전 항목은 지웁니다. 작업 영역 폴더별 설정(`.vscode/settings.json`이 여러 폴더에 있는 다중 루트)과 언어별 설정은 옮기지 않으니 직접 이름을 바꿔 주세요. 확장 ID(`leekh.ipynb-pdf-converter`)와 명령 ID는 그대로입니다.

## [0.12.2] - 2026-11-11

### 수정
- `.md` 파일의 코드 블록(```` ```sql ```` · ```` ```python ```` 등)에 코드 하이라이트 색이 들어가지 않던 문제를 고쳤습니다. 이제 노트북 코드 셀과 같이 `codeTheme`에서 고른 테마의 색으로 칠해집니다. 노트북 마크다운 셀 안의 코드 블록도 같습니다. 언어를 적지 않았거나 알 수 없는 언어면 색 없이 그대로 나옵니다.
- 페이지 테마가 `default`(GitHub)일 때 마크다운 코드 블록의 배경과 테두리도 `codeTheme`의 색을 따릅니다. 전에는 코드 테마와 상관없이 옅은 회색이었습니다.

## [0.12.1] - 2026-11-01

### 변경
- Marketplace 배포 방식만 바꿨습니다. 확장의 기능과 설정은 0.12.0과 같습니다.

## [0.12.0] - 2026-11-01

### 추가
- **필기 영역 추가**: 별도 확장이던 PDF2Note를 이 확장에 합쳤습니다. `.pdf` · `.ipynb` · `.md`를 우클릭하고 **필기 영역 추가**(Add Note Area) 메뉴에서 고르면 페이지마다 줄노트 필기 영역과 머릿말 · 꼬릿말을 붙인 `원본이름_note.pdf`를 만듭니다. 가로 원본은 아래에, 세로 원본은 오른쪽에 붙고, 피드백 모드 · 용지 크기 지정 · 비밀번호 · `teacherMode` 명령 · 여러 파일 한꺼번에 처리도 그대로입니다. 이제 PDF2Note를 따로 설치하지 않아도 됩니다.
- 필기 영역 설정은 `ipynb-pdf-converter.note.*` 아래에 있습니다: `note.paperSize`(기본 `original`) · `note.layoutMode`(`note`) · `note.feedbackBannerImage`(비움) · `note.lineGap`(`18`) · `note.headerText`(`{file}`) · `note.footerText`(`{page} / {total}`) · `note.headerAlign`(`left`) · `note.footerAlign`(`right`) · `note.headerFooterFontSize`(`10`) · `note.outputFileName`(`{name}_note`). 저장 위치(`outputDirectory`) · `openAfterConvert` · `pdfPassword` · `pdfPermissions` · `ownerPassword` · `teacherMode`는 변환과 같은 설정을 씁니다.

### 변경
- **확장 이름을 NotePDF로 바꿨습니다.** 확장 ID(`leekh.ipynb-pdf-converter`)와 설정 이름은 그대로라 업데이트만 하면 됩니다. 출력 창 이름도 NotePDF입니다.
- GitHub 저장소를 [leekh4232/notepdf](https://github.com/leekh4232/notepdf)로, 소개 페이지를 [notepdf.hossam.kr](https://notepdf.hossam.kr/)로 옮겼습니다.

### 제거
- 다른 확장용 API `convertToPdfBytes`를 없앴습니다. PDF2Note만 쓰던 API입니다.

## [0.11.0] - 2026-11-01

### 추가
- **여러 파일 한꺼번에 변환**: 탐색기에서 `.ipynb` · `.md` 파일을 두 개 이상 선택하고 변환 명령을 실행하면 선택한 파일을 모두 차례로 변환합니다. 지원하지 않는 확장자는 건너뜁니다. 끝나면 "N개 중 M개 변환" 요약 알림 하나만 띄우고, 실패나 이미지 누락이 있으면 **Show Log**로 확인할 수 있습니다. 진행 중 취소하면 남은 파일은 변환하지 않습니다.
- **비밀번호는 한 번만 입력**: (비밀번호) 명령으로 여러 파일을 변환하면 비밀번호를 한 번만 묻고 모든 PDF에 같은 비밀번호를 겁니다. `pdfPassword`가 설정돼 있으면 묻지 않고 그 값을 모든 파일에 씁니다.

## [0.10.5] - 2026-10-27

### 변경
- **우클릭 메뉴를 하위 메뉴 하나로 묶었습니다.** 탐색기 · 에디터 탭 · 편집기 본문 · 노트북 셀 메뉴에 변환 명령이 최대 6개씩 펼쳐지던 것을 **PDF로 변환**(Convert to PDF) 항목 하나로 줄이고, 그 안에 기본 명령과 `teacherMode` 명령을 구분선으로 나눠 넣었습니다. 명령 팔레트는 그대로입니다.

## [0.10.4] - 2026-10-26

### 수정
- **SVG 그림이 확대 · 절단되어 찍히던 문제를 고쳤습니다.** `width` · `height` 없이 `viewBox`만 있는 SVG 파일(`![](그림.svg)`)이 PDF에서 상자 크기는 맞지만 그림 일부만 크게 확대되어 보이던 문제입니다. 이제 모든 SVG(파일 · 셀 출력 · 문서 안의 `<svg>`)를 캡처 직전에 화면에 배치된 크기와 페이지 해상도로 PNG로 그려 넣어, 원본 크기 표기 방식과 상관없이 보이는 그대로 들어갑니다.

## [0.10.3] - 2026-10-26

### 추가
- **자동 업데이트 안내**: VS Code의 확장 자동 업데이트가 꺼져 있으면(`extensions.autoUpdate`가 `off`/`false` 또는 `onlySelectedExtensions`), 설치 뒤 처음 한 번 켤지 묻고 **Turn on auto-update**를 누르면 사용자 설정을 켭니다. 이미 켜져 있으면 아무것도 묻지 않습니다. 자동 업데이트 여부는 VS Code 사용자 설정이라 확장이 직접 켤 수는 없습니다.

## [0.10.2] - 2026-10-26

### 수정
- **큰 SVG가 페이지를 벗어나지 않습니다.** 셀 출력의 SVG 그림(matplotlib `svg` 백엔드, graphviz 등)과 HTML 출력 · 마크다운 안의 `<svg>` · `<img>`가 원본 크기로 찍혀 오른쪽이 잘리던 문제를 고쳤습니다. 이제 내용 폭보다 넓은 그림은 비율을 유지한 채 폭에 맞춰 줄어듭니다.

## [0.10.1] - 2026-10-26

### 변경
- **`.md`의 머리글(YAML front matter)을 PDF에서 뺍니다.** 맨 위의 `theme` · `title` · `layout` 블록과 Slidev 슬라이드 중간의 `---` / `layout: two-cols` / `---` 같은 블록이 더 이상 가로줄과 문단으로 찍히지 않습니다. 코드 블록 안의 예시와 내용 사이의 일반 `---` 구분선은 그대로 남습니다. PDF2Note로 `.md`에 필기 영역을 붙일 때도 같습니다.

## [0.10.0] - 2026-10-26

### 추가
- **PDF 텍스트 선택 · 복사 · 검색**: 페이지 그림 위에 보이지 않는 텍스트 층을 겹쳐, 생성된 PDF에서 글자를 드래그해 복사하고 PDF 뷰어에서 검색할 수 있습니다. 코드 셀의 들여쓰기와 머릿말 · 꼬릿말 글자도 포함됩니다. 한글은 내장 NanumGothic 글꼴에서 쓰인 글자만 넣어 PDF 크기가 거의 늘지 않습니다. 이 PDF를 받아 쓰는 PDF2Note 결과에도 텍스트가 그대로 남습니다.

### 변경
- **PDF 조립을 pdf-lib로 바꿨습니다.** 비밀번호를 걸면 PDF가 **AES-256**으로 암호화됩니다.

## [0.9.3] - 2026-10-26

### 변경
- README 배지 아래에 소개 페이지 링크를 넣었습니다.

## [0.9.2] - 2026-10-26

### 변경
- 홈페이지 주소를 소개 페이지 https://ipynb-to-pdf.hossam.kr/ 로 옮겼습니다.

## [0.9.1] - 2026-10-26

### 변경
- **`ownerPassword`가 비어 있으면 PDF 비밀번호를 그대로 씁니다** (`pdfPassword` 설정값 또는 팝업에 입력한 값). 전에는 무작위 값이었습니다. 이제 작성자가 언제든 권한 제한을 풀 수 있고, 그 비밀번호를 아는 사람도 소유자 권한을 얻습니다.

## [0.9.0] - 2026-10-26

### 추가
- **확장 API** `convertToPdfBytes` (`activate`의 반환값): PDF2Note 같은 다른 확장이 같은 변환 과정을 거친 PDF 바이트를 받아 갑니다.
- **`pdfPageSize`에 태블릿 규격 추가**: iPad Pro 13"/11", iPad Air 13", iPad · iPad Air 11", iPad mini, Galaxy Tab S11 11", Galaxy Tab S11 Ultra · S12 Ultra (화면이 같은 기종은 한 항목으로 묶음). 페이지 크기는 기기 화면의 논리 크기(CSS px)입니다.

### 변경
- **`pageBreakBefore` 기본값을 `none`으로** 바꿨습니다 (h1 제목 앞에서 페이지를 나누지 않음). `h1`과 `h1-h2`는 그대로 고를 수 있습니다.

### 수정
- 완료 경고나 오류 메시지를 닫을 때까지 진행률 알림이 사라지지 않던 문제.

## [0.8.0] - 2026-10-25

### 추가
- **설정을 중요도순으로 정리**하고 27개를 새로 넣었습니다.
  - 출력 파일: `outputDirectory`, `outputFileName` (`{name}`, `{date}`), `openAfterConvert`.
  - 머릿말 · 꼬릿말: `headerText`, `footerText` (`{file}`, `{date}`, `{page}`, `{total}`, 비우면 표시 안 함), `headerAlign`, `footerAlign`, `headerFooterFontSize`.
  - 페이지 나누기: `pageBreakBefore` (`h1` | `h1-h2` | `none`), `breakBeforeTags`.
  - 내용 선택: `hideCodeCells`, `hideOutputs`, `excludeCellTags`.
  - 모양: `tableNowrap` (`first` | `all` | `none`), `showLineNumbers` (`auto` | `on` | `off`), `baseFontSize`, `bodyFontFamily`, `codeFontFamily`.
  - 크기: `imageFormat` (`png` | `jpeg`), `jpegQuality`.
  - 보안: `pdfPermissions` (print/copy/modify/annot-forms), `ownerPassword`.
  - 표지 · 워터마크: `coverPage`, `coverTitle`, `coverSubtitle`, `coverAuthor`, `watermarkImage`, `watermarkWidth`.
  - 고급: `allowRemoteImages`, `renderTimeoutSeconds`.
- 변환할 때마다 출력 창이 열리지 않습니다. 오류 알림과 "이미지 누락" 경고의 *Show Log* 버튼으로 엽니다.
- **진행률 알림**: 진행 막대, 단계 메시지(렌더링, 묶음 n/m 캡처, 조립, 저장), 취소 버튼. 변환 화면을 닫아도 취소됩니다.
- **덮어쓰지 않음**: 같은 이름의 PDF가 있으면 `이름 (1).pdf`, `이름 (2).pdf`처럼 저장합니다.
- **한글 UI**: 명령 이름과 모든 설정 설명을 `package.nls.json`(영어)과 `package.nls.ko.json`(한글)으로 제공합니다. VS Code 표시 언어에 맞는 쪽이 보입니다.
- **편집기 본문과 노트북 셀의 우클릭 메뉴**(`editor/context`, `notebook/cell/title`)에도 탐색기 · 탭 메뉴와 같은 변환 명령이 있습니다.
- **teacher mode** (`teacherMode`, 마지막 설정): 우클릭 메뉴와 명령 팔레트에 `(hossam)` / `(jussam)` 변환 명령을 비밀번호 유무별로 추가합니다. `nb_convert.py --ssam`처럼 강사 마크(`itwill-ho.png` / `itwill-ju.png`, 폭 100 px)를 모든 페이지 우측 상단에 `headerText` 대신 그립니다.

### 수정
- **기본 배율 3에서 긴 노트북이 빈 페이지(머릿말 · 꼬릿말만)로 나오던 문제**: 열 쪽쯤 넘으면 캡처 캔버스가 Chromium의 높이 한계 32,767 px를 넘었고, html2canvas가 빈 그림을 조용히 돌려줬습니다. 이제 페이지 경계에 맞춘 최대 16,000 px 묶음으로 나눠 캡처합니다.
- **`default` 페이지 테마에서 페이지 경계가 밀리던 문제**: html2canvas가 github-markdown.css의 clearfix 의사 요소를 그려서, 캡처된 마크다운 셀이 페이지 계산 때보다 40 px씩 길었습니다. 그 의사 요소를 껐습니다.
- **Markdown Reader 테마에서 목록 기호가 글자에 붙던 문제** (`•이 함수는`): `letter-spacing`이 0이 아니면 html2canvas가 기호 위치를 잘못 잡아서, 목록 항목은 MDR의 0.2 px 대신 0을 씁니다.
- **마크다운 안 HTML 상자(예: `<div style="padding…">` 피드백 상자) 위쪽 여백이 너무 크던 문제**: 상자를 여는 제목이 상자 안 여백에 더해 문서용 위 여백 35 px를 유지했습니다. 이런 상자의 첫 · 마지막 자식은 바깥 여백을 없애 노트북 화면과 같게 했습니다.

## [0.7.1] - 2026-10-23

### 추가
- **확장 아이콘** (`media/icon.png`, 원본 `media/icon.svg`): 코드 셀이 있는 노트북 페이지가 PDF가 되는 그림.

### 수정
- **마크다운 파일(과 노트북 마크다운 셀)이 참조하는 이미지가 PDF에서 빠지던 문제**: 웹뷰는 확장의 media 폴더만 읽을 수 있어 `<img src>` 경로가 열리지 않았습니다. 이제 참조된 이미지(상대 · 절대 경로, `file:` · `http(s)` URL)를 렌더링 전에 `data:` URL로 넣고, 노트북 셀의 `attachment:` 이미지도 처리합니다. 읽지 못한 이미지는 출력 창에 경고로 남깁니다.

## [0.7.0] - 2026-10-23

`nb_convert.py`와 결과를 맞췄습니다.

### 추가
- **`pdfTheme` 설정** (`default` | `light` | `dark`, 기본값 `light`): `nb_convert.py --theme`의 페이지 테마를 옮겼습니다. `light` · `dark`는 Markdown Reader 팔레트(`media/page-themes/mdr.css`, 스크립트의 `MDR_CSS` 그대로)를 쓰고, `default`는 GitHub 모양입니다. 코드 셀은 계속 `codeTheme`을 따르며, `leekh` 꾸밈은 `default`에서만 적용됩니다.
- **`pdfPageSize` · `pdfPageOrientation` 설정**: A3, A4(기본), A5, B4 · B5(JIS), Letter, Legal, 16:9 와이드 슬라이드(스크립트의 가로 모드), 세로 또는 가로. 96 dpi로 배치해 PDF의 실제 크기가 정확합니다.
- **`pdfPassword` 설정**과 두 번째 명령 **"노트북/마크다운을 PDF로 변환 (비밀번호)"** (우클릭 메뉴와 명령 팔레트). 설정한 비밀번호로 암호화하고, 비어 있으면 입력받습니다. 권한은 `secure_pdf_with_pikepdf`와 같아서 주석 · 양식만 허용하고 인쇄 · 복사 · 수정은 막습니다. 일반 변환 명령은 암호화하지 않습니다.
- **`mdr-dark` / `mdr-light` 코드 테마** (기본값 `mdr-dark`): `nb_convert.py --code-theme`의 Markdown Reader One Dark/Light 팔레트.
- **WeasyPrint 같은 페이지 나누기**: 글줄 · 표 행 · 그림 중간에서 자르지 않고, 제목은 다음 내용과 같은 페이지에 둡니다. 첫 번째 다음의 모든 `h1`은 새 페이지에서 시작합니다 (`h1:not(:first-of-type) { break-before: page }`).
- 출력(stream, 결과, 트레이스백)의 **ANSI 색**을 지우지 않고 ansi2html 팔레트로 그립니다.
- **머릿말 · 꼬릿말**: 모든 페이지 우측 상단에 파일명(확장자 제외), 우측 하단에 `쪽 / 전체`를 10 px 회색으로 여백 띠 가운데에 넣습니다. 웹뷰에서 그리므로 한글 파일명도 그대로 나옵니다.

### 변경
- **`light` · `dark` 페이지 테마가 `nb_convert.py`의 세로(A4) 레이아웃을 그대로 재현합니다**: Helvetica Neue + Noto Sans CJK KR 본문, `.9em` 글자, 줄 번호 없는 코드 셀(Menlo 12.24 px, 둥근 상자, 20 px 여백), 촘촘한 출력 상자(11.56 px, 줄 간격 1.1, 왼쪽 강조선 4 px), 첫 열이 굵고 줄무늬가 있는 전체 폭 표, 가운데 정렬 그림, 이어진 텍스트 출력을 빈 줄 하나로 합친 상자(`nbconvert --to markdown` + pandoc과 같음).
- **`pdfPageMargin` 기본값을 `48`로** (0.5 in, 스크립트의 `@page` 여백). Markdown Reader 테마는 그 안에 스크립트의 본문 여백 30 px를 더합니다: 모든 페이지 좌우, 첫 페이지 위, 마지막 페이지 아래.
- dark 페이지 테마는 여백까지 종이 색으로 칠합니다.

### 수정
- **표 테두리가 `nb_convert.py`보다 두껍게(겹쳐) 그려지던 문제**: html2canvas는 `border-collapse`를 지원하지 않아 셀마다 공유 변에 테두리를 그렸습니다. 이제 모든 테마가 한쪽 테두리만으로 1 px 격자를 만듭니다.

### 제거
- **`pdfPageWidth` / `pdfPageHeight`** (CSS px). `pdfPageSize` + `pdfPageOrientation`을 쓰세요. Galaxy Tab 프리셋도 없앴습니다.

## [0.5.0] - 2026-05-22

### 추가
- **마크다운(`.md`) 지원**: 두 명령 모두 `.ipynb`뿐 아니라 `.md` 파일도 PNG/PDF로 변환합니다. 우클릭 메뉴, 명령 팔레트, 활성 편집기 모두 `.md`를 인식합니다.
- **`leekh` 코드 테마**: `nb_convert.py` 세로 모드에서 옮긴 밝은 A4 인쇄 스타일. 이모지가 붙은 색 제목(📚📘📝✏️📄), 왼쪽 강조선이 있는 밝은 코드 · 출력 상자, 첫 열이 굵은 GitHub 스타일 표. `ipynb-to-png-converter.codeTheme`에서 고릅니다.

### 변경
- 마크다운 지원에 맞춰 명령 이름을 **"Convert Notebook/Markdown to PNG/PDF"**로 바꿨습니다.

## [0.4.1] - 2026-05-21

### 추가
- **`pdfPageMargin` 설정** (기본값 `32` CSS px): 모든 PDF 페이지의 네 변에 안쪽 여백을 둡니다. 내용은 `페이지 폭 - 2×여백` × `페이지 높이 - 2×여백` 영역에 그려 가운데 놓습니다.

### 변경
- **`imageWidth` 기본값을 `960` → `800`으로** 낮춰 PNG와 PDF가 기본으로 같은 폭으로 렌더링되게 했습니다.

## [0.4.0] - 2026-05-21

### 추가
- **여러 페이지 PDF**: 캡처한 노트북을 일정한 크기의 페이지로 잘라, 일반 PDF 뷰어에서 한 장씩 넘겨 볼 수 있습니다.
- **PNG와 PDF의 폭 설정 분리**:
  - `pdfPageWidth` (기본값 `800`): PDF 페이지 폭(CSS px).
  - `pdfPageHeight` (기본값 `1280`): PDF 페이지 높이(CSS px).
  - 기본값은 **Galaxy Tab S9 세로**(800 × 1280 CSS px, 기기 2배 DPR에서 1600 × 2560 px)에 맞췄습니다.
- PDF 변환 때 출력 창에 페이지 수를 표시합니다.

### 변경
- `imageWidth`는 PNG 전용입니다. PDF는 `pdfPageWidth` / `pdfPageHeight`를 씁니다.
- 웹뷰 스크립트가 페이지별 data URL 배열을 만듭니다. PNG는 한 장짜리 배열을 돌려줍니다(PNG 결과는 그대로).

## [0.3.0] - 2026-05-21

### 추가
- **PDF 내보내기**: 새 명령 `Convert Jupyter Notebook to PDF`를 탐색기 우클릭 메뉴, 편집기 탭 메뉴, 명령 팔레트에서 쓸 수 있습니다. PNG와 같은 렌더링 결과를 PDF로 저장합니다.
- GitHub Actions 워크플로(`.github/workflows/build-and-publish.yml`): `main`에 push한 커밋 메시지에 `build`가 있으면 린트, 타입 검사, 번들, 패키징을 거쳐 VS Code Marketplace에 자동 배포합니다. `.vsix`를 워크플로 결과물로 올리고 태그가 달린 GitHub 릴리스도 만듭니다.
- 로컬 `vsce` 실행용 `npm run package` / `npm run publish`.

### 변경
- **스마트폰에 맞춘 기본 폭**: `imageWidth` 기본값을 `1024`에서 `360`(Galaxy S25 논리 폭)으로 낮췄습니다. 기본 `deviceScaleFactor` `3`과 함께 PNG 폭이 1080 px로, Galaxy S25 화면의 실제 픽셀 폭과 같습니다.
- **esbuild 번들 배포**: 확장 코드를 압축된 `out/extension.js` 하나로 묶습니다. `.vsix`에서 `node_modules`를 빼서 설치 크기가 크게 줄었습니다(v0.2.0은 node_modules만 약 79 MB).
- `vscode:prepublish`가 단순 `tsc` 대신 `vendor → typecheck → build`를 실행합니다.

### 제거
- `tsc`가 파일마다 만들던 `out/`의 JS (esbuild 번들 하나로 대체).

## [0.1.0] - 2026-05-21

### 변경
- **구조를 완전히 새로 짰습니다**: Python, nbconvert, Playwright, Chromium 의존성을 없앴습니다. 변환은 VS Code 내장 웹뷰와 html2canvas로 TypeScript 안에서만 이뤄집니다. 외부 런타임을 설치할 필요가 없습니다.
- 가독성을 위해 코드 셀 글자 크기를 14px로 키웠습니다.
- 깔끔한 모양을 위해 `In[N]:` / `Out[N]:` 프롬프트를 없앴습니다.

### 추가
- `codeTheme` 설정: 코드 하이라이트 테마 선택. Dracula(기본), GitHub Light, GitHub Dark, Atom One Light, Atom One Dark, Monokai, Nord, Visual Studio Dark.
- `imageWidth` 설정: 생성할 PNG 폭(480–2400 px).
- 소스 코드 셀 줄 번호.
- 텍스트 셀을 GitHub 스타일 마크다운으로 렌더링(`github-markdown-css`).
- 탐색기 사이드바 외에 편집기 탭 우클릭 메뉴와 명령 팔레트 항목.
- 파일을 지정하지 않고 명령을 실행하면(예: 명령 팔레트) 활성 노트북 편집기를 자동으로 찾습니다.

### 제거
- Python 스크립트 (`ipynb_to_png.py`, `python_scripts/convert.py`).
- `child-process-promise` npm 의존성.

### 수정
- `.vscodeignore`가 더는 `node_modules`를 빼지 않아 실행 의존성이 `.vsix`에 들어갑니다.
- 활성화 전에 빌드 결과물(`out/`)이 확실히 만들어집니다.

## [0.0.1] - 2026-05-20

### 추가
- Jupyter to PNG Converter 첫 배포.
- .ipynb 파일을 고품질 PNG 이미지로 변환.
- VS Code 탐색기 우클릭 메뉴.
- 이미지 해상도용 장치 배율(1-5) 설정.
- 사용자 지정 뷰포트 설정.
- 임시 파일 자동 정리.
- 변환 진행 상황과 오류를 보여 주는 출력 창.

### 기능
- nbconvert로 HTML 변환.
- Playwright 기반 화면 캡처.
- 내용 높이에 맞춘 뷰포트 조정.
- 실시간 상태 메시지와 알림.

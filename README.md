<div align="center">

<img src="media/icon.png" width="112" alt="">

# Hossam NotePDF

**Jupyter 노트북(.ipynb) · 마크다운(.md) · HTML(.html)을 우클릭 한 번으로 종이 규격 PDF로. PDF에는 줄노트 필기 영역도 붙입니다.**

Python도 Chromium도 설치하지 않습니다. VS Code 안에서 렌더링부터 저장까지 끝냅니다.

[![Marketplace](https://vsmarketplacebadges.dev/version-short/leekh.ipynb-pdf-converter.svg?label=Marketplace&color=0066b8)](https://marketplace.visualstudio.com/items?itemName=leekh.ipynb-pdf-converter)
[![Installs](https://vsmarketplacebadges.dev/installs-short/leekh.ipynb-pdf-converter.svg?color=0066b8)](https://marketplace.visualstudio.com/items?itemName=leekh.ipynb-pdf-converter)
[![Release](https://img.shields.io/github/v/release/leekh4232/hossam-notepdf?label=release&color=3f54b5)](https://github.com/leekh4232/hossam-notepdf/releases)
![VS Code ^1.84](https://img.shields.io/badge/VS%20Code-%5E1.84-007ACC)
![Python · Chromium not needed](https://img.shields.io/badge/Python%20%C2%B7%20Chromium-not%20needed-2ea44f)
[![Homepage](https://img.shields.io/badge/%EC%86%8C%EA%B0%9C%20%ED%8E%98%EC%9D%B4%EC%A7%80-hossam.kr-24292f)](https://hossam.kr/apps/hossam-notepdf/)
[![License MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

🌐 **소개 페이지 · [hossam.kr/apps/hossam-notepdf/](https://hossam.kr/apps/hossam-notepdf/)**

📘 **따라 하는 그림 매뉴얼 · [사용법](https://hossam.kr/apps/hossam-notepdf/usage.html)** · [설치](https://hossam.kr/apps/hossam-notepdf/install.html)

</div>

<br>

## AI로 쓰기

Claude Code 같은 AI 에이전트에게 말로 부탁해 PDF 변환과 필기 영역 추가를 맡길 수 있습니다. AI가 변환 스크립트를 새로 짜지 않고 Hossam NotePDF 명령을 실행하므로 AI 사용량이 줄어듭니다.

- "`lecture01.ipynb`에서 `answer` 태그가 달린 정답 셀을 빼고 PDF로 바꿔 줘"
- "이 폴더의 마크다운을 모두 B5 용지, 어두운 테마 PDF로 만들어 줘"
- "`슬라이드.pdf` 쪽마다 필기 영역을 붙여 줘"

### 소통 방식

AI가 터미널에서 Hossam NotePDF 명령줄을 실행하고, 출력된 PDF 경로로 결과를 확인합니다. AI와 프로그램을 잇는 규격인 MCP를 쓰지 않으므로 서버를 따로 등록하지 않습니다.

| 방식 | 할 수 있는 일 | 필요한 것 |
|:--|:--|:--|
| [명령줄](#명령줄로-변환) | PDF 변환 · 필기 영역 추가 | Node.js 18 이상, Chrome · Chromium · Edge 중 하나(PDF에 필기 영역만 붙일 때는 불필요) |
| [`vscode://` 링크](#링크로-변환) | PDF 변환 | 파일이 든 폴더를 연 VS Code 창 |

- 되는 프로그램: Claude Code · Codex CLI · Gemini CLI처럼 내 컴퓨터에서 명령을 실행할 수 있는 AI 에이전트
- 안 되는 프로그램: 명령을 실행하지 못하고 대화만 하는 AI
- 처음 쓸 때: AI에게 `https://hossam.kr/apps/hossam-notepdf/llms.txt`를 읽으라고 하면 명령 위치와 옵션을 알 수 있음

### AI 사용량 비교

> [!IMPORTANT]
> **실제로 측정한 값이 아니라 Claude Code가 추정한 값입니다. 작업과 모델, 대화 길이에 따라 달라집니다.**

| 작업 | AI에게 직접 시킬 때 | Hossam NotePDF를 쓰게 할 때 | 예상 감소율 |
|:--|:--|:--|:--|
| 노트북 · 마크다운을 쪽 나눔과 테마를 갖춘 PDF로 변환 | 변환 스크립트와 CSS를 쓰고, 오류와 잘린 쪽을 보며 고침 | `convert` 명령 한 번과 저장 경로 확인 | 60~85% |
| PDF 쪽마다 필기 영역 추가 | 쪽 크기와 줄 간격을 계산하는 스크립트를 쓰고 고침 | `note` 명령 한 번과 저장 경로 확인 | 70~90% |
| 모양을 따지지 않는 단순 PDF 저장 | 이미 있는 도구로 명령 한두 번 | `convert` 명령 한 번 | 거의 줄지 않음 |

감소율은 그 작업을 하며 AI가 새로 읽고 쓰는 토큰(AI가 글을 처리하는 단위)을 기준으로 합니다. 요금이나 구독 한도가 같은 비율로 줄어든다는 뜻은 아닙니다.

## 변환 과정

![우클릭부터 PDF 저장까지: HTML 생성, Webview 렌더링, 캡처와 페이지 분할, pdf-lib 조립. 명령줄에서는 Chrome · Edge로 렌더링](media/readme/pipeline.png)

> 아이티윌 이광호 강사의 수업용으로 만들었습니다. 수업 자료 변환 스크립트 `nb_convert.py`의 기능을 VS Code로 옮겼습니다.

## 한눈에 보기

| | |
|:--|:--|
| 🖱️ **우클릭 한 번** | 탐색기 · 에디터 탭 · 편집기 본문 · 노트북 셀 · 명령 팔레트(`Hossam NotePDF:`로 검색) 어디서든. 탐색기에서 여러 파일을 골라 한꺼번에 변환 |
| 📐 **용지 규격** | A3 · A4 · A5 · B4 · B5 · Letter · Legal · 16:9 와이드 · 태블릿 7종(iPad · Galaxy Tab), 세로/가로 |
| ✂️ **똑똑한 페이지 나누기** | 글줄 · 표 행 · 그림 중간에서는 자르지 않음 |
| 🎨 **테마** | 페이지 테마 4종, 코드 하이라이트 11종 |
| 👀 **마크다운 미리보기** | `.md`를 PDF와 같은 테마로 새 탭에서 미리 봄. 편집 · 외부 수정 · 설정 변경을 바로 반영. 더블클릭하면 원본의 그 줄로 이동. `.md` 기본 뷰어로 지정 가능. 확대/축소 · 개요 사이드바 · PDF 변환 · 필기 영역 추가 툴바 |
| 🌐 **HTML 그대로** | `.html`은 테마를 입히지 않고 문서 자체의 스타일 · 스크립트 결과 그대로 변환. 연결된 CSS · 스크립트 · 글꼴 · 이미지 포함 |
| 📋 **텍스트 복사 · 검색** | 보이는 글자를 드래그해서 복사하고 PDF 뷰어에서 검색할 수 있음. 코드 들여쓰기도 그대로 복사됨 |
| 🔖 **제목 개요** | 1~6수준 제목이 PDF 개요(책갈피)로 들어가, 뷰어의 개요 창에서 눌러 그 위치로 이동함. 변환 명령으로 만든 PDF에 적용됨 |
| 🖼️ **이미지 그대로** | 상대·절대 경로, `file:` · `http(s)` URL, 셀 첨부(`attachment:`) 모두 PDF에 포함. SVG는 보이는 크기 그대로 페이지 해상도로 그려 넣음. 한 쪽보다 긴 그림은 한 쪽에 맞게 줄임. 못 찾은 이미지는 경고 |
| 📝 **필기 영역** | `.pdf` · `.ipynb` · `.md` · `.html` 페이지마다 줄노트 필기 영역과 머릿말 · 꼬릿말. 가로 원본은 아래에, 세로 원본은 오른쪽에 |
| 💬 **피드백 모드** | 원본 아래 배너 이미지, 필기 영역을 좌우로 나누는 분리선 |
| 🔒 **비밀번호** | AES-256 암호화, 열람 비밀번호와 권한(인쇄 · 복사 · 수정 · 주석). 비밀번호 걸린 원본 PDF에도 필기 영역을 붙일 수 있음 |
| 📦 **의존성 0** | Python · nbconvert · Playwright · Chromium 설치 불필요 |
| ⌨️ **명령줄** | VS Code를 띄우지 않고 터미널에서 같은 변환을 실행 |
| 📮 **불편한 점 보내기** | 제목과 내용을 적어 보내면 이 저장소의 공개 이슈로 등록 |
| 🌐 **한국어 UI** | VS Code 표시 언어가 한국어면 한글, 그 외에는 영어 |

## 설치

Marketplace에서 **Hossam NotePDF**를 검색하거나, 명령 팔레트(`Ctrl/Cmd+P`)에서:

```
ext install leekh.ipynb-pdf-converter
```

## 사용 방법

1. `.ipynb` · `.md` · `.html` 파일을 **우클릭**합니다. 탐색기에서 여러 파일을 선택한 채 우클릭하면 선택한 파일을 모두 차례로 변환합니다.
2. **PDF로 변환**(Convert to PDF) 메뉴에서 명령을 고릅니다.

   | 한국어 UI | English UI | 하는 일 |
   |:--|:--|:--|
   | 노트북/마크다운/HTML을 PDF로 변환 | Convert Notebook/Markdown/HTML to PDF | 비밀번호 없이 변환. 설정에 기본 비밀번호가 있어도 쓰지 않음 |
   | … (비밀번호) | … (with Password) | 설정의 기본 비밀번호로 암호화. 비어 있으면 팝업으로 입력. 여러 파일이면 한 번만 묻고 모든 PDF에 같은 비밀번호를 씀 |
   | … (강사 마크) · … (강사 마크, 비밀번호) | … (Teacher) · … (Teacher, with Password) | `teacherMode`를 켜면 추가. 팝업에서 통합 · 호쌤 · 쭈쌤 중 하나를 골라 그 강사 마크를 모든 페이지 우측 상단에 넣음 |

3. 같은 폴더에 `.pdf`가 생깁니다. 같은 이름이 있으면 `이름 (1).pdf`, `이름 (2).pdf`처럼 번호를 붙이고 덮어쓰지 않습니다.

### 마크다운 미리보기

`.md` 파일의 에디터 탭 제목 줄에 있는 미리보기 단추를 누르거나, 우클릭 → **PDF 테마로 마크다운 미리보기**(Preview Markdown in PDF Theme)를 고릅니다. 화면을 나누지 않고 지금 편집기 그룹의 새 탭에 PDF와 같은 페이지 테마 · 코드 테마로 그린 문서가 열립니다.

- 저장하지 않은 편집과 `notepdf.*` 설정 변경을 0.3초 뒤 반영함
- 다른 프로그램에서 파일을 고치면 미리보기에 포커스가 있어도 1초 안에 반영함(0.5초마다 파일을 확인)
- 쪽을 나누지 않고 PDF 본문 폭(용지 폭 − 좌우 여백)으로 이어서 보여 줌. 머릿말 · 꼬릿말 · 강사 마크는 그리지 않음
- 배율을 바꿔도 줄바꿈은 PDF와 같음
- 문단 · 목록 항목 · 표 칸 · 코드 줄을 더블클릭하면 같은 편집기 그룹에 `.md`가 열리고, 원본의 그 줄로 커서가 가서 더블클릭한 낱말이 선택됨

| 툴바 | 하는 일 |
|:--|:--|
| `−` · 배율 · `+` | 폭에 맞춤(처음 기본값, 최대 100%) · 50 · 75 · 100 · 125 · 150 · 200%. `Ctrl/Cmd` + 휠, `Ctrl/Cmd` + `+` · `-` · `0`(100%)도 됨. 마지막으로 고른 배율을 기억해 VS Code를 다시 열어도 새 미리보기에 적용함 |
| PDF 변환 · 필기 영역 | 우클릭 메뉴의 변환 명령과 같음. 묶음마다 **기본** · **비밀번호** 단추가 있고, `teacherMode`를 켜면 **강사 마크** · **강사 마크·비밀번호**가 더해짐. 결과는 원본과 같은 폴더에 생김(`outputDirectory`를 지정했으면 그곳). 저장하지 않은 편집이 있으면 먼저 저장함. 창이 좁으면 툴바가 여러 줄로 접힘 |
| 개요 | 오른쪽 사이드바에 1~6수준 제목 목록을 펼침(처음부터 열림, 단추로 닫음. 미리보기 폭이 640px보다 좁으면 닫힌 채 시작하고, 열면 본문 위에 겹쳐 보임). 누르면 그 제목으로 이동하고, 스크롤하면 지금 보는 절이 강조됨 |

#### 기본 뷰어로 쓰기

같은 미리보기를 `.md` 편집기(**Hossam NotePDF 마크다운 뷰어**, viewType `notepdf.markdownViewer`)로도 열 수 있음. 처음에는 텍스트 편집기가 기본이고, 아래 중 하나로 바꿈

- 명령 팔레트 → **Hossam NotePDF: Hossam NotePDF를 마크다운 기본 뷰어로 설정**(Use Hossam NotePDF as Default Markdown Viewer). 사용자 설정에 아래 연결을 추가함
- `.md` 탭 → 명령 팔레트 **Reopen Editor With…**(`workbench.action.reopenWithEditor`) → **Configure default editor for '*.md'…** → **Hossam NotePDF 마크다운 뷰어**
- `settings.json`에 직접 적음

```json
"workbench.editorAssociations": { "*.md": "notepdf.markdownViewer" }
```

- 되돌리기: 이 줄을 지우거나 같은 메뉴에서 기본 편집기를 **Text Editor**로 고름
- 편집할 때는 **Reopen Editor With…** → **Text Editor**로 열거나 뷰어에서 더블클릭함

### 필기 영역 추가

`.pdf` · `.ipynb` · `.md` · `.html`을 우클릭하고 **필기 영역 추가**(Add Note Area) 메뉴에서 고릅니다. `.ipynb` · `.md` · `.html`은 메모리에서 먼저 PDF로 바꾼 뒤 붙이므로 임시 파일이 남지 않습니다. 원본의 글자는 그대로 남아 복사 · 검색이 되고, PDF에 있던 형광펜 · 필기 · 양식 값도 보이는 모양 그대로 남습니다. 원본 PDF의 링크와 책갈피는 옮겨지지 않으며, 있으면 경고로 알립니다.

| 한국어 UI | English UI | 하는 일 |
|:--|:--|:--|
| 필기 영역 추가 (PDF) | Add Note Area (PDF) | 비밀번호 없이 |
| 필기 영역 추가 (PDF, 비밀번호) | Add Note Area (PDF, with Password) | 변환과 같은 규칙. 여러 파일이면 한 번만 묻고 모든 PDF에 같은 비밀번호를 씀. 비밀번호 걸린 원본은 파일마다 물어봄 |
| 필기 영역 추가 (강사 마크) · (강사 마크, 비밀번호) | Add Note Area (Teacher) · (Teacher, with Password) | `teacherMode`를 켜면 추가. 팝업에서 통합 · 호쌤 · 쭈쌤 중 하나를 골라 그 강사 마크를 넣음 |

같은 폴더에 `원본이름_note.pdf`가 생깁니다. 이 명령의 알림 · 진행률 · 로그는 VS Code 표시 언어를 따릅니다.

![세 가지 레이아웃: 가로 원본은 세로 페이지에 위아래로, 세로 원본은 가로 페이지에 좌우로, 피드백 모드는 배너와 분리선](media/readme/layout.png)

### HTML 변환

`.html`은 테마를 입히지 않고 문서 그대로 변환합니다.

| 구분 | 내용 |
|:--|:--|
| 적용하지 않는 것 | `pdfTheme` · `codeTheme` · `baseFontSize` · `bodyFontFamily` · `codeFontFamily` · `tableNowrap` · `showLineNumbers` · `coverPage` · `watermarkImage` |
| 적용하는 것 | 용지 크기 · 방향 · 여백, 머릿말 · 꼬릿말, `pageBreakBefore`, 텍스트 층, 제목 개요, 비밀번호, 강사 마크, `imageFormat` · `deviceScaleFactor` |
| 화면 폭 | 용지 폭에서 좌우 여백을 뺀 값(A4 세로 · 여백 48이면 698 px). 문서의 미디어 쿼리와 `vw` · `vh`가 이 크기를 기준으로 계산됨 |
| 용지보다 넓은 문서 | 브라우저의 인쇄처럼 용지 폭에 맞게 줄임. 그래도 넘치는 부분은 경고 |
| 여백 색 | 문서의 `body`(없으면 `html`) 배경색. 지정하지 않았으면 흰색 |
| 연결된 파일 | CSS 파일(`@import`, 배경 그림, 글꼴 포함) · 스크립트 파일 · 이미지를 문서에 넣어 변환. CSS는 `.css`, 스크립트는 `.js` · `.mjs` 파일만 넣음. 문서에 스크립트가 있으면 문서 폴더 밖의 파일은 넣지 않음. 넣지 못한 파일은 경고 |
| 원격 자원 | http(s) CSS · 스크립트 · 이미지와 https 글꼴은 `allowRemoteImages`가 켜져 있을 때만 불러옴 |
| 스크립트 | 문서의 스크립트를 실행하고, 로드가 끝난 뒤 0.5초 기다렸다가 캡처 |
| 색 구성 | `prefers-color-scheme`은 VS Code 색 테마와 상관없이 항상 밝은 쪽 |
| 미디어 종류 | 인쇄 기준. `@media print` 규칙은 적용하고 `@media screen` 규칙은 적용하지 않음. 브라우저에서 볼 때만 쓰는 여백을 `@media screen` 안에 두면 PDF에는 들어가지 않음 |

### 링크로 변환

VS Code 밖에서 변환을 시작할 때는 링크를 엽니다. VS Code 창이 열려 있어야 합니다.

```sh
open "vscode://leekh.ipynb-pdf-converter/convert?file=/절대/경로/문서.md"          # macOS
start "" "vscode://leekh.ipynb-pdf-converter/convert?file=C:/절대/경로/문서.md"     # Windows
```

| 쿼리 | 하는 일 |
|:--|:--|
| `file` | 변환할 파일의 절대 경로. 여러 번 쓰면 차례로 변환. 경로의 한글 · 공백은 URL 인코딩(`%`는 `%25`) |
| `password=<비밀번호>` | 그 비밀번호로 암호화. 값 없이 `password`만 쓰면 **(비밀번호)** 명령과 같이 `pdfPassword`를 쓰고, 비어 있으면 팝업으로 입력. 비밀번호의 특수문자는 URL 인코딩(`&`는 `%26`, `%`는 `%25`) |
| `mark` | `all`(통합) · `hossam`(호쌤) · `jussam`(쭈쌤). **(강사 마크)** 명령처럼 그 강사 마크를 넣음. `teacherMode`와 상관없음 |

외부 웹 페이지도 이 링크를 열 수 있으므로, VS Code에 열린 작업 폴더 안의 `.ipynb` · `.md` · `.html`만 변환하고 그 밖의 경로는 오류 알림을 띄웁니다. 결과 파일 이름은 우클릭 변환과 같습니다.

### 명령줄로 변환

VS Code를 띄우지 않고 터미널에서 변환합니다. 확장을 설치하면 확장 폴더에 `out/cli.js`가 함께 들어 있고, Node.js 18 이상으로 실행합니다.

```sh
# macOS · Linux
CLI="$(ls -d ~/.vscode/extensions/leekh.ipynb-pdf-converter-*/out/cli.js | sort -V | tail -1)"
node "$CLI" convert 문서.md 노트북.ipynb        # PDF로 변환
node "$CLI" note 슬라이드.pdf 문서.md           # 필기 영역 추가
```

```powershell
# Windows PowerShell
$cli = (Get-ChildItem "$env:USERPROFILE\.vscode\extensions\leekh.ipynb-pdf-converter-*\out\cli.js" | Sort-Object { [version]($_.FullName -replace '.*converter-([\d.]+).*', '$1') } | Select-Object -Last 1).FullName
node $cli convert 문서.md
```

| 옵션 | 하는 일 |
|:--|:--|
| `--password=<비밀번호>` | 그 비밀번호로 암호화. 값 없이 `--password`만 쓰면 `pdfPassword` 설정을 쓰고, 비어 있으면 오류 |
| `--mark <all\|hossam\|jussam>` | 강사 마크(통합 · 호쌤 · 쭈쌤)를 넣음. `teacherMode`와 상관없음 |
| `--source-password <비밀번호>` | `note`에서 비밀번호가 걸린 원본 PDF를 여는 비밀번호 |
| `--set <이름>=<값>` | 설정 하나를 덮어씀. 이름은 `notepdf.`을 뺀 것. 예: `--set pdfTheme=dark --set note.lineGap=20`. 목록은 쉼표로 나눔. 예: `--set excludeCellTags=hide,answer`. 없는 이름이나 맞지 않는 값은 경고 |
| `--no-user-settings` | VS Code의 `settings.json`을 읽지 않고 기본값에서 시작 |
| `--chrome <경로>` | 쓸 브라우저 실행 파일. 환경 변수 `NOTEPDF_CHROME`으로도 지정 |

- 페이지는 PC에 설치된 Chrome · Chromium · Edge를 창 없이 띄워 그립니다. 결과는 VS Code에서 변환한 것과 같습니다. `.pdf`에 필기 영역만 붙일 때는 브라우저가 필요 없습니다.
- 설정은 VS Code 사용자 `settings.json` → 파일 위쪽의 가장 가까운 `.vscode/settings.json` → `--set` 순서로 읽고, 뒤의 것이 앞의 것을 덮어씁니다. `openAfterConvert`는 적용하지 않습니다.
- 저장한 PDF의 경로를 표준 출력에 한 줄씩 찍고, 진행 로그는 표준 오류로 냅니다. 하나라도 실패하면 종료 코드 1, 명령을 잘못 쓰면 2로 끝납니다.
- 결과 파일 이름과 위치는 우클릭 변환과 같습니다. 같은 이름이 있으면 `이름 (1).pdf`처럼 번호를 붙입니다.

`.md`의 `---`로 감싼 머리글(YAML front matter)은 PDF에 넣지 않습니다. 맨 위 머리글(예: `theme` · `title` · `layout`)이 빠지고, Slidev 문서에서는 슬라이드마다 붙는 `layout: two-cols` 같은 블록도 빠집니다. 머리글이 아닌 가로줄 `---` 사이의 본문과 코드 블록 안의 예시는 그대로 남습니다.

설치 뒤 VS Code의 확장 자동 업데이트(`extensions.autoUpdate`)가 꺼져 있으면 처음 한 번 켤지 묻습니다. **자동 업데이트 켜기**를 누르면 사용자 설정이 켜지고, **나중에**를 누르면 다시 묻지 않습니다.

변환 중에는 알림 영역에 진행률(렌더링 → 페이지 캡처 → PDF 조립 → 저장)이 보이고 취소할 수 있습니다. 여러 파일을 변환할 때는 `(2/5)`처럼 순서가 보이고, 취소하거나 변환 탭을 닫으면 남은 파일도 멈추며, 끝나면 요약 알림 하나만 뜹니다. 출력 창은 자동으로 열리지 않으며, 오류나 이미지 누락 알림의 **로그 보기**(Show Log) 단추로 엽니다.

### 도움말

우클릭 메뉴 **PDF로 변환** · **필기 영역 추가**의 맨 아래에 있는 **도움말**(Help)을 누르거나 명령 팔레트에서 **Hossam NotePDF: 도움말**을 실행하면 [사용법 매뉴얼](https://hossam.kr/apps/hossam-notepdf/usage.html)이 기본 브라우저에 열립니다. VS Code가 외부 웹 사이트를 열지 물으면 **열기**를 누릅니다.

### 불편한 점 보내기

명령 팔레트에서 **Hossam NotePDF: 불편한 점 보내기**(Send Feedback)를 실행하고 제목과 내용을 적어 전송하면 [이 저장소의 이슈](https://github.com/leekh4232/hossam-notepdf/issues)로 등록됩니다.

- 공개 이슈라서 제목과 내용, 보낸 GitHub 계정은 누구나 볼 수 있음
- 적은 글 말고 함께 보내는 정보는 확장 이름 · 버전과 운영체제 이름 · 버전뿐임
- 처음 보낼 때 브라우저에서 GitHub에 로그인함. 로그인 정보는 VS Code의 비밀 저장소(SecretStorage)에만 보관하고, 창의 **로그아웃**으로 지움
- 보내지 못했거나 창을 닫아도 쓴 글은 남음

## 설정

설정 UI에서 **Hossam NotePDF** 섹션(필기 영역 설정은 **필기 영역** 섹션)을 열면 중요도순으로 나옵니다. 자주 쓰는 값만 `settings.json`에 적으면:

```json
{
  "notepdf.pdfTheme": "indigo",
  "notepdf.codeTheme": "notepdf-dark",
  "notepdf.pdfPageSize": "A4",
  "notepdf.pdfPageOrientation": "portrait",
  "notepdf.pdfPageMargin": 48,
  "notepdf.headerText": "{file}",
  "notepdf.footerText": "{page} / {total}",
  "notepdf.pdfPassword": ""
}
```

![출력 페이지의 각 부분과 그것을 정하는 설정](media/readme/page-anatomy.png)

![페이지 테마 indigo, light, dark, default 비교](media/readme/themes.png)

전체 설정은 아래를 펼쳐 보세요. 설정 이름 앞에는 모두 `notepdf.`이 붙습니다.

<details>
<summary><b>모양 · 용지</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `pdfTheme` | `indigo` | `indigo` · `light` · `dark` · `default` 가운데 하나. `light` · `dark`는 청록 강조색 제목 · 가로줄만 있는 표 · 테두리 출력 상자(`dark`는 여백까지 어두움). `indigo`는 밝은 종이에 남색 강조선 제목 · 머리 줄만 옅게 칠한 표 · 색 박스 인용문 · 칩 모양 인라인 코드(본문 Noto Sans KR 10.5pt, 코드 D2Coding). 피드백 주석(`<!-- feedback kind=verdict|critical|note -->`) 뒤 인용문은 파랑 · 빨강 · 노랑 상자. `default`는 GitHub 문서 스타일. 코드 셀은 항상 `codeTheme`을 따름 |
| `codeTheme` | `notepdf-dark` | `notepdf-dark` · `notepdf-light` · `dracula` · `github` · `github-dark` · `atom-one-light` · `atom-one-dark` · `monokai` · `nord` · `vs2015` · `leekh`(`default` 테마에서 제목·표·출력까지 A4 인쇄 스타일로) |
| `pdfPageSize` | `A4` | `A3` · `A5` · `B4`(JIS 257×364 mm) · `B5`(JIS 182×257 mm) · `Letter` · `Legal` · `Widescreen`(16:9 슬라이드, 가로 방향과 함께) · 태블릿 `iPadPro13` · `iPadPro11` · `iPadAir13` · `iPad11`(iPad/iPad Air 11") · `iPadMini` · `GalaxyTabS11`(11") · `GalaxyTabS11Ultra`(S11 Ultra/S12 Ultra). 태블릿은 화면의 논리 크기(CSS px, 예: Galaxy Tab S11 = 800×1280)라 100%에서 화면에 꽉 참 |
| `pdfPageOrientation` | `portrait` | `landscape` |
| `pdfPageMargin` | `48` | 페이지 여백(CSS px, 48 = 0.5 in). `light` · `dark` · `indigo`는 그 안쪽에 본문 여백을 더함(좌우는 모든 페이지에 7 px, `indigo`는 5 px. 문서 처음 30 px, `indigo`는 16 px. 문서 끝 30 px) |

</details>

<details>
<summary><b>출력 파일</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `outputDirectory` | 비움 | 변환 · 필기 영역 추가 공용. 비우면 원본 옆. 상대 경로(`pdf`)는 원본 폴더 기준, 절대 경로 가능. 없으면 만듦 |
| `outputFileName` | `{name}` | `{name}` 원본 이름, `{date}` 날짜(YYYY-MM-DD) |
| `openAfterConvert` | `false` | 변환 · 필기 영역 추가가 끝나면 시스템 뷰어로 열기 |

</details>

<details>
<summary><b>머릿말 · 꼬릿말</b> (페이지 여백 띠 안, 회색)</summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `headerText` | `{file}` | `{file}` `{date}` `{page}` `{total}` 사용 가능. 비우면 표시 안 함 |
| `footerText` | `{page} / {total}` | 위와 같음 |
| `headerAlign` · `footerAlign` | `right` | `left` · `center` · `right` |
| `headerFooterFontSize` | `10` | 글자 크기(CSS px) |

</details>

<details>
<summary><b>페이지 나누기 · 내용 선택</b> (노트북)</summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `pageBreakBefore` | `none` | 제목 앞에서 나누지 않음. `h1`(`nb_convert.py` 규칙) · `h1-h2`. 문서 맨 위의 제목은 빈 페이지를 만들지 않음. 글줄·표 행·그림은 어떤 설정에서도 잘리지 않음(한 쪽보다 긴 표 행만 나뉨) |
| `breakBeforeTags` | `[]` | 이 태그가 달린 셀부터 새 페이지(예 `["pagebreak"]`) |
| `hideCodeCells` | `false` | 코드 셀 소스 숨김(출력은 유지) |
| `hideOutputs` | `false` | 모든 출력 숨김 |
| `excludeCellTags` | `[]` | 이 태그가 달린 셀은 통째로 제외(예 `["hide", "answer"]`). 학생 배포본에서 정답 셀 빼기 |

</details>

<details>
<summary><b>표 · 코드 · 글꼴</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `tableNowrap` | `first` | 첫 열만 한 줄(`nb_convert.py`와 동일). `all`은 모든 셀 한 줄. `none`. 쪽보다 넓은 표는 설정과 상관없이 줄을 바꾸고, 그래도 넓으면 글자를 줄여 폭에 맞춤 |
| `showLineNumbers` | `auto` | `default` 테마에서만 표시. `on` · `off` |
| `baseFontSize` | `16` | 루트 글자 크기(CSS px). 문서의 모든 크기가 이 값에 비례 |
| `bodyFontFamily` · `codeFontFamily` | 비움 | CSS font-family 문자열. 비우면 테마 기본(본문 Noto Sans KR 계열, 코드 D2Coding) |

</details>

<details>
<summary><b>이미지 품질 · 파일 크기</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `imageFormat` | `png` | 무손실이며 글 위주 문서에서는 대개 더 작음. `jpeg`는 사진이 많은 문서의 크기를 크게 줄임 |
| `jpegQuality` | `85` | 10-100 |
| `deviceScaleFactor` | `3` | 렌더링 배율 1-5 |

</details>

<details>
<summary><b>보안</b> (<code>(비밀번호)</code> 명령에서만, 변환 · 필기 영역 추가 공용)</summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `pdfPassword` | 비움 | 비우면 실행 때마다 팝업. `settings.json`에 평문으로 저장됨. 암호화는 AES-256 |
| `pdfPermissions` | `["annot-forms"]` | 열람자에게 허용할 작업 `print` · `copy` · `modify` · `annot-forms`(`nb_convert.py`와 동일). 텍스트 복사를 허용하려면 `copy`를 넣음 |
| `ownerPassword` | 비움 | 비우면 PDF 비밀번호(`pdfPassword` 또는 팝업 입력값)와 같음. 이때는 그 비밀번호를 아는 사람에게 `pdfPermissions` 제한이 적용되지 않음 |

</details>

<details>
<summary><b>표지 · 워터마크</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `coverPage` | `false` | 한 페이지 표지 |
| `coverTitle` · `coverSubtitle` · `coverAuthor` | `{file}` · 비움 · 비움 | `{file}` `{date}` 사용 가능 |
| `watermarkImage` | 비움 | 첫 페이지 우측 상단에 고정할 이미지(원본 기준 상대 경로 · 절대 경로 · URL, `nb_convert.py --ssam`에 해당) |
| `watermarkWidth` | `100` | 폭(CSS px) |

</details>

<details>
<summary><b>필기 영역</b> (<code>필기 영역 추가</code> 명령, 이름 앞에 <code>notepdf.note.</code>)</summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `paperSize` | `original` | 원본 100% 크기로 페이지를 키움. 용지 이름(`A0`-`A6` · `B0`-`B6` · `LETTER` · `LEGAL` · `TABLOID` · `LEDGER` · `iPadPro13` · `iPadPro11` · `iPadAir13` · `iPad11` · `iPadMini` · `GalaxyTabS11` · `GalaxyTabS11Ultra`)을 고르면 원본을 그 안에 맞춰 줄이며 판형은 자동(가로 원본 → 세로 용지, 세로 원본 → 가로 용지) |
| `layoutMode` | `note` | `feedback`: 배너 + 분리선(가로 원본에서만) |
| `feedbackBannerImage` | 비움 | 피드백 배너 이미지(원본 기준 상대 경로 · 절대 경로 · URL). 비우면 분리선만 |
| `lineGap` | `18` | 줄 간격(A4 세로 기준 pt, 6-60). 페이지 크기에 비례해 조절됨 |
| `headerText` · `footerText` | `{file}` · `{page} / {total}` | 새 페이지의 머릿말 · 꼬릿말. `{file}` `{date}` `{page}` `{total}` 사용 가능. 비우면 해당 띠를 만들지 않음. 변환 설정의 머릿말 · 꼬릿말은 쓰지 않음 |
| `headerAlign` · `footerAlign` | `left` · `right` | `left` · `center` · `right` |
| `headerFooterFontSize` | `10` | 글자 크기(pt, 6-24) |
| `outputFileName` | `{name}_note` | `{name}` 원본 이름, `{date}` 날짜(YYYY-MM-DD) |

저장 위치 · 비밀번호 · 권한 · `teacherMode`는 변환과 같은 설정을 씁니다.

</details>

<details>
<summary><b>고급 · teacher mode</b></summary>

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| `allowRemoteImages` | `true` | 문서가 참조하는 http(s) 이미지 내려받기. `.html` 문서의 http(s) CSS · 스크립트 · 글꼴에도 적용 |
| `renderTimeoutSeconds` | `60` | 웹뷰 렌더링 제한 시간(탭이 가려진 동안은 제외). 긴 노트북이면 올리기 |
| `teacherMode` | `false` | 우클릭 메뉴·명령 팔레트에 `(강사 마크)` · `(강사 마크, 비밀번호)` 변환 · 필기 영역 추가 명령 추가. 실행하면 팝업에서 통합 · 호쌤 · 쭈쌤 중 하나를 고르고, 고른 강사 마크(높이 20 px)를 모든 페이지 우측 상단 여백에 오른쪽 끝을 본문에 맞춰 그리며, 이때 `headerText`는 표시하지 않음(꼬릿말은 유지) |

</details>

## 개발자 · 라이선스

**이광호** (leekh4232@gmail.com) · [MIT](LICENSE) · [제3자 라이선스 고지](THIRD_PARTY_NOTICES.md)

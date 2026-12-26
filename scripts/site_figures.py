"""안내 사이트(hossam-main 저장소의 apps/hossam-notepdf/) 단계 그림 SVG 생성기. 설치 페이지의 화면을 단순화해 그린다.

실행: python3 scripts/site_figures.py <hossam-main 폴더>/apps/hossam-notepdf/assets/img  (그 폴더의 *.svg를 다시 씀)
공통 규칙: 강조색 #E53935, 번호 원 흰 글자, 창 모서리 6px, 폭 720px, 시스템 글꼴, 외부 자원 없음.
"""
import os, sys
from xml.sax.saxutils import escape

W = 720
RED = '#E53935'
FONT = "system-ui,-apple-system,'Segoe UI','Apple SD Gothic Neo','Malgun Gothic',sans-serif"
MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace"
INK, INK2, LINE = '#1f2430', '#5c637d', '#c9ced8'
BLUE = '#0b62c4'


def tw(s, size=14):
    return sum(size * (0.98 if ord(c) > 0x1100 else 0.56) for c in s)


def t(x, y, s, size=14, fill=INK, weight=400, anchor='start', mono=False):
    fam = MONO if mono else FONT
    sp = ' xml:space="preserve"' if mono else ''
    return (f'<text{sp} x="{x:.0f}" y="{y:.0f}" font-size="{size}" fill="{fill}" font-weight="{weight}" '
            f'text-anchor="{anchor}" font-family="{fam}">{escape(s)}</text>')


def rect(x, y, w, h, fill='#fff', stroke=None, rx=0, sw=1):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{st}/>'


# 강조 표시 --------------------------------------------------------------
def hl(x, y, w, h):
    return rect(x - 4, y - 4, w + 8, h + 8, 'none', RED, 4, 3)


def badge(x, y, n):
    return (f'<circle cx="{x:.0f}" cy="{y:.0f}" r="13" fill="{RED}"/>'
            + t(x, y + 5, str(n), 14, '#fff', 700, 'middle'))


def arrow(x1, y1, x2, y2):
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{RED}" stroke-width="3" '
            f'stroke-linecap="round" marker-end="url(#ah)"/>')


def mark(n, x, y, w, h, side='left'):
    """누를 곳: 빨간 테두리와 번호 원."""
    bx = x - 20 if side == 'left' else x + w + 20
    return hl(x, y, w, h) + badge(bx, y + h / 2, n)


# 창 틀 ------------------------------------------------------------------
def win11(x, y, w, h, title, dark=False):
    bg = '#202020' if dark else '#f3f3f3'
    fg = '#e6e6e6' if dark else INK
    s = rect(x, y, w, h, bg, '#9aa1b1', 6)
    s += t(x + 14, y + 21, title, 13, fg)
    cx = x + w - 20
    s += f'<path d="M{cx-5} {y+11}l10 10M{cx+5} {y+11}l-10 10" stroke="{fg}" stroke-width="1.2"/>'
    s += rect(cx - 51, y + 11, 10, 10, 'none', fg)
    s += f'<path d="M{cx-91} {y+16.5}h10" stroke="{fg}" stroke-width="1.2"/>'
    return s


def mac(x, y, w, h, title='', bg='#fff'):
    s = rect(x, y, w, h, bg, '#9aa1b1', 6)
    s += f'<path d="M{x} {y+28}h{w}" stroke="#d5d8df"/>'
    for i, c in enumerate(('#ff5f57', '#febc2e', '#28c840')):
        s += f'<circle cx="{x+16+i*18}" cy="{y+14}" r="6" fill="{c}"/>'
    if title:
        s += t(x + w / 2, y + 19, title, 13, INK, 600, 'middle')
    return s


def chrome(x, y, w, h, tab, url):
    s = rect(x, y, w, h, '#fff', '#9aa1b1', 6)
    s += f'<path d="M{x+1} {y+36}V{y+7}a6 6 0 0 1 6-6h{w-14}a6 6 0 0 1 6 6V{y+36}z" fill="#dfe3ea"/>'
    s += rect(x + 10, y + 6, 200, 30, '#fff', None, 6)
    s += t(x + 24, y + 26, tab, 12, INK)
    s += rect(x + 10, y + 42, w - 20, 28, '#eef0f4', None, 14)
    s += t(x + 30, y + 61, url, 13, INK2)
    s += f'<path d="M{x} {y+76}h{w}" stroke="#d5d8df"/>'
    return s


VS_BG, VS_SIDE, VS_TXT, VS_DIM = '#1f1f1f', '#181818', '#cccccc', '#8b8b8b'


def vscode(x, y, w, h, files=(), sel=None, title='Visual Studio Code', act=0, side_title='탐색기',
           menubar=True):
    s = rect(x, y, w, h, VS_BG, '#9aa1b1', 6)
    s += f'<path d="M{x+1} {y+30}V{y+7}a6 6 0 0 1 6-6h{w-14}a6 6 0 0 1 6 6V{y+30}z" fill="#2b2b2b"/>'
    if menubar:
        mx = x + 14
        for m in ('파일', '편집', '선택', '보기', '이동'):
            s += t(mx, y + 20, m, 12, VS_TXT)
            mx += tw(m, 12) + 16
    s += t(x + w - 16, y + 20, title, 12, VS_DIM, 400, 'end')
    s += rect(x + 1, y + 30, 44, h - 31, VS_SIDE)
    for i in range(4):
        iy = y + 46 + i * 44
        col = '#ffffff' if i == act else '#7a7a7a'
        if i == act:
            s += f'<path d="M{x+2} {iy-12}v28" stroke="#ffffff" stroke-width="2"/>'
        if i == 3:  # 확장: 네모 네 개
            s += (rect(x + 14, iy - 6, 7, 7, 'none', col) + rect(x + 23, iy - 6, 7, 7, 'none', col)
                  + rect(x + 14, iy + 3, 7, 7, 'none', col) + rect(x + 25, iy - 9, 7, 7, 'none', col))
        else:
            s += rect(x + 14, iy - 7, 16, 18, 'none', col, 2)
    if side_title is not None:
        s += rect(x + 45, y + 30, 210, h - 31, VS_SIDE)
        s += f'<path d="M{x+255} {y+30}v{h-31}" stroke="#2b2b2b"/>'
        s += t(x + 60, y + 52, side_title, 11, VS_DIM, 600)
        for i, f in enumerate(files):
            fy = y + 70 + i * 24
            if f == sel:
                s += rect(x + 46, fy, 208, 22, '#37373d')
            s += t(x + 66, fy + 16, f, 13, VS_TXT)
    return s


# 조각 -------------------------------------------------------------------
def button(x, y, label, primary=False, w=None, dark=False):
    w = w or max(84, tw(label, 13) + 32)
    if primary:
        s = rect(x, y, w, 30, BLUE, None, 4) + t(x + w / 2, y + 20, label, 13, '#fff', 600, 'middle')
    else:
        fill, fg = ('#3a3d41', '#eee') if dark else ('#fdfdfd', INK)
        s = rect(x, y, w, 30, fill, '#9aa1b1', 4) + t(x + w / 2, y + 20, label, 13, fg, 500, 'middle')
    return s, w


def check(x, y, label, on=True, size=13):
    s = rect(x, y, 16, 16, BLUE if on else '#fff', '#5c637d', 3)
    if on:
        s += f'<path d="M{x+3.5} {y+8.5}l3 3 6-7" stroke="#fff" stroke-width="2" fill="none"/>'
    return s + t(x + 26, y + 13, label, size)


def radio(x, y, label, on=True):
    s = f'<circle cx="{x+8}" cy="{y+8}" r="7.5" fill="#fff" stroke="#5c637d"/>'
    if on:
        s += f'<circle cx="{x+8}" cy="{y+8}" r="4" fill="{BLUE}"/>'
    return s + t(x + 24, y + 13, label, 13)


def menu(x, y, w, items, dark=False, row=30):
    """items: 문자열(구분선은 '-'), 끝이 ' ›'이면 하위 메뉴. 각 항목의 y를 돌려준다."""
    fill, fg, stroke = ('#252526', '#e6e6e6', '#454545') if dark else ('#fbfbfb', INK, '#b9bfcc')
    hgt = sum(9 if i == '-' else row for i in items) + 8
    s = rect(x, y, w, hgt, fill, stroke, 6)
    pos, cy = [], y + 4
    for it in items:
        if it == '-':
            s += f'<path d="M{x+8} {cy+4.5}h{w-16}" stroke="{stroke}"/>'
            pos.append(cy)
            cy += 9
            continue
        label = it[:-2] if it.endswith(' ›') else it
        s += t(x + 14, cy + row / 2 + 5, label, 13, fg)
        if it.endswith(' ›'):
            s += t(x + w - 14, cy + row / 2 + 5, '›', 15, fg, 400, 'end')
        pos.append(cy)
        cy += row
    return s, pos, hgt


def field(x, y, w, text, dark=False, mono=False, h=30):
    fill, fg, st = ('#3c3c3c', '#e6e6e6', '#0078d4') if dark else ('#fff', INK, '#8a90a0')
    return rect(x, y, w, h, fill, st, 4) + t(x + 10, y + h / 2 + 5, text, 13, fg, 400, 'start', mono)


def file_icon(x, y, color='#5c637d', label=None):
    s = (f'<path d="M{x} {y}h22l10 10v32h-32z" fill="#fff" stroke="{color}" stroke-width="1.5"/>'
         f'<path d="M{x+22} {y}v10h10" fill="none" stroke="{color}" stroke-width="1.5"/>')
    if label:
        s += rect(x - 4, y + 22, 40, 14, color, None, 2) + t(x + 16, y + 33, label, 9, '#fff', 700, 'middle')
    return s


def notify(x, y, w, lines, dark=True):
    fill, fg = ('#252526', '#e6e6e6') if dark else ('#fff', INK)
    h = 22 + 20 * len(lines)
    s = rect(x, y, w, h, fill, '#454545' if dark else LINE, 6)
    for i, ln in enumerate(lines):
        s += t(x + 14, y + 26 + i * 20, ln, 12, fg)
    return s


# 그림 정의 --------------------------------------------------------------
FIGS = {}


def fig(name, h):
    def deco(fn):
        FIGS[name] = (h, fn)
        return fn
    return deco


INSTALLER = 'Visual Studio Code 설치'


def installer(page, sub):
    s = win11(40, 20, 640, 330, INSTALLER)
    s += rect(41, 52, 638, 60, '#fff')
    s += t(64, 78, page, 15, INK, 700) + t(64, 100, sub, 12, INK2)
    s += f'<path d="M41 112h638M41 300h638" stroke="#d5d8df"/>'
    return s


@fig('win-download', 300)
def _():
    s = chrome(40, 20, 640, 260, 'Visual Studio Code', 'code.visualstudio.com')
    s += t(360, 150, 'Visual Studio Code', 26, INK, 700, 'middle')
    b, _ = button(255, 180, 'Download for Windows', True, 210)
    return s + b + mark(1, 255, 180, 210, 30)


@fig('win-license', 370)
def _():
    s = installer('사용권 계약', '계속하기 전에 다음 사용권 계약을 읽어 보십시오.')
    s += rect(64, 124, 592, 92, '#fff', '#b9bfcc', 2)
    for i in range(4):
        s += rect(76, 138 + i * 18, 520 - i * 70, 6, '#dfe2e8', None, 2)
    s += radio(64, 232, '동의합니다', True) + radio(64, 260, '동의하지 않습니다', False)
    s += mark(1, 64, 230, 110, 20)
    b1, _ = button(470, 310, '다음 >', True, 90)
    b2, _ = button(570, 310, '취소', False, 90)
    return s + b1 + b2 + mark(2, 470, 310, 90, 30)


@fig('win-dir', 370)
def _():
    s = installer('설치 위치 선택', 'Visual Studio Code의 설치 위치를 선택하십시오.')
    s += t(64, 146, '다음 폴더에 Visual Studio Code을(를) 설치합니다.', 13)
    s += field(64, 160, 470, 'C:\\Users\\사용자\\AppData\\Local\\Programs\\Microsoft VS Code')
    b, _ = button(544, 160, '찾아보기...', False, 112)
    s += b + t(64, 220, '바꾸지 않고 그대로 둡니다.', 13, INK2)
    b1, _ = button(470, 310, '다음 >', True, 90)
    b2, _ = button(570, 310, '취소', False, 90)
    return s + b1 + b2 + mark(1, 470, 310, 90, 30)


@fig('win-group', 370)
def _():
    s = installer('시작 메뉴 폴더 선택', '프로그램 바로가기를 어디에 만들까요?')
    s += t(64, 146, '다음 시작 메뉴 폴더에 프로그램 바로가기를 만듭니다.', 13)
    s += field(64, 160, 470, 'Visual Studio Code')
    b, _ = button(544, 160, '찾아보기...', False, 112)
    s += b
    b1, _ = button(470, 310, '다음 >', True, 90)
    b2, _ = button(570, 310, '취소', False, 90)
    return s + b1 + b2 + mark(1, 470, 310, 90, 30)


@fig('win-tasks', 430)
def _():
    s = win11(40, 20, 640, 390, INSTALLER)
    s += rect(41, 52, 638, 60, '#fff')
    s += t(64, 78, '추가 작업 선택', 15, INK, 700) + t(64, 100, '수행할 추가 작업을 선택하십시오.', 12, INK2)
    s += '<path d="M41 112h638M41 360h638" stroke="#d5d8df"/>'
    s += t(64, 138, '아이콘 추가:', 13, INK2)
    s += check(80, 148, '바탕 화면에 바로가기 만들기', False)
    s += t(64, 192, '기타:', 13, INK2)
    s += check(80, 202, '"Code(으)로 열기" 작업을 Windows 탐색기 파일의 상황에 맞는 메뉴에 추가', True, 12)
    s += check(80, 230, '"Code(으)로 열기" 작업을 Windows 탐색기 디렉터리의 상황에 맞는 메뉴에 추가', True, 12)
    s += check(80, 258, 'Code을(를) 지원되는 파일 형식에 대한 편집기로 등록합니다.', True, 12)
    s += check(80, 286, 'PATH에 추가(다시 시작한 후 사용 가능)', True, 12)
    s += mark(1, 80, 200, 556, 48)
    s += mark(2, 80, 256, 400, 20)
    b1, _ = button(470, 370, '다음 >', True, 90)
    b2, _ = button(570, 370, '취소', False, 90)
    return s + b1 + b2 + mark(3, 470, 370, 90, 30)


@fig('win-ready', 370)
def _():
    s = installer('설치 준비 완료', '귀하의 컴퓨터에 Visual Studio Code을(를) 설치할 준비가 되었습니다.')
    s += t(64, 146, '설치를 계속하려면 "설치"를 클릭하십시오.', 13)
    s += rect(64, 160, 592, 110, '#fff', '#b9bfcc', 2)
    for i in range(4):
        s += rect(76, 176 + i * 20, 380 - i * 50, 6, '#dfe2e8', None, 2)
    b0, _ = button(330, 310, '< 뒤로', False, 90)
    b1, _ = button(470, 310, '설치', True, 90)
    b2, _ = button(570, 310, '취소', False, 90)
    return s + b0 + b1 + b2 + mark(1, 470, 310, 90, 30)


@fig('win-finish', 370)
def _():
    s = win11(40, 20, 640, 330, INSTALLER)
    s += rect(41, 52, 170, 248, '#2b63b8')
    s += t(232, 92, 'Visual Studio Code 설치 마법사 완료', 16, INK, 700)
    s += t(232, 124, '귀하의 컴퓨터에 Visual Studio Code이(가) 설치되었습니다.', 12, INK2)
    s += check(232, 170, 'Visual Studio Code 실행', True)
    s += mark(1, 232, 168, 190, 20, 'right')
    s += '<path d="M41 300h638" stroke="#d5d8df"/>'
    b1, _ = button(570, 310, '종료', True, 90)
    return s + b1 + mark(2, 570, 310, 90, 30)


@fig('mac-download', 300)
def _():
    s = chrome(40, 20, 640, 260, 'Visual Studio Code', 'code.visualstudio.com')
    s += t(360, 150, 'Visual Studio Code', 26, INK, 700, 'middle')
    b, _ = button(260, 180, 'Download for macOS', True, 200)
    return s + b + mark(1, 260, 180, 200, 30)


def finder(x, y, w, h, title, side_sel, items):
    s = mac(x, y, w, h, title, '#fff')
    s += rect(x + 1, y + 29, 150, h - 30, '#f0f0f3')
    s += t(x + 14, y + 52, '즐겨찾기', 11, INK2, 600)
    for i, n in enumerate(('응용 프로그램', '데스크탑', '문서', '다운로드')):
        yy = y + 62 + i * 26
        if n == side_sel:
            s += rect(x + 8, yy, 136, 22, '#d8dbe2', None, 5)
        s += t(x + 20, yy + 16, n, 13)
    s += f'<path d="M{x+151} {y+29}v{h-30}" stroke="#d5d8df"/>'
    for i, (lbl, kind) in enumerate(items):
        ix = x + 190 + i * 130
        if kind == 'app':
            s += rect(ix, y + 60, 48, 48, '#2f6fd6', None, 11) + t(ix + 24, y + 91, 'VS', 15, '#fff', 700, 'middle')
        elif kind == 'zip':
            s += file_icon(ix + 8, y + 62, '#8a6d1d', 'ZIP')
        else:
            s += file_icon(ix + 8, y + 62, '#3346b8', kind)
        for j, part in enumerate(lbl.split('\n')):
            s += t(ix + 24, y + 128 + j * 16, part, 12, INK, 400, 'middle')
    return s


@fig('mac-unzip', 300)
def _():
    s = finder(40, 20, 640, 260, '다운로드', '다운로드', [('VSCode-darwin-\nuniversal.zip', 'zip')])
    return s + mark(1, 204, 78, 100, 100) + t(316, 128, '← 더블클릭', 14, RED, 700)


@fig('mac-move', 300)
def _():
    s = finder(40, 20, 640, 260, '다운로드', '다운로드', [('Visual Studio Code', 'app')])
    s += hl(48, 81, 136, 22) + hl(226, 76, 52, 52)
    s += f'<path d="M224 100C210 100 205 93 190 93" fill="none" stroke="{RED}" stroke-width="3" marker-end="url(#ah)"/>'
    return s + badge(254, 160, 1) + t(270, 166, '끌어서 응용 프로그램에 놓기', 14, RED, 700)


@fig('mac-firstopen', 280)
def _():
    s = rect(150, 20, 420, 240, '#ececec', '#9aa1b1', 10)
    s += rect(330, 40, 60, 60, '#2f6fd6', None, 13) + t(360, 77, 'VS', 18, '#fff', 700, 'middle')
    s += t(360, 130, '"Visual Studio Code"은(는) 인터넷에서', 13, INK, 600, 'middle')
    s += t(360, 150, '다운로드된 앱입니다. 열겠습니까?', 13, INK, 600, 'middle')
    b1, _ = button(180, 206, '취소', False, 170)
    b2, _ = button(370, 206, '열기', True, 170)
    return s + b1 + b2 + mark(1, 370, 206, 170, 30, 'right')


def palette(x, y, w, query, items, sel=0, mono_q=False):
    """VS Code 명령 팔레트."""
    rowh = 26
    h = 46 + rowh * len(items)
    s = rect(x, y, w, h, '#252526', '#454545', 6)
    s += field(x + 8, y + 8, w - 16, query, True, mono_q, 28)
    for i, it in enumerate(items):
        iy = y + 42 + i * rowh
        if i == sel:
            s += rect(x + 4, iy, w - 8, rowh - 2, '#04395e', None, 3)
        s += t(x + 16, iy + 17, it, 13, '#e6e6e6')
    return s


@fig('vsc-palette-lang', 300)
def _():
    s = vscode(40, 20, 640, 260, side_title=None, menubar=False)
    s += t(150, 50, 'Ctrl+Shift+P (맥: ⌘+⇧+P)', 12, '#9aa1b1')
    s += palette(140, 60, 480, 'Configure Display Language', ['Configure Display Language', 'Preferences: Open Settings (UI)'])
    return s + mark(1, 144, 102, 472, 24)


@fig('vsc-lang-list', 300)
def _():
    s = vscode(40, 20, 640, 260, side_title=None, menubar=False)
    s += palette(140, 60, 480, '표시 언어 선택', ['English (en)', '한국어 (ko)', '日本語 (ja)', '中文(简体) (zh-cn)'], sel=1)
    return s + mark(1, 144, 128, 472, 24)


@fig('vsc-restart', 280)
def _():
    s = vscode(40, 20, 640, 240, side_title=None, menubar=False)
    s += rect(190, 70, 340, 140, '#252526', '#454545', 6)
    s += t(210, 104, '표시 언어를 바꾸려면 다시 시작해야 합니다.', 13, '#e6e6e6')
    b1, _ = button(330, 160, 'Restart', True, 90)
    b2, _ = button(430, 160, 'Cancel', False, 80, True)
    return s + b1 + b2 + mark(1, 330, 160, 90, 30)


@fig('vsc-ext-open', 320)
def _():
    s = vscode(40, 20, 640, 280, act=3, side_title='확장', menubar=True)
    s += field(96, 82, 196, '마켓플레이스에서 확장 검색', True)
    return s + mark(1, 51, 184, 26, 28, 'right') + t(110, 222, 'Ctrl+Shift+X', 12, '#9aa1b1') + t(110, 240, '맥: ⌘+⇧+X', 12, '#9aa1b1')


@fig('vsc-ext-search', 320)
def _():
    s = vscode(40, 20, 640, 280, act=3, side_title='확장')
    s += field(96, 82, 196, 'Hossam NotePDF', True)
    s += rect(86, 122, 208, 70, '#37373d', None, 2)
    s += rect(96, 132, 36, 36, '#3346b8', None, 6) + t(114, 155, 'N', 16, '#fff', 700, 'middle')
    s += t(142, 144, 'Hossam NotePDF', 14, '#fff', 700) + t(142, 162, 'leekh', 12, VS_DIM)
    b, _ = button(240, 156, '설치', True, 48)
    s += b + mark(1, 96, 82, 196, 30) + mark(2, 240, 156, 48, 30, 'right')
    s += t(330, 176, '게시자가 leekh인지 확인', 13, '#cfd3dc')
    return s


@fig('vsc-ext-installed', 320)
def _():
    s = vscode(40, 20, 640, 280, act=3, side_title='설치됨')
    s += rect(86, 80, 208, 56, '#37373d', None, 2)
    s += rect(96, 88, 36, 36, '#3346b8', None, 6) + t(114, 111, 'N', 16, '#fff', 700, 'middle')
    s += t(142, 102, 'Hossam NotePDF', 14, '#fff', 700) + t(142, 120, 'leekh', 12, VS_DIM)
    s += t(272, 113, '⚙', 15, VS_TXT, 400, 'middle')
    return s + hl(86, 80, 208, 56) + badge(330, 108, 1) + t(350, 113, '설치됨 목록에 보이면 성공', 13, '#cfd3dc')


@fig('vsc-ext-cmd', 280)
def _():
    s = vscode(40, 20, 640, 240, side_title=None, menubar=False)
    s += t(150, 50, 'Ctrl+P (맥: ⌘+P)', 12, '#9aa1b1')
    s += palette(140, 60, 480, 'ext install leekh.ipynb-pdf-converter', [], mono_q=True)
    return s + mark(1, 148, 68, 464, 28) + t(380, 140, 'Enter', 14, RED, 700, 'middle')


@fig('vsc-vsix', 340)
def _():
    s = vscode(40, 20, 640, 300, act=3, side_title='확장')
    s += t(276, 52, '…', 16, VS_TXT, 700, 'middle')
    s += mark(1, 266, 38, 20, 20, 'right')
    m, pos, _ = menu(268, 70, 240, ['최신 버전으로 업데이트 확인', '-', 'VSIX에서 설치...'], True)
    return s + m + mark(2, 272, pos[2] + 2, 232, 26)


@fig('vsc-open-folder', 320)
def _():
    s = vscode(40, 20, 640, 280, side_title='탐색기')
    s += hl(54, 25, 28, 22) + badge(100, 36, 1)
    m, pos, _ = menu(52, 50, 240, ['새 텍스트 파일', '새 창', '-', '파일 열기...', '폴더 열기...', '최근 항목 열기 ›'], True)
    return s + m + mark(2, 56, pos[4] + 2, 232, 26, 'right')


@fig('vsc-convert-menu', 380)
def _():
    s = vscode(40, 20, 640, 340, files=('data.csv', 'lecture01.ipynb', 'notes.md'), sel='lecture01.ipynb')
    s += mark(1, 86, 114, 168, 22)
    m, pos, _ = menu(200, 112, 200, ['열기', '측면에서 열기', '-', '필기 영역 추가 ›', 'PDF로 변환 ›', '-', '이름 바꾸기', '삭제'], True)
    s += m + mark(2, 204, pos[4] + 2, 192, 26)
    m2, pos2, _ = menu(404, pos[4] - 4, 270, ['노트북/마크다운/HTML을 PDF로 변환', '… (비밀번호)'], True)
    return s + m2 + mark(3, 408, pos2[0] + 2, 262, 26)


@fig('vsc-convert-done', 320)
def _():
    s = vscode(40, 20, 640, 280, files=('data.csv', 'lecture01.ipynb', 'lecture01.pdf', 'notes.md'),
               sel='lecture01.pdf')
    s += notify(370, 210, 300, ['lecture01.pdf 저장 완료'])
    return s + mark(1, 86, 138, 168, 22) + badge(355, 236, 2)


@fig('gh-vsix', 300)
def _():
    s = chrome(40, 20, 640, 260, 'Releases · hossam-notepdf', 'github.com/leekh4232/hossam-notepdf/releases/latest')
    s += t(70, 116, 'v0.25.0', 22, INK, 700) + rect(160, 98, 54, 22, '#1a7f37', None, 11) + t(187, 114, 'Latest', 12, '#fff', 600, 'middle')
    s += t(70, 156, 'Assets', 15, INK, 700)
    s += rect(70, 168, 580, 34, '#fff', '#d0d7de', 6) + t(86, 190, 'ipynb-pdf-converter-0.25.0.vsix', 13, BLUE, 600)
    s += rect(70, 206, 580, 30, '#fff', '#d0d7de', 6) + t(86, 226, 'Source code (zip)', 13, INK2)
    return s + mark(1, 70, 168, 580, 34)


# 출력 -------------------------------------------------------------------
def render(name):
    h, fn = FIGS[name]
    body = fn()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{h}" viewBox="0 0 {W} {h}">\n'
            f'<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" '
            f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{RED}"/></marker></defs>\n'
            f'<rect width="{W}" height="{h}" rx="6" fill="#e9ecf2"/>\n{body}\n</svg>\n')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('사용법: python3 scripts/site_figures.py <그림을 쓸 폴더>')
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for n in FIGS:
        with open(os.path.join(out, n + '.svg'), 'w') as f:
            f.write(render(n))
    print(len(FIGS))

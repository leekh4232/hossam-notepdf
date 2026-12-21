"""안내 사이트(docs/) 단계 그림 SVG 생성기. 설치 · 기본 프로그램 · 마크다운 뷰어 페이지의 화면을 단순화해 그린다.

실행: python3 scripts/site_figures.py  (docs/assets/img/*.svg를 다시 씀. 다른 폴더에 쓰려면 경로를 인자로 줌)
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
    s += field(96, 82, 196, 'NotePDF', True)
    s += rect(86, 122, 208, 70, '#37373d', None, 2)
    s += rect(96, 132, 36, 36, '#3346b8', None, 6) + t(114, 155, 'N', 16, '#fff', 700, 'middle')
    s += t(142, 144, 'NotePDF', 14, '#fff', 700) + t(142, 162, 'leekh', 12, VS_DIM)
    b, _ = button(240, 156, '설치', True, 48)
    s += b + mark(1, 96, 82, 196, 30) + mark(2, 240, 156, 48, 30, 'right')
    s += t(330, 176, '게시자가 leekh인지 확인', 13, '#cfd3dc')
    return s


@fig('vsc-ext-installed', 320)
def _():
    s = vscode(40, 20, 640, 280, act=3, side_title='설치됨')
    s += rect(86, 80, 208, 56, '#37373d', None, 2)
    s += rect(96, 88, 36, 36, '#3346b8', None, 6) + t(114, 111, 'N', 16, '#fff', 700, 'middle')
    s += t(142, 102, 'NotePDF', 14, '#fff', 700) + t(142, 120, 'leekh', 12, VS_DIM)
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


# 윈도우 기본 프로그램 ----------------------------------------------------
EXPLORER_TOOLS = ('새로 만들기', '잘라내기', '정렬', '보기', '…')


def explorer(x, y, w, h, files, sel=None, title='파일 탐색기', toolbar=True):
    s = win11(x, y, w, h, title)
    if toolbar:
        s += rect(x + 1, y + 32, w - 2, 36, '#fafafa')
        bx = x + 14
        for b in EXPLORER_TOOLS:
            s += t(bx, y + 55, b, 12)
            bx += tw(b, 12) + 40
        s += f'<path d="M{x+1} {y+68}h{w-2}" stroke="#e2e4e9"/>'
    for i, f in enumerate(files):
        fy = y + (82 if toolbar else 46) + i * 30
        if f == sel:
            s += rect(x + 10, fy - 4, w - 20, 28, '#cce4f7', None, 4)
        s += rect(x + 22, fy, 16, 20, '#fff', '#5c637d', 2) + t(x + 48, fy + 15, f, 13)
    return s


def toolbar_x(label):
    x = 40 + 14
    for b in EXPLORER_TOOLS:
        if b == label:
            return x
        x += tw(b, 12) + 40


@fig('win-ext-show', 360)
def _():
    s = explorer(40, 20, 640, 320, ['lecture01', 'notes'])
    vx = toolbar_x('보기')
    s += mark(1, vx - 4, 60, 36, 22)
    m, pos, _ = menu(vx - 6, 92, 180, ['큰 아이콘', '자세히', '-', '표시 ›'])
    s += m + mark(2, vx - 2, pos[3] + 2, 172, 26)
    m2, pos2, _ = menu(vx + 178, pos[3] - 4, 180, ['탐색 창', '파일 확장명', '숨긴 항목'])
    s += m2 + check(vx + 328, pos2[1] + 7, '', True)
    return s + mark(3, vx + 182, pos2[1] + 2, 172, 26, 'right')


@fig('win-openwith-menu', 380)
def _():
    s = explorer(40, 20, 640, 340, ['data.csv', 'lecture01.ipynb', 'notes.md'], sel='lecture01.ipynb')
    s += mark(1, 52, 128, 240, 26)
    m, pos, _ = menu(220, 138, 210, ['열기', '연결 프로그램 ›', '-', '압축 파일로 보내기', '경로로 복사', '속성', '-', '추가 옵션 표시'])
    s += m + mark(2, 224, pos[1] + 2, 202, 26)
    m2, pos2, _ = menu(434, pos[1] - 4, 200, ['메모장', '-', '다른 앱 선택'])
    return s + m2 + mark(3, 438, pos2[2] + 2, 192, 26, 'right')


@fig('win-openwith-pick', 420)
def _():
    s = rect(150, 20, 420, 380, '#f3f3f3', '#9aa1b1', 6)
    s += t(172, 56, '.ipynb 파일을 열 때 사용할 앱 선택', 15, INK, 700)
    for i, a in enumerate(('메모장', 'Visual Studio Code', 'Microsoft Store에서 앱 찾기')):
        yy = 86 + i * 44
        if i == 1:
            s += rect(166, yy, 388, 38, '#cce4f7', None, 4)
        s += rect(180, yy + 9, 20, 20, '#c9ced8', None, 4) + t(212, yy + 24, a, 13)
    s += mark(1, 166, 130, 388, 38)
    s += t(172, 250, 'PC에서 앱 선택 ›', 13, BLUE)
    b1, _ = button(356, 344, '항상', True, 92)
    b2, _ = button(458, 344, '한 번만', False, 92)
    return s + b1 + b2 + mark(2, 356, 344, 92, 30)


@fig('win-openwith-result', 300)
def _():
    s = explorer(40, 20, 640, 260, ['lecture01.ipynb', 'lecture02.ipynb', 'notes.md'], toolbar=True)
    for i in range(2):
        s += rect(62, 102 + i * 30, 16, 20, '#2f6fd6', None, 2)
    return s + hl(56, 98, 260, 58) + badge(340, 127, 1) + t(360, 132, '아이콘이 VS Code 모양으로 바뀜', 13, RED, 700)


def settings_win(h, crumbs):
    s = win11(40, 20, 640, h, '설정')
    s += rect(41, 52, 170, h - 33, '#eef0f4')
    for i, n in enumerate(('시스템', '블루투스 및 장치', '네트워크 및 인터넷', '개인 설정', '앱', '계정')):
        yy = 66 + i * 32
        if n == '앱':
            s += rect(48, yy, 156, 28, '#dfe3ea', None, 4) + f'<path d="M49 {yy+7}v14" stroke="{BLUE}" stroke-width="3"/>'
        s += t(60, yy + 19, n, 13)
    s += t(230, 86, crumbs, 20, INK, 700)
    return s


@fig('win-settings-apps', 360)
def _():
    s = settings_win(320, '앱')
    s += mark(1, 48, 194, 156, 28)
    for i, n in enumerate(('설치된 앱', '고급 앱 설정', '기본 앱', '시작 프로그램')):
        yy = 108 + i * 46
        s += rect(230, yy, 430, 40, '#fff', '#e2e4e9', 4) + t(246, yy + 25, n, 13)
    return s + mark(2, 230, 200, 430, 40, 'right')


@fig('win-settings-search', 330)
def _():
    s = settings_win(290, '앱 › 기본 앱')
    s += t(230, 124, '파일 형식 또는 링크 형식에 대한 기본값 설정', 13)
    s += field(230, 136, 430, '.ipynb')
    s += mark(1, 230, 136, 430, 30, 'right')
    s += rect(230, 186, 430, 48, '#fff', '#e2e4e9', 4) + t(246, 207, '.ipynb', 13, INK, 700) + t(246, 225, '기본값 선택', 12, INK2)
    return s + mark(2, 230, 186, 430, 48, 'right')


@fig('win-settings-pick', 420)
def _():
    s = rect(150, 20, 420, 380, '#f3f3f3', '#9aa1b1', 6)
    s += t(172, 56, '.ipynb 파일의 기본 앱 선택', 15, INK, 700)
    for i, a in enumerate(('메모장', 'Visual Studio Code')):
        yy = 86 + i * 44
        if i == 1:
            s += rect(166, yy, 388, 38, '#cce4f7', None, 4)
        s += rect(180, yy + 9, 20, 20, '#c9ced8', None, 4) + t(212, yy + 24, a, 13)
    s += mark(1, 166, 130, 388, 38)
    b1, _ = button(440, 344, '기본값 설정', True, 110)
    return s + b1 + mark(2, 440, 344, 110, 30)


@fig('win-props', 380)
def _():
    s = win11(160, 20, 400, 340, 'lecture01.ipynb 속성')
    for i, n in enumerate(('일반', '보안', '자세히')):
        s += t(180 + i * 60, 74, n, 13, INK, 700 if i == 0 else 400)
    s += f'<path d="M176 82h32" stroke="{BLUE}" stroke-width="2"/>'
    rows = [('파일 형식:', 'IPYNB 파일 (.ipynb)'), ('연결 프로그램:', 'Visual Studio Code'), ('위치:', 'C:\\Users\\사용자\\수업')]
    for i, (k, v) in enumerate(rows):
        s += t(180, 120 + i * 34, k, 13, INK2) + t(290, 120 + i * 34, v, 13)
    return s + mark(1, 286, 138, 160, 24, 'right')


@fig('win-pc-app', 360)
def _():
    s = win11(40, 20, 640, 320, '열기')
    s += field(60, 64, 600, '%LOCALAPPDATA%\\Programs\\Microsoft VS Code')
    s += mark(1, 60, 64, 600, 30)
    s += rect(60, 112, 600, 120, '#fff', '#e2e4e9', 4)
    for i, f in enumerate(('bin', 'Code.exe', 'resources')):
        yy = 124 + i * 32
        if f == 'Code.exe':
            s += rect(66, yy - 4, 588, 28, '#cce4f7', None, 4)
        s += t(84, yy + 15, f, 13)
    s += mark(2, 66, 152, 588, 28, 'right')
    b1, _ = button(470, 290, '열기', True, 90)
    b2, _ = button(570, 290, '취소', False, 90)
    return s + b1 + b2 + mark(3, 470, 290, 90, 30)


# 맥 기본 프로그램 --------------------------------------------------------
MAC_MENUS = ('Finder', '파일', '편집', '보기', '이동', '윈도우', '도움말')


def mac_menubar(active=None):
    s = rect(0, 0, W, 26, '#e9eaee')
    x = 40
    for n in MAC_MENUS:
        w = tw(n, 13) + 18
        if n == active:
            s += rect(x - 6, 3, w, 20, '#c9d3ea', None, 4)
        s += t(x + 3, 18, n, 13, INK, 700 if n == 'Finder' else 400)
        x += w
    return s


def menubar_x(name):
    x = 40
    for n in MAC_MENUS:
        if n == name:
            return x
        x += tw(n, 13) + 18


@fig('mac-ext-show', 340)
def _():
    s = mac(140, 30, 440, 290, '설정')
    for i, n in enumerate(('일반', '태그', '사이드바', '고급')):
        s += t(210 + i * 90, 88, n, 13, INK, 700 if n == '고급' else 400, 'middle')
    s += f'<path d="M141 100h438" stroke="#d5d8df"/>'
    s += mark(1, 462, 72, 36, 22, 'right')
    s += check(180, 124, '모든 파일 확장자 보기', True)
    s += check(180, 156, '확장자를 변경하기 전에 경고 보기', True)
    s += mark(2, 180, 122, 180, 20)
    return mac_menubar('Finder') + s


@fig('mac-getinfo-menu', 340)
def _():
    s = mac_menubar('파일')
    s += finder(260, 34, 420, 286, '수업', '문서', [('lecture01.ipynb', 'IPYNB'), ('notes.md', 'MD')])
    s += hl(442, 92, 64, 100) + badge(474, 206, 1)
    x = menubar_x('파일')
    m, pos, _ = menu(x - 6, 26, 220, ['새로운 Finder 윈도우', '열기', '다음으로 열기 ›', '-', '정보 가져오기   ⌘I', '이름 변경'])
    return s + m + mark(2, x - 2, pos[4] + 2, 212, 26, 'right')


def info_window(extra=''):
    s = mac(180, 16, 360, 384, 'lecture01.ipynb 정보')
    s += file_icon(204, 44, '#3346b8', 'IPYNB') + t(252, 62, 'lecture01.ipynb', 14, INK, 700) + t(252, 82, '12 KB', 12, INK2)
    for i, n in enumerate(('▸ 일반:', '▸ 추가 정보:', '▸ 이름 및 확장자:')):
        s += t(200, 122 + i * 24, n, 13, INK2)
    s += t(200, 202, '▾ 다음으로 열기:', 13, INK, 700)
    return s


@fig('mac-info-openwith', 420)
def _():
    s = info_window()
    s += mark(1, 200, 188, 120, 20)
    s += rect(214, 216, 300, 28, '#fff', '#9aa1b1', 6) + t(226, 235, 'TextEdit', 13) + t(500, 235, '⌃', 12, INK2, 400, 'end')
    s += mark(2, 214, 216, 300, 28, 'right')
    m, pos, _ = menu(214, 248, 300, ['Visual Studio Code', 'TextEdit', '-', '기타...'], row=28)
    return s + m + mark(3, 218, pos[0] + 2, 292, 24, 'right')


@fig('mac-info-changeall', 420)
def _():
    s = info_window()
    s += rect(214, 216, 300, 28, '#fff', '#9aa1b1', 6) + t(226, 235, 'Visual Studio Code', 13) + t(500, 235, '⌃', 12, INK2, 400, 'end')
    s += t(214, 272, '이 응용 프로그램을 사용하여 이와 같은 모든', 12, INK2)
    s += t(214, 290, '문서를 엽니다.', 12, INK2)
    b, _ = button(214, 304, '모두 변경...', False, 110)
    return s + b + mark(1, 214, 304, 110, 30, 'right')


@fig('mac-confirm', 280)
def _():
    s = rect(150, 20, 420, 240, '#ececec', '#9aa1b1', 10)
    s += t(360, 70, '확장자가 ".ipynb"인 모든 문서를', 14, INK, 700, 'middle')
    s += t(360, 92, '"Visual Studio Code"로 여시겠습니까?', 14, INK, 700, 'middle')
    s += t(360, 126, '이 변경 사항은 이 확장자를 가진 모든 문서에 적용됩니다.', 11, INK2, 400, 'middle')
    b1, _ = button(180, 200, '취소', False, 170)
    b2, _ = button(370, 200, '계속', True, 170)
    return s + b1 + b2 + mark(1, 370, 200, 170, 30, 'right')


@fig('mac-ctx-openwith', 360)
def _():
    s = finder(40, 20, 640, 320, '수업', '문서', [('lecture01.ipynb', 'IPYNB'), ('notes.md', 'MD')])
    s += mark(1, 222, 78, 64, 100)
    m, pos, _ = menu(270, 120, 190, ['열기', '다음으로 열기 ›', '-', '휴지통으로 이동', '정보 가져오기'])
    s += m + mark(2, 274, pos[1] + 2, 182, 26)
    m2, pos2, _ = menu(464, pos[1] - 4, 200, ['Jupyter Notebook', 'Visual Studio Code', '-', '기타...'])
    return s + m2 + mark(3, 468, pos2[1] + 2, 192, 26, 'right')


# 마크다운 기본 뷰어 ------------------------------------------------------
def md_editor(h, files=('notes.md', 'readme.md'), sel='notes.md'):
    s = vscode(40, 20, 640, h, files=files, sel=sel)
    s += rect(296, 31, 110, 26, VS_BG) + t(310, 49, 'notes.md', 12, '#fff')
    for i in range(5):
        s += rect(312, 80 + i * 22, 260 - i * 30, 6, '#3a3a3a', None, 2)
    return s


@fig('md-reopen', 320)
def _():
    s = md_editor(280)
    s += palette(220, 60, 440, '다른 편집기로 열기', ['보기: 다른 편집기로 열기... (Reopen Editor With...)', '보기: 편집기 다시 열기'])
    return s + mark(1, 224, 102, 432, 24)


@fig('md-pick-viewer', 320)
def _():
    s = md_editor(280)
    s += palette(220, 60, 440, "'notes.md'에 대한 편집기 선택",
                 ['텍스트 편집기    기본값', 'NotePDF 마크다운 뷰어', "'*.md'에 대한 기본 편집기 구성…"], sel=1)
    return s + mark(1, 224, 128, 432, 24)


@fig('md-viewer-open', 320)
def _():
    s = vscode(40, 20, 640, 280, files=('notes.md', 'readme.md'), sel='notes.md')
    s += rect(296, 31, 150, 26, VS_BG) + t(310, 49, 'notes.md (NotePDF)', 12, '#fff')
    s += rect(256, 58, 423, 30, '#2b2b2b')
    for i, b in enumerate(('− 100% +', 'PDF 변환', '필기 영역', '개요')):
        s += t(274 + i * 96, 78, b, 12, VS_TXT)
    s += rect(300, 100, 330, 180, '#fff', None, 2)
    s += rect(320, 118, 140, 10, '#3346b8', None, 2)
    for i in range(5):
        s += rect(320, 142 + i * 18, 280 - i * 30, 6, '#dfe2e8', None, 2)
    return s + hl(256, 58, 423, 30) + badge(240, 73, 1)


@fig('md-cmd-default', 300)
def _():
    s = md_editor(260)
    s += palette(220, 60, 440, 'NotePDF', ['NotePDF: NotePDF를 마크다운 기본 뷰어로 설정', 'NotePDF: PDF 테마로 마크다운 미리보기'])
    return s + mark(1, 224, 102, 432, 24)


@fig('md-cmd-done', 300)
def _():
    s = md_editor(260)
    s += notify(300, 190, 370, ['이제 .md 파일을 NotePDF로 엽니다. 되돌리려면', 'workbench.editorAssociations 설정에서', '"*.md" 항목을 지우세요.'])
    return s + badge(286, 220, 1)


@fig('md-configure-default', 320)
def _():
    s = md_editor(280)
    s += palette(220, 60, 440, "'notes.md'에 대한 편집기 선택",
                 ['텍스트 편집기    기본값', 'NotePDF 마크다운 뷰어', "'*.md'에 대한 기본 편집기 구성…"], sel=2)
    return s + mark(1, 224, 154, 432, 24)


@fig('md-configure-pick', 300)
def _():
    s = md_editor(260)
    s += palette(220, 60, 440, "'*.md'의 기본 편집기 선택", ['텍스트 편집기', 'NotePDF 마크다운 뷰어'], sel=1)
    return s + mark(1, 224, 128, 432, 24)


@fig('md-settings-json', 300)
def _():
    s = vscode(40, 20, 640, 260, side_title=None, menubar=False)
    s += rect(86, 31, 130, 26, VS_BG) + t(100, 49, 'settings.json', 12, '#fff')
    lines = ['{', '  "editor.fontSize": 14,', '  "workbench.editorAssociations": {', '    "*.md": "notepdf.markdownViewer"', '  }', '}']
    for i, ln in enumerate(lines):
        s += t(96, 90 + i * 24, ln, 13, '#9cdcfe' if '"' in ln else VS_TXT, 400, 'start', True)
    return s + mark(1, 92, 120, 340, 70, 'right')


@fig('gh-vsix', 300)
def _():
    s = chrome(40, 20, 640, 260, 'Releases · notepdf', 'github.com/leekh4232/notepdf/releases/latest')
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
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'docs', 'assets', 'img')
    os.makedirs(out, exist_ok=True)
    for n in FIGS:
        with open(os.path.join(out, n + '.svg'), 'w') as f:
            f.write(render(n))
    print(len(FIGS))

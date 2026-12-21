# 한눈에 — 중대 통합 관제

듀얼 모니터용 중대 관제 프로그램. 순수 HTML 파일 하나(`한눈에.html`)이며 서버 통신 없이 이 PC의 크롬 저장소(localStorage)만 사용한다.

| 화면 | 용도 |
|---|---|
| 관리 | 당직 PC 1번 모니터 — 인원, 일정, 근무, 인원 종합, 공지, REMARK, 인수인계서, 위치판 장소, 관제 화면 배치, 백업 |
| 관제 | 2번 모니터 — 달력, 금일 현황, 근무자, 생일자, 인원 종합 응답, 위치판, REMARK 작성 |
| 에디터 | UI 에디터 + 블록 코딩 + Luau 스크립트로 관제 화면 수정 · 기능 추가 |

## 사용법

1. 크롬으로 `한눈에.html` 을 열고 "관리"를 누른다.
2. 대시보드의 "관제 화면 열기"를 눌러 뜬 창을 2번 모니터로 옮기고 F11 (전체 화면).
3. 관리 화면에서 고친 내용은 1초 안에 관제 화면에 반영된다. 두 화면은 반드시 같은 크롬(같은 사용자 프로필)에서 열어야 한다.
4. 자료는 크롬 사이트 데이터를 지우면 사라진다. "설정 · 백업"에서 주기적으로 백업 파일을 받아 둘 것.

## 개발

`src/` 를 고친 뒤 `node build.js` 를 실행하면 세 화면과 공용 CSS · JS 가 모두 들어간 `한눈에.html` 하나가 만들어진다.

## 아이콘

`src/icons/` 의 SVG 는 [Lucide](https://lucide.dev) 아이콘(ISC 라이선스, `src/icons/LICENSE`)을 내려받아 둔 것입니다.
`node build.js` 가 HTML 안에 그대로 넣으므로 실행 중 외부 통신은 없습니다.

## 당직 메이커 (관리 화면)

편성 · 결과 · 기록/프리셋 3개 탭. 유형별 좋음 수치, 고정 날짜, 매주 불가 요일, 전입/전출일, 상위 3안 비교,
날짜를 눌러 대타 추천 · 맞교환 · 고정 · 비우기, 개인별 보기, 최종본 등록 · 누적 기록 기반 기여도, 프리셋,
엑셀(.xlsx) · 워드(.docx) · PNG · CSV 내보내기와 지난달 엑셀 가져오기. 파일은 전부 브라우저 안에서 만들며
(`src/maker.js`) 외부 라이브러리 · 통신을 쓰지 않는다. HTML 안의 `http://schemas.openxmlformats.org/...` 문자열은
엑셀 · 워드 파일 형식의 이름표(XML 네임스페이스)일 뿐 접속 주소가 아니다.

## 관제 편의 기능

전역일 계산기, 내 근무 조회, 내 일정 한눈에, 랜덤 뽑기(출타 · 근무자 자동 제외), 타이머 · 스톱워치, 메모장, 전역 D-day, 생일자, 일과 시간표.

## 연명부 (관리 화면)

금일 · 연등 · 저녁점호 · 아침점호 연명부를 날짜별로 작성하고 인쇄한다 (`src/roll.js`). 출타 일정은 자동으로 열외 처리된다.

## 통합 파일

`한눈에.html` 을 그냥 열면 선택 화면이 나오고, 관제 · 관리 · 에디터가 각각 새 창(`?control` · `?admin` · `?editor`)으로 열린다.

## UI 에디터 · Luau 스크립트 (에디터 화면)

rbxe 스튜디오와 같은 방식으로 관제 화면에 올릴 UI 를 직접 만든다. CSS 를 쓸 필요가 없다.

- **UI 화면**: 에디터 왼쪽 `+ UI` → 위쪽 버튼으로 상자(Frame) · 글자(TextLabel) · 버튼(TextButton) · 입력칸(TextBox) · 그림(ImageLabel) · 스크롤 상자(ScrollingFrame) 를 넣고,
  캔버스에서 끌어 옮기고 8방향 손잡이로 크기를 바꾼다. 맞춤선 스냅(Alt = 끔), 방향키 1px(Shift 10px), Ctrl+Z/Y, Ctrl+D, Ctrl+C/V, Delete.
- **꾸미기**: UICorner(둥근 모서리) · UIStroke(테두리) · UIPadding(안쪽 여백) · UIListLayout(줄 세우기) · UIGradient(그라데이션).
- **탐색기 · 속성 창**: 오른쪽. 탐색기에서 줄을 끌어 다른 개체 안으로 옮긴다. 위치 · 크기는 UDim2 (비율 Scale + 픽셀 Offset).
- **UI 도구**: 부모 가운데 · 꽉 채우기 · Offset↔Scale · 기준점 가운데 · 여러 개 맞춤 · 같은 크기.
- **글자에 자료 넣기**: Text 에 `{현재원}` `{휴가자수}` 처럼 쓰면 관제에서 실제 값으로 바뀐다.
- **표시 위치**: "위젯으로 표시"(관리 → 관제 화면 배치에서 자리 조정) 또는 "화면 전체 위에 표시".
- **스크립트**: 개체 안에 LocalScript 를 넣고 Luau 로 쓴다. `▶ 테스트` 로 에디터 안에서 바로 실행.
  - `script.Parent`, `Instance.new`, `UDim2` · `Color3` · `Vector2` · `Enum`, `:Connect`, `task.wait/spawn/delay`, `TweenService`, `RunService.Heartbeat`
  - 한눈에 자료: `Data:Get("현재원")`, `Data:GetPeople()`, `Data:GetAway("휴가")`, `Data:GetDuty(0)`, `Data:GetNotices()`, `Data:GetEvents(0)`, `Data.Changed:Connect(f)`,
    `Data:Banner(글, 색, 초)`, `Data:Toast(글)`, `Data:Beep()`, `Data:OpenTool("timer")`
- **UI 와 스크립트는 한 탐색기**: 스크립트 목록이 따로 없다. 왼쪽 탐색기의 UI 를 펼치면 개체 트리가 나오고, 스크립트(Luau) · 블록 스크립트도 개체 안에 들어간다. 스크립트의 `언제 실행`(열릴 때 · 매 분 · 정해진 시각 · 자료가 바뀔 때)은 속성에서 고른다. 화면에 보일 것이 없는 스크립트는 "화면 전체" UI 안에 두면 된다. 예전에 따로 만들어 둔 스크립트는 "스크립트" UI 안으로 자동으로 옮겨진다. 블록의 "Luau 스크립트로 변환"도 Luau 로 바꿔 준다 (`Data:Banner` · `Data:Card` · `Data:Css` · `Data:Hide` · `Data:SetText`).

- **자동완성** (rbxe 방식): 코드를 치면 커서 앞 식의 타입을 추론해 자식 이름 · 속성 · 이벤트 · 메서드를 보여 준다. `script.Parent.` `:` `Enum.` `Data:` `GetService("` `Instance.new("` 등. Enter/Tab 으로 고르고 Ctrl+Space 로 연다. Enter 는 들여쓰기를 맞추고 `end` 를 붙인다.

Luau 엔진은 rbxe 의 `luau.wasm` 과 `engine.ts` 를 묶어 HTML 안에 넣은 것이다 (`src/vendor/`, Luau 는 MIT 라이선스). 외부 통신은 없다.
기본 위젯 13개는 내부가 자바스크립트라 UI 에디터로는 열 수 없고, "기본 위젯 코드"에서 코드로만 고칠 수 있다.

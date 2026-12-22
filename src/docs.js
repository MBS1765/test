/* 한눈에 — 에디터 안 문서 (단독망에서도 볼 수 있게 파일 안에 넣어 둔다)
   DOCS.pages = [{ id, t: 제목, s: [{ t: 소제목, h: HTML }] }]
   개체 · 속성 표와 Luau 명령 표는 실제 코드(GUI.CLS, LC.LIBS)에서 만들어 내므로 기능이 늘면 문서도 같이 늘어난다. */
const DOCS = (() => {
  const esc = CC.esc;
  const code = s => '<pre class="doc-code" title="누르면 복사">' + esc(s.replace(/^\n/, '').replace(/\s+$/, '')) + '</pre>';
  const c = s => '<code>' + esc(s) + '</code>';
  const TYPE_KO = {
    str: '글',
    text: '글 (여러 줄)',
    num: '숫자',
    bool: '켜기/끄기',
    color: '색 (Color3)',
    udim2: 'UDim2 (비율, 픽셀, 비율, 픽셀)',
    udim: 'UDim (비율, 픽셀)',
    vec2: 'Vector2 (x, y)',
    image: '그림',
    code: '코드',
    blocks: '블록'
  };
  const PROP_KO = {
    Name: '이름. 스크립트에서 script.Parent.이름 으로 찾는다',
    Enabled: '끄면 화면 전체가 보이지 않는다',
    AutoDark: '어두운 화면에서 색을 자동으로 바꿔 준다 (기본 켜짐)',
    Visible: '보이기',
    BackgroundColor3: '바탕색',
    BackgroundTransparency: '바탕 투명도 (0 = 불투명, 1 = 투명)',
    BorderSizePixel: '테두리 두께(픽셀)',
    BorderColor3: '테두리 색',
    Rotation: '돌리기(도)',
    ZIndex: '겹치는 순서 (클수록 위)',
    ClipsDescendants: '안의 개체가 밖으로 삐져나오면 자른다',
    KeepColor: '어두운 화면에서도 이 개체의 색은 바꾸지 않는다 (로고 · 강조색)',
    Position: '위치. {비율, 픽셀}, {비율, 픽셀}',
    Size: '크기. {비율, 픽셀}, {비율, 픽셀}',
    AnchorPoint: '기준점. (0.5, 0.5) 면 가운데를 기준으로 놓인다',
    LayoutOrder: '줄 세우기 안에서의 순서',
    Text: '글. {현재원} 같은 자료 값을 넣을 수 있다',
    TextColor3: '글자색',
    TextSize: '글자 크기',
    TextTransparency: '글자 투명도',
    Font: '글꼴 굵기',
    FontFace: '글꼴 이름. PC 에 깔린 글꼴이나 "글꼴 파일 추가"로 넣은 글꼴의 이름. 비우면 기본 글꼴. 예: label.FontFace = "궁서"',
    TextXAlignment: '가로 맞춤',
    TextYAlignment: '세로 맞춤',
    TextWrapped: '길면 줄바꿈',
    TextScaled: '상자에 맞게 글자 크기 자동',
    RichText: '<b> · <font color> 같은 꾸밈 사용',
    AutoButtonColor: '마우스를 올리면 살짝 어두워진다',
    PlaceholderText: '비어 있을 때 보이는 안내 글',
    ClearTextOnFocus: '누르면 내용 지우기',
    Image: '그림 (파일을 넣거나 아이콘을 고른다)',
    ImageColor3: '그림에 입히는 색',
    ImageTransparency: '그림 투명도',
    ScaleType: '그림 맞춤 (늘이기 · 맞추기 · 자르기)',
    CornerRadius: '모서리 둥글기',
    Color: '색',
    Thickness: '두께',
    Transparency: '투명도',
    FillDirection: '세우는 방향 (세로 · 가로)',
    Padding: '사이 간격',
    HorizontalAlignment: '가로 맞춤',
    VerticalAlignment: '세로 맞춤',
    SortOrder: '순서 기준',
    Disabled: '켜면 실행하지 않는다',
    RunOn: '언제 실행할지 (열릴 때 · 매 분 · 정해진 시각 · 자료가 바뀔 때)',
    At: '실행 시각 (RunOn 이 Time 일 때)',
    Source: 'Luau 코드',
    CanvasSize: '스크롤되는 안쪽 크기',
    ScrollBarThickness: '스크롤 막대 두께'
  };
  const DATA_KO = {
    Get: '자료 값 하나. 예) Data:Get("현재원")',
    GetAll: '쓸 수 있는 자료 값 전체 (표)',
    Format: '글 안의 {값} 을 실제 값으로 바꾼다. 예) Data:Format("현재원 {현재원}명")',
    GetPeople: '등록된 인원 목록. 각 항목: name, rank, cat, squad, room …',
    GetAway: '출타 중인 사람 이름 목록. kind = "휴가" · "외출" · "외박" (비우면 전체)',
    GetDuty: '근무자 목록. dayOffset = 0 오늘, 1 내일',
    GetNotices: '지금 보여 줄 공지사항 목록',
    GetEvents: '그날의 일정 목록. dayOffset = 0 오늘',
    DaysUntil: '그 날짜까지 남은 일수. 예) Data:DaysUntil("2026-12-25")',
    Banner: '관제 화면 위에 알림 띠를 띄운다 (글, 색, 초)',
    Toast: '아래쪽에 잠깐 뜨는 알림',
    Beep: '알림음',
    OpenTool: '편의 기능 창 열기',
    Card: '사용자 위젯에 카드 추가',
    Css: '관제 화면 요소의 모양 바꾸기 (선택자, 속성, 값)',
    Hide: '관제 화면 요소 숨기기',
    SetText: '관제 화면 요소의 글 바꾸기',
    Compare: '비교. 예) Data:Compare("{휴가자수}", ">", 3)',
    SetVar: '이 화면 안에서 쓸 값을 저장 ({이름} 으로 글에 넣을 수 있다)',
    IsDark: '지금 어두운 화면이면 true',
    Theme: '"dark" 또는 "light"',
    Pick: '테마에 따라 값 고르기. Data:Pick(밝을 때 값, 어두울 때 값)'
  };
  const LIB_KO = {
    task: '기다리기 · 나중에 실행',
    UDim2: '위치 · 크기 값',
    UDim: '비율 + 픽셀 값',
    Color3: '색',
    Vector2: 'x, y 값',
    ColorSequence: '그라데이션 색',
    Instance: '개체를 코드로 만들기',
    TweenInfo: '움직임(트윈) 설정',
    math: '수학',
    string: '글 다루기',
    table: '표(배열) 다루기',
    os: '시간',
    game: '서비스 얻기',
    TweenService: '부드럽게 움직이기',
    RunService: '매 프레임 실행',
    HttpService: 'JSON 변환 (통신 기능은 없음)',
    Data: '한눈에 자료 읽기 · 관제 화면 조작'
  };
  /* 개체 · 속성 표 */
  const clsSections = () =>
    Object.keys(GUI.CLS).map(k => {
      const C = GUI.CLS[k];
      const ev = Object.keys(GUI.EVENTS || {}).filter(e => {
        const w = GUI.EVENTS[e];
        return w === '*' || w === k || (w === 'go' && C.go) || (w === 'button' && C.button);
      });
      return {
        t: C.ko + ' — ' + k,
        h:
          '<table class="doc-t"><tr><th>속성</th><th>종류</th><th>기본값</th><th class="l">설명</th></tr>' +
          C.props
            .map(
              p =>
                '<tr><td>' +
                c(p[0]) +
                '</td><td>' +
                esc(/^enum:/.test(p[1]) ? '고르기: ' + (GUI.ENUMS[p[1].slice(5)] || []).join(' · ') : TYPE_KO[p[1]] || p[1]) +
                '</td><td>' +
                esc(p[1] === 'code' || p[1] === 'blocks' ? '' : JSON.stringify(p[2])) +
                '</td><td class="l">' +
                esc(PROP_KO[p[0]] || '') +
                '</td></tr>'
            )
            .join('') +
          '</table>' +
          (ev.length && !C.mod ? '<p><b>이벤트</b> ' + ev.map(c).join(' ') + '</p>' : '')
      };
    });
  /* Luau 명령 표 (자동완성 목록에서 만든다) */
  const libSections = () => {
    const L = (typeof LC !== 'undefined' && LC.LIBS) || {};
    return Object.keys(L)
      .sort((a, b) => (b === 'Data') - (a === 'Data'))
      .map(n => {
        const o = L[n],
          rows = [];
        Object.keys(o.fns || {}).forEach(f => rows.push([n + '.' + f + '(' + o.fns[f].args + ')', '']));
        Object.keys(o.meths || {}).forEach(f =>
          rows.push([n + ':' + f + '(' + o.meths[f].args + ')', n === 'Data' ? DATA_KO[f] || '' : ''])
        );
        Object.keys(o.props || {}).forEach(f => rows.push([n + '.' + f, n === 'Data' && f === 'Changed' ? '자료가 바뀔 때마다 알려 주는 이벤트. Data.Changed:Connect(function() … end)' : '']));
        return {
          t: n + ' — ' + (LIB_KO[n] || ''),
          h:
            '<table class="doc-t">' +
            rows.map(r => '<tr><td class="l">' + c(r[0]) + '</td><td class="l">' + esc(r[1]) + '</td></tr>').join('') +
            '</table>'
        };
      });
  };
  const pages = () => [
    {
      id: 'start',
      t: '시작하기',
      s: [
        {
          t: '에디터 화면 구성',
          h:
            '<ul><li><b>왼쪽 — 탐색기</b>: 만든 화면(UI) 목록과, 고른 화면 안의 개체 나무. 오른쪽 누름 메뉴로 넣기 · 이름 바꾸기 · 복제 · 삭제를 할 수 있습니다.</li>' +
            '<li><b>가운데 — 캔버스 / 코드</b>: 개체를 끌어 옮기고 크기를 바꿉니다. 스크립트를 고르면 코드 칸이 됩니다.</li>' +
            '<li><b>오른쪽 — 속성</b>: 고른 개체의 색 · 글 · 크기 등을 바꿉니다.</li></ul>' +
            '<p>고친 내용은 바로 저장되고, 열려 있는 관제 화면에 1초 안에 반영됩니다.</p>'
        },
        {
          t: '처음 만들어 보기',
          h:
            '<ol><li>왼쪽 위 <b>+ UI</b> 를 누릅니다. (또는 "UI 예제" 에서 하나를 고릅니다)</li>' +
            '<li>위쪽 막대에서 <b>상자 · 글자 · 버튼</b>을 눌러 넣고, 끌어서 자리를 잡습니다.</li>' +
            '<li>글자의 <b>Text</b> 속성에 ' + c('현재원 {현재원}명') + ' 처럼 적으면 자료 값이 들어갑니다.</li>' +
            '<li>위쪽 <b>관제에 표시</b>를 켜고, "위젯으로 표시"(다른 패널처럼 배치) 또는 "화면 위에 표시"를 고릅니다.</li>' +
            '<li>동작이 필요하면 개체를 오른쪽 누르고 <b>스크립트 넣기</b>.</li></ol>'
        },
        {
          t: '단축키',
          h:
            '<table class="doc-t"><tr><td>Ctrl+Z / Ctrl+Y</td><td class="l">되돌리기 / 다시</td></tr><tr><td>Ctrl+C / Ctrl+V / Ctrl+D</td><td class="l">복사 / 붙여넣기 / 복제</td></tr><tr><td>Delete</td><td class="l">삭제</td></tr><tr><td>화살표 (Shift)</td><td class="l">1픽셀(10픽셀)씩 옮기기</td></tr><tr><td>Ctrl+Enter</td><td class="l">코드 칸에서: 테스트 / 문법 검사</td></tr><tr><td>Ctrl+S</td><td class="l">프로그램 코드: 저장 · 적용</td></tr></table>'
        }
      ]
    },
    {
      id: 'ui',
      t: 'UI 만들기',
      s: [
        {
          t: '위치와 크기 (UDim2)',
          h:
            '<p>위치(Position)와 크기(Size)는 <b>{비율, 픽셀}</b> 두 쌍입니다. 비율은 부모 크기에 대한 값(0~1), 픽셀은 거기에 더하는 값입니다.</p>' +
            code('-- 부모 너비의 절반 - 10픽셀, 높이 40픽셀\nframe.Size = UDim2.new(0.5, -10, 0, 40)\n-- 가운데에 놓기\nframe.AnchorPoint = Vector2.new(0.5, 0.5)\nframe.Position = UDim2.fromScale(0.5, 0.5)') +
            '<p>패널 크기가 바뀌어도 모양이 유지되게 하려면 픽셀보다 <b>비율</b>을 쓰세요.</p>'
        },
        {
          t: '꾸미기 개체',
          h:
            '<p>상자 · 글자 · 버튼 <b>안에 넣어서</b> 씁니다.</p><ul><li><b>둥근 모서리</b>(UICorner) · <b>테두리</b>(UIStroke) · <b>안쪽 여백</b>(UIPadding) · <b>그라데이션</b>(UIGradient)</li><li><b>줄 세우기</b>(UIListLayout): 안의 개체를 세로/가로로 차례대로 놓습니다. 목록을 만들 때 씁니다. "넘치면 다음 줄로", "채우기"를 켤 수 있습니다.</li><li><b>바둑판 배치</b>(UIGridLayout): 같은 크기의 칸으로 줄을 바꿔 가며 채웁니다.</li><li><b>쪽 넘기기</b>(UIPageLayout): 안의 개체를 한 번에 하나만 보여 줍니다. 스크립트에서 <code>layout:Next()</code> · <code>layout:Previous()</code> · <code>layout:JumpToIndex(0)</code>.</li><li><b>늘어남 설정</b>(UIFlexItem): 줄 세우기 안에서 남는 자리를 차지하게 합니다.</li><li><b>비율 고정</b>(UIAspectRatioConstraint) · <b>크기 제한</b>(UISizeConstraint) · <b>글자 크기 제한</b>(UITextSizeConstraint) · <b>확대 · 축소</b>(UIScale)</li><li><b>끌어 옮기기</b>(UIDragDetector): 넣어 두면 관제 화면에서 그 개체를 잡고 끌어 옮길 수 있습니다.</li><li><b>묶음 상자</b>(CanvasGroup): 안에 든 것까지 통째로 투명도를 줍니다.</li></ul><p>글자에는 <b>글꼴</b>(FontFace), 줄 간격, 외곽선, 넘치면 … 표시, 서식 글자(RichText: <code>&lt;b&gt;</code> <code>&lt;i&gt;</code> <code>&lt;u&gt;</code> <code>&lt;font color="#c00" size="20"&gt;</code>)를 줄 수 있습니다.</p>'
        },
        {
          t: '자료 값 넣기',
          h:
            '<p>글(Text)에 ' + c('{이름}') + ' 을 적으면 그 자리에 값이 들어가고, 자료가 바뀌면 같이 바뀝니다. 쓸 수 있는 값:</p><p>' +
            Object.keys(CC.vars(CC.load()))
              .map(k => c('{' + k + '}'))
              .join(' ') +
            '</p>'
        },
        {
          t: '오른쪽 누름 메뉴',
          h: '<p>탐색기의 개체를 오른쪽 누르면: 안에 넣기 · 스크립트 넣기 · 이름 바꾸기 · 복제 · 복사/붙여넣기 · 위로/아래로 · 삭제. 화면(UI) 목록에서는 이름 바꾸기 · 복제 · 관제에 표시 · 삭제.</p>'
        }
      ]
    },
    {
      id: 'dark',
      t: '다크 모드 대응',
      s: [
        {
          t: '자동 대응 (기본)',
          h:
            '<p>화면(ScreenGui)의 <b>AutoDark</b> 가 켜져 있으면, 관제 화면이 어두운 테마일 때 바탕색 · 글자색 · 테두리색의 <b>밝기를 뒤집어</b> 그립니다. 흰 바탕은 어두운 바탕으로, 검은 글자는 밝은 글자로 바뀌고 색상(빨강 · 초록 …)은 그대로입니다. 그림 색은 바꾸지 않습니다.</p>' +
            '<p>위쪽 막대의 <b>다크 미리보기</b>를 누르면 에디터에서 바로 확인할 수 있습니다.</p>'
        },
        {
          t: '색을 그대로 두고 싶을 때',
          h: '<p>개체의 <b>KeepColor</b> 를 켜면 그 개체(와 그 안의 꾸미기 개체)는 어두운 화면에서도 원래 색입니다. 로고나 강조색에 씁니다. 화면 전체를 직접 맞추고 싶으면 ScreenGui 의 AutoDark 를 끄세요.</p>'
        },
        {
          t: '스크립트로 직접 맞추기',
          h:
            code('local box = script.Parent\n\nlocal function paint()\n\t-- Data:Pick(밝을 때, 어두울 때)\n\tbox.BackgroundColor3 = Data:Pick(Color3.fromRGB(255, 255, 255), Color3.fromRGB(23, 31, 37))\n\tif Data:IsDark() then\n\t\tbox.Title.Text = "야간"\n\tend\nend\n\npaint()\nData.Changed:Connect(paint) -- 테마를 바꾸면 다시 칠한다') +
            '<p>직접 색을 정하는 개체는 KeepColor 를 켜 두어야 자동 변환과 겹치지 않습니다.</p>'
        }
      ]
    },
    {
      id: 'script',
      t: '스크립트 (Luau)',
      s: [
        {
          t: '기본',
          h:
            '<p>스크립트는 개체 <b>안에</b> 넣습니다. ' + c('script.Parent') + ' 가 그 개체입니다. 이름으로 자식을 찾습니다.</p>' +
            code('local button = script.Parent\nlocal label = button.Parent.Label\n\nlocal n = 0\nbutton.MouseButton1Click:Connect(function()\n\tn += 1\n\tlabel.Text = n .. "번 눌렀습니다"\nend)')
        },
        {
          t: '언제 실행되나 (RunOn)',
          h:
            '<table class="doc-t"><tr><td>Load</td><td class="l">관제 화면이 열릴 때 한 번 (기본). 이벤트 연결 · 반복은 여기서</td></tr><tr><td>Minute</td><td class="l">매 분마다</td></tr><tr><td>Time</td><td class="l">At 에 적은 시각에 (예: 21:20)</td></tr><tr><td>Data</td><td class="l">자료가 바뀔 때마다</td></tr></table>' +
            '<p>코드 칸 위의 <b>테스트</b>로 에디터 안에서 돌려 보고, <b>관제에서 지금 실행</b>으로 열려 있는 관제 화면에서 바로 돌릴 수 있습니다. print 와 오류는 아래 출력 칸에 나옵니다.</p>'
        },
        {
          t: '자주 쓰는 예',
          h:
            '<p><b>목록 만들기</b></p>' +
            code('local list = script.Parent -- 줄 세우기(UIListLayout)가 들어 있는 상자\n\nlocal function draw()\n\tfor _, c in list:GetChildren() do\n\t\tif c:IsA("TextLabel") then c:Destroy() end\n\tend\n\tfor _, name in Data:GetAway("휴가") do\n\t\tlocal t = Instance.new("TextLabel", list)\n\t\tt.Size = UDim2.new(1, 0, 0, 24)\n\t\tt.BackgroundTransparency = 1\n\t\tt.Text = name\n\tend\nend\n\ndraw()\nData.Changed:Connect(draw)') +
            '<p><b>부드럽게 움직이기</b></p>' +
            code('local TweenService = game:GetService("TweenService")\nlocal box = script.Parent\nTweenService:Create(box, TweenInfo.new(0.4), { BackgroundTransparency = 0.5 }):Play()') +
            '<p><b>기다리기 · 반복</b></p>' +
            code('while true do\n\tscript.Parent.Text = os.date("%H:%M:%S")\n\ttask.wait(1)\nend')
        },
        {
          t: '자동완성',
          h: '<p>코드를 치면 목록이 뜹니다. Tab · Enter 로 넣고, Esc 로 닫습니다. ' + c('script.Parent.') + ' 뒤에는 실제 개체 이름이, ' + c('Data:') + ' 뒤에는 한눈에 명령이 나옵니다.</p>'
        }
      ]
    },
    { id: 'api', t: 'Luau 명령 목록', s: libSections() },
    { id: 'cls', t: '개체 · 속성 목록', s: clsSections() },
    {
      id: 'block',
      t: '블록 스크립트',
      s: [
        {
          t: '코드 없이 동작 만들기',
          h:
            '<p>개체를 오른쪽 누르고 "안에 넣기 → 블록 스크립트". <b>언제</b>(열릴 때 · 매 분 · 정해진 시각 · 자료가 바뀔 때)를 고르고, 오른쪽의 블록을 끌어다 놓습니다.</p>' +
            '<ul><li><b>만약</b> 블록 안에 다른 블록을 넣어 조건을 답니다. 예) 만약 {미응답수} &gt; 0 이면 → 배너 띄우기</li><li><b>코드 보기</b>로 블록이 어떤 Luau 코드가 되는지 볼 수 있고, <b>Luau 로 바꾸기</b>로 스크립트로 옮겨 더 고칠 수 있습니다.</li></ul>'
        }
      ]
    },
    {
      id: 'widget',
      t: '기본 위젯 코드',
      s: [
        {
          t: '기본 패널 고치기',
          h:
            '<p>왼쪽 "기본 위젯 코드"에서 달력 · 금일 근무자 같은 기본 패널의 코드를 고칩니다. 코드는 ' + c('head()') + '(제목 줄 오른쪽) 와 ' + c('body()') + '(내용 HTML) 로 되어 있습니다.</p>' +
            '<p>고치면 바로 관제에 반영되고, 오류가 나면 관제는 기본 코드로 계속 동작합니다. "기본 코드로 되돌리기"로 언제든 되돌립니다.</p>' +
            code("{\n  body() {\n    const away = CC.awayOn(db, today(), '휴가');\n    return away.length\n      ? away.map(p => '<div>' + esc(pl(p)) + '</div>').join('')\n      : '<p class=\"dim\">휴가자가 없습니다</p>';\n  }\n}")
        }
      ]
    },
    {
      id: 'prog',
      t: '프로그램 코드 · 안전 모드',
      s: [
        {
          t: '현장에서 프로그램 자체를 고치기',
          h:
            '<p>왼쪽 "프로그램 코드"에는 한눈에가 돌아가는 원본 코드가 모두 들어 있습니다. 문구 · 계산 기준 · 화면 구성 무엇이든 고칠 수 있습니다.</p>' +
            '<ol><li>"찾기" 칸에 화면에 보이는 글자를 넣고 Enter → 그 코드로 이동 (다른 파일에 있으면 어디인지 알려 줍니다).</li><li>고친 뒤 <b>저장 · 적용</b> (Ctrl+S). 문법 검사를 통과해야 저장됩니다.</li><li>관제 화면은 바로 다시 열리고, 관리 · 에디터는 새로고침(F5) 후 적용됩니다.</li></ol>' +
            '<p>고친 내용은 <b>이 PC 브라우저</b>에만 저장됩니다. 다른 PC 로 옮기려면 <b>수정본 HTML 내려받기</b>로 새 한눈에.html 을 만들어 바꿔 쓰세요.</p>'
        },
        {
          t: '화면이 안 열릴 때 (안전 모드)',
          h: '<p>주소 끝에 ' + c('&safe') + ' 를 붙여 엽니다. 예) ' + c('한눈에.html?editor&safe') + '<br>고친 코드를 무시하고 원본으로 열리므로, 여기서 고치거나 "원본으로 되돌리기"를 누르면 됩니다. 시작 화면에도 같은 링크가 나옵니다.</p>'
        },
        {
          t: '파일 구성',
          h:
            '<table class="doc-t"><tr><td>공통 기능</td><td class="l">자료 저장 · 계산기 · 잠금 · 알림창 · 달력 그리기 (모든 화면이 같이 씀)</td></tr><tr><td>공통 모양</td><td class="l">색 · 글자 · 버튼 · 표 (테마 색은 맨 위 body.dark / body.light)</td></tr><tr><td>관제 화면</td><td class="l">패널(W.이름) · 편의 기능 · 자동 슬라이드</td></tr><tr><td>관리 화면</td><td class="l">각 탭(T.이름) · 입력 폼(F.이름) · 동작(A.이름)</td></tr><tr><td>연명부 / 당직 메이커</td><td class="l">관리 화면의 해당 탭</td></tr><tr><td>UI · 스크립트 실행기 / UI 에디터 / 자동완성 / 문서</td><td class="l">에디터와 사용자 UI</td></tr></table>'
        }
      ]
    },
    {
      id: 'data',
      t: '자료 구조 · 자료 파일',
      s: [
        {
          t: '자료(db)에 들어 있는 것',
          h:
            '<p>위젯 코드 · 프로그램 코드에서 ' + c('db.이름') + ' 으로 읽고, 고칠 때는 반드시 ' + c('CC.update(d => { … })') + ' 를 씁니다(그래야 저장되고 다른 창에 반영됩니다).</p><table class="doc-t">' +
            Object.keys(CC.KNAME)
              .map(k => '<tr><td>' + c('db.' + k) + '</td><td class="l">' + esc(CC.KNAME[k]) + '</td></tr>')
              .join('') +
            '</table>'
        },
        {
          t: '자주 쓰는 함수',
          h:
            '<table class="doc-t"><tr><td class="l">' + c('CC.today()') + '</td><td class="l">오늘 날짜 "2026-12-21"</td></tr><tr><td class="l">' + c('CC.active(db, 날짜)') + '</td><td class="l">그날 소속 인원 (전역 · 전출 제외)</td></tr><tr><td class="l">' + c('CC.awayOn(db, 날짜, "휴가")') + '</td><td class="l">그날 출타 중인 사람들</td></tr><tr><td class="l">' + c('CC.pl(사람)') + '</td><td class="l">"계급 이름"</td></tr><tr><td class="l">' + c('CC.diffDays(a, b)') + '</td><td class="l">두 날짜 사이 일수</td></tr><tr><td class="l">' + c('CC.toast(글) · CC.alert(글) · CC.confirm(글) · CC.prompt(글)') + '</td><td class="l">알림 · 확인 창 (confirm · prompt 는 await 로 받는다)</td></tr><tr><td class="l">' + c('CC.menu(이벤트, 항목들)') + '</td><td class="l">오른쪽 누름 메뉴</td></tr></table>'
        },
        {
          t: '자료 파일 (한눈에-자료.js)',
          h: '<p>자료는 이 PC 브라우저 안(용량 제한 없음)에 저장됩니다. 관리 화면 "설정 · 백업 → 자료 파일"에서 연결해 두면 고칠 때마다 <b>한눈에-자료.js</b> 에도 덮어씁니다. 화면을 열 때 html 과 같은 폴더의 이 파일을 자동으로 읽고, 브라우저 안 자료와 비교해 <b>더 나중에 저장된 것</b>을 씁니다. 다른 PC 로 옮길 때는 두 파일을 같은 폴더에 함께 옮기세요.</p>'
        }
      ]
    }
  ];
  let cache = null;
  const all = () => cache || (cache = pages());
  const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  /* 찾기: 소제목 단위로 */
  function search(q) {
    q = q.trim().toLowerCase();
    const out = [];
    if (!q) return out;
    all().forEach(p =>
      p.s.forEach(s => {
        if ((p.t + ' ' + s.t + ' ' + plain(s.h)).toLowerCase().includes(q)) out.push({ p, s });
      })
    );
    return out;
  }
  const sec = (s, sub) => '<section class="doc-s"><h3>' + esc(s.t) + (sub ? ' <small>' + esc(sub) + '</small>' : '') + '</h3>' + s.h + '</section>';
  function html(id, q) {
    if (q && q.trim()) {
      const r = search(q);
      return r.length ? r.map(x => sec(x.s, x.p.t)).join('') : '<p class="dim">"' + esc(q) + '" 에 해당하는 문서가 없습니다.</p>';
    }
    const p = all().find(x => x.id === id) || all()[0];
    return '<h2 style="margin-top:0">' + esc(p.t) + '</h2>' + p.s.map(s => sec(s)).join('');
  }
  return { pages: all, html, search, reset: () => (cache = null) };
})();

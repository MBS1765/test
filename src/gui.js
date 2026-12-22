/* 한눈에 GUI — rbxe(로블록스)식 GUI 개체 트리를 화면에 그리고, 그 안의 LocalScript(Luau)를 실행한다.
   개체: ScreenGui · Frame · TextLabel · TextButton · TextBox · ImageLabel · ImageButton · ScrollingFrame
         UICorner · UIStroke · UIPadding · UIListLayout · UIGradient · LocalScript
   저장 꼴: { id, c: 클래스, p: { 속성 }, k: [ 자식 ] }  (UDim2 = [xs, xo, ys, yo], Color3 = [r, g, b] 0~255) */
const GUI = (() => {
  const ENUMS = {
    Font: ['SourceSans', 'SourceSansBold', 'Gotham', 'GothamMedium', 'GothamBold', 'GothamBlack', 'Code'],
    TextXAlignment: ['Left', 'Center', 'Right'],
    TextYAlignment: ['Top', 'Center', 'Bottom'],
    ScaleType: ['Stretch', 'Fit', 'Crop'],
    FillDirection: ['Vertical', 'Horizontal'],
    HorizontalAlignment: ['Left', 'Center', 'Right'],
    VerticalAlignment: ['Top', 'Center', 'Bottom'],
    SortOrder: ['LayoutOrder', 'Name'],
    AutomaticSize: ['None', 'X', 'Y', 'XY'],
    TextTruncate: ['None', 'AtEnd'],
    ScrollingDirection: ['XY', 'X', 'Y'],
    UIFlexAlignment: ['None', 'Fill', 'SpaceAround', 'SpaceBetween', 'SpaceEvenly'],
    DominantAxis: ['Width', 'Height'],
    FlexMode: ['None', 'Grow', 'Shrink', 'Fill'],
    RunOn: ['Load', 'Minute', 'Time', 'Data'],
    EasingStyle: ['Linear', 'Sine', 'Quad', 'Cubic', 'Quart', 'Quint', 'Back', 'Bounce', 'Elastic', 'Exponential'],
    EasingDirection: ['In', 'Out', 'InOut']
  };
  // 글꼴 이름 고르기에 보여 줄 것들: 한글 윈도우 · 한컴오피스에 보통 깔려 있는 글꼴. 여기에 이름을 더하면 목록에 나온다
  const FACES = ['맑은 고딕', '굴림', '돋움', '바탕', '궁서', '나눔고딕', '나눔명조', '나눔바른고딕', '함초롬돋움', '함초롬바탕', 'HY견고딕', 'HY헤드라인M', '휴먼명조', 'Arial', 'Consolas', 'D2Coding'];
  const FONT = {
    SourceSans: 400,
    SourceSansBold: 700,
    Gotham: 400,
    GothamMedium: 600,
    GothamBold: 700,
    GothamBlack: 900,
    Code: 400
  };
  // [이름, 타입, 기본값, 묶음]
  const base = [['Name', 'str', '', '기본']];
  const go = [
    ['Visible', 'bool', true, '모양'],
    ['BackgroundColor3', 'color', [255, 255, 255], '모양'],
    ['BackgroundTransparency', 'num', 0, '모양'],
    ['BorderSizePixel', 'num', 0, '모양'],
    ['BorderColor3', 'color', [27, 42, 53], '모양'],
    ['Rotation', 'num', 0, '모양'],
    ['ZIndex', 'num', 1, '모양'],
    ['ClipsDescendants', 'bool', false, '모양'],
    ['KeepColor', 'bool', false, '모양'], // 어두운 화면에서도 색을 바꾸지 않는다

    ['Position', 'udim2', [0, 0, 0, 0], '배치'],
    ['Size', 'udim2', [0, 200, 0, 100], '배치'],
    ['AnchorPoint', 'vec2', [0, 0], '배치'],
    ['LayoutOrder', 'num', 0, '배치'],
    ['AutomaticSize', 'enum:AutomaticSize', 'None', '배치']
  ];
  const text = [
    ['Text', 'text', '', '글자'],
    ['TextColor3', 'color', [30, 36, 28], '글자'],
    ['TextSize', 'num', 18, '글자'],
    ['Font', 'enum:Font', 'SourceSans', '글자'],
    ['FontFace', 'str', '', '글자'],
    ['TextScaled', 'bool', false, '글자'],
    ['TextWrapped', 'bool', true, '글자'],
    ['TextXAlignment', 'enum:TextXAlignment', 'Center', '글자'],
    ['TextYAlignment', 'enum:TextYAlignment', 'Center', '글자'],
    ['TextTransparency', 'num', 0, '글자'],
    ['LineHeight', 'num', 1, '글자'],
    ['TextTruncate', 'enum:TextTruncate', 'None', '글자'],
    ['RichText', 'bool', false, '글자'],
    ['TextStrokeColor3', 'color', [0, 0, 0], '글자'],
    ['TextStrokeTransparency', 'num', 1, '글자']
  ];
  const img = [
    ['Image', 'image', '', '그림'],
    ['ImageColor3', 'color', [255, 255, 255], '그림'],
    ['ImageTransparency', 'num', 0, '그림'],
    ['ScaleType', 'enum:ScaleType', 'Fit', '그림']
  ];
  const btn = [['AutoButtonColor', 'bool', true, '동작']];
  const CLS = {
    // AutoDark: 어두운 화면에서 색을 자동으로 바꿔 준다 (흰 바탕 → 어두운 바탕, 검은 글자 → 밝은 글자)
    ScreenGui: { props: [...base, ['Enabled', 'bool', true, '기본'], ['AutoDark', 'bool', true, '기본']], ko: '화면' },
    Frame: { go: 1, props: [...base, ...go], ko: '상자' },
    TextLabel: { go: 1, text: 1, props: [...base, ...text, ...go], ko: '글자' },
    TextButton: { go: 1, text: 1, button: 1, props: [...base, ...text, ...btn, ...go], ko: '버튼' },
    TextBox: {
      go: 1,
      text: 1,
      props: [
        ...base,
        ...text,
        ['PlaceholderText', 'str', '', '글자'],
        ['MultiLine', 'bool', false, '글자'],
        ['ClearTextOnFocus', 'bool', false, '글자'],
        ['TextEditable', 'bool', true, '글자'],
        ...go
      ],
      ko: '입력칸'
    },
    ImageLabel: { go: 1, image: 1, props: [...base, ...img, ...go], ko: '그림' },
    ImageButton: { go: 1, image: 1, button: 1, props: [...base, ...img, ...btn, ...go], ko: '그림 버튼' },
    ScrollingFrame: {
      go: 1,
      props: [
        ...base,
        ['CanvasSize', 'udim2', [0, 0, 2, 0], '배치'],
        ['AutomaticCanvasSize', 'enum:AutomaticSize', 'None', '배치'],
        ['ScrollingDirection', 'enum:ScrollingDirection', 'XY', '배치'],
        ['ScrollBarThickness', 'num', 8, '배치'],
        ...go
      ],
      ko: '스크롤 상자'
    },
    // 묶음 상자: 안에 든 것까지 통째로 투명도를 준다
    CanvasGroup: { go: 1, props: [...base, ['GroupTransparency', 'num', 0, '모양'], ...go], ko: '묶음 상자' },
    UICorner: { mod: 1, props: [...base, ['CornerRadius', 'udim', [0, 8], '기본']], ko: '둥근 모서리' },
    UIStroke: {
      mod: 1,
      props: [
        ...base,
        ['Color', 'color', [0, 0, 0], '기본'],
        ['Thickness', 'num', 1, '기본'],
        ['Transparency', 'num', 0, '기본']
      ],
      ko: '테두리'
    },
    UIPadding: {
      mod: 1,
      props: [
        ...base,
        ['PaddingTop', 'udim', [0, 0], '기본'],
        ['PaddingBottom', 'udim', [0, 0], '기본'],
        ['PaddingLeft', 'udim', [0, 0], '기본'],
        ['PaddingRight', 'udim', [0, 0], '기본']
      ],
      ko: '안쪽 여백'
    },
    UIListLayout: {
      mod: 1,
      props: [
        ...base,
        ['FillDirection', 'enum:FillDirection', 'Vertical', '기본'],
        ['Padding', 'udim', [0, 4], '기본'],
        ['HorizontalAlignment', 'enum:HorizontalAlignment', 'Left', '기본'],
        ['VerticalAlignment', 'enum:VerticalAlignment', 'Top', '기본'],
        ['SortOrder', 'enum:SortOrder', 'LayoutOrder', '기본'],
        ['Wraps', 'bool', false, '기본'],
        ['HorizontalFlex', 'enum:UIFlexAlignment', 'None', '기본'],
        ['VerticalFlex', 'enum:UIFlexAlignment', 'None', '기본']
      ],
      ko: '줄 세우기'
    },
    UIGridLayout: {
      mod: 1,
      props: [
        ...base,
        ['CellSize', 'udim2', [0, 100, 0, 100], '기본'],
        ['CellPadding', 'udim2', [0, 6, 0, 6], '기본'],
        ['FillDirection', 'enum:FillDirection', 'Horizontal', '기본'],
        ['FillDirectionMaxCells', 'num', 0, '기본'],
        ['HorizontalAlignment', 'enum:HorizontalAlignment', 'Left', '기본'],
        ['VerticalAlignment', 'enum:VerticalAlignment', 'Top', '기본'],
        ['SortOrder', 'enum:SortOrder', 'LayoutOrder', '기본']
      ],
      ko: '바둑판 배치'
    },
    UIPageLayout: {
      mod: 1,
      props: [...base, ['CurrentIndex', 'num', 0, '기본'], ['Circular', 'bool', true, '기본']],
      ko: '쪽 넘기기'
    },
    UIFlexItem: {
      mod: 1,
      props: [
        ...base,
        ['FlexMode', 'enum:FlexMode', 'Fill', '기본'],
        ['GrowRatio', 'num', 1, '기본'],
        ['ShrinkRatio', 'num', 1, '기본']
      ],
      ko: '늘어남 설정'
    },
    UIAspectRatioConstraint: {
      mod: 1,
      props: [...base, ['AspectRatio', 'num', 1, '기본'], ['DominantAxis', 'enum:DominantAxis', 'Width', '기본']],
      ko: '비율 고정'
    },
    UISizeConstraint: {
      mod: 1,
      props: [...base, ['MinSize', 'vec2', [0, 0], '기본'], ['MaxSize', 'vec2', [0, 0], '기본']],
      ko: '크기 제한'
    },
    UITextSizeConstraint: {
      mod: 1,
      props: [...base, ['MinTextSize', 'num', 8, '기본'], ['MaxTextSize', 'num', 40, '기본']],
      ko: '글자 크기 제한'
    },
    UIScale: { mod: 1, props: [...base, ['Scale', 'num', 1, '기본']], ko: '확대 · 축소' },
    UIDragDetector: { mod: 1, props: [...base, ['Enabled', 'bool', true, '기본']], ko: '끌어 옮기기' },
    UIGradient: {
      mod: 1,
      props: [
        ...base,
        [
          'Color',
          'cseq',
          [
            [61, 90, 42],
            [217, 165, 20]
          ],
          '기본'
        ],
        ['Rotation', 'num', 0, '기본']
      ],
      ko: '그라데이션'
    },
    LocalScript: {
      props: [
        ...base,
        ['Disabled', 'bool', false, '기본'],
        ['RunOn', 'enum:RunOn', 'Load', '기본'],
        ['At', 'str', '21:20', '기본'],
        ['Source', 'src', '', '기본']
      ],
      ko: '스크립트'
    },
    BlockScript: {
      props: [
        ...base,
        ['Disabled', 'bool', false, '기본'],
        ['Trig', 'src', { type: 'load', at: '' }, '기본'],
        ['Blocks', 'src', [], '기본']
      ],
      ko: '블록 스크립트'
    }
  };
  const DEF = {},
    TYPE = {};
  for (const c in CLS) {
    DEF[c] = {};
    TYPE[c] = {};
    CLS[c].props.forEach(([n, t, d]) => {
      DEF[c][n] = d;
      TYPE[c][n] = t;
    });
  }
  const EVENTS = {
    MouseEnter: 'go',
    MouseLeave: 'go',
    MouseButton1Click: 'button',
    MouseButton2Click: 'button',
    MouseButton1Down: 'button',
    MouseButton1Up: 'button',
    Activated: 'button',
    Focused: 'TextBox',
    FocusLost: 'TextBox',
    DragStart: 'UIDragDetector',
    DragEnd: 'UIDragDetector',
    Changed: '*'
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const rgb = (c, t) =>
    `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, 1 - (t || 0)))})`;
  /* ---------- 다크 모드 ----------
     화면(ScreenGui)의 AutoDark 가 켜져 있으면, 어두운 테마일 때 색의 밝기를 뒤집어 그린다(색상은 유지).
     개체의 KeepColor 를 켜면 그 개체만 원래 색 그대로. 스크립트에서는 Data:IsDark() · Data:Pick(밝을때, 어두울때). */
  let forceDark = null; // 에디터 미리보기용: true/false 면 테마와 상관없이 강제
  const isDark = () => (forceDark == null ? document.body.classList.contains('dark') : forceDark);
  const darkOf = c => {
    const r = c[0] / 255,
      g = c[1] / 255,
      b = c[2] / 255,
      mx = Math.max(r, g, b),
      mn = Math.min(r, g, b),
      d = mx - mn;
    let h = 0,
      l = (mx + mn) / 2,
      sa = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    l = 0.11 + (1 - l) * 0.82;
    if (sa < 0.1) {
      // 회색 계열은 테마의 푸른 기를 살짝 입힌다
      h = 3.42;
      sa = l < 0.4 ? 0.2 : 0.06;
    } else sa *= 0.9;
    const k = (1 - Math.abs(2 * l - 1)) * sa,
      x = k * (1 - Math.abs((h % 2) - 1)),
      m = l - k / 2,
      o = [
        [k, x, 0],
        [x, k, 0],
        [0, k, x],
        [0, x, k],
        [x, 0, k],
        [k, 0, x]
      ][Math.floor(h) % 6];
    return o.map(v => (v + m) * 255);
  };
  // 그릴 때 쓰는 색: i = 그 색이 속한 개체
  const tc = (i, c) => {
    if (!isDark() || !i || !i.M || !i.M.root || !gp(i.M.root, 'AutoDark')) return c;
    const own = CLS[i.cls].mod ? i.parent : i;
    if (own && CLS[own.cls].go && gp(own, 'KeepColor')) return c;
    return darkOf(c);
  };
  function retheme() {
    MS.forEach(M => {
      if (M.root) walk(M.root, i => i.el && apply(i));
    });
  }
  function setDark(v) {
    forceDark = v;
    retheme();
  }
  try {
    new MutationObserver(retheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {
    addEventListener('DOMContentLoaded', () => new MutationObserver(retheme).observe(document.body, { attributes: true, attributeFilter: ['class'] }));
  }
  const esc = s =>
    String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- 개체 ---------- */
  let SEQ = 0;
  const REG = new Map(),
    MS = new Map();
  function mk(M, cls, def) {
    if (!CLS[cls]) throw new Error(`"${cls}" 클래스는 만들 수 없습니다`);
    const i = {
      id: ++SEQ,
      cls,
      p: def ? clone(def.p || {}) : {},
      did: def ? def.id : null,
      kids: [],
      parent: null,
      M: null,
      ev: {},
      el: null
    };
    if (!i.p.Name) i.p.Name = cls;
    REG.set(i.id, i);
    own(i, M);
    dom(i);
    return i;
  }
  function own(i, M) {
    if (i.M === M) return;
    i.M = M;
    if (M) M.all.add(i);
    i.kids.forEach(k => own(k, M));
  }
  const gp = (i, k) => (k in i.p ? i.p[k] : DEF[i.cls][k]);
  function fire(i, name, ...a) {
    (i.ev[name] || []).slice().forEach(c => {
      try {
        c.fn(...a);
      } catch (e) {
        log(i.M, 'error', e.message);
      }
    });
  }
  function log(M, level, msg) {
    if (M && M.log) M.log(level, msg);
    else (level === 'error' ? console.error : console.log)('[GUI]', msg);
  }

  function dom(i) {
    const C = CLS[i.cls];
    if (!C.go && i.cls !== 'ScreenGui') return;
    const el = (i.el = document.createElement('div'));
    el.className = i.cls === 'ScreenGui' ? 'g-root' : 'g';
    el.dataset.gid = i.id;
    el.__gi = i;
    if (i.cls === 'ScreenGui') return;
    const live = () => i.M && !i.M.edit;
    el.addEventListener('mouseenter', () => live() && fire(i, 'MouseEnter'));
    el.addEventListener('mouseleave', () => live() && fire(i, 'MouseLeave'));
    // 끌어 옮기기(UIDragDetector)가 들어 있으면 잡고 끌어서 위치를 바꿀 수 있다
    el.addEventListener('pointerdown', e => {
      const dd = i.kids.find(k => k.cls === 'UIDragDetector');
      if (!live() || !dd || !gp(dd, 'Enabled') || e.button || e.target.closest('input,textarea')) return;
      e.stopPropagation();
      const p0 = gp(i, 'Position').slice(),
        x0 = e.clientX,
        y0 = e.clientY,
        mv = ev => {
          const P = p0.slice();
          P[1] += ev.clientX - x0;
          P[3] += ev.clientY - y0;
          if (!i.dead) set(i, 'Position', P);
        },
        up = () => {
          removeEventListener('pointermove', mv);
          removeEventListener('pointerup', up);
          fire(dd, 'DragEnd');
        };
      addEventListener('pointermove', mv);
      addEventListener('pointerup', up);
      fire(dd, 'DragStart');
    });
    if (C.text && i.cls !== 'TextBox') {
      i.tx = document.createElement('span');
      i.tx.className = 'g-tx';
      el.append(i.tx);
    }
    if (C.image) {
      i.im = document.createElement('div');
      i.im.className = 'g-im';
      el.append(i.im);
    }
    if (i.cls === 'ScrollingFrame') {
      i.sz = document.createElement('div');
      i.sz.className = 'g-sz';
      el.append(i.sz);
    }
    if (C.button) {
      el.addEventListener('click', e => {
        if (!live()) return;
        e.stopPropagation();
        fire(i, 'MouseButton1Click');
        fire(i, 'Activated');
      });
      el.addEventListener('contextmenu', e => {
        if (!live()) return;
        e.preventDefault();
        e.stopPropagation();
        fire(i, 'MouseButton2Click');
      });
      el.addEventListener('pointerdown', e => live() && e.button === 0 && fire(i, 'MouseButton1Down'));
      el.addEventListener('pointerup', e => live() && e.button === 0 && fire(i, 'MouseButton1Up'));
    }
  }
  function box(i) {
    // TextBox 입력칸 (MultiLine 이 바뀌면 다시 만듦)
    const ml = !!gp(i, 'MultiLine');
    if (i.inp && i.inp.__ml === ml) return;
    if (i.inp) i.inp.remove();
    const t = (i.inp = document.createElement(ml ? 'textarea' : 'input'));
    t.__ml = ml;
    t.className = 'g-in';
    i.el.prepend(t);
    t.addEventListener('input', () => {
      i.p.Text = t.value;
      fire(i, '~Text');
      fire(i, 'Changed', 'Text');
    });
    t.addEventListener('focus', () => {
      if (gp(i, 'ClearTextOnFocus')) {
        t.value = '';
        i.p.Text = '';
      }
      fire(i, 'Focused');
    });
    t.addEventListener('blur', () => {
      fire(i, 'FocusLost', !!i._enter);
      i._enter = false;
    });
    t.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !ml) {
        i._enter = true;
        t.blur();
      }
    });
  }
  function mods(i) {
    const m = {};
    i.kids.forEach(k => {
      if (CLS[k.cls].mod) m[k.cls] = k;
    });
    return m;
  }
  const pads = m => {
    const p = m && m.UIPadding;
    return p ? ['PaddingLeft', 'PaddingRight', 'PaddingTop', 'PaddingBottom'].map(k => gp(p, k)[1] || 0) : [0, 0, 0, 0];
  };
  // RichText: <b> <i> <u> <s> <br> <font color="" size=""> 만 살리고 나머지는 글자 그대로 보여 준다
  const rich = t =>
    String(t)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/&lt;(\/?)(b|i|u|s)&gt;/gi, '<$1$2>')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/&lt;font((?:\s+(?:color|size)="[#\w(),. ]+")*)\s*&gt;/gi, (m, a) => {
        const c = /color="([^"]+)"/i.exec(a),
          z = /size="(\d+)"/i.exec(a);
        return `<span style="${c ? `color:${c[1]};` : ''}${z ? `font-size:${z[1]}px` : ''}">`;
      })
      .replace(/&lt;\/font&gt;/gi, '</span>');
  const tplOf = (i, s) => (i.M && i.M.tpl && String(s).includes('{') ? i.M.tpl(s) : s);
  function apply(i, deep) {
    if (!i.el) {
      if (i.parent && CLS[i.cls].mod) apply(i.parent, true);
      return;
    }
    const s = i.el.style,
      m = (i._m = mods(i)),
      C = CLS[i.cls];
    if (i.cls === 'ScreenGui') s.display = gp(i, 'Enabled') ? '' : 'none';
    else {
      const pm = (i.parent && i.parent._m) || {},
        lay = pm.UIListLayout || pm.UIGridLayout,
        grid = pm.UIGridLayout,
        [pl, pr, pt, pb] = pads(pm),
        P = gp(i, 'Position'),
        S = gp(i, 'Size'),
        A = gp(i, 'AnchorPoint'),
        R = gp(i, 'Rotation');
      if (lay) {
        s.position = 'relative';
        s.left = s.top = '';
        s.flex = 'none';
        s.width = `calc(${S[0] * 100}% + ${S[1]}px)`;
        s.height = `calc(${S[2] * 100}% + ${S[3]}px)`;
        if (grid) {
          const c = gp(grid, 'CellSize');
          s.width = `calc(${c[0] * 100}% + ${c[1]}px)`;
          s.height = `calc(${c[2] * 100}% + ${c[3]}px)`;
        } else {
          // 줄 세우기의 "채우기" 와 늘어남 설정(UIFlexItem)
          const v = gp(lay, 'FillDirection') === 'Vertical',
            mainFill = gp(lay, v ? 'VerticalFlex' : 'HorizontalFlex') === 'Fill',
            crossFill = gp(lay, v ? 'HorizontalFlex' : 'VerticalFlex') === 'Fill',
            fi = m.UIFlexItem,
            fm = fi ? gp(fi, 'FlexMode') : 'None';
          if (fm !== 'None')
            s.flex = `${fm === 'Shrink' ? 0 : gp(fi, 'GrowRatio')} ${fm === 'Grow' ? 0 : gp(fi, 'ShrinkRatio')} auto`;
          else if (mainFill) s.flex = '1 1 0';
          if (crossFill) s[v ? 'width' : 'height'] = '100%';
        }
        s.order =
          gp(lay, 'SortOrder') === 'Name'
            ? i.parent.kids
                .filter(k => k.el)
                .sort((a, b) => String(a.p.Name).localeCompare(b.p.Name))
                .indexOf(i)
            : gp(i, 'LayoutOrder');
        s.transform = R ? `rotate(${R}deg)` : '';
      } else {
        s.position = 'absolute';
        s.flex = s.order = '';
        s.left = `calc(${pl}px + (100% - ${pl + pr}px) * ${P[0]} + ${P[1]}px)`;
        s.top = `calc(${pt}px + (100% - ${pt + pb}px) * ${P[2]} + ${P[3]}px)`;
        s.width = `calc((100% - ${pl + pr}px) * ${S[0]} + ${S[1]}px)`;
        s.height = `calc((100% - ${pt + pb}px) * ${S[2]} + ${S[3]}px)`;
        s.transform =
          (A[0] || A[1] ? `translate(${-A[0] * 100}%,${-A[1] * 100}%)` : '') + (R ? ` rotate(${R}deg)` : '');
      }
      // 자동 크기 · 크기 제한 · 비율 고정 · 확대 · 묶음 투명도
      const au = gp(i, 'AutomaticSize'),
        sc = m.UISizeConstraint,
        ar = m.UIAspectRatioConstraint,
        px = n => (n > 0 ? n + 'px' : '');
      if (au === 'X' || au === 'XY') s.width = 'fit-content';
      if (au === 'Y' || au === 'XY') s.height = 'fit-content';
      s.minWidth = sc ? px(gp(sc, 'MinSize')[0]) : '';
      s.minHeight = sc ? px(gp(sc, 'MinSize')[1]) : '';
      s.maxWidth = sc ? px(gp(sc, 'MaxSize')[0]) : '';
      s.maxHeight = sc ? px(gp(sc, 'MaxSize')[1]) : '';
      s.aspectRatio = ar && gp(ar, 'AspectRatio') > 0 ? String(gp(ar, 'AspectRatio')) : '';
      if (s.aspectRatio) s[gp(ar, 'DominantAxis') === 'Width' ? 'height' : 'width'] = 'auto';
      const zs = m.UIScale ? gp(m.UIScale, 'Scale') : 1;
      if (zs > 0 && zs !== 1) {
        s.transform += ` scale(${zs})`;
        s.transformOrigin = `${A[0] * 100}% ${A[1] * 100}%`;
      } else s.transformOrigin = '';
      s.opacity = i.cls === 'CanvasGroup' ? Math.max(0, Math.min(1, 1 - gp(i, 'GroupTransparency'))) : '';
      s.cursor = m.UIDragDetector && gp(m.UIDragDetector, 'Enabled') && !(i.M && i.M.edit) ? 'grab' : '';
      const own = m.UIListLayout,
        og = m.UIGridLayout,
        [ol, or, ot, ob] = pads(m);
      s.padding = `${ot}px ${or}px ${ob}px ${ol}px`;
      const X = { Left: 'flex-start', Center: 'center', Right: 'flex-end', Top: 'flex-start', Bottom: 'flex-end' };
      if (own) {
        const v = gp(own, 'FillDirection') === 'Vertical',
          ha = X[gp(own, 'HorizontalAlignment')],
          va = X[gp(own, 'VerticalAlignment')],
          g = gp(own, 'Padding');
        s.flexDirection = v ? 'column' : 'row';
        s.gap = g[1] + 'px';
        const FX = { SpaceAround: 'space-around', SpaceBetween: 'space-between', SpaceEvenly: 'space-evenly' },
          mf = FX[gp(own, v ? 'VerticalFlex' : 'HorizontalFlex')],
          cf = FX[gp(own, v ? 'HorizontalFlex' : 'VerticalFlex')];
        s.justifyContent = mf || (v ? va : ha);
        s.alignItems = v ? ha : va;
        s.flexWrap = gp(own, 'Wraps') ? 'wrap' : '';
        s.alignContent = gp(own, 'Wraps') ? cf || (v ? ha : va) : '';
      } else if (og) {
        // 바둑판 배치: 칸 크기가 같은 개체를 줄을 바꿔 가며 채운다
        const v = gp(og, 'FillDirection') === 'Vertical',
          ha = X[gp(og, 'HorizontalAlignment')],
          va = X[gp(og, 'VerticalAlignment')],
          cp = gp(og, 'CellPadding');
        s.flexDirection = v ? 'column' : 'row';
        s.flexWrap = 'wrap';
        s.gap = `${cp[3]}px ${cp[1]}px`;
        s.justifyContent = v ? va : ha;
        s.alignContent = v ? ha : va;
        s.alignItems = 'flex-start';
      } else if (C.text) {
        s.flexDirection = 'row';
        s.flexWrap = s.alignContent = '';
        s.gap = '';
        s.justifyContent = X[gp(i, 'TextXAlignment')];
        s.alignItems = X[gp(i, 'TextYAlignment')];
      }
      if (!own && !og && !C.text) s.flexWrap = s.alignContent = '';
      // 쪽 넘기기(UIPageLayout): 부모 안에서 지금 쪽에 해당하는 개체만 보인다
      const pg = pm.UIPageLayout,
        sibs = pg ? i.parent.kids.filter(k => k.el) : null,
        off = pg && sibs.indexOf(i) !== Math.max(0, Math.min(sibs.length - 1, Math.round(gp(pg, 'CurrentIndex')) || 0));
      s.display = !gp(i, 'Visible') || off ? 'none' : own || og || C.text ? 'flex' : 'block';
      const G = m.UIGradient,
        bg = rgb(tc(i, gp(i, 'BackgroundColor3')), gp(i, 'BackgroundTransparency'));
      if (G) {
        const c = gp(G, 'Color'),
          t = gp(i, 'BackgroundTransparency');
        s.background = `linear-gradient(${90 + gp(G, 'Rotation')}deg,${rgb(tc(i, c[0]), t)},${rgb(tc(i, c[1]), t)})`;
      } else s.background = bg;
      const b = gp(i, 'BorderSizePixel');
      s.outline = b > 0 ? `${b}px solid ${rgb(tc(i, gp(i, 'BorderColor3')))}` : '';
      const cr = m.UICorner && gp(m.UICorner, 'CornerRadius');
      s.borderRadius = cr
        ? cr[0] >= 0.5
          ? '9999px'
          : cr[0] > 0
            ? `calc(${cr[0] * 100}% + ${cr[1]}px)`
            : cr[1] + 'px'
        : '';
      const st = m.UIStroke;
      s.boxShadow = st ? `0 0 0 ${gp(st, 'Thickness')}px ${rgb(tc(i, gp(st, 'Color')), gp(st, 'Transparency'))}` : '';
      s.zIndex = gp(i, 'ZIndex');
      s.overflow = i.cls === 'ScrollingFrame' ? 'auto' : gp(i, 'ClipsDescendants') ? 'hidden' : '';
      if (i.cls === 'ScrollingFrame') {
        const d = gp(i, 'ScrollingDirection'),
          th = gp(i, 'ScrollBarThickness');
        s.overflowX = d === 'Y' ? 'hidden' : 'auto';
        s.overflowY = d === 'X' ? 'hidden' : 'auto';
        s.scrollbarWidth = th <= 0 ? 'none' : th <= 6 ? 'thin' : '';
      }
      i.el.classList.toggle('g-btn', !!C.button && !!gp(i, 'AutoButtonColor'));
      if (C.text) {
        if (i.cls === 'TextBox') box(i);
        const t = i.cls === 'TextBox' ? i.inp : i.tx,
          ts = t.style,
          f = gp(i, 'Font'),
          raw = String(gp(i, 'Text')),
          shown = tplOf(i, raw);
        if (i.cls === 'TextBox') {
          if (t.value !== raw) t.value = raw;
          t.placeholder = gp(i, 'PlaceholderText');
          t.readOnly = !!(i.M && i.M.edit) || !gp(i, 'TextEditable');
          ts.textAlign = gp(i, 'TextXAlignment').toLowerCase();
        } else {
          const key = (gp(i, 'RichText') ? 'r' : 't') + shown;
          if (t.__k !== key) {
            t.__k = key;
            if (gp(i, 'RichText')) t.innerHTML = rich(shown);
            else t.textContent = shown;
          }
          ts.textAlign = gp(i, 'TextXAlignment').toLowerCase();
          const cut = gp(i, 'TextTruncate') === 'AtEnd';
          ts.whiteSpace = cut ? 'nowrap' : gp(i, 'TextWrapped') ? 'pre-wrap' : 'pre';
          ts.overflow = cut ? 'hidden' : '';
          ts.textOverflow = cut ? 'ellipsis' : '';
        }
        ts.lineHeight = gp(i, 'LineHeight') !== 1 ? String(1.25 * gp(i, 'LineHeight')) : '';
        const stt = gp(i, 'TextStrokeTransparency');
        ts.webkitTextStroke = stt < 1 ? `2px ${rgb(tc(i, gp(i, 'TextStrokeColor3')), stt)}` : '';
        ts.paintOrder = stt < 1 ? 'stroke fill' : '';
        ts.color = rgb(tc(i, gp(i, 'TextColor3')), gp(i, 'TextTransparency'));
        ts.fontWeight = FONT[f] || 400;
        // FontFace: 글꼴 이름 (PC 에 깔린 글꼴 또는 "글꼴 파일 추가"로 넣은 글꼴). 비우면 화면 기본 글꼴
        const face = String(gp(i, 'FontFace') || '').replace(/["'\\;{}<>]/g, '').trim();
        ts.fontFamily = face ? `'${face}', 'Malgun Gothic', sans-serif` : f === 'Code' ? "Consolas,'D2Coding',monospace" : '';
        if (gp(i, 'TextScaled') && i.cls !== 'TextBox') {
          const n = Math.max(
              1,
              ...shown.split('\n').map(l => [...l].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.6), 0))
            ),
            ln = shown.split('\n').length;
          s.containerType = 'size';
          const tz = m.UITextSizeConstraint;
          ts.fontSize = tz
            ? `clamp(${gp(tz, 'MinTextSize')}px,min(${78 / ln}cqh,${96 / n}cqw),${Math.max(gp(tz, 'MinTextSize'), gp(tz, 'MaxTextSize'))}px)`
            : `min(${78 / ln}cqh,${96 / n}cqw)`;
          ts.whiteSpace = 'pre';
        } else {
          s.containerType = '';
          const tz = m.UITextSizeConstraint,
            z = gp(i, 'TextSize');
          ts.fontSize = (tz ? Math.max(gp(tz, 'MinTextSize'), Math.min(gp(tz, 'MaxTextSize'), z)) : z) + 'px';
        }
      }
      if (C.image) {
        const v = String(gp(i, 'Image') || ''),
          is = i.im.style,
          col = rgb(gp(i, 'ImageColor3'));
        is.opacity = 1 - gp(i, 'ImageTransparency');
        if (v.startsWith('icon:')) {
          const h = typeof CC !== 'undefined' ? CC.icon(v.slice(5)) : '';
          if (i.im.__v !== v) {
            i.im.innerHTML = h;
            i.im.__v = v;
          }
          is.backgroundImage = '';
          is.color = col;
        } else {
          if (i.im.__v !== v) {
            i.im.innerHTML = '';
            i.im.__v = v;
          }
          is.backgroundImage = v ? `url("${v.replace(/"/g, '%22')}")` : '';
          is.backgroundSize = { Stretch: '100% 100%', Fit: 'contain', Crop: 'cover' }[gp(i, 'ScaleType')];
        }
      }
      if (i.sz) {
        const c = gp(i, 'CanvasSize');
        const ac = gp(i, 'AutomaticCanvasSize');
        i.sz.style.width = ac === 'X' || ac === 'XY' ? '0' : `calc(${c[0] * 100}% + ${c[1]}px)`;
        i.sz.style.height = ac === 'Y' || ac === 'XY' ? '0' : `calc(${c[2] * 100}% + ${c[3]}px)`;
      }
    }
    if (deep) i.kids.forEach(k => k.el && apply(k));
  }
  function setParent(i, par) {
    const old = i.parent;
    if (old === par) return;
    for (let a = par; a; a = a.parent) if (a === i) throw new Error('자기 자신 안으로는 옮길 수 없습니다');
    if (old) {
      old.kids.splice(old.kids.indexOf(i), 1);
      if (i.el) i.el.remove();
      else apply(old, true);
    }
    i.parent = par;
    if (par) {
      par.kids.push(i);
      own(i, par.M);
      if (i.el && par.el) par.el.append(i.el);
      if (i.el) apply(i, true);
      else if (par.el) apply(par, true);
    }
  }
  function destroy(i) {
    i.kids.slice().forEach(destroy);
    const par = i.parent;
    if (par) {
      par.kids.splice(par.kids.indexOf(i), 1);
      i.parent = null;
      if (!i.el && par.el && !par.dead) apply(par, true);
    }
    if (i.el) i.el.remove();
    i.dead = true;
    i.ev = {};
    REG.delete(i.id);
    if (i.M) i.M.all.delete(i);
  }
  function build(M, def, par) {
    const i = mk(M, def.c, def);
    if (par) {
      i.parent = par;
      par.kids.push(i);
      if (i.el && par.el) par.el.append(i.el);
    }
    (def.k || []).forEach(d => build(M, d, i));
    return i;
  }
  const toDef = i => ({ id: i.did || undefined, c: i.cls, p: clone(i.p), k: i.kids.map(toDef) });
  const walk = (i, f) => {
    f(i);
    i.kids.forEach(k => walk(k, f));
  };
  function set(i, k, v) {
    if (k === 'Parent') return setParent(i, v);
    if (!(k in TYPE[i.cls])) throw new Error(`${k} 은(는) ${i.cls} 의 속성이 아닙니다`);
    i.p[k] = v;
    apply(i, CLS[i.cls].mod ? false : k === 'Size');
    fire(i, '~' + k);
    fire(i, 'Changed', k);
  }

  /** 화면에 올리기. o = { edit, tpl(글), log(level, msg), host } */
  function mount(boxEl, def, o) {
    const M = Object.assign(
      { id: 'm' + ++SEQ, all: new Set(), conns: new Set(), timers: new Set(), tweens: new Set(), boxEl },
      o || {}
    );
    MS.set(M.id, M);
    M.root = build(M, def, null);
    boxEl.append(M.root.el);
    walk(M.root, i => {
      if (i.el) apply(i);
    });
    M.refresh = () =>
      M.all.forEach(i => {
        if (i.el && CLS[i.cls].text && String(gp(i, 'Text')).includes('{')) apply(i);
      });
    M.destroy = () => {
      kill(M);
      if (M.root && !M.root.dead) destroy(M.root);
    };
    M.find = did => {
      let r = null;
      M.all.forEach(i => {
        if (i.did === did) r = i;
      });
      return r;
    };
    return M;
  }
  function kill(M) {
    if (Object.prototype.hasOwnProperty.call(M, 'subs')) M.subs.forEach(kill);
    if (Object.prototype.hasOwnProperty.call(M, 'dead') && M.dead) return;
    M.dead = true;
    MS.delete(M.id);
    M.timers.forEach(clearTimeout);
    M.tweens.forEach(t => t.stop());
    M.conns.forEach(c => unlisten(c));
    if (eng) {
      try {
        eng.global.get('__kill')(M.id);
      } catch (e) {}
    }
  }

  /* ---------- Luau ---------- */
  let eng = null,
    engP = null,
    CID = 0;
  const CONN = new Map(),
    G0 = { ev: {} };
  const toLua = (v, t) =>
    v == null
      ? null
      : t === 'udim2'
        ? { __t: 'U2', v }
        : t === 'udim'
          ? { __t: 'UD', v }
          : t === 'vec2'
            ? { __t: 'V2', v }
            : t === 'color'
              ? { __t: 'C3', v }
              : t === 'cseq'
                ? { __t: 'CS', v }
                : t && t.startsWith('enum:')
                  ? { __t: 'EN', ty: t.slice(5), name: v }
                  : v;
  const IN = i => (i ? { __t: 'IN', id: i.id, cls: i.cls } : null);
  const c3 = v => {
    if (typeof v === 'string') return v;
    if (!v || v.__t !== 'C3') throw 0;
    return [v.R * 255, v.G * 255, v.B * 255];
  };
  function fromLua(v, t, k) {
    try {
      if (t === 'udim2') {
        if (v.__t !== 'U2') throw 0;
        return [v.X.Scale, v.X.Offset, v.Y.Scale, v.Y.Offset];
      }
      if (t === 'udim') {
        if (v.__t !== 'UD') throw 0;
        return [v.Scale, v.Offset];
      }
      if (t === 'vec2') {
        if (v.__t !== 'V2') throw 0;
        return [v.X, v.Y];
      }
      if (t === 'color') return c3(v);
      if (t === 'cseq') {
        if (v.__t !== 'CS') throw 0;
        return [c3(v.a), c3(v.b)];
      }
      if (t.startsWith('enum:')) {
        const n = v && v.__t === 'EN' ? v.Name : v;
        if (!ENUMS[t.slice(5)].includes(n)) throw 0;
        return n;
      }
      if (t === 'num') {
        if (typeof v !== 'number') throw 0;
        return v;
      }
      if (t === 'bool') return !!v;
      return v == null ? '' : String(v);
    } catch (e) {
      throw new Error(`${k} 에 넣을 수 없는 값입니다`);
    }
  }
  const inst = id => {
    const i = REG.get(id && id.id !== undefined ? id.id : id);
    if (!i) throw new Error('없어진 개체입니다 (Destroy 됨)');
    return i;
  };
  const child = (i, n, rec) => {
    for (const k of i.kids) if (k.p.Name === n) return k;
    if (rec)
      for (const k of i.kids) {
        const r = child(k, n, true);
        if (r) return r;
      }
    return null;
  };
  const isA = (i, c) =>
    i.cls === c ||
    c === 'Instance' ||
    (c === 'GuiObject' && !!CLS[i.cls].go) ||
    (c === 'GuiButton' && !!CLS[i.cls].button) ||
    (c === 'LayerCollector' && i.cls === 'ScreenGui') ||
    (c === 'GuiBase2d' && (!!CLS[i.cls].go || i.cls === 'ScreenGui'));
  function listen(i, name, fn, mid) {
    const c = { id: ++CID, i, name, fn, M: MS.get(mid) };
    (i.ev[name] = i.ev[name] || []).push(c);
    CONN.set(c.id, c);
    if (c.M) c.M.conns.add(c);
    if (i === G0 && /Heartbeat|RenderStepped/.test(name)) beat();
    return c.id;
  }
  function unlisten(c) {
    if (!c) return;
    const a = c.i.ev[c.name];
    if (a) {
      const x = a.indexOf(c);
      if (x >= 0) a.splice(x, 1);
    }
    CONN.delete(c.id);
    if (c.M) c.M.conns.delete(c);
  }
  let beating = false;
  function beat() {
    if (beating) return;
    beating = true;
    let last = performance.now();
    const f = t => {
      const n = (G0.ev.Heartbeat || []).length + (G0.ev.RenderStepped || []).length;
      if (!n) {
        beating = false;
        return;
      }
      const dt = (t - last) / 1000;
      last = t;
      fire(G0, 'RenderStepped', dt);
      fire(G0, 'Heartbeat', dt);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  const EASE = {
    Linear: x => x,
    Sine: x => 1 - Math.cos((x * Math.PI) / 2),
    Quad: x => x * x,
    Cubic: x => x ** 3,
    Quart: x => x ** 4,
    Quint: x => x ** 5,
    Exponential: x => (x === 0 ? 0 : 2 ** (10 * x - 10)),
    Back: x => 2.70158 * x ** 3 - 1.70158 * x * x,
    Elastic: x => (x === 0 || x === 1 ? x : -(2 ** (10 * x - 10)) * Math.sin(((x * 10 - 10.75) * 2 * Math.PI) / 3)),
    Bounce: x => {
      x = 1 - x;
      const n = 7.5625,
        d = 2.75;
      return (
        1 -
        (x < 1 / d
          ? n * x * x
          : x < 2 / d
            ? n * (x -= 1.5 / d) * x + 0.75
            : x < 2.5 / d
              ? n * (x -= 2.25 / d) * x + 0.9375
              : n * (x -= 2.625 / d) * x + 0.984375)
      );
    }
  };
  const ease = (st, dir) => {
    const f = EASE[st] || EASE.Quad;
    return dir === 'In'
      ? f
      : dir === 'InOut'
        ? x => (x < 0.5 ? f(x * 2) / 2 : 1 - f((1 - x) * 2) / 2)
        : x => 1 - f(1 - x);
  };
  const mix = (a, b, t) =>
    Array.isArray(a) ? a.map((x, n) => mix(x, b[n], t)) : typeof a === 'number' ? a + (b - a) * t : t < 1 ? a : b;
  let TW = 0;
  const TWS = new Map();
  function tween(i, time, st, dir, goals, delay, rep, rev, done) {
    const from = {},
      to = {};
    for (const k in goals) {
      const t = TYPE[i.cls][k];
      if (!t) throw new Error(`${k} 은(는) ${i.cls} 의 속성이 아닙니다`);
      from[k] = gp(i, k);
      to[k] = fromLua(goals[k], t, k);
    }
    const e = ease(st, dir),
      T = {
        id: ++TW,
        on: true,
        stop() {
          this.on = false;
          TWS.delete(this.id);
          if (i.M) i.M.tweens.delete(this);
        }
      };
    TWS.set(T.id, T);
    if (i.M) i.M.tweens.add(T);
    let t0 = null,
      n = 0,
      back = false;
    const f = now => {
      if (!T.on || i.dead) return;
      if (t0 === null) t0 = now + (delay || 0) * 1000;
      const x = time > 0 ? Math.max(0, Math.min(1, (now - t0) / (time * 1000))) : 1,
        y = e(back ? 1 - x : x);
      for (const k in to) {
        i.p[k] = mix(from[k], to[k], y);
      }
      apply(i, 'Size' in to);
      if (x < 1) return requestAnimationFrame(f);
      if (rev && !back) {
        back = true;
        t0 = now;
        return requestAnimationFrame(f);
      }
      if (rep < 0 || n++ < rep) {
        back = false;
        t0 = now;
        return requestAnimationFrame(f);
      }
      T.stop();
      for (const k in to) {
        fire(i, '~' + k);
        fire(i, 'Changed', k);
      }
      try {
        done();
      } catch (er) {
        log(i.M, 'error', er.message);
      }
    };
    requestAnimationFrame(f);
    return T.id;
  }
  const HOST = { db: () => (typeof CC !== 'undefined' ? CC.db || CC.load() : {}) };
  function data(m, mid, a, b, c) {
    const d = HOST.db(),
      M = MS.get(mid) || {},
      t = CC.today(),
      col = x => (x && x.__t === 'C3' ? rgb(c3(x)) : x || undefined),
      T = s => CC.tpl(s, CC.vars(d, M.vars));
    const fx = M.fx,
      re = () => {
        if (M.after && HOST.refresh) HOST.refresh();
      };
    switch (m) {
      case 'Get': {
        const v = CC.vars(d, M.vars)[a];
        return v === undefined ? null : v;
      }
      case 'GetAll':
        return CC.vars(d);
      case 'Format':
        return T(a);
      case 'GetPeople': {
        const aw = CC.awayMap(d, t);
        return CC.active(d, t).map(p => ({
          Id: p.id,
          Name: p.name,
          Rank: CC.rankOf(p, t) || '',
          Category: p.cat,
          Squad: p.squad || '',
          Room: p.room || '',
          Status: aw[p.id] || '영내',
          Discharge: CC.disOf(p) || '',
          Birth: p.birth || ''
        }));
      }
      case 'GetAway':
        return CC.awayOn(d, t, a || undefined).map(CC.pl);
      case 'GetDuty': {
        const day = CC.addDays(t, +a || 0),
          dd = d.duties[day] || {},
          r = [];
        d.dutyTypes.forEach(ty =>
          ty.shifts.forEach((sh, n) => {
            const ids = (dd[ty.id] || [])[n] || [];
            if (ids.length) r.push({ Type: ty.name, Shift: sh, Names: ids.map(x => CC.pl(CC.byId(d, x))) });
          })
        );
        return r;
      }
      case 'GetNotices':
        return d.notices
          .filter(n => (!n.start || n.start <= t) && (!n.end || n.end >= t))
          .map(n => ({ Title: n.title, Body: n.body || '', Level: n.level, Pinned: !!n.pin }));
      case 'GetEvents': {
        const day = typeof a === 'string' ? a : CC.addDays(t, +a || 0);
        return d.events
          .filter(e => e.start <= day && day <= e.end)
          .map(e => ({
            Type: e.type,
            Title: e.title || '',
            Start: e.start,
            End: e.end,
            Time: e.time || '',
            Names: (e.pids || []).map(x => CC.pl(CC.byId(d, x)))
          }));
      }
      case 'Banner':
        HOST.banner && HOST.banner(T(a), col(b), +c || 8);
        return;
      case 'Toast':
        (HOST.toast || CC.toast)(T(a));
        return;
      case 'Beep':
        HOST.beep && HOST.beep();
        return;
      case 'OpenTool':
        HOST.tool && HOST.tool(a);
        return;
      case 'Card':
        if (fx) {
          fx.cards.push({ title: T(a), body: T(b) });
          re();
        }
        return;
      case 'Css':
        if (fx) {
          fx.css.push(b === null || b === undefined ? String(a) : `${a}{${b}:${T(c)} !important}`);
          re();
        }
        return;
      case 'Hide':
        if (fx) {
          fx.css.push(`${a}{display:none !important}`);
          re();
        }
        return;
      case 'SetText':
        if (fx) {
          fx.texts.push({ sel: a, text: T(b) });
          re();
        }
        return;
      case 'DaysUntil':
        return CC.diffDays(t, String(a));
      case 'IsDark':
        return isDark();
      case 'Theme':
        return isDark() ? 'dark' : 'light';
      case 'Compare':
        return CC.cmp(T(a), b, T(c));
      case 'SetVar':
        (M.vars = M.vars || {})[a] = T(b);
        return;
      case 'json':
        return JSON.stringify(a);
      case 'unjson':
        return JSON.parse(a);
    }
    throw new Error('Data:' + m + ' 은(는) 없습니다');
  }
  function install(e) {
    const G = (k, f) => e.global.set(k, f);
    G('__log', (level, msg, mid) => log(MS.get(mid), level, msg));
    G('__timer', (sec, fn, mid) => {
      const M = MS.get(mid);
      const h = setTimeout(
        () => {
          if (M) M.timers.delete(h);
          try {
            fn();
          } catch (er) {
            log(M, 'error', er.message);
          }
        },
        Math.max(0, +sec || 0) * 1000
      );
      if (M) M.timers.add(h);
    });
    G('__new', (cls, mid) => IN(mk(MS.get(mid) || null, cls)));
    G('__get', (id, k) => {
      const i = inst(id),
        t = TYPE[i.cls][k];
      if (t && t !== 'src') return toLua(gp(i, k), t);
      if (k === 'Parent') return IN(i.parent);
      if (k === 'ClassName') return i.cls;
      if (k === 'AbsoluteSize' || k === 'AbsolutePosition') {
        if (!i.el) return { __t: 'V2', v: [0, 0] };
        const r = i.el.getBoundingClientRect(),
          b = i.M && i.M.boxEl ? i.M.boxEl.getBoundingClientRect() : { left: 0, top: 0 };
        return { __t: 'V2', v: k === 'AbsoluteSize' ? [r.width, r.height] : [r.left - b.left, r.top - b.top] };
      }
      const ev = EVENTS[k];
      if (ev && (ev === '*' || ev === i.cls || CLS[i.cls][ev])) return { __t: 'EV' };
      const c = child(i, k);
      if (c) return IN(c);
      throw new Error(`${k} 은(는) ${i.p.Name}(${i.cls}) 의 멤버가 아닙니다`);
    });
    G('__set', (id, k, v) => {
      const i = inst(id);
      if (k === 'Parent') return setParent(i, v ? inst(v) : null);
      const t = TYPE[i.cls][k];
      if (!t) throw new Error(`${k} 은(는) ${i.cls} 의 속성이 아닙니다`);
      set(i, k, fromLua(v, t, k));
    });
    G('__call', (id, m, a, b) => {
      const i = inst(id);
      switch (m) {
        case 'Destroy':
          destroy(i);
          return;
        case 'ClearAllChildren':
          i.kids.slice().forEach(destroy);
          return;
        case 'Clone': {
          const c = build(i.M, toDef(i), null);
          return IN(c);
        }
        case 'FindFirstChild':
          return IN(child(i, a, !!b));
        case 'FindFirstChildOfClass':
          return IN(i.kids.find(k => k.cls === a));
        case 'FindFirstChildWhichIsA':
          return IN(i.kids.find(k => isA(k, a)));
        case 'FindFirstAncestor': {
          for (let p = i.parent; p; p = p.parent) if (p.p.Name === a) return IN(p);
          return null;
        }
        case 'GetChildren':
          return { __t: 'AR', v: i.kids.map(IN) };
        case 'GetDescendants': {
          const r = [];
          i.kids.forEach(k => walk(k, x => r.push(IN(x))));
          return { __t: 'AR', v: r };
        }
        case 'IsA':
          return isA(i, a);
        case 'IsDescendantOf': {
          const o = inst(a);
          for (let p = i.parent; p; p = p.parent) if (p === o) return true;
          return false;
        }
        case 'GetFullName': {
          const r = [];
          for (let p = i; p; p = p.parent) r.unshift(p.p.Name);
          return r.join('.');
        }
        case 'Next':
        case 'Previous':
        case 'JumpToIndex': {
          if (i.cls !== 'UIPageLayout') throw new Error(`${m} 은(는) 쪽 넘기기(UIPageLayout)에서만 쓸 수 있습니다`);
          const n = i.parent ? i.parent.kids.filter(k => k.el).length : 0,
            cur = Math.round(gp(i, 'CurrentIndex')) || 0;
          let to = m === 'JumpToIndex' ? Math.round(a) || 0 : cur + (m === 'Next' ? 1 : -1);
          if (n) to = gp(i, 'Circular') && m !== 'JumpToIndex' ? ((to % n) + n) % n : Math.max(0, Math.min(n - 1, to));
          set(i, 'CurrentIndex', to);
          return;
        }
        case 'CaptureFocus':
          if (i.inp) i.inp.focus();
          return;
        case 'ReleaseFocus':
          if (i.inp) i.inp.blur();
          return;
      }
      throw new Error(`${m} 은(는) ${i.cls} 의 메서드가 아닙니다`);
    });
    G('__listen', (id, name, fn, mid) =>
      listen(id === 0 ? G0 : inst(id), name, (...a) => fn(...a.map(x => (x && x.cls && x.kids ? IN(x) : x))), mid)
    );
    G('__unlisten', cid => unlisten(CONN.get(cid)));
    G('__tween', (id, time, st, dir, goals, delay, rep, rev, done) => {
      if (time === null || time === undefined) {
        const T = TWS.get(id);
        if (T) T.stop();
        return;
      }
      return tween(inst(id), time, st, dir, goals || {}, delay, rep, rev, done);
    });
    G('__data', data);
    e.doStringSync(PRELUDE, '=한눈에 런타임');
  }
  function engine() {
    return (
      engP ||
      (engP = (async () => {
        if (typeof LuauEngine === 'undefined' || typeof CC_LUAU_WASM === 'undefined')
          throw new Error('Luau 엔진이 들어 있지 않습니다');
        const bin = atob(CC_LUAU_WASM),
          u = new Uint8Array(bin.length);
        for (let n = 0; n < bin.length; n++) u[n] = bin.charCodeAt(n);
        const e = await LuauEngine.create(u);
        install(e);
        eng = e;
        return e;
      })())
    );
  }
  const wrapSrc = src => '__go(function(script) ' + (src || '') + '\nend)';
  /** 문법 검사 — 오류 글 또는 '' (엔진이 준비된 뒤에만) */
  const check = (src, name) => (eng ? eng.check(wrapSrc(src), '=' + (name || 'Script')) : '');
  function runSrc(M, src, name, scriptInst) {
    try {
      eng.global.get('__prep')(M.id, scriptInst ? scriptInst.id : null);
      eng.doStringSync(wrapSrc(src), '=' + name);
    } catch (e) {
      log(M, 'error', e.message);
    }
  }
  /* 스크립트마다 따로 죽일 수 있는 작은 문맥 (다시 실행할 때 앞 실행의 연결 · 타이머만 끊는다) */
  function sub(M, i) {
    if (!Object.prototype.hasOwnProperty.call(M, 'subs')) M.subs = new Map();
    const old = M.subs.get(i.id);
    if (old) kill(old);
    const S = Object.create(M);
    Object.assign(S, {
      id: 'c' + ++SEQ,
      conns: new Set(),
      timers: new Set(),
      tweens: new Set(),
      dead: false,
      vars: null,
      after: false,
      fx: M.fxOf ? M.fxOf(i) : null
    });
    delete S.subs;
    MS.set(S.id, S);
    M.subs.set(i.id, S);
    return S;
  }
  const scripts = M => {
    const l = [];
    walk(M.root, i => {
      if ((i.cls === 'LocalScript' || i.cls === 'BlockScript') && !gp(i, 'Disabled')) l.push(i);
    });
    return l;
  };
  const when = i => (i.cls === 'BlockScript' ? (gp(i, 'Trig') || {}).type || 'load' : gp(i, 'RunOn').toLowerCase()),
    atOf = i => (i.cls === 'BlockScript' ? (gp(i, 'Trig') || {}).at : gp(i, 'At'));
  function runOne(M, i) {
    if (i.dead || M.dead) return;
    const S = sub(M, i),
      name = M.root.p.Name + '.' + i.p.Name;
    if (i.cls === 'BlockScript') {
      try {
        const r = CC.runScript(
          { name: i.p.Name, kind: 'block', blocks: gp(i, 'Blocks') || [] },
          HOST.db(),
          HOST.api || {
            banner: HOST.banner || (() => {}),
            beep: HOST.beep || (() => {}),
            toast: HOST.toast || CC.toast
          }
        );
        if (S.fx) Object.assign(S.fx, r);
      } catch (e) {
        log(M, 'error', e.message);
      }
    } else runSrc(S, gp(i, 'Source'), name, i);
    S.after = true;
    if (S.fx && HOST.refresh) HOST.refresh();
  }
  /** 올린 GUI 안의 스크립트를 실행 (정해진 시각 스크립트는 그 시각에만) */
  async function run(M, all) {
    const list = scripts(M).filter(i => all || when(i) !== 'time');
    if (!list.length) return;
    if (list.some(i => i.cls === 'LocalScript')) await engine();
    if (M.dead) return;
    list.forEach(i => runOne(M, i));
  }
  /** 매 분 · 정해진 시각 · 자료가 바뀔 때 다시 도는 스크립트 */
  async function trigger(M, types, at) {
    const list = scripts(M).filter(i => {
      const w = when(i);
      return w !== 'load' && types.includes(w) && (w !== 'time' || atOf(i) === at);
    });
    if (!list.length) return;
    if (list.some(i => i.cls === 'LocalScript')) await engine();
    if (M.dead) return;
    list.forEach(i => runOne(M, i));
  }
  /** 에디터의 "관제에서 지금 실행" — 개체 id 로 스크립트 하나를 바로 실행 */
  async function runNow(M, did) {
    const i = M.find(did);
    if (!i || (i.cls !== 'LocalScript' && i.cls !== 'BlockScript')) return;
    if (i.cls === 'LocalScript') await engine();
    if (!M.dead) runOne(M, i);
  }
  /** 개체 없이 도는 Luau 스크립트 (관제의 "언제 실행" 스크립트). ctx = { fx, log } → 죽이는 함수 */
  function script(src, name, ctx) {
    const M = Object.assign(
      { id: 's' + ++SEQ, all: new Set(), conns: new Set(), timers: new Set(), tweens: new Set() },
      ctx || {}
    );
    MS.set(M.id, M);
    engine()
      .then(() => {
        if (M.dead) return;
        runSrc(M, src, name, null);
        M.after = true;
        if (HOST.refresh) HOST.refresh();
      })
      .catch(e => log(M, 'error', e.message));
    return () => kill(M);
  }
  const dataChanged = () => fire(G0, 'DataChanged');

  const PRELUDE = String.raw`
local __get,__set,__call,__new,__listen,__unlisten,__log,__timer,__data,__tween = __get,__set,__call,__new,__listen,__unlisten,__log,__timer,__data,__tween
local owner = setmetatable({}, {__mode='k'})
local dead = {}
local function cur() return owner[coroutine.running()] end
local function isdead(mid) return mid ~= nil and dead[mid] == true end
local function fmt(...) local n = select('#', ...) local t = {} for i = 1, n do t[i] = tostring((select(i, ...))) end return table.concat(t, ' ') end
function print(...) __log('print', fmt(...), cur()) end
function warn(...) __log('warn', fmt(...), cur()) end
local function resume(co, ...)
  local ok, err = coroutine.resume(co, ...)
  if not ok then __log('error', tostring(err), owner[co]) end
end
local function go(mid, fn, ...)
  local co = coroutine.create(fn) owner[co] = mid resume(co, ...) return co
end
local pmid, psid
function __prep(mid, sid) pmid, psid = mid, sid end
function __go(fn) local mid, sid = pmid, psid pmid, psid = nil, nil go(mid, fn, sid and __inst(sid) or nil) end
function __kill(mid) dead[mid] = true end

task = {}
function task.spawn(f, ...) if type(f) == 'thread' then resume(f, ...) return f end return go(cur(), f, ...) end
local function later(t, f, ...)
  local mid, a, n = cur(), {...}, select('#', ...)
  __timer(t, function() if isdead(mid) then return end if type(f) == 'thread' then resume(f, unpack(a, 1, n)) else go(mid, f, unpack(a, 1, n)) end end, mid)
end
function task.defer(f, ...) later(0, f, ...) end
function task.delay(t, f, ...) later(t, f, ...) end
function task.wait(t)
  local co, mid, t0 = coroutine.running(), cur(), os.clock()
  __timer(t or 0.03, function() if isdead(mid) then return end resume(co, os.clock() - t0) end, mid)
  return coroutine.yield()
end
function task.cancel(co) pcall(coroutine.close, co) end
wait, spawn, delay = task.wait, task.spawn, task.delay
function tick() return os.time() + (os.clock() % 1) end

-- 값 타입
local UD, U2, C3, V2 = {}, {}, {}, {}
local function udim(s, o) return setmetatable({__t='UD', Scale=s or 0, Offset=o or 0}, UD) end
UD.__add = function(a, b) return udim(a.Scale + b.Scale, a.Offset + b.Offset) end
UD.__sub = function(a, b) return udim(a.Scale - b.Scale, a.Offset - b.Offset) end
UD.__eq = function(a, b) return a.Scale == b.Scale and a.Offset == b.Offset end
UD.__tostring = function(a) return a.Scale .. ', ' .. a.Offset end
UDim = {new = udim}
local function udim2(xs, xo, ys, yo)
  if type(xs) == 'table' then return setmetatable({__t='U2', X=xs, Y=xo}, U2) end
  return setmetatable({__t='U2', X=udim(xs, xo), Y=udim(ys, yo)}, U2)
end
local U2m = {}
function U2m:Lerp(g, a) return udim2(self.X.Scale + (g.X.Scale - self.X.Scale) * a, self.X.Offset + (g.X.Offset - self.X.Offset) * a, self.Y.Scale + (g.Y.Scale - self.Y.Scale) * a, self.Y.Offset + (g.Y.Offset - self.Y.Offset) * a) end
U2.__index = function(t, k) if k == 'Width' then return rawget(t, 'X') elseif k == 'Height' then return rawget(t, 'Y') end return U2m[k] end
U2.__add = function(a, b) return udim2(a.X + b.X, a.Y + b.Y) end
U2.__sub = function(a, b) return udim2(a.X - b.X, a.Y - b.Y) end
U2.__eq = function(a, b) return a.X == b.X and a.Y == b.Y end
U2.__tostring = function(a) return '{' .. tostring(a.X) .. '}, {' .. tostring(a.Y) .. '}' end
UDim2 = {new = udim2, fromScale = function(x, y) return udim2(x, 0, y, 0) end, fromOffset = function(x, y) return udim2(0, x, 0, y) end}
local function color3(r, g, b) return setmetatable({__t='C3', R=r or 0, G=g or 0, B=b or 0}, C3) end
local C3m = {}
function C3m:Lerp(g, a) return color3(self.R + (g.R - self.R) * a, self.G + (g.G - self.G) * a, self.B + (g.B - self.B) * a) end
function C3m:ToHex() return string.format('%02x%02x%02x', math.round(self.R * 255), math.round(self.G * 255), math.round(self.B * 255)) end
C3.__index = C3m
C3.__eq = function(a, b) return a.R == b.R and a.G == b.G and a.B == b.B end
C3.__tostring = function(a) return a.R .. ', ' .. a.G .. ', ' .. a.B end
Color3 = {new = color3, fromRGB = function(r, g, b) return color3((r or 0) / 255, (g or 0) / 255, (b or 0) / 255) end,
  fromHex = function(h) h = h:gsub('#', '') return color3(tonumber(h:sub(1, 2), 16) / 255, tonumber(h:sub(3, 4), 16) / 255, tonumber(h:sub(5, 6), 16) / 255) end,
  fromHSV = function(h, s, v)
    local i = math.floor(h * 6) local f = h * 6 - i local p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    i = i % 6
    if i == 0 then return color3(v, t, p) elseif i == 1 then return color3(q, v, p) elseif i == 2 then return color3(p, v, t) elseif i == 3 then return color3(p, q, v) elseif i == 4 then return color3(t, p, v) end
    return color3(v, p, q)
  end}
local function vec2(x, y) return setmetatable({__t='V2', X=x or 0, Y=y or 0}, V2) end
V2.__index = function(t, k) if k == 'Magnitude' then return math.sqrt(t.X * t.X + t.Y * t.Y) end return nil end
V2.__add = function(a, b) return vec2(a.X + b.X, a.Y + b.Y) end
V2.__sub = function(a, b) return vec2(a.X - b.X, a.Y - b.Y) end
V2.__mul = function(a, b) if type(a) == 'number' then return vec2(a * b.X, a * b.Y) elseif type(b) == 'number' then return vec2(a.X * b, a.Y * b) end return vec2(a.X * b.X, a.Y * b.Y) end
V2.__div = function(a, b) if type(b) == 'number' then return vec2(a.X / b, a.Y / b) end return vec2(a.X / b.X, a.Y / b.Y) end
V2.__eq = function(a, b) return a.X == b.X and a.Y == b.Y end
V2.__tostring = function(a) return a.X .. ', ' .. a.Y end
Vector2 = {new = vec2, zero = vec2(0, 0), one = vec2(1, 1)}
ColorSequence = {new = function(a, b) return {__t='CS', a=a, b=b or a} end}
local ecache, EI = {}, {}
EI.__tostring = function(e) return 'Enum.' .. e.EnumType .. '.' .. e.Name end
local function enumItem(ty, name) local k = ty .. '.' .. name local e = ecache[k] if not e then e = setmetatable({__t='EN', EnumType=ty, Name=name}, EI) ecache[k] = e end return e end
Enum = setmetatable({}, {__index = function(_, ty) return setmetatable({}, {__index = function(_, name) return enumItem(ty, name) end}) end})

-- 신호
local function newSignal()
  local s, list = {}, {}
  function s:Connect(fn)
    local c = {Connected = true, fn = fn, mid = cur()}
    function c:Disconnect() self.Connected = false local i = table.find(list, self) if i then table.remove(list, i) end end
    list[#list + 1] = c return c
  end
  function s:Once(fn) local c c = s:Connect(function(...) c:Disconnect() fn(...) end) return c end
  function s:Wait() local co = coroutine.running() local c c = s:Connect(function(...) c:Disconnect() resume(co, ...) end) return coroutine.yield() end
  function s:Fire(...) for _, c in table.clone(list) do if not isdead(c.mid) then go(c.mid, c.fn, ...) end end end
  return s
end
local wrap
local function wrapN(...)
  local n = select('#', ...) if n == 0 then return end
  local t = {...} for i = 1, n do t[i] = wrap(t[i]) end return unpack(t, 1, n)
end
local function jsSignal(id, name)
  local s = {}
  function s:Connect(fn)
    local mid = cur()
    local cid = __listen(id, name, function(...) if isdead(mid) then return end go(mid, fn, wrapN(...)) end, mid)
    local c = {Connected = true}
    function c:Disconnect() if self.Connected then self.Connected = false __unlisten(cid) end end
    return c
  end
  function s:Once(fn) local c c = s:Connect(function(...) c:Disconnect() fn(...) end) return c end
  function s:Wait() local co = coroutine.running() local c c = s:Connect(function(...) c:Disconnect() resume(co, ...) end) return coroutine.yield() end
  return s
end

-- 개체
local icache = setmetatable({}, {__mode = 'v'})
local IM, METHODS = {}, {}
for _, m in {'Destroy', 'ClearAllChildren', 'Clone', 'FindFirstChild', 'FindFirstChildOfClass', 'FindFirstChildWhichIsA', 'FindFirstAncestor', 'GetChildren', 'GetDescendants', 'IsA', 'IsDescendantOf', 'GetFullName', 'CaptureFocus', 'ReleaseFocus', 'Next', 'Previous', 'JumpToIndex'} do
  METHODS[m] = function(self, ...) return wrap(__call(self.id, m, ...)) end
end
function METHODS:WaitForChild(name, timeout)
  local t = 0
  while true do
    local r = wrap(__call(self.id, 'FindFirstChild', name))
    if r then return r end
    if t >= (timeout or 5) then warn('WaitForChild: "' .. tostring(name) .. '" 을(를) 찾지 못했습니다') return nil end
    t += task.wait(0.05)
  end
end
function METHODS:GetPropertyChangedSignal(name) return jsSignal(self.id, '~' .. name) end
local function tweenTo(self, prop, goal, dir, style, time)
  __tween(self.id, time or 1, style and style.Name or 'Quad', dir and dir.Name or 'Out', {[prop] = goal}, 0, 0, false, function() end)
end
function METHODS:TweenPosition(goal, dir, style, time) tweenTo(self, 'Position', goal, dir, style, time) end
function METHODS:TweenSize(goal, dir, style, time) tweenTo(self, 'Size', goal, dir, style, time) end
IM.__index = function(self, k)
  local m = METHODS[k] if m then return m end
  local r = __get(self.id, k)
  if type(r) == 'table' and r.__t == 'EV' then return jsSignal(self.id, k) end
  return wrap(r)
end
IM.__newindex = function(self, k, v) __set(self.id, k, v) end
IM.__tostring = function(self) return __get(self.id, 'Name') end
function __inst(id, cls)
  local i = icache[id]
  if not i then i = setmetatable({__t='IN', id=id}, IM) icache[id] = i end
  return i
end
wrap = function(v)
  if type(v) ~= 'table' then return v end
  local t = v.__t
  if t == 'IN' then return __inst(v.id, v.cls)
  elseif t == 'U2' then local a = v.v return udim2(a[1], a[2], a[3], a[4])
  elseif t == 'UD' then return udim(v.v[1], v.v[2])
  elseif t == 'V2' then return vec2(v.v[1], v.v[2])
  elseif t == 'C3' then return color3(v.v[1] / 255, v.v[2] / 255, v.v[3] / 255)
  elseif t == 'EN' then return enumItem(v.ty, v.name)
  elseif t == 'CS' then return ColorSequence.new(color3(v.v[1][1] / 255, v.v[1][2] / 255, v.v[1][3] / 255), color3(v.v[2][1] / 255, v.v[2][2] / 255, v.v[2][3] / 255))
  elseif t == 'AR' then local r = {} for i, x in v.v do r[i] = wrap(x) end return r
  end
  return v
end
Instance = {new = function(cls, parent)
  local i = wrap(__new(cls, cur()))
  if parent then i.Parent = parent end
  return i
end}

-- 서비스
TweenInfo = {new = function(t, style, dir, rep, rev, dl)
  return {Time = t or 1, EasingStyle = style or Enum.EasingStyle.Quad, EasingDirection = dir or Enum.EasingDirection.Out, RepeatCount = rep or 0, Reverses = rev or false, DelayTime = dl or 0}
end}
local services = {
  TweenService = {Create = function(_, obj, info, goals)
    local tw = {Completed = newSignal()}
    function tw:Play()
      local mid = cur()
      self._id = __tween(obj.id, info.Time, info.EasingStyle.Name, info.EasingDirection.Name, goals, info.DelayTime, info.RepeatCount, info.Reverses, function() if not isdead(mid) then tw.Completed:Fire() end end)
    end
    function tw:Cancel() if self._id then __tween(self._id) self._id = nil end end
    tw.Pause = tw.Cancel
    return tw
  end},
  RunService = {Heartbeat = jsSignal(0, 'Heartbeat'), RenderStepped = jsSignal(0, 'RenderStepped'), IsClient = function() return true end, IsServer = function() return false end, IsStudio = function() return false end},
  HttpService = {JSONEncode = function(_, v) return __data('json', nil, v) end, JSONDecode = function(_, s) return __data('unjson', nil, s) end},
}
game = setmetatable({}, {__index = function(_, k)
  if k == 'GetService' then return function(_, n) return services[n] or error('"' .. tostring(n) .. '" 서비스는 없습니다', 2) end end
  return services[k]
end})

-- 한눈에 자료
Data = {Changed = jsSignal(0, 'DataChanged')}
for _, m in {'Get', 'GetAll', 'Format', 'GetPeople', 'GetAway', 'GetDuty', 'GetNotices', 'GetEvents', 'Banner', 'Toast', 'Beep', 'OpenTool', 'Card', 'Css', 'Hide', 'SetText', 'Compare', 'SetVar', 'DaysUntil', 'IsDark', 'Theme'} do
  Data[m] = function(self, ...) return __data(m, cur(), ...) end
end
-- 테마에 따라 값 고르기: Data:Pick(밝은 화면일 때, 어두운 화면일 때)
function Data:Pick(a, b) if Data:IsDark() then return b end return a end
`;

  return {
    CLS,
    DEF,
    TYPE,
    ENUMS,
    FACES,
    EVENTS,
    HOST,
    mount,
    run,
    trigger,
    runNow,
    setDark,
    isDark,
    retheme,
    script,
    check,
    engine,
    set,
    gp,
    apply,
    setParent,
    destroy,
    toDef,
    walk,
    rgb,
    dataChanged,
    ready: () => !!eng
  };
})();

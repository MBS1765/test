/* Luau 자동완성 (rbxe luaComplete 방식): 커서 앞 식(script.Parent.Btn. …)의 "타입"을 추론해서 멤버를 보여 준다.
   - 개체: UI 에디터의 실제 트리에 있으면 자식 이름까지 (script.Parent.Title …), 클래스의 속성 · 이벤트 · 메서드
   - 값 타입(UDim2 · Color3 …), 라이브러리(task · math · Data …), Enum, 신호(:Connect), local 변수 · 이벤트 콜백 인자 · for 변수 추적
   - 문자열 안: GetService("…"), Instance.new("…"), FindFirstChild("…"), Data:Get("…") */
const LC = (() => {
  const I = (cls, node) => ({ k: 'inst', cls, node: node || null }),
    V = n => ({ k: 'val', n }),
    LIB = n => ({ k: 'lib', n }),
    ARR = of => ({ k: 'arr', of }),
    SIG = args => ({ k: 'sig', args: args || [] });
  const NUM = V('number'),
    STR = V('string'),
    BOOL = V('boolean');
  let ctx = null; // { root, script } — UI 에디터의 LocalScript 일 때
  const parentOf = n => {
    let r = null;
    if (ctx && ctx.root)
      (function f(x) {
        x.k.forEach(c => {
          if (c === n) r = x;
          else f(c);
        });
      })(ctx.root);
    return r;
  };
  const GOP = () => {
    const s = new Map();
    Object.values(GUI.CLS).forEach(c => c.go && c.props.forEach(p => s.set(p[0], p[1])));
    return [...s];
  };
  const propsOf = cls => (GUI.CLS[cls] ? GUI.CLS[cls].props.filter(p => p[1] !== 'src').map(p => [p[0], p[1]]) : GOP());
  const PT = t =>
    t === 'udim2'
      ? V('UDim2')
      : t === 'udim'
        ? V('UDim')
        : t === 'vec2'
          ? V('Vector2')
          : t === 'color'
            ? V('Color3')
            : t === 'cseq'
              ? V('ColorSequence')
              : t === 'num'
                ? NUM
                : t === 'bool'
                  ? BOOL
                  : t.startsWith('enum:')
                    ? { k: 'enumitem', ty: t.slice(5) }
                    : STR;
  const TN = t =>
    !t
      ? ''
      : t.k === 'inst'
        ? t.cls
        : t.k === 'val'
          ? t.n
          : t.k === 'lib'
            ? t.n
            : t.k === 'arr'
              ? '{' + TN(t.of) + '}'
              : t.k === 'sig'
                ? 'RBXScriptSignal'
                : t.k === 'enumitem'
                  ? 'Enum.' + t.ty
                  : t.k === 'enum'
                    ? 'Enum'
                    : '';
  const str = a => {
    const m = /^\s*["']([^"']*)["']/.exec(a || '');
    return m ? m[1] : '';
  };
  const child = (s, a) => {
    const n = str(a),
      c = s.node && s.node.k.find(x => x.p.Name === n);
    return c ? I(c.c, c) : I('GuiObject');
  };
  // 메서드: 이름 → [인자 표시, 반환(self, 인자글)]
  const METH = {
    Destroy: [''],
    ClearAllChildren: [''],
    Clone: ['', s => I(s.cls, s.node)],
    FindFirstChild: ['name, recursive?', child],
    WaitForChild: ['name, timeout?', child],
    FindFirstChildOfClass: ['className', (s, a) => I(str(a) || 'GuiObject')],
    FindFirstChildWhichIsA: ['className', (s, a) => I(GUI.CLS[str(a)] ? str(a) : 'GuiObject')],
    FindFirstAncestor: ['name', () => I('GuiObject')],
    GetChildren: ['', () => ARR(I('GuiObject'))],
    GetDescendants: ['', () => ARR(I('GuiObject'))],
    IsA: ['className', () => BOOL],
    IsDescendantOf: ['ancestor', () => BOOL],
    GetFullName: ['', () => STR],
    GetPropertyChangedSignal: ['property', () => SIG()],
    Next: [''],
    Previous: [''],
    JumpToIndex: ['index'],
    TweenPosition: ['position, direction?, style?, time?'],
    TweenSize: ['size, direction?, style?, time?']
  };
  const EVARG = {
    FocusLost: [['enterPressed', BOOL]],
    Changed: [['property', STR]],
    Heartbeat: [['dt', NUM]],
    RenderStepped: [['dt', NUM]]
  };
  const F = (args, ret) => ({ args, ret });
  const LIBS = {
    task: {
      fns: {
        wait: F('seconds?', NUM),
        spawn: F('f, ...'),
        delay: F('seconds, f, ...'),
        defer: F('f, ...'),
        cancel: F('thread')
      }
    },
    UDim2: {
      fns: {
        new: F('xScale, xOffset, yScale, yOffset', V('UDim2')),
        fromScale: F('x, y', V('UDim2')),
        fromOffset: F('x, y', V('UDim2'))
      }
    },
    UDim: { fns: { new: F('scale, offset', V('UDim')) } },
    Color3: {
      fns: {
        fromRGB: F('r, g, b', V('Color3')),
        new: F('r, g, b', V('Color3')),
        fromHex: F('hex', V('Color3')),
        fromHSV: F('h, s, v', V('Color3'))
      }
    },
    Vector2: { fns: { new: F('x, y', V('Vector2')) }, props: { zero: V('Vector2'), one: V('Vector2') } },
    ColorSequence: { fns: { new: F('color0, color1', V('ColorSequence')) } },
    Instance: { fns: { new: F('className, parent?', a => I(GUI.CLS[str(a)] ? str(a) : 'GuiObject')) } },
    TweenInfo: {
      fns: { new: F('time, easingStyle?, easingDirection?, repeatCount?, reverses?, delayTime?', V('TweenInfo')) }
    },
    math: {
      fns: {
        abs: F('x', NUM),
        ceil: F('x', NUM),
        floor: F('x', NUM),
        round: F('x', NUM),
        max: F('...', NUM),
        min: F('...', NUM),
        clamp: F('x, min, max', NUM),
        random: F('m?, n?', NUM),
        sqrt: F('x', NUM),
        sin: F('x', NUM),
        cos: F('x', NUM),
        sign: F('x', NUM)
      },
      props: { pi: NUM, huge: NUM }
    },
    string: {
      fns: {
        format: F('fmt, ...', STR),
        sub: F('s, i, j?', STR),
        len: F('s', NUM),
        upper: F('s', STR),
        lower: F('s', STR),
        find: F('s, pattern', NUM),
        match: F('s, pattern', STR),
        gsub: F('s, pattern, repl', STR),
        rep: F('s, n', STR),
        split: F('s, separator', ARR(STR))
      }
    },
    table: {
      fns: {
        insert: F('t, value'),
        remove: F('t, index?'),
        concat: F('t, separator?', STR),
        sort: F('t, compare?'),
        find: F('t, value', NUM),
        clear: F('t'),
        clone: F('t'),
        unpack: F('t')
      }
    },
    os: { fns: { time: F('', NUM), clock: F('', NUM), date: F('format?', STR) } },
    game: {
      meths: { GetService: F('name', a => (SVC[str(a)] ? LIB(str(a)) : null)) },
      props: { TweenService: LIB('TweenService'), RunService: LIB('RunService'), HttpService: LIB('HttpService') }
    },
    TweenService: { meths: { Create: F('object, tweenInfo, goals', V('Tween')) } },
    RunService: {
      props: { Heartbeat: SIG(EVARG.Heartbeat), RenderStepped: SIG(EVARG.RenderStepped) },
      meths: { IsClient: F('', BOOL), IsStudio: F('', BOOL) }
    },
    HttpService: { meths: { JSONEncode: F('value', STR), JSONDecode: F('json') } },
    Data: {
      props: { Changed: SIG() },
      meths: {
        Get: F('name', STR),
        GetAll: F(''),
        Format: F('text', STR),
        GetPeople: F('', ARR(V('Person'))),
        GetAway: F('kind?', ARR(STR)),
        GetDuty: F('dayOffset?', ARR(V('Duty'))),
        GetNotices: F('', ARR(V('Notice'))),
        GetEvents: F('dayOffset?', ARR(V('Event'))),
        DaysUntil: F('date', NUM),
        Banner: F('text, color?, seconds?'),
        Toast: F('text'),
        Beep: F(''),
        OpenTool: F('name'),
        Card: F('title, body'),
        Css: F('selector, property, value'),
        Hide: F('selector'),
        SetText: F('selector, text'),
        Compare: F('a, op, b', BOOL),
        IsDark: F('', BOOL),
        Theme: F(''),
        Pick: F('light, dark'),
        SetVar: F('name, value')
      }
    }
  };
  const SVC = { TweenService: 1, RunService: 1, HttpService: 1 };
  const VALS = {
    UDim2: {
      props: { X: V('UDim'), Y: V('UDim'), Width: V('UDim'), Height: V('UDim') },
      meths: { Lerp: F('goal, alpha', V('UDim2')) }
    },
    UDim: { props: { Scale: NUM, Offset: NUM } },
    Color3: { props: { R: NUM, G: NUM, B: NUM }, meths: { Lerp: F('goal, alpha', V('Color3')), ToHex: F('', STR) } },
    Vector2: { props: { X: NUM, Y: NUM, Magnitude: NUM } },
    Tween: { props: { Completed: SIG() }, meths: { Play: F(''), Cancel: F(''), Pause: F('') } },
    Connection: { props: { Connected: BOOL }, meths: { Disconnect: F('') } },
    TweenInfo: {
      props: {
        Time: NUM,
        EasingStyle: { k: 'enumitem', ty: 'EasingStyle' },
        EasingDirection: { k: 'enumitem', ty: 'EasingDirection' },
        RepeatCount: NUM,
        Reverses: BOOL,
        DelayTime: NUM
      }
    },
    string: {
      meths: {
        sub: F('i, j?', STR),
        len: F('', NUM),
        upper: F('', STR),
        lower: F('', STR),
        find: F('pattern', NUM),
        match: F('pattern', STR),
        gsub: F('pattern, repl', STR),
        rep: F('n', STR),
        split: F('separator', ARR(STR)),
        format: F('...', STR)
      }
    },
    Person: {
      props: {
        Id: STR,
        Name: STR,
        Rank: STR,
        Category: STR,
        Squad: STR,
        Room: STR,
        Status: STR,
        Discharge: STR,
        Birth: STR
      }
    },
    Duty: { props: { Type: STR, Shift: STR, Names: ARR(STR) } },
    Notice: { props: { Title: STR, Body: STR, Level: STR, Pinned: BOOL } },
    Event: { props: { Type: STR, Title: STR, Start: STR, End: STR, Time: STR, Names: ARR(STR) } }
  };
  const GFN = {
    print: '...',
    warn: '...',
    tostring: 'value',
    tonumber: 'value',
    type: 'value',
    typeof: 'value',
    pairs: 't',
    ipairs: 't',
    pcall: 'f, ...',
    error: 'message',
    select: 'n, ...',
    unpack: 't',
    wait: 'seconds?',
    tick: '',
    assert: 'value, message?'
  };
  const KW = [
    'local',
    'function',
    'end',
    'if',
    'then',
    'else',
    'elseif',
    'for',
    'in',
    'do',
    'while',
    'repeat',
    'until',
    'return',
    'break',
    'continue',
    'and',
    'or',
    'not',
    'nil',
    'true',
    'false'
  ];
  const SNIP = [
    ['function', 'function name()\n\t\nend', '스니펫'],
    ['fori', 'for i = 1, 10 do\n\t\nend', '스니펫: 숫자 for'],
    ['forin', 'for _, v in list do\n\t\nend', '스니펫: 목록 돌기'],
    ['if', 'if cond then\n\t\nend', '스니펫'],
    ['connect', 'script.Parent.MouseButton1Click:Connect(function()\n\t\nend)', '스니펫: 버튼 누름'],
    ['getservice', 'local TweenService = game:GetService("TweenService")', '스니펫: 서비스']
  ];

  /* ---------- 식 해석 ---------- */
  function chainBefore(text) {
    // 커서 앞에서 a.b:c("x").d 꼴을 거꾸로 잘라냄
    let i = text.length,
      depth = 0,
      q = null;
    while (i > 0) {
      const c = text[i - 1];
      if (q) {
        if (c === q && text[i - 2] !== '\\') q = null;
        i--;
        continue;
      }
      if (depth > 0) {
        if (c === '"' || c === "'") q = c;
        else if (c === ')' || c === ']') depth++;
        else if (c === '(' || c === '[') depth--;
        i--;
        continue;
      }
      if (c === ')' || c === ']') {
        depth++;
        i--;
        continue;
      }
      if (/[\w.:]/.test(c)) {
        i--;
        continue;
      }
      break;
    }
    return text.slice(i).replace(/^[.:\d]+/, '');
  }
  function parse(s) {
    // → [{ t:'name'|'dot'|'colon'|'call'|'index', v }]
    const out = [];
    let i = 0;
    const m0 = /^[A-Za-z_]\w*/.exec(s);
    if (!m0) return null;
    out.push({ t: 'name', v: m0[0] });
    i = m0[0].length;
    while (i < s.length) {
      const c = s[i];
      if (c === '.' || c === ':') {
        const m = /^[A-Za-z_]\w*/.exec(s.slice(i + 1));
        if (!m) return null;
        out.push({ t: c === '.' ? 'dot' : 'colon', v: m[0] });
        i += 1 + m[0].length;
      } else if (c === '(' || c === '[') {
        const o = c,
          cl = c === '(' ? ')' : ']';
        let d = 0,
          j = i,
          q = null;
        for (; j < s.length; j++) {
          const x = s[j];
          if (q) {
            if (x === q) q = null;
          } else if (x === '"' || x === "'") q = x;
          else if (x === o) d++;
          else if (x === cl && --d === 0) break;
        }
        if (j >= s.length) return null;
        out.push({ t: c === '(' ? 'call' : 'index', v: s.slice(i + 1, j) });
        i = j + 1;
      } else return null;
    }
    return out;
  }
  function nameType(name, before, depth) {
    if (name === 'script') return I('LocalScript', ctx && ctx.script);
    if (name === 'Enum') return { k: 'enum' };
    if (LIBS[name]) return LIB(name);
    if (depth > 6) return null;
    // 이벤트 콜백 인자 · for 변수 · local — 가장 가까운(뒤쪽) 선언
    let best = null,
      at = -1,
      m;
    const reL = new RegExp(
      '\\blocal\\s+(?:[\\w, ]+,\\s*)?' + name + '\\b(?:\\s*:\\s*[\\w.]+)?\\s*(?:,[\\w, ]+)?=\\s*([^\\n]+)',
      'g'
    );
    while ((m = reL.exec(before))) {
      at = m.index;
      best = { e: m[1].replace(/\s*--.*$/, '').trim(), pre: before.slice(0, m.index) };
    }
    const reF = /\bfor\s+([\w, ]+?)\s+in\s+([^\n]+?)\s+do\b/g;
    while ((m = reF.exec(before))) {
      const vs = m[1].split(',').map(x => x.trim());
      if (vs.includes(name) && m.index > at) {
        at = m.index;
        best = {
          loop: m[2].replace(/^(?:ipairs|pairs)\((.*)\)$/, '$1'),
          idx: vs.indexOf(name) === 0 && vs.length > 1,
          pre: before.slice(0, m.index)
        };
      }
    }
    const reC = /([\w.:()"'\[\] ]+?)\s*:\s*(?:Connect|Once)\s*\(\s*function\s*\(([^)]*)\)/g;
    while ((m = reC.exec(before))) {
      const ps = m[2].split(',').map(x => x.trim().replace(/\s*:.*$/, ''));
      if (ps.includes(name) && m.index > at) {
        at = m.index;
        best = { sig: m[1].trim(), n: ps.indexOf(name), pre: before.slice(0, m.index) };
      }
    }
    if (/\bfor\s+\w+\s*=/.test(before) && new RegExp('\\bfor\\s+' + name + '\\s*=').test(before) && at < 0) return NUM;
    if (!best) return null;
    if (best.e !== undefined) {
      const c = chainBefore(best.e);
      return c && c === best.e
        ? resolve(best.e, best.pre, depth + 1)
        : /^["'`]/.test(best.e)
          ? STR
          : /^-?[\d.]+$/.test(best.e)
            ? NUM
            : /^(true|false)$/.test(best.e)
              ? BOOL
              : /^\{/.test(best.e)
                ? null
                : c
                  ? null
                  : null;
    }
    if (best.loop !== undefined) {
      if (best.idx) return NUM;
      const t = resolve(best.loop.trim(), best.pre, depth + 1);
      return t && t.k === 'arr' ? t.of : null;
    }
    const s = resolve(chainBefore(best.sig), best.pre, depth + 1);
    return s && s.k === 'sig' && s.args[best.n] ? s.args[best.n][1] : null;
  }
  const sigOf = (t, n) => {
    const ev = GUI.EVENTS[n];
    if (!ev) return null;
    const C = GUI.CLS[t.cls];
    return ev === '*' || !C || ev === t.cls || C[ev] ? SIG(EVARG[n]) : null;
  };
  function step(t, s, next) {
    if (!t) return null;
    if (s.t === 'index') return t.k === 'arr' ? t.of : null;
    if (s.t === 'call') return t.k === 'fn' ? (typeof t.ret === 'function' ? t.ret(s.v) : t.ret || null) : null;
    const n = s.v;
    if (t.k === 'inst') {
      if (s.t === 'colon') {
        const m = METH[n];
        return m ? { k: 'fn', ret: a => (m[1] ? m[1](t, a) : null) } : null;
      }
      if (n === 'Parent') {
        const p = t.node && parentOf(t.node);
        return p ? I(p.c, p) : I('GuiObject');
      }
      if (n === 'AbsoluteSize' || n === 'AbsolutePosition') return V('Vector2');
      if (n === 'ClassName') return STR;
      const c = t.node && t.node.k.find(x => x.p.Name === n);
      if (c) return I(c.c, c);
      const p = propsOf(t.cls).find(x => x[0] === n);
      if (p) return PT(p[1]);
      return sigOf(t, n) || (t.node ? null : I('GuiObject'));
    }
    if (t.k === 'lib') {
      const L = LIBS[t.n];
      if (s.t === 'colon') {
        const f = (L.meths || {})[n];
        return f ? { k: 'fn', ret: f.ret } : null;
      }
      if (L.props && L.props[n]) return L.props[n];
      const f = (L.fns || {})[n];
      return f ? { k: 'fn', ret: f.ret } : null;
    }
    if (t.k === 'val') {
      const L = VALS[t.n];
      if (!L) return null;
      if (s.t === 'colon') {
        const f = (L.meths || {})[n];
        return f ? { k: 'fn', ret: f.ret } : null;
      }
      return (L.props || {})[n] || null;
    }
    if (t.k === 'sig')
      return s.t === 'colon'
        ? { k: 'fn', ret: n === 'Wait' ? (t.args[0] ? t.args[0][1] : null) : V('Connection') }
        : null;
    if (t.k === 'enum') return s.t === 'dot' && GUI.ENUMS[n] ? { k: 'enumtype', ty: n } : null;
    if (t.k === 'enumtype') return { k: 'enumitem', ty: t.ty };
    if (t.k === 'enumitem') return n === 'Name' ? STR : null;
    return null;
  }
  function resolve(expr, before, depth) {
    const segs = parse(expr);
    if (!segs) return null;
    let t = nameType(segs[0].v, before, depth || 0);
    if (!t && GFN[segs[0].v] !== undefined)
      t = { k: 'fn', ret: segs[0].v === 'tostring' ? STR : segs[0].v === 'tonumber' ? NUM : null };
    for (let i = 1; i < segs.length && t; i++) t = step(t, segs[i]);
    return t && t.k !== 'fn' ? t : null;
  }

  /* ---------- 목록 ---------- */
  const it = (label, detail, insert, kind) => ({
    label,
    detail: detail || '',
    insert: insert === undefined ? label : insert,
    kind: kind || ''
  });
  const fnItem = (n, f, kind) =>
    it(
      n,
      `(${f.args || ''})${typeof f.ret === 'object' && f.ret ? ' → ' + TN(f.ret) : ''}`,
      n + '(' + (f.args ? '' : ')'),
      kind || '함수'
    );
  function members(t, colon) {
    const o = [];
    if (t.k === 'inst') {
      if (colon) {
        Object.keys(METH).forEach(n => o.push(fnItem(n, { args: METH[n][0] }, '메서드')));
        if (t.cls === 'TextBox')
          ['CaptureFocus', 'ReleaseFocus'].forEach(n => o.push(fnItem(n, { args: '' }, '메서드')));
        return o;
      }
      if (t.node)
        t.node.k.forEach(c =>
          o.push(it(c.p.Name, c.c, /^[A-Za-z_]\w*$/.test(c.p.Name) ? c.p.Name : undefined, '자식'))
        );
      o.push(it('Parent', 'Instance', 'Parent', '속성'));
      propsOf(t.cls).forEach(([n, ty]) => o.push(it(n, TN(PT(ty)), n, '속성')));
      if (!GUI.CLS[t.cls] || GUI.CLS[t.cls].go)
        ['AbsoluteSize', 'AbsolutePosition'].forEach(n => o.push(it(n, 'Vector2', n, '속성')));
      o.push(it('ClassName', 'string', 'ClassName', '속성'));
      Object.keys(GUI.EVENTS).forEach(n => {
        if (sigOf(t, n)) o.push(it(n, (EVARG[n] || []).map(a => a[0]).join(', '), n, '이벤트'));
      });
    } else if (t.k === 'lib' || t.k === 'val') {
      const L = t.k === 'lib' ? LIBS[t.n] : VALS[t.n];
      if (!L) return o;
      if (colon) Object.entries(L.meths || {}).forEach(([n, f]) => o.push(fnItem(n, f, '메서드')));
      else {
        Object.entries(L.props || {}).forEach(([n, ty]) =>
          o.push(it(n, TN(ty), n, ty.k === 'sig' ? '이벤트' : '속성'))
        );
        Object.entries(L.fns || {}).forEach(([n, f]) => o.push(fnItem(n, f)));
      }
    } else if (t.k === 'sig') {
      if (colon) {
        const a = t.args.map(x => x[0]).join(', ');
        o.push(
          it('Connect', '(function)', `Connect(function(${a})\n\t\nend)`, '메서드'),
          it('Once', '(function)', `Once(function(${a})\n\t\nend)`, '메서드'),
          it('Wait', '()', 'Wait()', '메서드')
        );
      }
    } else if (t.k === 'enum') {
      if (!colon) Object.keys(GUI.ENUMS).forEach(n => o.push(it(n, 'Enum', n, 'Enum')));
    } else if (t.k === 'enumtype') {
      if (!colon) GUI.ENUMS[t.ty].forEach(n => o.push(it(n, 'Enum.' + t.ty, n, 'Enum')));
    } else if (t.k === 'enumitem') {
      if (!colon) o.push(it('Name', 'string', 'Name', '속성'));
    }
    return o;
  }
  function locals(before) {
    const s = new Set();
    let m;
    const a = /\blocal\s+(?:function\s+)?([\w, ]+)/g;
    while ((m = a.exec(before)))
      m[1].split(',').forEach(x => {
        x = x.trim();
        if (/^[A-Za-z_]\w*$/.test(x)) s.add(x);
      });
    const b = /\bfunction\s*[\w.:]*\(([^)]*)\)/g;
    while ((m = b.exec(before)))
      m[1].split(',').forEach(x => {
        x = x.trim().replace(/\s*:.*$/, '');
        if (/^[A-Za-z_]\w*$/.test(x)) s.add(x);
      });
    const c = /\bfor\s+([\w, ]+?)\s+(?:in|=)/g;
    while ((m = c.exec(before)))
      m[1].split(',').forEach(x => {
        x = x.trim();
        if (x) s.add(x);
      });
    return [...s];
  }
  /** 커서 앞 글 → { from(바꿀 글자 수), items } 또는 null */
  function complete(before, explicit) {
    const line = before.slice(before.lastIndexOf('\n') + 1),
      nostr = line.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""');
    if (/--/.test(nostr)) return null;
    // 1) 문자열 안
    const sm =
      /([\w.:()"'\[\] ]*?)\s*[:.]\s*(GetService|WaitForChild|FindFirstChild|FindFirstChildOfClass|FindFirstChildWhichIsA|IsA|new|GetPropertyChangedSignal|Get|GetAway|OpenTool)\s*\(\s*(["'])([^"']*)$/.exec(
        line
      );
    if (sm) {
      const [, obj, fn, , typed] = sm,
        S = (names, d) => ({ from: typed.length, items: names.map(n => it(n, d, n, '')) });
      if (fn === 'GetService') return S(Object.keys(SVC), '서비스');
      if (fn === 'new' && /Instance\s*$/.test(obj))
        return S(
          Object.keys(GUI.CLS).filter(c => c !== 'ScreenGui'),
          '클래스'
        );
      if (/^(IsA|FindFirstChildOfClass|FindFirstChildWhichIsA)$/.test(fn))
        return S(Object.keys(GUI.CLS).concat(['GuiObject', 'GuiButton']), '클래스');
      if (/Data\s*$/.test(obj)) {
        if (fn === 'Get') return S(Object.keys(CC.vars(CC.load())), '자료 값');
        if (fn === 'GetAway') return S(CC.AWAY, '출타 종류');
        if (fn === 'OpenTool') return S(['calc', 'myduty', 'dday', 'my', 'pick', 'timer', 'memo'], '편의 기능');
        return null;
      }
      const head = before.slice(0, before.length - line.length) + obj,
        e = chainBefore(head),
        self = e && resolve(e, head.slice(0, head.length - e.length));
      if (self && self.k === 'inst')
        return fn === 'GetPropertyChangedSignal'
          ? S(
              propsOf(self.cls).map(p => p[0]),
              '속성'
            )
          : self.node
            ? { from: typed.length, items: self.node.k.map(c => it(c.p.Name, c.c)) }
            : null;
      return null;
    }
    if ((nostr.match(/["']/g) || []).length % 2) return null; // 그 밖의 문자열 안
    // 2) 멤버
    const mm = /([.:])\s*([A-Za-z_]\w*)?$/.exec(line);
    if (
      mm &&
      !/\.\.$/.test(line.slice(0, line.length - mm[0].length + 1)) &&
      !/\d\.$/.test(line.slice(0, line.length - (mm[2] || '').length))
    ) {
      const typed = mm[2] || '',
        head = before.slice(0, before.length - mm[0].length),
        e = chainBefore(head);
      if (!e) return null;
      const t = resolve(e, head.slice(0, head.length - e.length));
      if (!t) return null;
      const items = members(t, mm[1] === ':');
      return items.length ? { from: typed.length, items } : null;
    }
    // 3) 이름
    const w = /[A-Za-z_]\w*$/.exec(line);
    if (!w && !explicit) return null;
    const typed = w ? w[0] : '',
      pre = before.slice(0, before.length - typed.length),
      items = [];
    locals(pre).forEach(n => items.push(it(n, TN(resolve(n, pre)), n, '변수')));
    items.push(it('script', 'LocalScript', 'script', '변수'), it('Enum', 'Enum', 'Enum', '변수'));
    Object.keys(LIBS).forEach(n => {
      if (!SVC[n]) items.push(it(n, '라이브러리', n, '라이브러리'));
    });
    Object.entries(GFN).forEach(([n, a]) => items.push(it(n, `(${a})`, n + '(' + (a ? '' : ')'), '함수')));
    KW.forEach(n => items.push(it(n, '', n, '키워드')));
    SNIP.forEach(([n, body, d]) => items.push(it(n, d, body, '스니펫')));
    return { from: typed.length, items };
  }

  /* ---------- 창 ---------- */
  let pop = null,
    cur = 0,
    list = [],
    from = 0,
    ta = null;
  function caret(t) {
    // 커서의 화면 좌표
    const d = document.createElement('div'),
      cs = getComputedStyle(t);
    ['fontFamily', 'fontSize', 'lineHeight', 'padding', 'border', 'tabSize', 'letterSpacing'].forEach(
      k => (d.style[k] = cs[k])
    );
    Object.assign(d.style, {
      position: 'absolute',
      visibility: 'hidden',
      whiteSpace: 'pre',
      left: '-9999px',
      top: '0'
    });
    d.textContent = t.value.slice(0, t.selectionStart);
    const s = document.createElement('span');
    s.textContent = '.';
    d.append(s);
    document.body.append(d);
    const r = t.getBoundingClientRect(),
      x = r.left + s.offsetLeft - t.scrollLeft,
      y = r.top + s.offsetTop - t.scrollTop + parseFloat(cs.lineHeight || 18);
    d.remove();
    return { x, y };
  }
  function close() {
    if (pop) {
      pop.remove();
      pop = null;
    }
    list = [];
  }
  function draw() {
    pop.innerHTML = list
      .map(
        (x, i) =>
          `<div class="lc-i ${i === cur ? 'on' : ''}" data-i="${i}"><b class="k-${x.kind}">${x.kind ? x.kind[0] : '·'}</b><span>${CC.esc(x.label)}</span><small>${CC.esc(x.detail)}</small></div>`
      )
      .join('');
    const on = pop.querySelector('.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function update(t, explicit) {
    ta = t;
    if (t.selectionStart !== t.selectionEnd) return close();
    let r = null;
    try {
      r = complete(t.value.slice(0, t.selectionStart), explicit);
    } catch (e) {
      r = null;
    }
    if (!r) return close();
    const typed = t.value.slice(t.selectionStart - r.from, t.selectionStart).toLowerCase(),
      seen = new Set();
    let a = r.items.filter(x => {
      if (seen.has(x.label)) return false;
      seen.add(x.label);
      return true;
    });
    a = a
      .filter(x => x.label.toLowerCase().startsWith(typed))
      .concat(
        typed ? a.filter(x => !x.label.toLowerCase().startsWith(typed) && x.label.toLowerCase().includes(typed)) : []
      );
    if (
      !a.length ||
      (a.length === 1 &&
        a[0].label === t.value.slice(t.selectionStart - r.from, t.selectionStart) &&
        a[0].insert === a[0].label)
    )
      return close();
    list = a.slice(0, 60);
    from = r.from;
    cur = 0;
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'lc';
      document.body.append(pop);
      pop.addEventListener('mousedown', e => {
        e.preventDefault();
        const x = e.target.closest('[data-i]');
        if (x) {
          cur = +x.dataset.i;
          accept();
        }
      });
    }
    const c = caret(t);
    pop.style.left = Math.min(c.x, innerWidth - 330) + 'px';
    pop.style.top = (c.y + 240 > innerHeight ? c.y - 250 : c.y + 2) + 'px';
    draw();
  }
  function accept() {
    const x = list[cur];
    if (!x || !ta) return;
    const p = ta.selectionStart,
      line = ta.value.slice(ta.value.lastIndexOf('\n', p - 1) + 1, p),
      ind = /^\s*/.exec(line)[0];
    const txt = x.insert.replace(/\n/g, '\n' + ind),
      hole = txt.indexOf('\n' + ind + '\t\n');
    ta.setRangeText(txt, p - from, p, 'end');
    if (hole >= 0) {
      const q = p - from + hole + ind.length + 2;
      ta.setSelectionRange(q, q);
    }
    close();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (/[.:(]$/.test(txt) || /\("$/.test(txt)) update(ta);
  }
  /** keydown — 처리했으면 true */
  function key(e) {
    if (e.key === ' ' && e.ctrlKey) {
      e.preventDefault();
      update(e.target, true);
      return true;
    }
    if (!pop) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      cur = (cur + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length;
      draw();
      return true;
    }
    if ((e.key === 'Enter' && !e.ctrlKey) || e.key === 'Tab') {
      e.preventDefault();
      accept();
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return true;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') close();
    return false;
  }
  addEventListener('scroll', () => close(), true);
  addEventListener('blur', () => close(), true);
  /* Enter: 들여쓰기 유지, 블록을 여는 줄(then · do · function …) 뒤에서는 한 단계 더 넣고 짝이 안 맞으면 end 를 붙인다 */
  function enter(t) {
    const v = t.value,
      a = t.selectionStart,
      ls = v.lastIndexOf('\n', a - 1) + 1,
      line = v.slice(ls, a),
      ind = /^\s*/.exec(line)[0],
      code = line
        .replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""')
        .replace(/--.*$/, '')
        .trimEnd();
    const opens =
        /\b(then|do|else|repeat)$/.test(code) ||
        /\bfunction\b[^)]*\)$/.test(code) ||
        /\bfunction\s*\([^)]*\)$/.test(code),
      braces = /[{(\[]$/.test(code);
    if (!opens && !braces) {
      t.setRangeText('\n' + ind, a, t.selectionEnd, 'end');
      return;
    }
    let tail = '';
    if (opens && !/\belse$/.test(code)) {
      const all = v.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""').replace(/--[^\n]*/g, ''),
        n = (all.match(/\b(function|if|do|repeat)\b/g) || []).length - (all.match(/\b(end|until)\b/g) || []).length;
      const rest = v.slice(a).split('\n')[0].trim();
      if (n > 0 && !rest)
        tail =
          '\n' + ind + (/\brepeat$/.test(code) ? 'until ' : 'end' + (/\(\s*function\b[^)]*\)$/.test(code) ? ')' : ''));
    }
    t.setRangeText('\n' + ind + '\t' + tail, a, t.selectionEnd, 'end');
    const q = a + 1 + ind.length + 1;
    t.setSelectionRange(q, q);
  }
  return {
    LIBS,
    update,
    key,
    close,
    enter,
    setContext: c => {
      ctx = c;
    },
    complete,
    resolve,
    _type: b => {
      const e = chainBefore(b);
      return TN(resolve(e, b.slice(0, b.length - e.length)));
    }
  };
})();

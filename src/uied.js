/* UI 에디터 (rbxe 스튜디오식)
   - 캔버스에서 눌러 고르고, 끌어 옮기고, 8방향 손잡이로 크기 조절. 맞춤선 스냅 (Alt = 끔), 방향키 1px (Shift 10px)
   - 탐색기(개체 트리) · 속성 창 · UI 도구(정렬 · Scale↔Offset · 가운데) · 실행 취소 · 테스트(▶)로 LocalScript 실행 */
const UE = (() => {
  const { esc } = CC,
    $ = s => document.querySelector(s),
    clone = o => JSON.parse(JSON.stringify(o));
  let g = null,
    sel = [],
    M = null,
    play = false,
    hist = [],
    redo = [],
    logs = [],
    k = 1,
    clip = null,
    pend = null,
    onChange = () => {};
  const KO = {
    Name: '이름',
    Visible: '보이기',
    BackgroundColor3: '배경색',
    BackgroundTransparency: '배경 투명도',
    BorderSizePixel: '외곽선 두께',
    BorderColor3: '외곽선 색',
    Rotation: '회전',
    ZIndex: '앞뒤 순서',
    ClipsDescendants: '넘치면 자르기',
    Position: '위치',
    Size: '크기',
    AnchorPoint: '기준점',
    LayoutOrder: '줄 순서',
    Text: '글자',
    TextColor3: '글자색',
    TextSize: '글자 크기',
    Font: '글꼴 굵기',
    FontFace: '글꼴',
    TextScaled: '크기 자동 맞춤',
    TextWrapped: '줄바꿈',
    TextXAlignment: '가로 정렬',
    TextYAlignment: '세로 정렬',
    TextTransparency: '글자 투명도',
    Image: '그림',
    ImageColor3: '그림 색',
    ImageTransparency: '그림 투명도',
    ScaleType: '맞춤 방식',
    AutoButtonColor: '누름 효과',
    PlaceholderText: '안내 글',
    MultiLine: '여러 줄',
    ClearTextOnFocus: '누르면 비우기',
    CanvasSize: '안쪽 크기',
    CornerRadius: '둥글기',
    Color: '색',
    Thickness: '두께',
    Transparency: '투명도',
    PaddingTop: '위 여백',
    PaddingBottom: '아래 여백',
    PaddingLeft: '왼쪽 여백',
    PaddingRight: '오른쪽 여백',
    FillDirection: '방향',
    Padding: '간격',
    HorizontalAlignment: '가로 정렬',
    VerticalAlignment: '세로 정렬',
    SortOrder: '정렬 기준',
    Enabled: '켜기',
    AutomaticSize: '내용에 맞춰 크기',
    LineHeight: '줄 간격',
    TextTruncate: '넘치면 … 표시',
    RichText: '서식 글자 (<b> 등)',
    TextStrokeColor3: '글자 외곽선 색',
    TextStrokeTransparency: '글자 외곽선 투명도',
    TextEditable: '고칠 수 있게',
    AutomaticCanvasSize: '안쪽 크기 자동',
    ScrollingDirection: '스크롤 방향',
    ScrollBarThickness: '스크롤 막대 두께',
    GroupTransparency: '묶음 투명도',
    Wraps: '넘치면 다음 줄로',
    HorizontalFlex: '가로 채우기',
    VerticalFlex: '세로 채우기',
    CellSize: '칸 크기',
    CellPadding: '칸 간격',
    FillDirectionMaxCells: '한 줄 최대 칸 (0 = 자동)',
    CurrentIndex: '지금 쪽 (0 부터)',
    Circular: '끝에서 처음으로',
    FlexMode: '늘어남 방식',
    GrowRatio: '늘어나는 비율',
    ShrinkRatio: '줄어드는 비율',
    AspectRatio: '가로 ÷ 세로 비율',
    DominantAxis: '기준 축',
    MinSize: '최소 크기 (0 = 없음)',
    MaxSize: '최대 크기 (0 = 없음)',
    MinTextSize: '최소 글자 크기',
    MaxTextSize: '최대 글자 크기',
    Scale: '배율',
    Disabled: '끄기',
    RunOn: '언제 실행',
    At: '시각'
  };
  const ENKO = { Load: '관제 화면이 열릴 때', Minute: '매 분마다', Time: '정해진 시각에', Data: '자료가 바뀔 때마다' };
  const ICON = {
    ScreenGui: 'app-window',
    Frame: 'square',
    TextLabel: 'type',
    TextButton: 'mouse-pointer-click',
    TextBox: 'text-cursor-input',
    ImageLabel: 'image',
    ImageButton: 'image',
    ScrollingFrame: 'panel-top',
    UICorner: 'squircle',
    UIStroke: 'square-dashed-bottom',
    UIPadding: 'space',
    UIListLayout: 'rows-3',
    UIGradient: 'blend',
    CanvasGroup: 'layers',
    UIGridLayout: 'layout-grid',
    UIPageLayout: 'book-open',
    UIFlexItem: 'align-horizontal-justify-center',
    UIAspectRatioConstraint: 'maximize-2',
    UISizeConstraint: 'minimize-2',
    UITextSizeConstraint: 'type',
    UIScale: 'sliders-horizontal',
    UIDragDetector: 'target',
    LocalScript: 'file-code',
    BlockScript: 'blocks'
  };
  const GREEN = [61, 90, 42];
  const NEW = {
    Frame: () => ({
      p: { Size: [0, 220, 0, 130] },
      k: [
        { c: 'UICorner', p: { CornerRadius: [0, 10] } },
        { c: 'UIStroke', p: { Color: [214, 217, 207] } }
      ]
    }),
    TextLabel: () => ({ p: { Text: '글자', Size: [0, 200, 0, 40], BackgroundTransparency: 1, TextSize: 20 } }),
    TextButton: () => ({
      p: {
        Text: '버튼',
        Size: [0, 140, 0, 44],
        BackgroundColor3: GREEN,
        TextColor3: [255, 255, 255],
        Font: 'GothamBold'
      },
      k: [{ c: 'UICorner', p: { CornerRadius: [0, 8] } }]
    }),
    TextBox: () => ({
      p: { Text: '', PlaceholderText: '입력', Size: [0, 200, 0, 40], TextXAlignment: 'Left' },
      k: [
        { c: 'UICorner', p: { CornerRadius: [0, 6] } },
        { c: 'UIStroke', p: { Color: [190, 196, 184] } }
      ]
    }),
    ImageLabel: () => ({
      p: { Image: 'icon:shield', Size: [0, 64, 0, 64], BackgroundTransparency: 1, ImageColor3: GREEN }
    }),
    ScrollingFrame: () => ({ p: { Size: [0, 240, 0, 160], BackgroundColor3: [246, 247, 243] } }),
    ImageButton: () => ({
      p: { Image: 'icon:star', Size: [0, 56, 0, 56], BackgroundTransparency: 1, ImageColor3: GREEN }
    }),
    UICorner: () => ({}),
    UIStroke: () => ({}),
    UIGradient: () => ({}),
    CanvasGroup: () => ({ p: { Size: [0, 220, 0, 130], BackgroundTransparency: 1 } }),
    UIGridLayout: () => ({}),
    UIPageLayout: () => ({}),
    UIFlexItem: () => ({}),
    UIAspectRatioConstraint: () => ({}),
    UISizeConstraint: () => ({}),
    UITextSizeConstraint: () => ({}),
    UIScale: () => ({}),
    UIDragDetector: () => ({}),
    UIListLayout: () => ({ p: { Padding: [0, 6] } }),
    UIPadding: () => ({
      p: { PaddingTop: [0, 10], PaddingBottom: [0, 10], PaddingLeft: [0, 10], PaddingRight: [0, 10] }
    }),
    LocalScript: par => ({
      p: {
        Source:
          par && GUI.CLS[par.c].button
            ? '-- script.Parent 는 이 스크립트가 들어 있는 개체(버튼)입니다\nlocal button = script.Parent\n\nbutton.MouseButton1Click:Connect(function()\n\tbutton.Text = "눌렀습니다"\n\tData:Toast("현재원 {현재원}명")\nend)\n'
            : '-- script.Parent 는 이 스크립트가 들어 있는 개체입니다\nlocal parent = script.Parent\n\nprint("현재원", Data:Get("현재원"))\n'
      }
    })
  };
  NEW.BlockScript = () => ({ p: { Trig: { type: 'load', at: '' }, Blocks: [] } });
  const isScr = n => !!n && (n.c === 'LocalScript' || n.c === 'BlockScript');
  const each = (n, f, par) => {
    f(n, par);
    (n.k || []).forEach(c => each(c, f, n));
  };
  const fix = n =>
    each(n, x => {
      if (!x.id) x.id = CC.uid();
      x.p = x.p || {};
      x.k = x.k || [];
      if (!x.p.Name) x.p.Name = x.c;
      if (x.c === 'BlockScript') {
        x.p.Trig = x.p.Trig || { type: 'load', at: '' };
        x.p.Blocks = x.p.Blocks || [];
      }
    });
  const find = (id, n, par) => {
    n = n || g.def;
    if (n.id === id) return { n, par: par || null };
    for (const c of n.k) {
      const r = find(id, c, n);
      if (r) return r;
    }
    return null;
  };
  const node = id => (find(id) || {}).n,
    prim = () => node(sel[sel.length - 1]);
  const isGo = n => !!(n && GUI.CLS[n.c].go),
    isBox = n => !!n && (n.c === 'ScreenGui' || isGo(n));
  const inside = (a, id) => {
    let r = false;
    each(a, x => {
      if (x.id === id) r = true;
    });
    return r;
  };
  const gv = (n, p) => (p in n.p ? n.p[p] : GUI.DEF[n.c][p]);
  const inLayout = id => {
    const f = find(id);
    return !!(f && f.par && f.par.k.some(c => c.c === 'UIListLayout' || c.c === 'UIGridLayout'));
  };

  /* ---------- 바꾸기 · 되돌리기 ---------- */
  function mut(fn) {
    hist.push(JSON.stringify(g.def));
    if (hist.length > 80) hist.shift();
    redo = [];
    fn();
    sel = sel.filter(node);
    changed(true);
  }
  function changed(full) {
    onChange();
    if (full) {
      if (prim() && prim().c === 'BlockScript' && !play) main();
      else mountNow();
      tree();
      props();
      bar();
    }
    ov();
  }
  function undo(dir) {
    const a = dir ? redo : hist,
      b = dir ? hist : redo;
    if (!a.length) return;
    b.push(JSON.stringify(g.def));
    g.def = JSON.parse(a.pop());
    sel = sel.filter(node);
    changed(true);
  }

  /* ---------- 화면 ---------- */
  function open(gui, cb) {
    const same = g && g.id === gui.id;
    g = gui;
    onChange = cb;
    fix(g.def);
    if (!same) {
      sel = [];
      hist = [];
      redo = [];
      logs = [];
      play = false;
    }
    sel = sel.filter(node);
    draw();
  }
  function close() {
    if (M) {
      M.destroy();
      M = null;
    }
    g = null;
  }
  const log = (lv, m) => {
    logs.push([lv, m]);
    if (logs.length > 200) logs.shift();
    out();
  };
  function draw() {
    const A = (c, t) => `<button class="sm" data-ue="add" data-c="${c}" title="${c}">${CC.icon(ICON[c])} ${t}</button>`;
    $('#mid').innerHTML =
      `<div class="hat ue-hat"><input type="text" id="ue-name" value="${esc(g.name)}" style="width:150px"><select id="ue-place"><option value="widget" ${g.place === 'widget' ? 'selected' : ''}>위젯으로 표시</option><option value="screen" ${g.place !== 'widget' ? 'selected' : ''}>화면 전체 위에 표시</option></select>
<label style="font-weight:400"><input type="checkbox" id="ue-on" ${g.on ? 'checked' : ''}> 관제에 표시</label><span class="sp"></span><span style="font-weight:400;font-size:12px">미리보기</span><input type="number" id="ue-w" value="${g.w || 480}" style="width:64px">×<input type="number" id="ue-h" value="${g.h || 360}" style="width:64px"></div>
<div class="ue-bar" id="ue-bar"></div>
<div class="ue-pal">${A('Frame', '상자')}${A('TextLabel', '글자')}${A('TextButton', '버튼')}${A('TextBox', '입력칸')}${A('ImageLabel', '그림')}${A('ScrollingFrame', '스크롤 상자')}${A('ImageButton', '그림 버튼')}${A('CanvasGroup', '묶음 상자')}<i></i>${A('UICorner', '둥근 모서리')}${A('UIStroke', '테두리')}${A('UIPadding', '안쪽 여백')}${A('UIListLayout', '줄 세우기')}${A('UIGradient', '그라데이션')}<i></i>${A('UIGridLayout', '바둑판 배치')}${A('UIPageLayout', '쪽 넘기기')}${A('UIFlexItem', '늘어남 설정')}${A('UIAspectRatioConstraint', '비율 고정')}${A('UISizeConstraint', '크기 제한')}${A('UITextSizeConstraint', '글자 크기 제한')}${A('UIScale', '확대 · 축소')}${A('UIDragDetector', '끌어 옮기기')}<i></i>${A('LocalScript', '스크립트')}${A('BlockScript', '블록 스크립트')}</div>
<div id="ue-main"></div><div class="ue-out" id="ue-out"></div>`;
    $('#right').innerHTML = `<h4 style="margin-top:0">속성</h4><div id="ue-props"></div>`;
    bar();
    main();
    tree();
    props();
    out();
  }
  function bar() {
    const el = $('#ue-bar');
    if (!el) return;
    el.innerHTML = `<button class="sm ${play ? 'bad' : 'pri'}" data-ue="play">${CC.icon(play ? 'circle-stop' : 'play')} ${play ? '정지' : '테스트'}</button><i></i>
<button class="sm" data-ue="undo" ${hist.length ? '' : 'disabled'} title="Ctrl+Z">${CC.icon('undo-2')} 되돌리기</button><button class="sm" data-ue="redo" ${redo.length ? '' : 'disabled'} title="Ctrl+Y">${CC.icon('redo-2')} 다시</button><i></i>
<button class="sm" data-ue="dup" title="Ctrl+D">${CC.icon('copy')} 복제</button><button class="sm bad" data-ue="del" title="Delete">${CC.icon('trash-2')} 삭제</button><i></i><button class="sm ${GUI.isDark() ? 'pri' : ''}" data-ue="dark" title="어두운 화면에서 어떻게 보이는지 미리 봅니다 (화면의 AutoDark · 개체의 KeepColor 속성)">${CC.icon('moon')} 다크 미리보기</button><button class="sm" data-ue="tools">${CC.icon('align-horizontal-justify-center')} UI 도구</button>`;
  }
  function out() {
    const el = $('#ue-out');
    if (!el) return;
    el.innerHTML = logs.length
      ? logs
          .map(([lv, m]) => `<div class="${lv === 'error' ? 'badc' : lv === 'warn' ? 'warnc' : ''}">${esc(m)}</div>`)
          .join('')
      : '<span class="dim">출력 — 테스트 중 print · 오류가 여기에 나옵니다</span>';
    el.scrollTop = 1e9;
  }
  function main() {
    const el = $('#ue-main'),
      p = prim();
    if (!el) return;
    if (p && p.c === 'LocalScript' && !play) {
      if (M) {
        M.destroy();
        M = null;
      }
      el.innerHTML = `<div class="row" style="margin:6px 0"><button class="sm" data-ue="back">${CC.icon('chevron-left')} 화면으로</button><b>${esc(path(p.id))}</b><span class="sp"></span><button class="sm" data-ue="send">관제에서 지금 실행</button><button class="sm" data-ue="check">${CC.icon('circle-check')} 문법 검사</button></div>
<div class="code ue-code"><pre id="ln"></pre><textarea id="code" spellcheck="false">${esc(p.p.Source || '')}</textarea></div><div id="msg" class="dim">Luau · 자동완성: 치면 뜨고 Enter/Tab 으로 고름 (Ctrl+Space) · Ctrl+Enter: 테스트</div>`;
      GUI.engine()
        .then(() => lint())
        .catch(() => {});
      return 'code';
    }
    if (p && p.c === 'BlockScript' && !play) {
      if (M) {
        M.destroy();
        M = null;
      }
      el.innerHTML =
        `<div class="row" style="margin:6px 0"><button class="sm" data-ue="back">${CC.icon('chevron-left')} 화면으로</button><b>${esc(path(p.id))}</b><span class="sp"></span><button class="sm" data-ue="send">관제에서 지금 실행</button></div>` +
        api.blockView(p);
      return 'block';
    }
    el.innerHTML = `<div class="ue-wrap" id="ue-wrap"><div class="ue-stage ${g.place === 'widget' ? '' : 'scr'} ${GUI.isDark() ? 'ue-dark' : ''}" id="ue-stage"></div><div class="ue-ov" id="ue-ov"></div></div>`;
    mountNow();
  }
  const path = id => {
    const r = [];
    (function f(n, a) {
      if (n.id === id) {
        r.push(...a, n.p.Name);
        return true;
      }
      return n.k.some(c => f(c, a.concat(n.p.Name)));
    })(g.def, []);
    return r.join('.');
  };
  function mountNow() {
    const st = $('#ue-stage');
    if (!st) {
      if (!$('#code') && !(prim() && prim().c === 'BlockScript')) main();
      return;
    }
    if (M) M.destroy();
    st.innerHTML = '';
    const w = g.w || 480,
      h = g.h || 360,
      wr = $('#ue-wrap');
    k = Math.min(1, (wr.clientWidth - 24) / w, (wr.clientHeight - 24) / h);
    if (!(k > 0)) k = 1;
    Object.assign(st.style, {
      width: w + 'px',
      height: h + 'px',
      transform: `scale(${k})`,
      left: Math.max(12, (wr.clientWidth - w * k) / 2) + 'px',
      top: Math.max(12, (wr.clientHeight - h * k) / 2) + 'px'
    });
    M = GUI.mount(st, g.def, { edit: !play, tpl: s => CC.tpl(s, CC.vars(CC.load())), log });
    st.classList.toggle('play', play);
    if (play) GUI.run(M, true);
    ov();
  }
  const instOf = id => M && M.find(id);
  function rect(id) {
    const i = instOf(id),
      st = $('#ue-stage');
    if (!i || !i.el || !st) return null;
    const r = i.el.getBoundingClientRect(),
      s = st.getBoundingClientRect();
    return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
  }
  const union = rs => {
    rs = rs.filter(Boolean);
    if (!rs.length) return null;
    const x0 = Math.min(...rs.map(r => r.x)),
      y0 = Math.min(...rs.map(r => r.y));
    return { x: x0, y: y0, w: Math.max(...rs.map(r => r.x + r.w)) - x0, h: Math.max(...rs.map(r => r.y + r.h)) - y0 };
  };
  /* 선택 상자 · 손잡이 · 맞춤선 */
  function ov(lines, label) {
    const o = $('#ue-ov'),
      st = $('#ue-stage');
    if (!o || !st) return;
    if (play) {
      o.innerHTML = '';
      return;
    }
    const wr = $('#ue-wrap').getBoundingClientRect(),
      s = st.getBoundingClientRect(),
      ox = s.left - wr.left,
      oy = s.top - wr.top,
      P = r => `left:${r.x * k + ox}px;top:${r.y * k + oy}px;width:${r.w * k}px;height:${r.h * k}px`;
    const ids = sel.filter(id => isGo(node(id))),
      rs = ids.map(rect),
      u = union(rs);
    let h = '';
    if (ids.length > 1)
      rs.forEach(r => {
        if (r) h += `<div class="ue-sel sub" style="${P(r)}"></div>`;
      });
    if (u)
      h += `<div class="ue-sel" style="${P(u)}">${ids.length === 1 ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(d => `<i class="h-${d}" data-h="${d}"></i>`).join('') : ''}</div>`;
    (lines || []).forEach(l => {
      h +=
        l.x !== undefined
          ? `<div class="ue-line" style="left:${l.x * k + ox}px;top:${l.a * k + oy}px;height:${(l.b - l.a) * k}px;width:1px"></div>`
          : `<div class="ue-line" style="top:${l.y * k + oy}px;left:${l.a * k + ox}px;width:${(l.b - l.a) * k}px;height:1px"></div>`;
    });
    if (label && u)
      h += `<div class="ue-lab" style="left:${u.x * k + ox}px;top:${(u.y + u.h) * k + oy + 6}px">${label}</div>`;
    o.innerHTML = h;
  }

  /* ---------- 끌어 옮기기 · 크기 조절 (rbxe guiMath 방식) ---------- */
  const scaleOnly = (s, o) => s !== 0 && o === 0,
    r4 = n => Math.round(n * 10000) / 10000;
  const addPx = (s, o, d, ref) => (scaleOnly(s, o) && ref > 0 ? [r4(s + d / ref), o] : [s, Math.round(o + d)]);
  function ctx(id) {
    // 부모 안쪽 크기
    const f = find(id),
      pi = f.par && instOf(f.par.id);
    if (!pi || f.par.c === 'ScreenGui') return { pw: g.w || 480, ph: g.h || 360 };
    const cs = getComputedStyle(pi.el);
    return {
      pw: pi.el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      ph: pi.el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
    };
  }
  function targets(ids) {
    const f = find(ids[ids.length - 1]),
      pr = f.par && f.par.c !== 'ScreenGui' ? rect(f.par.id) : { x: 0, y: 0, w: g.w || 480, h: g.h || 360 },
      xs = [],
      ys = [];
    const add = (r, c) => {
      if (!r) return;
      xs.push({ v: r.x, a: r.y, b: r.y + r.h }, { v: r.x + r.w, a: r.y, b: r.y + r.h });
      ys.push({ v: r.y, a: r.x, b: r.x + r.w }, { v: r.y + r.h, a: r.x, b: r.x + r.w });
      if (c) {
        xs.push({ v: r.x + r.w / 2, a: r.y, b: r.y + r.h });
        ys.push({ v: r.y + r.h / 2, a: r.x, b: r.x + r.w });
      }
    };
    add(pr, true);
    (f.par ? f.par.k : []).forEach(c => {
      if (isGo(c) && !ids.includes(c.id)) add(rect(c.id), true);
    });
    return { xs, ys };
  }
  function snap(edges, tg, thr) {
    let best = null;
    edges.forEach(e =>
      tg.forEach(t => {
        const d = t.v - e;
        if (Math.abs(d) <= thr && (best === null || Math.abs(d) < Math.abs(best))) best = d;
      })
    );
    if (best === null) return { d: 0, hits: [] };
    return { d: best, hits: tg.filter(t => edges.some(e => Math.abs(e + best - t.v) < 0.5)) };
  }
  const movable = () =>
    sel.filter(id => isGo(node(id)) && !inLayout(id) && !sel.some(o => o !== id && inside(node(o), id)));
  function setLive(n, p, v) {
    n.p[p] = v;
    const i = instOf(n.id);
    if (i) GUI.set(i, p, v);
  }
  function dragMove(e) {
    const ids = movable();
    if (!ids.length) return;
    const its = ids.map(id =>
        Object.assign({ n: node(id), pos: gv(node(id), 'Position').slice(), r: rect(id) }, ctx(id))
      ),
      u = union(its.map(i => i.r)),
      tg = targets(ids),
      sx = e.clientX,
      sy = e.clientY,
      snap0 = JSON.stringify(g.def);
    let moved = false;
    const mv = ev => {
      let dx = (ev.clientX - sx) / k,
        dy = (ev.clientY - sy) / k;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3 / k) return;
      moved = true;
      let lines = [];
      if (!ev.altKey) {
        const ax = snap([u.x + dx, u.x + u.w / 2 + dx, u.x + u.w + dx], tg.xs, 6 / k),
          ay = snap([u.y + dy, u.y + u.h / 2 + dy, u.y + u.h + dy], tg.ys, 6 / k);
        dx += ax.d;
        dy += ay.d;
        lines = ax.hits
          .map(t => ({ x: t.v, a: Math.min(t.a, u.y + dy), b: Math.max(t.b, u.y + dy + u.h) }))
          .concat(ay.hits.map(t => ({ y: t.v, a: Math.min(t.a, u.x + dx), b: Math.max(t.b, u.x + dx + u.w) })));
      }
      its.forEach(it => {
        const P = it.pos.slice();
        [P[0], P[1]] = addPx(it.pos[0], it.pos[1], dx, it.pw);
        [P[2], P[3]] = addPx(it.pos[2], it.pos[3], dy, it.ph);
        setLive(it.n, 'Position', P);
      });
      ov(lines, `${Math.round(u.x + dx)}, ${Math.round(u.y + dy)}`);
    };
    const up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      if (moved) {
        hist.push(snap0);
        redo = [];
        onChange();
        bar();
        props();
      }
      ov();
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
  }
  function dragSize(e, d) {
    const n = prim();
    if (!isGo(n)) return;
    e.preventDefault();
    e.stopPropagation();
    const r = rect(n.id),
      c = ctx(n.id),
      S0 = gv(n, 'Size').slice(),
      P0 = gv(n, 'Position').slice(),
      A = gv(n, 'AnchorPoint'),
      lay = inLayout(n.id),
      tg = targets([n.id]),
      sx = e.clientX,
      sy = e.clientY,
      snap0 = JSON.stringify(g.def);
    let moved = false;
    const W = d.includes('w'),
      E = d.includes('e'),
      N = d.includes('n'),
      So = d.includes('s');
    const mv = ev => {
      let dx = (ev.clientX - sx) / k,
        dy = (ev.clientY - sy) / k;
      moved = true;
      let lines = [];
      if (!ev.altKey) {
        if (W || E) {
          const a = snap([W ? r.x + dx : r.x + r.w + dx], tg.xs, 6 / k);
          dx += a.d;
          lines = lines.concat(a.hits.map(t => ({ x: t.v, a: Math.min(t.a, r.y), b: Math.max(t.b, r.y + r.h) })));
        }
        if (N || So) {
          const a = snap([N ? r.y + dy : r.y + r.h + dy], tg.ys, 6 / k);
          dy += a.d;
          lines = lines.concat(a.hits.map(t => ({ y: t.v, a: Math.min(t.a, r.x), b: Math.max(t.b, r.x + r.w) })));
        }
      }
      let dw = E ? dx : W ? -dx : 0,
        dh = So ? dy : N ? -dy : 0;
      dw = Math.max(dw, 4 - r.w);
      dh = Math.max(dh, 4 - r.h);
      if (ev.shiftKey && dw && dh && r.h > 0) {
        const q = r.w / r.h;
        if (Math.abs(dw) > Math.abs(dh) * q) dh = dw / q;
        else dw = dh * q;
      }
      const dl = W ? -dw : 0,
        dt = N ? -dh : 0,
        S = S0.slice(),
        P = P0.slice();
      if (dw) [S[0], S[1]] = addPx(S0[0], S0[1], dw, c.pw);
      if (dh) [S[2], S[3]] = addPx(S0[2], S0[3], dh, c.ph);
      const px = dl + A[0] * dw,
        py = dt + A[1] * dh;
      if (px) [P[0], P[1]] = addPx(P0[0], P0[1], px, c.pw);
      if (py) [P[2], P[3]] = addPx(P0[2], P0[3], py, c.ph);
      setLive(n, 'Size', S);
      if (!lay) setLive(n, 'Position', P);
      ov(lines, `${Math.round(r.w + dw)} × ${Math.round(r.h + dh)}`);
    };
    const up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      if (moved) {
        hist.push(snap0);
        redo = [];
        onChange();
        bar();
        props();
      }
      ov();
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
  }
  function nudge(dx, dy) {
    const ids = movable();
    if (!ids.length) return;
    mut(() =>
      ids.forEach(id => {
        const n = node(id),
          c = ctx(id),
          P = gv(n, 'Position').slice();
        [P[0], P[1]] = addPx(P[0], P[1], dx, c.pw);
        [P[2], P[3]] = addPx(P[2], P[3], dy, c.ph);
        n.p.Position = P;
      })
    );
  }

  /* ---------- 개체 넣기 · 지우기 ---------- */
  function add(cls) {
    const p = prim() || g.def,
      C = GUI.CLS[cls];
    let par = p;
    if (C.go) {
      while (par && !(par.c === 'ScreenGui' || par.c === 'Frame' || par.c === 'ScrollingFrame')) par = find(par.id).par;
      par = par || g.def;
    } else if (isScr({ c: cls })) {
      while (par && !isBox(par)) par = find(par.id).par;
      par = par || g.def;
    } else if (C.mod) {
      if (!isGo(par)) return CC.toast('먼저 꾸밀 개체(상자 · 글자 · 버튼 …)를 고르세요');
      if (par.k.some(c => c.c === cls)) return CC.toast(`이미 ${C.ko}이(가) 들어 있습니다`);
    }
    const d = NEW[cls](par),
      n = { id: CC.uid(), c: cls, p: Object.assign({ Name: uniq(par, cls) }, d.p || {}), k: d.k || [] };
    fix(n);
    if (C.go && !par.k.some(c => c.c === 'UIListLayout' || c.c === 'UIGridLayout')) {
      const cnt = par.k.filter(isGo).length;
      n.p.Position = [0, 16 + (cnt % 8) * 14, 0, 16 + (cnt % 8) * 14];
    }
    mut(() => {
      par.k.push(n);
      sel = [C.mod ? par.id : n.id];
      if (isScr(n)) sel = [n.id];
    });
    if (isScr(n)) main();
  }
  const uniq = (par, base) => {
    let n = base,
      i = 1;
    while (par.k.some(c => c.p.Name === n)) n = base + ++i;
    return n;
  };
  function del() {
    const ids = sel.filter(id => id !== g.def.id);
    if (!ids.length) return;
    mut(() => {
      ids.forEach(id => {
        const f = find(id);
        if (f && f.par) f.par.k.splice(f.par.k.indexOf(f.n), 1);
      });
      sel = [];
    });
    main();
  }
  const copy = () => {
    clip = sel
      .filter(id => id !== g.def.id && !sel.some(o => o !== id && inside(node(o), id)))
      .map(id => clone(node(id)));
    if (clip.length) CC.toast(clip.length + '개 복사');
  };
  function paste(src, same) {
    if (!src || !src.length) return;
    const ids = [];
    mut(() =>
      src.forEach(s => {
        const n = clone(s);
        each(n, x => {
          x.id = CC.uid();
        });
        let par = same ? (find(s.id) || {}).par : prim() || g.def;
        if (!same) while (par && !isBox(par)) par = find(par.id).par;
        par = par || g.def;
        if (GUI.CLS[n.c].mod && par.k.some(c => c.c === n.c)) return;
        n.p.Name = uniq(par, n.p.Name);
        if (isGo(n) && !par.k.some(c => c.c === 'UIListLayout' || c.c === 'UIGridLayout')) {
          const P = gv(n, 'Position').slice();
          P[1] += 14;
          P[3] += 14;
          n.p.Position = P;
        }
        par.k.push(n);
        ids.push(n.id);
      })
    );
    sel = ids;
    tree();
    props();
    ov();
  }
  /* UI 도구 */
  const TOOLS = [
    ['cx', '부모 가운데 (가로)'],
    ['cy', '부모 가운데 (세로)'],
    ['fill', '부모에 꽉 채우기'],
    ['scale', 'Offset → Scale (비율로)'],
    ['offset', 'Scale → Offset (픽셀로)'],
    ['anchor', '기준점을 가운데로 (자리 그대로)'],
    ['front', '맨 앞으로'],
    ['backw', '맨 뒤로'],
    ['al', '왼쪽 맞춤'],
    ['ac', '가로 가운데 맞춤'],
    ['ar', '오른쪽 맞춤'],
    ['at', '위 맞춤'],
    ['am', '세로 가운데 맞춤'],
    ['ab', '아래 맞춤'],
    ['same', '같은 크기로']
  ];
  function tool(t) {
    const ids = sel.filter(id => isGo(node(id)));
    if (!ids.length) return CC.toast('먼저 개체를 고르세요');
    const R = {},
      C = {};
    ids.forEach(id => {
      R[id] = rect(id);
      C[id] = ctx(id);
    });
    const u = union(Object.values(R)),
      pid = ids[ids.length - 1];
    mut(() =>
      ids.forEach(id => {
        const n = node(id),
          c = C[id],
          r = R[id],
          f = find(id),
          pr = f.par.c === 'ScreenGui' ? { x: 0, y: 0, w: c.pw, h: c.ph } : rect(f.par.id) || { x: 0, y: 0 };
        let P = gv(n, 'Position').slice(),
          S = gv(n, 'Size').slice();
        const A = gv(n, 'AnchorPoint');
        const mvx = d => {
            [P[0], P[1]] = addPx(P[0], P[1], d, c.pw);
          },
          mvy = d => {
            [P[2], P[3]] = addPx(P[2], P[3], d, c.ph);
          };
        if (t === 'cx') {
          n.p.AnchorPoint = [0.5, A[1]];
          P[0] = 0.5;
          P[1] = 0;
        } else if (t === 'cy') {
          n.p.AnchorPoint = [(n.p.AnchorPoint || A)[0], 0.5];
          P[2] = 0.5;
          P[3] = 0;
        } else if (t === 'fill') {
          n.p.AnchorPoint = [0, 0];
          P = [0, 0, 0, 0];
          S = [1, 0, 1, 0];
        } else if (t === 'scale') {
          const q = (s, o, ref) => (ref > 0 ? [r4(s + o / ref), 0] : [s, o]);
          [P[0], P[1]] = q(P[0], P[1], c.pw);
          [P[2], P[3]] = q(P[2], P[3], c.ph);
          [S[0], S[1]] = q(S[0], S[1], c.pw);
          [S[2], S[3]] = q(S[2], S[3], c.ph);
        } else if (t === 'offset') {
          P = [0, Math.round(P[1] + P[0] * c.pw), 0, Math.round(P[3] + P[2] * c.ph)];
          S = [0, Math.round(S[1] + S[0] * c.pw), 0, Math.round(S[3] + S[2] * c.ph)];
        } else if (t === 'anchor') {
          mvx((0.5 - A[0]) * r.w);
          mvy((0.5 - A[1]) * r.h);
          n.p.AnchorPoint = [0.5, 0.5];
        } else if (t === 'front' || t === 'backw') {
          const a = f.par.k;
          a.splice(a.indexOf(n), 1);
          if (t === 'front') a.push(n);
          else a.unshift(n);
        } else if (t === 'al') mvx(u.x - r.x);
        else if (t === 'ar') mvx(u.x + u.w - r.x - r.w);
        else if (t === 'ac') mvx(u.x + u.w / 2 - r.x - r.w / 2);
        else if (t === 'at') mvy(u.y - r.y);
        else if (t === 'ab') mvy(u.y + u.h - r.y - r.h);
        else if (t === 'am') mvy(u.y + u.h / 2 - r.y - r.h / 2);
        else if (t === 'same' && id !== pid) S = gv(node(pid), 'Size').slice();
        n.p.Position = P;
        n.p.Size = S;
      })
    );
  }

  /* ---------- 탐색기 ---------- */
  function tree() {
    const el = $('#ue-tree');
    if (!el) return;
    let h = '';
    (function row(n, d) {
      h += `<div class="tr ${sel.includes(n.id) ? 'on' : ''}" data-n="${n.id}" draggable="${n !== g.def}" style="padding-left:${6 + d * 14}px">${CC.icon(ICON[n.c])}<span>${esc(n.p.Name)}</span><small>${GUI.CLS[n.c].ko}</small></div>`;
      n.k.forEach(c => row(c, d + 1));
    })(g.def, 0);
    el.innerHTML = h;
  }
  /* ---------- 속성 창 ---------- */
  const hex = c =>
      '#' +
      c
        .map(x =>
          Math.max(0, Math.min(255, Math.round(x)))
            .toString(16)
            .padStart(2, '0')
        )
        .join(''),
    unhex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function field(n, nm, t) {
    const v = gv(n, nm),
      a = `data-p="${nm}"`,
      num = (x, i, st, tip) => `<input type="number" ${a} data-x="${i}" value="${x}" step="${st}" title="${tip}">`;
    if (t === 'bool') return `<input type="checkbox" ${a} ${v ? 'checked' : ''}>`;
    if (t === 'num')
      return `<input type="number" ${a} value="${v}" step="${/Transparency/.test(nm) ? 0.1 : 1}" ${/Transparency/.test(nm) ? 'min="0" max="1"' : ''}>`;
    if (t === 'color') return `<input type="color" ${a} value="${hex(v)}">`;
    if (t === 'cseq')
      return `<input type="color" ${a} data-x="0" value="${hex(v[0])}"><input type="color" ${a} data-x="1" value="${hex(v[1])}">`;
    if (t === 'udim2')
      return `<div class="u2"><span>가로</span>${num(v[0], 0, 0.05, '비율 (Scale): 1 = 부모 크기 전체')}${num(v[1], 1, 1, '픽셀 (Offset)')}<span>세로</span>${num(v[2], 2, 0.05, '비율 (Scale)')}${num(v[3], 3, 1, '픽셀 (Offset)')}</div>`;
    if (t === 'udim')
      return `<div class="u2">${num(v[0], 0, 0.05, '비율 (Scale)')}${num(v[1], 1, 1, '픽셀 (Offset)')}</div>`;
    if (t === 'vec2')
      return nm === 'AnchorPoint'
        ? `<div class="u2">${num(v[0], 0, 0.1, 'X: 0 = 왼쪽, 0.5 = 가운데, 1 = 오른쪽')}${num(v[1], 1, 0.1, 'Y: 0 = 위, 0.5 = 가운데, 1 = 아래')}</div>`
        : `<div class="u2">${num(v[0], 0, 1, '가로 (픽셀)')}${num(v[1], 1, 1, '세로 (픽셀)')}</div>`;
    if (t.startsWith('enum:'))
      return `<select ${a}>${GUI.ENUMS[t.slice(5)].map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${nm === 'RunOn' ? ENKO[o] : o}</option>`).join('')}</select>`;
    if (nm === 'FontFace') {
      const mine = (CC.load().fonts || []).map(f => f.name),
        all = [...new Set(mine.concat(GUI.FACES))],
        o = (x, l) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''} ${x ? `style="font-family:'${esc(x)}'"` : ''}>${esc(l || x)}</option>`;
      return `<select data-uefont>${o('', '기본 글꼴')}${v && !all.includes(v) ? o(v) : ''}${mine.length ? `<optgroup label="넣은 글꼴 파일">${mine.map(x => o(x)).join('')}</optgroup>` : ''}<optgroup label="PC 에 깔린 글꼴 (없으면 기본 글꼴로 보임)">${GUI.FACES.map(x => o(x)).join('')}</optgroup></select><div class="row" style="margin-top:4px;gap:4px;flex-wrap:wrap"><button class="sm" data-ue="font-file">글꼴 파일 추가</button><button class="sm" data-ue="font-type">이름 직접 입력</button>${mine.length ? '<button class="sm" data-ue="font-del">넣은 글꼴 지우기</button>' : ''}</div>`;
    }
    if (nm === 'At') return `<input type="time" ${a} value="${esc(v)}">`;
    if (t === 'text')
      return `<textarea ${a} rows="2">${esc(v)}</textarea><details class="vd"><summary>자료 값 넣기</summary>${Object.keys(
        CC.vars(CC.load())
      )
        .map(x => `<span class="var" data-uev="{${x}}">{${x}}</span>`)
        .join('')}</details>`;
    if (t === 'image')
      return `<div class="row">${v ? `<span class="imgpv">${v.startsWith('icon:') ? CC.icon(v.slice(5)) : `<img src="${esc(v)}">`}</span>` : ''}<button class="sm" data-ue="icon">아이콘</button><button class="sm" data-ue="img">그림 파일</button>${v ? '<button class="sm" data-ue="noimg">지우기</button>' : ''}<input type="file" id="ue-file" accept="image/*" hidden></div>`;
    return `<input type="text" ${a} value="${esc(v)}">`;
  }
  function props() {
    const el = $('#ue-props');
    if (!el) return;
    const n = prim();
    if (!n) {
      el.innerHTML =
        '<p class="dim" style="font-size:12px">캔버스나 탐색기에서 개체를 누르면 속성이 나옵니다. 위쪽 버튼으로 상자 · 글자 · 버튼을 넣으세요.</p>';
      return;
    }
    let h = `<div class="ue-ph">${CC.icon(ICON[n.c])}<b>${esc(n.p.Name)}</b><span class="dim">${n.c}${sel.length > 1 ? ` 외 ${sel.length - 1}개` : ''}</span></div>`,
      grp = '';
    GUI.CLS[n.c].props.forEach(([nm, t, , gname]) => {
      if (t === 'src' || (nm === 'At' && gv(n, 'RunOn') !== 'Time')) return;
      if (gname !== grp) {
        grp = gname;
        h += `<h5>${gname}</h5>`;
      }
      h += `<div class="pr ${t === 'text' || t === 'udim2' || t === 'image' ? 'wide' : ''}"><label title="${nm}">${KO[nm] || nm}<small>${nm}</small></label><div>${field(n, nm, t)}</div></div>`;
    });
    if (n.c === 'LocalScript')
      h += `<details class="vd" open><summary>Luau 도움말</summary><div class="ref">
<div><code>script.Parent</code> 이 스크립트가 든 개체 · <code>script.Parent.이름</code> 자식</div><div><code>버튼.MouseButton1Click:Connect(function() … end)</code></div>
<div><code>개체.Text = "글"</code> · <code>.Visible</code> · <code>.BackgroundColor3 = Color3.fromRGB(r, g, b)</code></div><div><code>.Position = UDim2.new(xs, xo, ys, yo)</code> · <code>UDim2.fromScale</code> · <code>fromOffset</code></div>
<div><code>Instance.new("TextLabel", 부모)</code> · <code>:Clone()</code> · <code>:Destroy()</code> · <code>:GetChildren()</code></div><div><code>task.wait(초)</code> · <code>task.spawn(f)</code> · <code>task.delay(초, f)</code></div>
<div><code>game:GetService("TweenService"):Create(개체, TweenInfo.new(0.3), {Size = …}):Play()</code></div>
<div><code>Data:Get("현재원")</code> · <code>Data:Format("{휴가자수}명")</code> · <code>Data:GetPeople()</code> · <code>Data:GetAway("휴가")</code> · <code>Data:GetDuty(0)</code> · <code>Data:GetNotices()</code> · <code>Data:GetEvents(0)</code></div>
<div><code>Data.Changed:Connect(f)</code> 자료가 바뀔 때 · <code>Data:Banner(글, 색, 초)</code> · <code>Data:Toast(글)</code> · <code>Data:Beep()</code> · <code>Data:OpenTool("timer")</code></div></div></details>`;
    if (n.c === 'BlockScript') h += api.blockSide(n);
    el.innerHTML = h;
  }
  function setProp(t) {
    const nm = t.dataset.p,
      p = prim(),
      ty = GUI.TYPE[p.c][nm],
      x = t.dataset.x;
    let v;
    if (ty === 'bool') v = t.checked;
    else if (ty === 'num') {
      v = parseFloat(t.value);
      if (isNaN(v)) return;
    } else if (ty === 'color') v = unhex(t.value);
    else if (ty === 'cseq') {
      v = clone(gv(p, nm));
      v[+x] = unhex(t.value);
    } else if (ty === 'udim2' || ty === 'udim' || ty === 'vec2') {
      const f = parseFloat(t.value);
      if (isNaN(f)) return;
      v = gv(p, nm).slice();
      v[+x] = f;
    } else v = t.value;
    if (nm === 'Name' && !String(v).trim()) return;
    sel.map(node).forEach(n => {
      if (!n || GUI.TYPE[n.c][nm] !== ty || (nm === 'Name' && n !== p)) return;
      n.p[nm] = clone(v);
      const i = instOf(n.id);
      if (i) {
        try {
          GUI.set(i, nm, clone(v));
        } catch (e) {}
      }
    });
    onChange();
    ov();
  }
  const setAll = (nm, v) =>
    mut(() =>
      sel.map(node).forEach(n => {
        if (n && nm in GUI.TYPE[n.c]) n.p[nm] = v;
      })
    );
  function pickIcon() {
    const m = CC.modal(
      '아이콘 고르기',
      `<div class="icgrid">${Object.keys(CC_ICONS)
        .map(n => `<button title="${n}" data-ic="${n}">${CC.icon(n)}</button>`)
        .join('')}</div>`
    );
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-ic]');
      if (b) {
        setAll('Image', 'icon:' + b.dataset.ic);
        m.close();
      }
    });
  }
  let lintT = 0;
  function lint() {
    const c = $('#code'),
      m = $('#msg'),
      p = prim();
    if (!c || !m || !p || p.c !== 'LocalScript' || !GUI.ready()) return '';
    const e = GUI.check(c.value, p.p.Name);
    m.textContent = e ? '문법 오류: ' + e : '문법 이상 없음';
    m.className = e ? 'badc' : 'ok';
    return e;
  }
  function codeInput(v) {
    const p = prim();
    if (!p || p.c !== 'LocalScript') return;
    if (!pend) {
      pend = JSON.stringify(g.def);
    }
    p.p.Source = v;
    clearTimeout(lintT);
    lintT = setTimeout(lint, 500);
    /* 문법이 맞을 때만 바로 저장 (치는 도중의 코드가 관제에서 오류를 내지 않게). 틀린 채로 두면 칸을 벗어날 때 저장 */ if (
      !GUI.ready() ||
      !GUI.check(v, p.p.Name)
    )
      onChange();
  }
  function togglePlay() {
    const c = $('#code');
    if (c && pend) {
      hist.push(pend);
      pend = null;
    }
    play = !play;
    logs = [];
    if (play && isScr(prim())) sel = [];
    bar();
    main();
    tree();
    props();
    out();
    if (play) CC.toast('테스트 중 — 버튼을 눌러 보세요. 정지를 누르면 편집으로 돌아갑니다');
  }

  /* ---------- 입력 ---------- */
  function click(e) {
    const t = e.target,
      b = t.closest('[data-ue]');
    if (b) {
      const a = b.dataset.ue;
      if (a === 'add') {
        if (play) togglePlay();
        add(b.dataset.c);
      } else if (a === 'play') togglePlay();
      else if (a === 'undo') undo(0);
      else if (a === 'redo') undo(1);
      else if (a === 'del') del();
      else if (a === 'dup')
        paste(sel.filter(id => id !== g.def.id && !sel.some(o => o !== id && inside(node(o), id))).map(node), true);
      else if (a === 'dark') {
        GUI.setDark(!GUI.isDark());
        const st = $('#ue-stage');
        if (st) st.classList.toggle('ue-dark', GUI.isDark());
        bar();
      } else if (a === 'tools') {
        const m = CC.modal(
          'UI 도구',
          `<div class="ue-tools">${TOOLS.map(([x, n]) => `<button data-t="${x}">${n}</button>`).join('')}</div><p class="dim" style="font-size:12px">맞춤 · 같은 크기는 Shift 로 여러 개를 고른 뒤 누릅니다. 마지막에 고른 것이 기준입니다.</p>`
        );
        m.el.addEventListener('click', ev => {
          const x = ev.target.closest('[data-t]');
          if (x) {
            m.close();
            tool(x.dataset.t);
          }
        });
      } else if (a === 'send') {
        onChange(true);
        CC.sendCmd({ run: prim().id });
        CC.toast('관제 화면에서 실행했습니다 (관제 화면이 열려 있어야 합니다)');
      } else if (a === 'back') {
        const f = find(prim().id);
        sel = [f.par.id];
        main();
        tree();
        props();
      } else if (a === 'check') GUI.engine().then(() => lint() !== '' || CC.toast('문법 이상 없음'));
      else if (a === 'icon') pickIcon();
      else if (a === 'img') $('#ue-file').click();
      else if (a === 'noimg') setAll('Image', '');
      else if (a === 'font-type')
        CC.prompt('글꼴 이름 (이 PC 에 깔려 있는 글꼴의 이름 그대로)', gv(prim(), 'FontFace')).then(v => {
          if (v != null) {
            setAll('FontFace', v.trim());
            props();
          }
        });
      else if (a === 'font-file') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.ttf,.otf,.woff,.woff2';
        inp.onchange = () => {
          const f = inp.files[0];
          if (!f) return;
          if (!/\.(ttf|otf|woff2?)$/i.test(f.name)) return CC.alert('글꼴 파일(.ttf · .otf · .woff · .woff2)만 넣을 수 있습니다.');
          if (f.size > 20 * 1024 * 1024) return CC.alert('글꼴 파일은 20MB 이하만 넣을 수 있습니다.');
          const name = f.name.replace(/\.[^.]+$/, '').replace(/["'\\;{}<>]/g, '').trim() || '글꼴',
            r = new FileReader();
          r.onload = async () => {
            try {
              await new FontFace(name, `url(${r.result})`).load();
            } catch (e) {
              return CC.alert('글꼴 파일을 읽지 못했습니다. 파일이 깨졌거나 글꼴 파일이 아닙니다.');
            }
            CC.update(d => {
              d.fonts = (d.fonts || []).filter(x => x.name !== name);
              d.fonts.push({ id: CC.uid(), name, data: r.result });
            }, '글꼴 파일 추가');
            CC.fontsApply(CC.load());
            setAll('FontFace', name);
            props();
            CC.toast(`글꼴 "${name}" 을(를) 넣었습니다. 자료와 함께 저장되어 다른 PC 에서도 보입니다.`);
          };
          r.readAsDataURL(f);
        };
        inp.click();
      } else if (a === 'font-del') {
        const fs = CC.load().fonts || [];
        CC.modal(
          '넣은 글꼴 지우기',
          `<p class="mut" style="margin:0 0 8px">지운 글꼴을 쓰던 글자는 기본 글꼴로 보입니다.</p>${fs.map(f => `<label style="display:block;font-weight:400;padding:3px 0"><input type="checkbox" value="${esc(f.id)}"> <span style="font-family:'${esc(f.name)}'">${esc(f.name)}</span> <span class="mut">${Math.round((f.data.length * 0.75) / 1024)} KB</span></label>`).join('')}`,
          [
            ['닫기'],
            [
              '고른 글꼴 지우기',
              b => {
                const ids = [...b.querySelectorAll('input:checked')].map(x => x.value);
                if (!ids.length) return false;
                CC.update(d => {
                  d.fonts = (d.fonts || []).filter(x => !ids.includes(x.id));
                }, '글꼴 파일 지우기');
                props();
                CC.toast('지웠습니다. 화면을 새로 열면 완전히 빠집니다.');
              },
              'pri'
            ]
          ]
        );
      }
      return true;
    }
    if (t.dataset.uev) {
      const ta = t.closest('.pr').querySelector('textarea');
      ta.setRangeText(t.dataset.uev, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    const tr = t.closest('.tr[data-n]');
    if (tr) {
      const id = tr.dataset.n,
        was = prim();
      if (e.shiftKey || e.ctrlKey) sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat(id);
      else sel = [id];
      const now = prim();
      if (isScr(was) || isScr(now)) main();
      tree();
      props();
      ov();
      return true;
    }
    return false;
  }
  function down(e) {
    if (!g || play) return;
    const h = e.target.closest('#ue-ov [data-h]');
    if (h) return dragSize(e, h.dataset.h);
    if (!e.target.closest('#ue-wrap')) return;
    const el = e.target.closest('.g'),
      i = el && el.__gi,
      id = i && i.did && node(i.did) ? i.did : g.def.id;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (e.shiftKey) sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat(id);
    else if (!sel.includes(id)) sel = [id];
    tree();
    props();
    ov();
    if (id !== g.def.id && !e.shiftKey) {
      e.preventDefault();
      dragMove(e);
    }
  }
  function input(e) {
    const t = e.target;
    if (t.dataset.p && t.closest('#ue-props')) {
      if (!pend) pend = JSON.stringify(g.def);
      setProp(t);
      return true;
    }
    if (t.id === 'ue-name') {
      g.name = t.value;
      onChange();
      return true;
    }
    if (t.id === 'ue-w' || t.id === 'ue-h') {
      const v = Math.max(80, Math.min(3840, parseInt(t.value) || 0));
      g[t.id === 'ue-w' ? 'w' : 'h'] = v;
      onChange();
      mountNow();
      return true;
    }
    return false;
  }
  function change(e) {
    const t = e.target;
    if (t.dataset.p && t.closest('#ue-props')) {
      if (pend && pend !== JSON.stringify(g.def)) {
        hist.push(pend);
        redo = [];
      }
      pend = null;
      const ty = GUI.TYPE[prim().c][t.dataset.p];
      mountNow();
      tree();
      bar();
      if (ty === 'bool' || ty === 'image' || t.dataset.p === 'Name' || t.dataset.p === 'RunOn') props();
      return true;
    }
    if (t.id === 'code') {
      onChange();
      if (pend && pend !== JSON.stringify(g.def)) {
        hist.push(pend);
        redo = [];
      }
      pend = null;
      return true;
    }
    if (t.id === 'ue-place') {
      g.place = t.value;
      if (t.value !== 'widget' && (g.w || 480) < 900) {
        g.w = 1280;
        g.h = 720;
      } else if (t.value === 'widget' && g.w > 900) {
        g.w = 480;
        g.h = 360;
      }
      onChange();
      draw();
      return true;
    }
    if (t.id === 'ue-on') {
      g.on = t.checked;
      onChange();
      return true;
    }
    if (t.id === 'ue-name') return true;
    if (t.dataset.uefont !== undefined && t.closest('#ue-props')) {
      setAll('FontFace', t.value);
      return true;
    }
    if (t.id === 'ue-file' && t.files[0]) {
      const f = t.files[0];
      if (f.size > 400 * 1024) {
        CC.toast('그림은 400KB 이하만 넣을 수 있습니다');
        return true;
      }
      const r = new FileReader();
      r.onload = () => setAll('Image', r.result);
      r.readAsDataURL(f);
      return true;
    }
    return false;
  }
  /* 탐색기 오른쪽 누름 메뉴: 넣기 · 이름 바꾸기 · 복제 · 복사/붙여넣기 · 순서 · 삭제 */
  function context(e) {
    const tr = e.target.closest && e.target.closest('#ue-tree .tr');
    if (!g || !tr) return false;
    if (play) togglePlay();
    const id = tr.dataset.n;
    if (!sel.includes(id)) {
      sel = [id];
      main();
      tree();
      props();
    }
    const n = node(id),
      f = find(id),
      root = n === g.def,
      par = f && f.par,
      i = par ? par.k.indexOf(n) : -1,
      pos = { clientX: e.clientX, clientY: e.clientY, preventDefault() {} },
      many = sel.length > 1,
      mv = d => () =>
        mut(() => {
          par.k.splice(i, 1);
          par.k.splice(i + d, 0, n);
        }),
      A = (c, extra) => [GUI.CLS[c].ko + (extra || ''), ICON[c], () => add(c)],
      tops = sel.filter(x => x !== g.def.id && !sel.some(o => o !== x && inside(node(o), x)));
    CC.menu(e, [
      many ? sel.length + '개 선택' : n.p.Name + ' · ' + GUI.CLS[n.c].ko,
      !many && [
        '안에 넣기…',
        'plus',
        () =>
          CC.menu(pos, [
            '개체',
            A('Frame'),
            A('TextLabel'),
            A('TextButton'),
            A('TextBox'),
            A('ImageLabel'),
            A('ScrollingFrame'),
            A('ImageButton'),
            A('CanvasGroup'),
            '꾸미기',
            A('UICorner'),
            A('UIStroke'),
            A('UIPadding'),
            A('UIListLayout'),
            A('UIGradient'),
            '배치 · 크기',
            A('UIGridLayout'),
            A('UIPageLayout'),
            A('UIFlexItem'),
            A('UIAspectRatioConstraint'),
            A('UISizeConstraint'),
            A('UITextSizeConstraint'),
            A('UIScale'),
            '동작',
            A('UIDragDetector'),
            A('LocalScript', ' (Luau)'),
            A('BlockScript')
          ])
      ],
      !many && ['스크립트 넣기 (Luau)', 'file-code', () => add('LocalScript')],
      !many && [
        '이름 바꾸기',
        'pencil',
        async () => {
          const v = ((await CC.prompt('새 이름', n.p.Name)) || '').trim();
          if (v && v !== n.p.Name) mut(() => (n.p.Name = v));
        }
      ],
      !many &&
        isScr(n) && [
          n.p.Disabled ? '스크립트 켜기' : '스크립트 끄기',
          n.p.Disabled ? 'play' : 'circle-stop',
          () => mut(() => (n.p.Disabled = !n.p.Disabled))
        ],
      '-',
      ['복제', 'copy', () => paste(tops.map(node), true), { key: 'Ctrl+D', off: !tops.length }],
      ['복사', 'clipboard-list', copy, { key: 'Ctrl+C', off: !tops.length }],
      ['붙여넣기', 'clipboard-paste', () => paste(clip), { key: 'Ctrl+V', off: !clip || !clip.length }],
      !many && !root && '-',
      !many && !root && ['위로', 'chevron-up', mv(-1), { off: i <= 0 }],
      !many && !root && ['아래로', 'chevron-down', mv(1), { off: i >= par.k.length - 1 }],
      '-',
      ['삭제', 'trash-2', del, { key: 'Delete', bad: 1, off: !tops.length }]
    ]);
    return true;
  }
  function key(e) {
    if (!g || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('.modal-bg')) return false;
    const c = e.ctrlKey || e.metaKey,
      K = e.key,
      s = e.shiftKey ? 10 : 1;
    if (c && K.toLowerCase() === 'z') undo(e.shiftKey ? 1 : 0);
    else if (c && K.toLowerCase() === 'y') undo(1);
    else if (c && K.toLowerCase() === 'd') paste(sel.filter(id => id !== g.def.id).map(node), true);
    else if (c && K.toLowerCase() === 'c') copy();
    else if (c && K.toLowerCase() === 'v') paste(clip);
    else if (K === 'Delete' || K === 'Backspace') del();
    else if (K === 'ArrowLeft') nudge(-s, 0);
    else if (K === 'ArrowRight') nudge(s, 0);
    else if (K === 'ArrowUp') nudge(0, -s);
    else if (K === 'ArrowDown') nudge(0, s);
    else if (K === 'Escape') {
      const f = sel.length && find(sel[sel.length - 1]);
      sel = f && f.par ? [f.par.id] : [];
      tree();
      props();
      ov();
    } else return false;
    e.preventDefault();
    return true;
  }
  /* 탐색기에서 끌어 옮기기: 줄 위쪽 = 그 앞에, 아래쪽 = 그 안에 (담을 수 없는 개체면 그 뒤에) */
  let dragId = null;
  function dragstart(e) {
    const tr = e.target.closest && e.target.closest('.tr[data-n]');
    if (!tr) return false;
    dragId = tr.dataset.n;
    e.dataTransfer.setData('text/plain', 'n');
    e.dataTransfer.effectAllowed = 'move';
    return true;
  }
  function dragover(e) {
    const tr = dragId && e.target.closest && e.target.closest('.tr[data-n]');
    document.querySelectorAll('.tr.dt,.tr.di').forEach(x => x.classList.remove('dt', 'di'));
    if (!tr) return false;
    e.preventDefault();
    tr.classList.add(e.offsetY < 8 && tr.dataset.n !== g.def.id ? 'dt' : 'di');
    return true;
  }
  function drop(e) {
    const tr = dragId && e.target.closest && e.target.closest('.tr[data-n]');
    if (!tr) {
      dragId = null;
      return false;
    }
    e.preventDefault();
    const src = find(dragId),
      dst = find(tr.dataset.n),
      before = e.offsetY < 8 && dst.par;
    dragId = null;
    if (!src || !src.par || inside(src.n, dst.n.id)) {
      tree();
      return true;
    }
    const C = GUI.CLS[src.n.c];
    let par = before ? dst.par : dst.n,
      at = before ? dst.n : null;
    if (!before && !(C.mod || src.n.c === 'LocalScript' ? isBox(dst.n) : isBox(dst.n))) {
      par = dst.par;
      at = null;
      if (!par) {
        tree();
        return true;
      }
    }
    if (C.mod && (!isGo(par) || par.k.some(c => c.c === src.n.c && c !== src.n))) {
      CC.toast('거기에는 넣을 수 없습니다');
      tree();
      return true;
    }
    if (C.go && !isBox(par)) {
      tree();
      return true;
    }
    mut(() => {
      src.par.k.splice(src.par.k.indexOf(src.n), 1);
      const i = at ? par.k.indexOf(at) : -1;
      if (i >= 0) par.k.splice(i, 0, src.n);
      else par.k.push(src.n);
      sel = [src.n.id];
    });
    return true;
  }
  addEventListener('resize', () => {
    if (g && $('#ue-stage')) mountNow();
  });
  /* 준비된 개체(예제 스크립트 등)를 고른 상자 안에 넣는다 */
  function addNode(d) {
    let par = prim() || g.def;
    while (par && !isBox(par)) par = find(par.id).par;
    par = par || g.def;
    const n = clone(d);
    fix(n);
    each(n, x => {
      x.id = CC.uid();
    });
    n.p.Name = uniq(par, n.p.Name);
    mut(() => {
      par.k.push(n);
      sel = [n.id];
    });
    main();
    return n;
  }
  const api = {
    blockView: () => '',
    blockSide: () => '',
    prim,
    snap() {
      hist.push(JSON.stringify(g.def));
      if (hist.length > 80) hist.shift();
      redo = [];
    },
    addNode,
    context,
    redraw() {
      main();
      tree();
      props();
      bar();
    },
    open,
    close,
    click,
    down,
    input,
    change,
    key,
    dragstart,
    dragover,
    drop,
    codeInput,
    togglePlay,
    active: () => !!g,
    fix,
    scriptCtx: () => {
      const p = g && prim();
      return p && p.c === 'LocalScript' ? { root: g.def, script: p } : null;
    }
  };
  return api;
})();

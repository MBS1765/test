'use strict';
/* 한눈에 (중대 통합 관제) - 공용 코드 (데이터 저장/동기화, 계산, 공용 화면 조각). 서버 통신 없음: localStorage 만 사용 */
const CC = (function () {
  const KEY = 'cc_db_v1',
    REV = 'cc_rev_v1',
    CMD = 'cc_cmd_v1';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const pd = s => {
    const a = String(s).split('-').map(Number);
    return new Date(a[0], a[1] - 1, a[2]);
  };
  const addDays = (s, n) => {
    const d = pd(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  const addMonths = (s, n) => {
    const d = pd(s),
      day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return ymd(d);
  };
  const diffDays = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const dow = s => pd(s).getDay();
  const nowHM = () => {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  const stamp = () => today() + ' ' + nowHM();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = s =>
    String(s == null ? '' : s).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const md = s => (s ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : '');

  const CATS0 = ['장교', '부사관', '용사'],
    CATS = CATS0.slice(); // 관리 화면에서 구분을 늘리면 norm() 이 여기에 채워 넣는다
  const RANKS = {
    장교: ['소위', '중위', '대위', '소령', '중령', '대령'],
    부사관: ['하사', '중사', '상사', '원사', '준위'],
    용사: ['이병', '일병', '상병', '병장']
  };
  const EVT = {
    휴가: '#3f9463',
    외출: '#3b7fc4',
    외박: '#8468cc',
    파견: '#b87a2a',
    입원: '#b8504a',
    훈련: '#c94a4a',
    행사: '#b8922a',
    기타: '#6c7a86'
  };
  // 직접 적은 일정 종류는 이름에 따라 늘 같은 색을 고른다
  const EVPAL = ['#2f7d6d', '#8a5cc2', '#c2703a', '#3b7cc9', '#b8527a', '#6b8e23', '#a0522d', '#4f6d7a'];
  // 종류 목록 (관리 화면에서 추가 · 수정): 일정 종류는 [이름, 색], REMARK 분류는 이름
  const KFIX = ['휴가', '외출', '외박', '훈련']; // 인원 현황 · 당직 메이커와 엮여 있어 이름을 바꾸거나 지울 수 없다
  const defKinds = () => ({ event: Object.entries(EVT).map(([n, c]) => [n, c]), remark: ['물품', '시설 개선', '기타'],
    yd: ['독서실'],
    cat: CATS0.slice(),
    rank: [], // 기본 계급 말고 더 쓰는 것 (군무원 · 준위 …)
    level: ['일반', '중요', '긴급'],
    status: ['접수', '처리 중', '완료', '보류']
  });
  // 종류별로 이름을 바꾸거나 지울 수 없는 것 (프로그램 동작과 엮여 있음)
  const KFIXS = { event: KFIX, cat: CATS0, level: ['긴급'], status: ['접수'] };
  const KTITLE = {
    event: '일정 종류',
    remark: 'REMARK 분류',
    yd: '연등 장소',
    cat: '인원 구분',
    rank: '추가 계급',
    level: '공지 등급',
    status: 'REMARK 처리 상태'
  };
  const kinds = (d, k) => ((d.kinds || {})[k] || defKinds()[k]).map(x => (Array.isArray(x) ? x[0] : x));
  const evColor = t => (((db && db.kinds && db.kinds.event) || []).find(x => x[0] === t) || [])[1] || EVT[t] || (t ? EVPAL[[...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % EVPAL.length] : EVT.기타);
  const AWAY = ['휴가', '외출', '외박', '파견', '입원'];
  const BRANCH = { '육군·해병 (18개월)': 18, '해군 (20개월)': 20, '공군·사회복무 (21개월)': 21 };
  /* ---------- 아이콘 ---------- */
  const icon = (n, size) =>
    typeof CC_ICONS !== 'undefined' && CC_ICONS[n]
      ? `<svg class="ic" viewBox="0 0 24 24" ${size ? `style="width:${size}px;height:${size}px"` : ''} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CC_ICONS[n]}</svg>`
      : '';
  const WICON = {
    calendar: 'calendar-days',
    remark: 'message-square-text',
    notice: 'megaphone',
    today: 'door-open',
    duty: 'shield',
    survey: 'clipboard-list',
    birthday: 'cake',
    strength: 'users',
    fill: 'chart-pie',
    board: 'map-pin',
    timetable: 'clock',
    meal: 'utensils',
    calc: 'calculator',
    dday: 'flag',
    custom: 'puzzle'
  };
  const ACTICON = [
    [/^open-control$/, 'monitor'],
    [/^open-admin$/, 'sliders-horizontal'],
    [/^open-editor$/, 'blocks'],
    [/^tools$/, 'wrench'],
    [/-add$|^new-/, 'plus'],
    [/-edit$|^dtype-edit$/, 'pencil'],
    [/-del$|^rm$|^wipe$/, 'trash-2'],
    [/print/, 'printer'],
    [/^backup$|^export$|csv/, 'download'],
    [/^restore$|^import$/, 'upload'],
    [/copy|^dup$/, 'copy'],
    [/-save$/, 'save'],
    [/confirm|apply/, 'check'],
    [/^mk-go$/, 'wand-sparkles'],
    [/^test$/, 'play'],
    [/^check$/, 'circle-check'],
    [/^seed$/, 'database'],
    [/code$/, 'code'],
    [/swap/, 'repeat'],
    [/close$/, 'lock'],
    [/resp$/, 'user-check'],
    [/reset$/, 'rotate-ccw'],
    [/bulk$/, 'clipboard-paste'],
    [/contrib$/, 'history'],
    [/^duty-set$/, 'user-plus']
  ];
  const ARROW = { '◀': 'chevron-left', '▶': 'chevron-right', '▲': 'chevron-up', '▼': 'chevron-down' };
  /* 버튼에 아이콘을 자동으로 붙인다 (화면을 다시 그릴 때마다) */
  function decorate(root) {
    (root || document).querySelectorAll('button[data-act]:not([data-ic])').forEach(b => {
      b.dataset.ic = 1;
      if (b.querySelector('svg') || b.children.length) return;
      const a = b.dataset.act,
        tx = b.textContent.trim();
      if (ARROW[tx]) {
        b.innerHTML = icon(ARROW[tx]);
        b.classList.add('ib');
        return;
      }
      const n = a === 'theme' ? (b.dataset.v === 'dark' ? 'moon' : 'sun') : (ACTICON.find(x => x[0].test(a)) || [])[1];
      if (!n) return;
      b.innerHTML = icon(n) + '<span>' + esc(tx.replace(/^\+\s*/, '')) + '</span>';
    });
  }
  if (typeof MutationObserver !== 'undefined')
    addEventListener('DOMContentLoaded', () => {
      decorate();
      new MutationObserver(() => decorate()).observe(document.body, { childList: true, subtree: true });
    });
  const WIDGETS = {
    calendar: '월중 행사 달력',
    remark: 'REMARK 게시판',
    notice: '공지사항',
    today: '금일 출타 · 복귀 · 전역',
    duty: '금일 근무자',
    survey: '인원 종합',
    birthday: '금일 생일자',
    strength: '인원 현황',
    fill: '보직률',
    board: '인원 위치판',
    timetable: '일과 시간표',
    meal: '식단표',
    calc: '전역일 계산기',
    dday: 'D-day',
    custom: '커스텀 (에디터)'
  };
  const wname = (d, id) =>
    WIDGETS[id] ||
    ((d.guis || []).find(g => 'gui:' + g.id === id) || {}).name ||
    ((d.slides || []).find(s => 'slide:' + s.id === id) || {}).name ||
    id;
  /* ---------- 개인 설정 (화면 모드 · 강조 색 · 배경) ----------
     looks = { 근무자 이름('' = 공용): { admin: {...}, control: {...} } }
     한 화면의 설정 = { theme:'light'|'dark', light:{ac,bg}, dark:{ac,bg}, art:true|false }
     관리 화면과 관제 화면은 따로 가진다. 근무자가 자기 설정을 만들지 않았으면 공용을 쓴다. 개발 화면은 관리 화면 설정을 따른다. */
  const LOOKPAGE = /[?&]control\b/.test(location.search) ? 'control' : 'admin';
  const lookWho = (d, page) => (d.oper && d.looks && d.looks[d.oper] && d.looks[d.oper][page] ? d.oper : '');
  const look = (d, page, who) => {
    page = page || LOOKPAGE;
    const o = ((d.looks || {})[who === undefined ? lookWho(d, page) : who] || {})[page] || ((d.looks || {})[''] || {})[page] || {};
    return { theme: o.theme === 'dark' ? 'dark' : 'light', light: Object.assign({}, o.light), dark: Object.assign({}, o.dark), art: o.art !== false };
  };
  const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || '');
  // 강조 색 위에 얹을 글자색: 밝은 색이면 어두운 글자
  const onColor = c => {
    const n = parseInt(c.slice(1), 16),
      l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return l > 0.6 ? '#1a1305' : '#fff';
  };
  const lookVars = L => {
    const m = L[L.theme] || {},
      v = {};
    if (hexOk(m.ac)) {
      v['--ac'] = m.ac;
      v['--ac-tx'] = onColor(m.ac);
    }
    if (hexOk(m.bg)) v['--bg'] = m.bg;
    return v;
  };
  // 넣어 둔 글꼴 파일을 이 화면에 등록한다 (한 번 등록한 것은 다시 하지 않는다)
  const fontDone = {};
  const fontsApply = d => {
    if (!window.FontFace || !document.fonts) return;
    (d.fonts || []).forEach(f => {
      if (!f || !f.name || !f.data || fontDone[f.id]) return;
      fontDone[f.id] = 1;
      try {
        new FontFace(f.name, `url(${f.data})`).load().then(
          ff => document.fonts.add(ff),
          () => (fontDone[f.id] = 0)
        );
      } catch (e) {}
    });
  };
  const applyTheme = d => {
    fontsApply(d);
    const L = look(d),
      b = document.body,
      v = lookVars(L);
    b.className = L.theme + (L.art ? '' : ' noart');
    ['--ac', '--ac-tx', '--bg'].forEach(k => (v[k] ? b.style.setProperty(k, v[k]) : b.style.removeProperty(k)));
  };
  // 설정 고치기. who 를 주지 않으면 지금 적용 중인 쪽(근무자 것이 있으면 근무자, 없으면 공용)을 고친다
  const setLook = (page, fn, who) =>
    update(d => {
      const w = who === undefined ? lookWho(d, page) : who;
      d.looks[w] = d.looks[w] || {};
      const cur = look(d, page, d.looks[w][page] ? w : '');
      fn(cur);
      d.looks[w][page] = cur;
    }, '개인 설정');
  const defLayout = () =>
    [
      { id: 'calendar', x: 0, y: 0, w: 7, h: 8 },
      { id: 'remark', x: 0, y: 8, w: 7, h: 4 },
      { id: 'notice', x: 7, y: 0, w: 5, h: 2 },
      { id: 'today', x: 7, y: 2, w: 2, h: 6 },
      { id: 'duty', x: 9, y: 2, w: 3, h: 6 },
      { id: 'survey', x: 7, y: 8, w: 3, h: 4 },
      { id: 'birthday', x: 10, y: 8, w: 2, h: 4 },
      { id: 'board', x: 0, y: 12, w: 8, h: 7 },
      { id: 'strength', x: 8, y: 12, w: 4, h: 4 },
      { id: 'fill', x: 8, y: 16, w: 4, h: 3 },
      { id: 'calc', x: 0, y: 19, w: 8, h: 8 },
      { id: 'timetable', x: 8, y: 19, w: 4, h: 5 },
      { id: 'custom', x: 8, y: 24, w: 4, h: 3 },
      { id: 'meal', x: 8, y: 27, w: 4, h: 4 },
      { id: 'dday', x: 8, y: 31, w: 4, h: 4 }
    ].map(o => ((o.on = true), o));

  function defaults() {
    const D = (id, name, shifts, per, pool) => ({ id, name, shifts, per, pool });
    return {
      rev: 0,
      unitName: '○○중대',
      people: [],
      toe: { 장교: 5, 부사관: 12, 용사: 90 },
      events: [],
      surveys: [],
      duties: {},
      dutyNotes: {},
      dutyLog: {},
      remarks: [],
      handovers: [],
      notices: [],
      dutyTypes: [
        D('d_off', '당직사관', ['당직'], 1, ['장교', '부사관']),
        D('d_nco', '당직부사관', ['당직'], 1, ['부사관', '용사']),
        D('d_sol', '당직병', ['당직'], 1, ['용사']),
        D(
          'd_night',
          '불침번',
          [
            '1번초 22:00~23:30',
            '2번초 23:30~01:00',
            '3번초 01:00~02:30',
            '4번초 02:30~04:00',
            '5번초 04:00~05:30',
            '6번초 05:30~06:30'
          ],
          1,
          ['용사']
        ),
        D('d_quick', '번개조', ['5분대기'], 4, ['용사']),
        D('d_cctv', 'CCTV', ['주간', '야간'], 1, ['용사']),
        D('d_comm', '통신근무', ['주간', '야간'], 1, ['용사']),
        D('d_fence', '울타리 순찰', ['오전', '오후', '야간'], 2, ['용사'])
      ],
      places: [
        '생활관',
        '행정반',
        '체력단련실',
        '사이버지식정보방',
        'PX',
        '흡연장',
        '식당',
        '의무대',
        '종교시설',
        '연병장'
      ].map((n, i) => ({ id: 'p' + i, name: n })),
      locations: {},
      timetable: {
        weekday: [
          ['06:30', '07:00', '기상 · 아침점호'],
          ['07:00', '08:30', '아침식사 · 세면'],
          ['08:30', '12:00', '오전 일과'],
          ['12:00', '13:00', '점심식사'],
          ['13:00', '17:30', '오후 일과'],
          ['17:30', '18:30', '저녁식사'],
          ['18:30', '21:00', '개인정비'],
          ['21:00', '21:30', '청소'],
          ['21:30', '22:00', '저녁점호'],
          ['22:00', '06:30', '취침']
        ],
        weekend: [
          ['07:00', '07:30', '기상 · 아침점호'],
          ['07:30', '09:00', '아침식사'],
          ['09:00', '12:00', '개인정비 · 종교활동'],
          ['12:00', '13:00', '점심식사'],
          ['13:00', '17:30', '개인정비'],
          ['17:30', '18:30', '저녁식사'],
          ['18:30', '21:30', '개인정비'],
          ['21:30', '22:00', '저녁점호'],
          ['22:00', '07:00', '취침']
        ]
      },
      checklist: ['당직 열쇠', '무전기', '당직 근무일지', 'CCTV 정상 작동', '행정반 시건'],
      layout: defLayout(),
      scripts: [],
      looks: { '': { admin: { theme: 'light' }, control: { theme: 'light' } } }, // 개인 설정 (화면 모드 · 색)
      memos: [],
      rolls: {},
      widgetCode: {},
      guis: [],
      meals: {},
      ddays: [], // D-day {id,name,date,note}
      fonts: [], // 개발 화면에서 넣은 글꼴 파일 {id,name,data(data URL)}
      ticker: { on: false, lines: [], speed: 2, notice: true }, // 관제 화면 맨 아래 흘러가는 한 줄 공지
      tabs: { order: [], hide: [] }, // 관리 화면 메뉴 순서 · 접어 둘 메뉴
      remarkAuth: '', // 'birth' = 관제 화면에서 REMARK 를 쓸 때 생년월일 6자리로 본인 확인
      quick: {}, // 근무자별 퀵메뉴 { 근무자 이름('' = 공용): [항목 id] }
      oper: '', // 지금 화면을 쓰는 근무자 (변경 기록 · 인수인계서에 들어간다)
      slides: [], // 자동 슬라이드 패널 {id,name,sec,items:[위젯 id]}
      lock: null,
      autoDl: false,
      ydTime: '22:00~24:00', // 연등 기본 시간
      autoClose: 120, // 관제 화면에서 열어 둔 창을 조작 없이 이만큼(초) 지나면 닫는다. 0 = 끄기
      maker: { gap: 3, str: 30, b1: true, b2: true, other: true, hol: {}, per: {}, rest: {} }
    };
  }

  /* ---------- 저장 / 실시간 동기화 ---------- */
  let db = null,
    rev = -1;
  const subs = [],
    cmdSubs = [];
  let bc = null;
  try {
    bc = new BroadcastChannel('cc_sync');
    bc.onmessage = () => check();
  } catch (e) {}
  function norm() {
    if (!Array.isArray(db.ddays)) db.ddays = [];
    if (!Array.isArray(db.fonts)) db.fonts = [];
    db.ticker = Object.assign({ on: false, lines: [], speed: 2, notice: true }, db.ticker || {});
    if (!Array.isArray(db.ticker.lines)) db.ticker.lines = [];
    if (typeof db.oper !== 'string') db.oper = '';
    if (!db.looks || typeof db.looks !== 'object' || Array.isArray(db.looks)) db.looks = {};
    db.looks[''] = db.looks[''] || {};
    // 예전 자료의 theme (관리 · 관제 공통) → 공용 개인 설정으로 옮긴다
    ['admin', 'control'].forEach(pg => {
      if (db.theme) db.looks[''][pg] = Object.assign({}, db.looks[''][pg], { theme: db.theme === 'dark' ? 'dark' : 'light' });
      else if (!db.looks[''][pg]) db.looks[''][pg] = { theme: 'light' };
    });
    delete db.theme;
    if (!db.quick || typeof db.quick !== 'object' || Array.isArray(db.quick)) db.quick = {};
    db.tabs = Object.assign({ order: [], hide: [] }, db.tabs || {});
    if (typeof db.remarkAuth !== 'string') db.remarkAuth = '';
    Object.keys(WIDGETS).forEach(id => {
      if (!db.layout.find(l => l.id === id))
        db.layout.push(
          Object.assign(
            {},
            defLayout().find(l => l.id === id),
            { on: false }
          )
        );
    });
    // 예전의 따로 있던 스크립트는 "스크립트" 화면 안의 개체로 옮긴다 (UI 와 스크립트를 한 트리에서 다룸)
    if (db.scripts && db.scripts.length) {
      const RO = { load: 'Load', minute: 'Minute', time: 'Time', data: 'Data' },
        tr = s => s.trigger || { type: 'load', at: '' };
      const k = db.scripts.map(s =>
        s.kind === 'lua'
          ? {
              id: s.id,
              c: 'LocalScript',
              p: {
                Name: s.name,
                Source: s.code || '',
                Disabled: !s.enabled,
                RunOn: RO[tr(s).type] || 'Load',
                At: tr(s).at || '21:20'
              },
              k: []
            }
          : {
              id: s.id,
              c: 'BlockScript',
              p: {
                Name: s.name,
                Disabled: !s.enabled,
                Trig: { type: tr(s).type, at: tr(s).at || '' },
                Blocks: s.kind === 'code' ? [{ type: 'js', args: { code: s.code || '' } }] : s.blocks || []
              },
              k: []
            }
      );
      let g = (db.guis = db.guis || []).find(x => x.id === 'scripts');
      if (!g) {
        g = {
          id: 'scripts',
          name: '스크립트',
          on: true,
          place: 'screen',
          w: 1280,
          h: 720,
          def: { id: 'scripts-root', c: 'ScreenGui', p: { Name: '스크립트' }, k: [] }
        };
        db.guis.push(g);
      }
      g.def.k.push(...k);
      db.scripts = [];
    }
    // 에디터에서 만든 GUI 중 "위젯" 으로 두는 것은 배치 목록에 함께 넣는다
    if (!db.kinds || typeof db.kinds !== 'object') db.kinds = {};
    if (!Array.isArray(db.kinds.event)) db.kinds.event = defKinds().event;
    if (!Array.isArray(db.kinds.remark)) db.kinds.remark = defKinds().remark;
    if (!Array.isArray(db.kinds.yd) || !db.kinds.yd.length) db.kinds.yd = defKinds().yd; // 연등 장소
    ['cat', 'rank', 'level', 'status'].forEach(k => {
      if (!Array.isArray(db.kinds[k])) db.kinds[k] = defKinds()[k];
      (KFIXS[k] || [])
        .slice()
        .reverse()
        .forEach(n => {
          if (!db.kinds[k].includes(n)) db.kinds[k].unshift(n);
        });
    });
    CATS.length = 0;
    CATS.push(...db.kinds.cat);
    KFIX.forEach(n => {
      if (!db.kinds.event.find(x => x[0] === n)) db.kinds.event.unshift([n, EVT[n]]);
    });
    // 자동 슬라이드 패널도 배치 목록에 함께 넣는다
    if (!Array.isArray(db.slides)) db.slides = [];
    db.slides.forEach(s => {
      s.items = (s.items || []).filter(k => WIDGETS[k]);
      s.sec = Math.max(3, +s.sec || 10);
    });
    const gw = (db.guis || [])
      .filter(g => g.place === 'widget')
      .map(g => 'gui:' + g.id)
      .concat(db.slides.map(s => 'slide:' + s.id));
    db.layout = db.layout.filter(l => WIDGETS[l.id] || gw.includes(l.id));
    gw.forEach(id => {
      if (!db.layout.find(l => l.id === id))
        db.layout.push({
          id,
          x: 0,
          y: Math.max(0, ...db.layout.filter(l => l.on).map(l => l.y + l.h)),
          w: 4,
          h: 4,
          on: true
        });
    });
  }
  /* 자료는 메모리에 두고, 저장은 IndexedDB(용량 제한 없음) + 연결해 둔 자료 파일에 한다.
     처음 값은 시작 코드(launcher)가 자료 파일 · IndexedDB 에서 읽어 넘겨 준다. */
  const BOOT = window.CC_BOOT || {};
  function load(o) {
    if (db && o === undefined) return db;
    if (o === undefined) {
      o = BOOT.data || null;
      if (!o) {
        // 예전 버전이 localStorage 에 남긴 자료 → 옮겨 온다
        try {
          o = JSON.parse(localStorage.getItem(KEY));
          if (o) setTimeout(() => store().then(() => localStorage.removeItem(KEY)).catch(() => {}), 0);
        } catch (e) {}
      } else if (BOOT.dataFrom === 'file') setTimeout(() => store().catch(() => {}), 0); // 자료 파일이 더 새것 → 브라우저에도 넣어 둔다
    }
    const d = defaults();
    db = o && typeof o === 'object' ? o : d;
    for (const k in d) if (db[k] === undefined) db[k] = d[k];
    norm();
    rev = db.rev || 0;
    return db;
  }
  function emit(local) {
    subs.forEach(f => {
      try {
        f(db, local);
      } catch (e) {
        console.error(e);
      }
    });
  }
  /* 모든 수정은 update(fn) 으로: 최신 데이터를 다시 읽고 고친 뒤 저장 → 두 화면이 서로 덮어쓰지 않음 */
  let storeQ = Promise.resolve();
  function store() {
    const json = JSON.stringify(db),
      r = db.rev || 0;
    storeQ = storeQ
      .catch(() => {})
      .then(() => idb('kv', 'readwrite', st => void st.put({ k: 'db', v: json, rev: r, t: Date.now() })))
      .then(() => {
        // 다 쓴 뒤에 다른 창에 알린다
        try {
          localStorage.setItem(REV, String(r));
          bc && bc.postMessage(r);
        } catch (e) {}
      });
    return storeQ;
  }
  function update(fn, why) {
    load();
    db = JSON.parse(JSON.stringify(db));
    const before = snap(db);
    fn(db);
    norm();
    logChange(before, why);
    db.rev = (db.rev || 0) + 1;
    db.savedAt = Date.now();
    rev = db.rev;
    store().catch(() => dlgAlert('저장 실패: 이 PC 의 디스크 공간이 부족하거나 브라우저가 저장을 막았습니다. 설정 · 백업에서 파일로 내려받아 두세요.'));
    file.later();
    emit(true);
    return db;
  }
  /* 자료 파일: html 과 같은 폴더의 "한눈에-자료.js". 한 번 연결해 두면 고칠 때마다 이 파일에 덮어쓴다.
     화면을 열 때는 이 파일을 자동으로 읽으므로, html 과 자료 파일을 같이 옮기면 다른 PC 에서도 그대로 이어진다. */
  const file = {
    h: null,
    at: 0,
    err: '',
    name: BOOT.dataFile || '한눈에-자료.js',
    ok: () => 'showSaveFilePicker' in window,
    text: () => '/* 한눈에 자료 파일 — 한눈에.html 과 같은 폴더에 두세요. 직접 고치지 마세요. */\nwindow.CC_FILE_DATA = ' + JSON.stringify(db) + ';\n',
    async init() {
      try {
        const r = await idb('kv', 'readonly', st => st.get('file'));
        file.h = (r && r.v) || null;
      } catch (e) {}
      return file.status();
    },
    // none: 연결 안 됨 · prompt: 연결했지만 이번에 다시 허용해야 함 · granted: 자동 저장 중
    async status() {
      if (!file.h) return 'none';
      try {
        return (await file.h.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'granted' : 'prompt';
      } catch (e) {
        return 'prompt';
      }
    },
    async link() {
      const h = await window.showSaveFilePicker({
        suggestedName: file.name,
        types: [{ description: '한눈에 자료 파일', accept: { 'text/javascript': ['.js'] } }]
      });
      file.h = h;
      await idb('kv', 'readwrite', st => void st.put({ k: 'file', v: h }));
      await idb('kv', 'readwrite', st => void st.delete('fileSeen'));
      return file.write();
    },
    // 이미 있는 자료 파일을 골라 연결한다. 아직 아무것도 쓰지 않고, 파일에 든 자료의 저장 시각만 돌려준다 (0 = 자료 없음)
    async open() {
      const [h] = await window.showOpenFilePicker({ types: [{ description: '한눈에 자료 파일', accept: { 'text/javascript': ['.js'] } }] });
      if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('파일을 고칠 수 있게 허용해야 연결할 수 있습니다');
      file.h = h;
      await idb('kv', 'readwrite', st => void st.put({ k: 'file', v: h }));
      await idb('kv', 'readwrite', st => void st.delete('fileSeen'));
      return file.peek();
    },
    async allow() {
      if (!file.h) return false;
      if ((await file.h.requestPermission({ mode: 'readwrite' })) !== 'granted') return false;
      return file.write();
    },
    async unlink() {
      file.h = null;
      await idb('kv', 'readwrite', st => void st.delete('file'));
    },
    conflict: null, // {fileAt, mine} — 자료 파일이 다른 곳에서 바뀌어 있어 덮어쓰지 않고 멈춘 상태
    ok2: 0, // 마지막으로 "쓴 내용을 다시 읽어 확인"한 시각
    // 자료 파일에 지금 들어 있는 자료의 저장 시각 (없거나 못 읽으면 0)
    async peek() {
      try {
        const m = /"savedAt":(\d+)/.exec(await (await file.h.getFile()).text());
        return m ? +m[1] : 0;
      } catch (e) {
        return 0;
      }
    },
    seen: async () => ((await idb('kv', 'readonly', st => st.get('fileSeen')).catch(() => null)) || {}).v || 0,
    // 다른 PC 에서 고친 파일을 가져다 놓았는지 살핀다: 우리가 마지막으로 쓴 것도 아니고 지금 자료와도 다르면 충돌
    async probe() {
      if (!file.h || (await file.status()) !== 'granted') return (file.conflict = null);
      const at = await file.peek(),
        seen = await file.seen();
      file.conflict = at && at !== seen && at !== (db.savedAt || 0) ? { fileAt: at, mine: db.savedAt || 0 } : null;
      return file.conflict;
    },
    async write(force) {
      if (!file.h || (await file.status()) !== 'granted') return false;
      try {
        if (!force && (await file.probe())) return false;
        const text = file.text(),
          mine = db.savedAt || 0;
        const w = await file.h.createWritable();
        await w.write(text);
        await w.close();
        // 쓴 내용을 다시 읽어서 온전히 들어갔는지 확인한다
        const back = await (await file.h.getFile()).text();
        if (back.length !== text.length || back.slice(-200) !== text.slice(-200)) throw new Error('파일에 쓴 내용이 온전하지 않습니다');
        await idb('kv', 'readwrite', st => void st.put({ k: 'fileSeen', v: mine }));
        file.at = file.ok2 = Date.now();
        file.err = '';
        file.conflict = null;
        return true;
      } catch (e) {
        file.err = e.message;
        return false;
      }
    },
    // 충돌 때 "파일 쪽 자료를 쓰기": 파일 내용을 읽어 지금 자료를 바꾼다
    async take() {
      const o = JSON.parse((await (await file.h.getFile()).text()).replace(/^[\s\S]*?window\.CC_FILE_DATA\s*=\s*/, '').replace(/;\s*$/, ''));
      if (!o || !Array.isArray(o.people)) throw new Error('자료 파일을 읽을 수 없습니다');
      await idb('kv', 'readwrite', st => void st.put({ k: 'fileSeen', v: +o.savedAt || 0 }));
      update(d => {
        Object.keys(d).forEach(k => delete d[k]);
        Object.assign(d, o);
      }, '자료 파일에서 불러오기');
      file.conflict = null;
      return file.write(true);
    },
    t: 0,
    later() {
      if (!file.h) return;
      clearTimeout(file.t);
      file.t = setTimeout(() => file.write(), 1500);
    },
    download() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([file.text()], { type: 'text/javascript' }));
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  };
  /* 브라우저 저장 공간 사용량 (자료 크기 / 쓸 수 있는 크기) */
  const usage = async () => {
    const size = JSON.stringify(db).length;
    try {
      const e = await navigator.storage.estimate();
      return { size, used: e.usage || 0, quota: e.quota || 0 };
    } catch (e) {
      return { size, used: 0, quota: 0 };
    }
  };
  /* ---------- 변경 기록 · 되돌리기 · 자동 백업 (모두 이 브라우저 안에만 저장) ---------- */
  const LOG = 'cc_log_v1',
    PAGE = /[?&]control\b/.test(location.search) ? '관제' : /[?&]editor\b/.test(location.search) ? '에디터' : '관리';
  const KNAME = {
    unitName: '부대명',
    people: '인원',
    toe: '편제',
    events: '일정',
    surveys: '인원 종합',
    duties: '근무 편성',
    dutyNotes: '근무 메모',
    dutyLog: '근무 기록',
    remarks: 'REMARK',
    handovers: '인수인계서',
    notices: '공지사항',
    dutyTypes: '근무 종류',
    places: '위치판 장소',
    locations: '인원 위치',
    timetable: '일과 시간표',
    checklist: '인수인계 확인 항목',
    layout: '관제 화면 배치',
    theme: '화면 테마',
    looks: '개인 설정',
    memos: '메모',
    rolls: '연명부',
    rollTypes: '열외 내용 목록',
    widgetCode: '기본 위젯 코드',
    guis: 'UI · 스크립트',
    meals: '식단표',
    slides: '자동 슬라이드 패널',
    ddays: 'D-day',
    fonts: '글꼴 파일',
    ticker: '흘러가는 공지',
    oper: '근무자',
    quick: '퀵메뉴',
    tabs: '관리 메뉴 순서',
    remarkAuth: 'REMARK 본인 확인',
    kinds: '종류 목록',
    lock: '잠금 설정',
    autoDl: '자동 백업 설정',
    autoClose: '관제 창 자동 닫기',
    maker: '당직 메이커'
  };
  const snap = d => {
    const o = {};
    for (const k in d) if (k !== 'rev' && k !== 'savedAt') o[k] = JSON.stringify(d[k]);
    return o;
  };
  function diffSum(a, b) {
    // 무엇이 얼마나 바뀌었는지 짧게
    try {
      const x = a === undefined ? undefined : JSON.parse(a),
        y = b === undefined ? undefined : JSON.parse(b);
      if (Array.isArray(x) && Array.isArray(y) && x.concat(y).every(o => o && typeof o === 'object' && o.id)) {
        const X = new Map(x.map(o => [o.id, JSON.stringify(o)])),
          Y = new Map(y.map(o => [o.id, JSON.stringify(o)]));
        let ad = 0,
          rm = 0,
          ch = 0;
        Y.forEach((v, k) => {
          if (!X.has(k)) ad++;
          else if (X.get(k) !== v) ch++;
        });
        X.forEach((v, k) => {
          if (!Y.has(k)) rm++;
        });
        return [ad && `추가 ${ad}`, ch && `수정 ${ch}`, rm && `삭제 ${rm}`].filter(Boolean).join(' · ') || '순서 변경';
      }
      if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y)) {
        const ks = new Set(Object.keys(x).concat(Object.keys(y)));
        let n = 0;
        ks.forEach(k => {
          if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) n++;
        });
        return `${n}곳 변경`;
      }
      if (typeof y === 'string' && y.length < 30 && typeof x === 'string' && x.length < 30) return `${x} → ${y}`;
    } catch (e) {}
    return '변경';
  }
  const getLog = () => {
    try {
      return JSON.parse(localStorage.getItem(LOG)) || [];
    } catch (e) {
      return [];
    }
  };
  function logChange(before, why) {
    try {
      const after = snap(db),
        keys = [...new Set(Object.keys(before).concat(Object.keys(after)))].filter(k => before[k] !== after[k]);
      if (!keys.length) return;
      const log = getLog(),
        now = Date.now(),
        last = log[0],
        sig = keys.slice().sort().join(',');
      const ch = keys.map(k => [
        k,
        k === 'lock' ? (db.lock ? '비밀번호 설정' : '잠금 해제') : diffSum(before[k], after[k])
      ]);
      // 같은 화면에서 같은 항목을 연달아 고치면(글자 입력 등) 한 줄로 합치고, 되돌리기는 처음 상태를 기억한다
      if (last && !why && !last.why && last.page === PAGE && last.sig === sig && now - last.t < 90000) {
        last.t = now;
        last.n = (last.n || 1) + 1;
        last.ch = ch.map(c => [c[0], c[1]]);
        localStorage.setItem(LOG, JSON.stringify(log));
        // 합쳐진 기록은 "처음 상태"는 그대로 두고 "마지막 상태"만 새로 적는다
        const aft2 = {};
        keys.forEach(k => {
          if (k !== 'lock') aft2[k] = after[k] === undefined ? null : after[k];
        });
        idb('undo', 'readonly', st => st.get(last.id))
          .then(r => r && idb('undo', 'readwrite', st => void st.put(Object.assign(r, { after: Object.assign(r.after || {}, aft2) }))))
          .catch(() => {});
        return;
      }
      const e = { id: now + '-' + Math.random().toString(36).slice(2, 6), t: now, page: PAGE, sig, ch };
      if (why) e.why = why;
      if (db.oper) e.who = db.oper;
      log.unshift(e);
      if (log.length > 300) log.length = 300;
      localStorage.setItem(LOG, JSON.stringify(log));
      const und = {},
        aft = {};
      keys.forEach(k => {
        if (k === 'lock') return;
        und[k] = before[k] === undefined ? null : before[k];
        aft[k] = after[k] === undefined ? null : after[k];
      });
      idb('undo', 'readwrite', st => {
        st.put({ id: e.id, t: now, data: und, after: aft });
      })
        .then(() =>
          idb('undo', 'readwrite', st => {
            const rq = st.getAllKeys();
            rq.onsuccess = () => {
              const ks = rq.result.sort();
              ks.slice(0, Math.max(0, ks.length - 40)).forEach(k => st.delete(k));
            };
          })
        )
        .catch(() => {});
    } catch (e) {}
  }
  /* 작은 IndexedDB 도우미 (되돌리기용 이전 상태 · 날짜별 자동 백업). 서버로 나가는 것은 없다 */
  let idbP = null;
  const idbOpen = () =>
    idbP ||
    (idbP = new Promise((res, rej) => {
      try {
        const rq = indexedDB.open('cc_store_v1', 2);
        rq.onupgradeneeded = () => {
          // kv: 자료 본체('db') · 연결한 자료 파일('file')
          [
            ['undo', 'id'],
            ['backup', 'date'],
            ['kv', 'k']
          ].forEach(([n, k]) => {
            if (!rq.result.objectStoreNames.contains(n)) rq.result.createObjectStore(n, { keyPath: k });
          });
        };
        rq.onsuccess = () => {
          rq.result.onversionchange = () => rq.result.close();
          res(rq.result);
        };
        rq.onerror = () => rej(rq.error);
      } catch (e) {
        rej(e);
      }
    }));
  const idb = (store, mode, fn) =>
    idbOpen().then(
      d =>
        new Promise((res, rej) => {
          const tx = d.transaction(store, mode);
          let out;
          const r = fn(tx.objectStore(store));
          if (r && 'onsuccess' in r)
            r.onsuccess = () => {
              out = r.result;
            };
          tx.oncomplete = () => res(out);
          tx.onerror = tx.onabort = () => rej(tx.error);
        })
    );
  /* 되돌리기 병합: cur(지금) 에서 "bef → aft 로 바뀐 부분"만 bef 쪽으로 돌린다 */
  function undoMerge(cur, bef, aft) {
    const J = JSON.stringify,
      idArr = a => Array.isArray(a) && a.every(x => x && typeof x === 'object' && !Array.isArray(x) && x.id != null),
      obj = o => o && typeof o === 'object' && !Array.isArray(o);
    if (idArr(cur) && idArr(bef) && idArr(aft) && cur.length + bef.length + aft.length) {
      const B = new Map(bef.map(x => [x.id, x])),
        Af = new Map(aft.map(x => [x.id, x]));
      // 그 변경에서 새로 생긴 항목은 빼고, 고쳐진 항목은 이전 내용으로
      const res = cur.filter(x => !(Af.has(x.id) && !B.has(x.id))).map(x => (B.has(x.id) && Af.has(x.id) && J(B.get(x.id)) !== J(Af.get(x.id)) ? B.get(x.id) : x));
      // 그 변경에서 지워진 항목은 원래 자리 근처에 다시 넣는다
      bef.forEach((x, i) => {
        if (!Af.has(x.id) && !res.some(y => y.id === x.id)) res.splice(Math.min(i, res.length), 0, x);
      });
      // 순서만 바꾼 변경(배치 등)이면 이전 순서로
      if (bef.length === aft.length && bef.every(x => Af.has(x.id)) && J(bef.map(x => x.id)) !== J(aft.map(x => x.id))) {
        const ord = new Map(bef.map((x, i) => [x.id, i]));
        res.sort((a, b) => (ord.has(a.id) ? ord.get(a.id) : 1e9) - (ord.has(b.id) ? ord.get(b.id) : 1e9));
      }
      return res;
    }
    if (obj(cur) && obj(bef) && obj(aft)) {
      const res = Object.assign({}, cur);
      new Set(Object.keys(bef).concat(Object.keys(aft))).forEach(k => {
        if (J(bef[k]) === J(aft[k])) return;
        if (k in bef) res[k] = bef[k];
        else delete res[k];
      });
      return res;
    }
    return bef;
  }
  const undoIds = () => idb('undo', 'readonly', st => st.getAllKeys()).catch(() => []);
  async function undoChange(id) {
    const r = await idb('undo', 'readonly', st => st.get(id));
    if (!r) return false;
    update(d => {
      Object.keys(r.data).forEach(k => {
        const bef = r.data[k] === null ? undefined : JSON.parse(r.data[k]);
        // 그 변경이 건드린 항목만 되돌린다. 그 뒤에 다른 사람이 더한 · 고친 다른 항목은 그대로 둔다
        const v = r.after && k in r.after ? undoMerge(d[k], bef, r.after[k] === null ? undefined : JSON.parse(r.after[k])) : bef;
        if (v === undefined) delete d[k];
        else d[k] = v;
      });
    }, '되돌리기');
    return true;
  }
  const clearLog = () => {
    localStorage.removeItem(LOG);
    return idb('undo', 'readwrite', st => st.clear()).catch(() => {});
  };
  /* 자동 백업: 하루에 한 번 그날의 자료를 통째로 보관 (최근 14일) */
  async function autoBackup(force) {
    try {
      const date = today(),
        has = await idb('backup', 'readonly', st => st.getKey(date));
      if (has && !force) return false;
      const data = JSON.stringify(load());
      await idb('backup', 'readwrite', st => {
        st.put({ date, t: Date.now(), size: data.length, rev: db.rev || 0, data });
      });
      await idb('backup', 'readwrite', st => {
        const rq = st.getAllKeys();
        rq.onsuccess = () => {
          const ks = rq.result.sort();
          ks.slice(0, Math.max(0, ks.length - 14)).forEach(k => st.delete(k));
        };
      });
      return true;
    } catch (e) {
      return false;
    }
  }
  const backups = () =>
    idb('backup', 'readonly', st => st.getAll())
      .then(l =>
        l.map(b => ({ date: b.date, t: b.t, size: b.size, rev: b.rev })).sort((a, b) => (a.date < b.date ? 1 : -1))
      )
      .catch(() => null);
  const backupGet = date => idb('backup', 'readonly', st => st.get(date)).then(b => (b ? b.data : null));
  addEventListener('DOMContentLoaded', () => {
    setTimeout(autoBackup, 3000);
    file.init();
    setInterval(autoBackup, 3600000);
  });

  /* ---------- 잠금 (관리 · 에디터 화면). 이 PC 를 같이 쓰는 사람이 설정을 함부로 못 바꾸게 하는 용도 ---------- */
  const UNL = 'cc_unlock_v1';
  async function pwHash(pw, salt) {
    const t = salt + '|' + pw;
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 2166136261;
      for (let r = 0; r < 2000; r++)
        for (let i = 0; i < t.length; i++) {
          h ^= t.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
      return 'f' + (h >>> 0).toString(16);
    }
  }
  const lock = {
    on: () => !!(db && db.lock && db.lock.hash),
    open: () => !lock.on() || sessionStorage.getItem(UNL) === db.lock.hash,
    async test(pw) {
      return lock.on() && (await pwHash(pw, db.lock.salt)) === db.lock.hash;
    },
    async set(pw) {
      const salt = Math.random().toString(36).slice(2, 10),
        hash = await pwHash(pw, salt);
      update(d => {
        d.lock = { salt, hash };
      });
      sessionStorage.setItem(UNL, hash);
    },
    clear() {
      update(d => {
        d.lock = null;
      });
      sessionStorage.removeItem(UNL);
    },
    close() {
      sessionStorage.removeItem(UNL);
      lock.guard();
    },
    /* 잠겨 있으면 화면 전체를 가리고 비밀번호를 묻는다 */
    guard() {
      if (lock.open() || document.querySelector('.lockscr')) return;
      const el = document.createElement('div');
      el.className = 'lockscr';
      el.innerHTML = `<form class="lockbox"><span class="dlg-ic">${icon('lock')}</span><h2>잠겨 있습니다</h2><p>${esc(db.unitName)} ${PAGE} 화면은 비밀번호가 있어야 열 수 있습니다.</p><input type="password" autocomplete="off" placeholder="비밀번호"><div class="lockmsg"></div><button class="pri">열기</button></form>`;
      const inp = el.querySelector('input'),
        msg = el.querySelector('.lockmsg');
      el.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        if (await lock.test(inp.value)) {
          sessionStorage.setItem(UNL, db.lock.hash);
          document.removeEventListener('keydown', trap, true);
          document.removeEventListener('focusin', keep, true);
          el.remove();
        } else {
          msg.textContent = '비밀번호가 맞지 않습니다';
          inp.value = '';
          inp.focus();
          el.querySelector('.lockbox').classList.remove('shake');
          void el.offsetWidth;
          el.querySelector('.lockbox').classList.add('shake');
        }
      });
      const trap = e => {
          if (!el.contains(e.target)) {
            e.stopPropagation();
            e.preventDefault();
            inp.focus();
          }
        },
        keep = e => {
          if (!el.contains(e.target)) inp.focus();
        };
      document.addEventListener('keydown', trap, true);
      document.addEventListener('focusin', keep, true);
      document.body.append(el);
      inp.focus();
    },
    /* 화면을 열 때 한 번 부른다. 10분 동안 조작이 없으면 다시 잠근다 */
    watch() {
      let last = Date.now();
      ['pointerdown', 'keydown'].forEach(n =>
        addEventListener(
          n,
          () => {
            last = Date.now();
          },
          true
        )
      );
      setInterval(() => {
        if (lock.on() && lock.open() && Date.now() - last > 600000) lock.close();
        else if (lock.on() && !lock.open()) lock.guard();
        else if (!lock.on()) {
          const l = document.querySelector('.lockscr');
          if (l) location.reload();
        }
      }, 2000);
      lock.guard();
    }
  };
  let checking = false;
  function check() {
    const r = +localStorage.getItem(REV) || 0;
    if (r === rev || checking) return;
    checking = true;
    idb('kv', 'readonly', st => st.get('db'))
      .then(x => {
        checking = false;
        if (!x || x.rev === rev) return;
        load(JSON.parse(x.v));
        emit(false);
      })
      .catch(() => {
        checking = false;
      });
  }
  window.addEventListener('storage', e => {
    if (e.key === REV) check();
    if (e.key === CMD && e.newValue) {
      try {
        const c = JSON.parse(e.newValue);
        // 에디터에서 프로그램 코드를 고쳐 저장했을 때: 관제는 바로 다시 열고, 관리는 입력 중일 수 있어 알리기만 한다
        if (c.reload) {
          if (/^control/.test(location.search.slice(1))) return location.reload();
          if (/^admin/.test(location.search.slice(1))) toast('프로그램 코드가 바뀌었습니다. 새로고침(F5)하면 적용됩니다.');
        }
        cmdSubs.forEach(f => f(c));
      } catch (x) {}
    }
  });
  setInterval(check, 1000);
  const sendCmd = c => localStorage.setItem(CMD, JSON.stringify(Object.assign({ t: Date.now() }, c)));

  /* ---------- 인원 / 계산 ---------- */
  /* ---- "상병 전역일까, 병장 전역일까" 계산기 (기존 계산기 아티팩트의 규칙 그대로) ---- */
  const PUN = [
      ['gy', '견책·근신', 1],
      ['hj', '휴가제한', 2],
      ['gg', '군기교육대', 3]
    ],
    CAP = { c1: 2, c2: 1 };
  const zeroMiss = () => ({ c1: { gy: 0, hj: 0, gg: 0, bg: 0 }, c2: { gy: 0, hj: 0, gg: 0, bg: 0 } });
  function rankCalc(enl, svc, miss, man) {
    miss = miss || zeroMiss();
    man = man || [];
    svc = +svc || 18;
    const e = pd(enl),
      first = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1),
      days = (a, b) => Math.round((b - a) / 864e5);
    const n1 = man[0] ? pd(man[0]) : first(e, e.getDate() === 1 ? 2 : 3),
      n2 = man[1] ? pd(man[1]) : first(n1, 6),
      n3 = man[2] ? pd(man[2]) : first(n1, 12);
    const outS = addDays(addMonths(enl, svc), -1),
      out = pd(outS),
      eve = pd(addDays(outS, -1)),
      after = pd(addDays(outS, 1));
    const sumC = c => PUN.reduce((t, x) => t + (+c[x[0]] || 0) * x[2], 0);
    // 징계로 밀린 개월 + 병기본 누락 개월을 그대로 더한다 (겹쳐서 일부만 반영하는 예외는 두지 않는다)
    const dl = k => sumC(miss[k]) + Math.min(+miss[k].bg || 0, CAP[k]);
    const part = () => false;
    const d1 = dl('c1'),
      d2 = dl('c2'),
      T = d1 + d2;
    const kk = Math.max(0, (eve.getFullYear() - n3.getFullYear()) * 12 + eve.getMonth() - n3.getMonth() + 1);
    const r2 = first(n2, d1);
    let r3 = first(n3, T);
    const warns = [];
    if (r2 >= r3) {
      r3 = first(r2, 1);
      warns.push(
        '상병 진급일이 원래 병장 진급일 이후로 밀렸어요. 병장 진급일은 상병 진급 다음 달로 잡았어요. 이 경우는 부대 인사과에 꼭 확인하세요.'
      );
    }
    const f = d => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`,
      seg = (n, a, b, c) => ({ n, a, b, c });
    const C = ['#a9b394', '#7b8a5c', '#4f5f35', '#e4572e'];
    let v, why, col, segs, p3;
    if (r2 > out) {
      v = '상병 진급 전 전역';
      col = 'var(--dim)';
      why = `상병 진급일(${f(r2)})이 전역일보다 늦어요. 부대에 확인이 필요해요.`;
      segs = [seg('이병', e, n1, C[0]), seg('일병', n1, out, C[1])];
      p3 = null;
    } else if (r3 <= out) {
      v = '병장 전역';
      col = C[3];
      why = `병장으로 ${days(r3, out) + 1}일 복무하고 전역해요.`;
      p3 = r3;
      segs = [
        seg('이병', e, n1, C[0]),
        seg('일병', n1, r2, C[1]),
        seg('상병', r2, r3, C[2]),
        seg('병장', r3, out, C[3])
      ];
    } else {
      // 병장 진급 예정일이 전역일보다 늦은 경우: 계산은 상병 전역으로 두고, 전역 전 진급 여부는 부대 재량이라고만 알린다
      v = '상병 전역';
      col = C[2];
      why = `병장 진급 예정일(${f(r3)})이 전역일보다 늦어요. 부대 재량에 따라 전역 전에 병장으로 진급시킬 수도 있어요.`;
      p3 = null;
      segs = [seg('이병', e, n1, C[0]), seg('일병', n1, r2, C[1]), seg('상병', r2, after, C[2])];
    }
    return {
      e,
      n1,
      n2,
      n3,
      r2,
      r3,
      out,
      eve,
      d1,
      d2,
      T,
      kk,
      v,
      why,
      col,
      segs,
      warns,
      f,
      days,
      part: { c1: part('c1'), c2: part('c2') },
      enlist: enl,
      p1: ymd(n1),
      p2: r2 > out ? '9999-12-31' : ymd(r2),
      p3: p3 ? ymd(p3) : '9999-12-31',
      dis: outS
    };
  }
  const service = (enlist, months, miss) => rankCalc(enlist, months, miss);
  const rankAt = (sv, d) => (d < sv.p1 ? '이병' : d < sv.p2 ? '일병' : d < sv.p3 ? '상병' : '병장');
  const disOf = p => p.discharge || (p.cat === '용사' && p.enlist ? service(p.enlist, p.months).dis : '');
  function rankOf(p, d) {
    if (p.rank) return p.rank;
    if (p.cat === '용사' && p.enlist) return rankAt(service(p.enlist, p.months, p.miss), d || today());
    return '';
  }
  const pl = p => (p ? (rankOf(p) + ' ' + p.name).trim() : '(삭제됨)');
  const byId = (d, id) => d.people.find(p => p.id === id);
  const names = (d, ids) => (ids || []).map(i => pl(byId(d, i))).join(', ');
  const active = (d, day) =>
    d.people.filter(p => {
      const x = disOf(p);
      return !x || x >= (day || today());
    });
  function awayMap(d, day) {
    // pid -> 종류
    const m = {};
    const ok = new Set(active(d, day).map(p => p.id));
    d.events.forEach(e => {
      if (AWAY.includes(e.type) && e.start <= day && day <= e.end)
        (e.pids || []).forEach(i => {
          if (ok.has(i) && !m[i]) m[i] = e.type;
        });
    });
    return m;
  }
  const awayOn = (d, day, type) => {
    const m = awayMap(d, day);
    return d.people.filter(p => m[p.id] && (!type || m[p.id] === type));
  };
  function returnees(d, day) {
    const s = new Set();
    d.events.forEach(e => {
      if (['휴가', '외박', '파견', '입원'].includes(e.type) && e.end === day) (e.pids || []).forEach(i => s.add(i));
    });
    return d.people.filter(p => s.has(p.id));
  }
  const discharging = (d, day) => d.people.filter(p => disOf(p) === day);
  /* D-day: 지나간 것은 빼고 가까운 순서. n = 남은 날 (0 = 당일) */
  const ddayList = (d, day) =>
    (d.ddays || [])
      .filter(x => x.date && x.date >= day)
      .map(x => Object.assign({ n: diffDays(day, x.date) }, x))
      .sort((a, b) => a.n - b.n);
  const birthdays = (d, day) => active(d, day).filter(p => p.birth && p.birth.slice(5) === day.slice(5));
  function strength(d, day) {
    const act = active(d, day),
      m = awayMap(d, day),
      z = () => {
        const o = { 계: 0, names: [] };
        CATS.forEach(c => (o[c] = 0));
        return o;
      };
    const tot = z(),
      cur = z(),
      aw = {};
    AWAY.forEach(t => (aw[t] = z()));
    act.forEach(p => {
      if (!CATS.includes(p.cat)) return;
      tot[p.cat]++;
      tot.계++;
      const t = m[p.id];
      if (t) {
        aw[t][p.cat]++;
        aw[t].계++;
        aw[t].names.push(pl(p));
      } else {
        cur[p.cat]++;
        cur.계++;
      }
    });
    return { tot, cur, aw };
  }
  function fill(d) {
    const act = active(d, today()),
      r = [];
    let tc = 0,
      tt = 0;
    CATS.forEach(c => {
      const n = act.filter(p => p.cat === c).length,
        t = +d.toe[c] || 0;
      tc += n;
      tt += t;
      r.push({ cat: c, cur: n, toe: t, pct: t ? (n / t) * 100 : 0 });
    });
    r.push({ cat: '총계', cur: tc, toe: tt, pct: tt ? (tc / tt) * 100 : 0 });
    return r;
  }
  const svStatus = s => {
    const n = stamp().replace(' ', 'T');
    return n < s.start ? '예정' : n > s.end ? '종료' : '진행중';
  };
  const svTargets = (d, s) =>
    active(d, today()).filter(p => !s.targets || !s.targets.length || s.targets.includes(p.cat));
  function svResult(d, s) {
    const tg = svTargets(d, s),
      by = {};
    s.options.forEach(o => (by[o] = []));
    const none = [];
    tg.forEach(p => {
      const r = s.responses[p.id];
      if (r && by[r.v]) by[r.v].push(pl(p) + (r.memo ? `(${r.memo})` : ''));
      else none.push(pl(p));
    });
    return { by, none, total: tg.length, done: tg.length - none.length };
  }
  /* 달력 한 칸: 훈련·행사(띠) + 휴가/외박/외출 구역(출발 · 복귀 · 당일 · 진행 중) + 전역 · 생일 */
  function dayItems(d, day) {
    const top = [],
      etc = [],
      g = {},
      lv = new Set();
    d.events.forEach(e => {
      if (!(e.start <= day && day <= e.end)) return;
      const c = evColor(e.type);
      if (!AWAY.includes(e.type))
        return top.push({ c, t: (e.time && e.start === day ? e.time + ' ' : '') + (e.title || e.type) });
      if (e.type === '휴가') (e.pids || []).forEach(i => lv.add(i));
      const x = (g[e.type] = g[e.type] || { type: e.type, c, go: [], back: [], same: [], mid: [] }),
        nm = (e.pids || []).map(i => (byId(d, i) || {}).name || '?');
      if (e.start === e.end) x.same.push(...nm.map((n, i) => (i === 0 && e.time ? e.time + ' ' + n : n)));
      else if (day === e.start) x.go.push(...nm);
      else if (day === e.end) x.back.push(...nm);
      else x.mid.push(...nm);
    });
    discharging(d, day).forEach(p => etc.push({ c: '#d9722c', tag: '전역', t: p.name }));
    d.people.forEach(p => {
      if (p.birth && p.birth.slice(5) === day.slice(5)) etc.push({ c: '#c2588f', tag: '생일', t: p.name });
    });
    return {
      top,
      groups: ['휴가', '외박', '외출', '파견', '입원'].filter(k => g[k]).map(k => g[k]),
      etc,
      leave: lv.size
    };
  }
  function shortNames(d, ids, n) {
    ids = ids || [];
    n = n || 2;
    const s = ids
      .slice(0, n)
      .map(i => (byId(d, i) || {}).name || '?')
      .join(', ');
    return s + (ids.length > n ? ` 외 ${ids.length - n}` : '');
  }
  const ttToday = d => d.timetable[[0, 6].includes(new Date().getDay()) ? 'weekend' : 'weekday'];

  /* ---------- 공용 화면 조각 ---------- */
  const view = {
    calendar(d, y, m, max) {
      const first = new Date(y, m, 1),
        start = new Date(y, m, 1 - first.getDay()),
        t = today();
      max = max || 4;
      let h =
        '<table class="cal"><tr>' +
        DOW.map((w, i) => `<th class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</th>`).join('') +
        '</tr>';
      const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
      for (let w = 0; w < weeks; w++) {
        h += '<tr>';
        for (let i = 0; i < 7; i++) {
          const dt = new Date(start);
          dt.setDate(start.getDate() + w * 7 + i);
          const s = ymd(dt),
            it = dayItems(d, s);
          const li = a => esc(a.join(', '));
          h +=
            `<td data-date="${s}" class="${it.leave ? 'hasn ' : ''}${dt.getMonth() !== m ? 'out ' : ''}${s === t ? 'today ' : ''}${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}"><div class="cell"><span class="dn">${dt.getDate()}</span>` +
            it.top
              .map(x => `<span class="it solid" style="background:${x.c}" title="${esc(x.t)}">${esc(x.t)}</span>`)
              .join('') +
            it.groups
              .map(
                x =>
                  `<div class="grp" style="--c:${x.c}"><b>${x.type}</b><div>${x.go.length ? `<p><i class="go">출발</i>${li(x.go)}</p>` : ''}${x.back.length ? `<p><i class="bk">복귀</i>${li(x.back)}</p>` : ''}${x.same.length ? `<p>${li(x.same)}</p>` : ''}${x.mid.length ? `<p class="midn">${li(x.mid)}</p>` : ''}</div></div>`
              )
              .join('') +
            it.etc.map(x => `<span class="it" style="--c:${x.c}"><b>${x.tag}</b> ${esc(x.t)}</span>`).join('') +
            '</div>' +
            (it.leave ? `<span class="lvn" title="이 날 휴가자 ${it.leave}명">휴가 <b>${it.leave}</b></span>` : '') +
            '</td>';
        }
        h += '</tr>';
      }
      return h + '</table>';
    },
    calClip() {},
    calLegend: () =>
      '<span class="callg"><span class="lgo">출발</span><span class="lbk">복귀</span>' +
      kinds(db || {}, 'event').filter(k => !['파견', '입원', '기타'].includes(k)).map(k => `<i style="background:${evColor(k)}"></i>${esc(k)}`).join('') +
      '<i style="background:#d9722c"></i>전역<i style="background:#c2588f"></i>생일</span>',
    dayDetail(d, day) {
      const ev = d.events.filter(e => e.start <= day && day <= e.end),
        dis = discharging(d, day),
        bd = d.people.filter(p => p.birth && p.birth.slice(5) === day.slice(5));
      if (!ev.length && !dis.length && !bd.length) return '<p class="dim">등록된 일정이 없습니다.</p>';
      const st = e =>
        !AWAY.includes(e.type) || e.start === e.end ? '' : day === e.start ? ' 출발' : day === e.end ? ' 복귀' : ' 중';
      return (
        ev
          .map(
            e =>
              `<div style="margin:8px 0"><span class="chip" style="background:${evColor(e.type)}">${esc(e.type + st(e))}</span> <b>${esc(e.title || names(d, e.pids) || e.type)}</b>` +
              `<div class="dim" style="margin-left:4px">${e.start}${e.end !== e.start ? ' ~ ' + e.end : ''} ${esc(e.time || '')}${e.title && e.pids && e.pids.length ? '<br>' + esc(names(d, e.pids)) : ''}${e.note ? '<br>' + esc(e.note) : ''}</div></div>`
          )
          .join('') +
        dis
          .map(
            p =>
              `<div style="margin:8px 0"><span class="chip" style="background:#d9722c">전역</span> <b>${esc(pl(p))}</b></div>`
          )
          .join('') +
        bd
          .map(
            p =>
              `<div style="margin:8px 0"><span class="chip" style="background:#c2588f">생일</span> <b>${esc(pl(p))}</b></div>`
          )
          .join('')
      );
    },
    strength(d, day) {
      const s = strength(d, day || today()),
        row = (n, o, cls) =>
          `<tr class="${cls || ''}"><th>${n}</th>${CATS.map(c => `<td>${o[c]}</td>`).join('')}<td class="b">${o.계}</td><td class="l" style="font-size:12px">${esc((o.names || []).join(', '))}</td></tr>`;
      return (
        `<table><tr><th>구분</th>${CATS.map(c => `<th>${esc(c)}</th>`).join('')}<th>계</th><th class="l">비고</th></tr>${row('총원', s.tot)}` +
        AWAY.filter(t => s.aw[t].계 || ['휴가', '외출', '외박'].includes(t))
          .map(t => row(t, s.aw[t]))
          .join('') +
        row('현재원', s.cur, 'b') +
        '</table>'
      );
    },
    fill(d) {
      return (
        '<table><tr><th>구분</th><th>편제</th><th>현재원</th><th>보직률</th><th style="width:38%"></th></tr>' +
        fill(d)
          .map(
            r =>
              `<tr class="${r.cat === '총계' ? 'b' : ''}"><th>${r.cat}</th><td>${r.toe}</td><td>${r.cur}</td><td>${r.pct.toFixed(1)}%</td><td><div class="bar"><i style="width:${Math.min(100, r.pct)}%"></i></div></td></tr>`
          )
          .join('') +
        '</table>'
      );
    },
    duty(d, day) {
      const dd = d.duties[day] || {};
      let h = '';
      d.dutyTypes.forEach(t => {
        const a = dd[t.id];
        if (!a || !a.some(x => x && x.length)) return;
        h +=
          `<tr><th rowspan="${t.shifts.length}">${esc(t.name)}</th>` +
          t.shifts
            .map(
              (s, i) =>
                `${i ? '<tr>' : ''}<td class="l dim" style="font-size:12px">${esc(s)}</td><td class="l b">${esc(names(d, a[i])) || '<span class="dim">-</span>'}</td></tr>`
            )
            .join('');
      });
      h = h ? `<table>${h}</table>` : '<p class="dim">등록된 근무가 없습니다.</p>';
      const lg = d.dutyLog[day] || [];
      if (lg.length)
        h +=
          '<div style="margin-top:6px"><span class="chip" style="background:#c94a4a">근무 변경</span>' +
          lg
            .map(
              l =>
                `<div style="font-size:12px">· ${esc(l.duty)} ${esc(l.shift)}: ${esc(l.from)} → <b>${esc(l.to)}</b> <span class="dim">(${esc(l.reason)})</span></div>`
            )
            .join('') +
          '</div>';
      if (d.dutyNotes[day])
        h += `<div style="margin-top:6px"><span class="chip" style="background:#b8922a">예외 · 특이사항</span><div style="white-space:pre-wrap;font-size:13px">${esc(d.dutyNotes[day])}</div></div>`;
      return h;
    },
    calcForm(st, d) {
      const sol = active(d).filter(p => p.cat === '용사' && p.enlist),
        r = st.enl ? rankCalc(st.enl, st.svc, st.miss, st.man) : null;
      const step = (k, x) =>
        `<div class="crow"><div>${x[1]}<small>${x[0] === 'bg' ? `심사에서 탈락 1회당 1개월 · 최대 ${CAP[k]}회` : `1회당 ${x[2]}개월 심사 제외`}</small></div><div class="cstep"><button type="button" data-cs="${k}" data-ck="${x[0]}" data-cd="-1">−</button><output>${+st.miss[k][x[0]] || 0}</output><button type="button" data-cs="${k}" data-ck="${x[0]}" data-cd="1">+</button></div></div>`;
      const rows = k =>
        PUN.concat([['bg', '병기본 진급누락', 1]])
          .map(x => step(k, x))
          .join('');
      return (
        `<div class="row" style="margin-bottom:8px"><select data-calc="pid"><option value="">직접 입력</option>${sol.map(p => `<option value="${p.id}" ${st.pid === p.id ? 'selected' : ''}>${esc(pl(p))}</option>`).join('')}</select>` +
        `<label>입대일 <input type="date" data-calc="enl" value="${esc(st.enl || '')}"></label><select data-calc="svc">${Object.entries(
          BRANCH
        )
          .map(([k, v]) => `<option value="${v}" ${+st.svc === v ? 'selected' : ''}>${k}</option>`)
          .join('')}</select></div>` +
        `<details ${st.man ? 'open' : ''}><summary>정상 진급일 직접 수정 (부대 일정과 다를 때)</summary><div class="row" style="margin:6px 0">${['일병', '상병', '병장'].map((n, i) => `<label>${n} <input type="date" data-calc="m${i}" value="${r ? ymd([r.n1, r.n2, r.n3][i]) : ''}"></label>`).join('')}<button type="button" class="sm" data-cact="auto">자동 계산으로 되돌리기</button></div></details>` +
        `<div class="cgrid"><div><b>일병 때 진급 누락</b><div class="dim" style="font-size:12px">상병 · 병장 진급일이 같이 밀려요. 병기본 누락은 최대 2개월.</div>${rows('c1')}</div><div><b>상병 때 진급 누락</b><div class="dim" style="font-size:12px">병장 진급일이 밀려요. 병기본 누락은 최대 1개월.</div>${rows('c2')}</div></div>` +
        `<div class="row" style="margin-top:6px"><button type="button" class="sm" data-cact="clr">누락 항목 모두 지우기</button></div>`
      );
    },
    calcOut(st) {
      if (!st.enl) return '<p class="dim">입대일을 넣어 주세요. 진급일과 전역 계급을 계산합니다.</p>';
      const r = rankCalc(st.enl, st.svc, st.miss, st.man),
        tot = r.days(r.e, r.out) + 1,
        t = today(),
        left = diffDays(t, r.dis);
      const D = [
        ['입대', r.e],
        ['일병', r.n1],
        ['상병', r.r2],
        ['병장', r.r3 > r.out ? null : r.r3],
        ['전역', r.out]
      ];
      return (
        `<div class="dim" style="font-size:12px">판정 결과</div><div class="cverdict" style="color:${r.col}">${r.v}</div><div class="dim">${esc(r.why)}</div>` +
        `<div class="cbar">${r.segs
          .filter(x => x.b > x.a)
          .map(x => {
            const dd = r.days(x.a, x.b),
              pc = Math.max((dd / tot) * 100, 2.5);
            return `<div style="width:${pc}%;background:${x.c}" title="${x.n} ${dd}일">${pc > 9 ? x.n : ''}</div>`;
          })
          .join('')}</div>` +
        `<div class="cdates">${D.filter(x => x[1])
          .map(
            ([n, d]) =>
              `<div><span>${n}${n === '상병' && r.d1 ? ` (+${r.d1}개월)` : ''}${n === '병장' && r.T && r.r3 <= r.out ? ` (+${r.T}개월)` : ''}</span><b>${r.f(d)}</b></div>`
          )
          .join('')}</div>` +
        `<div style="margin-top:6px">상병 진급 <b class="badc">${r.d1}개월</b> 밀림 / 병장 진급 <b class="badc">${r.d2}개월</b> 밀림 <span class="dim">· 전역까지 ${left >= 0 ? 'D-' + left : '전역 후 ' + -left + '일'}</span></div>` +
        r.warns.map(x => `<div class="cwarn">${esc(x)}</div>`).join('') +
        '<div class="dim" style="font-size:12px;margin-top:6px">실제 진급일과 전역 계급은 부대 인사과 기준이 우선입니다.</div>'
      );
    },
    /* 계산기 입력 처리 (관제 · 관리 공용). 다시 그려야 하면 true */
    calcInput(st, d, t) {
      const k = t.dataset.calc,
        v = t.value;
      if (k === 'pid') {
        st.pid = v;
        const p = byId(d, v);
        if (p) {
          st.enl = p.enlist;
          st.svc = p.months || 18;
          st.miss = JSON.parse(JSON.stringify(p.miss || zeroMiss()));
          st.man = null;
        }
        return true;
      }
      if (k === 'enl') {
        st.enl = v;
        st.man = null;
        return true;
      }
      if (k === 'svc') {
        st.svc = +v;
        return false;
      }
      if (k && k[0] === 'm' && v && st.enl) {
        const r = rankCalc(st.enl, st.svc, st.miss, st.man);
        st.man = st.man || [ymd(r.n1), ymd(r.n2), ymd(r.n3)];
        st.man[+k[1]] = v;
        return false;
      }
      return false;
    },
    calcClick(st, t) {
      if (t.dataset.cs) {
        const k = t.dataset.cs,
          c = t.dataset.ck;
        st.miss[k][c] = Math.max(0, Math.min(c === 'bg' ? CAP[k] : 9, (+st.miss[k][c] || 0) + +t.dataset.cd));
        return true;
      }
      if (t.dataset.cact === 'auto') {
        st.man = null;
        return true;
      }
      if (t.dataset.cact === 'clr') {
        st.miss = zeroMiss();
        return true;
      }
      return false;
    }
  };
  const calcState = () => ({ pid: '', enl: '', svc: 18, man: null, miss: zeroMiss() });

  /* ---------- 모달 / 토스트 / 이름 선택 ---------- */
  function modal(title, body, foot) {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><div class="mb"></div><div class="mf"></div></div>`;
    const mb = bg.querySelector('.mb'),
      mf = bg.querySelector('.mf');
    if (typeof body === 'string') mb.innerHTML = body;
    else mb.append(body);
    const close = () => {
      bg.classList.add('out');
      setTimeout(() => bg.remove(), 150);
    };
    (foot || [['닫기']]).forEach(([t, fn, cls]) => {
      const b = document.createElement('button');
      b.textContent = t;
      if (cls) b.className = cls;
      b.onclick = () => {
        if (!fn || fn(mb) !== false) close();
      };
      mf.append(b);
    });
    bg.addEventListener('mousedown', e => {
      if (e.target === bg) close();
    });
    document.body.append(bg);
    const f = mb.querySelector('input,textarea,select');
    if (f) f.focus();
    return { el: mb, close };
  }
  /* 브라우저 기본 알림창(alert · confirm · prompt) 대신 쓰는 창. 모두 Promise 를 돌려준다.
     Enter = 확인, Esc = 취소. 삭제 · 초기화 · 덮어쓰기를 묻는 창은 확인 단추가 빨갛게 나온다 */
  function dlg(kind, msg, def, type) {
    return new Promise(res => {
      const prev = document.activeElement,
        danger = kind !== 'alert' && /삭제|초기화|덮어|지우|되돌|바꿉니다/.test(msg),
        ic = kind === 'alert' ? 'info' : danger ? 'triangle-alert' : kind === 'prompt' ? 'pencil' : 'circle-help';
      const bg = document.createElement('div');
      bg.className = 'modal-bg dlg-bg';
      bg.innerHTML = `<div class="modal dlg ${danger ? 'danger' : ''}" role="alertdialog" aria-modal="true"><div class="dlg-b"><span class="dlg-ic">${icon(ic)}</span><div class="dlg-m"><p>${esc(msg)}</p>${kind === 'prompt' ? `<input type="${type || 'text'}" autocomplete="off" class="dlg-in" value="${esc(def || '')}">` : ''}</div></div><div class="mf">${kind === 'alert' ? '' : '<button data-d="0">취소</button>'}<button class="${danger ? 'bad' : 'pri'}" data-d="1">확인</button></div></div>`;
      const inp = bg.querySelector('.dlg-in'),
        ok = bg.querySelector('[data-d="1"]');
      const done = v => {
        document.removeEventListener('keydown', key, true);
        bg.classList.add('out');
        setTimeout(() => bg.remove(), 150);
        if (prev && prev.focus && document.contains(prev)) prev.focus();
        res(kind === 'alert' ? undefined : kind === 'prompt' ? (v ? inp.value : null) : !!v);
      };
      const key = e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          done(kind === 'alert');
        } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          e.stopPropagation();
          done(true);
        } else if (e.key === 'Tab') {
          const f = [...bg.querySelectorAll('input,button')],
            i = f.indexOf(document.activeElement);
          e.preventDefault();
          f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        } else if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') e.stopPropagation();
      };
      document.addEventListener('keydown', key, true);
      bg.addEventListener('click', e => {
        e.stopPropagation();
        const b = e.target.closest('[data-d]');
        if (b) done(b.dataset.d === '1');
      });
      bg.addEventListener('mousedown', e => {
        if (e.target === bg && kind === 'alert') done(true);
      });
      document.body.append(bg);
      if (inp) {
        inp.focus();
        inp.select();
      } else ok.focus();
    });
  }
  const dlgAlert = m => dlg('alert', String(m)),
    dlgConfirm = m => dlg('confirm', String(m)),
    dlgPrompt = (m, d, type) => dlg('prompt', String(m), d, type);
  /* 오른쪽 누름 메뉴. items: '-'(구분선) · '글자'(작은 제목) · [이름, 아이콘, 함수, {bad, off, key}] */
  function menu(ev, items) {
    ev.preventDefault();
    document.querySelectorAll('.ctx').forEach(x => x.remove());
    const el = document.createElement('div');
    el.className = 'ctx';
    el.innerHTML = items
      .filter(Boolean)
      .map((it, i) =>
        it === '-'
          ? '<hr>'
          : typeof it === 'string'
            ? `<div class="ch">${esc(it)}</div>`
            : `<div class="ci ${it[3] && it[3].bad ? 'bad' : ''} ${it[3] && it[3].off ? 'off' : ''}" data-i="${i}">${icon(it[1] || 'dot')}<span>${esc(it[0])}</span>${it[3] && it[3].key ? `<span class="k">${esc(it[3].key)}</span>` : ''}</div>`
      )
      .join('');
    document.body.append(el);
    const list = items.filter(Boolean),
      r = el.getBoundingClientRect();
    el.style.left = Math.max(4, Math.min(ev.clientX, innerWidth - r.width - 6)) + 'px';
    el.style.top = Math.max(4, Math.min(ev.clientY, innerHeight - r.height - 6)) + 'px';
    const close = () => {
      el.remove();
      removeEventListener('pointerdown', out, true);
      removeEventListener('keydown', key, true);
      removeEventListener('blur', close);
      removeEventListener('wheel', close, true);
    };
    const out = e => {
        if (!el.contains(e.target)) close();
      },
      key = e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      };
    setTimeout(() => {
      addEventListener('pointerdown', out, true);
      addEventListener('keydown', key, true);
      addEventListener('blur', close);
      addEventListener('wheel', close, true);
    });
    el.addEventListener('click', e => {
      const c = e.target.closest('.ci');
      if (!c) return;
      close();
      list[+c.dataset.i][2]();
    });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function toast(t) {
    const e = document.createElement('div');
    e.className = 'toast';
    e.textContent = t;
    document.body.append(e);
    setTimeout(() => e.remove(), 2200);
  }
  function pickPerson(o) {
    // o: {title, people, done:Set, onPick}
    const box = document.createElement('div');
    box.innerHTML = '<input placeholder="이름 검색" style="width:100%;margin-bottom:10px"><div class="pick"></div>';
    const inp = box.firstChild,
      grid = box.lastChild;
    const draw = () => {
      const q = inp.value.trim();
      grid.innerHTML =
        o.people
          .filter(p => !q || pl(p).includes(q))
          .map(
            p =>
              `<button data-id="${p.id}" class="${o.done && o.done.has(p.id) ? 'done' : ''}">${esc(pl(p))}${o.done && o.done.has(p.id) ? ' ✓' : ''}</button>`
          )
          .join('') || '<span class="dim">해당 인원이 없습니다.</span>';
    };
    inp.oninput = draw;
    draw();
    const m = modal(o.title || '이름 선택', box);
    grid.onclick = e => {
      const b = e.target.closest('button');
      if (b) {
        m.close();
        o.onPick(b.dataset.id);
      }
    };
    return m;
  }

  /* ---------- 블록 스크립트 실행기 (에디터에서 만든 스크립트를 관제 화면이 실행) ---------- */
  function vars(d, extra) {
    const t = today(),
      s = strength(d, t),
      act = svActive(d);
    const v = {
      날짜: t,
      시각: nowHM(),
      요일: DOW[new Date().getDay()],
      부대명: d.unitName,
      총원: s.tot.계,
      현재원: s.cur.계,
      휴가자수: s.aw.휴가.계,
      외출자수: s.aw.외출.계,
      외박자수: s.aw.외박.계,
      휴가자: s.aw.휴가.names.join(', '),
      외출자: s.aw.외출.names.join(', '),
      외박자: s.aw.외박.names.join(', '),
      복귀자수: returnees(d, t).length,
      복귀자: returnees(d, t).map(pl).join(', '),
      전역자: discharging(d, t).map(pl).join(', '),
      생일자수: birthdays(d, t).length,
      생일자: birthdays(d, t).map(pl).join(', '),
      진행설문수: act.length,
      미응답수: act.reduce((n, x) => n + svResult(d, x).none.length, 0),
      미확인인수인계: d.handovers.filter(h => !h.confirmedAt).length,
      공지수: d.notices.length,
      리마크수: d.remarks.length
    };
    return Object.assign(v, extra || {});
  }
  const svActive = d => d.surveys.filter(s => svStatus(s) === '진행중');
  const tpl = (s, v) =>
    String(s == null ? '' : s).replace(/\{([^{}]+)\}/g, (m, k) => (v[k.trim()] !== undefined ? v[k.trim()] : m));
  function cmp(a, op, b) {
    const na = parseFloat(a),
      nb = parseFloat(b),
      num = !isNaN(na) && !isNaN(nb) && String(a).trim() !== '' && String(b).trim() !== '';
    const x = num ? na : String(a),
      y = num ? nb : String(b);
    return op === '='
      ? x == y
      : op === '≠'
        ? x != y
        : op === '>'
          ? x > y
          : op === '<'
            ? x < y
            : op === '≥'
              ? x >= y
              : op === '≤'
                ? x <= y
                : String(a).includes(String(b));
  }
  function runScript(s, d, host) {
    const fx = { css: [], cards: [], texts: [] },
      v = vars(d),
      T = x => tpl(x, v),
      sel = a => (a.target === 'custom' ? a.sel || 'body' : a.target || 'body');
    const err = e => host.banner(`스크립트 "${s.name}" 오류: ${e.message}`, '#c94a4a', 10);
    /* 코드 에디터에서 쓰는 api */
    const api = {
      banner: (t, c, sec) => host.banner(T(t), c, +sec || 8),
      beep: () => host.beep(),
      toast: t => host.toast(T(t)),
      card: (t, b) => fx.cards.push({ title: T(t), body: T(b) }),
      css: (q, prop, val) => fx.css.push(prop === undefined ? String(q) : `${q}{${prop}:${T(val)} !important}`),
      hide: q => fx.css.push(`${q}{display:none !important}`),
      text: (q, t) => fx.texts.push({ sel: q, text: T(t) }),
      t: T,
      cmp
    };
    if (s.kind === 'code') {
      try {
        new Function('CC', 'db', 'vars', 'api', s.code || '')(CC, d, v, api);
      } catch (e) {
        err(e);
      }
      return fx;
    }
    (function exec(list) {
      (list || []).forEach(b => {
        const a = b.args || {};
        try {
          if (b.type === 'banner') api.banner(a.text, a.color, a.sec);
          else if (b.type === 'widget') api.card(a.title, a.body);
          else if (b.type === 'css') api.css(sel(a), a.prop, a.value);
          else if (b.type === 'hide') api.hide(sel(a));
          else if (b.type === 'text') api.text(sel(a), a.text);
          else if (b.type === 'beep') api.beep();
          else if (b.type === 'setvar') v[a.name] = T(a.value);
          else if (b.type === 'if') exec(cmp(T(a.a), a.op, T(a.b)) ? b.children : b.else);
          else if (b.type === 'js') new Function('CC', 'db', 'vars', 'api', a.code)(CC, d, v, api);
        } catch (e) {
          err(e);
        }
      });
    })(s.blocks);
    return fx;
  }

  /* ---------- 샘플 데이터 ---------- */
  function seedSample() {
    update(d => {
      const t = today(),
        fam = '김이박최정강조윤장임한오서신권황안송류홍',
        giv = [
          '민준',
          '서준',
          '도윤',
          '예준',
          '시우',
          '하준',
          '주원',
          '지호',
          '준우',
          '건우',
          '현우',
          '우진',
          '선우',
          '지훈',
          '유준',
          '연우',
          '서진',
          '은우',
          '정우',
          '승현',
          '태윤',
          '민재',
          '시윤',
          '지환',
          '승우',
          '준혁',
          '동현',
          '재윤',
          '성민',
          '찬영'
        ];
      const P = (i, cat, rank, o) =>
        Object.assign(
          {
            id: 's' + i,
            name: fam[i % fam.length] + giv[i % giv.length],
            cat,
            rank,
            birth: `${1998 + (i % 7)}-${pad(1 + ((i * 5) % 12))}-${pad(1 + ((i * 7) % 28))}`,
            squad: cat === '용사' ? 1 + (i % 3) + '소대' : '본부',
            room: cat === '용사' ? 1 + (i % 4) + '생활관' : '',
            enlist: '',
            discharge: '',
            note: ''
          },
          o || {}
        );
      d.people = [];
      d.unitName = '1중대';
      [
        ['장교', '대위'],
        ['장교', '중위'],
        ['장교', '소위'],
        ['부사관', '상사'],
        ['부사관', '중사'],
        ['부사관', '중사'],
        ['부사관', '하사'],
        ['부사관', '하사']
      ].forEach((r, i) => d.people.push(P(i, r[0], r[1])));
      for (let i = 8; i < 40; i++)
        d.people.push(P(i, '용사', '', { enlist: addDays(addMonths(t, -((i * 5) % 18)), -(i % 25) - 1) }));
      d.people[10].birth = '2004' + t.slice(4);
      d.people[3].birth = '1990' + t.slice(4);
      d.people[9].enlist = addDays(addMonths(t, -18), 1);
      d.toe = { 장교: 4, 부사관: 7, 용사: 40 };
      const E = (type, s, e, pids, title, time) =>
        d.events.push({
          id: uid(),
          type,
          start: addDays(t, s),
          end: addDays(t, e),
          pids: pids.map(i => 's' + i),
          title: title || '',
          time: time || '',
          note: ''
        });
      d.events = [];
      E('휴가', -2, 3, [11, 12]);
      E('휴가', -4, 0, [13]);
      E('외출', 0, 0, [14, 15], '', '09:00');
      E('외박', 0, 1, [16]);
      E('휴가', 5, 12, [17, 18, 19]);
      E('훈련', 2, 4, [], '혹한기 전술훈련');
      E('행사', 6, 6, [], '중대 체육대회', '13:00');
      E('행사', -5, -5, [], '안전교육', '10:00');
      E('기타', 9, 9, [], '물자 검열');
      const sol = d.people
        .filter(p => p.cat === '용사' && !['s9', 's11', 's12', 's13', 's14', 's15', 's16'].includes(p.id))
        .map(p => p.id);
      d.duties[t] = {
        d_off: [['s1']],
        d_nco: [['s6']],
        d_sol: [[sol[0]]],
        d_night: sol.slice(1, 7).map(i => [i]),
        d_quick: [sol.slice(7, 11)],
        d_cctv: [[sol[11]], [sol[12]]],
        d_comm: [[sol[13]], [sol[14]]],
        d_fence: [sol.slice(15, 17), sol.slice(17, 19), sol.slice(19, 21)]
      };
      d.dutyNotes[t] = '22:00 이후 탄약고 방면 순찰로 결빙 주의';
      d.notices = [
        {
          id: uid(),
          title: '동계 화재 예방 강조기간',
          body: '생활관 내 개인 전열기 사용 금지.\n취침 전 콘센트 확인 철저.',
          level: '중요',
          pin: true,
          start: '',
          end: '',
          author: '중대장',
          at: stamp()
        },
        {
          id: uid(),
          title: '이번 주 PX 운영시간 변경',
          body: '평일 18:00~20:30, 주말 10:00~20:00',
          level: '일반',
          pin: false,
          start: '',
          end: '',
          author: '행정보급관',
          at: stamp()
        }
      ];
      d.surveys = [
        {
          id: uid(),
          title: '이번 주 일요일 종교활동',
          kind: '종교',
          options: ['기독교', '천주교', '불교', '원불교', '불참'],
          start: t + 'T00:00',
          end: addDays(t, 2) + 'T18:00',
          targets: ['용사'],
          memo: false,
          responses: {
            [sol[0]]: { v: '기독교', at: stamp() },
            [sol[1]]: { v: '불참', at: stamp() },
            [sol[2]]: { v: '불교', at: stamp() }
          }
        },
        {
          id: uid(),
          title: '토요일 저녁 배달 (치킨)',
          kind: '배달',
          options: ['후라이드', '양념', '반반', '안 먹음'],
          start: t + 'T00:00',
          end: addDays(t, 1) + 'T12:00',
          targets: [],
          memo: true,
          responses: {}
        }
      ];
      d.remarks = [
        {
          id: uid(),
          cat: '물품',
          text: '2생활관 빨래 건조대 1개 파손, 교체 필요',
          author: pl(d.people[20]),
          at: stamp(),
          status: '접수'
        },
        {
          id: uid(),
          cat: '시설 개선',
          text: '체력단련실 환풍기 소음이 큽니다',
          author: pl(d.people[25]),
          at: stamp(),
          status: '접수'
        }
      ];
      d.handovers = [
        {
          id: uid(),
          date: addDays(t, -1),
          from: pl(d.people[30]),
          to: pl(byId(d, sol[0])),
          strength: '',
          special: '야간 특이사항 없음',
          orders: '09:00 보급품 수령 인원 2명 차출',
          pending: '3생활관 형광등 교체 요청 접수됨 (미처리)',
          checks: d.checklist.slice(0, 4),
          at: stamp(),
          confirmedBy: '',
          confirmedAt: ''
        }
      ];
      d.locations = {
        [sol[3]]: { place: 'p2', at: stamp() },
        [sol[4]]: { place: 'p3', at: stamp() },
        [sol[5]]: { place: 'p4', at: stamp() },
        s6: { place: 'p1', at: stamp() }
      };
    });
  }

  (function backdrop() {
    // <body data-art="아이콘1,아이콘2">
    const names = (document.body.dataset.art || '')
      .split(',')
      .filter(n => typeof CC_ICONS !== 'undefined' && CC_ICONS[n]);
    if (!names.length) return;
    const G = [
        ['#3d5a2a', '#d9a514'],
        ['#3b7fc4', '#3d5a2a']
      ],
      d = document.createElement('div');
    d.id = 'cc-bg';
    d.innerHTML = names
      .slice(0, 2)
      .map(
        (n, i) =>
          `<svg class="a${i + 1}" viewBox="0 0 24 24" stroke="url(#ccg${i})"><defs><linearGradient id="ccg${i}" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${G[i][0]}"/><stop offset="1" stop-color="${G[i][1]}"/></linearGradient></defs>${CC_ICONS[n]}</svg>`
      )
      .join('');
    document.body.prepend(d);
  })();
  /* 마우스 포인터 효과 (동작 줄이기 설정이면 끈다) */
  (function pointerFx() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    let last = null,
      raf = 0,
      ev = null;
    const clear = el => ['--mx', '--my', '--rx', '--ry'].forEach(k => el.style.removeProperty(k));
    function tick() {
      raf = 0;
      const e = ev,
        t = e.target.closest ? e.target.closest('.card,.w,.place,.opts button') : null;
      if (last && last !== t) clear(last);
      if (t) {
        const r = t.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top;
        t.style.setProperty('--mx', x + 'px');
        t.style.setProperty('--my', y + 'px');
        if (t.tagName === 'BUTTON') {
          t.style.setProperty('--ry', ((x / r.width - 0.5) * 12).toFixed(1) + 'deg');
          t.style.setProperty('--rx', ((0.5 - y / r.height) * 12).toFixed(1) + 'deg');
        }
      }
      last = t;
      const bg = document.getElementById('cc-bg');
      if (bg) {
        bg.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
        bg.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
      }
      document.querySelectorAll('.eye').forEach(eye => {
        const r = eye.getBoundingClientRect(),
          dx = e.clientX - (r.left + r.width / 2),
          dy = e.clientY - (r.top + r.height / 2),
          d = Math.hypot(dx, dy) || 1,
          m = Math.min(r.width * 0.22, d / 10);
        eye.firstElementChild.style.transform = `translate(${((dx / d) * m).toFixed(1)}px,${((dy / d) * m).toFixed(1)}px)`;
      });
    }
    addEventListener(
      'mousemove',
      e => {
        ev = e;
        if (!raf) raf = requestAnimationFrame(tick);
      },
      { passive: true }
    );
    document.addEventListener('mouseleave', () => {
      if (last) {
        clear(last);
        last = null;
      }
    });
    addEventListener(
      'pointerdown',
      e => {
        const b = e.target.closest && e.target.closest('button');
        if (!b || b.disabled) return;
        if (getComputedStyle(b).position === 'static') b.classList.add('rpl');
        else if (getComputedStyle(b).overflow !== 'hidden') return;
        const r = b.getBoundingClientRect(),
          s = Math.max(r.width, r.height) * 2.2,
          i = document.createElement('span');
        i.className = 'rpl-i';
        i.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
        b.append(i);
        setTimeout(() => i.remove(), 520);
      },
      { passive: true }
    );
  })();
  // 통합 파일(한눈에.html)에서는 같은 파일을 ?control 처럼 열고, 나눠진 파일에서는 control.html 을 연다
  const page = n => (window.CC_ALL ? location.href.split(/[?#]/)[0] + '?' + n : n + '.html');
  return {
    page,
    load,
    update,
    check,
    sub: f => subs.push(f),
    onCmd: f => cmdSubs.push(f),
    sendCmd,
    get db() {
      return db;
    },
    defaults,
    defLayout,
    pad,
    ymd,
    today,
    pd,
    addDays,
    addMonths,
    diffDays,
    DOW,
    dow,
    nowHM,
    stamp,
    uid,
    esc,
    md,
    CATS,
    RANKS,
    EVT,
    evColor,
    menu,
    file,
    usage,
    store,
    kinds,
    KFIX,
    KFIXS,
    KTITLE,
    AWAY,
    BRANCH,
    WIDGETS,
    wname,
    tpl,
    cmp,
    WICON,
    icon,
    decorate,
    service,
    rankAt,
    rankCalc,
    zeroMiss,
    calcState,
    rankOf,
    disOf,
    pl,
    byId,
    names,
    active,
    awayMap,
    awayOn,
    returnees,
    discharging,
    birthdays,
    ddayList,
    fontsApply,
    strength,
    fill,
    svStatus,
    svTargets,
    svResult,
    svActive,
    dayItems,
    ttToday,
    view,
    getLog,
    undoIds,
    undoMerge,
    undoChange,
    clearLog,
    KNAME,
    autoBackup,
    backups,
    backupGet,
    lock,
    modal,
    toast,
    alert: dlgAlert,
    confirm: dlgConfirm,
    prompt: dlgPrompt,
    pickPerson,
    vars,
    tpl,
    applyTheme,
    look,
    lookWho,
    lookVars,
    setLook,
    onColor,
    runScript,
    seedSample
  };
})();

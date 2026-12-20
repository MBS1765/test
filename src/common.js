'use strict';
/* 중대 통합 관제 - 공용 코드 (데이터 저장/동기화, 계산, 공용 화면 조각). 서버 통신 없음: localStorage 만 사용 */
const CC = (function () {
  const KEY = 'cc_db_v1', REV = 'cc_rev_v1', CMD = 'cc_cmd_v1';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const pd = s => { const a = String(s).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
  const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const addMonths = (s, n) => {
    const d = pd(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d);
  };
  const diffDays = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const dow = s => pd(s).getDay();
  const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const stamp = () => today() + ' ' + nowHM();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => s ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : '';

  const CATS = ['장교', '부사관', '용사'];
  const RANKS = { 장교: ['소위', '중위', '대위', '소령', '중령', '대령'], 부사관: ['하사', '중사', '상사', '원사', '준위'], 용사: ['이병', '일병', '상병', '병장'] };
  const EVT = { 휴가: '#3f9463', 외출: '#3b7fc4', 외박: '#8468cc', 파견: '#b87a2a', 입원: '#b8504a', 훈련: '#c94a4a', 행사: '#b8922a', 기타: '#6c7a86' };
  const AWAY = ['휴가', '외출', '외박', '파견', '입원'];
  const BRANCH = { '육군·해병 (18개월)': 18, '해군 (20개월)': 20, '공군·사회복무 (21개월)': 21 };
  const WIDGETS = {
    calendar: '월중 행사 달력', remark: 'REMARK 게시판', notice: '공지사항', today: '금일 출타 · 복귀 · 전역',
    duty: '금일 근무자', survey: '인원 종합', birthday: '금일 생일자', strength: '인원 현황', fill: '보직률',
    board: '인원 위치판', timetable: '일과 시간표', calc: '전역일 계산기', custom: '커스텀 (에디터)'
  };
  const defLayout = () => [
    { id: 'calendar', x: 0, y: 0, w: 5, h: 7 }, { id: 'today', x: 5, y: 0, w: 3, h: 4 }, { id: 'notice', x: 8, y: 0, w: 4, h: 4 },
    { id: 'duty', x: 5, y: 4, w: 3, h: 5 }, { id: 'survey', x: 8, y: 4, w: 4, h: 5 },
    { id: 'remark', x: 0, y: 7, w: 5, h: 5 }, { id: 'birthday', x: 5, y: 9, w: 3, h: 3 }, { id: 'strength', x: 8, y: 9, w: 4, h: 3 },
    { id: 'board', x: 0, y: 12, w: 8, h: 7 }, { id: 'fill', x: 8, y: 12, w: 4, h: 3 }, { id: 'timetable', x: 8, y: 15, w: 4, h: 4 },
    { id: 'calc', x: 0, y: 19, w: 6, h: 5 }, { id: 'custom', x: 6, y: 19, w: 6, h: 5 }
  ].map(o => (o.on = true, o));

  function defaults() {
    const D = (id, name, shifts, per, pool) => ({ id, name, shifts, per, pool });
    return {
      rev: 0, unitName: '○○중대', people: [], toe: { 장교: 5, 부사관: 12, 용사: 90 },
      events: [], surveys: [], duties: {}, dutyNotes: {}, dutyLog: {}, remarks: [], handovers: [], notices: [],
      dutyTypes: [
        D('d_off', '당직사관', ['당직'], 1, ['장교', '부사관']), D('d_nco', '당직부사관', ['당직'], 1, ['부사관', '용사']),
        D('d_sol', '당직병', ['당직'], 1, ['용사']),
        D('d_night', '불침번', ['1번초 22:00~23:30', '2번초 23:30~01:00', '3번초 01:00~02:30', '4번초 02:30~04:00', '5번초 04:00~05:30', '6번초 05:30~06:30'], 1, ['용사']),
        D('d_quick', '번개조', ['5분대기'], 4, ['용사']), D('d_cctv', 'CCTV', ['주간', '야간'], 1, ['용사']),
        D('d_comm', '통신근무', ['주간', '야간'], 1, ['용사']), D('d_fence', '울타리 순찰', ['오전', '오후', '야간'], 2, ['용사'])
      ],
      places: ['생활관', '행정반', '체력단련실', '사이버지식정보방', 'PX', '흡연장', '식당', '의무대', '종교시설', '연병장'].map((n, i) => ({ id: 'p' + i, name: n })),
      locations: {},
      timetable: {
        weekday: [['06:30', '07:00', '기상 · 아침점호'], ['07:00', '08:30', '아침식사 · 세면'], ['08:30', '12:00', '오전 일과'], ['12:00', '13:00', '점심식사'], ['13:00', '17:30', '오후 일과'], ['17:30', '18:30', '저녁식사'], ['18:30', '21:00', '개인정비'], ['21:00', '21:30', '청소'], ['21:30', '22:00', '저녁점호'], ['22:00', '06:30', '취침']],
        weekend: [['07:00', '07:30', '기상 · 아침점호'], ['07:30', '09:00', '아침식사'], ['09:00', '12:00', '개인정비 · 종교활동'], ['12:00', '13:00', '점심식사'], ['13:00', '17:30', '개인정비'], ['17:30', '18:30', '저녁식사'], ['18:30', '21:30', '개인정비'], ['21:30', '22:00', '저녁점호'], ['22:00', '07:00', '취침']]
      },
      checklist: ['당직 열쇠', '무전기', '당직 근무일지', 'CCTV 정상 작동', '행정반 시건'],
      layout: defLayout(), scripts: []
    };
  }

  /* ---------- 저장 / 실시간 동기화 ---------- */
  let db = null, rev = -1; const subs = [], cmdSubs = [];
  let bc = null; try { bc = new BroadcastChannel('cc_sync'); bc.onmessage = () => check(); } catch (e) { }
  function load() {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
    const d = defaults(); db = o && typeof o === 'object' ? o : d;
    for (const k in d) if (db[k] === undefined) db[k] = d[k];
    Object.keys(WIDGETS).forEach(id => { if (!db.layout.find(l => l.id === id)) db.layout.push(Object.assign({}, defLayout().find(l => l.id === id), { on: false })); });
    rev = db.rev || 0; return db;
  }
  function emit(local) { subs.forEach(f => { try { f(db, local); } catch (e) { console.error(e); } }); }
  /* 모든 수정은 update(fn) 으로: 최신 데이터를 다시 읽고 고친 뒤 저장 → 두 화면이 서로 덮어쓰지 않음 */
  function update(fn) {
    load(); fn(db); db.rev = (db.rev || 0) + 1; rev = db.rev;
    try { localStorage.setItem(KEY, JSON.stringify(db)); localStorage.setItem(REV, String(rev)); }
    catch (e) { alert('저장 실패: 브라우저 저장 공간이 부족합니다. 관리 화면에서 백업 후 오래된 자료를 정리하세요.'); }
    try { bc && bc.postMessage(rev); } catch (e) { }
    emit(true); return db;
  }
  function check() { const r = +localStorage.getItem(REV) || 0; if (r !== rev) { load(); emit(false); } }
  window.addEventListener('storage', e => {
    if (e.key === REV || e.key === KEY) check();
    if (e.key === CMD && e.newValue) { try { const c = JSON.parse(e.newValue); cmdSubs.forEach(f => f(c)); } catch (x) { } }
  });
  setInterval(check, 1000);
  const sendCmd = c => localStorage.setItem(CMD, JSON.stringify(Object.assign({ t: Date.now() }, c)));

  /* ---------- 인원 / 계산 ---------- */
  function service(enlist, months, delay) {
    delay = delay || [0, 0, 0]; months = months || 18; const e = pd(enlist);
    const first = m => ymd(new Date(e.getFullYear(), e.getMonth() + m, 1));
    const a = +delay[0] || 0, b = +delay[1] || 0, c = +delay[2] || 0;
    return { enlist, p1: first(2 + a), p2: first(8 + a + b), p3: first(14 + a + b + c), dis: addDays(addMonths(enlist, months), -1) };
  }
  const rankAt = (sv, d) => d < sv.p1 ? '이병' : d < sv.p2 ? '일병' : d < sv.p3 ? '상병' : '병장';
  const disOf = p => p.discharge || (p.cat === '용사' && p.enlist ? service(p.enlist, p.months).dis : '');
  function rankOf(p, d) {
    if (p.rank) return p.rank;
    if (p.cat === '용사' && p.enlist) return rankAt(service(p.enlist, p.months, p.delay), d || today());
    return '';
  }
  const pl = p => p ? (rankOf(p) + ' ' + p.name).trim() : '(삭제됨)';
  const byId = (d, id) => d.people.find(p => p.id === id);
  const names = (d, ids) => (ids || []).map(i => pl(byId(d, i))).join(', ');
  const active = (d, day) => d.people.filter(p => { const x = disOf(p); return !x || x >= (day || today()); });
  function awayMap(d, day) { // pid -> 종류
    const m = {}; const ok = new Set(active(d, day).map(p => p.id));
    d.events.forEach(e => { if (AWAY.includes(e.type) && e.start <= day && day <= e.end) (e.pids || []).forEach(i => { if (ok.has(i) && !m[i]) m[i] = e.type; }); });
    return m;
  }
  const awayOn = (d, day, type) => { const m = awayMap(d, day); return d.people.filter(p => m[p.id] && (!type || m[p.id] === type)); };
  function returnees(d, day) {
    const s = new Set(); d.events.forEach(e => { if (['휴가', '외박', '파견', '입원'].includes(e.type) && e.end === day) (e.pids || []).forEach(i => s.add(i)); });
    return d.people.filter(p => s.has(p.id));
  }
  const discharging = (d, day) => d.people.filter(p => disOf(p) === day);
  const birthdays = (d, day) => active(d, day).filter(p => p.birth && p.birth.slice(5) === day.slice(5));
  function strength(d, day) {
    const act = active(d, day), m = awayMap(d, day), z = () => ({ 장교: 0, 부사관: 0, 용사: 0, 계: 0, names: [] });
    const tot = z(), cur = z(), aw = {}; AWAY.forEach(t => aw[t] = z());
    act.forEach(p => { if (!CATS.includes(p.cat)) return; tot[p.cat]++; tot.계++; const t = m[p.id]; if (t) { aw[t][p.cat]++; aw[t].계++; aw[t].names.push(pl(p)); } else { cur[p.cat]++; cur.계++; } });
    return { tot, cur, aw };
  }
  function fill(d) {
    const act = active(d, today()), r = [];
    let tc = 0, tt = 0;
    CATS.forEach(c => { const n = act.filter(p => p.cat === c).length, t = +d.toe[c] || 0; tc += n; tt += t; r.push({ cat: c, cur: n, toe: t, pct: t ? n / t * 100 : 0 }); });
    r.push({ cat: '총계', cur: tc, toe: tt, pct: tt ? tc / tt * 100 : 0 }); return r;
  }
  const svStatus = s => { const n = stamp().replace(' ', 'T'); return n < s.start ? '예정' : n > s.end ? '종료' : '진행중'; };
  const svTargets = (d, s) => active(d, today()).filter(p => !s.targets || !s.targets.length || s.targets.includes(p.cat));
  function svResult(d, s) {
    const tg = svTargets(d, s), by = {}; s.options.forEach(o => by[o] = []); const none = [];
    tg.forEach(p => { const r = s.responses[p.id]; if (r && by[r.v]) by[r.v].push(pl(p) + (r.memo ? `(${r.memo})` : '')); else none.push(pl(p)); });
    return { by, none, total: tg.length, done: tg.length - none.length };
  }
  function dayItems(d, day) {
    const it = [];
    d.events.forEach(e => { if (e.start <= day && day <= e.end) it.push({ c: EVT[e.type] || EVT.기타, t: (e.time && e.start === day ? e.time + ' ' : '') + (e.title || (e.type + ' ' + shortNames(d, e.pids))), e }); });
    discharging(d, day).forEach(p => it.push({ c: '#d9722c', t: '전역 ' + p.name }));
    d.people.forEach(p => { if (p.birth && p.birth.slice(5) === day.slice(5)) it.push({ c: '#c2588f', t: '생일 ' + p.name }); });
    return it;
  }
  function shortNames(d, ids) { ids = ids || []; const n = ids.slice(0, 2).map(i => (byId(d, i) || {}).name || '?').join(','); return n + (ids.length > 2 ? ` 외 ${ids.length - 2}` : ''); }
  const ttToday = d => d.timetable[[0, 6].includes(new Date().getDay()) ? 'weekend' : 'weekday'];

  /* ---------- 공용 화면 조각 ---------- */
  const view = {
    calendar(d, y, m, max) {
      const first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), t = today(); max = max || 3;
      let h = '<table class="cal"><tr>' + DOW.map((w, i) => `<th class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</th>`).join('') + '</tr>';
      const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
      for (let w = 0; w < weeks; w++) {
        h += '<tr>';
        for (let i = 0; i < 7; i++) {
          const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + i); const s = ymd(dt), it = dayItems(d, s);
          h += `<td data-date="${s}" class="${dt.getMonth() !== m ? 'out ' : ''}${s === t ? 'today ' : ''}${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}"><span class="dn">${dt.getDate()}</span>`
            + it.slice(0, max).map(x => `<span class="it" style="background:${x.c}" title="${esc(x.t)}">${esc(x.t)}</span>`).join('')
            + (it.length > max ? `<span class="more">+${it.length - max}건</span>` : '') + '</td>';
        }
        h += '</tr>';
      }
      return h + '</table>';
    },
    dayDetail(d, day) {
      const it = dayItems(d, day); if (!it.length) return '<p class="dim">등록된 일정이 없습니다.</p>';
      return it.map(x => `<div style="margin:6px 0"><span class="chip" style="background:${x.c}">${esc(x.e ? x.e.type : x.t.split(' ')[0])}</span> <b>${esc(x.e ? (x.e.title || x.e.type) : x.t)}</b>`
        + (x.e ? `<div class="dim" style="margin-left:4px">${x.e.start}${x.e.end !== x.e.start ? ' ~ ' + x.e.end : ''} ${esc(x.e.time || '')}${x.e.pids && x.e.pids.length ? '<br>' + esc(names(d, x.e.pids)) : ''}${x.e.note ? '<br>' + esc(x.e.note) : ''}</div>` : '') + '</div>').join('');
    },
    strength(d, day) {
      const s = strength(d, day || today()), row = (n, o, cls) => `<tr class="${cls || ''}"><th>${n}</th>${CATS.map(c => `<td>${o[c]}</td>`).join('')}<td class="b">${o.계}</td><td class="l" style="font-size:12px">${esc((o.names || []).join(', '))}</td></tr>`;
      return `<table><tr><th>구분</th><th>장교</th><th>부사관</th><th>용사</th><th>계</th><th class="l">비고</th></tr>${row('총원', s.tot)}`
        + AWAY.filter(t => s.aw[t].계 || ['휴가', '외출', '외박'].includes(t)).map(t => row(t, s.aw[t])).join('') + row('현재원', s.cur, 'b') + '</table>';
    },
    fill(d) {
      return '<table><tr><th>구분</th><th>편제</th><th>현재원</th><th>보직률</th><th style="width:38%"></th></tr>' + fill(d).map(r =>
        `<tr class="${r.cat === '총계' ? 'b' : ''}"><th>${r.cat}</th><td>${r.toe}</td><td>${r.cur}</td><td>${r.pct.toFixed(1)}%</td><td><div class="bar"><i style="width:${Math.min(100, r.pct)}%"></i></div></td></tr>`).join('') + '</table>';
    },
    duty(d, day) {
      const dd = d.duties[day] || {}; let h = '';
      d.dutyTypes.forEach(t => {
        const a = dd[t.id]; if (!a || !a.some(x => x && x.length)) return;
        h += `<tr><th rowspan="${t.shifts.length}">${esc(t.name)}</th>` + t.shifts.map((s, i) => `${i ? '<tr>' : ''}<td class="l dim" style="font-size:12px">${esc(s)}</td><td class="l b">${esc(names(d, a[i])) || '<span class="dim">-</span>'}</td></tr>`).join('');
      });
      h = h ? `<table>${h}</table>` : '<p class="dim">등록된 근무가 없습니다.</p>';
      const lg = d.dutyLog[day] || [];
      if (lg.length) h += '<div style="margin-top:6px"><span class="chip" style="background:#c94a4a">근무 변경</span>' + lg.map(l => `<div style="font-size:12px">· ${esc(l.duty)} ${esc(l.shift)}: ${esc(l.from)} → <b>${esc(l.to)}</b> <span class="dim">(${esc(l.reason)})</span></div>`).join('') + '</div>';
      if (d.dutyNotes[day]) h += `<div style="margin-top:6px"><span class="chip" style="background:#b8922a">예외 · 특이사항</span><div style="white-space:pre-wrap;font-size:13px">${esc(d.dutyNotes[day])}</div></div>`;
      return h;
    },
    calc(st, d) {
      const p = st.pid && d ? byId(d, st.pid) : null, en = p && p.enlist ? p.enlist : st.enlist;
      if (!en) return '<p class="dim">입대일을 입력하면 진급일 · 전역일 · 전역 계급을 계산합니다.</p>';
      const sv = service(en, +st.months || 18, st.delay), t = today(), tot = diffDays(en, sv.dis) + 1, done = Math.max(0, Math.min(tot, diffDays(en, t) + 1)), left = diffDays(t, sv.dis);
      const fin = rankAt(sv, sv.dis), late = (+st.delay[0] || 0) + (+st.delay[1] || 0) + (+st.delay[2] || 0);
      return `<table><tr><th>일병</th><th>상병</th><th>병장</th><th>전역</th></tr><tr><td>${sv.p1}</td><td>${sv.p2}</td><td>${sv.p3}</td><td class="b">${sv.dis}</td></tr></table>`
        + `<div class="row" style="margin:8px 0"><b>현재 ${t > sv.dis ? '전역' : rankAt(sv, t)}</b><span class="dim">복무 ${done}일 / ${tot}일</span><span class="sp"></span><b>${left >= 0 ? 'D-' + left : '전역 후 ' + (-left) + '일'}</b></div>`
        + `<div class="bar"><i style="width:${(done / tot * 100).toFixed(1)}%"></i></div><div class="dim r">${(done / tot * 100).toFixed(1)}%</div>`
        + `<div style="margin-top:6px;font-size:16px" class="b">${fin === '병장' ? '병장 전역 예상' + (late ? ` (누락 ${late}개월 반영, 병장으로 ${diffDays(sv.p3, sv.dis) + 1}일)` : '') : `<span class="badc">${fin} 전역 예상</span> — 병장 진급일(${sv.p3})이 전역일보다 늦습니다`}</div>`
        + '<div class="dim" style="font-size:12px">진급일은 매월 1일 기준 추정값입니다 (이병 2 · 일병 6 · 상병 6개월). 실제 진급 심사 결과와 다를 수 있습니다.</div>';
    }
  };

  /* ---------- 모달 / 토스트 / 이름 선택 ---------- */
  function modal(title, body, foot) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><div class="mb"></div><div class="mf"></div></div>`;
    const mb = bg.querySelector('.mb'), mf = bg.querySelector('.mf'); if (typeof body === 'string') mb.innerHTML = body; else mb.append(body);
    const close = () => bg.remove();
    (foot || [['닫기']]).forEach(([t, fn, cls]) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = () => { if (!fn || fn(mb) !== false) close(); }; mf.append(b); });
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    document.body.append(bg); const f = mb.querySelector('input,textarea,select'); if (f) f.focus();
    return { el: mb, close };
  }
  function toast(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 2200); }
  function pickPerson(o) { // o: {title, people, done:Set, onPick}
    const box = document.createElement('div');
    box.innerHTML = '<input placeholder="이름 검색" style="width:100%;margin-bottom:10px"><div class="pick"></div>';
    const inp = box.firstChild, grid = box.lastChild;
    const draw = () => { const q = inp.value.trim(); grid.innerHTML = o.people.filter(p => !q || pl(p).includes(q)).map(p => `<button data-id="${p.id}" class="${o.done && o.done.has(p.id) ? 'done' : ''}">${esc(pl(p))}${o.done && o.done.has(p.id) ? ' ✓' : ''}</button>`).join('') || '<span class="dim">해당 인원이 없습니다.</span>'; };
    inp.oninput = draw; draw();
    const m = modal(o.title || '이름 선택', box);
    grid.onclick = e => { const b = e.target.closest('button'); if (b) { m.close(); o.onPick(b.dataset.id); } };
    return m;
  }

  /* ---------- 블록 스크립트 실행기 (에디터에서 만든 스크립트를 관제 화면이 실행) ---------- */
  function vars(d, extra) {
    const t = today(), s = strength(d, t), act = svActive(d);
    const v = {
      날짜: t, 시각: nowHM(), 요일: DOW[new Date().getDay()], 부대명: d.unitName, 총원: s.tot.계, 현재원: s.cur.계,
      휴가자수: s.aw.휴가.계, 외출자수: s.aw.외출.계, 외박자수: s.aw.외박.계, 휴가자: s.aw.휴가.names.join(', '), 외출자: s.aw.외출.names.join(', '), 외박자: s.aw.외박.names.join(', '),
      복귀자수: returnees(d, t).length, 복귀자: returnees(d, t).map(pl).join(', '), 전역자: discharging(d, t).map(pl).join(', '),
      생일자수: birthdays(d, t).length, 생일자: birthdays(d, t).map(pl).join(', '),
      진행설문수: act.length, 미응답수: act.reduce((n, x) => n + svResult(d, x).none.length, 0),
      미확인인수인계: d.handovers.filter(h => !h.confirmedAt).length, 공지수: d.notices.length, 리마크수: d.remarks.length
    };
    return Object.assign(v, extra || {});
  }
  const svActive = d => d.surveys.filter(s => svStatus(s) === '진행중');
  const tpl = (s, v) => String(s == null ? '' : s).replace(/\{([^{}]+)\}/g, (m, k) => v[k.trim()] !== undefined ? v[k.trim()] : m);
  function cmp(a, op, b) {
    const na = parseFloat(a), nb = parseFloat(b), num = !isNaN(na) && !isNaN(nb) && String(a).trim() !== '' && String(b).trim() !== '';
    const x = num ? na : String(a), y = num ? nb : String(b);
    return op === '=' ? x == y : op === '≠' ? x != y : op === '>' ? x > y : op === '<' ? x < y : op === '≥' ? x >= y : op === '≤' ? x <= y : String(a).includes(String(b));
  }
  function runScript(s, d, host) {
    const fx = { css: [], cards: [], texts: [] }, v = vars(d), T = x => tpl(x, v), sel = a => a.target === 'custom' ? (a.sel || 'body') : (a.target || 'body');
    const err = e => host.banner(`스크립트 "${s.name}" 오류: ${e.message}`, '#c94a4a', 10);
    /* 코드 에디터에서 쓰는 api */
    const api = {
      banner: (t, c, sec) => host.banner(T(t), c, +sec || 8), beep: () => host.beep(), toast: t => host.toast(T(t)),
      card: (t, b) => fx.cards.push({ title: T(t), body: T(b) }),
      css: (q, prop, val) => fx.css.push(prop === undefined ? String(q) : `${q}{${prop}:${T(val)} !important}`),
      hide: q => fx.css.push(`${q}{display:none !important}`), text: (q, t) => fx.texts.push({ sel: q, text: T(t) }), t: T, cmp
    };
    if (s.kind === 'code') { try { new Function('CC', 'db', 'vars', 'api', s.code || '')(CC, d, v, api); } catch (e) { err(e); } return fx; }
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
        } catch (e) { err(e); }
      });
    })(s.blocks);
    return fx;
  }

  /* ---------- 샘플 데이터 ---------- */
  function seedSample() {
    update(d => {
      const t = today(), fam = '김이박최정강조윤장임한오서신권황안송류홍', giv = ['민준', '서준', '도윤', '예준', '시우', '하준', '주원', '지호', '준우', '건우', '현우', '우진', '선우', '지훈', '유준', '연우', '서진', '은우', '정우', '승현', '태윤', '민재', '시윤', '지환', '승우', '준혁', '동현', '재윤', '성민', '찬영'];
      const P = (i, cat, rank, o) => Object.assign({ id: 's' + i, name: fam[i % fam.length] + giv[i % giv.length], cat, rank, birth: `${1998 + i % 7}-${pad(1 + i * 5 % 12)}-${pad(1 + i * 7 % 28)}`, squad: cat === '용사' ? (1 + i % 3) + '소대' : '본부', enlist: '', discharge: '', note: '' }, o || {});
      d.people = []; d.unitName = '1중대';
      [['장교', '대위'], ['장교', '중위'], ['장교', '소위'], ['부사관', '상사'], ['부사관', '중사'], ['부사관', '중사'], ['부사관', '하사'], ['부사관', '하사']].forEach((r, i) => d.people.push(P(i, r[0], r[1])));
      for (let i = 8; i < 40; i++) d.people.push(P(i, '용사', '', { enlist: addDays(addMonths(t, -((i * 5) % 18)), -(i % 25) - 1) }));
      d.people[10].birth = '2004' + t.slice(4); d.people[3].birth = '1990' + t.slice(4);
      d.people[9].enlist = addDays(addMonths(t, -18), 1);
      d.toe = { 장교: 4, 부사관: 7, 용사: 40 };
      const E = (type, s, e, pids, title, time) => d.events.push({ id: uid(), type, start: addDays(t, s), end: addDays(t, e), pids: pids.map(i => 's' + i), title: title || '', time: time || '', note: '' });
      d.events = []; E('휴가', -2, 3, [11, 12]); E('휴가', -4, 0, [13]); E('외출', 0, 0, [14, 15], '', '09:00'); E('외박', 0, 1, [16]); E('휴가', 5, 12, [17, 18, 19]);
      E('훈련', 2, 4, [], '혹한기 전술훈련'); E('행사', 6, 6, [], '중대 체육대회', '13:00'); E('행사', -5, -5, [], '안전교육', '10:00'); E('기타', 9, 9, [], '물자 검열');
      const sol = d.people.filter(p => p.cat === '용사' && !['s9', 's11', 's12', 's13', 's14', 's15', 's16'].includes(p.id)).map(p => p.id);
      d.duties[t] = { d_off: [['s1']], d_nco: [['s6']], d_sol: [[sol[0]]], d_night: sol.slice(1, 7).map(i => [i]), d_quick: [sol.slice(7, 11)], d_cctv: [[sol[11]], [sol[12]]], d_comm: [[sol[13]], [sol[14]]], d_fence: [sol.slice(15, 17), sol.slice(17, 19), sol.slice(19, 21)] };
      d.dutyNotes[t] = '22:00 이후 탄약고 방면 순찰로 결빙 주의';
      d.notices = [{ id: uid(), title: '동계 화재 예방 강조기간', body: '생활관 내 개인 전열기 사용 금지.\n취침 전 콘센트 확인 철저.', level: '중요', pin: true, start: '', end: '', author: '중대장', at: stamp() }, { id: uid(), title: '이번 주 PX 운영시간 변경', body: '평일 18:00~20:30, 주말 10:00~20:00', level: '일반', pin: false, start: '', end: '', author: '행정보급관', at: stamp() }];
      d.surveys = [{ id: uid(), title: '이번 주 일요일 종교활동', kind: '종교', options: ['기독교', '천주교', '불교', '원불교', '불참'], start: t + 'T00:00', end: addDays(t, 2) + 'T18:00', targets: ['용사'], memo: false, responses: { [sol[0]]: { v: '기독교', at: stamp() }, [sol[1]]: { v: '불참', at: stamp() }, [sol[2]]: { v: '불교', at: stamp() } } },
      { id: uid(), title: '토요일 저녁 배달 (치킨)', kind: '배달', options: ['후라이드', '양념', '반반', '안 먹음'], start: t + 'T00:00', end: addDays(t, 1) + 'T12:00', targets: [], memo: true, responses: {} }];
      d.remarks = [{ id: uid(), cat: '물품', text: '2생활관 빨래 건조대 1개 파손, 교체 필요', author: pl(d.people[20]), at: stamp(), status: '접수' }, { id: uid(), cat: '시설 개선', text: '체력단련실 환풍기 소음이 큽니다', author: pl(d.people[25]), at: stamp(), status: '접수' }];
      d.handovers = [{ id: uid(), date: addDays(t, -1), from: pl(d.people[30]), to: pl(byId(d, sol[0])), strength: '', special: '야간 특이사항 없음', orders: '09:00 보급품 수령 인원 2명 차출', pending: '3생활관 형광등 교체 요청 접수됨 (미처리)', checks: d.checklist.slice(0, 4), at: stamp(), confirmedBy: '', confirmedAt: '' }];
      d.locations = { [sol[3]]: { place: 'p2', at: stamp() }, [sol[4]]: { place: 'p3', at: stamp() }, [sol[5]]: { place: 'p4', at: stamp() }, s6: { place: 'p1', at: stamp() } };
    });
  }

  return { load, update, check, sub: f => subs.push(f), onCmd: f => cmdSubs.push(f), sendCmd, get db() { return db; }, defaults, defLayout,
    pad, ymd, today, pd, addDays, addMonths, diffDays, DOW, dow, nowHM, stamp, uid, esc, md,
    CATS, RANKS, EVT, AWAY, BRANCH, WIDGETS, service, rankAt, rankOf, disOf, pl, byId, names, active, awayMap, awayOn, returnees, discharging, birthdays,
    strength, fill, svStatus, svTargets, svResult, svActive, dayItems, ttToday, view, modal, toast, pickPerson, vars, tpl, runScript, seedSample };
})();

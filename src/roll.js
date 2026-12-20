/* ---------- 연명부: 금일 · 연등 · 저녁점호 · 아침점호 ---------- */
const rl = { date: today(), kind: 'day' };
const RK = [['day', '금일 연명부'], ['yd', '연등 연명부'], ['pm', '저녁점호 연명부'], ['am', '아침점호 연명부']], RST = ['참석', '근무', '휴가', '외출', '외박', '파견', '입원', '환자', '기타'];
const rlName = k => RK.find(x => x[0] === k)[1], rlDay = () => (db.rolls || {})[rl.date] || {};
const rlPeople = () => CC.active(db, rl.date).map((p, i) => [p, i]).sort((a, b) => CC.CATS.indexOf(a[0].cat) - CC.CATS.indexOf(b[0].cat) || (a[0].squad || '').localeCompare(b[0].squad || '', 'ko') || a[1] - b[1]).map(x => x[0]);
const rlUpd = fn => CC.update(d => { d.rolls = d.rolls || {}; fn(d.rolls[rl.date] = d.rolls[rl.date] || {}, d); });
const rlDuty = id => { const dd = db.duties[rl.date] || {}, out = []; db.dutyTypes.forEach(t => t.shifts.forEach((s, i) => { if (((dd[t.id] || [])[i] || []).includes(id)) out.push(t.name + (t.shifts.length > 1 ? ' ' + s : '')); })); return out; };
const rlAway = id => { const e = db.events.find(e => CC.AWAY.includes(e.type) && e.start <= rl.date && rl.date <= e.end && (e.pids || []).includes(id)); return e ? `${e.type} ${CC.md(e.start)}~${CC.md(e.end)}` : ''; };
function rlCall(kind) { // 점호: 사람별 상태 (직접 고친 것 → 없으면 출타 일정 → 참석)
  const o = rlDay()[kind] || {}, aw = CC.awayMap(db, rl.date), ppl = rlPeople(), st = {}; ppl.forEach(p => st[p.id] = (o.st || {})[p.id] || aw[p.id] || '참석');
  const by = {}; RST.forEach(s => by[s] = ppl.filter(p => st[p.id] === s)); return { o, ppl, st, by, tot: ppl.length, cur: by.참석.length };
}
function rlSum(c) {
  const row = (n, f) => `<tr><th>${n}</th>${CC.CATS.map(k => `<td>${c.ppl.filter(p => p.cat === k && f(p)).length}</td>`).join('')}<td class="b">${c.ppl.filter(f).length}</td></tr>`;
  return `<table><tr><th>구분</th>${CC.CATS.map(k => `<th>${k}</th>`).join('')}<th>계</th></tr>${row('총원', () => true)}${row('열외', p => c.st[p.id] !== '참석')}${row('현재(참석)', p => c.st[p.id] === '참석')}</table>`;
}
const rlOut = c => RST.slice(1).filter(s => c.by[s].length).map(s => `${s} ${c.by[s].length}`).join(' · ') || '없음';
function rollView() {
  const k = rl.kind, d = rl.date, day = rlDay(), ppl = rlPeople();
  let h = `<div class="row"><h2>연명부</h2><button class="sm" data-act="rl-d" data-v="-1">◀</button><input type="date" id="rldate" value="${d}"><button class="sm" data-act="rl-d" data-v="1">▶</button><button class="sm" data-act="rl-d" data-v="0">오늘</button><span class="dim">${CC.DOW[CC.dow(d)]}요일</span><span class="sp"></span><button class="pri" data-act="rl-print">인쇄</button></div>`
    + `<div class="row subtabs">${RK.map(x => `<button class="${k === x[0] ? 'pri' : ''}" data-act="rl-k" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  if (k === 'day') {
    const aw = CC.awayMap(db, d), memo = (day.day || {}).memo || {};
    h += `<div class="card"><b>인원 현황</b><div style="margin-top:6px">${rlSum({ ppl, st: Object.fromEntries(ppl.map(p => [p.id, aw[p.id] || '참석'])) }).replace('현재(참석)', '현재원').replace('열외', '출타')}</div></div>`
      + `<div class="card"><table><tr><th style="width:44px">번호</th><th>소속</th><th>계급</th><th>성명</th><th>현 상태</th><th class="l">금일 근무</th><th class="l" style="width:30%">비고</th></tr>${ppl.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td class="b">${esc(p.name)}</td><td>${aw[p.id] ? `<span class="chip" style="background:${CC.EVT[aw[p.id]] || '#667085'}">${aw[p.id]}</span> <span class="dim" style="font-size:12px">${esc(rlAway(p.id).replace(aw[p.id] + ' ', ''))}</span>` : '영내'}</td><td class="l">${esc(rlDuty(p.id).join(', '))}</td><td><input style="width:100%" data-rlm="${p.id}" value="${esc(memo[p.id] || '')}" placeholder="-"></td></tr>`).join('')}</table></div>`;
  } else if (k === 'yd') {
    const l = day.yd || [];
    h += `<div class="card"><div class="row"><b>연등 인원 ${l.length}명</b><span class="sp"></span><button class="pri" data-act="rl-yadd">+ 인원 추가</button><button data-act="rl-ycopy">전날 명단 가져오기</button></div><table style="margin-top:8px"><tr><th style="width:44px">번호</th><th>소속</th><th>계급 · 성명</th><th>장소</th><th>시간</th><th class="l">사유 · 비고</th><th></th></tr>${l.map((x, i) => { const p = CC.byId(db, x.pid); return p ? `<tr><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td class="b">${esc(pl(p))}</td>${['place', 'time', 'note'].map(f => `<td><input style="width:100%" data-rly="${x.id}" data-f="${f}" value="${esc(x[f] || '')}"></td>`).join('')}<td><button class="sm" data-act="rl-ydel" data-id="${x.id}">삭제</button></td></tr>` : ''; }).join('') || '<tr><td colspan="7" class="dim">연등 인원이 없습니다. "인원 추가"를 누르세요.</td></tr>'}</table></div>`;
  } else {
    const c = rlCall(k), o = c.o;
    h += `<div class="card"><div class="row"><b>${rlName(k).replace(' 연명부', '')} 현황</b><span class="dim">열외: ${rlOut(c)}</span><span class="sp"></span><button data-act="rl-duty">금일 근무자를 "근무"로</button><button data-act="rl-reset">일정 기준으로 초기화</button></div><div style="margin-top:6px">${rlSum(c)}</div>`
      + `<div class="row" style="margin-top:8px"><label>점호 실시자 <select data-rlo="by"><option value="">— 선택 —</option>${db.people.map(p => `<option ${o.by === pl(p) ? 'selected' : ''}>${esc(pl(p))}</option>`).join('')}</select></label><label>실시 시각 <input type="time" data-rlo="at" value="${esc(o.at || (k === 'am' ? '06:30' : '21:30'))}"></label><label style="flex:1">특이사항 <input data-rlo="note" style="width:70%" value="${esc(o.note || '')}"></label></div></div>`
      + `<div class="card"><p class="hint" style="margin:0 0 6px">휴가 · 외출 · 외박 등 일정에 등록된 인원은 자동으로 열외 처리됩니다. 상태를 바꾸면 그 사람만 따로 저장됩니다.</p><table><tr><th style="width:44px">번호</th><th>소속</th><th>계급</th><th>성명</th><th>상태</th><th class="l" style="width:34%">비고</th></tr>${c.ppl.map((p, i) => `<tr style="${c.st[p.id] !== '참석' ? 'background:color-mix(in srgb,var(--bad) 7%,transparent)' : ''}"><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td class="b">${esc(p.name)}</td><td><select data-rls="${p.id}">${RST.map(s => `<option ${c.st[p.id] === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td><input style="width:100%" data-rln="${p.id}" value="${esc((o.memo || {})[p.id] || '')}" placeholder="${esc(rlAway(p.id) || rlDuty(p.id).join(', ') || '-')}"></td></tr>`).join('')}</table></div>`;
  }
  return h;
}
function rollPrint() {
  const k = rl.kind, d = rl.date, day = rlDay(), ppl = rlPeople(), title = `${db.unitName} ${rlName(k)} — ${d} (${CC.DOW[CC.dow(d)]})`, sign = l => `<table style="width:auto;margin-left:auto">${l.map(x => `<tr><th style="width:110px">${x[0]}</th><td style="width:200px;height:34px;text-align:left">${esc(x[1] || '')}<span style="float:right;color:#888">(서명)</span></td></tr>`).join('')}</table>`;
  let b;
  if (k === 'day') { const aw = CC.awayMap(db, d), memo = (day.day || {}).memo || {};
    b = rlSum({ ppl, st: Object.fromEntries(ppl.map(p => [p.id, aw[p.id] || '참석'])) }).replace('현재(참석)', '현재원').replace('열외', '출타') + `<table><tr><th>번호</th><th>소속</th><th>계급</th><th>성명</th><th>현 상태</th><th>금일 근무</th><th>비고</th></tr>${ppl.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td>${esc(p.name)}</td><td>${esc(rlAway(p.id) || '영내')}</td><td class="l">${esc(rlDuty(p.id).join(', '))}</td><td class="l">${esc(memo[p.id] || '')}</td></tr>`).join('')}</table>` + sign([['당직병', ''], ['당직사관', '']]);
  } else if (k === 'yd') { const l = (day.yd || []).filter(x => CC.byId(db, x.pid));
    b = `<p>연등 인원 ${l.length}명</p><table><tr><th>번호</th><th>소속</th><th>계급</th><th>성명</th><th>장소</th><th>시간</th><th>사유 · 비고</th><th style="width:90px">본인 확인</th><th style="width:90px">복귀 확인</th></tr>${l.map((x, i) => { const p = CC.byId(db, x.pid); return `<tr style="height:30px"><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td>${esc(p.name)}</td><td>${esc(x.place || '')}</td><td>${esc(x.time || '')}</td><td class="l">${esc(x.note || '')}</td><td></td><td></td></tr>`; }).join('') || '<tr><td colspan="9">연등 인원 없음</td></tr>'}</table>` + sign([['당직병', ''], ['당직사관', '']]);
  } else { const c = rlCall(k), o = c.o;
    b = `<p>실시 시각 ${esc(o.at || (k === 'am' ? '06:30' : '21:30'))} · 총원 ${c.tot} / 열외 ${c.tot - c.cur} / 현재 ${c.cur} · 열외 내역: ${rlOut(c)}${o.note ? ' · 특이사항: ' + esc(o.note) : ''}</p>` + rlSum(c)
      + `<table><tr><th>열외 사유</th><th>인원</th><th>명단</th></tr>${RST.slice(1).filter(s => c.by[s].length).map(s => `<tr><th>${s}</th><td>${c.by[s].length}</td><td class="l">${esc(c.by[s].map(p => pl(p) + ((o.memo || {})[p.id] ? `(${o.memo[p.id]})` : '')).join(', '))}</td></tr>`).join('') || '<tr><td colspan="3">열외 없음</td></tr>'}</table>`
      + `<table><tr><th>번호</th><th>소속</th><th>계급</th><th>성명</th><th>상태</th><th>비고</th><th style="width:70px">확인</th></tr>${c.ppl.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.squad || '')}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td>${esc(p.name)}</td><td>${c.st[p.id] === '참석' ? '참석' : '<b>' + c.st[p.id] + '</b>'}</td><td class="l">${esc((o.memo || {})[p.id] || (c.st[p.id] === '근무' ? rlDuty(p.id).join(', ') : c.st[p.id] !== '참석' ? rlAway(p.id) : ''))}</td><td></td></tr>`).join('')}</table>` + sign([['점호 실시자', o.by], ['당직사관', '']]);
  }
  printHTML(title, b);
}
function rollChange(t) {
  const d = t.dataset;
  if (t.id === 'rldate') { if (t.value) { rl.date = t.value; render(); } return true; }
  if (d.rlm) { rlUpd(x => { const m = (x.day = x.day || {}).memo = (x.day.memo || {}); t.value.trim() ? m[d.rlm] = t.value.trim() : delete m[d.rlm]; }); return true; }
  if (d.rly) { rlUpd(x => { const y = (x.yd || []).find(q => q.id === d.rly); if (y) y[d.f] = t.value.trim(); }); return true; }
  if (d.rls) { const auto = CC.awayMap(db, rl.date)[d.rls] || '참석'; rlUpd(x => { const o = x[rl.kind] = x[rl.kind] || {}; o.st = o.st || {}; t.value === auto ? delete o.st[d.rls] : o.st[d.rls] = t.value; }); return true; }
  if (d.rln) { rlUpd(x => { const o = x[rl.kind] = x[rl.kind] || {}; o.memo = o.memo || {}; t.value.trim() ? o.memo[d.rln] = t.value.trim() : delete o.memo[d.rln]; }); return true; }
  if (d.rlo) { rlUpd(x => { (x[rl.kind] = x[rl.kind] || {})[d.rlo] = t.value; }); return true; }
  return false;
}
const rollActs = {
  'rl-d'(e) { const v = +e.dataset.v; rl.date = v ? CC.addDays(rl.date, v) : today(); render(); },
  'rl-k'(e) { rl.kind = e.dataset.v; render(); },
  'rl-print'() { rollPrint(); },
  'rl-duty'() { const on = new Set([].concat(...Object.values(db.duties[rl.date] || {}).map(a => [].concat(...a)))), aw = CC.awayMap(db, rl.date); if (!on.size) return CC.toast('이 날 편성된 근무자가 없습니다'); rlUpd(x => { const o = x[rl.kind] = x[rl.kind] || {}; o.st = o.st || {}; on.forEach(id => { if (!aw[id]) o.st[id] = '근무'; }); }); CC.toast(`근무자 ${on.size}명을 "근무"로 표시했습니다`); },
  'rl-reset'() { if (!confirm('직접 바꾼 상태를 지우고 일정 기준으로 되돌릴까요?')) return; rlUpd(x => { if (x[rl.kind]) x[rl.kind].st = {}; }); },
  'rl-yadd'() { const has = new Set((rlDay().yd || []).map(x => x.pid)), aw = CC.awayMap(db, rl.date);
    form('연등 인원 추가', [{ k: 'pids', label: '인원 (출타자 · 이미 등록된 인원 제외)', type: 'people', people: CC.active(db, rl.date).filter(p => !has.has(p.id) && !aw[p.id]), req: 1 }, { k: 'place', label: '장소', def: '독서실' }, { k: 'time', label: '시간', def: '22:00~24:00' }, { k: 'note', label: '사유 · 비고', ph: '예) 자격증 공부' }], {},
      o => { rlUpd(x => { x.yd = x.yd || []; o.pids.forEach(pid => x.yd.push({ id: CC.uid(), pid, place: o.place, time: o.time, note: o.note })); }); }, '추가'); },
  'rl-ydel'(e) { rlUpd(x => { x.yd = (x.yd || []).filter(q => q.id !== e.dataset.id); }); },
  'rl-ycopy'() { const prev = ((db.rolls || {})[CC.addDays(rl.date, -1)] || {}).yd || [], has = new Set((rlDay().yd || []).map(x => x.pid)), aw = CC.awayMap(db, rl.date), add = prev.filter(x => !has.has(x.pid) && !aw[x.pid] && CC.byId(db, x.pid)); if (!add.length) return CC.toast('전날 명단에서 가져올 인원이 없습니다'); rlUpd(x => { x.yd = x.yd || []; add.forEach(q => x.yd.push(Object.assign({}, q, { id: CC.uid() }))); }); CC.toast(`${add.length}명을 가져왔습니다`); }
};

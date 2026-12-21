/* ---------- 연명부 (용사 · 생활관별): 금일 · 연등 · 저녁점호 · 아침점호 ---------- */
const rl = { date: today(), kind: 'day' };
const RK = [
    ['day', '금일 연명부'],
    ['yd', '연등 연명부'],
    ['pm', '저녁점호 연명부'],
    ['am', '아침점호 연명부']
  ],
  RT0 = ['근무', '휴가', '외출', '외박', '파견', '입원', '환자', '기타'],
  rlTypes = () => db.rollTypes || RT0,
  NOROOM = '생활관 미지정';
const rlName = k => RK.find(x => x[0] === k)[1],
  rlDay = () => (db.rolls || {})[rl.date] || {},
  roomOf = p => (p.room || '').trim() || NOROOM;
const rlKey = k => (k === 'yd' ? 'ydc' : k);
const rlPeople = () => CC.active(db, rl.date).filter(p => p.cat === '용사');
const rlRooms = ppl => {
  const m = {};
  ppl.forEach(p => (m[roomOf(p)] = m[roomOf(p)] || []).push(p));
  return Object.keys(m)
    .sort((a, b) => (a === NOROOM) - (b === NOROOM) || a.localeCompare(b, 'ko', { numeric: true }))
    .map(r => [r, m[r]]);
};
const rlUpd = fn =>
  CC.update(d => {
    d.rolls = d.rolls || {};
    fn((d.rolls[rl.date] = d.rolls[rl.date] || {}), d);
  });
const rlDuty = id => {
  const dd = db.duties[rl.date] || {},
    out = [];
  db.dutyTypes.forEach(t =>
    t.shifts.forEach((s, i) => {
      if (((dd[t.id] || [])[i] || []).includes(id)) out.push(t.name + (t.shifts.length > 1 ? ' ' + s : ''));
    })
  );
  return out;
};
/* 저녁점호 · 연등 때는 이미 돌아와 있는 사람: 외출자, 오늘 복귀하는 휴가 · 외박자 → 자동 열외에 넣지 않는다 */
const rlNight = k => k === 'pm' || k === 'yd',
  rlBack = e => e.type === '외출' || e.end === rl.date;
const rlAway = (id, kind) => {
  const e = db.events.find(
    e =>
      CC.AWAY.includes(e.type) &&
      e.start <= rl.date &&
      rl.date <= e.end &&
      (e.pids || []).includes(id) &&
      !(rlNight(kind) && rlBack(e))
  );
  return e ? `${e.type} ${CC.md(e.start)}~${CC.md(e.end)}` : '';
};
function rlCall(kind) {
  // 사람별 열외: 직접 고친 것 → 없으면 출타 일정 → 없음
  const o = rlDay()[rlKey(kind)] || {},
    aw0 = CC.awayMap(db, rl.date),
    aw = {},
    ppl = rlPeople(),
    st = {},
    why = {};
  Object.keys(aw0).forEach(id => {
    if (!rlNight(kind)) aw[id] = aw0[id];
    else {
      const e = db.events.find(
        e => CC.AWAY.includes(e.type) && e.start <= rl.date && rl.date <= e.end && (e.pids || []).includes(id) && !rlBack(e)
      );
      if (e) aw[id] = e.type;
    }
  });
  ppl.forEach(p => {
    st[p.id] = (o.st || {})[p.id] || aw[p.id] || '참석';
    const s = st[p.id];
    why[p.id] =
      (o.why || {})[p.id] ||
      (s === '참석'
        ? ''
        : s === '근무'
          ? '근무' + (rlDuty(p.id).length ? ' (' + rlDuty(p.id).join(', ') + ')' : '')
          : s === aw[p.id]
            ? rlAway(p.id, kind)
            : s);
  });
  const R = ['참석'].concat(rlTypes());
  ppl.forEach(p => {
    if (!R.includes(st[p.id])) R.push(st[p.id]);
  }); // 목록에서 지웠어도 쓰이고 있는 것은 표에 남긴다
  const by = {};
  R.forEach(s => (by[s] = ppl.filter(p => st[p.id] === s)));
  return { o, ppl, st, why, by, R, rooms: rlRooms(ppl), tot: ppl.length, cur: by.참석.length };
}
/* 요약표. y = 연등 중인 사람 id → 명단 항목 (연등 연명부에서만) */
const rlSum = (c, y) => {
  const R = c.R.slice(1),
    /* 연등 장소 칸: 관리 목록 + 목록에 없지만 오늘 쓰인 장소 */
    P = y ? [...new Set(CC.kinds(db, 'yd').concat(Object.values(y).map(x => x.place || '미정')))] : [],
    n = (l, f) => l.filter(f).length || '',
    row = (name, l, b) =>
      `<tr${b ? ' style="font-weight:700"' : ''}><th>${esc(name)}</th><td>${l.length}</td><td>${n(l, p => c.st[p.id] === '참석') || 0}</td><td>${n(l, p => c.st[p.id] !== '참석') || 0}</td>${R.map(s => `<td>${n(l, p => c.st[p.id] === s)}</td>`).join('')}${y ? P.map(v => `<td>${n(l, p => y[p.id] && (y[p.id].place || '미정') === v)}</td>`).join('') + `<td style="font-weight:700">${n(l, p => y[p.id])}</td>` : ''}</tr>`;
  return `<table class="rsum"><tr><th rowspan="2">구분</th><th rowspan="2">총원</th><th rowspan="2">현재원</th><th rowspan="2">열외</th><th colspan="${R.length}">열외 내용</th>${y ? `<th colspan="${P.length + 1}">연등</th>` : ''}</tr><tr>${R.map(s => `<th>${s}</th>`).join('')}${y ? P.map(v => `<th>${esc(v)}</th>`).join('') + '<th>계</th>' : ''}</tr>${c.rooms.map(([r, l]) => row(r, l)).join('')}${row('계', c.ppl, 1)}</table>`;
};
/* 연등 중인 사람: 명단에 있고 열외가 아닌 사람만 센다 */
const rlYd = c => {
  const y = {};
  (rlDay().yd || []).forEach(x => {
    if (c.st[x.pid] === '참석') y[x.pid] = x;
  });
  return y;
};
const rlYdAll = () => {
  const y = {};
  (rlDay().yd || []).forEach(x => {
    y[x.pid] = x;
  });
  return y;
};
const rlOut = c =>
  c.R.slice(1)
    .filter(s => c.by[s].length)
    .map(s => `${s} ${c.by[s].length}`)
    .join(' · ') || '없음';
function rollView() {
  const k = rl.kind,
    d = rl.date,
    day = rlDay();
  let h =
    `<div class="row"><h2>연명부</h2><button class="sm" data-act="rl-d" data-v="-1">◀</button><input type="date" id="rldate" value="${d}"><button class="sm" data-act="rl-d" data-v="1">▶</button><button class="sm" data-act="rl-d" data-v="0">오늘</button><span class="dim">${CC.DOW[CC.dow(d)]}요일</span><span class="sp"></span><button data-act="rl-rooms">생활관 배정</button><button class="pri" data-act="rl-print">인쇄</button></div>` +
    `<div class="row subtabs">${RK.map(x => `<button class="${k === x[0] ? 'pri' : ''}" data-act="rl-k" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  if (k === 'yd') {
    // 저녁점호 연명부와 같은 틀(생활관별 전원 · 열외 내용)에 연등 칸을 더한다
    const c = rlCall('yd'),
      o = c.o,
      y = rlYd(c),
      ya = rlYdAll(),
      yn = Object.keys(y).length;
    h +=
      `<div class="card"><div class="row"><b>연등 현황</b><span class="dim">용사 · 연등 <b>${yn}</b>명 · 열외 ${rlOut(c)}</span><span class="sp"></span><button class="pri" data-act="rl-yadd">+ 연등 인원 추가</button><button data-act="rl-ycopy">전날 명단 가져오기</button><button data-act="kinds" data-v="yd">연등 장소 관리</button><label>기본 시간 <input data-rlyt="1" value="${esc(db.ydTime || '')}" style="width:120px" placeholder="22:00~24:00"></label><button data-act="rl-types">열외 내용 관리</button><button data-act="rl-duty">금일 근무자를 "근무"로</button><button data-act="rl-reset">일정 기준으로 초기화</button></div><div style="margin-top:6px">${rlSum(c, y)}</div>` +
      `<div class="row" style="margin-top:8px"><label style="flex:1">특이사항 <input data-rlo="note" style="width:70%" value="${esc(o.note || '')}"></label></div></div>` +
      `<div class="rooms yd">${c.rooms
        .map(([r, ps]) => {
          const out = ps.filter(p => c.st[p.id] !== '참석').length;
          return `<div class="card"><div class="row"><b style="font-size:15px">${esc(r)}</b><span class="dim">총원 ${ps.length} · 현재원 <b>${ps.length - out}</b> · 열외 ${out} · 연등 <b>${ps.filter(p => y[p.id]).length}</b></span></div><table class="rl-t" style="margin-top:6px;table-layout:fixed"><tr><th style="width:36px">번호</th><th style="width:44px">계급</th><th style="width:64px">성명</th><th class="l" style="width:96px">열외 내용</th><th style="width:40px">연등</th><th style="width:24%">장소</th><th style="width:22%">시간</th><th class="l">비고</th></tr>${ps
            .map((p, i) => {
              const x = ya[p.id],
                away = c.st[p.id] !== '참석';
              const W = `<input style="flex:1;min-width:0;width:100%" data-rlw="${p.id}" value="${esc((o.why || {})[p.id] || '')}" placeholder="${esc(c.why[p.id])}">`;
              return (
                `<tr style="${away ? 'background:color-mix(in srgb,var(--bad) 7%,transparent)' : x ? 'background:color-mix(in srgb,var(--ac) 9%,transparent)' : ''}"><td>${i + 1}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td class="b" style="white-space:nowrap">${esc(p.name)}</td><td class="l"><div class="row" style="gap:4px;flex-wrap:nowrap"><select data-rls="${p.id}">${c.R.map(s => `<option value="${s}" ${c.st[p.id] === s ? 'selected' : ''}>${s === '참석' ? '없음' : s}</option>`).join('')}</select></div>${away && x ? W : ''}</td>` +
                `<td><input type="checkbox" data-rlyc="${p.id}" ${x ? 'checked' : ''} ${away && !x ? 'disabled' : ''} title="${away ? '열외 인원은 연등에 넣을 수 없습니다' : '연등'}"></td>` +
                (x
                  ? `<td><select data-rly="${x.id}" data-f="place">${(CC.kinds(db, 'yd').includes(x.place) || !x.place ? [] : [x.place])
                      .concat(CC.kinds(db, 'yd'))
                      .map(v => `<option value="${esc(v)}" ${v === x.place ? 'selected' : ''}>${esc(v)}</option>`)
                      .join('')}<option value="__new">+ 새 장소…</option></select></td>` +
                    ['time', 'note']
                      .map(f => `<td><input data-rly="${x.id}" data-f="${f}" value="${esc(x[f] || '')}"></td>`)
                      .join('')
                  : (away ? `<td colspan="2">${W}</td>` : '<td></td><td></td>') +
                    `<td><input style="width:100%" data-rln="${p.id}" value="${esc((o.memo || {})[p.id] || '')}"></td>`) +
                '</tr>'
              );
            })
            .join('')}</table></div>`;
        })
        .join('')}</div>` +
      (c.rooms.some(x => x[0] === NOROOM)
        ? '<p class="hint">생활관이 지정되지 않은 용사가 있습니다. 위 "생활관 배정"에서 한 번에 넣을 수 있습니다.</p>'
        : '');
  } else {
    const c = rlCall(k),
      o = c.o,
      call = k !== 'day';
    h +=
      `<div class="card"><div class="row"><b>${rlName(k).replace(' 연명부', '')} 현황</b><span class="dim">용사</span><span class="sp"></span><button data-act="rl-types">열외 내용 관리</button><button data-act="rl-duty">금일 근무자를 "근무"로</button><button data-act="rl-reset">일정 기준으로 초기화</button></div><div style="margin-top:6px">${rlSum(c)}</div>` +
      (call
        ? `<div class="row" style="margin-top:8px"><label>실시 시각 <input type="time" data-rlo="at" value="${esc(o.at || (k === 'am' ? '06:30' : '21:30'))}"></label><label style="flex:1">특이사항 <input data-rlo="note" style="width:70%" value="${esc(o.note || '')}"></label></div>`
        : '') +
      '</div>' +
      `<div class="rooms">${c.rooms
        .map(([r, ps]) => {
          const out = ps.filter(p => c.st[p.id] !== '참석').length;
          return `<div class="card"><div class="row"><b style="font-size:15px">${esc(r)}</b><span class="dim">총원 ${ps.length} · 현재원 <b>${ps.length - out}</b> · 열외 ${out}</span></div><table style="margin-top:6px"><tr><th style="width:36px">번호</th><th style="width:54px">계급</th><th style="width:84px">성명</th><th class="l">열외 내용</th><th class="l" style="width:30%">비고</th></tr>${ps.map((p, i) => `<tr style="${c.st[p.id] !== '참석' ? 'background:color-mix(in srgb,var(--bad) 7%,transparent)' : ''}"><td>${i + 1}</td><td>${esc(CC.rankOf(p, d) || '')}</td><td class="b" style="white-space:nowrap">${esc(p.name)}</td><td class="l"><div class="row" style="gap:4px;flex-wrap:nowrap"><select data-rls="${p.id}" style="width:84px">${c.R.map(s => `<option value="${s}" ${c.st[p.id] === s ? 'selected' : ''}>${s === '참석' ? '없음' : s}</option>`).join('')}</select>${c.st[p.id] !== '참석' ? `<input style="flex:1;min-width:0" data-rlw="${p.id}" value="${esc((o.why || {})[p.id] || '')}" placeholder="${esc(c.why[p.id])}">` : ''}</div></td><td><input style="width:100%" data-rln="${p.id}" value="${esc((o.memo || {})[p.id] || '')}"></td></tr>`).join('')}</table></div>`;
        })
        .join('')}</div>` +
      (c.rooms.some(x => x[0] === NOROOM)
        ? '<p class="hint">생활관이 지정되지 않은 용사가 있습니다. 위 "생활관 배정"에서 한 번에 넣을 수 있습니다.</p>'
        : '');
  }
  return h;
}
function rollPrint() {
  const k = rl.kind,
    d = rl.date,
    day = rlDay(),
    title = `${db.unitName} ${rlName(k)} — ${d} (${CC.DOW[CC.dow(d)]})`;
  const css =
    '<style>.rg{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;align-items:start}.rg table{margin:0 0 12px;table-layout:fixed}.rg th{white-space:nowrap}.rg td{line-height:1.25;padding:3px 5px}.rg td.n{white-space:nowrap;overflow:hidden}.rsum{table-layout:fixed}.rsum th{white-space:nowrap}.rh{background:#333!important;color:#fff;text-align:left;font-size:13px;letter-spacing:.5px}td{height:20px}.aw td{background:#f1f1f1;font-weight:700}.rsum tr:last-child td,.rsum tr:last-child th{background:#e2e2e2;border-top:1.6px solid #000}.st{display:flex;gap:6px;margin:0 0 6px}.st span{flex:1;border:1px solid #555;padding:3px 6px;text-align:center}.st i{display:block;font-style:normal;font-size:10px;color:#444}.st b{font-size:16px}.nt{margin:0 0 6px;padding:4px 8px;border:1px solid #555;border-left:5px solid #333;text-align:left}</style>';
  const st = (l, note) =>
    `<div class="st">${l.map(x => `<span><i>${x[0]}</i><b>${x[1]}</b></span>`).join('')}</div>${note ? `<div class="nt"><b>특이사항</b> ${esc(note)}</div>` : ''}`;
  let b;
  if (k === 'yd') {
    const c = rlCall('yd'),
      o = c.o,
      y = rlYd(c),
      yn = Object.keys(y).length;
    b =
      css +
      st([['총원', c.tot], ['현재원', c.cur], ['열외', c.tot - c.cur], ['연등', yn]], o.note) +
      rlSum(c, y) +
      `<div class="rg">${c.rooms
        .map(([r, ps]) => {
          const out = ps.filter(p => c.st[p.id] !== '참석').length;
          return `<table><colgroup><col style="width:32px"><col style="width:38px"><col style="width:56px"><col><col style="width:27%"><col style="width:11%"></colgroup><tr><th class="rh" colspan="6">${esc(r)} — 총원 ${ps.length} / 현재원 ${ps.length - out} / 열외 ${out} / 연등 ${ps.filter(p => y[p.id]).length}</th></tr><tr><th>번호</th><th>계급</th><th>성명</th><th>열외 내용</th><th>연등 장소 · 시간</th><th>비고</th></tr>${ps
            .map((p, i) => {
              const x = y[p.id];
              return `<tr${c.st[p.id] !== '참석' ? ' class="aw"' : ''}><td>${i + 1}</td><td class="n">${esc(CC.rankOf(p, d) || '')}</td><td class="n">${esc(p.name)}</td><td class="l">${esc(c.why[p.id])}</td><td class="l">${x ? '○ ' + esc([x.place, x.time].filter(Boolean).join(' ')) : ''}</td><td class="l">${esc(x ? x.note || '' : (o.memo || {})[p.id] || '')}</td></tr>`;
            })
            .join('')}</table>`;
        })
        .join('')}</div>`;
  } else {
    const c = rlCall(k),
      o = c.o,
      call = k !== 'day';
    b =
      css +
      st((call ? [['실시 시각', esc(o.at || (k === 'am' ? '06:30' : '21:30'))]] : []).concat([['총원', c.tot], ['현재원', c.cur], ['열외', c.tot - c.cur]]), o.note) +
      rlSum(c) +
      `<div class="rg">${c.rooms
        .map(([r, ps]) => {
          const out = ps.filter(p => c.st[p.id] !== '참석').length;
          return `<table><colgroup><col style="width:32px"><col style="width:38px"><col style="width:56px"><col><col style="width:28%"></colgroup><tr><th class="rh" colspan="5">${esc(r)} — 총원 ${ps.length} / 현재원 ${ps.length - out} / 열외 ${out}</th></tr><tr><th>번호</th><th>계급</th><th>성명</th><th>열외 내용</th><th>비고</th></tr>${ps.map((p, i) => `<tr${c.st[p.id] !== '참석' ? ' class="aw"' : ''}><td>${i + 1}</td><td class="n">${esc(CC.rankOf(p, d) || '')}</td><td class="n">${esc(p.name)}</td><td class="l">${esc(c.why[p.id])}</td><td class="l">${esc((o.memo || {})[p.id] || '')}</td></tr>`).join('')}</table>`;
        })
        .join('')}</div>`;
  }
  printHTML(title, b);
}
const rlT = { m: null };
function rlTypesDraw() {
  const l = rlTypes(),
    h = `<p class="hint" style="margin-top:0">연명부 "열외 내용"에서 고르는 목록입니다. 이름을 고치면 이미 적어 둔 연명부에도 함께 바뀝니다. 지운 항목이라도 이미 쓰인 날짜의 연명부에는 그대로 남습니다.</p><table><tr><th style="width:44px">순서</th><th class="l">이름</th><th style="width:150px"></th></tr>${l.map((n, i) => `<tr><td>${i + 1}</td><td><input style="width:100%" data-rlt="${esc(n)}" value="${esc(n)}"></td><td style="white-space:nowrap"><button class="sm" data-act="rl-tmv" data-v="${esc(n)}" data-d="-1">▲</button> <button class="sm" data-act="rl-tmv" data-v="${esc(n)}" data-d="1">▼</button> <button class="sm" data-act="rl-tdel" data-v="${esc(n)}">삭제</button></td></tr>`).join('') || '<tr><td colspan="3" class="dim">항목이 없습니다.</td></tr>'}</table><div class="row" style="margin-top:8px"><input id="rltn" placeholder="새 열외 내용 (예: 면회, 교육, 작업)" style="flex:1"><button class="pri" data-act="rl-tadd">추가</button><button data-act="rl-tdef">기본값으로</button></div>`;
  if (rlT.m && document.contains(rlT.m.el)) rlT.m.el.innerHTML = h;
  else rlT.m = CC.modal('열외 내용 관리', h);
}
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'rltn') {
    e.preventDefault();
    rollActs['rl-tadd']();
  }
});
function rollChange(t) {
  const d = t.dataset,
    K = x => (x[rlKey(rl.kind)] = x[rlKey(rl.kind)] || {}),
    put = (o, f, id, v) => {
      o[f] = o[f] || {};
      v ? (o[f][id] = v) : delete o[f][id];
    };
  if (t.id === 'rldate') {
    if (t.value) {
      rl.date = t.value;
      render();
    }
    return true;
  }
  if (d.rlyc) {
    const prev = (rlDay().yd || []).slice(-1)[0] || {};
    rlUpd(x => {
      x.yd = (x.yd || []).filter(q => q.pid !== d.rlyc);
      if (t.checked)
        x.yd.push({
          id: CC.uid(),
          pid: d.rlyc,
          place: prev.place || CC.kinds(db, 'yd')[0] || '',
          time: prev.time || db.ydTime || '',
          note: ''
        });
    });
    return true;
  }
  if (d.rlyt) {
    CC.update(x => (x.ydTime = t.value.trim()));
    return true;
  }
  if (d.rly && d.f === 'place' && t.value === '__new') {
    // 표 안에서 바로 새 장소 만들기
    const id = d.rly;
    CC.prompt('새 연등 장소 이름').then(n => {
      n = (n || '').trim();
      if (!n) return render();
      rlUpd((x, D) => {
        if (!D.kinds.yd.includes(n)) D.kinds.yd.push(n);
        const y = (x.yd || []).find(q => q.id === id);
        if (y) y.place = n;
      });
    });
    return true;
  }
  if (d.rly) {
    rlUpd(x => {
      const y = (x.yd || []).find(q => q.id === d.rly);
      if (y) y[d.f] = t.value.trim();
    });
    return true;
  }
  if (d.rls) {
    const auto = CC.awayMap(db, rl.date)[d.rls] || '참석';
    rlUpd(x => {
      const o = K(x);
      put(o, 'st', d.rls, t.value === auto ? '' : t.value);
      put(o, 'why', d.rls, '');
    });
    return true;
  }
  if (d.rlw) {
    rlUpd(x => put(K(x), 'why', d.rlw, t.value.trim()));
    return true;
  }
  if (d.rln) {
    rlUpd(x => put(K(x), 'memo', d.rln, t.value.trim()));
    return true;
  }
  if (d.rlo) {
    rlUpd(x => {
      K(x)[d.rlo] = t.value;
    });
    return true;
  }
  if (d.rlt) {
    const o = d.rlt,
      n = t.value.trim();
    if (!n || n === o) {
      t.value = o;
      return true;
    }
    if (n === '참석' || n === '없음' || rlTypes().includes(n)) {
      CC.toast('이미 있는 이름입니다');
      t.value = o;
      return true;
    }
    CC.update(x => {
      x.rollTypes = rlTypes().map(v => (v === o ? n : v));
      Object.values(x.rolls || {}).forEach(day =>
        ['day', 'am', 'pm', 'ydc'].forEach(k => {
          const st = (day[k] || {}).st || {};
          Object.keys(st).forEach(id => {
            if (st[id] === o) st[id] = n;
          });
        })
      );
    });
    rlTypesDraw();
    return true;
  }
  if (d.rlroom) {
    CC.update(x => {
      const p = x.people.find(q => q.id === d.rlroom);
      if (p) p.room = t.value.trim();
    });
    return true;
  }
  return false;
}
const rollActs = {
  'rl-d'(e) {
    const v = +e.dataset.v;
    rl.date = v ? CC.addDays(rl.date, v) : today();
    render();
  },
  'rl-k'(e) {
    rl.kind = e.dataset.v;
    render();
  },
  'rl-print'() {
    rollPrint();
  },
  'rl-rooms'() {
    const ppl = rlPeople(),
      rooms = [...new Set(db.people.map(p => (p.room || '').trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ko', { numeric: true })
      );
    CC.modal(
      '생활관 배정 (용사)',
      `<p class="hint" style="margin-top:0">생활관 이름을 적거나 목록에서 고르면 바로 저장됩니다. "인원 · 편제"에서도 고칠 수 있습니다.</p><datalist id="rlrooms">${rooms.map(r => `<option value="${esc(r)}">`).join('')}</datalist><div style="max-height:60vh;overflow:auto"><table><tr><th>소속</th><th>계급 · 성명</th><th>생활관</th></tr>${ppl.map(p => `<tr><td>${esc(p.squad || '')}</td><td class="b">${esc(pl(p))}</td><td><input list="rlrooms" data-rlroom="${p.id}" value="${esc(p.room || '')}" placeholder="예) 1생활관"></td></tr>`).join('')}</table></div>`
    );
  },
  'rl-types'() {
    rlT.m = null;
    rlTypesDraw();
  },
  'rl-tadd'() {
    const i = $('#rltn'),
      n = i.value.trim();
    if (!n) return;
    if (n === '참석' || n === '없음' || rlTypes().includes(n)) return CC.toast('이미 있는 이름입니다');
    CC.update(d => {
      d.rollTypes = rlTypes().concat(n);
    });
    rlTypesDraw();
    $('#rltn').focus();
  },
  'rl-tdel'(e) {
    const n = e.dataset.v;
    CC.update(d => {
      d.rollTypes = rlTypes().filter(x => x !== n);
    });
    rlTypesDraw();
  },
  'rl-tmv'(e) {
    const l = rlTypes().slice(),
      i = l.indexOf(e.dataset.v),
      j = i + +e.dataset.d;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    CC.update(d => {
      d.rollTypes = l;
    });
    rlTypesDraw();
  },
  async 'rl-tdef'() {
    if (!(await CC.confirm('열외 내용 목록을 기본값으로 되돌릴까요?'))) return;
    CC.update(d => {
      delete d.rollTypes;
    });
    rlTypesDraw();
  },
  'rl-duty'() {
    const ids = new Set(rlPeople().map(p => p.id)),
      on = [...new Set([].concat(...Object.values(db.duties[rl.date] || {}).map(a => [].concat(...a))))].filter(id =>
        ids.has(id)
      ),
      aw = CC.awayMap(db, rl.date);
    if (!on.length) return CC.toast('이 날 편성된 근무자가 없습니다');
    rlUpd(x => {
      const o = (x[rlKey(rl.kind)] = x[rlKey(rl.kind)] || {});
      o.st = o.st || {};
      on.forEach(id => {
        if (!aw[id]) o.st[id] = '근무';
      });
    });
    CC.toast(`근무자 ${on.length}명을 "근무"로 표시했습니다`);
  },
  async 'rl-reset'() {
    if (!(await CC.confirm('직접 바꾼 열외 내용을 지우고 일정 기준으로 되돌릴까요? (비고는 그대로 둡니다)'))) return;
    rlUpd(x => {
      const o = x[rlKey(rl.kind)];
      if (o) {
        o.st = {};
        o.why = {};
      }
    });
  },
  'rl-yadd'() {
    const has = new Set((rlDay().yd || []).map(x => x.pid)),
      c = rlCall('yd');
    form(
      '연등 인원 추가',
      [
        {
          k: 'pids',
          label: '인원 (열외 · 이미 등록된 인원 제외)',
          type: 'people',
          people: rlPeople().filter(p => !has.has(p.id) && c.st[p.id] === '참석'),
          req: 1
        },
        { k: 'place', label: '장소', type: 'select', opts: CC.kinds(db, 'yd'), kind: 'yd' },
        { k: 'time', label: '시간', def: db.ydTime || '' },
        { k: 'note', label: '비고', ph: '예) 자격증 공부' }
      ],
      {},
      o => {
        rlUpd(x => {
          x.yd = x.yd || [];
          o.pids.forEach(pid => x.yd.push({ id: CC.uid(), pid, place: o.place, time: o.time, note: o.note }));
        });
      },
      '추가'
    );
  },
  'rl-ydel'(e) {
    rlUpd(x => {
      x.yd = (x.yd || []).filter(q => q.id !== e.dataset.id);
    });
  },
  'rl-ycopy'() {
    const prev = ((db.rolls || {})[CC.addDays(rl.date, -1)] || {}).yd || [],
      has = new Set((rlDay().yd || []).map(x => x.pid)),
      aw = CC.awayMap(db, rl.date),
      add = prev.filter(x => !has.has(x.pid) && !aw[x.pid] && CC.byId(db, x.pid));
    if (!add.length) return CC.toast('전날 명단에서 가져올 인원이 없습니다');
    rlUpd(x => {
      x.yd = x.yd || [];
      add.forEach(q => x.yd.push(Object.assign({}, q, { id: CC.uid() })));
    });
    CC.toast(`${add.length}명을 가져왔습니다`);
  }
};

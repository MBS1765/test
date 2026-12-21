/* ---------- 당직 메이커 (당직 근무표 자동 편성 v3 의 기능을 인원 · 일정 · 근무 종류와 연동) ---------- */
const MT = ['평당', '금당', '토당', '일당'],
  WT = { 평당: 1, 금당: 1, 일당: 1.5, 토당: 1.5 },
  GV0 = { 평당: 1, 금당: 1, 토당: -1, 일당: -1 };
const LVN = ['가능', '주의', '경고', '불가'],
  MKLAST = 'cc_mk_last_v1',
  p2 = CC.pad;
const mkType = () => db.dutyTypes.find(x => x.id === mk.type) || db.dutyTypes[0];
const mkGv = () => Object.assign({}, GV0, db.maker.gv || {});
const mkPer = (tid, pid) => db.maker.per[tid + '|' + pid] || {};
const mkHist = tid => (db.maker.hist || {})[tid] || {};
const ymAdd = (ym, n) => {
  const [Y, M] = ym.split('-').map(Number),
    d = new Date(Y, M - 1 + n, 1);
  return d.getFullYear() + '-' + p2(d.getMonth() + 1);
};
const ymName = ym => `${+ym.slice(0, 4)}년 ${+ym.slice(5)}월`;
function parseDays(s, max) {
  const set = new Set();
  (s || '')
    .split(/[,\s]+/)
    .filter(Boolean)
    .forEach(t => {
      const m = t.match(/^(\d+)(?:[-~](\d+))?$/);
      if (!m) return;
      const a = +m[1],
        b = m[2] ? +m[2] : a;
      for (let d = Math.max(1, a); d <= Math.min(max, b); d++) set.add(d);
    });
  return set;
}
const daysStr = set => [...set].sort((a, b) => a - b).join(', ');
const dayFmt = (d, Y, M) => `${M}/${d}(${CC.DOW[new Date(Y, M - 1, d).getDay()]})`;
function mkRanges(arr, Y, M) {
  const s = arr.sort((a, b) => a - b);
  if (!s.length) return '';
  const out = [];
  let a = s[0],
    b = a;
  for (let i = 1; i <= s.length; i++) {
    if (s[i] === b + 1) {
      b = s[i];
      continue;
    }
    out.push(a === b ? dayFmt(a, Y, M) : dayFmt(a, Y, M) + '~' + dayFmt(b, Y, M));
    a = s[i];
    b = a;
  }
  return out.join(', ');
}
const mkPrev = (text, Y, M) => {
  const r = mkRanges([...parseDays(text, new Date(Y, M, 0).getDate())], Y, M);
  return r ? '→ ' + r : '';
};
function mkPeople() {
  const t = mkType(),
    first = mk.ym + '-01';
  // 근무 종류마다 대상 인원을 자유롭게 빼고(ex) 넣을(inc) 수 있다. 기본은 근무 종류에 정해 둔 구분(간부 · 용사 …)
  const ex = mkExc(t.id),
    inc = mkInc(t.id);
  return db.people.filter(p => {
    const x = CC.disOf(p);
    return (inc.includes(p.id) || (t.pool.includes(p.cat) && !ex.includes(p.id))) && (!x || x >= first);
  });
}
const mkExc = tid => ((db.maker.ex || {})[tid] || []).slice(),
  mkInc = tid => ((db.maker.inc || {})[tid] || []).slice();
/* 대상에서 빼기 / 넣기 */
function mkMember(pid, on) {
  const tid = mkType().id,
    p = db.people.find(x => x.id === pid);
  if (!p) return;
  const inPool = mkType().pool.includes(p.cat);
  CC.update(d => {
    const m = d.maker;
    m.ex = m.ex || {};
    m.inc = m.inc || {};
    m.ex[tid] = (m.ex[tid] || []).filter(x => x !== pid);
    m.inc[tid] = (m.inc[tid] || []).filter(x => x !== pid);
    if (on && !inPool) m.inc[tid].push(pid);
    if (!on && inPool) m.ex[tid].push(pid);
  }, '당직 대상 인원 변경');
}
/* 날짜별 열외 사유: 전입 전 · 전역/전출 후 · 열외일 · 출타 일정 · 매주 불가 요일 · 같은 날 다른 근무 */
function mkOff(p, t, Y, M, N) {
  const m = db.maker,
    o = mkPer(t.id, p.id),
    R = {},
    dis = CC.disOf(p),
    ex = parseDays((o.os || {})[mk.ym], N),
    wd = o.wd || [];
  for (let d = 1; d <= N; d++) {
    const ds = mk.ym + '-' + p2(d),
      w = new Date(Y, M - 1, d).getDay();
    let ev;
    if (o.from && ds < o.from) R[d] = '전입 전';
    else if (dis && ds > dis) R[d] = '전역 후';
    else if (o.to && ds > o.to) R[d] = '전출 후';
    else if (ex.has(d)) R[d] = '열외일';
    else if (
      (ev = db.events.find(
        e => CC.AWAY.includes(e.type) && e.start <= ds && ds <= e.end && (e.pids || []).includes(p.id)
      ))
    )
      R[d] = ev.type;
    else if (wd.includes(w)) R[d] = `불가 요일(${CC.DOW[w]})`;
    else if (m.other) {
      const dd = db.duties[ds] || {};
      if (Object.keys(dd).some(k => k !== t.id && [].concat(...(dd[k] || [])).includes(p.id))) R[d] = '다른 근무';
    }
  }
  return R;
}
function restFn() {
  const TR = db.events
    .filter(e => e.type === '훈련')
    .map(e => ({ s: CC.pd(e.start), e: CC.pd(e.end), r: +(db.maker.rest[e.id] || 0) }));
  return md => {
    const t = TR.find(t => md >= t.s && md <= t.e);
    if (!t) return md;
    if (t.r === 0) {
      const r = new Date(t.e.getFullYear(), t.e.getMonth(), t.e.getDate() + 1),
        w = r.getDay();
      return w === 0 || w === 6 ? md : r;
    }
    return new Date(md.getFullYear(), md.getMonth(), md.getDate() + t.r - 1);
  };
}
const dtype = (w, hol) => (hol ? '일당' : ['일당', '평당', '평당', '평당', '평당', '금당', '토당'][w]);
/* 그 달의 근무 기록: 등록된 최종본 → 없으면 근무표(금일 근무)에 들어 있는 것 */
function mkRows(tid, ym) {
  const h = mkHist(tid)[ym];
  if (h) return h.rows.filter(x => x.p).map(x => ({ id: x.p, d: x.d, t: x.t }));
  const [Y, M] = ym.split('-').map(Number),
    N = new Date(Y, M, 0).getDate(),
    hol = parseDays(db.maker.hol[ym], N),
    out = [];
  for (let d = 1; d <= N; d++) {
    const ty = dtype(new Date(Y, M - 1, d).getDay(), hol.has(d));
    [].concat(...((db.duties[ym + '-' + p2(d)] || {})[tid] || [])).forEach(id => out.push({ id, d, t: ty }));
  }
  return out;
}
const zc = () => ({ tot: 0, 평당: 0, 금당: 0, 토당: 0, 일당: 0, days: [] });
function mkBuild() {
  const t0 = performance.now(),
    m = db.maker,
    t = mkType(),
    K = t.shifts.length * t.per,
    [Y, M] = mk.ym.split('-').map(Number);
  const N = new Date(Y, M, 0).getDate(),
    gap = Math.max(1, +m.gap || 1),
    hol = parseDays(m.hol[mk.ym], N),
    rf = restFn(),
    GOOD = mkGv(),
    pre = [];
  const prevYm = ymAdd(mk.ym, -1),
    prow = mkRows(t.id, prevYm);
  const P = mkPeople().map(p => {
    const o = mkPer(t.id, p.id),
      offR = mkOff(p, t, Y, M, N),
      off = new Set(Object.keys(offR).map(Number)),
      co = new Set();
    prow.forEach(x => {
      if (x.id !== p.id || x.t === '평당') return;
      const w = new Date(Y, M - 2, x.d).getDay();
      if (w === 1) return; // 전월 말 주말 당직 → 이번 달 휴무일
      const r = rf(new Date(Y, M - 2, x.d + ((8 - w) % 7 || 7)));
      if (r.getFullYear() === Y && r.getMonth() === M - 1) co.add(r.getDate());
    });
    return {
      id: p.id,
      name: pl(p),
      fixed: o.c === '' || o.c == null ? null : Math.max(0, +o.c),
      off,
      offR,
      co,
      pin: parseDays((o.fs || {})[mk.ym], N),
      k: o.k === '' || o.k == null ? null : Math.min(100, Math.max(0, +o.k))
    };
  });
  if (!P.length) return { err: '편성 대상 인원이 없습니다. 근무 종류의 편성 대상을 확인하세요.' };
  const pinBy = {};
  P.forEach((p, i) =>
    [...p.pin]
      .sort((a, b) => a - b)
      .forEach(d => {
        if (p.off.has(d)) {
          pre.push(`${p.name}: 고정 날짜 ${M}/${d}은(는) ${p.offR[d]}(이)라 고정을 무시했습니다.`);
          p.pin.delete(d);
        } else (pinBy[d] = pinBy[d] || []).push(i);
      })
  );
  Object.keys(pinBy).forEach(d => {
    if (pinBy[d].length > K) {
      const cut = pinBy[d].splice(K);
      cut.forEach(i => P[i].pin.delete(+d));
      pre.push(
        `${M}/${d}: 고정 인원이 하루 ${K}명을 넘어 ${cut.map(i => P[i].name).join(', ')}의 고정은 무시했습니다.`
      );
    }
  });
  const S = Math.max(0, Math.min(50, +m.str || 0)) / 100,
    useF = !!m.b1,
    useG = !!m.b2;
  const ks = P.filter(p => p.k !== null).map(p => p.k),
    avg = ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : 0;
  P.forEach(p => (p.b = p.k === null || !ks.length ? 0 : Math.max(-1, Math.min(1, (p.k - avg) / 50))));
  const days = [];
  for (let d = 1; d <= N; d++) {
    const w = new Date(Y, M - 1, d).getDay();
    days.push({ d, w, type: dtype(w, hol.has(d)), hol: hol.has(d) });
  }
  const rmon = {},
    trd = new Set();
  db.events
    .filter(e => e.type === '훈련')
    .forEach(e => {
      for (let s = e.start; s <= e.end; s = CC.addDays(s, 1)) if (s.slice(0, 7) === mk.ym) trd.add(+s.slice(8));
    });
  days.forEach(x => {
    if (x.type !== '평당' && x.w !== 1) {
      const rd = rf(new Date(Y, M - 1, x.d + ((8 - x.w) % 7 || 7)));
      if (rd.getFullYear() === Y && rd.getMonth() === M - 1) rmon[x.d] = rd.getDate();
    }
  });
  const typeTot = {};
  MT.forEach(ty => (typeTot[ty] = days.filter(x => x.type === ty).length * K));
  const total = N * K,
    fixedSum = P.reduce((s, p) => s + (p.fixed || 0), 0),
    autos = P.filter(p => p.fixed === null),
    rem = total - fixedSum;
  if (rem < 0) pre.push(`고정 투입일수 합계(${fixedSum})가 이번 달 근무 자리(${total})보다 많습니다.`);
  if (!autos.length && rem > 0) pre.push(`모든 인원이 고정이라 ${rem}자리가 비게 됩니다.`);
  if (P.length < K) pre.push(`하루 ${K}명이 필요한데 대상 인원이 ${P.length}명뿐입니다.`);
  const TRIES = Math.max(60, Math.min(400, Math.round(400 / K))),
    costs = [],
    tops = [];
  for (let tr = 0; tr < TRIES; tr++) {
    const ts = performance.now(),
      quota = P.map(p => (p.fixed === null ? 0 : p.fixed));
    if (autos.length && rem > 0) {
      const idx = P.map((p, i) => i).filter(i => P[i].fixed === null),
        w = idx.map(i => (useF ? Math.max(0.2, 1 - S * P[i].b) : 1)),
        sw = w.reduce((a, b) => a + b, 0),
        raw = w.map(x => (rem * x) / sw);
      idx.forEach((i, j) => (quota[i] = Math.floor(raw[j])));
      let left = rem - idx.reduce((s, i) => s + quota[i], 0);
      const ord = idx
        .map((i, j) => ({ i, f: raw[j] - Math.floor(raw[j]) + Math.random() * 0.4 }))
        .sort((a, b) => b.f - a.f);
      for (let k = 0; left > 0; k = (k + 1) % ord.length, left--) quota[ord[k].i]++;
    }
    const X = P.map((p, i) =>
      MT.map(ty => Math.max(0.001, quota[i] * (useG ? Math.max(0.05, 1 + 3 * S * p.b * GOOD[ty]) : 1)))
    );
    for (let it = 0; it < 10; it++) {
      MT.forEach((ty, c) => {
        const s = X.reduce((a, r) => a + r[c], 0) || 1;
        X.forEach(r => (r[c] *= typeTot[ty] / s));
      });
      X.forEach((r, i) => {
        const s = r.reduce((a, b) => a + b, 0) || 1;
        r.forEach((_, c) => (r[c] *= quota[i] / s));
      });
    }
    const exp = P.map((p, i) => {
      const o = {};
      MT.forEach((ty, c) => (o[ty] = X[i][c]));
      return o;
    });
    const cnt = P.map(zc),
      asg = {},
      lg = [];
    let oi = 0,
      cost = 0,
      fail = 0;
    days.forEach(x =>
      (pinBy[x.d] || []).forEach(i => {
        const k = cnt[i];
        k.tot++;
        k[x.type]++;
        k.days.push(x.d);
      })
    ); // 고정 날짜를 먼저 배정
    const order = days
      .map(x => ({ x, k: P.filter(p => !p.off.has(x.d)).length + Math.random() * 0.9 }))
      .sort((a, b) => a.k - b.k)
      .map(o => o.x);
    for (const day of order) {
      const picked = (pinBy[day.d] || []).slice(),
        np = picked.length;
      let firstCl = null;
      for (let sl = np; sl < K; sl++) {
        let bi = -1,
          bc = 1e9;
        const cl = [];
        P.forEach((p, i) => {
          if (p.off.has(day.d) || picked.includes(i)) return;
          let c = Math.random() * 0.6;
          const k = cnt[i];
          let qp = 0,
            gp = 0,
            rp = 0;
          if (k.tot >= quota[i]) {
            qp = 500 + (k.tot - quota[i]) * 50;
            c += qp;
          }
          if (k.days.some(x => Math.abs(x - day.d) < gap)) {
            gp = 200;
            c += 200;
          }
          if (
            k.days.some(x => rmon[x] === day.d) ||
            p.co.has(day.d) ||
            (rmon[day.d] !== undefined && k.days.includes(rmon[day.d]))
          ) {
            rp = 5000;
            c += rp;
          }
          const e = exp[i][day.type],
            tp = ((k[day.type] + 1 - e) ** 2 - (k[day.type] - e) ** 2) * 3;
          c += tp;
          cl.push({ i, c, qp, gp, tp, rp, e, have: k[day.type] });
          if (c < bc) {
            bc = c;
            bi = i;
          }
        });
        if (sl === np) firstCl = cl;
        if (bi < 0) {
          fail += K - sl;
          break;
        }
        picked.push(bi);
        cost += bc;
        const k = cnt[bi];
        k.tot++;
        k[day.type]++;
        k.days.push(day.d);
      }
      const row = picked.slice();
      while (row.length < K) row.push(-1);
      asg[day.d] = row;
      lg.push({ d: day.d, o: oi++, cl: firstCl || [], pick: picked, np });
    }
    P.forEach((p, i) => {
      MT.forEach(ty => (cost += (cnt[i][ty] - exp[i][ty]) ** 2 * 10));
      cost += (cnt[i].tot - quota[i]) ** 2 * 100;
    });
    cost += fail * 10000;
    costs.push(cost);
    const sig = days.map(x => asg[x.d].join('.')).join('|');
    if (!tops.some(a => a.sig === sig) && (tops.length < 3 || cost < tops[tops.length - 1].cost)) {
      tops.push({ sig, cost, asg, quota, fail, lg, exp, ti: tr + 1, tms: performance.now() - ts });
      tops.sort((a, b) => a.cost - b.cost);
      tops.length = Math.min(3, tops.length);
    }
  }
  tops.forEach(a => {
    a.asg0 = {};
    days.forEach(x => (a.asg0[x.d] = a.asg[x.d].slice()));
  });
  const ai = P.map((p, i) => i).filter(i => P[i].fixed === null),
    wv = ai.map(i => (useF ? Math.max(0.2, 1 - S * P[i].b) : 1)),
    sw0 = wv.reduce((a, b) => a + b, 0) || 1,
    raw = {};
  ai.forEach((i, j) => (raw[i] = rem > 0 ? (rem * wv[j]) / sw0 : 0));
  const cs = costs.slice().sort((a, b) => a - b);
  const info = {
    N,
    K,
    hol: [...hol],
    typeTot,
    rem,
    total,
    avg,
    S,
    useF,
    useG,
    gv: GOOD,
    rmon,
    trd: [...trd],
    gap,
    ks,
    raw,
    other: !!m.other,
    at: CC.stamp(),
    ms: Math.round(performance.now() - t0),
    tries: TRIES,
    cs: { n: cs.length, min: cs[0], med: cs[cs.length >> 1], max: cs[cs.length - 1] }
  };
  const r = {
    Y,
    M,
    ym: mk.ym,
    tid: t.id,
    tname: t.name,
    shifts: t.shifts.slice(),
    per: t.per,
    K,
    days,
    P,
    alts: tops,
    alt: 0,
    best: tops[0],
    pre,
    warns: [],
    edits: [],
    info
  };
  mkEvalR(r);
  return r;
}
/* 지금 배정표(asg)로 집계와 경고를 다시 계산 — 자동 편성 직후와 손으로 고친 뒤 모두 사용 */
function mkEval(r, a) {
  const { P, days, M, K } = r,
    I = r.info,
    cnt = P.map(zc),
    w = [];
  days.forEach(x => {
    const s = a.asg[x.d] || [];
    let emp = 0;
    for (let k = 0; k < K; k++) {
      const i = s[k];
      if (i == null || i < 0) {
        emp++;
        continue;
      }
      const c = cnt[i];
      c.tot++;
      c[x.type]++;
      if (!c.days.includes(x.d)) c.days.push(x.d);
    }
    if (emp) w.push(`${M}/${x.d}(${CC.DOW[x.w]}) ${x.type}: ${emp}자리 미배정`);
  });
  P.forEach((p, i) => {
    const k = cnt[i],
      ds = k.days.slice().sort((x, y) => x - y);
    if (p.fixed !== null && k.tot !== p.fixed) w.push(`${p.name}: 지정 ${p.fixed}일이지만 ${k.tot}일 배정됨`);
    p.pin.forEach(d => {
      if (!ds.includes(d)) w.push(`${p.name}: 고정 날짜 ${M}/${d}에 배정되지 않음`);
    });
    ds.forEach(d => {
      if (p.off.has(d)) w.push(`${p.name}: ${M}/${d} 배정됐지만 ${p.offR[d] || '열외'}`);
      const x = I.rmon[d];
      if (x !== undefined && ds.includes(x))
        w.push(`${p.name}: ${M}/${d} ${days[d - 1].type} 후 휴무일 ${M}/${x}(${CC.DOW[days[x - 1].w]}) 휴무 규칙 위반`);
      if (p.co.has(d)) w.push(`${p.name}: 전월 말 당직 후 휴무일 ${M}/${d} 휴무 규칙 위반`);
    });
    for (let j = 1; j < ds.length; j++)
      if (ds[j] - ds[j - 1] < I.gap)
        w.push(`${p.name}: ${ds[j - 1]}일 · ${ds[j]}일 간격이 ${ds[j] - ds[j - 1]}일로 최소 간격 미달`);
  });
  a.cnt = cnt;
  return w;
}
function mkEvalR(r) {
  r.alts.forEach(a => {
    const w = mkEval(r, a);
    a.wn = w.length;
    if (a === r.best) r.warns = r.pre.concat(w);
  });
  mkSaveLast(r);
}
/* 결과 저장 · 복원 (날짜별 후보 점수 기록은 크기가 커서 저장하지 않는다) */
function mkSer(r) {
  return {
    v: 1,
    savedAt: new Date().toISOString(),
    Y: r.Y,
    M: r.M,
    ym: r.ym,
    tid: r.tid,
    tname: r.tname,
    shifts: r.shifts,
    per: r.per,
    K: r.K,
    days: r.days,
    info: r.info,
    pre: r.pre,
    edits: r.edits,
    alt: r.alt,
    loaded: r.loaded || null,
    P: r.P.map(p => Object.assign({}, p, { off: [...p.off], co: [...p.co], pin: [...p.pin] })),
    alts: r.alts.map(a => ({
      cost: a.cost,
      asg: a.asg,
      asg0: a.asg0,
      quota: a.quota,
      exp: a.exp,
      fail: a.fail,
      ti: a.ti,
      tms: a.tms
    }))
  };
}
function mkDe(o) {
  const r = JSON.parse(JSON.stringify(o));
  r.P.forEach(p => {
    p.off = new Set(p.off);
    p.co = new Set(p.co);
    p.pin = new Set(p.pin);
  });
  r.alt = Math.min(r.alt || 0, r.alts.length - 1);
  r.best = r.alts[r.alt];
  r.warns = [];
  r.restored = o.savedAt;
  mkEvalR(r);
  return r;
}
function mkSaveLast(r) {
  try {
    const o = JSON.parse(localStorage.getItem(MKLAST) || '{}');
    o[r.tid] = mkSer(r);
    localStorage.setItem(MKLAST, JSON.stringify(o));
  } catch (e) {}
}
function mkRestore() {
  try {
    const o = JSON.parse(localStorage.getItem(MKLAST) || '{}')[mkType().id];
    if (o && o.ym === mk.ym && o.P.every(p => db.people.some(q => q.id === p.id))) {
      mk.res = mkDe(o);
      mk.note = `마지막으로 작업한 근무표(${fmtDT(o.savedAt)})를 다시 열었습니다.`;
    }
  } catch (e) {}
}
const fmtDT = s => {
  const d = new Date(s);
  return isNaN(d) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

const mkNm = (r, i) => (i == null || i < 0 ? '' : r.P[i].name);
const mkNames = (r, d) => (r.best.asg[d] || []).filter(i => i >= 0).map(i => r.P[i].name);
const slotName = (r, s) => r.shifts[Math.floor(s / r.per)] + (r.per > 1 ? ' ' + ((s % r.per) + 1) : '');
function mkRest(r) {
  const rs = {},
    I = r.info;
  Object.keys(I.rmon).forEach(d =>
    (r.best.asg[d] || []).forEach(i => {
      if (i < 0) return;
      const x = I.rmon[d];
      (rs[x] = rs[x] || []).push(r.P[i].name);
    })
  );
  return rs;
}
const mkEdited = (r, d, s) => r.best.asg[d][s] !== r.best.asg0[d][s];
function mkListTable(r) {
  return `<table><tr><th>날짜</th><th>요일</th><th>구분</th>${r.shifts.map(s => `<th>${esc(s)}</th>`).join('')}</tr>${r.days
    .map(x => {
      const a = r.best.asg[x.d] || [];
      return `<tr data-act="mk-day" data-d="${x.d}" style="cursor:pointer"><td>${r.M}/${x.d}</td><td>${CC.DOW[x.w]}${x.hol ? ' (공휴)' : ''}</td><td><span class="tt t${x.type}">${x.type}</span></td>${r.shifts
        .map(
          (s, si) =>
            `<td>${
              esc(
                a
                  .slice(si * r.per, si * r.per + r.per)
                  .filter(i => i >= 0)
                  .map(i => r.P[i].name)
                  .join(', ')
              ) || '<span class="badc">미배정</span>'
            }${a.slice(si * r.per, si * r.per + r.per).some((i, j) => mkEdited(r, x.d, si * r.per + j)) ? ' <span class="ed">✎</span>' : ''}</td>`
        )
        .join('')}</tr>`;
    })
    .join('')}</table>`;
}
const editText = e =>
  `${e.at.slice(5)} · ${e.d}일 ${e.sn || ''} ${e.k}: ` +
  (e.k === '맞교환'
    ? `${e.a} ↔ ${e.d2}일 ${e.b}`
    : e.k === '비우기'
      ? `${e.a} → 비움`
      : e.k === '되돌리기'
        ? '자동 편성대로'
        : `${e.a || '미배정'} → ${e.b}`);

/* ----- 달력 수정: 대타 추천 · 맞교환 ----- */
function mkIssues(r, i, d, skip) {
  // i 를 d 일에 세울 때 걸리는 것. skip: i 가 빠지는 날
  const p = r.P[i],
    I = r.info,
    a = r.best,
    ds = a.cnt[i].days.filter(x => x !== d && !(skip && skip.includes(x))),
    out = [];
  if (p.off.has(d)) out.push({ lv: 3, t: p.offR[d] || '열외' });
  const near = ds.filter(x => Math.abs(x - d) < I.gap);
  if (near.length)
    out.push({
      lv: 2,
      t: `${near.map(x => r.M + '/' + x).join(', ')} 근무와 간격 ${Math.min(...near.map(x => Math.abs(x - d)))}일`
    });
  if (ds.some(x => I.rmon[x] === d) || p.co.has(d)) out.push({ lv: 2, t: '주말 당직 후 휴무일' });
  if (I.rmon[d] !== undefined && ds.includes(I.rmon[d]))
    out.push({ lv: 2, t: `휴무일(${r.M}/${I.rmon[d]})에 이미 근무` });
  if (ds.length + 1 > a.quota[i]) out.push({ lv: 1, t: `목표 ${a.quota[i]}일 초과` });
  return out;
}
const lvOf = is => is.reduce((m, x) => Math.max(m, x.lv), 0);
function mkCand(r, d, s) {
  const a = r.best,
    row = a.asg[d],
    ty = r.days[d - 1].type,
    W = [0, 100, 500, 10000];
  return r.P.map((p, i) => {
    if (row.some((x, k) => x === i && k !== s) || row[s] === i) return null;
    const is = mkIssues(r, i, d),
      k = a.cnt[i],
      e = (a.exp[i] || {})[ty] || 0;
    return {
      i,
      is,
      lv: lvOf(is),
      sc: is.reduce((x, y) => x + W[y.lv], 0) + ((k[ty] + 1 - e) ** 2 - (k[ty] - e) ** 2) * 3
    };
  })
    .filter(Boolean)
    .sort((x, y) => x.sc - y.sc);
}
function mkSwaps(r, d, s) {
  const a = r.best,
    me = a.asg[d][s],
    ty = r.days[d - 1].type,
    out = [];
  if (me < 0) return out;
  r.days.forEach(x => {
    if (x.d === d) return;
    a.asg[x.d].forEach((b, s2) => {
      if (b < 0 || b === me || a.asg[d].includes(b) || a.asg[x.d].includes(me)) return;
      const ia = mkIssues(r, me, x.d, [d]).filter(q => q.lv > 1 || q.lv === 3),
        ib = mkIssues(r, b, d, [x.d]).filter(q => q.lv > 1);
      out.push({
        d2: x.d,
        s2,
        b,
        ia,
        ib,
        lv: Math.max(lvOf(ia), lvOf(ib)),
        n: ia.length + ib.length,
        same: x.type === ty
      });
    });
  });
  return out.sort((x, y) => x.lv - y.lv || x.n - y.n || y.same - x.same || x.d2 - y.d2);
}
const mkS = { d: 0, s: 0, mode: 'cand', who: '', m: null };
function mkSheet() {
  const r = mk.res;
  if (!r) return;
  const { M, Y } = r,
    d = mkS.d,
    x = r.days[d - 1],
    a = r.best,
    row = a.asg[d],
    s = Math.min(mkS.s, r.K - 1),
    cur = row[s],
    p = cur >= 0 ? r.P[cur] : null;
  const badge = lv => `<span class="lvb lv${lv}">${LVN[lv]}</span>`,
    isT = is => is.map(q => esc(q.t)).join(' · ') || '<span class="dim">문제 없음</span>';
  let h = `<div class="row"><span class="tt t${x.type}">${x.type}</span><b>${dayFmt(d, Y, M)}${x.hol ? ' 공휴일' : ''}</b>${r.info.trd.includes(d) ? '<span class="tag">훈련</span>' : ''}</div>`;
  h += `<div class="row" style="margin:8px 0">${row.map((i, k) => `<button class="${k === s ? 'pri' : ''}" data-act="mk-slot" data-v="${k}">${esc(slotName(r, k))}: <b>${i >= 0 ? esc(r.P[i].name) : '미배정'}</b>${mkEdited(r, d, k) ? ' ✎' : ''}${i >= 0 && r.P[i].pin.has(d) ? ' 📌' : ''}</button>`).join('')}</div>`;
  if (p) {
    const is = mkIssues(r, cur, d);
    h += `<div class="card" style="margin:0 0 8px"><b>${esc(p.name)}</b> · 이번 달 ${a.cnt[cur].tot}일 / 목표 ${a.quota[cur]}일 ${badge(lvOf(is.filter(q => q.lv > 1)))} <span style="font-size:12px">${isT(is.filter(q => q.lv > 1))}</span></div>`;
  }
  h += `<div class="row" style="margin-bottom:8px"><button class="${mkS.mode === 'cand' ? 'pri' : ''}" data-act="mk-mode" data-v="cand">대타 추천</button>${p ? `<button class="${mkS.mode === 'swap' ? 'pri' : ''}" data-act="mk-mode" data-v="swap">맞교환</button><button data-act="mk-pin">${p.pin.has(d) ? '📌 고정 해제' : '📌 이 날 고정'}</button><button data-act="mk-clear">비우기</button>` : ''}${row.some((i, k) => mkEdited(r, d, k)) ? '<button data-act="mk-revert">자동 편성대로 되돌리기</button>' : ''}</div>`;
  if (mkS.mode === 'swap' && p) {
    const all = mkSwaps(r, d, s),
      who = [...new Set(all.map(q => q.b))],
      l = all.filter(q => !mkS.who || String(q.b) === mkS.who);
    h += `<div class="row" style="margin-bottom:6px"><label>교환 상대 <select id="mkwho"><option value="">전체</option>${who.map(i => `<option value="${i}" ${String(i) === mkS.who ? 'selected' : ''}>${esc(r.P[i].name)}</option>`).join('')}</select></label><span class="dim">${esc(p.name)}의 ${M}/${d} ↔ 상대의 근무일을 서로 바꿉니다. 문제가 적은 순.</span></div>`;
    h += `<div style="max-height:46vh;overflow:auto"><table><tr><th>상대 근무일</th><th>구분</th><th>상대</th><th>판정</th><th class="l">걸리는 것</th><th></th></tr>${
      l
        .slice(0, 60)
        .map(
          q =>
            `<tr><td>${dayFmt(q.d2, Y, M)}</td><td><span class="tt t${r.days[q.d2 - 1].type}">${r.days[q.d2 - 1].type}</span></td><td class="b">${esc(r.P[q.b].name)}</td><td>${badge(q.lv)}</td><td class="l" style="font-size:12px">${q.ia.length ? esc(p.name) + ': ' + isT(q.ia) : ''}${q.ia.length && q.ib.length ? '<br>' : ''}${q.ib.length ? esc(r.P[q.b].name) + ': ' + isT(q.ib) : ''}${q.n ? '' : '<span class="dim">문제 없음</span>'}</td><td><button class="sm pri" data-act="mk-swap" data-d2="${q.d2}" data-s2="${q.s2}">교환</button></td></tr>`
        )
        .join('') || '<tr><td colspan="6" class="dim">교환할 수 있는 근무가 없습니다.</td></tr>'
    }</table></div>`;
  } else {
    const l = mkCand(r, d, s);
    h += `<div style="max-height:46vh;overflow:auto"><table><tr><th>이름</th><th>판정</th><th>이번 달</th><th class="l">걸리는 것</th><th></th></tr>${l.map(q => `<tr><td class="b">${esc(r.P[q.i].name)}</td><td>${badge(q.lv)}</td><td>${a.cnt[q.i].tot} / ${a.quota[q.i]}일</td><td class="l" style="font-size:12px">${isT(q.is)}</td><td><button class="sm ${q.lv < 2 ? 'pri' : ''}" data-act="mk-put" data-i="${q.i}">${p ? '교대' : '배정'}</button></td></tr>`).join('') || '<tr><td colspan="5" class="dim">후보가 없습니다.</td></tr>'}</table></div><p class="hint" style="margin:6px 0 0">가능 → 주의(목표 일수 초과) → 경고(간격 · 휴무 규칙) → 불가(열외 · 출타) 순. 불가도 눌러서 넣을 수는 있지만 경고에 남습니다.</p>`;
  }
  if (mkS.m && document.contains(mkS.m.el)) mkS.m.el.innerHTML = h;
  else {
    mkS.m = CC.modal('근무 수정 — 대타 · 맞교환', h);
    mkS.m.el.closest('.modal').style.maxWidth = '860px';
  }
}
function mkEdit(k, d, s, fn, extra) {
  const r = mk.res,
    a = r.best.asg[d][s];
  fn();
  r.edits.push(Object.assign({ at: CC.stamp(), k, d, sn: r.K > 1 ? slotName(r, s) : '', a: mkNm(r, a) }, extra));
  mkEvalR(r);
  render();
  mkSheet();
}
function mkPinSet(pid, d, on) {
  const r = mk.res,
    tid = r.tid,
    ym = r.ym,
    N = r.days.length;
  CC.update(x => {
    const o = (x.maker.per[tid + '|' + pid] = x.maker.per[tid + '|' + pid] || {}),
      set = parseDays((o.fs || {})[ym], N);
    on ? set.add(d) : set.delete(d);
    (o.fs = o.fs || {})[ym] = daysStr(set);
  });
}

/* ----- 최종본 · 누적 기록 ----- */
function mkHistRows(r) {
  const out = [];
  r.days.forEach(x =>
    r.best.asg[x.d].forEach((i, s) => {
      if (i >= 0) out.push({ p: r.P[i].id, n: r.P[i].name, t: x.type, d: x.d, s });
    })
  );
  return out;
}
const mkDayKey = rows => {
  const m = {};
  rows.forEach(x => ((m[x.d] = m[x.d] || [])[x.s || 0] = x.n));
  return m;
};
function mkRegDiff(r, o) {
  const a = mkDayKey(o.rows || []),
    b = mkDayKey(mkHistRows(r));
  return r.days.filter(x => JSON.stringify(a[x.d] || []) !== JSON.stringify(b[x.d] || [])).length;
}
function mkFinR(tid, ym, o) {
  // 등록본 → 화면 · 이미지용 결과 객체
  const Y = +ym.slice(0, 4),
    M = +ym.slice(5),
    N = new Date(Y, M, 0).getDate(),
    hol = new Set(o.hol || []),
    t = db.dutyTypes.find(x => x.id === tid),
    shifts = o.shifts || (t ? t.shifts : ['근무']),
    per = o.per || 1,
    K = Math.max(shifts.length * per, 1 + Math.max(0, ...(o.rows || []).map(x => x.s || 0)));
  const names = [...new Set((o.rows || []).map(x => x.n))],
    idx = {};
  names.forEach((n, i) => (idx[n] = i));
  const days = [],
    asg = {},
    ty = {};
  (o.rows || []).forEach(x => (ty[x.d] = x.t));
  for (let d = 1; d <= N; d++) {
    const w = new Date(Y, M - 1, d).getDay();
    days.push({ d, w, type: ty[d] || dtype(w, hol.has(d)), hol: hol.has(d) });
    asg[d] = Array(K).fill(-1);
  }
  (o.rows || []).forEach(x => {
    if (asg[x.d]) asg[x.d][x.s || 0] = idx[x.n];
  });
  const P = names.map(n => ({
      name: n,
      id: ((o.rows || []).find(x => x.n === n) || {}).p,
      off: new Set(),
      co: new Set(),
      pin: new Set(),
      offR: {},
      fixed: null
    })),
    r = {
      Y,
      M,
      ym,
      tid,
      tname: t ? t.name : '',
      shifts,
      per,
      K,
      days,
      P,
      restPre: o.rest || {},
      info: { trd: o.trd || [], rmon: {}, gap: 1, K },
      pre: [],
      edits: []
    };
  const a = { asg, asg0: asg, quota: P.map(() => 0), exp: [] };
  r.alts = [a];
  r.best = a;
  r.alt = 0;
  mkEval(r, a);
  return r;
}
const mkF = { ym: '', p: '', m: null };
function mkFin() {
  const tid = mkType().id,
    h = mkHist(tid),
    ks = Object.keys(h).sort().reverse();
  if (!ks.includes(mkF.ym)) {
    mkF.ym = ks[0] || '';
    mkF.p = '';
  }
  let x = '';
  if (!ks.length)
    x = '<p class="dim">등록된 최종본이 없습니다. 근무표를 확정한 뒤 결과 화면의 "최종본 등록"을 누르세요.</p>';
  else {
    x = `<div class="row">${ks.map(k => `<button class="fchip ${k === mkF.ym ? 'pri' : ''}" data-act="mk-fin-sel" data-v="${k}"><b>${+k.slice(0, 4)}.${+k.slice(5)}월</b> <span style="font-weight:400;font-size:12px">${new Set(h[k].rows.map(q => q.n)).size}명 · ${h[k].rows.length}자리</span></button>`).join('')}</div>`;
    const o = h[mkF.ym],
      r = mkFinR(tid, mkF.ym, o),
      { Y, M, days, P, best } = r,
      si = P.findIndex(p => p.name === mkF.p),
      miss = days.reduce((n, d) => n + best.asg[d.d].filter(i => i < 0).length, 0);
    x += `<div class="card"><b style="font-size:16px">${Y}년 ${M}월 ${esc(r.tname)} 최종본</b> <span class="dim">등록 ${fmtDT(o.savedAt)} · ${esc(o.src || '')}${o.alt ? ' · ' + o.alt + '안' : ''}${o.edits != null ? ' · 수동 수정 ' + o.edits + '건' : ''}${o.warns != null ? ' · 등록 당시 경고 ' + o.warns + '건' : ''}</span>${miss ? ` <span class="badc">미배정 ${miss}자리</span>` : ''}<div class="row" style="margin-top:8px"><button class="pri" data-act="mk-fin-load">불러와서 수정</button><button data-act="mk-fin-apply">근무표에 적용</button><button data-act="mk-fin-png">이미지 저장</button><button data-act="mk-fin-copy">텍스트 복사</button><button data-act="mk-fin-del">삭제</button></div></div>`;
    x += `<div class="card"><div class="row"><b>달력</b><label>개인별 보기 <select id="mkfp"><option value="">전체 보기</option>${P.map(p => `<option ${p.name === mkF.p ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div><div class="cg" style="margin-top:6px">${mkCalCells(r, si, false)}</div>${si >= 0 ? `<div class="pvbox"><b>${esc(P[si].name)}</b> · ${best.cnt[si].tot}일 · ${MT.map(t => t + ' ' + best.cnt[si][t]).join(' · ')}</div>` : ''}</div>`;
    x += `<div class="card"><b>인원별 집계</b><table style="margin-top:6px"><tr><th>이름</th><th>합계</th>${MT.map(t => `<th>${t}</th>`).join('')}<th>부담점수</th></tr>${P.map(
      (p, i) => {
        const k = best.cnt[i];
        return `<tr><td class="b">${esc(p.name)}</td><td class="b">${k.tot}</td>${MT.map(t => `<td>${k[t]}</td>`).join('')}<td>${Math.round(MT.reduce((s, t) => s + k[t] * WT[t], 0) * 10) / 10}</td></tr>`;
      }
    ).join('')}</table><p class="hint">부담점수: 평당 · 금당 1점, 토당 · 일당 1.5점 (기여도 계산에 쓰는 값)</p></div>`;
    const acc = {};
    ks.forEach(k => {
      const seen = new Set();
      h[k].rows.forEach(y => {
        const a = (acc[y.n] = acc[y.n] || { m: 0, tot: 0, 평당: 0, 금당: 0, 토당: 0, 일당: 0, sc: 0 });
        if (!seen.has(y.n)) {
          a.m++;
          seen.add(y.n);
        }
        a.tot++;
        a[y.t]++;
        a.sc += WT[y.t] || 1;
      });
    });
    x += `<div class="card"><b>전체 누적 (${ks.length}개월)</b><table style="margin-top:6px"><tr><th>이름</th><th>달 수</th><th>총 당직</th>${MT.map(t => `<th>${t}</th>`).join('')}<th>월평균 부담</th></tr>${Object.keys(
      acc
    )
      .sort((a, b) => acc[b].sc / acc[b].m - acc[a].sc / acc[a].m)
      .map(n => {
        const a = acc[n];
        return `<tr><td class="b">${esc(n)}</td><td>${a.m}</td><td class="b">${a.tot}</td>${MT.map(t => `<td>${a[t]}</td>`).join('')}<td>${Math.round((a.sc / a.m) * 10) / 10}</td></tr>`;
      })
      .join('')}</table><p class="hint">등록된 모든 최종본을 합친 값입니다. 월평균 부담이 높은 순.</p></div>`;
  }
  if (mkF.m && document.contains(mkF.m.el)) mkF.m.el.innerHTML = x;
  else {
    mkF.m = CC.modal(`최종본 관리 — ${mkType().name}`, x);
    mkF.m.el.closest('.modal').style.maxWidth = '980px';
  }
}
function mkLoadFinal(ym) {
  const tid = mkType().id,
    o = mkHist(tid)[ym];
  if (!o) return;
  mk.ym = ym;
  const r = mkBuild();
  if (r.err) return CC.toast(r.err);
  const idx = {},
    nidx = {};
  r.P.forEach((p, i) => {
    idx[p.id] = i;
    nidx[p.name] = i;
  });
  const miss = new Set(),
    asg = {};
  r.days.forEach(x => (asg[x.d] = Array(r.K).fill(-1)));
  o.rows.forEach(x => {
    const i = idx[x.p] !== undefined ? idx[x.p] : nidx[x.n];
    if (i !== undefined && (x.s || 0) < r.K) asg[x.d][x.s || 0] = i;
    else miss.add(x.n);
  });
  const a = Object.assign({}, r.best, { asg, asg0: JSON.parse(JSON.stringify(asg)), lg: null });
  r.alts = [a];
  r.alt = 0;
  r.best = a;
  r.edits = [];
  r.loaded = { ym, at: o.savedAt };
  if (miss.size)
    r.pre.push(`최종본의 ${[...miss].join(', ')}은(는) 지금 편성 대상에 없어 해당 자리를 미배정으로 불러왔습니다.`);
  mkEvalR(r);
  mk.res = r;
  mk.tab = 'res';
  mk.note = `${ymName(ym)} 최종본을 불러왔습니다. 고친 뒤 다시 "최종본 등록"을 누르면 덮어씁니다.`;
  if (mkF.m) mkF.m.close();
  render();
}
function mkApplyRows(tid, ym, rows, shifts, per) {
  CC.update(d => {
    const N = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate();
    for (let x = 1; x <= N; x++) {
      const ds = ym + '-' + p2(x);
      (d.duties[ds] = d.duties[ds] || {})[tid] = shifts.map(() => []);
    }
    rows.forEach(q => {
      if (q.p && d.people.some(p => p.id === q.p)) {
        const a = d.duties[ym + '-' + p2(q.d)][tid],
          si = Math.floor((q.s || 0) / per);
        if (a[si]) a[si].push(q.p);
      }
    });
  });
}
/* 기록(최종본 → 없으면 근무표)에서 기여도 계산 */
function mkContrib(n) {
  const t = mkType(),
    ppl = mkPeople(),
    ids = new Set(ppl.map(p => p.id)),
    acc = {},
    used = [];
  for (let i = 1; i <= n; i++) {
    const ym = ymAdd(mk.ym, -i),
      sc = {};
    mkRows(t.id, ym).forEach(x => {
      if (ids.has(x.id)) sc[x.id] = (sc[x.id] || 0) + (WT[x.t] || 1);
    });
    const ns = Object.keys(sc);
    if (ns.length < 2) continue;
    const avg = ns.reduce((s, k) => s + sc[k], 0) / ns.length;
    ns.forEach(k => (acc[k] = acc[k] || []).push(sc[k] / avg));
    used.push(ym);
  }
  if (!used.length)
    return (CC.toast(`${ymName(mk.ym)} 이전 ${n}개월 안에 ${t.name} 기록(최종본 · 근무표)이 없습니다`), false);
  CC.update(x =>
    ppl.forEach(p => {
      const o = (x.maker.per[t.id + '|' + p.id] = x.maker.per[t.id + '|' + p.id] || {}),
        a = acc[p.id];
      o.k = a
        ? String(Math.round(Math.max(0, Math.min(100, 50 + 100 * (a.reduce((s, v) => s + v, 0) / a.length - 1)))))
        : '';
      if (!x.maker.b1 && !x.maker.b2) x.maker.b1 = x.maker.b2 = true;
    })
  );
  mk.note = `기여도 계산에 사용한 기록: ${used.map(k => +k.slice(5) + '월').join(', ')} (${Object.keys(acc).length}명) — 지난 당직 부담이 컸던 사람일수록 혜택을 받습니다.`;
  return true;
}

/* ----- 프리셋 ----- */
function mkSnap(withRes) {
  const m = db.maker,
    t = mkType(),
    per = {};
  mkPeople().forEach(p => {
    const o = mkPer(t.id, p.id);
    per[p.id] = {
      c: o.c == null ? '' : o.c,
      k: o.k == null ? '' : o.k,
      os: (o.os || {})[mk.ym] || '',
      fs: (o.fs || {})[mk.ym] || '',
      wd: (o.wd || []).slice(),
      from: o.from || '',
      to: o.to || ''
    };
  });
  return {
    ym: mk.ym,
    type: t.id,
    set: { gap: m.gap, str: m.str, b1: !!m.b1, b2: !!m.b2, other: !!m.other, gv: mkGv() },
    hol: m.hol[mk.ym] || '',
    rest: Object.assign({}, m.rest),
    per,
    res: withRes && mk.res ? mkSer(mk.res) : null
  };
}
function mkSnapLoad(s, opt) {
  if (opt.ym) {
    mk.ym = s.ym;
    if (db.dutyTypes.some(x => x.id === s.type)) mk.type = s.type;
  }
  const tid = mkType().id,
    ym = mk.ym;
  mk.res =
    opt.res && s.res && s.res.ym === ym && s.res.tid === tid && s.res.P.every(p => db.people.some(q => q.id === p.id))
      ? mkDe(s.res)
      : null;
  mk.note = '';
  CC.update(x => {
    const m = x.maker;
    if (opt.set) {
      const { gv, ...rest } = s.set;
      Object.assign(m, rest);
      m.gv = Object.assign({}, gv);
    }
    if (opt.cal) {
      m.hol[ym] = s.hol;
      Object.assign(m.rest, s.rest);
    }
    Object.keys(s.per).forEach(pid => {
      if (!x.people.some(p => p.id === pid)) return;
      const o = (m.per[tid + '|' + pid] = m.per[tid + '|' + pid] || {}),
        v = s.per[pid];
      if (opt.ppl) {
        o.c = v.c;
        o.k = v.k;
      }
      if (opt.off) {
        (o.os = o.os || {})[ym] = v.os;
        (o.fs = o.fs || {})[ym] = v.fs;
      }
      if (opt.extra) {
        o.wd = v.wd.slice();
        o.from = v.from;
        o.to = v.to;
      }
    });
  });
}
function mkSnapDiff(s) {
  const c = mkSnap(false),
    out = [],
    n1 = Object.keys(s.set).filter(k => JSON.stringify(s.set[k]) !== JSON.stringify(c.set[k])).length;
  if (s.ym !== c.ym) out.push('편성 월 ' + s.ym);
  if (n1) out.push(`설정 ${n1}곳`);
  if (s.hol !== c.hol) out.push('공휴일');
  const n2 = Object.keys(s.per).filter(k => JSON.stringify(s.per[k]) !== JSON.stringify(c.per[k] || null)).length;
  if (n2) out.push(`인원 조건 ${n2}명`);
  return out.length ? out.join(', ') + ' 다름' : '지금과 같음';
}
const ALLOPT = { set: 1, ppl: 1, off: 1, extra: 1, cal: 1, ym: 1, res: 1 },
  OPTN = [
    ['set', '설정'],
    ['ppl', '투입일수 · 기여도'],
    ['off', '열외일 · 고정 날짜'],
    ['extra', '불가 요일 · 전입/전출'],
    ['cal', '공휴일 · 훈련 휴무'],
    ['ym', '편성 월 · 근무 종류'],
    ['res', '편성 결과']
  ];
function mkPreLoad(p, opt, noBk) {
  if (!noBk) {
    const bk = { id: CC.uid(), name: '불러오기 전 자동 백업', savedAt: new Date().toISOString(), snap: mkSnap(true) };
    CC.update(x => {
      (x.maker.autoBk = x.maker.autoBk || []).unshift(bk);
      x.maker.autoBk.length = Math.min(5, x.maker.autoBk.length);
    });
  }
  mkSnapLoad(p.snap, opt);
  if (mk.res) mk.tab = 'res';
  render();
  CC.toast(`"${p.name}" 불러왔습니다`);
}
const mkP = { q: '', m: null, opt: Object.assign({}, ALLOPT) };
function mkPreMan() {
  const m = db.maker,
    l = (m.presets || [])
      .filter(p => !mkP.q || (p.name + ' ' + (p.memo || '')).toLowerCase().includes(mkP.q.toLowerCase()))
      .sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || (a.savedAt < b.savedAt ? 1 : -1));
  let h = `<div class="row"><input id="mkq" placeholder="이름 · 메모 검색" value="${esc(mkP.q)}" style="flex:1"><button data-act="mk-pre-expnow">지금 상태 파일로 내보내기</button><button data-act="mk-pre-impb">프리셋 파일 열기</button><input type="file" id="mkpimp" accept=".json" style="display:none"></div>`;
  h += `<div class="row" style="margin:8px 0"><b>선택 불러오기</b>${OPTN.map(o => `<label><input type="checkbox" data-mkopt="${o[0]}" ${mkP.opt[o[0]] ? 'checked' : ''}> ${o[1]}</label>`).join('')}</div>`;
  h += `<div style="max-height:44vh;overflow:auto"><table><tr><th></th><th class="l">이름 · 메모</th><th>편성 월</th><th>저장</th><th class="l">지금과 비교</th><th></th></tr>${
    l
      .map(
        p =>
          `<tr><td><button class="sm" data-act="mk-pre-star" data-id="${p.id}">${p.star ? '★' : '☆'}</button></td><td class="l"><b>${esc(p.name)}</b>${p.snap.res ? ' <span class="tag">결과 포함</span>' : ''}<div class="dim" style="font-size:12px">${esc(p.memo || '')}</div></td><td>${esc(p.snap.ym)}</td><td>${fmtDT(p.savedAt)}</td><td class="l dim" style="font-size:12px">${esc(mkSnapDiff(p.snap))}</td><td style="white-space:nowrap">${[
            ['ld', '불러오기', 'pri'],
            ['ren', '이름'],
            ['memo', '메모'],
            ['over', '덮어쓰기'],
            ['dup', '복제'],
            ['exp', '내보내기'],
            ['del', '삭제']
          ]
            .map(b => `<button class="sm ${b[2] || ''}" data-act="mk-pre-${b[0]}" data-id="${p.id}">${b[1]}</button>`)
            .join(' ')}</td></tr>`
      )
      .join('') || '<tr><td colspan="6" class="dim">저장된 프리셋이 없습니다.</td></tr>'
  }</table></div>`;
  const bk = m.autoBk || [];
  if (bk.length)
    h += `<div class="card" style="margin:10px 0 0"><b>자동 백업</b> <span class="dim">프리셋을 불러오기 직전 상태 (최근 5개)</span>${bk.map((b, i) => `<div class="row" style="margin-top:4px"><span>${fmtDT(b.savedAt)} · ${esc(b.snap.ym)}</span><button class="sm" data-act="mk-pre-undo" data-i="${i}">이 상태로 되돌리기</button></div>`).join('')}</div>`;
  if (mkP.m && document.contains(mkP.m.el)) {
    mkP.m.el.innerHTML = h;
  } else {
    mkP.m = CC.modal('프리셋 관리', h);
    mkP.m.el.closest('.modal').style.maxWidth = '1040px';
  }
}
const mkPreGet = id => (db.maker.presets || []).find(p => p.id === id);
const mkPreUpd = (id, fn) => {
  CC.update(x => {
    const p = (x.maker.presets || []).find(q => q.id === id);
    if (p) fn(p, x.maker);
  });
  mkPreMan();
};

/* ----- 파일 만들기: ZIP(무압축) · 엑셀(.xlsx) · 워드(.docx) · PNG — 전부 이 파일 안에서 처리 (외부 라이브러리 · 통신 없음) ----- */
const CRCT = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRCT[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipBlob(files, mime) {
  const enc = new TextEncoder(),
    parts = [],
    cen = [];
  let off = 0;
  files.forEach(([name, data]) => {
    const nb = enc.encode(name),
      by = typeof data === 'string' ? enc.encode(data) : data,
      crc = crc32(by);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, by.length, true);
    lh.setUint32(22, by.length, true);
    lh.setUint16(26, nb.length, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, by.length, true);
    ch.setUint32(24, by.length, true);
    ch.setUint16(28, nb.length, true);
    ch.setUint32(42, off, true);
    parts.push(lh.buffer, nb, by);
    cen.push(ch.buffer, nb);
    off += 30 + nb.length + by.length;
  });
  const cs = cen.reduce((s, b) => s + b.byteLength, 0),
    e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true);
  e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: mime });
}
async function unzip(buf) {
  const dv = new DataView(buf),
    u8 = new Uint8Array(buf),
    dec = new TextDecoder(),
    out = {};
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true),
      cs = dv.getUint32(p + 20, true),
      nl = dv.getUint16(p + 28, true),
      el = dv.getUint16(p + 30, true),
      cl = dv.getUint16(p + 32, true),
      lo = dv.getUint32(p + 42, true),
      name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    const st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true),
      raw = u8.slice(st, st + cs);
    out[name] =
      method === 0
        ? raw
        : method === 8
          ? new Uint8Array(
              await new Response(
                new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
              ).arrayBuffer()
            )
          : null;
    p += 46 + nl + el + cl;
  }
  return out;
}
const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = n => {
  let s = '';
  for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  NS_S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  NS_P = 'http://schemas.openxmlformats.org/package/2006';
function mkXlsx(r) {
  const { Y, M, days, P, K } = r,
    a = r.best,
    N = days.length,
    cS = (c, ro, v, s) =>
      `<c r="${colL(c)}${ro}" s="${s || 0}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`,
    cN = (c, ro, v, s) => `<c r="${colL(c)}${ro}" s="${s || 0}"><v>${v}</v></c>`,
    cF = (c, ro, f, v, s) =>
      typeof v === 'number'
        ? `<c r="${colL(c)}${ro}" s="${s || 0}"><f>${xe(f)}</f><v>${v}</v></c>`
        : `<c r="${colL(c)}${ro}" s="${s || 0}" t="str"><f>${xe(f)}</f><v>${xe(v)}</v></c>`;
  const st = (ty, b) => 3 + MT.indexOf(ty) + (b ? 4 : 0),
    row = (n, cells, ht) => `<row r="${n}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cells}</row>`,
    ws = (cols, rows, tail) =>
      `${XH}<worksheet xmlns="${NS_S}"><cols>${cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>${tail || ''}</worksheet>`;
  const lastC = colL(2 + K),
    nameRng = `'목록'!$D$2:$${lastC}$${N + 1}`,
    typeRng = `'목록'!$C$2:$C$${N + 1}`;
  // 목록: 날짜 · 요일 · 구분 · 자리별 이름 (이름 칸은 드롭다운)
  const L = [
    row(
      1,
      cS(0, 1, '날짜', 2) +
        cS(1, 1, '요일', 2) +
        cS(2, 1, '구분', 2) +
        Array.from({ length: K }, (_, k) => cS(3 + k, 1, slotName(r, k), 2)).join('')
    )
  ];
  days.forEach(x =>
    L.push(
      row(
        x.d + 1,
        cS(0, x.d + 1, M + '/' + x.d, 1) +
          cS(1, x.d + 1, CC.DOW[x.w] + (x.hol ? ' (공휴)' : ''), 1) +
          cS(2, x.d + 1, x.type, st(x.type)) +
          a.asg[x.d].map((i, k) => cS(3 + k, x.d + 1, mkNm(r, i), 1)).join('')
      )
    )
  );
  const s2 = ws(
    [9, 9, 9, ...Array(K).fill(16)],
    L,
    `<dataValidations count="1"><dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="D2:${lastC}${N + 1}"><formula1>'집계'!$A$2:$A$${P.length + 1}</formula1></dataValidation></dataValidations>`
  );
  // 집계: 목록을 세는 수식
  const G = [row(1, ['이름', '합계', ...MT, '목표'].map((t, i) => cS(i, 1, t, 2)).join(''))];
  P.forEach((p, i) => {
    const n = i + 2,
      k = a.cnt[i];
    G.push(
      row(
        n,
        cS(0, n, p.name, 1) +
          cF(1, n, `COUNTIF(${nameRng},A${n})`, k.tot, 1) +
          MT.map((t, j) => cF(2 + j, n, `SUMPRODUCT((${typeRng}="${t}")*(${nameRng}=A${n}))`, k[t], st(t))).join('') +
          cN(6, n, a.quota[i] || 0, 1)
      )
    );
  });
  const s3 = ws([16, 8, 8, 8, 8, 8, 8], G);
  // 달력: 목록을 참조하는 수식 → 목록만 고치면 달력 · 집계가 함께 바뀐다
  const f0 = new Date(Y, M - 1, 1).getDay(),
    wk = Math.ceil((f0 + N) / 7),
    C = [
      row(1, cS(0, 1, `${Y}년 ${M}월 ${r.tname} 근무표`, 11), 24),
      row(2, CC.DOW.map((w, i) => cS(i, 2, w, 2)).join(''))
    ];
  for (let w = 0; w < wk; w++)
    for (let k = 0; k <= K; k++) {
      const rn = 3 + w * (K + 1) + k;
      let cells = '';
      for (let c = 0; c < 7; c++) {
        const d = w * 7 + c - f0 + 1,
          x = days[d - 1];
        if (!x) {
          cells += cS(c, rn, '', 1);
          continue;
        }
        cells +=
          k === 0
            ? cS(c, rn, `${d}  ${x.type}${x.hol ? ' (공휴)' : ''}`, st(x.type))
            : cF(c, rn, `'목록'!${colL(2 + k)}${d + 1}&""`, mkNm(r, a.asg[d][k - 1]), st(x.type, 1));
      }
      C.push(row(rn, cells, k ? 22 : 16));
    }
  const s1 = ws(Array(7).fill(17), C, '<mergeCells count="1"><mergeCell ref="A1:G1"/></mergeCells>');
  const fill = c =>
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`,
    font = (b, sz) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><name val="맑은 고딕"/></font>`,
    xf = (f, fi, bo, al) =>
      `<xf numFmtId="0" fontId="${f}" fillId="${fi}" borderId="${bo}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${al ? ' applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' : '/>'}`,
    side = n => `<${n} style="thin"><color rgb="FF9AA3B2"/></${n}>`;
  const styles = `${XH}<styleSheet xmlns="${NS_S}"><fonts count="3">${font(0, 11)}${font(1, 11)}${font(1, 14)}</fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['EEF0F4', 'E8F0FF', 'FFF4D6', 'E3F7EA', 'FDE8E8'].map(fill).join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">${xf(0, 0, 0)}${xf(0, 0, 1, 1)}${xf(1, 2, 1, 1)}${[3, 4, 5, 6].map(f => xf(0, f, 1, 1)).join('')}${[3, 4, 5, 6].map(f => xf(1, f, 1, 1)).join('')}${xf(2, 0, 0)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const O = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zipBlob(
    [
      [
        '[Content_Types].xml',
        `${XH}<Types xmlns="${NS_P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${O}.sheet.main+xml"/>${[1, 2, 3].map(i => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${O}.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${O}.styles+xml"/></Types>`
      ],
      [
        '_rels/.rels',
        `${XH}<Relationships xmlns="${NS_P}/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
      ],
      [
        'xl/workbook.xml',
        `${XH}<workbook xmlns="${NS_S}" xmlns:r="${NS_R}"><sheets><sheet name="달력" sheetId="1" r:id="rId1"/><sheet name="목록" sheetId="2" r:id="rId2"/><sheet name="집계" sheetId="3" r:id="rId3"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`
      ],
      [
        'xl/_rels/workbook.xml.rels',
        `${XH}<Relationships xmlns="${NS_P}/relationships">${[1, 2, 3].map(i => `<Relationship Id="rId${i}" Type="${NS_R}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId4" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`
      ],
      ['xl/styles.xml', styles],
      ['xl/worksheets/sheet1.xml', s1],
      ['xl/worksheets/sheet2.xml', s2],
      ['xl/worksheets/sheet3.xml', s3]
    ],
    O + '.sheet'
  );
}
/* 한셀 · 엑셀이 저장한 CSV 읽기 (한셀은 CSV 를 EUC-KR 로 저장하기도 한다) → 시트 한 장과 같은 모양의 행 */
function csvSheet(buf) {
  let txt;
  try {
    txt = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch (e) {
    txt = new TextDecoder('euc-kr').decode(buf);
  }
  txt = txt.replace(/^\ufeff/, '');
  const sep = (txt.split('\n')[0].match(/\t/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? '\t' : ',',
    rows = [];
  let row = [],
    cell = '',
    q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) {
      if (c === '"' && txt[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) row.push(cell), (cell = '');
    else if (c === '\n') row.push(cell.replace(/\r$/, '')), rows.push(row), (row = []), (cell = '');
    else cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  const col = i => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
  return rows.map(r => {
    const o = {};
    r.forEach((v, i) => (o[col(i)] = v.trim()));
    return o;
  });
}
/* 엑셀 읽기: "목록" 시트(날짜 · 요일 · 구분 · 이름…)를 찾아 행으로 돌려준다 */
async function xlsxRows(buf) {
  const z = await unzip(buf),
    dec = new TextDecoder(),
    X = n => (z[n] ? new DOMParser().parseFromString(dec.decode(z[n]), 'application/xml') : null),
    tags = (el, n) => [...el.getElementsByTagNameNS('*', n)]; // 한셀이 저장한 파일은 태그에 접두어(x:row)가 붙기도 한다
  if (!z['xl/workbook.xml']) return sheetRows([csvSheet(buf)]);
  const wb = X('xl/workbook.xml'),
    rels = X('xl/_rels/workbook.xml.rels'),
    ss = X('xl/sharedStrings.xml');
  if (!wb || !rels) throw new Error('xlsx');
  const S = ss
      ? tags(ss, 'si').map(si =>
          tags(si, 't')
            .filter(t => t.parentNode.nodeName !== 'rPh')
            .map(t => t.textContent)
            .join('')
        )
      : [],
    tg = {};
  tags(rels, 'Relationship').forEach(e => (tg[e.getAttribute('Id')] = e.getAttribute('Target')));
  const sheets = tags(wb, 'sheet')
    .map(s => ({
      name: s.getAttribute('name'),
      path: (t => (t.startsWith('/') ? t.slice(1) : 'xl/' + t))(
        tg[s.getAttribute('r:id') || ([...s.attributes].find(a => /(^|:)id$/.test(a.name)) || {}).value] || ''
      )
    }))
    .sort((a, b) => (b.name === '목록') - (a.name === '목록'));
  const colName = i => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
  const all = [];
  for (const sh of sheets) {
    const doc = X(sh.path);
    if (!doc) continue;
    all.push(tags(doc, 'row').map(ro => {
      const o = {};
      tags(ro, 'c').forEach((c, ci) => {
        const col = (c.getAttribute('r') || colName(ci)).replace(/\d+/g, ''),
          t = c.getAttribute('t'),
          v = tags(c, 'v')[0];
        o[col] =
          t === 's'
            ? S[+v.textContent] || ''
            : t === 'inlineStr'
              ? tags(c, 't')
                  .map(x => x.textContent)
                  .join('')
              : v
                ? v.textContent
                : '';
      });
      return o;
    }));
  }
  return sheetRows(all);
}
/* 시트(행 목록)들 가운데 "날짜 · 구분 · 이름…" 표가 있는 것을 찾아 근무 행으로 바꾼다 */
function sheetRows(all) {
  for (const rows of all) {
    rows.forEach(o => Object.keys(o).forEach(k => (o[k] = String(o[k] == null ? '' : o[k]).trim())));
    const hi = rows.findIndex(o => Object.values(o).includes('날짜') && Object.values(o).includes('구분'));
    if (hi < 0) continue;
    const H = rows[hi],
      kd = Object.keys(H).find(k => H[k] === '날짜'),
      kt = Object.keys(H).find(k => H[k] === '구분'),
      skip = new Set([kd, kt, Object.keys(H).find(k => H[k] === '요일')]),
      kn = Object.keys(H)
        .filter(k => !skip.has(k) && H[k])
        .sort((a, b) => a.length - b.length || (a < b ? -1 : 1)),
      out = [];
    rows.slice(hi + 1).forEach(o => {
      let m = String(o[kd] || '').match(/(\d+)\s*[\/.월]\s*(\d+)/),
        mm,
        dd;
      if (m) {
        mm = +m[1];
        dd = +m[2];
      } else if (+o[kd] > 20000) {
        const dt = new Date(Date.UTC(1899, 11, 30) + +o[kd] * 864e5);
        mm = dt.getUTCMonth() + 1;
        dd = dt.getUTCDate();
      } else return;
      kn.forEach((k, s) =>
        String(o[k] || '')
          .split(/[,\n]/)
          .map(x => x.trim())
          .filter(Boolean)
          .forEach((n, j) => out.push({ mm, d: dd, t: MT.includes(o[kt]) ? o[kt] : null, n, s: s + j }))
      );
    });
    if (out.length) return out;
  }
  throw new Error('목록');
}
async function mkImport(file) {
  let rows;
  try {
    const buf = await file.arrayBuffer();
    if (/\.cell$/i.test(file.name))
      return CC.alert('한셀 전용 형식(.cell)은 바로 읽을 수 없습니다.\n한셀에서 "다른 이름으로 저장" → 파일 형식을 "Excel 통합 문서(.xlsx)" 또는 "CSV"로 저장한 뒤 그 파일을 골라 주세요.');
    rows = /^PK/.test(String.fromCharCode(...new Uint8Array(buf.slice(0, 2)))) ? await xlsxRows(buf) : sheetRows([csvSheet(buf)]);
  } catch (e) {
    return CC.alert(
      '파일에서 근무표("날짜 · 구분 · 이름" 표)를 찾지 못했습니다.\n이 메이커에서 내보낸 파일을 한셀에서 고친 뒤 .xlsx 또는 CSV 로 저장한 것을 골라 주세요.'
    );
  }
  const t = mkType(),
    cnt = {};
  rows.forEach(x => (cnt[x.mm] = (cnt[x.mm] || 0) + 1));
  const mm = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0],
    [Y, M] = mk.ym.split('-').map(Number),
    ym = (mm < M ? Y : mm === M ? Y : Y - 1) + '-' + p2(mm);
  const N = new Date(+ym.slice(0, 4), mm, 0).getDate(),
    hol = parseDays(db.maker.hol[ym], N),
    byName = {};
  db.people.forEach(p => {
    byName[pl(p)] = p.id;
    if (!(p.name in byName)) byName[p.name] = p.id;
  });
  const hr = rows
    .filter(x => x.mm === mm && x.d <= N)
    .map(x => {
      const id = byName[x.n] || byName[x.n.split(/\s+/).pop()] || null;
      return {
        p: id,
        n: id ? pl(CC.byId(db, id)) : x.n,
        t: x.t || dtype(new Date(+ym.slice(0, 4), mm - 1, x.d).getDay(), hol.has(x.d)),
        d: x.d,
        s: x.s
      };
    });
  const un = [...new Set(hr.filter(x => !x.p).map(x => x.n))];
  if (
    mkHist(t.id)[ym] &&
    !(await CC.confirm(`${ymName(ym)} ${t.name} 최종본이 이미 있습니다. 파일 내용으로 덮어쓸까요?`))
  )
    return;
  CC.update(x => {
    const h = (x.maker.hist = x.maker.hist || {});
    (h[t.id] = h[t.id] || {})[ym] = {
      savedAt: new Date().toISOString(),
      src: '한셀 파일 가져오기',
      hol: [...hol],
      trd: [],
      rest: {},
      shifts: t.shifts.slice(),
      per: t.per,
      rows: hr
    };
  });
  let msg =
    `${ymName(ym)} 근무표 ${hr.length}자리를 최종본으로 등록했습니다.` +
    (un.length ? ` 인원 자료에 없는 이름: ${un.join(', ')}.` : '');
  if (ym < mk.ym && mkContrib(Math.max(1, (Y - +ym.slice(0, 4)) * 12 + M - mm))) {
    const r = mkBuild();
    if (!r.err) {
      mk.res = r;
      mk.tab = 'res';
      msg += ' 기여도와 전월 말 휴무를 반영해 근무표를 짰습니다.';
    }
  }
  mk.note = msg;
  render();
  CC.toast('한셀 파일을 가져왔습니다');
}
function mkDocx(r) {
  const { Y, M, days, P } = r,
    a = r.best,
    I = r.info,
    f1 = x => Math.round(x * 10) / 10,
    NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const wR = (t, b, sz) =>
      `<w:r><w:rPr><w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/>${b ? '<w:b/>' : ''}<w:sz w:val="${sz || 20}"/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r>`,
    wP = (t, b, sz) => `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${wR(t, b, sz)}</w:p>`,
    H = t => wP(t, 1, 28),
    li = t => wP('· ' + t);
  const wT = (rows, fills) =>
    `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(n => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="9AA3B2"/>`).join('')}</w:tblBorders></w:tblPr>${rows
      .map(
        (ro, ri) =>
          `<w:tr>${ro
            .map(
              (c, ci) =>
                `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF0F4"/>' : fills && fills[ri] && fills[ri][ci] ? `<w:shd w:val="clear" w:color="auto" w:fill="${fills[ri][ci]}"/>` : ''}</w:tcPr>${String(
                  c
                )
                  .split('\n')
                  .map(l => `<w:p><w:pPr><w:spacing w:after="0"/></w:pPr>${wR(l, ri === 0, 18)}</w:p>`)
                  .join('')}</w:tc>`
            )
            .join('')}</w:tr>`
      )
      .join('')}</w:tbl><w:p/>`;
  const FC = { 평당: 'E8F0FF', 금당: 'FFF4D6', 토당: 'E3F7EA', 일당: 'FDE8E8' },
    gv = I.gv || GV0;
  let b =
    wP(`${db.unitName} ${Y}년 ${M}월 ${r.tname} 근무표 — 전체 기록`, 1, 36) +
    wP(`작성 ${CC.stamp()} · 편성 ${I.at || ''} · ${r.alt + 1}안 · 수동 수정 ${r.edits.length}건`);
  b +=
    H('1. 입력 조건') +
    li(`총 ${I.N}일 × 하루 ${I.K}명 = ${I.total}자리 (${MT.map(t => t + ' ' + I.typeTot[t]).join(', ')})`) +
    li(`공휴일: ${I.hol.join(', ') || '없음'} · 훈련일: ${I.trd.join(', ') || '없음'}`) +
    li(
      `최소 간격 ${I.gap}일 · 혜택 강도 ${Math.round(I.S * 100)}% · 빈도 감소 ${I.useF ? '켬' : '끔'} · 좋은 당직 우선 ${I.useG ? '켬' : '끔'}`
    ) +
    li(`유형별 좋음 수치: ${MT.map(t => t + ' ' + gv[t]).join(', ')}`);
  b +=
    H('2. 인원 · 제약') +
    wT(
      [['이름', '투입일수', '기여도', '열외', '고정 날짜', '전월 말 휴무']].concat(
        P.map(p => {
          const g = {};
          Object.keys(p.offR).forEach(d => (g[p.offR[d]] = g[p.offR[d]] || []).push(+d));
          return [
            p.name,
            p.fixed === null ? '자동' : p.fixed + '일',
            p.k === null ? '-' : p.k + '%',
            Object.keys(g)
              .map(k => k + ' ' + mkRanges(g[k], Y, M))
              .join('\n') || '-',
            daysStr(p.pin) || '-',
            daysStr(p.co) || '-'
          ];
        })
      )
    );
  b += H('3. 경고') + (r.warns.length ? r.warns.map(li).join('') : wP('없음'));
  b +=
    H('4. 인원별 집계') +
    wT(
      [['이름', '합계', ...MT, '목표']].concat(
        P.map((p, i) => [p.name, a.cnt[i].tot, ...MT.map(t => a.cnt[i][t]), a.quota[i]])
      )
    );
  const f0 = new Date(Y, M - 1, 1).getDay(),
    cal = [CC.DOW.slice()],
    cf = [[]];
  for (let w = 0; w * 7 - f0 < days.length; w++) {
    const ro = [],
      fl = [];
    for (let c = 0; c < 7; c++) {
      const x = days[w * 7 + c - f0];
      ro.push(x ? `${x.d} ${x.type}\n${mkNames(r, x.d).join('\n') || '미배정'}` : '');
      fl.push(x ? FC[x.type] : '');
    }
    cal.push(ro);
    cf.push(fl);
  }
  b += H('5. 달력') + wT(cal, cf);
  b +=
    H('6. 근무표') +
    wT(
      [['날짜', '요일', '구분', ...r.shifts]].concat(
        days.map(x => [
          M + '/' + x.d,
          CC.DOW[x.w] + (x.hol ? ' (공휴)' : ''),
          x.type,
          ...r.shifts.map(
            (s, si) =>
              a.asg[x.d]
                .slice(si * r.per, si * r.per + r.per)
                .filter(i => i >= 0)
                .map(i => P[i].name)
                .join(', ') || '미배정'
          )
        ])
      ),
      days
        .map(() => [])
        .concat([[]])
        .map((_, i) => (i ? ['', '', FC[days[i - 1].type]] : []))
    );
  b +=
    H('7. 판단 기록') +
    li(
      `무작위 순서로 ${I.cs.n}번 시도 (${I.ms}ms). 총점 최소 ${f1(I.cs.min)} · 중앙 ${f1(I.cs.med)} · 최대 ${f1(I.cs.max)}`
    ) +
    li(`선택된 안: ${r.alt + 1}안 (총점 ${f1(a.cost)}, ${a.ti || '-'}번째 시도)`) +
    li('총점 = 날짜별 감점 + 유형 균형 편차²×10 + 목표일수 편차²×100 + 미배정×10000') +
    wT(
      [['이름', ...MT.map(t => t + ' 실제/기대')]].concat(
        P.map((p, i) => [p.name, ...MT.map(t => `${a.cnt[i][t]} / ${f1((a.exp[i] || {})[t] || 0)}`)])
      )
    );
  b += H('8. 수동 수정 기록') + (r.edits.length ? r.edits.map(e => li(editText(e))).join('') : wP('없음'));
  const doc = `${XH}<w:document xmlns:w="${NS_W}"><w:body>${b}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipBlob(
    [
      [
        '[Content_Types].xml',
        `${XH}<Types xmlns="${NS_P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
      ],
      [
        '_rels/.rels',
        `${XH}<Relationships xmlns="${NS_P}/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="word/document.xml"/></Relationships>`
      ],
      ['word/document.xml', doc]
    ],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
}
function mkPng(r, si) {
  const { Y, M, days, P } = r,
    a = r.best,
    rs = r.restPre || mkRest(r),
    trd = new Set(r.info.trd),
    f0 = new Date(Y, M - 1, 1).getDay(),
    rows = Math.ceil((f0 + days.length) / 7),
    K = r.K;
  const SC = 2,
    W = 1120,
    pad = 24,
    cw = (W - pad * 2) / 7,
    ch = 74 + Math.max(1, K) * 22,
    top = pad + 50,
    hh = 34,
    H = top + hh + rows * ch + 56,
    cv = document.createElement('canvas');
  cv.width = W * SC;
  cv.height = H * SC;
  const c = cv.getContext('2d');
  c.scale(SC, SC);
  const FF = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif',
    F = { 평당: '#E8F0FF', 금당: '#FFF4D6', 토당: '#E3F7EA', 일당: '#FDE8E8' },
    sel = si >= 0 ? P[si] : null;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.textBaseline = 'middle';
  c.fillStyle = '#1B1F27';
  c.font = 'bold 26px ' + FF;
  c.textAlign = 'left';
  c.fillText(`${Y}년 ${M}월 ${r.tname} 근무표` + (sel ? ` · ${sel.name} ${a.cnt[si].tot}일` : ''), pad, pad + 18);
  const fit = (t, mw) => {
    t = String(t);
    if (c.measureText(t).width <= mw) return t;
    while (t.length > 1 && c.measureText(t + '…').width > mw) t = t.slice(0, -1);
    return t + '…';
  };
  CC.DOW.forEach((w, i) => {
    c.fillStyle = '#EEF0F4';
    c.fillRect(pad + i * cw, top, cw, hh);
    c.fillStyle = i === 0 ? '#D92D20' : i === 6 ? '#2F5BEA' : '#1B1F27';
    c.font = 'bold 15px ' + FF;
    c.textAlign = 'center';
    c.fillText(w, pad + i * cw + cw / 2, top + hh / 2);
  });
  days.forEach(x => {
    const k = f0 + x.d - 1,
      cx = pad + (k % 7) * cw,
      cy = top + hh + Math.floor(k / 7) * ch,
      row = a.asg[x.d];
    c.globalAlpha = sel && !row.includes(si) ? 0.28 : 1;
    c.fillStyle = F[x.type];
    c.fillRect(cx, cy, cw, ch);
    c.textAlign = 'left';
    c.font = 'bold 14px ' + FF;
    c.fillStyle = x.w === 0 || x.hol ? '#D92D20' : x.w === 6 ? '#2F5BEA' : '#667085';
    c.fillText(x.d + (x.hol ? ' 공휴' : ''), cx + 8, cy + 14);
    c.textAlign = 'right';
    c.font = '12px ' + FF;
    c.fillStyle = '#667085';
    c.fillText(x.type, cx + cw - 8, cy + 14);
    c.textAlign = 'center';
    c.font = `bold ${K > 2 ? 15 : 18}px ` + FF;
    row.forEach((i, q) => {
      c.fillStyle = i < 0 ? '#B42318' : '#1B1F27';
      c.fillText(fit(i < 0 ? '미배정' : P[i].name, cw - 12), cx + cw / 2, cy + 40 + q * 22);
    });
    c.font = '12px ' + FF;
    c.fillStyle = '#475467';
    let ly = cy + 36 + K * 22 + 6;
    if (trd.has(x.d)) {
      c.fillText('훈련', cx + cw / 2, ly);
      ly += 15;
    }
    if (rs[x.d]) c.fillText(fit('휴 ' + [].concat(rs[x.d]).join(', '), cw - 10), cx + cw / 2, ly);
    c.globalAlpha = 1;
  });
  c.strokeStyle = '#9AA3B2';
  c.lineWidth = 1;
  for (let q = 0; q < rows * 7; q++)
    c.strokeRect(pad + (q % 7) * cw + 0.5, top + hh + Math.floor(q / 7) * ch + 0.5, cw, ch);
  c.strokeRect(pad + 0.5, top + 0.5, W - pad * 2, hh);
  let lx = pad;
  const ly = top + hh + rows * ch + 28;
  c.font = '13px ' + FF;
  c.textAlign = 'left';
  [
    ['평당', '평당 (월~목)'],
    ['금당', '금당'],
    ['토당', '토당'],
    ['일당', '일당 (일 · 공휴일)']
  ].forEach(([t, l]) => {
    const w = c.measureText(l).width + 24;
    c.fillStyle = F[t];
    c.fillRect(lx, ly - 12, w, 24);
    c.strokeRect(lx + 0.5, ly - 11.5, w, 24);
    c.fillStyle = '#1B1F27';
    c.fillText(l, lx + 12, ly);
    lx += w + 8;
  });
  return new Promise(res => cv.toBlob(res, 'image/png'));
}
const mkCopy = txt => {
  const ta = document.createElement('textarea');
  ta.value = txt;
  document.body.append(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  CC.toast('복사했습니다');
};

/* ----- 화면 ----- */
function mkCalCells(r, si, click) {
  const { Y, M, days, P } = r,
    a = r.best,
    rs = r.restPre || mkRest(r),
    trs = new Set(r.info.trd);
  let c = CC.DOW.map((w, i) => `<div class="ch${i === 0 ? ' su' : i === 6 ? ' sa' : ''}">${w}</div>`).join('');
  for (let i = 0; i < new Date(Y, M - 1, 1).getDay(); i++) c += '<div class="cc e"></div>';
  days.forEach(x => {
    const row = a.asg[x.d];
    c += `<div class="cc ${x.type}${si >= 0 && !row.includes(si) ? ' dimc' : ''}${click ? ' ck" data-act="mk-day" data-d="' + x.d : ''}"><span class="dn${x.w === 0 || x.hol ? ' su' : x.w === 6 ? ' sa' : ''}">${x.d}${x.hol ? ' 공휴' : ''}</span>${row.map((i, k) => `<span class="nm${i < 0 ? ' badc' : ''}">${i < 0 ? '미배정' : esc(P[i].name)}${i >= 0 && P[i].pin.has(x.d) ? ' 📌' : ''}${click && mkEdited(r, x.d, k) ? ' <span class="ed">✎</span>' : ''}</span>`).join('')}${trs.has(x.d) ? '<span class="rs">훈련</span>' : ''}${rs[x.d] ? `<span class="rs">휴 ${esc([].concat(rs[x.d]).join(', '))}</span>` : ''}</div>`;
  });
  return c;
}
function mkResult(r) {
  const { Y, M, days, P, best, warns } = r,
    I = r.info,
    f1 = x => Math.round(x * 10) / 10,
    f2 = x => Math.round(x * 100) / 100,
    si = P.findIndex(p => p.id === mk.sel),
    h0 = mkHist(r.tid)[r.ym],
    df = h0 ? mkRegDiff(r, h0) : -1;
  let h =
    `<div class="card" style="${warns.length ? 'border-color:var(--bad)' : ''}"><div class="row"><b style="font-size:16px">${Y}년 ${M}월 ${esc(r.tname)} 근무표</b><span class="dim">${P.length}명 · ${r.alts.length > 1 ? r.alt + 1 + '안 · ' : ''}${warns.length ? `<span class="badc">경고 ${warns.length}건</span>` : '경고 없음'}${r.edits.length ? ` · 수동 수정 ${r.edits.length}건` : ''}</span><span class="sp"></span><button data-act="mk-go">다시 짜기</button></div>${mk.note ? `<div class="dim" style="margin-top:4px">${esc(mk.note)}</div>` : ''}` +
    (warns.length
      ? `<details ${warns.length <= 6 ? 'open' : ''} style="margin-top:6px"><summary class="badc">⚠ 경고 ${warns.length}건</summary>${warns
          .slice(0, 60)
          .map(w => `<div class="badc" style="font-size:13px">⚠ ${esc(w)}</div>`)
          .join('')}${warns.length > 60 ? `<div class="dim">… 외 ${warns.length - 60}건</div>` : ''}</details>`
      : '') +
    '</div>';
  h += `<div class="card"><div class="row"><b>달력</b><label>개인별 보기 <select data-mk="sel"><option value="">전체 보기</option>${P.map(p => `<option value="${p.id}" ${p.id === mk.sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><span class="dim">날짜를 누르면 대타 추천 · 맞교환 · 고정 · 비우기를 할 수 있습니다.</span></div><div class="cg" style="margin-top:6px">${mkCalCells(r, si, true)}</div><div class="row" style="margin-top:8px">${MT.map(t => `<span class="tt t${t}">${t}</span>`).join('')}<span class="dim" style="font-size:12px">"휴" = 주말 당직 후 휴무자 · ✎ = 손으로 고친 자리 · 📌 = 고정 날짜</span></div>`;
  if (si >= 0) {
    const k = best.cnt[si],
      ds = k.days.slice().sort((a, b) => a - b),
      rm = ds.filter(d => I.rmon[d] !== undefined).map(d => I.rmon[d]),
      offs = [...P[si].off].sort((a, b) => a - b);
    h += `<div class="pvbox"><b>${esc(P[si].name)}</b> · ${k.tot}일 (목표 ${best.quota[si]}일) · ${MT.map(t => t + ' ' + k[t]).join(' · ')}<div style="margin:6px 0">${ds.map(d => `<span class="tt t${days[d - 1].type}" style="display:inline-block;margin:2px">${dayFmt(d, Y, M)} ${days[d - 1].type}</span>`).join('') || '배정 없음'}</div>${rm.length ? `<div class="dim">당직 후 휴무: ${rm.map(d => M + '/' + d).join(', ')}</div>` : ''}${offs.length ? `<div class="dim">열외: ${esc(mkRanges(offs, Y, M))}</div>` : ''}<div class="row" style="margin-top:6px"><button class="sm" data-act="mk-pcopy">이 사람 일정 복사</button></div></div>`;
  }
  h += '</div>';
  h += `<div class="card"><b>인원별 집계</b> <span class="dim">이름을 누르면 달력에서 그 사람만 강조됩니다.</span><table style="margin-top:6px"><tr><th>이름</th><th>기여도</th><th>합계</th>${MT.map(t => `<th>${t}</th>`).join('')}<th>목표</th></tr>${P.map(
    (p, i) => {
      const k = best.cnt[i];
      return `<tr data-act="mk-sel" data-v="${p.id}" style="cursor:pointer;${p.id === mk.sel ? 'background:color-mix(in srgb,var(--ac) 14%,transparent)' : ''}"><td class="b">${esc(p.name)}</td><td>${p.k === null ? '-' : p.k + '%'}</td><td class="b ${k.tot !== best.quota[i] ? 'badc' : ''}">${k.tot}</td>${MT.map(t => `<td>${k[t]}</td>`).join('')}<td>${best.quota[i]}</td></tr>`;
    }
  ).join('')}</table></div>`;
  h += `<div class="card"><div class="row"><b>최종본</b><span class="dim">${h0 ? `${M}월 최종본 등록됨 · ${fmtDT(h0.savedAt)} · ${esc(h0.src || '')} · ${df ? `<span class="badc">지금 화면과 ${df}일 다름</span>` : '지금 화면과 같음'}` : `${Y}년 ${M}월은 아직 등록된 최종본이 없습니다.`}</span></div><div class="row" style="margin-top:8px"><button class="pri" data-act="mk-reg">${h0 ? (df ? '지금 결과로 다시 등록 (덮어쓰기)' : '다시 등록') : `이 결과를 ${M}월 최종본으로 등록`}</button>${h0 ? '<button data-act="mk-unreg">등록 취소</button>' : ''}<button data-act="mk-fin">최종본 관리</button><button data-act="mk-apply">근무표에만 적용</button></div><p class="hint" style="margin:6px 0 0">최종본으로 등록하면 "금일 근무"(관제 화면)에 반영되고, 누적 기록으로 남아 다음 달 기여도 · 전월 말 휴무 계산에 쓰입니다.</p></div>`;
  h += `<div class="card"><b>내보내기</b><div class="row" style="margin-top:8px"><button data-act="mk-xlsx" title="한컴오피스 한셀에서 바로 열리는 형식입니다">한셀(.xlsx)</button><button data-act="mk-docx">워드(전체 기록)</button><button data-act="mk-png">달력 이미지(PNG)</button><button data-act="mk-csv">CSV</button><button data-act="mk-print">인쇄</button><button data-act="mk-copy">텍스트 복사</button></div><p class="hint" style="margin:6px 0 0">엑셀은 달력 · 목록 · 집계 3개 시트입니다. 목록의 이름(드롭다운)만 고치면 달력과 집계가 수식으로 따라 바뀝니다. 이미지는 "개인별 보기"로 고른 사람 기준으로 저장됩니다.</p></div>`;
  h += `<details class="card"><summary><b>날짜별 근무표</b></summary><div style="margin-top:6px">${mkListTable(r)}</div></details>`;
  if (r.alts.length > 1) {
    const dif = a => days.filter(x => a.asg0[x.d].join() !== r.alts[0].asg0[x.d].join()).length;
    h += `<details class="card"><summary><b>안 비교 (상위 ${r.alts.length}개)</b></summary><table style="margin-top:6px"><tr><th>안</th><th>총점</th><th>경고</th><th>1안과 다른 날</th>${P.map(p => `<th style="font-size:11px">${esc(p.name)}</th>`).join('')}<th></th></tr>${r.alts.map((a, j) => `<tr style="${j === r.alt ? 'background:color-mix(in srgb,var(--ac) 14%,transparent)' : ''}"><td class="b">${j + 1}안</td><td>${f1(a.cost)}</td><td class="${a.wn ? 'badc' : ''}">${a.wn}</td><td>${j ? dif(a) : '-'}</td>${a.cnt.map(k => `<td>${k.tot}</td>`).join('')}<td>${j === r.alt ? '<b>선택됨</b>' : `<button class="sm pri" data-act="mk-alt" data-v="${j}">이 안으로</button>`}</td></tr>`).join('')}</table><p class="hint">총점이 낮을수록 균형이 좋습니다. 다른 안으로 바꾸면 손으로 고친 내용은 자동 편성 상태로 돌아갑니다.</p></details>`;
  }
  let w = '<details class="card why"><summary><b>판단 기록 (계산 근거)</b></summary>';
  w += `<details open><summary>1. 전제와 설정</summary><ul><li>${M}월 총 ${I.N}일 × 하루 ${I.K}명 = ${I.total}자리 (${MT.map(t => t + ' ' + I.typeTot[t]).join(', ')})${I.hol.length ? ' · 공휴일 ' + I.hol.join(', ') + '일은 일당 처리' : ''}</li><li>유형별 좋음 수치: ${MT.map(t => t + ' ' + (I.gv || GV0)[t]).join(' · ')} (양수 = 좋은 당직, 음수 = 나쁜 당직)</li>${I.trd.length ? '<li>훈련일: ' + I.trd.map(d => M + '/' + d).join(', ') + '</li>' : ''}<li>최소 간격 ${I.gap}일: 같은 사람이 ${I.gap}일 이내에 다시 서면 감점(+200)</li><li>휴무 규칙: 금당 · 토당 · 일당을 선 사람은 다음 월요일(훈련이 겹치면 지정한 요일) 당직 제외(위반 시 +5000). 적용: ${
    Object.keys(I.rmon)
      .map(d => M + '/' + d + '→' + M + '/' + I.rmon[d])
      .join(', ') || '없음'
  }${
    P.some(p => p.co.size)
      ? ' · 전월 말 당직 휴무: ' +
        P.filter(p => p.co.size)
          .map(p => esc(p.name) + ' ' + [...p.co].map(d => M + '/' + d).join(','))
          .join(' · ')
      : ''
  }</li><li>혜택: 강도 ${Math.round(I.S * 100)}%, 빈도 감소 ${I.useF ? '켬' : '끔'}, 좋은 당직 우선 ${I.useG ? '켬' : '끔'}${I.ks.length ? ', 입력된 기여도 평균 ' + f1(I.avg) + '%' : ', 기여도 입력 없음(혜택 미적용)'}</li><li>지정 일수 인원의 합 ${I.total - I.rem}자리, 남은 ${I.rem}자리는 자동 인원이 나눠 맡음</li></ul></details>`;
  w += `<details><summary>2. 인원별 목표 일수 · 추가 조건</summary><div class="dim">자동 인원 목표 = 남은 자리 × 가중치 비율. 가중치 = 1 − 혜택강도 × 편차 (편차 = (기여도−평균)÷50, −1~1).</div><table><tr><th>이름</th><th>기여도</th><th>편차</th><th class="l">방식</th><th>목표</th><th class="l">열외 사유</th><th>고정</th></tr>${P.map(
    (p, i) => {
      const auto = p.fixed === null,
        wt = auto && I.useF ? Math.max(0.2, 1 - I.S * p.b) : 1,
        g = {};
      Object.keys(p.offR).forEach(d => (g[p.offR[d]] = g[p.offR[d]] || []).push(+d));
      return `<tr><td>${esc(p.name)}</td><td>${p.k === null ? '-' : p.k + '%'}</td><td>${p.k === null ? '0' : (p.b >= 0 ? '+' : '') + f2(p.b)}</td><td class="l">${auto ? `자동 · 가중치 ${f2(wt)} · 배분 ${f1(I.raw[i] || 0)}일` : `지정 ${p.fixed}일`}</td><td class="b">${best.quota[i]}일</td><td class="l" style="font-size:12px">${
        esc(
          Object.keys(g)
            .map(k => k + ' ' + mkRanges(g[k], Y, M))
            .join(' · ')
        ) || '-'
      }</td><td>${esc(daysStr(p.pin)) || '-'}</td></tr>`;
    }
  ).join('')}</table></details>`;
  w += `<details><summary>3. 유형별 균형 (실제 / 기대)</summary><div class="dim">실제와 기대의 차이가 1 이상이면 빨간색입니다.</div><table><tr><th>이름</th>${MT.map(t => `<th>${t}</th>`).join('')}</tr>${P.map(
    (p, i) =>
      `<tr><td>${esc(p.name)}</td>${MT.map(t => {
        const a = best.cnt[i][t],
          e = (best.exp[i] || {})[t] || 0;
        return `<td class="${Math.abs(a - e) >= 1 ? 'badc' : ''}">${a} / ${f1(e)}</td>`;
      }).join('')}</tr>`
  ).join('')}</table></details>`;
  w += '<details><summary>4. 날짜별 배정 근거</summary>';
  if (!best.lg)
    w +=
      '<div class="dim">저장해 둔 결과를 다시 연 것이라 후보별 점수 기록은 없습니다. "다시 짜기"를 하면 새로 기록됩니다.</div>';
  else {
    w +=
      '<div class="dim">고정 날짜를 먼저 넣고, 열외가 많은 날부터 배정합니다. 날짜를 누르면 그날 첫 자리를 뽑을 때의 후보별 점수가 나옵니다 (자동 편성 당시 기준).</div>';
    best.lg
      .slice()
      .sort((a, b) => a.d - b.d)
      .forEach(e => {
        const x = days[e.d - 1],
          offs = P.filter(p => p.off.has(e.d)).map(p => p.name),
          cl = e.cl
            .slice()
            .sort((a, b) => a.c - b.c)
            .slice(0, 12);
        w +=
          `<details><summary>${M}/${e.d}(${CC.DOW[x.w]}) ${x.type} → ${e.pick.length ? esc(e.pick.map(i => P[i].name).join(', ')) : '<span class="badc">배정 불가</span>'}${e.np ? ' 📌' : ''}</summary><div class="dim">처리 ${e.o + 1}번째 · 후보 ${e.cl.length}명${e.np ? ' · 고정 ' + e.np + '명' : ''}${offs.length ? ' · 열외 ' + esc(offs.join(', ')) : ''}</div>` +
          (cl.length
            ? `<table><tr><th>후보</th><th>점수</th><th class="l">감점 내역</th></tr>${cl
                .map(q => {
                  const t = [];
                  if (q.qp) t.push(`목표일수 초과 +${Math.round(q.qp)}`);
                  if (q.gp) t.push('간격 위반 +200');
                  if (q.rp) t.push('휴무 규칙 위반 +' + q.rp);
                  t.push(`${x.type} 균형 ${q.tp >= 0 ? '+' : ''}${f1(q.tp)} (기대 ${f1(q.e)}, 현재 ${q.have}회)`);
                  return `<tr><td>${e.pick.includes(q.i) ? '✓ ' : ''}${esc(P[q.i].name)}</td><td>${f1(q.c)}</td><td class="l">${t.join(' · ')}</td></tr>`;
                })
                .join('')}</table>`
            : e.np >= I.K
              ? '<div class="dim">고정 인원으로 모두 채워졌습니다.</div>'
              : '<div class="badc">이 날 가능한 인원이 없습니다.</div>') +
          '</details>';
      });
  }
  w += `</details><details><summary>5. 탐색 요약</summary><ul><li>무작위 순서 · 동점 처리로 ${I.cs.n}번 시도(${I.ms}ms)해 총점이 낮은 서로 다른 안 ${r.alts.length}개를 남겼습니다. 편성 시각 ${esc(I.at || '')}</li><li>지금 안: ${r.alt + 1}안 · 총점 ${f1(best.cost)} (${best.ti || '-'}번째 시도) / 전체 최소 ${f1(I.cs.min)} · 중앙 ${f1(I.cs.med)} · 최대 ${f1(I.cs.max)}</li><li>총점 = 날짜별 감점 + 유형 균형 편차²×10 + 목표일수 편차²×100 + 미배정×10000</li><li>"다시 짜기"를 누르면 같은 조건에서도 다른 결과가 나올 수 있습니다.</li></ul></details>`;
  w += `<details ${r.edits.length ? 'open' : ''}><summary>6. 수동 수정 기록 (${r.edits.length}건)</summary>${r.edits.length ? '<ul>' + r.edits.map(e => `<li>${esc(editText(e))}</li>`).join('') + '</ul>' : '<div class="dim">손으로 고친 내용이 없습니다.</div>'}</details></details>`;
  return h + w;
}
function mkView() {
  if (!mk.res && !mk.tried) {
    mk.tried = 1;
    mkRestore();
  }
  const m = db.maker,
    t = mkType(),
    [Y, M] = mk.ym.split('-').map(Number),
    N = new Date(Y, M, 0).getDate(),
    ppl = mkPeople(),
    K = t.shifts.length * t.per,
    gv = mkGv(),
    hs = Object.keys(mkHist(t.id)).sort().reverse();
  const tr = db.events.filter(e => e.type === '훈련' && e.end >= mk.ym + '-01' && e.start <= mk.ym + '-31'),
    tab = mk.tab === 'res' && !mk.res ? 'in' : mk.tab || 'in';
  let h =
    `<div class="row"><h2>당직 메이커</h2><span class="dim">월 단위 자동 편성 — 평당 · 금당 · 토당 · 일당 균형, 기여도 혜택, 주말 당직 후 휴무 규칙</span></div>` +
    `<div class="row subtabs">${[
      ['in', '편성'],
      ['res', '결과' + (mk.res ? (mk.res.warns.length ? ` (경고 ${mk.res.warns.length})` : ' ✓') : '')],
      ['rec', `기록 · 프리셋`]
    ]
      .map(x => `<button class="${tab === x[0] ? 'pri' : ''}" data-act="mk-tab" data-v="${x[0]}">${x[1]}</button>`)
      .join(
        ''
      )}<span class="sp"></span><label>편성 월 <input type="month" data-mk="ym" value="${mk.ym}"></label><label>근무 종류 <select data-mk="type">${db.dutyTypes.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>`;
  if (tab === 'res') return h + mkResult(mk.res);
  if (tab === 'rec') {
    h +=
      `<div class="card"><b>누적 기록 · 기여도</b><p class="hint" style="margin:4px 0 8px">등록한 최종본(없는 달은 "금일 근무"에 들어 있는 근무표)의 부담량(평당 · 금당 1점, 토당 · 일당 1.5점)으로 기여도를 계산합니다. 지난 당직이 많았던 사람일수록 이번 달 혜택을 받습니다.</p><div class="row"><label>기여도 계산 범위 <select id="mkhn">${[1, 3, 6, 12].map(n => `<option value="${n}">지난 ${n}개월</option>`).join('')}</select></label><button class="pri" data-act="mk-hist-apply">기록으로 기여도 계산 + 짜기</button><button data-act="mk-fin">최종본 관리</button><button data-act="mk-imp">지난달 한셀(.xlsx) 가져오기</button><input type="file" id="mkimp" accept=".xlsx,.csv,.cell" style="display:none"></div>` +
      `<div style="margin-top:8px">${
        hs
          .map(k => {
            const o = mkHist(t.id)[k];
            return `<div class="row" style="padding:4px 0;border-top:1px solid var(--ln)"><b>${ymName(k)}</b><span class="dim">${o.rows.length}자리 · ${new Set(o.rows.map(x => x.n)).size}명 · ${esc(o.src || '')} · ${fmtDT(o.savedAt)}</span><span class="sp"></span><button class="sm" data-act="mk-fin" data-v="${k}">보기</button></div>`;
          })
          .join('') ||
        `<div class="dim">${esc(t.name)}의 등록된 최종본이 없습니다. 결과 화면에서 "최종본 등록"을 누르세요.</div>`
      }</div></div>`;
    h += `<div class="card"><b>프리셋</b><p class="hint" style="margin:4px 0 8px">지금의 설정 · 인원 조건 · 열외일 · 결과를 이름 붙여 저장해 두었다가 다시 불러옵니다. 인원 자료 자체는 "인원 · 편제"에서 관리합니다.</p><div class="row"><input id="mkpn" placeholder="프리셋 이름 (예: 12월 기본)" style="width:220px"><button class="pri" data-act="mk-pre-save">지금 상태 저장</button><span class="sp"></span><select id="mkps">${(m.presets || []).map(p => `<option value="${p.id}">${p.star ? '★ ' : ''}${esc(p.name)} (${esc(p.snap.ym)})</option>`).join('') || '<option value="">저장된 프리셋 없음</option>'}</select><button data-act="mk-pre-quick">불러오기</button><button data-act="mk-pre-man">프리셋 관리</button></div></div>`;
    return h + (mk.note ? `<p class="hint">${esc(mk.note)}</p>` : '');
  }
  h +=
    `<div class="card"><div class="row"><label>최소 간격(일) <input type="number" min="1" max="10" style="width:64px" data-mk="gap" value="${+m.gap || 3}"></label><label>공휴일(일자) <input data-mk="hol" style="width:120px" placeholder="예: 3, 9" value="${esc(m.hol[mk.ym] || '')}"></label><span class="dim">${esc(mkPrev(m.hol[mk.ym], Y, M))}</span></div>` +
    `<div class="row" style="margin-top:8px"><label>혜택 강도(0~50%) <input type="number" min="0" max="50" style="width:64px" data-mk="str" value="${+m.str || 0}"></label><label><input type="checkbox" data-mk="b1" ${m.b1 ? 'checked' : ''}> 빈도 감소</label><label><input type="checkbox" data-mk="b2" ${m.b2 ? 'checked' : ''}> 좋은 당직 우선</label><label><input type="checkbox" data-mk="other" ${m.other ? 'checked' : ''}> 같은 날 다른 근무자 제외</label></div>` +
    `<div class="row" style="margin-top:8px"><b>유형별 좋음 수치</b>${MT.map(x => `<label><span class="tt t${x}">${x}</span> <input type="number" min="-3" max="3" step="1" style="width:56px" data-mkgv="${x}" value="${gv[x]}"></label>`).join('')}<button class="sm" data-act="mk-gvreset">기본값</button><span class="dim">−3 ~ 3 · 양수일수록 좋은 당직 (기여도 높은 사람이 더 받음)</span></div>` +
    `<p class="hint" style="margin:8px 0 0"><b>${Y}년 ${M}월 · 1일은 ${CC.DOW[new Date(Y, M - 1, 1).getDay()]}요일 · 총 ${N}일</b> · ${esc(t.name)}은(는) 하루 ${K}명(${t.shifts.length}개 구분 × ${t.per}명), 대상 ${esc(t.pool.join('/'))} ${ppl.length}명. 공휴일은 일당으로 취급합니다. 최소 간격 3 = 당직 후 최소 2일은 쉬게 배치. 금당 · 토당 · 일당을 선 사람은 다음 월요일 당직에서 빠지고, 월요일이 훈련과 겹치면 아래에서 정한 요일로 옮겨집니다.</p></div>`;
  h +=
    `<div class="card"><div class="row"><b>인원 · 제약사항</b><span class="sp"></span><span class="dim">기여도 자동 계산은 "기록 · 프리셋" 탭</span></div><p class="hint" style="margin:4px 0 8px">휴가 · 외출 · 외박 · 파견 · 입원 일정과 전역 이후는 자동 열외입니다. 투입일수를 비우면 자동 균등 배분. 열외일 · 고정 날짜는 "3, 10-14"처럼 적습니다. 고정 날짜는 그날 반드시 세우는 날, 불가 요일은 매주 못 서는 요일입니다.</p>` +
    `<div style="overflow:auto"><table><tr><th>이름</th><th>투입일수</th><th>기여도 %</th><th>추가 열외일</th><th>고정 날짜</th><th>매주 불가 요일</th><th>전입일</th><th>전출일</th><th class="l">자동 열외</th></tr>${
      ppl
        .map(p => {
          const o = mkPer(t.id, p.id),
            R = mkOff(p, t, Y, M, N),
            au = Object.keys(R)
              .filter(d => R[d] !== '열외일' && !/^불가/.test(R[d]))
              .map(Number),
            wd = o.wd || [],
            os = (o.os || {})[mk.ym] || '',
            fs = (o.fs || {})[mk.ym] || '';
          return `<tr><td class="b" style="white-space:nowrap">${esc(pl(p))} <button class="sm bad" data-act="mk-out" data-p="${p.id}" title="이 근무 대상에서 빼기" style="padding:1px 7px">빼기</button></td><td><input type="number" min="0" style="width:64px" placeholder="자동" data-mkp="${p.id}" data-f="c" value="${esc(o.c == null ? '' : o.c)}"></td><td><input type="number" min="0" max="100" style="width:64px" placeholder="-" data-mkp="${p.id}" data-f="k" value="${esc(o.k == null ? '' : o.k)}"></td><td><input style="width:110px" placeholder="예: 3, 10-14" data-mkp="${p.id}" data-f="o" value="${esc(os)}"><div class="pv">${esc(mkPrev(os, Y, M))}</div></td><td><input style="width:90px" placeholder="예: 5, 19" data-mkp="${p.id}" data-f="fs" value="${esc(fs)}"><div class="pv">${esc(mkPrev(fs, Y, M))}</div></td><td style="white-space:nowrap">${CC.DOW.map((w, i) => `<button class="wd ${wd.includes(i) ? 'on' : ''}" data-act="mk-wd" data-p="${p.id}" data-w="${i}" data-ic="">${w}</button>`).join('')}</td><td><input type="date" data-mkp="${p.id}" data-f="from" value="${esc(o.from || '')}"></td><td><input type="date" data-mkp="${p.id}" data-f="to" value="${esc(o.to || '')}"></td><td class="l dim" style="font-size:12px">${esc(mkRanges(au, Y, M))}</td></tr>`;
        })
        .join('') || '<tr><td colspan="9" class="dim">편성 대상 인원이 없습니다. 아래에서 추가하세요.</td></tr>'
    }</table></div>` +
    (() => {
      const ids = new Set(ppl.map(p => p.id)),
        first = mk.ym + '-01',
        alive = db.people.filter(p => !ids.has(p.id) && (!CC.disOf(p) || CC.disOf(p) >= first)),
        out = alive.filter(p => mkExc(t.id).includes(p.id)),
        rest = alive.filter(p => !mkExc(t.id).includes(p.id));
      return (
        `<div class="row" style="margin-top:10px"><b>인원 추가</b><select id="mkaddsel"><option value="">— 등록된 인원에서 선택 —</option>${out
          .concat(rest)
          .map(p => `<option value="${p.id}">${esc(pl(p))} (${esc(p.cat)})</option>`)
          .join(
            ''
          )}</select><button data-act="mk-in">추가</button><span class="dim">또는</span><input id="mkaddnm" placeholder="새 이름 직접 입력" style="width:150px"><button data-act="mk-new">새 인원으로 추가</button><span class="sp"></span>${mkExc(t.id).length || mkInc(t.id).length ? '<button class="sm" data-act="mk-memreset">대상 인원 기본으로</button>' : ''}</div>` +
        (out.length
          ? `<div class="row" style="margin-top:8px"><span class="dim">뺀 인원 (누르면 다시 넣기)</span>${out.map(p => `<button class="sm" data-act="mk-in" data-p="${p.id}">${esc(pl(p))} ↩</button>`).join('')}</div>`
          : '') +
        `<p class="hint" style="margin:6px 0 0">기본 대상은 ${esc(t.pool.join(' · '))} 전원이며, 근무 종류(${esc(t.name)})마다 따로 빼고 넣을 수 있습니다. 다른 구분의 인원도 추가할 수 있습니다.</p>`
      );
    })() +
    `</div>`;
  h +=
    `<div class="card"><b>훈련 일정</b> <span class="dim">(일정 달력에 "훈련"으로 등록된 것)</span>${tr.map(e => `<div class="row" style="margin-top:6px"><span class="chip" style="background:${CC.EVT.훈련}">훈련</span><b>${esc(e.title || '훈련')}</b><span>${CC.md(e.start)} ~ ${CC.md(e.end)}</span><label>휴무 요일 <select data-mkr="${e.id}">${['자동 (훈련 다음날)', '월', '화', '수', '목', '금'].map((n, j) => `<option value="${j}" ${+(m.rest[e.id] || 0) === j ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`).join('') || '<div class="dim" style="margin-top:4px">이 달에 등록된 훈련이 없습니다.</div>'}</div>` +
    `<div class="row" style="margin-bottom:14px"><button class="pri" data-act="mk-go" style="font-size:16px;padding:10px 22px">근무표 짜기</button>${mk.res ? '<button data-act="mk-tab" data-v="res">결과 보기</button>' : ''}</div>`;
  return h;
}
function mkChange(t) {
  const d = t.dataset;
  if (d.mk === 'ym') {
    if (t.value) {
      mk.ym = t.value;
      mk.res = null;
      mk.note = '';
      mk.tried = 0;
      render();
    }
    return true;
  }
  if (d.mk === 'type') {
    mk.type = t.value;
    mk.res = null;
    mk.note = '';
    mk.tried = 0;
    render();
    return true;
  }
  if (d.mk === 'sel') {
    mk.sel = t.value;
    render();
    return true;
  }
  if (d.mk) {
    const v = t.type === 'checkbox' ? t.checked : t.value;
    CC.update(x => {
      if (d.mk === 'hol') x.maker.hol[mk.ym] = v;
      else x.maker[d.mk] = v;
    });
    return true;
  }
  if (d.mkgv) {
    const v = Math.max(-3, Math.min(3, Math.round(+t.value || 0)));
    CC.update(x => {
      x.maker.gv = Object.assign(mkGv(), { [d.mkgv]: v });
    });
    return true;
  }
  if (d.mkp) {
    const key = mkType().id + '|' + d.mkp;
    CC.update(x => {
      const o = (x.maker.per[key] = x.maker.per[key] || {});
      if (d.f === 'o') (o.os = o.os || {})[mk.ym] = t.value;
      else if (d.f === 'fs') (o.fs = o.fs || {})[mk.ym] = t.value;
      else o[d.f] = t.value;
    });
    return true;
  }
  if (d.mkr) {
    CC.update(x => (x.maker.rest[d.mkr] = t.value));
    return true;
  }
  if (d.mkopt) {
    mkP.opt[d.mkopt] = t.checked;
    return true;
  }
  if (t.id === 'mkwho') {
    mkS.who = t.value;
    mkSheet();
    return true;
  }
  if (t.id === 'mkfp') {
    mkF.p = t.value;
    mkFin();
    return true;
  }
  if (t.id === 'mkimp') {
    if (t.files[0]) mkImport(t.files[0]);
    t.value = '';
    return true;
  }
  if (t.id === 'mkpimp') {
    const f = t.files[0];
    if (f) {
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const o = JSON.parse(fr.result),
            l = (Array.isArray(o) ? o : [o]).filter(p => p && p.snap && p.snap.per && p.snap.set);
          if (!l.length) throw 0;
          CC.update(x => {
            x.maker.presets = x.maker.presets || [];
            l.forEach(p =>
              x.maker.presets.push({
                id: CC.uid(),
                name: String(p.name || '가져온 프리셋'),
                memo: String(p.memo || ''),
                star: false,
                savedAt: p.savedAt || new Date().toISOString(),
                snap: p.snap
              })
            );
          });
          CC.toast(`프리셋 ${l.length}개를 가져왔습니다`);
          mkPreMan();
        } catch (e) {
          CC.alert('프리셋 파일을 읽을 수 없습니다.');
        }
      };
      fr.readAsText(f);
    }
    t.value = '';
    return true;
  }
  if (t.id === 'mkq' || t.id === 'mkhn' || t.id === 'mkps' || t.id === 'mkpn') return true;
  return false;
}
document.addEventListener('input', e => {
  if (e.target.id === 'mkq') {
    mkP.q = e.target.value;
    const pos = e.target.selectionStart;
    mkPreMan();
    const q = document.getElementById('mkq');
    if (q) {
      q.focus();
      q.setSelectionRange(pos, pos);
    }
  }
});
const mkActs = {
  'mk-tab'(e) {
    mk.tab = e.dataset.v;
    render();
    $('#main').scrollTop = 0;
  },
  'mk-go'() {
    const r = mkBuild();
    if (r.err) return CC.toast(r.err);
    mk.res = r;
    mk.tab = 'res';
    mk.note = '';
    render();
    $('#main').scrollTop = 0;
  },
  'mk-out'(e) {
    mkMember(e.dataset.p, false);
  },
  'mk-in'(e) {
    const pid = e.dataset.p || ($('#mkaddsel') || {}).value;
    if (!pid) return CC.toast('추가할 인원을 고르세요');
    mkMember(pid, true);
  },
  'mk-new'() {
    const n = (($('#mkaddnm') || {}).value || '').trim(),
      t = mkType();
    if (!n) return CC.toast('이름을 입력하세요');
    if (db.people.some(p => p.name === n)) return CC.toast('같은 이름이 이미 등록되어 있습니다. 위 목록에서 골라 추가하세요.');
    CC.update(d => d.people.push({ id: CC.uid(), name: n, cat: t.pool[0] || '용사', rank: '', birth: '', enlist: '', squad: '', room: '', discharge: '', months: 18, note: '' }), '당직 인원 추가');
    CC.toast(`${n} — "인원 · 편제"에도 ${t.pool[0] || '용사'}(으)로 등록했습니다. 계급 등은 거기서 채우세요.`);
  },
  'mk-memreset'() {
    const tid = mkType().id;
    CC.update(d => {
      if (d.maker.ex) delete d.maker.ex[tid];
      if (d.maker.inc) delete d.maker.inc[tid];
    }, '당직 대상 인원 기본으로');
  },
  'mk-gvreset'() {
    CC.update(x => {
      x.maker.gv = Object.assign({}, GV0);
    });
  },
  'mk-wd'(e) {
    const key = mkType().id + '|' + e.dataset.p,
      w = +e.dataset.w;
    CC.update(x => {
      const o = (x.maker.per[key] = x.maker.per[key] || {}),
        s = new Set(o.wd || []);
      s.has(w) ? s.delete(w) : s.add(w);
      o.wd = [...s].sort();
    });
  },
  'mk-alt'(e) {
    const r = mk.res,
      cur = r.best;
    r.days.forEach(x => (cur.asg[x.d] = cur.asg0[x.d].slice()));
    r.alt = +e.dataset.v;
    r.best = r.alts[r.alt];
    r.edits = [];
    mkEvalR(r);
    render();
  },
  'mk-sel'(e) {
    mk.sel = mk.sel === e.dataset.v ? '' : e.dataset.v;
    render();
  },
  'mk-day'(e) {
    mkS.d = +e.dataset.d;
    mkS.s = 0;
    mkS.mode = 'cand';
    mkS.who = '';
    mkSheet();
  },
  'mk-slot'(e) {
    mkS.s = +e.dataset.v;
    mkS.who = '';
    mkSheet();
  },
  'mk-mode'(e) {
    mkS.mode = e.dataset.v;
    mkSheet();
  },
  'mk-put'(e) {
    const r = mk.res,
      i = +e.dataset.i,
      { d, s } = mkS;
    mkEdit('변경', d, s, () => (r.best.asg[d][s] = i), { b: r.P[i].name });
  },
  'mk-swap'(e) {
    const r = mk.res,
      { d, s } = mkS,
      d2 = +e.dataset.d2,
      s2 = +e.dataset.s2,
      A = r.best.asg,
      b = A[d2][s2];
    mkEdit(
      '맞교환',
      d,
      s,
      () => {
        A[d2][s2] = A[d][s];
        A[d][s] = b;
      },
      { b: r.P[b].name, d2 }
    );
  },
  'mk-clear'() {
    const r = mk.res,
      { d, s } = mkS;
    mkEdit('비우기', d, s, () => (r.best.asg[d][s] = -1), {});
  },
  'mk-revert'() {
    const r = mk.res,
      { d, s } = mkS;
    mkEdit('되돌리기', d, s, () => (r.best.asg[d] = r.best.asg0[d].slice()), {});
  },
  'mk-pin'() {
    const r = mk.res,
      { d, s } = mkS,
      i = r.best.asg[d][s];
    if (i < 0) return;
    const p = r.P[i],
      on = !p.pin.has(d);
    on ? p.pin.add(d) : p.pin.delete(d);
    mkPinSet(p.id, d, on);
    mkEvalR(r);
    render();
    mkSheet();
    CC.toast(on ? `${p.name} ${r.M}/${d} 고정 — 다시 짜도 이 날은 유지됩니다` : '고정을 해제했습니다');
  },
  'mk-pcopy'() {
    const r = mk.res,
      i = r.P.findIndex(p => p.id === mk.sel);
    if (i < 0) return;
    const k = r.best.cnt[i],
      ds = k.days.slice().sort((a, b) => a - b);
    mkCopy(
      `${r.P[i].name} ${r.M}월 ${r.tname} ${k.tot}일\n` +
        ds.map(d => `${dayFmt(d, r.Y, r.M)} ${r.days[d - 1].type}`).join('\n')
    );
  },
  async 'mk-reg'() {
    const r = mk.res,
      o = mkHist(r.tid)[r.ym];
    if (o && !(await CC.confirm(`${ymName(r.ym)} ${r.tname} 최종본을 지금 결과로 덮어쓸까요?`))) return;
    if (r.warns.length && !(await CC.confirm(`경고 ${r.warns.length}건이 있습니다. 그래도 최종본으로 등록할까요?`)))
      return;
    const rows = mkHistRows(r);
    CC.update(x => {
      const h = (x.maker.hist = x.maker.hist || {});
      (h[r.tid] = h[r.tid] || {})[r.ym] = {
        savedAt: new Date().toISOString(),
        src: '최종본',
        hol: r.info.hol,
        trd: r.info.trd,
        rest: mkRest(r),
        alt: r.alt + 1,
        edits: r.edits.length,
        warns: r.warns.length,
        shifts: r.shifts,
        per: r.per,
        rows
      };
    });
    mkApplyRows(r.tid, r.ym, rows, r.shifts, r.per);
    CC.toast('최종본으로 등록하고 근무표에 반영했습니다');
  },
  async 'mk-unreg'() {
    const r = mk.res;
    if (!(await CC.confirm(`${ymName(r.ym)} 최종본 등록을 취소할까요? (이미 반영된 근무표는 그대로 둡니다)`))) return;
    CC.update(x => {
      delete x.maker.hist[r.tid][r.ym];
    });
  },
  'mk-fin'(e) {
    if (e && e.dataset.v) {
      mkF.ym = e.dataset.v;
      mkF.p = '';
    } else if (mk.res) mkF.ym = mk.res.ym;
    mkFin();
  },
  'mk-fin-sel'(e) {
    mkF.ym = e.dataset.v;
    mkF.p = '';
    mkFin();
  },
  'mk-fin-load'() {
    mkLoadFinal(mkF.ym);
  },
  async 'mk-fin-apply'() {
    const t = mkType(),
      o = mkHist(t.id)[mkF.ym];
    if (!o || !(await CC.confirm(`${ymName(mkF.ym)} ${t.name} 근무를 이 최종본으로 덮어씁니다. 적용할까요?`))) return;
    mkApplyRows(t.id, mkF.ym, o.rows, o.shifts || t.shifts, o.per || t.per);
    CC.toast('근무표에 적용했습니다');
  },
  async 'mk-fin-png'() {
    const t = mkType(),
      r = mkFinR(t.id, mkF.ym, mkHist(t.id)[mkF.ym]),
      bl = await mkPng(
        r,
        r.P.findIndex(p => p.name === mkF.p)
      );
    if (bl) download(`당직근무표_최종본_${t.name}_${mkF.ym}${mkF.p ? '_' + mkF.p : ''}.png`, bl, 'image/png');
  },
  'mk-fin-copy'() {
    const t = mkType(),
      r = mkFinR(t.id, mkF.ym, mkHist(t.id)[mkF.ym]);
    mkCopy(
      `${r.Y}년 ${r.M}월 ${t.name} 최종본\n` +
        r.days.map(x => `${r.M}/${x.d}(${CC.DOW[x.w]}) ${x.type} ${mkNames(r, x.d).join(', ') || '미배정'}`).join('\n')
    );
  },
  async 'mk-fin-del'() {
    const t = mkType();
    if (!(await CC.confirm(`${ymName(mkF.ym)} ${t.name} 최종본을 삭제할까요?`))) return;
    CC.update(x => {
      delete x.maker.hist[t.id][mkF.ym];
    });
    mkFin();
  },
  'mk-hist-apply'() {
    if (!mkContrib(+$('#mkhn').value)) return;
    const r = mkBuild();
    if (r.err) return CC.toast(r.err);
    mk.res = r;
    mk.tab = 'res';
    render();
  },
  'mk-imp'() {
    $('#mkimp').click();
  },
  async 'mk-apply'() {
    const r = mk.res;
    if (!(await CC.confirm(`${r.Y}년 ${r.M}월 ${r.tname} 근무를 이 편성으로 덮어씁니다. 적용할까요?`))) return;
    mkApplyRows(r.tid, r.ym, mkHistRows(r), r.shifts, r.per);
    CC.toast('근무표에 적용했습니다. 관제 화면 "금일 근무자"에 반영됩니다');
  },
  'mk-print'() {
    const r = mk.res;
    printHTML(
      `${db.unitName} ${r.Y}년 ${r.M}월 ${r.tname} 근무표`,
      mkListTable(r).replace(/ <span class="ed">✎<\/span>/g, '')
    );
  },
  'mk-csv'() {
    const r = mk.res;
    let csv = `\ufeff날짜,요일,구분,${r.shifts.map(s => `"${s}"`).join(',')}\n`;
    r.days.forEach(x => {
      const a = r.best.asg[x.d] || [];
      csv += `${r.M}/${x.d},${CC.DOW[x.w]}${x.hol ? ' (공휴)' : ''},${x.type},${r.shifts
        .map(
          (s, si) =>
            `"${a
              .slice(si * r.per, si * r.per + r.per)
              .filter(i => i >= 0)
              .map(i => r.P[i].name)
              .join(', ')}"`
        )
        .join(',')}\n`;
    });
    download(`당직근무표_${r.tname}_${r.ym}.csv`, csv, 'text/csv');
  },
  'mk-xlsx'() {
    const r = mk.res;
    download(
      `당직근무표_${r.tname}_${r.ym}.xlsx`,
      mkXlsx(r),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  },
  'mk-docx'() {
    const r = mk.res;
    download(
      `당직근무표_전체기록_${r.tname}_${r.ym}.docx`,
      mkDocx(r),
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
  },
  async 'mk-png'() {
    const r = mk.res,
      si = r.P.findIndex(p => p.id === mk.sel),
      bl = await mkPng(r, si);
    if (!bl) return CC.toast('이미지를 만들지 못했습니다');
    download(`당직근무표_${r.tname}_${r.ym}${si >= 0 ? '_' + r.P[si].name : ''}.png`, bl, 'image/png');
  },
  'mk-copy'() {
    const r = mk.res;
    mkCopy(
      r.days.map(x => `${r.M}/${x.d}(${CC.DOW[x.w]}) ${x.type} ${mkNames(r, x.d).join(', ') || '미배정'}`).join('\n')
    );
  },
  'mk-pre-save'() {
    const name = $('#mkpn').value.trim() || `${ymName(mk.ym)} ${mkType().name}`,
      p = { id: CC.uid(), name, memo: '', star: false, savedAt: new Date().toISOString(), snap: mkSnap(true) };
    CC.update(x => {
      (x.maker.presets = x.maker.presets || []).push(p);
    });
    CC.toast(`"${name}" 저장했습니다`);
  },
  'mk-pre-quick'() {
    const p = mkPreGet($('#mkps').value);
    if (p) mkPreLoad(p, ALLOPT);
  },
  'mk-pre-man'() {
    mkPreMan();
  },
  'mk-pre-ld'(e) {
    const p = mkPreGet(e.dataset.id);
    if (!p) return;
    mkPreLoad(p, mkP.opt);
    if (mkP.m) mkP.m.close();
  },
  'mk-pre-star'(e) {
    mkPreUpd(e.dataset.id, p => (p.star = !p.star));
  },
  async 'mk-pre-ren'(e) {
    const p = mkPreGet(e.dataset.id),
      v = await CC.prompt('프리셋 이름', p.name);
    if (v && v.trim()) mkPreUpd(p.id, q => (q.name = v.trim()));
  },
  async 'mk-pre-memo'(e) {
    const p = mkPreGet(e.dataset.id),
      v = await CC.prompt('메모', p.memo || '');
    if (v != null) mkPreUpd(p.id, q => (q.memo = v.trim()));
  },
  async 'mk-pre-over'(e) {
    const p = mkPreGet(e.dataset.id);
    if (!(await CC.confirm(`"${p.name}"을(를) 지금 상태로 덮어쓸까요?`))) return;
    const snap = mkSnap(true);
    mkPreUpd(p.id, q => {
      q.snap = snap;
      q.savedAt = new Date().toISOString();
    });
  },
  'mk-pre-dup'(e) {
    const p = mkPreGet(e.dataset.id);
    mkPreUpd(p.id, (q, m) =>
      m.presets.push(
        Object.assign(JSON.parse(JSON.stringify(q)), {
          id: CC.uid(),
          name: q.name + ' 복사본',
          star: false,
          savedAt: new Date().toISOString()
        })
      )
    );
  },
  async 'mk-pre-del'(e) {
    const p = mkPreGet(e.dataset.id);
    if (!(await CC.confirm(`"${p.name}" 프리셋을 삭제할까요?`))) return;
    mkPreUpd(p.id, (q, m) => m.presets.splice(m.presets.indexOf(q), 1));
  },
  'mk-pre-exp'(e) {
    const p = mkPreGet(e.dataset.id);
    download(`당직메이커_프리셋_${p.name}.json`, JSON.stringify(p), 'application/json');
  },
  'mk-pre-expnow'() {
    download(
      `당직메이커_프리셋_${mk.ym}.json`,
      JSON.stringify({
        name: `${ymName(mk.ym)} ${mkType().name}`,
        memo: '',
        savedAt: new Date().toISOString(),
        snap: mkSnap(true)
      }),
      'application/json'
    );
  },
  'mk-pre-impb'() {
    $('#mkpimp').click();
  },
  async 'mk-pre-undo'(e) {
    const b = (db.maker.autoBk || [])[+e.dataset.i];
    if (!b || !(await CC.confirm('이 자동 백업 상태로 되돌릴까요?'))) return;
    mkPreLoad(b, ALLOPT, true);
    if (mkP.m) mkP.m.close();
  }
};

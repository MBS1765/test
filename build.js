// src/ 의 공용 CSS·JS 를 각 HTML 안에 넣어, 파일 하나만으로 동작하는 순수 HTML 3개를 만든다.  실행: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
// src/icons/*.svg (Lucide, ISC 라이선스 — src/icons/LICENSE) 를 내려받아 둔 것을 HTML 안에 함께 넣는다. 외부 통신 없음.
const idir = path.join(__dirname, 'src', 'icons'), icons = {};
fs.readdirSync(idir).filter(f => f.endsWith('.svg')).forEach(f => { icons[f.slice(0, -4)] = fs.readFileSync(path.join(idir, f), 'utf8').replace(/<!--[\s\S]*?-->/, '').replace(/<svg[\s\S]*?>/, '').replace('</svg>', '').replace(/\s*\n\s*/g, '').trim(); });
const iconJs = '/* icons: Lucide (ISC License, Copyright (c) Lucide Icons and Contributors) */\nconst CC_ICONS = ' + JSON.stringify(icons) + ';\n';
for (const f of ['control.html', 'admin.html', 'editor.html']) {
  const out = src(f).replace('/*@common.css*/', () => src('common.css')).replace('/*@common.js*/', () => iconJs + src('common.js')).replace('/*@maker.js*/', () => src('maker.js')).replace('/*@roll.js*/', () => src('roll.js'));
  fs.writeFileSync(path.join(__dirname, f), out);
  console.log(f, (out.length / 1024).toFixed(1) + ' KB');
}

// 세 화면을 파일 하나로 합친 통합본. 그냥 열면 선택 화면, ?control / ?admin / ?editor 를 붙이면 해당 화면.
const pages = {}; for (const n of ['control', 'admin', 'editor']) pages[n] = fs.readFileSync(path.join(__dirname, n + '.html'), 'utf8');
const all = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>한눈에</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;background:#f3f4ef;color:#1b1f27}
h1{margin:0;font-size:44px;color:#3f5f2a;letter-spacing:.04em}.g{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}
a{display:block;width:230px;padding:28px 20px;border-radius:14px;background:#fff;border:1px solid #d6d9cf;text-decoration:none;color:inherit;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.06);transition:transform .15s,box-shadow .15s,border-color .15s}
a:hover{transform:perspective(700px) translateY(-6px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));box-shadow:0 10px 26px rgba(0,0,0,.14);border-color:#3f5f2a}
.eyes{display:flex;gap:14px;justify-content:center;margin-bottom:14px}.eye{position:relative;width:74px;height:74px;border-radius:50%;background:#fff;border:3px solid #3f5f2a;box-shadow:0 4px 14px rgba(0,0,0,.1);animation:bl 5.5s infinite}.eye>i{position:absolute;left:29%;top:29%;width:42%;height:42%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#5d8a3e,#1b2b12 70%);transition:transform .09s ease-out}@keyframes bl{0%,94%,100%{transform:scaleY(1)}96.5%{transform:scaleY(.08)}}
a{transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));background-image:radial-gradient(300px circle at var(--mx,-999px) var(--my,-999px),rgba(63,95,42,.16),transparent 70%)}
@keyframes up{from{opacity:0;transform:translateY(22px)}}@keyframes pop{from{opacity:0;transform:scale(.4)}60%{transform:scale(1.12)}}@keyframes flt{50%{transform:translateY(-6px)}}
.eyes{animation:flt 4s ease-in-out infinite}.eyes .eye{animation:pop .6s cubic-bezier(.2,.9,.3,1.3) backwards,bl 5.5s 1s infinite}.eyes .eye+.eye{animation-delay:.12s,1s}
h1{animation:up .6s .25s ease-out backwards}h1+p{animation:up .6s .4s ease-out backwards}.g a{animation:up .55s ease-out backwards}.g a:nth-child(1){animation-delay:.55s}.g a:nth-child(2){animation-delay:.68s}.g a:nth-child(3){animation-delay:.81s}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
a b{display:block;font-size:22px;margin-bottom:8px;color:#3f5f2a}a span{font-size:13px;color:#667085}</style></head>
<body><div style="text-align:center"><div class="eyes"><i class="eye"><i></i></i><i class="eye"><i></i></i></div><h1>한눈에</h1><p style="margin:8px 0 0;color:#667085">중대 현황을 한눈에</p></div><div class="g"><a href="?control" target="cc_control"><b>관제</b><span>상황판 · 모니터에 띄워 두는 화면</span></a><a href="?admin" target="cc_admin"><b>관리</b><span>인원 · 일정 · 근무 · 연명부 입력</span></a><a href="?editor" target="cc_editor"><b>에디터</b><span>블록 · 코드로 관제 화면 꾸미기</span></a></div>
<script>
window.CC_ALL = true;
addEventListener('mousemove', function (e) { document.querySelectorAll('.eye').forEach(function (eye) { var r = eye.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, m = Math.min(r.width * .24, d / 8); eye.firstElementChild.style.transform = 'translate(' + dx / d * m + 'px,' + dy / d * m + 'px)'; });
  document.querySelectorAll('.g a').forEach(function (a) { var r = a.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, on = x >= 0 && y >= 0 && x <= r.width && y <= r.height; a.style.setProperty('--mx', on ? x + 'px' : '-999px'); a.style.setProperty('--my', y + 'px'); a.style.setProperty('--ry', on ? (x / r.width - .5) * 14 + 'deg' : '0deg'); a.style.setProperty('--rx', on ? (.5 - y / r.height) * 14 + 'deg' : '0deg'); }); });
(function () { var P = ${JSON.stringify(pages).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}, n = location.search.slice(1); if (!P[n]) return; document.documentElement.style.visibility = 'hidden'; /* 문서를 다 읽은 뒤에 통째로 바꿔 쓴다 (읽는 도중에 쓰면 뒤에 덧붙는다) */ addEventListener('DOMContentLoaded', function () { document.open(); document.write(P[n]); document.close(); }); })();
</script></body></html>`;
fs.writeFileSync(path.join(__dirname, '한눈에.html'), all);
console.log('한눈에.html', (all.length / 1024).toFixed(1) + ' KB');

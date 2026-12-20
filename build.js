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

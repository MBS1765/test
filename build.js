// src/ 의 공용 CSS·JS 를 각 HTML 안에 넣어, 파일 하나만으로 동작하는 순수 HTML 3개를 만든다.  실행: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
for (const f of ['control.html', 'admin.html', 'editor.html']) {
  const out = src(f).replace('/*@common.css*/', () => src('common.css')).replace('/*@common.js*/', () => src('common.js'));
  fs.writeFileSync(path.join(__dirname, f), out);
  console.log(f, (out.length / 1024).toFixed(1) + ' KB');
}

/* 한눈에 — 시작 코드 (이 부분은 에디터에서 고칠 수 없다: 수정한 코드가 잘못돼도 "안전 모드"로 열 수 있어야 하기 때문)
   이 파일 안에는 프로그램 원본 코드(CC_SRC)가 그대로 들어 있고, 화면을 열 때마다 여기서 조립한다.
   에디터의 "프로그램 코드"에서 고친 내용은 이 PC 의 브라우저에 저장되며(cc_src_v1), 조립할 때 원본 대신 쓰인다.
   주소 뒤에 &safe 를 붙이면 (예: 한눈에.html?editor&safe) 고친 코드를 무시하고 원본으로 연다. */
(function () {
  var KEY = 'cc_src_v1', q = location.search.slice(1).split('&'), n = q[0], safe = q.indexOf('safe') >= 0, ORIG = CC_SRC, FIX = CC_FIX;
  // 문법 검사: 통과하지 못한 수정본은 쓰지 않는다 (화면이 통째로 안 열리는 일을 막는다)
  function check(name, code) {
    try {
      if (/\.js$/.test(name)) new Function(code);
      else if (/\.html$/.test(name)) code.replace(/<script>([\s\S]*?)<\/script>/g, function (m, js) { new Function(js); return m; });
      return '';
    } catch (e) { return e.message; }
  }
  var ov = {}; try { ov = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
  var SRC = {}, used = [], bad = [], k;
  for (k in ORIG) SRC[k] = ORIG[k];
  if (!safe) for (k in ov) if (k in ORIG && ov[k] !== ORIG[k]) { var err = check(k, ov[k]); if (err) bad.push([k, err]); else { SRC[k] = ov[k]; used.push(k); } }
  // 관제 위젯의 기본 코드를 위젯별로 잘라 둔다 (에디터의 "기본 위젯 코드")
  function wsrc(t) {
    var m0 = /\n( *)const W = \{\n/.exec(t), o = {}; if (!m0) return o;
    var ind = m0[1], a = m0.index + m0[0].length, b = t.indexOf('\n' + ind + '};\n', a), key = new RegExp('^' + ind + '  (\\w+): (.*)$'), cur = null; if (b < 0) return o;
    t.slice(a, b).split('\n').forEach(function (l) { var m = key.exec(l); if (m) { cur = m[1]; o[cur] = m[2]; } else if (cur) o[cur] += '\n' + (l.indexOf(ind + '  ') === 0 ? l.slice(ind.length + 2) : l); });
    for (var i in o) o[i] = o[i].replace(/,\s*$/, '');
    return o;
  }
  // 수정한 코드가 실행 중에 오류를 내면 화면 위에 알리고 안전 모드로 가는 길을 준다
  var guard = used.length ? '<script>addEventListener("error",function(e){if(window.__ccw)return;window.__ccw=1;var d=document.createElement("div");d.style.cssText="position:fixed;left:0;right:0;top:0;z-index:2000;background:#b42318;color:#fff;padding:10px 16px;font:700 14px Malgun Gothic,sans-serif";d.innerHTML="수정한 프로그램 코드에서 오류가 났습니다: "+String(e.message).replace(/</g,"&lt;")+\' &nbsp; <a style="color:#fff" href="\'+location.href.split(/[?#]/)[0]+\'?editor&safe">안전 모드로 에디터 열기</a>\';(document.body||document.documentElement).appendChild(d);});<\/script>' : '';
  function build(name) {
    var S = function (f) { return function () { return SRC[f]; }; };
    var out = SRC[name + '.html']
      .replace('/*@common.css*/', S('common.css'))
      .replace('/*@common.js*/', function () { return FIX.icons + SRC['common.js']; })
      .replace('/*@maker.js*/', S('maker.js')).replace('/*@roll.js*/', S('roll.js'))
      .replace('/*@gui.js*/', function () { return FIX.luau + '\nconst CC_LUAU_WASM = "' + FIX.wasm + '";\n' + SRC['gui.js']; })
      .replace('/*@uied.js*/', S('uied.js')).replace('/*@luacomp.js*/', S('luacomp.js'))
      .replace('/*@wsrc*/', function () { return 'const WSRC = ' + JSON.stringify(wsrc(SRC['control.html'])) + ';'; });
    return guard ? out.replace('<script>', function () { return guard + '<script>'; }) : out;
  }
  var B = window.CC_BOOT = { key: KEY, orig: ORIG, src: SRC, used: used, bad: bad, safe: safe, check: check, build: build, self: '' };
  /* 지금 코드(src)를 원본으로 넣은 새 한눈에.html 의 내용을 만든다 (다른 PC 로 옮길 때) */
  B.export = function (src) {
    var a = '/*CC-SRC-' + 'BEGIN*/', z = '/*CC-SRC-' + 'END*/', t = B.self, i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0) return '';
    var json = JSON.stringify(src).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
    return t.slice(0, i) + a + 'var CC_SRC = ' + json + ';' + t.slice(j);
  };
  window.CC_ALL = true;
  if (!ORIG[n + '.html']) { // 선택 화면: 고친 코드가 있으면 알려 준다
    addEventListener('DOMContentLoaded', function () {
      var el = document.getElementById('srcinfo'); if (!el) return; var all = Object.keys(ov).filter(function (x) { return x in ORIG && ov[x] !== ORIG[x]; }); if (!all.length) return;
      el.innerHTML = '<b>수정한 프로그램 코드 ' + all.length + '개 적용 중</b> (' + all.join(', ') + ')' + (bad.length ? '<br><span style="color:#b42318">문법 오류로 원본을 쓰는 중: ' + bad.map(function (x) { return x[0]; }).join(', ') + '</span>' : '')
        + '<br>화면이 열리지 않으면 <a href="?editor&safe" target="cc_editor">안전 모드로 에디터 열기</a> 를 눌러 고치거나 되돌리세요.';
      el.style.display = 'block';
    });
    return;
  }
  document.documentElement.style.visibility = 'hidden';
  /* 문서를 다 읽은 뒤에 통째로 바꿔 쓴다 (읽는 도중에 쓰면 뒤에 덧붙는다) */
  addEventListener('DOMContentLoaded', function () {
    document.documentElement.style.visibility = ''; B.self = '<!DOCTYPE html>\n' + document.documentElement.outerHTML; var html = build(n);
    document.open(); document.write(html); document.close();
  });
})();

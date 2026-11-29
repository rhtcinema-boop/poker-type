/* 結果カード（集めたくなるトレカの作り。枠・文字はここで描き、絵は文字なしの画像を敷く）。
   格は3段：N（枠つき・箔なし）／R（全面絵・箔）／UR（全面絵・金の縁・強い箔・番号が収録数を超える）。
   カードの面は canvas 1枚に描く（＝そのまま保存・投稿の画像になる）。箔の光りは上に重ねた層。 */
(function(){
  const W = 756, H = 1056;
  const BF = '"M PLUS Rounded 1c","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
  const DF = '"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';
  const INK = '#16122b';

  const css = `
@property --mx{syntax:"<percentage>";inherits:true;initial-value:50%}
@property --my{syntax:"<percentage>";inherits:true;initial-value:50%}
@property --crx{syntax:"<angle>";inherits:true;initial-value:0deg}
@property --cry{syntax:"<angle>";inherits:true;initial-value:0deg}
.tc{position:relative;aspect-ratio:${W}/${H};border-radius:4.8%/3.45%;transform-style:preserve-3d;
  transform:perspective(1000px) rotateX(var(--crx)) rotateY(var(--cry));
  box-shadow:0 22px 34px rgba(20,8,50,.5),0 0 0 1px rgba(255,255,255,.25);animation:tcidle 6s ease-in-out infinite;touch-action:none}
.tc.hand{animation:none}
@keyframes tcidle{0%,100%{--mx:18%;--my:20%;--cry:-9deg;--crx:4deg}50%{--mx:82%;--my:78%;--cry:9deg;--crx:-4deg}}
.tc .tcin{position:absolute;inset:0;border-radius:inherit;overflow:hidden;background:#15122b}
.tc canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.tc canvas.top{pointer-events:none;transform:translateZ(60px)}
.tc img.pop{position:absolute;pointer-events:none;max-width:none;transform:translateZ(46px);filter:drop-shadow(0 10px 10px rgba(10,6,30,.55));
  -webkit-mask:linear-gradient(#000 0 52%,transparent 66%);mask:linear-gradient(#000 0 52%,transparent 66%)}
.tc i{position:absolute;inset:0;pointer-events:none;display:block}
.tc .foil{mix-blend-mode:color-dodge;opacity:.34;filter:brightness(.8) saturate(1.2);
  background:repeating-linear-gradient(118deg,hsl(350,100%,60%) 0%,hsl(40,100%,60%) 7%,hsl(65,100%,60%) 14%,hsl(140,100%,55%) 21%,hsl(190,100%,60%) 28%,hsl(250,100%,68%) 35%,hsl(310,100%,62%) 42%,hsl(350,100%,60%) 49%);
  background-size:260% 260%;background-position:var(--mx) var(--my);
  -webkit-mask:linear-gradient(118deg,rgba(0,0,0,.12) calc(var(--mx) - 42%),#000 var(--mx),rgba(0,0,0,.12) calc(var(--mx) + 42%));mask:linear-gradient(118deg,rgba(0,0,0,.12) calc(var(--mx) - 42%),#000 var(--mx),rgba(0,0,0,.12) calc(var(--mx) + 42%))}
.tc .tex{mix-blend-mode:soft-light;opacity:.28;
  background:repeating-linear-gradient(62deg,rgba(255,255,255,.5) 0 1px,transparent 1px 6px),repeating-linear-gradient(-62deg,rgba(255,255,255,.35) 0 1px,transparent 1px 8px),repeating-radial-gradient(circle at var(--mx) var(--my),rgba(255,255,255,.25) 0 1px,transparent 1px 12px)}
.tc .spark{mix-blend-mode:screen;opacity:.9;
  background-image:radial-gradient(circle,#fff 0 1.1px,transparent 1.7px),radial-gradient(circle,#fff 0 .9px,transparent 1.5px),radial-gradient(circle,#ffe9a8 0 1.3px,transparent 2px);
  background-size:37px 41px,53px 47px,71px 67px;background-position:5px 9px,21px 30px,40px 12px;
  -webkit-mask:radial-gradient(circle at var(--mx) var(--my),#000 0,rgba(0,0,0,.35) 30%,transparent 58%);mask:radial-gradient(circle at var(--mx) var(--my),#000 0,rgba(0,0,0,.35) 30%,transparent 58%)}
.tc .glare{mix-blend-mode:overlay;background:radial-gradient(circle at var(--mx) var(--my),rgba(255,255,255,.5),rgba(255,255,255,.06) 40%,rgba(0,0,0,.18) 95%)}
/* N：箔なし（照り返しだけ） */
.tc.rN .foil,.tc.rN .tex,.tc.rN .spark{display:none}
.tc.rN .glare{opacity:.5}
/* UR：箔を強く、粒を全面に、金の後光 */
.tc.rUR{box-shadow:0 22px 34px rgba(20,8,50,.5),0 0 0 1px rgba(255,240,180,.6),0 0 46px 6px rgba(255,214,90,.75)}
.tc.rUR .foil{opacity:.5}
.tc.rUR .tex{opacity:.42}
.tc.rUR .spark{-webkit-mask:radial-gradient(circle at var(--mx) var(--my),#000 0,rgba(0,0,0,.6) 45%,rgba(0,0,0,.25) 100%);mask:radial-gradient(circle at var(--mx) var(--my),#000 0,rgba(0,0,0,.6) 45%,rgba(0,0,0,.25) 100%)}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function rr(g, x, y, w, h, r){ g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fit(g, text, maxW, size, font, weight){ do { g.font = (weight || '900') + ' ' + size + 'px ' + font; size -= 2; } while (g.measureText(text).width > maxW && size > 14); return size + 2; }
  function wrap(g, text, maxW, maxLines){
    const out = []; let line = '';
    for (const ch of text){ if (g.measureText(line + ch).width > maxW){ out.push(line); line = ch; if (out.length === maxLines) break; } else line += ch; }
    if (out.length < maxLines && line) out.push(line);
    return out;
  }
  function stroked(g, text, x, y, fill, lw, sc){ g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = sc || 'rgba(10,8,28,.85)'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); }
  // 面取りした立体文字：奥行き→濃いフチ→面のグラデ→上半分のハイライト→細い明るいフチ
  const FACE = {
    gold:   { face: ['#fffbd6', '#ffe066', '#ffb300', '#ff8a00', '#ffe98a'], side: '#7a4300', edge: '#2a1400', rim: 'rgba(255,255,255,.9)' },
    silver: { face: ['#ffffff', '#e8eeff', '#a9b8e6', '#7d8fd0', '#f4f7ff'], side: '#3a4170', edge: '#12142e', rim: 'rgba(255,255,255,.95)' },
    red:    { face: ['#fff1e8', '#ffd24a', '#ff7a1a', '#ff2d3d', '#ffc2a8'], side: '#7a0b12', edge: '#2a0306', rim: 'rgba(255,255,255,.9)' },
  };
  function bevel(g, text, x, y, size, style, depth){
    const f = FACE[style] || FACE.silver; depth = depth == null ? Math.max(3, Math.round(size * 0.11)) : depth;
    g.save(); g.lineJoin = 'round';
    const lw = Math.max(5, size * 0.16);
    for (let k = depth; k >= 1; k--){ g.lineWidth = lw; g.strokeStyle = f.edge; g.strokeText(text, x + k * 0.55, y + k); g.fillStyle = f.side; g.fillText(text, x + k * 0.55, y + k); }
    g.lineWidth = lw; g.strokeStyle = f.edge; g.strokeText(text, x, y);
    const gd = g.createLinearGradient(0, y - size * 0.86, 0, y + size * 0.1);
    gd.addColorStop(0, f.face[0]); gd.addColorStop(0.36, f.face[1]); gd.addColorStop(0.5, f.face[2]); gd.addColorStop(0.56, f.face[3]); gd.addColorStop(1, f.face[4]);
    g.fillStyle = gd; g.fillText(text, x, y);
    g.lineWidth = Math.max(1.2, size * 0.028); g.strokeStyle = f.rim; g.strokeText(text, x, y - 0.5);
    g.restore();
  }
  // 絵を敷く位置（全面絵）。切り抜きのキャラも同じ位置に重ねるために使う
  function artRect(im, scale){ const s = Math.max(W / im.width, H / im.height) * (scale || 1), w = im.width * s, h = im.height * s; return [(W - w) / 2, (H - h) * 0.3, w, h]; }
  function mix(hex, t){ const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; const f = v => Math.round(v + (255 - v) * t); return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')'; }
  const MARK = { N: '★  N', R: '★★  R', UR: '★★★  UR' };
  const numText = d => { const sec = d.rar === 'UR'; return String(sec ? d.total + d.no : d.no).padStart(3, '0') + '/' + String(d.total).padStart(3, '0'); };

  // 特性・ワザ・数値・台詞（下半分。明るい紙の上（N）と、絵の上（R・UR）で色だけ変える）
  function body(g, d, y0, dark){
    const c1 = dark ? '#fff' : INK, c2 = dark ? '#e9e6f7' : '#3d3856', line = dark ? 'rgba(255,255,255,.28)' : 'rgba(22,18,43,.18)';
    let y = y0; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#e5263f'; rr(g, 40, y - 30, 82, 38, 9); g.fill();
    g.font = '900 22px ' + BF; g.fillStyle = '#fff'; g.fillText('特性', 59, y - 3);
    g.font = '900 32px ' + BF; g.fillStyle = c1; g.fillText(d.ability[0], 136, y);
    g.font = '700 23px ' + BF; g.fillStyle = c2;
    wrap(g, d.ability[1], 676, 2).forEach((ln, i) => g.fillText(ln, 40, y + 44 + i * 32));
    g.fillStyle = line; g.fillRect(40, y + 90, 676, 2);
    y = y0 + 150;
    [['♠', '#1d1b2e'], ['♥', '#e5263f']].forEach((c, i) => { g.beginPath(); g.arc(60 + i * 46, y - 14, 20, 0, 6.29); g.fillStyle = c[1]; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.font = '26px serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(c[0] + '︎', 60 + i * 46, y - 5); });
    g.textAlign = 'left'; fit(g, d.move[0], 400, 38, BF); g.fillStyle = c1; g.fillText(d.move[0], 138, y);
    g.textAlign = 'right'; g.font = '400 60px ' + DF;
    if (dark) bevel(g, String(d.move[1]), 716, y + 4, 60, d.rar === 'UR' ? 'gold' : 'red'); else { g.fillStyle = '#e5263f'; g.fillText(String(d.move[1]), 716, y + 4); }
    y = y0 + 182; const cw = 160, gap = 12;
    d.stats.forEach((s, i) => {
      const x = 40 + i * (cw + gap);
      g.fillStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(22,18,43,.07)'; rr(g, x, y, cw, 46, 12); g.fill(); g.strokeStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(22,18,43,.25)'; g.lineWidth = 1.5; g.stroke();
      g.textAlign = 'left'; g.font = '900 20px ' + BF; g.fillStyle = c1; g.fillText(s[0], x + 12, y + 31);
      g.textAlign = 'right'; g.font = '400 24px ' + DF; g.fillStyle = c1; g.fillText(String(s[1]), x + cw - 12, y + 33);
    });
    g.textAlign = 'center'; g.font = 'italic 700 21px ' + BF; g.fillStyle = c2; g.fillText('「' + d.flavor + '」', W / 2, y0 + 270);
  }
  function art(g, d, x, y, w, h, focus){
    if (d.art){ const s = Math.max(w / d.art.width, h / d.art.height), aw = d.art.width * s, ah = d.art.height * s; g.drawImage(d.art, x + (w - aw) / 2, y + (h - ah) * focus, aw, ah); }
    else { const bg = g.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, '#2a1b6b'); bg.addColorStop(1, d.col); g.fillStyle = bg; g.fillRect(x, y, w, h); }
  }

  // 全面絵の上の段（札・名前・TYPE）。最高レアで飛び出す絵があるときは、絵より手前の別の層に描く
  function header(g, d, rar){
    g.textBaseline = 'alphabetic';
    g.font = '900 22px ' + BF; const tw = g.measureText(d.tag).width + 34;
    g.fillStyle = d.col; rr(g, 40, 40, tw, 38, 19); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(d.tag, 57, 67);
    const ns = fit(g, d.name, 430, 60, DF, '400'); g.textAlign = 'left'; bevel(g, d.name, 40, 142, ns, rar === 'UR' ? 'gold' : 'silver');
    g.textAlign = 'right'; g.font = '900 17px ' + BF; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('T Y P E', 714, 64);
    g.font = 'italic 400 68px ' + DF; bevel(g, d.code, 716, 136, 68, rar === 'UR' ? 'gold' : 'silver');
  }
  function drawTop(cv, d){ cv.width = W; cv.height = H; const g = cv.getContext('2d'); header(g, d, 'UR'); return cv; }
  // d = { rar:'N'|'R'|'UR', code, name, tag, col, ability:[名前, 説明], move:[名前, 数値], stats:[[ラベル, 数値]×4], flavor, no, total, art(Image|null), game }
  function draw(cv, d){
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), rar = d.rar || 'R';
    g.save(); rr(g, 0, 0, W, H, 36); g.clip(); g.textBaseline = 'alphabetic';
    if (rar === 'N'){
      // 枠つき：色の台紙＋絵の窓＋明るい紙
      const fr = g.createLinearGradient(0, 0, W, H); fr.addColorStop(0, mix(d.col, 0.45)); fr.addColorStop(1, mix(d.col, 0.15)); g.fillStyle = fr; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.12; g.strokeStyle = '#fff'; g.lineWidth = 10; for (let i = -H; i < W; i += 44){ g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); } g.globalAlpha = 1;
      g.font = '900 20px ' + BF; const tw = g.measureText(d.tag).width + 30;
      g.fillStyle = INK; rr(g, 40, 34, tw, 34, 17); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(d.tag, 55, 58);
      fit(g, d.name, 430, 50, BF); g.fillStyle = INK; g.fillText(d.name, 40, 118);
      g.textAlign = 'right'; g.font = '900 16px ' + BF; g.fillStyle = INK; g.fillText('T Y P E', 714, 56);
      g.font = 'italic 400 56px ' + DF; g.fillStyle = INK; g.fillText(d.code, 716, 118);
      g.save(); rr(g, 40, 136, 676, 464, 18); g.clip(); art(g, d, 40, 136, 676, 464, 0.22); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 8; rr(g, 40, 136, 676, 464, 18); g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; rr(g, 35, 131, 686, 474, 22); g.stroke();
      g.fillStyle = '#fffaf0'; rr(g, 26, 622, 704, 376, 20); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
      body(g, d, 682, false);
      g.font = '900 16px ' + BF; g.textAlign = 'left'; g.fillStyle = INK; g.fillText(d.game || '', 40, 1030);
      g.textAlign = 'right'; g.font = '900 18px ' + BF; g.fillText(numText(d) + '  ' + MARK.N, 716, 1030);
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 8; rr(g, 4, 4, W - 8, H - 8, 33); g.stroke();
      return cv;
    }
    // 全面絵（R・UR）
    art(g, d, 0, 0, W, H, 0.3);
    let sc = g.createLinearGradient(0, 0, 0, 230); sc.addColorStop(0, 'rgba(10,8,28,.82)'); sc.addColorStop(1, 'rgba(10,8,28,0)'); g.fillStyle = sc; g.fillRect(0, 0, W, 230);
    sc = g.createLinearGradient(0, 600, 0, H); sc.addColorStop(0, 'rgba(10,8,28,0)'); sc.addColorStop(0.3, 'rgba(10,8,28,.8)'); sc.addColorStop(1, 'rgba(10,8,28,.94)'); g.fillStyle = sc; g.fillRect(0, 600, W, H - 600);
    if (!(rar === 'UR' && d.pop)) header(g, d, rar);
    body(g, d, 716, true);
    g.font = '900 16px ' + BF; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(d.game || '', 40, 1026);
    g.textAlign = 'right'; g.fillStyle = '#ffe227'; g.font = '900 18px ' + BF; g.fillText(numText(d) + '  ' + MARK[rar], 716, 1026);
    g.restore();
    const bd = g.createLinearGradient(0, 0, W, H);
    (rar === 'UR' ? ['#fff6c2', '#ffc21a', '#a86a00', '#ffe98a', '#ffb000', '#fff6c2'] : ['#ffffff', '#b9c6ff', '#ffe9a8', '#ffc6ee', '#b8f1ff', '#ffffff']).forEach((c, i) => bd.addColorStop(i / 5, c));
    g.strokeStyle = bd; g.lineWidth = rar === 'UR' ? 22 : 18; rr(g, 9, 9, W - 18, H - 18, 30); g.stroke();
    g.strokeStyle = rar === 'UR' ? 'rgba(60,30,0,.85)' : 'rgba(10,8,28,.7)'; g.lineWidth = 2; rr(g, 20, 20, W - 40, H - 40, 22); g.stroke();
    if (rar === 'UR'){ g.strokeStyle = 'rgba(255,246,194,.9)'; g.lineWidth = 2; rr(g, 26, 26, W - 52, H - 52, 18); g.stroke(); }
    cv._d = d;
    return cv;
  }

  function mount(el, d){
    el.classList.add('tc'); el.classList.remove('rN', 'rR', 'rUR'); el.classList.add('r' + (d.rar || 'R')); el.innerHTML = '';
    const cv = document.createElement('canvas'); draw(cv, d); cv._rar = d.rar || 'R';
    const inner = document.createElement('div'); inner.className = 'tcin'; inner.appendChild(cv); el.appendChild(inner);
    ['foil', 'tex', 'spark', 'glare'].forEach(c => { const i = document.createElement('i'); i.className = c; inner.appendChild(i); });
    if (d.rar === 'UR' && d.pop && d.art){
      const r = artRect(d.art, 1.06), pi = document.createElement('img'); pi.className = 'pop'; pi.src = d.pop.src; pi.alt = '';
      pi.style.cssText = 'left:' + (r[0] / W * 100) + '%;top:' + (r[1] / H * 100) + '%;width:' + (r[2] / W * 100) + '%;height:' + (r[3] / H * 100) + '%';
      el.appendChild(pi);
      const tp = document.createElement('canvas'); tp.className = 'top'; drawTop(tp, d); el.appendChild(tp);
    }
    if (!el._tilt){
      el._tilt = true;
      const set = (x, y) => { el.classList.add('hand'); el.style.setProperty('--mx', (x * 100) + '%'); el.style.setProperty('--my', (y * 100) + '%'); el.style.setProperty('--cry', ((x - 0.5) * 30) + 'deg'); el.style.setProperty('--crx', ((0.5 - y) * 22) + 'deg'); };
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); set(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); });
      const back = () => { el.classList.remove('hand'); ['--mx', '--my', '--cry', '--crx'].forEach(k => el.style.removeProperty(k)); };
      el.addEventListener('pointerleave', back); el.addEventListener('pointerup', back); el.addEventListener('pointercancel', back);
    }
    return cv;
  }
  // 保存・投稿用：箔を焼き込んだ画像にする（N は箔なし）
  function baked(cv){
    const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d');
    g.drawImage(cv, 0, 0);
    if (cv._rar === 'N') return o;
    g.save(); rr(g, 0, 0, W, H, 36); g.clip();
    const f = g.createLinearGradient(0, H, W, 0); ['#ff3366', '#ffb347', '#fff36b', '#5dff9a', '#5fd4ff', '#8f7bff', '#ff5fd1'].forEach((c, i) => f.addColorStop(i / 6, c));
    g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = cv._rar === 'UR' ? 0.34 : 0.22; g.fillStyle = f; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.5; const gl = g.createRadialGradient(W * 0.3, H * 0.22, 0, W * 0.3, H * 0.22, H * 0.7); gl.addColorStop(0, 'rgba(255,255,255,.8)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.restore();
    const d = cv._d;
    if (cv._rar === 'UR' && d && d.pop && d.art){
      const r = artRect(d.art, 1.06), t = document.createElement('canvas'); t.width = W; t.height = H; const tg = t.getContext('2d');
      tg.drawImage(d.pop, r[0], r[1], r[2], r[3]);
      tg.globalCompositeOperation = 'destination-in'; const m = tg.createLinearGradient(0, 0, 0, H); m.addColorStop(0, '#000'); m.addColorStop(0.52, '#000'); m.addColorStop(0.66, 'rgba(0,0,0,0)'); tg.fillStyle = m; tg.fillRect(0, 0, W, H);
      g.save(); g.shadowColor = 'rgba(10,6,30,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 10; g.drawImage(t, 0, 0); g.restore();
      header(g, d, 'UR');
    }
    return o;
  }
  window.PCard = { W, H, draw, mount, baked };
})();

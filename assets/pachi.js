/* 2つのゲームで共通の音（全部その場で合成。音声ファイルなし）。
   ?mute=1 で無音。無音でも window.__sndLog に鳴らした名前を記録する（確かめ用）。 */
(function(){
  const MUTE = new URLSearchParams(location.search).get('mute') === '1';
  let on = !MUTE, ac = null, out = null, bgmGain = null;
  const log = window.__sndLog = [];
  function ctx(){
    if (MUTE || !on) return null;
    if (!ac){
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.release.value = 0.2;
        out = ac.createGain(); out.gain.value = 0.9; out.connect(comp).connect(ac.destination);
        bgmGain = ac.createGain(); bgmGain.gain.value = 0.5; bgmGain.connect(out);
      } catch(e){ return null; }
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // 1音。f2 があれば高さをすべらせる。vib は震え（Hz）
  function tone(f, d, type, vol, when, f2, dest, vib){
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    if (vib){ const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib; lg.gain.value = f * 0.04; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + 0.05); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest || out); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, vol, freq, when, q, dest){
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (when || 0), n = Math.max(1, Math.floor(a.sampleRate * d)), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = freq || 1500; fl.Q.value = q || 0.8; g.gain.value = vol || 0.2;
    s.connect(fl).connect(g).connect(dest || out); s.start(t);
  }
  const N = { C4:261.6, D4:293.7, E4:329.6, F4:349.2, G4:392, A4:440, B4:493.9, C5:523.3, D5:587.3, E5:659.3, F5:698.5, G5:784, A5:880, B5:987.8, C6:1046.5, D6:1174.7, E6:1318.5, G6:1568, C7:2093 };
  const mark = n => { log.push(n); if (log.length > 400) log.shift(); };

  const PS = {
    get muted(){ return MUTE; },
    get enabled(){ return on && !MUTE; },
    set(v){ on = !!v; mark(v ? 'on' : 'off'); if (!on) PS.bgmStop(); else ctx(); },
    unlock(){ ctx(); },
    // こまかい音
    tick(p){ mark('tick'); tone(1100 * (p || 1), 0.035, 'square', 0.035); },
    deal(i){ mark('deal'); noise(0.06, 0.16, 2800, (i || 0) * 0.05); },
    tap(){ mark('tap'); tone(660, 0.06, 'square', 0.06); noise(0.04, 0.1, 3500); },
    beat(){ mark('beat'); tone(72, 0.17, 'sine', 0.5, 0, 44); },
    // 「キュイン」：高くすべり上がる合図（当たりの予感）
    kyuin(when){
      mark('kyuin'); const w = when || 0;
      for (let k = 0; k < 2; k++){
        tone(900, 0.26, 'sine', 0.2, w + k * 0.2, 3700, null, 30);
        tone(1800, 0.26, 'square', 0.035, w + k * 0.2, 7400);
      }
      [N.C6, N.E6, N.G6, N.C7, N.G6, N.C7].forEach((f, i) => tone(f, 0.09, 'triangle', 0.09, w + 0.42 + i * 0.05));
    },
    // 予告（1=白→青、2=金、3=虹）
    yokoku(lv){
      mark('yokoku' + lv);
      const base = [0, N.C5, N.E5, N.G5][lv] || N.C5;
      tone(60, 0.25, 'sine', 0.45, 0, 38); noise(0.1, 0.18, 2200);
      [1, 1.26, 1.5, 2].forEach((m, i) => tone(base * m, 0.14, 'square', 0.07, i * 0.05));
      tone(base * 2, 0.4, 'triangle', 0.12, 0.2);
      if (lv >= 3) PS.kyuin(0.25);
    },
    // リーチ：2音の警報
    reach(){
      mark('reach');
      for (let i = 0; i < 8; i++) tone(i % 2 ? 660 : 990, 0.11, 'square', 0.08, i * 0.115);
      tone(55, 1.0, 'sawtooth', 0.12, 0, 110);
    },
    // 激アツ：低音の落下＋警報＋キュイン
    gekiatsu(){
      mark('gekiatsu');
      tone(160, 0.5, 'sawtooth', 0.22, 0, 40); noise(0.5, 0.35, 300);
      for (let i = 0; i < 6; i++) tone(i % 2 ? 1320 : 1760, 0.07, 'square', 0.08, 0.12 + i * 0.075);
      PS.kyuin(0.6);
    },
    // 予告の色の格上げ（1青→2緑→3赤→4金→5虹）
    tier(t){
      mark('tier' + t); const f = [0, N.C5, N.D5, N.E5, N.G5, N.C6][t] || N.C5;
      tone(58, 0.22, 'sine', 0.45, 0, 38); noise(0.08, 0.16, 2400);
      tone(f, 0.12, 'square', 0.08); tone(f * 1.5, 0.12, 'square', 0.07, 0.06); tone(f * 2, 0.3, 'triangle', 0.11, 0.12);
      if (t >= 5) PS.kyuin(0.2);
    },
    // 擬似連の「継続」
    keizoku(n){ mark('keizoku' + n); tone(70, 0.3, 'sine', 0.55, 0, 40); noise(0.2, 0.3, 700); [N.G5, N.C6, N.E6].forEach((f, i) => tone(f * (1 + (n - 1) * 0.12), 0.13, 'square', 0.09, 0.08 + i * 0.08)); },
    // 群予告：大勢が走り抜ける
    gun(){ mark('gun'); tone(200, 0.9, 'sawtooth', 0.06, 0, 1400); for (let i = 0; i < 26; i++){ noise(0.03, 0.14, 1500 + Math.random() * 4000, i * 0.032); tone(880 + Math.random() * 1200, 0.04, 'square', 0.03, i * 0.032); } },
    // 全回転
    zenkaiten(d){ mark('zenkaiten'); d = d || 1.1; tone(220, d, 'sawtooth', 0.08, 0, 1760); for (let i = 0; i < d / 0.05; i++) tone(1200 + (i % 4) * 200, 0.03, 'square', 0.035, i * 0.05); },
    stop(i){ mark('stop'); tone(55, 0.3, 'sine', 0.6, 0, 35); tone(440 * Math.pow(1.26, i || 0), 0.22, 'square', 0.1); noise(0.12, 0.2, 1800); },
    // パックが落ちてくる／破る
    packIn(){ mark('packIn'); tone(90, 0.25, 'sine', 0.6, 0, 42); noise(0.14, 0.3, 700); noise(0.08, 0.15, 5000, 0.02); },
    rip(){ mark('rip'); noise(0.5, 0.5, 5200, 0, 0.6); noise(0.35, 0.3, 2400, 0.05); tone(300, 0.45, 'sawtooth', 0.07, 0, 2600); tone(80, 0.4, 'sine', 0.55, 0.3, 36); },
    // ドーン：板がぶつかる一撃
    don(){ mark('don'); tone(95, 0.7, 'sine', 0.9, 0, 28); tone(48, 0.8, 'sine', 0.7); noise(0.5, 0.6, 320); noise(0.3, 0.35, 5200); tone(1400, 0.12, 'square', 0.06, 0, 300); },
    cutin(){ mark('cutin'); noise(0.3, 0.25, 4500); tone(300, 0.28, 'square', 0.06, 0, 1500); tone(80, 0.3, 'sine', 0.4, 0, 45); },
    dark(){ mark('dark'); tone(62, 1.0, 'sine', 0.4, 0, 40); noise(0.9, 0.12, 140); tone(31, 1.0, 'sine', 0.3); },
    // ため：だんだん速くなる連打＋上がる音
    charge(d){
      mark('charge'); d = d || 1.2;
      tone(140, d, 'sawtooth', 0.07, 0, 1600);
      let t = 0, gap = 0.16; while (t < d){ noise(0.04, 0.16, 1200 + t / d * 3000, t); t += gap; gap = Math.max(0.035, gap * 0.86); }
    },
    push(){ mark('push'); tone(120, 0.18, 'sine', 0.6, 0, 50); noise(0.12, 0.3, 900); tone(440, 0.5, 'sawtooth', 0.06, 0.03, 2600); },
    pushWait(){ mark('pushWait'); for (let i = 0; i < 4; i++) tone(i % 2 ? 1175 : 880, 0.09, 'square', 0.06, i * 0.1); },
    // 確定：虹の一発。上がり切る音階＋和音
    kakutei(){
      mark('kakutei');
      tone(110, 1.0, 'sine', 0.7, 0, 30); noise(0.8, 0.45, 400); noise(0.5, 0.25, 6000);
      const sc = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6, N.G6, N.C7];
      sc.forEach((f, i) => { tone(f, 0.12, 'square', 0.07, 0.05 + i * 0.045); tone(f * 2, 0.1, 'sine', 0.04, 0.05 + i * 0.045); });
      [N.C5, N.E5, N.G5, N.C6, N.E6].forEach(f => tone(f, 1.3, 'triangle', 0.09, 0.55));
      for (let i = 0; i < 14; i++) tone(N.C7 * (i % 2 ? 1.5 : 1), 0.06, 'sine', 0.05, 0.6 + i * 0.07);
    },
    // 勝ちの曲（連勝が伸びるほど長く派手に）
    fanfare(lv){
      mark('fanfare' + (lv || 1)); lv = lv || 1;
      const mel = [[N.G5, 0], [N.G5, 0.12], [N.G5, 0.24], [N.C6, 0.36], [N.E6, 0.6], [N.G6, 0.72]];
      mel.forEach(m => { tone(m[0], 0.2, 'square', 0.085, m[1]); tone(m[0] / 2, 0.2, 'triangle', 0.08, m[1]); });
      [N.C5, N.E5, N.G5].forEach(f => tone(f, 0.7, 'triangle', 0.07, 0.72));
      tone(65, 0.3, 'sine', 0.5, 0, 40); noise(0.12, 0.2, 5000, 0.36); noise(0.2, 0.25, 5000, 0.72);
      if (lv >= 3){ for (let i = 0; i < 10; i++) tone(N.C7 * (i % 2 ? 1.26 : 1), 0.07, 'sine', 0.06, 0.95 + i * 0.06); }
      if (lv >= 5) PS.kyuin(1.1);
      PS.coins(Math.min(14, 4 + lv * 2), 0.5);
    },
    coins(n, when){ mark('coins'); for (let i = 0; i < (n || 6); i++){ tone(1976, 0.05, 'square', 0.05, (when || 0) + i * 0.06); tone(2637, 0.12, 'square', 0.05, (when || 0) + i * 0.06 + 0.04); } },
    // 負け：下がっていく音＋どすん
    lose(){
      mark('lose');
      [N.G5, N.E5, N.C5, N.G4].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.09, i * 0.2, f * 0.94));
      tone(196, 1.0, 'sawtooth', 0.1, 0.8, 49); tone(60, 0.7, 'sine', 0.6, 0.8, 30); noise(0.5, 0.35, 180, 0.8);
    },
    choose(kind){
      mark('choose' + kind);
      if (kind === 'A'){ tone(90, 0.35, 'sine', 0.6, 0, 40); noise(0.35, 0.3, 900); [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => tone(f, 0.16, 'square', 0.08, 0.04 + i * 0.05)); tone(900, 0.2, 'sine', 0.12, 0.3, 3200, null, 30); }
      else if (kind === 'C'){ tone(N.E5, 0.09, 'triangle', 0.14); tone(N.B5, 0.16, 'triangle', 0.14, 0.07); noise(0.05, 0.1, 3000); }
      else { tone(240, 0.2, 'sawtooth', 0.09, 0, 90); noise(0.15, 0.12, 500); }
    },
    // 遊んでいる間の曲（短い繰り返し）
    _bgm: null,
    bgmStart(){
      if (PS._bgm) return; mark('bgmStart');
      const a = ctx(); if (!a){ PS._bgm = { off: true }; return; }
      const step = 60 / 148 / 4, chords = [[N.C4, N.E4, N.G4], [N.A4 / 2, N.C4, N.E4], [N.F4 / 2, N.A4 / 2, N.C4], [N.G4 / 2, N.B4 / 2, N.D4]];
      let next = a.currentTime + 0.06, i = 0;
      const sched = () => {
        while (next < a.currentTime + 0.3){
          const bar = Math.floor(i / 16) % 4, s = i % 16, ch = chords[bar], w = next - a.currentTime;
          if (s % 4 === 0 || s === 6 || s === 14) tone(ch[0] / 2, 0.16, 'triangle', 0.16, w, null, bgmGain);
          tone(ch[[0, 1, 2, 1][s % 4]] * 2, 0.09, 'square', 0.035, w, null, bgmGain);
          if (s % 2 === 0) noise(0.025, s % 4 === 2 ? 0.07 : 0.035, 7000, w, 1, bgmGain);
          if (s === 4 || s === 12) noise(0.07, 0.1, 1800, w, 1, bgmGain);
          next += step; i++;
        }
      };
      sched(); PS._bgm = { id: setInterval(sched, 90) };
    },
    bgmStop(){ if (!PS._bgm) return; mark('bgmStop'); if (PS._bgm.id) clearInterval(PS._bgm.id); PS._bgm = null; },
  };
  window.PS = PS;
  // 最初の操作で音の出口を開ける
  const first = () => { ctx(); removeEventListener('pointerdown', first, true); };
  addEventListener('pointerdown', first, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) PS.bgmStop(); });
})();

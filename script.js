/* ============================================================
   Material Design 3 主页 — 交互脚本 v2
   新功能：
     - 平台检测：PC 默认 Windows 蓝，手机默认当前主色
     - 主题自动模式（跟随系统亮/暗），手动切换可选
     - 调色盘弹出：预制 18 色 + HTML5 color picker + 图片取色
     - 项目 "未完成" 标记（无描述 或 无 release）
     - 隐藏下载入口 + 防爬（download.html 独立页）
     - 快捷链接下拉菜单
   ============================================================ */

(() => {
  'use strict';

  // ---------- 配置 ----------
  const GITHUB_USER = 'cmh0625';
  const TYPEWRITER_PHRASES = [
    '圣诞快乐，Merry Christmas 🎄',
    '愿这个冬天有雪、有光、有惊喜',
    '把心愿挂上圣诞树',
    '用 Material 3 送上圣诞祝福 ✨'
  ];
  const CONTACT_EMAIL = 'cmh110625@outlook.com';

  // 预制调色盘（仿照截图，风格统一）
  // 两行，每行 9 色
  const PRESET_COLORS = [
    '#E53935', '#EC407A', '#F06292', '#4FC3F7', '#EF9A9A', '#FFB74D', '#BCAAA4', '#81C784', '#81D4FA',
    '#7E57C2', '#5C6BC0', '#2E7D32', '#6D4C41', '#8D6E63', '#00796B', '#C62828', '#3949AB', '#546E7A',
  ];

  // 平台默认种子色：
  //   本分支为「2026 圣诞限定」，统一使用新年红 #C62828
  //   （CSS 默认色板已同步为红金，这里保证重置/无缓存时仍保持主题色）
  function detectDefaultSeed() {
    return '#C62828';
  }

  // ---------- 状态 ----------
  let themeMode = 'auto';     // 'auto' | 'light' | 'dark'
  let dynamicSeed = null;

  // ============================================================
  // 2026 圣诞限定 · 烟花音效（WebAudio 合成，无需音频文件）
  // ============================================================
  const nyAudio = (() => {
    let ctx = null;
    let enabled = true;

    function ensure() {
      if (!enabled) return null;
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
      } catch (e) { return null; }
    }

    // 首次用户交互时解锁音频（浏览器自动播放策略）
    function unlock() { ensure(); }

    // 发射："咻" —— 短促上扬
    function launch() {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, t);
      osc.frequency.exponentialRampToValueAtTime(1200, t + 0.18);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    // 爆炸："嘭" —— 低频冲击 + 噪声
    function explode() {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;

      const osc = ac.createOscillator();
      const g1 = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.25);
      g1.gain.setValueAtTime(0.28, t);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(g1).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.36);

      const dur = 0.22;
      const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      const g2 = ac.createGain();
      g2.gain.setValueAtTime(0.16, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(600, t + dur);
      noise.connect(lp).connect(g2).connect(ac.destination);
      noise.start(t);
      noise.stop(t + dur);
    }

    // 零点钟声：C-E-G-C 上行
    function chime() {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const tt = t + i * 0.28;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, tt);
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(0.24, tt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 1.2);
        osc.connect(g).connect(ac.destination);
        osc.start(tt);
        osc.stop(tt + 1.25);
      });
    }

    function setEnabled(v) {
      enabled = !!v;
      if (enabled) ensure();
      return enabled;
    }
    function isEnabled() { return enabled; }

    return { unlock, launch, explode, chime, setEnabled, isEnabled };
  })();

  // 新年祝福语
  const XMAS_BLESSINGS = [
    '圣诞快乐', 'Merry Christmas', '万事如意', '平安喜乐',
    '所愿皆成真', '好运连连', '岁岁欢喜', '温暖如初',
    '心想事成', '幸福满格', '星光相伴', '惊喜不断',
    '愿你被世界温柔以待', '日日有光', '年年有你', '温暖过冬'
  ];

  // ============================================================
  // 1. 主题系统（支持 auto）
  // ============================================================
  function initTheme() {
    const saved = localStorage.getItem('m3-theme-mode');
    if (saved === 'auto' || saved === 'light' || saved === 'dark') {
      themeMode = saved;
    }
    applyTheme();

    // 系统主题变化时 auto 模式自动跟随
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  }

  function applyTheme() {
    let isDark;
    if (themeMode === 'auto') {
      isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-auto', 'true');
    } else {
      isDark = themeMode === 'dark';
      document.documentElement.removeAttribute('data-auto');
    }
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme-mode', themeMode);
    updateThemeButtonUI();
  }

  function updateThemeButtonUI() {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.title = themeMode === 'auto'
      ? '自动模式（跟随系统）'
      : themeMode === 'dark' ? '暗色模式' : '亮色模式';
    // 长按进入自动模式
  }

  // 点击：auto → dark → light → auto 循环
  function cycleTheme() {
    const next = themeMode === 'auto' ? 'dark'
              : themeMode === 'dark' ? 'light'
              : 'auto';
    themeMode = next;
    localStorage.setItem('m3-theme-mode', next);
    applyTheme();

    const label = next === 'auto' ? '自动模式'
                : next === 'dark' ? '暗色模式' : '亮色模式';
    showSnackbar(`已切换到${label}`);
  }

  // 长按（500ms）切回自动
  let themePressTimer = null;
  function themeTogglePressStart() {
    themePressTimer = setTimeout(() => {
      if (themeMode !== 'auto') {
        themeMode = 'auto';
        localStorage.setItem('m3-theme-mode', 'auto');
        applyTheme();
        showSnackbar('已恢复自动模式');
      }
      themePressTimer = null;
    }, 600);
  }
  function themeTogglePressEnd() {
    if (themePressTimer) { clearTimeout(themePressTimer); themePressTimer = null; }
  }

  // ============================================================
  // 2. 颜色工具 & M3 色板生成（核心）
  // ============================================================

  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgbToHex({ r, g, b }) {
    const c = x => { const s = Math.round(x).toString(16); return s.length < 2 ? '0' + s : s; };
    return '#' + c(r) + c(g) + c(b);
  }
  function rgbToHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = 0; s = 0; }
    else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s, l };
  }
  function hslToRgb({ h, s, l }) {
    h /= 360;
    if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1/6) return p + (q - p) * 6 * t;
      if (t < 1/2) return q;
      if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: hue2rgb(p, q, h + 1/3) * 255,
      g: hue2rgb(p, q, h) * 255,
      b: hue2rgb(p, q, h - 1/3) * 255,
    };
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  function onColorOf(hex) {
    return relativeLuminance(hex) > 0.5 ? '#1D1B20' : '#FFFFFF';
  }
  function mix(a, b, ratio = 0.5) {
    const ar = hexToRgb(a), br = hexToRgb(b);
    return rgbToHex({
      r: ar.r + (br.r - ar.r) * ratio,
      g: ar.g + (br.g - ar.g) * ratio,
      b: ar.b + (br.b - ar.b) * ratio,
    });
  }

  /**
   * 从种子色生成 M3 完整 color tokens（HSL 近似）
   * 色相分配：primary = seed色相, secondary = seed + 20°, tertiary = seed - 60°
   */
  function generateM3Palette(seed) {
    const seedHsl = rgbToHsl(hexToRgb(seed));
    const h0 = seedHsl.h;
    const sat = Math.max(0.35, seedHsl.s);

    const primaryHue   = h0;
    const secondaryHue = (h0 + 20 + 360) % 360;
    const tertiaryHue  = (h0 - 60 + 360) % 360;

    // light tokens
    function lightTone(hue, isPrimary = true) {
      const mainSat = isPrimary ? sat : Math.max(0.25, sat - 0.1);
      return {
        color:     rgbToHex(hslToRgb({ h: hue, s: mainSat,             l: isPrimary ? 0.52 : 0.50 })),
        container: rgbToHex(hslToRgb({ h: hue, s: Math.min(1, sat+0.05), l: 0.90 })),
      };
    }
    // dark tokens
    function darkTone(hue, isPrimary = true) {
      const mainSat = isPrimary ? Math.max(0.25, sat - 0.05) : Math.max(0.2, sat - 0.15);
      return {
        color:     rgbToHex(hslToRgb({ h: hue, s: mainSat,             l: 0.80 })),
        container: rgbToHex(hslToRgb({ h: hue, s: Math.min(1, sat+0.1), l: 0.30 })),
      };
    }

    const lightP = {
      primary:   lightTone(primaryHue, true),
      secondary: lightTone(secondaryHue, false),
      tertiary:  lightTone(tertiaryHue, false),
    };
    const darkP = {
      primary:   darkTone(primaryHue, true),
      secondary: darkTone(secondaryHue, false),
      tertiary:  darkTone(tertiaryHue, false),
    };

    function onOfContainer(hex) {
      return relativeLuminance(hex) > 0.5 ? '#1D1B20' : '#FFFFFF';
    }

    // Surface 从主色派生，带微弱主色色相
    const makeSurfaceLight = () => {
      const s1 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.02, l: 0.985 }));
      const s2 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.955 }));
      const s3 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.915 }));
      const s4 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.880 }));
      return { s1, s2, s3, s4 };
    };
    const makeSurfaceDark = () => {
      const s1 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.085 }));
      const s2 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.04, l: 0.135 }));
      const s3 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.04, l: 0.185 }));
      const s4 = rgbToHex(hslToRgb({ h: primaryHue, s: 0.04, l: 0.220 }));
      return { s1, s2, s3, s4 };
    };
    const SL = makeSurfaceLight();
    const SD = makeSurfaceDark();

    return {
      light: {
        primary: lightP.primary.color,
        onPrimary: onColorOf(lightP.primary.color),
        primaryContainer: lightP.primary.container,
        onPrimaryContainer: onOfContainer(lightP.primary.container),
        secondary: lightP.secondary.color,
        onSecondary: onColorOf(lightP.secondary.color),
        secondaryContainer: lightP.secondary.container,
        onSecondaryContainer: onOfContainer(lightP.secondary.container),
        tertiary: lightP.tertiary.color,
        onTertiary: onColorOf(lightP.tertiary.color),
        tertiaryContainer: lightP.tertiary.container,
        onTertiaryContainer: onOfContainer(lightP.tertiary.container),
        surface: SL.s1, surfaceDim: mix(SL.s1, '#000000', 0.03),
        surfaceBright: SL.s1, surfaceContainerLowest: mix(SL.s1, '#FFFFFF', 0.6),
        surfaceContainerLow: mix(SL.s1, SL.s2, 0.5), surfaceContainer: SL.s2,
        surfaceContainerHigh: SL.s3, surfaceContainerHighest: SL.s4,
        onSurface: '#1D1B20', onSurfaceVariant: '#49454F',
        outline: '#79747E', outlineVariant: '#CAC4D0',
      },
      dark: {
        primary: darkP.primary.color,
        onPrimary: onColorOf(darkP.primary.color),
        primaryContainer: darkP.primary.container,
        onPrimaryContainer: onOfContainer(darkP.primary.container),
        secondary: darkP.secondary.color,
        onSecondary: onColorOf(darkP.secondary.color),
        secondaryContainer: darkP.secondary.container,
        onSecondaryContainer: onOfContainer(darkP.secondary.container),
        tertiary: darkP.tertiary.color,
        onTertiary: onColorOf(darkP.tertiary.color),
        tertiaryContainer: darkP.tertiary.container,
        onTertiaryContainer: onOfContainer(darkP.tertiary.container),
        surface: SD.s1, surfaceDim: SD.s1,
        surfaceBright: mix(SD.s1, '#FFFFFF', 0.12),
        surfaceContainerLowest: mix(SD.s1, '#000000', 0.15),
        surfaceContainerLow: SD.s2, surfaceContainer: mix(SD.s2, '#000000', 0.03),
        surfaceContainerHigh: SD.s3, surfaceContainerHighest: SD.s4,
        onSurface: '#E6E0E9', onSurfaceVariant: '#CAC4D0',
        outline: '#938F99', outlineVariant: '#49454F',
      },
    };
  }

  function applyPalette(seed) {
    const palette = generateM3Palette(seed);
    const keys = [
      'primary','onPrimary','primaryContainer','onPrimaryContainer',
      'secondary','onSecondary','secondaryContainer','onSecondaryContainer',
      'tertiary','onTertiary','tertiaryContainer','onTertiaryContainer',
      'surface','surfaceDim','surfaceBright','surfaceContainerLowest',
      'surfaceContainerLow','surfaceContainer','surfaceContainerHigh','surfaceContainerHighest',
      'onSurface','onSurfaceVariant','outline','outlineVariant',
    ];
    const vars = {
      primary: '--md-sys-color-primary',
      onPrimary: '--md-sys-color-on-primary',
      primaryContainer: '--md-sys-color-primary-container',
      onPrimaryContainer: '--md-sys-color-on-primary-container',
      secondary: '--md-sys-color-secondary',
      onSecondary: '--md-sys-color-on-secondary',
      secondaryContainer: '--md-sys-color-secondary-container',
      onSecondaryContainer: '--md-sys-color-on-secondary-container',
      tertiary: '--md-sys-color-tertiary',
      onTertiary: '--md-sys-color-on-tertiary',
      tertiaryContainer: '--md-sys-color-tertiary-container',
      onTertiaryContainer: '--md-sys-color-on-tertiary-container',
      surface: '--md-sys-color-surface',
      surfaceDim: '--md-sys-color-surface-dim',
      surfaceBright: '--md-sys-color-surface-bright',
      surfaceContainerLowest: '--md-sys-color-surface-container-lowest',
      surfaceContainerLow: '--md-sys-color-surface-container-low',
      surfaceContainer: '--md-sys-color-surface-container',
      surfaceContainerHigh: '--md-sys-color-surface-container-high',
      surfaceContainerHighest: '--md-sys-color-surface-container-highest',
      onSurface: '--md-sys-color-on-surface',
      onSurfaceVariant: '--md-sys-color-on-surface-variant',
      outline: '--md-sys-color-outline',
      outlineVariant: '--md-sys-color-outline-variant',
    };
    // light → :root, dark → <style id="dynamic-dark-palette">
    // light -> <style id="dynamic-light-palette"> :root { }
    // dark  -> <style id="dynamic-dark-palette"> [data-theme="dark"] { }
    // not using setProperty - inline style has higher priority than CSS selectors
    let lightEl = document.getElementById('dynamic-light-palette');
    if (!lightEl) { lightEl = document.createElement('style'); lightEl.id = 'dynamic-light-palette'; document.head.appendChild(lightEl); }
    lightEl.textContent = ':root {\n' + keys.map(k => vars[k] + ': ' + palette.light[k] + ';').join('\n') + '\n}';

    let darkEl = document.getElementById('dynamic-dark-palette');
    if (!darkEl) { darkEl = document.createElement('style'); darkEl.id = 'dynamic-dark-palette'; document.head.appendChild(darkEl); }
    darkEl.textContent = '[data-theme="dark"] {\n' + keys.map(k => vars[k] + ': ' + palette.dark[k] + ';').join('\n') + '\n}';
    // theme-color meta
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.light.primary);

    dynamicSeed = seed;
    localStorage.setItem('m3-seed', seed);
  }

  function resetPalette() {
    document.getElementById('dynamic-dark-palette')?.remove();
    document.getElementById('dynamic-light-palette')?.remove();
    const vars = Object.values({
      primary: '--md-sys-color-primary',
      onPrimary: '--md-sys-color-on-primary',
      primaryContainer: '--md-sys-color-primary-container',
      onPrimaryContainer: '--md-sys-color-on-primary-container',
      secondary: '--md-sys-color-secondary',
      onSecondary: '--md-sys-color-on-secondary',
      secondaryContainer: '--md-sys-color-secondary-container',
      onSecondaryContainer: '--md-sys-color-on-secondary-container',
      tertiary: '--md-sys-color-tertiary',
      onTertiary: '--md-sys-color-on-tertiary',
      tertiaryContainer: '--md-sys-color-tertiary-container',
      onTertiaryContainer: '--md-sys-color-on-tertiary-container',
      surface: '--md-sys-color-surface',
      surfaceDim: '--md-sys-color-surface-dim',
      surfaceBright: '--md-sys-color-surface-bright',
      surfaceContainerLowest: '--md-sys-color-surface-container-lowest',
      surfaceContainerLow: '--md-sys-color-surface-container-low',
      surfaceContainer: '--md-sys-color-surface-container',
      surfaceContainerHigh: '--md-sys-color-surface-container-high',
      surfaceContainerHighest: '--md-sys-color-surface-container-highest',
      onSurface: '--md-sys-color-on-surface',
      onSurfaceVariant: '--md-sys-color-on-surface-variant',
      outline: '--md-sys-color-outline',
      outlineVariant: '--md-sys-color-outline-variant',
    });
    vars.forEach(v => document.documentElement.style.removeProperty(v));
    dynamicSeed = null;
    localStorage.removeItem('m3-seed');
    document.getElementById('resetColorBtn').style.display = 'none';
    // 立刻应用平台默认色，不需要等刷新
    applyPalette(detectDefaultSeed());
    document.getElementById('resetColorBtn').style.display = 'none';  // applyPalette 内部会显示它，这里再 hide 一次
    showSnackbar('已恢复默认配色');
  }

  // ============================================================
  // 3. 图片取色
  // ============================================================
  async function extractColorFromImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 64;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        URL.revokeObjectURL(url);

        const samples = [];
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
          if (a < 128) continue;
          const L = (0.299*r + 0.587*g + 0.114*b) / 255;
          if (L < 0.1 || L > 0.9) continue;
          const hsl = rgbToHsl({r,g,b});
          if (hsl.s < 0.1) continue;
          samples.push({ r, g, b });
        }
        if (samples.length < 10) { reject(new Error('图片颜色太少，换一张试试')); return; }

        // 按色相分 36 桶
        const buckets = new Map();
        for (const p of samples) {
          const key = Math.round(rgbToHsl(p).h / 10);
          const cur = buckets.get(key);
          if (cur) { cur.r += p.r; cur.g += p.g; cur.b += p.b; cur.count++; }
          else buckets.set(key, { r: p.r, g: p.g, b: p.b, count: 1 });
        }
        let best = null;
        for (const v of buckets.values()) if (!best || v.count > best.count) best = v;
        resolve(rgbToHex({ r: best.r/best.count, g: best.g/best.count, b: best.b/best.count }));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片加载失败')); };
      img.src = url;
    });
  }

  // ============================================================
  // 4. 调色盘弹窗 UI
  // ============================================================
  function openPaletteSheet() {
    const sheet = document.getElementById('paletteSheet');
    if (!sheet) return;
    sheet.classList.add('open');
  }
  function closePaletteSheet() {
    document.getElementById('paletteSheet')?.classList.remove('open');
  }
  function togglePaletteSheet() {
    const s = document.getElementById('paletteSheet');
    if (!s) return;
    s.classList.toggle('open');
  }

  function bindPaletteSheet() {
    // 预制颜色
    document.querySelectorAll('.preset-color').forEach(btn => {
      btn.addEventListener('click', () => {
        const c = btn.dataset.color;
        applyPalette(c);
        document.getElementById('resetColorBtn').style.display = 'inline-flex';
        closePaletteSheet();
        showSnackbar(`已应用 ${c}`);
      });
    });

    // HTML5 color picker
    document.getElementById('htmlColorPicker')?.addEventListener('input', (e) => {
      applyPalette(e.target.value);
      document.getElementById('resetColorBtn').style.display = 'inline-flex';
    });
    document.getElementById('htmlColorPicker')?.addEventListener('change', (e) => {
      closePaletteSheet();
      showSnackbar(`自定义颜色 ${e.target.value}`);
    });

    // 图片取色
    document.getElementById('sheetPickFromImage')?.addEventListener('click', () => {
      document.getElementById('imageInput').click();
    });

    // 背景关闭
    document.getElementById('paletteScrim')?.addEventListener('click', closePaletteSheet);
    document.getElementById('paletteCloseBtn')?.addEventListener('click', closePaletteSheet);
  }

  // ============================================================
  // 5. GitHub 项目（加 "未完成" 检测）
  // ============================================================

  // 渲染项目卡片（可以被缓存数据和实时数据复用）
  // NOTE: renderProjectCards 保留供以后恢复 GitHub 项目时使用
  function renderProjectCards(repos, releases, grid) {
    if (!repos || repos.length === 0) return;
    grid.innerHTML = repos.map((r, i) => {
      const hasRelease = !!releases[i] && !releases[i].draft;
      const isIncomplete = !r.description && !hasRelease;
      const incompleteTag = isIncomplete
        ? `<span class="tag tag--warning">未完成</span>`
        : '';
      return `
      <a href="${r.html_url}" target="_blank" class="project-card animate-in">
        <div class="project-card__name">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
          ${r.name}
        </div>
        ${isIncomplete ? `<div class="project-card__incomplete">${incompleteTag}</div>` : ''}
        <div class="project-card__desc">${r.description || '暂无描述'}</div>
        <div class="project-card__meta">
          ${r.language ? `<span><span class="lang-dot" style="--lang-color: ${LANG_COLORS[r.language] || '#888'}"></span>${r.language}</span>` : ''}
          ${r.stargazers_count ? `<span>★ ${r.stargazers_count}</span>` : ''}
          ${r.forks_count ? `<span>⑂ ${r.forks_count}</span>` : ''}
        </div>
      </a>`;
    }).join('');
  }

  async function loadProjects() { return; /* DISABLED until user has projects */
    const grid = document.getElementById('projectsGrid');
    if (!grid) return;

    // GitHub token support: 可以在 localStorage 里存 github-token 来提高 rate limit
    const token = localStorage.getItem('github-token');
    const headers = { 'Accept': 'application/vnd.github+json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;

    // 本地缓存 5 分钟，避免频繁触发 rate limit
    const cacheKey = 'gh-projects-cache';
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const { ts, repos, releases } = JSON.parse(cached);
        if (Date.now() - ts < CACHE_TTL && repos && releases) {
          renderProjectCards(repos, releases, grid);
          return;
        }
      } catch(e) { /* ignore */ }
    }
    if (!grid) return;
    try {
      const res = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=30&sort=updated`, { headers });
      if (!res.ok) throw new Error(`GitHub API ${res.status}`);
      const repos = await res.json();

      const visible = repos
        .filter(r => !r.fork && !r.archived && !r.private && r.name !== `${GITHUB_USER}.github.io`)
        .slice(0, 6);

      if (visible.length === 0) {
        grid.innerHTML = `<div class="empty-state">
          <p>还没有公开的项目仓库 🤔</p>
          <p class="text-muted" style="margin-top:6px;">去 <a href="https://github.com/new" target="_blank" style="color:var(--md-sys-color-primary);">GitHub 创建一个</a> 吧！</p>
        </div>`;
        return;
      }

      // 预取 release 信息（并行）
      const releasePromises = visible.map(r =>
        fetch(`https://api.github.com/repos/${GITHUB_USER}/${r.name}/releases/latest`, { headers })
          .then(resp => resp.ok ? resp.json() : null)
          .catch(() => null)
      );
      const releases = await Promise.all(releasePromises);

      // 写入缓存
      localStorage.setItem(cacheKey, JSON.stringify({
        ts: Date.now(),
        repos: visible,
        releases: releases,
      }));

      renderProjectCards(visible, releases, grid);
      return;

      grid.innerHTML = visible.map((r, i) => {
        const hasRelease = !!releases[i] && !releases[i].draft;
        const isIncomplete = !r.description && !hasRelease;
        const incompleteTag = isIncomplete
          ? `<span class="tag tag--warning">未完成</span>`
          : (isIncomplete ? '' : '');   // 只有没描述 AND 没 release 才算

        return `
        <a href="${r.html_url}" target="_blank" class="project-card animate-in">
          <div class="project-card__name">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
            ${r.name}
          </div>
          ${isIncomplete ? `<div class="project-card__incomplete">${incompleteTag}</div>` : ''}
          <div class="project-card__desc">${r.description || '暂无描述'}</div>
          <div class="project-card__meta">
            ${r.language ? `<span><span class="lang-dot" style="--lang-color: ${LANG_COLORS[r.language] || '#888'}"></span>${r.language}</span>` : ''}
            ${r.stargazers_count ? `<span>★ ${r.stargazers_count}</span>` : ''}
            ${r.forks_count ? `<span>⑂ ${r.forks_count}</span>` : ''}
          </div>
        </a>`;
      }).join('');
    } catch (e) {
      grid.innerHTML = `<div class="empty-state">
        <p>加载项目失败 😵</p>
        <p class="text-muted" style="margin-top:6px;">${e.message}</p>
      </div>`;
    }
  }

  const LANG_COLORS = {
    JavaScript: '#F1E05A', TypeScript: '#3178C6', Python: '#3572A5',
    Java: '#B07219', 'C++': '#F34B7D', C: '#555555', 'C#': '#178600',
    Go: '#00ADD8', Rust: '#DEA584', HTML: '#E34C26', CSS: '#563D7C',
    Vue: '#41B883', Svelte: '#FF3E00', Shell: '#89e051', Dockerfile: '#384d54',
    Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF',
    Dart: '#00B4AB', JSON: '#292929',
  };

  // ============================================================
  // 6. 打字机
  // ============================================================
  function startTypewriter() {
    const el = document.getElementById('typingText');
    if (!el) return;
    let phraseIdx = 0, charIdx = 0, deleting = false;
    function tick() {
      const phrase = TYPEWRITER_PHRASES[phraseIdx];
      if (!deleting) {
        charIdx++; el.textContent = phrase.slice(0, charIdx);
        if (charIdx === phrase.length) { deleting = true; setTimeout(tick, 2000); return; }
      } else {
        charIdx--; el.textContent = phrase.slice(0, charIdx);
        if (charIdx === 0) { deleting = false; phraseIdx = (phraseIdx + 1) % TYPEWRITER_PHRASES.length; }
      }
      setTimeout(tick, deleting ? 40 : 80);
    }
    tick();
  }

  // ============================================================
  // 7. FAB & Snackbar
  // ============================================================
  function initFab() {
    const fab = document.getElementById('fabScrollTop');
    if (!fab) return;
    window.addEventListener('scroll', () => {
      fab.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    fab.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  let snackbarTimer;
  function showSnackbar(msg, ms = 2500) {
    const sb = document.getElementById('snackbar');
    if (!sb) return;
    clearTimeout(snackbarTimer);
    sb.textContent = msg; sb.classList.add('show');
    snackbarTimer = setTimeout(() => sb.classList.remove('show'), ms);
  }

  // ============================================================
  // 8. 隐藏下载入口
  //    主页上不显示下载按钮，但保留一个隐藏入口：
  //    - 按 Ctrl+Shift+G 跳到 download.html
  //    - 也可以直接改 URL（搜索引擎扫不到，因为 download.html 加了 robots noindex）
  // ============================================================
  function bindHiddenDownload() {
    document.addEventListener('keydown', (e) => {
      // Ctrl+Shift+G 或 Cmd+Shift+G
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'G' || e.key === 'g')) {
        e.preventDefault();
        window.location.href = 'download.html';
      }
    });
  }

  // ============================================================
  // 10. 事件绑定
  // ============================================================
  function bindEvents() {
    // 主题切换
    const themeBtn = document.getElementById('themeToggle');
    themeBtn?.addEventListener('click', (e) => { e.preventDefault(); cycleTheme(); });
    themeBtn?.addEventListener('mousedown', themeTogglePressStart);
    themeBtn?.addEventListener('mouseup', themeTogglePressEnd);
    themeBtn?.addEventListener('mouseleave', themeTogglePressEnd);
    themeBtn?.addEventListener('touchstart', themeTogglePressStart, { passive: true });
    themeBtn?.addEventListener('touchend', themeTogglePressEnd);

    // 调色盘
    document.getElementById('colorPickerBtn')?.addEventListener('click', togglePaletteSheet);

    // 图片取色（从调色盘 sheet 里触发 file input）
    document.getElementById('imageInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        showSnackbar('正在分析图片...');
        const seed = await extractColorFromImage(file);
        applyPalette(seed);
        document.getElementById('resetColorBtn').style.display = 'inline-flex';
        closePaletteSheet();
        showSnackbar(`已应用主色 ${seed}`);
      } catch (err) {
        showSnackbar(err.message || '取色失败');
      } finally {
        e.target.value = '';
      }
    });

    // 重置颜色
    document.getElementById('resetColorBtn')?.addEventListener('click', resetPalette);


    bindPaletteSheet();
    bindHiddenDownload();

    // 页脚年份
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();

    // 邮箱占位符替换（如果 index 里有 example@email.com）
    document.querySelectorAll('[data-replace-email]').forEach(el => {
      el.textContent = CONTACT_EMAIL;
      el.setAttribute('href', 'mailto:' + CONTACT_EMAIL);
    });
    document.querySelectorAll('[data-contact-email]').forEach(el => {
      el.setAttribute('href', 'mailto:' + CONTACT_EMAIL);
    });
  }

  // ============================================================
  // 11. 启动
  // ============================================================
  // ============================================================
  // 2026 圣诞限定 · 倒计时 & 飘雪
  // ============================================================

  // 距离 2026 圣诞节的倒计时
  function initCountdown() {
    const card = document.getElementById('nyCountdown');
    if (!card) return;

    const target = new Date(2026, 11, 25, 0, 0, 0).getTime();
    const pad = (n) => String(n).padStart(2, '0');
    const unitIds = ['nyDays', 'nyHours', 'nyMins', 'nySecs'];

    const render = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        if (!card.dataset.done) {
          card.dataset.done = '1';
          card.innerHTML =
            '<div class="ny-countdown__done">🎄 圣诞快乐！Merry Christmas 2026 🎁</div>';
          // 零点钟声 + 跨年烟花齐放
          nyAudio.chime();
          const cx = window.innerWidth / 2;
          const cy = window.innerHeight * 0.4;
          for (let round = 0; round < 3; round++) {
            setTimeout(() => nyFireworksBurst(cx, cy, 5), round * 900);
          }
        }
        clearInterval(timer);
        return;
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      [String(days), pad(hours), pad(mins), pad(secs)].forEach((val, i) => {
        const el = document.getElementById(unitIds[i]);
        if (el) el.textContent = val;
      });
    };

    render();
    const timer = setInterval(render, 1000);
  }

  // 飘雪装饰（纯视觉，无交互）
  function initSnow() {
    const layer = document.getElementById('nySnow');
    if (!layer) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const glyphs = ['❄', '❅', '❆', '✦', '⁂'];
    const COUNT = 18;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < COUNT; i++) {
      const flake = document.createElement('span');
      flake.className = 'ny-flake';
      flake.textContent = glyphs[i % glyphs.length];
      flake.style.left = (Math.random() * 100).toFixed(2) + '%';
      flake.style.fontSize = (9 + Math.random() * 15).toFixed(1) + 'px';
      flake.style.setProperty('--nx-drift', (-50 + Math.random() * 100).toFixed(0) + 'px');
      flake.style.animationDuration = (9 + Math.random() * 11).toFixed(1) + 's';
      flake.style.animationDelay = (-Math.random() * 14).toFixed(1) + 's';
      flake.style.opacity = (0.25 + Math.random() * 0.45).toFixed(2);
      frag.appendChild(flake);
    }
    layer.appendChild(frag);
  }

  // ============================================================
  // 2026 圣诞限定 · 点击烟花
  // ============================================================

  // 模块级引用，供倒计时零点时调用
  let launchFirework = null;
  // 模块级引用，供烟花爆炸时浮现祝福语
  let showBlessing = null;

  function initFireworks() {
    const canvas = document.getElementById('nyFireworks');
    if (!canvas) return;
    // 用户主动点击的烟花始终可用（这是明确的用户请求，不受 reduced-motion 限制）

    const ctx = canvas.getContext('2d');
    let W = 0, H = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // 跨年配色（红金为主，多彩点缀）
    const COLORS = [
      '#e53935', '#c62828', '#ef5350', '#ffb300', '#ffd54f',
      '#2e7d32', '#4caf50', '#66bb6a', '#ffffff', '#ffcdd2'
    ];

    // 五种爆炸样式
    const STYLES = [
      { name: 'sphere',       count: 72, spread: 1.0, trail: 0.0 },
      { name: 'ring',         count: 64, spread: 1.1, trail: 0.3 },
      { name: 'chrysanthemum', count: 96, spread: 1.5, trail: 0.6 },
      { name: 'palm',         count: 42, spread: 0.8, trail: 1.4 },
      { name: 'double',       count: 84, spread: 1.2, trail: 0.4 }
    ];

    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    const particles = [];
    const rockets = [];

    // 发射：火箭从底部升到点击点，再爆炸
    function launch(x, y) {
      const startX = rand(W * 0.15, W * 0.85);
      const startY = H + 20;
      const dx = x - startX;
      const dy = y - startY;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = dist / 26;   // 约 0.5s 到达
      rockets.push({
        x: startX, y: startY,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        color: pick(COLORS),
        style: pick(STYLES),
        targetY: Math.max(y, 40),
        trail: []
      });
      nyAudio.launch();
    }
    launchFirework = launch;

    function explode(rocket) {
      const { x, y, color, style } = rocket;
      const outer = pick(COLORS);
      for (let i = 0; i < style.count; i++) {
        const angle = (Math.PI * 2 * i) / style.count + rand(-0.06, 0.06);
        const speed = rand(1.4, 4.6) * style.spread;
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: rand(0.011, 0.02),
          size: rand(1.6, 3.3),
          color: Math.random() < 0.7 ? color : outer,
          trail: style.trail
        });
      }
      // 中心闪光
      particles.push({ x, y, vx: 0, vy: 0, life: 1, decay: 0.05, size: 15, color: '#ffffff', flash: true });
      nyAudio.explode();
      if (showBlessing && Math.random() < 0.45) showBlessing(x, y);
    }

    function step() {
      // 淡出画布内容（用 destination-out，不会给页面染色）
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';

      // 火箭升空
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx;
        r.y += r.vy;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 14) r.trail.shift();

        for (let j = 0; j < r.trail.length; j++) {
          const t = r.trail[j];
          ctx.globalAlpha = (j / r.trail.length) * 0.6;
          ctx.fillStyle = r.color;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      // 粒子
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.flash) {
          p.life -= p.decay;
          ctx.globalAlpha = Math.max(0, p.life);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * (2 - p.life));
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (2 - p.life), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (p.life <= 0) particles.splice(i, 1);
          continue;
        }
        p.vy += 0.03;
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }

        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
        if (p.trail > 0) {
          ctx.globalAlpha = p.life * p.trail;
          ctx.beginPath();
          ctx.arc(p.x - p.vx * 2, p.y - p.vy * 2, p.size * p.life * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(step);
    }

    let rafId = null;

    // 点击 / 触屏空白处放烟花
    function onPointer(e) {
      const t = e.target;
      if (t && t.closest && t.closest('button, a, input, label, .link-card, .chip, .palette-sheet, .palette-panel, .ny-fw-hint')) return;
      nyAudio.unlock();
      launch(e.clientX, e.clientY);
      hideHint();
    }
    document.addEventListener('pointerdown', onPointer);

    // 提示自动隐藏
    const hint = document.getElementById('nyFwHint');
    function hideHint() {
      if (hint && !hint.classList.contains('hidden')) hint.classList.add('hidden');
    }
    if (hint) setTimeout(hideHint, 8000);

    step();
  }

  // ============================================================
  // 2026 圣诞限定 · 祝福语浮现
  // ============================================================
  function initBlessings() {
    const layer = document.getElementById('nyBlessingLayer');
    if (!layer) return;
    let active = 0;
    const MAX_ACTIVE = 6;

    function show(x, y) {
      if (active >= MAX_ACTIVE) return;
      const text = XMAS_BLESSINGS[Math.floor(Math.random() * XMAS_BLESSINGS.length)];
      const el = document.createElement('span');
      el.className = 'ny-blessing';
      el.textContent = '✨ ' + text + ' ✨';
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      layer.appendChild(el);
      active++;
      el.addEventListener('animationend', () => {
        el.remove();
        active--;
      });
    }
    showBlessing = show;
  }

  // ============================================================
  // 2026 圣诞限定 · 极光背景
  // ============================================================
  function initAurora() {
    const canvas = document.getElementById('nyAurora');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let W = 0, H = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    let raf = null;

    function step() {
      t += 0.004;
      ctx.clearRect(0, 0, W, H);

      const bands = 3;
      for (let b = 0; b < bands; b++) {
        const baseY = H * (0.10 + b * 0.05);
        const amp = 36 + b * 22;
        const speed = 0.6 + b * 0.35;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const y = baseY
            + Math.sin(x * 0.0042 + t * speed + b) * amp
            + Math.sin(x * 0.011 - t * speed * 1.3) * amp * 0.4;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(W, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, baseY + amp);
        // 圣诞极光：红绿金三色流动
        const AURORA = [
          [198, 40, 40],    // 圣诞红
          [46, 125, 50],    // 圣诞绿
          [249, 168, 37]    // 圣诞金
        ];
        const c = AURORA[b % AURORA.length];
        grad.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.10 - b * 0.02).toFixed(3) + ')');
        grad.addColorStop(0.6, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.06 - b * 0.015).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
        ctx.fillStyle = grad;
        ctx.fill();
      }

      raf = requestAnimationFrame(step);
    }
    step();
  }

  // ============================================================
  // 2026 圣诞限定 · 圣诞心愿墙
  // ============================================================
  const WISH_STORAGE = 'christmas2026-wishes';
  const WISH_SEED = [
    { name: 'cmh0625', text: '愿 2026 圣诞快乐，代码无 bug' },
    { name: '访客', text: '愿这个冬天，所有心愿都实现' }
  ];

  function initWishWall() {
    const form = document.getElementById('nyWishForm');
    const input = document.getElementById('nyWishText');
    const grid = document.getElementById('nyWishGrid');
    if (!form || !input || !grid) return;

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, (c) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function load() {
      try {
        const raw = localStorage.getItem(WISH_STORAGE);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) return arr;
        }
      } catch (e) {}
      return WISH_SEED.slice();
    }
    function save(list) {
      try { localStorage.setItem(WISH_STORAGE, JSON.stringify(list)); } catch (e) {}
    }

    const wishes = load();

    function render() {
      grid.innerHTML = '';
      wishes.slice(-60).reverse().forEach((w) => {
        const el = document.createElement('div');
        el.className = 'wish-chip';
        const name = w.name
          ? '<span class="wish-chip__name">' + escapeHtml(w.name) + '</span>'
          : '';
        el.innerHTML = name + '<span class="wish-chip__text">' + escapeHtml(w.text) + '</span>';
        grid.appendChild(el);
      });
    }

    function flashTip(msg) {
      const tip = document.getElementById('nyWishTip');
      if (!tip) return;
      tip.textContent = msg;
      tip.classList.add('flash');
      setTimeout(() => tip.classList.remove('flash'), 1800);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) {
        flashTip('心愿不能为空哦');
        input.focus();
        return;
      }
      wishes.push({ name: '你', text: text.slice(0, 40) });
      if (wishes.length > 60) wishes.splice(0, wishes.length - 60);
      save(wishes);
      input.value = '';
      render();
      flashTip('心愿已写下，圣诞老人会看到的 🎄');
      if (launchFirework) launchFirework(window.innerWidth / 2, window.innerHeight * 0.35);
    });

    render();
  }

  // ============================================================
  // 2026 圣诞限定 · 圣诞前 10 分钟自动烟花预热
  // ============================================================
  function initAutoFireworks() {
    if (!launchFirework) return;
    // 自动播放尊重系统减少动效偏好；用户手动点击的烟花不受此限制
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = new Date(2026, 11, 25, 0, 0, 0).getTime();
    let timeoutId = null;
    let stopped = false;

    function loop() {
      if (stopped) return;
      const diff = target - Date.now();
      // 圣诞前 10 分钟 到 圣诞后 5 分钟，自动放烟花
      if (diff <= 10 * 60 * 1000 && diff > -5 * 60 * 1000) {
        launchFirework(
          Math.random() * window.innerWidth,
          Math.random() * window.innerHeight * 0.5
        );
      }
      timeoutId = setTimeout(loop, 1200 + Math.random() * 1800);
    }

    function stop() {
      stopped = true;
      if (timeoutId) { clearTimeout(timeoutId); timeoutId = null; }
    }
    function start() {
      if (!stopped) return;
      stopped = false;
      loop();
    }

    // 页面不可见时暂停，节省资源
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    loop();
  }

  // ============================================================
  // 2026 圣诞限定 · 音效开关
  // ============================================================
  function initSoundToggle() {
    const btn = document.getElementById('nySoundToggle');
    if (!btn) return;

    function sync() {
      const on = nyAudio.isEnabled();
      btn.classList.toggle('is-off', !on);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '关闭烟花音效' : '开启烟花音效');
      btn.setAttribute('title', on ? '关闭烟花音效' : '开启烟花音效');
    }

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      nyAudio.unlock();
      nyAudio.setEnabled(!nyAudio.isEnabled());
      sync();
    });

    sync();
  }

  // 跨年零点：连续放几轮烟花
  function nyFireworksBurst(cx, cy, n) {
    if (!launchFirework) return;
    n = n || 6;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        launchFirework(
          cx + (Math.random() - 0.5) * 360,
          cy + (Math.random() - 0.5) * 180
        );
      }, i * 200);
    }
  }

  // ============================================================
  // 2026 圣诞限定 · 可点击圣诞树
  // ============================================================
  function initXmasTree() {
    const tree = document.getElementById('xmasTree');
    if (!tree) return;

    function celebrate() {
      nyAudio.unlock();
      nyAudio.chime();
      if (launchFirework) {
        const rect = tree.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        nyFireworksBurst(cx, cy, 4);
      }
      tree.classList.add('is-lit');
      setTimeout(() => tree.classList.remove('is-lit'), 900);
    }

    tree.addEventListener('click', celebrate);
    tree.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        celebrate();
      }
    });
  }

  function init() {
    initTheme();
    bindEvents();

    // 2026 圣诞限定：红金配色由 CSS 固定提供，
    // 不调用 applyPalette，忽略本地保存的种子色，跨年期间不可改色。

    startTypewriter();
    initFab();
    initCountdown();
    initAurora();
    initSnow();
    initFireworks();
    initBlessings();
    initWishWall();
    initSoundToggle();
    initAutoFireworks();
    initXmasTree();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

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
    '新年继续在代码里找乐趣 🎆',
    '愿 2027 万事胜意，代码无 bug',
    '把新年的愿望写进每一行程序',
    '用 Material 3 送上元旦祝福 ✨'
  ];
  const CONTACT_EMAIL = 'cmh110625@outlook.com';

  // 预制调色盘（仿照截图，风格统一）
  // 两行，每行 9 色
  const PRESET_COLORS = [
    '#E53935', '#EC407A', '#F06292', '#4FC3F7', '#EF9A9A', '#FFB74D', '#BCAAA4', '#81C784', '#81D4FA',
    '#7E57C2', '#5C6BC0', '#2E7D32', '#6D4C41', '#8D6E63', '#00796B', '#C62828', '#3949AB', '#546E7A',
  ];

  // 平台默认种子色：
  //   本分支为「2027 元旦限定」，统一使用新年红 #C62828
  //   （CSS 默认色板已同步为红金，这里保证重置/无缓存时仍保持主题色）
  function detectDefaultSeed() {
    return '#C62828';
  }

  // ---------- 状态 ----------
  let themeMode = 'auto';     // 'auto' | 'light' | 'dark'
  let dynamicSeed = null;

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
  // 2027 元旦限定 · 倒计时 & 飘雪
  // ============================================================

  // 距离 2027 元旦的倒计时
  function initCountdown() {
    const card = document.getElementById('nyCountdown');
    if (!card) return;

    const target = new Date(2027, 0, 1, 0, 0, 0).getTime();
    const pad = (n) => String(n).padStart(2, '0');
    const unitIds = ['nyDays', 'nyHours', 'nyMins', 'nySecs'];

    const render = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        if (!card.dataset.done) {
          card.dataset.done = '1';
          card.innerHTML =
            '<div class="ny-countdown__done">🎊 2027 元旦快乐！新的一年，继续出发 🎆</div>';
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

  function init() {
    initTheme();
    bindEvents();

    // 恢复颜色 or 应用平台默认色
    const savedSeed = localStorage.getItem('m3-seed');
    if (savedSeed) {
      applyPalette(savedSeed);
      document.getElementById('resetColorBtn').style.display = 'inline-flex';
    } else {
      applyPalette(detectDefaultSeed());
    }

    startTypewriter();
    initFab();
    initCountdown();
    initSnow();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

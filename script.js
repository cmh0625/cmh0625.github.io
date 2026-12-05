/* ============================================================
   Material Design 3 主页 — 交互脚本
   核心功能：
     1. 从图片动态取色 → 生成完整 M3 色板（HSL 近似 HCT）
     2. 亮/暗主题切换（尊重系统偏好 + 本地存储）
     3. GitHub API 拉取公开项目
     4. 打字机效果、FAB 显示/隐藏、Snackbar
   ============================================================ */

(() => {
  'use strict';

  // ---------- 配置 ----------
  const GITHUB_USER = 'cmh0625';
  const TYPEWRITER_PHRASES = [
    '一个在代码里找乐趣的人',
    '喜欢把想法变成产品',
    '永远在路上的学习者',
    '用 Material 3 打造这个主页 ✨'
  ];
  const DEFAULT_SEED = '#6750A4';   // 默认种子色

  // ---------- 状态 ----------
  let theme = null;                   // 'light' | 'dark' | null(跟随系统)
  let dynamicSeed = null;             // 当前动态取色的种子色

  // ============================================================
  // 1. 主题初始化
  // ============================================================
  function initTheme() {
    const saved = localStorage.getItem('m3-theme');
    if (saved === 'light' || saved === 'dark') {
      theme = saved;
      document.documentElement.setAttribute('data-theme', saved);
    } else {
      theme = null;
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function toggleTheme() {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const currentIsDark = theme
      ? theme === 'dark'
      : prefersDark;
    const next = currentIsDark ? 'light' : 'dark';
    theme = next;
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('m3-theme', next);
    showSnackbar(`已切换到${next === 'dark' ? '暗色' : '亮色'}主题`);
  }

  // ============================================================
  // 2. 颜色工具函数
  // ============================================================

  /** hex → {r, g, b} (0-255) */
  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  /** {r,g,b} → hex */
  function rgbToHex({ r, g, b }) {
    const c = x => {
      const s = Math.round(x).toString(16);
      return s.length < 2 ? '0' + s : s;
    };
    return '#' + c(r) + c(g) + c(b);
  }

  /** RGB → HSL (h: 0-360, s/l: 0-1) */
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

  /** HSL → RGB */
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

  /** 调整亮度/饱和度 (hex, amount -1..1) */
  function adjust(hex, lightnessDelta = 0, saturationDelta = 0) {
    const hsl = rgbToHsl(hexToRgb(hex));
    hsl.l = Math.max(0, Math.min(1, hsl.l + lightnessDelta));
    hsl.s = Math.max(0, Math.min(1, hsl.s + saturationDelta));
    return rgbToHex(hslToRgb(hsl));
  }

  /** 取两个颜色中间色 */
  function mix(a, b, ratio = 0.5) {
    const ar = hexToRgb(a), br = hexToRgb(b);
    return rgbToHex({
      r: ar.r + (br.r - ar.r) * ratio,
      g: ar.g + (br.g - ar.g) * ratio,
      b: ar.b + (br.b - ar.b) * ratio,
    });
  }

  // ============================================================
  // 3. Material 3 色板生成（基于种子色）
  //    原理：
  //    - 以种子色的色相为基准
  //    - secondary: 色相 +20°
  //    - tertiary: 色相 -60° (或 +60°)
  //    - 分别生成 light / dark 的 tones
  //    近似 M3 的 HCT tones
  // ============================================================

  /**
   * 从种子色生成 M3 完整 color tokens
   * @param {string} seed - 十六进制颜色
   */
  function generateM3Palette(seed) {
    const seedHsl = rgbToHsl(hexToRgb(seed));
    const { h: h0 } = seedHsl;

    // 确保有足够饱和度（避免灰色种子导致整个色板没颜色）
    const sat = Math.max(0.35, seedHsl.s);

    // 三个色彩角色的基础色相
    const primaryHue   = h0;
    const secondaryHue = (h0 + 20 + 360) % 360;
    const tertiaryHue  = (h0 - 60 + 360) % 360;

    // ---- 通用 helper：生成某角色在某主题下的一组 tones ----
    // light tone: main ~0.42, container ~0.90
    // dark  tone: main ~0.80, container ~0.30
    function lightTone(hue, isPrimary = true) {
      const mainSat   = isPrimary ? sat : Math.max(0.25, sat - 0.1);
      const mainLight = isPrimary ? 0.52 : 0.50;
      return {
        color: rgbToHex(hslToRgb({ h: hue, s: mainSat, l: mainLight })),
        container: rgbToHex(hslToRgb({ h: hue, s: Math.min(1, sat + 0.05), l: 0.90 })),
      };
    }
    function darkTone(hue, isPrimary = true) {
      const mainSat   = isPrimary ? Math.max(0.25, sat - 0.05) : Math.max(0.2, sat - 0.15);
      return {
        color: rgbToHex(hslToRgb({ h: hue, s: mainSat, l: 0.80 })),
        container: rgbToHex(hslToRgb({ h: hue, s: Math.min(1, sat + 0.1), l: 0.30 })),
      };
    }

    const lightP = {
      primary:   lightTone(primaryHue,   true),
      secondary: lightTone(secondaryHue, false),
      tertiary:  lightTone(tertiaryHue,  false),
    };
    const darkP = {
      primary:   darkTone(primaryHue,   true),
      secondary: darkTone(secondaryHue, false),
      tertiary:  darkTone(tertiaryHue,  false),
    };

    // ---- on-color：容器上的文字颜色（对比）----
    function onOfContainer(hex) {
      // 相对亮度
      const { r, g, b } = hexToRgb(hex);
      const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return L > 0.5 ? '#1D1B20' : '#FFFFFF';
    }
    function onOfColor(hex) {
      const { r, g, b } = hexToRgb(hex);
      const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return L > 0.5 ? '#1D1B20' : '#FFFFFF';
    }

    // ---- Surface tones ----
    // 从 primary 的极淡/极深衍生，让 surface 也带主色色调
    const surfaceLight = rgbToHex(hslToRgb({ h: primaryHue, s: 0.02, l: 0.985 }));
    const surfaceContainerLight = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.955 }));
    const surfaceContainerHighLight = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.915 }));

    const surfaceDark = rgbToHex(hslToRgb({ h: primaryHue, s: 0.03, l: 0.085 }));
    const surfaceContainerDark = rgbToHex(hslToRgb({ h: primaryHue, s: 0.04, l: 0.135 }));
    const surfaceContainerHighDark = rgbToHex(hslToRgb({ h: primaryHue, s: 0.04, l: 0.185 }));

    return {
      light: {
        primary: lightP.primary.color,
        onPrimary: onOfColor(lightP.primary.color),
        primaryContainer: lightP.primary.container,
        onPrimaryContainer: onOfContainer(lightP.primary.container),

        secondary: lightP.secondary.color,
        onSecondary: onOfColor(lightP.secondary.color),
        secondaryContainer: lightP.secondary.container,
        onSecondaryContainer: onOfContainer(lightP.secondary.container),

        tertiary: lightP.tertiary.color,
        onTertiary: onOfColor(lightP.tertiary.color),
        tertiaryContainer: lightP.tertiary.container,
        onTertiaryContainer: onOfContainer(lightP.tertiary.container),

        surface: surfaceLight,
        surfaceDim: adjust(surfaceLight, -0.03),
        surfaceBright: surfaceLight,
        surfaceContainerLowest: mix(surfaceLight, '#FFFFFF', 0.6),
        surfaceContainerLow: mix(surfaceLight, surfaceContainerLight, 0.5),
        surfaceContainer: surfaceContainerLight,
        surfaceContainerHigh: surfaceContainerHighLight,
        surfaceContainerHighest: adjust(surfaceContainerHighLight, -0.04),

        onSurface: '#1D1B20',
        onSurfaceVariant: '#49454F',
        outline: '#79747E',
        outlineVariant: '#CAC4D0',
      },
      dark: {
        primary: darkP.primary.color,
        onPrimary: onOfColor(darkP.primary.color),
        primaryContainer: darkP.primary.container,
        onPrimaryContainer: onOfContainer(darkP.primary.container),

        secondary: darkP.secondary.color,
        onSecondary: onOfColor(darkP.secondary.color),
        secondaryContainer: darkP.secondary.container,
        onSecondaryContainer: onOfContainer(darkP.secondary.container),

        tertiary: darkP.tertiary.color,
        onTertiary: onOfColor(darkP.tertiary.color),
        tertiaryContainer: darkP.tertiary.container,
        onTertiaryContainer: onOfContainer(darkP.tertiary.container),

        surface: surfaceDark,
        surfaceDim: surfaceDark,
        surfaceBright: adjust(surfaceDark, 0.10),
        surfaceContainerLowest: adjust(surfaceDark, -0.03),
        surfaceContainerLow: surfaceContainerDark,
        surfaceContainer: adjust(surfaceContainerDark, 0.03),
        surfaceContainerHigh: surfaceContainerHighDark,
        surfaceContainerHighest: adjust(surfaceContainerHighDark, 0.04),

        onSurface: '#E6E0E9',
        onSurfaceVariant: '#CAC4D0',
        outline: '#938F99',
        outlineVariant: '#49454F',
      },
    };
  }

  /** 把生成的色板应用到 :root 和 [data-theme="dark"] 上 */
  function applyPalette(seed) {
    const palette = generateM3Palette(seed);
    const mappings = [
      ['primary',               '--md-sys-color-primary'],
      ['onPrimary',             '--md-sys-color-on-primary'],
      ['primaryContainer',      '--md-sys-color-primary-container'],
      ['onPrimaryContainer',    '--md-sys-color-on-primary-container'],
      ['secondary',             '--md-sys-color-secondary'],
      ['onSecondary',           '--md-sys-color-on-secondary'],
      ['secondaryContainer',    '--md-sys-color-secondary-container'],
      ['onSecondaryContainer',  '--md-sys-color-on-secondary-container'],
      ['tertiary',              '--md-sys-color-tertiary'],
      ['onTertiary',            '--md-sys-color-on-tertiary'],
      ['tertiaryContainer',     '--md-sys-color-tertiary-container'],
      ['onTertiaryContainer',   '--md-sys-color-on-tertiary-container'],
      ['surface',               '--md-sys-color-surface'],
      ['surfaceDim',            '--md-sys-color-surface-dim'],
      ['surfaceBright',         '--md-sys-color-surface-bright'],
      ['surfaceContainerLowest','--md-sys-color-surface-container-lowest'],
      ['surfaceContainerLow',   '--md-sys-color-surface-container-low'],
      ['surfaceContainer',      '--md-sys-color-surface-container'],
      ['surfaceContainerHigh',  '--md-sys-color-surface-container-high'],
      ['surfaceContainerHighest','--md-sys-color-surface-container-highest'],
      ['onSurface',             '--md-sys-color-on-surface'],
      ['onSurfaceVariant',      '--md-sys-color-on-surface-variant'],
      ['outline',               '--md-sys-color-outline'],
      ['outlineVariant',        '--md-sys-color-outline-variant'],
    ];

    // 亮 → :root (覆盖默认)
    mappings.forEach(([k, v]) => document.documentElement.style.setProperty(v, palette.light[k]));
    // 暗 → 内联 <style data-dynamic-dark>
    let styleEl = document.getElementById('dynamic-dark-palette');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-dark-palette';
      document.head.appendChild(styleEl);
    }
    const rules = mappings.map(([k, v]) => `${v}: ${palette.dark[k]};`).join('\n');
    styleEl.textContent = `[data-theme="dark"] {\n${rules}\n}`;

    // 更新 theme-color meta
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', palette.light.primary);

    dynamicSeed = seed;
    localStorage.setItem('m3-seed', seed);
  }

  function resetPalette() {
    // 清除内联覆盖
    document.getElementById('dynamic-dark-palette')?.remove();
    const rootStyle = document.documentElement.style;
    const vars = [
      '--md-sys-color-primary', '--md-sys-color-on-primary',
      '--md-sys-color-primary-container', '--md-sys-color-on-primary-container',
      '--md-sys-color-secondary', '--md-sys-color-on-secondary',
      '--md-sys-color-secondary-container', '--md-sys-color-on-secondary-container',
      '--md-sys-color-tertiary', '--md-sys-color-on-tertiary',
      '--md-sys-color-tertiary-container', '--md-sys-color-on-tertiary-container',
      '--md-sys-color-surface', '--md-sys-color-surface-dim',
      '--md-sys-color-surface-bright', '--md-sys-color-surface-container-lowest',
      '--md-sys-color-surface-container-low', '--md-sys-color-surface-container',
      '--md-sys-color-surface-container-high', '--md-sys-color-surface-container-highest',
      '--md-sys-color-on-surface', '--md-sys-color-on-surface-variant',
      '--md-sys-color-outline', '--md-sys-color-outline-variant',
    ];
    vars.forEach(v => rootStyle.removeProperty(v));
    dynamicSeed = null;
    localStorage.removeItem('m3-seed');
    document.getElementById('resetColorBtn').style.display = 'none';
    showSnackbar('已恢复默认配色');
  }

  // ============================================================
  // 4. 图片取色 (Canvas 像素采样)
  // ============================================================

  /**
   * 从图片提取主色：
   * - 缩到小尺寸 canvas
   * - 过滤掉过亮/过暗像素
   * - 对剩余像素做 K-means 简化（这里用简化桶）
   * - 取像素最多的桶的平均色
   */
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

        // 1. 过滤极亮极暗
        const samples = [];
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
          if (a < 128) continue;
          const L = (0.299*r + 0.587*g + 0.114*b) / 255;
          if (L < 0.1 || L > 0.9) continue;
          const hsl = rgbToHsl({r,g,b});
          if (hsl.s < 0.1) continue;   // 排除灰
          samples.push({ r, g, b });
        }

        if (samples.length < 10) {
          reject(new Error('图片颜色太少，换一张试试'));
          return;
        }

        // 2. 简化：按色相分 36 桶，桶内取平均
        const buckets = new Map();   // hue-bucket -> {r,g,b,count}
        for (const p of samples) {
          const h = rgbToHsl(p).h;
          const key = Math.round(h / 10);   // 36 桶
          const cur = buckets.get(key);
          if (cur) {
            cur.r += p.r; cur.g += p.g; cur.b += p.b; cur.count++;
          } else {
            buckets.set(key, { r: p.r, g: p.g, b: p.b, count: 1 });
          }
        }
        let best = null;
        for (const v of buckets.values()) {
          if (!best || v.count > best.count) best = v;
        }
        const avg = { r: best.r / best.count, g: best.g / best.count, b: best.b / best.count };
        resolve(rgbToHex(avg));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('图片加载失败'));
      };
      img.src = url;
    });
  }

  // ============================================================
  // 5. GitHub 项目拉取
  // ============================================================
  async function loadProjects() {
    const grid = document.getElementById('projectsGrid');
    const loading = grid.querySelector('.loading-state');

    try {
      const res = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=30&sort=updated`);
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

      grid.innerHTML = visible.map(r => `
        <a href="${r.html_url}" target="_blank" class="project-card animate-in">
          <div class="project-card__name">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
            ${r.name}
          </div>
          <div class="project-card__desc">${r.description || '暂无描述'}</div>
          <div class="project-card__meta">
            ${r.language ? `<span><span class="lang-dot" style="--lang-color: ${LANG_COLORS[r.language] || '#888'}"></span>${r.language}</span>` : ''}
            ${r.stargazers_count ? `<span>★ ${r.stargazers_count}</span>` : ''}
            ${r.forks_count ? `<span>⑂ ${r.forks_count}</span>` : ''}
          </div>
        </a>
      `).join('');
    } catch (e) {
      grid.innerHTML = `<div class="empty-state">
        <p>加载项目失败 😵</p>
        <p class="text-muted" style="margin-top:6px;">${e.message}</p>
      </div>`;
    }
  }

  // 语言 → 颜色（GitHub 常用）
  const LANG_COLORS = {
    JavaScript: '#F1E05A', TypeScript: '#3178C6', Python: '#3572A5',
    Java: '#B07219', 'C++': '#F34B7D', C: '#555555', 'C#': '#178600',
    Go: '#00ADD8', Rust: '#DEA584', HTML: '#E34C26', CSS: '#563D7C',
    Vue: '#41B883', Svelte: '#FF3E00', Shell: '#89e051', Dockerfile: '#384d54',
    Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF',
    Dart: '#00B4AB', JSON: '#292929',
  };

  // ============================================================
  // 6. 打字机效果
  // ============================================================
  function startTypewriter() {
    const el = document.getElementById('typingText');
    if (!el) return;
    let phraseIdx = 0, charIdx = 0, deleting = false;

    function tick() {
      const phrase = TYPEWRITER_PHRASES[phraseIdx];
      if (!deleting) {
        charIdx++;
        el.textContent = phrase.slice(0, charIdx);
        if (charIdx === phrase.length) {
          deleting = true;
          setTimeout(tick, 2000);
          return;
        }
      } else {
        charIdx--;
        el.textContent = phrase.slice(0, charIdx);
        if (charIdx === 0) {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % TYPEWRITER_PHRASES.length;
        }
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
    sb.textContent = msg;
    sb.classList.add('show');
    snackbarTimer = setTimeout(() => sb.classList.remove('show'), ms);
  }

  // ============================================================
  // 8. 事件绑定
  // ============================================================
  function bindEvents() {
    // 主题切换
    document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);

    // 颜色取色按钮
    const pickBtn = document.getElementById('colorPickerBtn');
    const fileInput = document.getElementById('imageInput');
    pickBtn?.addEventListener('click', () => fileInput?.click());

    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        showSnackbar('正在分析图片...');
        const seed = await extractColorFromImage(file);
        applyPalette(seed);
        document.getElementById('resetColorBtn').style.display = 'inline-flex';
        showSnackbar(`已应用主色 ${seed}`);
      } catch (err) {
        showSnackbar(err.message || '取色失败');
      } finally {
        fileInput.value = '';
      }
    });

    // 重置颜色
    document.getElementById('resetColorBtn')?.addEventListener('click', resetPalette);

    // 重新加载项目
    document.getElementById('refreshProjects')?.addEventListener('click', () => {
      const grid = document.getElementById('projectsGrid');
      if (grid) grid.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>加载中...</p></div>`;
      loadProjects();
      showSnackbar('已刷新项目');
    });

    // 页脚年份
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  }

  // ============================================================
  // 9. 启动
  // ============================================================
  function init() {
    initTheme();
    bindEvents();

    // 恢复上次的动态色
    const savedSeed = localStorage.getItem('m3-seed');
    if (savedSeed) {
      applyPalette(savedSeed);
      document.getElementById('resetColorBtn').style.display = 'inline-flex';
    }

    // 启动其他功能
    startTypewriter();
    initFab();
    loadProjects();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

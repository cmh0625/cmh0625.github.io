# cmh0625.github.io

个人主页 —— Material Design 3 风格，纯静态 GitHub Pages 托管。

> 🏠 线上地址：<https://cmh0625.github.io/>

---

## 版本目录

| 目录 | 说明 |
|------|------|
| `1.0/` | 初代个人主页，已归档 **不再维护** |
| `2.0/` | Material Design 3 重构版（当前主线） |
| `3.0/` | 规划中，仅用于重大功能迭代 |

GitHub Pages 从仓库根目录部署，`2.0/` 是源代码目录，发布时需要将其中内容推送到 `main` 根目录。

---

## 功能亮点（v2.0）

- 🎨 **动态调色盘** —— 18 个预设色块 + 自定义颜色 + 图片取色，一键生成完整 M3 色板
- 🌓 **自动主题** —— 默认跟随系统（auto / light / dark），长按主题按钮强制自动模式
- 💻 **平台默认色** —— Windows 桌面端默认 `#0078D4`，移动端默认 `#6750A4`
- 🔗 **快捷链接** —— 常用站点一键跳转，自动 favicon 图标
- 🔒 **隐藏下载页** —— `download.html`，入口快捷键 `Ctrl+Shift+G`，含 `noindex` 与 `robots.txt` 保护
- 📱 **响应式布局** —— 自适应桌面 / 平板 / 移动端

### 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+Shift+G` | 进入隐藏下载页 |

---

## 本地预览

```bash
cd 2.0
python3 -m http.server 8766
# 访问 http://localhost:8766
```

---

## 技术栈

- 纯 HTML + CSS + 原生 JavaScript（IIFE，无框架）
- Material Design 3 Token 体系（`--md-sys-color-*`）
- HSL 色轮动态生成 secondary / tertiary 色
- Canvas 图片主色提取
- LocalStorage 持久化主题偏好与种子色

---

## 部署

仓库为 GitHub User Site（`<username>.github.io`），Pages 从 `main` 分支根目录部署。

发布流程：
1. 在 `2.0/` 目录内完成开发与本地测试
2. 将 `2.0/` 中的文件推送到仓库根目录（或手动复制）
3. Commit & Push，等待 Pages 构建完成

---

## License

MIT

---

# Personal Homepage

Material Design 3 themed personal homepage, served as a static GitHub Pages site.

> 🏠 Live site: <https://cmh0625.github.io/>

---

## Versions

| Directory | Description |
|-----------|-------------|
| `1.0/` | Legacy homepage, **archived — no longer maintained** |
| `2.0/` | Material Design 3 rewrite (current mainline) |
| `3.0/` | Planned — only for major feature milestones |

GitHub Pages deploys from the repository root. Source lives under `2.0/`; release requires pushing its contents to the `main` root.

---

## Features (v2.0)

- 🎨 **Dynamic Palette** — 18 preset swatches + custom color picker + image-based color extraction; generates a full M3 token set
- 🌓 **Auto Theme** — follows system preference by default (auto / light / dark); long-press the theme button to force auto mode
- 💻 **Platform Default Seed** — `#0078D4` on Windows desktop, `#6750A4` on mobile
- 🔗 **Quick Links** — one-tap shortcuts with auto-resolved favicons
- 🔒 **Hidden Download Page** — `download.html` accessible only via `Ctrl+Shift+G`, protected by `noindex` meta and `robots.txt`
- 📱 **Responsive Layout** — adapts to desktop, tablet, and mobile

### Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+G` | Open hidden download page |

---

## Local Preview

```bash
cd 2.0
python3 -m http.server 8766
# Visit http://localhost:8766
```

---

## Tech Stack

- Pure HTML + CSS + vanilla JavaScript (IIFE, no framework)
- Material Design 3 token system (`--md-sys-color-*`)
- HSL color-wheel dynamic secondary / tertiary generation
- Canvas-based dominant-color extraction from images
- LocalStorage for theme preference and seed color persistence

---

## Deployment

This is a GitHub User Site (`<username>.github.io`). Pages deploys from the `main` branch root.

Release workflow:
1. Develop and test locally inside `2.0/`
2. Push (or manually copy) `2.0/` contents to the repository root
3. Commit & push; wait for the Pages build

---

## License

MIT

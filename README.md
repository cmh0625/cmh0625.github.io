# cmh0625.github.io

> 🎉 **2027 元旦限定分支（ny2027）** — 红金主题、点击烟花、音效、祝福、极光、倒计时、许愿墙、飘雪

个人主页 —— Material Design 3 风格，纯静态 GitHub Pages 托管。

> 🏠 线上地址：<https://cmh0625.github.io/>

---

## 本分支与主分支的差异

本目录由 `2.0/` 复制而来，仅新增元旦限定内容，**不影响主分支**：

- 🎨 **配色**：默认色板由 Windows 蓝改为新年红金（primary `#D32F2F`，强调色 `--ny-gold`）
- 🎆 **庆祝横幅**：顶部红色渐变横幅「2027 · 元旦快乐」
- 🎇 **点击烟花**：点击/触屏页面空白处即可放烟花，5 种爆炸样式（球形、环形、菊环、垂柳、双层）、随机配色
- 🔊 **烟花音效**：WebAudio 实时合成发射「咻」与爆炸「嘭」，右上角 🔊 可开关，无需音频文件
- ✨ **祝福语浮现**：烟花爆炸时随机浮现新年祝福（如「万事胜意」「代码无 bug」）
- 🌌 **极光背景**：顶部红金极光流动，衬在内容下方，不干扰阅读
- 📝 **新年许愿墙**：写下新年愿望，保存在本机浏览器，纯前端无后端
- 🎇 **自动烟花预热**：跨年前 10 分钟起自动定时放烟花，页面隐藏时自动暂停
- ⏰ **倒计时**：实时显示距离 2027 元旦的天/时/分/秒，跨年瞬间钟声 + 烟花齐放
- ❄️ **飘雪装饰**：18 片随机飘雪，尊重 `prefers-reduced-motion`
- ✍️ **打字机文案**：改为元旦主题
- 🔒 **锁定红金配色**：调色盘与重置按钮已隐藏，跨年期间配色不可修改
- 🌙 **暗色模式**：红金暗色变体同步适配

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
- 📱 **响应式布局** —— 自适应桌面 / 平板 / 移动端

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
- 📱 **Responsive Layout** — adapts to desktop, tablet, and mobile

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

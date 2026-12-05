# cmh0625.github.io

> 个人主页，Material Design 3 风格，支持动态取色。

## 功能

- 🎨 **动态取色** — 点左上角按钮上传图片，自动提取主色生成完整 M3 色板
- 🌓 **亮/暗主题** — 一键切换，或跟随系统
- 📦 **GitHub 项目展示** — 自动拉取你的公开仓库
- 📱 **响应式** — 手机、平板、桌面全适配
- ⚡ **纯静态** — 零依赖、零构建、上 GitHub Pages 就能跑

## 本地预览

任何静态服务器都行：

```bash
python3 -m http.server 8000
# 或
npx serve .
```

然后访问 http://localhost:8000

## 部署

仓库名必须是 **`cmh0625.github.io`**（精确匹配）。

Settings → Pages → Source: `Deploy from a branch` → Branch: `main` + `/ (root)` → Save

## 自定义

| 想改什么 | 改哪里 |
|---|---|
| 打字机文字 | `script.js` 顶部 `TYPEWRITER_PHRASES` 数组 |
| GitHub 用户名 | `script.js` 顶部 `GITHUB_USER` |
| 头像字母 | `index.html` 里的 `.avatar-text` |
| 默认种子色 | `script.js` 顶部 `DEFAULT_SEED` |

## 文件结构

```
.
├── index.html      # 主页
├── style.css       # M3 设计 tokens + 所有组件样式
├── script.js       # 取色算法、主题、GitHub API、交互
├── 404.html        # 同风格 404 兜底
└── README.md
```

---

🎨 Made with Material Design 3 tokens approximation (HSL-based palette generation)

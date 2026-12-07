# AGENTS.md

本文件是本仓库统一的 AI 编码助手说明，适用于 Claude Code、Codex、Cursor 等工具。
`CLAUDE.md` 仅引用本文件，修改规则时只改这里。

## 项目概览

- 基于 **VuePress 2** + **vuepress-theme-hope** 的个人前端技术博客
- 文章使用中文（zh-CN），偏技术分享，目标读者是前端开发者
- 站点地址：<https://huguangju.cn>，推送 `main` 后由 GitHub Actions 部署到 `gh-pages`
- Node.js **24**，包管理器仅使用 **pnpm 12**（版本由 `package.json` 的 `packageManager` 字段锁定；已有 `pnpm-lock.yaml`，不要生成 npm/yarn 锁文件）

## 常用命令

```bash
pnpm install          # 安装依赖
pnpm docs:dev         # 本地开发，默认 http://localhost:8080
pnpm docs:build       # 生产构建，输出到 src/.vuepress/dist
pnpm type-check       # vue-tsc 类型检查（修改 .ts/.vue 后必跑）
pnpm preview          # 构建并预览
```

以 `package.json` 为准。

## 目录结构

```text
src/                     # 文档根目录，所有内容都在这里
├── .vuepress/           # 站点配置
│   ├── config.ts        # 全局配置（title、lang、head）
│   ├── theme.ts         # 主题、插件、评论、代码高亮
│   ├── navbar.ts        # 顶部导航（主页、导航）
│   └── styles/          # 主题色、断点、样式变量
├── posts/               # 所有文章，扁平存放，不建子目录
├── resources/           # 导航（单页）
└── README.md            # 主页
```

生成目录 `node_modules/`、`src/.vuepress/{.cache,.temp,dist}/` **禁止手动编辑或提交**（已在 `.gitignore` 中）。

## 写作规范

### 新建文章

- 文章统一放在 `src/posts/` 下，保持扁平，不按主题或内容形态建子目录
- 分类由 frontmatter 的 `category` / `tag` 表达，不再用目录表达主题；新增文章无需改导航或侧边栏
- 文件名使用英文小写 + 连字符（如 `sliding-window.md`），不用中文或空格；扁平目录下命名要能自解释，必要时加主题前缀（如 `vue-reactivity-fundamentals.md`）

### Frontmatter

```yaml
---
title: 文章标题
date: YYYY-MM-DD
category:
  - 前端
tag:
  - Vue
---
```

- `category` 单选顶层分区，取值限定：`前端` / `算法` / `读书`
- `tag` 表达主题，最多 3 个；类型标签（`源码解析`、`读书笔记`、`教程`、`复盘`）与主题标签（`vue`、`react`、`electron`、`工程化`、`性能优化` 等）分开使用
- 非文章页面（如导航页）使用 `index: false` + `article: false`；草稿页可加 `article: false`
- 首页 frontmatter 参考 [src/README.md](src/README.md)

### 内容要求

1. **结构**：引言 → 核心内容（分小节）→ 完整代码示例 → 总结/延伸阅读
2. **语言**：简洁准确，统一术语；面向不同水平读者，适当解释概念
3. **代码块必须标注语言**，示例应可运行；支持 `bash/javascript/typescript/json/vue/markdown/jsx`
4. **源码分析**：先给整体架构，再展开关键实现，关键代码配注释，必要时画流程图
5. **质量**：技术准确、无拼写/语法错误、链接有效、补充参考资源
6. 正文长度参考 800–5000 字；需要摘要时在首段后加 `<!-- more -->`
7. **不要**在 Markdown 中使用 `<font>` 标签

## 代码与配置约束

- 修改 `.vuepress` 配置保持 TypeScript，沿用现有风格（双引号、2 空格缩进、具名 `export default`）
- 不要随意升降依赖版本；升级统一走 `pnpm docs:update-package`
- 主题样式变量集中在 `src/.vuepress/styles/`，不要在页面里写零散的内联样式
- 不要硬编码密钥；评论配置（Giscus）等公开信息除外
- 保持改动最小，不重构与任务无关的文件；不新增 README/说明类文档，除非明确需要

## 验证清单

提交前至少完成：

- [ ] `pnpm type-check` 通过（改动 `.ts` / `.vue` 时）
- [ ] `pnpm docs:build` 构建成功，无死链、无 frontmatter 报错
- [ ] 新文章已出现在主页的文章 / 标签 / 分类列表
- [ ] 没有把 `.cache/.temp/dist/node_modules` 加入版本控制

## Git 约定

- 提交信息使用 Conventional Commits，描述可用中文：`feat: 新增xxx`、`fix: 修复xxx`、`docs: 更新xxx`
- 仅在用户明确要求时提交或推送；不要主动推送 `main`
- 分支开发，避免直接在主分支上做无关改动

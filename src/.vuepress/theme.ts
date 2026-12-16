import { hopeTheme } from "vuepress-theme-hope";
import navbar from "./navbar.js";

// custom: true 开启组件替换，配合 config.ts 中的 alias 使用
export default hopeTheme({
  hostname: "https://huguangju.cn",

  author: {
    name: "Hugo",
    url: "https://huguangju.cn",
  },

  logo: "/logo.svg",

  repo: "huguangju/huguangju.github.io",

  docsDir: "src",

  // 导航栏
  navbar,

  // 不使用侧边栏
  sidebar: false,

  // 页脚
  footer: "Copyright © 2022-2026 Hugo",
  displayFooter: true,

  blog: {
    description: "给路过的东西，留个位置",
    medias: {
      GitHub: "https://github.com/huguangju",
    },
  },

  // 加密配置
  encrypt: {
    config: {
      "/demo/encrypt.html": ["1234"],
    },
  },

  markdown: {
    highlighter: {
      type: "shiki",
      themes: {
        light: "dark-plus",
        dark: "dark-plus",
      },
      langs: [
        "bash",
        "javascript",
        "typescript",
        "json",
        "vue",
        "markdown",
        "jsx",
      ],
    },
    codeTabs: true,
    // 图片尺寸语法：![alt =400x](url)
    imgSize: true,
    // 流程图渲染，使用 ```mermaid 代码块（mermaid 12）
    mermaid: true,
  },

  plugins: {
    blog: true,
    icon: {
      assets: "iconify",
    },
    slimsearch: true,
    comment: {
      provider: "Giscus",
      repo: "huguangju/blog",
      repoId: "MDEwOlJlcG9zaXRvcnkyNTY0NzIyNA==",
      category: "Announcements",
      categoryId: "DIC_kwDOAYdYeM4CVHFl",
    },
  },
}, { custom: true });

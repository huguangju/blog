import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { getDirname, path } from "vuepress/utils";

import theme from "./theme.js";

const __dirname = getDirname(import.meta.url);

export default defineUserConfig({
  base: "/",

  lang: "zh-CN",
  title: "半亩方塘",
  description: "半亩方塘，一个开发者的自留地。读过的、踩过的，都收在这里。",

  theme,

  // mermaid 的部分依赖（dayjs 等）是 CommonJS，需预构建，否则开发模式
  // 浏览器会报 "does not provide an export named 'default'"，图表卡在 loading。
  bundler: viteBundler({
    viteOptions: {
      optimizeDeps: {
        include: ["mermaid", "dayjs"],
      },
    },
  }),

  // 替换主题组件（需配合 theme.ts 的 custom: true）
  plugins: [
    {
      name: "theme-hope-component-overrides",
      alias: {
        "@theme-hope/components/blog/InfoList": path.resolve(
          __dirname,
          "components/BlogInfoList.vue",
        ),
        "@theme-hope/components/blog/BloggerInfo": path.resolve(
          __dirname,
          "components/NoopBloggerInfo.ts",
        ),
      },
    },
  ],

  // 和 PWA 一起启用
  // shouldPrefetch: false,
});

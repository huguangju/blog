import { defineUserConfig } from "vuepress";

import theme from "./theme.js";

export default defineUserConfig({
  base: "/",

  lang: "zh-CN",
  title: "半亩方塘",
  description: "半亩方塘，一个开发者的自留地。读过的、踩过的，都收在这里。",

  theme,

  head: [
    ["link", { rel: "preconnect", href: "https://chinese-fonts-cdn.deno.dev" }],
    [
      "link",
      {
        href: "https://chinese-fonts-cdn.deno.dev/packages/lxgwwenkai/dist/LXGWWenKai-Regular/result.css",
        rel: "stylesheet",
      },
    ],
  ],

  // 和 PWA 一起启用
  // shouldPrefetch: false,
});

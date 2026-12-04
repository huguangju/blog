import { defineUserConfig } from "vuepress";

import theme from "./theme.js";

export default defineUserConfig({
  base: "/",

  lang: "zh-CN",
  title: "半亩方塘",
  description: "半亩方塘，一个开发者的自留地。读过的、踩过的，都收在这里。",

  theme,

  // 和 PWA 一起启用
  // shouldPrefetch: false,
});

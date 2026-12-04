import { navbar } from "vuepress-theme-hope";

export default navbar([
  "/",
  {
    text: "前端",
    icon: "code",
    prefix: "/frontend/",
    children: [
      {
        text: "源码解析",
        icon: "search",
        link: "source-code/",
      },
      {
        text: "前端工程化",
        icon: "tool",
        link: "engineering/",
      },
      {
        text: "性能优化",
        icon: "speed",
        link: "performance/",
      },
    ],
  },
  {
    text: "算法",
    icon: "calculator",
    link: "/algorithm/",
  },
  {
    text: "读书",
    icon: "read",
    link: "/reading/",
  },
  {
    text: "导航",
    icon: "share",
    link: "/resources/",
  },
]);

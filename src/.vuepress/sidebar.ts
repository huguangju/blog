import { sidebar, arraySidebar } from "vuepress-theme-hope";

export default sidebar({
  // 前端：按主题组织
  "/frontend/": arraySidebar([
    "",
    "source-code/",
    "engineering/",
    "performance/",
  ]),
  "/frontend/source-code/": arraySidebar([""]),
  "/frontend/vue/": "structure",
  "/frontend/utils/": "structure",
  "/frontend/engineering/": "structure",
  "/frontend/performance/": "structure",

  // 算法：内容较少，先扁平
  "/algorithm/": arraySidebar(["", "sliding-window"]),

  // 读书：按书组织
  "/reading/": arraySidebar(["", "technical/"]),
  "/reading/technical/": arraySidebar([
    "",
    "react-design-principles/",
    "vue-design-and-achieve/",
    "programming-typescript/",
  ]),
  "/reading/technical/react-design-principles/": "structure",
  "/reading/technical/vue-design-and-achieve/": "structure",
  "/reading/technical/programming-typescript/": "structure",

});

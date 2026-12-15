import { defineClientConfig } from "vuepress/client";

// 自托管字体：Inter（西文）、霞鹜文楷屏幕阅读版（中文）、Maple Mono（代码）
import "@fontsource-variable/inter";
import "@fontsource/maple-mono/400.css";
import "lxgw-wenkai-screen-webfont/lxgwwenkaiscreen.css";

import Live2DPet from "./components/Live2DPet.vue";
import RubikViewer from "./components/RubikViewer.vue";

// active-header-links 滚动同步 URL hash 时，会在导航状态上写入该标记
const SKIP_SCROLL_RESTORATION_KEY = "__VUEPRESS_SKIP_SCROLL_RESTORATION__";

const isSkippedNavigation = (to: unknown): boolean => {
  if (typeof to !== "object" || to === null) return false;

  const state = (to as { state?: Record<string, unknown> }).state;

  return state?.[SKIP_SCROLL_RESTORATION_KEY] === true;
};

export default defineClientConfig({
  // 挂在应用根节点：只初始化一次，路由切换时不会被销毁重建
  rootComponents: [Live2DPet],

  enhance({ app, router }) {
    // 魔方图文组件，按需加载 cubing.js
    app.component("RubikViewer", RubikViewer);

    // 服务端渲染没有 DOM
    if (typeof window === "undefined") return;

    // 主题为了配合页面过渡设置了 scrollBehavior，但它不识别 VuePress 的
    // 跳过滚动标记：active-header-links 同步 hash 时会被主题拉回标题位置。
    // 这里记录跳过标记，并让 scrollBehavior 跳过对应导航。
    let skipNextScroll = false;
    const originalReplace = router.replace.bind(router);

    router.replace = ((to, ...args) => {
      if (isSkippedNavigation(to)) skipNextScroll = true;

      return originalReplace(to, ...args);
    }) as typeof router.replace;

    const originalScrollBehavior = router.options.scrollBehavior;

    router.options.scrollBehavior = (to, from, savedPosition) => {
      if (skipNextScroll) {
        skipNextScroll = false;

        return false;
      }

      return originalScrollBehavior?.(to, from, savedPosition);
    };
  },
});

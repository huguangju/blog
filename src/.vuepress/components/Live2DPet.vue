<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { withBase } from "vuepress/client";

import type { Widget } from "l2d-widget";

// 模型放在 .vuepress/public 下，构建时原样复制，使用 withBase 兼容子路径部署
const MODEL_PATH = "/live2d/hijiki/model.json";

// 与主题色一致的低饱和墨绿
const PRIMARY_COLOR = "rgba(63, 157, 128, 0.9)";

// 小屏适当缩小模型，避免遮挡正文
const getWidgetSize = (): number => (window.innerWidth < 768 ? 200 : 280);

let widget: Widget | undefined;
let disposed = false;

onMounted(async () => {
  try {
    // 动态导入，避免 VuePress SSR 阶段执行依赖 DOM / WebGL 的代码
    const { createWidget } = await import("l2d-widget");

    // 异步导入期间组件可能已卸载
    if (disposed) return;

    widget = createWidget({
      model: {
        path: withBase(MODEL_PATH),
        tips: {
          welcomeMessage: ["看山是山，看水是水。", "既坐于此，且安此心。"],
          messages: [
            "山不动，心自远。",
            "水流过，不必留。",
            "念起即觉，觉而不随。",
            "读罢即忘，忘亦是得。",
            "行到水穷处，坐看云起时。",
          ],
          typing: {
            param: "PARAM_MOUTH_OPEN_Y",
            speed: 90,
          },
          duration: 4000,
          interval: 8000,
        },
      },
      position: "bottom-left",
      size: getWidgetSize(),
      primaryColor: PRIMARY_COLOR,
      transitionType: "fade",
    });
  } catch (error) {
    console.error("[live2d] 宠物加载失败:", error);
  }
});

onBeforeUnmount(() => {
  disposed = true;
  widget?.destroy();
  widget = undefined;
});
</script>

<template>
  <!-- Widget 自行向 body 挂载 canvas 和 UI，这里只作为生命周期锚点 -->
  <div class="live2d-pet-anchor" aria-hidden="true" />
</template>

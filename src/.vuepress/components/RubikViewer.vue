<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { loadTwistyPlayer } from "./cubing-loader.js";

interface Props {
  /** 要播放的公式；留空则只展示 setup 指向的状态 */
  alg?: string;
  /** 演示的起始状态（白色朝下持握，先 z2 再执行后续动作） */
  setup?: string;
  /** 图注 */
  caption?: string;
  /** 画布高度（像素） */
  height?: number;
  /** 相机纬度，负值从下方观察 */
  cameraLatitude?: number;
}

const props = withDefaults(defineProps<Props>(), {
  alg: "",
  setup: "",
  caption: "",
  height: 297,
});

type Status = "idle" | "loading" | "ready" | "error";

const stage = ref<HTMLElement | null>(null);
const status = ref<Status>("idle");

let player: HTMLElement | null = null;
let observer: IntersectionObserver | null = null;
let disposed = false;
let requested = false;

const statusText = computed(() =>
  status.value === "error"
    ? "3D 魔方加载失败，请检查网络后刷新页面"
    : "正在加载 3D 魔方…",
);

const applyAttributes = (element: HTMLElement): void => {
  element.setAttribute("puzzle", "3x3x3");
  element.setAttribute("hint-facelets", "none");
  element.setAttribute("background", "none");

  if (props.alg) element.setAttribute("alg", props.alg);
  if (props.setup) {
    element.setAttribute("experimental-setup-alg", props.setup);
  }
  if (typeof props.cameraLatitude === "number") {
    element.setAttribute("camera-latitude", String(props.cameraLatitude));
  }

  element.style.display = "block";
  element.style.width = "100%";
  element.style.height = "100%";
};

const render = async (): Promise<void> => {
  if (disposed || !stage.value) return;

  status.value = "loading";

  try {
    await loadTwistyPlayer();
  } catch (error) {
    console.error("[rubik] 播放器加载失败:", error);
    status.value = "error";

    return;
  }

  if (disposed || !stage.value) return;

  player?.remove();

  const element = document.createElement("twisty-player");
  applyAttributes(element);
  stage.value.appendChild(element);
  player = element;
  status.value = "ready";
};

const requestRender = (): void => {
  if (requested || disposed) return;
  requested = true;
  observer?.disconnect();
  void render();
};

onMounted(() => {
  disposed = false;

  if (!stage.value) return;

  if (typeof IntersectionObserver === "undefined") {
    requestRender();

    return;
  }

  // 滚动到附近再加载，避免一篇文章同时创建多个 3D 画布
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) requestRender();
    },
    { rootMargin: "200px 0px" },
  );
  observer.observe(stage.value);
});

watch(
  () => [props.alg, props.setup, props.cameraLatitude],
  () => {
    if (requested) void render();
  },
);

onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  player?.remove();
  player = null;
});
</script>

<template>
  <div class="rubik-viewer">
    <div
      ref="stage"
      class="rubik-viewer__stage"
      :style="{ height: `${height}px` }"
      aria-label="可拖动旋转的三维魔方演示"
    >
      <p
        v-if="status !== 'ready'"
        class="rubik-viewer__status"
        :class="{ 'rubik-viewer__status--error': status === 'error' }"
      >
        {{ statusText }}
      </p>
    </div>
    <p v-if="caption" class="rubik-viewer__caption">{{ caption }}</p>
  </div>
</template>

<style scoped>
.rubik-viewer {
  width: 100%;
  max-width: 400px;
  margin: 1.5rem auto;
}

.rubik-viewer__stage {
  position: relative;
  width: 100%;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-alt);
  overflow: hidden;
  overscroll-behavior: contain;
}

.rubik-viewer__status {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 1.5rem;
  color: var(--vp-c-text-mute);
  font-size: 0.85rem;
  text-align: center;
}

.rubik-viewer__status--error {
  color: var(--vp-c-danger, #c2410c);
}

.rubik-viewer__caption {
  margin: 0.5rem 0 0;
  color: var(--vp-c-text-mute);
  font-size: 0.8rem;
  line-height: 1.6;
  text-align: center;
}
</style>

<script setup lang="ts">
import { computed, ref } from "vue";
import {
  ArticleIcon,
  ArticlesInfo,
  CategoriesInfo,
  CategoryIcon,
  TagIcon,
  TagsInfo,
  TimelineIcon,
  TimelineList,
} from "vuepress-theme-hope/blog";
import { DropTransition } from "vuepress-theme-hope/client";

// 标签置首、文章置末，与导航顺序保持一致
const TYPES = [
  {
    key: "timeline",
    label: "时间轴",
    icon: TimelineIcon,
    component: TimelineList,
  },
  { key: "tag", label: "标签", icon: TagIcon, component: TagsInfo },
  {
    key: "category",
    label: "分类",
    icon: CategoryIcon,
    component: CategoriesInfo,
  },
  { key: "article", label: "文章", icon: ArticleIcon, component: ArticlesInfo },
] as const;

type BlogType = (typeof TYPES)[number]["key"];

const activeType = ref<BlogType>("timeline");

const activeComponent = computed(
  () =>
    TYPES.find(({ key }) => key === activeType.value)?.component ?? TagsInfo,
);

const selectType = (key: BlogType): void => {
  activeType.value = key;
};
</script>

<template>
  <div class="vp-blog-infos">
    <div class="vp-blog-type-switcher">
      <button
        v-for="({ key, label, icon }) in TYPES"
        :key="key"
        type="button"
        class="vp-blog-type-button"
        @click="selectType(key)"
      >
        <div
          class="vp-blog-type-icon-wrapper"
          :class="{ active: activeType === key }"
          :aria-label="label"
          data-balloon-pos="down"
        >
          <component :is="icon" />
        </div>
      </button>
    </div>
    <DropTransition>
      <component :is="activeComponent" />
    </DropTransition>
  </div>
</template>

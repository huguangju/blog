import { defineComponent } from "vue";

// 用空组件替换博主信息卡
export default defineComponent({
  name: "BloggerInfo",
  setup() {
    return () => null;
  },
});

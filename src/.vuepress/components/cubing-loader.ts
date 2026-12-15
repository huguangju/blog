const SCRIPT_URL = "https://cdn.cubing.net/v0/js/cubing/twisty";
const ELEMENT_NAME = "twisty-player";
const LOADED_FLAG = "data-cubing-twisty";
const LOAD_TIMEOUT = 15_000;

let pending: Promise<void> | null = null;

const whenDefined = (): Promise<void> => {
  if (customElements.get(ELEMENT_NAME)) return Promise.resolve();

  return new Promise((resolve) => {
    customElements.whenDefined(ELEMENT_NAME).then(() => resolve());
  });
};

const withTimeout = (promise: Promise<void>): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("twisty-player 加载超时")),
      LOAD_TIMEOUT,
    );

    promise.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

const injectScript = (): Promise<void> =>
  new Promise((resolve, reject) => {
    if (document.querySelector(`script[${LOADED_FLAG}]`)) {
      resolve();

      return;
    }

    const script = document.createElement("script");
    script.type = "module";
    script.src = SCRIPT_URL;
    script.setAttribute(LOADED_FLAG, "");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("twisty embed script 加载失败")),
      { once: true },
    );
    document.head.appendChild(script);
  });

/**
 * 按需加载 cubing.js 的 twisty 播放器，并等待自定义元素注册完成。
 * 同一页面内的多个组件共用同一次加载。
 */
export const loadTwistyPlayer = (): Promise<void> => {
  // 服务端渲染没有 DOM
  if (typeof window === "undefined") return Promise.resolve();

  if (!pending) {
    pending = withTimeout(injectScript().then(whenDefined)).catch(
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
  }

  return pending;
};

---
title: 前端缓存与技术方案
date: 2023-02-17
category:
  - 前端
tag:
  - 缓存
  - 性能优化
---

缓存是把计算或传输的结果暂存在更快的介质里，下次直接复用。对前端而言，缓存要解决的核心问题是：**在正确的时间复用正确的资源，并在资源更新时及时失效**。

前端涉及的缓存大致分三层：

1. **HTTP 缓存**：浏览器与服务器通过首部字段约定资源能否复用、复用多久，以及过期后如何校验。
2. **浏览器缓存与存储**：Memory Cache、Disk Cache、Service Worker Cache，以及 Cookie、Web Storage、IndexedDB 等。
3. **共享缓存**：CDN、反向代理等，按 HTTP 首部在多个用户之间复用响应。

本文重点讨论前两层，以及实际项目中的资源缓存方案。

<!-- more -->

## HTTP 缓存

### 首部字段

HTTP 报文由起始行、首部和正文组成。与缓存相关的是请求头（Request Headers）和响应头（Response Headers）中的首部字段，格式为 `字段名: 字段值`：

```http
Content-Type: text/javascript
```

常用缓存首部如下：

| 首部 | 位置 | 作用 |
| --- | --- | --- |
| `Expires` | 响应 | 绝对过期时间 |
| `Cache-Control` | 通用 | 缓存策略，多个指令用逗号分隔 |
| `Date` | 通用 | 报文生成时间 |
| `Age` | 响应 | 响应在共享缓存中已存放的秒数 |
| `Last-Modified` | 响应 | 资源最后修改时间 |
| `If-Modified-Since` | 请求 | 携带上次的 `Last-Modified` 做校验 |
| `ETag` | 响应 | 资源版本标识 |
| `If-None-Match` | 请求 | 携带上次的 `ETag` 做校验 |
| `Vary` | 响应 | 声明内容协商依赖的请求头 |

### 强缓存

命中强缓存时，浏览器不发送请求，直接使用本地副本（Network 面板中显示 `from memory cache` 或 `from disk cache`）。

#### Expires

HTTP/1.0 定义的响应首部，给出缓存的**绝对过期时间**：

```http
Expires: Wed, 11 May 2023 03:50:47 GMT
```

绝对时间依赖客户端时钟，用户修改系统时间后判断会不准确，因此已不推荐单独使用。

#### Cache-Control

HTTP/1.1 定义，优先级高于 `Expires`。常用指令：

```http
Cache-Control: public, max-age=3600, s-maxage=86400
```

- `max-age=3600`：从响应生成时间起 3600 秒内视为新鲜。
- `s-maxage=86400`：只对 CDN、代理这类共享缓存生效，并覆盖共享缓存中的 `max-age` 和 `Expires`。
- `public`：允许共享缓存存储；`private`：只允许浏览器缓存，共享缓存不得存储，`s-maxage` 也随之失效。
- `no-cache`：允许存缓存，但**每次使用前必须向服务器校验**。它并不等于不缓存。
- `no-store`：完全禁止存储，是真正意义上的“不缓存”。
- `must-revalidate`：过期后必须校验，不能继续使用过期副本。
- `immutable`：在新鲜期内内容不会变化，浏览器刷新时也无需校验，适合带内容哈希的资源。
- `stale-while-revalidate=60`：过期后 60 秒内可先返回旧副本，同时后台异步校验。

`no-cache` 也可以出现在请求头中，要求缓存不要直接使用已存副本，先向服务器校验。

#### 新鲜度与使用期

强缓存是否命中，取决于缓存副本是否“新鲜”：

```text
新鲜度 = max-age（max-age 存在时）
新鲜度 = expires - date（否则）

使用期 ≈ max(0, 收到响应的时间 - date, Age) + (当前时间 - 收到响应的时间)

命中强缓存 ⇔ 使用期 < 新鲜度
```

`Date` 是服务器生成响应的时间，`Age` 是共享缓存已存放的时长。“当前时间”取的是客户端本地时间，把系统时间改到未来，仍可能让缓存提前失效；`max-age` 用的是相对时间，也避不开这一点。

### 协商缓存

强缓存失效后，浏览器携带缓存标识向服务器发起请求，由服务器判断资源是否变化：

- 未变化：返回 `304 Not Modified`，无响应正文，浏览器继续使用本地副本；
- 已变化：返回 `200` 和新资源，浏览器更新缓存。

#### Last-Modified 与 If-Modified-Since

服务器通过 `Last-Modified` 返回资源最后修改时间，浏览器下次请求时放进 `If-Modified-Since`：

```http
Last-Modified: Fri, 14 May 2023 17:23:13 GMT
If-Modified-Since: Fri, 14 May 2023 17:23:13 GMT
```

局限：

- 精度只到秒，同一秒内多次修改无法识别；
- 依赖服务器时间，服务器时钟不准或文件时间被改写都会导致误判；
- 文件内容未变但 mtime 变化（例如重新构建、拷贝文件）会误判为已更新，白白返回 `200`。

#### ETag 与 If-None-Match

`ETag` 是资源内容的版本标识，服务器可以用内容哈希、版本号或时间戳生成：

```http
ETag: "29322-09SpAhH3nXWd8KIVqB10hSSz66"
If-None-Match: "29322-09SpAhH3nXWd8KIVqB10hSSz66"
```

- **强 ETag**：要求内容逐字节一致；
- **弱 ETag**：以 `W/` 开头，例如 `W/"abc123"`，表示语义等价即可。

ETag 比修改时间更精确，但服务器需要计算或维护标识，比如生成内容哈希会带来额外开销。当请求同时带有 `If-None-Match` 和 `If-Modified-Since` 时，**服务器应优先使用 `If-None-Match`**。

#### 协商缓存流程

```mermaid
flowchart TD
  A[发起请求] --> B{本地有缓存?}
  B -- 否 --> C[向服务器请求资源]
  C --> D[按响应头保存缓存]
  B -- 是 --> E{强缓存是否新鲜?}
  E -- 是 --> F[直接使用缓存]
  E -- 否 --> G[携带 If-None-Match / If-Modified-Since 请求服务器]
  G --> H{资源是否变化?}
  H -- 未变化 --> I[304 Not Modified 继续使用本地缓存]
  H -- 已变化 --> J[200 返回新资源 更新缓存]
```

### 启发式缓存

当响应既没有 `Expires` 也没有 `max-age` 时，浏览器可能启用启发式缓存，按经验估算新鲜期。常见做法是取 `Date - Last-Modified` 时长的 10%，不同浏览器实现有差异：

```text
启发式新鲜度 ≈ (Date - Last-Modified) × 10%
```

启发式缓存不可控，容易过早或过晚失效。生产环境应显式设置缓存头，不要依赖它。

## 实践方案：HTML 协商，静态资源强缓存

单页应用首次加载时先取 HTML，再请求 JS、CSS 等资源。打包工具会为资源生成带内容哈希的文件名，内容变化则文件名变化；而 HTML 文件名固定。

由此得到基本策略：

| 资源 | 缓存策略 | 原因 |
| --- | --- | --- |
| HTML | `no-cache` + `ETag`/`Last-Modified` | 文件名不变，必须每次校验，避免拿到旧入口 |
| JS、CSS、字体 | `public, max-age=31536000, immutable` | 文件名含 hash，内容变则 URL 变 |
| 不带 hash 的图片等 | 命名加版本号，或较短 `max-age` + 协商缓存 | 无法通过 URL 变化失效 |
| 接口数据 | 按业务设置，通常 `private, no-cache` 或 `no-store` | 往往含用户私有数据 |

让 HTML 走协商缓存，关键是先让它的强缓存立即失效：

```http
Cache-Control: no-cache
ETag: "abc123"
```

`no-cache` 允许浏览器存 HTML，但每次使用前都向服务器确认。也可以写成 `max-age=0, must-revalidate`，语义基本相同。注意不要对 HTML 用 `no-store`，否则每次都要完整下载。

### 文件名哈希

Webpack 中常见的三种哈希：

| 占位符 | 粒度 | 说明 |
| --- | --- | --- |
| `[hash]` / `[fullhash]` | 整个构建 | 任意文件变化都会改变所有文件名，缓存命中率低 |
| `[chunkhash]` | chunk | 按 chunk 内容生成，变化的 chunk 才换名 |
| `[contenthash]` | 文件内容 | 内容不变则文件名不变，最推荐用于资源文件 |

实践中对 JS、CSS 使用 `[contenthash]`：

```js
// webpack.config.js
module.exports = {
  output: {
    filename: "assets/[name].[contenthash:8].js",
    chunkFilename: "assets/[name].[contenthash:8].chunk.js",
  },
};
```

CSS 也使用 `contenthash`，可以避免只改 JS 时 CSS 文件被连带改名。

### Nginx 配置

```nginx
server {
  # HTML：允许缓存，但每次使用前向服务器校验
  location ~* \.(html|htm)$ {
    add_header Cache-Control "no-cache";
  }

  # 带内容哈希的静态资源：长期强缓存
  location ~* \.(js|css|png|jpg|jpeg|gif|svg|woff2)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
}
```

也可以用 `expires 1d;` 设置较短有效期，Nginx 会自动输出 `Cache-Control: max-age=86400` 和对应的 `Expires`。注意 `add_header` 默认只对 2xx、3xx 响应生效，需要覆盖错误响应时加 `always`。子级一旦定义了自己的 `add_header`，父级的 `add_header` 将不再被继承，配置时要避免遗漏公共首部。

如果使用 CDN，把它当作共享缓存：用 `s-maxage` 控制 CDN 的过期时间，发布新版本时主动刷新 CDN 缓存，或依靠带 hash 的文件名自然失效。

### 浏览器刷新与调试

Chrome 提供三种加载模式（在刷新按钮上右键可见）：

- **正常重新加载**：`Cmd/Ctrl + R`（即 F5），优先使用缓存，必要时发条件请求。
- **硬性重新加载**：`Cmd/Ctrl + Shift + R`（即 Ctrl + F5），请求会带上 `Cache-Control: no-cache` 和兼容 HTTP/1.0 的 `Pragma: no-cache`。它**只是绕过缓存，并没有清空缓存**。
- **清空缓存并硬性重新加载**：清空本地缓存后再请求。

硬性重新加载后仍有资源命中缓存，通常是因为这些资源是页面加载完成后由脚本异步插入的，没有带上禁用缓存的首部。开发者工具 Network 面板勾选 `Disable cache` 则会全局禁用缓存，异步资源也不会读取缓存。

base64 图片通常直接从内存缓存读取，因为浏览器会把它随页面数据一起保存在内存中。

## 浏览器侧缓存

### Memory Cache 与 Disk Cache

HTTP 缓存的副本主要存放在两个位置：

| 位置 | 特点 |
| --- | --- |
| Memory Cache | 存在内存中，读取最快；页面会话结束即释放，容量小 |
| Disk Cache | 存在磁盘中，持久化；读取较慢，容量大，受 HTTP 首部控制失效 |

资源加载时，浏览器大致按以下顺序查找：

1. 有 Service Worker 接管时，先经过 Service Worker；
2. 查 Memory Cache；
3. 查 Disk Cache；
4. 都没有则走网络请求，并按响应头写入缓存。

并非所有资源都会被内存缓存：base64 图片几乎总在内存，CSS 更容易进入磁盘缓存，JS 和图片是否进入内存缓存则与加载时机有关。

### Preload 与 Prefetch

两者都是资源提示，但用途不同：

```html
<!-- 当前页面马上要用，高优先级提前下载 -->
<link rel="preload" href="/assets/app.js" as="script" />

<!-- 下一个页面可能要用，空闲时低优先级下载 -->
<link rel="prefetch" href="/assets/next-page.js" as="script" />
```

- `preload` 用于当前页面的关键资源，由浏览器以较高优先级提前请求，需要配合 `as` 指定资源类型；它只是提前下载，是否可复用仍受 HTTP 缓存头约束，服务端返回 `no-store` 时不会被缓存。
- `prefetch` 用于后续页面资源，在浏览器空闲时下载，通常落入磁盘缓存；如果页面切换较快或缓存被清理，预取可能白费。

## Service Worker

### PWA

PWA（Progressive Web App）让 Web 应用具备接近原生应用的体验，核心是 **Web App Manifest + Service Worker + HTTPS**。它可以离线使用、添加到桌面、接收推送，也可以从浏览器直接安装，不经过应用商店。

### Service Worker 的作用

Service Worker 是运行在浏览器后台线程中的 JavaScript 脚本，独立于页面主线程，可以拦截网络请求并返回自定义响应，依赖 [Cache API](https://developer.mozilla.org/zh-CN/docs/Web/API/Cache) 和 [Fetch API](https://developer.mozilla.org/zh-CN/docs/Web/API/Fetch_API) 实现离线缓存。

它由事件驱动，空闲时会被浏览器终止，但**注册关系和 Cache Storage 会保留**，页面关闭后再次访问仍会经过它。出于安全要求，Service Worker 只能在 HTTPS 或 localhost 下使用。

Service Worker 的缓存不受 HTTP 缓存头自动管理，缓存何时更新、何时删除都由脚本决定，因此需要设计版本号和清理策略。

### 生命周期

1. **注册**：页面调用 `navigator.serviceWorker.register()` 注册脚本。
2. **安装（install）**：浏览器下载脚本并触发 `install` 事件，通常在这里预缓存静态资源。
3. **等待（waiting）**：新版本安装完成后进入等待，直到旧页面全部关闭；也可以调用 `skipWaiting()` 跳过等待，让新版本立即激活。
4. **激活（activate）**：触发 `activate` 事件，适合清理旧缓存、调用 `clients.claim()` 接管当前页面。
5. **运行（fetch）**：页面请求经过 `fetch` 事件，由脚本决定读缓存还是走网络。
6. **更新**：脚本文件内容变化后，浏览器重新下载并走一遍安装、等待、激活流程。

注册示例：

```js
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/service-worker.js", { scope: "/" })
      .catch((error) => console.error("Service Worker 注册失败:", error));
  });
}
```

默认作用域是脚本所在目录，放在根目录即可接管整站，也可用 `scope` 指定。

一个简单的预缓存与缓存优先示例：

```js
const CACHE_NAME = "app-v1";
const PRECACHE_URLS = ["/", "/index.html", "/assets/app.css"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  );
});
```

常用策略：

| 策略 | 做法 | 适用场景 |
| --- | --- | --- |
| Cache First | 先查缓存，没有再请求网络 | 带 hash 的静态资源 |
| Network First | 先请求网络，失败再用缓存 | HTML、接口数据 |
| Stale-While-Revalidate | 先返回缓存，同时后台更新 | 更新频率不高的资源 |

更新时要注意版本切换：缓存名带版本号并在 `activate` 中删除旧缓存；`skipWaiting()` 能让新版本立即接管，但旧页面可能仍在使用旧资源，存在短暂不一致，需根据业务取舍。HTML 建议用 Network First，避免入口长期停留在旧版本。

## 存储型缓存

### 登录与 token 存储

用户登录成功后，服务端返回 token。后续请求携带 token 以验证身份，token 在客户端的保存方式决定了登录态如何维持。

**服务端 Set-Cookie**

服务端在登录响应中设置：

```http
Set-Cookie: token=xxx; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800
```

浏览器会自动保存，并在同域请求中自动携带，前端无需手动处理。`HttpOnly` 禁止 JS 读取，降低 XSS 窃取风险；`Secure` 只在 HTTPS 下发送；`SameSite` 限制跨站携带，有助于防范 CSRF。

**前端手动存储**

前端拿到 token 后写入存储，在请求头中手动携带：

```js
const token = localStorage.getItem("token");
fetch("/api/user", {
  headers: { Authorization: `Bearer ${token}` },
});
```

这种方式不依赖 Cookie，适合 App、小程序等环境，但 token 暴露给 JS，存储位置和过期清理都要自己管理。

### 常见存储方案

| 方案 | 容量 | 生命周期 | 随请求自动发送 | 特点 |
| --- | --- | --- | --- | --- |
| Cookie | 单个约 4KB | 由 `Max-Age`/`Expires` 控制 | 是 | 同域请求自动携带，适合会话标识 |
| localStorage | 约 5MB | 手动删除或清缓存前一直存在 | 否 | 同步 API，只能存字符串 |
| sessionStorage | 约 5MB | 当前标签页会话 | 否 | 同步 API，关闭标签页即清除 |
| IndexedDB | 容量大，按浏览器配额 | 持久，可在存储压力下被清理 | 否 | 异步 API，支持结构化数据和二进制 |

**Cookie**

Cookie 最初用于维持会话状态。它按域名发送，匹配的请求都会自动携带；如果静态资源放在与主站相同的域名下，Cookie 会随每个资源请求一起发送，造成额外流量。把 CDN 或静态资源放在独立域名，可以避免这个问题。原生 Cookie API 不便使用，可用 [js-cookie](https://www.npmjs.com/package/js-cookie) 简化操作。

**Web Storage**

`localStorage` 持久，`sessionStorage` 仅在当前标签页会话内有效。两者都只能存字符串，存对象前要 `JSON.stringify`，读取后 `JSON.parse`，否则会得到 `[object Object]`。需要过期时间时，可以自行封装，或使用 [web-storage-cache](https://github.com/wuchangming/web-storage-cache)。

**IndexedDB**

IndexedDB 是浏览器内置的 NoSQL 数据库，支持对象、数组、Blob、ArrayBuffer 等数据类型，适合大量结构化数据或离线数据。原生 API 较繁琐，常用 [idb](https://github.com/jakearchibald/idb) 封装。

### Application 面板

Chrome 的 Application 面板可以查看和清理 Cookie、Web Storage、IndexedDB，也能调试 Service Worker 的注册与缓存。Cookie 的 `HttpOnly` 被勾选时，表示该 Cookie 无法通过 JS 读取或修改。

## 缓存决策清单

设计缓存时依次回答几个问题：

1. 资源能否复用？是公共资源还是用户私有数据？
2. 能接受多久的旧数据？据此设置 `max-age` 或 `s-maxage`。
3. 过期后如何校验？优先用 `ETag`，必要时配合 `Last-Modified`。
4. 更新后如何失效？静态资源靠文件名 hash，HTML 靠每次协商，CDN 靠刷新缓存。
5. 数据存在哪里？会话标识用 Cookie，少量配置用 Web Storage，大量数据用 IndexedDB，离线资源用 Service Worker Cache。
6. 安全是否到位？HTTPS、`HttpOnly`、`Secure`、`SameSite` 按需配置，敏感信息不要以明文存储。

## 参考

- [前端缓存技术与方案解析 - 劳卜 - 掘金小册](https://juejin.cn/book/6994678547826606095)
- [彻底理解浏览器的缓存机制 - 掘金](https://juejin.cn/post/6992843117963509791)
- [HTTP 缓存 - MDN](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Caching)
- [RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111)
- [手写一个基于 Proxy 的缓存库 · Issue #34 · wsafight/personBlog](https://github.com/wsafight/personBlog/issues/34)

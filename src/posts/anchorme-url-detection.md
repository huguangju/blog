---
title: Anchorme.js 的 URL 检测及性能优化
date: 2025-09-18
category:
  - 前端
tag:
  - 源码解析
  - 工具库
---

[`Anchorme.js`](https://github.com/alexcorvi/anchorme.js) 是一个轻量级、高性能的 JS 库，用来在文本里找出 URL、电子邮件和其他链接，把它们变成可点击的 `<a>` 标签，同时不破坏已有的 HTML 结构。聊天应用、评论系统、社交媒体这类要处理用户生成内容的地方，都会遇到“把纯文本里的链接变可点”的需求。

它的难点不在“能识别链接”，而在识别得准：括号算不算链接的一部分、已经包在 `<a>` 里的文本要不要跳过、`example.com` 这种字符串到底是不是域名。这些边界情况才是麻烦所在。

<!-- more -->

## 先看一次调用

安装后，直接把整段文本交给它：

```typescript
npm install anchorme

import anchorme from "anchorme";

const text = "访问 example.com 或发邮件到 user@example.com";
const result = anchorme(text);
// 访问 <a href="http://example.com">example.com</a> 或发邮件到 <a href="mailto:user@example.com">user@example.com</a>
```

没有协议的 URL 会自动补 `http://`，邮箱补 `mailto:`，文件路径补 `file:///`。

需要更多控制时，可以传选项对象：给 `<a>` 加属性（`target`、`class` 等，可静态配置，也可用函数按链接内容决定），用 `truncate` 截断长链接，用 `middleTruncation` 从中间截断。

还可以用 `exclude` 按函数排除某类链接（比如 `anchorme.validate.file` 排除文件路径），或用 `exclude: true` 直接关掉转换；用 `protocol` 统一指定协议（如 HTTPS）或按链接内容动态决定；用 `specialTransform` 做特殊转换，比如把 YouTube 链接换成 iframe、图片链接换成 `<img>`。这些选项都建立在同一套检测结果上，所以先理解检测流程更有用。

## 难点在边界，不在“找链接”

匹配 `https://...` 不难。难的是下面这些情况：

+ URL 前后可能有括号、引号，需要判断标点属于链接还是正文。
+ URL 可能已经在 HTML 标签或属性里，不能重复包一层链接。
+ `not.a.url` 看着像域名，但 TLD 不合法。
+ 国际化域名（IDN）和非拉丁字符会让判断更复杂。
+ HTTP、HTTPS、FTP、邮箱、文件路径的规则各不相同。

Anchorme.js 把这些拆成一条流水线：检测 → 验证 → 转换，入口是 `list()`。下面按顺序看每一步。

## 第一步：一条正则扫完全文

`src/regex.ts` 里先定义三段模式：邮箱、URL、文件路径。

```typescript
// src/regex.ts
const email = `\\b(mailto:)?${emailAddress}@(${domain}|${ipv4})`;
const url = `(${fqdn})${path}?`;
const file = `(file:\\/\\/\\/)(?:[a-z]+:(?:\\/|\\\\)+)?([\\w.]+(?:[\\/\\\\]?)+)+`;
```

这些模式最后拼成一条正则，覆盖 URL、Email、FTP、IP 和文件路径。它优先使用后行断言（Lookbehind），以获得更好的性能；浏览器不支持时，退回不使用后行断言的版本（`final1` / `final2`）。

一条正则承担了 99% 的检测工作。文本只扫一遍，不用为 URL、邮箱、文件各跑一轮，这是性能的底子。

## 第二步：括号算不算链接的一部分

URL 后面常跟着标点。`http://example.com/page_(1)` 末尾的 `)` 是链接的一部分，而 `(http://example.com)` 外面的 `)` 不是。`checkParenthesis()` 用两次计数解决这个问题：

```typescript
// checkParenthesis() 的核心判断（开闭符号相同的情况另有分支）
if (nextChar !== closing) {
  return false;
}

const openCount = target.split(opening).length - 1;
const closeCount = target.split(closing).length - 1;

// 开闭符号不同：目标串里多一个开符号，后面的闭符号就归链接
return openCount - closeCount === 1;
```

先看目标串后面紧跟的字符是不是闭符号；不是就直接排除。是的话，统计目标串里开、闭符号各出现多少次。开符号比闭符号多一个，说明目标串里有一个没闭合的开符号，后面这个闭符号正好补上，应该算进链接。

引号这类开闭相同的符号，则看目标串里该符号的总数是奇数还是偶数：奇数说明有未配对的引号，后面的引号归链接；偶数说明已经配对，后面是新的开头。

这段判断只数符号，不做完整解析，开销很小。

## 第三步：别碰已经存在的链接

把文本里的 URL 变成 `<a>` 之前，要先确认它不在 HTML 结构里。Anchorme 查两个地方。

一是属性值。`isInsideAttribute()` 用两条正则判断当前位置是否还在等引号闭合的 HTML 属性或 CSS `url()` 里：

```typescript
export function isInsideAttribute(prevFragment: string) {
  return (
    /\s[a-z0-9-]+=('|")$/i.test(prevFragment) ||
    /: ?url\(('|")?$/i.test(prevFragment)
  );
}
```

这样 `href="https://example.com"` 里的 URL 不会被再包一层链接。

二是已有的 `<a>` 标签。`isInsideAnchorTag()` 看完整输入：目标前面要有 `<a`，`<a` 和目标之间不能出现 `</a>`，目标后面还不能紧跟引号。它用零宽断言完成这些判断，最后一条把属性值里的 URL 排除掉。

检查通过才会转换，所以不会生成嵌套链接，也不会破坏原有结构。

## 第四步：长得像，不等于就是

还有一类误报：字符串长得像域名，但根本不是，比如 `not.a.url`。对没有协议的候选，Anchorme 会拿 `src/dictionary` 里的 TLD 列表去查，判断它是否在 IANA 的官方列表里：

```typescript
// result 是解析结果，iidxes 是捕获组索引表
const TLDsRgex = new RegExp(`^(${TLDs})$`, "i");

if (
  tld &&
  !protocol &&
  !result[iidxes.email.protocol] &&
  !tld.startsWith("xn--") &&
  !TLDsRgex.test(tld)
) {
  continue;
}
```

同时还会看端口号、IP 地址格式和邮箱域名。TLD 不在列表里、又不是邮箱、没有显式协议的，直接跳过，不生成链接。`xn--` 开头的是 IDN 的 Punycode 编码，代码不按标准 TLD 列表判它无效，而是单独放行。

这一步是白名单校验，能挡掉不少 `not.a.url` 之类的误报。

## 第五步：拆开，再拼成 `<a>`

验证通过后，解析器会把链接拆成协议、主机、路径、查询参数和哈希；主机为空时还会单独匹配 IPv6 地址。`transform()` 再按固定顺序组装：

1. `specialTransform` 优先执行，比如把 YouTube 链接换成 iframe。
2. `exclude` 命中就原样返回，不转换。
3. 补协议：用户配置优先，其次保留原协议；都没有时，邮箱补 `mailto:`，文件补 `file:///`，普通 URL 补 `http://`。
4. 按 `truncate` 和 `middleTruncation` 决定显示文本。
5. 合并 `attributes`，拼出 `<a>` 标签。

顺序不能乱：特殊转换和排除要先于协议补全，属性最后才拼进去。

## 扩展：先自定义，后核心

扩展是一个只有两个字段的对象：`test` 是正则，`transform` 接收匹配到的字符串并返回 HTML。处理文本时，Anchorme 先跑扩展，再跑核心检测：

```typescript
if (extensions) {
  for (let index = 0; index < extensions.length; index++) {
    input = input.replace(extensions[index].test, extensions[index].transform);
  }
}
```

每个扩展都基于上一个扩展处理后的文本继续替换，最终结果再交给 URL / 邮箱检测。这样 @提及、# 话题这类自定义规则不会干扰核心逻辑。

`test` 必须带 `g`，否则 `replace` 只处理第一个匹配，后面的相同内容不会转换。比如 `/@(\w+)/i` 只处理第一个 @提及，`/@(\w+)/gi` 会处理全部。

一个 @提及的扩展可以这么写：

```typescript
{
  test: /@(\w|_)+/gi,
  transform: (string) =>
    `<a href="/users/${string.substring(1)}" class="mention">${string}</a>`
}
```

`#` 话题和行内代码同理，只是 `test` 和 `transform` 换一下。

## 性能：少扫、少建、少算

Anchorme.js 的高性能来自三个选择：

1. **一条正则**：用一条正则覆盖 99% 的 URL、邮箱和文件路径检测，文本只扫一遍；支持后行断言（Lookbehind）时优先用它，不支持则降级。
2. **逐段拼接**：不用 `+=` 反复重拼整段文本，而是维护一个 `newStr`，按匹配项的 `start`、`end` 索引依次追加“匹配项之前的原文 + 转换结果 + 下一个匹配项之前的原文”。整个过程非递归，临时字符串少，GC 压力也小。处理长文档时，性能也不会像反复 `+=` 那样明显衰减。
3. **预计算索引**：初始化时就把类型标记和 URL 各组成部分对应的捕获组索引写进 `iidxes`：

```typescript
const iidxes = {
  isFile: 8,
  isEmail: 2,
  isURL: 11,
  url: { TLD: [18, 6], protocol: [15, 22], host: [17], port: 21, path: 24 }
};
```

匹配一次之后，直接按索引取协议、主机、端口、路径，类型判断也只看对应捕获组有没有值，不用再跑一次正则，也不用 `split` 拆分字符串。

前两点减少遍历和临时对象，第三点把解析成本挪到初始化阶段。合起来就是用空间换时间：一次匹配同时完成检测和解析。

## 可以借鉴的思路

+ **先找候选，再验证，最后转换**：检测和校验分开，正则只负责找出可能像链接的片段，TLD、HTML 上下文等规则负责收窄。
+ **标点归属用配对计数**：不要简单 trim 两端的括号和引号；数一下开闭符号，边界判断会稳得多。
+ **改写前看上下文**：确认目标不在属性值里、不在已有 `<a>` 里，再动手替换。
+ **用白名单压误报**：无协议域名过一遍 TLD 列表，可以挡掉明显无效的候选。
+ **扩展先于核心**：自定义规则链式替换，再交给核心检测；记得给正则加 `g`。
+ **把重复计算挪到初始化**：捕获组索引、TLD 正则这类东西在启动时算一次，运行时直接查表。

在自己项目里做文本链接化，不一定要照搬整个库。先按“候选 → 校验 → 转换”分三层，再把括号、上下文、TLD 这几道检查按需加上，通常就够用了。

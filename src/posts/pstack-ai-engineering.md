---
title: pstack：给 AI 编程加上工程纪律
date: 2026-12-15
category:
  - AI
tag:
  - Skill
---

AI 编程工具让写代码便宜了很多。一个需求丢给 Agent，页面、接口、测试、文档能一口气补齐。但写得快和交付得好是两码事：代码量上去了，返工、过度设计、假验证也跟着上来。

[pstack](https://github.com/cursor/plugins/tree/main/pstack) 是 Poteto（Lauren Tan）整理的一套面向编码 Agent 的工程实践。这套东西目前有 24 条以 skill 形式存放的工程原则、22 个任务 playbook，以及一批可以单独调用的 skill。README 开篇写得很直接：不是让 Agent 写得更多，而是写得更少、更可靠。

<!-- more -->

之前写过 [Matt Pocock Skills](/posts/matt-pocock-skills.html)，那套更关注怎么把研发流程拆成入口层和能力层。pstack 的切入点不同：它先给 Agent 一套工程判断标准，再用 playbook 把这些判断串进具体任务。需求澄清、规格化这些重合的部分下面不再展开。

## 1. 问题不全在模型

让 Agent 干活，翻车方式其实很固定：

| 翻车方式 | 典型表现 |
| --- | --- |
| 需求没对齐 | Agent 按自己的理解补全需求，方向从一开始就偏了 |
| 过度设计 | 一个按钮的需求长成一套组件体系、hooks 和配置对象 |
| 打补丁 | 同一类 bug 反复加 guard，没人去追第一个出错的位置 |
| 假验证 | build 通过、类型检查通过，就宣布完成 |
| 上下文污染 | 长对话里旧任务的结论被带进新任务 |

这些问题的共同点是：Agent 的局部执行力很强，但工程判断不稳定。换更强的模型能缓解一部分，剩下的得靠流程和结构。比如「先确认问题再动手」「先定数据结构再写逻辑」「改完用真实运行结果验证」，这些事情模型不是做不好，只是默认不会主动做。

Vibe coding 适合原型、一次性脚本和低风险改动。项目一复杂，口头指令就不够用了。pstack 没有再加一套更重的流程，而是把这些判断写成 Agent 能加载的规则，再根据任务风险决定调用哪些。

## 2. pstack 的组成

pstack 不只是 prompt 合集。它把工程经验拆成三个层次：

| 组成 | 解决什么问题 | 形态 |
| --- | --- | --- |
| Skills | 某类活具体怎么做 | 可单独调用的 `SKILL.md` |
| Principles | 什么做法算对 | 24 条短规则，按组索引 |
| Playbooks | 一类任务按什么顺序推进 | 22 个流程，由 `poteto-mode` 匹配 |

24 条原则分成五组：

| 分组 | 原则 |
| --- | --- |
| core | laziness-protocol、foundational-thinking、redesign-from-first-principles、attack-the-premise、subtract-before-you-add、minimize-reader-load、outcome-oriented-execution、experience-first、exhaust-the-design-space、build-the-lever |
| architecture | model-the-domain、boundary-discipline、type-system-discipline、make-operations-idempotent、migrate-callers-then-delete-legacy-apis、separate-before-serializing-shared-state |
| verification | prove-it-works、fix-root-causes、sequence-verifiable-units、test-behavior-not-implementation、explain-the-number |
| delegation | guard-the-context-window、never-block-on-the-human |
| meta | encode-lessons-in-structure |

### 2.1 `poteto-mode` 是统一入口

只装一堆 skill 会把问题转移到另一个地方：你得自己判断什么时候用哪个、按什么顺序用。pstack 的解法是给一个入口，非简单任务直接用它描述目标和约束：

```mermaid
flowchart TD
    T[任务描述] --> P[/poteto-mode/]
    P --> B{匹配 playbook}
    B --> F[feature]
    B --> G[bug fix]
    B --> R[refactoring]
    B --> H[perf]
    F --> S[architect 定接口与数据形态]
    G --> S2[先复现，再追根因]
    R --> S3[blast-radius 评估影响面]
    H --> S4[benchmark-checklist 核对数字]
    S --> V[prove-it-works 验证真实产物]
    S2 --> V
    S3 --> V
    S4 --> V
    V --> PR[opening a pr]
```

它做三件事：把任务匹配到一个 playbook，把 playbook 的步骤原样放进 todo，再在步骤触发时调用其他 skill。22 个 playbook 里常用的有 `investigation`、`bug fix`、`feature`、`refactoring`、`perf`、`prototype`、`visual parity`、`babysit`、`shipping`、`autonomous run` 和 `multi-phase plan`。

playbook 的第一步通常不是写代码：`feature` 先定数据形态，`bug fix` 先复现，`perf` 先量基线，`refactoring` 先看影响面。原则就是通过这种步骤顺序落地的。

### 2.2 官方版本和镜像

pstack 的官方位置是 [cursor/plugins 仓库](https://github.com/cursor/plugins/tree/main/pstack)，主要面向 Cursor。想在 Claude Code、Codex 等环境里用，可以选社区维护的镜像 [backnotprop/pstack](https://github.com/backnotprop/pstack)。镜像声明与上游保持同步，并重写了 Cursor 专属的 skill，README 里列出了 Claude Code、Codex、Pi、Cursor、OpenCode、Antigravity 的用法。

镜像不代表所有能力完全一致。不同 Agent 的 skill 加载方式、模型配置、子 Agent 调度都有差异，尤其是 `poteto-mode` 里的统一入口和并行编排。安装时以对应版本 README 为准。

## 3. 五条值得直接搬走的原则

24 条原则不用一次记完。下面挑五条，它们不依赖具体语言，也不依赖模型，拿来就能用。

### 3.1 懒惰协议：先删，再加

> Bias toward deletion and the smallest change that solves the problem.

AI 有个默认倾向：把「看起来完整」当成「做完了」。简单需求会被拆成多层抽象，已有问题会靠新增兼容分支解决。代码越堆越多，后来的人越来越难判断哪些是必要的。

懒惰协议要求把「增加代码」从默认动作里去掉。实现之前先问几句：

- 现有代码里有没有能直接复用的逻辑？
- 有没有过时的适配器、死代码或历史包袱可以先删？
- 这个抽象层真的被两个以上调用方需要吗？
- 换个数据结构或调用关系，是不是就不用加这层了？

配套还有两条原则：`subtract-before-you-add`（先清理再新增）和 `minimize-reader-load`（减少中间层和隐藏状态）。可以直接把这段要求交给 Agent：

```text
Apply laziness protocol.
Prefer deletion and the smallest change that solves the problem.
Avoid unnecessary abstractions and extra layers.
```

「懒惰」不是偷懒，是拒绝不必要的工作。代码生成变便宜之后，这个习惯反而更值钱。

### 3.2 基础数据结构优先：先定数据，再写逻辑

> Get the data structures right so downstream code becomes obvious.

很多代码复杂，问题出在底层数据结构，不在业务本身。看一个常见的状态管理例子：

```ts
interface TaskState {
  loading: boolean
  success: boolean
  error: boolean
}
```

三个布尔值能产生 8 种组合，业务上可能只允许「等待中、成功、失败」三种。数据结构表达不了这个约束，后续就得在各处加条件判断，防止非法组合出现。

换成可辨识联合类型，状态之间的关系就一次说清了：

```ts
type TaskState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: TaskResult }
  | { status: "error"; error: Error }
```

`success` 一定带数据，`error` 一定带错误，其他字段不存在。非法状态在编译期就写不出来，业务逻辑自然变短。

所以让 Agent 实现功能之前，与其直接说「帮我写个组件」，不如先让它回答：

1. 核心业务实体是什么？
2. 实体之间是什么关系？
3. 有哪些状态，状态之间怎么转换？
4. 哪些字段只在特定状态下有效？
5. 哪些约束可以直接用 TypeScript 类型表达？

这一步花十分钟，后面能省掉大量修补。

### 3.3 领域建模：让业务规则只有一个归属

> Encode the domain in a structure instead of scattered conditionals.

同一套业务规则散落在多个组件、hooks 和服务里，是复杂度失控的常见原因。比如「订单能否取消」：

```ts
function canCancelOrder(order: Order): boolean {
  return (
    order.status === "pending" &&
    !order.isPaid &&
    !order.isClosed
  )
}
```

如果每个页面都自己写一遍这段判断，规则一变就得逐个改；改漏一处，同一个订单在不同页面的表现就不一致。更稳的做法是让规则有明确归属：领域函数、状态机或策略对象，具体用哪种取决于复杂度。

领域建模不等于「为了 DDD 而 DDD」。判断标准很简单：这条规则是不是在多个地方重复出现、是不是有人会问「为什么这里是这个条件」。如果答案是肯定的，就把它从散落的 `if` 里收回来。

### 3.4 拿真证据证明能跑

> Verify against the real artifact, not a proxy, self-report, or "it compiles."

这条原则针对的是 AI 自我报告。Agent 完成修改后通常会总结「功能已实现、类型检查通过、构建成功」，这些信息有价值，但它们只是代理指标：

- 构建成功，不代表页面能打开；
- 类型检查通过，不代表接口数据符合预期；
- 单元测试通过，不代表完整流程能跑；
- 页面没报错，不代表交互行为符合需求。

验证要落在真实产物上。不同任务需要不同证据：

| 任务 | 更有价值的证据 |
| --- | --- |
| 页面功能 | 实际打开页面，走一遍关键交互，留下截图或录制 |
| API 接口 | 发真实请求，检查响应数据和错误分支 |
| 数据持久化 | 查数据库或存储里的实际记录 |
| 文件处理 | 检查真实生成的文件和内容 |
| 性能优化 | 同一场景下优化前后的测量数据 |
| Bug 修复 | 按复现步骤重跑一次，确认问题消失且没有引入回归 |

同组的 `test-behavior-not-implementation` 原则补上了测试这一环：测试应该断言用户能观察到的行为。测订单取消，重点是取消后订单状态和可操作项变了，而不是某个内部函数被调用了几次。

对于并发、重试、状态机和复杂解析，普通测试可能覆盖不到关键分支，pstack 还提供了 `create-formal-verification-skill`，用 TLA+、模型检查或合适的工具验证某一条性质。不是所有项目都需要，但错误代价高的地方值得做。

### 3.5 把教训编码进结构

> Encode the rule as a lint, metadata flag, runtime check, or script instead of more text.

这条原则说的是：同一条纠偏说到第二遍，就该想想能不能让错误在工程层面难以发生。

| 老问题 | 更硬的约束 |
| --- | --- |
| 总是直接 import 某个底层模块 | 收窄模块导出边界，或用 ESLint 限制导入 |
| 绕过统一 API 层发请求 | 只暴露统一入口，底层不对外 |
| 某些状态组合不合法 | 用联合类型让非法状态无法表示 |
| 提交前忘了跑检查 | Git hooks 或 CI 自动执行 |
| 某类业务错误反复出现 | 补一条针对性的测试 |
| 操作有前置条件但总被跳过 | 在 API 或领域层集中校验 |

选择哪一层，取决于问题能不能在那一层被确定性拦住。能靠结构解决的，不要退到文档。

`/correct` 就是照这个思路工作的：翻历史，找出 Agent 反复犯的错误类型，然后在能生效的最高层级修掉它，并维护一张「规则—执行手段」的对照表。

## 4. 一天的工作流怎么排

### 4.1 开工前：先把题目说清楚

需求描述不完整，返工成本通常最高。开工前可以按情况选这三个 skill：

- `/in-your-own-words`：让 Agent 用自己的话复述目标、问题和预期结果，先确认理解一致。
- `/sharpen`：把 prompt 变深而不是变长，补上「专业人士会额外考虑什么」。
- `/reframe`：连自己都说不清要做什么时，从文件和已有描述里列出两三个可能的问题，再用更准确的领域词重写需求。

给 Agent 的任务描述至少要包含五件事：

| 要素 | 写什么 |
| --- | --- |
| Goal | 要实现什么，或哪里出了问题 |
| Done check | 什么条件满足才算完成 |
| Proof | 需要提供什么证据 |
| What you know | 已有日志、错误信息、复现步骤、相关代码 |
| Constraints | 不能动什么，是否先复现，是否保持现有行为 |

不用每次都写成正式文档，但目标和完成标准必须明确。否则 Agent 只能靠猜。

### 4.2 动手前：先设计，再写代码

涉及多个模块、数据结构或系统边界的任务，不要拿到需求就开始改文件。

- `/architect`：先定调用方用法、类型和模块形状，再写跨边界的代码。
- `/arena`：同一个任务让多个模型或方案并行做，再取各自最好的部分。
- `/interrogate`：拿到 diff 后让不同模型尝试把它弄坏，只保留真正跑出来的问题。

三者的分工不一样：`architect` 关心方案本身是否合理，`arena` 适合存在多个可选方案需要比较的时候，`interrogate` 则是对抗式审查。

多方案、多模型评审，不代表结果一定更可靠。它们可能共享相似的盲区，也会产出大量重复意见。简单修改没必要启动评审；涉及架构调整、数据迁移、核心业务逻辑的任务才值得。

### 4.3 实现：控制改动范围

进入编码阶段后，重点从「让 Agent 快点写」变成「让它按项目已有设计写」。

- `/tdd`：有便宜的本地测试路径时，先写失败测试，再修。
- `/typescript-best-practices`：把类型纪律落到具体写法上。
- `/unslop`：清理 AI 生成代码里的冗余、套话和不必要复杂度。

实现阶段盯住几件事：先定数据结构；只改与需求直接相关的部分；复用项目已有的组件、工具函数和服务层；不要为想象中的未来需求提前抽象；顺手删掉已经失效的代码。

任务确实可以拆开时，`/swarm` 能把相对独立的切片分给多个子 Agent。前提是边界清楚：每个子 Agent 的输入、输出、可改文件都不重叠。必要时用 Git worktree 做隔离，避免同时改同一个文件。并行不是 Agent 越多越好，一个大任务拆给十个 Agent，冲突和重复工作会把收益吃掉。

### 4.4 验证：用真实产物说话

验证要贯穿实现过程，而不是最后补一步：

- `prove-it-works` 原则：跑真实功能、读真实数据、看真实 diff。
- `/create-verification-skill`：项目没有脚本化验证方式时，生成一个项目级 verify skill，包含功能地图和操作步骤。
- `/benchmark-checklist`：上报性能数字前，核对限速、调优、误差和重复运行。
- `/create-formal-verification-skill`：测试够不到的关键性质，用形式化工具验证。

其中项目级验证 skill 最值得投入。很多项目有单测和构建脚本，但 Agent 不知道应用怎么启动、目标页面在哪、关键操作怎么点、证据怎么收。把这些写进一个可复用流程，新功能和 bug 修复都能用同一套验证方式。

### 4.5 收尾与复盘

修改完成后，交付信息要回答五个问题：改了什么、为什么这样改、验证了什么、证据是什么、还剩什么风险。对应的 skill 有：

- `/no-comments`：审查注释，删掉掩盖问题的废话，把真实约束标出来。
- `/technical-writing`：规范提交信息、PR 描述和文档。
- `/ketchup`：把这段对话里发生的事情、等你决策的事项整理成一份可读的简报。
- `/reflect`：长任务结束后，把这次的经验写回 skill。
- `/correct`：把反复出现的错误修到结构层。
- `/automate-me`：从你的历史工作方式里草拟一个自己的 `-mode` 入口。

把这一串放到 Matt Pocock 那套 `/grill-with-docs → /to-spec → /to-tickets → /implement` 旁边看，差别就出来了：那套把阶段交接物做成 Spec 和 Tickets，pstack 把纪律放在原则和 playbook 里，文档不是硬产出。两者都不建议拿完整流程去套简单任务。

## 5. 落到自己的项目

通用 skill 不知道你的技术栈、启动方式、测试命令和模块约束。它能给方法，具体规则得自己补。

### 5.1 先建项目级验证 skill

这是投入产出比最高的一项。一个完整的验证 skill 应该让 Agent 能独立完成：

1. 识别项目环境和启动方式；
2. 确认应用真的起来了；
3. 按用户视角进入目标功能；
4. 执行关键交互和业务流程；
5. 检查实际结果并收集证据；
6. 清理测试产生的临时数据。

Web 项目可以接 Playwright、Cypress 或浏览器 CDP，桌面应用则用自身的调试能力和日志。工具选哪个不是重点，关键是把「这个项目怎么跑、怎么点、怎么证明」沉淀下来。

### 5.2 把重复错误变成约束

处理反复出现的问题，按这个顺序找修复位置：

1. **架构**：模块边界、统一入口、依赖方向，让错误路径不存在。
2. **类型**：让非法状态无法表示，把约束前移到编译期。
3. **检查**：ESLint、CI、脚本，自动发现违规。
4. **测试**：固定关键业务行为，防止回归。
5. **文档**：只留给无法自动检查、需要人类判断的约定。

`/correct` 的价值在于它不满足于「让 Agent 知道错了」，而是要求把同类错误修到能生效的最高层。只加一句 AGENTS.md 提醒，通常是最低效的做法。

### 5.3 什么时候值得封装自己的 skill

当某类任务在项目里反复出现，再考虑封装：

- 重复性强、步骤确定的，优先做脚本或工具；
- 需要判断和上下文理解的，做成 skill；
- 包含多个阶段、需要编排的，做成 playbook。

不建议一开始就给所有操作建 skill。先观察实际工作，找出真正稳定、值得复用的步骤。项目规范通常是从实际工作里长出来的，一开始很难设计。

## 6. 安装与取舍

### 6.1 安装方式

Cursor 官方插件：

```text
/add-plugin pstack
```

Claude Code 官方插件：

```bash
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins
```

Claude Code 会给插件命令加前缀，`/poteto-mode` 要写成 `/pstack:poteto-mode`。`/pstack:setup-pstack` 会把模型选择写进 `~/.claude/rules/pstack-models.md`。第三方市场的自动更新默认关闭，需要手动执行 `claude plugin update pstack@cursor-plugins`。

跨 Agent 使用镜像：

```bash
npx skills add backnotprop/pstack
```

安装时可以选择需要的 skill 和目标 Agent。

### 6.2 别一次装全

部分 skill 有依赖，装之前先看：

| skill | 还需要 |
| --- | --- |
| `architect` | `arena` |
| `technical-writing` | `unslop` |
| `create-verification-skill` | `maintain-verification-skill` |
| `create-formal-verification-skill` | `maintain-formal-verification-skill`、`statechart` |
| `poteto-mode` | 所有 `principle-*` 和大部分其他 skill |

一个渐进引入的顺序：

| 阶段 | 先关注 | 目的 |
| --- | --- | --- |
| 入门 | `poteto-mode`、`poteto-help`、`in-your-own-words` | 熟悉入口和任务组织 |
| 日常 | `architect`、`tdd`、`typescript-best-practices`、`unslop` | 设计、实现、清理 |
| 质量 | `interrogate`、`arena`、`prove-it-works` 原则 | 方案评审与结果验证 |
| 进阶 | `swarm`、`correct`、`automate-me`、`create-verification-skill` | 并行协作、规范沉淀、项目验证 |

### 6.3 按任务复杂度选流程

| 任务 | 做法 |
| --- | --- |
| 改文案、调样式、明确的小 bug | 直接做，必要时用一个 skill |
| 常规功能、多文件 bug | 用 `poteto-mode` 走对应 playbook |
| 架构调整、迁移、并发逻辑、核心链路 | 加方案评审、worktree 隔离、独立验证 |

流程强度要和任务风险匹配。给一个改文案的任务套完整 playbook，只会浪费时间。

同时控制成本：简单任务别开子 Agent；只有存在多个可选方案才用 `arena`；大量文件阅读交给子 Agent，主线程只留结论；模型预算按任务难度选；切换任务时明确边界，减少上下文污染。

## 7. 总结

pstack 真正有用的地方，是把工程判断写成 Agent 每次开工都会读到的东西，原则本身倒不必全记住。可以带走的几条：

- 需求理解先于代码生成；
- 数据结构先于业务逻辑；
- 最小改动先于过度抽象；
- 真实证据先于自我报告；
- 结构约束先于文字提醒；
- 流程强度匹配任务风险。

AI 让写代码变便宜，工程判断反而更贵。代码生成成本降下来之后，需求是否想清楚、架构是否合理、结果是否被真正验证，这些事的重要性只会更高。

好的 AI 辅助开发，重点不在代码数量，而在 Agent 是否用合理的方法解决了问题，并且留下了能复核的证据。

## 参考资料

- [pstack 官方 README（cursor/plugins）](https://github.com/cursor/plugins/tree/main/pstack)
- [pstack 文档](https://poteto.fyi/pstack/)

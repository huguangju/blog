---
title: Matt Pocock Skills：构建工程化的 AI 编程工作流
date: 2026-12-13
category:
  - AI
tag:
  - Skill
---

> 这篇文章不逐个罗列 Skill，而是回答三个问题：它解决 AI 辅助开发中的哪些问题、这些 Skills 如何串成一套研发工作流、哪些设计思想值得搬进自己的日常工作。

<!-- more -->

## 1. 为什么需要工程化的 AI 编程工作流

AI 能生成代码，不等于它能独立完成高质量软件开发。编码 Agent 的失效集中在四类，Matt Pocock 叫它们「失败模式」：

**第一类：Agent 没做成你想要的东西。** 问题不在模型，在你们没对齐。Agent 不会像人一样追问「批量是选中几单还是全量导出」。

**第二类：Agent 过于啰嗦。** 没有共享语言，它用 20 个词说 1 个词就能说清的事，术语和命名跟着飘。

**第三类：代码跑不起来。** 缺反馈——写完没有机制告诉它「能不能跑」。类型、浏览器、测试才是让它不「盲飞」的信号。

**第四类：我们造了一坨泥巴。** Agent 加速编码也加速熵增；对抗办法不是更炫的框架，是每天重新审视设计。

四类对应四种能力：需求澄清、共享语言、反馈回路、架构治理。Matt Pocock Skills 把这四件事封装成可复用的小 Skill——不是 GSD、BMAD、Spec-Kit 那类「包办流程」框架，而是可随意取用、拼接、修改的构件。

## 2. 设计理念与组织方式

### 2.1 设计理念

- **小而专注**：每个 Skill 只做一件事。
- **职责清晰**：入口型组织流程，底层型承载方法，两者分离。
- **可组合**：可串成完整工作流，也可单拎一个用。
- **开发者保持控制权**：Agent 执行，判断你拍板——这是它和 Spec-Kit / BMAD「抢走流程主动权」的最大区别。

仓库第一句就写明：面向 real engineering，不是 vibe coding。包办式框架出错难定位，小构件坏了只需换掉那一个。

### 2.2 分类与调用方式

按**领域**分两类：

| 分类 | 内容 | 主要用途 |
| --- | --- | --- |
| Engineering | `grill-with-docs`、`to-spec`、`to-tickets`、`implement`、`tdd`、`code-review`、`diagnosing-bugs` 等 | 日常工作要用到的研发能力 |
| Productivity | `grill-me`、`handoff`、`teach`、`wait-what` 等 | 与具体代码无关的通用工作流能力 |

按**谁能调用**分两类，决定它在体系里的角色：

| 类型 | 职责 | 调用方式 |
| --- | --- | --- |
| User-invoked | 启动和组织完整工作流 | 只能由你手动输入 `/命令` 触发（frontmatter 里用 `disable-model-invocation: true` 关闭模型自动调用） |
| Model-invoked | 提供具体工程方法，作为可复用的「纪律」 | 你可以主动调用，Agent 也会在任务匹配时自动取用 |

硬约束：User-invoked 能调 Model-invoked，反过来不行。入口层只编排、不嵌套。

例：`/implement`（入口）按任务调 `tdd` 实现，再调 `code-review` 审查；后两者不会反过来启动别的入口。

### 2.3 协作方式

Skill 和项目文件两条线：

- 入口 Skill 组织走向，专项 Skill 执行实践。
- 文档（Spec、Tickets、GLOSSARY、ADR、PR）是阶段间的交接载体。
- 简单改动 `tdd`+`code-review` 就够，复杂需求才走完整链条。

```mermaid
flowchart LR
    subgraph 入口层[User-invoked 入口层]
        GWD[/grill-with-docs/]
        SPEC[/to-spec/]
        TKT[/to-tickets/]
        IMP[/implement/]
        IMP2[/implement-spec/]
        WAY[/wayfinder/]
        REVIEW[improve-codebase-architecture]
    end

    subgraph 能力层[Model-invoked 能力层]
        GRILL[grilling]
        DM[domain-modeling]
        CBD[codebase-design]
        TDD[tdd]
        CR[code-review]
        DB[diagnosing-bugs]
        PROTO[prototype]
        PR[pr]
        WFA[writing-for-agents]
    end

    subgraph 知识载体[项目知识]
        GL[GLOSSARY.md]
        ADR[ADR]
        SP[Spec]
        TK[Tickets]
        AG[AGENTS.md]
    end

    GWD -->|调用| GRILL
    GWD -->|调用| DM
    IMP -->|调用| TDD
    IMP -->|调用| CR
    IMP2 -->|调用| TDD
    IMP2 -->|调用| CR
    DM -->|读写| GL
    DM -->|读写| ADR
    SPEC -->|产出| SP
    TKT -->|产出| TK
    SPEC --> TK
    CR -->|对照| SP
```

图里两个方向：横向「入口编排专项」，纵向「专项读写项目知识」。

## 3. 安装与项目初始化

### 3.1 安装

我用 CC-Switch 统一管理 Skills，同时供 Claude Code 与 Codex 用，装完按需取用即可。CC-Switch 的安装、同步与管理机制另文展开。

### 3.2 初始化

每个仓库跑一次 `/setup-matt-pocock-skills`，落地三样配置：

- **Issue Tracker**：GitHub（默认）/ GitLab / 本地 `.scratch/` / 其他。
- **Triage 标签**：五个角色标签（`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`），装了 `triage` 才配。
- **领域文档**：单上下文 = 根 `GLOSSARY.md` + `docs/adr/`；多上下文才用 `GLOSSARY-MAP.md`。

跑完在 `CLAUDE.md`/`AGENTS.md` 写入 `## Agent skills`，生成 `docs/agents/` 配置。这是后面 `to-spec`、`to-tickets`、`triage` 读写 tracker、应用标签的前提。

## 4. 核心研发工作流

按真实开发过程展开：先看每个阶段要解决的工程问题，再看对应 Skill 怎么干。

### 4.1 需求澄清

- **`/grill-me`**：连环追问到每个分支敲定，面向非代码（方案、计划、决策）。
- **`/grill-with-docs`**：工程场景用，追问同时把术语写进 `GLOSSARY.md`、把取舍写进 ADR。
- **`domain-modeling`**：主动建模——词冲突挑明、含糊给规范术语、构造边界场景压测、去代码核实。
- 纪律：`GLOSSARY.md` 只放术语；ADR 满足「难逆转、留背景、有取舍」三条才建。

### 4.2 规格设计

- **`/to-spec`**：不访谈，只把已有对话综合成 Spec；唯一确认**测试接缝（seam）**。模板七部分，Implementation Decisions 不写文件路径和代码。
- **`codebase-design`**：深模块语言（Ousterhout），小接口 + 大实现。
  - 词汇：**Module**（有接口和实现的东西）、**Interface**（调用方须知一切）、**Depth**（接口上的杠杆）、**Seam**（可替换行为的位置）、**Leverage / Locality**（调用方的杠杆 / 维护者的局部性）。
  - **删除测试**：删掉模块，复杂度消失是浅模块；散到 N 个调用方才是深模块。

### 4.3 任务拆分

- **`/to-tickets`**：切成「曳光弹」竖直切片——横穿各层、独立可验收、声明阻塞依赖。
  - 例外：爆炸半径遍全库的机械重构，用 **expand–contract**（新旧并存→分批迁移→删旧）。
- **`/wayfinder`**：需求大到「路线都看不清」时，画成决策 ticket 地图，默认只计划不执行。

决策 ticket 按「人类在不在场」分四类：

| 类型 | HITL / AFK | 解决什么 |
| --- | --- | --- |
| `research` | AFK | 读第三方文档/API，产出一个决定需要的某个事实 |
| `prototype` | HITL | 「它该长什么样/怎么表现」的问题 |
| `grilling` | HITL | 与真人来回追问，默认类型 |
| `task` | 两者皆可 | 卡住讨论的具体琐事（如开通某服务以便判断其 API） |

`/to-tickets` 处理「知道做什么、只差拆细」，`/wayfinder` 处理「连做什么都还没想清」。

### 4.4 编码实现

- **`/implement`**：单块工作，驱动 `tdd`，定期类型检查/单测，提交后调 `code-review`。
- **`/implement-spec`**：整份 Spec 在一条集成分支并发实现——ticket 当**任务图**，就绪前沿多开 implementer 子 Agent（各占 worktree），merger 合回，完成再 `code-review`。前提是边界和依赖够清晰。
- **`tdd`**：红绿循环 + 好测试标准（公共接口验证行为，读起来像规格）。
  - 反模式：Implementation-coupled（测实现细节）、Tautological（期望值按代码同款算）、Mock drift（mock 凭空造）、Horizontal slicing（先写一堆测试再实现）。
  - 规则：先红再绿、一次一切片、重构归 review。
- **`prototype`**：一次性探路——不写测试、不处理错误、不抽象，只回答「状态模型对不对 / UI 长啥样」。

### 4.5 调试与代码审查

- **`diagnosing-bugs`**：六个门控阶段，力气全花在第一步「建立反馈回路」——造一条碰上 bug 就红的紧回路，再复现最小化→3–5 个可证伪假设→一次改一个变量→修前写回归→清理。造不出回路就停手明说，别靠猜。
- **`code-review`**：双轴——Standards（合规范 + Fowler 气味基线）与 Spec（忠实实现 issue），并行子 Agent 分别跑，不合并。
- **`pr`**：正文三段——Summary（最小视图）、Evidence（before/after）、Merge Danger（单向/双向门 + 爆炸半径）。

### 4.6 架构改进与开发复盘

- **`/improve-codebase-architecture`**：扫「深化机会」（浅模块→深模块），产出 HTML 报告（Strong / Worth exploring / Speculative），再 grilling。只调查、不抢救。
- **`/retro`**：复盘 Agent 环境而非代码——导航、自动化检查、编码规范、`AGENTS.md`、工具经济性、信息访问。原则：施加规范交给上下文压力更小的 reviewer。

## 5. 项目知识管理

### 5.1 不同知识放哪

| 文件或载体 | 主要职责 | 由谁读写 |
| --- | --- | --- |
| `AGENTS.md` / `CLAUDE.md` | 项目通用约定与导航指针，应极度精简 | 每次进上下文，主要放导航 |
| `GLOSSARY.md` | 业务术语与领域概念，**不含实现细节** | `domain-modeling` 读写 |
| ADR（`docs/adr/`） | 架构决策及其原因与取舍 | `domain-modeling` 读，慎重写 |
| Spec | 需求规格、用户故事、实现与测试决策、验收条件 | `to-spec` 产出，实现与审查消费 |
| Tickets | 可执行任务、阻塞依赖、验收标准 | `to-tickets` / `wayfinder` 产出 |
| Skills | 可复用的工程方法 | Agent 按任务加载 |

### 5.2 领域语言与架构决策

术语统一让命名、导航跟着对齐，省的是逐 session 复利；ADR 留的是设计背景和取舍，免得日后重猜历史。

### 5.3 按需加载

- 入口文件只留指针，需要时按指针读，不把文档全灌进上下文。
- 长期知识（glossary、ADR）与临时任务分开；文档要维护，脏 glossary 比没有更糟。

## 6. 完整案例：电商订单批量处理

```mermaid
flowchart TD
    A[一句模糊需求] --> B[/grill-with-docs/ 需求澄清 + 领域建模]
    B --> C[GLOSSARY.md 术语<br/>ADR 决策]
    C --> D[/to-spec/ 合成规格]
    D --> E[Spec]
    E --> F[/to-tickets/ 拆分任务]
    F --> G[Tickets 及依赖图]
    G --> H[/implement-spec/ 或 /implement/ 实现]
    H --> I[tdd 红绿循环 + code-review]
    I --> J[diagnosing-bugs 处理 bug]
    J --> K[/pr/ 生成 PR 正文]
    K --> L[/retro/ 复盘环境]
    L --> M[改进 AGENTS.md / 检查 / 规范]
```

- **需求澄清** `/grill-with-docs`：追问批量粒度、失败回滚、同单双批次，术语入 `GLOSSARY.md`，「用异步队列而非同步事务」写成 ADR。
- **规格设计** `/to-spec`：综合成 Spec（用户故事/实现/测试 seam/Out of Scope），打 `ready-for-agent`。
- **任务拆分** `/to-tickets`：切曳光弹 ticket，「批量任务创建接口 + 队列写入 + 单测」被「订单加 batch_id」阻塞。
- **实现** `/implement-spec`：就绪前沿并发 implementer 用 `tdd`，merger 合回。
- **调试审查** `diagnosing-bugs` 造回归回路修竞态；`code-review` 双轴各揪一个问题。
- **交付复盘** `/pr` 三段正文；`/retro` 加导航指针、补 CI job。

真正让阶段流转的是 GLOSSARY、Spec、Tickets、PR 这些交接物，不是口头复述。

## 7. 实际使用建议与局限

- **按需选择**：先上高频的（需求澄清、`tdd`、`code-review`、`diagnosing-bugs`）。
- **别过度流程**：简单任务别硬套完整流程；终点是交付不是文档。
- **替代不了判断**：需求、覆盖、架构建议仍需你拍板。
- **结合项目改**：按技术栈、规范、Agent 能力调；某条不顺就改它的 SKILL.md。

## 8. 总结

值得搬走的不是某条命令，而是几个原则：

- 需求理解先于代码。
- 知识持续沉淀、跨任务复用。
- 任务边界清晰、依赖明确。
- 验证贯穿实现。
- 架构持续治理。
- 工程实践封装成可复用构件。

AI 编程的价值不是更快写代码，而是让成熟的软件工程实践能被 Agent 稳定执行和复用。

## 参考资料

- Matt Pocock Skills GitHub 仓库：<https://github.com/mattpocock/skills>
- Matt Pocock Skills ZRead 文档：<https://zread.ai/mattpocock/skills>
- Skills 分发页：<https://skills.sh/mattpocock/skills>
---
title: pnpm 12 依赖管理笔记
date: 2026-12-07
category:
  - 前端
tag:
  - pnpm
  - 工程化
---

pnpm 的卖点是快和省磁盘。到了 12，真正影响日常开发的是三件事：严格的 `node_modules` 布局、配置入口迁移，以及默认开启的供应链防护。

本文以 pnpm 12.26 为准，只写仍然成立、值得在团队里落地的内容，版本差异按需说明。

<!-- more -->

| 版本 | 值得知道的变化 |
| --- | --- |
| pnpm 10（2025-01） | 默认不执行依赖的安装脚本；`packageManager` 开始自动切换 pnpm 版本 |
| pnpm 11（2026-04） | 配置迁入 `pnpm-workspace.yaml`；`minimumReleaseAge` 默认 1 天；`allowBuilds` 取代旧构建配置；Node.js 最低版本抬到 22 |
| pnpm 12（2026-08） | 未知配置项不再静默忽略；Git 依赖与循环 peer 的解析结果更稳定 |

## 一、`node_modules` 为什么长这样

pnpm 的高效来自两个独立机制，很多人会把它们混为一谈。

第一层是**全局内容寻址存储**。文件按内容哈希存放，同一个文件在任意项目、任意版本之间只存一份；安装时通过硬链接或文件系统支持的 reflink 映射进项目，而不是复制。所以 `du` 看到的占用不必慌，同一份磁盘空间只是被两个路径引用。store 是全局的，位置用 `pnpm store path` 查看，例如本机是 `~/Library/pnpm/store/v11`，末尾是 store 的格式版本，不是 pnpm 版本。

第二层是**项目内的符号链接布局**。根 `node_modules` 只放 `package.json` 声明的直接依赖，真正的包文件都在 `.pnpm` 下：

```text
node_modules/
├── .pnpm/
│   ├── bar@1.0.0/node_modules/bar/        # 真实文件（硬链接到全局 store）
│   └── foo@1.0.0/node_modules/
│       ├── foo/                           # 真实文件
│       └── bar -> ../../bar@1.0.0/node_modules/bar
└── foo -> .pnpm/foo@1.0.0/node_modules/foo
```

这个布局带来两个直接后果。

1. **幽灵依赖（phantom dependency）不会发生。** 代码只能 import `package.json` 声明过的包。如果某个传递依赖能跑，但直接 import 它却报错，说明原代码依赖了扁平结构给的“额外福利”，正确做法是把它补进 `dependencies`。
2. **peer 依赖可能产生多份变体。** `.pnpm` 里的目录名会带 peer 解析后缀，同一个包出现多次是正常现象，不是安装坏了。

这也是 pnpm 不使用 npm 3+ 扁平化的原因：扁平化把传递依赖提升到根目录，消除了嵌套，却制造了幽灵依赖和安装顺序带来的不确定性。pnpm 用符号链接保留嵌套关系，同时让磁盘上的文件保持扁平。

需要留意两个物理限制：

- store 与项目跨文件系统时，硬链接会退化成复制，省磁盘和提速都会打折；
- Docker 镜像层之间也无法共享硬链接，把热 store 烤进镜像层的收益有限，更推荐 BuildKit cache mount。

日常维护只需偶尔执行 `pnpm store prune`，清理不再被任何项目引用的包；不要手动删 store 目录。

## 二、配置入口已经换了

这是从 npm/yarn 迁移时最容易踩的坑。pnpm 11 起：

- `.npmrc` 只读取 registry、认证、TLS、代理和 local-address 相关的设置；
- `package.json` 里的 `pnpm` 字段不再读取，写了只会得到警告；
- 其余配置统一放在项目根目录的 `pnpm-workspace.yaml`，环境变量统一用 `pnpm_config_*`，不再读 `npm_config_*`；
- 机器级配置放在全局 `config.yaml`，macOS 上是 `~/Library/Preferences/pnpm/config.yaml`。

一个现代项目的 `pnpm-workspace.yaml` 大致是这样：

```yaml
packages:
  - packages/*

# 允许执行安装脚本的依赖，默认一个都不允许
allowBuilds:
  esbuild: true
  '@parcel/watcher': true
  core-js: false

# 新发布的版本至少沉淀 1 天再安装
minimumReleaseAge: 1440
minimumReleaseAgeExclude:
  - '@myorg/*'

# 工作区内共享的版本范围
catalog:
  react: ^19.2.0
  react-dom: ^19.2.0

overrides:
  'lodash@<4.17.21': ^4.17.21
```

`pnpm-workspace.yaml` 不是 monorepo 专属：单包项目也可以用它承载项目级配置；省略 `packages` 字段时，工作区只包含根项目。配置文件可以用 `pnpm config get` / `pnpm config set` 读写，但布局类设置（如 `nodeLinker`、`hoistPattern`）只能写在项目文件里，不能放到全局。

从 v10 及更早版本迁移，可以用官方 codemod 把 `.npmrc`、`package.json#pnpm` 里的旧配置搬过去：

```bash
pnx codemod run pnpm-v10-to-v11
```

v12 不再静默忽略不认识的配置项：版本匹配时直接报错，其他情况至少给警告。这个变化看似烦人，实际是在救你——以前把 `minimumReleaseAge` 拼错，策略会静默失效。

## 三、安装、升级与 CI 的习惯

先分清两个命令：

- `pnpm install` 按 `package.json` 解析、按 lockfile 安装，不会修改 `package.json`；
- `pnpm add` 才会写入 `dependencies`，`-D` 写 `devDependencies`，`-O` 写 `optionalDependencies`。

所以不要在脚本里用 `pnpm install foo` 来加依赖，用 `pnpm add foo`。

**把版本钉在仓库里。** `package.json` 写一行：

```json
{
  "packageManager": "pnpm@12.26.0"
}
```

pnpm 默认会在版本不匹配时自动下载并使用声明的版本，团队成员不必各自对齐全局 pnpm。临时想用别的版本，可以 `pnpm with 12.3.4 install`；升级 pnpm 自身用 `pnpm self-update`，它会同步改掉这个字段。

**注意 `pnpm run` 的新行为。** pnpm 11 起 `verifyDepsBeforeRun` 默认是 `install`：执行脚本前发现 `node_modules` 过期，会先自动装一次。方便，但在离线或只读环境里会多一次失败；要关掉可以设为 `warn` 或 `false`。

**CI 用 `pnpm ci`。** 它会先校验 lockfile，再清空 `node_modules`，最后执行 frozen install，比手写两步更不容易漏。普通 CI 中，只要存在 lockfile，`pnpm install` 本身也会默认 frozen，但 `pnpm ci` 的语义更明确。缓存时缓存 pnpm store，不要缓存 `node_modules`。

日常排障和升级，记住这几条：

```bash
pnpm outdated                 # 哪些依赖落后
pnpm up --latest -i           # 交互式升级到最新
pnpm why lodash               # 谁把它引进来的
pnpm dedupe --check           # 检查 lockfile 是否还能收敛
pnpm pkg set scripts.lint="eslint ."   # 在脚本里安全地改 package.json
```

`pnpm dedupe` 会改动 lockfile，建议在单独分支运行；`--check` 适合放进 CI，防止锁文件长期膨胀。

## 四、默认安全策略变严了

pnpm 10 开始默认不执行依赖的安装脚本，pnpm 11 又把几项供应链防护设成默认值：

| 配置 | 默认值 | 作用 |
| --- | --- | --- |
| `minimumReleaseAge` | `1440` 分钟 | 新发布的版本至少沉淀 1 天 |
| `blockExoticSubdeps` | `true` | 传递依赖不能随意引用 git、tarball 或本地路径 |
| `strictDepBuilds` | `true` | 存在未审批的构建脚本就让安装失败 |
| `allowBuilds` | 空 | 默认不允许任何依赖执行 postinstall |

这些默认值会实实在在拦住安装。看到 `ERR_PNPM_IGNORED_BUILDS`，不是坏了，而是 pnpm 在等你表态：

```bash
pnpm ignored-builds        # 查看哪些包被拦下
pnpm approve-builds        # 交互式审批，结果写进 allowBuilds
pnpm approve-builds esbuild fsevents !core-js
```

几条实践建议：

- 不要为了省事全局设 `minimumReleaseAge: 0`。确实需要当天发布的新包，把它加进 `minimumReleaseAgeExclude`，范围越小越好。
- 原生模块（`esbuild`、`sharp`、`@parcel/watcher` 这类）通常需要构建，明确 allow；用不到的包明确 deny，不要一律放开。
- 传递依赖里出现 git 或 tarball 地址时，先怀疑供应链风险，再决定是否临时关掉 `blockExoticSubdeps`。
- 审计入口除了 `pnpm audit`，还有 `pnpm audit signatures`（校验 registry 签名）和 `pnpm audit deprecations`（查废弃包）。

`minimumReleaseAge` 有一个容易困惑的副作用：最新版本可能暂时装不上，pnpm 会解析到满足年龄策略的较旧版本。这不是 registry 同步延迟，而是策略在生效。

## 五、monorepo：catalog 管版本，filter 管范围

工作区仍然只需要一个文件：

```yaml
packages:
  - packages/*
```

真正减少维护成本的是 catalog。把共享依赖的版本范围写在 `pnpm-workspace.yaml`，各子包的 `package.json` 只写 `catalog:`：

```json
{
  "dependencies": {
    "react": "catalog:",
    "react-dom": "catalog:"
  }
}
```

升级时只改 yaml 里的一行，再跑 `pnpm install`；新增依赖可以用 `pnpm --filter @app/web add react --save-catalog`，它会同时写入 catalog 和子包。

filter 是 monorepo 里最高频的操作：

```bash
pnpm --filter @app/web build            # 只跑这个包
pnpm --filter @app/web... build         # 它和它依赖的包
pnpm --filter ...@app/web build         # 它和依赖它的包
pnpm --filter "...[origin/main]" test   # 自 main 以来变更的包及其依赖者
```

包之间的引用用 `workspace:` 协议：

```json
{
  "dependencies": {
    "@app/shared": "workspace:*"
  }
}
```

它保证本地一定链接到工作区包，发布时再自动替换成真实版本号。需要把某个子包打成可独立部署的目录（Docker、Lambda 常见），用：

```bash
pnpm --filter=@app/web --prod deploy ./dist
```

它会生成一套自带 `node_modules` 的可移植目录，比手工裁剪依赖可靠。

pnpm 12.4 起还提供了实验性的 `pnpm pipeline`，可以在不引入 turbo/nx 的情况下按任务图跑 CI；团队已有成熟的任务编排工具，则不必迁移。

## 六、发布：pnpm 12 内置了 release 流程

以前 monorepo 发布大多借助 changesets。pnpm 12 已经内置了一套兼容 changesets 文件格式的流程：

```bash
pnpm change          # 交互式记录变更，生成 .changeset/*.md
pnpm change status   # 查看待发布内容和版本计划
pnpm version -r      # 消费变更集，批量改版本、写 changelog
pnpm publish -r      # 发布尚未发布的版本
```

已有 `.changeset` 目录可以继续用；如果团队依赖 Changesets 的 GitHub Action 或更成熟的生态，也可以保留原流程，两者并不冲突。区别只在于内置流程少一个依赖，CI 配置更简单。

## 七、迁移与踩坑

- **从 npm/yarn 迁移**：先 `pnpm import` 根据现有 lockfile 生成 `pnpm-lock.yaml`，再 `pnpm install` 验证，确认后删掉旧 lockfile，并把 `packageManager` 钉住。
- **幽灵依赖报错**：这是 pnpm 在提醒你补声明，不要第一反应就开 `shamefullyHoist`。确实有老工具需要提升时，优先用范围更窄的 `publicHoistPattern`，并且这些布局类配置只能写在 `pnpm-workspace.yaml` 里。
- **脚本名冲突**：pnpm 11 起，`package.json` 里与内置命令同名的脚本会覆盖内置命令（例如 `clean`）。需要强制走内置命令时用 `pnpm pm clean`。
- **Electron / 老打包工具**：符号链接布局可能让打包器找不到依赖。workspace 项目优先用 `pnpm deploy` 生成独立目录；单包项目再考虑 `nodeLinker: hoisted`，不要全局长期开启。
- **Docker**：安装前一定要把 `pnpm-workspace.yaml` 复制进镜像，它包含项目配置和 workspace 规则；只复制 `package.json` 和 lockfile 可能导致 frozen install 失败或行为不一致。
- **诊断**：布局、store、registry 哪里不对，先跑 `pnpm doctor`，它会把版本、链接能力、store 路径和 registry 连通性一起列出来。

## 小结

- pnpm 的核心不是“快”，而是全局内容寻址存储加严格的符号链接布局；理解这两层，幽灵依赖和重复包就不再神秘。
- pnpm 11 之后，配置统一到 `pnpm-workspace.yaml`，`.npmrc` 只放 registry、认证等机密或网络设置。
- 供应链防护已经默认开启，`allowBuilds` 和 `minimumReleaseAge` 是日常最常打交道的两个开关。
- monorepo 里优先用 catalog 统一版本、用 filter 精确跑任务；发布可以继续用 changesets，也可以试试 pnpm 12 的内置流程。

## 参考

- [pnpm Settings](https://pnpm.io/settings)
- [pnpm Catalogs](https://pnpm.io/catalogs)
- [pnpm Filtering](https://pnpm.io/filtering)
- [pnpm Release Management](https://pnpm.io/versioning)
- [pnpm 11.0.0 Release Notes](https://github.com/pnpm/pnpm/releases/tag/v11.0.0)
- [pnpm 12.0.0 Release Notes](https://github.com/pnpm/pnpm/releases/tag/v12.0.0)
- [Working with Docker](https://pnpm.io/docker)

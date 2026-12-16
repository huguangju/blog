---
title: TypeScript 基础：设计理念、类型系统与工作原理
date: 2024-11-21
category:
  - 读书
tag:
  - TypeScript
---

TypeScript 是 JavaScript 的超集，它在 JavaScript 的基础上增加了静态类型系统。通过与编辑器、构建工具配合，TypeScript 可以在代码运行前发现不符合类型约束的问题，并提供补全、跳转和重构能力，从而提升大型项目的可维护性。

它并没有改变 JavaScript 的运行时语义，类型信息大部分会在编译输出时被擦除。理解这一点，才能正确认识 TypeScript 能做什么、不能做什么。本文从设计理念讲起，梳理编译器的工作流程、类型系统的核心概念，以及现代工程中的常见配置，作为后续 TypeScript 系列文章的基础入口。

<!-- more -->

## 一、TypeScript 是什么

### 与 JavaScript 的关系

TypeScript 可以看作 JavaScript 加上一套静态类型系统。所有合法的 JavaScript 语法都可以在 TypeScript 中使用，TypeScript 在此基础上允许我们为变量、函数参数、对象结构等添加类型信息，并在编译前进行检查。

最终运行在浏览器或 Node.js 里的仍然是 JavaScript 代码。TypeScript 不会发明新的运行时，也不会改变 JavaScript 的运算符行为、对象模型或类型转换规则。它解决的问题主要发生在**编写代码与构建代码的阶段**。

### 为什么需要 TypeScript

JavaScript 是动态类型语言，很多错误只有在实际运行到对应代码时才会暴露，例如拼错属性名、向函数传入错误类型的参数、对可能为空的值调用方法等。项目规模越大，这类问题越难依靠人工检查发现。

静态类型检查的价值在于：

- **更早发现错误**：在编写代码和构建阶段就给出类型错误提示，缩短反馈周期。
- **更清晰的接口约定**：类型就是可执行的文档，明确函数接收什么、返回什么。
- **更好的工具支持**：编辑器可以基于类型提供精准的自动补全、跳转定义和安全重构。
- **更安全的演进**：修改数据结构或函数签名时，编译器能帮助找出所有受影响的调用处。

### 核心特点

- **静态类型检查**：在运行前分析代码中值的类型关系，不需要执行程序。
- **类型推导**：即使没有显式标注类型，编译器也会根据赋值和上下文自动推导。
- **渐进式类型系统**：可以在 JavaScript 项目中逐步引入 TypeScript，允许部分代码暂时不写类型，也允许使用 `any` 这类类型逃逸机制。

## 二、TypeScript 的工作原理

### 编译器的工作流程

TypeScript 编译器（`tsc`）并不是把 TypeScript 编译成字节码，而是分阶段解析、检查和转换，最终输出 JavaScript 代码。简化流程如下：

```mermaid
flowchart TD
    A["TypeScript 源码（.ts）"] --> B["解析 Parse<br/>生成 AST"]
    B --> C["绑定 Bind<br/>建立符号与作用域"]
    C --> D["类型检查 Check<br/>类型推导与兼容性检查"]
    D --> E["转换与输出 Transform & Emit<br/>擦除类型、按 target 转换语法"]
    E --> F["JavaScript 代码（.js）"]
    F --> G["JavaScript 运行时<br/>浏览器 / Node.js"]
    D -. 发现错误 .-> H["输出诊断信息"]
```

四个核心阶段分别是：

1. **解析（Parse）**：将 TypeScript 源码解析为抽象语法树（AST），记录代码的语法结构。
2. **绑定（Bind）**：建立标识符、符号与作用域之间的对应关系，为后续类型检查做准备。
3. **类型检查（Check）**：根据类型系统规则检查类型关系、类型兼容性和代码中的类型错误，例如给字符串参数传入数字、访问不存在的属性等。
4. **转换与输出（Transform & Emit）**：擦除类型相关语法，并根据 `target` 等配置把语法转换为目标 JavaScript，输出 `.js` 文件。

需要强调的是：

- **TypeScript 不是 JavaScript 运行时**。输出结果是 JavaScript，由浏览器、Node.js、Deno、Bun 等 JavaScript 运行时执行。
- **TypeScript 不会直接生成字节码**，也不会绕过 JavaScript 引擎。
- **类型信息通常被擦除**。类型注解、接口、类型别名、泛型参数等只存在于类型层，输出时不会保留；它们不参与运行时计算，也不带来运行时开销。

### 类型检查与代码输出

类型检查和代码输出并不是必须严格串行、遇到错误就立即中断的关系。默认情况下，`tsc` 发现类型错误时仍然会输出 JavaScript，只是返回非零退出码提示检查未通过。可以通过以下选项控制输出行为：

- `noEmitOnError: true`：存在类型错误时不输出文件。
- `noEmit: true`：只进行类型检查，不输出任何文件。

### 编译、打包与运行不是一回事

现代前端工程中，代码转换和类型检查常常由不同工具完成：

- **转译（Transpile）**：把 TypeScript 语法转换为 JavaScript，例如擦除类型。esbuild、SWC、Vite 开发模式下的转换都属于这一类，它们追求速度，通常**不做完整类型检查**。
- **打包（Bundle）**：把多个模块合并成浏览器可直接加载的资源，由 Vite、Webpack、Rollup、Rspack 等工具负责。
- **类型检查**：由 `tsc`（Vue 项目可用 `vue-tsc`）执行。即使打包工具能够处理 `.ts` 文件，也建议在开发流程和 CI 中单独运行 `tsc --noEmit` 做类型检查。

因此，“项目能启动”或“构建成功”并不代表没有类型错误，反之亦然。

## 三、TypeScript 类型系统

类型系统是类型检查器为程序分配类型和判断类型是否合法时使用的一系列规则。下面几个概念是理解 TypeScript 类型系统的关键。

| 概念 | 作用 |
| --- | --- |
| 类型注解（Type Annotation） | 显式声明变量、参数、返回值等类型 |
| 类型推导（Type Inference） | 根据上下文自动推导类型 |
| 结构化类型系统（Structural Typing） | 根据类型的成员结构判断兼容性 |
| 类型兼容性（Type Compatibility） | 判断一个类型的值能否赋给另一个类型 |
| 类型擦除（Type Erasure） | 类型信息不保留在常规 JavaScript 输出中 |
| 类型收窄（Narrowing） | 根据控制流信息缩小类型范围 |

### 静态类型与动态类型

| 对比维度 | JavaScript | TypeScript |
| --- | --- | --- |
| 类型检查方式 | 动态类型 | 静态类型检查 |
| 类型确定方式 | 运行时确定 | 静态分析与类型推导 |
| 类型检查时机 | 运行时通过实际操作体现 | 运行前的静态检查 |
| 类型信息 | 运行时存在 | 编译输出时通常被擦除 |
| 运行环境 | JavaScript 运行时 | 最终仍由 JavaScript 运行时执行 |

这里需要区分两组容易混淆的概念：

- **动态类型与静态类型**：描述类型检查发生的时机和方式。JavaScript 是动态类型语言，变量的类型在运行时通过实际值体现；TypeScript 增加了静态类型检查，在运行前分析类型。
- **强类型与弱类型**：描述语言对不同类型操作和隐式类型转换的约束程度，并没有适用于所有场景的严格二分标准。

需要注意，TypeScript 并没有改变 JavaScript 的运行时类型转换行为。类型擦除后，代码仍然按照 JavaScript 的语义执行；`any` 等类型逃逸机制也只是放宽静态检查，不会改变运行时结果。

### 类型注解与类型推导

类型注解用于显式描述类型，类型推导则由编译器根据初始值或上下文推断：

```ts
// 显式注解：参数和返回值需要明确约定
function add(a: number, b: number): number {
  return a + b
}

// 自动推导：let 声明的变量会根据初始值推导为 string
let name = 'Tom'

// 函数的返回值类型通常也可以自动推导
function greet(user: string) {
  return `Hello, ${user}`
}
```

在实际项目中，不必为每个变量都写注解。局部变量和函数返回值通常交给编译器推导即可，而导出的函数、公共组件的 props 等对外接口建议显式标注类型，让类型契约更清楚。

### 结构化类型系统

TypeScript 采用**结构化类型系统**：判断两个类型是否兼容，看的是它们的成员结构，而不是类型名称。只要一个值拥有目标类型所要求的全部成员，并且成员类型兼容，就可以赋值：

```ts
interface User {
  name: string
}

const user = {
  name: 'Tom',
  age: 18,
}

const person: User = user
```

`user` 虽然多了一个 `age` 属性，但它包含了 `User` 所需的 `name: string`，因此可以赋给 `User` 类型。这和 Java、C# 等以名义类型为主的语言不同，后者的兼容性更多依赖显式的类继承或接口实现。

不过，直接把对象字面量赋给 `User` 时，TypeScript 会执行**多余属性检查**：

```ts
// 报错：对象字面量只能指定已知属性，'age' 不在类型 'User' 中
const person2: User = {
  name: 'Tom',
  age: 18,
}
```

这种检查是为了在创建对象的地方尽早发现拼写错误或多余的属性；通过变量中转赋值时则只检查结构兼容性。

### 类型兼容性与类型收窄

**类型兼容性**决定了赋值、函数调用和返回值检查是否合法。除了结构化类型的基本规则外，可选属性、只读属性、函数参数等都会影响兼容性判断，这部分将在后续专题中详细展开。

**类型收窄**则是在已有联合类型的基础上，根据控制流进一步缩小类型范围：

```ts
function format(value: string | number) {
  if (typeof value === 'string') {
    return value.trim() // 此分支内 value 被收窄为 string
  }
  return value.toFixed(2) // 此分支内 value 被收窄为 number
}
```

TypeScript 会分析 `typeof`、`instanceof`、`in` 运算符、真值判断以及自定义类型守卫（`value is Type`）等条件，在不同分支中得到更精确的类型。配合判别联合（discriminated union），类型收窄可以在处理多种数据形态时提供很好的安全性。

### 类型系统的边界

TypeScript 的检查对象是**代码**，而不是**运行时数据**。以下边界场景中的类型安全无法仅靠 TypeScript 保证：

```ts
interface User {
  name: string
  age: number
}

const raw = '{"name":"Tom"}'
const user = JSON.parse(raw) as User

console.log(user.age + 1) // 编译通过，运行时得到 NaN
```

`as User` 是类型断言，它只是告诉编译器“相信我，这个值是 `User`”，不会在运行时检查数据结构。如果数据来自 HTTP 接口、`localStorage` 或用户输入，就需要在边界处做运行时校验，例如手写校验逻辑或使用 Zod、Valibot 等 schema 校验库。

与之相关的还有两个类型逃逸机制：

- `any`：关闭该值的类型检查，并且会影响后续推导，容易把错误传播到更多地方。
- `unknown`：表示“未知类型”，相对安全，必须先通过类型收窄才能使用。

因此，TypeScript 更准确的定位是：**在编码阶段拦截基于类型契约的错误，运行时边界仍需要校验**。

## 四、TypeScript 工程配置

### 项目初始化

从一个最小项目开始：

```shell
mkdir hello-ts
cd hello-ts
npm init -y
npm install -D typescript
npx tsc --init
```

创建入口文件：

```shell
mkdir src
touch src/index.ts
```

在 `src/index.ts` 中写入：

```ts
function greet(name: string) {
  return `Hello, ${name}!`
}

console.log(greet('TypeScript'))

// 取消下一行注释会触发类型错误：
// 类型“number”的参数不能赋给类型“string”的参数
// greet(42)
```

编译并运行：

```shell
npx tsc
node dist/index.js
```

控制台会输出 `Hello, TypeScript!`。如果把 `greet(42)` 的注释去掉，`tsc` 会报告类型错误。

### tsconfig.json

`tsconfig.json` 位于项目根目录，用于声明编译输入范围和编译器选项，`tsc --init` 会生成一份带注释的默认配置。下面是一份精简后的示例：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022", "DOM"],
    "strict": true,
    "outDir": "./dist",
    "noEmitOnError": true
  },
  "include": ["src"]
}
```

常用选项及作用：

| 选项 | 作用 | 说明 |
| --- | --- | --- |
| `target` | 指定输出 JavaScript 的语法目标 | 影响语法降级，不代表目标运行环境支持所有 API |
| `module` | 指定模块代码的输出格式 | 需要结合运行环境和构建工具选择 |
| `moduleResolution` | 指定模块解析策略 | 影响 `import` 路径的查找方式 |
| `lib` | 指定内置 API 的类型声明 | 只提供类型，不会自动补充缺失 API 的 Polyfill |
| `strict` | 开启严格类型检查 | 推荐开启，包含 `strictNullChecks`、`noImplicitAny` 等 |
| `noEmit` | 不输出编译文件 | 适合由其他构建工具负责代码转换的项目 |
| `noEmitOnError` | 存在错误时不输出文件 | 控制类型错误与输出行为 |
| `include` | 指定编译输入文件范围 | 支持 glob 模式 |
| `outDir` | 指定输出目录 | 仅在需要由 `tsc` 输出文件时关注 |

其中两个容易误解的点：

- `target` 只决定输出代码的语法级别，并不保证目标运行环境支持所有运行时 API。例如把 `target` 设为 `ES2022`，并不会让旧浏览器自动拥有 `Array.prototype.at`。
- `lib` 只影响类型声明，例如声明 `DOM` 后编辑器认识 `document`，但这不会为运行环境提供 Polyfill。

在实际前端项目中，如果由 Vite、Webpack 等工具负责转译，通常会设置 `noEmit: true`，使用 `module: "ESNext"` 和 `moduleResolution: "Bundler"`，然后通过 `tsc --noEmit` 单独执行类型检查。

### TypeScript 与 ESLint

类型检查和代码规范检查是两件不同的事情：

- **TypeScript 类型检查**：检查类型错误和类型契约是否成立。
- **ESLint**：检查代码风格、潜在问题和团队规范，也能识别部分类型相关的问题。

在 TypeScript 项目中推荐使用 `typescript-eslint` 搭配 ESLint 的 Flat Config：

```shell
npm install -D eslint @eslint/js typescript-eslint
```

创建 `eslint.config.mjs`：

```js
import eslint from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  eslint.configs.recommended,
  tseslint.configs.recommended,
)
```

执行 `npx eslint .` 即可运行检查。ESLint 不能替代类型检查，两者应在开发流程和 CI 中各自发挥作用。

### 在现代前端工程中的角色

如今主流前端框架和工具链都把 TypeScript 作为一等公民：

- **编辑器**：通过 TypeScript Language Service 提供实时类型信息、补全、跳转和重构。
- **构建工具**：Vite、Webpack、Rspack 等负责转译和打包，追求构建速度，通常不承担完整类型检查。
- **CI 流程**：通过 `tsc --noEmit` 或 `vue-tsc --noEmit` 在提交和发布前拦截类型错误。
- **库与工具**：通过 `.d.ts` 声明文件向使用者暴露类型信息，提升第三方库的集成体验。

## 五、总结

理解 TypeScript 可以围绕三个问题展开：

1. **为什么需要 TypeScript？** 它在运行前提供静态类型检查，更早发现错误，并通过类型契约改善协作与工具支持。
2. **TypeScript 如何工作？** 编译器解析源码、绑定符号、执行类型检查，再擦除类型并输出 JavaScript，最终由 JavaScript 运行时执行。
3. **类型系统有什么特点？** 类型注解与推导描述类型，结构化类型决定兼容性，控制流分析实现类型收窄，而类型断言与 `any` 提醒我们类型检查有边界。

学习建议：先在项目中开启 `strict`，多用类型推导减少冗余注解；为公共接口写好类型；避免用 `any` 绕过问题；在接口数据、本地存储和用户输入等边界处补充运行时校验。

### 延伸阅读

后续 TypeScript 系列将围绕以下主题展开：

| 主题 | 主要内容 |
| --- | --- |
| TypeScript 基础类型 | 原始类型、数组、元组、枚举、字面量类型 |
| 接口与类型别名 | `interface`、`type`、交叉类型与联合类型 |
| 类型系统与类型兼容性 | 结构化类型、协变与逆变 |
| 类型推导与类型收窄 | 控制流分析、类型守卫、判别联合 |
| 泛型 | 泛型函数、泛型接口、泛型约束 |
| 高级类型 | `keyof`、`typeof`、`infer`、条件类型、映射类型 |
| TypeScript 工程实践 | `tsconfig`、模块解析、声明文件、构建工具 |

官方资料：

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/)
- [TSConfig Reference](https://www.typescriptlang.org/tsconfig/)
- [typescript-eslint Getting Started](https://typescript-eslint.io/getting-started/)

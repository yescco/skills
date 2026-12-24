# 分层防假测试与桶边界 ESLint 规则参考

本文件把 [anti-fake-test.md](./anti-fake-test.md) 与 [public-boundary.md](./public-boundary.md) 映射为可落地的 ESLint 规则，供 `yes-setup-js-tests` 按目标项目的 ESLint 形态装配。

> 按目标项目的测试目录与 glob 实际调整路径匹配；**严禁在装配时通过全局关闭既有规则来绕过冲突**。

## 1. 规则与红线映射表

| 规则族 | 插件 / 规则 | 作用范围 | 拦截目标 |
| --- | --- | --- | --- |
| **防假断言与禁跳过** | `@vitest/eslint-plugin`（ESLint v8 legacy 兼容 `eslint-plugin-vitest`，Jest 用 `eslint-plugin-jest`）：`expect-expect`、`no-conditional-expect`、`valid-expect`、`no-focused-tests`、`no-disabled-tests` | 全部单测 / 组件 / 集成测试 | 空洞/无断言用例、条件分支假绿、`.only` / `.skip` |
| **组件语义 API** | `eslint-plugin-testing-library`（对应 React/Vue preset）+ `no-restricted-syntax` 禁 `*.vm` 成员访问 | `tests/component/specs/**/*.spec.{ts,tsx,js,jsx}`（`vm` 禁令覆盖 `support/`） | 直接访问内部实例状态、非语义脆弱 DOM 查询 |
| **组件受限 Mock** | `no-restricted-syntax` 检查 `vi.mock` / `vi.doMock` / `jest.mock` 首参字符串（含桶入口与子路径） | `tests/component/{specs,support}/**/*.{ts,tsx,js,jsx}`、`tests/support/**/*.{ts,tsx,js,jsx}` | 越界 Mock 内部领域工具、Store、Service、Composable（防藏入 `support/`） |
| **集成受限 Mock** | `no-restricted-syntax` 检查 `vi.mock` / `vi.doMock` / `jest.mock` 相对路径与内部别名 | `tests/integration/{specs,support}/**/*.{ts,tsx,js,jsx}`、`tests/support/**/*.{ts,tsx,js,jsx}` | Mock 应用系统内部模块冒充集成闭环（应仅在外部边界使用通信接发端 Mock 或通过 `.env.integration` 接入外部专业模拟设施） |
| **E2E 防伪造后端** | `eslint-plugin-playwright`（`expect-expect`、`no-focused-test`、`no-skipped-test`）+ `no-restricted-syntax` 拦截 `page.route` / `this.page.route` / `context.route` / `this.context.route` | `tests/e2e/specs/**/*.spec.{ts,js}`（`route` 禁令覆盖 `support/`、`fixtures/`） | 滥用 `page.route` / `context.route` 伪造核心后端接口、缺失真实断言 |
| **逃逸注释拦截** | `@eslint-community/eslint-plugin-eslint-comments`（`no-unlimited-disable`、`no-use`）+ `@typescript-eslint/ban-ts-comment` | 新测试目录（绿地项目可扩展至 `src/`）；棕地既有 `src/` 与旧测试依赖 `scripts/check-escape-comments.mjs` 拦增量 | 测试目录（及绿地源码）中的 `eslint-disable`、`@ts-ignore`、`@ts-nocheck`；棕地避免对既有生产源码全量报错 |
| **桶文件公开边界** | `eslint-plugin-import-x`（`import-x/no-internal-modules`）或 `eslint-plugin-boundaries` | 全部源码与测试文件 | 绕过桶文件（`index.ts`）直接引用内部实现文件 |

> **棕地兼容说明**（对齐 [brownfield-convergence.md](./brownfield-convergence.md)）：
> - **模式 1（标准收敛）**：新装配与已迁入测试默认执行全量防假规则；若少量旧测试触发违规，在阶段一列明交用户裁决就地修补（严禁弱化原有有效断言）或按精确文件路径临时豁免入账。
> - **模式 2（双轨过渡）**：新建默认测试目录（`tests/{unit,component,integration,e2e}`）**严格保持 `error`**，严禁放松；历史旧测试目录仅允许在 ESLint 配置中做**精确路径级豁免**并登记债务台账，新增逃逸注释与跳过标记由 `scripts/check-escape-comments.mjs` 拦截 **diff 新增项**。
> - **模式 3（渐进沿用）**：按目标项目既有测试目录与后缀调整规则 `files` glob（如 `src/**/__tests__/**/*.test.*`），并对已确认的历史违规文件做**精确路径级豁免**并登记债务台账，新增逃逸由 `scripts/check-escape-comments.mjs` 增量拦截。
> - **绝对红线**：无论哪种模式，严禁为了迁就历史代码而全局关闭规则或降低门禁阈值。

## 2. ESLint Flat Config（`eslint.config.mjs`）片段模板

按目标项目实际启用的层级裁剪以下片段并合入既有 `eslint.config.*`：

```js
import vitest from '@vitest/eslint-plugin';
import testingLibrary from 'eslint-plugin-testing-library';
import playwright from 'eslint-plugin-playwright';
import comments from '@eslint-community/eslint-plugin-eslint-comments';

// 0) 新测试目录统一逃逸注释拦截（覆盖 specs、support、fixtures；避免支持文件偷插 disable 绕过）
const testEscapeCommentConfig = {
  files: ['tests/**/*.{ts,tsx,js,jsx}'],
  plugins: { '@eslint-community/eslint-comments': comments },
  rules: {
    '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
    '@eslint-community/eslint-comments/no-use': 'error',
    '@typescript-eslint/ban-ts-comment': 'error', // 仅 TS 项目启用（需挂载 @typescript-eslint 插件）
  },
};

// 1) 单元 / 组件 / 集成共享防假基线（棕地 *.test.* 或同位目录项目按需调整 glob；Jest 项目替换为 eslint-plugin-jest）
const sharedTestConfig = {
  files: [
    'tests/unit/**/*.spec.{ts,tsx,js,jsx}',
    'tests/component/specs/**/*.spec.{ts,tsx,js,jsx}',
    'tests/integration/specs/**/*.spec.{ts,tsx,js,jsx}',
  ],
  plugins: { vitest },
  rules: {
    'vitest/expect-expect': 'error',
    'vitest/no-conditional-expect': 'error',
    'vitest/valid-expect': 'error',
    'vitest/no-focused-tests': 'error',
    'vitest/no-disabled-tests': 'error',
  },
};

// 2) 组件测试层：语义 API（specs）+ 禁 vm 与禁 Mock 内部领域目录（覆盖 specs 与 support，防绕过）
const componentTestConfig = {
  files: ['tests/component/specs/**/*.spec.{ts,tsx,js,jsx}'],
  plugins: { 'testing-library': testingLibrary },
  rules: {
    ...testingLibrary.configs['flat/vue'].rules, // React 改为 'flat/react'
  },
};

const componentBoundaryConfig = {
  files: [
    'tests/component/specs/**/*.spec.{ts,tsx,js,jsx}',
    'tests/component/support/**/*.{ts,tsx,js,jsx}',
  ],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'MemberExpression[property.name="vm"]',
        message: '组件测试严禁访问内部 vm 实例，请使用用户可观测语义查询与交互 API。',
      },
      {
        selector:
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name=/^(mock|doMock)$/] > Literal[value=/\\/(utils|store|stores|services|composables|domain)(\\/|$)/]',
        message: '组件测试严禁越界 Mock 内部领域模块（含桶入口与子路径），仅允许在最外层 I/O（如 MSW）替身。',
      },
    ],
  },
};

// 3) 集成测试层：严禁 Mock 内部相对/别名模块（覆盖 specs 与 support）
// 说明：
// - 若集成测试使用 Playwright 独立集成项目，请在 tests/integration/specs/** 挂载 playwright/expect-expect、
//   no-focused-test、no-skipped-test（不套用 E2E 专属的 page.route 禁令，但仍优先通过 .env.integration 将外部后端指向本地真实 Mock HTTP/WS 接发端）。
// - 涉及串口/Socket 等硬件或协议集成时，同样严禁 vi.mock 底层通信传输库（如 serialport、net、ws）绕过真实协议栈；
//   如需加强约束，可按项目实际依赖在下方 no-restricted-syntax 中补充禁用对应传输库名的 Mock。
const integrationTestConfig = {
  files: [
    'tests/integration/specs/**/*.spec.{ts,tsx,js,jsx}',
    'tests/integration/support/**/*.{ts,tsx,js,jsx}',
  ],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector:
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name=/^(mock|doMock)$/] > Literal[value=/^(\\.|@\\/)/]',
        message: '集成测试严禁 Mock 应用系统内部模块，请仅在系统外界使用通信接发端 Mock（如本地 HTTP/WS/Socket 服务、MSW、串口对端收发器）或通过 .env.integration 接入外部模拟设施。',
      },
    ],
  },
};

// 3.5) 跨层共享 tests/support/** 边界：合并全部适用选择器于同一数组（避免多段同名 no-restricted-syntax 后者覆盖前者）
const sharedSupportBoundaryConfig = {
  files: ['tests/support/**/*.{ts,tsx,js,jsx}'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'MemberExpression[property.name="vm"]',
        message: '共享测试支撑严禁访问内部 vm 实例，请使用用户可观测语义查询与交互 API。',
      },
      {
        selector:
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name=/^(mock|doMock)$/] > Literal[value=/\\/(utils|store|stores|services|composables|domain)(\\/|$)/]',
        message: '共享测试支撑严禁越界 Mock 内部领域模块（含桶入口与子路径），仅允许在最外层 I/O（如 MSW）替身。',
      },
      {
        selector:
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name=/^(mock|doMock)$/] > Literal[value=/^(\\.|@\\/)/]',
        message: '共享测试支撑严禁 Mock 应用系统内部模块，请仅在系统外界使用通信接发端 Mock（如本地 HTTP/WS/Socket 服务、MSW、串口对端收发器）或通过 .env.integration 接入外部模拟设施。',
      },
    ],
  },
};

// 4) E2E 测试层：禁用聚焦/跳过（specs）+ 拦截 page/context.route 伪造核心接口（覆盖 specs、support、fixtures）
const e2eTestConfig = {
  files: ['tests/e2e/specs/**/*.spec.{ts,js}'],
  plugins: { playwright },
  rules: {
    'playwright/expect-expect': 'error',
    'playwright/no-focused-test': 'error',
    'playwright/no-skipped-test': 'error',
  },
};

// 说明：绿地项目可将 testEscapeCommentConfig 的逃逸注释规则扩展至 src/**；
// 棕地项目既有 src/ 与历史旧测试不强行全量开启 no-use，统一交由 scripts/check-escape-comments.mjs 拦截 diff 新增逃逸。

const e2eBoundaryConfig = {
  files: [
    'tests/e2e/specs/**/*.spec.{ts,js}',
    'tests/e2e/support/**/*.{ts,js}',
    'tests/e2e/fixtures/**/*.{ts,js}',
  ],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector:
          'CallExpression[callee.property.name="route"][callee.object.name=/^(page|context)$/]',
        message: 'E2E 默认直连真实后端主干，严禁滥用 page.route / context.route 伪造核心业务接口。',
      },
      {
        selector:
          'CallExpression[callee.property.name="route"][callee.object.property.name=/^(page|context)$/]',
        message: 'E2E Page Object/Fixture 默认直连真实后端主干，严禁滥用 this.page.route / this.context.route 伪造核心业务接口。',
      },
    ],
  },
};
// 规则叠加提醒：ESLint（Flat Config 与 Legacy overrides）不会合并同名规则的选项数组，后者会静默覆盖前者。
// 因此 tests/support/** 必须单独置于 sharedSupportBoundaryConfig；若宿主项目全局已配置 no-restricted-syntax，请合并原有选择器。
```

## 3. ESLint v8 Legacy（`.eslintrc.*`）适配要点

若阶段一用户裁决沿用 ESLint v8，将上述各段独立配置按各自 `files` 边界分别写入 `.eslintrc.*` 的 `overrides` 数组（**切勿合并不同 `files` 边界的配置段**，也须将 `tests/support/**` 单独拆出为 `sharedSupportBoundaryConfig` 对应 override；若宿主既有配置已使用 `no-restricted-syntax`，须合并原有选择器避免互相覆盖）：

- `overrides` 中 `plugins` 为**字符串数组**（如 `['vitest']`、`['@eslint-community/eslint-comments']`、`['playwright']`），而非对象映射；
- `testing-library` preset 须通过 **`extends: ['plugin:testing-library/vue']`**（或 `'plugin:testing-library/react'`）挂载，**不可写入 `plugins`**；
- `vitest` / `jest` 插件改用对应 legacy 插件名（如 `eslint-plugin-vitest` 或 `eslint-plugin-jest`）；
- `no-restricted-syntax` 选择器语法完全一致，可直接复用。

## 4. 桶文件公开边界规则参考

若项目存在约定桶文件目录（如 `src/{utils,components,composables,services,store}/*/` 含 `index.ts`）：

- 使用 `eslint-plugin-import-x` 的 `import-x/no-internal-modules`（或 `eslint-plugin-boundaries` 的 `boundaries/element-types`）配置 `allow` / `forbid` 模式，禁止外部文件跨目录直接引用桶内私有源文件（允许同模块内部相对引用与外部经由桶文件导入）。
- 若目标项目并非桶文件架构，不强行启用该规则；在阶段一方案与交付报告中如实声明。

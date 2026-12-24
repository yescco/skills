# 分层防假测试与桶边界 ESLint 规则参考

本文件把 [anti-fake-test.md](./anti-fake-test.md) 与 [public-boundary.md](./public-boundary.md) 映射为可落地的 ESLint 规则，供 `yes-init-js-tests` 按目标项目的 ESLint 形态装配。

> 按目标项目的测试目录与 glob 实际调整路径匹配；**严禁在装配时通过全局关闭既有规则来绕过冲突**。

## 1. 规则与红线映射表

| 规则族 | 插件 / 规则 | 作用范围 | 拦截目标 |
| --- | --- | --- | --- |
| **防假断言与禁跳过** | `eslint-plugin-vitest`（或 `eslint-plugin-jest`）：`expect-expect`、`no-conditional-expect`、`valid-expect`、`no-focused-tests`、`no-disabled-tests` | 全部单测 / 组件 / 集成测试 | 空洞/无断言用例、条件分支假绿、`.only` / `.skip` |
| **组件语义 API** | `eslint-plugin-testing-library`（对应 React/Vue preset）+ `no-restricted-syntax` 禁 `*.vm` 成员访问 | `tests/component/specs/**/*.spec.{ts,tsx,js,jsx}`（`vm` 禁令覆盖 `support/`） | 直接访问内部实例状态、非语义脆弱 DOM 查询 |
| **组件受限 Mock** | `no-restricted-syntax` 检查 `vi.mock` / `jest.mock` 首参字符串 | `tests/component/{specs,support}/**/*.{ts,tsx,js,jsx}` | 越界 Mock 内部领域工具、Store、Service、Composable（防藏入 `support/`） |
| **集成受限 Mock** | `no-restricted-syntax` 检查 `vi.mock` / `jest.mock` 相对路径与内部别名 | `tests/integration/{specs,support}/**/*.{ts,tsx,js,jsx}` | Mock 内部模块冒充集成闭环（应仅用 MSW / 受控存储） |
| **E2E 防伪造后端** | `eslint-plugin-playwright`（`expect-expect`、`no-focused-test`、`no-skipped-test`）+ `no-restricted-syntax` 提示/拦截 `page.route` | `tests/e2e/specs/**/*.spec.{ts,js}`（`page.route` 禁令覆盖 `support/`、`fixtures/`） | 滥用 `page.route` 伪造核心后端接口、缺失真实断言 |
| **逃逸注释拦截** | `@eslint-community/eslint-plugin-eslint-comments`（`no-unlimited-disable`、`no-disable`）+ `@typescript-eslint/ban-ts-comment` | 全部源码与测试文件 | 新增 `eslint-disable`、`@ts-ignore`、`@ts-nocheck` |
| **桶文件公开边界** | `eslint-plugin-import-x`（`import-x/no-internal-modules`）或 `eslint-plugin-boundaries` | 全部源码与测试文件 | 绕过桶文件（`index.ts`）直接引用内部实现文件 |

> **棕地兼容说明**：若目标项目存在大量历史 `eslint-disable` 或历史绕桶导入，可在 ESLint 配置中仅对新文件/严格目录设 `error` 或结合 `scripts/check-escape-comments.mjs` 拦截 **diff 新增项**，并在交付报告（或经用户明确要求生成的独立测试文档，如 `docs/testing.md`）中明确记录历史豁免范围与理由，禁止静默放行新代码。

## 2. ESLint Flat Config（`eslint.config.mjs`）片段模板

按目标项目实际启用的层级裁剪以下片段并合入既有 `eslint.config.*`：

```js
import vitest from '@vitest/eslint-plugin';
import testingLibrary from 'eslint-plugin-testing-library';
import playwright from 'eslint-plugin-playwright';
import comments from '@eslint-community/eslint-plugin-eslint-comments';

// 1) 单元 / 组件 / 集成共享防假基线（棕地 *.test.* 或同位目录项目按需调整 glob；Jest 项目替换为 eslint-plugin-jest）
const sharedTestConfig = {
  files: [
    'tests/unit/**/*.spec.{ts,tsx,js,jsx}',
    'tests/component/specs/**/*.spec.{ts,tsx,js,jsx}',
    'tests/integration/specs/**/*.spec.{ts,tsx,js,jsx}',
  ],
  plugins: { vitest, '@eslint-community/eslint-comments': comments },
  rules: {
    'vitest/expect-expect': 'error',
    'vitest/no-conditional-expect': 'error',
    'vitest/valid-expect': 'error',
    'vitest/no-focused-tests': 'error',
    'vitest/no-disabled-tests': 'error',
    '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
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
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name="mock"] > Literal[value=/\\/(utils|store|stores|services|composables|domain)\\//]',
        message: '组件测试严禁越界 Mock 内部领域模块，仅允许在最外层 I/O（如 MSW）替身。',
      },
    ],
  },
};

// 3) 集成测试层：严禁 Mock 内部相对/别名模块（覆盖 specs 与 support）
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
          'CallExpression[callee.object.name=/^(vi|jest)$/][callee.property.name="mock"] > Literal[value=/^(\\.|@\\/)/]',
        message: '集成测试严禁 Mock 内部模块，请在最外层使用 MSW 或受控测试存储。',
      },
    ],
  },
};

// 4) E2E 测试层：禁用聚焦/跳过（specs）+ 拦截 page.route 伪造核心接口（覆盖 specs、support、fixtures）
const e2eTestConfig = {
  files: ['tests/e2e/specs/**/*.spec.{ts,js}'],
  plugins: { playwright },
  rules: {
    'playwright/expect-expect': 'error',
    'playwright/no-focused-test': 'error',
    'playwright/no-skipped-test': 'error',
  },
};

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
          'CallExpression[callee.property.name="route"][callee.object.name="page"]',
        message: 'E2E 默认直连真实后端主干，严禁滥用 page.route 伪造核心业务接口。',
      },
    ],
  },
};
```

## 3. ESLint v8 Legacy（`.eslintrc.*`）适配要点

若阶段一用户裁决沿用 ESLint v8，将上述 4 段配置等价写入 `.eslintrc.*` 的 `overrides` 数组（每段 `{ files, plugins, rules }`）：

- `testing-library` 使用 `'plugin:testing-library/vue'` 或 `'plugin:testing-library/react'`；
- `vitest` / `jest` 插件改用对应 legacy 插件名（如 `eslint-plugin-vitest` 或 `eslint-plugin-jest`）；
- `no-restricted-syntax` 选择器语法完全一致，可直接复用。

## 4. 桶文件公开边界规则参考

若项目存在约定桶文件目录（如 `src/{utils,components,composables,services,store}/*/` 含 `index.ts`）：

- 使用 `eslint-plugin-import-x` 的 `import-x/no-internal-modules`（或 `eslint-plugin-boundaries` 的 `boundaries/element-types`）配置 `allow` / `forbid` 模式，禁止外部文件跨目录直接引用桶内私有源文件（允许同模块内部相对引用与外部经由桶文件导入）。
- 若目标项目并非桶文件架构，不强行启用该规则；在阶段一方案与交付报告中如实声明。

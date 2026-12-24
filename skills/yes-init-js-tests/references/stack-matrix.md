# JS/TS 项目形态、技术栈与脚本契约矩阵

本文件供 `yes-init-js-tests` 在阶段零（侦察）与阶段一（方案呈报）确定技术选型、目录布局与 `package.json` 脚本契约。

## 1. 黄金栈默认选型

| 能力域 | 默认首选 | 关键配置要点 |
| --- | --- | --- |
| **单测 / 组件 / 集成运行器** | Vitest（`projects` 多项目隔离） | 单仓内分离 `unit`（`node`）、`component`（`jsdom`/`happy-dom`）、`integration`（按需 `jsdom` 或 `node`） |
| **组件语义与交互** | Testing Library + `@testing-library/user-event` | 禁 `wrapper.vm` / 内部实例访问，仅用用户可观测语义查询 |
| **外层 I/O 拦截** | MSW v2（`msw/node`） | 仅在最外层 HTTP 边界替身，保留真实领域工具、Store 与核心子组件 |
| **E2E 运行器** | Playwright（`@playwright/test`） | 直连真实运行环境与真后端主干，零核心业务 Mock |
| **防假与边界 Lint** | ESLint Flat Config（`eslint.config.mjs`） | 分层挂载 `vitest` / `testing-library` / `playwright` / `eslint-comments` / `import-x` 或 `boundaries` |
| **覆盖率** | `@vitest/coverage-v8`（或 `istanbul`） | `reporter` 必须包含 `json`（产出 `coverage/coverage-final.json` 供 CRAP 脚本读取） |
| **CRAP 评分** | `assets/check-crap.mjs`（复制至目标仓 `scripts/`） | 动态复用项目 `typescript` 编译器 AST 圈复杂度 × Istanbul JSON 覆盖率；默认阈值 `30` |
| **变异测试** | Stryker（`@stryker-mutator/vitest-runner`） | 设 `coverageAnalysis: "perTest"`，同时支持变更增量（`--since` / git 变更）与单文件定向（`--mutate <prod-file>`） |
| **代码重复率** | `jscpd` | 配置忽略测试夹具、构建产物与类型声明；支持指定源码范围 |
| **增量逃逸注释守卫** | `assets/check-escape-comments.mjs`（复制至目标仓 `scripts/`） | 仅扫 git diff 新增行 + 未跟踪文件，避免棕地历史注释阻断迭代 |

> **Stryker 未跟踪文件防坑**：`stryker --since` 仅比对 Git 已跟踪变更；涉及新建未跟踪生产文件时，须改用显式 `--mutate <files>`，或在精确路径 `git add -N -- <files>` 后立即 `git reset -- <files>` 还原。

## 2. 项目形态适配矩阵

| 项目形态 | 启用测试层 | 特殊装配约定 |
| --- | --- | --- |
| **前端应用（Vue 3 / React / Next / Nuxt）** | `unit` + `component` + `integration` + `e2e` | Vue 配 `@testing-library/vue` 或 `@vue/test-utils`（禁 `vm.*`）；React 配 `@testing-library/react`；Playwright 配 `webServer` 启动开发/预览服务 |
| **纯 TS / Node 库或服务端** | `unit` + `integration` + 可选 `e2e`（API/CLI） | 跳过组件层与 `jsdom`/`happy-dom`、`testing-library` 依赖；服务端集成使用真实路由装配 + 受控测试库/MSW |
| **Monorepo（pnpm workspace / Turborepo）** | 根级共享门禁 + 各子包按自身形态启用 | 根仓存放共享 `scripts/check-crap.mjs`、`scripts/check-escape-comments.mjs`、共享 ESLint/jscpd/Stryker 配置与根转发脚本；子包各自维护 `vitest.config.*` 与测试目录，支持 `pnpm --filter <pkg>` 定向运行与门禁 |

## 3. 棕地兼容与迁移裁决矩阵

侦察发现以下既有工具时，**严禁擅自推倒迁移**；必须在阶段一列出「(a) 渐进沿用」与「(b) 迁移黄金栈」交用户裁决：

| 既有工具 | (a) 渐进沿用方案 | (b) 迁移黄金栈 |
| --- | --- | --- |
| **Jest** | 沿用 Jest `projects` 隔离 `unit`/`component`/`integration`；变异测试改用 `@stryker-mutator/jest-runner`；Lint 改用 `eslint-plugin-jest`；覆盖率开启 `json` reporter 复用 `check-crap.mjs` | 迁移至 Vitest `projects` + `@stryker-mutator/vitest-runner` + `eslint-plugin-vitest` |
| **ESLint v8（`.eslintrc.*`）** | 在既有 `.eslintrc.*` 中用 `overrides` 按测试层 glob 挂载防假规则与桶边界规则 | 升级至 ESLint v9+ Flat Config（`eslint.config.mjs`） |
| **Cypress** | 沿用 Cypress 承担 E2E（配置 `eslint-plugin-cypress` 与禁拦截核心业务接口规范），不强装 Playwright | 迁移至 `@playwright/test` |

## 4. 默认目录与文件命名约定

**沿用项目既有测试目录与命名习惯优先**。仅当目标项目尚无测试约定（或绿地新建）时，采用以下默认布局：

| 测试层 | 默认落盘位置 | 运行环境 | 说明 |
| --- | --- | --- | --- |
| **单元测试** | 同位 `*.test.ts`（排除 `*.comp.test.*` 与 `*.int.test.*`） | `node` | 极速反馈，聚焦纯函数、领域工具与状态模块公开契约 |
| **组件测试** | 同位 `*.comp.test.{ts,tsx}` | `jsdom` / `happy-dom` | 使用显式 `.comp.` 后缀（而非 `.tsx`），确保 Vue `.ts` 组件测试与 React `.tsx` 组件测试均可被精确分流 |
| **集成测试** | 独立 `tests/integration/**/*.int.test.{ts,tsx}` | `jsdom`（前端）或 `node`（服务端） | 跨模块真实装配 + 外层 MSW/受控测试存储 |
| **E2E 测试** | 独立 `tests/e2e/**/*.e2e.spec.ts` | Playwright | 独立于 Vitest/Jest 收集路径，避免运行器互串 |

## 5. `package.json` 标准化脚本契约

**目标项目已有同类命名时直接沿用**（如既有 `test:cov`、`test:comp` 不强行改名或造重复脚本）。缺失时按以下标准命名补齐：

| 归类 | 脚本名 | 参考命令（Vitest 黄金栈） | 定向能力要求 |
| --- | --- | --- | --- |
| **四层测试** | `test:unit` | `vitest run --project unit` | 支持透传 `<file>` 与 `-t <pattern>` |
| | `test:component` | `vitest run --project component` | 支持透传 `<file>` 与 `-t <pattern>` |
| | `test:integration` | `vitest run --project integration` | 支持透传 `<file>` 与 `-t <pattern>` |
| | `test:e2e` | `playwright test` | 支持透传 `<file>` 与 `-g <pattern>` |
| **质量门禁** | `test:coverage` | `vitest run --project unit --coverage` | 支持 `--changed` 或显式 `<file>`（产出 `coverage/coverage-final.json`） |
| | `test:crap` | `node scripts/check-crap.mjs` | 支持 `--changed` 与 `--files <prod-files>` |
| | `test:mutation` | `stryker run` | 支持 `--mutate <prod-files>` 与 `--since <ref>` |
| **静态与防作弊** | `lint` | 并入既有 `eslint .` | 包含四层防假规则、受限 Mock/API 与桶边界 |
| | `lint:escape` | `node scripts/check-escape-comments.mjs` | 默认扫 git diff 新增行 + 未跟踪文件；支持 `--files` |
| | `lint:dup` | `jscpd src` | 支持按目录/文件范围收敛 |

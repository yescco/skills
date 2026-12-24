# JS/TS 项目形态、技术栈与脚本契约矩阵

本文件供 `yes-setup-js-tests` 在阶段零（侦察）与阶段一（方案呈报）确定技术选型、目录布局与 `package.json` 脚本契约。

## 1. 黄金栈默认选型

| 能力域 | 默认首选 | 关键配置要点 |
| --- | --- | --- |
| **单测 / 组件 / 集成运行器** | Vitest（`projects` 多项目隔离） | 单仓内分离 `unit`（`node`）与 `component`（`jsdom`/`happy-dom`）；`integration` 须投入**较真实运行环境**——前端 Web 应用优先使用 **Vitest Browser Mode**（Playwright provider，真浏览器）或 **Playwright 独立集成项目**（拉起真实 `webServer`），仅在无浏览器依赖的纯逻辑集成且经用户确认时才退回 `jsdom`/`happy-dom`；Node / 服务端 / 桌面（Electron）与外设应用运行在真实 Node / 宿主进程中 |
| **组件语义与交互** | Testing Library + `@testing-library/user-event` | 禁 `wrapper.vm` / 内部实例访问，仅用用户可观测语义查询 |
| **外部边界与通信接发端 Mock** | MSW v2（`msw/node`）+ 协议接发端脚手架 | 组件层外层 HTTP 边界用 MSW v2（`msw/node`）；集成层仅 Mock 应用系统外界，核心是**通信协议接发端**（本地回环 HTTP/WS/TCP/UDP Mock Server、MSW、虚拟串口对端协议收发器等），高代价外部设施（系统打印机、虚拟串口对、安卓模拟器等）交由用户用专业软件预配并通过 `.env.integration` 声明，不硬写代码模拟 |
| **E2E 运行器** | Playwright（`@playwright/test`） | 直连真实运行环境与真后端主干，零核心业务 Mock |
| **防假与边界 Lint** | ESLint Flat Config（`eslint.config.mjs`） | 分层挂载 `vitest` / `testing-library` / `playwright` / `eslint-comments` / `import-x` 或 `boundaries` |
| **覆盖率** | `@vitest/coverage-v8`（或 `istanbul`） | `reporter` 必须包含 `json`（产出 `coverage/coverage-final.json` 供 CRAP 脚本读取） |
| **CRAP 评分** | `assets/check-crap.mjs`（复制至目标仓 `scripts/`） | 动态复用项目 `typescript` 编译器 AST 圈复杂度 × Istanbul JSON 覆盖率；默认阈值 `30`；纯 JS 项目若未安装 `typescript`，须将其纳入 `devDependencies` 供 AST 解析复用 |
| **变异测试** | Stryker（`@stryker-mutator/vitest-runner`） | 设 `coverageAnalysis: "perTest"`，同时支持原生增量（`--incremental`）与单文件 / 变更列表定向（`--mutate <prod-files>`）；配置 `thresholds.break`（按阶段一确认阈值，确保弱断言能真实非零拦截；用户仅需报告模式时须在交付报告明示） |
| **代码重复率** | `jscpd` | 配置忽略测试夹具、构建产物与类型声明；支持指定源码范围 |
| **增量逃逸注释守卫** | `assets/check-escape-comments.mjs`（复制至目标仓 `scripts/`） | 仅扫 git diff 新增行 + 未跟踪文件，避免棕地历史注释阻断迭代 |

> **Stryker 未跟踪文件防坑**：StrykerJS 原生增量使用 `--incremental`（复用 `reports/stryker-incremental.json`）；若按 `git diff` 动态生成 `--mutate` 变更列表，须同时合并 `git ls-files --others --exclude-standard` 中的新建未跟踪生产文件，避免漏扫新文件。

## 2. 项目形态适配矩阵

| 项目形态 | 启用测试层 | 特殊装配约定 |
| --- | --- | --- |
| **前端应用（Vue 3 / React / Next / Nuxt）** | `unit` + `component` + `integration` + `e2e` | Vue 配 `@testing-library/vue` 或 `@vue/test-utils`（禁 `vm.*`）；React 配 `@testing-library/react`；集成层优先运行在真实浏览器环境（Vitest Browser Mode / Playwright 集成项目 + 真实应用服务 + 外部通信接发端 Mock），不默认降级为纯 `jsdom`；Playwright E2E 配 `webServer` 启动开发/预览服务 |
| **纯 TS / Node 库或服务端** | `unit` + `integration` + 可选 `e2e`（API/CLI） | 跳过组件层与 `jsdom`/`happy-dom`、`testing-library` 依赖；集成层在真实 Node 进程中运行真实路由/协议栈，配合本地回环通信接发端 Mock（HTTP/WS/TCP/UDP/MSW）或受控测试库 |
| **桌面客户端 / 硬件外设与多协议接入应用（如 Electron / POS / IoT / 终端）** | `unit` + `component`（如有 UI）+ `integration` + 可选 `e2e` | 在真实 Node / Electron 宿主环境运行，测试脚手架仅 Mock 通信接发端（Socket/HTTP/WS/串口对端）；高代价外部基础设施（系统打印机、虚拟串口对、安卓模拟器等）由用户通过专业软件预配并在 `.env.integration` 声明（配版本受控的 `.env.integration.example` 模板，本地 `.env.integration` 忽略入库） |
| **Monorepo（pnpm workspace / Turborepo）** | 根级共享门禁 + 各子包按自身形态启用 | 根仓存放共享 `scripts/check-crap.mjs`、`scripts/check-escape-comments.mjs`、共享 ESLint/jscpd/Stryker 配置与根转发脚本；子包各自按前端/服务端/桌面与外设形态维护 `vitest.config.*` 与测试目录，支持 `pnpm --filter <pkg>` 定向运行与门禁 |

## 3. 棕地收敛与兼容裁决矩阵

侦察发现项目已存在既有测试资产、工具栈或命名约定时，**严禁擅自推倒迁移**，也不要不加判断地机械沿用旧习惯；必须结合 [brownfield-convergence.md](./brownfield-convergence.md) 在阶段一呈报三档模式与四维裁决交用户拍板：

- **默认推荐倾向**：既有测试体量小（如 ≤ 15 个文件）且无重度旧框架 / CI 锁定时，默认推荐 **模式 1：标准收敛**（将目录、后缀、脚本与配置统一对齐本文件默认黄金约定）；体量较大或耦合较重时，默认推荐 **模式 2：双轨过渡**；团队已明确冻结现有规范时选 **模式 3：渐进沿用**。

| 裁决项 | (a) 对齐默认黄金约定 | (b) 渐进沿用 / 双轨过渡 |
| --- | --- | --- |
| **目录与文件后缀** | 按阶段一确认映射表以 `git mv` 迁入 `tests/{unit,component,integration,e2e}` + `*.spec.*`（分离 `specs/`、`fixtures/`、`support/`） | 新旧双轨（新目录严格按默认，旧文件原位不动纳管）或沿用现有布局 / `*.test.*` |
| **`package.json` 脚本命名** | 统一对齐第 5 节标准契约；CI / Husky 依赖旧名时可选同步更新或保留薄转发别名 | 保留项目既有同类脚本名（如 `test:cov`、`test:comp`），仅补齐缺失脚本 |
| **Jest** | 迁移至 Vitest `projects` + `@stryker-mutator/vitest-runner` + `@vitest/eslint-plugin`（含必要的 `jest.*` → `vi.*` 适配） | 沿用 Jest `projects` 隔离 `unit`/`component`/`integration`；变异测试改用 `@stryker-mutator/jest-runner`；Lint 改用 `eslint-plugin-jest`；覆盖率开启 `json` reporter 复用 `check-crap.mjs` |
| **ESLint v8（`.eslintrc.*`）** | 升级至 ESLint v9+ Flat Config（`eslint.config.mjs`）并停用/移除旧 `.eslintrc.*` | 在既有 `.eslintrc.*` 中用 `overrides` 按测试层 glob 挂载防假规则与桶边界规则 |
| **Cypress** | 迁移至 `@playwright/test` | 沿用 Cypress 承担 E2E（配置 `eslint-plugin-cypress` 与禁拦截核心业务接口规范），不强装 Playwright |

## 4. 默认目录与文件命名约定

本项目工具集的**默认目录与命名约定**为 **`*.spec.*`** 后缀与 **`tests/{unit,component,integration,e2e}`** 四层结构（按职责分离 `specs/`、`fixtures/` 与 `support/`）。

- **绿地新建**：直接按下方默认结构装配。
- **棕地已有其他目录/后缀约定**：在阶段一按 [brownfield-convergence.md](./brownfield-convergence.md) 呈报「标准收敛 / 双轨过渡 / 渐进沿用」供用户裁决；**既有测试体量小且无重度锁定时，默认推荐标准收敛至本节约定**。

| 测试层 | 默认落盘位置 | 运行环境 | 说明 |
| --- | --- | --- | --- |
| **单元测试** | `tests/unit/<镜像目录>/<镜像文件>.spec.{ts,tsx,js,jsx}` | `node` | 镜像 `src/` 目录结构，极速聚焦纯函数、领域工具、Composable 与状态模块公开契约 |
| **组件测试** | `tests/component/specs/<镜像目录>/<组件名>/<场景>.spec.{ts,tsx,js,jsx}` | `jsdom` / `happy-dom` | 镜像 `src/` 目录定位具体组件，避免全局与页面私有组件重名（目录入口如 `UserCard/index.vue` 直接落 `.../UserCard/<场景>.spec.*`，不重套；Vue 常用 `.ts/.js`，React 常用 `.tsx/.jsx`） |
| **集成测试** | `tests/integration/specs/<镜像目录>/<场景>.spec.{ts,tsx,js,jsx}`（跨页/跨模块流放 `specs/flows/<业务域>/<场景>.spec.*`） | 真实浏览器（Vitest Browser Mode / Playwright）或真实 Node / 宿主进程 | 页面级镜像 `pages/...`、非页面/服务端镜像对应模块目录（如 `services/auth`），横切多模块链路归 `flows/`；内部模块全真实装配，仅 Mock 系统外界通信接发端（本地 HTTP/WS/Socket/串口对端等），高代价外部设施由用户通过专业软件预配并在 `.env.integration` 声明 |
| **E2E 测试** | `tests/e2e/specs/<一级域>/<二级域>/<场景>.spec.{ts,js}`（跨多域主干旅程放 `specs/flows/<主干链路>/<场景>.spec.{ts,js}`） | Playwright | 对齐用户可见功能域/主路由（不硬镜像 `src/`，防重构抖动），跨页主干流归 `flows/`；独立于 Vitest/Jest 收集路径 |

推荐配套目录树（按实际启用层级裁剪，未用到的可选目录不必提前建空壳）：

```text
tests/
├── fixtures/                                                 # 跨层共享测试数据、工厂函数与领域样本构建器
├── support/                                                  # 跨层共享支撑（MSW server/基础 handlers、时钟/存储替身、通用 setup）
├── unit/
│   ├── <镜像目录>/<镜像文件>.spec.{ts,tsx,js,jsx}             # 镜像 src/ 结构（node 环境）
│   └── fixtures/                                             # （可选）单测专属纯数据夹具
├── component/
│   ├── specs/<镜像目录>/<组件名>/<场景>.spec.{ts,tsx,js,jsx}  # 镜像源码目录定位组件，按场景拆文件
│   ├── fixtures/                                             # （可选）组件专属 props / 渲染夹具
│   └── support/                                              # 组件渲染包装器（自定义 render、Provider/Router/Store/i18n 装配、setup）
├── integration/
│   ├── specs/
│   │   ├── <镜像目录>/<场景>.spec.{ts,tsx,js,jsx}             # 页面级镜像 pages/...，非页面镜像对应模块目录（如 services/auth）
│   │   └── flows/<业务域>/<场景>.spec.{ts,tsx,js,jsx}         # （可选）跨页/跨模块横切协作链路
│   ├── fixtures/                                             # （可选）集成场景种子数据 / 多接口组合夹具
│   └── support/                                              # 集成装配与外部接发端脚手架（真实应用/进程引导、本地 HTTP/WS/Socket/串口对端等通信接发端、.env.integration 外部设施加载与前置校验、受控测试存储）
└── e2e/
    ├── specs/
    │   ├── <一级域>/<二级域>/<场景>.spec.{ts,js}              # 对齐用户可见功能域/主路由（不硬镜像 src/）
    │   └── flows/<主干链路>/<场景>.spec.{ts,js}               # （可选）跨多域完整用户旅程
    ├── fixtures/                                             # （可选）测试账号/上传样本及 Playwright test.extend fixtures
    └── support/                                              # E2E 支撑（Page Objects、登录态 storageState、通用断言与环境辅助）
```

> **运行器与边界约束**：
> - Vitest `projects` 分别匹配 `tests/unit/**/*.spec.{ts,tsx,js,jsx}`、`tests/component/specs/**/*.spec.{ts,tsx,js,jsx}` 与（使用 Vitest 运行时）`tests/integration/specs/**/*.spec.{ts,tsx,js,jsx}`，并各自挂载对应 `support/setup.*`；若集成层使用独立 Playwright 集成项目，Vitest `projects` 排除 `tests/integration/**` 并由独立 `playwright.integration.config.*` 指向 `tests/integration/specs`；Playwright E2E `testDir` 指向 `tests/e2e/specs`。
> - `fixtures/` 只放纯数据与测试侧构建器；`support/` 只放环境/渲染/外部接发端/Page Object 脚手架，**严禁在 `support/` 或 `fixtures/` 中偷藏越界 `vi.mock`/`jest.mock` 或核心业务 `page.route` 假响应**（ESLint 规则须同步覆盖 `specs/`、`support/` 与 E2E `fixtures/`）。
> - **空层级保护**（绿地新建 / 双轨新目录 / 0 测试文件收敛）：在尚未写入业务测试的层级，Vitest 可配置 `passWithNoTests: true`（Playwright 按需评估 `--pass-with-no-tests`），避免阶段三删完临时探针后空层级直接退出码 1。

### 4.1 集成测试外部边界分级与 `.env.integration` 契约

核心原则：集成测试须保持应用系统与通信栈真实运行，**大部分情况只 Mock 通信方式的接发端**；模拟代价过高的外部基础设施严禁在测试代码内硬造模拟。

| 代价分级 | 典型外部对象 | 处理策略 |
| --- | --- | --- |
| **低代价（脚手架自托管接发端）** | 外部 HTTP/REST/GraphQL 服务、WebSocket / TCP / UDP Socket / MQTT 服务、已有虚拟串口对的另一端、受控临时目录/本地轻量测试存储 | 在 `tests/integration/support/` 中启动本地回环 Mock Server、MSW 边界拦截或串口对端协议帧收发器；内部业务与传输封装保持真实运行 |
| **高代价（专业软件预配 + `.env.integration` 声明）** | 系统打印机（虚拟 PDF/ESC-POS 打印机驱动与系统打印队列）、虚拟串口对（如 `com0com` / VSPD / `socat`）、安卓模拟器 / 移动设备模拟器（Android Studio Emulator / ADB）、其他重型内核驱动或硬件仿真软件 | 交由用户通过专业软件预配；测试代码严禁硬造模拟器，仅通过 `.env.integration` 读取目标端口、主机、设备标识或服务地址（若虚拟串口已由用户配好成对端口，测试代码仅做对端接发） |

**`.env.integration` 工程规范**：
- 仓库提交版本受控的 `.env.integration.example`，逐项写明变量名、示例值与对应专业软件配置步骤。
- 本地真实连接参数写入 `.env.integration` 并加入 `.gitignore`，避免提交本机环境差异或敏感信息。
- `tests/integration/support/` 统一加载 `.env.integration` 并对必填项与外部设施可达性做前置校验；**缺项或不可达时必须明确报错提示缺失的 `.env.integration` 项与准备步骤**，严禁静默跳过或回退内部假 Mock。

## 5. `package.json` 标准化脚本契约

绿地新建或缺失项统一按以下标准命名补齐；**若目标项目已有不同命名的同类脚本**（如既有 `test:cov`、`test:comp`），在阶段一呈报交用户裁决：(a) **对齐标准命名**（同步更新 CI / Husky 引用，或暂留旧名作为薄转发别名）；(b) **保留既有脚本名**，仅补齐缺失项。

| 归类 | 脚本名 | 参考命令（Vitest 黄金栈） | 定向能力要求 |
| --- | --- | --- | --- |
| **四层测试** | `test:unit` | `vitest run --project unit` | 支持透传 `<file>` 与 `-t <pattern>` |
| | `test:component` | `vitest run --project component` | 支持透传 `<file>` 与 `-t <pattern>` |
| | `test:integration` | `vitest run --project integration`（真实 Node / Vitest Browser Mode）或 `playwright test --config playwright.integration.config.ts`（独立真实浏览器集成） | 支持透传 `<file>` 与 `-t`（Vitest）或 `-g`（Playwright）`<pattern>` |
| | `test:e2e` | `playwright test` | 支持透传 `<file>` 与 `-g <pattern>` |
| **质量门禁** | `test:coverage` | `vitest run --project unit --coverage` | 支持 `--changed` 或显式 `<file>`（产出 `coverage/coverage-final.json`） |
| | `test:crap` | `node scripts/check-crap.mjs` | 支持 `--changed` 与 `--files <p1,p2,...>` |
| | `test:mutation` | `stryker run` | 支持 `--incremental`（增量复用基线）与 `--mutate <prod-files>`（单文件或 git 变更列表定向） |
| **静态与防作弊** | `lint` | 并入既有 `eslint .` | 包含四层防假规则、受限 Mock/API 与桶边界 |
| | `lint:escape` | `node scripts/check-escape-comments.mjs` | 默认扫 git diff 新增行 + 未跟踪文件；支持 `--files <f1,f2,...>` |
| | `lint:dup` | `jscpd src` | 支持按目录/文件范围收敛 |

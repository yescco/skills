---
name: yes-init-js-tests
description: >-
  面向 JS/TS 项目（前端应用、纯 TS/Node 库与服务端、Monorepo）的分层测试体系与防假测试门禁搭建技能。
  按黄金栈默认（Vitest projects + Playwright + MSW + ESLint Flat + 覆盖率/CRAP/Stryker/jscpd/逃逸守卫）
  并兼容既有 Jest/ESLint v8 棕地工程；先只读侦察呈报方案经用户确认，再分片装配并执行基建正反烟雾验证。
  仅在用户显式调用 yes-init-js-tests 时启用，禁止模型自主触发。
disable-model-invocation: true
---

# `yes-init-js-tests`

面向 **JS/TS 项目**搭建或补齐符合本工具集默认工程约定的**四层分层测试体系（单元 / 组件 / 集成 / E2E）与防假测试质量门禁**（覆盖率、CRAP 评分、变异测试、重复率、逃逸注释守卫、防假 ESLint 与桶文件边界检查）。仅在用户显式调用 `yes-init-js-tests` 时启用，禁止模型自主触发。

## 定位与核心原则

1. **JS/TS 专属边界**：
   - 本技能仅适用于 JS/TS 工程（前端 Vue/React 应用、纯 TS/Node 库或服务端、pnpm workspace 等 Monorepo）。若探测到目标项目并非 JS/TS 主工程（如纯 Python/Go/Rust 仓），明确告知不适用并停止，**严禁强行装配**。
2. **先只读侦察与呈报、确认后再动手（硬门禁）**：
   - 阶段零与阶段一严格只读：**严禁擅自安装任何依赖、创建或修改任何文件**。
   - 必须在对话中呈报现状矩阵、裁决项、目录与 `test:*`/`lint:*` 脚本方案、依赖增改清单与拟改动文件清单，**停止并等待用户显式确认**后方可进入阶段二。
3. **黄金栈默认 + 棕地渐进兼容**：
   - 绿地或缺失能力时默认按黄金栈装配（详见 [references/stack-matrix.md](./references/stack-matrix.md)）。
   - 已有既有目录约定、脚本命名风格（如 `test:cov` / `test:comp`）、Jest、ESLint v8 或 Cypress 时，优先如实盘点并给出「渐进沿用 vs 迁移黄金栈」交用户裁决；**严禁擅自推倒迁移或删改既有有效测试**。
4. **生产零篡改、文档克制与工作区保护**：
   - 绝不修改既有生产业务逻辑代码，不擅自创建/修改 `.yes-spec/`，绝不执行 `git commit`。
   - 基建反验证一律使用**临时探针文件**，验证完彻底删除并核验无残留。
   - **以 `package.json` 与工具配置文件为唯一事实源**：默认不额外写入测试说明文档，**默认完全不碰 `AGENTS.md`**；仅在用户明确要求时才生成独立测试说明文档（如 `docs/testing.md`），且仅当项目已有 `AGENTS.md` 并经用户明确同意时，最多在其中挂一行索引链接（严禁往 `AGENTS.md` 塞测试正文与表格）。

## 必读公共工程约定与本技能资产

执行侦察、方案设计与配置装配前，**必须读取并遵守**以下文件：

- [references/public-boundary.md](./references/public-boundary.md)：代码单元、桶文件公开契约与禁止绕过导入约定。
- [references/anti-fake-test.md](./references/anti-fake-test.md)：四层防假测试 Mock/API 边界、逃逸注释与防 Reward Hacking 红线。
- [references/stack-matrix.md](./references/stack-matrix.md)：黄金栈默认、项目形态（前端/Node/Monorepo）、棕地兼容、目录命名与 `test:*`/`lint:*` 脚本契约。
- [references/eslint-anti-fake-rules.md](./references/eslint-anti-fake-rules.md)：ESLint Flat Config 与 Legacy `.eslintrc.*` 分层防假与桶边界规则参考。
- [references/testing-doc.template.md](./references/testing-doc.template.md)：（按需）仅在用户明确要求生成独立测试说明文档（如 `docs/testing.md`）时参考，默认不读取、不写入 `AGENTS.md`。
- [assets/check-crap.mjs](./assets/check-crap.mjs)：轻量 CRAP 评分脚本模板（复用项目 `typescript` AST 圈复杂度 × Istanbul `coverage-final.json`）。
- [assets/check-escape-comments.mjs](./assets/check-escape-comments.mjs)：增量逃逸注释守卫脚本模板（仅扫 git diff 新增行 + 未跟踪文件）。

## 阶段零：只读项目侦察与现状矩阵（严禁改文件/装包）

1. **基线与工具链**：
   - 记录 `git status --short`（识别原有脏文件）。
   - 探测包管理器（`pnpm`/`npm`/`yarn`/`bun` 及 lockfile）、Node/TS 版本与构建工具（Vite/Webpack/tsup/tsc 等）、Monorepo 配置（`pnpm-workspace.yaml`/`turbo.json` 等）。
2. **项目形态与既有基建探测**：
   - 判定项目形态：前端应用（Vue / React / Next / Nuxt）、纯 TS/Node 库或服务端、Monorepo（逐子包标注形态）。
   - 逐项核查四层测试（单测/组件/集成/E2E）与五项防假门禁（覆盖率、CRAP、变异测试、重复率、防假 Lint + 逃逸守卫 + 桶边界），以及既有目录命名、桶文件习惯、CI 配置与 `package.json` 现有脚本。
   - 对每项标注为 **`已就绪` / `需补齐` / `存在冲突` / `不适用`**（例如纯 Node 库组件层为 `不适用`）。

## 阶段一：呈报定制化装配方案并硬停顿

在对话中按以下结构呈报（**严禁提前装包或写入文件**）：

```markdown
### 项目画像与测试现状矩阵
- **项目形态**：`<前端应用(框架) / 纯 TS·Node / Monorepo(子包清单)>`
- **工具链**：`<包管理器 / Node / TS / 构建工具>`
- **基线状态**：`<git status --short 摘要>`
- **现状矩阵**：
  - 四层测试：单测(...) / 组件(...) / 集成(...) / E2E(...)
  - 防假门禁：覆盖率(...) / CRAP(...) / 变异测试(...) / 重复率(...) / 防假与桶边界 Lint(...) / 逃逸守卫(...)

### 需裁决项（无则写「无」）
- **棕地兼容**：`<如 Jest / ESLint v8 / Cypress 既有配置 → (a) 渐进沿用 / (b) 迁移黄金栈>`
- **范围选配**：`<如是否启用 jscpd、是否保留 1 组长期冒烟样例>`

### 拟装配方案
- **目录与命名约定**：`<沿用既有 / 默认 tests/unit/<镜像> + tests/{component,integration,e2e}/specs/... (*.spec.*)，配套 fixtures/ 与 support/>`
- **拟增改 `package.json` 脚本**：`<列出 test:* 与 lint:* 具体命名及命令>`
- **拟安装 `devDependencies`**：`<精确包名清单与用途>`
- **拟新增 / 修改文件**：`<配置文件 + 复制 assets/*.mjs 至目标仓 scripts/>`（默认不写额外测试文档、不碰 `AGENTS.md`；仅用户明确要求时才生成如 `docs/testing.md`）

请确认以上装配方案与裁决项，确认后开始分片落地。
```

- **硬性停顿**：呈报后立即停止并等待用户确认；如有调整，对齐并重新确认后再进入阶段二。

## 阶段二：分片装配落地

仅在用户显式确认方案后，按以下顺序逐片落地（每步核查兼容性，不破坏既有配置与旧测试）：

1. **安装依赖**：使用项目真实包管理器安装已确认的 `devDependencies`（Monorepo 共享门禁装在根仓，子包专属运行环境按子包装配）。
2. **运行器与四层隔离**：
   - Vitest 黄金栈配置 `projects` 隔离 `unit`（`node`）、`component`（`jsdom`/`happy-dom`）、`integration`；Playwright 独立配置 `testDir` 指向 `tests/e2e/specs` 且避免被 Vitest/Jest 收集。
   - 若用户选择沿用 Jest / Cypress，按 [references/stack-matrix.md](./references/stack-matrix.md) 对应配置隔离。
   - 按需将共享/分层夹具与环境 `setup` 放入 `tests/{fixtures,support}` 及 `tests/<layer>/{fixtures,support}`（如 MSW server lifecycle `setup`、Testing Library cleanup），**不塞入伪造业务 handler**。
   - Monorepo 场景：根仓提供共享基线与 `--filter` 转发脚本，各子包按自身类型启用对应层级。
3. **防假测试与桶边界 Lint**：
   - 依据 [references/eslint-anti-fake-rules.md](./references/eslint-anti-fake-rules.md) 合入既有 ESLint Flat Config 或 `.eslintrc.*` `overrides`，确保规则只精准命中对应层级测试文件且不误伤既有业务构建。
   - 若项目存在桶文件架构，一并配置桶文件边界检查。
4. **质量门禁脚本与配置**：
   - 配置覆盖率（确保输出 `coverage/coverage-final.json` 供 CRAP 读取）。
   - 将 [assets/check-crap.mjs](./assets/check-crap.mjs) 与 [assets/check-escape-comments.mjs](./assets/check-escape-comments.mjs) 复制到目标项目 `scripts/`（Monorepo 放根仓 `scripts/`），按项目真实目录微调正则（如存在自定义源码/测试目录）。
   - 配置 Stryker（`coverageAnalysis: "perTest"`，兼容增量与 `--mutate <prod-file>` 定向模式；提示未跟踪文件注意事项）。
   - 配置 `jscpd`（`.jscpd.json` 或等价配置，忽略测试夹具、构建产物与 `.d.ts`）。
5. **写入 `package.json` 脚本**：按已确认方案写入 `test:unit`、`test:component`、`test:integration`、`test:e2e`、`test:coverage`、`test:crap`、`test:mutation`、`lint`、`lint:escape`、`lint:dup`（保留项目既有同类脚本名）。

## 阶段三：基建正反烟雾验证（Infra Kill-Proof）与交接

**严禁跳过本阶段**；目的在于证明四层运行器可定向执行、且防假门禁**并非空转假绿**。

1. **正验证（使用临时最小探针或既有测试）**：
   - 逐层验证已启用的 `test:unit` / `test:component` / `test:integration` / `test:e2e` 均可运行，且**单文件 + 单用例过滤语法（`-t` / `-g`）真实生效**。
   - 验证 `test:coverage` 实际生成 `coverage/coverage-final.json`；验证 `test:crap -- --files <probe-prod>` **扫描文件数 > 0**；验证 `test:mutation -- --mutate <probe-prod>` **生成变异体数 > 0**；验证 `lint`、`lint:escape`、`lint:dup` 正常退出 0。
   - 若目标项目完全无可用页面/后端导致 E2E 无法现场连真后端，如实标注「配置就绪，待服务就绪实跑」，**严禁伪造 `page.route` 冒充 E2E 通过**。
2. **反验证（证明门禁真拦截，仅用临时探针文件，绝不改既有生产源码）**：
   - 按已启用门禁逐项构造最小违规探针并实跑确认**非零退出拦截**，记录「门禁 → 探针违规点 → 关键报错/退出码」：
     - `lint`：如在临时 `tests/component/specs/__probe__/__probe__.spec.ts` 中写 `wrapper.vm` 或违规 `vi.mock('../utils/...')`；
     - `lint:escape`：在临时文件写入逃逸注释（如禁用 lint / 忽略覆盖率 / `it.skip`）；
     - `test:crap`：临时高复杂度零覆盖函数，确认超过阈值报错；
     - `test:mutation`：临时弱断言测试（如只 `toBeDefined()`），确认变异体幸存且被阈值/报告检出。
   - 反验证完成后**立即彻底删除全部临时探针文件与临时报告产物**（若用户确认保留 1 组长期冒烟样例，仅保留合法合规的正向样例），并运行 `git status --short` 确认零探针残留。
3. **交付报告与交接**：
   - 默认不生成额外测试说明文档、完全不碰 `AGENTS.md`；仅当用户**明确要求**生成独立测试说明文档时，才依据 [references/testing-doc.template.md](./references/testing-doc.template.md) 写入独立文档（如 `docs/testing.md`），且仅当已有 `AGENTS.md` 并获用户明确同意时，最多在其中追加一行索引链接。
   - 输出简洁交付报告：已装配层级与门禁状态表、正反验证证据表、真实定向命令速查、已知限制/历史豁免项。
   - **绝不擅自执行 `git commit`**；提示后续可用 `yes-code-review` 审查配置变更、`yes-commit` 分步提交，或直接衔接 `yes-spec` / `yes-tdd` / `yes-backfill-tests`。

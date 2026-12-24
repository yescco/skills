---
name: yes-setup-js-tests
description: >-
  面向 JS/TS 项目（前端应用、纯 TS/Node 库与服务端、桌面/外设应用、Monorepo）的分层测试体系与防假测试门禁搭建、补齐及收敛迁移技能。
  按黄金栈默认（Vitest projects + Playwright + MSW + ESLint Flat + 覆盖率/CRAP/Stryker/jscpd/逃逸守卫），
  支持绿地搭建与棕地三档裁决（标准收敛 / 双轨过渡 / 渐进沿用，兼容 Jest/ESLint v8）；
  先只读侦察呈报方案经用户确认，再分片装配或安全迁入并执行正反烟雾验证与迁移完整性核验。
  仅在用户显式调用 yes-setup-js-tests 时启用，禁止模型自主触发。
disable-model-invocation: true
---

# `yes-setup-js-tests`

面向 **JS/TS 项目**搭建、补齐或按默认工程约定规整迁移**四层分层测试体系（单元 / 组件 / 集成 / E2E）与防假测试质量门禁**（覆盖率、CRAP 评分、变异测试、重复率、逃逸注释守卫、防假 ESLint 与桶文件边界检查）。仅在用户显式调用 `yes-setup-js-tests` 时启用，禁止模型自主触发。

## 定位与核心原则

1. **JS/TS 专属边界**：
   - 本技能仅适用于 JS/TS 工程（前端 Vue/React 应用、纯 TS/Node 库或服务端、桌面/外设应用、pnpm workspace 等 Monorepo）。若探测到目标项目并非 JS/TS 主工程（如纯 Python/Go/Rust 仓），明确告知不适用并停止，**严禁强行装配**。
2. **先只读侦察与呈报、确认后再动手（硬门禁）**：
   - 阶段零与阶段一严格只读：**严禁擅自安装任何依赖、创建或修改任何文件**。
   - 必须在对话中呈报现状矩阵、裁决项、目录与 `test:*`/`lint:*` 脚本方案、依赖增改清单、拟改动文件清单及（如涉及）既有测试迁移映射表，**停止并等待用户显式确认**后方可进入阶段二。
3. **黄金栈默认 + 棕地三档收敛裁决**：
   - 绿地或缺失能力时直接按黄金栈与默认目录/脚本约定装配（详见 [references/stack-matrix.md](./references/stack-matrix.md)）。
   - 探测到已有测试体系（既有目录、后缀、`test:*` 脚本、Jest、ESLint v8 或 Cypress）时，按「**模式 1：标准收敛**（少量既有测试默认推荐）/ **模式 2：双轨过渡**（较多既有测试默认推荐）/ **模式 3：渐进沿用**」及四维正交裁决交用户确认（详见 [references/brownfield-convergence.md](./references/brownfield-convergence.md)）。
   - **严禁未经确认推倒迁移，亦严禁在迁移中擅自删减、跳过或弱化既有有效断言**。
4. **生产零篡改、文档克制与工作区保护**：
   - 绝不修改既有生产业务逻辑代码，不擅自创建/修改 `.yes-spec/`，绝不执行 `git commit`。
   - 基建反验证一律使用**临时探针文件**，验证完彻底删除并核验无残留。
   - **以 `package.json` 与工具配置文件为唯一事实源**：默认不额外写入测试说明文档，**默认完全不碰 `AGENTS.md`**；仅在用户明确要求时才生成独立测试说明文档（如 `docs/testing.md`），且仅当项目已有 `AGENTS.md` 并经用户明确同意时，最多在其中挂一行索引链接（严禁往 `AGENTS.md` 塞测试正文与表格）。

## 必读公共工程约定与本技能资产

执行侦察、方案设计与配置装配前，**必须读取并遵守**以下文件：

- [references/public-boundary.md](./references/public-boundary.md)：代码单元、桶文件公开契约与禁止绕过导入约定。
- [references/anti-fake-test.md](./references/anti-fake-test.md)：四层防假测试 Mock/API 边界、逃逸注释与防 Reward Hacking 红线。
- [references/stack-matrix.md](./references/stack-matrix.md)：黄金栈默认、项目形态（前端/Node/Monorepo）、棕地收敛/兼容裁决、目录命名与 `test:*`/`lint:*` 脚本契约。
- [references/brownfield-convergence.md](./references/brownfield-convergence.md)：（按需）仅当探测到项目已有测试体系、涉及收敛或既有测试迁移时读取；绿地项目跳过。
- [references/eslint-anti-fake-rules.md](./references/eslint-anti-fake-rules.md)：ESLint Flat Config 与 Legacy `.eslintrc.*` 分层防假与桶边界规则参考。
- [references/testing-doc.template.md](./references/testing-doc.template.md)：（按需）仅在用户明确要求生成独立测试说明文档（如 `docs/testing.md`）时参考，默认不读取、不写入 `AGENTS.md`。
- [assets/check-crap.mjs](./assets/check-crap.mjs)：轻量 CRAP 评分脚本模板（复用项目 `typescript` AST 圈复杂度 × Istanbul `coverage-final.json`）。
- [assets/check-escape-comments.mjs](./assets/check-escape-comments.mjs)：增量逃逸注释守卫脚本模板（仅扫 git diff 新增行 + 未跟踪文件）。

## 阶段零：只读项目侦察与现状矩阵（严禁改文件/装包）

1. **基线与工具链**：
   - 记录 `git status --short`（识别原有脏文件）。
   - 探测包管理器（`pnpm`/`npm`/`yarn`/`bun` 及 lockfile）、Node/TS 版本与构建工具（Vite/Webpack/tsup/tsc 等）、Monorepo 配置（`pnpm-workspace.yaml`/`turbo.json` 等）。
2. **项目形态与既有基建探测**：
   - 判定项目形态：前端应用（Vue / React / Next / Nuxt）、纯 TS/Node 库或服务端、桌面客户端 / 硬件外设与多协议接入应用（如 Electron、串口/Socket/打印机/移动模拟器对接等）、Monorepo（逐子包标注形态）。
   - 逐项核查四层测试（单测/组件/集成/E2E）与防假门禁（覆盖率、CRAP、变异测试、重复率、防假与桶边界 Lint、逃逸守卫），以及既有桶文件习惯与 `package.json` 现有脚本。
   - **集成测试外部边界与 Mock 代价盘点**：识别项目接入的外部后端服务、硬件通信协议（HTTP/WS/TCP/UDP/串口等）与高代价系统设施（系统打印机、虚拟串口、安卓模拟器等），以及既有 `.env.integration` 配置。
   - 对每项标注为 **`已就绪` / `需补齐` / `存在冲突` / `不适用`**（例如纯 Node 库组件层为 `不适用`）。
3. **既有测试资产画像（仅当探测到已存在既有测试资产——测试文件、测试框架 / ESLint 配置或 `test:*` 脚本时执行，只读）**：
   - 读取 [references/brownfield-convergence.md](./references/brownfield-convergence.md)；
   - 盘点**体量与分布**：既有测试文件总数、目录分布（同位 `__tests__` / 平铺 `tests/` / 混合）与后缀（`*.test.*` vs `*.spec.*`）；
   - 盘点**外部耦合面**：CI（`.github/workflows/*` 等）、Husky / `lint-staged`、`tsconfig*.json`、构建配置对旧测试路径或旧脚本名的引用；
   - 核查**运行基线**：既有测试当前能否跑通、大致用例数与「基线既有失败」情况；
   - 粗扫**防假历史债**：是否存在明显撞新门禁的写法（如 `vm.*`、越界 Mock、大量 `eslint-disable` / `.skip`）。

## 阶段一：呈报定制化装配方案并硬停顿

在对话中按以下结构呈报（**严禁提前装包或写入文件**）：

```markdown
### 项目画像与测试现状矩阵
- **项目形态**：`<前端应用(框架) / 纯 TS·Node / 桌面·硬件外设应用 / Monorepo(子包清单)>`
- **工具链**：`<包管理器 / Node / TS / 构建工具>`
- **基线状态**：`<git status --short 摘要>`
- **既有测试资产**（无则写「无，绿地新建」）：`<文件数（仅旧配置/脚本时可为 0） / 目录分布与后缀 / 用例基线与既有失败 / CI·tsconfig·Husky 耦合 / 防假历史债摘要>`
- **现状矩阵**：
  - 四层测试：单测(...) / 组件(...) / 集成(...) / E2E(...)
  - 防假门禁：覆盖率(...) / CRAP(...) / 变异测试(...) / 重复率(...) / 防假与桶边界 Lint(...) / 逃逸守卫(...)

### 需裁决项（无则写「无」）
- **收敛模式**（仅棕地必填，按体量给出默认推荐）：`<推荐：模式 1 标准收敛（≤15 文件无重度锁定）/ 模式 2 双轨过渡（>15 文件或重度耦合）/ 模式 3 渐进沿用>`
- **四维细项裁决**（支持混搭，仅列出涉及项）：
  - 工具栈：`<如 Jest / ESLint v8 / Cypress → 迁移黄金栈 / 沿用既有>`
  - 目录与后缀：`<对齐 tests/{unit,component,integration,e2e} + *.spec.* / 新旧双轨 / 沿用既有>`
  - 脚本命名与 CI 兼容：`<对齐标准契约（同步改 CI 或保留旧名薄别名）/ 沿用旧名补缺>`
  - 历史测试防假违规处理：`<确认后就地修补（不弱化断言）/ 新目录严格 error + 旧路径显式豁免建账>`
- **范围选配**：`<如是否启用 jscpd、是否保留 1 组长期冒烟样例>`

### 拟装配方案
- **目录与命名约定**：`<默认 tests/unit/<镜像> + tests/{component,integration,e2e}/specs/... (*.spec.*)，配套 fixtures/ 与 support/；或按裁决>`
- **集成测试运行环境与外部边界分级**（无外部依赖则写「无」）：
  - 运行环境：`<真实浏览器（Vitest Browser Mode / Playwright 集成项目）或真实 Node/宿主进程>`
  - 低代价自托管通信接发端：`<如本地 HTTP/WS/TCP/UDP Mock 服务、MSW、串口对端收发器>`
  - 高代价外部专业设施（用户预配并写入 `.env.integration`，仓库提供 `.env.integration.example` 模板）：`<如系统打印机、虚拟串口对、安卓模拟器；无则写「无」>`
- **既有测试迁移映射表**（仅在涉及旧测试搬迁 / 拆层时列出）：
  - `<旧路径> → [目标层级] <新路径>（<API 适配/拆层/历史违规处理备注>）`
- **拟增改 `package.json` 脚本**：`<列出 test:* 与 lint:* 具体命名、命令及旧别名（如有）>`
- **拟增删 `devDependencies`**：`<精确安装清单 + 工具栈迁移时拟卸载的冲突旧包（如 @types/jest / 旧 ESLint v8 插件）>`
- **拟新增 / 修改 / 停用文件**：`<配置文件 + 复制 assets/*.mjs 至目标仓 scripts/ + 待停用冲突旧配置>`（默认不写额外测试文档、不碰 `AGENTS.md`；仅用户明确要求时才生成如 `docs/testing.md`）

请确认以上装配方案与裁决项，确认后开始分片落地。
```

- **硬性停顿**：呈报后立即停止并等待用户确认；如有调整，对齐并重新确认后再进入阶段二。

## 阶段二：分片装配与安全迁入落地

仅在用户显式确认方案后，按以下顺序逐片落地（若涉及既有测试迁移或工具栈迁移，严格遵守 [references/brownfield-convergence.md](./references/brownfield-convergence.md) 安全迁入协议）：

1. **锁定迁移前基线（仅棕地存在可运行的既有测试文件时）**：动手前先实跑既有测试，记录旧文件数、用例总数、通过数、跳过数与基线既有失败明细。
2. **安装与清理依赖**：使用项目真实包管理器安装已确认的 `devDependencies`，并同步卸载已确认的冲突旧包（如迁移至 Vitest 时移除 `@types/jest` 等；Monorepo 共享门禁装在根仓，子包专属运行环境按子包装配）。
3. **运行器与四层隔离（并清理冲突旧运行器配置）**：
   - Vitest 黄金栈配置 `projects` 隔离 `unit`（`node`）、`component`（`jsdom`/`happy-dom`）与（如适用）`integration`；集成层按项目形态装配较真实运行环境（前端优先 Vitest Browser Mode 或独立 Playwright 集成项目，Node/Electron 使用真实进程运行），不默认退化为纯 `jsdom`；Playwright E2E 独立配置 `testDir` 指向 `tests/e2e/specs` 且避免被 Vitest/Jest 收集（若集成层使用独立 Playwright 集成项目，Vitest `projects` 亦须排除 `tests/integration/**`）。
   - 尚未写入业务测试的空层级（绿地 / 双轨新目录 / 0 文件收敛），Vitest 可按需开启 `passWithNoTests: true`（Playwright 按需评估 `--pass-with-no-tests`），避免删完临时探针后空层级直接退出码 1。
   - 若用户选择双轨过渡：同构旧测试（Vitest）配独立 `legacy` project（沿用原运行环境，不混入 `unit` 覆盖率口径）并配保留或 `test:legacy` 脚本，同时确保 Stryker 仅执行 `unit` project；异构旧测试（如 Jest）按确认结果走「沿用 Jest `projects`」或「受控双运行器过渡」（保持 Vitest `globals: false` 或按 `tsconfig` 隔离 `@types/jest`，详见 [references/brownfield-convergence.md](./references/brownfield-convergence.md)）。若选择迁移运行器，停用/移除会打架的旧运行器配置（如旧 `jest.config.*`）。
   - 若用户选择沿用 Jest / Cypress，按 [references/stack-matrix.md](./references/stack-matrix.md) 对应配置隔离。
   - 按需将共享/分层夹具与环境 `setup` 放入 `tests/{fixtures,support}` 及 `tests/<layer>/{fixtures,support}`（如 MSW server lifecycle `setup`、Testing Library cleanup），**不塞入伪造业务 handler**。其中 `tests/integration/support/` 仅放置真实应用/进程引导、外部通信协议接发端 Mock（本地 HTTP/WS/Socket/串口对端等）与 `.env.integration` 加载/前置校验，**严禁塞入内部模块假 Mock，亦严禁在测试代码内硬造高代价系统级模拟器**。
   - Monorepo 场景：根仓提供共享基线与 `--filter` 转发脚本，各子包按自身类型启用对应层级。
4. **防假测试与桶边界 Lint**：
   - 若迁移至 ESLint v9 Flat Config，停用/移除冲突的旧 `.eslintrc.*` / `.eslintignore`；
   - 依据 [references/eslint-anti-fake-rules.md](./references/eslint-anti-fake-rules.md) 合入既有或新建 ESLint Flat Config / `.eslintrc.*` `overrides`，确保新测试目录规则精准命中且不全局关闭既有规则。
   - 棕地双轨或存在历史豁免时，仅对已确认的历史旧路径做显式路径级豁免并登记台账，严禁放松新目录或阈值。
   - 若项目存在桶文件架构，一并配置桶文件边界检查。
5. **质量门禁脚本与配置**：
   - 配置覆盖率（确保输出 `coverage/coverage-final.json` 供 CRAP 读取）。
   - 将 [assets/check-crap.mjs](./assets/check-crap.mjs) 与 [assets/check-escape-comments.mjs](./assets/check-escape-comments.mjs) 复制到目标项目 `scripts/`（Monorepo 放根仓 `scripts/`），按项目真实目录微调正则（如存在自定义源码/测试目录）。
   - 配置 Stryker（`coverageAnalysis: "perTest"`，并配置阶段一确认的 `thresholds.break` 以确保弱断言可真实非零退出拦截，仅需报告模式须明示；兼容增量与 `--mutate <prod-file>` 定向模式；提示未跟踪文件注意事项）。
   - 配置 `jscpd`（`.jscpd.json` 或等价配置，忽略测试夹具、构建产物与 `.d.ts`）。
6. **写入 `package.json` 脚本**：按已确认方案写入标准脚本及（如有）经确认保留的旧名薄别名。
7. **工程配置与忽略项对齐（全场景按需执行）**：
   - 同步更新 `tsconfig*.json`（包含新 `tests/`、避免构建 `tsconfig` 误编入测试文件、清理失效旧路径）、构建排除项、`.gitignore`（忽略 `coverage/`、`.stryker-tmp/`、Playwright 报告等）及经确认的 CI / Husky / `lint-staged` 引用。
   - 若集成测试依赖外部专业软件或外部连接端点，生成版本受控的 `.env.integration.example` 注明所需变量、示例值与配置步骤，并将本地 `.env.integration` 写入 `.gitignore`。
8. **既有测试迁入与基线不回退核验（仅涉及旧测试迁移时）**：
   - 按阶段一确认映射表使用 `git mv` 逐批迁入并统一 `*.spec.*`、修正相对导入路径与必要的运行器 API 适配（如 `jest.*` → `vi.*`）；经确认的单文件拆层对主目标用 `git mv`，并确保拆分出的新建未跟踪文件未带入未清理的历史逃逸注释（避免阻断 `lint:escape`）；
   - **严禁删减、跳过或弱化原有有效断言**，基线既有失败原样保留并标注；
   - 重跑迁移后测试，确认文件全量收集、有效用例数 ≥ 迁移前、原通过用例 100% 通过。

## 阶段三：基建正反烟雾验证（Infra Kill-Proof）、完整性核验与交接

**严禁跳过本阶段**；目的在于证明四层运行器可定向执行、防假门禁**并非空转假绿**，以及（如涉及迁移）既有测试无丢失与引用无悬空。

1. **正验证（使用临时最小探针或既有测试）**：
   - 逐层验证已启用的 `test:unit` / `test:component` / `test:integration` / `test:e2e` 均可运行，且**单文件 + 单用例过滤语法（`-t` / `-g`）真实生效**。
   - 验证 `test:coverage` 实际生成 `coverage/coverage-final.json`；验证 `test:crap --files <probe-prod>` **扫描文件数 > 0**；验证 `test:mutation --mutate <probe-prod>` **生成变异体数 > 0**；验证 `lint`、`lint:escape`、`lint:dup` 正常退出 0。（以上以 `pnpm` 直接透传为例，`npm` 须加 `--` 写作 `npm run <script> -- <flags>`；`<probe-prod>` 须临时建在生产源码目录下如 `src/__probe__.ts`，而非 `tests/`，且绝不改动既有生产文件。若 `unit` 层保留了「基线既有失败」测试，须隔离传入临时 `<probe-test>` / `<probe-prod>` 完成正验证，并在报告中记录基线失败对全量变异干跑的影响。）
   - 若项目集成测试依赖尚未由用户配置的外部专业软件设施（如系统打印机、虚拟串口对、安卓模拟器等），须验证运行器与 `.env.integration` 缺失报错前置校验生效，并将依赖外部专业设施的链路如实标注「配置与 `.env.integration.example` 模板就绪，待用户通过专业软件预配并填写 `.env.integration` 后实跑」，**严禁伪造内部假 Mock 或静默跳过冒充集成通过**。
   - 若目标项目完全无可用页面/后端导致 E2E 无法现场连真后端，如实标注「配置就绪，待服务就绪实跑」，**严禁伪造 `page.route` 冒充 E2E 通过**。
2. **反验证（证明门禁真拦截，仅用临时探针文件，绝不改既有生产源码）**：
   - 按已启用门禁逐项构造最小违规探针并实跑确认**非零退出拦截**，记录「门禁 → 探针违规点 → 关键报错/退出码」：
     - `lint`：如在临时 `tests/component/specs/__probe__/__probe__.spec.ts` 中写 `wrapper.vm` 或违规 `vi.mock('../utils/...')`；
     - `lint:escape`：在临时文件写入逃逸注释（如禁用 lint / 忽略覆盖率 / `it.skip`）；
     - `test:crap`：在 `src/` 下临时新建已被 `coverage-final.json` 收录的探针文件（如含 1 个已测小函数 + 1 个未测高复杂度函数），确认真正触发 `CRAP threshold exceeded` 而非仅因 `covered_files=0` 报错；
     - `test:mutation`：临时弱断言测试（如只 `toBeDefined()`），确认变异体幸存且被阈值/报告检出。
   - 反验证完成后**立即彻底删除全部临时探针文件与临时报告产物**（若用户确认保留 1 组长期冒烟样例，仅保留合法合规的正向样例），并运行 `git status --short` 确认零探针残留。
3. **迁移完整性核验（仅本次涉及旧测试迁移或配置收敛时必查）**：
   - **迁移前后用例对照表**（涉及既有测试文件迁移时必填）：证明文件全量收集、有效用例无丢失、原通过用例 100% 通过（基线既有失败原样列明）；若仅收敛旧配置/脚本（`0` 个旧测试文件），明确注明并执行下方两项核验；
   - **外部引用零悬空**：核查 CI、`tsconfig*.json`、构建配置、Husky / `lint-staged` 与 `.gitignore` 无残留失效旧路径或旧脚本名；
   - **旧配置零冲突残留**：确认被替代的旧配置已清理或显式停用（模式 2 经用户确认的受控双运行器过渡配置登记为合法过渡配置，不算冲突残留）。
4. **交付报告与交接**：
   - 默认不生成额外测试说明文档、完全不碰 `AGENTS.md`；仅当用户**明确要求**生成独立测试说明文档时，才依据 [references/testing-doc.template.md](./references/testing-doc.template.md) 写入独立文档（如 `docs/testing.md`），且仅当已有 `AGENTS.md` 并获用户明确同意时，最多在其中追加一行索引链接。
   - 输出简洁交付报告：已装配层级与门禁状态表、正反验证证据表、（如有）迁移完整性核验表、真实定向命令速查、已知限制/历史豁免台账（若生成了 `.env.integration.example`，一并附所需外部专业软件准备清单与 `.env.integration` 填写提示）。
   - **绝不擅自执行 `git commit`**；提示后续可用 `yes-code-review` 审查配置与迁移变更，用 `yes-commit` 分步提交（若涉及既有测试迁移且满足独立可编译前提，建议拆分为「基建与门禁配置」与「既有测试迁移」两个原子提交，并留意 `git mv` 暂存态可按 `yes-commit` 选项 (b) `git reset` 重新分组；若运行器/类型包替换导致无法拆开编译则合并提交），或直接衔接 `yes-spec` / `yes-tdd` / `yes-backfill-tests`。

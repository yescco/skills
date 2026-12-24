# 棕地测试体系收敛与既有测试安全迁入指南

本文件为按需参考文档，仅在阶段零探测到目标项目**已存在既有测试资产（已有测试文件、测试框架 / ESLint 配置或 `test:*` 脚本）**且涉及向默认工程约定收敛或迁移时读取；绿地新建项目无需读取。

## 1. 三档收敛模式与默认推荐规则

在阶段一呈报方案时，必须结合既有测试体量、框架耦合度与 CI 引用情况，向用户推荐一档预设模式（用户可直接拍板，也可按第 2 节四维表混搭）：

| 模式 | 核心策略 | 适用场景与默认推荐时机 |
| --- | --- | --- |
| **模式 1：标准收敛（Align to Default）** | 目录（`tests/{unit,component,integration,e2e}`）、后缀（`*.spec.*`）、标准 `test:*`/`lint:*` 脚本契约与配置文件统一收敛到默认黄金约定；既有测试按确认后的映射表安全迁入对应层级。工具栈可同步迁移黄金栈，或按第 2 节单留。 | **既有测试体量小（如 ≤ 15 个文件）且无重度旧框架 / CI 锁定时，默认放在推荐项首位。** |
| **模式 2：双轨过渡（Dual-Track）** | 新建 `tests/{unit,component,integration,e2e}` + `*.spec.*` 与标准脚本作为新基线，旧测试原位不动、不删不改；按运行器形态二选一：**(i) 同构运行器（旧测试本就是 Vitest）**→ 在单套 `vitest.config.*` 内配置独立 `legacy` project（沿用原运行环境，**不混入 `unit` 与 `test:coverage` 口径**），保留原 `test` 或新增 `test:legacy`，并配置 Stryker 仅执行 `unit` project（如独立 `vitest.unit.config.*` 或项目过滤），避免 `legacy` 慢测试/基线失败阻断变异干跑；**(ii) 异构运行器（如旧 Jest 测试不改代码）**→ 在阶段一裁决 **(a) 沿用 Jest `projects` 隔离新四层与 `legacy`**，或 **(b) 受控双运行器过渡**（`jest.config.*` 精确收口仅匹配旧路径并由 `test:legacy` 调用，`vitest.config.*` 仅匹配新 `tests/`，且保持 Vitest `globals: false`——新测试显式 `import` `vitest` API——或按 `tsconfig` `types` 隔离 `@types/jest` 防止全局类型冲突，在阶段三登记为经确认的过渡配置而非冲突残留）。防假 Lint 对新目录严格设为 `error`，旧路径仅做显式路径级豁免并记录债务台账，新增逃逸由 `scripts/check-escape-comments.mjs` 增量拦截。 | **既有测试体量较大（> 15 个文件）、存在较重历史耦合或旧 CI 暂不宜大改时，默认放在推荐项首位。** |
| **模式 3：渐进沿用（Preserve Existing）** | 保留既有目录、后缀、脚本名与主测试工具栈，仅补齐缺失测试层级与防假质量门禁。 | 团队已明确冻结现有目录/脚本规范，仅希望补齐分层或防假门禁时选用。 |

> **范围边界声明**：超大规模旧测试语义重写（例如海量 Enzyme 用例改写为 Testing Library、或大规模重构脆弱历史断言）**严禁硬塞进单次装配**；应先通过**模式 2（双轨过渡）**把默认四层基建、门禁与新目录规则就绪，再另起专项任务分批迁移。

## 2. 四维正交裁决表（支持混搭）

三档预设模式可按以下四个正交维度自由混搭（例如：目录与脚本按默认收敛，但 Jest 暂时沿用）：

| 裁决维度 | 对齐默认约定 | 沿用既有 / 过渡策略 | 关键说明与确认点 |
| --- | --- | --- | --- |
| **1. 工具栈** | 迁移至 Vitest `projects` / ESLint Flat Config / Playwright | 沿用 Jest / ESLint v8（`.eslintrc.*`）/ Cypress；异构双轨时可选「受控双运行器过渡」 | 若涉及迁移，须在阶段一注明是否包含 `jest.*` → `vi.*` 等运行器 API 适配、冲突旧包（如 `@types/jest`）卸载及旧插件清理范围。 |
| **2. 目录与后缀** | 统一迁入 `tests/{unit,component,integration,e2e}` + `*.spec.*`（按 `specs/`、`fixtures/`、`support/` 分离） | 沿用现有目录与 `*.test.*` / 同位测试，或采用新旧双轨（同构挂独立 `legacy` project，异构按维度 1 收口，均不混入 `unit` 覆盖率口径） | 只要涉及既有测试搬迁，阶段一必须呈报完整的**旧测试 → 新层级 / 新路径映射清单**交用户确认。 |
| **3. 脚本命名契约** | 对齐 `test:unit` / `test:component` / `test:integration` / `test:e2e` / `test:coverage` / `test:crap` / `test:mutation` / `lint` / `lint:escape` / `lint:dup` | 保留既有脚本名，仅补齐缺失项；双轨过渡时为旧测试保留原 `test` 或新增 `test:legacy` 脚本 | 若 CI / Husky / 文档依赖旧脚本名，须让用户裁决：(a) 同步更新引用；或 (b) 旧脚本名保留为薄转发别名（如 `"test:cov": "pnpm test:coverage"`）。 |
| **4. 历史测试防假违规处理** | 体量小时，在用户逐项确认后就地修补违规写法（严禁弱化原有有效断言语义） | 新测试目录严格 `error`；旧文件仅允许**显式路径级豁免**并登记历史债台账（配合 `check-escape-comments.mjs` 拦截新增逃逸） | **绝对红线**：严禁为了迁就旧测试而全局关闭或降低默认防假门禁与阈值。 |

## 3. 既有测试分层归类规则

迁移或盘点混杂的既有测试时，按实际验证边界与依赖范围归入目标层级（对齐 [public-boundary.md](./public-boundary.md) 与 [anti-fake-test.md](./anti-fake-test.md)）：

| 既有测试特征 | 目标落盘层级 | 归类要点 |
| --- | --- | --- |
| 纯函数、领域工具、Composable、Store 纯逻辑（`node` 环境即可运行） | `tests/unit/<镜像目录>/<镜像文件>.spec.{ts,tsx,js,jsx}` | 镜像 `src/` 目录结构；若源文件对应唯一被测模块，文件名与之对齐。 |
| 挂载 UI 组件并验证用户交互、渲染结果或事件派发（需 `jsdom`/`happy-dom`） | `tests/component/specs/<镜像目录>/<组件名>/<场景>.spec.{ts,tsx,js,jsx}` | 避免重名冲突；原单文件若覆盖单个组件，可先按原语义命名场景文件。 |
| 跨模块/跨页面真实协作、路由/Store/持久化联动、服务端真实路由装配、或外部后端/硬件通信协议对接 | `tests/integration/specs/<镜像目录>/<场景>.spec.{ts,tsx,js,jsx}`（横切多模块链路归 `specs/flows/<业务域>/<场景>.spec.*`） | 若旧集成测试依赖 `jsdom` + 大量内部模块 Mock 或直接 Mock 底层通信驱动冒充真实集成，须在阶段一标注并交用户裁决（迁入较真实环境与外部接发端 Mock，或暂归档豁免台账）。 |
| 浏览器/全链路真实用户旅程或真实 API/CLI 端到端测试 | `tests/e2e/specs/<一级域>/<二级域>/<场景>.spec.{ts,js}`（跨多域主干归 `specs/flows/<主干链路>/<场景>.spec.{ts,js}`） | 独立于 Vitest/Jest 收集路径，严禁混入单测/组件运行器。 |

- **单文件混层处理**：若单个旧测试文件同时混杂纯逻辑单测与组件渲染/集成测试，阶段一须呈报二选一：(a) **按层级拆分为多个目标文件**；(b) **暂按最高所需运行环境落盘并标注后续拆分建议**。严禁借拆层之名擅删任何有效用例。由于拆分会产生**新建未跟踪文件**，若源文件含历史逃逸注释或 `.skip`，须在阶段一第 4 维一并确认是「拆分时当场清理」还是「暂不拆层，保留原文件仅做纯 `git mv`（避免未变历史行触发 `check-escape-comments.mjs`）」。

## 4. 既有测试安全迁入协议（阶段二执行清单）

当用户在阶段一确认涉及旧测试搬迁或工具栈迁移时，阶段二严格按以下顺序分步施工：

1. **锁定迁移前基线快照**：
   - 仅当**存在可运行的既有测试文件**时，在动手改任何配置或移动文件前先实跑既有测试命令（若仅有 `0` 个测试文件与旧配置/脚本，跳过基线实跑，直接进入步骤 2）；
   - 记录：**旧测试文件数 / 用例总数 / 通过数 / 跳过数 / 基线既有失败明细**（附失败用例名与原因）。
2. **先装骨架与新配置，再停用/移除冲突旧配置**：
   - 安装已确认依赖，装配新的运行器配置、防假 ESLint 规则、`scripts/check-crap.mjs`、`scripts/check-escape-comments.mjs`、Stryker、`jscpd` 与 `package.json` 脚本；
   - 若用户选择了工具栈迁移，明确停用或删除会打架的旧配置文件（例如迁移到 ESLint v9 Flat Config 后移除旧 `.eslintrc.*` / `.eslintignore`；迁移到 Vitest 后移除失效的 `jest.config.*`），避免工具双加载或规则互相覆盖。
3. **按确认映射表逐批迁移旧测试**：
   - 1 对 1 迁移使用 **`git mv`** 并对齐 `*.spec.*` 后缀，完整保留 Git 重命名历史；经确认的单文件拆层对主目标使用 `git mv`，并确保拆分出的新建未跟踪文件未带入未清理的历史逃逸注释 / `.skip`（避免阻断 `lint:escape`）；
   - 同步修正文件内相对导入路径（优先使用项目既有路径别名与桶文件公开入口，顺手避免新增绕桶路径，但**不得篡改生产源码**）；
   - 如涉及运行器迁移（如 Jest → Vitest），按需完成最小 API 适配（如 `jest.fn`/`jest.mock`/`jest.useFakeTimers` → `vi.*` 及类型导入调整）；
   - 同步更新 `tsconfig*.json`（包含新 `tests/`、移除旧失效路径、避免构建 `tsconfig` 误编入测试文件）、构建排除规则、`.gitignore`（如忽略 `coverage/`、`.stryker-tmp/`、Playwright 报告），以及阶段一经用户确认同步更新的 CI workflow / Husky / `lint-staged` 引用；
   - **铁律**：严禁在迁移中擅自删减、跳过（`.skip`）或弱化任何原有有效断言；基线原本就失败的旧测试原样保留并持续标注。
4. **迁移后基线不回退核验**：
   - 对照新运行器逐层运行迁移后的测试，核对：**已迁移文件 100% 被收集、有效用例数 ≥ 迁移前、迁移前通过的用例 100% 保持通过**。
   - **基线既有失败隔离提示**：若 `unit` 层保留了「基线既有失败」测试，阶段三 `test:coverage` 与 `test:mutation` 正验证须隔离在临时探针测试/生产文件上执行（避免全量干跑中止产出 0 覆盖/0 变异体），并在交付报告中说明基线失败对全量变异干跑的影响。
5. **新门禁与旧测试冲突处理**：
   - 若新防假 Lint 在已迁移的旧测试上报错，按阶段一第 2 节第 4 维的裁决执行（就地修补不弱化断言语义，或为指定历史路径写显式豁免并入账）；**严禁通过全局关闭规则、删减检查或降低阈值来换取绿灯**。

## 5. 常见迁移坑与阶段三完整性核验清单

### 常见迁移坑速查

- **双配置文件并存冲突**：如 ESLint Flat Config `eslint.config.*` 与旧 `.eslintrc.*` 并存、或未经授权的 `vitest.config.*` 与旧 `jest.config.*` 并存导致 IDE 与 CLI 行为不一致（仅模式 2 经用户确认的「受控双运行器过渡」允许两者各自收口路径并存）。
- **同构双轨 Stryker 误跑 `legacy` project**：`@stryker-mutator/vitest-runner` 默认执行 `vitest.config.*` 里的全部 projects；同构双轨须显式配置 Stryker 仅跑 `unit` project（如提供独立 `vitest.unit.config.*` 或按项目过滤），防止 `legacy` 慢测试或基线失败阻断变异干跑。
- **异构双运行器 `@types/jest` 与 Vitest 全局类型冲突**：受控双运行器过渡期间不能卸载 `@types/jest`，须保持 Vitest `globals: false`（新测试显式 `import { describe, it, expect, vi } from 'vitest'`）或拆分 `tsconfig` `types` 进行隔离。
- **Vitest 误收集 Playwright E2E 文件**：必须通过 `projects` 精确限定 `unit`/`component`/`integration` glob，并确认 `tests/e2e/**` 被排除。
- **`tsconfig` 作用域错位**：生产构建 `tsconfig.json` / `tsconfig.build.json` 误将新 `tests/` 编入构建产物，或测试用 `tsconfig.test.json` 仍硬编码指向已迁走的旧 `__tests__/`。
- **覆盖率与 `check-crap.mjs` 路径漏匹配**：确认覆盖率 `include` 覆盖真实源码目录且输出 `coverage/coverage-final.json`；若源码位于非 `src/` 目录或 Monorepo 多包下，微调 `check-crap.mjs` / `vitest.config.*` 正则与路径。
- **拆分/修改旧测试触发 `lint:escape`**：`scripts/check-escape-comments.mjs` 会全量扫描新建未跟踪文件及 git diff 新增行；若旧测试含历史 `eslint-disable` 或 `.skip`，除拆层新建文件与改写行外，**短小旧文件在 `git mv` 叠加导入/`jest.* → vi.*` 改写后若重命名相似度低于 50%**，Git diff 也会将整文件输出为新增 `+` 行并阻断 `lint:escape`。遇到此类情况须按阶段一裁决在迁入时同步清理历史逃逸注释，或拆为两步提交（先纯 `git mv` 保留重命名历史，再做 API 适配）。
- **CI / Husky / `lint-staged` 悬空调用**：旧脚本名已改名但 `.github/workflows/*`、`.husky/*`、`lint-staged` 配置或根目录脚本仍在调用旧名。

### 阶段三迁移完整性必查项（涉及收敛/迁移时追加）

除常规正反烟雾验证（Infra Kill-Proof）外，交付报告必须额外给出以下 3 项核验证据：

1. **迁移前后用例对照表**（仅收敛旧配置/脚本且旧测试文件为 `0` 时注明并跳过本表）：列明「旧路径 / 旧文件数 / 旧用例数（含基线既有失败）」与「新路径 / 新文件数 / 新用例数 / 现通过数」，证明无静默漏收集或断言丢失。
2. **外部引用零悬空核验**：检索 CI 配置、`tsconfig*.json`、构建配置、Husky / `lint-staged`、`.gitignore` 等，确认不存在失效的旧测试路径或已移除旧脚本名引用。
3. **旧配置零冲突残留核验**：确认已替代的旧配置已清理或显式停用（模式 2 经确认的受控双运行器过渡配置须登记为合法过渡配置而非冲突残留）。

> **提交拆分建议**：在交付交接时，明确提示用户后续使用 `yes-commit` 视情况拆分为**「基建与门禁配置」**与**「既有测试按分层约定迁移」**两个原子提交（保留 `git mv` 重命名记录，方便 Review 与 `git log --follow` 追溯）。需同时注意两项衔接前提：(1) 若 `git mv` 已将重命名暂存（`git diff --cached` 非空），建议按 `yes-commit` 选项 (b) 先 `git reset` 清空暂存区再重新分组；(2) 若涉及运行器/类型包替换（如卸载 `@types/jest`）且仓库 pre-commit 钩子要求每笔独立通过类型/测试检查，按 `yes-commit` 可独立编译铁律合并为单笔原子提交，或先纯 `git mv` / 保留过渡依赖后再分步清理。

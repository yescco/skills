# Skills

个人自用的可组合 Agent Skills 工具集，每个技能单一职责、独立自洽，以 `SKILL.md` 为入口，由使用者按实际场景自由组合工作流。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 技能列表

| 技能 | 定位与简介 |
| --- | --- |
| [`yes-setup-js-tests`](skills/yes-setup-js-tests/SKILL.md) | 面向 JS/TS 项目（前端/纯 TS·Node/Monorepo）搭建、补齐或按默认工程约定规整迁移「单测/组件/集成/E2E」四层测试体系与防假门禁（覆盖率、CRAP、Stryker 变异、jscpd、逃逸守卫、防假 Lint 与桶边界）；黄金栈默认，支持标准收敛 / 双轨过渡 / 渐进沿用（兼容 Jest/ESLint v8），先侦察确认再装配/迁移，并做正反烟雾验证与迁移核验。 |
| [`yes-spec`](skills/yes-spec/SKILL.md) | 项目惯例实证侦察 + 逐题访谈，产出作为 0→1 初始蓝图的技术规格说明书（`.yes-spec/tech-spec-<task-slug>.md`）。 |
| [`yes-tdd-by-spec`](skills/yes-tdd-by-spec/SKILL.md) | 依据冻结的 TechSpec，由主 Agent 拆解垂直切片并派发全新实现子 Agent 按严格 TDD 从零实现功能（支持断点续跑）。 |
| [`yes-tdd`](skills/yes-tdd/SKILL.md) | 面向 Bug 修复、用户验收反馈与快速迭代的轻量 TDD；默认以现有代码与测试为唯一事实源，不依赖也不维护 TechSpec，先整理需新增/修改/删除的测试用例清单经用户确认，再按垂直切片小循环迭代。 |
| [`yes-backfill-tests`](skills/yes-backfill-tests/SKILL.md) | 面向棕地既有模块的专项分层补测，支持自选测试层级（单测/组件/集成/E2E）与覆盖深度；严格不修改生产源码，先只读审计公开边界、覆盖缺口、疑似 Bug 与不可测阻塞点经确认，再分片落地并通过变异测试或临时破坏分支反证验证杀伤力。 |
| [`yes-code-review`](skills/yes-code-review/SKILL.md) | 对未提交代码执行分层的相关测试与质量门禁，并派发全新上下文只读子 Agent 对抗性审查（逻辑 Bug、项目惯例、字典硬编码、术语用词对齐、假测试等）。 |
| [`yes-commit`](skills/yes-commit/SKILL.md) | 按项目规范将未提交变更拆分为小步、原子、有序的本地 Git Commit，先确认方案后执行，并提醒清理 `.yes-spec/`。 |
| [`yes-man`](skills/yes-man/SKILL.md) | 将普通提示词转换为高能量、强执行、去墨迹的「兄弟激进流 / 肌肉集团」风格提示词；只转不干，完整保留原始目标、约束与输入资产。 |

> 所有技能均默认**仅在用户显式调用时启用**（`disable-model-invocation: true` + 文本双保险），不会擅自触发。
>
> **工程基线约定**：本工具集的 TDD、补测与审查技能（`yes-tdd-by-spec`、`yes-tdd`、`yes-backfill-tests`、`yes-code-review`）默认建立在**目标项目已搭建「单元测试 / 组件测试 / 集成测试 / E2E 测试」分层测试体系及防假测试门禁**之上——单测层依托覆盖率、CRAP 评分与变异测试防假测，组件/集成/E2E 层依托受限 Mock 边界、受限语义测试 API、防假测试 Lint 与对抗审查防假测。其中 `yes-backfill-tests` 面向棕地项目，支持按项目实际基建现状与用户选定层级按需补测。

## 推荐工作流组合

核心理念：**TechSpec 仅作为 0→1 建功能的初始蓝图**；初始测试与实现代码落地后，**事实源即回归代码与测试本身**，后续验收修改不再维护沉重的 Delta Spec。

### 0. 前置：搭建或规整 JS/TS 分层测试与防假门禁基建

```text
yes-setup-js-tests → yes-code-review → yes-commit
```

1. 面向尚未搭建、缺少防假门禁，或希望按默认工程约定规整迁移既有测试的 JS/TS 项目，用 `yes-setup-js-tests` 只读侦察并确认方案（标准收敛 / 双轨过渡 / 渐进沿用），分片装配四层测试、防假 Lint、`check-crap` / Stryker / `jscpd` / 逃逸守卫，并完成正反烟雾验证与迁移完整性核验；
2. 审查配置与迁移变更后分步提交，后续即可平滑衔接 `yes-spec` / `yes-tdd-by-spec` / `yes-tdd` / `yes-backfill-tests`。

### 1. 完整新功能（0→1）

```text
yes-spec → yes-tdd-by-spec → yes-tdd（验收小循环）→ yes-code-review → yes-commit
```

1. 用 `yes-spec` 逐题探讨需求，冻结初始技术规格说明书；
2. 用 `yes-tdd-by-spec` 按规格垂直切片完成 0→1 TDD 实现；
3. 用户验收并用 `yes-tdd` 整理增/改/删测试用例确认后小循环微调（此时不再维护规格文档），直至双方达成一致；
4. 用 `yes-code-review` 运行相关门禁并由只读子 Agent 做最后对抗审查；
5. 用 `yes-commit` 按项目规范小步有序提交并按需清理 `.yes-spec/`。

### 2. 日常 Bug 修复 / 快速修改

```text
yes-tdd（小循环）→ yes-code-review → yes-commit
```

1. 用 `yes-tdd` 提出问题，先整理需新增/修改/删除的测试用例清单并经用户确认，再按 RED → GREEN → REFACTOR 小循环调整至一致；
2. 用 `yes-code-review` 运行相关门禁并做对抗审查；
3. 用 `yes-commit` 小步有序提交代码。

### 3. 棕地模块分层补测

```text
yes-backfill-tests → yes-code-review → yes-commit
```

1. 用 `yes-backfill-tests` 选定目标模块、补测层级与覆盖深度，在严格不改生产源码的前提下完成审计确认、分片补测与杀伤力反证；
2. 用 `yes-code-review`（注明纯补测场景、选定层级与目标被测生产模块路径）运行对应重门禁与对抗审查；
3. 用 `yes-commit` 小步有序提交测试代码；审计台账中的疑似历史 Bug 或不可测耦合重构可另起 `yes-tdd` 处理。

### 4. 仅审查与提交

```text
yes-code-review → yes-commit
```

适用于已完成手工编码或重构后，单独执行门禁、对抗审查与规范提交。

## 从旧版 `fe-mode` 迁移对照

| 原 `fe-mode` 阶段 | 新技能 | 变化说明 |
| --- | --- | --- |
| Phase 0 + Phase 1（侦察、访谈、冻结 TechSpec） | [`yes-spec`](skills/yes-spec/SKILL.md) | 精简为纯施工前 0→1 初始蓝图，移除冗余 AC 汇总表与 Delta Spec |
| Phase 2（主 Agent 调度、子 Agent 垂直切片 TDD） | [`yes-tdd-by-spec`](skills/yes-tdd-by-spec/SKILL.md) | 保留垂直切片与隔离编码，新增断点续跑与施工期偏差同步 |
| Phase 4-R（验收反馈返工）与 Bugfix 路由 | [`yes-tdd`](skills/yes-tdd/SKILL.md) | 放弃 Delta Spec 返工，事实源回归代码与测试，先确认测试用例变更清单再轻快迭代 |
| Phase 3（机器门禁 + 只读子 Agent 对抗审查） | [`yes-code-review`](skills/yes-code-review/SKILL.md) | 改为按范围分层相关门禁，补齐字典硬编码实证审查与只读/本地模式分离 |
| Phase 4（交付、清理与提交） | [`yes-commit`](skills/yes-commit/SKILL.md) | 新增小步有序提交方案确认、暂存区防串染与 `.yes-spec/` 精细清理提醒 |

## 目录结构

```text
shared/                                            # 跨技能共享约定的唯一事实源
├── anti-fake-test.md
└── public-boundary.md
scripts/
└── sync-shared.mjs                                # 同步 shared/ 为各技能 references/ 物理副本（--check 防漂移）
skills/
├── yes-setup-js-tests/
│   ├── SKILL.md
│   ├── references/
│   │   ├── anti-fake-test.md                      # 由 shared/ 自动同步
│   │   ├── public-boundary.md                     # 由 shared/ 自动同步
│   │   ├── stack-matrix.md
│   │   ├── brownfield-convergence.md
│   │   ├── eslint-anti-fake-rules.md
│   │   └── testing-doc.template.md
│   └── assets/
│       ├── check-crap.mjs
│       └── check-escape-comments.mjs
├── yes-spec/
│   ├── SKILL.md
│   └── references/
│       ├── public-boundary.md                     # 由 shared/ 自动同步
│       ├── tech-spec.template.md
│       └── tech-spec-implement-shopping-cart.example.md
├── yes-tdd-by-spec/
│   ├── SKILL.md
│   └── references/
│       ├── anti-fake-test.md                      # 由 shared/ 自动同步
│       └── public-boundary.md                     # 由 shared/ 自动同步
├── yes-tdd/
│   ├── SKILL.md
│   └── references/
│       ├── anti-fake-test.md                      # 由 shared/ 自动同步
│       └── public-boundary.md                     # 由 shared/ 自动同步
├── yes-backfill-tests/
│   ├── SKILL.md
│   └── references/
│       ├── anti-fake-test.md                      # 由 shared/ 自动同步
│       └── public-boundary.md                     # 由 shared/ 自动同步
├── yes-code-review/
│   ├── SKILL.md
│   └── references/
│       ├── anti-fake-test.md                      # 由 shared/ 自动同步
│       └── public-boundary.md                     # 由 shared/ 自动同步
├── yes-commit/
│   └── SKILL.md
└── yes-man/
    ├── SKILL.md
    └── references/
        └── style-examples.md
```

## 公共约定维护

多技能共享的工程约定统一维护在 `shared/`，通过 `scripts/sync-shared.mjs` 同步为各技能 `references/` 下的物理文件，既保证单一事实源防漂移，又保证使用 `npx skills add yescco/skills --skill <name>` 单独安装任意技能时完整自带依赖、跨平台零软链坑：

```bash
# 修改 shared/*.md 后同步到各技能 references/
node scripts/sync-shared.mjs

# 校验是否与 shared/ 保持一致（存在漂移返回非零退出码）
node scripts/sync-shared.mjs --check
```

## 使用

使用 [skills CLI](https://github.com/vercel-labs/skills) 安装全部技能：

```bash
npx skills add yescco/skills
```

按需安装单个或多个技能（每个技能均可独立工作）：

```bash
npx skills add yescco/skills --skill yes-setup-js-tests
npx skills add yescco/skills --skill yes-spec
npx skills add yescco/skills --skill yes-tdd-by-spec
npx skills add yescco/skills --skill yes-tdd
npx skills add yescco/skills --skill yes-backfill-tests
npx skills add yescco/skills --skill yes-code-review
npx skills add yescco/skills --skill yes-commit
npx skills add yescco/skills --skill yes-man
```

## 许可证

本项目采用 [MIT License](LICENSE) 许可。

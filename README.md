# Skills

个人自用的可组合 Agent Skills 工具集，每个技能单一职责、独立自洽，以 `SKILL.md` 为入口，由使用者按实际场景自由组合工作流。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 技能列表

| 技能 | 定位与简介 |
| --- | --- |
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

## 许可证

本项目采用 [MIT License](LICENSE) 许可。

# Skills

个人自用的 Agent Skills 集合，每个技能以 `SKILL.md` 为入口。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 技能列表

| 技能 | 简介 |
| --- | --- |
| [`fe-mode`](skills/fe-mode/SKILL.md) | 通用前端工程高纪律开发工作流，适用于 Web、移动 App 与桌面端工程：逐题确认需求并沉淀 TechSpec，主 Agent 调度、子 Agent 按垂直切片执行 TDD，经确定性质量门禁与只读对抗审查后交付。 |

## 目录结构

```text
skills/
└── fe-mode/
    ├── SKILL.md
    ├── examples/
    │   └── TechSpec.example.md
    └── references/
        └── tech-spec-template.md
```

## 使用

使用 [skills CLI](https://github.com/vercel-labs/skills) 安装：

```bash
npx skills add yescco/skills
```

安装指定技能：

```bash
npx skills add yescco/skills --skill fe-mode
```

详细用法见 [`skills/fe-mode/SKILL.md`](skills/fe-mode/SKILL.md)。

## 许可证

本项目采用 [MIT License](LICENSE) 许可。

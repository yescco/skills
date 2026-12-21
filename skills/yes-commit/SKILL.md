---
name: yes-commit
description: >-
  按项目提交规范，将未提交变更拆分为小步、原子、有序的本地 Git Commit。
  先呈报拆分方案经用户确认后执行，严禁绕过钩子或擅自推送，并在收尾提醒清理 .yes-spec/ 过程文档。
  仅在用户显式调用 yes-commit 时启用，禁止模型自主触发。
disable-model-invocation: true
---

# `yes-commit`

按目标项目既有 Git 规范，将当前工作区未提交变更拆分为**小步、原子、可编译、有序**的本地提交。仅在用户显式调用 `yes-commit` 时启用，禁止模型自主触发。

## 一、前置检查与提交规范探明

1. **工作区状态**：运行 `git status --short`、`git diff --stat` 与 `git diff --cached --stat`。若工作区与暂存区均无变更，直接告知用户并结束。
2. **对齐项目规范**：读取仓库 `AGENTS.md`、commitlint / husky / `.gitmessage` 等配置，并查看最近 10～20 条 `git log --oneline`，对齐项目真实的提交语言（中文/英文）、type/scope 约定（如 Conventional Commits）与粒度习惯。
3. **入库安全与卫生核查**：
   - 检查是否混入本地过程/临时目录（如 `.yes-spec/` 等）、密钥或环境文件（`.env*`）、构建产物、遗留调试日志或非本次任务误改的脏文件。
   - 同时检查暂存与未暂存的 `.gitignore` 变更（`git diff HEAD -- .gitignore`；尚无初始 commit 时查 `git diff --cached -- .gitignore` 与 `git status --short -- .gitignore`），确保**未将 `.yes-spec/` 等本地过程目录误写入 `.gitignore`**（若 `.gitignore` 存在其他合法工程改动，正常纳入提交方案供确认）。
   - 检查 `git ls-files` 确保不含本地过程文档；若发现 `.yes-spec/` 已被意外跟踪，发出警告并提示用 `git rm -r --cached` 移出跟踪。
   - 若明显未经过测试或 `yes-code-review`，简短提醒用户（不强行阻断用户显式提交意图）。

## 二、既有暂存隔离与小步拆分原则

1. **既有暂存区防串染**：若 `git diff --cached` 非空，必须在提交方案中显式列明原有已暂存文件，请用户二选一：
   - **(a) 保留既有暂存为独立第 1 笔 commit**：执行第 1 笔时**直接运行 `git commit`，严禁对该批文件重复执行 `git add`**（避免同文件处于 `MM` 部分暂存状态时把未暂存 hunk 误吞进第 1 笔）；
   - **(b) 先执行 `git reset` 清空暂存区**，再由本方案按序精准分组。
   - 严禁静默将既有暂存文件吞入新分组！
2. **小步有序且可编译的原子边界**：
   - 按职责与依赖顺序拆分，典型顺序：公共类型/字典/常量/前置重构 → 核心领域逻辑与单测 → 状态/接口/组件与测试 → 入口装配/路由/集成测试 → 文档/配置调整。
   - **每笔 commit 必须可独立编译并通过项目钩子**：若修改公共类型/函数签名与更新调用方拆开会导致类型或编译失败，必须合在同一笔原子 commit。
   - **不机械拆碎**：本身高内聚的单点小型 Bugfix（含其回归测试）合为 1 笔清晰 commit 即可。
3. **禁止非交互式 `git add -p`**：严禁 Agent 在非交互终端运行 `git add -p` / `git add -i`。若单个文件混杂多个无关变更，向用户给出明确选项：
   - **(a)** 确认归入同一笔清晰 commit；
   - **(b)** 暂停由用户在自己的交互终端手动 `git add -p <file>` 分段暂存后再继续（仅当用户明确要求自动补丁暂存时，才使用 `git apply --cached` 并在 commit 前经 `git diff --cached` 逐行核验）。

## 三、呈报拆分方案并等待确认

执行任何提交前，必须先以清晰列表呈报拆分计划并**停止等待用户确认或微调**：

- 既有暂存区的处理方式（如适用）；
- 按执行顺序编号的每笔 commit：建议 `commit message`、包含文件路径清单、一句话拆分理由；
- 明确排除、暂不提交的文件清单与原因。

## 四、按序执行本地提交（红线纪律）

用户确认方案后按序执行：

1. **精准暂存**：除上述选项 (a) 的第 1 笔直接提交既有暂存区外，每笔仅使用精确路径 `git add -- <files>`；**严禁执行 `git add -A` 或 `git add .`**。
2. **跨 Shell 安全传参**：提交信息避免在 PowerShell/Bash 中因反引号、双引号或换行符触发展开错乱（优先使用单引号、多段 `-m` 或置于系统临时目录的 `-F` 临时文件并在提交后立即删除该临时文件）。
3. **Hook 失败即时止损**：若任一笔 commit 触发 pre-commit / commit-msg 钩子报错，**严禁使用 `--no-verify` 跳过**！立即中止后续 commit，如实汇报已生成的 commit SHA、失败钩子输出与当前暂存区状态；绝不在 `yes-commit` 中擅自改写业务逻辑代码（仅在用户确认后处理提交信息/格式问题，或交回 `yes-tdd` / `yes-code-review` 修复）。
4. **历史保护红线**：除非用户显式要求，**严禁执行 `git push`、`git commit --amend`、`git rebase` 或任何改写提交历史的操作**。

## 五、收尾与 `.yes-spec/` 精细清理提醒

1. 输出本次创建的提交清单（`git log -n <N> --oneline`）及剩余工作区状态（`git status --short`）。
2. 通过 `git rev-parse --show-toplevel` 定位 `<repo-root>/.yes-spec/`。若存在规格文件（`tech-spec-*.md`）或其他过程文件，确认其未被 Git 跟踪后，**逐个列出所有文件名**并询问用户是否需要清理其中哪几个；仅在用户明确确认后精准删除指定文件（仅当 `.yes-spec/` 父目录为空时顺带移除），绝不整目录盲清。

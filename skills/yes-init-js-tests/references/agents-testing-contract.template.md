# 测试与防假门禁基线契约（AGENTS.md 写入模板）

将以下内容按目标项目实际情况填充后，追加至目标项目 `AGENTS.md`（或指定测试文档），供 `yes-tdd`、`yes-tdd-by-spec`、`yes-backfill-tests` 与 `yes-code-review` 直接命中真实命令与边界，避免猜测。

```markdown
## 测试与质量门禁契约

### 1. 分层测试矩阵

| 测试层 | 匹配路径 / 后缀 | 运行环境 | 命令 | 单文件 / 单用例过滤语法 |
| --- | --- | --- | --- | --- |
| 单元测试 | `<例如：src/**/*.test.ts>` | `node` | `<pnpm test:unit>` | `<pnpm test:unit -- <file> -t "<name>">` |
| 组件测试 | `<例如：src/**/*.comp.test.{ts,tsx}>` | `<jsdom/happy-dom>` | `<pnpm test:component>` | `<pnpm test:component -- <file> -t "<name>">` |
| 集成测试 | `<例如：tests/integration/**/*.int.test.{ts,tsx}>` | `<jsdom/node>` | `<pnpm test:integration>` | `<pnpm test:integration -- <file> -t "<name>">` |
| E2E 测试 | `<例如：tests/e2e/**/*.e2e.spec.ts>` | `Playwright` | `<pnpm test:e2e>` | `<pnpm test:e2e -- <file> -g "<name>">` |

> 未启用的层级明确标注「不适用（如纯 Node 库无组件层）」或「未配置」。

### 2. 防假测试与质量门禁

| 门禁 | 命令（变更收敛 / `yes-code-review`） | 命令（定向模块 / `yes-backfill-tests`） | 阈值 / 备注 |
| --- | --- | --- | --- |
| 覆盖率 | `<pnpm test:coverage -- --changed>` | `<pnpm test:coverage -- --coverage.include=<prod-file>>` | 产出 `coverage/coverage-final.json` |
| CRAP 评分 | `<pnpm test:crap -- --changed>` | `<pnpm test:crap -- --files <prod-file>>` | 默认阈值 `30` |
| 变异测试 | `<pnpm test:mutation -- --since <ref>>` | `<pnpm test:mutation -- --mutate <prod-file>>` | 新建未跟踪文件须显式传 `--mutate` |
| 重复率 | `<pnpm lint:dup>` | `<npx jscpd <dir>>` | 忽略夹具、构建产物与 `.d.ts` |
| 逃逸注释守卫 | `<pnpm lint:escape>` | `<pnpm lint:escape -- --files <files>>` | 拦截新增 ignore / disable / `.only` / `.skip` |
| 防假与边界 Lint | `<pnpm lint>` | `<npx eslint <files>>` | 含分层 Mock 边界、语义 API 与桶边界 |

### 3. Mock 边界与门禁排除声明

- **单测**：仅允许极薄外部 I/O / 时钟 / 随机数替身；严禁 Mock 被测模块自身领域逻辑。
- **组件测**：仅最外层网络 I/O（MSW）；严禁 Mock 内部领域工具/Store/核心子组件或访问 `vm.*`。
- **集成测**：仅最外层外部边界（MSW / 受控测试存储）；严禁 Mock 内部模块。
- **E2E**：零核心业务 Mock，直连真实运行环境与真实后端主干。
- **门禁排除清单**（严禁将复杂业务逻辑藏入排除目录）：
  - `<路径/glob>`：`<排除理由，如生成代码 / 第三方拷贝 / 构建产物>`
```

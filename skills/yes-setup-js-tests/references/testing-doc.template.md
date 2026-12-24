# 独立测试说明文档模板（按需创建）

仅在**用户明确要求**生成测试说明文档时，按目标项目实际情况填充并写入独立文档（如 `docs/testing.md`）；**默认不创建本文件，也不修改目标项目 `AGENTS.md`**。

> **严禁将以下正文写入 `AGENTS.md`**：默认完全不碰 `AGENTS.md`；仅当项目已存在 `AGENTS.md` 且用户明确同意时，最多在其中追加一行索引链接（例如：`- 测试体系与门禁说明：见 [docs/testing.md](docs/testing.md)`）。

```markdown
# 测试与质量门禁说明

> 实际命令、过滤语法与排除配置以 `package.json` 及对应工具配置文件为唯一事实源（以下以 `pnpm` 直接透传参数为例；`npm` 须写作 `npm run <script> -- <flags>`）。

## 1. 分层测试矩阵

| 测试层 | 匹配路径 / 后缀 | 运行环境 | 命令 | 单文件 / 单用例过滤语法 |
| --- | --- | --- | --- | --- |
| 单元测试 | `<例如：tests/unit/<镜像目录>/<镜像文件>.spec.{ts,tsx,js,jsx}>` | `node` | `<pnpm test:unit>` | `<pnpm test:unit <file> -t "<name>">` |
| 组件测试 | `<例如：tests/component/specs/<镜像目录>/<组件名>/<场景>.spec.{ts,tsx,js,jsx}>` | `<jsdom/happy-dom>` | `<pnpm test:component>` | `<pnpm test:component <file> -t "<name>">` |
| 集成测试 | `<例如：tests/integration/specs/<镜像目录>/<场景>.spec.{ts,tsx,js,jsx}（跨模块流放 specs/flows/）>` | `<真实浏览器（Vitest Browser Mode / Playwright）或真实 Node/宿主进程>` | `<pnpm test:integration>` | `<pnpm test:integration <file> -t "<name>"（Vitest）或 -g "<name>"（Playwright）>` |
| E2E 测试 | `<例如：tests/e2e/specs/<一级域>/<二级域>/<场景>.spec.{ts,js}（跨域主干流放 specs/flows/）>` | `Playwright` | `<pnpm test:e2e>` | `<pnpm test:e2e <file> -g "<name>">` |

> 共享与分层夹具/支撑分别放在 `tests/{fixtures,support}` 与 `tests/<layer>/{fixtures,support}`；未启用的层级明确标注「不适用（如纯 Node 库无组件层）」或「未配置」。

## 2. 防假测试与质量门禁

| 门禁 | 命令（变更收敛 / `yes-code-review`） | 命令（定向模块 / `yes-backfill-tests`） | 阈值 / 备注 |
| --- | --- | --- | --- |
| 覆盖率 | `<pnpm test:coverage --changed>` | `<pnpm test:coverage <test-file> --coverage.include=<prod-file>>` | 产出 `coverage/coverage-final.json` |
| CRAP 评分 | `<pnpm test:crap --changed>` | `<pnpm test:crap --files <prod-file>>` | 默认阈值 `30` |
| 变异测试 | `<pnpm test:mutation --incremental>`（或按 git 变更列表拼接 `--mutate <changed-prod-files>`） | `<pnpm test:mutation --mutate <prod-file>>` | 按 git 变更拼接 `--mutate` 时须包含未跟踪新建生产文件 |
| 重复率 | `<pnpm lint:dup>` | `<npx jscpd <dir>>` | 忽略夹具、构建产物与 `.d.ts` |
| 逃逸注释守卫 | `<pnpm lint:escape>` | `<pnpm lint:escape --files <f1,f2,...>>` | 拦截新增 ignore / disable / `.only` / `.skip` |
| 防假与边界 Lint | `<pnpm lint>` | `<npx eslint <files>>` | 含分层 Mock 边界、语义 API 与桶边界 |

## 3. Mock 边界与门禁排除声明

- **单测**：仅允许极薄外部 I/O / 时钟 / 随机数替身；严禁 Mock 被测模块自身领域逻辑。
- **组件测**：仅最外层网络 I/O（MSW）；严禁 Mock 内部领域工具/Store/核心子组件或访问 `vm.*`。
- **集成测**：投入较真实运行环境，内部模块全真实装配；**仅 Mock 应用系统外界**（大多为后端或硬件通信方式的接发端，如本地 HTTP/WS/TCP/UDP Mock 服务、MSW、串口对端收发器）；系统打印机、虚拟串口对、安卓模拟器等高代价外部设施由用户通过专业软件预配并在 `.env.integration` 声明（模板见 `.env.integration.example`），严禁 Mock 内部模块或在 `.env.integration` 缺失时静默跳过。
- **E2E**：零核心业务 Mock，直连真实运行环境与真实后端主干。
- **集成测试外部专业设施与 `.env.integration` 清单**（无则写「无」）：
  - `<.env.integration 变量名>`：`<外部设施说明与专业软件预配步骤，如虚拟串口对/系统打印机/安卓模拟器>`
- **门禁排除清单**（严禁将复杂业务逻辑藏入排除目录）：
  - `<路径/glob>`：`<排除理由，如生成代码 / 第三方拷贝 / 构建产物>`
```

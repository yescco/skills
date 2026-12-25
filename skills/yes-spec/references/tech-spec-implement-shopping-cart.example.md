# 技术规格说明书（TechSpec）：购物车核心流程

> 本文件为 `yes-spec` 的冻结蓝图参考样例（购物车精简版）：只白盒公开结构、契约与编排，黑盒内部实现；`AC-*` 内聚于对应需求与公开成员下，不另建重复汇总表，不回写测试行号。
>
> 目录示例演示前端默认工程偏好（技术目录分层 + 域子目录 + 页面级技术目录 + `index.vue` 入口）；实际任务以目标项目既有源码与配置为准。

## 0. 任务信息

| 字段 | 内容 |
| --- | --- |
| 任务 slug | `implement-shopping-cart` |
| 目标项目 / 子项目 | `web-shop`（示例） |
| 创建时间 | `2026-12-20 10:00:00` |
| 当前状态 | 已冻结 |

## 1. 目标与非目标

### 1.1 目标

支持用户将商品加入购物车、调整数量、勾选/删除与清理失效商品，未登录时本地暂存并于登录后自动合并同步，最终将已选有效商品带入结算流程。

### 1.2 非目标（Non-Goals）

- 不包含优惠券叠加计算、满减促销引擎与运费估算；
- 不包含提交订单后的支付与售后流程。

## 2. 总体方案与架构总览

### 2.1 变更后目录树

```text
# 图例：[+] 新增  [~] 修改（仅展示变更后最终结构；删除项记于 §2.3 模块清单）
src/
├── api/trade/
│   └── [+] cart.ts                # 既有后端购物车 API 薄绑定
├── pages/cart/
│   ├── components/
│   │   └── [+] CartItemRow.vue    # 单条商品交互组件
│   └── [+] index.vue              # 购物车页面容器入口
├── store/trade/
│   └── [+] cart.ts                # 登录/游客双轨状态编排与并发队列
├── types/trade/
│   └── [+] cart.ts                # 购物车共享模型与领域错误类
└── utils/cart/
    ├── [+] calculator.ts          # 校验、合并截断与精确计价纯函数
    └── [+] guestStorage.ts        # 游客本地缓存安全读写
```

### 2.2 关键取舍

- **登录合并遇库存上限直接截断并提示，而非弹窗逐项阻塞**：优先保障登录流畅度，对被截断的 SKU 给出非阻断提示。

### 2.3 模块清单与依赖拓扑

| 变更 | 文件路径 | 职责 | 公开符号 |
| --- | --- | --- | --- |
| 新增 | `src/types/trade/cart.ts` | 购物车共享模型与领域错误类 | `CartItemDTO`、`CartTotals`、`CartDomainError` 等 |
| 新增 | `src/utils/cart/calculator.ts` | 校验、合并截断与精确计价纯函数 | `validateQuantity`、`calculateCartTotals`、`addOrMergeItem` |
| 新增 | `src/utils/cart/guestStorage.ts` | 游客本地缓存安全读写 | `GUEST_CART_STORAGE_KEY`、`loadGuestCart`、`saveGuestCart`、`clearGuestCart` |
| 新增 | `src/api/trade/cart.ts` | 既有后端购物车 API 薄绑定 | `fetchCart`、`updateCartItem`、`removeCartItems`、`mergeCart` |
| 新增 | `src/store/trade/cart.ts` | 登录/游客双轨状态编排与并发队列 | `useCartStore` |
| 新增 | `src/pages/cart/components/CartItemRow.vue` | 单条商品交互组件 | 默认导出组件 |
| 新增 | `src/pages/cart/index.vue` | 购物车页面容器入口 | 默认导出页面 |

```mermaid
flowchart LR
  Page["pages/cart/index.vue"] --> Row["pages/cart/components/CartItemRow.vue"]
  Page --> Store["store/trade/cart.ts"]
  Store --> Api["api/trade/cart.ts"]
  Store --> Calc["utils/cart/calculator.ts"]
  Store --> Storage["utils/cart/guestStorage.ts"]
  Store -.-> Types["types/trade/cart.ts"]
  Calc -.-> Types
  Storage -.-> Types
  Types -.-> Dict["constants/trade/dict.ts"]
```

### 2.4 核心流转

#### `FLOW-1`：登录成功合并游客购物车（含失败保留与重试）

```mermaid
sequenceDiagram
  participant Auth as store/account/auth
  participant Store as store/trade/cart
  participant Storage as utils/cart/guestStorage
  participant Api as api/trade/cart
  participant Page as pages/cart/index.vue

  Auth->>Store: LOGIN_SUCCESS → syncOnLogin()
  Store->>Storage: loadGuestCart()
  Storage-->>Store: guestItems
  alt guestItems 非空
    Store->>Api: mergeCart(guestItems)
    alt 合并成功
      Api-->>Store: MergeItemsResult
      Store->>Storage: clearGuestCart()
      Store-->>Page: 更新 items（有截断则提示）
    else 合并失败
      Api--xStore: 错误（保留本地缓存）
      Store-->>Page: hasPendingGuestMerge = true，展示“重试同步”
      Page->>Store: retryMergeGuestCart()
    end
  else guestItems 为空
    Store->>Api: fetchCart()
    Api-->>Store: CartItemDTO[]
  end
```

## 3. 需求规格与系统验收

### 3.1 术语

> 锁定本任务核心业务概念的唯一英文用词；`§2` 与 `§4` 的文件名、模块名、类型、字段、函数、路由、事件及后续实现均须严格沿用。

| 术语 | 英文标准词 | 排除同义词 | 精确定义与依据 |
| --- | --- | --- | --- |
| **购物车** | `cart` | `basket`、`shoppingCart` | 用户待结算商品集合与双轨同步状态容器（`src/api/trade/cart.ts` 既有端点沿用）。 |
| **购物车项** | `CartItem` | `LineItem`、`CartRow` | 以唯一 `skuId` 标识的商品记录，包含单价、数量、可用库存、勾选态与状态（本轮约定）。 |
| **有效 / 失效商品** | `valid` / `OFF_SHELF`、`OUT_OF_STOCK` | `disabled`、`expired` | 已下架或可用库存为 0 的项为失效商品；可展示与移除，不可勾选、调数或计入结算（`src/constants/trade/dict.ts`）。 |
| **游客购物车** | `guestCart` | `localCart`、`tempCart`、`anonCart` | 未登录时保存在客户端本地的版本化快照，登录后合并至账号购物车并清空（本轮约定）。 |
| **移除（购物车项）** | `remove` | `delete`（HTTP `DELETE` 协议动词除外） | 从购物车中删除指定 `skuId` 条目的领域动作与组件事件（本轮约定）。 |

### 3.2 业务规则与不变量

| 编号 | 规则 | 边界 / 非法态 |
| --- | --- | --- |
| `REQ-1` | 同一 `skuId` 唯一存在，重复加购累加数量并按可用库存截断。 | 非正整数数量视为非法并拒绝。 |
| `REQ-2` | 有效商品数量恒满足 `1 <= quantity <= availableStock`。 | `availableStock === 0` 一律按失效商品处理，不可勾选或调数。 |
| `REQ-3` | 合计件数与总金额仅汇总“已勾选且有效”商品，金额按 2 位小数精确计算无浮点误差。 | 无已勾选有效商品时不可结算，合计金额为 `"0.00"`。 |
| `REQ-4` | 游客态操作持久化至本地；登录后自动合并至账号购物车并清空本地缓存。 | 合并请求失败须保留本地缓存并提供重试入口。 |
| `REQ-5` | 同一 SKU 连续改数量时防并发乱序，服务端失败须回滚至确认值。 | 切号或登出立即清空内存态防止串号。 |

### 3.3 集成验收

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-INT-1` | 游客刷新页面后完整恢复本地购物车 | 未登录状态下加购并改数量后刷新页面，购物车完整恢复本地暂存的商品与数量。 |
| `AC-INT-2` | 游客登录后自动合并本地商品并清空缓存 | 游客态加购后登录账号，本地游客商品自动合并至账号购物车且本地缓存被清空。 |
| `AC-INT-3` | 切换账号时严格隔离购物车数据不串号 | 退出当前账号并切换另一账号进入购物车，彼此购物车数据严格隔离且不串号。 |

### 3.4 端到端（E2E）验收

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-E2E-1` | 登录后加购改数量并去结算展示一致清单与总额 | 登录真实系统后加购、改数量并点击“去结算”，结算确认页展示一致的商品清单与应付总额。 |

## 4. 数据模型与接口契约

### 4.1 公共模型与字段

- `CONTRACT-1`（`src/types/trade/cart.ts`，复用 `src/constants/trade/dict.ts` 中的商品状态字典常量；领域错误类 `CartDomainError` 见 `§4.5`）：

```ts
import type { CART_ITEM_STATUS } from '@/constants/trade/dict'

/** 精确十进制金额字符串，固定 2 位小数，如 "12.50" */
export type MoneyString = string
export type CartItemStatus = (typeof CART_ITEM_STATUS)[keyof typeof CART_ITEM_STATUS]
export type CartDomainErrorCode = 'INVALID_MONEY_FORMAT' | 'INVALID_QUANTITY'

export interface CartItemDTO {
  skuId: string
  title: string
  unitPrice: MoneyString
  quantity: number
  availableStock: number
  selected: boolean
  status: CartItemStatus
}

export interface CartTotals {
  selectedCount: number
  totalAmount: MoneyString
  allValidSelected: boolean
  canCheckout: boolean
}

export type QuantityValidationResult =
  | { valid: true }
  | { valid: false; reason: 'NON_POSITIVE_INTEGER' | 'OUT_OF_STOCK' | 'EXCEEDS_STOCK'; maxAllowed: number }

export interface MergeItemsResult {
  items: CartItemDTO[]
  clampedSkuIds: string[]
}
```

### 4.2 跨边界通信与持久化契约

- `CONTRACT-2`（`src/api/trade/cart.ts`，既有后端 HTTP 端点薄绑定，沿用 `src/http/client.ts` 统一鉴权与错误拦截，不单列单元验收）：
  - `fetchCart(): Promise<CartItemDTO[]>` → `GET /api/cart`
  - `updateCartItem(skuId: string, body: { quantity?: number; selected?: boolean }): Promise<CartItemDTO>` → `PATCH /api/cart/items/:skuId`
  - `removeCartItems(skuIds: string[]): Promise<void>` → `DELETE /api/cart/items`
  - `mergeCart(items: Array<{ skuId: string; quantity: number }>): Promise<MergeItemsResult>` → `POST /api/cart/merge`
- `CONTRACT-3`（本地持久化边界：`src/utils/cart/guestStorage.ts`）：存储键 `GUEST_CART_STORAGE_KEY = 'cart:guest:v1'`，版本号 `1`；JSON 损坏、版本不匹配或存储不可用时降级返回空列表，单条损坏时丢弃该条并保留其余合法项。

### 4.3 组件契约

#### `CartPage`（`src/pages/cart/index.vue`）

| Props | Events | Slots / Expose | 可观测行为 |
| --- | --- | --- | --- |
| 无 | 无 | 无 | 挂载执行 `initCart()`；加载中展示加载态，空列表展示空态并禁用“去结算”；合并失败展示“重试同步”按钮；透传子组件交互至 `useCartStore`。 |

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-COMP-CartPage-1` | 增减已勾选商品数量时实时更新行小计与合计金额 | 增减已勾选商品数量时，行小计与底部合计金额实时联动更新。 |
| `AC-COMP-CartPage-2` | 修改数量接口失败时回滚原数量并展示错误提示 | 修改数量接口失败时回滚至原数量并展示服务端错误提示。 |
| `AC-COMP-CartPage-3` | 登录合并失败时展示重试同步按钮并支持重试刷新 | 登录合并游客购物车失败时展示错误提示与“重试同步”按钮，点击后重试并在成功后刷新列表。 |

#### `CartItemRow`（`src/pages/cart/components/CartItemRow.vue`）

| Props | Events | Slots / Expose | 可观测行为 |
| --- | --- | --- | --- |
| `item: CartItemDTO`, `pending?: boolean` | `toggle-select`, `change-quantity`, `remove` | 无 | 展示标题、单价、数量与行小计（异常降级 `"--"`）；数量为 1 禁用减号，达库存上限禁用加号并提示，`pending` 时禁用删除，失效项禁用勾选与调数。 |

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-COMP-CartItemRow-1` | 数量达库存上限禁用加号并提示，为 1 时禁用减号 | 数量达可用库存上限时禁用“增加数量”并展示上限提示；数量为 1 时禁用“减少数量”。 |
| `AC-COMP-CartItemRow-2` | pending 态禁用删除，失效商品仅保留删除可用 | 处于 `pending` 态时禁用“删除”；商品失效时仅保留“删除”可用。 |

### 4.4 公开纯函数契约

> `src/utils/cart/calculator.ts` 无桶文件，全部导出均为公开契约。

#### `validateQuantity`（`src/utils/cart/calculator.ts`）

- **签名**：`(quantity: number, availableStock: number): QuantityValidationResult`
- **作用**：校验正整数与库存区间。
- **异常与边界**：非法返回对应 `reason` 与 `maxAllowed`，不抛异常。

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-UNIT-validateQuantity-1` | 库存范围内的正整数校验通过 | 合法正整数处于库存范围内时返回 `{ valid: true }`。 |
| `AC-UNIT-validateQuantity-2` | 非正整数数量返回 NON_POSITIVE_INTEGER | 数量小于 1 或非整数时返回 `NON_POSITIVE_INTEGER`。 |
| `AC-UNIT-validateQuantity-3` | 库存为 0 时返回 OUT_OF_STOCK | 可用库存为 0 时返回 `OUT_OF_STOCK` 且 `maxAllowed` 为 `0`。 |
| `AC-UNIT-validateQuantity-4` | 数量超库存时返回 EXCEEDS_STOCK 与上限 | 目标数量超库存时返回 `EXCEEDS_STOCK` 且 `maxAllowed` 等于当前库存。 |

#### `calculateCartTotals`（`src/utils/cart/calculator.ts`）

- **签名**：`(items: readonly CartItemDTO[]): CartTotals`
- **作用**：按整数分精度汇总已勾选有效商品并推导全选/可结算态。
- **异常与边界**：计入项金额格式非法抛 `CartDomainError('INVALID_MONEY_FORMAT')`。

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-UNIT-calculateCartTotals-1` | 仅精确汇总已勾选有效商品且无浮点误差 | 多件小数单价商品汇总无浮点误差，且仅计入已勾选有效商品。 |
| `AC-UNIT-calculateCartTotals-2` | 无已勾选有效商品时不可结算且总额为零 | 无已勾选有效商品时 `canCheckout` 为 `false` 且金额为 `"0.00"`。 |
| `AC-UNIT-calculateCartTotals-3` | 计入项金额格式非法时抛出 INVALID_MONEY_FORMAT | 计入项金额格式非法时抛出 `INVALID_MONEY_FORMAT`。 |

#### `addOrMergeItem`（`src/utils/cart/calculator.ts`）

- **签名**：`(items: readonly CartItemDTO[], incoming: CartItemDTO): MergeItemsResult`
- **作用**：合并同 SKU 按库存截断且不修改入参。
- **异常与边界**：非正整数数量抛 `CartDomainError('INVALID_QUANTITY')`。

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-UNIT-addOrMergeItem-1` | 同 SKU 累加超库存时截断并保持入参不可变 | 同 SKU 累加超库存时截断并记录于 `clampedSkuIds`，且不修改原数组。 |
| `AC-UNIT-addOrMergeItem-2` | 非正整数数量抛出 INVALID_QUANTITY | 传入非正整数数量时抛出 `INVALID_QUANTITY`。 |

### 4.5 类与状态模块契约

#### `CartDomainError`（`src/types/trade/cart.ts`）

- **公开成员与签名**：`class CartDomainError extends Error { readonly code: CartDomainErrorCode; constructor(code: CartDomainErrorCode, message?: string) }`
- **作用**：承载购物车领域错误码与错误消息。
- **异常 / 边界**：构造时完整保留传入的 `code` 与 `message`。

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-UNIT-CartDomainError-1` | 构造时保留传入的错误码与消息 | 构造领域错误时保留传入的错误码与消息。 |

#### `useCartStore`（`src/store/trade/cart.ts`）

- **公开成员与签名**：暴露 `items`、`loading`、`pendingSkuIds`、`errorMessage`、`hasPendingGuestMerge`、`totals` 及 `initCart`、`changeQuantity`、`syncOnLogin`、`retryMergeGuestCart`、`resetForAccountSwitch`。
- **异常 / 降级 / 并发语义**：`changeQuantity` 同 SKU 串行队列防乱序，失败回滚确认值；`syncOnLogin` 合并失败保留本地缓存并置 `hasPendingGuestMerge = true`；`resetForAccountSwitch` 纯内存清空不触碰游客缓存。

| 编号 | 用例标题 | 可观测断言 |
| --- | --- | --- |
| `AC-UNIT-useCartStore-1` | 同 SKU 连续改数量串行提交防旧响应覆盖 | 同一 SKU 连续修改数量按发起顺序串行提交，旧响应不覆盖新数量。 |
| `AC-UNIT-useCartStore-2` | 登录合并失败保留游客缓存并支持重试后清空 | 登录合并失败时保留本地游客缓存并置 `hasPendingGuestMerge = true`，重试成功后清空缓存。 |
| `AC-UNIT-useCartStore-3` | 初始化拉取失败记录错误消息且不抛出未捕获拒绝 | 初始化拉取失败时写入 `errorMessage` 且不抛出未捕获拒绝。 |

## 5. 项目惯例依据与未决问题

### 5.1 项目惯例依据

| 决策项 | 参考实现 | 沿用规则 | 偏差理由 |
| --- | --- | --- | --- |
| 页面与目录组织 | `src/pages/order/index.vue:1` | 页面私有组件/工具内聚于页面技术子目录，入口用 `index.vue`。 | 无 |
| 公开导出（桶文件） | `src/utils/trade/index.ts:1` | 有桶文件时仅通过桶文件导入；`src/utils/cart/` 无桶文件按单文件导出。 | 无 |
| 字典 / 枚举 / 常量来源 | `src/constants/trade/dict.ts:1` | 商品状态码与失效文案统一复用 `CART_ITEM_STATUS` 与字典标签映射，禁止硬编码。 | 无 |
| 术语与英文用词基准 | `src/constants/trade/dict.ts:1`、`src/api/trade/cart.ts:1` | 沿用 `cart` / `CartItem` / `OFF_SHELF` / `OUT_OF_STOCK`，详见 `§3.1 术语`。 | 无 |
| 状态与测试组织 | `src/store/trade/order.ts:1`、`tests/unit/store/trade/order.spec.ts:1` | Store 统一处理回滚与错误态；测试目录与源码镜像。 | 无 |

### 5.2 未决问题

无（访谈问题已清零，TechSpec 已冻结）。

# 技术规格说明书（TechSpec）：购物车功能

> 本文件为 `fe-mode` 的购物车 TechSpec 参考样例：公开结构与契约白盒，内部实现黑盒；验收内聚于需求或公开成员；不含函数体与测试策略。组件语法仅作示意，实际以目标技术栈为准。
>
> 公开边界按桶文件判定：有桶文件时仅其导出成员公开；无桶文件时各文件导出成员公开。公开成员不依赖现有消费者即须验收。
>
> 目录路径示例遵循 fe-mode 的用户默认工程偏好：**传统技术目录分层并按业务域划分子目录** + **页面级技术目录内聚** + **页面入口使用 `index.{tsx,vue}`** + **页面层级用嵌套目录表达**（如 `src/pages/user/index.vue` → `src/pages/user/edit/index.vue`）。实际任务须以目标子项目既有目录与边界配置为准。

## 0. 任务信息

| 字段                      | 内容                  |
| ------------------------- | --------------------- |
| TechSpec 版本             | v2（含一次验收返工）  |
| 任务 slug                 | `cart-checkout-flow`  |
| 任务路由                  | `Feature`             |
| 目标前端项目 / 子项目     | `web-shop`（示例）    |
| 基线 commit               | `7f3a1c2`（示例）     |
| 基线 `git status --short` | `无`                  |
| 创建时间                  | `2026-12-20 10:00:00` |
| 当前状态                  | 已验收                |

## 1. 目标与非目标

- **业务目标**：支持用户将商品加入购物车、调整数量、勾选/取消勾选、删除与清理失效商品，在未登录时本地暂存并于登录后自动合并同步，最终将已选有效商品带入结算流程。
- **非目标（Non-Goals）**：
  - 不包含优惠券叠加计算、满减促销引擎与运费估算；
  - 不包含提交订单后的支付与售后流程；
  - 不包含跨门店拆单结算。

## 2. 需求规格

### 2.1 术语定义

| 术语           | 精确定义                                                                                                                |
| :------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **购物车项**   | 购物车中以唯一 `skuId` 标识的一条商品记录，包含单价、数量、可用库存、勾选态与有效态。                                   |
| **失效商品**   | 已下架（`OFF_SHELF`）或可用库存为 0（`OUT_OF_STOCK`）的购物车项；允许展示与删除，但不可勾选、不可调整数量且不计入结算。 |
| **游客购物车** | 未登录状态下保存在当前客户端本地的购物车快照，登录后合并至账号购物车并清空。                                            |

### 2.2 业务规则与不变量

- `REQ-1`：同一 `skuId` 在购物车中唯一存在，重复加购时累加数量且上限不超过该商品当前可用库存。
- `REQ-2`：有效商品的数量恒为正整数且满足 `1 <= quantity <= availableStock`；`availableStock === 0` 时一律按失效商品处理，不可勾选、不可调整数量且不计入结算。
- `REQ-3`：结算总金额与已选件数恒等于所有“已勾选且有效”商品的汇总；金额计算严格保留 2 位小数且无浮点误差。
- `REQ-4`：未登录时操作实时保存在本地游客购物车；登录成功后自动将游客购物车合并至账号购物车并清空本地游客缓存。
- `REQ-5`：至少勾选 1 件有效商品才允许进入结算；对同一购物车项的数量变更在请求未完成期间防止并发乱序，失败时回滚至服务端确认值。

### 2.3 关键取舍

- **游客购物车与账号购物车合并时按库存上限截断而非报错阻断**：优先保证登录体验流畅，对发生截断的商品给出提示；放弃“弹窗让用户逐项手工解决冲突”。

### 2.4 验收标准

#### 2.4.1 端到端验收（完整业务流程）

- `AC-E2E-1`：登录真实系统后将商品加入购物车、调整数量并点击“去结算”，结算确认页展示一致的商品清单与应付总额。

#### 2.4.2 集成验收（业务流程切片）

- `AC-INT-1`：未登录状态下加购并修改数量后刷新页面，购物车完整恢复本地暂存的商品与数量。
- `AC-INT-2`：游客态加购商品后登录账号，本地游客商品自动合并至账号购物车且本地游客缓存被清空。
- `AC-INT-3`：访问令牌过期但刷新令牌有效时修改商品数量，系统自动续期并重放请求使最终数量持久化生效。
- `AC-INT-4`：退出当前账号并切换另一账号进入购物车，彼此购物车数据严格隔离且不串号。
- `AC-INT-5`：访问令牌与刷新令牌均失效时修改商品数量，系统终止重放、回滚乐观更新并进入未登录错误态，不残留脏数量。

## 3. 数据模型与接口规格

### 3.1 公共数据模型与字段说明

- `CONTRACT-1`（跨页共享数据模型：`src/types/trade/cart.ts`）：

  ```ts
  /** 精确十进制金额字符串，固定 2 位小数，如 "12.50" */
  export type MoneyString = string

  export type CartDomainErrorCode = 'INVALID_MONEY_FORMAT' | 'INVALID_QUANTITY'

  export type CartItemStatus = 'ACTIVE' | 'OFF_SHELF' | 'OUT_OF_STOCK'

  export interface CartItemDTO {
    skuId: string
    title: string
    unitPrice: MoneyString
    quantity: number
    availableStock: number
    selected: boolean
    status: CartItemStatus
  }

  export interface GuestCartSnapshot {
    version: 1
    items: CartItemDTO[]
  }

  export interface CartTotals {
    selectedCount: number
    totalAmount: MoneyString
    allValidSelected: boolean
    canCheckout: boolean
  }

  export type QuantityValidationResult =
    | { valid: true }
    | {
        valid: false
        reason: 'NON_POSITIVE_INTEGER' | 'OUT_OF_STOCK' | 'EXCEEDS_STOCK'
        maxAllowed: number
      }

  export interface MergeItemsResult {
    items: CartItemDTO[]
    clampedSkuIds: string[]
  }

  export type StorageWriteResult =
    { ok: true } | { ok: false; errorCode: 'STORAGE_UNAVAILABLE' | 'QUOTA_EXCEEDED' }
  ```

- `CONTRACT-2`（页面私有数据模型：`src/pages/cart/types/index.ts`）：

  ```ts
  import type { CartItemDTO, MoneyString } from '@/types/trade/cart'

  /** 购物车页发起结算时传递给结算确认页的载荷 */
  export interface CheckoutNavigationPayload {
    items: CartItemDTO[]
    selectedCount: number
    totalAmount: MoneyString
  }
  ```

  **核心模型字段说明**：

  | 模型                        | 字段               | 类型             | 语义与约束                                                                        |
  | :-------------------------- | :----------------- | :--------------- | :-------------------------------------------------------------------------------- |
  | `CartItemDTO`               | `skuId`            | `string`         | 购物车项唯一标识，非空；同一购物车内不重复（`REQ-1`）。                           |
  | `CartItemDTO`               | `title`            | `string`         | 商品展示标题。                                                                    |
  | `CartItemDTO`               | `unitPrice`        | `MoneyString`    | 商品单价，非负且固定 2 位小数字符串（正则 `/^\d+\.\d{2}$/`）。                    |
  | `CartItemDTO`               | `quantity`         | `number`         | 购买数量；有效商品恒为正整数且满足 `1 <= quantity <= availableStock`（`REQ-2`）。 |
  | `CartItemDTO`               | `availableStock`   | `number`         | 当前可用库存，非负整数；为 `0` 时视为失效商品。                                   |
  | `CartItemDTO`               | `selected`         | `boolean`        | 是否勾选；失效商品即使值为 `true` 也不计入汇总与全选（`REQ-3`）。                 |
  | `CartItemDTO`               | `status`           | `CartItemStatus` | `'ACTIVE'`（在售有效）、`'OFF_SHELF'`（已下架）、`'OUT_OF_STOCK'`（无货）。       |
  | `GuestCartSnapshot`         | `version`          | `1`              | 本地缓存结构版本号；不等于 `1` 时读路径安全降级为空列表。                         |
  | `CartTotals`                | `selectedCount`    | `number`         | 所有“已勾选且有效”商品的数量总和（非负整数）。                                    |
  | `CartTotals`                | `totalAmount`      | `MoneyString`    | 所有“已勾选且有效”商品的精确合计金额（固定 2 位小数，空选时为 `"0.00"`）。        |
  | `CartTotals`                | `allValidSelected` | `boolean`        | 仅当存在至少 1 条有效商品且全部有效商品均已勾选时为 `true`。                      |
  | `CartTotals`                | `canCheckout`      | `boolean`        | 仅当 `selectedCount > 0` 时为 `true`（`REQ-5`）。                                 |
  | `MergeItemsResult`          | `clampedSkuIds`    | `string[]`       | 合并累加后因超出库存上限被截断的 `skuId` 列表，无截断时为空数组。                 |
  | `CheckoutNavigationPayload` | `items`            | `CartItemDTO[]`  | 仅包含“已勾选且有效”商品的非空快照列表，禁止混入失效或未勾选项。                  |

### 3.2 外部边界接口规格

- `CONTRACT-3`（外部后端 HTTP API 事实引用：`src/api/trade/cart.ts` 仅作声明式薄绑定，如实复用既有后端端点与 `src/http/client.ts` 的 401 自动续期重放及统一错误拦截，不由前端设计与单独验收）：

  | 绑定方法          | 既有后端端点                   | 请求载荷                                                | 成功响应           |
  | :---------------- | :----------------------------- | :------------------------------------------------------ | :----------------- |
  | `fetchCart`       | `GET /api/cart`                | 无                                                      | `CartItemDTO[]`    |
  | `addCartItem`     | `POST /api/cart/items`         | `{ skuId: string; delta: number }`                      | `CartItemDTO`      |
  | `updateCartItem`  | `PATCH /api/cart/items/:skuId` | `{ quantity?: number; selected?: boolean }`             | `CartItemDTO`      |
  | `removeCartItems` | `DELETE /api/cart/items`       | `{ skuIds: string[] }`                                  | `void`             |
  | `mergeCart`       | `POST /api/cart/merge`         | `{ items: Array<{ skuId: string; quantity: number }> }` | `MergeItemsResult` |

- `CONTRACT-4`（本地持久化边界：`src/utils/cart/guestStorage.ts`）：
  - 存储键：`GUEST_CART_STORAGE_KEY = 'cart:guest:v1'`，版本常量：`GUEST_CART_SCHEMA_VERSION = 1`；
  - 持久化格式为 `GuestCartSnapshot` JSON 字符串；版本不匹配、JSON 损坏、快照结构非法或浏览器禁用 `localStorage` 时按空购物车降级；单条条目字段缺失时丢弃该条目并保留其余合法项。

- `CONTRACT-5`（鉴权会话扩展契约：`src/store/account/auth.ts` 修改扩展）：

  ```ts
  export type AuthSessionEvent =
    | { type: 'LOGIN_SUCCESS'; userId: string }
    | { type: 'LOGOUT' }
    | { type: 'ACCOUNT_SWITCHED'; prevUserId: string; nextUserId: string }

  /** 订阅会话状态变更，返回取消订阅函数；不破坏既有导出 */
  export function onAuthSessionChange(handler: (event: AuthSessionEvent) => void): () => void
  ```

  - `AC-UNIT-onAuthSessionChange-1`：调用返回的取消订阅函数后，后续会话事件不再触发该处理器。

### 3.3 组件契约

#### 3.3.1 `CartPage`（`src/pages/cart/index.vue`，购物车页面容器）

- **Props / Events / Slots / Expose**：无
- **行为契约**：
  - 挂载时调用 `useCartStore().initCart()`；加载中展示加载态；`isEmpty` 时展示空购物车状态且底部“去结算”禁用；
  - `errorMessage` / `noticeMessage` 非空时展示错误或库存截断提示；`hasPendingGuestMerge === true` 时展示“重试同步”按钮并绑定 `retryMergeGuestCart()`；
  - 渲染有效商品列表（`CartItemRow`，透传 `pending = store.pendingSkuIds.has(item.skuId)`）、失效商品区（`InvalidCartSection`，仅 `invalidItems.length > 0` 时渲染）与底部结算栏（`CartSummaryBar`）；
  - 转发子组件勾选/数量/删除事件至 `useCartStore` 对应 Action；将 `CartSummaryBar` 的 `checkout` 事件委托给 `useCartCheckout().proceedToCheckout()`。
- **验收标准（组件验收）**：
  - `AC-COMP-CartPage-1`：增加或减少已勾选商品数量时，该行小计与底部已选合计金额实时联动更新。
  - `AC-COMP-CartPage-2`：勾选或取消勾选单个有效商品时，已选件数、合计金额与“全选”复选态实时同步更新。
  - `AC-COMP-CartPage-3`：点击“全选”或取消“全选”时，所有有效商品批量切换勾选态并同步更新合计金额。
  - `AC-COMP-CartPage-4`：存在失效商品时，切换“全选”不选中失效商品且失效商品不计入合计金额。
  - `AC-COMP-CartPage-5`：删除已勾选商品后该项从列表移除，已选件数与合计金额立即扣减。
  - `AC-COMP-CartPage-6`：删除最后一项商品后展示空购物车状态且“去结算”处于禁用态。
  - `AC-COMP-CartPage-7`：修改商品数量接口返回失败时回滚至原数量并展示服务端错误提示。
  - `AC-COMP-CartPage-8`：初始化拉取购物车接口失败时展示错误提示文案且页面不崩溃。
  - `AC-COMP-CartPage-9`：切换单个商品勾选态接口返回失败时回滚原勾选态、还原合计金额并展示错误提示。
  - `AC-COMP-CartPage-10`：点击“全选”接口返回失败时回滚受影响商品勾选态、还原合计金额并展示错误提示。
  - `AC-COMP-CartPage-11`：删除商品接口返回失败时保留该项在列表中、不扣减合计金额并展示错误提示。
  - `AC-COMP-CartPage-12`：登录后合并存在库存截断商品时展示非阻断截断提示文案且不阻断继续操作。
  - `AC-COMP-CartPage-13`：登录合并游客购物车失败时展示错误提示与“重试同步”按钮，点击后重新触发合并并在成功后刷新列表。

#### 3.3.2 `CartItemRow.vue`（`src/pages/cart/components/CartItemRow.vue`，单条商品交互组件）

- **Props**：

  | 属性名    | 类型          | 必填 / 默认值      | 说明                            |
  | :-------- | :------------ | :----------------- | :------------------------------ |
  | `item`    | `CartItemDTO` | 必填               | 当前行展示与操作的购物车项。    |
  | `pending` | `boolean`     | 可选，默认 `false` | 当前 SKU 是否处于请求提交中态。 |

- **Events / Emits**：

  | 事件名            | 载荷类型                               | 触发时机                                                 |
  | :---------------- | :------------------------------------- | :------------------------------------------------------- |
  | `toggle-select`   | `{ skuId: string; selected: boolean }` | 用户点击有效商品勾选框时触发。                           |
  | `change-quantity` | `{ skuId: string; quantity: number }`  | 用户点击“增加数量”或“减少数量”计算出合法目标数量时触发。 |
  | `remove`          | `{ skuId: string }`                    | 用户点击“删除”按钮时触发。                               |

- **Slots / Expose**：无

- **行为契约**：
  - 展示商品标题、单价、当前数量与行小计（通过页面工具 `formatLineSubtotal(item.unitPrice, item.quantity)` 渲染，异常时展示 `"--"`）；
  - 对外可观测语义交互入口：商品勾选框、“减少数量”、“增加数量”、“删除”；
  - 禁用与边界表现：
    - `pending === true` 时标记行级提交中态并禁用“删除”；
    - `item.quantity <= 1` 时禁用“减少数量”；
    - `item.quantity >= item.availableStock` 时禁用“增加数量”并展示库存上限提示；
    - `!isValidCartItem(item)` 时禁用勾选框与数量增减操作，仅保留“删除”。

- **验收标准（组件验收）**：
  - `AC-COMP-CartItemRow-1`：商品数量达到可用库存上限时禁用“增加数量”并展示库存上限提示。
  - `AC-COMP-CartItemRow-2`：商品数量为 1 时禁用“减少数量”。
  - `AC-COMP-CartItemRow-3`：行处于提交中态（`pending === true`）时禁用“删除”。
  - `AC-COMP-CartItemRow-4`：商品单价为非法格式字符串时行小计安全降级展示 `"--"` 且组件不崩溃。
  - `AC-COMP-CartItemRow-5`：商品处于失效态（已下架或可用库存为 0）时禁用勾选框与数量增减操作，仅保留“删除”可用。

#### 3.3.3 `InvalidCartSection.vue`（`src/pages/cart/components/InvalidCartSection.vue`，失效商品区组件）

- **Props**：

  | 属性名  | 类型                     | 必填 / 默认值 | 说明                               |
  | :------ | :----------------------- | :------------ | :--------------------------------- |
  | `items` | `readonly CartItemDTO[]` | 必填          | 失效商品列表（已下架或库存为 0）。 |

- **Events / Emits**：

  | 事件名      | 载荷类型               | 触发时机                                                         |
  | :---------- | :--------------------- | :--------------------------------------------------------------- |
  | `remove`    | `{ skuId: string }`    | 用户点击某失效商品的“删除”按钮时触发。                           |
  | `clear-all` | `{ skuIds: string[] }` | 用户点击“清空失效商品”按钮时触发，载荷为当前全部失效项 `skuId`。 |

- **Slots / Expose**：无

- **行为契约**：
  - 展示失效商品清单及对应原因标签（经 `getInvalidReasonLabel` 映射：`OFF_SHELF` → “已下架”，`OUT_OF_STOCK` → “暂无库存”）；
  - 所有失效项勾选与数量调整均不可用，仅允许单项“删除”或“清空失效商品”。

- **验收标准（组件验收）**：
  - `AC-COMP-InvalidCartSection-1`：已下架与无货失效商品分别展示“已下架”与“暂无库存”原因标签。
  - `AC-COMP-InvalidCartSection-2`：失效商品禁用勾选框与数量调整入口。
  - `AC-COMP-InvalidCartSection-3`：点击“清空失效商品”时触发携带当前全部失效商品 `skuId` 列表的 `clear-all` 事件。

#### 3.3.4 `CartSummaryBar.vue`（`src/pages/cart/components/CartSummaryBar.vue`，底部结算栏组件）

- **Props**：

  | 属性名          | 类型         | 必填 / 默认值 | 说明                                           |
  | :-------------- | :----------- | :------------ | :--------------------------------------------- |
  | `totals`        | `CartTotals` | 必填          | 已选件数、合计金额、全选态与可结算态汇总对象。 |
  | `hasValidItems` | `boolean`    | 必填          | 当前购物车是否存在至少 1 条有效商品。          |

- **Events / Emits**：

  | 事件名              | 载荷类型  | 触发时机                                       |
  | :------------------ | :-------- | :--------------------------------------------- |
  | `toggle-select-all` | `boolean` | 用户切换“全选”复选框时触发，载荷为目标勾选态。 |
  | `checkout`          | 无        | 用户点击可用态的“去结算”按钮时触发。           |

- **Slots / Expose**：无

- **行为契约**：
  - 对外可观测语义交互入口：“全选”复选框、“去结算”按钮；
  - 实时展示 `totals.selectedCount`（已选件数）与 `totals.totalAmount`（合计金额，2 位小数）；
  - `!hasValidItems` 时禁用“全选”复选框；`!totals.canCheckout` 时禁用“去结算”按钮。

- **验收标准（组件验收）**：
  - `AC-COMP-CartSummaryBar-1`：无有效商品时禁用“全选”复选框且点击不触发 `toggle-select-all` 事件。
  - `AC-COMP-CartSummaryBar-2`：不可结算时禁用“去结算”按钮且点击不触发 `checkout` 事件。

### 3.4 类、工具方法与状态/Composables 契约

#### 3.4.1 错误类契约（`src/types/trade/cart.ts`）

| 类名              | 继承 / 构造签名                                                               | 只读属性与字段说明                                            | 使用语义                                                                                                                                              |
| :---------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CartDomainError` | `extends Error`<br>`constructor(code: CartDomainErrorCode, message?: string)` | `readonly code: 'INVALID_MONEY_FORMAT' \| 'INVALID_QUANTITY'` | 前端纯计算/领域规则遇到非法入参格式时抛出，由调用方按需兜底或上报（外部 HTTP 错误直接沿用项目 `src/http/client.ts` 既有异常约定，不在前端重复封装）。 |

- **验收标准（单元验收）**：
  - `AC-UNIT-CartDomainError-1`：构造领域错误时保留传入的错误码与消息。

#### 3.4.2 领域纯函数工具：`src/utils/cart/calculator.ts`

> 本例 `src/utils/cart/` 无桶文件，因此本文件的导出成员均为公开契约。若存在 `index.ts` 桶文件，则仅桶文件导出的成员进入本规格；仅供内部源文件使用的导出由公开成员验收覆盖。

| 公开函数                    | 签名、作用与约束                                                                                                                     | 异常处理                                                           |
| :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `isValidCartItem`           | `(item: CartItemDTO): boolean`；仅当 `status === 'ACTIVE' && availableStock > 0` 返回 `true`。                                       | 不抛异常。                                                         |
| `validateQuantity`          | `(quantity: number, availableStock: number): QuantityValidationResult`；校验正整数及库存区间。                                       | 非法时返回带 `reason` 与 `maxAllowed` 的结果。                     |
| `calculateLineSubtotal`     | `(unitPrice: MoneyString, quantity: number): MoneyString`；以整数分精度计算单行小计。                                                | 非法金额抛 `INVALID_MONEY_FORMAT`；非法数量抛 `INVALID_QUANTITY`。 |
| `calculateCartTotals`       | `(items: readonly CartItemDTO[]): CartTotals`；汇总已勾选有效商品并推导全选与结算态。                                                | 计入项金额非法时抛 `INVALID_MONEY_FORMAT`。                        |
| `addOrMergeItem`            | `(items: readonly CartItemDTO[], incoming: CartItemDTO): MergeItemsResult`；合并同 SKU 并按库存截断。                                | 非正整数数量抛 `INVALID_QUANTITY`。                                |
| `mergeGuestIntoAccountCart` | `(guestItems: readonly CartItemDTO[], accountItems: readonly CartItemDTO[]): MergeItemsResult`；按账号库存合并双方商品且不修改入参。 | 跳过非正数游客脏数据，不抛异常。                                   |

- **`isValidCartItem` 验收**：
  - `AC-UNIT-isValidCartItem-1`：在售且库存大于 0 的商品判定为有效。
  - `AC-UNIT-isValidCartItem-2`：已下架或无库存商品判定为失效。
- **`validateQuantity` 验收**：
  - `AC-UNIT-validateQuantity-1`：合法整数数量处于库存范围内时返回 `{ valid: true }`。
  - `AC-UNIT-validateQuantity-2`：目标数量小于 1 或非整数时返回 `NON_POSITIVE_INTEGER`。
  - `AC-UNIT-validateQuantity-3`：可用库存为 0 时返回 `OUT_OF_STOCK` 且 `maxAllowed` 为 `0`。
  - `AC-UNIT-validateQuantity-4`：目标数量超过可用库存时返回 `EXCEEDS_STOCK` 且 `maxAllowed` 等于当前库存。
- **`calculateLineSubtotal` 验收**：
  - `AC-UNIT-calculateLineSubtotal-1`：小数单价与数量的乘积按整数分精度返回两位小数字符串。
  - `AC-UNIT-calculateLineSubtotal-2`：金额格式非法时抛出 `code === 'INVALID_MONEY_FORMAT'` 的领域异常。
  - `AC-UNIT-calculateLineSubtotal-3`：数量非正整数时抛出 `code === 'INVALID_QUANTITY'` 的领域异常。
- **`calculateCartTotals` 验收**：
  - `AC-UNIT-calculateCartTotals-1`：多件小数单价商品汇总金额无浮点精度误差。
  - `AC-UNIT-calculateCartTotals-2`：仅已勾选且有效的商品计入结算金额与已选件数。
  - `AC-UNIT-calculateCartTotals-3`：无已勾选有效商品时不可结算。
  - `AC-UNIT-calculateCartTotals-4`：存在有效商品且全部有效商品均勾选时 `allValidSelected` 为 `true`。
  - `AC-UNIT-calculateCartTotals-5`：计入商品金额格式非法时抛出 `INVALID_MONEY_FORMAT`。
- **`addOrMergeItem` 验收**：
  - `AC-UNIT-addOrMergeItem-1`：新 SKU 商品追加至列表且不修改原列表。
  - `AC-UNIT-addOrMergeItem-2`：同 SKU 重复加购超出库存时截断并标记该 SKU。
  - `AC-UNIT-addOrMergeItem-3`：传入非正整数数量时抛出 `INVALID_QUANTITY`。
- **`mergeGuestIntoAccountCart` 验收**：
  - `AC-UNIT-mergeGuestIntoAccountCart-1`：相同 SKU 按账号库存截断且双方独有 SKU 完整保留。
  - `AC-UNIT-mergeGuestIntoAccountCart-2`：游客列表的非正数脏条目被跳过且入参不被修改。

#### 3.4.3 本地持久化工具：`src/utils/cart/guestStorage.ts`

| 公开函数         | 签名、作用与约束                                                                               | 异常处理                                                              |
| :--------------- | :--------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| `loadGuestCart`  | `(storage?: Storage): CartItemDTO[]`；读取并校验本地游客购物车。                               | 存储不可用、缓存缺失或损坏时返回 `[]`；单条损坏时保留其余合法项。     |
| `saveGuestCart`  | `(items: readonly CartItemDTO[], storage?: Storage): StorageWriteResult`；写入版本化游客快照。 | 配额不足返回 `QUOTA_EXCEEDED`；存储不可用返回 `STORAGE_UNAVAILABLE`。 |
| `clearGuestCart` | `(storage?: Storage): void`；删除本地游客缓存。                                                | 存储安全异常静默降级。                                                |

| `GUEST_CART_STORAGE_KEY` | `GUEST_CART_SCHEMA_VERSION` | 公开常量契约                         | 验收                                                              |
| :----------------------- | :-------------------------- | :----------------------------------- | :---------------------------------------------------------------- |
| `'cart:guest:v1'`        | `1`                         | 分别作为游客缓存存储键与快照版本号。 | `AC-UNIT-guestStorageConstants-1`：存储键与快照版本号保持声明值。 |

- **`loadGuestCart` 验收**：
  - `AC-UNIT-loadGuestCart-1`：缓存版本不匹配时返回空列表。
  - `AC-UNIT-loadGuestCart-2`：缓存 JSON 损坏时返回空列表。
  - `AC-UNIT-loadGuestCart-3`：缓存混入单条损坏记录时丢弃该项并保留其余合法项。
  - `AC-UNIT-loadGuestCart-4`：读取触发存储安全异常时返回空列表且不抛出原生异常。
- **`saveGuestCart` 验收**：
  - `AC-UNIT-saveGuestCart-1`：写入超出存储配额时返回 `QUOTA_EXCEEDED`。
  - `AC-UNIT-saveGuestCart-2`：本地存储不可用时返回 `STORAGE_UNAVAILABLE`。
- **`clearGuestCart` 验收**：
  - `AC-UNIT-clearGuestCart-1`：清理触发存储安全异常时静默降级。

#### 3.4.4 全局状态编排契约：`src/store/trade/cart.ts`

- **暴露状态（State）与派生（Getters）**：

  | 分类   | 名称                   | 类型             | 说明                                                |
  | :----- | :--------------------- | :--------------- | :-------------------------------------------------- |
  | State  | `items`                | `CartItemDTO[]`  | 当前购物车全量列表。                                |
  | State  | `loading`              | `boolean`        | 首次加载或登录合并同步中的加载态。                  |
  | State  | `pendingSkuIds`        | `Set<string>`    | 正在提交服务端变更的 SKU 集合。                     |
  | State  | `errorMessage`         | `string \| null` | 最近一次操作失败提示文案。                          |
  | State  | `noticeMessage`        | `string \| null` | 库存截断等非阻断提示文案。                          |
  | State  | `hasPendingGuestMerge` | `boolean`        | 登录合并失败待重试标记。                            |
  | Getter | `validItems`           | `CartItemDTO[]`  | 过滤 `isValidCartItem(item) === true` 的有效商品。  |
  | Getter | `invalidItems`         | `CartItemDTO[]`  | 过滤 `isValidCartItem(item) === false` 的失效商品。 |
  | Getter | `totals`               | `CartTotals`     | 委托 `calculateCartTotals(items)` 派生的汇总信息。  |
  | Getter | `isEmpty`              | `boolean`        | `items.length === 0`。                              |

- **暴露方法（Actions）**：

  | 方法签名                                                              | 作用与约束                                                                                                          | 异常处理与并发语义                                                                                               |
  | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------- |
  | `initCart(): Promise<void>`                                           | 初始化购物车：已登录调 `fetchCart()`；未登录调 `loadGuestCart()`。                                                  | 请求失败写入 `errorMessage`，不向组件抛未捕获拒绝。                                                              |
  | `addItem(incoming: CartItemDTO): Promise<void>`                       | 加购商品：未登录经 `addOrMergeItem` 合并并 `saveGuestCart`；已登录调 `addCartItem` 覆盖该 SKU。                     | 截断写入 `noticeMessage`；本地写入失败或请求失败写入 `errorMessage`。                                            |
  | `changeQuantity(skuId: string, nextQuantity: number): Promise<void>`  | 修改有效商品数量：先 `validateQuantity` 校验；未登录直接写本地；已登录先乐观更新再调 `updateCartItem`。             | **同 SKU 串行队列防乱序**（`REQ-5`）；请求失败回滚该 SKU 至修改前服务端确认值并写入 `errorMessage`。             |
  | `toggleItemSelected(skuId: string, selected: boolean): Promise<void>` | 切换单个有效商品勾选态（失效商品直接忽略）。                                                                        | 已登录乐观更新并调 `updateCartItem`，失败回滚原勾选态并写入 `errorMessage`。                                     |
  | `toggleSelectAll(selected: boolean): Promise<void>`                   | 批量切换所有有效商品的 `selected` 态，失效商品不受影响。                                                            | 已登录同步受影响的有效 SKU；失败回滚受影响项并写入 `errorMessage`。                                              |
  | `removeItems(skuIds: readonly string[]): Promise<void>`               | 删除指定单个或多个 SKU（支持有效与失效商品）；`skuIds` 为空时直接返回不发请求。                                     | 未登录过滤后持久化；已登录调 `removeCartItems`，失败保持原列表并写入 `errorMessage`。                            |
  | `syncOnLogin(): Promise<void>`                                        | 登录后检查 `loadGuestCart()`：非空调 `mergeCart()` 成功后 `clearGuestCart()` 并更新 `items`；为空调 `fetchCart()`。 | 截断写入 `noticeMessage`；合并失败**保留本地游客缓存**、置 `hasPendingGuestMerge = true` 并写入 `errorMessage`。 |
  | `retryMergeGuestCart(): Promise<void>`                                | `hasPendingGuestMerge === true` 时重新执行 `syncOnLogin()`。                                                        | 同 `syncOnLogin()`。                                                                                             |
  | `resetForAccountSwitch(): void`                                       | 登出或切号时清空内存 `items`、队列与提示状态，防止串号（`AC-INT-4`）。                                              | 同步纯内存重置，不触碰游客缓存，不抛异常。                                                                       |

- **验收标准（单元验收）**：
  - `AC-UNIT-useCartStore-1`：对同一 SKU 连续修改数量时按发起顺序串行提交，不会因后发请求先返回导致旧响应覆盖新数量。
  - `AC-UNIT-useCartStore-2`：登录合并游客购物车请求失败时保留本地游客缓存并置 `hasPendingGuestMerge = true`，重试成功后清空本地缓存。
  - `AC-UNIT-useCartStore-3`：初始化拉取购物车请求失败时写入 `errorMessage` 且不向外抛出未捕获异常。
  - `AC-UNIT-useCartStore-4`：对失效商品调用 `toggleItemSelected` 时直接忽略，不修改状态也不发起网络请求。
  - `AC-UNIT-useCartStore-5`：调用 `removeItems` 传入空 `skuIds` 列表时直接返回，不修改状态也不发起网络请求。
  - `AC-UNIT-useCartStore-6`：游客态本地持久化返回写入失败结果时写入 `errorMessage` 且不抛出异常。

#### 3.4.5 页面级展示工具：`src/pages/cart/utils/index.ts`

> 本例 `utils/index.ts` 是桶文件，其导出的两个函数属于公开契约，分别定义验收。

| 公开函数                | 签名、作用与约束                                                                   | 异常处理                |
| :---------------------- | :--------------------------------------------------------------------------------- | :---------------------- |
| `formatLineSubtotal`    | `(unitPrice: MoneyString, quantity: number): string`；委托公开计价函数生成行小计。 | 领域异常降级为 `"--"`。 |
| `getInvalidReasonLabel` | `(status: Exclude<CartItemStatus, 'ACTIVE'>): string`；将失效状态映射为展示标签。  | 不抛异常。              |

- **`formatLineSubtotal` 验收**：
  - `AC-UNIT-formatLineSubtotal-1`：合法单价与数量返回对应两位小数行小计。
  - `AC-UNIT-formatLineSubtotal-2`：非法单价格式时返回 `"--"`。
  - `AC-UNIT-formatLineSubtotal-3`：非正整数数量时返回 `"--"`。
- **`getInvalidReasonLabel` 验收**：
  - `AC-UNIT-getInvalidReasonLabel-1`：已下架状态返回 `"已下架"`。
  - `AC-UNIT-getInvalidReasonLabel-2`：无库存状态返回 `"暂无库存"`。

#### 3.4.6 页面级结算编排 Composable 契约：`src/pages/cart/composables/useCartCheckout.ts`

```ts
export interface UseCartCheckoutOptions {
  store: ReturnType<typeof useCartStore>
  navigateToCheckout: (payload: CheckoutNavigationPayload) => Promise<void> | void
}
```

| 方法签名                                                                                          | 作用与约束                                                                                                                                                                                                                                 | 异常处理                                                                   |
| :------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------- |
| `useCartCheckout(options: UseCartCheckoutOptions): { proceedToCheckout: () => Promise<boolean> }` | 封装购物车页结算前置拦截与载荷组装：`proceedToCheckout()` 仅在 `store.totals.canCheckout === true` 时筛选所有“已勾选且有效”商品组装 `CheckoutNavigationPayload` 并调用 `navigateToCheckout`，成功返回 `true`；不可结算时直接返回 `false`。 | 不可结算时不抛异常也不触发导航；透传 `navigateToCheckout` 抛出的路由异常。 |

- **验收标准（单元验收）**：
  - `AC-UNIT-useCartCheckout-1`：存在失效商品或未勾选商品时执行结算仅携带“已勾选且有效”商品与一致汇总金额触发导航。
  - `AC-UNIT-useCartCheckout-2`：不可结算状态下执行结算直接拦截返回 `false` 且不触发导航。
  - `AC-UNIT-useCartCheckout-3`：路由导航器 `navigateToCheckout` 抛出异常时原样透传异常，不吞错也不误返回 `true`。

## 4. 模块架构与编排

### 4.1 项目惯例依据

> 以下路径仅示范证据格式；实际任务必须替换为侦察得到的真实源码位置。

| 决策项       | 参考实现                                 | 沿用规则                               | 偏差理由 |
| :----------- | :--------------------------------------- | :------------------------------------- | :------- |
| 页面技术目录 | `src/pages/order/index.vue:1`            | 页面组件与私有工具按既有页面目录内聚。 | 无       |
| 状态编排     | `src/store/trade/order.ts:1`             | Store 统一处理请求状态与失败回滚。     | 无       |
| 公开导出     | `src/utils/trade/index.ts:1`             | 有桶文件时只通过桶文件公开成员。       | 无       |
| 测试组织     | `tests/unit/store/trade/order.spec.ts:1` | 测试路径、命名和用例组织沿用相邻模块。 | 无       |

### 4.2 模块清单与依赖拓扑

| 变更 | 文件路径                                                | 分层归属与职责                                                                                     | 向外暴露契约概览（Exports）                                                                                                                                                                       |
| :--- | :------------------------------------------------------ | :------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 新增 | `src/types/trade/cart.ts`                               | 顶层公共类型层（按域）：购物车共享数据模型与领域错误类                                             | `MoneyString`、`CartDomainErrorCode`、`CartItemStatus`、`CartItemDTO`、`GuestCartSnapshot`、`CartTotals`、`QuantityValidationResult`、`MergeItemsResult`、`StorageWriteResult`、`CartDomainError` |
| 新增 | `src/utils/cart/calculator.ts`                          | 顶层通用工具层（按域）：数量校验、合并截断、精确计价、全选/可结算推导                              | `isValidCartItem`、`validateQuantity`、`calculateLineSubtotal`、`calculateCartTotals`、`addOrMergeItem`、`mergeGuestIntoAccountCart`                                                              |
| 新增 | `src/utils/cart/guestStorage.ts`                        | 顶层通用工具层（按域）：游客购物车本地安全读写与损坏降级                                           | `GUEST_CART_STORAGE_KEY`、`GUEST_CART_SCHEMA_VERSION`、`loadGuestCart`、`saveGuestCart`、`clearGuestCart`                                                                                         |
| 新增 | `src/api/trade/cart.ts`                                 | 顶层接口声明层（按域）：既有后端购物车 HTTP API 的声明式薄绑定（如实消费，无业务逻辑）             | `fetchCart`、`addCartItem`、`updateCartItem`、`removeCartItems`、`mergeCart`                                                                                                                      |
| 新增 | `src/store/trade/cart.ts`                               | 顶层全局状态层（按域）：登录/游客双轨路由、同 SKU 串行防乱序、乐观更新与失败回滚                   | `useCartStore`（state / getters / actions）                                                                                                                                                       |
| 修改 | `src/store/account/auth.ts`                             | 顶层全局状态层（按域，复用扩展）：对外提供会话变更订阅钩子，不反向依赖业务 Store                   | 新增导出 `AuthSessionEvent`、`onAuthSessionChange`（保留既有导出不变）                                                                                                                            |
| 新增 | `src/pages/cart/types/index.ts`                         | 页面级私有类型：购物车页结算跳转载荷定义                                                           | `CheckoutNavigationPayload`                                                                                                                                                                       |
| 新增 | `src/pages/cart/utils/index.ts`                         | 页面级私有工具：行小计安全降级格式化与失效原因标签映射                                             | `formatLineSubtotal`、`getInvalidReasonLabel`                                                                                                                                                     |
| 新增 | `src/pages/cart/composables/useCartCheckout.ts`         | 页面级私有编排：结算守卫、已选有效商品提取与结算导航                                               | `UseCartCheckoutOptions`、`useCartCheckout`                                                                                                                                                       |
| 新增 | `src/pages/cart/components/CartItemRow.vue`             | 页面级私有组件：单条有效商品展示、勾选、数量步进、行小计与删除                                     | 默认导出组件 `CartItemRow`                                                                                                                                                                        |
| 新增 | `src/pages/cart/components/InvalidCartSection.vue`      | 页面级私有组件：失效商品区块展示与单项/一键清理删除                                                | 默认导出组件 `InvalidCartSection`                                                                                                                                                                 |
| 新增 | `src/pages/cart/components/CartSummaryBar.vue`          | 页面级私有组件：底部“全选”、已选件数、合计金额与“去结算”栏                                         | 默认导出组件 `CartSummaryBar`                                                                                                                                                                     |
| 新增 | `src/pages/cart/index.vue`                              | 页面级容器入口：挂载加载、状态展示与子组件/Composable 装配                                         | 默认导出页面组件                                                                                                                                                                                  |
| 修改 | `src/main.ts`                                           | 应用入口装配：订阅 `store/account/auth.ts` 会话变更并驱动 `store/trade/cart.ts` 登录合并与切号重置 | 无新增导出（内部注册 `onAuthSessionChange` 监听）                                                                                                                                                 |
| 修改 | `src/router/routes.ts`                                  | 顶层路由层：新增购物车页面路由 `/cart`                                                             | 在既有 `routes` 数组中追加 `/cart` → `src/pages/cart/index.vue`                                                                                                                                   |
| 新增 | `tests/unit/utils/cart/calculator.spec.ts`              | 计价、校验与合并公开函数单元验收                                                                   | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/unit/utils/cart/guestStorage.spec.ts`            | 游客缓存公开常量与读写函数单元验收                                                                 | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/unit/store/trade/cart.spec.ts`                   | 购物车 Store 状态与编排验收                                                                        | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/unit/store/account/auth.spec.ts`                 | 会话订阅与取消订阅验收                                                                             | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/unit/pages/cart/utils.spec.ts`                   | 页面展示工具公开函数单元验收                                                                       | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/unit/pages/cart/useCartCheckout.spec.ts`         | 页面结算编排验收                                                                                   | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/component/pages/cart/CartPage.spec.ts`           | 页面容器组合与异常交互验收                                                                         | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/component/pages/cart/CartItemRow.spec.ts`        | 商品行交互与禁用态验收                                                                             | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/component/pages/cart/InvalidCartSection.spec.ts` | 失效商品区交互验收                                                                                 | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/component/pages/cart/CartSummaryBar.spec.ts`     | 结算栏交互验收                                                                                     | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/integration/cart.spec.ts`                        | 游客恢复、登录合并、鉴权与切号隔离验收                                                             | 无生产导出                                                                                                                                                                                        |
| 新增 | `tests/e2e/cart.spec.ts`                                | 真后端购物车主干验收                                                                               | 无生产导出                                                                                                                                                                                        |

**单向依赖拓扑（实线为运行时依赖，虚线为纯类型依赖；顶层共享层严禁反向依赖 `src/pages/cart/`，严禁双向或循环依赖）**：

```mermaid
flowchart LR
  subgraph Entry["应用入口与路由（顶层）"]
    Main["src/main.ts (修改)"]
    Routes["src/router/routes.ts (修改)"]
  end

  subgraph Page["页面级技术目录 (src/pages/cart/)"]
    CartPage["index.vue"]
    CartItemRow["components/CartItemRow.vue"]
    InvalidSec["components/InvalidCartSection.vue"]
    SummaryBar["components/CartSummaryBar.vue"]
    CheckoutComp["composables/useCartCheckout.ts"]
    PageUtils["utils/index.ts"]
    PageTypes["types/index.ts"]
  end

  subgraph Store["顶层全局状态层 (src/store/)"]
    AuthStore["store/account/auth.ts (修改)"]
    CartStore["store/trade/cart.ts"]
  end

  subgraph ApiHttp["顶层接口与通信层"]
    CartApi["api/trade/cart.ts"]
    HttpClient["http/client.ts"]
  end

  subgraph Utils["顶层通用工具层 (src/utils/)"]
    Calculator["utils/cart/calculator.ts"]
    Storage["utils/cart/guestStorage.ts"]
  end

  Types["types/trade/cart.ts"]

  Main --> AuthStore
  Main --> CartStore
  Routes --> CartPage

  CartPage --> CartItemRow
  CartPage --> InvalidSec
  CartPage --> SummaryBar
  CartPage --> CheckoutComp
  CartPage --> CartStore

  CartItemRow --> PageUtils
  CartItemRow --> Calculator
  InvalidSec --> PageUtils
  PageUtils --> Calculator
  CheckoutComp --> CartStore
  CheckoutComp --> Calculator
  CheckoutComp -.-> PageTypes

  CartStore --> AuthStore
  CartStore --> CartApi
  CartStore --> Calculator
  CartStore --> Storage

  CartApi --> HttpClient

  CartPage -.-> Types
  PageTypes -.-> Types
  CartStore -.-> Types
  CartApi -.-> Types
  Calculator -.-> Types
  Storage -.-> Types
```

### 4.3 模块调用与核心流转

#### `FLOW-1`：登录成功自动合并游客购物车（含截断提示与失败重试）

```mermaid
sequenceDiagram
  participant Auth as store/account/auth
  participant Main as main.ts
  participant Store as store/trade/cart
  participant Storage as utils/cart/guestStorage
  participant Api as api/trade/cart
  participant Page as pages/cart/index.vue

  Auth->>Main: 发出 LOGIN_SUCCESS
  Main->>Store: syncOnLogin()
  Store->>Storage: loadGuestCart()
  Storage-->>Store: guestItems

  alt guestItems 非空（存在游客商品）
    Store->>Api: mergeCart({ items })
    alt 合并成功
      Api-->>Store: MergeItemsResult (items, clampedSkuIds)
      Store->>Storage: clearGuestCart()
      Store-->>Page: 覆写 items，若 clampedSkuIds 非空写入 noticeMessage
    else 请求失败
      Api--xStore: 失败响应（由 http/client 统一抛出）
      Note over Store,Storage: 保留本地游客缓存，不调用 clearGuestCart
      Store-->>Page: hasPendingGuestMerge = true，写入 errorMessage
      Page->>Store: 用户点击“重试同步”触发 retryMergeGuestCart()
    end
  else guestItems 为空
    Store->>Api: fetchCart()
    Api-->>Store: CartItemDTO[]
    Store-->>Page: 覆写 items
  end
```

#### `FLOW-2`：有效商品修改数量（校验、并发防乱序、401 续期重放与失败回滚）

```mermaid
sequenceDiagram
  participant Row as CartItemRow.vue
  participant Page as pages/cart/index.vue
  participant Store as store/trade/cart
  participant Calc as utils/cart/calculator
  participant Storage as utils/cart/guestStorage
  participant Api as api/trade/cart
  participant Http as http/client

  Row->>Page: emit change-quantity({ skuId, quantity })
  Page->>Store: changeQuantity(skuId, quantity)
  Store->>Calc: validateQuantity(quantity, availableStock)

  alt 校验非法
    Calc-->>Store: { valid: false, reason, maxAllowed }
    Note over Store: 直接中止，不改状态也不发请求
  else 校验合法
    Calc-->>Store: { valid: true }
    alt 未登录（游客态）
      Store->>Storage: saveGuestCart(items)
      Storage-->>Store: StorageWriteResult（失败则写入 errorMessage）
    else 已登录（账号态）
      Note over Store: 进入同 skuId 串行队列，记录 confirmedQty 并乐观更新 items
      Store->>Api: updateCartItem(skuId, { quantity })
      Api->>Http: PATCH /api/cart/items/:skuId
      opt 返回 401 且 refreshToken 有效
        Http->>Http: 自动刷新令牌并重放原 PATCH 请求
      end
      alt 请求成功
        Http-->>Api: 200 CartItemDTO
        Api-->>Store: 服务端确认 CartItemDTO
        Store-->>Page: 覆盖该项并释放该 skuId 队列下一任务
      else 请求失败
        Api--xStore: 失败响应（由 http/client 统一抛出）
        Store-->>Page: 回滚数量至 confirmedQty 并写入 errorMessage
      end
    end
  end
```

#### `FLOW-3`：单选 / 全选联动与去结算

```mermaid
sequenceDiagram
  participant Row as CartItemRow.vue
  participant Bar as CartSummaryBar.vue
  participant Page as pages/cart/index.vue
  participant Checkout as useCartCheckout
  participant Store as store/trade/cart
  participant Calc as utils/cart/calculator
  participant Router as Router

  alt 单选有效商品
    Row->>Page: emit toggle-select({ skuId, selected })
    Page->>Store: toggleItemSelected(skuId, selected)
  else 切换全选
    Bar->>Page: emit toggle-select-all(selected)
    Page->>Store: toggleSelectAll(selected)
  end

  Note over Store: 游客态写 guestStorage，登录态调 api/trade/cart.updateCartItem（失败回滚）
  Store->>Calc: calculateCartTotals(items)
  Calc-->>Store: CartTotals (selectedCount, totalAmount, allValidSelected, canCheckout)
  Store-->>Bar: 同步刷新已选件数、合计金额、全选态与“去结算”禁用态

  Bar->>Page: emit checkout
  Page->>Checkout: proceedToCheckout()
  opt store.totals.canCheckout === true
    Checkout->>Router: navigateToCheckout(CheckoutNavigationPayload)
  end
```

#### `FLOW-4`：登出与切换账号数据隔离

```mermaid
sequenceDiagram
  participant Auth as store/account/auth
  participant Main as main.ts
  participant Store as store/trade/cart
  participant Api as api/trade/cart

  alt 退出登录
    Auth->>Main: 发出 LOGOUT
    Main->>Store: resetForAccountSwitch()
    Note over Store: 清空内存 items、串行队列与提示态，不触碰游客缓存
  else 切换另一账号
    Auth->>Main: 发出 ACCOUNT_SWITCHED
    Main->>Store: resetForAccountSwitch()
    Main->>Store: syncOnLogin()
    Store->>Api: 合并或拉取新账号购物车
    Api-->>Store: 新账号 CartItemDTO[]
  end
```

## 5. 验收标准

> 以下仅节选四条示范汇总表格式；完整 AC 已内聚在对应需求、组件与公开成员的条款处。实际交付时「对应测试」列由 `AC-* → 测试文件:行号` 映射回填。

| 编号                         | 层级        | 可观测断言                                                                                       | 对应测试                                            |
| ---------------------------- | ----------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `AC-UNIT-validateQuantity-1` | unit        | 合法整数数量处于库存范围内时返回 `{ valid: true }`。                                             | `tests/unit/utils/cart/calculator.spec.ts:12`       |
| `AC-COMP-CartItemRow-2`      | component   | 商品数量为 1 时禁用“减少数量”。                                                                  | `tests/component/pages/cart/CartItemRow.spec.ts:25` |
| `AC-INT-2`                   | integration | 游客态加购商品后登录账号，本地游客商品自动合并至账号购物车且本地游客缓存被清空。                 | `tests/integration/cart.spec.ts:44`                 |
| `AC-E2E-1`                   | e2e         | 登录真实系统后将商品加入购物车、调整数量并点击“去结算”，结算确认页展示一致的商品清单与应付总额。 | `tests/e2e/cart.spec.ts:18`                         |

## 6. 未决问题

- [x] 无（示例：访谈问题已清零，TechSpec 已冻结）。

## 7. 变更记录（Delta Spec，验收返工用）

### `FB-1`（v1 → v2）

- **用户反馈原文**：无库存的商品还可以勾选或改数量吗？原规则没有说明。
- **分类**：规格修订
- **原因**：用户指出无库存时原规则未说明可否勾选，需明确边界。

#### MODIFIED Requirements

##### Requirement: `REQ-2` 有效商品数量边界

- `REQ-2`：有效商品的数量恒为正整数且满足 `1 <= quantity <= availableStock`；`availableStock === 0` 时一律按失效商品处理，不可勾选、不可调整数量且不计入结算。
- `AC-UNIT-validateQuantity-3`：可用库存为 0 时返回 `OUT_OF_STOCK` 且 `maxAllowed` 为 `0`。
- `AC-UNIT-isValidCartItem-2`：已下架或无库存商品判定为失效。
- `AC-COMP-CartItemRow-5`：商品处于失效态（已下架或可用库存为 0）时禁用勾选框与数量增减操作，仅保留“删除”可用。

### 7.1 本轮影响集

| `affected_AC`                                                                      | `affected_files`                                                                                                                | `affected_tests`                                                                                                                                               | 推导依据                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AC-UNIT-validateQuantity-3`、`AC-COMP-CartItemRow-5`、`AC-UNIT-isValidCartItem-2` | `src/utils/cart/calculator.ts`、`src/pages/cart/components/CartItemRow.vue`、`src/pages/cart/components/InvalidCartSection.vue` | `tests/unit/utils/cart/calculator.spec.ts:48`、`tests/component/pages/cart/CartItemRow.spec.ts:63`、`tests/component/pages/cart/InvalidCartSection.spec.ts:15` | 改 `REQ-2` → 改动 `validateQuantity`/`isValidCartItem` → 直接依赖的 `CartItemRow` 与 `InvalidCartSection` 进入影响集；其余 AC 沿用上次全绿基线。 |

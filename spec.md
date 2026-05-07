---
title: B端后台管理系统设计规范（AI Coding 可读版）
version: 1.0.0
updated: 2026-04-22
language: zh-CN
format: markdown
scope:
  - design-tokens
  - component-library
  - chart-library
  - page-templates
  - figma-pagination
reference-systems:
  - Ant Design
  - TDesign
  - Material Design 3
platform:
  - web
  - desktop-admin
theme-modes:
  - light
  - dark
token-prefix: adm
---

# 1. 文档定位

本规范用于生成 B 端后台管理系统的设计令牌（Design Tokens）、组件库、图表库、页面模板与 Figma 页面结构。
本规范面向以下角色：

- 设计师：用于建立统一视觉语言和 Figma 资产。
- 前端开发：用于生成 token、主题、组件样式和页面模板。
- AI coding 工具：用于按统一命名和结构自动生成组件库与模板代码。

本规范参考 Ant Design、TDesign、Material Design 3 的方法论，但不做逐项复刻；目标是形成一套更适合企业级中后台、信息密度较高、可扩展、可主题化的系统。

# 2. 规范术语

- **必须**：不可省略，生成器必须实现。
- **建议**：强烈推荐，除非有充分业务理由。
- **可选**：按项目实际情况启用。
- **禁止**：不允许出现在基础设计系统中。

# 3. 设计目标

## 3.1 中后台设计原则

1. **效率优先**：支持高频检索、批量操作、快速反馈。
2. **信息清晰**：强调层级、状态、数据对比和结果反馈。
3. **一致性**：相同语义必须使用相同组件、颜色和交互模式。
4. **高密度可读**：支持桌面端多信息并列，但不牺牲可读性。
5. **可信与可审计**：状态、时间、操作者、日志必须可追踪。
6. **可扩展**：支持浅色/深色、品牌换肤、业务模块扩展。
7. **可生成**：Token、组件、模板、Figma 页面均要有清晰命名和层级。

## 3.2 典型业务特征

中后台系统通常具备以下界面特征，生成器应内建支持：

- 大量表格、筛选器、表单和详情页。
- 指标卡、图表、转化分析、告警和审批流。
- 多状态对象：启用、停用、草稿、待审核、已发布、异常。
- 批量操作：导入、导出、批量编辑、批量审核。
- 长流程表单：创建、配置、发布、审批。

# 4. 输出约束（给 AI coding 工具）

## 4.1 输出物清单

生成器必须输出以下内容：

1. Token 源文件（JSON/YAML）
2. CSS Variables 或等价主题变量
3. 组件基础样式与状态
4. 图表主题与图表组件母版
5. 页面模板
6. Figma 变量与页面映射说明
7. 文档站或 Storybook 元数据（建议）

## 4.2 推荐目录结构

```text
design-system/
  tokens/
    ref.color.json
    ref.space.json
    ref.typography.json
    sys.light.json
    sys.dark.json
    comp.button.json
    comp.input.json
    comp.table.json
    comp.card.json
    chart.json
    biz.optional.json
  themes/
    light.css
    dark.css
  components/
    action/
    navigation/
    input/
    display/
    feedback/
    overlay/
    charts/
    patterns/
  templates/
    workbench/
    list/
    card/
    form/
    detail/
    analysis/
  figma/
    page-map.md
```

## 4.3 生成规则

1. 组件样式 **必须优先读取 token**，禁止在组件内部硬编码业务颜色。
2. 浅色和深色主题 **必须共用相同 token path**，只切换值，不切换命名。
3. Figma 变量名、JSON token path、CSS 变量名 **必须可相互映射**。
4. 所有组件 **必须具备完整状态**：默认、悬停、激活、焦点、禁用；必要时增加 loading、error、selected。
5. 页面模板 **必须由页面骨架 + 模式组件 + 基础组件** 组合生成。
6. 图表 **必须支持 loading / empty / error** 三态。

# 5. Token 分层体系

## 5.1 Token 层级

| 层级 | 前缀 | 说明 | 示例 | 是否直接给业务使用 |
| --- | --- | --- | --- | --- |
| Reference Token | ref | 原始色板、字号、间距、圆角等基础值 | ref.color.blue.600 | 否 |
| Semantic Token | sys | 跨组件共享的语义变量 | sys.color.text.primary | 是 |
| Component Token | comp | 组件级变量，基于 sys 派生 | comp.button.filled.bg.default | 是 |
| Chart Token | chart | 图表主题、坐标轴、图例、颜色板 | chart.axis.label.color | 是 |
| Business Token | biz | 业务扩展变量，非基础库核心 | biz.approval.status.pending.bg | 可选 |

## 5.2 命名总规则

### 5.2.1 JSON / YAML Token Path

统一采用点路径命名：

```text
ref.color.blue.600
sys.color.text.primary
comp.button.filled.bg.default
chart.palette.categorical.01
biz.approval.status.pending.bg
```

### 5.2.2 CSS Variables

统一采用 kebab-case，并保留系统前缀 `adm`：

```text
--adm-ref-color-blue-600
--adm-sys-color-text-primary
--adm-comp-button-filled-bg-default
--adm-chart-palette-categorical-01
```

### 5.2.3 Figma Variables

统一采用 `/` 分层命名，Collection 与 Modes 分离：

```text
Collection: ADM / Semantic
Modes: Light, Dark

Color/Text/Primary
Color/Bg/Page
Comp/Button/Filled/Bg/Default
Chart/Palette/Categorical/01
```

## 5.3 命名语法

### 5.3.1 语法模板

- 引用层：`ref.{category}.{name}.{scale}`
- 语义层：`sys.{category}.{role}.{name}`
- 组件层：`comp.{component}.{variant}.{property}.{state}`
- 尺寸类组件 token：`comp.{component}.size.{size}.{property}`
- 图表层：`chart.{part}.{property}.{state}` 或 `chart.palette.{type}.{index}`

### 5.3.2 允许的短词

仅允许以下缩写：

- `bg` = background
- `fg` = foreground
- `text`
- `border`
- `radius`
- `shadow`
- `space`
- `size`
- `z`
- `x`, `y`
- `md`, `lg`, `xl`

### 5.3.3 禁止项

1. 禁止在语义 token 中使用十六进制颜色名，如 `sys.color.blue.600`
2. 禁止在 component token 中夹带业务语义，如 `comp.button.approval-pass.green`
3. 禁止同一语义出现多个别名，如 `primaryText` 与 `text.primary`
4. 禁止在 token 路径中混用大小写、下划线和缩写歧义

## 5.4 映射示例

| 设计语义 | JSON Token | CSS Variable | Figma Variable |
| --- | --- | --- | --- |
| 页面背景 | sys.color.bg.page | --adm-sys-color-bg-page | Color/Bg/Page |
| 主文本 | sys.color.text.primary | --adm-sys-color-text-primary | Color/Text/Primary |
| 主按钮默认背景 | comp.button.filled.bg.default | --adm-comp-button-filled-bg-default | Comp/Button/Filled/Bg/Default |
| 默认表格行高 | comp.table.row.height.default | --adm-comp-table-row-height-default | Comp/Table/Row/Height/Default |
| 图表分类色 01 | chart.palette.categorical.01 | --adm-chart-palette-categorical-01 | Chart/Palette/Categorical/01 |

# 6. 基础设计系统

## 6.1 色彩体系

### 6.1.1 品牌色板（Reference）

| Scale | Value |
| --- | --- |
| 50 | #EAF3FF |
| 100 | #D5E8FF |
| 200 | #ADCFFF |
| 300 | #84B5FF |
| 400 | #5A9BFF |
| 500 | #2F81F7 |
| 600 | #1668DC |
| 700 | #1251B5 |
| 800 | #103F8C |
| 900 | #0E3069 |


### 6.1.2 中性色板（Reference）

| Scale | Value |
| --- | --- |
| 0 | #FFFFFF |
| 50 | #FAFBFC |
| 100 | #F5F7FA |
| 200 | #EEF2F6 |
| 300 | #E1E7EF |
| 400 | #C7D0DD |
| 500 | #A8B3C5 |
| 600 | #7E8BA0 |
| 700 | #5B6677 |
| 800 | #3A4352 |
| 900 | #1F2633 |
| 1000 | #0F141A |


### 6.1.3 功能色板（Reference）

#### Success

| Scale | Value |
| --- | --- |
| 100 | #E8F8EF |
| 200 | #B7EAC9 |
| 300 | #84D9A3 |
| 400 | #4FC27A |
| 500 | #34A853 |
| 600 | #1F8F46 |
| 700 | #16713A |


#### Warning

| Scale | Value |
| --- | --- |
| 100 | #FFF7E8 |
| 200 | #FFE4B5 |
| 300 | #FFC97A |
| 400 | #FFAD3F |
| 500 | #FA8C16 |
| 600 | #D46B08 |
| 700 | #AD4E00 |


#### Error

| Scale | Value |
| --- | --- |
| 100 | #FFF1F0 |
| 200 | #FFC9C6 |
| 300 | #FF9F9B |
| 400 | #FF7875 |
| 500 | #F04438 |
| 600 | #D92D20 |
| 700 | #B42318 |


### 6.1.4 图表分类色板（Reference）

| Index | Value |
| --- | --- |
| 01 | #1668DC |
| 02 | #13C2C2 |
| 03 | #1F8F46 |
| 04 | #A0D911 |
| 05 | #FAAD14 |
| 06 | #D46B08 |
| 07 | #D9363E |
| 08 | #EB2F96 |
| 09 | #722ED1 |
| 10 | #2F54EB |
| 11 | #36CFC9 |
| 12 | #8C8C8C |


### 6.1.5 语义色（必须支持 Light / Dark）

| Token | Light | Dark | 说明 |
| --- | --- | --- | --- |
| sys.color.bg.page | #F5F7FA | #0F1115 | 页面底色 |
| sys.color.bg.container | #FFFFFF | #171A21 | 卡片/面板底色 |
| sys.color.bg.secondary | #FAFBFC | #1F232B | 次级容器 |
| sys.color.bg.disabled | #F2F3F5 | #2A2F3A | 禁用背景 |
| sys.color.bg.mask | rgba(15,20,26,0.45) | rgba(0,0,0,0.60) | 遮罩 |
| sys.color.text.primary | rgba(15,20,26,0.88) | rgba(255,255,255,0.92) | 主文本 |
| sys.color.text.secondary | rgba(15,20,26,0.68) | rgba(255,255,255,0.72) | 次文本 |
| sys.color.text.tertiary | rgba(15,20,26,0.48) | rgba(255,255,255,0.52) | 辅助文本 |
| sys.color.text.inverse | #FFFFFF | #FFFFFF | 反色文本 |
| sys.color.border.default | #D9E0EA | #303542 | 默认边框 |
| sys.color.border.secondary | #EAF0F6 | #242A35 | 弱边框 |
| sys.color.border.strong | #C7D0DD | #434B5A | 强调边框 |
| sys.color.brand.primary | #1668DC | #5A9BFF | 品牌主色 |
| sys.color.info.default | #1668DC | #84B5FF | 信息色 |
| sys.color.success.default | #1F8F46 | #4FC27A | 成功色 |
| sys.color.warning.default | #D46B08 | #FFAD3F | 警告色 |
| sys.color.error.default | #D92D20 | #FF7875 | 错误色 |
| sys.color.link.default | #1668DC | #84B5FF | 链接色 |
| sys.color.focus.ring | rgba(22,104,220,0.24) | rgba(90,155,255,0.36) | 焦点环 |

### 6.1.6 色彩使用规则

1. `sys.color.brand.primary` 仅用于主操作、焦点、链接和关键强调。
2. 文本层级必须使用 `text.primary / secondary / tertiary`，禁止直接使用中性色值。
3. 容器层级必须使用 `bg.page / bg.container / bg.secondary`。
4. 危险操作必须使用 `sys.color.error.default`，禁止主色和危险色混用。
5. 成功、警告、错误状态必须同时体现在 **颜色 + 图标/文案**，不得只依赖颜色。
6. 深色模式下必须优先保证对比度，禁止简单反相。

## 6.2 间距体系

### 6.2.1 基准

- 采用 **4px 基础尺度**。
- 采用 **8px 节奏** 组织主要区块。
- 组件内部以 4 / 8 / 12 / 16 为主；页面区块以 16 / 24 / 32 为主。

### 6.2.2 间距 Token（Reference）

| Token | Value | 说明 |
| --- | --- | --- |
| 0 | 0px | 无间距 |
| 1 | 2px | 极小修正 |
| 2 | 4px | 图标与文本微间距 |
| 3 | 8px | 控件内部、行内元素 |
| 4 | 12px | 表单项内部、工具栏 |
| 5 | 16px | 卡片默认内边距、模块内间距 |
| 6 | 20px | 表单分组、摘要区 |
| 7 | 24px | 页面主模块间距 |
| 8 | 32px | 大区块分隔 |
| 9 | 40px | 大标题与内容区 |
| 10 | 48px | 首屏留白 |
| 11 | 64px | 页面级大留白 |


### 6.2.3 布局建议值（Semantic）

| Token | Value | 说明 |
| --- | --- | --- |
| sys.space.page.padding | 24px | 页面主内容内边距 |
| sys.space.section.gap | 24px | 页面主模块间距 |
| sys.space.card.padding | 16px | 默认卡片内边距 |
| sys.space.card.padding.lg | 24px | 大卡片内边距 |
| sys.space.toolbar.gap | 12px | 工具栏按钮间距 |
| sys.space.form.item.gapY | 20px | 表单项纵向间距 |
| sys.space.form.label.gap | 8px | 标签与控件间距 |
| sys.space.table.cell.paddingX | 12px | 表格单元格横向内边距 |
| sys.space.table.cell.paddingY | 10px | 表格单元格纵向内边距 |

## 6.3 栅格与布局

### 6.3.1 栅格规则

1. Web 中后台统一采用 **24 栅格**。
2. 页面主体默认采用 **流式布局**，而不是固定宽度展示页布局。
3. 页面最小工作宽度建议 **1280px**。
4. 卡片、表格、图表容器采用 24 栅格下的组合分栏：`24 / 12+12 / 16+8 / 8+8+8 / 6+6+6+6`。
5. Notebook 窄屏下必须允许二级区块折行。

### 6.3.2 断点

| Token | Value | 说明 |
| --- | --- | --- |
| sys.breakpoint.xs | 480px | 超小屏 |
| sys.breakpoint.sm | 576px | 小屏 |
| sys.breakpoint.md | 768px | 平板 |
| sys.breakpoint.lg | 992px | 笔记本 |
| sys.breakpoint.xl | 1200px | 桌面 |
| sys.breakpoint.xxl | 1600px | 大屏 |


### 6.3.3 结构尺寸

| Token | Value | 说明 |
| --- | --- | --- |
| sys.size.topbar.height | 56px | 顶栏高度 |
| sys.size.sidebar.width | 224px | 侧边栏展开宽度 |
| sys.size.sidebar.width.collapsed | 64px | 侧边栏收起宽度 |
| sys.size.toolbar.height | 48px | 表格/筛选工具栏高度 |
| sys.size.control.height.sm | 28px | 小控件 |
| sys.size.control.height.md | 32px | 默认控件 |
| sys.size.control.height.lg | 40px | 大控件 |

## 6.4 字体体系

### 6.4.1 字体族

```text
sys.font.family.base = Inter, PingFang SC, HarmonyOS Sans SC, Helvetica Neue, Arial, sans-serif
sys.font.family.mono = SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, monospace
```

### 6.4.2 字体 Token

| Token | 字号 | 行高 | 字重 | 场景 |
| --- | --- | --- | --- | --- |
| display-lg | 32px | 40px | 600 | 大屏首页主标题 |
| heading-xl | 24px | 32px | 600 | 页面标题 |
| heading-lg | 20px | 28px | 600 | 区块标题 |
| heading-md | 16px | 24px | 600 | 卡片标题/表单分组标题 |
| title-sm | 14px | 22px | 600 | 字段标题/小标题 |
| body-md | 14px | 22px | 400 | 正文默认 |
| body-sm | 12px | 20px | 400 | 次级正文 |
| label-md | 13px | 20px | 500 | 控件标签 |
| caption | 12px | 18px | 400 | 辅助说明 |
| mono-sm | 12px | 20px | 400 | 编码、ID、数值 |

### 6.4.3 文字规则

1. 默认正文必须使用 `body-md`。
2. 表格、表单、筛选器默认文字大小建议为 `14px`。
3. 辅助说明和次级信息建议使用 `12px`。
4. 页面标题不超过两级：`heading-xl` 和 `heading-lg`。
5. 数值型 KPI 建议使用 `heading-lg` 或 `display-lg`，并启用等宽数字。

## 6.5 圆角、边框、阴影

### 6.5.1 圆角

| Token | Value | 说明 |
| --- | --- | --- |
| none | 0px | 直角结构 |
| xs | 2px | 细微圆角 |
| sm | 4px | 输入框/标签 |
| md | 6px | 按钮/卡片小圆角 |
| lg | 8px | 弹层/卡片默认 |
| xl | 12px | 大卡片/抽屉 |
| 2xl | 16px | 展示型容器 |
| full | 999px | 胶囊/圆形 |


### 6.5.2 阴影

| Token | Value | 说明 |
| --- | --- | --- |
| 1 | 0 1px 2px rgba(15,20,26,0.06), 0 1px 1px rgba(15,20,26,0.04) | 轻微悬浮 |
| 2 | 0 4px 12px rgba(15,20,26,0.08) | 卡片抬升 |
| 3 | 0 8px 24px rgba(15,20,26,0.12) | 弹层 |
| 4 | 0 12px 32px rgba(15,20,26,0.16) | 模态框/高级浮层 |

### 6.5.3 边框与描边

```text
sys.border.width.default = 1px
sys.border.width.strong = 2px
sys.border.style.default = solid
```

规则：

1. 输入框、选择器、标签类组件默认使用 `radius.sm`。
2. 卡片和弹层默认使用 `radius.lg`。
3. 阴影只用于层级提升，不用于表达状态。
4. 交互态优先使用边框、填充和焦点环，而非加深阴影。

## 6.6 动效、透明度、层级

### 6.6.1 动效

| Token | Value | 说明 |
| --- | --- | --- |
| sys.motion.duration.fast | 120ms | 轻量反馈 |
| sys.motion.duration.normal | 200ms | 控件切换 |
| sys.motion.duration.slow | 280ms | 弹层/抽屉 |
| sys.motion.easing.standard | cubic-bezier(0.2, 0, 0, 1) | 标准缓动 |
| sys.motion.easing.emphasized | cubic-bezier(0.2, 0, 0, 1.2) | 强调进入 |


### 6.6.2 层级

| Token | Value | 说明 |
| --- | --- | --- |
| sys.z.base | 1 | 普通内容 |
| sys.z.dropdown | 1000 | 下拉菜单 |
| sys.z.sticky | 1020 | 吸顶工具栏 |
| sys.z.drawer | 1100 | 抽屉 |
| sys.z.modal | 1200 | 模态框 |
| sys.z.notification | 1300 | 全局通知 |
| sys.z.tooltip | 1400 | 提示浮层 |

## 6.7 图标规范

1. 默认图标尺寸：`16px`
2. 强调图标尺寸：`20px`
3. 大型功能图标尺寸：`24px`
4. 图标描边建议：`1.5px ~ 2px`
5. 同一页面内不得混用线性图标和面性图标风格
6. 图标 token 示例：

```text
sys.icon.size.sm = 14px
sys.icon.size.md = 16px
sys.icon.size.lg = 20px
sys.icon.stroke.width = 1.75px
```

# 7. 组件体系

## 7.1 组件分类总表

| 分类 | 核心组件 | 说明 |
| --- | --- | --- |
| 动作类 | Button, IconButton, DropdownButton, SegmentedControl | 触发主要操作、次要操作和批量操作 |
| 导航类 | TopNav, SideNav, Breadcrumb, Tabs, Pagination, Steps | 全局导航、局部导航、路径定位 |
| 输入类 | Input, SearchInput, Textarea, Select, MultiSelect, Cascader, TreeSelect, DatePicker, RangePicker, TimePicker, Checkbox, Radio, Switch, Slider, Upload | 数据录入与筛选 |
| 展示类 | Card, Statistic, Table, ProTable, List, Descriptions, Tag, Badge, Avatar, Timeline, Tree | 展示信息、状态和集合 |
| 反馈类 | Alert, Message, Notification, Modal, Drawer, Popconfirm, Result, Skeleton, Spin, Progress | 系统反馈和引导 |
| 浮层类 | Tooltip, Popover, Dropdown, ContextMenu | 补充说明和轻操作 |
| 图表类 | ChartCard, ChartPanel, ChartEmpty, Legend, Tooltip, InsightBlock | 数据可视化容器与交互 |
| 业务模式类 | QueryFilter, TableToolbar, BatchActionBar, StatusTag, ApprovalTimeline, SideDetailPanel, KPIBoard | 中后台高频业务模式 |


## 7.2 组件状态矩阵

| 组件类型 | 必备状态 | 可选状态 |
| --- | --- | --- |
| 按钮/动作控件 | default, hover, active, focus, disabled, loading | selected, danger |
| 输入控件 | default, hover, focus, filled, disabled, readonly, error | warning, success |
| 选择控件 | default, hover, selected, checked, disabled | indeterminate |
| 表格/列表 | default, hover, selected, loading, empty, error | expanded, drag |
| 弹层/反馈 | enter, visible, exit, hidden | stacked |


## 7.3 核心组件 Token 示例

| Token | Value | 说明 |
| --- | --- | --- |
| comp.button.size.sm.height | 28px | 小按钮高度 |
| comp.button.size.md.height | 32px | 默认按钮高度 |
| comp.button.size.lg.height | 40px | 大按钮高度 |
| comp.button.size.md.paddingX | 12px | 按钮横向内边距 |
| comp.input.size.md.height | 32px | 默认输入框高度 |
| comp.input.radius | {sys.radius.sm} | 输入框圆角 |
| comp.table.row.height.compact | 36px | 紧凑表格行高 |
| comp.table.row.height.default | 44px | 默认表格行高 |
| comp.table.row.height.comfortable | 52px | 舒适表格行高 |
| comp.table.cell.paddingX | 12px | 表格单元格横向留白 |
| comp.card.padding.md | 16px | 默认卡片内边距 |
| comp.card.padding.lg | 24px | 大卡片内边距 |
| comp.modal.width.md | 640px | 默认模态框宽度 |
| comp.drawer.width.md | 480px | 默认抽屉宽度 |
| comp.tabs.item.height | 40px | 标签页项高度 |
| comp.tag.size.md.height | 24px | 标签默认高度 |

## 7.4 核心组件设计规则

### 7.4.1 Button

- 变体：`filled / outlined / text / link / danger / ghost`
- 尺寸：`sm / md / lg`
- 必备状态：`default / hover / active / focus / disabled / loading`
- 主按钮在同一操作组中必须唯一。
- 危险按钮必须与普通按钮显著区分，不得用品牌色替代。

推荐 token：

```text
comp.button.filled.bg.default
comp.button.filled.bg.hover
comp.button.filled.text.default
comp.button.outlined.border.default
comp.button.text.bg.hover
comp.button.focus.ring
comp.button.size.md.height
comp.button.size.md.paddingX
```

### 7.4.2 Input / Select / DatePicker

- 输入类控件高度必须统一。
- 筛选器内优先使用 `md`。
- 只读态与禁用态必须区分。
- 错误态必须包含颜色、图标或提示文案。

推荐 token：

```text
comp.input.bg.default
comp.input.border.default
comp.input.border.focus
comp.input.border.error
comp.input.placeholder.color
comp.input.text.color
comp.input.size.md.height
```

### 7.4.3 Table / ProTable

- 必须支持：排序、筛选、固定列、行选择、空态、加载态。
- 默认行高：`44px`
- 紧凑模式：`36px`
- 舒适模式：`52px`
- 行内操作建议使用文字按钮或图标按钮，不建议堆叠超过 3 个主要操作。
- 表头、筛选区、批量工具栏必须形成层级分组。

推荐 token：

```text
comp.table.header.bg
comp.table.header.text.color
comp.table.row.bg.hover
comp.table.row.bg.selected
comp.table.row.height.default
comp.table.cell.paddingX
comp.table.border.color
comp.table.toolbar.height
```

### 7.4.4 Card

- 卡片用于容器封装，默认圆角 `8px`。
- 卡片头部支持标题、说明、右侧操作。
- 卡片内容区必须与头部分隔清晰。
- KPI 卡和图表卡可作为独立变体。

推荐 token：

```text
comp.card.bg
comp.card.border.color
comp.card.radius
comp.card.shadow
comp.card.padding.md
comp.card.header.height
```

### 7.4.5 Modal / Drawer

- Modal 用于中断式确认和短流程编辑。
- Drawer 用于不中断上下文的复杂编辑、详情查看。
- 必须支持标题、关闭、主要操作、次级操作和滚动区域。
- 长表单优先使用 Drawer，而不是过高的 Modal。

### 7.4.6 Tag / Badge / StatusTag

- 状态标签必须使用语义色，而不是任意装饰色。
- 推荐状态集合：`default / processing / success / warning / error / disabled`
- StatusTag 应作为业务模式组件输出，并通过 `biz` token 扩展文本映射。

# 8. 图表设计系统

## 8.1 图表总原则

1. 图表必须服务于决策，不为装饰而使用。
2. 同一页面内相同语义必须使用相同颜色映射。
3. 图表标题必须说明观察对象；必要时补充时间范围和筛选条件。
4. 图表必须支持 Tooltip，Tooltip 中的指标名、单位、时间格式必须统一。
5. 图表必须具备 `loading / empty / error` 三态。
6. 图表与卡片的默认组合形式为 `ChartCard`。
7. 每个图表必须支持导出图片或查看原始数据（至少一种）。
8. 多图对比页面建议使用统一时间筛选条。

## 8.2 图表样式规范

| Token | 建议值 | 说明 |
| --- | --- | --- |
| chart.title.font.size | 16px | 图表标题 |
| chart.subtitle.font.size | 12px | 图表副标题 |
| chart.axis.label.font.size | 12px | 坐标轴标签 |
| chart.axis.label.color | {sys.color.text.secondary} | 坐标轴文字 |
| chart.axis.line.color | {sys.color.border.default} | 坐标轴线 |
| chart.grid.line.color | {sys.color.border.secondary} | 网格线 |
| chart.legend.item.text.color | {sys.color.text.secondary} | 图例文字 |
| chart.tooltip.bg | {sys.color.bg.container} | Tooltip 背景 |
| chart.tooltip.border.color | {sys.color.border.default} | Tooltip 边框 |
| chart.annotation.target.line.color | {sys.color.error.default} | 目标线 |
| chart.annotation.reference.line.color | {sys.color.warning.default} | 参考线 |


## 8.3 图表交互规范

1. Hover：高亮当前数据元素，其余元素可弱化。
2. Legend Filter：系列数 >= 3 时建议支持。
3. Brush / Zoom：长时间序列或高密度点图建议支持。
4. Drill-down：treemap、sunburst、tree、org 等层级图建议支持。
5. Linked Highlight：分析页多图联动建议支持，但默认关闭。
6. 图表点击行为必须可预期；若点击可跳转，必须提供 hover affordance。

## 8.4 图表使用阈值

| 图表类型 | 阈值规则 |
| --- | --- |
| 饼图/环图 | 分类数必须 <= 6；超过 6 必须改用条形图或 treemap |
| 柱/条图 | 单图类目数建议 <= 20；超过 20 必须支持滚动、分页或切换为分组视图 |
| 分组/堆叠图 | 系列数建议 <= 6；超过 6 必须提供图例过滤 |
| 雷达图 | 维度数建议 3-8；不允许超过 10 |
| 热力图 | 单图单元格数量建议 <= 400；超过后优先聚合 |
| 散点/气泡 | 点数 > 1000 时建议启用聚合、透明度或抽样 |
| 词云 | 词条数建议 20-80；必须提供原始明细入口 |
| 组织图/树图 | 默认只展开 2-3 级；更深层级使用折叠 |
| 地图 | 点位数量 > 1000 时必须使用聚合/cluster |
| 所有图表 | 必须提供 loading / empty / error 三态，且 tooltip 必须可读 |


## 8.5 图表组件清单（50 个通用图表）

> 说明：以下 50 个图表均纳入设计系统图表库；其中 1~34 为统计类与分析类核心图表，35~50 为关系、流程、地理与高级模式图表。

| No. | 图表名称 | 组件名 | 类型 | 基础数据结构 | 推荐场景 |
| --- | --- | --- | --- | --- | --- |
| 1 | 折线图 | LineChart | 趋势 | date, value[, series] | 时间序列趋势、监控曲线、同比环比 |
| 2 | 平滑折线图 | SmoothLineChart | 趋势 | date, value[, series] | 趋势表达优先于精确拐点 |
| 3 | 面积图 | AreaChart | 趋势 | date, value[, series] | 强调累计规模或波动范围 |
| 4 | 堆叠面积图 | StackedAreaChart | 趋势/组成 | date, category, value | 整体趋势与组成随时间变化 |
| 5 | 柱状图 | ColumnChart | 对比 | category, value[, series] | 离散类别对比 |
| 6 | 堆叠柱状图 | StackedColumnChart | 对比/组成 | category, series, value | 总量+构成同时表达 |
| 7 | 分组柱状图 | GroupedColumnChart | 对比 | category, series, value | 多个系列横向比较 |
| 8 | 条形图 | BarChart | 对比 | category, value[, series] | 类目名称较长的排序对比 |
| 9 | 堆叠条形图 | StackedBarChart | 对比/组成 | category, series, value | 横向总量与构成 |
| 10 | 分组条形图 | GroupedBarChart | 对比 | category, series, value | 长文本标签下的多系列对比 |
| 11 | 双向条形图 | BidirectionalBarChart | 对比 | category, value_left, value_right | 男女、计划/实际等镜像对比 |
| 12 | 区间柱状图 | RangeColumnChart | 区间 | category, min, max | 价格区间、误差区间、范围对比 |
| 13 | 双轴图 | DualAxisChart | 趋势/对比 | x, y1, y2 | 量与率同屏分析 |
| 14 | 组合图 | ComboLineColumnChart | 趋势/对比 | x, barValue, lineValue | 柱线混合表达达成与趋势 |
| 15 | 饼图 | PieChart | 占比 | category, value | 少量分类占比 |
| 16 | 环形图 | DonutChart | 占比 | category, value[, total] | 占比+中心总数 |
| 17 | 玫瑰图 | RoseChart | 占比/排序 | category, value | 排序感更强的占比表达 |
| 18 | 漏斗图 | FunnelChart | 转化 | stage, value | 转化流程分析 |
| 19 | 瀑布图 | WaterfallChart | 增减 | step, delta | 利润拆解、预算变化 |
| 20 | 雷达图 | RadarChart | 多维评估 | metric, value[, entity] | 能力画像、指标雷达 |
| 21 | 散点图 | ScatterPlot | 相关性 | x, y[, series] | 相关关系、离群点 |
| 22 | 气泡图 | BubbleChart | 相关性/规模 | x, y, size[, series] | 三维指标比较 |
| 23 | 热力图 | Heatmap | 密度/矩阵 | x, y, value | 时段热度、二维矩阵强度 |
| 24 | 日历热力图 | CalendarHeatmap | 趋势/密度 | date, value | 每日活跃、打卡、告警密度 |
| 25 | 矩形树图 | Treemap | 层级/占比 | path, value | 层级结构占比 |
| 26 | 旭日图 | SunburstChart | 层级/占比 | path, value | 多层级占比结构 |
| 27 | 词云 | WordCloud | 文本 | text, weight | 评论关键词、主题热度 |
| 28 | 直方图 | Histogram | 分布 | value | 数值分布、区间频次 |
| 29 | 箱线图 | BoxPlot | 分布 | category, min, q1, median, q3, max | 离散度、异常值 |
| 30 | 小提琴图 | ViolinPlot | 分布 | category, value | 对比分布形态 |
| 31 | 子弹图 | BulletChart | 目标达成 | metric, actual, target[, ranges] | 目标、阈值、实际对比 |
| 32 | 仪表盘 | GaugeChart | 进度/健康度 | value[, min, max] | 单指标健康度 |
| 33 | 径向条形图 | RadialBarChart | 排名/进度 | category, value | 少量条目的环形排序 |
| 34 | 进度环图 | ProgressRingChart | 进度 | value[, total] | 小组件进度展示 |
| 35 | 桑基图 | SankeyDiagram | 流向 | source, target, value | 渠道流转、路径流向 |
| 36 | 网络关系图 | NetworkGraph | 关系 | nodes, edges | 关系网络、依赖网络 |
| 37 | 树图 | TreeDiagram | 层级 | nodes | 分类树、权限树 |
| 38 | 缩进树 | IndentedTree | 层级 | nodes | 文件树、菜单树 |
| 39 | 组织架构图 | OrgChart | 关系/层级 | nodes | 组织层级、人岗关系 |
| 40 | 思维导图 | MindMap | 关系/梳理 | nodes | 主题拆解、方案脑图 |
| 41 | 流程图 | Flowchart | 流程 | nodes, edges | 审批流、业务流 |
| 42 | 甘特图 | GanttChart | 计划 | task, start, end[, progress] | 项目排期、资源计划 |
| 43 | 时间轴 | TimelineChart | 事件 | time, event[, type] | 事件记录、版本演进 |
| 44 | 区间条形图 | RangeBarChart | 计划/排班 | category, start, end | 排班、时段分布 |
| 45 | 火花线 | Sparkline | 迷你趋势 | x, y | 卡片内微趋势 |
| 46 | 坡度图 | SlopeChart | 对比 | category, start, end | 前后两期变化对比 |
| 47 | 排名变化图 | BumpChart | 排名 | time, category, rank | 榜单排名变化 |
| 48 | 河流图 | StreamGraph | 组成趋势 | time, series, value | 多主题随时间波动 |
| 49 | 区域填色地图 | ChoroplethMap | 地理 | region, value | 区域销售、区域风险 |
| 50 | 标记点地图 | PointMap | 地理 | lng, lat[, value] | 门店分布、设备定位 |

## 8.6 图表分组建议

### A. 趋势与对比（核心）

- LineChart
- SmoothLineChart
- AreaChart
- StackedAreaChart
- ColumnChart
- StackedColumnChart
- GroupedColumnChart
- BarChart
- StackedBarChart
- GroupedBarChart
- BidirectionalBarChart
- RangeColumnChart
- DualAxisChart
- ComboLineColumnChart

### B. 占比与结构（核心）

- PieChart
- DonutChart
- RoseChart
- FunnelChart
- WaterfallChart
- Treemap
- SunburstChart
- RadarChart
- WordCloud
- Heatmap

### C. 分布与统计（核心）

- ScatterPlot
- BubbleChart
- Histogram
- BoxPlot
- ViolinPlot
- BulletChart
- GaugeChart
- RadialBarChart
- ProgressRingChart
- CalendarHeatmap

### D. 计划与事件（高频）

- GanttChart
- TimelineChart
- RangeBarChart
- Sparkline
- SlopeChart
- BumpChart
- StreamGraph

### E. 关系、流程、组织（业务高频）

- SankeyDiagram
- NetworkGraph
- TreeDiagram
- IndentedTree
- OrgChart
- MindMap
- Flowchart

### F. 地理图表（按业务启用）

- ChoroplethMap
- PointMap

## 8.7 图表容器规范（ChartCard）

```text
ChartCard
  - Header
    - Title
    - Subtitle (optional)
    - Actions (download/filter/fullscreen)
  - Summary Metric (optional)
  - ChartCanvas
  - Footer Note / Insight (optional)
```

默认尺寸建议：

| 场景 | 推荐高度 | 说明 |
| --- | --- | --- |
| Tiny / 卡片迷你趋势 | 48~80px | 用于 KPI 卡内 |
| 标准图表卡 | 240~320px | 工作台、列表分析区 |
| 分析页主图 | 320~420px | 复杂趋势与比较 |
| 全屏分析 | 480~640px | 深度分析、地图、关系图 |

# 9. 页面模板规范

## 9.1 工作台页面（DashboardWorkbench）


目标：汇总指标、待办、告警、趋势和快捷入口。
标准结构：
1. PageHeader：标题、时间筛选、主要操作。
2. KPI 区：4~6 个指标卡片，支持同比/环比和迷你趋势。
3. 主分析区：16/8 或 12/12 布局；左侧主图表，右侧待办/告警。
4. 次分析区：表格、动态、任务进度、快捷入口。
5. 页面底部：最近活动、帮助文档、操作日志。
推荐骨架：
[PageHeader]
[KPI x4]
[Chart 16][Todo/Alert 8]
[Table 16][Activity 8]
默认间距：页面 24，模块 24，卡片内 16。



页面必须包含以下模式组件：

- KPIBoard
- ChartCard
- TodoList / AlertList
- QuickEntry
- ActivityTimeline

## 9.2 标准列表页（StandardListPage）


目标：高频检索、筛选、批量处理、表格查看。
标准结构：
1. PageHeader：标题、返回、主要操作。
2. QueryFilter：基础筛选 + 展开高级筛选。
3. TableToolbar：批量操作、列设置、刷新、导出。
4. DataTable：支持排序、筛选、固定列、行选择、行内操作。
5. Pagination：位于表格下方右侧。
推荐骨架：
[PageHeader]
[QueryFilter]
[Toolbar]
[Table]
[Pagination]
默认规则：筛选区与表格必须分层；批量操作只在勾选后出现。



列表页必须支持以下能力：

- 基础筛选 + 高级筛选
- 行选择 + 批量操作
- 列设置 + 刷新 + 导出
- 空态 / 加载态 / 错误态
- 行内操作与详情入口分离

## 9.3 卡片页（CardListPage）


目标：以卡片方式浏览对象集合，如应用、商品、客户、模板。
标准结构：
1. PageHeader。
2. FilterBar：搜索、标签筛选、排序切换、视图切换。
3. CardGrid：3 列/4 列响应式网格。
4. Pagination 或 InfiniteScroll。
单卡结构：
[Cover/Icon]
[Title + StatusTag]
[Meta]
[Metrics]
[Primary/Secondary Actions]
默认规则：卡片高度应一致；操作区固定在底部；状态优先级高于描述。



卡片页推荐布局：

- Desktop：4 列
- Notebook：3 列
- Narrow：2 列
- 极窄屏：1 列

## 9.4 表单页（FormPage）


目标：创建、编辑、配置。
标准结构：
1. PageHeader：标题、返回、说明。
2. FormSection：按信息分组，每组使用 Card/Section 容器。
3. StickyFooter：取消、保存草稿、提交。
4. 长表单必须提供分段导航或步骤条。
推荐骨架：
[PageHeader]
[Section A]
[Section B]
[Section C]
[StickyFooter]
默认规则：单列优先，复杂字段再采用双列；标签宽度统一；必填项前置提示。



表单设计必须遵循：

1. 字段按业务语义分组。
2. 复杂表单优先分段，而不是单页堆叠。
3. 必填、建议、风险提示必须就近呈现。
4. 提交区必须固定在底部或始终可见。

## 9.5 详情页（DetailPage）


目标：展示对象概况、状态、明细和日志。
标准结构：
1. SummaryHeader：标题、状态、主要操作、次级操作。
2. OverviewCards：关键指标摘要。
3. Tabs：概览、明细、日志、附件、操作记录。
4. SidePanel（可选）：流程状态、审批节点、负责人信息。
默认规则：摘要信息优先呈现；历史记录使用时间轴；长文本提供折叠。



## 9.6 分析页（AnalysisPage）


目标：承载多图联动、筛选和洞察说明。
标准结构：
1. 顶部筛选条。
2. 指标摘要条。
3. 图表矩阵（12/12、8/16 或 16/8）。
4. InsightBlock：指标解读、异常说明、建议动作。
默认规则：同一页内图表颜色语义必须一致；支持图例过滤和联动高亮。



## 9.7 主从分栏页（MasterDetailPage）


目标：在列表和详情之间快速切换，适合工单、审批、消息等。
标准结构：
[Master List 10~12 cols][Detail Pane 12~14 cols]
左侧：列表、筛选、分组、批量操作。
右侧：详情、时间轴、附件、审批流。
默认规则：左右区域均可独立滚动；右侧详情支持抽屉化。


# 10. Figma 分页与组件组织

## 10.1 文件命名

```text
ADM Design System / Web / v1.0
```

## 10.2 页面命名规则

- 页面名统一使用：`{序号}-{类别}-{主题}`
- 组件页使用：`10-Comp-Action`
- 模板页使用：`30-Template-Workbench`
- 废弃页统一归档到：`90-Archive`

## 10.3 Figma 页面清单

| Page | 内容 |
| --- | --- |
| 00-README | 文件说明、更新日志、发布规则、组件使用约定 |
| 01-Tokens-Color | 原始色板、语义色、状态色、图表色、浅深模式 |
| 02-Tokens-Typography | 字重、字号、行高、字体族、数字排版 |
| 03-Tokens-Space-Grid | 间距尺度、24 栅格、断点、布局容器 |
| 04-Tokens-Radius-Shadow-Motion | 圆角、阴影、透明度、动效时长与曲线 |
| 05-Tokens-Icon | 图标尺寸、描边规范、图标网格 |
| 10-Comp-Action | Button、IconButton、DropdownButton、Segmented |
| 11-Comp-Navigation | TopNav、SideNav、Breadcrumb、Tabs、Pagination、Steps |
| 12-Comp-Input | Input、Textarea、Search、Select、DatePicker、Checkbox、Radio、Switch |
| 13-Comp-DataDisplay | Card、Statistic、Tag、Badge、Descriptions、List、Tree、Timeline |
| 14-Comp-Table | Table、ProTable、列设置、批量工具栏、空态、加载态 |
| 15-Comp-Feedback | Alert、Message、Notification、Result、Progress、Skeleton、Spin |
| 16-Comp-Overlay | Tooltip、Popover、Dropdown、Modal、Drawer、Popconfirm |
| 17-Comp-Charts | 图表容器、图例、Tooltip、50 个图表母版 |
| 20-Patterns-SearchFilter | QueryFilter、AdvancedFilter、QuickFilter、BatchActionBar |
| 21-Patterns-Table | 列表页模式、主从分栏、表格工具栏、行内编辑 |
| 22-Patterns-Form | 基础表单、分步表单、抽屉表单、只读详情 |
| 23-Patterns-Card | 卡片列表、指标卡、资源卡、操作卡 |
| 30-Template-Workbench | 工作台模板 |
| 31-Template-List | 列表页模板 |
| 32-Template-Card | 卡片页模板 |
| 33-Template-Form | 表单页模板 |
| 34-Template-Detail | 详情页模板 |
| 35-Template-Analysis | 分析页模板 |
| 90-Archive | 历史版本、废弃组件、待迁移组件 |

## 10.4 组件页内部结构

每个组件页必须至少包含以下分区：

1. `Overview`：组件说明、使用场景、禁止场景
2. `Anatomy`：结构拆解
3. `Variants`：变体
4. `Sizes`：尺寸
5. `States`：状态
6. `Specs`：间距、圆角、字号、颜色
7. `Examples`：典型业务示例

## 10.5 Figma 组件命名规则

### 10.5.1 基础组件

```text
Button/Primary/MD/Default
Button/Primary/MD/Hover
Input/Text/MD/Default
Input/Text/MD/Focus
Table/Standard/Default
Card/KPI/Default
```

### 10.5.2 图表母版

```text
Chart/Line/Default
Chart/Bar/Stacked
Chart/Funnel/Default
Chart/OrgChart/Default
Chart/Map/Point/Default
```

### 10.5.3 页面模板 Frame

```text
Template/Workbench/Default
Template/List/Standard
Template/Card/Grid
Template/Form/Create
Template/Detail/Tab
```

## 10.6 Figma Variable Collections 建议

```text
ADM / Ref
ADM / Semantic
ADM / Component
ADM / Chart
```

模式建议：

- `ADM / Semantic`：Light、Dark
- `ADM / Component`：Light、Dark（或使用语义 token 继承）
- `ADM / Chart`：Light、Dark

# 11. 业务模式组件（推荐纳入组件库）

## 11.1 QueryFilter

用于列表页顶部筛选，包含：

- 基础筛选项
- 展开/收起高级筛选
- 查询 / 重置
- 保存筛选方案（可选）

推荐 token：

```text
comp.query-filter.bg
comp.query-filter.padding
comp.query-filter.row.gap
comp.query-filter.action.gap
```

## 11.2 TableToolbar

用于列表页的工具栏，包含：

- 批量操作
- 列设置
- 刷新
- 导出
- 视图切换

## 11.3 KPIBoard

用于工作台和分析页的指标摘要板，包含：

- 指标值
- 单位
- 同比/环比
- 迷你趋势
- 异常提示

## 11.4 StatusTag

用于统一业务状态表达，基础状态建议：

- default
- processing
- success
- warning
- error
- offline
- draft

## 11.5 SideDetailPanel

用于主从布局和列表侧滑详情，包含：

- 基础摘要
- 时间轴
- 关联对象
- 操作记录
- 快捷操作

# 12. 无障碍与可用性规则

1. 颜色对比必须满足基础可读性要求，尤其是文本、标签和状态色。
2. 所有可点击元素必须有焦点态。
3. Tooltip 不是唯一信息承载方式；关键信息必须直接可见。
4. 图表必须提供原始数据查看能力或导出能力。
5. 表单报错必须定位到字段级，并支持顶部汇总提示。
6. 空态必须包含原因、建议动作和主要入口。

# 13. 实施约束

## 13.1 组件实现约束

1. 组件必须支持主题切换。
2. 组件必须优先消费 semantic token，再由 component token 覆盖。
3. 禁止在组件内部写死 `#1677ff`、`#fff` 等具体值，除非来自 token 编译结果。
4. 组件 props 命名建议：

```text
variant
size
status
disabled
loading
selected
readOnly
```

## 13.2 页面实现约束

1. 页面模板必须是可组合的，不得把业务逻辑硬编码进通用模板。
2. 列表页、工作台、卡片页、表单页必须作为首批模板交付。
3. 页面骨架必须先输出布局容器，再填充业务组件。
4. 工作台和分析页中，图表卡应支持统一标题区和工具区。

# 14. 验收清单

## 14.1 Token 验收

- [ ] ref / sys / comp / chart 分层完整
- [ ] Light / Dark 共用相同 path
- [ ] JSON / CSS / Figma 命名可映射
- [ ] 颜色、间距、字体、圆角、阴影、层级齐全

## 14.2 组件库验收

- [ ] 动作、导航、输入、展示、反馈、浮层组件齐全
- [ ] Button / Input / Table / Card / Modal / Drawer / Tabs 有完整状态
- [ ] QueryFilter / TableToolbar / KPIBoard / StatusTag / SideDetailPanel 已产出

## 14.3 图表库验收

- [ ] 50 个通用图表已定义
- [ ] 图表主题 token 已定义
- [ ] 图表交互规则已定义
- [ ] 图表三态已定义

## 14.4 模板验收

- [ ] 工作台模板
- [ ] 列表页模板
- [ ] 卡片页模板
- [ ] 表单页模板
- [ ] 详情页模板
- [ ] 分析页模板
- [ ] 主从分栏模板

## 14.5 Figma 验收

- [ ] 页面已按 token / component / pattern / template 分页
- [ ] 组件命名统一
- [ ] Variables collections 已规划
- [ ] 50 个图表母版已收纳到图表页

# 15. 附录：Token 示例

## 15.1 JSON 示例

```json
{
  "ref": {
    "color": {
      "blue": {
        "600": "#1668DC"
      },
      "gray": {
        "100": "#F5F7FA",
        "400": "#C7D0DD",
        "900": "#1F2633"
      }
    },
    "space": {
      "5": "16px",
      "7": "24px"
    },
    "radius": {
      "sm": "4px",
      "lg": "8px"
    }
  },
  "sys": {
    "color": {
      "brand": {
        "primary": "{ref.color.blue.600}"
      },
      "bg": {
        "page": "{ref.color.gray.100}"
      },
      "text": {
        "primary": "rgba(15,20,26,0.88)"
      },
      "border": {
        "default": "{ref.color.gray.400}"
      }
    },
    "space": {
      "page": {
        "padding": "{ref.space.7}"
      },
      "card": {
        "padding": "{ref.space.5}"
      }
    },
    "radius": {
      "container": "{ref.radius.lg}"
    }
  },
  "comp": {
    "button": {
      "filled": {
        "bg": {
          "default": "{sys.color.brand.primary}",
          "hover": "#1251B5"
        },
        "text": {
          "default": "#FFFFFF"
        }
      },
      "size": {
        "md": {
          "height": "32px",
          "paddingX": "12px"
        }
      }
    },
    "table": {
      "row": {
        "height": {
          "default": "44px"
        }
      }
    }
  },
  "chart": {
    "palette": {
      "categorical": {
        "01": "#1668DC",
        "02": "#13C2C2",
        "03": "#1F8F46"
      }
    },
    "axis": {
      "label": {
        "color": "{sys.color.text.secondary}",
        "fontSize": "12px"
      }
    }
  }
}
```

## 15.2 CSS Variables 输出示例

```css
:root {
  --adm-sys-color-bg-page: #F5F7FA;
  --adm-sys-color-text-primary: rgba(15, 20, 26, 0.88);
  --adm-sys-color-border-default: #D9E0EA;
  --adm-comp-button-filled-bg-default: #1668DC;
  --adm-comp-button-size-md-height: 32px;
  --adm-comp-table-row-height-default: 44px;
  --adm-chart-palette-categorical-01: #1668DC;
}

[data-theme="dark"] {
  --adm-sys-color-bg-page: #0F1115;
  --adm-sys-color-text-primary: rgba(255, 255, 255, 0.92);
  --adm-sys-color-border-default: #303542;
  --adm-comp-button-filled-bg-default: #5A9BFF;
}
```

## 15.3 Figma 变量映射示例

```text
JSON: sys.color.text.primary
CSS : --adm-sys-color-text-primary
Figma: Collection=ADM / Semantic, Variable=Color/Text/Primary
```

# 16. 结论

这份规范可直接作为 AI coding 工具的输入文档，用于生成：

- 设计令牌变量库
- Web 中后台组件库
- 图表组件库（50 个通用图表）
- 列表页、工作台、卡片页、表单页等模板
- Figma 页面与变量结构

后续若进入落地阶段，建议按以下顺序实施：

1. 先产出 `ref + sys + chart` token
2. 再产出 Button / Input / Table / Card / Modal / Drawer / Tabs
3. 再产出 QueryFilter / TableToolbar / KPIBoard 等模式组件
4. 最后产出页面模板与 Figma 资产同步规则

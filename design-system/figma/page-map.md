# ADM Design System Figma Scaffold

目标文件：
- URL: `https://www.figma.com/design/fNc5We8GRaM9yFwC7xTLkf/Untitled?node-id=0-1&t=KnJu3VNXdMPNoLjh-1`
- 推荐文件名: `ADM Design System / Web / v1.0`

说明：
- 这份清单由 [B端后台管理系统设计规范_AI-Coding版.md](C:\Users\18673\Downloads\B端后台管理系统设计规范_AI-Coding版.md) 提取。
- 当前会话里的 Figma MCP 可以读取元数据、截图、设计上下文，但没有“向普通 design 文件写入页面 / Variables / Components”的接口。
- 因此这里先落地成可执行的 Figma 页面、变量集合和组件命名清单，后续只要有写入型 Figma 工具，就可以直接按这份清单生成。

## Variable Collections

```text
ADM / Ref
ADM / Semantic
ADM / Component
ADM / Chart
```

Modes:
- `ADM / Semantic`: `Light`, `Dark`
- `ADM / Component`: `Light`, `Dark`
- `ADM / Chart`: `Light`, `Dark`

推荐变量命名：
- `Color/Text/Primary`
- `Color/Bg/Page`
- `Comp/Button/Filled/Bg/Default`
- `Chart/Palette/Categorical/01`

对应 token 前缀：
- CSS: `--adm-*`
- JSON path: `ref.*`, `sys.*`, `comp.*`, `chart.*`

## Page Map

```text
00-README
01-Tokens-Color
02-Tokens-Typography
03-Tokens-Space-Grid
04-Tokens-Radius-Shadow-Motion
05-Tokens-Icon
10-Comp-Action
11-Comp-Navigation
12-Comp-Input
13-Comp-DataDisplay
14-Comp-Table
15-Comp-Feedback
16-Comp-Overlay
17-Comp-Charts
20-Patterns-SearchFilter
21-Patterns-Table
22-Patterns-Form
23-Patterns-Card
30-Template-Workbench
31-Template-List
32-Template-Card
33-Template-Form
34-Template-Detail
35-Template-Analysis
90-Archive
```

## Component Library Inventory

### 10-Comp-Action
- `Button`
- `IconButton`
- `DropdownButton`
- `SegmentedControl`

### 11-Comp-Navigation
- `TopNav`
- `SideNav`
- `Breadcrumb`
- `Tabs`
- `Pagination`
- `Steps`

### 12-Comp-Input
- `Input`
- `SearchInput`
- `Textarea`
- `Select`
- `MultiSelect`
- `Cascader`
- `TreeSelect`
- `DatePicker`
- `RangePicker`
- `TimePicker`
- `Checkbox`
- `Radio`
- `Switch`
- `Slider`
- `Upload`

### 13-Comp-DataDisplay
- `Card`
- `Statistic`
- `List`
- `Descriptions`
- `Tag`
- `Badge`
- `Avatar`
- `Timeline`
- `Tree`

### 14-Comp-Table
- `Table`
- `ProTable`
- `ColumnSettings`
- `BatchActionBar`
- `TableEmpty`
- `TableLoading`

### 15-Comp-Feedback
- `Alert`
- `Message`
- `Notification`
- `Result`
- `Progress`
- `Skeleton`
- `Spin`

### 16-Comp-Overlay
- `Tooltip`
- `Popover`
- `Dropdown`
- `Modal`
- `Drawer`
- `Popconfirm`

### 17-Comp-Charts
- `ChartCard`
- `ChartLegend`
- `ChartTooltip`
- `50` 个图表母版

## Patterns

### 20-Patterns-SearchFilter
- `QueryFilter`
- `AdvancedFilter`
- `QuickFilter`
- `BatchActionBar`

### 21-Patterns-Table
- 标准列表页模式
- 主从分栏模式
- 表格工具栏
- 行内编辑

### 22-Patterns-Form
- 基础表单
- 分步表单
- 抽屉表单
- 只读详情表单

### 23-Patterns-Card
- 卡片列表
- 指标卡
- 资源卡
- 操作卡

## Templates

### 30-Template-Workbench
- `Template/Workbench/Default`

### 31-Template-List
- `Template/List/Standard`

### 32-Template-Card
- `Template/Card/Grid`

### 33-Template-Form
- `Template/Form/Create`

### 34-Template-Detail
- `Template/Detail/Tab`

### 35-Template-Analysis
- 分析页模板

## Naming Conventions

基础组件：

```text
Button/Primary/MD/Default
Button/Primary/MD/Hover
Input/Text/MD/Default
Input/Text/MD/Focus
Table/Standard/Default
Card/KPI/Default
```

图表母版：

```text
Chart/Line/Default
Chart/Bar/Stacked
Chart/Funnel/Default
Chart/OrgChart/Default
Chart/Map/Point/Default
```

页面模板：

```text
Template/Workbench/Default
Template/List/Standard
Template/Card/Grid
Template/Form/Create
Template/Detail/Tab
```

## Chart Categories

趋势与对比：
- `LineChart`
- `SmoothLineChart`
- `AreaChart`
- `StackedAreaChart`
- `ColumnChart`
- `StackedColumnChart`
- `GroupedColumnChart`
- `BarChart`
- `StackedBarChart`
- `GroupedBarChart`
- `BidirectionalBarChart`
- `RangeColumnChart`
- `DualAxisChart`
- `ComboLineColumnChart`

占比与结构：
- `PieChart`
- `DonutChart`
- `RoseChart`
- `FunnelChart`
- `WaterfallChart`
- `Treemap`
- `SunburstChart`
- `RadarChart`
- `WordCloud`
- `Heatmap`

分布与统计：
- `ScatterPlot`
- `BubbleChart`
- `Histogram`
- `BoxPlot`
- `ViolinPlot`
- `BulletChart`
- `GaugeChart`
- `RadialBarChart`
- `ProgressRingChart`
- `CalendarHeatmap`

计划与事件：
- `GanttChart`
- `TimelineChart`
- `RangeBarChart`
- `Sparkline`
- `SlopeChart`
- `BumpChart`
- `StreamGraph`

关系与流程：
- `SankeyDiagram`
- `NetworkGraph`
- `TreeDiagram`
- `IndentedTree`
- `OrgChart`
- `MindMap`
- `Flowchart`

地理图表：
- `ChoroplethMap`
- `PointMap`

## Build Order

1. `ref + sys + chart` tokens
2. `Button / Input / Table / Card / Modal / Drawer / Tabs`
3. `QueryFilter / TableToolbar / KPIBoard / StatusTag / SideDetailPanel`
4. 页面模板与组件落位

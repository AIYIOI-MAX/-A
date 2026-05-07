# Account Operations Wireframe

## Desktop Overview

```text
+----------------------------------------------------------------------------------+
| Hero                                                                             |
| Title | description | scope chips | methodology button                           |
+----------------------------------------------------------------------------------+
| Toolbar                                                                          |
| Date range picker | quick presets | type | module | account | reset | reload    |
+----------------------------------------------------------------------------------+
| Note: frequency limitation / refresh error                                       |
+----------------------------------------------------------------------------------+
| Overview                                                                         |
| [Window Start] [Window End] [Window Decision]                                    |
| [Active Plans] [New Plans] [Offline Plans] [Net Change] [Online Materials] [CPL]|
+-----------------------------------------------+----------------------------------+
| Trend & Window Change                         | End Snapshot                     |
| 14-day table                                  | active-plan summary              |
|                                               | survival distribution            |
+-----------------------------------------------+----------------------------------+
| Workbench                                                                         |
| Account table                                          | Recent new plan watchlist |
+----------------------------------------------------------------------------------+
```

## Account Drawer

```text
+-------------------------------- Drawer ------------------------------------------+
| Breadcrumbs: Account                                                             |
| Summary cards                                                                    |
| Trend table                                                                      |
| Key events                                                                       |
| Plan pools: online | new | offline                                               |
+----------------------------------------------------------------------------------+
```

## Plan Drawer

```text
+-------------------------------- Drawer ------------------------------------------+
| Breadcrumbs: Account > Plan                                                      |
| Summary cards                                                                    |
| Comparison cards + launch window / recent window                                 |
| Material age distribution                                                        |
| Trend table                                                                      |
| Material table                                                                   |
| Material launch impact cards                                                     |
+----------------------------------------------------------------------------------+
```

## Material Drawer

```text
+-------------------------------- Drawer ------------------------------------------+
| Breadcrumbs: Account > Plan > Material                                           |
| Summary cards                                                                    |
| Pre/post comparison windows                                                      |
| Delta cards                                                                      |
| Trend table                                                                      |
+----------------------------------------------------------------------------------+
```

## Mobile 390

```text
+-----------------------------+
| Hero                        |
| Chips wrap to multiple rows |
+-----------------------------+
| Toolbar                     |
| Date range                  |
| Quick presets               |
| Type                        |
| Module                      |
| Account                     |
| Reset / Reload              |
+-----------------------------+
| KPI cards stacked           |
| Trend section               |
| Snapshot section            |
| Workbench stacked           |
+-----------------------------+
| Drawer becomes full screen  |
| Header actions stack        |
| Tables keep horizontal scroll|
+-----------------------------+
```

## Layout Rules

- Keep overview and workbench in the same route.
- Top-level filters never auto-open a drawer.
- Account, plan, and material details always open on the right on desktop and full-screen on mobile.
- Detail hierarchy is single-stack only: `account -> plan -> material`.
- Methodology lives outside the main content body and opens in its own drawer.

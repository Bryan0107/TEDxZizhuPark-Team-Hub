# 文案与术语约定（Copy & Terminology Glossary）

> 适用于 Team Hub 全部界面（中英文）与对外材料；修改术语前请先更新本表。

## 1. 角色与组织

| 概念 | 中文统一写法 | English | 避免使用 |
|---|---|---|---|
| 组织管理方 | 团队管理组 | Team Management Group | 核心管理团队、管理组、官方 |
| 系统管理员角色 | 管理员 | Admin | 超级管理员、超管 |
| 团队负责人 | 团队组长 | Team Lead | 组长（界面标签可简写，正文用全称） |
| 普通成员 | 普通成员 | Member | 成员（作为角色名时） |
| 开放麦评审 | 评委 | Judge | 评审老师 |
| 开放麦外部评委 | 开放麦评委 | Open Mic Judge | 特邀评审 |

## 2. 产品模块

| 概念 | 中文统一写法 | English | 说明 |
|---|---|---|---|
| 系统名称 | TEDxZizhuPark Team Hub | TEDxZizhuPark Team Hub | 简称 Team Hub |
| 开放麦 | 开放麦 | Open Mic | 不写作「开放麦克风」 |
| 签到表 / 名单 | 学生名单 / 签到 | Student roster / Check-in | 现场纸质表称「签到表」 |
| 活动环节 | 活动环节 / 批次 | Session / Batch | 统一格式「第1批 · 9:50 签到」 |
| 评分标准 | 评分标准 | Scoring rubric | 版本号 v1、v2… |
| 讲者库 | 2027 年讲者库 | 2027 speaker pool | 「2027 讲者库」仅作简称 |
| 月报 | 月度报告（月报） | Monthly report | 首次出现写全称 |
| 积分 | 积分 | Points | 不写作「分数」 |
| 年度大会 | 年度大会（第 10 届） | Annual conference (10th) | 届次与纪念馆口径：已核验 9 届（2018—2026），2027 为第 10 届 |

## 3. 状态与交互

- 活动状态：`draft` 筹备中 / Draft，`open` 进行中 / Live，`closed` 已结束 / Closed。
- 签到状态：已签到 / Checked in；未签到 / Not yet；现场代签 / Manual check-in。
- 评分状态：未评分 / Not scored；草稿 / Draft；已提交 / Submitted。
- 操作按钮：中文用动词短语（保存草稿、提交评分、确认签到、撤销签到）；英文用 Title Case（Save draft、Submit score、Confirm check-in）。
- 错误提示：说明「发生了什么 + 下一步怎么做」，不暴露技术报错原文；网络类错误统一提示检查网络后重试。
- 双语要求：导航、页面标题、按钮、状态、空状态、错误提示、开放麦全流程必须双语；表单内部长说明与导出 CSV 表头可按需延后翻译，但同一页面不得中英混杂（品牌名、专有名词除外）。

## 4. 已知长尾（后续迭代处理）

- `App.jsx` 中部分管理类弹窗（成员/任务/积分调整等）仍为中文单语，迁移时使用 `t()` 字典而非局部 `L()`，并同步补齐英文。
- 开放麦导出 CSV 表头目前固定中文，面向内部管理员使用；若需双语导出需单独约定文件名与列名。

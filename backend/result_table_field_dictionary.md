# 结果表字段中文字典

说明：
- 备注来源为“源表继承”时，优先沿用 4 张 ODS 源表已有中文备注。
- 备注来源为“ETL规则推断”时，依据当前 ETL 产出字段规则、匹配链路和归因链路整理。
- 备注来源为“命名推断”时，仅根据字段命名和输出结构推断，建议后续与业务一起复核。

| 表名 | 字段名 | 中文备注 | 字段类型 | 字段作用说明 | 是否派生字段 | 备注来源 | 置信度 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ads_delivery_clean_detail | id | 自增主键 | BIGINT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | creative_id | 素材ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | creative_name | 素材名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | stat_date | 日期 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | project_id | 项目ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | project_name | 项目名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | ad_id | 广告ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | ad_name | 广告名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | ad_type | 广告类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | cost_amount | 消耗(元) | DECIMAL(18,2) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | impression_count | 展示次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | click_count | 点击次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | conversion_count | 转化数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | form_submit_count | 表单提交数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | group_buying_lead_count | 团购线索数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | message_lead_count | 私信留资数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | phone_call_count | 电话拨打数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | answered_call_count | 电话接通数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | message_consult_count | 私信咨询数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | total_order_count | 总成交订单数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | total_order_amount | 总成交金额(元) | DECIMAL(18,2) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | like_count | 点赞量 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | comment_count | 评论量 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | share_count | 视频分享次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | favorite_count | 收藏量 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | play_count | 播放量 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | play_3s_count | 3s播放次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | play_5s_count | 5s播放次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | play_50_percent_count | 50% 进度播放次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | new_fans_count | 新增粉丝次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | profile_visit_count | 主页访问量 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | completed_play_count | 播放完成次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | private_message_entry_count | 进入私信数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | module_name | 模块 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | type_name | 类型 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | ownership | 归属 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| ads_delivery_clean_detail | ads_delivery_source_row_id | 投放明细源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ads_delivery_row_key | 投放明细行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | creative_id_std | 素材ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | project_id_std | 项目ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ad_id_std | 广告ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | stat_date_std | 日期标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | stat_day_std | 统计日标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | creative_name_std | 素材名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | project_name_std | 项目名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ad_name_std | 广告名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ad_type_std | 广告类型标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | module_name_std | 模块标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | type_name_std | 类型标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ownership_std | 归属标准化值 | TEXT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | cost_amount_num | 消耗(元)数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | impression_count_num | 展示次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | click_count_num | 点击次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | conversion_count_num | 转化数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | form_submit_count_num | 表单提交数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | group_buying_lead_count_num | 团购线索数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | message_lead_count_num | 私信留资数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | phone_call_count_num | 电话拨打数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | answered_call_count_num | 电话接通数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | message_consult_count_num | 私信咨询数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | total_order_count_num | 总成交订单数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | total_order_amount_num | 总成交金额(元)数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | like_count_num | 点赞量数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | comment_count_num | 评论量数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | share_count_num | 视频分享次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | favorite_count_num | 收藏量数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | play_count_num | 播放量数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | play_3s_count_num | 3s播放次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | play_5s_count_num | 5s播放次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | play_50_percent_count_num | 50% 进度播放次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | new_fans_count_num | 新增粉丝次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | profile_visit_count_num | 主页访问量数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | completed_play_count_num | 播放完成次数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | private_message_entry_count_num | 进入私信数数值化结果 | INT | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | has_ad_bridge_flag | 是否具备广告桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | has_creative_bridge_flag | 是否具备素材桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | has_project_bridge_flag | 是否具备项目桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | ownership_status | 归属状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| ads_delivery_clean_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | id | 自增主键 | BIGINT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | customer_name | 姓名 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | phone | 电话 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | wechat | 微信 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | mobile_location | 手机号归属地 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | manual_city | 手动填写城市 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_submit_count | 留资次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_id | 线索ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | intent_lead | 意向线索 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | intent_store | 意向门店 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | intent_store_id | 意向门店ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | follow_up_household | 跟进户 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_created_at | 线索创建时间 | DATETIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | latest_lead_submit_at | 最近留资时间 | DATETIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_updated_at | 线索更新时间 | DATETIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | latest_follow_up_record | 最新跟进记录 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | call_status | 通话状态 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_stage | 线索阶段 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_tag | 线索标签 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_assigned_at | 线索分配时间 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | assignment_status | 分配状态 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | follow_up_staff | 跟进员工 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_call_count | 线索拨打次数 | INT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | ad_type | 广告类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | latest_call_at | 最近拨打时间 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | smart_intent | 智能意向 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | purchased_product | 购买商品 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | purchased_product_id | 购买商品ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | order_no | 订单编号 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | traffic_type | 流量类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | interaction_scene | 互动场景 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | latest_lead_record | 最近留资记录 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | component_type | 组件类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | traffic_entry | 流量入口 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | is_private_message_lead | 是否私信线索 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_page | 留资页面 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | advertiser_id | 广告主ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | ad_id | 广告ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | ad_name | 广告名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | ad_plan_id | 广告计划ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | content_creator | 内容创作者 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | content_creator_role | 内容创作者角色 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | content_id | 内容ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | conversion_status | 转化状态 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | extra_info | 补充信息 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | reception_douyin_account | 接待抖音号 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | reception_service_name | 接待客服名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | source_expert_account | 来源职人号 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | city_name | 所在城市 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | video_id | 视频ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | image_text_id | 图文ID | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | order_status | 订单状态 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | type_name | 类型 | VARCHAR(255) | ETL 按 `lead_situation` 映射 `ods_ads_delivery.module_name -> type_name` 自动生成；找不到映射时保留 NULL，供追溯与后续扩展使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_situation | 线索情况 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | creative_name | 素材名称 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| leads_clean_detail | lead_source_row_id | 线索源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_id_std | 线索ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | phone_std | 电话标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | wechat_std | 微信标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | ad_id_std | 广告ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | advertiser_id_std | 广告主ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | ad_plan_id_std | 广告计划ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | content_id_std | 内容ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | video_id_std | 视频ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | image_text_id_std | 图文ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_created_at_std | 线索创建时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | latest_lead_submit_at_std | 最近留资时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_updated_at_std | 线索更新时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_assigned_at_std | 线索分配时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | latest_call_at_std | 最近拨打时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | lead_date_std | 线索日期标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | creative_name_std | 素材名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | ad_name_std | 广告名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | is_new_customer_lead | 是否新客线索 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | is_valid_lead | 是否有效线索 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | is_invalid_lead | 是否无效线索 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | is_duplicate_lead | 是否重复线索 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | has_phone_bridge_flag | 是否具备手机号桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | has_wechat_bridge_flag | 是否具备微信桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | can_match_profile_flag | 是否具备建档匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | match_capability_status | 建档匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | has_ad_bridge_flag | 是否具备广告桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | has_creative_bridge_flag | 是否具备素材桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | has_any_attribution_bridge_flag | 是否具备任一归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | attribution_capability_status | 归因能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| leads_clean_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | id | 自增主键 | BIGINT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | customer_info | 客户信息 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | card_no | 卡号 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | channel_name | 渠道 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | developer_name | 开发人 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | first_demand | 第一需求 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | first_intent | 首选意向 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | profile_creator | 建档人 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | profile_created_at | 建档时间 | DATETIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | type_name | 类型 | VARCHAR(255) | ETL 按 `ad_type` 映射 `ods_ads_delivery.module_name -> type_name` 自动生成；找不到映射时保留 NULL，供追溯与后续扩展使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | ad_type | 广告类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | is_valid | 是否有效 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | wechat_id | 微信号 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | mobile_phone | 手机号码 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | creative_source | 素材来源 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | plan_source | 计划来源 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | traffic_source | 流量来源 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | time_slot | 时段 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | region_name | 地域 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | wechat_name | 微信 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | source_creative | 来源素材 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | lead_time_slot | 线索时段 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | stat_time | 时间 | TIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| profiles_clean_detail | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | mobile_phone_std | 手机号码标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | wechat_id_std | 微信号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | plan_source_std | 计划来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | creative_source_std | 素材来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | source_creative_std | 来源素材标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | channel_name_std | 渠道标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | profile_created_at_std | 建档时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | profile_date_std | 建档日期标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | stat_time_std | 时间标准化值 | TIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | has_wechat_flag | 是否有微信号标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | can_match_lead_by_phone_flag | 是否可通过手机号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | can_match_lead_by_wechat_flag | 是否可通过微信号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | can_match_lead_by_channel_flag | 是否可通过渠道匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | can_match_lead_flag | 是否具备线索匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | lead_match_capability_status | 线索匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | can_match_visit_flag | 是否具备到院匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | visit_match_capability_status | 到院匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | has_ad_attribution_bridge_flag | 是否具备广告归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | has_creative_attribution_bridge_flag | 是否具备素材归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | has_any_attribution_bridge_flag | 是否具备任一归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | attribution_capability_status | 归因能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | profile_main_bridge_status | 建档主桥接状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profiles_clean_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | id | 自增主键 | BIGINT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_date | 到院日期 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | customer_info | 客户信息 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | customer_card_no | 客户卡号 | VARCHAR(64) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_type | 初复再 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | channel_name | 渠道 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | owned_service_staff | 归属客服 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | developer_name | 开发人 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | first_demand | 第一需求 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | first_intent | 首选意向 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | is_deal_closed | 是否成交 | TINYINT(1) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | received_amount | 收款金额 | DECIMAL(18,2) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | department_revenue | 科室业绩 | DECIMAL(18,2) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | deal_project | 成交项目 | VARCHAR(512) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | profile_created_at | 建档时间 | DATETIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | creative_type | 素材类型 | VARCHAR(128) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_creative | 到院素材 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_plan | 到院计划 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_region | 到院地域 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_cycle | 到院周期 | TEXT | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | creative_name | 素材 | VARCHAR(255) | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | stat_time | 时间 | TIME | 保留原始或继承字段，供业务查看与追溯。 | 否 | 源表继承 | 明确 |
| visits_clean_detail | visit_source_row_id | 到院源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_row_key | 到院记录行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | customer_card_no_std | 客户卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_plan_std | 到院计划标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_creative_std | 到院素材标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_date_std | 到院日期标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | profile_created_at_std | 建档时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | stat_time_std | 时间标准化值 | TIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | received_amount_num | 收款金额数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | department_revenue_num | 科室业绩数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | received_amount_std | 收款金额标准化值 | DECIMAL(18,2) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_cycle_days_std | 到院周期天数标准化值 | INT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_type_std | 初复再标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | creative_name_std | 素材标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | channel_name_std | 渠道标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | visit_region_std | 到院地域标准化值 | TEXT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_arrived_flag | 是否到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_first_visit_arrived_flag | 是否首次到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_return_visit_arrived_flag | 是否复诊到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_new_customer_visit_flag | 是否新客到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_first_visit_revenue_flag | 是否首次到院业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_return_visit_revenue_flag | 是否复诊业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | is_new_customer_revenue_flag | 是否新客业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | can_match_profile_flag | 是否具备建档匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | profile_match_capability_status | 建档匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | has_ad_attribution_bridge_flag | 是否具备广告归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | has_creative_attribution_bridge_flag | 是否具备素材归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | has_any_attribution_bridge_flag | 是否具备任一归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | attribution_capability_status | 归因能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | amount_status | 金额状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| visits_clean_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | id | 自增主键 | BIGINT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | customer_info | 客户信息 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | card_no | 卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | channel_name | 渠道 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | developer_name | 开发人 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | first_demand | 第一需求 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | first_intent | 首选意向 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | profile_creator | 建档人 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | profile_created_at | 建档时间 | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | ad_type | 广告类型 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | is_valid | 是否有效 | TINYINT(1) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | wechat_id | 微信号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | mobile_phone | 手机号码 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | creative_source | 素材来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | plan_source | 计划来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | traffic_source | 流量来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | time_slot | 时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | region_name | 地域 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | wechat_name | 微信 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | source_creative | 来源素材 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | lead_time_slot | 线索时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | stat_time | 时间 | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| lead_profile_match_result | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | mobile_phone_std | 手机号码标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | wechat_id_std | 微信号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | plan_source_std | 计划来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | creative_source_std | 素材来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | source_creative_std | 来源素材标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | channel_name_std | 渠道标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | profile_created_at_std | 建档时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | profile_date_std | 建档日期标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | stat_time_std | 时间标准化值 | TIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | has_wechat_flag | 是否有微信号标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | can_match_lead_by_phone_flag | 是否可通过手机号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | can_match_lead_by_wechat_flag | 是否可通过微信号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | can_match_lead_by_channel_flag | 是否可通过渠道匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | can_match_lead_flag | 是否具备线索匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | lead_match_capability_status | 线索匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | can_match_visit_flag | 是否具备到院匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | visit_match_capability_status | 到院匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | has_ad_attribution_bridge_flag | 是否具备广告归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | has_creative_attribution_bridge_flag | 是否具备素材归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | has_any_attribution_bridge_flag | 是否具备任一归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | attribution_capability_status | 归因能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | profile_main_bridge_status | 建档主桥接状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_id | 匹配到的线索ID | VARCHAR(64) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_id_std | 匹配到的线索ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_source_row_id | 匹配到的线索源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | match_status | 匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | match_bridge_type | 匹配桥接类型 | VARCHAR(128) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | match_bridge_priority | 匹配桥接优先级 | TEXT | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | candidate_count | 匹配候选数量 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | has_multiple_candidates_flag | 是否存在多个匹配候选标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | match_rule_reason | 匹配规则说明 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | no_match_status | 未匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_phone_raw | 匹配到的线索电话原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_phone_std | 匹配到的线索电话标准化值 | TEXT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_wechat_raw | 匹配到的线索微信原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_wechat_std | 匹配到的线索微信标准化值 | TEXT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_tag_raw | 匹配到的线索标签原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_created_at_raw | 匹配到的线索创建时间原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_created_at_std | 匹配到的线索创建时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_ad_id_raw | 匹配到的线索广告ID原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_ad_id_std | 匹配到的线索广告ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_ad_name_raw | 匹配到的线索广告名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| lead_profile_match_result | matched_lead_creative_name_raw | 匹配到的线索素材名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | id_profile | 建档侧原始ID | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | customer_info_profile | 客户信息（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | card_no | 卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | channel_name_profile | 渠道（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | developer_name_profile | 开发人（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | first_demand_profile | 第一需求（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | first_intent_profile | 首选意向（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | profile_creator | 建档人 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | profile_created_at_profile | 建档时间（建档侧） | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | ad_type | 广告类型 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | is_valid | 是否有效 | TINYINT(1) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | wechat_id | 微信号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | mobile_phone | 手机号码 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | creative_source | 素材来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | plan_source | 计划来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | traffic_source | 流量来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | time_slot | 时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | region_name | 地域 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | wechat_name | 微信 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | source_creative | 来源素材 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | lead_time_slot | 线索时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | stat_time_profile | 时间（建档侧） | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | mobile_phone_std | 手机号码标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | wechat_id_std | 微信号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | plan_source_std | 计划来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | creative_source_std | 素材来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | source_creative_std | 来源素材标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | channel_name_std_profile | 渠道标准化值（建档侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | profile_created_at_std_profile | 建档时间标准化值（建档侧） | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | profile_date_std | 建档日期标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | stat_time_std_profile | 时间标准化值（建档侧） | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | has_wechat_flag | 是否有微信号标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_lead_by_phone_flag | 是否可通过手机号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_lead_by_wechat_flag | 是否可通过微信号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_lead_by_channel_flag | 是否可通过渠道匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_lead_flag | 是否具备线索匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | lead_match_capability_status | 线索匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_visit_flag | 是否具备到院匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_match_capability_status | 到院匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_ad_attribution_bridge_flag_profile | 建档侧是否具备广告归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_creative_attribution_bridge_flag_profile | 建档侧是否具备素材归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_any_attribution_bridge_flag_profile | 建档侧是否具备任一归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | attribution_capability_status_profile | 建档侧归因能力状态 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | profile_main_bridge_status | 建档主桥接状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_source_table_profile | 建档侧ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_process_name_profile | 建档侧ETL处理步骤名 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_loaded_at_profile | 建档侧ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | id_visit | 到院侧原始ID | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_date | 到院日期 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | customer_info_visit | 客户信息（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | customer_card_no | 客户卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | visit_type | 初复再 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | channel_name_visit | 渠道（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | owned_service_staff | 归属客服 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | developer_name_visit | 开发人（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | first_demand_visit | 第一需求（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | first_intent_visit | 首选意向（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | is_deal_closed | 是否成交 | TINYINT(1) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | received_amount | 收款金额 | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | department_revenue | 科室业绩 | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | deal_project | 成交项目 | VARCHAR(512) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | profile_created_at_visit | 建档时间（到院侧） | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | creative_type | 素材类型 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | visit_creative | 到院素材 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | visit_plan | 到院计划 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | visit_region | 到院地域 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | visit_cycle | 到院周期 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | creative_name | 素材名称 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| profile_visit_match_result | stat_time_visit | 时间（到院侧） | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | visit_source_row_id | 到院源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_row_key | 到院记录行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | customer_card_no_std | 客户卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_plan_std | 到院计划标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_creative_std | 到院素材标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_date_std | 到院日期标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | profile_created_at_std_visit | 建档时间标准化值（到院侧） | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | stat_time_std_visit | 时间标准化值（到院侧） | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | received_amount_num | 收款金额数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | department_revenue_num | 科室业绩数值化结果 | DECIMAL(18,2) | ETL 数值化后的字段，供汇总统计与计算使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | received_amount_std | 收款金额标准化值 | DECIMAL(18,2) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_cycle_days_std | 到院周期天数标准化值 | INT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | visit_type_std | 初复再标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | creative_name_std | 素材名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | channel_name_std_visit | 渠道标准化值（到院侧） | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 命名推断 | 较高 |
| profile_visit_match_result | visit_region_std | 到院地域标准化值 | TEXT | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_arrived_flag | 是否到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_first_visit_arrived_flag | 是否首次到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_return_visit_arrived_flag | 是否复诊到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_new_customer_visit_flag | 是否新客到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_first_visit_revenue_flag | 是否首次到院业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_return_visit_revenue_flag | 是否复诊业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | is_new_customer_revenue_flag | 是否新客业绩标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | can_match_profile_flag | 是否具备建档匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | profile_match_capability_status | 建档匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_ad_attribution_bridge_flag_visit | 到院侧是否具备广告归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_creative_attribution_bridge_flag_visit | 到院侧是否具备素材归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_any_attribution_bridge_flag_visit | 到院侧是否具备任一归因桥接值标记 | TINYINT(1) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | attribution_capability_status_visit | 到院侧归因能力状态 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | amount_status | 金额状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_source_table_visit | 到院侧ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_process_name_visit | 到院侧ETL处理步骤名 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_loaded_at_visit | 到院侧ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | _merge | 全连接来源标记 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | match_status | 匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | no_match_status | 未匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_profile_flag | 是否存在建档侧记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | has_visit_flag | 是否存在到院侧记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | match_rule_reason | 匹配规则说明 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | matched_visit_count_on_profile | 该建档匹配到的到院记录数 | INT | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| profile_visit_match_result | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | id | 自增主键 | BIGINT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | customer_info | 客户信息 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | card_no | 卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | channel_name | 渠道 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | developer_name | 开发人 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | first_demand | 第一需求 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | first_intent | 首选意向 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | profile_creator | 建档人 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | profile_created_at | 建档时间 | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | ad_type | 广告类型 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | is_valid | 是否有效 | TINYINT(1) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | wechat_id | 微信号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | mobile_phone | 手机号码 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | creative_source | 素材来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | plan_source | 计划来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | traffic_source | 流量来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | time_slot | 时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | region_name | 地域 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | wechat_name | 微信 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | source_creative | 来源素材 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | lead_time_slot | 线索时段 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | stat_time | 时间 | TIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| customer_chain_main_result | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | mobile_phone_std | 手机号码标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | wechat_id_std | 微信号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | plan_source_std | 计划来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | creative_source_std | 素材来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | source_creative_std | 来源素材标准化值 | VARCHAR(128) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | channel_name_std | 渠道标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | profile_created_at_std | 建档时间标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | profile_date_std | 建档日期标准化值 | DATE | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | stat_time_std | 时间标准化值 | TIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_wechat_flag | 是否有微信号标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | can_match_lead_by_phone_flag | 是否可通过手机号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | can_match_lead_by_wechat_flag | 是否可通过微信号匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | can_match_lead_by_channel_flag | 是否可通过渠道匹配线索标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | can_match_lead_flag | 是否具备线索匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | lead_match_capability_status | 线索匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | can_match_visit_flag | 是否具备到院匹配条件标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | visit_match_capability_status | 到院匹配能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_ad_attribution_bridge_flag | 是否具备广告归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_creative_attribution_bridge_flag | 是否具备素材归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_any_attribution_bridge_flag | 是否具备任一归因桥接值标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | attribution_capability_status | 归因能力状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | profile_main_bridge_status | 建档主桥接状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | matched_lead_id | 匹配到的线索ID | VARCHAR(64) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | matched_lead_id_std | 匹配到的线索ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | lead_match_status | 线索匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_any_visit_flag | 是否存在任意到院记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_first_visit_arrived_flag | 是否存在首次到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | has_return_visit_arrived_flag | 是否存在复诊到院标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | visit_count | 匹配到的到院次数 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | total_received_amount | 匹配到的累计收款金额 | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | first_visit_date | 首次到院日期 | DATETIME | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | first_visit_type | 首次到院类型 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| customer_chain_main_result | first_visit_cycle_days | 首次到院周期天数 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | business_object_type | 归因对象类型 | VARCHAR(128) | 记录归因对象信息，供归因链路核查使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | business_object_id | 归因对象业务主键 | VARCHAR(255) | 记录归因对象信息，供归因链路核查使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | attribution_status | 归因状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | attribution_bridge_type | 归因桥接类型 | VARCHAR(128) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | no_attribution_reason | 未归因原因 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | bridge_value_raw | 归因桥接原始值 | VARCHAR(255) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | bridge_value_std | 归因桥接标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_ads_delivery_row_key | 匹配到的投放明细行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_ads_delivery_source_row_id | 匹配到的投放明细源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_ad_name_raw | 匹配到的广告名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_creative_id_std | 匹配到的素材ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_creative_name_raw | 匹配到的素材名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_project_id_std | 匹配到的项目ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_project_name_raw | 匹配到的项目名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | ads_lookup_candidate_count | 广告桥接候选投放行数 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | ads_lookup_has_multiple_rows_flag | 广告桥接是否命中多条投放记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | lead_source_row_id | 线索源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | lead_id | 线索ID | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | lead_id_std | 线索ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | ad_id | 广告ID | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | ad_id_std | 广告ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | ad_name | 广告名称 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | creative_name | 素材名称 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | card_no | 卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | matched_lead_id | 匹配到的线索ID | VARCHAR(64) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | lead_match_status | 线索匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | plan_source | 计划来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | plan_source_std | 计划来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | visit_source_row_id | 到院源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | visit_row_key | 到院记录行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | customer_card_no | 客户卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | customer_card_no_std | 客户卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | visit_type | 初复再 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | visit_date | 到院日期 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | visit_date_std | 到院日期标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | received_amount | 收款金额 | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | received_amount_std | 收款金额标准化值 | DECIMAL(18,2) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | visit_plan | 到院计划 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| ad_attribution_detail | visit_plan_std | 到院计划标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| ad_attribution_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | business_object_type | 归因对象类型 | VARCHAR(128) | 记录归因对象信息，供归因链路核查使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | business_object_id | 归因对象业务主键 | VARCHAR(255) | 记录归因对象信息，供归因链路核查使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | attribution_status | 归因状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | attribution_bridge_type | 归因桥接类型 | VARCHAR(128) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | no_attribution_reason | 未归因原因 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | bridge_value_raw | 归因桥接原始值 | VARCHAR(255) | 记录归因桥接值或桥接结果，供归因命中与断点排查使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | bridge_value_std | 归因桥接标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_ads_delivery_row_key | 匹配到的投放明细行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_ads_delivery_source_row_id | 匹配到的投放明细源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_creative_id_std | 匹配到的素材ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_ad_id_std | 匹配到的广告ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_ad_name_raw | 匹配到的广告名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_project_id_std | 匹配到的项目ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_project_name_raw | 匹配到的项目名称原始值 | VARCHAR(255) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_lookup_candidate_count | 素材ID桥接候选投放行数 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_lookup_has_multiple_rows_flag | 素材ID桥接是否命中多条投放记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_name_lookup_candidate_count | 素材名称桥接候选投放行数 | INT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_name_lookup_has_multiple_rows_flag | 素材名称桥接是否命中多条投放记录标记 | TINYINT(1) | ETL 生成的布尔标记字段，供筛选、统计和审计使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | lead_source_row_id | 线索源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | lead_id | 线索ID | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | lead_id_std | 线索ID标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_name | 素材名称 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | creative_name_std | 素材名称标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | profile_source_row_id | 建档源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | card_no | 卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | card_no_std | 卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | matched_lead_id | 匹配到的线索ID | VARCHAR(64) | 记录当前对象匹配到的上游对象信息，供核查匹配或归因结果。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | lead_match_status | 线索匹配状态 | VARCHAR(128) | ETL 生成的状态标签，用于说明当前记录处理结果或可用性。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | creative_source | 素材来源 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | creative_source_std | 素材来源标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | visit_source_row_id | 到院源表行ID | VARCHAR(64) | 保留上游源记录标识，供追溯定位使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | visit_row_key | 到院记录行唯一键 | VARCHAR(64) | ETL 生成的行级唯一键，供跨表关联使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | customer_card_no | 客户卡号 | VARCHAR(64) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | customer_card_no_std | 客户卡号标准化值 | VARCHAR(64) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | visit_type | 初复再 | VARCHAR(128) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | visit_date | 到院日期 | TEXT | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | visit_date_std | 到院日期标准化值 | DATETIME | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | received_amount | 收款金额 | DECIMAL(18,2) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | received_amount_std | 收款金额标准化值 | DECIMAL(18,2) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | visit_creative | 到院素材 | VARCHAR(255) | 结果表派生字段，当前依据命名和 ETL 输出语义整理，建议结合业务口径复核。 | 是 | 源表继承 | 明确 |
| creative_attribution_detail | visit_creative_std | 到院素材标准化值 | VARCHAR(255) | ETL 标准化后的字段，供稳定关联、筛选与比对使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | etl_source_table | ETL来源表 | TEXT | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | etl_process_name | ETL处理步骤名 | VARCHAR(255) | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |
| creative_attribution_detail | etl_loaded_at | ETL落库时间 | DATETIME | 记录 ETL 落库审计信息，供排障与追溯使用。 | 是 | ETL规则推断 | 较高 |

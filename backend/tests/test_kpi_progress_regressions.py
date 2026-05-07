from __future__ import annotations

import unittest
from unittest.mock import patch

import backend.kpi_progress_service as kpi_progress_service


def _build_target_row(**overrides):
    row = {
        "id": 1,
        "targetMonth": "2026-04",
        "selectedType": "all",
        "selectedModule": "all",
        "metricKey": "adCost",
        "metricLabel": "消费",
        "targetValue": 1_000_000,
        "goalDirection": "higher_is_better",
        "remark": "",
        "enabled": 1,
        "createdAt": None,
        "updatedAt": None,
    }
    row.update(overrides)
    return row


class KpiProgressRegressionTests(unittest.TestCase):
    @patch.object(kpi_progress_service, "_month_date_window", return_value=("2026-04-01", "2026-04-21"))
    @patch.object(kpi_progress_service, "get_dashboard_summary")
    @patch.object(kpi_progress_service, "get_dashboard_meta")
    @patch.object(kpi_progress_service, "_execute_sql_mappings")
    def test_progress_returns_all_metrics_even_when_some_targets_are_missing(
        self,
        execute_sql_mappings,
        get_dashboard_meta,
        get_dashboard_summary,
        _month_date_window,
    ) -> None:
        execute_sql_mappings.return_value = [_build_target_row()]
        get_dashboard_meta.return_value = {
            "typeOptions": [
                {
                    "value": "all",
                    "label": "全部",
                    "modules": [{"value": "all", "label": "全部"}],
                }
            ]
        }
        get_dashboard_summary.return_value = {
            "summaryCards": [
                {"metricKey": "adCost", "value": 316441.08},
                {"metricKey": "newRevenue", "value": 585308.40},
                {"metricKey": "roi", "value": 1.91},
            ]
        }

        payload = kpi_progress_service.get_kpi_progress(
            engine=object(),
            target_month="2026-04",
            selected_type="all",
            selected_module="all",
        )

        items_by_key = {item["metricKey"]: item for item in payload["items"]}

        self.assertEqual(len(payload["items"]), len(kpi_progress_service.SUPPORTED_KPI_METRICS))
        self.assertEqual(payload["summary"]["targetCount"], 1)
        self.assertEqual(payload["summary"]["achievedCount"], 0)
        self.assertEqual(payload["summary"]["pendingCount"], 1)
        self.assertAlmostEqual(payload["summary"]["averageCompletionRate"], 0.31644108)

        self.assertEqual(items_by_key["adCost"]["metricLabel"], "消费")
        self.assertAlmostEqual(items_by_key["adCost"]["actualValue"], 316441.08)
        self.assertAlmostEqual(items_by_key["adCost"]["completionRate"], 0.31644108)
        self.assertEqual(items_by_key["adCost"]["achievementStatus"], "待改进")

        self.assertIsNone(items_by_key["newRevenue"]["targetValue"])
        self.assertAlmostEqual(items_by_key["newRevenue"]["actualValue"], 585308.40)
        self.assertEqual(items_by_key["newRevenue"]["achievementStatus"], "未配置")

        self.assertIsNone(items_by_key["costPerLead"]["targetValue"])
        self.assertEqual(items_by_key["costPerLead"]["achievementStatus"], "未配置")

        self.assertEqual(get_dashboard_summary.call_count, 1)
        _, kwargs = get_dashboard_summary.call_args
        self.assertEqual(kwargs["selected_type"], "all")
        self.assertEqual(kwargs["selected_module"], "all")
        self.assertEqual(
            kwargs["metrics"],
            ",".join(kpi_progress_service.SUPPORTED_KPI_METRICS.keys()),
        )

    @patch.object(kpi_progress_service, "_month_date_window", return_value=("2026-04-01", "2026-04-21"))
    @patch.object(kpi_progress_service, "get_dashboard_summary")
    @patch.object(kpi_progress_service, "get_dashboard_meta")
    @patch.object(kpi_progress_service, "_execute_sql_mappings")
    def test_progress_uses_exact_scope_targets_instead_of_merging_other_scopes(
        self,
        execute_sql_mappings,
        get_dashboard_meta,
        get_dashboard_summary,
        _month_date_window,
    ) -> None:
        execute_sql_mappings.return_value = [
            _build_target_row(metricKey="adCost", metricLabel="消费", targetValue=3_000_000),
            _build_target_row(metricKey="firstRevenue", metricLabel="业绩", targetValue=7_000_000),
            _build_target_row(metricKey="roi", metricLabel="投产比", targetValue=2),
            _build_target_row(
                id=4,
                selectedType="信息流",
                selectedModule="all",
                metricKey="adCost",
                metricLabel="消费",
                targetValue=1_000_000,
            ),
            _build_target_row(
                id=5,
                selectedType="信息流",
                selectedModule="all",
                metricKey="firstRevenue",
                metricLabel="业绩",
                targetValue=2_000_000,
            ),
            _build_target_row(
                id=6,
                selectedType="信息流",
                selectedModule="all",
                metricKey="roi",
                metricLabel="投产比",
                targetValue=1.9,
            ),
        ]
        get_dashboard_meta.return_value = {"typeOptions": []}
        get_dashboard_summary.return_value = {
            "summaryCards": [
                {"metricKey": "adCost", "value": 932046.49},
                {"metricKey": "newRevenue", "value": 2384658.40},
                {"metricKey": "roi", "value": 2.92},
            ]
        }

        payload = kpi_progress_service.get_kpi_progress(
            engine=object(),
            target_month="2026-04",
            selected_type="all",
            selected_module="all",
        )

        items_by_key = {item["metricKey"]: item for item in payload["items"]}

        self.assertEqual(len(payload["items"]), len(kpi_progress_service.SUPPORTED_KPI_METRICS))
        self.assertEqual(items_by_key["adCost"]["targetValue"], 3_000_000)
        self.assertEqual(items_by_key["newRevenue"]["targetValue"], 7_000_000)
        self.assertEqual(items_by_key["roi"]["targetValue"], 2)

        payload = kpi_progress_service.get_kpi_progress(
            engine=object(),
            target_month="2026-04",
            selected_type="信息流",
            selected_module="all",
        )

        items_by_key = {item["metricKey"]: item for item in payload["items"]}

        self.assertEqual(items_by_key["adCost"]["targetValue"], 1_000_000)
        self.assertEqual(items_by_key["newRevenue"]["targetValue"], 2_000_000)
        self.assertEqual(items_by_key["roi"]["targetValue"], 1.9)

    @patch.object(kpi_progress_service, "_month_date_window", return_value=("2026-04-01", "2026-04-21"))
    @patch.object(kpi_progress_service, "get_dashboard_summary")
    @patch.object(kpi_progress_service, "get_dashboard_meta")
    @patch.object(kpi_progress_service, "_execute_sql_mappings")
    def test_progress_keeps_showing_metrics_when_no_targets_exist(
        self,
        execute_sql_mappings,
        get_dashboard_meta,
        get_dashboard_summary,
        _month_date_window,
    ) -> None:
        execute_sql_mappings.return_value = []
        get_dashboard_meta.return_value = {"typeOptions": []}
        get_dashboard_summary.return_value = {
            "summaryCards": [
                {"metricKey": "messageLead", "value": 120},
            ]
        }

        payload = kpi_progress_service.get_kpi_progress(
            engine=object(),
            target_month="2026-04",
            selected_type="all",
            selected_module="all",
        )

        items_by_key = {item["metricKey"]: item for item in payload["items"]}

        self.assertEqual(len(payload["items"]), len(kpi_progress_service.SUPPORTED_KPI_METRICS))
        self.assertEqual(payload["summary"]["targetCount"], 0)
        self.assertEqual(payload["summary"]["achievedCount"], 0)
        self.assertEqual(payload["summary"]["pendingCount"], 0)
        self.assertIsNone(payload["summary"]["averageCompletionRate"])

        self.assertAlmostEqual(items_by_key["messageLead"]["actualValue"], 120.0)
        self.assertIsNone(items_by_key["messageLead"]["targetValue"])
        self.assertEqual(items_by_key["messageLead"]["achievementStatus"], "未配置")


if __name__ == "__main__":
    unittest.main()

from __future__ import annotations

from datetime import date
import unittest
from unittest.mock import patch

import pandas as pd

import backend.account_operations_service as account_operations_service
from backend.feature_page_errors import FeatureQueryError


def _build_plan_meta_row(
    account_name: str,
    type_name: str,
    module_name: str,
    plan_identifier: str,
) -> dict[str, object]:
  return {
      "planIdentifier": plan_identifier,
      "stablePlanIdentifier": plan_identifier,
      "accountName": account_name,
      "planCreatedAt": date(2026, 4, 1),
      "latestOfflineDate": None,
      "planId": plan_identifier,
      "planName": f"Plan {plan_identifier}",
      "typeName": type_name,
      "moduleName": module_name,
  }


def _build_plan_fact_row(
    account_name: str,
    plan_identifier: str,
    stat_day: date,
) -> dict[str, object]:
  return {
      "statDay": stat_day,
      "canonicalMaterialName": f"material-{plan_identifier}",
      "primaryMaterialName": f"Material {plan_identifier}",
      "typeName": "Type A",
      "moduleName": "Module A",
      "planKey": plan_identifier,
      "planIdentifier": plan_identifier,
      "planId": plan_identifier,
      "planName": f"Plan {plan_identifier}",
      "spend": 100.0,
      "impressions": 1000,
      "clicks": 100,
      "messageEntry": 20,
      "messageOpen": 10,
      "messageLead": 5,
      "newLead": 3,
      "oldLead": 2,
      "invalidLead": 0,
      "validLead": 5,
      "accountName": account_name,
      "planCreatedAt": date(2026, 4, 1),
      "hasAdsActivity": True,
  }


class AccountOperationsRegressionTests(unittest.TestCase):
    @patch.object(account_operations_service, "_build_material_detail", return_value=None)
    @patch.object(account_operations_service, "_build_plan_detail", return_value=None)
    @patch.object(account_operations_service, "_build_account_detail", return_value=None)
    @patch.object(account_operations_service, "_build_recent_new_plan_rows", return_value=[])
    @patch.object(account_operations_service, "_build_account_rows", return_value=[])
    @patch.object(account_operations_service, "_build_scope_trend", return_value=[])
    @patch.object(account_operations_service, "_build_plan_survival_distribution", return_value=[])
    @patch.object(
        account_operations_service,
        "_build_scope_summary",
        return_value={
            "accountCount": 1,
            "activePlanCount": 1,
            "recentNewPlanCount": 0,
            "recentOfflinePlanCount": 0,
            "planNetChange": 0,
            "onlineMaterialCount": 1,
            "newMaterialCount": 1,
            "oldMaterialCount": 0,
            "averageMaterialAgeDays": 1,
            "medianMaterialAgeDays": 1,
            "averagePlanActiveDays": 1,
            "medianPlanActiveDays": 1,
            "rangeMetrics": {
                "spend": 100.0,
                "impressions": 1000,
                "clicks": 100,
                "messageEntry": 20,
                "messageOpen": 10,
                "messageLead": 5,
                "newLead": 3,
                "oldLead": 2,
                "invalidLead": 0,
                "validLead": 5,
                "ctr": 0.1,
                "cpm": 100.0,
                "conversionRate": 0.05,
                "costPerMessageLead": 20.0,
                "costPerValidLead": 20.0,
                "frequency": None,
            },
            "frequency": None,
        },
    )
    @patch.object(account_operations_service, "_fetch_plan_fact_df")
    @patch.object(account_operations_service, "_fetch_event_df")
    @patch.object(account_operations_service, "_fetch_plan_meta_df")
    @patch.object(account_operations_service, "_fetch_snapshot_df", return_value=pd.DataFrame())
    @patch.object(account_operations_service, "ensure_tables_available")
    def test_selected_account_filters_dashboard_inputs_but_keeps_scope_options(
        self,
        _ensure_tables_available,
        _fetch_snapshot_df,
        fetch_plan_meta_df,
        fetch_event_df,
        fetch_plan_fact_df,
        build_scope_summary,
        build_plan_survival_distribution,
        build_scope_trend,
        build_account_rows,
        build_recent_new_plan_rows,
        build_account_detail,
        build_plan_detail,
        build_material_detail,
    ) -> None:
        fetch_plan_meta_df.side_effect = [
            pd.DataFrame(
                [
                    _build_plan_meta_row("Account A", "Type A", "Module A", "plan-a"),
                    _build_plan_meta_row("Account B", "Type B", "Module B", "plan-b"),
                ]
            ),
            pd.DataFrame(
                [
                    _build_plan_meta_row("Account A", "Type A", "Module A", "plan-a"),
                    _build_plan_meta_row("Account B", "Type A", "Module A", "plan-b"),
                ]
            ),
        ]
        fetch_event_df.return_value = pd.DataFrame(
            [
                {"accountName": "Account A", "eventType": "new", "statDay": date(2026, 4, 21)},
                {"accountName": "Account B", "eventType": "new", "statDay": date(2026, 4, 21)},
            ]
        )
        fetch_plan_fact_df.return_value = pd.DataFrame(
            [
                _build_plan_fact_row("Account A", "plan-a", date(2026, 4, 21)),
                _build_plan_fact_row("Account B", "plan-b", date(2026, 4, 21)),
            ]
        )

        payload = account_operations_service.get_account_operations(
            engine=object(),
            start_date="2026-04-01",
            end_date="2026-04-21",
            selected_account="Account A",
            focus_account="Account A",
            focus_plan_identifier="plan-a",
            focus_material_name="material-plan-a",
            selected_type="Type A",
            selected_module="Module A",
        )

        self.assertEqual(payload["meta"]["selectedAccount"], "Account A")
        self.assertEqual(
            payload["filterOptions"]["typeOptions"],
            [
                {"value": "all", "label": "全部类型"},
                {"value": "Type A", "label": "Type A"},
                {"value": "Type B", "label": "Type B"},
            ],
        )
        self.assertEqual(
            payload["filterOptions"]["moduleOptions"],
            [
                {"value": "all", "label": "全部模块"},
                {"value": "Module A", "label": "Module A"},
                {"value": "Module B", "label": "Module B"},
            ],
        )
        self.assertEqual(
            payload["filterOptions"]["accountOptions"],
            [
                {"value": "all", "label": "全部账户"},
                {"value": "Account A", "label": "Account A"},
                {"value": "Account B", "label": "Account B"},
            ],
        )

        self.assertEqual(
            build_scope_summary.call_args.kwargs["event_df"]["accountName"].tolist(),
            ["Account A"],
        )
        self.assertEqual(
            build_scope_trend.call_args.kwargs["plan_fact_df"]["accountName"].tolist(),
            ["Account A"],
        )
        self.assertEqual(
            build_account_detail.call_args.kwargs["plan_meta_df"]["accountName"].tolist(),
            ["Account A"],
        )
        build_plan_survival_distribution.assert_called_once()
        build_account_rows.assert_called_once()
        build_recent_new_plan_rows.assert_called_once()
        build_plan_detail.assert_called_once()
        build_material_detail.assert_called_once()

    @patch.object(account_operations_service, "ensure_tables_available")
    def test_reversed_dates_raise_feature_query_error(
        self,
        _ensure_tables_available,
    ) -> None:
        with self.assertRaises(FeatureQueryError):
            account_operations_service.get_account_operations(
                engine=object(),
                start_date="2026-04-21",
                end_date="2026-04-01",
            )


if __name__ == "__main__":
    unittest.main()

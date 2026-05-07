from __future__ import annotations

from datetime import date
from decimal import Decimal
import unittest

import pandas as pd

from backend.build_overview_read_models import (
    STABLE_PLAN_IDENTIFIER_COLUMN,
    _build_plan_lead_assignments,
    _flag_to_int,
)
from backend.overview_query_service import build_overview_material_plan_detail_query


class OverviewRegressionTests(unittest.TestCase):
    def test_flag_to_int_handles_database_numeric_flags(self) -> None:
        self.assertEqual(_flag_to_int(1.0), 1)
        self.assertEqual(_flag_to_int(0.0), 0)
        self.assertEqual(_flag_to_int(Decimal("1")), 1)
        self.assertEqual(_flag_to_int(pd.NA), 0)

    def test_plan_lead_assignments_keep_shared_ad_id_inside_same_material(self) -> None:
        leads = pd.DataFrame(
            [
                {
                    "lead_source_row_id": "lead-a",
                    "lead_date_std": date(2026, 4, 5),
                    "ad_id_std": "shared-ad",
                    "ad_id": "shared-ad",
                    "creative_name_std": "综合项目-3月-001-燕-05日",
                    "creative_name": "综合项目-3月-001-燕-05日",
                    "is_new_customer_lead": 1,
                    "is_duplicate_lead": 0,
                    "is_invalid_lead": 0,
                    "is_valid_lead": 1,
                },
                {
                    "lead_source_row_id": "lead-b",
                    "lead_date_std": date(2026, 4, 5),
                    "ad_id_std": "shared-ad",
                    "ad_id": "shared-ad",
                    "creative_name_std": "综合项目-3月-002-能-28日",
                    "creative_name": "综合项目-3月-002-能-28日",
                    "is_new_customer_lead": 1,
                    "is_duplicate_lead": 0,
                    "is_invalid_lead": 0,
                    "is_valid_lead": 1,
                },
            ]
        )
        ads_lookup = pd.DataFrame(
            [
                {
                    "ads_delivery_row_key": "ads-a",
                    "statDay": date(2026, 4, 5),
                    "canonicalMaterialName": "综合项目-3月-001-燕-05日",
                    "primaryMaterialName": "综合项目-3月-001-燕-05日",
                    "typeName": "本地推",
                    "moduleName": "综合类",
                    "planKey": "plan-a",
                    STABLE_PLAN_IDENTIFIER_COLUMN: "plan-a",
                    "planId": "plan-a",
                    "planName": "计划A",
                    "adsAdId": "shared-ad",
                    "projectId": "project-a",
                },
                {
                    "ads_delivery_row_key": "ads-b",
                    "statDay": date(2026, 4, 5),
                    "canonicalMaterialName": "综合项目-3月-002-能-28日",
                    "primaryMaterialName": "综合项目-3月-002-能-28日",
                    "typeName": "本地推",
                    "moduleName": "综合类",
                    "planKey": "plan-b",
                    STABLE_PLAN_IDENTIFIER_COLUMN: "plan-b",
                    "planId": "plan-b",
                    "planName": "计划B",
                    "adsAdId": "shared-ad",
                    "projectId": "project-b",
                },
            ]
        )

        assignments = _build_plan_lead_assignments(
            leads=leads,
            ads_lookup=ads_lookup,
            creative_name_lookup=pd.DataFrame(),
        )

        self.assertEqual(len(assignments), 2)
        assignment_map = assignments.set_index("lead_source_row_id")
        self.assertEqual(assignment_map.loc["lead-a", "canonicalMaterialName"], "综合项目-3月-001-燕-05日")
        self.assertEqual(assignment_map.loc["lead-a", "planKey"], "plan-a")
        self.assertEqual(assignment_map.loc["lead-b", "canonicalMaterialName"], "综合项目-3月-002-能-28日")
        self.assertEqual(assignment_map.loc["lead-b", "planKey"], "plan-b")

    def test_plan_detail_query_no_longer_uses_plan_level_lead_fallback(self) -> None:
        sql = build_overview_material_plan_detail_query(
            params={
                "canonical_material_name": "综合项目-3月-001-燕-05日",
                "selected_type": "all",
                "selected_module": "all",
            },
            ads_columns=set(),
        )

        self.assertIn("WHERE l.lead_date_std = :plan_detail_date", sql)
        self.assertIn("= :canonical_material_name", sql)
        self.assertNotIn("adsProjectId", sql)
        self.assertNotIn("leadPlanId = mprm.adsProjectId", sql)


if __name__ == "__main__":
    unittest.main()

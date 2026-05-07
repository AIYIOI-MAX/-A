from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import backend.main as main_module


AUTH_ENV_KEYS = (
    "DASHBOARD_ADMIN_API_KEY",
    "DASHBOARD_ALLOW_LOCAL_ADMIN",
    "DASHBOARD_ENABLE_OVERVIEW_DEBUG_API",
    "DASHBOARD_TRUSTED_PROXY_IPS",
    "DASHBOARD_CORS_ALLOW_ORIGINS",
    "DASHBOARD_ENABLE_DEV_CORS",
)


class AdminAccessRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(main_module.app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client.close()

    def setUp(self) -> None:
        self._env_backup = {key: os.environ.get(key) for key in AUTH_ENV_KEYS}
        for key in AUTH_ENV_KEYS:
            os.environ.pop(key, None)

    def tearDown(self) -> None:
        for key, value in self._env_backup.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value

    def test_health_endpoint_is_json_and_root_does_not_leak_db_check(self) -> None:
        health_response = self.client.get("/healthz")
        root_response = self.client.get("/")

        self.assertEqual(health_response.status_code, 200)
        payload = health_response.json()
        self.assertEqual(payload["status"], "ok")
        self.assertNotIn("dbCheck", payload)

        self.assertEqual(root_response.status_code, 200)
        self.assertNotIn("dbCheck", root_response.text)

    def test_host_matches_trusted_entry_supports_exact_ip_and_cidr(self) -> None:
        self.assertTrue(main_module.host_matches_trusted_entry("127.0.0.1", "127.0.0.1"))
        self.assertTrue(main_module.host_matches_trusted_entry("10.0.0.8", "10.0.0.0/24"))
        self.assertFalse(main_module.host_matches_trusted_entry("10.0.1.8", "10.0.0.0/24"))

    @patch.object(main_module, "list_recent_data_import_jobs", return_value=[])
    @patch.object(main_module, "require_feature_engine", return_value=object())
    def test_admin_route_rejects_without_credentials_by_default(
        self,
        _require_feature_engine,
        list_recent_data_import_jobs,
    ) -> None:
        response = self.client.get("/api/data-import/jobs")

        self.assertEqual(response.status_code, 403)
        payload = response.json()
        self.assertEqual(payload["errorCode"], "ADMIN_ACCESS_REQUIRED")
        list_recent_data_import_jobs.assert_not_called()

    @patch.object(main_module, "is_local_request", return_value=True)
    @patch.object(main_module, "list_recent_data_import_jobs", return_value=[])
    @patch.object(main_module, "require_feature_engine", return_value=object())
    def test_local_request_is_not_an_implicit_admin_bypass(
        self,
        _require_feature_engine,
        list_recent_data_import_jobs,
        _is_local_request,
    ) -> None:
        response = self.client.get("/api/data-import/jobs")

        self.assertEqual(response.status_code, 403)
        payload = response.json()
        self.assertEqual(payload["errorCode"], "ADMIN_ACCESS_REQUIRED")
        list_recent_data_import_jobs.assert_not_called()

    @patch.object(main_module, "list_recent_data_import_jobs", return_value=[{"jobId": "job-1"}])
    @patch.object(main_module, "require_feature_engine", return_value=object())
    def test_admin_route_accepts_matching_api_key(
        self,
        _require_feature_engine,
        list_recent_data_import_jobs,
    ) -> None:
        os.environ["DASHBOARD_ADMIN_API_KEY"] = "secret-key"

        response = self.client.get(
            "/api/data-import/jobs",
            headers={"X-Dashboard-Admin-Key": "secret-key"},
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["code"], 0)
        self.assertEqual(payload["data"], [{"jobId": "job-1"}])
        list_recent_data_import_jobs.assert_called_once()

    @patch.object(main_module, "list_recent_data_import_jobs", return_value=[])
    @patch.object(main_module, "require_feature_engine", return_value=object())
    def test_identity_header_is_rejected_without_trusted_proxy(
        self,
        _require_feature_engine,
        list_recent_data_import_jobs,
    ) -> None:
        response = self.client.get(
            "/api/data-import/jobs",
            headers={"X-Authenticated-User": "alice"},
        )

        self.assertEqual(response.status_code, 403)
        payload = response.json()
        self.assertEqual(payload["errorCode"], "ADMIN_ACCESS_REQUIRED")
        list_recent_data_import_jobs.assert_not_called()

    @patch.object(main_module, "is_request_from_trusted_proxy", return_value=True)
    @patch.object(main_module, "list_recent_data_import_jobs", return_value=[{"jobId": "job-2"}])
    @patch.object(main_module, "require_feature_engine", return_value=object())
    def test_identity_header_is_accepted_only_from_trusted_proxy(
        self,
        _require_feature_engine,
        list_recent_data_import_jobs,
        _is_request_from_trusted_proxy,
    ) -> None:
        response = self.client.get(
            "/api/data-import/jobs",
            headers={"X-Authenticated-User": "alice"},
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["code"], 0)
        self.assertEqual(payload["data"], [{"jobId": "job-2"}])
        list_recent_data_import_jobs.assert_called_once()

    @patch.object(main_module, "build_overview_debug_response", return_value={"ok": True})
    def test_debug_route_is_disabled_by_default_even_with_valid_admin_key(
        self,
        build_overview_debug_response,
    ) -> None:
        os.environ["DASHBOARD_ADMIN_API_KEY"] = "secret-key"

        response = self.client.get(
            "/api/overview/debug",
            params={
                "startDate": "2026-04-01",
                "endDate": "2026-04-07",
            },
            headers={"X-Dashboard-Admin-Key": "secret-key"},
        )

        self.assertEqual(response.status_code, 404)
        payload = response.json()
        self.assertEqual(payload["errorCode"], "OVERVIEW_DEBUG_DISABLED")
        build_overview_debug_response.assert_not_called()

    @patch.object(main_module, "build_overview_debug_response", return_value={"ok": True})
    def test_debug_route_requires_explicit_enable(
        self,
        build_overview_debug_response,
    ) -> None:
        os.environ["DASHBOARD_ADMIN_API_KEY"] = "secret-key"
        os.environ["DASHBOARD_ENABLE_OVERVIEW_DEBUG_API"] = "true"

        response = self.client.get(
            "/api/overview/debug",
            params={
                "startDate": "2026-04-01",
                "endDate": "2026-04-07",
            },
            headers={"X-Dashboard-Admin-Key": "secret-key"},
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["code"], 0)
        self.assertEqual(payload["data"], {"ok": True})
        build_overview_debug_response.assert_called_once()


if __name__ == "__main__":
    unittest.main()

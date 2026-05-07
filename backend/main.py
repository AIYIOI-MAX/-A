from __future__ import annotations

import base64
import binascii
from ipaddress import ip_address, ip_network
import logging
from pathlib import Path as FilePath
import secrets

from fastapi import Body, Depends, FastAPI, Path, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from backend.dashboard_query_service import (
    DashboardDataUnavailableError,
    DashboardQueryError,
    get_dashboard_detail,
    get_dashboard_meta,
    get_dashboard_summary,
)
from backend.database import ensure_local_env_loaded, get_database_url, get_engine, get_optional_env
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.material_library_service import (
    batch_upsert_material_classification,
    get_material_library_materials,
    upsert_material_classification,
)
from backend.material_recommendations_service import get_material_recommendations
from backend.data_import_service import (
    DataImportDataUnavailableError,
    DataImportQueryError,
    UploadPayload,
    create_data_import_job,
    get_data_import_job,
    list_recent_data_import_jobs,
    mark_data_import_job_failed,
)
from backend.overview_query_service import (
    OverviewDataUnavailableError,
    OverviewQueryError,
    build_overview_debug,
    get_overview_material_detail,
    get_overview_material_plan_detail,
    get_overview_materials,
)
from backend.kpi_progress_service import (
    delete_kpi_target,
    get_kpi_progress,
    get_kpi_targets,
    upsert_kpi_target,
)
from backend.account_operations_service import get_account_operations


OVERVIEW_API_LOGGER = logging.getLogger("overview.api")


AUTH_IDENTITY_HEADERS = (
    "x-authenticated-user",
    "x-forwarded-user",
    "x-auth-request-user",
    "x-remote-user",
)
LOCAL_DEV_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)
PROJECT_ROOT = FilePath(__file__).resolve().parent.parent
FRONTEND_DIST_DIR = PROJECT_ROOT / "dist"
FRONTEND_INDEX_FILE = FRONTEND_DIST_DIR / "index.html"
FRONTEND_RESERVED_PREFIXES = ("api", "docs", "redoc", "openapi.json", "healthz")


def error_response(
    status_code: int,
    message: str,
    *,
    error_code: str | None = None,
    details: dict[str, object] | None = None,
) -> JSONResponse:
    content: dict[str, object] = {
        "code": status_code,
        "message": message,
        "data": None,
    }
    if error_code:
        content["errorCode"] = error_code
    if details is not None:
        content["details"] = details

    return JSONResponse(
        status_code=status_code,
        content=content,
    )


class AdminAccessError(RuntimeError):
    def __init__(
        self,
        message: str,
        *,
        status_code: int = 403,
        error_code: str = "ADMIN_ACCESS_REQUIRED",
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.details = details or {}


def serialize_database_error(exc: Exception) -> str:
    message = str(exc).strip()
    return message or exc.__class__.__name__


def parse_bool_env(env_name: str, *, default: bool = False) -> bool:
    ensure_local_env_loaded()
    raw_value = get_optional_env(env_name)
    if raw_value is None:
        return default
    return raw_value.strip().lower() in {"1", "true", "yes", "on"}


def parse_csv_env(env_name: str) -> tuple[str, ...]:
    ensure_local_env_loaded()
    raw_value = get_optional_env(env_name)
    if raw_value is None:
        return ()

    return tuple(
        item.strip()
        for item in raw_value.split(",")
        if item.strip()
    )


def normalize_host(host: str | None) -> str:
    return (host or "").strip().strip("[]").lower()


def get_request_peer_host(request: Request) -> str | None:
    return request.client.host if request.client else None


def host_matches_trusted_entry(host: str | None, trusted_entry: str) -> bool:
    normalized_host = normalize_host(host)
    normalized_entry = normalize_host(trusted_entry)
    if not normalized_host or not normalized_entry:
        return False

    if normalized_host == normalized_entry:
        return True

    try:
        host_ip = ip_address(normalized_host)
    except ValueError:
        return False

    try:
        return host_ip in ip_network(normalized_entry, strict=False)
    except ValueError:
        return False


def get_trusted_proxy_entries() -> tuple[str, ...]:
    return parse_csv_env("DASHBOARD_TRUSTED_PROXY_IPS")


def is_request_from_trusted_proxy(request: Request) -> bool:
    peer_host = get_request_peer_host(request)
    return any(
        host_matches_trusted_entry(peer_host, trusted_entry)
        for trusted_entry in get_trusted_proxy_entries()
    )


def get_request_identity(request: Request) -> str | None:
    if not is_request_from_trusted_proxy(request):
        return None

    for header_name in AUTH_IDENTITY_HEADERS:
        raw_value = request.headers.get(header_name, "").strip()
        if raw_value:
            return raw_value
    return None


def parse_admin_key_from_request(request: Request) -> str | None:
    explicit_header = request.headers.get("x-dashboard-admin-key", "").strip()
    if explicit_header:
        return explicit_header

    authorization = request.headers.get("authorization", "").strip()
    if authorization.lower().startswith("bearer "):
        bearer_token = authorization[7:].strip()
        if bearer_token:
            return bearer_token

    return None


def is_loopback_host(host: str | None) -> bool:
    if not host:
        return False

    normalized_host = host.strip().strip("[]")
    if not normalized_host:
        return False

    if normalized_host.lower() == "localhost":
        return True

    try:
        return ip_address(normalized_host).is_loopback
    except ValueError:
        return False


def is_local_request(request: Request) -> bool:
    return is_loopback_host(get_request_peer_host(request))


def is_private_network_host(host: str | None) -> bool:
    if not host:
        return False

    normalized_host = host.strip().strip("[]")
    if not normalized_host:
        return False

    try:
        return ip_address(normalized_host).is_private
    except ValueError:
        return False


def is_private_network_request(request: Request) -> bool:
    return is_private_network_host(get_request_peer_host(request))


def frontend_dist_ready() -> bool:
    return FRONTEND_INDEX_FILE.is_file()


def resolve_frontend_file(path: str) -> FilePath | None:
    requested_path = path.strip().lstrip("/")
    if not requested_path:
        return None

    candidate = (FRONTEND_DIST_DIR / requested_path).resolve(strict=False)

    try:
        candidate.relative_to(FRONTEND_DIST_DIR.resolve(strict=False))
    except ValueError:
        return None

    if candidate.is_file():
        return candidate
    return None


def get_cors_allowed_origins() -> list[str]:
    configured_origins = list(parse_csv_env("DASHBOARD_CORS_ALLOW_ORIGINS"))
    if parse_bool_env("DASHBOARD_ENABLE_DEV_CORS", default=False):
        configured_origins.extend(LOCAL_DEV_CORS_ORIGINS)

    deduplicated: list[str] = []
    seen: set[str] = set()
    for origin in configured_origins:
        if origin in seen:
            continue
        deduplicated.append(origin)
        seen.add(origin)

    return deduplicated


def authorize_admin_request(request: Request) -> None:
    ensure_local_env_loaded()

    configured_admin_key = get_optional_env("DASHBOARD_ADMIN_API_KEY")
    provided_admin_key = parse_admin_key_from_request(request)
    if configured_admin_key and provided_admin_key:
        if secrets.compare_digest(provided_admin_key, configured_admin_key):
            return

    request_identity = get_request_identity(request)
    if request_identity:
        return

    if parse_bool_env("DASHBOARD_ALLOW_LOCAL_ADMIN", default=False) and is_local_request(request):
        return

    if (
        parse_bool_env("DASHBOARD_ALLOW_PRIVATE_NETWORK_ADMIN", default=False)
        and is_private_network_request(request)
    ):
        return

    raise AdminAccessError(
        "当前接口需要管理员访问凭证。",
        details={
            "acceptedIdentityHeaders": (
                list(AUTH_IDENTITY_HEADERS)
                if get_trusted_proxy_entries()
                else []
            ),
            "acceptedKeyHeaders": [
                "Authorization: Bearer <token>",
                "X-Dashboard-Admin-Key",
            ],
            "localRequest": is_local_request(request),
            "trustedProxyConfigured": bool(get_trusted_proxy_entries()),
            "trustedProxyRequest": is_request_from_trusted_proxy(request),
        },
    )


def require_admin_access(request: Request) -> None:
    authorize_admin_request(request)


def require_debug_access(request: Request) -> None:
    debug_enabled = parse_bool_env(
        "DASHBOARD_ENABLE_OVERVIEW_DEBUG_API",
        default=False,
    )
    if not debug_enabled:
        raise AdminAccessError(
            "调试接口已关闭。",
            status_code=404,
            error_code="OVERVIEW_DEBUG_DISABLED",
        )

    authorize_admin_request(request)


app = FastAPI(title="Dashboard Backend API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def log_overview_data_unavailable(exc: OverviewDataUnavailableError) -> None:
    details = exc.details if exc.details else None
    if exc.status_code >= 500:
        OVERVIEW_API_LOGGER.error(
            "Overview request failed [%s]: %s | details=%r",
            exc.error_code,
            str(exc),
            details,
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return

    OVERVIEW_API_LOGGER.warning(
        "Overview request unavailable [%s]: %s | details=%r",
        exc.error_code,
        str(exc),
        details,
    )


def require_engine():
    try:
        return get_engine()
    except RuntimeError as exc:
        raise DashboardDataUnavailableError(str(exc)) from exc


def require_overview_engine():
    try:
        get_database_url()
    except RuntimeError as exc:
        raise OverviewDataUnavailableError(
            "当前服务暂时不可用，请联系管理员检查数据源配置。",
            error_code="DATABASE_URL_NOT_CONFIGURED",
            details={"envName": "DATABASE_URL"},
        ) from exc

    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return engine
    except SQLAlchemyError as exc:
        raise OverviewDataUnavailableError(
            "当前服务暂时不可用，请联系管理员检查数据源。",
            error_code="DATABASE_CONNECTION_FAILED",
            details={"databaseError": serialize_database_error(exc)},
        ) from exc


def require_feature_engine():
    try:
        get_database_url()
    except RuntimeError as exc:
        raise FeatureDataUnavailableError(
            "当前服务暂时不可用，请检查 DATABASE_URL 配置。",
            error_code="DATABASE_URL_NOT_CONFIGURED",
            details={"envName": "DATABASE_URL"},
        ) from exc

    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return engine
    except SQLAlchemyError as exc:
        raise FeatureDataUnavailableError(
            "当前服务暂时不可用，请检查数据库连接。",
            error_code="DATABASE_CONNECTION_FAILED",
            details={"databaseError": serialize_database_error(exc)},
        ) from exc


def build_overview_debug_response(
    start_date: str,
    end_date: str,
    selected_type: str,
    selected_module: str,
    keyword: str | None,
    judgment_date: str | None = None,
) -> dict[str, object]:
    payload: dict[str, object] = {
        "databaseUrlConfigured": False,
        "databaseConnection": {
            "status": "not_checked",
        },
    }

    try:
        get_database_url()
        payload["databaseUrlConfigured"] = True
    except RuntimeError as exc:
        payload["databaseConnection"] = {
            "status": "failed",
            "errorCode": "DATABASE_URL_NOT_CONFIGURED",
            "message": str(exc),
        }
        return payload

    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        payload["databaseConnection"] = {
            "status": "failed",
            "errorCode": "DATABASE_CONNECTION_FAILED",
            "message": serialize_database_error(exc),
        }
        return payload

    payload["databaseConnection"] = {
        "status": "ok",
        "message": "database connection ok",
    }
    payload.update(
        build_overview_debug(
            engine=engine,
            start_date=start_date,
            end_date=end_date,
            selected_type=selected_type,
            selected_module=selected_module,
            keyword=keyword,
            reference_date=judgment_date,
        )
    )
    return payload


@app.exception_handler(DashboardQueryError)
async def dashboard_query_error_handler(_, exc: DashboardQueryError):
    return error_response(400, str(exc))


@app.exception_handler(DashboardDataUnavailableError)
async def dashboard_data_error_handler(_, exc: DashboardDataUnavailableError):
    return error_response(503, str(exc))


@app.exception_handler(OverviewQueryError)
async def overview_query_error_handler(_, exc: OverviewQueryError):
    return error_response(400, str(exc), error_code="OVERVIEW_QUERY_ERROR")


@app.exception_handler(OverviewDataUnavailableError)
async def overview_data_error_handler(_, exc: OverviewDataUnavailableError):
    log_overview_data_unavailable(exc)
    return error_response(
        exc.status_code,
        str(exc),
        error_code=exc.error_code,
        details=exc.details,
    )


@app.exception_handler(FeatureQueryError)
async def feature_query_error_handler(_, exc: FeatureQueryError):
    return error_response(400, str(exc), error_code="FEATURE_QUERY_ERROR")


@app.exception_handler(FeatureDataUnavailableError)
async def feature_data_error_handler(_, exc: FeatureDataUnavailableError):
    return error_response(
        exc.status_code,
        str(exc),
        error_code=exc.error_code,
        details=exc.details,
    )


@app.exception_handler(DataImportQueryError)
async def data_import_query_error_handler(_, exc: DataImportQueryError):
    return error_response(400, str(exc), error_code="DATA_IMPORT_QUERY_ERROR")


@app.exception_handler(DataImportDataUnavailableError)
async def data_import_data_error_handler(_, exc: DataImportDataUnavailableError):
    return error_response(
        exc.status_code,
        str(exc),
        error_code=exc.error_code,
        details=exc.details,
    )


@app.exception_handler(AdminAccessError)
async def admin_access_error_handler(_, exc: AdminAccessError):
    return error_response(
        exc.status_code,
        str(exc),
        error_code=exc.error_code,
        details=exc.details,
    )


@app.get("/")
def root():
    if frontend_dist_ready():
        return FileResponse(FRONTEND_INDEX_FILE)

    return {
        "message": "backend is running",
        "status": "ok",
        "mode": "live",
    }


@app.get("/healthz")
def healthz():
    return {
        "status": "ok",
    }


@app.get("/api/dashboard/meta")
def dashboard_meta(
    startDate: str = Query(...),
    endDate: str = Query(...),
):
    engine = require_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_dashboard_meta(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
        ),
    }


@app.get("/api/dashboard/summary")
def dashboard_summary(
    startDate: str = Query(...),
    endDate: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    metrics: str | None = Query(None),
    compareMode: str | None = Query(None),
    compareMonth: str | None = Query(None),
    compareStartDate: str | None = Query(None),
    compareEndDate: str | None = Query(None),
):
    engine = require_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_dashboard_summary(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            selected_type=selectedType,
            selected_module=selectedModule,
            metrics=metrics,
            compare_mode=compareMode,
            compare_month=compareMonth,
            compare_start_date=compareStartDate,
            compare_end_date=compareEndDate,
        ),
    }


@app.get("/api/dashboard/detail")
def dashboard_detail(
    startDate: str = Query(...),
    endDate: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    metrics: str | None = Query(None),
    compareMode: str | None = Query(None),
    compareMonth: str | None = Query(None),
    compareStartDate: str | None = Query(None),
    compareEndDate: str | None = Query(None),
):
    engine = require_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_dashboard_detail(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            selected_type=selectedType,
            selected_module=selectedModule,
            metrics=metrics,
            compare_mode=compareMode,
            compare_month=compareMonth,
            compare_start_date=compareStartDate,
            compare_end_date=compareEndDate,
        ),
    }


@app.get("/api/overview/debug", dependencies=[Depends(require_debug_access)])
def overview_debug(
    startDate: str = Query(...),
    endDate: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    keyword: str | None = Query(None),
    judgmentDate: str | None = Query(None),
    referenceDate: str | None = Query(None),
):
    return {
        "code": 0,
        "message": "success",
        "data": build_overview_debug_response(
            start_date=startDate,
            end_date=endDate,
            selected_type=selectedType,
            selected_module=selectedModule,
            keyword=keyword,
            judgment_date=judgmentDate or referenceDate,
        ),
    }


@app.get("/api/overview/materials")
def overview_materials(
    startDate: str = Query(...),
    endDate: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    keyword: str | None = Query(None),
    judgmentDate: str | None = Query(None),
    referenceDate: str | None = Query(None),
):
    engine = require_overview_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_overview_materials(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            selected_type=selectedType,
            selected_module=selectedModule,
            keyword=keyword,
            reference_date=judgmentDate or referenceDate,
        ),
    }


@app.get("/api/overview/material-detail")
def overview_material_detail(
    startDate: str = Query(...),
    endDate: str = Query(...),
    canonicalMaterialName: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    judgmentDate: str | None = Query(None),
    referenceDate: str | None = Query(None),
):
    engine = require_overview_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_overview_material_detail(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            canonical_material_name=canonicalMaterialName,
            selected_type=selectedType,
            selected_module=selectedModule,
            reference_date=judgmentDate or referenceDate,
        ),
    }


@app.get("/api/overview/material-plan-detail")
def overview_material_plan_detail(
    startDate: str = Query(...),
    endDate: str = Query(...),
    canonicalMaterialName: str = Query(...),
    date: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    judgmentDate: str | None = Query(None),
    referenceDate: str | None = Query(None),
):
    engine = require_overview_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_overview_material_plan_detail(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            canonical_material_name=canonicalMaterialName,
            delivery_date=date,
            selected_type=selectedType,
            selected_module=selectedModule,
            reference_date=judgmentDate or referenceDate,
        ),
    }


@app.get("/api/material-library/materials")
def material_library_materials(
    startMonth: str | None = Query(None),
    endMonth: str | None = Query(None),
    selectedModule: str = Query("all"),
    selectedType: str = Query("all"),
    selectedContent: str = Query("all"),
    selectedEditor: str = Query("all"),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_material_library_materials(
            engine=engine,
            start_month=startMonth,
            end_month=endMonth,
            selected_module=selectedModule,
            selected_type=selectedType,
            selected_content=selectedContent,
            selected_editor=selectedEditor,
        ),
    }


@app.post(
    "/api/material-library/classification/upsert",
    dependencies=[Depends(require_admin_access)],
)
def material_library_classification_upsert(
    payload: dict[str, object] = Body(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": upsert_material_classification(engine=engine, payload=payload),
    }


@app.post(
    "/api/material-library/classification/batch-upsert",
    dependencies=[Depends(require_admin_access)],
)
def material_library_classification_batch_upsert(
    payload: dict[str, list[dict[str, object]]] = Body(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": batch_upsert_material_classification(
            engine=engine,
            items=list(payload.get("items") or []),
        ),
    }


@app.get("/api/material-recommendations")
def material_recommendations(
    startDate: str = Query(...),
    endDate: str = Query(...),
    judgmentDate: str | None = Query(None),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_material_recommendations(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            judgment_date=judgmentDate,
            selected_type=selectedType,
            selected_module=selectedModule,
        ),
    }


@app.get("/api/kpi/targets")
def kpi_targets(
    targetMonth: str = Query(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_kpi_targets(
            engine=engine,
            target_month=targetMonth,
        ),
    }


@app.post("/api/kpi/targets/upsert", dependencies=[Depends(require_admin_access)])
def kpi_targets_upsert(
    payload: dict[str, object] = Body(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": upsert_kpi_target(engine=engine, payload=payload),
    }


@app.delete("/api/kpi/targets/{target_id}", dependencies=[Depends(require_admin_access)])
def kpi_targets_delete(
    target_id: int = Path(..., ge=1),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": delete_kpi_target(engine=engine, target_id=target_id),
    }


@app.get("/api/kpi/progress")
def kpi_progress(
    targetMonth: str = Query(...),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_kpi_progress(
            engine=engine,
            target_month=targetMonth,
            selected_type=selectedType,
            selected_module=selectedModule,
        ),
    }


@app.get("/api/account-operations")
def account_operations(
    startDate: str = Query(...),
    endDate: str = Query(...),
    selectedAccount: str | None = Query(None),
    focusAccount: str = Query("all"),
    focusPlanIdentifier: str | None = Query(None),
    focusMaterialName: str | None = Query(None),
    selectedType: str | None = Query(None),
    selectedModule: str | None = Query(None),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_account_operations(
            engine=engine,
            start_date=startDate,
            end_date=endDate,
            selected_account=selectedAccount or "all",
            focus_account=focusAccount,
            focus_plan_identifier=focusPlanIdentifier,
            focus_material_name=focusMaterialName,
            selected_type=selectedType,
            selected_module=selectedModule,
        ),
    }


@app.post("/api/data-import/jobs", dependencies=[Depends(require_admin_access)])
def data_import_jobs_create(
    payload: dict[str, object] = Body(...),
):
    engine = require_feature_engine()
    import_mode = str(payload.get("importMode") or "")
    file_items = payload.get("files") or []
    if not isinstance(file_items, list):
        raise DataImportQueryError("files 参数格式不正确。")

    uploads: list[UploadPayload] = []
    for item in file_items:
        if not isinstance(item, dict):
            raise DataImportQueryError("files 参数格式不正确。")
        file_key = str(item.get("fileKey") or "")
        original_name = str(item.get("originalName") or "")
        content_base64 = str(item.get("contentBase64") or "").strip()
        if not content_base64:
            continue
        try:
            content = base64.b64decode(content_base64, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise DataImportQueryError(
                f"{original_name or file_key}: 文件内容编码无效。"
            ) from exc
        uploads.append(
            UploadPayload(
                file_key=file_key,
                original_name=original_name,
                content=content,
            )
        )

    return {
        "code": 0,
        "message": "success",
        "data": create_data_import_job(
            engine=engine,
            import_mode=import_mode,
            uploads=uploads,
        ),
    }


@app.get("/api/data-import/jobs/{job_id}", dependencies=[Depends(require_admin_access)])
def data_import_jobs_detail(
    job_id: str = Path(..., min_length=1),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_data_import_job(
            engine=engine,
            job_id=job_id,
        ),
    }


@app.post(
    "/api/data-import/jobs/{job_id}/mark-failed",
    dependencies=[Depends(require_admin_access)],
)
def data_import_jobs_mark_failed(
    job_id: str = Path(..., min_length=1),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": mark_data_import_job_failed(
            engine=engine,
            job_id=job_id,
            error_code="DATA_IMPORT_JOB_ORPHANED",
            error_message="\u5bfc\u5165\u4efb\u52a1\u5728\u670d\u52a1\u91cd\u542f\u540e\u4e2d\u65ad\uff0c\u5df2\u6807\u8bb0\u4e3a\u5931\u8d25\u3002",
        ),
    }


@app.get("/api/data-import/jobs", dependencies=[Depends(require_admin_access)])
def data_import_jobs_recent(
    limit: int = Query(10, ge=1, le=50),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": list_recent_data_import_jobs(
            engine=engine,
            limit=limit,
        ),
    }


@app.get("/{full_path:path}", include_in_schema=False)
def frontend_app(full_path: str):
    normalized_path = full_path.strip("/")

    if not frontend_dist_ready():
        return error_response(404, "frontend bundle not found", error_code="FRONTEND_NOT_BUILT")

    if any(
        normalized_path == prefix or normalized_path.startswith(f"{prefix}/")
        for prefix in FRONTEND_RESERVED_PREFIXES
    ):
        return error_response(404, "not found", error_code="ROUTE_NOT_FOUND")

    asset_file = resolve_frontend_file(normalized_path)
    if asset_file:
        return FileResponse(asset_file)

    if FilePath(normalized_path).suffix:
        return error_response(404, "not found", error_code="ASSET_NOT_FOUND")

    return FileResponse(FRONTEND_INDEX_FILE)

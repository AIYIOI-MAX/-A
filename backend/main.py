from __future__ import annotations

import logging

from fastapi import Body, FastAPI, Path, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from backend.dashboard_query_service import (
    DashboardDataUnavailableError,
    DashboardQueryError,
    build_db_check,
    get_dashboard_detail,
    get_dashboard_meta,
    get_dashboard_summary,
)
from backend.database import get_database_url, get_engine
from backend.feature_page_errors import FeatureDataUnavailableError, FeatureQueryError
from backend.material_library_service import (
    batch_upsert_material_classification,
    get_material_library_materials,
    upsert_material_classification,
)
from backend.material_recommendations_service import get_material_recommendations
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


app = FastAPI(title="Dashboard Backend API")
OVERVIEW_API_LOGGER = logging.getLogger("overview.api")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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


def serialize_database_error(exc: Exception) -> str:
    message = str(exc).strip()
    return message or exc.__class__.__name__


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


@app.get("/")
def root():
    engine = require_engine()
    return {
        "message": "backend is running",
        "mode": "live",
        "dbCheck": build_db_check(engine),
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


@app.get("/api/overview/debug")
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
    keyword: str | None = Query(None),
    selectedType: str = Query("all"),
    selectedModule: str = Query("all"),
    maintenanceStatus: str = Query("all"),
    page: int = Query(1),
    pageSize: int = Query(20),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": get_material_library_materials(
            engine=engine,
            keyword=keyword,
            selected_type=selectedType,
            selected_module=selectedModule,
            maintenance_status=maintenanceStatus,
            page=page,
            page_size=pageSize,
        ),
    }


@app.post("/api/material-library/classification/upsert")
def material_library_classification_upsert(
    payload: dict[str, object] = Body(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": upsert_material_classification(engine=engine, payload=payload),
    }


@app.post("/api/material-library/classification/batch-upsert")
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


@app.post("/api/kpi/targets/upsert")
def kpi_targets_upsert(
    payload: dict[str, object] = Body(...),
):
    engine = require_feature_engine()
    return {
        "code": 0,
        "message": "success",
        "data": upsert_kpi_target(engine=engine, payload=payload),
    }


@app.delete("/api/kpi/targets/{target_id}")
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
    selectedAccount: str = Query("all"),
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
            selected_account=selectedAccount,
        ),
    }

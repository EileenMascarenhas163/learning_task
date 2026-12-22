from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.schemas.analytics import DashboardAnalyticsResponse
from app.services.analytics_service import AnalyticsService
from db.session import get_db

router = APIRouter(prefix="/analytics", tags=["analytics"], dependencies=[Depends(get_current_user)])


@router.get("/dashboard-kpis", response_model=DashboardAnalyticsResponse)
def get_dashboard_kpis(
    region: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    date_range: str = Query(default="all"),
    db: Session = Depends(get_db),
):
    """Fetch revenue KPIs and trend filtered by region, category, and date range."""
    service = AnalyticsService(db)
    return service.get_dashboard_kpis(region=region, category=category, date_range=date_range)

from typing import Dict, List
from pydantic import BaseModel, ConfigDict


class RevenuePoint(BaseModel):
    date: str
    revenue: float


class AnalyticsKPIs(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_revenue: float
    order_count: int
    aov: float


class AnalyticsDimensions(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    category_revenue: Dict[str, float]
    revenue_trend: List[RevenuePoint]


class DashboardAnalyticsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kpis: AnalyticsKPIs
    dimensions: AnalyticsDimensions

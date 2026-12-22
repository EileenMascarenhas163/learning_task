from collections import defaultdict
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.orm import Customer, Order, Product
from app.schemas.analytics import (
    AnalyticsDimensions,
    AnalyticsKPIs,
    DashboardAnalyticsResponse,
    RevenuePoint,
)


class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def get_dashboard_kpis(
        self,
        region: Optional[str] = None,
        category: Optional[str] = None,
        date_range: str = "all",
    ) -> DashboardAnalyticsResponse:
        stmt = select(Order).where(Order.status != "cancelled")

        if date_range == "today":
            start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
            stmt = stmt.where(Order.created_at >= start)
        elif date_range == "7d":
            stmt = stmt.where(Order.created_at >= datetime.now() - timedelta(days=7))
        elif date_range == "30d":
            stmt = stmt.where(Order.created_at >= datetime.now() - timedelta(days=30))

        orders = list(self.db.scalars(stmt).all())
        products = {p.product_id: p for p in self.db.scalars(select(Product)).all()}
        customers = {c.customer_id: c for c in self.db.scalars(select(Customer)).all()}

        norm_region = region.strip().lower() if region and region.strip().lower() != "all" else None
        norm_category = category.strip().lower() if category and category.strip().lower() != "all" else None

        filtered_orders = []
        for order in orders:
            if norm_region:
                cust = customers.get(order.customer_id)
                cust_city = (cust.city or "").strip().lower() if cust else ""
                if cust_city != norm_region:
                    continue

            if norm_category:
                has_cat = any(
                    (products.get(item.product_id).category or "").strip().lower() == norm_category
                    for item in order.order_items
                    if products.get(item.product_id)
                )
                if not has_cat:
                    continue

            filtered_orders.append(order)

        total_revenue = round(sum(float(o.total_amount or 0) for o in filtered_orders), 2)
        order_count = len(filtered_orders)
        aov = round(total_revenue / order_count, 2) if order_count > 0 else 0.0

        daily_rev: dict[str, float] = defaultdict(float)
        category_rev: dict[str, float] = defaultdict(float)

        for order in sorted(filtered_orders, key=lambda o: o.created_at or datetime.min):
            day_label = order.created_at.strftime("%Y-%m-%d") if order.created_at else "Recent"
            daily_rev[day_label] += float(order.total_amount or 0)

            for item in order.order_items:
                prod = products.get(item.product_id)
                cat_name = prod.category if (prod and prod.category) else "General"
                if norm_category and cat_name.strip().lower() != norm_category:
                    continue
                category_rev[cat_name] += float(prod.price if prod else 0) * (item.quantity or 1)

        revenue_trend = [
            RevenuePoint(date=day, revenue=round(val, 2))
            for day, val in daily_rev.items()
        ]

        return DashboardAnalyticsResponse(
            kpis=AnalyticsKPIs(
                total_revenue=total_revenue,
                order_count=order_count,
                aov=aov,
            ),
            dimensions=AnalyticsDimensions(
                category_revenue={k: round(v, 2) for k, v in category_rev.items()},
                revenue_trend=revenue_trend,
            ),
        )

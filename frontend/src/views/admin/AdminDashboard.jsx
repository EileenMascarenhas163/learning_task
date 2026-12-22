import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { DashboardFilterBar } from './dashboard/DashboardFilterBar.jsx';
import { DashboardKpiCards } from './dashboard/DashboardKpiCards.jsx';
import { DashboardCharts } from './dashboard/DashboardCharts.jsx';
import { DashboardCentresGrid } from './dashboard/DashboardCentresGrid.jsx';

const DEFAULT_FILTERS = { region: 'all', status: 'all', category: 'all', dateRange: 'all' };

export function AdminDashboard() {
  const { appState } = useApp();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const orders = appState.adminData?.orders || [];
  const inventory = appState.adminData?.inventory || [];
  const shipments = appState.adminData?.shipments || [];
  const centres = appState.adminData?.centres || [];
  const products = appState.adminData?.products || [];
  const customers = appState.adminData?.customers || [];

  const prodMap = useMemo(() => new Map(products.map((p) => [p.product_id, p])), [products]);
  const custMap = useMemo(() => new Map(customers.map((c) => [c.customer_id, c])), [customers]);

  const prodCityMap = useMemo(() => {
    const map = new Map();
    inventory.forEach((inv) => {
      const c = centres.find((cen) => cen.centre_id === inv.centre_id);
      if (c?.city) {
        if (!map.has(inv.product_id)) map.set(inv.product_id, new Set());
        map.get(inv.product_id).add(c.city.toLowerCase());
      }
    });
    return map;
  }, [inventory, centres]);

  const centreCities = useMemo(() => Array.from(new Set(centres.map((c) => c.city).filter(Boolean))), [centres]);
  const productCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const matchesRegion = (order, targetRegion) => {
    if (targetRegion === 'all') return true;
    const regionLower = targetRegion.toLowerCase();
    const cust = custMap.get(order.customer_id);
    if (cust?.address?.toLowerCase().includes(regionLower)) return true;
    return (order.product_ids || []).some((pid) => prodCityMap.get(pid)?.has(regionLower));
  };

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (filters.status !== 'all' && o.status !== filters.status) return false;
        if (filters.dateRange !== 'all' && o.created_at) {
          const orderDate = new Date(o.created_at);
          const now = new Date();
          if (filters.dateRange === 'today' && orderDate.toDateString() !== now.toDateString()) return false;
          if (filters.dateRange === '7d' && orderDate < new Date(now.getTime() - 7 * 86400000)) return false;
          if (filters.dateRange === '30d' && orderDate < new Date(now.getTime() - 30 * 86400000)) return false;
        }
        if (filters.region !== 'all' && !matchesRegion(o, filters.region)) return false;
        if (filters.category !== 'all') {
          const hasCat = (o.product_ids || []).some((pid) => prodMap.get(pid)?.category === filters.category);
          if (!hasCat) return false;
        }
        return true;
      }),
    [orders, filters, prodMap, custMap, prodCityMap]
  );

  const activeOrders = useMemo(() => filteredOrders.filter((o) => o.status !== 'cancelled'), [filteredOrders]);
  const cancelledOrders = useMemo(() => filteredOrders.filter((o) => o.status === 'cancelled'), [filteredOrders]);

  const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const lostRevenue = cancelledOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const aov = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;

  const filteredInventory = inventory.filter((i) => {
    if (filters.region !== 'all') {
      const c = centres.find((cen) => cen.centre_id === i.centre_id);
      if (!c || c.city.toLowerCase() !== filters.region.toLowerCase()) return false;
    }
    if (filters.category !== 'all') {
      const p = prodMap.get(i.product_id);
      if (!p || p.category !== filters.category) return false;
    }
    return true;
  });

  const totalInventoryUnits = filteredInventory.reduce(
    (s, i) => s + (i.quantity_available || 0) + (i.quantity_reserved || 0),
    0
  );
  const inventoryValuation = filteredInventory.reduce((s, i) => {
    const p = prodMap.get(i.product_id);
    const qty = (i.quantity_available || 0) + (i.quantity_reserved || 0);
    return s + qty * (p?.price || 0);
  }, 0);

  const filteredCentres = centres.filter((c) => {
    if (filters.region !== 'all') return c.city.toLowerCase() === filters.region.toLowerCase();
    return true;
  });

  const totalCap = filteredCentres.reduce((s, c) => s + (c.capacity || 0), 0);
  const totalLoad = filteredCentres.reduce((s, c) => s + (c.current_load || 0), 0);
  const networkPct = totalCap > 0 ? Math.round((totalLoad / totalCap) * 100) : 0;
  const activeShipmentsCount = shipments.filter((s) => s.status !== 'delivered').length;

  return (
    <>
      <DashboardFilterBar
        filters={filters}
        totalOrders={orders.length}
        filteredCount={filteredOrders.length}
        centreCities={centreCities}
        productCategories={productCategories}
        onFilterChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />

      <DashboardKpiCards
        totalRevenue={totalRevenue}
        activeOrderCount={activeOrders.length}
        aov={aov}
        lostRevenue={lostRevenue}
        cancelledOrderCount={cancelledOrders.length}
        networkPct={networkPct}
        totalLoad={totalLoad}
        totalCap={totalCap}
        regionLabel={filters.region === 'all' ? 'All hubs' : filters.region}
        inventoryValuation={inventoryValuation}
        totalInventoryUnits={totalInventoryUnits}
        activeShipmentsCount={activeShipmentsCount}
      />

      <DashboardCharts activeOrders={activeOrders} prodMap={prodMap} />

      <DashboardCentresGrid filteredCentres={filteredCentres} />
    </>
  );
}

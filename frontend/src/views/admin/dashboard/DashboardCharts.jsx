import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

export function DashboardCharts({ activeOrders, prodMap }) {
  const revenueCanvasRef = useRef(null);
  const categoryCanvasRef = useRef(null);
  const revenueChartRef = useRef(null);
  const categoryChartRef = useRef(null);

  useEffect(() => {
    const revenueCtx = revenueCanvasRef.current;
    const categoryCtx = categoryCanvasRef.current;
    if (!revenueCtx) return;

    if (revenueChartRef.current) revenueChartRef.current.destroy();
    if (categoryChartRef.current) categoryChartRef.current.destroy();

    const revData = {};
    [...activeOrders]
      .sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0))
      .forEach((o) => {
        const d = o.created_at ? new Date(o.created_at).toLocaleDateString() : 'Recent';
        revData[d] = (revData[d] || 0) + Number(o.total_amount || 0);
      });

    const dates = Object.keys(revData);

    revenueChartRef.current = new Chart(revenueCtx, {
      type: 'line',
      data: {
        labels: dates.length > 0 ? dates : ['No Data'],
        datasets: [
          {
            label: 'Revenue (₹)',
            data: dates.length > 0 ? dates.map((d) => revData[d]) : [0],
            borderColor: '#4f46e5',
            backgroundColor: 'rgba(79, 70, 229, 0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 12, font: { weight: '600' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ₹${Number(ctx.raw).toFixed(2)}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: '#f1f5f9' },
            ticks: { callback: (val) => '₹' + val },
          },
        },
      },
    });

    if (categoryCtx) {
      const catTotals = {};
      activeOrders.forEach((o) => {
        (o.product_ids || []).forEach((pid) => {
          const p = prodMap.get(pid);
          const cat = p?.category || 'General';
          catTotals[cat] = (catTotals[cat] || 0) + (p?.price || 0);
        });
      });

      const catLabels = Object.keys(catTotals);
      const catValues = Object.values(catTotals);

      categoryChartRef.current = new Chart(categoryCtx, {
        type: 'doughnut',
        data: {
          labels: catLabels.length > 0 ? catLabels : ['No items'],
          datasets: [
            {
              data: catValues.length > 0 ? catValues : [1],
              backgroundColor: ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'],
              borderWidth: 2,
              borderColor: '#ffffff',
            },
          ],
        },
        options: {
          cutout: '68%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 10, padding: 10, font: { size: 11, weight: '600' } },
            },
          },
        },
      });
    }

    return () => {
      if (revenueChartRef.current) revenueChartRef.current.destroy();
      if (categoryChartRef.current) categoryChartRef.current.destroy();
    };
  }, [activeOrders, prodMap]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <section className="panel lg:col-span-2">
        <div className="panel-heading">
          <div>
            <h3>Revenue Trend</h3>
            <p>Daily revenue across non-cancelled orders in selected scope.</p>
          </div>
        </div>
        <div style={{ position: 'relative', height: '240px', width: '100%' }}>
          <canvas ref={revenueCanvasRef} id="revenueChart" />
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Sales by Category</h3>
            <p>Revenue breakdown across active order items.</p>
          </div>
        </div>
        <div style={{ position: 'relative', height: '220px', display: 'flex', justifyContent: 'center' }}>
          <canvas ref={categoryCanvasRef} id="categoryChart" />
        </div>
      </section>
    </div>
  );
}

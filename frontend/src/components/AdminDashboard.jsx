import { useCallback, useEffect, useState } from 'react';

const REFRESH_INTERVAL_MS = 30_000;

const fetchDashboardData = async () => {
  const response = await fetch('/api/admin/metrics');
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return response.json();
};

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const dashboardData = await fetchDashboardData();
      setData(dashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, REFRESH_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [fetchData]);

  const metrics = Array.isArray(data)
    ? data
    : Object.entries(data || {}).map(([label, value]) => ({ label, value }));

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>Admin Dashboard</h1>
      </header>

      {error && <p role="alert" className="dashboard-error">{error}</p>}

      {loading && !data ? (
        <p aria-live="polite">Loading dashboard...</p>
      ) : (
        <div className="dashboard-metrics">
          {metrics.map((metric) => (
            <article className="metric-card" key={metric.label}>
              <h2>{metric.label}</h2>
              <strong>{metric.value}</strong>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

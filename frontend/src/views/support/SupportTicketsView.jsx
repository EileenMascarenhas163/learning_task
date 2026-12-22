import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest } from '../../state.js';

const TICKET_STATUSES = ['OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED'];

export function SupportTicketsView() {
  const { appState, setView, showModal, showToast } = useApp();
  const [statusFilter, setStatusFilter] = useState('');
  const [notesDraft, setNotesDraft] = useState({});

  const allTickets = appState.supportTickets || [];
  const tickets = statusFilter
    ? allTickets.filter((t) => t.status === statusFilter)
    : allTickets;

  const handleStatusChange = async (ticketId, newStatus) => {
    const resolution_notes = (notesDraft[ticketId] || '').trim() || null;
    try {
      await apiRequest(`/api/v1/tickets/${ticketId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus, resolution_notes }),
      });
      showToast(`Ticket ${ticketId} updated to ${newStatus}.`, 'success');
      setView('ticket');
    } catch (err) {
      showModal({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3>Support Tickets ({tickets.length})</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review and resolve customer support &amp; escalation tickets.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <select
            className="table-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter tickets by status"
          >
            <option value="">Status: All</option>
            {TICKET_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="primary-button text-xs sm:text-sm py-2 px-3.5 whitespace-nowrap"
            onClick={() => setView('ticket')}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="data-table min-w-[780px] w-full">
          <thead>
            <tr>
              <th>Ticket ID</th>
              <th>Customer</th>
              <th>Category &amp; Priority</th>
              <th>Subject &amp; Description</th>
              <th>Status</th>
              <th>Resolution Notes</th>
              <th style={{ textAlign: 'right' }}>Created</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No support tickets found.
                </td>
              </tr>
            ) : (
              tickets.map((t) => (
                <tr key={t.ticket_id}>
                  <td>
                    <code>{t.ticket_id}</code>
                    {t.order_id && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Order: {t.order_id}
                      </div>
                    )}
                  </td>
                  <td>
                    <code>{t.customer_id}</code>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '12px' }}>{t.category}</div>
                    <div style={{ fontSize: '11px', color: t.priority === 'HIGH' || t.priority === 'URGENT' ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 600 }}>
                      {t.priority}
                    </div>
                  </td>
                  <td style={{ maxWidth: '260px' }}>
                    <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)' }}>{t.subject}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{t.description}</div>
                  </td>
                  <td>
                    <select
                      value={t.status}
                      onChange={(e) => handleStatusChange(t.ticket_id, e.target.value)}
                      style={{
                        padding: '5px 8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: '1px solid var(--border)',
                        background: '#ffffff',
                        cursor: 'pointer',
                      }}
                    >
                      {TICKET_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="table-search-input"
                      style={{ width: '160px', padding: '5px 8px', fontSize: '12px', border: '1px solid var(--border)', borderRadius: '6px' }}
                      placeholder="Add note..."
                      value={notesDraft[t.ticket_id] ?? (t.resolution_notes || '')}
                      onChange={(e) => setNotesDraft((prev) => ({ ...prev, [t.ticket_id]: e.target.value }))}
                    />
                  </td>
                  <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {t.created_at ? new Date(t.created_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

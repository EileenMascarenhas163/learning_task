import React from 'react';

const ICONS = {
  success: (
    <div className="modal-icon modal-icon-success">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    </div>
  ),
  error: (
    <div className="modal-icon modal-icon-error">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </div>
  ),
  warning: (
    <div className="modal-icon modal-icon-warning">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    </div>
  ),
  info: (
    <div className="modal-icon modal-icon-info">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    </div>
  ),
};

export function Modal({ modal, onClose }) {
  if (!modal) return null;

  const {
    title = 'Notification',
    message = '',
    type = 'info',
    confirmText = 'Got it',
    cancelText = null,
    onConfirm = null,
    onCancel = null,
  } = modal;

  const showCancel = typeof onConfirm === 'function';

  const handleConfirm = () => {
    onClose();
    if (typeof onConfirm === 'function') onConfirm();
  };

  const handleCancel = () => {
    onClose();
    if (typeof onCancel === 'function') onCancel();
  };

  return (
    <div
      id="app-modal-overlay"
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (showCancel) handleCancel();
          else handleConfirm();
        }
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true">
        {ICONS[type] || ICONS.info}
        <h3 className="modal-title">{title}</h3>
        <p className="modal-message">{message}</p>
        <div className={`modal-actions flex ${showCancel ? 'flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 w-full' : 'flex-col w-full'}`}>
          {showCancel && (
            <button
              type="button"
              id="modal-cancel-btn"
              className="modal-btn flex-1 py-2.5 px-5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 font-bold text-sm cursor-pointer hover:bg-slate-100 transition-colors"
              onClick={handleCancel}
            >
              {cancelText || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            id="modal-confirm-btn"
            className="primary-button modal-btn flex-1 py-2.5 px-5 rounded-lg font-bold text-sm cursor-pointer"
            onClick={handleConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// ... existing code ...
import { state } from '../state.js';
import { Icon } from './Icon.js';

export const Sidebar = () => {
  const role = state.user?.role || 'customer';
  const menu = role === 'admin' ? [
    { id: 'dashboard', label: 'Dashboard',  icon: 'dashboard' },
    { id: 'inventory', label: 'Inventory',  icon: 'box'       },
    { id: 'products',  label: 'Products',   icon: 'tag'       },
    { id: 'orders',    label: 'Orders',     icon: 'cart'      },
    { id: 'shipments', label: 'Shipments',  icon: 'truck'     },
    { id: 'centers',   label: 'Centres',    icon: 'building'  }
  ] : [
    { id: 'dashboard', label: 'Overview',    icon: 'home'  },
    { id: 'profile',   label: 'Profile',  icon: 'user'  },
    //{ id: 'place order', label: 'Place Order', icon: 'plus'  },
    { id: 'orders',    label: 'Orders',   icon: 'cart'  },
   // { id: 'track',     label: 'Track Order', icon: 'pin'   }
  ];

  const userInitial  = (state.user?.name || state.user?.username || 'U')[0].toUpperCase();
  const userName     = state.user?.name || (role === 'admin' ? 'Operations Admin' : 'Valued Customer');
  const roleLabel    = role === 'admin' ? 'Operations Admin' : 'Store Customer';
  const portalLabel  = role === 'admin' ? 'Fulfilment Operations' : ' ';

  return `
    <aside id="app-sidebar" class="sidebar" aria-label="Main Navigation">
      <!-- Brand Area -->
      <div class="sidebar-brand-area">
        <div class="flex items-center gap-3 min-w-0">
          <span class="brand-mark">R</span>
          <div class="min-w-0">
            <strong class="sidebar-brand-title block truncate">RetailCo</strong>
            <div class="sidebar-portal-label truncate">${portalLabel}</div>
          </div>
        </div>

        <!-- Mobile Close Button (Hidden on md+) -->
        <button
          type="button"
          class="mobile-close-btn md:hidden"
          onclick="window.toggleMobileNav(false)"
          aria-label="Close navigation"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <!-- Navigation Items -->
      <nav class="sidebar-nav-container">
        ${menu.map(item => `
          <button
            type="button"
            class="nav-item ${state.activeView === item.id ? 'active' : ''}"
            onclick="window.setView('${item.id}'); window.toggleMobileNav(false);"
          >
            <span class="nav-icon">${Icon(item.icon)}</span>
            <span class="truncate">${item.label}</span>
          </button>
        `).join('')}
      </nav>

      <!-- User Footer -->
      <div class="sidebar-user-footer">
        <div class="sidebar-user-avatar">${userInitial}</div>
        <div class="min-w-0 flex-1">
          <div class="sidebar-user-name truncate">${userName}</div>
          <div class="sidebar-user-role truncate">${roleLabel}</div>
        </div>
        <div class="sidebar-user-status-dot flex-shrink-0" title="Active session"></div>
      </div>
    </aside>`;
};
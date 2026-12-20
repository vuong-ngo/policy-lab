import React from 'react';
import { ShieldCheck, ExternalLink } from 'lucide-react';

export default function Sidebar({
  navGroups,
  activeTab,
  onSelectTab,
  labMode,
  moodleUrl,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <ShieldCheck size={21} />
          </div>
          <div>
            <div className="brand-title">Policy Lab · CTĐT</div>
            <div className="brand-sub">OPA · Cedar · Keycloak</div>
          </div>
        </div>

        <nav className="stack-md" aria-label="Điều hướng chính">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span className="nav-btn-badge">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-meta-row">
            <span>OIDC Realm</span>
            <span className="sidebar-code">k6-lab</span>
          </div>
          <div className="sidebar-meta-row">
            <span>Môi trường</span>
            <span className="sidebar-code">{labMode ? 'Lab Demo' : 'Standard'}</span>
          </div>
          <a
            className="sidebar-link"
            href={moodleUrl}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={14} />
            Mở Moodle LMS
          </a>
        </div>
      </aside>
    </>
  );
}

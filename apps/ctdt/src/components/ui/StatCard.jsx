import React from 'react';

export default function StatCard({ label, value, sub, icon: Icon, tone = 'brand', onClick }) {
  const interactive = typeof onClick === 'function';
  return (
    <div
      className={`stat-card ${interactive ? 'interactive' : ''}`}
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <span className={`stat-icon ${tone !== 'brand' ? tone : ''}`}>
            <Icon size={17} />
          </span>
        )}
      </div>
      <div className="stat-value tabular">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

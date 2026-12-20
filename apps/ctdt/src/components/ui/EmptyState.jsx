import React from 'react';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state-icon">
          <Icon size={20} />
        </div>
      )}
      {title && <strong style={{ color: 'var(--ink)' }}>{title}</strong>}
      {description && <p className="text-sm text-muted" style={{ maxWidth: 420 }}>{description}</p>}
      {action}
    </div>
  );
}

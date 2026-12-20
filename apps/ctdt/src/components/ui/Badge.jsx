import React from 'react';

const VARIANT_MAP = {
  allow: 'badge-allow',
  deny: 'badge-deny',
  warn: 'badge-warn',
  info: 'badge-info',
  neutral: 'badge-neutral',
  opa: 'badge-opa',
  cedar: 'badge-cedar',
  keycloak: 'badge-keycloak',
};

export default function Badge({ variant = 'neutral', children, className = '' }) {
  const variantClass = VARIANT_MAP[variant] || 'badge-neutral';
  return <span className={`badge ${variantClass} ${className}`.trim()}>{children}</span>;
}

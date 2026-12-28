import React from 'react';

export default function FlatBadge({ label, bg, color, minWidth, style = {} }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '3px 12px',
        minWidth,
        borderRadius: 6,
        fontSize: 13,
        fontWeight: 600,
        backgroundColor: bg,
        color,
        whiteSpace: 'nowrap',
        lineHeight: 1.4,
        ...style,
      }}
    >
      {label}
    </span>
  );
}

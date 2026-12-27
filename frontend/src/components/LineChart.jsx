import React from 'react'

// Very small SVG line chart: <LineChart rows={vitals} field="heart_rate" label="Heart rate" />
// rows are newest-first (as the API returns them); the chart draws oldest -> newest.
export default function LineChart({ rows, field, label, color = '#0b7285' }) {
  const points = [...rows].reverse().filter((r) => r[field] != null)
  if (points.length < 2) return <div className="chart-empty">{label}: need at least 2 readings</div>
  const values = points.map((r) => Number(r[field]))
  const min = Math.min(...values), max = Math.max(...values)
  const W = 300, H = 90, pad = 8
  const x = (i) => pad + (i * (W - 2 * pad)) / (points.length - 1)
  const y = (v) => H - pad - ((v - min) / (max - min || 1)) * (H - 2 * pad)
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  return (
    <div className="chart">
      <div className="chart-title">{label} <b>{values[values.length - 1]}</b> <small>(min {min}, max {max})</small></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <path d={path} fill="none" stroke={color} strokeWidth="2" />
        {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill={color} />)}
      </svg>
    </div>
  )
}

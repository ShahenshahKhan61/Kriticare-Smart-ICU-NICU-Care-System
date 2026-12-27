import React, { useState } from 'react'
import { api, downloadCsv } from '../api.js'
import { Card, money, useLoad } from '../components/ui.jsx'

export default function Reports() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const q = `from=${from}&to=${to}`
  const { data: r } = useLoad(() => api.get(`/reports/summary?${q}`), [from, to])
  return (
    <>
      <div className="page-head">
        <h2>Hospital reports</h2>
        <button className="btn primary" onClick={() => downloadCsv(`/reports/summary?${q}&format=csv`, 'kriticare-report.csv')}>Download CSV (for government / management)</button>
      </div>
      <Card>
        <div className="filters">
          <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <small className="muted">Leave empty for all time.</small>
        </div>
      </Card>
      {r && (
        <>
          <div className="stats">
            <div className="stat"><span>{r.admissions.n}</span>Admissions<small>ICU {r.admissions.icu || 0} · NICU {r.admissions.nicu || 0}</small></div>
            <div className="stat"><span>{r.discharges}</span>Discharges</div>
            <div className="stat"><span>{r.bedOccupancy.percent}%</span>Bed occupancy now<small>{r.bedOccupancy.occupied}/{r.bedOccupancy.total} beds</small></div>
            <div className="stat"><span>{money(r.revenue.total)}</span>Revenue<small>{r.revenue.bills} bills</small></div>
          </div>
          <div className="two-col">
            <Card title="Revenue breakdown">
              <table><tbody>
                <tr><td>Bed charges</td><td>{money(r.revenue.bed)}</td></tr><tr><td>Equipment charges</td><td>{money(r.revenue.equipment)}</td></tr>
                <tr><td>Oxygen charges</td><td>{money(r.revenue.oxygen)}</td></tr><tr><td>Other services</td><td>{money(r.revenue.other)}</td></tr>
                <tr><td><b>Total</b></td><td><b>{money(r.revenue.total)}</b></td></tr>
              </tbody></table>
            </Card>
            <Card title="Top diagnoses">
              <table><tbody>{r.byDisease.map((d) => <tr key={d.disease}><td>{d.disease}</td><td>{d.patients}</td></tr>)}</tbody></table>
            </Card>
            <Card title="Average stay (hours)">
              <table><tbody>{r.stay.map((s) => <tr key={s.type}><td>{s.type}</td><td>{s.avg_stay_hours}</td></tr>)}</tbody></table>
              {!r.stay.length && <p className="muted">No discharges yet.</p>}
            </Card>
            <Card title="Equipment usage (hours)">
              <table><tbody>{r.equipmentHours.map((e) => <tr key={e.type}><td>{e.type}</td><td>{e.hours}</td></tr>)}</tbody></table>
              <p>Alerts raised: <b>{r.alerts.n || 0}</b> (critical {r.alerts.critical || 0})</p>
            </Card>
          </div>
        </>
      )}
    </>
  )
}

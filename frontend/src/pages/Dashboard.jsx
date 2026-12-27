import React, { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, useLoad, when } from '../components/ui.jsx'

export default function Dashboard() {
  const user = getUser()
  const { data } = useLoad(() => api.get('/reports/dashboard'))
  const canSeeAlerts = ['admin', 'doctor', 'nurse'].includes(user.role)
  const alerts = useLoad(() => (canSeeAlerts ? api.get('/reports/alerts?unread=1') : Promise.resolve([])))
  const clinical = useLoad(() => (canSeeAlerts ? api.get('/reports/clinical-overview') : Promise.resolve([])))
  useEffect(() => {
    if (!canSeeAlerts) return
    const timer = setInterval(() => clinical.reload(), 15000)
    return () => clearInterval(timer)
  }, []) // refresh the overview every 15 seconds
  if (!data) return <p>Loading...</p>
  const { patients, beds, equipment, alerts: al } = data
  return (
    <>
      <h2>Dashboard</h2>
      <div className="stats">
        <div className="stat"><span>{patients.n}</span>Admitted patients<small>ICU {patients.icu || 0} · NICU {patients.nicu || 0}</small></div>
        <div className="stat"><span>{beds.available || 0}/{beds.total}</span>Beds available<small>{beds.occupied || 0} occupied · {beds.cleaning || 0} cleaning</small></div>
        <div className="stat"><span>{equipment.available || 0}/{equipment.total}</span>Equipment available<small>{equipment.in_use || 0} in use · {equipment.maintenance || 0} maintenance</small></div>
        <div className={'stat ' + (al.critical > 0 ? 'danger' : '')}><span>{al.unread || 0}</span>Unread alerts<small>{al.critical || 0} critical</small></div>
      </div>
      {canSeeAlerts && (
        <Card title="Admitted patient health overview" right={<span className="muted small-note">Refreshes every 15 seconds · readings are manually recorded</span>}>
          {clinical.error && <p className="msg error">Could not load patient health overview: {clinical.error}</p>}
          {clinical.data?.length ? (
            <div className="table-wrap">
              <table className="clinical-table">
                <thead><tr><th>Patient</th><th>Ward / Bed</th><th>Oxygen</th><th>Heart rate</th><th>Blood pressure</th><th>Temp.</th><th>Resp. rate</th><th>Fluid balance (24h)</th><th>Last recorded</th><th>Condition / Alert</th></tr></thead>
                <tbody>
                  {clinical.data.map((p) => (
                    <tr key={p.patient_id}>
                      <td><Link to={`/patients/${p.patient_id}`}>{p.name}</Link><small className="clinical-sub">{p.type} · {p.disease_diagnosed || 'Diagnosis not recorded'}</small></td>
                      <td>{p.bed_name || 'Not assigned'}</td>
                      <td>{p.oxygen_level == null ? '—' : `${p.oxygen_level}%`}</td>
                      <td>{p.heart_rate == null ? '—' : `${p.heart_rate} bpm`}</td>
                      <td>{p.bp_systolic == null ? '—' : `${p.bp_systolic}/${p.bp_diastolic ?? '—'}`}</td>
                      <td>{p.temperature == null ? '—' : `${p.temperature} °C`}</td>
                      <td>{p.resp_rate == null ? '—' : `${p.resp_rate}/min`}</td>
                      <td>In: {Number(p.fluid_intake_24h || 0)} ml<br />Out: {Number(p.fluid_output_24h || 0)} ml<br />Balance: {Number(p.fluid_intake_24h || 0) - Number(p.fluid_output_24h || 0)} ml</td>
                      <td>{p.record_time ? when(p.record_time) : 'No readings yet'}</td>
                      <td>{p.alert_severity ? <><Badge color={p.alert_severity === 'critical' ? 'red' : 'yellow'}>{p.alert_severity}</Badge><small className="clinical-sub">{p.alert_message}</small></> : <Badge color={p.record_time ? 'green' : 'gray'}>{p.record_time ? 'No unread alert' : 'Awaiting readings'}</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">{clinical.data ? 'No admitted patients found.' : 'Loading patient health overview...'}</p>}
          <p className="muted small-note">This screen shows the latest saved observations and fluid totals from the last 24 hours. It is not a live medical-device monitor. Clinical thresholds and alerts must be validated by qualified hospital clinicians before real clinical use.</p>
        </Card>
      )}
      {canSeeAlerts && (
        <Card title="Latest unread alerts" right={<Link to="/alerts">View all</Link>}>
          {alerts.data?.length ? (
            <table>
              <tbody>
                {alerts.data.slice(0, 6).map((a) => (
                  <tr key={a.alert_id}>
                    <td><Badge color={a.severity === 'critical' ? 'red' : 'yellow'}>{a.severity}</Badge></td>
                    <td><Link to={`/patients/${a.patient_id}`}>{a.patient_name}</Link></td>
                    <td>{a.message}</td>
                    <td>{when(a.alert_time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No unread alerts.</p>}
        </Card>
      )}
    </>
  )
}

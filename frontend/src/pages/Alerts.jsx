import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { Badge, Card, useLoad, when } from '../components/ui.jsx'

export default function Alerts() {
  const { data, reload } = useLoad(() => api.get('/reports/alerts'))
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function markRead(id) {
    if (savingId !== null) return
    setSavingId(id)
    setError('')
    setSuccess('')
    try {
      await api.put(`/reports/alerts/${id}/read`)
      setSuccess('Alert marked as read.')
      await reload()
    } catch (err) {
      setError(err.message || 'Could not mark this alert as read. Please try again.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <>
      <h2>Clinical alerts</h2>
      {error && <p role="alert" className="error">{error}</p>}
      {success && <p role="status" className="success">{success}</p>}
      <Card>
        <table>
          <thead><tr><th>Time</th><th>Patient</th><th>Type</th><th>Severity</th><th>Message</th><th></th></tr></thead>
          <tbody>
            {(data || []).map((a) => (
              <tr key={a.alert_id} className={Number(a.is_read) ? 'dim' : ''}>
                <td>{when(a.alert_time)}</td>
                <td><Link to={`/patients/${a.patient_id}`}>{a.patient_name}</Link></td>
                <td>{a.alert_type}</td>
                <td><Badge color={a.severity === 'critical' ? 'red' : 'yellow'}>{a.severity}</Badge></td>
                <td>{a.message}</td>
                <td>{!Number(a.is_read) && (
                  <button type="button" className="btn small" disabled={savingId !== null} onClick={() => markRead(a.alert_id)}>
                    {savingId === a.alert_id ? 'Saving…' : 'Mark read'}
                  </button>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.length && <p className="muted">No alerts yet.</p>}
      </Card>
    </>
  )
}

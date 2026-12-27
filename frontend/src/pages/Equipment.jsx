import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, Message, eqColor, money, useForm, useLoad, when } from '../components/ui.jsx'

export default function Equipment() {
  const user = getUser()
  const eq = useLoad(() => api.get('/resources/equipment'))
  const usage = useLoad(() => api.get('/resources/equipment-usage'))
  const patients = useLoad(() => api.get('/patients?status=admitted'))
  const [error, setError] = useState('')
  const [target, setTarget] = useState({}) // chosen patient per equipment row
  const { form, set, reset } = useForm({ name: '', type: '', rate_per_hour: '', next_maintenance: '' })
  const refresh = () => { eq.reload(); usage.reload() }
  const canAssign = ['admin', 'doctor', 'nurse'].includes(user.role)

  async function act(fn) { try { await fn(); setError(''); refresh() } catch (e) { setError(e.message) } }

  return (
    <>
      <h2>Equipment management</h2>
      <Message error={error} />
      <Card title="Equipment list">
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>Status</th><th>Used by</th><th>Charge/hour</th><th>Next maintenance</th><th>Actions</th></tr></thead>
          <tbody>
            {(eq.data || []).map((e) => (
              <tr key={e.equipment_id}>
                <td>{e.name}</td><td>{e.type}</td>
                <td><Badge color={eqColor[e.status]}>{e.status.replace('_', ' ')}</Badge></td>
                <td>{e.patient_id ? <><Link to={`/patients/${e.patient_id}`}>{e.patient_name}</Link><br /><small>since {when(e.in_use_since)}</small></> : '-'}</td>
                <td>{money(e.rate_per_hour)}</td>
                <td>{e.next_maintenance || '-'}</td>
                <td>
                  {canAssign && e.status === 'available' && (
                    <span className="inline">
                      <select value={target[e.equipment_id] || ''} onChange={(ev) => setTarget({ ...target, [e.equipment_id]: ev.target.value })}>
                        <option value="">patient...</option>
                        {(patients.data || []).map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name}</option>)}
                      </select>
                      <button className="btn small" disabled={!target[e.equipment_id]} onClick={() => act(() => api.post(`/resources/equipment/${e.equipment_id}/assign`, { patient_id: target[e.equipment_id] }))}>Assign</button>
                    </span>
                  )}
                  {canAssign && e.status === 'in_use' && <button className="btn small" onClick={() => act(() => api.post(`/resources/equipment/${e.equipment_id}/release`))}>Release</button>}
                  {user.role === 'admin' && e.status !== 'in_use' && (
                    <button className="btn small" onClick={() => act(() => api.put(`/resources/equipment/${e.equipment_id}/maintenance`, { maintenance: e.status !== 'maintenance' }))}>
                      {e.status === 'maintenance' ? 'Maintenance done' : 'Send to maintenance'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Usage history">
        <table>
          <thead><tr><th>Equipment</th><th>Patient</th><th>Start</th><th>End</th><th>Hours</th></tr></thead>
          <tbody>
            {(usage.data || []).map((u) => (
              <tr key={u.usage_id}><td>{u.equipment_name}</td><td>{u.patient_name}</td><td>{when(u.start_time)}</td><td>{u.end_time ? when(u.end_time) : <Badge color="green">running</Badge>}</td><td>{u.hours}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      {user.role === 'admin' && (
        <Card title="Add equipment (admin)">
          <form className="grid-form" onSubmit={(e) => { e.preventDefault(); act(async () => { await api.post('/resources/equipment', form); reset() }) }}>
            <label>Name<input value={form.name} onChange={set('name')} required /></label>
            <label>Type (Ventilator, Incubator, Oxygen...)<input value={form.type} onChange={set('type')} required /></label>
            <label>Charge per hour (৳)<input type="number" value={form.rate_per_hour} onChange={set('rate_per_hour')} /></label>
            <label>Next maintenance<input type="date" value={form.next_maintenance} onChange={set('next_maintenance')} /></label>
            <div className="full"><button className="btn primary">Add equipment</button></div>
          </form>
        </Card>
      )}
    </>
  )
}

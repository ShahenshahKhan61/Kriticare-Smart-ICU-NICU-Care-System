import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, Message, useLoad, when } from '../components/ui.jsx'

export default function Labs() {
  const user = getUser()
  const [status, setStatus] = useState('ordered')
  const labs = useLoad(() => api.get(`/labs?status=${status}`), [status])
  const patients = useLoad(() => api.get('/patients?status=admitted'))
  const catalog = useLoad(() => api.get('/labs/catalog'))
  const [values, setValues] = useState({})
  const [order, setOrder] = useState({ patient_id: '', test_name: '' })
  const [msg, setMsg] = useState({})

  async function upload(id) {
    try {
      const r = await api.put(`/labs/${id}/result`, { result_value: values[id] })
      setMsg({ ok: r.critical ? 'Saved - CRITICAL value, alert sent to the doctors.' : 'Result saved and sent to the patient record.' })
      labs.reload()
    } catch (e) { setMsg({ error: e.message }) }
  }
  async function placeOrder(e) {
    e.preventDefault()
    const t = catalog.data.find((c) => c.test_name === order.test_name)
    try { await api.post('/labs', { patient_id: order.patient_id, ...t }); setMsg({ ok: 'Test ordered' }); setOrder({ patient_id: '', test_name: '' }); labs.reload() } catch (err) { setMsg({ error: err.message }) }
  }
  // Nurses can view orders and sample status, but only doctors/admins can place orders.
  const canOrder = ['admin', 'doctor'].includes(user.role)
  const canUpload = ['admin', 'lab'].includes(user.role)
  return (
    <>
      <h2>Laboratory</h2>
      <Message {...msg} />
      {canOrder && (
        <Card title="Register a test">
          <form className="inline" onSubmit={placeOrder}>
            <select value={order.patient_id} onChange={(e) => setOrder({ ...order, patient_id: e.target.value })} required>
              <option value="">-- patient --</option>
              {(patients.data || []).map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name} ({p.type})</option>)}
            </select>
            <select value={order.test_name} onChange={(e) => setOrder({ ...order, test_name: e.target.value })} required>
              <option value="">-- test --</option>
              {(catalog.data || []).map((c) => <option key={c.test_name}>{c.test_name}</option>)}
            </select>
            <button className="btn primary">Order</button>
          </form>
        </Card>
      )}
      <Card title="Tests" right={<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ordered">Waiting for result</option><option value="completed">Completed</option></select>}>
        <table>
          <thead><tr><th>Ordered</th><th>Patient</th><th>Test</th><th>Normal range</th><th>Result</th></tr></thead>
          <tbody>
            {(labs.data || []).map((l) => (
              <tr key={l.lab_id}>
                <td>{when(l.ordered_time)}</td>
                <td><Link to={`/patients/${l.patient_id}`}>{l.patient_name}</Link></td>
                <td>{l.test_name}</td>
                <td>{l.normal_low}-{l.normal_high} {l.unit}</td>
                <td>
                  {l.status === 'completed'
                    ? <>{l.result_value} {l.unit} {l.is_critical ? <Badge color="red">critical</Badge> : <Badge color="green">ok</Badge>}</>
                    : canUpload
                      ? <span className="inline"><input type="number" step="0.01" style={{ width: 90 }} value={values[l.lab_id] || ''} onChange={(e) => setValues({ ...values, [l.lab_id]: e.target.value })} /><button className="btn small" disabled={!values[l.lab_id]} onClick={() => upload(l.lab_id)}>Upload</button></span>
                      : <Badge color="yellow">waiting</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {labs.data && !labs.data.length && <p className="muted">Nothing here.</p>}
      </Card>
    </>
  )
}

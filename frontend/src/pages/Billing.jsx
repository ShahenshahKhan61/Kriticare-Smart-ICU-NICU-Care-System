import React, { useState } from 'react'
import { api } from '../api.js'
import { Card, Message, money, useLoad, when } from '../components/ui.jsx'

export default function Billing() {
  const patients = useLoad(() => api.get('/patients?status='))
  const history = useLoad(() => api.get('/billing'))
  const [patientId, setPatientId] = useState('')
  const [preview, setPreview] = useState(null)
  const [msg, setMsg] = useState({})

  async function choose(id) {
    setPatientId(id); setPreview(null); setMsg({})
    if (id) try { setPreview(await api.get(`/billing/preview/${id}`)) } catch (e) { setMsg({ error: e.message }) }
  }
  async function generate() {
    try { const r = await api.post(`/billing/generate/${patientId}`); setMsg({ ok: r.action === 'updated' ? `Existing bill #${r.bill_id} updated: ${money(r.total_amount)}` : `New bill #${r.bill_id} created: ${money(r.total_amount)}` }); history.reload() } catch (e) { setMsg({ error: e.message }) }
  }
  return (
    <>
      <h2>Billing</h2>
      <Card title="Create a bill">
        <select value={patientId} onChange={(e) => choose(e.target.value)}>
          <option value="">-- choose patient --</option>
          {(patients.data || []).map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name} ({p.status})</option>)}
        </select>
        <Message {...msg} />
        {preview && (
          <>
            <table>
              <thead><tr><th>Item</th><th>Detail</th><th>Amount</th></tr></thead>
              <tbody>{preview.lines.map((l, i) => <tr key={i}><td>{l.item}</td><td>{l.detail}</td><td>{money(l.amount)}</td></tr>)}</tbody>
            </table>
            <p>Bed charges <b>{money(preview.bed_charges)}</b> · Equipment <b>{money(preview.equipment_charges)}</b> · Oxygen <b>{money(preview.oxygen_charges)}</b> · Other services <b>{money(preview.other_charges)}</b></p>
            <h3>Total: {money(preview.total_amount)}</h3>
            <button className="btn primary" onClick={generate}>Create / Update bill</button>
          </>
        )}
      </Card>
      <Card title="Billing history">
        <table>
          <thead><tr><th>Bill</th><th>Date</th><th>Patient</th><th>Bed</th><th>Equipment</th><th>Oxygen</th><th>Other</th><th>Total</th><th>Managed by</th></tr></thead>
          <tbody>
            {(history.data || []).map((b) => (
              <tr key={b.bill_id}><td>#{b.bill_id}</td><td>{when(b.bill_date)}</td><td>{b.patient_name}</td><td>{money(b.bed_charges)}</td><td>{money(b.equipment_charges)}</td><td>{money(b.oxygen_charges)}</td><td>{money(b.other_charges)}</td><td><b>{money(b.total_amount)}</b></td><td>{b.staff_name}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

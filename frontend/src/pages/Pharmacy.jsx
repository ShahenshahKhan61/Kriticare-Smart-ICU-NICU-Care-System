import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, Message, useForm, useLoad, when } from '../components/ui.jsx'

export default function Pharmacy() {
  const user = getUser()
  const canVerify = ['admin', 'pharmacist'].includes(user.role)
  const meds = useLoad(() => api.get('/pharmacy/medicines'))
  const orders = useLoad(() => api.get('/pharmacy/orders'))
  const [barcodes, setBarcodes] = useState({})
  const [msg, setMsg] = useState({})
  const { form, set, reset } = useForm({ name: '', unit: 'mg', dose_per_kg: '', max_dose: '', barcode: '', stock: '' })

  async function verify(id) {
    try { await api.post(`/pharmacy/orders/${id}/verify`, { barcode: barcodes[id] }); setMsg({ ok: 'Barcode matched - medicine verified' }); orders.reload(); meds.reload() } catch (e) { setMsg({ error: e.message }) }
  }
  async function give(id) {
    try { await api.post(`/pharmacy/orders/${id}/administer`); setMsg({ ok: 'Administration recorded' }); orders.reload() } catch (e) { setMsg({ error: e.message }) }
  }
  async function addMedicine(e) {
    e.preventDefault()
    try { await api.post('/pharmacy/medicines', form); reset(); setMsg({ ok: 'Medicine added' }); meds.reload() } catch (err) { setMsg({ error: err.message }) }
  }

  return (
    <>
      <h2>Pharmacy</h2>
      <Message {...msg} />
      <Card title="Medicine orders">
        <table>
          <thead><tr><th>Ordered</th><th>Patient</th><th>Medicine</th><th>Dose</th><th>Frequency</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {(orders.data || []).map((o) => (
              <tr key={o.order_id}>
                <td>{when(o.ordered_time)}</td>
                <td><Link to={`/patients/${o.patient_id}`}>{o.patient_name}</Link></td>
                <td>{o.medicine_name}</td><td>{o.dose} {o.unit}</td><td>{o.frequency}</td>
                <td><Badge color={o.status === 'verified' ? 'green' : 'yellow'}>{o.status}</Badge> {o.times_given > 0 && <small>given {o.times_given}×</small>}</td>
                <td>
                  {o.status === 'ordered' && canVerify && (
                    <span className="inline">
                      <input placeholder="scan / type barcode" style={{ width: 150 }} value={barcodes[o.order_id] || ''} onChange={(e) => setBarcodes({ ...barcodes, [o.order_id]: e.target.value })} />
                      <button className="btn small" onClick={() => verify(o.order_id)}>Verify</button>
                    </span>
                  )}
                  {o.status === 'verified' && ['admin', 'nurse'].includes(user.role) && <button className="btn small" onClick={() => give(o.order_id)}>Record given</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Medicine list">
        <table>
          <thead><tr><th>Name</th><th>Dose per kg</th><th>Max dose</th><th>Barcode</th><th>Stock</th></tr></thead>
          <tbody>{(meds.data || []).map((m) => <tr key={m.medicine_id}><td>{m.name}</td><td>{m.dose_per_kg} {m.unit}/kg</td><td>{m.max_dose} {m.unit}</td><td><code>{m.barcode}</code></td><td>{m.stock}</td></tr>)}</tbody>
        </table>
      </Card>
      {canVerify && (
        <Card title="Add medicine">
          <form className="grid-form" onSubmit={addMedicine}>
            <label>Name<input value={form.name} onChange={set('name')} required /></label>
            <label>Unit<input value={form.unit} onChange={set('unit')} /></label>
            <label>Dose per kg<input type="number" step="0.001" value={form.dose_per_kg} onChange={set('dose_per_kg')} required /></label>
            <label>Maximum single dose<input type="number" step="0.01" value={form.max_dose} onChange={set('max_dose')} required /></label>
            <label>Barcode<input value={form.barcode} onChange={set('barcode')} /></label>
            <label>Stock<input type="number" value={form.stock} onChange={set('stock')} /></label>
            <div className="full"><button className="btn primary">Add medicine</button></div>
          </form>
        </Card>
      )}
    </>
  )
}

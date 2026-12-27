import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, Message, bedColor, money, useForm, useLoad } from '../components/ui.jsx'

export default function Beds() {
  const user = getUser()
  const beds = useLoad(() => api.get('/resources/beds'))
  const [error, setError] = useState('')
  const { form, set, reset } = useForm({ bed_name: '', ward_type: 'ICU', room_number: '', rate_per_day: '' })

  async function setStatus(id, status) {
    try { await api.put(`/resources/beds/${id}/status`, { status }); setError(''); beds.reload() } catch (e) { setError(e.message) }
  }
  async function addBed(e) {
    e.preventDefault()
    try { await api.post('/resources/beds', form); reset(); beds.reload() } catch (err) { setError(err.message) }
  }

  const list = beds.data || []
  return (
    <>
      <h2>Bed management</h2>
      <Message error={error} />
      {['ICU', 'NICU'].map((ward) => (
        <Card key={ward} title={`${ward} beds`}>
          <div className="bed-grid">
            {list.filter((b) => b.ward_type === ward).map((b) => (
              <div key={b.bed_id} className={'bed ' + b.status}>
                <b>{b.bed_name}</b>
                <Badge color={bedColor[b.status]}>{b.status}</Badge>
                <small>Room {b.room_number} · {money(b.rate_per_day)}/day</small>
                {b.patient_id && <Link to={`/patients/${b.patient_id}`}>{b.patient_name}</Link>}
                {b.status === 'cleaning' && ['admin', 'nurse'].includes(user.role) && <button className="btn small" onClick={() => setStatus(b.bed_id, 'available')}>Mark cleaned</button>}
              </div>
            ))}
          </div>
        </Card>
      ))}
      {user.role === 'admin' && (
        <Card title="Add a bed (admin)">
          <form className="grid-form" onSubmit={addBed}>
            <label>Bed name<input value={form.bed_name} onChange={set('bed_name')} required /></label>
            <label>Ward<select value={form.ward_type} onChange={set('ward_type')}><option>ICU</option><option>NICU</option></select></label>
            <label>Room number<input value={form.room_number} onChange={set('room_number')} /></label>
            <label>Charge per day (৳)<input type="number" value={form.rate_per_day} onChange={set('rate_per_day')} /></label>
            <div className="full"><button className="btn primary">Add bed</button></div>
          </form>
        </Card>
      )}
    </>
  )
}

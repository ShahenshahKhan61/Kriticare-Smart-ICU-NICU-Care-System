import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getUser } from '../api.js'
import { Badge, Card, Message, useForm, useLoad, when } from '../components/ui.jsx'

export default function Patients() {
  const user = getUser()
  const canAdmit = ['admin', 'doctor', 'nurse'].includes(user.role)
  const [status, setStatus] = useState('admitted')
  const [search, setSearch] = useState('')
  const patients = useLoad(() => api.get(`/patients?status=${status}&search=${encodeURIComponent(search)}`), [status, search])
  const [showForm, setShowForm] = useState(false)

  return (
    <>
      <div className="page-head">
        <h2>Patients</h2>
        {canAdmit && <button className="btn primary" onClick={() => setShowForm(!showForm)}>{showForm ? 'Close' : '+ Admit patient'}</button>}
      </div>
      {showForm && <AdmitForm onDone={() => { setShowForm(false); patients.reload() }} />}
      <Card>
        <div className="filters">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="admitted">Admitted</option><option value="discharged">Discharged</option><option value="">All</option>
          </select>
          <input placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <table>
          <thead><tr><th>#</th><th>Name</th><th>Age / Gender</th><th>Ward</th><th>Bed</th><th>Diagnosis</th><th>Doctor</th><th>Admitted</th><th>Status</th></tr></thead>
          <tbody>
            {(patients.data || []).map((p) => (
              <tr key={p.patient_id}>
                <td>{p.patient_id}</td>
                <td><Link to={`/patients/${p.patient_id}`}>{p.name}</Link></td>
                <td>{p.age ?? '-'} / {p.gender || '-'}</td>
                <td><Badge color={p.type === 'ICU' ? 'blue' : 'purple'}>{p.type}</Badge></td>
                <td>{p.bed_name || '-'}</td>
                <td>{p.disease_diagnosed}</td>
                <td>{p.doctor_name}</td>
                <td>{when(p.admission_date)}</td>
                <td><Badge color={p.status === 'admitted' ? 'green' : 'gray'}>{p.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
        {patients.data && !patients.data.length && <p className="muted">No patients found.</p>}
      </Card>
    </>
  )
}

function AdmitForm({ onDone }) {
  const { form, set, setForm } = useForm({ name: '', gender: 'male', dob: '', weight_kg: '', disease_diagnosed: '', type: 'ICU', bed_id: '', doctor_id: '' })
  const beds = useLoad(() => api.get('/resources/beds'))
  const doctors = useLoad(() => api.get('/doctors'))
  const [error, setError] = useState('')
  const freeBeds = (beds.data || []).filter((b) => b.status === 'available' && b.ward_type === form.type)

  async function submit(e) {
    e.preventDefault()
    try { await api.post('/patients', form); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <Card title="Admit a new patient">
      <form className="grid-form" onSubmit={submit}>
        <label>Full name<input value={form.name} onChange={set('name')} required /></label>
        <label>Ward
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, bed_id: '' })}>
            <option value="ICU">ICU (adult)</option><option value="NICU">NICU (newborn)</option>
          </select>
        </label>
        <label>Gender
          <select value={form.gender} onChange={set('gender')}><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
        </label>
        <label>Date of birth<input type="date" value={form.dob} onChange={set('dob')} /></label>
        <label>Weight (kg)<input type="number" step="0.01" value={form.weight_kg} onChange={set('weight_kg')} /></label>
        <label>Disease diagnosed<input value={form.disease_diagnosed} onChange={set('disease_diagnosed')} /></label>
        <label>Bed ({form.type} beds available)
          <select value={form.bed_id} onChange={set('bed_id')} required>
            <option value="">-- choose a bed --</option>
            {freeBeds.map((b) => <option key={b.bed_id} value={b.bed_id}>{b.bed_name} (room {b.room_number})</option>)}
          </select>
        </label>
        <label>Doctor
          <select value={form.doctor_id} onChange={set('doctor_id')}>
            <option value="">-- me / not set --</option>
            {(doctors.data || []).map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.name}</option>)}
          </select>
        </label>
        <div className="full"><Message error={error} /><button className="btn primary" type="submit">Admit patient</button></div>
      </form>
    </Card>
  )
}

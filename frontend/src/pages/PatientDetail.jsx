import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, getUser } from '../api.js'
import LineChart from '../components/LineChart.jsx'
import { Badge, Card, Message, money, useForm, useLoad, when } from '../components/ui.jsx'

const TABS = ['Overview', 'Vital signs', 'Fluids', 'Medicines', 'Lab results', 'Services & bill', 'Handover']

export default function PatientDetail() {
  const { id } = useParams()
  const [tab, setTab] = useState('Overview')
  const info = useLoad(() => api.get(`/patients/${id}`), [id])
  if (!info.data) return <p>{info.error || 'Loading...'}</p>
  const p = info.data.patient

  return (
    <>
      <div className="page-head">
        <h2>{p.name} <Badge color={p.type === 'ICU' ? 'blue' : 'purple'}>{p.type}</Badge> <Badge color={p.status === 'admitted' ? 'green' : 'gray'}>{p.status}</Badge></h2>
      </div>
      <div className="tabs">
        {TABS.map((t) => <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Overview' && <Overview info={info.data} reload={info.reload} />}
      {tab === 'Vital signs' && <Vitals patient={p} reload={info.reload} />}
      {tab === 'Fluids' && <Fluids patient={p} />}
      {tab === 'Medicines' && <Medicines patient={p} />}
      {tab === 'Lab results' && <LabResults patient={p} />}
      {tab === 'Services & bill' && <ServicesBill patient={p} />}
      {tab === 'Handover' && <Handover patient={p} />}
    </>
  )
}

// ---------- Overview ----------
function Overview({ info, reload }) {
  const user = getUser()
  const { patient: p, bed, equipment, latest, alerts, labs } = info
  const [error, setError] = useState('')
  async function discharge() {
    if (!window.confirm('Discharge this patient? The bed and equipment will be released.')) return
    try { await api.post(`/patients/${p.patient_id}/discharge`); reload() } catch (e) { setError(e.message) }
  }
  return (
    <div className="two-col">
      <Card title="Patient information" right={p.status === 'admitted' && ['admin', 'doctor'].includes(user.role) && <button className="btn danger small" onClick={discharge}>Discharge</button>}>
        <Message error={error} />
        <dl>
          <dt>Age / Gender</dt><dd>{p.age ?? '-'} years / {p.gender || '-'}</dd>
          <dt>Date of birth</dt><dd>{p.dob || '-'}</dd>
          <dt>Weight</dt><dd>{p.weight_kg ? p.weight_kg + ' kg' : '-'}</dd>
          <dt>Diagnosis</dt><dd>{p.disease_diagnosed || '-'}</dd>
          <dt>Doctor</dt><dd>{p.doctor_name || '-'}</dd>
          <dt>Admitted</dt><dd>{when(p.admission_date)}</dd>
          {p.discharge_date && <><dt>Discharged</dt><dd>{when(p.discharge_date)}</dd></>}
          <dt>Bed</dt><dd>{bed ? `${bed.bed_name} (room ${bed.room_number}) since ${when(bed.start_time)}` : '-'}</dd>
          <dt>Equipment in use</dt><dd>{equipment.length ? equipment.map((e) => e.name).join(', ') : '-'}</dd>
        </dl>
      </Card>
      <Card title="Latest vital signs">
        {latest ? (
          <>
            <p><b>{latest.vital_signs}</b></p>
            <p className="muted">Charted {when(latest.record_time)}</p>
            {latest.news_score != null && <p>Early warning score: <Badge color={latest.news_score >= 7 ? 'red' : latest.news_score >= 5 ? 'yellow' : 'green'}>{latest.news_score}</Badge></p>}
          </>
        ) : <p className="muted">No vital signs recorded yet.</p>}
      </Card>
      <Card title="Recent alerts">
        {alerts.length ? alerts.map((a) => (
          <p key={a.alert_id}><Badge color={a.severity === 'critical' ? 'red' : 'yellow'}>{a.severity}</Badge> {a.message} <small className="muted">{when(a.alert_time)}</small></p>
        )) : <p className="muted">No alerts.</p>}
      </Card>
      <Card title="Important lab results">
        {labs.length ? labs.map((l) => (
          <p key={l.lab_id}>{l.is_critical ? <Badge color="red">critical</Badge> : <Badge color="green">ok</Badge>} {l.test_name}: <b>{l.result_value} {l.unit}</b> <small className="muted">(normal {l.normal_low}-{l.normal_high}, {when(l.result_time)})</small></p>
        )) : <p className="muted">No lab results yet.</p>}
      </Card>
    </div>
  )
}

// ---------- Vital signs ----------
function Vitals({ patient, reload }) {
  const user = getUser()
  const canEdit = patient.status === 'admitted' && ['admin', 'nurse', 'doctor'].includes(user.role)
  const rows = useLoad(() => api.get(`/patients/${patient.patient_id}/vitals`))
  const { form, set, reset } = useForm({ heart_rate: '', bp_systolic: '', bp_diastolic: '', temperature: '', resp_rate: '', oxygen_level: '', notes: '' })
  const [msg, setMsg] = useState({})

  async function save(e) {
    e.preventDefault()
    try {
      const r = await api.post(`/patients/${patient.patient_id}/vitals`, form)
      setMsg({ ok: r.alerts.length ? `Saved. ALERT: ${r.alerts.map((a) => a.message).join(' | ')}` : 'Saved. All values look fine.' })
      reset(); rows.reload(); reload()
    } catch (err) { setMsg({ error: err.message }) }
  }
  const data = rows.data || []
  return (
    <>
      {canEdit && (
        <Card title="Record vital signs">
          <form className="grid-form" onSubmit={save}>
            <label>Heart rate (bpm)<input type="number" value={form.heart_rate} onChange={set('heart_rate')} /></label>
            <label>BP systolic<input type="number" value={form.bp_systolic} onChange={set('bp_systolic')} /></label>
            <label>BP diastolic<input type="number" value={form.bp_diastolic} onChange={set('bp_diastolic')} /></label>
            <label>Temperature (°C)<input type="number" step="0.1" value={form.temperature} onChange={set('temperature')} /></label>
            <label>Breathing rate (/min)<input type="number" value={form.resp_rate} onChange={set('resp_rate')} /></label>
            <label>Oxygen level (%)<input type="number" value={form.oxygen_level} onChange={set('oxygen_level')} /></label>
            <label className="full">Notes<input value={form.notes} onChange={set('notes')} /></label>
            <div className="full"><Message {...msg} /><button className="btn primary">Save vital signs</button></div>
          </form>
        </Card>
      )}
      <Card title="Trends">
        <div className="charts">
          <LineChart rows={data} field="heart_rate" label="Heart rate" color="#e03131" />
          <LineChart rows={data} field="oxygen_level" label="Oxygen %" color="#1971c2" />
          <LineChart rows={data} field="bp_systolic" label="Systolic BP" color="#2f9e44" />
          <LineChart rows={data} field="temperature" label="Temperature" color="#e8590c" />
          <LineChart rows={data} field="resp_rate" label="Breathing rate" color="#7048e8" />
          {patient.type === 'ICU' && <LineChart rows={data} field="news_score" label="Early warning score" color="#c2255c" />}
        </div>
      </Card>
      <Card title="Previous records">
        <table>
          <thead><tr><th>Time</th><th>HR</th><th>BP</th><th>Temp</th><th>RR</th><th>SpO2</th><th>Score</th><th>Nurse</th><th>Notes</th></tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.record_id}>
                <td>{when(r.record_time)}</td><td>{r.heart_rate ?? '-'}</td><td>{r.bp_systolic ? `${r.bp_systolic}/${r.bp_diastolic}` : '-'}</td>
                <td>{r.temperature ?? '-'}</td><td>{r.resp_rate ?? '-'}</td><td>{r.oxygen_level ?? '-'}</td><td>{r.news_score ?? '-'}</td><td>{r.nurse_name || '-'}</td><td>{r.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

// ---------- Fluid intake / output ----------
function Fluids({ patient }) {
  const user = getUser()
  const canEdit = patient.status === 'admitted' && ['admin', 'nurse', 'doctor'].includes(user.role)
  const data = useLoad(() => api.get(`/patients/${patient.patient_id}/fluids`))
  const { form, set, reset } = useForm({ direction: 'intake', fluid_type: '', amount_ml: '' })
  const [error, setError] = useState('')
  async function save(e) {
    e.preventDefault()
    try { await api.post(`/patients/${patient.patient_id}/fluids`, form); reset(); setError(''); data.reload() } catch (err) { setError(err.message) }
  }
  const d = data.data
  return (
    <>
      {canEdit && (
        <Card title="Record fluid intake / output">
          <form className="grid-form" onSubmit={save}>
            <label>Type<select value={form.direction} onChange={set('direction')}><option value="intake">Intake</option><option value="output">Output</option></select></label>
            <label>Fluid (IV saline, milk, urine...)<input value={form.fluid_type} onChange={set('fluid_type')} /></label>
            <label>Amount (ml)<input type="number" value={form.amount_ml} onChange={set('amount_ml')} required /></label>
            <div className="full"><Message error={error} /><button className="btn primary">Save</button></div>
          </form>
        </Card>
      )}
      {d && (
        <Card title={`Fluid balance: intake ${d.intake} ml − output ${d.output} ml = ${d.balance} ml`}>
          <table>
            <thead><tr><th>Time</th><th>Type</th><th>Fluid</th><th>Amount (ml)</th></tr></thead>
            <tbody>{d.rows.map((r) => <tr key={r.fluid_id}><td>{when(r.record_time)}</td><td>{r.direction}</td><td>{r.fluid_type}</td><td>{r.amount_ml}</td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </>
  )
}

// ---------- Medicines ----------
function Medicines({ patient }) {
  const user = getUser()
  const orders = useLoad(() => api.get(`/pharmacy/orders?patient_id=${patient.patient_id}`))
  const meds = useLoad(() => api.get('/pharmacy/medicines'))
  const { form, set, reset, setForm } = useForm({ medicine_id: '', dose: '', frequency: 'every 8 hours' })
  const [msg, setMsg] = useState({})
  const [calc, setCalc] = useState(null)

  async function calculate(medicine_id) {
    setForm({ ...form, medicine_id, dose: '' })
    setCalc(null)
    if (!medicine_id) return
    try { setCalc(await api.get(`/pharmacy/dose?patient_id=${patient.patient_id}&medicine_id=${medicine_id}`)) } catch (e) { setMsg({ error: e.message }) }
  }
  async function order(e) {
    e.preventDefault()
    try {
      const r = await api.post('/pharmacy/orders', { patient_id: patient.patient_id, ...form })
      setMsg({ ok: `Order created (dose ${r.dose})` }); reset(); setCalc(null); orders.reload()
    } catch (err) { setMsg({ error: err.message }) }
  }
  async function give(id) {
    try { await api.post(`/pharmacy/orders/${id}/administer`); setMsg({ ok: 'Administration recorded' }); orders.reload() } catch (err) { setMsg({ error: err.message }) }
  }
  return (
    <>
      {['admin', 'doctor'].includes(user.role) && patient.status === 'admitted' && (
        <Card title="Create medicine order">
          <form className="grid-form" onSubmit={order}>
            <label>Medicine
              <select value={form.medicine_id} onChange={(e) => calculate(e.target.value)} required>
                <option value="">-- choose --</option>
                {(meds.data || []).map((m) => <option key={m.medicine_id} value={m.medicine_id}>{m.name}</option>)}
              </select>
            </label>
            <label>Dose (leave empty to use the calculated dose)<input type="number" step="0.01" value={form.dose} onChange={set('dose')} /></label>
            <label>Frequency<input value={form.frequency} onChange={set('frequency')} /></label>
            <div className="full">
              {calc && <p className="info">Weight {calc.weight_kg} kg → calculated dose <b>{calc.dose} {calc.unit}</b>{calc.capped ? ` (limited to the maximum ${calc.max} ${calc.unit})` : ''}</p>}
              <Message {...msg} /><button className="btn primary">Create order</button>
            </div>
          </form>
        </Card>
      )}
      {!['admin', 'doctor'].includes(user.role) && <Message {...msg} />}
      <Card title="Medicine records">
        <table>
          <thead><tr><th>Ordered</th><th>Medicine</th><th>Dose</th><th>Frequency</th><th>Doctor</th><th>Status</th><th>Given</th><th></th></tr></thead>
          <tbody>
            {(orders.data || []).map((o) => (
              <tr key={o.order_id}>
                <td>{when(o.ordered_time)}</td><td>{o.medicine_name}</td><td>{o.dose} {o.unit}</td><td>{o.frequency}</td><td>{o.doctor_name}</td>
                <td><Badge color={o.status === 'verified' ? 'green' : 'yellow'}>{o.status === 'verified' ? 'verified by pharmacist' : 'waiting for pharmacist'}</Badge></td>
                <td>{o.times_given}×</td>
                <td>{['admin', 'nurse'].includes(user.role) && o.status === 'verified' && patient.status === 'admitted' && <button className="btn small" onClick={() => give(o.order_id)}>Record given</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

// ---------- Lab results ----------
function LabResults({ patient }) {
  const user = getUser()
  const labs = useLoad(() => api.get(`/labs?patient_id=${patient.patient_id}`))
  const catalog = useLoad(() => api.get('/labs/catalog'))
  const [test, setTest] = useState('')
  const [error, setError] = useState('')
  async function order(e) {
    e.preventDefault()
    const t = catalog.data.find((c) => c.test_name === test)
    try { await api.post('/labs', { patient_id: patient.patient_id, ...t }); setTest(''); setError(''); labs.reload() } catch (err) { setError(err.message) }
  }
  return (
    <>
      {['admin', 'doctor'].includes(user.role) && (
        <Card title="Order a lab test">
          <form className="inline" onSubmit={order}>
            <select value={test} onChange={(e) => setTest(e.target.value)} required>
              <option value="">-- choose test --</option>
              {(catalog.data || []).map((c) => <option key={c.test_name}>{c.test_name}</option>)}
            </select>
            <button className="btn primary">Order</button><Message error={error} />
          </form>
        </Card>
      )}
      <Card title="Laboratory tests">
        <table>
          <thead><tr><th>Ordered</th><th>Test</th><th>Result</th><th>Normal range</th><th>Status</th></tr></thead>
          <tbody>
            {(labs.data || []).map((l) => (
              <tr key={l.lab_id}>
                <td>{when(l.ordered_time)}</td><td>{l.test_name}</td>
                <td>{l.status === 'completed' ? <b>{l.result_value} {l.unit}</b> : '-'}</td>
                <td>{l.normal_low}-{l.normal_high} {l.unit}</td>
                <td>{l.status === 'completed' ? (l.is_critical ? <Badge color="red">critical</Badge> : <Badge color="green">completed</Badge>) : <Badge color="yellow">waiting for lab</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

// ---------- Services and running bill ----------
function ServicesBill({ patient }) {
  const user = getUser()
  const canBill = ['admin', 'billing', 'doctor'].includes(user.role)
  const services = useLoad(() => api.get(`/patients/${patient.patient_id}/services`))
  const priceList = useLoad(() => (canBill || user.role === 'nurse' ? api.get('/billing/services').catch(() => []) : Promise.resolve([])))
  const bill = useLoad(() => (canBill ? api.get(`/billing/preview/${patient.patient_id}`) : Promise.resolve(null)))
  const [serviceId, setServiceId] = useState('')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState('')
  async function add(e) {
    e.preventDefault()
    try { await api.post(`/patients/${patient.patient_id}/services`, { service_id: serviceId, quantity: qty }); setServiceId(''); setError(''); services.reload(); bill.reload() } catch (err) { setError(err.message) }
  }
  return (
    <>
      {['admin', 'billing', 'doctor'].includes(user.role) && (
        <Card title="Add a medical service">
          <form className="inline" onSubmit={add}>
            <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} required>
              <option value="">-- service --</option>
              {(priceList.data || []).map((s) => <option key={s.service_id} value={s.service_id}>{s.name} ({money(s.price)})</option>)}
            </select>
            <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: 70 }} />
            <button className="btn primary">Add</button><Message error={error} />
          </form>
        </Card>
      )}
      <Card title="Services given">
        <table>
          <thead><tr><th>Time</th><th>Service</th><th>Price</th><th>Qty</th></tr></thead>
          <tbody>{(services.data || []).map((s) => <tr key={s.ps_id}><td>{when(s.service_time)}</td><td>{s.name}</td><td>{money(s.price)}</td><td>{s.quantity}</td></tr>)}</tbody>
        </table>
      </Card>
      {bill.data && (
        <Card title={`Running bill: ${money(bill.data.total_amount)}`}>
          <table>
            <thead><tr><th>Item</th><th>Detail</th><th>Amount</th></tr></thead>
            <tbody>{bill.data.lines.map((l, i) => <tr key={i}><td>{l.item}</td><td>{l.detail}</td><td>{money(l.amount)}</td></tr>)}</tbody>
          </table>
          <p>Bed {money(bill.data.bed_charges)} · Equipment {money(bill.data.equipment_charges)} · Oxygen {money(bill.data.oxygen_charges)} · Other {money(bill.data.other_charges)}</p>
        </Card>
      )}
    </>
  )
}

// ---------- Handover ----------
function Handover({ patient }) {
  const user = getUser()
  const h = useLoad(() => api.get(`/patients/${patient.patient_id}/handover`), [patient.patient_id])
  const [incomingId, setIncomingId] = useState('')
  const [notes, setNotes] = useState('')
  const [tasks, setTasks] = useState('')
  const [message, setMessage] = useState({})
  const canSubmit = user?.role === 'nurse' && patient.status === 'admitted'

  async function submit(e) {
    e.preventDefault()
    setMessage({})
    try {
      await api.post(`/patients/${patient.patient_id}/handovers`, {
        incoming_user_id: incomingId,
        handover_notes: notes,
        pending_tasks: tasks,
      })
      setNotes(''); setTasks(''); setIncomingId('')
      setMessage({ ok: 'Handover submitted and saved successfully.' })
      h.reload()
    } catch (err) { setMessage({ error: err.message }) }
  }

  async function acknowledge(id) {
    setMessage({})
    try {
      await api.post(`/patients/${patient.patient_id}/handovers/${id}/acknowledge`)
      setMessage({ ok: 'Handover acknowledged successfully.' })
      h.reload()
    } catch (err) { setMessage({ error: err.message }) }
  }

  const history = h.data?.handovers || []
  return (
    <div className="handover-workflow">
      <Card title="Nursing shift handover summary (last 8 hours)" right={<button type="button" className="btn small" onClick={() => window.print()}>Print summary</button>}>
        <pre className="handover">{h.data ? h.data.text : 'Loading summary...'}</pre>
        <p className="muted small-note">This summary is a snapshot of records saved during the last 8 hours. Review it before submitting.</p>
      </Card>

      {canSubmit && <Card title="Submit shift handover">
        <form className="grid-form" onSubmit={submit}>
          <label>Outgoing nurse<input value={`${user.name} (signed in)`} readOnly /></label>
          <label>Incoming nurse<select required value={incomingId} onChange={(e) => setIncomingId(e.target.value)}>
            <option value="">Select incoming nurse</option>
            {(h.data?.nurses || []).filter((n) => Number(n.user_id) !== Number(user.id)).map((n) => <option key={n.user_id} value={n.user_id}>{n.name}</option>)}
          </select></label>
          <label className="full">Handover notes<textarea rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Patient condition, changes during this shift, important observations..." /></label>
          <label className="full">Pending tasks<textarea rows="3" value={tasks} onChange={(e) => setTasks(e.target.value)} placeholder="Tasks the incoming nurse must follow up..." /></label>
          <div className="full"><Message {...message} /><button className="btn primary" disabled={!incomingId}>Submit handover</button></div>
        </form>
      </Card>}

      <Card title="Handover history">
        <Message {...message} />
        {!history.length ? <p className="muted">No handovers have been submitted for this patient yet.</p> : history.map((item) => {
          const isIncoming = Number(item.incoming_user_id) === Number(user?.id)
          return <div className="handover-record" key={item.handover_id}>
            <div className="handover-record-head">
              <b>Handover #{item.handover_id}</b>
              <span className={`status-pill ${item.status === 'acknowledged' ? 'status-ok' : 'status-pending'}`}>{item.status === 'acknowledged' ? 'Acknowledged' : 'Pending acknowledgement'}</span>
            </div>
            <p><b>From:</b> {item.outgoing_name} &nbsp; <b>To:</b> {item.incoming_name}</p>
            <p className="muted small-note">Submitted: {when(item.created_at)}</p>
            {item.handover_notes && <p><b>Handover notes:</b><br />{item.handover_notes}</p>}
            {item.pending_tasks && <p><b>Pending tasks:</b><br />{item.pending_tasks}</p>}
            <details className="handover-snapshot"><summary>View submitted 8-hour clinical summary</summary><pre className="handover">{item.summary}</pre></details>
            {item.status === 'acknowledged' && <p className="muted small-note">Acknowledged by {item.acknowledged_name || 'staff'} at {when(item.acknowledged_at)}</p>}
            {item.status === 'pending' && (isIncoming || user?.role === 'admin') && <button type="button" className="btn primary small" onClick={() => acknowledge(item.handover_id)}>Acknowledge handover</button>}
          </div>
        })}
      </Card>
    </div>
  )
}

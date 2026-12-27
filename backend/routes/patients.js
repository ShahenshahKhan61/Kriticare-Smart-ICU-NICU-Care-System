// Patients, vital signs, fluid chart, handover summary.
const router = require('express').Router()
const { query } = require('../db')
const { allow, myRow } = require('../middleware')
const { checkVitals, news2 } = require('../utils/clinical')
const { assignBed, releaseBed, releaseAllEquipment } = require('../utils/beds')
const { now, clean } = require('../utils/time')

const ageFromDob = (dob) => Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 86400000))

// GET /api/patients?status=admitted&type=ICU&search=name
router.get('/', async (req, res) => {
  const where = ['1=1'], args = []
  if (req.query.status) { where.push('p.status = ?'); args.push(req.query.status) }
  if (req.query.type) { where.push('p.type = ?'); args.push(req.query.type) }
  if (req.query.search) { where.push('p.name LIKE ?'); args.push(`%${req.query.search}%`) }
  res.json(await query(
    `SELECT p.*, d.name AS doctor_name, b.bed_name
     FROM patients p
     LEFT JOIN doctors d ON d.doctor_id = p.doctor_id
     LEFT JOIN bed_assignments a ON a.patient_id = p.patient_id AND a.end_time IS NULL
     LEFT JOIN beds b ON b.bed_id = a.bed_id
     WHERE ${where.join(' AND ')} ORDER BY p.patient_id DESC`, args))
})

// POST /api/patients  (admit a patient and give a bed)

router.post('/', allow('admin', 'doctor', 'nurse'), async (req, res) => {
  const b = req.body
  if (!b.name || !b.type || !b.bed_id) return res.status(400).json({ error: 'name, type (ICU/NICU) and bed are required' })
  const doctor = await myRow('doctors', req)
  const age = b.dob ? ageFromDob(b.dob) : b.age || null
  const r = await query(
    `INSERT INTO patients (name, age, gender, dob, weight_kg, disease_diagnosed, type, admission_date, doctor_id)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [b.name, age, b.gender || null, b.dob || null, b.weight_kg || null, b.disease_diagnosed || null, b.type, now(), b.doctor_id || doctor?.doctor_id || null])
  try {
    await assignBed(r.insertId, b.bed_id)
  } catch (e) {
    await query('DELETE FROM patients WHERE patient_id = ?', [r.insertId]) // bed problem -> undo the admission
    return res.status(400).json({ error: e.message })
  }
  res.status(201).json({ patient_id: r.insertId })
})

// GET /api/patients/:id  (everything for the patient dashboard)
router.get('/:id', async (req, res) => {
  const id = req.params.id
  const [patient] = await query(
    `SELECT p.*, d.name AS doctor_name FROM patients p LEFT JOIN doctors d ON d.doctor_id = p.doctor_id WHERE p.patient_id = ?`, [id])
  if (!patient) return res.status(404).json({ error: 'Patient not found' })
  const [bed] = await query(
    `SELECT b.bed_name, b.room_number, a.start_time FROM bed_assignments a JOIN beds b ON b.bed_id = a.bed_id
     WHERE a.patient_id = ? AND a.end_time IS NULL`, [id])
  const equipment = await query(
    `SELECT e.equipment_id, e.name, e.type, u.start_time FROM equipment_usage u JOIN equipment e ON e.equipment_id = u.equipment_id
     WHERE u.patient_id = ? AND u.end_time IS NULL`, [id])
  const [latest] = await query('SELECT * FROM patient_records WHERE patient_id = ? ORDER BY record_time DESC, record_id DESC LIMIT 1', [id])
  const alerts = await query('SELECT * FROM alerts WHERE patient_id = ? ORDER BY alert_time DESC LIMIT 10', [id])
  const labs = await query("SELECT * FROM lab_tests WHERE patient_id = ? AND status = 'completed' ORDER BY result_time DESC LIMIT 10", [id])
  res.json({ patient, bed: bed || null, equipment, latest: latest || null, alerts, labs })
})

// PUT /api/patients/:id  (edit basic information)
router.put('/:id', allow('doctor', 'nurse'), async (req, res) => {
  const b = req.body
  const age = b.dob ? ageFromDob(b.dob) : b.age || null
  await query(
    `UPDATE patients SET name = ?, age = ?, gender = ?, dob = ?, weight_kg = ?, disease_diagnosed = ?, doctor_id = ? WHERE patient_id = ?`,
    [b.name, age, b.gender || null, b.dob || null, b.weight_kg || null, b.disease_diagnosed || null, b.doctor_id || null, req.params.id])
  res.json({ ok: true })
})

// POST /api/patients/:id/discharge
router.post('/:id/discharge', allow('doctor'), async (req, res) => {
  const t = now()
  await query("UPDATE patients SET status = 'discharged', discharge_date = ? WHERE patient_id = ?", [t, req.params.id])
  await releaseBed(req.params.id, t)
  await releaseAllEquipment(req.params.id)
  res.json({ ok: true })
})

// ---------- Vital signs (patient_records) ----------
// GET /api/patients/:id/vitals  -> history, newest first
router.get('/:id/vitals', async (req, res) => {
  res.json(await query(
    `SELECT r.*, n.name AS nurse_name FROM patient_records r LEFT JOIN nurses n ON n.nurse_id = r.nurse_id
     WHERE r.patient_id = ? ORDER BY r.record_time DESC, r.record_id DESC LIMIT 200`, [req.params.id]))
})

// POST /api/patients/:id/vitals  -> save vitals, calculate score, create alerts
router.post('/:id/vitals', allow('nurse', 'doctor'), async (req, res) => {
  const v = req.body
  const [patient] = await query('SELECT * FROM patients WHERE patient_id = ?', [req.params.id])
  if (!patient) return res.status(404).json({ error: 'Patient not found' })
  const num = (x) => (x === '' || x == null ? null : Number(x))
  const vitals = { heart_rate: num(v.heart_rate), bp_systolic: num(v.bp_systolic), bp_diastolic: num(v.bp_diastolic), temperature: num(v.temperature), resp_rate: num(v.resp_rate), oxygen_level: num(v.oxygen_level) }
  // basic sanity check so typing mistakes (e.g. SpO2 138) are not saved
  const limits = { heart_rate: [20, 300], bp_systolic: [30, 300], bp_diastolic: [10, 200], temperature: [25, 45], resp_rate: [3, 120], oxygen_level: [30, 100] }
  for (const [key, [lo, hi]] of Object.entries(limits)) {
    if (vitals[key] != null && (Number.isNaN(vitals[key]) || vitals[key] < lo || vitals[key] > hi)) return res.status(400).json({ error: `${key.replace('_', ' ')} must be between ${lo} and ${hi}` })
  }
  const summary = [
    vitals.heart_rate != null && `HR ${vitals.heart_rate}`,
    vitals.bp_systolic != null && `BP ${vitals.bp_systolic}/${vitals.bp_diastolic ?? '?'}`,
    vitals.temperature != null && `Temp ${vitals.temperature}`,
    vitals.resp_rate != null && `RR ${vitals.resp_rate}`,
    vitals.oxygen_level != null && `SpO2 ${vitals.oxygen_level}%`,
  ].filter(Boolean).join(', ')
  const nurse = await myRow('nurses', req)
  const t = clean(v.record_time)
  const score = patient.type === 'ICU' ? news2(vitals) : null
  const r = await query(
    `INSERT INTO patient_records (patient_id, nurse_id, record_time, heart_rate, bp_systolic, bp_diastolic, temperature, resp_rate, oxygen_level, vital_signs, news_score, notes)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [patient.patient_id, nurse?.nurse_id || null, t, vitals.heart_rate, vitals.bp_systolic, vitals.bp_diastolic, vitals.temperature, vitals.resp_rate, vitals.oxygen_level, summary, score, v.notes || null])
  const alerts = checkVitals(patient.type, vitals)
  for (const a of alerts) {
    await query("INSERT INTO alerts (patient_id, record_id, alert_type, severity, message, alert_time) VALUES (?,?,'vital',?,?,?)", [patient.patient_id, r.insertId, a.severity, a.message, t])
  }
  res.status(201).json({ record_id: r.insertId, news_score: score, alerts })
})

// ---------- Fluid intake / output ----------
router.get('/:id/fluids', async (req, res) => {
  const rows = await query('SELECT * FROM fluid_records WHERE patient_id = ? ORDER BY record_time DESC LIMIT 200', [req.params.id])
  const sum = (dir) => rows.filter((r) => r.direction === dir).reduce((s, r) => s + r.amount_ml, 0)
  res.json({ rows, intake: sum('intake'), output: sum('output'), balance: sum('intake') - sum('output') })
})

router.post('/:id/fluids', allow('nurse', 'doctor'), async (req, res) => {
  const { direction, fluid_type, amount_ml } = req.body
  if (!['intake', 'output'].includes(direction) || !(Number(amount_ml) > 0)) return res.status(400).json({ error: 'direction (intake/output) and a positive amount are required' })
  const nurse = await myRow('nurses', req)
  await query('INSERT INTO fluid_records (patient_id, nurse_id, record_time, direction, fluid_type, amount_ml) VALUES (?,?,?,?,?,?)',
    [req.params.id, nurse?.nurse_id || null, now(), direction, fluid_type || null, Number(amount_ml)])
  res.status(201).json({ ok: true })
})

// ---------- Other services (X-ray, blood test ...) for billing ----------
router.post('/:id/services', allow('nurse', 'doctor', 'billing'), async (req, res) => {
  const { service_id, quantity } = req.body
  await query('INSERT INTO patient_services (patient_id, service_id, quantity, service_time) VALUES (?,?,?,?)', [req.params.id, service_id, quantity || 1, now()])
  res.status(201).json({ ok: true })
})
router.get('/:id/services', async (req, res) => {
  res.json(await query(
    `SELECT p.ps_id, s.name, s.price, p.quantity, p.service_time FROM patient_services p JOIN services s ON s.service_id = p.service_id
     WHERE p.patient_id = ? ORDER BY p.service_time DESC`, [req.params.id]))
})

// ---------- Nursing shift handover (last 8 hours + saved handover workflow) ----------
let handoverTableReady
async function ensureHandoverTable() {
  if (!handoverTableReady) {
    handoverTableReady = query(`CREATE TABLE IF NOT EXISTS nursing_handovers (
      handover_id INT AUTO_INCREMENT PRIMARY KEY,
      patient_id INT NOT NULL,
      period_start DATETIME NOT NULL,
      period_end DATETIME NOT NULL,
      outgoing_user_id INT NOT NULL,
      incoming_user_id INT NOT NULL,
      summary LONGTEXT NOT NULL,
      handover_notes TEXT NULL,
      pending_tasks TEXT NULL,
      status ENUM('pending','acknowledged') NOT NULL DEFAULT 'pending',
      acknowledged_by_user_id INT NULL,
      acknowledged_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_handover_patient_created (patient_id, created_at),
      INDEX idx_handover_incoming_status (incoming_user_id, status),
      CONSTRAINT fk_handover_patient FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
      CONSTRAINT fk_handover_outgoing_user FOREIGN KEY (outgoing_user_id) REFERENCES users(user_id),
      CONSTRAINT fk_handover_incoming_user FOREIGN KEY (incoming_user_id) REFERENCES users(user_id),
      CONSTRAINT fk_handover_ack_user FOREIGN KEY (acknowledged_by_user_id) REFERENCES users(user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
      .catch((err) => { handoverTableReady = null; throw err })
  }
  await handoverTableReady
}

async function buildHandoverSummary(id) {
  const [p] = await query('SELECT p.*, d.name AS doctor_name FROM patients p LEFT JOIN doctors d ON d.doctor_id = p.doctor_id WHERE p.patient_id = ?', [id])
  if (!p) return null
  const periodEnd = new Date()
  const since = new Date(periodEnd.getTime() - 8 * 3600000)
  const toSql = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
  const sinceText = toSql(since)
  const endText = toSql(periodEnd)
  const [bed] = await query('SELECT b.bed_name FROM bed_assignments a JOIN beds b ON b.bed_id = a.bed_id WHERE a.patient_id = ? AND a.end_time IS NULL', [id])
  const vitals = await query('SELECT * FROM patient_records WHERE patient_id = ? AND record_time >= ? AND record_time <= ? ORDER BY record_time', [id, sinceText, endText])
  const fluids = await query('SELECT direction, SUM(amount_ml) AS ml FROM fluid_records WHERE patient_id = ? AND record_time >= ? AND record_time <= ? GROUP BY direction', [id, sinceText, endText])
  const meds = await query(
    `SELECT m.name, o.dose, m.unit, ad.given_time FROM medicine_administrations ad
     JOIN medicine_orders o ON o.order_id = ad.order_id JOIN medicines m ON m.medicine_id = o.medicine_id
     WHERE o.patient_id = ? AND ad.given_time >= ? AND ad.given_time <= ? ORDER BY ad.given_time`, [id, sinceText, endText])
  const alerts = await query('SELECT * FROM alerts WHERE patient_id = ? AND alert_time >= ? AND alert_time <= ? ORDER BY alert_time', [id, sinceText, endText])
  const labs = await query("SELECT * FROM lab_tests WHERE patient_id = ? AND status = 'completed' AND result_time >= ? AND result_time <= ? ORDER BY result_time", [id, sinceText, endText])
  const ml = (d) => Number(fluids.find((f) => f.direction === d)?.ml || 0)
  const last = vitals[vitals.length - 1]
  const lines = [
    `SHIFT HANDOVER - ${p.name} (${p.type}, ${p.age ?? '?'} y, ${p.gender || '-'}${p.weight_kg ? ', ' + p.weight_kg + ' kg' : ''})`,
    `Bed: ${bed?.bed_name || 'none'} | Doctor: ${p.doctor_name || '-'} | Diagnosis: ${p.disease_diagnosed || '-'}`,
    `Period: last 8 hours (since ${sinceText})`,
    last ? `Latest vitals (${last.record_time}): ${last.vital_signs}${last.news_score != null ? ' | early warning score ' + last.news_score : ''}` : 'No vitals charted in this period.',
    `Vitals charted: ${vitals.length} time(s)`,
    `Fluids: intake ${ml('intake')} ml, output ${ml('output')} ml, balance ${ml('intake') - ml('output')} ml`,
    `Medicines given: ${meds.length ? meds.map((m) => `${m.name} ${m.dose}${m.unit} at ${String(m.given_time).slice(11, 16)}`).join('; ') : 'none'}`,
    `Alerts: ${alerts.length ? alerts.map((a) => `[${a.severity}] ${a.message}`).join('; ') : 'none'}`,
    `Lab results: ${labs.length ? labs.map((l) => `${l.test_name} ${l.result_value}${l.unit || ''}${l.is_critical ? ' (CRITICAL)' : ''}`).join('; ') : 'none new'}`,
  ]
  return { patient: p, text: lines.join('\n'), period_start: sinceText, period_end: endText }
}

// GET summary, available incoming nurses, and previous saved handovers.
router.get('/:id/handover', async (req, res) => {
  await ensureHandoverTable()
  const data = await buildHandoverSummary(req.params.id)
  if (!data) return res.status(404).json({ error: 'Patient not found' })
  const nurses = await query("SELECT user_id, name FROM users WHERE role = 'nurse' ORDER BY name")
  const handovers = await query(
    `SELECT h.*, outgoing.name AS outgoing_name, incoming.name AS incoming_name, acknowledged.name AS acknowledged_name
     FROM nursing_handovers h
     JOIN users outgoing ON outgoing.user_id = h.outgoing_user_id
     JOIN users incoming ON incoming.user_id = h.incoming_user_id
     LEFT JOIN users acknowledged ON acknowledged.user_id = h.acknowledged_by_user_id
     WHERE h.patient_id = ? ORDER BY h.created_at DESC LIMIT 30`, [req.params.id])
  res.json({ text: data.text, period_start: data.period_start, period_end: data.period_end, nurses, handovers })
})

// Outgoing nurse submits a saved handover for a selected incoming nurse.
router.post('/:id/handovers', allow('nurse'), async (req, res) => {
  if (req.user.role !== 'nurse') return res.status(403).json({ error: 'Only a nurse can submit a nursing handover' })
  await ensureHandoverTable()
  const data = await buildHandoverSummary(req.params.id)
  if (!data) return res.status(404).json({ error: 'Patient not found' })
  const incomingId = Number(req.body.incoming_user_id)
  const [incoming] = await query("SELECT user_id FROM users WHERE user_id = ? AND role = 'nurse'", [incomingId])
  if (!incoming) return res.status(400).json({ error: 'Select a valid incoming nurse' })
  if (incomingId === Number(req.user.id)) return res.status(400).json({ error: 'Choose a different nurse to receive the handover' })
  const notes = String(req.body.handover_notes || '').trim()
  const tasks = String(req.body.pending_tasks || '').trim()
  const result = await query(
    `INSERT INTO nursing_handovers (patient_id, period_start, period_end, outgoing_user_id, incoming_user_id, summary, handover_notes, pending_tasks)
     VALUES (?,?,?,?,?,?,?,?)`,
    [req.params.id, data.period_start, data.period_end, req.user.id, incomingId, data.text, notes || null, tasks || null])
  res.status(201).json({ ok: true, handover_id: result.insertId, message: 'Handover submitted successfully' })
})

// Only the selected incoming nurse (or an administrator) can acknowledge it.
router.post('/:id/handovers/:handoverId/acknowledge', allow('nurse'), async (req, res) => {
  await ensureHandoverTable()
  const [handover] = await query('SELECT * FROM nursing_handovers WHERE handover_id = ? AND patient_id = ?', [req.params.handoverId, req.params.id])
  if (!handover) return res.status(404).json({ error: 'Handover not found' })
  if (handover.status === 'acknowledged') return res.json({ ok: true, message: 'Handover already acknowledged' })
  if (Number(handover.incoming_user_id) !== Number(req.user.id) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only the selected incoming nurse can acknowledge this handover' })
  }
  await query("UPDATE nursing_handovers SET status = 'acknowledged', acknowledged_by_user_id = ?, acknowledged_at = NOW() WHERE handover_id = ? AND status = 'pending'", [req.user.id, req.params.handoverId])
  res.json({ ok: true, message: 'Handover acknowledged' })
})

module.exports = router

// Medicines, weight-based dose calculation, medicine orders, barcode check, administration.
const router = require('express').Router()
const { query } = require('../db')
const { allow, myRow } = require('../middleware')
const { calculateDose } = require('../utils/clinical')
const { now } = require('../utils/time')

// ---------- medicine list ----------
router.get('/medicines', async (req, res) => res.json(await query('SELECT * FROM medicines ORDER BY name')))

router.post('/medicines', allow('pharmacist'), async (req, res) => {
  const m = req.body
  if (!m.name || !m.dose_per_kg || !m.max_dose) return res.status(400).json({ error: 'name, dose per kg and max dose are required' })
  const r = await query('INSERT INTO medicines (name, unit, dose_per_kg, max_dose, barcode, stock) VALUES (?,?,?,?,?,?)',
    [m.name, m.unit || 'mg', m.dose_per_kg, m.max_dose, m.barcode || null, m.stock || 0])
  res.status(201).json({ medicine_id: r.insertId })
})

router.put('/medicines/:id', allow('pharmacist'), async (req, res) => {
  const m = req.body
  await query('UPDATE medicines SET name = ?, unit = ?, dose_per_kg = ?, max_dose = ?, barcode = ?, stock = ? WHERE medicine_id = ?',
    [m.name, m.unit, m.dose_per_kg, m.max_dose, m.barcode || null, m.stock, req.params.id])
  res.json({ ok: true })
})

// ---------- dose calculator: GET /api/pharmacy/dose?patient_id=1&medicine_id=2 ----------
router.get('/dose', async (req, res) => {
  const [patient] = await query('SELECT weight_kg FROM patients WHERE patient_id = ?', [req.query.patient_id])
  const [medicine] = await query('SELECT * FROM medicines WHERE medicine_id = ?', [req.query.medicine_id])
  if (!patient || !medicine) return res.status(404).json({ error: 'Patient or medicine not found' })
  if (!patient.weight_kg) return res.status(400).json({ error: 'Patient weight is not recorded' })
  res.json({ weight_kg: patient.weight_kg, unit: medicine.unit, ...calculateDose(Number(patient.weight_kg), medicine) })
})

// ---------- orders ----------
// GET /api/pharmacy/orders?patient_id=1&status=ordered
router.get('/orders', async (req, res) => {
  const where = ['1=1'], args = []
  if (req.query.patient_id) { where.push('o.patient_id = ?'); args.push(req.query.patient_id) }
  if (req.query.status) { where.push('o.status = ?'); args.push(req.query.status) }
  res.json(await query(
    `SELECT o.*, m.name AS medicine_name, m.unit, p.name AS patient_name, d.name AS doctor_name,
            (SELECT COUNT(*) FROM medicine_administrations a WHERE a.order_id = o.order_id) AS times_given
     FROM medicine_orders o JOIN medicines m ON m.medicine_id = o.medicine_id JOIN patients p ON p.patient_id = o.patient_id
     LEFT JOIN doctors d ON d.doctor_id = o.doctor_id
     WHERE ${where.join(' AND ')} ORDER BY o.ordered_time DESC`, args))
})

// POST /api/pharmacy/orders  (doctor). If no dose is sent, the calculated dose is used.
router.post('/orders', allow('doctor'), async (req, res) => {
  const { patient_id, medicine_id, frequency } = req.body
  const [patient] = await query('SELECT * FROM patients WHERE patient_id = ?', [patient_id])
  const [medicine] = await query('SELECT * FROM medicines WHERE medicine_id = ?', [medicine_id])
  if (!patient || !medicine) return res.status(404).json({ error: 'Patient or medicine not found' })
  let dose = Number(req.body.dose)
  if (!dose) {
    if (!patient.weight_kg) return res.status(400).json({ error: 'Enter a dose or record the patient weight first' })
    dose = calculateDose(Number(patient.weight_kg), medicine).dose
  }
  if (dose > Number(medicine.max_dose)) return res.status(400).json({ error: `Dose ${dose}${medicine.unit} is above the safe maximum of ${medicine.max_dose}${medicine.unit}` })
  const doctor = await myRow('doctors', req)
  const r = await query('INSERT INTO medicine_orders (patient_id, doctor_id, medicine_id, dose, frequency, ordered_time) VALUES (?,?,?,?,?,?)',
    [patient_id, doctor?.doctor_id || null, medicine_id, dose, frequency || null, now()])
  res.status(201).json({ order_id: r.insertId, dose })
})

// POST /api/pharmacy/orders/:id/verify  {barcode}  (pharmacist scans the medicine)
router.post('/orders/:id/verify', allow('pharmacist'), async (req, res) => {
  const [order] = await query('SELECT o.*, m.barcode, m.name FROM medicine_orders o JOIN medicines m ON m.medicine_id = o.medicine_id WHERE o.order_id = ?', [req.params.id])
  if (!order) return res.status(404).json({ error: 'Order not found' })
  if (order.status === 'verified') return res.status(400).json({ error: 'Already verified' })
  if (!req.body.barcode || req.body.barcode !== order.barcode) return res.status(400).json({ error: `Wrong barcode - this order is for ${order.name}` })
  await query("UPDATE medicine_orders SET status = 'verified', verified_time = ? WHERE order_id = ?", [now(), order.order_id])
  await query('UPDATE medicines SET stock = GREATEST(stock - 1, 0) WHERE medicine_id = ?', [order.medicine_id])
  res.json({ ok: true })
})

// POST /api/pharmacy/orders/:id/administer  (nurse records that the medicine was given)
router.post('/orders/:id/administer', allow('nurse'), async (req, res) => {
  const [order] = await query('SELECT * FROM medicine_orders WHERE order_id = ?', [req.params.id])
  if (!order) return res.status(404).json({ error: 'Order not found' })
  if (order.status !== 'verified') return res.status(400).json({ error: 'The pharmacist must verify this medicine first' })
  const nurse = await myRow('nurses', req)
  await query('INSERT INTO medicine_administrations (order_id, nurse_id, given_time, notes) VALUES (?,?,?,?)', [order.order_id, nurse?.nurse_id || null, now(), req.body.notes || null])
  res.status(201).json({ ok: true })
})

module.exports = router

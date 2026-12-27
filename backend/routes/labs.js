// Laboratory: order tests, upload results (results appear on the patient dashboard).
const router = require('express').Router()
const { query } = require('../db')
const { allow } = require('../middleware')
const { now } = require('../utils/time')

// Common tests with normal ranges (shown as a drop-down on the page)
const CATALOG = [
  { test_name: 'Hemoglobin', unit: 'g/dL', normal_low: 12, normal_high: 17 },
  { test_name: 'WBC count', unit: '10^3/uL', normal_low: 4, normal_high: 11 },
  { test_name: 'Platelets', unit: '10^3/uL', normal_low: 150, normal_high: 450 },
  { test_name: 'Potassium', unit: 'mmol/L', normal_low: 3.5, normal_high: 5.0 },
  { test_name: 'Sodium', unit: 'mmol/L', normal_low: 135, normal_high: 145 },
  { test_name: 'Creatinine', unit: 'mg/dL', normal_low: 0.6, normal_high: 1.3 },
  { test_name: 'Blood glucose', unit: 'mmol/L', normal_low: 3.9, normal_high: 7.8 },
  { test_name: 'Bilirubin (neonate)', unit: 'mg/dL', normal_low: 0, normal_high: 12 },
  { test_name: 'Lactate', unit: 'mmol/L', normal_low: 0.5, normal_high: 2.0 },
]
router.get('/catalog', (req, res) => res.json(CATALOG))

// GET /api/labs?patient_id=1&status=ordered
router.get('/', async (req, res) => {
  const where = ['1=1'], args = []
  if (req.query.patient_id) { where.push('l.patient_id = ?'); args.push(req.query.patient_id) }
  if (req.query.status) { where.push('l.status = ?'); args.push(req.query.status) }
  res.json(await query(`SELECT l.*, p.name AS patient_name FROM lab_tests l JOIN patients p ON p.patient_id = l.patient_id WHERE ${where.join(' AND ')} ORDER BY l.ordered_time DESC`, args))
})

// POST /api/labs (only authorized clinical staff may order tests)
// Laboratory staff perform ordered tests and enter results; they do not create orders.
router.post('/', allow('admin', 'doctor'), async (req, res) => {
  const { patient_id, test_name, unit, normal_low, normal_high } = req.body
  if (!patient_id || !test_name) return res.status(400).json({ error: 'patient and test name are required' })
  const r = await query('INSERT INTO lab_tests (patient_id, test_name, unit, normal_low, normal_high, ordered_time) VALUES (?,?,?,?,?,?)',
    [patient_id, test_name, unit || null, normal_low ?? null, normal_high ?? null, now()])
  res.status(201).json({ lab_id: r.insertId })
})

// PUT /api/labs/:id/result  (lab technician uploads the result -> goes to the patient record)
router.put('/:id/result', allow('lab'), async (req, res) => {
  const value = Number(req.body.result_value)
  if (Number.isNaN(value)) return res.status(400).json({ error: 'result_value must be a number' })
  const [lab] = await query('SELECT * FROM lab_tests WHERE lab_id = ?', [req.params.id])
  if (!lab) return res.status(404).json({ error: 'Test not found' })
  // critical = more than 20% outside the normal range
  const lo = lab.normal_low, hi = lab.normal_high
  const critical = (lo != null && value < lo - Math.abs(lo) * 0.2) || (hi != null && value > hi * 1.2)
  const t = now()
  await query("UPDATE lab_tests SET result_value = ?, is_critical = ?, status = 'completed', result_time = ? WHERE lab_id = ?", [value, critical ? 1 : 0, t, lab.lab_id])
  if (critical) {
    await query("INSERT INTO alerts (patient_id, alert_type, severity, message, alert_time) VALUES (?,'lab','critical',?,?)",
      [lab.patient_id, `Critical lab result: ${lab.test_name} = ${value} ${lab.unit || ''} (normal ${lo}-${hi})`, t])
  }
  res.json({ ok: true, critical })
})

module.exports = router

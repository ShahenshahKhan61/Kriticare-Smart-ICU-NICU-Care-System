// Billing: preview the running bill, generate a bill, view history.
const router = require('express').Router()
const { query } = require('../db')
const { allow, myRow } = require('../middleware')
const { calculateBill } = require('../utils/billing')
const { now } = require('../utils/time')

router.use(allow('billing', 'doctor'))

router.get('/services', async (req, res) => res.json(await query('SELECT * FROM services ORDER BY name')))

// GET /api/billing/preview/:patientId  -> current charges (nothing is saved)
router.get('/preview/:patientId', async (req, res) => res.json(await calculateBill(req.params.patientId)))

// POST /api/billing/generate/:patientId  -> save the bill
router.post('/generate/:patientId', allow('billing'), async (req, res) => {
  const patientId = req.params.patientId
  const bill = await calculateBill(patientId)
  const staff = await myRow('hospital_staff', req)
  const patients = await query('SELECT admission_date FROM patients WHERE patient_id = ?', [patientId])
  if (!patients.length) return res.status(404).json({ message: 'Patient not found' })

  // Keep one running bill per admission. Re-generating it updates the same
  // record with the latest cumulative bed, equipment, oxygen and service charges.
  const existing = await query(
    `SELECT bill_id FROM billing_records
     WHERE patient_id = ? AND bill_date >= COALESCE(?, '1000-01-01 00:00:00')
     ORDER BY bill_date DESC, bill_id DESC LIMIT 1`,
    [patientId, patients[0].admission_date])
  const billDate = now()
  if (existing.length) {
    const billId = existing[0].bill_id
    await query(
      `UPDATE billing_records
       SET staff_id = ?, bed_charges = ?, equipment_charges = ?, oxygen_charges = ?,
           other_charges = ?, total_amount = ?, bill_date = ?
       WHERE bill_id = ?`,
      [staff?.staff_id || null, bill.bed_charges, bill.equipment_charges, bill.oxygen_charges,
       bill.other_charges, bill.total_amount, billDate, billId])
    return res.json({ bill_id: billId, action: 'updated', ...bill })
  }

  const r = await query(
    `INSERT INTO billing_records (patient_id, staff_id, bed_charges, equipment_charges, oxygen_charges, other_charges, total_amount, bill_date)
     VALUES (?,?,?,?,?,?,?,?)`,
    [patientId, staff?.staff_id || null, bill.bed_charges, bill.equipment_charges, bill.oxygen_charges, bill.other_charges, bill.total_amount, billDate])
  res.status(201).json({ bill_id: r.insertId, action: 'created', ...bill })
})

// GET /api/billing?patient_id=1  -> billing history
router.get('/', async (req, res) => {
  const where = ['1=1'], args = []
  if (req.query.patient_id) { where.push('b.patient_id = ?'); args.push(req.query.patient_id) }
  res.json(await query(
    `SELECT b.*, p.name AS patient_name, s.name AS staff_name
     FROM billing_records b JOIN patients p ON p.patient_id = b.patient_id LEFT JOIN hospital_staff s ON s.staff_id = b.staff_id
     WHERE ${where.join(' AND ')} ORDER BY b.bill_date DESC`, args))
})

module.exports = router

// Beds and equipment management.
const router = require('express').Router()
const { query } = require('../db')
const { allow } = require('../middleware')
const { assignBed, assignEquipment, releaseEquipment } = require('../utils/beds')

// ---------- Beds ----------
// GET /api/resources/beds  -> every bed with the patient currently in it
router.get('/beds', async (req, res) => {
  res.json(await query(
    `SELECT b.*, p.patient_id, p.name AS patient_name, a.start_time
     FROM beds b
     LEFT JOIN bed_assignments a ON a.bed_id = b.bed_id AND a.end_time IS NULL
     LEFT JOIN patients p ON p.patient_id = a.patient_id
     ORDER BY b.ward_type, b.bed_id`))
})

router.post('/beds', allow('admin'), async (req, res) => {
  const b = req.body
  if (!b.bed_name || !b.ward_type) return res.status(400).json({ error: 'bed name and ward type are required' })
  const r = await query('INSERT INTO beds (bed_name, ward_type, room_number, rate_per_day) VALUES (?,?,?,?)', [b.bed_name, b.ward_type, b.room_number || null, b.rate_per_day || 0])
  res.status(201).json({ bed_id: r.insertId })
})

// PUT /api/resources/beds/:id/status {status}  - e.g. cleaning -> available
router.put('/beds/:id/status', allow('nurse'), async (req, res) => {
  const [bed] = await query('SELECT * FROM beds WHERE bed_id = ?', [req.params.id])
  if (!bed) return res.status(404).json({ error: 'Bed not found' })
  if (bed.status === 'occupied') return res.status(400).json({ error: 'An occupied bed cannot be changed. Discharge or move the patient first.' })
  if (!['available', 'cleaning'].includes(req.body.status)) return res.status(400).json({ error: 'status must be available or cleaning' })
  await query('UPDATE beds SET status = ? WHERE bed_id = ?', [req.body.status, bed.bed_id])
  res.json({ ok: true })
})

// POST /api/resources/beds/assign {patient_id, bed_id}  - move a patient to another bed
router.post('/beds/assign', allow('doctor', 'nurse'), async (req, res) => {
  try { await assignBed(req.body.patient_id, req.body.bed_id); res.json({ ok: true }) }
  catch (e) { res.status(400).json({ error: e.message }) }
})

// ---------- Equipment ----------
router.get('/equipment', async (req, res) => {
  res.json(await query(
    `SELECT e.*, p.patient_id, p.name AS patient_name, u.start_time AS in_use_since
     FROM equipment e
     LEFT JOIN equipment_usage u ON u.equipment_id = e.equipment_id AND u.end_time IS NULL
     LEFT JOIN patients p ON p.patient_id = u.patient_id
     ORDER BY e.type, e.equipment_id`))
})

router.post('/equipment', allow('admin'), async (req, res) => {
  const e = req.body
  if (!e.name || !e.type) return res.status(400).json({ error: 'name and type are required' })
  const r = await query('INSERT INTO equipment (name, type, rate_per_hour, next_maintenance) VALUES (?,?,?,?)', [e.name, e.type, e.rate_per_hour || 0, e.next_maintenance || null])
  res.status(201).json({ equipment_id: r.insertId })
})

// PUT /api/resources/equipment/:id/maintenance {maintenance: true/false, next_maintenance}
router.put('/equipment/:id/maintenance', allow('admin'), async (req, res) => {
  const [eq] = await query('SELECT * FROM equipment WHERE equipment_id = ?', [req.params.id])
  if (!eq) return res.status(404).json({ error: 'Equipment not found' })
  if (eq.status === 'in_use') return res.status(400).json({ error: 'Equipment is in use - release it first' })
  await query('UPDATE equipment SET status = ?, next_maintenance = COALESCE(?, next_maintenance) WHERE equipment_id = ?',
    [req.body.maintenance ? 'maintenance' : 'available', req.body.next_maintenance || null, eq.equipment_id])
  res.json({ ok: true })
})

router.post('/equipment/:id/assign', allow('doctor', 'nurse'), async (req, res) => {
  try { await assignEquipment(req.body.patient_id, req.params.id); res.json({ ok: true }) }
  catch (e) { res.status(400).json({ error: e.message }) }
})

router.post('/equipment/:id/release', allow('doctor', 'nurse'), async (req, res) => {
  await releaseEquipment(req.params.id)
  res.json({ ok: true })
})

// GET /api/resources/equipment-usage  -> usage history with hours
router.get('/equipment-usage', async (req, res) => {
  res.json(await query(
    `SELECT u.*, e.name AS equipment_name, e.type, p.name AS patient_name,
            ROUND(TIMESTAMPDIFF(MINUTE, u.start_time, COALESCE(u.end_time, ?)) / 60, 2) AS hours
     FROM equipment_usage u JOIN equipment e ON e.equipment_id = u.equipment_id JOIN patients p ON p.patient_id = u.patient_id
     ORDER BY u.start_time DESC LIMIT 200`, [require('../utils/time').now()]))
})

module.exports = router

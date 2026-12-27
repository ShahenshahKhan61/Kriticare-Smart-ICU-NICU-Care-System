// Dashboard numbers and management / government reports.
const router = require('express').Router()
const { query } = require('../db')
const { allow } = require('../middleware')

// GET /api/reports/dashboard  -> small numbers for the home page
router.get('/dashboard', async (req, res) => {
  const [adm] = await query("SELECT COUNT(*) AS n, SUM(type='ICU') AS icu, SUM(type='NICU') AS nicu FROM patients WHERE status = 'admitted'")
  const [beds] = await query("SELECT COUNT(*) AS total, SUM(status='available') AS available, SUM(status='occupied') AS occupied, SUM(status='cleaning') AS cleaning FROM beds")
  const [eq] = await query("SELECT COUNT(*) AS total, SUM(status='available') AS available, SUM(status='in_use') AS in_use, SUM(status='maintenance') AS maintenance FROM equipment")
  const [al] = await query('SELECT COUNT(*) AS unread, SUM(severity = \'critical\') AS critical FROM alerts WHERE is_read = 0')
  res.json({ patients: adm, beds, equipment: eq, alerts: al })
})

// GET /api/reports/clinical-overview
// Latest manually recorded observations for all admitted patients.
router.get('/clinical-overview', async (req, res) => {
  const rows = await query(
    `SELECT p.patient_id, p.name, p.type, p.disease_diagnosed, b.bed_name,
            r.record_time, r.heart_rate, r.bp_systolic, r.bp_diastolic,
            r.temperature, r.resp_rate, r.oxygen_level, r.news_score,
            (SELECT COALESCE(SUM(f.amount_ml), 0) FROM fluid_records f
             WHERE f.patient_id = p.patient_id AND f.direction = 'intake'
               AND f.record_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) AS fluid_intake_24h,
            (SELECT COALESCE(SUM(f.amount_ml), 0) FROM fluid_records f
             WHERE f.patient_id = p.patient_id AND f.direction = 'output'
               AND f.record_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) AS fluid_output_24h,
            (SELECT a.severity FROM alerts a WHERE a.patient_id = p.patient_id AND a.is_read = 0
             ORDER BY a.alert_time DESC, a.alert_id DESC LIMIT 1) AS alert_severity,
            (SELECT a.message FROM alerts a WHERE a.patient_id = p.patient_id AND a.is_read = 0
             ORDER BY a.alert_time DESC, a.alert_id DESC LIMIT 1) AS alert_message
     FROM patients p
     LEFT JOIN bed_assignments ba ON ba.patient_id = p.patient_id AND ba.end_time IS NULL
     LEFT JOIN beds b ON b.bed_id = ba.bed_id
     LEFT JOIN patient_records r ON r.record_id = (
       SELECT pr.record_id FROM patient_records pr WHERE pr.patient_id = p.patient_id
       ORDER BY pr.record_time DESC, pr.record_id DESC LIMIT 1
     )
     WHERE p.status = 'admitted'
     ORDER BY CASE WHEN (SELECT a.severity FROM alerts a WHERE a.patient_id = p.patient_id AND a.is_read = 0
                         ORDER BY a.alert_time DESC, a.alert_id DESC LIMIT 1) = 'critical' THEN 0
                   WHEN (SELECT a.severity FROM alerts a WHERE a.patient_id = p.patient_id AND a.is_read = 0
                         ORDER BY a.alert_time DESC, a.alert_id DESC LIMIT 1) = 'warning' THEN 1
                   ELSE 2 END, p.name ASC`)
  res.json(rows)
})

// GET /api/reports/alerts?unread=1   |   PUT /api/reports/alerts/:id/read
router.get('/alerts', async (req, res) => {
  res.json(await query(
    `SELECT a.*, p.name AS patient_name FROM alerts a JOIN patients p ON p.patient_id = a.patient_id
     ${req.query.unread ? 'WHERE a.is_read = 0' : ''} ORDER BY a.alert_time DESC LIMIT 100`))
})
router.put('/alerts/:id/read', async (req, res) => {
  const alertId = Number(req.params.id)
  if (!Number.isInteger(alertId) || alertId < 1) {
    return res.status(400).json({ error: 'Invalid alert ID' })
  }

  await query('UPDATE alerts SET is_read = 1 WHERE alert_id = ?', [alertId])
  const rows = await query('SELECT alert_id, is_read FROM alerts WHERE alert_id = ?', [alertId])
  if (!rows.length) return res.status(404).json({ error: 'Alert not found' })

  res.json({ ok: true, alert_id: alertId, is_read: Boolean(rows[0].is_read) })
})

// GET /api/reports/summary?from=2026-12-01&to=2026-12-31[&format=csv]
router.get('/summary', allow('billing', 'doctor'), async (req, res) => {
  const from = (req.query.from || '2000-01-01') + ' 00:00:00'
  const to = (req.query.to || '2999-12-31') + ' 23:59:59'
  const [admissions] = await query('SELECT COUNT(*) AS n, SUM(type=\'ICU\') AS icu, SUM(type=\'NICU\') AS nicu FROM patients WHERE admission_date BETWEEN ? AND ?', [from, to])
  const [discharges] = await query('SELECT COUNT(*) AS n FROM patients WHERE discharge_date BETWEEN ? AND ?', [from, to])
  const [revenue] = await query(
    `SELECT COUNT(*) AS bills, COALESCE(SUM(bed_charges),0) AS bed, COALESCE(SUM(equipment_charges),0) AS equipment,
            COALESCE(SUM(oxygen_charges),0) AS oxygen, COALESCE(SUM(other_charges),0) AS other, COALESCE(SUM(total_amount),0) AS total
     FROM billing_records WHERE bill_date BETWEEN ? AND ?`, [from, to])
  const [alerts] = await query('SELECT COUNT(*) AS n, SUM(severity=\'critical\') AS critical FROM alerts WHERE alert_time BETWEEN ? AND ?', [from, to])
  const byDisease = await query('SELECT COALESCE(disease_diagnosed, \'Not recorded\') AS disease, COUNT(*) AS patients FROM patients WHERE admission_date BETWEEN ? AND ? GROUP BY disease_diagnosed ORDER BY patients DESC LIMIT 10', [from, to])
  const stay = await query(
    `SELECT type, ROUND(AVG(TIMESTAMPDIFF(HOUR, admission_date, discharge_date)), 1) AS avg_stay_hours
     FROM patients WHERE discharge_date BETWEEN ? AND ? GROUP BY type`, [from, to])
  const equipmentHours = await query(
    `SELECT e.type, ROUND(SUM(TIMESTAMPDIFF(MINUTE, u.start_time, COALESCE(u.end_time, ?)) / 60), 1) AS hours
     FROM equipment_usage u JOIN equipment e ON e.equipment_id = u.equipment_id WHERE u.start_time BETWEEN ? AND ? GROUP BY e.type`, [require('../utils/time').now(), from, to])
  const [beds] = await query("SELECT COUNT(*) AS total, SUM(status='occupied') AS occupied FROM beds")
  const report = { from: req.query.from || null, to: req.query.to || null, admissions, discharges: discharges.n, revenue, alerts, byDisease, stay, equipmentHours, bedOccupancy: { ...beds, percent: beds.total ? Math.round((beds.occupied / beds.total) * 100) : 0 } }

  if (req.query.format === 'csv') {
    const rows = [
      ['Item', 'Value'],
      ['Admissions (total)', admissions.n], ['Admissions ICU', admissions.icu || 0], ['Admissions NICU', admissions.nicu || 0],
      ['Discharges', discharges.n], ['Bed occupancy %', report.bedOccupancy.percent],
      ['Bills generated', revenue.bills], ['Bed charges', revenue.bed], ['Equipment charges', revenue.equipment], ['Oxygen charges', revenue.oxygen],
      ['Other charges', revenue.other], ['Total revenue', revenue.total], ['Alerts raised', alerts.n || 0], ['Critical alerts', alerts.critical || 0],
      ...byDisease.map((d) => [`Disease: ${d.disease}`, d.patients]),
    ]
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', 'attachment; filename=kriticare-report.csv')
    return res.send(rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'))
  }
  res.json(report)
})

module.exports = router

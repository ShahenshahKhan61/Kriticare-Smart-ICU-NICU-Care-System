// Shared bed / equipment actions used by several routes.
const { query } = require('../db')
const { now } = require('./time')

// Put a patient on a bed. If they already have a bed, that bed is closed and goes to "cleaning".
async function assignBed(patientId, bedId) {
  const [bed] = await query('SELECT * FROM beds WHERE bed_id = ?', [bedId])
  const [patient] = await query('SELECT * FROM patients WHERE patient_id = ?', [patientId])
  if (!bed || !patient) throw new Error('Bed or patient not found')
  if (bed.status !== 'available') throw new Error(`${bed.bed_name} is not available (${bed.status})`)
  if (bed.ward_type !== patient.type) throw new Error(`${bed.bed_name} is a ${bed.ward_type} bed but the patient is ${patient.type}`)
  const t = now()
  await releaseBed(patientId, t)
  await query('INSERT INTO bed_assignments (patient_id, bed_id, start_time) VALUES (?,?,?)', [patientId, bedId, t])
  await query("UPDATE beds SET status = 'occupied' WHERE bed_id = ?", [bedId])
}

// Close the patient's open bed assignment; the bed must be cleaned before reuse.
async function releaseBed(patientId, t = now()) {
  const open = await query('SELECT * FROM bed_assignments WHERE patient_id = ? AND end_time IS NULL', [patientId])
  for (const a of open) {
    await query('UPDATE bed_assignments SET end_time = ? WHERE assignment_id = ?', [t, a.assignment_id])
    await query("UPDATE beds SET status = 'cleaning' WHERE bed_id = ?", [a.bed_id])
  }
}

// Give a patient a piece of equipment and start the usage timer.
async function assignEquipment(patientId, equipmentId) {
  const [eq] = await query('SELECT * FROM equipment WHERE equipment_id = ?', [equipmentId])
  if (!eq) throw new Error('Equipment not found')
  if (eq.status !== 'available') throw new Error(`${eq.name} is not available (${eq.status})`)
  const t = now()
  await query('INSERT INTO equipment_usage (patient_id, equipment_id, start_time) VALUES (?,?,?)', [patientId, equipmentId, t])
  await query("UPDATE equipment SET status = 'in_use' WHERE equipment_id = ?", [equipmentId])
  // ER diagram: Bed_Assignment "Uses" Equipment - remember the first equipment on the current bed stay
  await query('UPDATE bed_assignments SET equipment_id = ? WHERE patient_id = ? AND end_time IS NULL AND equipment_id IS NULL', [equipmentId, patientId])
}

// Stop the usage timer and make the equipment available again.
async function releaseEquipment(equipmentId) {
  await query('UPDATE equipment_usage SET end_time = ? WHERE equipment_id = ? AND end_time IS NULL', [now(), equipmentId])
  await query("UPDATE equipment SET status = 'available' WHERE equipment_id = ? AND status = 'in_use'", [equipmentId])
}

async function releaseAllEquipment(patientId) {
  const open = await query('SELECT equipment_id FROM equipment_usage WHERE patient_id = ? AND end_time IS NULL', [patientId])
  for (const u of open) await releaseEquipment(u.equipment_id)
}

module.exports = { assignBed, releaseBed, assignEquipment, releaseEquipment, releaseAllEquipment }

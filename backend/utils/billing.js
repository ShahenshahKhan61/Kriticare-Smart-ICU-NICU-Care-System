// Works out a patient's bill from beds, equipment/oxygen usage and extra services.
const { query } = require('../db')
const { hoursBetween } = require('./clinical')
const round = (n) => Math.round(n * 100) / 100

async function calculateBill(patientId) {
  const lines = []

  // 1) Bed charges: hours on each bed x (daily rate / 24)
  const beds = await query(
    `SELECT a.start_time, a.end_time, b.bed_name, b.rate_per_day
     FROM bed_assignments a JOIN beds b ON b.bed_id = a.bed_id WHERE a.patient_id = ?`, [patientId])
  let bed = 0
  for (const a of beds) {
    const hours = hoursBetween(a.start_time, a.end_time)
    const amount = hours * (a.rate_per_day / 24)
    bed += amount
    lines.push({ item: `Bed ${a.bed_name}`, detail: `${hours.toFixed(1)} h`, amount: round(amount) })
  }

  // 2) Equipment and oxygen: hours used x hourly rate (oxygen is shown separately)
  const usage = await query(
    `SELECT u.start_time, u.end_time, e.name, e.type, e.rate_per_hour
     FROM equipment_usage u JOIN equipment e ON e.equipment_id = u.equipment_id WHERE u.patient_id = ?`, [patientId])
  let equipment = 0, oxygen = 0
  for (const u of usage) {
    const hours = hoursBetween(u.start_time, u.end_time)
    const amount = hours * u.rate_per_hour
    if (u.type === 'Oxygen') oxygen += amount; else equipment += amount
    lines.push({ item: u.name, detail: `${hours.toFixed(1)} h`, amount: round(amount) })
  }

  // 3) Other medical services
  const services = await query(
    `SELECT s.name, s.price, p.quantity FROM patient_services p JOIN services s ON s.service_id = p.service_id WHERE p.patient_id = ?`, [patientId])
  let other = 0
  for (const s of services) {
    const amount = s.price * s.quantity
    other += amount
    lines.push({ item: s.name, detail: `x${s.quantity}`, amount: round(amount) })
  }

  const total = bed + equipment + oxygen + other
  return { bed_charges: round(bed), equipment_charges: round(equipment), oxygen_charges: round(oxygen), other_charges: round(other), total_amount: round(total), lines }
}

module.exports = { calculateBill }

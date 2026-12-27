// Clinical helper functions (pure code, easy to read and test).
// NOTE: these are simplified teaching rules. Real use needs approval by qualified clinicians.

// NEWS2 early warning score for adults (without the "consciousness" and "oxygen" items).
function between(v, lo, hi) { return v >= lo && v <= hi }

function news2(v) {
  let score = 0
  const rr = v.resp_rate, sp = v.oxygen_level, sbp = v.bp_systolic, hr = v.heart_rate, t = v.temperature
  if (rr != null) score += rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3
  if (sp != null) score += sp <= 91 ? 3 : sp <= 93 ? 2 : sp <= 95 ? 1 : 0
  if (sbp != null) score += sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3
  if (hr != null) score += hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3
  if (t != null) score += t <= 35 ? 3 : t <= 36 ? 1 : t <= 38 ? 0 : t <= 39 ? 1 : 2
  return score
}

// Normal ranges for newborns (NICU)
const NEONATE_RANGES = {
  heart_rate: [100, 180, 'Heart rate'],
  resp_rate: [30, 60, 'Breathing rate'],
  oxygen_level: [92, 100, 'Oxygen level'],
  temperature: [36.5, 37.5, 'Temperature'],
}

// Returns a list of { severity, message } for one set of vitals.
function checkVitals(patientType, v) {
  const alerts = []
  if (patientType === 'NICU') {
    for (const [key, [lo, hi, label]] of Object.entries(NEONATE_RANGES)) {
      if (v[key] == null) continue
      if (!between(v[key], lo, hi)) {
        const critical = v[key] < lo * 0.85 || v[key] > hi * 1.15
        alerts.push({ severity: critical ? 'critical' : 'warning', message: `${label} ${v[key]} is outside the newborn range ${lo}-${hi}` })
      }
    }
  } else {
    const score = news2(v)
    if (score >= 7) alerts.push({ severity: 'critical', message: `Early warning score ${score}: EMERGENCY response needed` })
    else if (score >= 5) alerts.push({ severity: 'warning', message: `Early warning score ${score}: urgent review needed` })
    if (v.oxygen_level != null && v.oxygen_level < 90) alerts.push({ severity: 'critical', message: `Oxygen level ${v.oxygen_level}% is very low` })
    if (v.heart_rate != null && (v.heart_rate > 140 || v.heart_rate < 40)) alerts.push({ severity: 'critical', message: `Heart rate ${v.heart_rate} is dangerous` })
    if (v.bp_systolic != null && v.bp_systolic < 80) alerts.push({ severity: 'critical', message: `Systolic blood pressure ${v.bp_systolic} is dangerously low` })
  }
  return alerts
}

// Weight based dose: dose = weight x dose-per-kg, never above the maximum dose.
function calculateDose(weightKg, medicine) {
  const raw = weightKg * Number(medicine.dose_per_kg)
  const max = Number(medicine.max_dose)
  return { dose: Math.round(Math.min(raw, max) * 100) / 100, capped: raw > max, max }
}

// Hours between two date strings (end defaults to now)
function hoursBetween(start, end) {
  const s = new Date(String(start).replace(' ', 'T')).getTime()
  const e = end ? new Date(String(end).replace(' ', 'T')).getTime() : Date.now()
  return Math.max(0, (e - s) / 3600000)
}

module.exports = { news2, checkVitals, calculateDose, hoursBetween }

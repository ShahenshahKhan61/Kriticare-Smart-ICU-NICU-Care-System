// API test. Start the server first (npm start) with a freshly imported database, then:  npm test
const BASE = process.env.BASE_URL || 'http://localhost:5000/api'
let pass = 0, fail = 0
const check = (cond, msg, extra = '') => { cond ? pass++ : fail++; console.log(cond ? '  ok  ' : '  FAIL', msg, cond ? '' : extra) }

async function call(token, method, path, body) {
  const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}
async function loginAs(email) {
  const r = await call(null, 'POST', '/auth/login', { email, password: 'password123' })
  return r.data.token
}

;(async () => {
  console.log('Login & roles')
  check((await call(null, 'POST', '/auth/login', { email: 'admin@kriticare.com', password: 'wrong' })).status === 401, 'wrong password rejected')
  check((await call(null, 'GET', '/patients')).status === 401, 'API needs login')
  const admin = await loginAs('admin@kriticare.com'), doctor = await loginAs('doctor@kriticare.com'), nurse = await loginAs('nurse@kriticare.com')
  const lab = await loginAs('lab@kriticare.com'), pharm = await loginAs('pharmacist@kriticare.com'), billing = await loginAs('billing@kriticare.com')
  check(admin && doctor && nurse && lab && pharm && billing, 'all 6 roles can log in')
  check((await call(nurse, 'GET', '/users')).status === 403, 'nurse cannot manage users')
  check((await call(admin, 'GET', '/users')).data.length >= 7, 'admin sees user list')
  const nu = await call(admin, 'POST', '/users', { name: 'Test Nurse', email: `tn${Date.now()}@kriticare.com`, password: 'abc12345', role: 'nurse', shift: 'night' })
  check(nu.status === 201, 'admin creates a nurse account')

  console.log('Beds & admission')
  let beds = (await call(nurse, 'GET', '/resources/beds')).data
  const icu = beds.find((b) => b.ward_type === 'ICU' && b.status === 'available'), nicu = beds.find((b) => b.ward_type === 'NICU' && b.status === 'available')
  const adm = await call(doctor, 'POST', '/patients', { name: 'Test Adult', gender: 'male', dob: '1970-05-01', weight_kg: 70, disease_diagnosed: 'Pneumonia', type: 'ICU', bed_id: icu.bed_id })
  check(adm.status === 201, 'doctor admits an ICU patient', JSON.stringify(adm.data))
  const pid = adm.data.patient_id
  beds = (await call(nurse, 'GET', '/resources/beds')).data
  check(beds.find((b) => b.bed_id === icu.bed_id).status === 'occupied', 'bed shows OCCUPIED after admission (bed management updates)')
  check(beds.find((b) => b.bed_id === icu.bed_id).patient_name === 'Test Adult', 'bed shows the patient name')
  const dup = await call(doctor, 'POST', '/patients', { name: 'Another', type: 'ICU', bed_id: icu.bed_id })
  check(dup.status === 400, 'same bed cannot be given twice', JSON.stringify(dup.data))
  const wrong = await call(doctor, 'POST', '/patients', { name: 'Wrong Ward', type: 'ICU', bed_id: nicu.bed_id })
  check(wrong.status === 400, 'ICU patient cannot go to a NICU bed')
  const baby = await call(doctor, 'POST', '/patients', { name: 'Baby Test', gender: 'female', dob: new Date().toISOString().slice(0, 10), weight_kg: 2.5, disease_diagnosed: 'Prematurity', type: 'NICU', bed_id: nicu.bed_id })
  check(baby.status === 201, 'NICU newborn admitted')
  check((await call(billing, 'POST', '/patients', { name: 'x', type: 'ICU', bed_id: 1 })).status === 403, 'billing officer cannot admit patients')

  console.log('Vital signs, score and alerts')
  const ok1 = await call(nurse, 'POST', `/patients/${pid}/vitals`, { heart_rate: 80, bp_systolic: 120, bp_diastolic: 80, temperature: 37, resp_rate: 16, oxygen_level: 98 })
  check(ok1.status === 201 && ok1.data.news_score === 0 && ok1.data.alerts.length === 0, 'normal vitals: score 0, no alert', JSON.stringify(ok1.data))
  const bad = await call(nurse, 'POST', `/patients/${pid}/vitals`, { heart_rate: 135, bp_systolic: 85, bp_diastolic: 50, temperature: 39.5, resp_rate: 28, oxygen_level: 88 })
  check(bad.data.news_score >= 7 && bad.data.alerts.some((a) => a.severity === 'critical'), 'critical vitals: high score + CRITICAL alert', JSON.stringify(bad.data))
  const baby1 = await call(nurse, 'POST', `/patients/${baby.data.patient_id}/vitals`, { heart_rate: 210, temperature: 35.0, resp_rate: 40, oxygen_level: 85 })
  check(baby1.data.alerts.length >= 2, 'newborn out-of-range vitals raise alerts', JSON.stringify(baby1.data))
  check((await call(nurse, 'POST', `/patients/${pid}/vitals`, { oxygen_level: 138 })).status === 400, 'impossible value (SpO2 138) is rejected')
  const hist = await call(doctor, 'GET', `/patients/${pid}/vitals`)
  check(hist.data.length === 2 && hist.data[0].vital_signs.includes('HR'), 'previous records can be viewed')
  const dash = await call(doctor, 'GET', `/patients/${pid}`)
  check(dash.data.latest?.heart_rate === 135 && dash.data.alerts.length > 0 && dash.data.bed, 'patient dashboard shows latest vitals, alerts and bed')

  console.log('Fluids & handover')
  await call(nurse, 'POST', `/patients/${pid}/fluids`, { direction: 'intake', fluid_type: 'IV saline', amount_ml: 500 })
  await call(nurse, 'POST', `/patients/${pid}/fluids`, { direction: 'output', fluid_type: 'Urine', amount_ml: 200 })
  const fl = (await call(nurse, 'GET', `/patients/${pid}/fluids`)).data
  check(fl.intake === 500 && fl.output === 200 && fl.balance === 300, 'fluid intake/output balance')

  console.log('Labs')
  const lo = await call(lab, 'POST', '/labs', { patient_id: pid, test_name: 'Potassium', unit: 'mmol/L', normal_low: 3.5, normal_high: 5 })
  check(lo.status === 201, 'lab test ordered')
  const res = await call(lab, 'PUT', `/labs/${lo.data.lab_id}/result`, { result_value: 7.1 })
  check(res.data.critical === true, 'critical result detected')
  const dash2 = (await call(doctor, 'GET', `/patients/${pid}`)).data
  check(dash2.labs.some((l) => l.test_name === 'Potassium') && dash2.alerts.some((a) => a.alert_type === 'lab'), 'result + alert appear on patient dashboard')
  check((await call(nurse, 'PUT', `/labs/${lo.data.lab_id}/result`, { result_value: 4 })).status === 403, 'nurse cannot upload lab results')

  console.log('Pharmacy')
  const meds = (await call(doctor, 'GET', '/pharmacy/medicines')).data
  const para = meds.find((m) => m.name === 'Paracetamol'), morph = meds.find((m) => m.name === 'Morphine')
  const dose = await call(doctor, 'GET', `/pharmacy/dose?patient_id=${pid}&medicine_id=${para.medicine_id}`)
  check(dose.data.dose === 1000 && dose.data.capped === true, 'dose = weight x mg/kg, capped at the maximum (70kg x 15 = 1050 -> 1000)', JSON.stringify(dose.data))
  const babyDose = await call(doctor, 'GET', `/pharmacy/dose?patient_id=${baby.data.patient_id}&medicine_id=${para.medicine_id}`)
  check(babyDose.data.dose === 37.5, 'newborn 2.5 kg paracetamol = 37.5 mg', JSON.stringify(babyDose.data))
  check((await call(doctor, 'POST', '/pharmacy/orders', { patient_id: pid, medicine_id: morph.medicine_id, dose: 50 })).status === 400, 'overdose order is blocked')
  const ord = await call(doctor, 'POST', '/pharmacy/orders', { patient_id: pid, medicine_id: para.medicine_id, frequency: 'every 8 hours' })
  check(ord.status === 201 && ord.data.dose === 1000, 'doctor creates order with calculated dose')
  check((await call(nurse, 'POST', `/pharmacy/orders/${ord.data.order_id}/administer`, {})).status === 400, 'cannot give medicine before pharmacist verifies')
  check((await call(pharm, 'POST', `/pharmacy/orders/${ord.data.order_id}/verify`, { barcode: 'MED9999' })).status === 400, 'wrong barcode rejected')
  check((await call(pharm, 'POST', `/pharmacy/orders/${ord.data.order_id}/verify`, { barcode: para.barcode })).status === 200, 'correct barcode verified')
  check((await call(nurse, 'POST', `/pharmacy/orders/${ord.data.order_id}/administer`, {})).status === 201, 'nurse records administration')
  const hv = (await call(nurse, 'GET', `/patients/${pid}/handover`)).data.text
  check(hv.includes('Paracetamol') && hv.includes('intake 500') && hv.includes('Potassium'), 'handover summary includes vitals, fluids, medicine, labs', hv)

  console.log('Equipment')
  const eqs = (await call(nurse, 'GET', '/resources/equipment')).data
  const vent = eqs.find((e) => e.type === 'Ventilator' && e.status === 'available'), oxy = eqs.find((e) => e.type === 'Oxygen' && e.status === 'available'), maint = eqs.find((e) => e.status === 'maintenance')
  check((await call(nurse, 'POST', `/resources/equipment/${vent.equipment_id}/assign`, { patient_id: pid })).status === 200, 'ventilator assigned')
  check((await call(nurse, 'POST', `/resources/equipment/${oxy.equipment_id}/assign`, { patient_id: pid })).status === 200, 'oxygen assigned')
  check((await call(nurse, 'POST', `/resources/equipment/${vent.equipment_id}/assign`, { patient_id: baby.data.patient_id })).status === 400, 'equipment in use cannot be double-assigned')
  check((await call(nurse, 'POST', `/resources/equipment/${maint.equipment_id}/assign`, { patient_id: pid })).status === 400, 'equipment under maintenance cannot be assigned')
  check((await call(nurse, 'GET', '/resources/equipment')).data.find((e) => e.equipment_id === vent.equipment_id).patient_name === 'Test Adult', 'equipment list shows who uses it')

  console.log('Move bed, services, billing')
  const free = (await call(nurse, 'GET', '/resources/beds')).data.find((b) => b.ward_type === 'ICU' && b.status === 'available')
  check((await call(nurse, 'POST', '/resources/beds/assign', { patient_id: pid, bed_id: free.bed_id })).status === 200, 'patient moved to another ICU bed')
  const after = (await call(nurse, 'GET', '/resources/beds')).data
  check(after.find((b) => b.bed_id === icu.bed_id).status === 'cleaning' && after.find((b) => b.bed_id === free.bed_id).status === 'occupied', 'old bed -> cleaning, new bed -> occupied')
  check((await call(nurse, 'PUT', `/resources/beds/${icu.bed_id}/status`, { status: 'available' })).status === 200, 'nurse marks bed cleaned/available')
  const svc = (await call(billing, 'GET', '/billing/services')).data
  await call(doctor, 'POST', `/patients/${pid}/services`, { service_id: svc[0].service_id, quantity: 2 })
  const prev = await call(billing, 'GET', `/billing/preview/${pid}`)
  check(prev.data.other_charges === svc[0].price * 2 && prev.data.total_amount >= prev.data.other_charges && prev.data.lines.length >= 4, 'bill preview: bed + equipment + oxygen + services', JSON.stringify(prev.data))
  check((await call(nurse, 'GET', `/billing/preview/${pid}`)).status === 403, 'nurse cannot see bills')
  const gen = await call(billing, 'POST', `/billing/generate/${pid}`)
  check(gen.status === 201 && gen.data.bill_id, 'bill generated')
  const bh = (await call(billing, 'GET', `/billing?patient_id=${pid}`)).data
  check(bh.length === 1 && bh[0].staff_name === 'Rehana Parvin', 'billing history shows bill + staff who managed it')

  console.log('Discharge & reports')
  check((await call(nurse, 'POST', `/patients/${pid}/discharge`)).status === 403, 'only a doctor can discharge')
  check((await call(doctor, 'POST', `/patients/${pid}/discharge`)).status === 200, 'doctor discharges patient')
  const fin = (await call(nurse, 'GET', '/resources/equipment')).data
  check(fin.find((e) => e.equipment_id === vent.equipment_id).status === 'available', 'equipment released at discharge')
  check((await call(nurse, 'GET', '/resources/beds')).data.find((b) => b.bed_id === free.bed_id).status === 'cleaning', 'bed goes to cleaning at discharge')
  const rep = (await call(billing, 'GET', '/reports/summary')).data
  check(rep.admissions.n >= 2 && rep.revenue.total > 0 && rep.discharges >= 1, 'management report', JSON.stringify(rep).slice(0, 150))
  const csv = await fetch(BASE + '/reports/summary?format=csv', { headers: { Authorization: 'Bearer ' + billing } })
  check((await csv.text()).includes('Total revenue'), 'report downloads as CSV')
  const d = (await call(doctor, 'GET', '/reports/dashboard')).data
  check(d.patients && d.beds && d.equipment && d.alerts, 'dashboard numbers')
  check((await call(admin, 'GET', '/patients?status=admitted')).data.every((p) => p.status === 'admitted'), 'patient filter works')

  console.log(`\n${pass} passed, ${fail} failed`)
  process.exit(fail ? 1 : 0)
})()

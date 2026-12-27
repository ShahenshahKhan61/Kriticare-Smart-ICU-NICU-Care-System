# Database and the ER diagram

The picture `docs/er-diagram.png` is the design. Each box is one MySQL table in `database/kriticare.sql`.

| ER entity | Table | Link (foreign key) |
|---|---|---|
| Doctor | `doctors` | one doctor **takes care of** many patients: `patients.doctor_id` |
| Patient | `patients` | |
| Bed | `beds` | |
| Bed_Assignment | `bed_assignments` | patient has many (`patient_id`), bed has many (`bed_id`), **uses** equipment (`equipment_id`) |
| Equipment | `equipment` | |
| Nurse | `nurses` | nurse **updates** many records: `patient_records.nurse_id` |
| Patient_Record | `patient_records` | patient has many: `patient_id` |
| Alert | `alerts` | a record **generates** alerts: `alerts.record_id` |
| Billing_Record | `billing_records` | `patient_id`; staff **manages** bills: `staff_id` |
| Hospital_Staff | `hospital_staff` | |

Extra tables (needed by the requirement document, not in the picture):
`users` (login + role), `equipment_usage` (hours each machine was used, for billing), `fluid_records` (intake/output),
`medicines`, `medicine_orders`, `medicine_administrations`, `lab_tests`, `services`, `patient_services` (other medical costs).

View everything in phpMyAdmin → database `kriticare` → **Designer** tab to see the relationships drawn.

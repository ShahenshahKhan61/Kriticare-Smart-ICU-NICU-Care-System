# Nursing Shift Handover Workflow

KritiCare now supports a persistent nursing handover workflow in addition to the existing printable 8-hour clinical summary.

## Workflow

1. The outgoing nurse opens an admitted patient's **Handover** tab.
2. KritiCare prepares a snapshot of the patient's saved records from the previous 8 hours (vitals, fluid balance, medicines administered, alerts, and completed lab results).
3. The outgoing nurse selects an incoming nurse, adds handover notes and pending tasks, then submits the handover.
4. The handover is saved in MySQL with the outgoing/incoming nurse, summary snapshot, notes, tasks, submission time, and pending status.
5. The selected incoming nurse opens the same patient's Handover tab, reviews the saved summary and notes, then selects **Acknowledge handover**.
6. KritiCare records the acknowledging nurse and acknowledgement time. The handover remains in history.

## Database

The API creates `nursing_handovers` automatically using `CREATE TABLE IF NOT EXISTS` the first time the Handover page is opened. Existing patient, user, and clinical records are not dropped or re-imported.

A manual migration is also provided at `database/migrations/20261225_nursing_handovers.sql` for administrators who prefer to run SQL themselves.

## Permissions

- Nurses can submit handovers.
- Only the nurse selected as the incoming nurse can acknowledge that handover (administrators can acknowledge for administrative recovery).
- Other authenticated clinical staff can view and print handover information according to the existing patient-page access rules.

## Important

A handover summary is a communication aid, not a substitute for direct nurse-to-nurse communication, clinical assessment, or review of the original patient chart. Staff must verify critical results and pending tasks before acknowledging responsibility.

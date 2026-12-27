-- KritiCare: persistent nursing shift handover records.
-- The API also creates this table automatically with CREATE TABLE IF NOT EXISTS.
USE kriticare;
CREATE TABLE IF NOT EXISTS nursing_handovers (
  handover_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  period_start DATETIME NOT NULL,
  period_end DATETIME NOT NULL,
  outgoing_user_id INT NOT NULL,
  incoming_user_id INT NOT NULL,
  summary LONGTEXT NOT NULL,
  handover_notes TEXT NULL,
  pending_tasks TEXT NULL,
  status ENUM('pending','acknowledged') NOT NULL DEFAULT 'pending',
  acknowledged_by_user_id INT NULL,
  acknowledged_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_handover_patient_created (patient_id, created_at),
  INDEX idx_handover_incoming_status (incoming_user_id, status),
  CONSTRAINT fk_handover_patient FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
  CONSTRAINT fk_handover_outgoing_user FOREIGN KEY (outgoing_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_handover_incoming_user FOREIGN KEY (incoming_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_handover_ack_user FOREIGN KEY (acknowledged_by_user_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

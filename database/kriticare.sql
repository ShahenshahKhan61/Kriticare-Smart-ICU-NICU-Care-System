-- KritiCare database (MySQL / MariaDB). Import this file in phpMyAdmin (Import tab) or run:  mysql -u root < kriticare.sql
-- Tables follow the ER diagram (doctors, nurses, hospital_staff, patients, beds, bed_assignments, equipment,
-- patient_records, alerts, billing_records) plus a few helper tables (users, medicines, labs, fluids, services).
-- Every sample user has the password:  password123

DROP DATABASE IF EXISTS kriticare;
CREATE DATABASE kriticare CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kriticare;

-- ===== Login accounts (one per role) =====
CREATE TABLE users (
  user_id    INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(100) NOT NULL UNIQUE,
  password   VARCHAR(100) NOT NULL,                       -- bcrypt hash
  role       ENUM('admin','doctor','nurse','lab','pharmacist','billing') NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ===== ER diagram tables =====
CREATE TABLE doctors (
  doctor_id      INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  specialization VARCHAR(100),
  phone          VARCHAR(30),
  email          VARCHAR(100),
  user_id        INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE nurses (
  nurse_id INT AUTO_INCREMENT PRIMARY KEY,
  name     VARCHAR(100) NOT NULL,
  phone    VARCHAR(30),
  shift    ENUM('morning','evening','night') DEFAULT 'morning',
  user_id  INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE hospital_staff (
  staff_id INT AUTO_INCREMENT PRIMARY KEY,
  name     VARCHAR(100) NOT NULL,
  role     ENUM('Admin','Reception') NOT NULL,
  phone    VARCHAR(30),
  email    VARCHAR(100),
  user_id  INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE patients (
  patient_id        INT AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,
  age               INT,
  gender            ENUM('male','female','other'),
  dob               DATE,
  weight_kg         DECIMAL(6,2),                          -- used for dose calculation
  disease_diagnosed VARCHAR(255),
  type              ENUM('ICU','NICU') NOT NULL,
  admission_date    DATETIME,
  discharge_date    DATETIME NULL,
  status            ENUM('admitted','discharged') DEFAULT 'admitted',
  doctor_id         INT NULL,                              -- Doctor "Takes Care Of" Patient
  FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id) ON DELETE SET NULL
);

CREATE TABLE beds (
  bed_id       INT AUTO_INCREMENT PRIMARY KEY,
  bed_name     VARCHAR(30) NOT NULL,
  ward_type    ENUM('ICU','NICU') NOT NULL,
  status       ENUM('available','occupied','cleaning') DEFAULT 'available',
  room_number  VARCHAR(20),
  rate_per_day DECIMAL(10,2) DEFAULT 0
);

CREATE TABLE equipment (
  equipment_id     INT AUTO_INCREMENT PRIMARY KEY,
  name             VARCHAR(100) NOT NULL,
  type             VARCHAR(50) NOT NULL,                   -- Ventilator, Incubator, Oxygen, Monitor ...
  status           ENUM('available','in_use','maintenance') DEFAULT 'available',
  rate_per_hour    DECIMAL(10,2) DEFAULT 0,
  next_maintenance DATE NULL
);

CREATE TABLE bed_assignments (
  assignment_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id    INT NOT NULL,
  bed_id        INT NOT NULL,
  equipment_id  INT NULL,                                  -- Bed_Assignment "Uses" Equipment
  start_time    DATETIME NOT NULL,
  end_time      DATETIME NULL,
  FOREIGN KEY (patient_id)   REFERENCES patients(patient_id),
  FOREIGN KEY (bed_id)       REFERENCES beds(bed_id),
  FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE SET NULL
);

CREATE TABLE patient_records (                             -- one row = one set of vital signs charted by a nurse
  record_id    INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  nurse_id     INT NULL,
  record_time  DATETIME NOT NULL,
  heart_rate   INT,
  bp_systolic  INT,
  bp_diastolic INT,
  temperature  DECIMAL(4,1),
  resp_rate    INT,
  oxygen_level INT,                                        -- SpO2 %
  vital_signs  VARCHAR(255),                               -- text summary (ER column)
  news_score   INT,                                        -- early-warning score calculated by the server
  notes        TEXT,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  FOREIGN KEY (nurse_id)   REFERENCES nurses(nurse_id) ON DELETE SET NULL
);

CREATE TABLE alerts (
  alert_id    INT AUTO_INCREMENT PRIMARY KEY,
  patient_id  INT NOT NULL,
  record_id   INT NULL,                                    -- Patient_Record "Generates" Alert
  alert_type  ENUM('vital','lab','score') NOT NULL,
  severity    ENUM('warning','critical') DEFAULT 'warning',
  message     VARCHAR(255) NOT NULL,
  alert_time  DATETIME NOT NULL,
  is_read     TINYINT(1) DEFAULT 0,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  FOREIGN KEY (record_id)  REFERENCES patient_records(record_id) ON DELETE SET NULL
);

CREATE TABLE billing_records (
  bill_id           INT AUTO_INCREMENT PRIMARY KEY,
  patient_id        INT NOT NULL,
  staff_id          INT NULL,                              -- Hospital_Staff "Manages" Billing_Record
  bed_charges       DECIMAL(12,2) DEFAULT 0,
  equipment_charges DECIMAL(12,2) DEFAULT 0,
  oxygen_charges    DECIMAL(12,2) DEFAULT 0,
  other_charges     DECIMAL(12,2) DEFAULT 0,
  total_amount      DECIMAL(12,2) NOT NULL,
  bill_date         DATETIME NOT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  FOREIGN KEY (staff_id)   REFERENCES hospital_staff(staff_id) ON DELETE SET NULL
);

-- ===== Helper tables needed by the requirement document =====
CREATE TABLE equipment_usage (                             -- records how long equipment was used by a patient
  usage_id     INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  equipment_id INT NOT NULL,
  start_time   DATETIME NOT NULL,
  end_time     DATETIME NULL,
  FOREIGN KEY (patient_id)   REFERENCES patients(patient_id),
  FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id)
);

CREATE TABLE fluid_records (                               -- fluid intake / output chart
  fluid_id    INT AUTO_INCREMENT PRIMARY KEY,
  patient_id  INT NOT NULL,
  nurse_id    INT NULL,
  record_time DATETIME NOT NULL,
  direction   ENUM('intake','output') NOT NULL,
  fluid_type  VARCHAR(50),
  amount_ml   INT NOT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  FOREIGN KEY (nurse_id)   REFERENCES nurses(nurse_id) ON DELETE SET NULL
);

CREATE TABLE medicines (
  medicine_id INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  unit        VARCHAR(10) DEFAULT 'mg',
  dose_per_kg DECIMAL(8,3) NOT NULL,                       -- usual dose in unit per kg of body weight
  max_dose    DECIMAL(10,2) NOT NULL,                      -- safety limit for one dose
  barcode     VARCHAR(50) UNIQUE,
  stock       INT DEFAULT 0
);

CREATE TABLE medicine_orders (
  order_id     INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  doctor_id    INT NULL,
  medicine_id  INT NOT NULL,
  dose         DECIMAL(10,2) NOT NULL,
  frequency    VARCHAR(50),                                -- e.g. every 8 hours
  ordered_time DATETIME NOT NULL,
  status       ENUM('ordered','verified') DEFAULT 'ordered', -- pharmacist verifies with barcode
  verified_time DATETIME NULL,
  FOREIGN KEY (patient_id)  REFERENCES patients(patient_id),
  FOREIGN KEY (doctor_id)   REFERENCES doctors(doctor_id) ON DELETE SET NULL,
  FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id)
);

CREATE TABLE medicine_administrations (                    -- nurse records that the medicine was given
  admin_id   INT AUTO_INCREMENT PRIMARY KEY,
  order_id   INT NOT NULL,
  nurse_id   INT NULL,
  given_time DATETIME NOT NULL,
  notes      VARCHAR(255),
  FOREIGN KEY (order_id) REFERENCES medicine_orders(order_id),
  FOREIGN KEY (nurse_id) REFERENCES nurses(nurse_id) ON DELETE SET NULL
);

CREATE TABLE lab_tests (
  lab_id       INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  test_name    VARCHAR(100) NOT NULL,
  unit         VARCHAR(20),
  normal_low   DECIMAL(10,2),
  normal_high  DECIMAL(10,2),
  result_value DECIMAL(10,2) NULL,
  is_critical  TINYINT(1) DEFAULT 0,
  status       ENUM('ordered','completed') DEFAULT 'ordered',
  ordered_time DATETIME NOT NULL,
  result_time  DATETIME NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
);

CREATE TABLE services (                                    -- price list for "other medical service costs"
  service_id INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  price      DECIMAL(10,2) NOT NULL
);

CREATE TABLE patient_services (
  ps_id        INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  service_id   INT NOT NULL,
  quantity     INT DEFAULT 1,
  service_time DATETIME NOT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
  FOREIGN KEY (service_id) REFERENCES services(service_id)
);

-- ======================= SAMPLE DATA =======================
INSERT INTO users (name,email,password,role) VALUES
 ('Admin User','admin@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','admin'),
 ('Dr. Anwar Hossain','doctor@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','doctor'),
 ('Dr. Sabina Yasmin','doctor2@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','doctor'),
 ('Nasima Akter','nurse@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','nurse'),
 ('Lab Technician','lab@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','lab'),
 ('Pharmacist','pharmacist@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','pharmacist'),
 ('Rehana Parvin','billing@kriticare.com','$2a$10$NcYwdza6VgI1HFd4mtQuf.LTuvMBBH6GCGcoSLHkTfFdkIVQeo05m','billing');

INSERT INTO doctors (name,specialization,phone,email,user_id) VALUES
 ('Dr. Anwar Hossain','Intensive Care Medicine','01711000010','doctor@kriticare.com',2),
 ('Dr. Sabina Yasmin','Neonatology','01711000011','doctor2@kriticare.com',3);
INSERT INTO nurses (name,phone,shift,user_id) VALUES
 ('Nasima Akter','01711000020','morning',4),
 ('Rokeya Sultana','01711000021','evening',NULL),
 ('Mahfuza Khanam','01711000022','night',NULL);
INSERT INTO hospital_staff (name,role,phone,email,user_id) VALUES
 ('Admin User','Admin','01711000030','admin@kriticare.com',1),
 ('Rehana Parvin','Reception','01711000031','billing@kriticare.com',7);

INSERT INTO beds (bed_name,ward_type,status,room_number,rate_per_day) VALUES
 ('ICU-1','ICU','available','101',8000),('ICU-2','ICU','available','101',8000),
 ('ICU-3','ICU','available','102',8000),('ICU-4','ICU','available','102',8000),
 ('NICU-1','NICU','available','201',6000),('NICU-2','NICU','available','201',6000),
 ('NICU-3','NICU','available','202',6000),('NICU-4','NICU','available','202',6000);

INSERT INTO equipment (name,type,status,rate_per_hour,next_maintenance) VALUES
 ('Ventilator V-01','Ventilator','available',500,'2027-02-01'),
 ('Ventilator V-02','Ventilator','available',500,'2027-03-15'),
 ('Incubator I-01','Incubator','available',150,'2027-01-20'),
 ('Incubator I-02','Incubator','available',150,'2027-01-20'),
 ('Oxygen Supply O-01','Oxygen','available',60,'2027-04-01'),
 ('Oxygen Supply O-02','Oxygen','available',60,'2027-04-01'),
 ('Bedside Monitor M-01','Monitor','available',80,'2027-02-10'),
 ('Infusion Pump P-01','Infusion Pump','maintenance',40,'2026-12-20');

INSERT INTO medicines (name,unit,dose_per_kg,max_dose,barcode,stock) VALUES
 ('Paracetamol','mg',15,1000,'MED1001',200),
 ('Ampicillin','mg',50,2000,'MED1002',120),
 ('Gentamicin','mg',5,360,'MED1003',80),
 ('Morphine','mg',0.1,10,'MED1004',30),
 ('Furosemide','mg',1,40,'MED1005',60),
 ('Caffeine citrate','mg',10,80,'MED1006',40);

INSERT INTO services (name,price) VALUES
 ('Doctor visit',1000),('Nursing care (per day)',1500),('Blood test (CBC)',600),
 ('Chest X-ray',900),('Central line insertion',5000),('Phototherapy session',1200);

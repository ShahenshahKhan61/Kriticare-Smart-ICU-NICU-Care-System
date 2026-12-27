# 🏥 KritiCare – Smart ICU and NICU Care System

KritiCare is a web-based Smart ICU and NICU Care Management System developed to simplify and digitalize critical-care hospital operations. The system provides a centralized platform for managing patients, monitoring vital signs, generating clinical alerts, managing doctors and nurses, laboratory tests, pharmacy, hospital beds, medical equipment, and billing.

The primary goal of KritiCare is to improve hospital workflow, reduce manual paperwork, organize patient information, and support better management of ICU and NICU operations.

## ✨ Key Features

### 1. Digital Patient Chart
- Add, update, and manage patient records.
- Record patient vital signs, including heart rate, blood pressure, temperature, respiratory rate, and oxygen saturation.
- Monitor fluid intake and output.
- Maintain medication records and medical history.
- Generate nursing shift handover summaries.
- View patient vital-sign trends.

### 2. Smart Clinical Monitoring
- NEWS2-based early warning scoring for adult ICU patients.
- Normal-range monitoring for NICU newborns.
- Automatic clinical alerts for critical vital signs.
- Alerts for critical laboratory results.
- Weight-based medication dose calculator with safety limits.
- Patient monitoring dashboards and trend charts.

### 3. Bed and Equipment Management
- Manage ICU and NICU beds.
- Track bed availability and occupancy.
- Manage bed cleaning status.
- Track medical equipment such as ventilators, incubators, and oxygen equipment.
- Monitor equipment usage and maintenance status.
- Assign beds and equipment to patients.

### 4. Pharmacy Management
- Manage medicine information and inventory.
- Handle medicine orders.
- Verify medicines using barcode identification.
- Support medication administration records.

### 5. Laboratory Management
- Manage laboratory tests.
- Record and upload test results.
- Track laboratory reports.
- Generate alerts for critical results.

### 6. Smart Billing and Reporting
- Calculate patient bed charges.
- Calculate equipment and oxygen usage charges.
- Manage additional medical service charges.
- Generate patient bills.
- Maintain billing history.
- Generate hospital management reports.
- Export reports in CSV format.

### 7. User and Role Management
The system supports different user roles:

- Administrator
- Doctor
- Nurse
- Lab Technician
- Pharmacist
- Billing Officer

Role-based access control helps users access the modules relevant to their responsibilities.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js |
| Database | MySQL 8 |
| Authentication | JWT, bcryptjs |
| API Testing | Postman |
| Frontend Tool | Vite |
| Development Environment | Visual Studio Code |
| Version Control | Git and GitHub |

## 📂 Project Structure

```text
kriticare/
│
├── database/
│   ├── kriticare.sql
│   └── migrations/
│
├── backend/
│   ├── routes/
│   ├── utils/
│   ├── test/
│   ├── server.js
│   ├── db.js
│   ├── middleware.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── styles.css
│   └── package.json
│
├── postman/
│   └── KritiCare.postman_collection.json
│
├── docs/
│   ├── er-diagram.png
│   ├── ER-DIAGRAM.md
│   └── NURSING_HANDOVER_WORKFLOW.md
│
├── README.md
└── package.json
```

## ⚙️ Installation and Setup

### Prerequisites

- Node.js 18 or later
- MySQL 8
- Visual Studio Code
- Postman (optional)

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/kriticare-smart-icu-nicu-care-system.git
```

```bash
cd kriticare
```

### Step 2: Set Up the Database

1. Open MySQL Workbench or phpMyAdmin.
2. Import the `database/kriticare.sql` file.
3. Execute the SQL script.
4. The database named `kriticare` will be created with its tables and sample data.

### Step 3: Configure the Backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example`.

Configure your database credentials:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=kriticare
JWT_SECRET=your_secret_key
```

### Step 4: Start the Backend

```bash
npm start
```

Backend API:

```text
http://localhost:5000
```

### Step 5: Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

```text
http://localhost:5173
```

## 🧪 API Testing

The project includes a Postman collection.

1. Open Postman.
2. Import `postman/KritiCare.postman_collection.json`.
3. Run a login request.
4. Test the available API endpoints.

Automatic backend tests can be executed using:

```bash
cd backend
npm test
```

## 🗄️ Database Design

The project uses MySQL for storing hospital information, including patient records, medical activities, users, laboratory information, pharmacy data, equipment, beds, and billing information.

The database structure and Entity Relationship Diagram (ERD) are available in the `docs/` directory.

## 🎯 Project Objectives

- Digitalize ICU and NICU hospital management activities.
- Improve patient record management.
- Support continuous monitoring of critical patient information.
- Provide automatic clinical alerts.
- Simplify hospital resource and equipment management.
- Improve billing and reporting processes.
- Provide role-based access to different hospital departments.

## 🔮 Future Enhancements

- Integration with real-time patient monitoring devices.
- Advanced clinical analytics.
- Online appointment and admission management.
- Enhanced notification and alert systems.
- Improved hospital reporting and analytics.

## ⚠️ Disclaimer

KritiCare is an educational software development project. Its clinical scoring systems, alert thresholds, and medication calculations are simplified teaching implementations. It is not intended to replace professional medical judgment or be used as a standalone clinical decision-making system.

## 👨‍💻 Project Information

**Project Name:** KritiCare – Smart ICU and NICU Care System

**Course:** CSE 474 – Software Development & Project Mangement Lab

**Institution:** Southeast University

**Project Category:** Web-Based Healthcare Management System

---


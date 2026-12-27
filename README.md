# KritiCare — Smart ICU and NICU Care System

Project for **CSE 472 – Web and Internet Programming Lab** (Southeast University).
Technologies from the proposal: **HTML5, CSS3, JavaScript, React.js** (frontend) · **Node.js + Express.js** (backend / web server) · **MySQL** (database; phpMyAdmin or MySQL Workbench can be used to view it) · **Postman** (API testing) · **Git/GitHub** · **Visual Studio Code**.

```
kriticare/
├── database/kriticare.sql      ← the whole database (tables + sample data). Import this in phpMyAdmin
├── backend/                    ← Express API (Node.js)
│   ├── server.js               start of the server
│   ├── db.js                   MySQL connection
│   ├── middleware.js           login (JWT) + role checks
│   ├── routes/                 one file per module: auth, users, patients, labs, pharmacy, resources, billing, reports
│   ├── utils/                  clinical.js (scores, alerts, dose), billing.js, beds.js, time.js
│   └── test/api.test.js        automatic API test
├── frontend/                   ← React app (Vite)
│   ├── index.html
│   └── src/
│       ├── main.jsx, App.jsx   start + page routes
│       ├── api.js              all calls to the backend
│       ├── styles.css          all CSS
│       ├── components/         Layout (menu), LineChart, small helpers
│       └── pages/              one file per screen
├── postman/KritiCare.postman_collection.json
└── docs/ER-DIAGRAM.md, er-diagram.png
```

---
## 1. What you need to install (once)
1. **Node.js 18 or newer** – https://nodejs.org (choose LTS). Check: open a terminal and run `node -v`.
2. **MySQL Community Server 8** – https://dev.mysql.com/downloads/mysql/ (the installer also offers **MySQL Workbench**, a tool to run the SQL file and view tables).
3. **Visual Studio Code** – https://code.visualstudio.com
4. (optional) **Postman** – https://www.postman.com

## 2. Set up the database (MySQL)
Use **MySQL 8** (MySQL Community Server). Make sure the MySQL service is running. Remember the password you chose for the `root` user when you installed MySQL.

Pick ONE of these ways to create the database:

**A) MySQL Workbench (easiest)** – open a connection → menu **File → Open SQL Script…** → choose `database/kriticare.sql` → click the ⚡ **Execute** button.

**B) Command line** (from the project folder):
```bash
mysql -u root -p < database/kriticare.sql
```
(type your MySQL password when asked)

**C) phpMyAdmin** (if you have it) – **Import** tab → choose `database/kriticare.sql` → **Import**.

Check: you now have a database `kriticare` with 19 tables. Running the file again resets everything to the sample data.

## 3. Start the backend (API)
Open the project folder in VS Code, open a terminal (Terminal → New Terminal):
```bash
cd backend
npm install
copy .env.example .env        # Windows   (Mac/Linux: cp .env.example .env)
# now open backend/.env and write your MySQL password:  DB_PASSWORD=your_password
npm start
```
You should see `KritiCare API running on http://localhost:5000`.
Check http://localhost:5000/api/health → `{"status":"ok","database":"connected"}`.

> **Important:** `backend/.env` must contain the same MySQL user and password you use for MySQL (`DB_USER=root`, `DB_PASSWORD=...`). If your MySQL root has no password, leave `DB_PASSWORD=` empty.

## 4. Start the frontend (React) — two ways

**A) Development (recommended while coding)** – open a *second* terminal:
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**

**B) One server only** – build the React app once, then the Express server shows it too:
```bash
cd frontend
npm install
npm run build
```
Restart the backend and open **http://localhost:5000**

## 5. Log in
All sample accounts use the password **`password123`** (on the login page you can click a role name to fill it in).

| Role | Email | What they can do |
|---|---|---|
| Admin | admin@kriticare.com | manage users, beds, equipment; see everything |
| Doctor | doctor@kriticare.com | view patients, alerts, labs; order medicines & tests; discharge |
| Nurse | nurse@kriticare.com | enter vitals, fluids; record medicine given; handover; alerts |
| Lab Technician | lab@kriticare.com | manage lab tests, upload results |
| Pharmacist | pharmacist@kriticare.com | manage medicines, verify with barcode |
| Billing Officer | billing@kriticare.com | bills, service charges, reports |

---
## 6. Features (from the project proposal)
**Module 1 – Digital Patient Chart:** add/edit patients · record heart rate, blood pressure, temperature, breathing rate, oxygen level · fluid intake/output with balance · medicine records · previous records · works on computer or tablet · shift handover summary (print button).

**Module 2 – Smart Clinical Tools:** early warning score (NEWS2) for ICU adults · normal-range checks for NICU newborns · automatic **alerts** when values become critical · lab results shown on the patient dashboard (critical results raise an alert) · **weight-based dose calculator** with a safety maximum · trend charts of vital signs.

**Module 3 – Bed and Equipment Management:** ICU/NICU beds with available / occupied / cleaning status · incubators, ventilators, oxygen etc. with available / in use / maintenance · who uses what and since when · usage hours recorded · assign beds and equipment to patients.

**Module 4 – Smart Billing and Reporting:** bed charges (hours × daily rate) · equipment and oxygen charges (hours × hourly rate) · other services (X-ray, blood test …) · generate bills · billing history · management report with CSV download for government requirements.

**How a patient flows:** Doctor/nurse **admits** (bed becomes *occupied*) → nurse charts vitals → alerts appear → doctor orders medicine (dose auto-calculated from weight) → pharmacist verifies the **barcode** (try `MED1001` for Paracetamol) → nurse records it as given → equipment assigned (timer starts) → doctor **discharges** (bed → *cleaning*, equipment released) → billing officer generates the bill → nurse marks the bed cleaned (→ *available*).

## 7. Testing
* **Automatic test** (backend must be running, database freshly imported): `cd backend` then `npm test` → should end with `0 failed`.
* **Postman:** Import `postman/KritiCare.postman_collection.json`. Run one of the *Login* requests first (the token is saved automatically), then try the other requests.

## 8. Code guide (where to look)
| I want to change… | File |
|---|---|
| Early warning score, alert limits, dose rule | `backend/utils/clinical.js` |
| How bills are calculated | `backend/utils/billing.js` |
| Who is allowed to do what | `allow(...)` in each `backend/routes/*.js`, and the menu in `frontend/src/components/Layout.jsx` |
| A screen | `frontend/src/pages/<Name>.jsx` |
| Colours / layout | `frontend/src/styles.css` |
| Database tables | `database/kriticare.sql` |

## 9. Common problems
* **`ECONNREFUSED` / "database: connect…"** – the MySQL service is not running. Start it (Windows: *Services* → MySQL80 → Start) and restart `npm start`.
* **`Access denied for user 'root'`** – wrong password; fix `DB_PASSWORD` in `backend/.env`.
* **`Unknown database 'kriticare'`** – you have not run `database/kriticare.sql` yet (step 2).
* **Port 5000 busy** – change `PORT` in `backend/.env` (and the proxy line in `frontend/vite.config.js`).
* **Blank page after login on :5000** – you did not run `npm run build` in `frontend` (or use :5173 with `npm run dev`).
* **Reset the demo data** – run `database/kriticare.sql` again (step 2).

## 10. Limits (as in the proposal)
Direct connection to monitors/lab machines is not included. Scores, alert limits and dose rules are **simplified teaching versions** (NEWS2 without the "consciousness" item). Real use needs approval by qualified healthcare professionals; the system assists but never replaces medical decisions.

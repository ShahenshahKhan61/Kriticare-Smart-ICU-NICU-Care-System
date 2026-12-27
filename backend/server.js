// KritiCare API server.  Start with:  npm start
require('express-async-errors') // lets async route errors reach the error handler below
require('dotenv').config()
const path = require('path')
const fs = require('fs')
const express = require('express')
const cors = require('cors')
const { query } = require('./db')
const { login } = require('./middleware')

const app = express()

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>KritiCare API Server</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          background: #f0f4f8;
          display: flex;
          justify-content: center;
          align-items: center;
          height: 100vh;
          margin: 0;
        }
        .container {
          background: white;
          padding: 40px;
          border-radius: 12px;
          text-align: center;
          box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        }
        h1 { color: #087f5b; }
        p { color: #555; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>KritiCare API Server</h1>
        <h2>Server Running Successfully!</h2>
        <p>Node.js + Express.js + MySQL 8.0</p>
        <p>Hospital Management System</p>
      </div>
    </body>
    </html>
  `);
});

app.use(cors())
app.use(express.json())

// ----- API routes -----
app.use('/api/auth', require('./routes/auth'))
app.get('/api/health', async (req, res) => {
  try { await query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) }
  catch (e) { res.status(500).json({ status: 'error', database: e.message }) }
})
// everything below needs a login
app.use('/api', login)
app.get('/api/doctors', async (req, res) => res.json(await query('SELECT * FROM doctors ORDER BY name')))
app.use('/api/users', require('./routes/users'))
app.use('/api/patients', require('./routes/patients'))
app.use('/api/labs', require('./routes/labs'))
app.use('/api/pharmacy', require('./routes/pharmacy'))
app.use('/api/resources', require('./routes/resources'))
app.use('/api/billing', require('./routes/billing'))
app.use('/api/reports', require('./routes/reports'))

// ----- Serve the built React app (after "npm run build" in /frontend) -----
const dist = path.join(__dirname, '..', 'frontend', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

// ----- Errors -----
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: err.message || 'Server error' })
})

const port = process.env.PORT || 5000
app.listen(port, () => console.log(`KritiCare API running on http://localhost:${port}`))

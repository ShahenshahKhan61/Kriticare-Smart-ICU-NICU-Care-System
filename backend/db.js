// MySQL connection pool. Load environment variables from a stable path so
// `npm start` works regardless of the PowerShell current directory.
const fs = require('fs')
const path = require('path')
const dotenv = require('dotenv')

const backendEnvPath = path.join(__dirname, '.env')
const projectEnvPath = path.join(__dirname, '..', '.env')
const envPath = fs.existsSync(backendEnvPath)
  ? backendEnvPath
  : (fs.existsSync(projectEnvPath) ? projectEnvPath : null)

if (envPath) {
  dotenv.config({ path: envPath })
  console.log(`KritiCare configuration loaded from: ${envPath}`)
} else {
  throw new Error(
    `KritiCare .env file was not found. Create ${backendEnvPath} (or ${projectEnvPath}) using .env.example as a template.`
  )
}

const required = ['DB_USER', 'DB_PASSWORD', 'DB_NAME']
const missing = required.filter((key) => !process.env[key] || !process.env[key].trim())
if (missing.length) {
  throw new Error(
    `Missing ${missing.join(', ')} in ${envPath}. Copy .env.example to .env and enter your actual MySQL password in DB_PASSWORD.`
  )
}

const mysql = require('mysql2/promise')
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  dateStrings: true,
})

async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params)
  return rows
}

module.exports = { query, pool }

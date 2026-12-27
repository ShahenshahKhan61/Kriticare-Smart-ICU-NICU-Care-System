// Login check (JWT) and role check.
const jwt = require('jsonwebtoken')
const { query } = require('./db')

// Every protected route first runs this: reads "Authorization: Bearer <token>"
function login(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'change-this-secret')
    next()
  } catch {
    res.status(401).json({ error: 'Please log in' })
  }
}

// allow('admin','doctor') -> only these roles may use the route (admin is always allowed)
function allow(...roles) {
  return (req, res, next) => {
    if (req.user.role === 'admin' || roles.includes(req.user.role)) return next()
    res.status(403).json({ error: 'Your role is not allowed to do this' })
  }
}

// The nurse/doctor/staff row that belongs to the logged-in user (may be undefined)
async function myRow(table, req) {
  const rows = await query(`SELECT * FROM ${table} WHERE user_id = ?`, [req.user.id])
  return rows[0]
}

module.exports = { login, allow, myRow }

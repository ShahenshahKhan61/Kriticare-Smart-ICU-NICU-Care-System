const router = require('express').Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { query } = require('../db')
const { login } = require('../middleware')

// POST /api/auth/login  {email, password}  ->  {token, user}
router.post('/login', async (req, res) => {
  const { email, password } = req.body
  const [user] = await query('SELECT * FROM users WHERE email = ?', [email])
  if (!user || !bcrypt.compareSync(password || '', user.password)) return res.status(401).json({ error: 'Wrong email or password' })
  const info = { id: user.user_id, name: user.name, email: user.email, role: user.role }
  const token = jwt.sign(info, process.env.JWT_SECRET || 'change-this-secret', { expiresIn: '12h' })
  res.json({ token, user: info })
})

// GET /api/auth/me
router.get('/me', login, (req, res) => res.json({ user: req.user }))

module.exports = router

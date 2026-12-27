// Admin only: manage user accounts (and the matching doctor / nurse / staff row).
const router = require('express').Router()
const bcrypt = require('bcryptjs')
const { query } = require('../db')
const { allow } = require('../middleware')
router.use(allow('admin'))

router.get('/', async (req, res) => {
  res.json(await query('SELECT user_id, name, email, role, created_at FROM users ORDER BY user_id'))
})

router.post('/', async (req, res) => {
  const { name, email, password, role, phone, specialization, shift } = req.body
  if (!name || !email || !password || !role) return res.status(400).json({ error: 'name, email, password and role are required' })
  if ((await query('SELECT 1 FROM users WHERE email = ?', [email])).length) return res.status(400).json({ error: 'Email already used' })
  const r = await query('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)', [name, email, bcrypt.hashSync(password, 10), role])
  // also create the matching ER-diagram row
  if (role === 'doctor') await query('INSERT INTO doctors (name,specialization,phone,email,user_id) VALUES (?,?,?,?,?)', [name, specialization || null, phone || null, email, r.insertId])
  if (role === 'nurse') await query('INSERT INTO nurses (name,phone,shift,user_id) VALUES (?,?,?,?)', [name, phone || null, shift || 'morning', r.insertId])
  if (role === 'billing') await query("INSERT INTO hospital_staff (name,role,phone,email,user_id) VALUES (?,'Reception',?,?,?)", [name, phone || null, email, r.insertId])
  if (role === 'admin') await query("INSERT INTO hospital_staff (name,role,phone,email,user_id) VALUES (?,'Admin',?,?,?)", [name, phone || null, email, r.insertId])
  res.status(201).json({ user_id: r.insertId })
})

router.delete('/:id', async (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot delete yourself' })
  await query('DELETE FROM users WHERE user_id = ?', [req.params.id])
  res.json({ ok: true })
})

module.exports = router

const path = require('path')
const express = require('express')
const crypto = require('crypto')
const { createClient } = require('@supabase/supabase-js')

// En local se lee .env; en Vercel las variables se configuran en el panel
try { require('dotenv').config() } catch (e) { /* dotenv no disponible */ }

// Fallo claro si faltan las credenciales (en vez de un 500 genérico)
const ENV_INCOMPLETA = !process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY
if (ENV_INCOMPLETA) {
  console.error(
    'FALTAN VARIABLES DE ENTORNO: SUPABASE_URL y SUPABASE_ANON_KEY.\n' +
    'En Vercel: Project Settings → Environment Variables.'
  )
}

// Mensaje útil cuando la BD no responde por falta de configuración
const MSG_BD = ENV_INCOMPLETA
  ? 'Base de datos no configurada: faltan SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno de Vercel.'
  : 'Fallo de base de datos'

const supabase = createClient(
  process.env.SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_ANON_KEY || 'placeholder-key'
)
const app = express()
app.use(express.json())

// Ruta absoluta: en Vercel el directorio de trabajo no es la raíz del proyecto
app.use(express.static(path.join(__dirname, 'public')))

// =========================================================
//  UTILIDADES DE CONTRASEÑA (scrypt de Node, sin dependencias)
// =========================================================
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false
  const [salt, hash] = stored.split(':')
  const candidate = crypto.scryptSync(String(password), salt, 64).toString('hex')
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(candidate, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// Devuelve el siguiente id libre de una tabla concreta (sin autoincrement)
async function nextId(table, column) {
  const { data, error } = await supabase
    .from(table).select(column).order(column, { ascending: false }).limit(1)
  if (error) throw new Error(error.message)
  return data && data.length ? Number(data[0][column]) + 1 : 1
}

// Devuelve el siguiente id libre considerando TODAS las tablas de usuario
// (usuarios, estudiante y profesor comparten el mismo espacio de ids)
async function nextIdUsuario() {
  const tablas = [
    ['usuarios', 'id_usuarios'],
    ['estudiante', 'codigo_est'],
    ['profesor', 'id_profesor']
  ]
  let max = 0
  for (const [tabla, col] of tablas) {
    const { data, error } = await supabase
      .from(tabla).select(col).order(col, { ascending: false }).limit(1)
    if (!error && data && data.length) {
      const v = Number(data[0][col])
      if (v > max) max = v
    }
  }
  return max + 1
}

// Quita el hash de la contraseña antes de responder
function publicUser(u) {
  if (!u) return null
  const { password_hash, ...rest } = u
  return rest
}


app.get('/biblioteca', async (req, res) => {
  const { data, error } = await supabase.from('biblioteca').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/categoria', async (req, res) => {
  const { data, error } = await supabase.from('categoria').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/copia', async (req, res) => {
  const { data, error } = await supabase.from('copia').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/estudiante', async (req, res) => {
  const { data, error } = await supabase.from('estudiante').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/libro', async (req, res) => {
  const { data, error } = await supabase.from('libro').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/prestamo', async (req, res) => {
  const { data, error } = await supabase.from('prestamo').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})

app.get('/profesor', async (req, res) => {
  const { data, error } = await supabase.from('profesor').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})


app.get('/usuarios', async (req, res) => {
  const { data, error } = await supabase.from('usuarios').select('*')
  if (error) return res.status(502).json({ error: MSG_BD })
  res.json(data)
})
app.get('/categoria/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('categoria').select('*')
    .eq('id_categoria', req.params.id)              // WHERE id = 12
    .maybeSingle()
  if (error) return res.status(502).json({ error: error.message })
  if (!data) return res.status(404).json({ error: 'No existe' })
  res.json(data)
})
app.get('/libro/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('libro').select('*')
    .eq('id_libro', req.params.id)              // WHERE id = 12
    .maybeSingle()
  if (error) return res.status(502).json({ error: error.message })
  if (!data) return res.status(404).json({ error: 'No existe' })
  res.json(data)
})

app.post('/libro', async (req, res) => {
  const { id_libro, titulo, autor, editorial, año_publicacion} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('libro').insert({ id_libro, titulo, autor, editorial, año_publicacion})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/biblioteca', async (req, res) => {
  const {id_biblioteca, nombre, direccion, telefono} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('biblioteca').insert({ id_biblioteca, nombre, direccion, telefono})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/categoria', async (req, res) => {
  const {id_categoria, nombre, descripcion} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('categoria').insert({ id_categoria, nombre, descripcion})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/copia', async (req, res) => {
  const {id_copia, codigo, estado} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('copia').insert({ id_copia, codigo, estado})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/estudiante', async (req, res) => {
  const {codigo_est, facultad} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('estudiante').insert({ codigo_est, facultad})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/prestamo', async (req, res) => {
  const {id_prestamo,fecha_prestamo,fecha_devolucion,estado} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('prestamo').insert({id_prestamo,fecha_prestamo,fecha_devolucion,estado})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/profesor', async (req, res) => {
  const {id_profesor, departamento} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('profesor').insert({id_profesor, departamento})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

app.post('/usuarios', async (req, res) => {
  const {id_usuarios, nombre, correo, telefono} = req.body  // columnas de tu tabla

  const { data, error } = await supabase
    .from('usuarios').insert({id_usuarios, nombre, correo, telefono})
    .select().single()                    // devuelve la fila creada
  if (error) return res.status(502).json({ error: error.message })
  res.status(201).json(data)
})

// =========================================================
//  AUTENTICACIÓN: REGISTRO
//  body: { nombre, correo, telefono, password, rol, facultad?, departamento? }
//  - Guarda el usuario en `usuarios` con contraseña cifrada
//  - Si es estudiante → fila en `estudiante` (codigo_est = id_usuarios)
//  - Si es profesor   → fila en `profesor`   (id_profesor = id_usuarios)
// =========================================================
app.post('/registro', async (req, res) => {
  const { nombre, correo, telefono, password, rol, facultad, departamento } = req.body || {}

  if (!nombre || !correo || !password) {
    return res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios' })
  }
  if (!['estudiante', 'profesor'].includes(rol)) {
    return res.status(400).json({ error: 'Debes elegir si eres estudiante o profesor' })
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' })
  }
  if (rol === 'estudiante' && !facultad) {
    return res.status(400).json({ error: 'Debes indicar tu facultad' })
  }
  if (rol === 'profesor' && !departamento) {
    return res.status(400).json({ error: 'Debes indicar tu departamento' })
  }

  // ¿El correo ya está registrado?
  const { data: existe, error: errExiste } = await supabase
    .from('usuarios').select('id_usuarios').eq('correo', correo).maybeSingle()
  if (errExiste) return res.status(502).json({ error: MSG_BD })
  if (existe) return res.status(409).json({ error: 'Ese correo ya tiene una cuenta' })

  try {
    const nuevoId = await nextIdUsuario()

    const { data: creado, error: errInsert } = await supabase
      .from('usuarios')
      .insert({
        id_usuarios: nuevoId,
        nombre,
        correo,
        telefono: telefono || null,
        password_hash: hashPassword(password),
        rol
      })
      .select()
      .single()
    if (errInsert) return res.status(502).json({ error: errInsert.message })

    // Fila específica del rol, en SU tabla.
    // Si ya existe una fila con ese id (registro previo incompleto), se ACTUALIZA
    // en vez de fallar con clave duplicada.
    if (rol === 'estudiante') {
      const { data: yaExiste } = await supabase
        .from('estudiante').select('codigo_est').eq('codigo_est', nuevoId).maybeSingle()
      const errRol = yaExiste
        ? (await supabase.from('estudiante').update({ facultad }).eq('codigo_est', nuevoId)).error
        : (await supabase.from('estudiante').insert({ codigo_est: nuevoId, facultad })).error
      if (errRol) return res.status(502).json({ error: 'Usuario creado, pero falló el registro como estudiante: ' + errRol.message })
    } else {
      const { data: yaExiste } = await supabase
        .from('profesor').select('id_profesor').eq('id_profesor', nuevoId).maybeSingle()
      const errRol = yaExiste
        ? (await supabase.from('profesor').update({ departamento }).eq('id_profesor', nuevoId)).error
        : (await supabase.from('profesor').insert({ id_profesor: nuevoId, departamento })).error
      if (errRol) return res.status(502).json({ error: 'Usuario creado, pero falló el registro como profesor: ' + errRol.message })
    }

    res.status(201).json({ usuario: publicUser(creado) })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// =========================================================
//  AUTENTICACIÓN: INICIO DE SESIÓN
//  body: { correo, password }
// =========================================================
app.post('/login', async (req, res) => {
  const { correo, password } = req.body || {}
  if (!correo || !password) {
    return res.status(400).json({ error: 'Correo y contraseña son obligatorios' })
  }

  const { data: user, error } = await supabase
    .from('usuarios').select('*').eq('correo', correo).maybeSingle()
  if (error) return res.status(502).json({ error: MSG_BD })
  if (!user) return res.status(401).json({ error: 'Correo o contraseña incorrectos' })
  if (!user.password_hash) {
    return res.status(401).json({ error: 'Esta cuenta no tiene contraseña configurada. Ejecuta migracion_login.sql en Supabase.' })
  }
  if (!verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos' })
  }

  // Datos extra del rol (facultad o departamento)
  let detalle = null
  if (user.rol === 'estudiante') {
    const { data } = await supabase.from('estudiante')
      .select('*').eq('codigo_est', user.id_usuarios).maybeSingle()
    detalle = data
  } else if (user.rol === 'profesor') {
    const { data } = await supabase.from('profesor')
      .select('*').eq('id_profesor', user.id_usuarios).maybeSingle()
    detalle = data
  }

  res.json({ usuario: publicUser(user), detalle })
})

// =========================================================
//  PRÉSTAMOS DEL USUARIO
// =========================================================

// GET /usuario/:id/prestamos  → los préstamos de UN usuario con datos del libro
app.get('/usuario/:id/prestamos', async (req, res) => {
  const id = Number(req.params.id)

  const { data: prestamos, error } = await supabase
    .from('prestamo').select('*')
    .eq('id_usuarios', id)
    .order('id_prestamo', { ascending: false })
  if (error) return res.status(502).json({ error: error.message })

  // Traer los libros de esos préstamos
  const idsLibros = [...new Set(prestamos.map(p => p.id_libro).filter(v => v !== null && v !== undefined))]
  let libros = []
  if (idsLibros.length) {
    const { data: librosData } = await supabase
      .from('libro').select('*').in('id_libro', idsLibros)
    libros = librosData || []
  }

  const conLibro = prestamos.map(p => ({
    ...p,
    libro: libros.find(l => l.id_libro === p.id_libro) || null
  }))
  res.json(conLibro)
})

// POST /prestamo/usuario  → crear un préstamo vinculado a SU usuario y SU libro
// body: { id_usuarios, id_libro, fecha_prestamo, fecha_devolucion, estado }
app.post('/prestamo/usuario', async (req, res) => {
  const { id_usuarios, id_libro, fecha_prestamo, fecha_devolucion, estado } = req.body || {}

  if (!id_usuarios || !id_libro || !fecha_prestamo || !fecha_devolucion) {
    return res.status(400).json({ error: 'Faltan datos del préstamo' })
  }

  try {
    const nuevoId = await nextId('prestamo', 'id_prestamo')
    const { data, error } = await supabase
      .from('prestamo')
      .insert({
        id_prestamo: nuevoId,
        id_usuarios: Number(id_usuarios),
        id_libro: Number(id_libro),
        fecha_prestamo,
        fecha_devolucion,
        estado: estado || 'Activo'
      })
      .select().single()
    if (error) return res.status(502).json({ error: error.message })
    res.status(201).json(data)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// PATCH /prestamo/:id/devolver  → marcar un préstamo como devuelto
app.patch('/prestamo/:id/devolver', async (req, res) => {
  const { data, error } = await supabase
    .from('prestamo').update({ estado: 'Devuelto' })
    .eq('id_prestamo', req.params.id)
    .select()
  if (error) return res.status(502).json({ error: error.message })
  if (!data || !data.length) return res.status(404).json({ error: 'Préstamo no encontrado' })
  res.json(data[0])
})

// =========================================================
//  ARRANQUE
//  - En Vercel se exporta la app (serverless, sin listen)
//  - En local (node app.js) se abre el puerto
// =========================================================
module.exports = app

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3000)
  app.listen(port, () => console.log(`Escuchando en http://localhost:${port}`))
}
// Punto de entrada para Vercel (serverless).
// Vercel busca funciones en /api y necesita exportar el handler.
const app = require('../app.js')

module.exports = app

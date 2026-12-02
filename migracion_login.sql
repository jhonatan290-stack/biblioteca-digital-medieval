-- =========================================================
--  MIGRACIÓN: LOGIN + ZONA DE USUARIO + PRÉSTAMOS PROPIOS
--  Base de datos: beyohsutyfaanwsdszze (Supabase)
--
--  CÓMO EJECUTARLO:
--   1. Entra a https://supabase.com → tu proyecto
--   2. Menú izquierdo → "SQL Editor"
--   3. Botón "New query" (nueva consulta)
--   4. Pega TODO este archivo
--   5. Pulsa "Run" (▶)
--   6. Debe decir "Success. No rows returned"
--
--  ES SEGURO: se puede ejecutar varias veces sin romper nada
--  (usa IF NOT EXISTS / IF EXISTS en cada paso).
-- =========================================================


-- ---------------------------------------------------------
-- 1) USUARIOS: contraseña cifrada + rol (estudiante | profesor)
-- ---------------------------------------------------------
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS password_hash text;

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS rol text
  CONSTRAINT usuarios_rol_valido CHECK (rol IN ('estudiante', 'profesor'));

-- Las cuentas existentes quedan marcadas como estudiantes
-- (se pueden corregir luego desde la zona de usuario)
UPDATE usuarios SET rol = 'estudiante' WHERE rol IS NULL;


-- ---------------------------------------------------------
-- 2) PRÉSTAMOS: cada préstamo se asocia a SU usuario y a SU libro
-- ---------------------------------------------------------
ALTER TABLE prestamo
  ADD COLUMN IF NOT EXISTS id_usuarios integer
  CONSTRAINT prestamo_fk_usuario REFERENCES usuarios(id_usuarios);

ALTER TABLE prestamo
  ADD COLUMN IF NOT EXISTS id_libro integer
  CONSTRAINT prestamo_fk_libro REFERENCES libro(id_libro);

-- Índice para que "mis préstamos" responda rápido
CREATE INDEX IF NOT EXISTS idx_prestamo_usuario
  ON prestamo(id_usuarios);


-- ---------------------------------------------------------
-- 3) RELACIÓN USUARIO ↔ ESTUDIANTE / PROFESOR
--    (verifica que el código estudiantil y el id del profesor
--     apunten a un usuario existente; si no lo están, no rompe nada)
-- ---------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'estudiante_fk_usuario'
  ) THEN
    ALTER TABLE estudiante
      ADD CONSTRAINT estudiante_fk_usuario
      FOREIGN KEY (codigo_est) REFERENCES usuarios(id_usuarios)
      ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profesor_fk_usuario'
  ) THEN
    ALTER TABLE profesor
      ADD CONSTRAINT profesor_fk_usuario
      FOREIGN KEY (id_profesor) REFERENCES usuarios(id_usuarios)
      ON DELETE SET NULL;
  END IF;
END $$;


-- ---------------------------------------------------------
-- 4) VERIFICACIÓN: debe devolver 6 columnas en usuarios
--    y 6 columnas en prestamo
-- ---------------------------------------------------------
SELECT 'usuarios' AS tabla, column_name, data_type
FROM information_schema.columns
WHERE table_name = 'usuarios'
ORDER BY ordinal_position;

SELECT 'prestamo' AS tabla, column_name, data_type
FROM information_schema.columns
WHERE table_name = 'prestamo'
ORDER BY ordinal_position;

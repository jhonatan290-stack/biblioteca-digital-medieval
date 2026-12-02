-- =========================================================
--  ARREGLO: PERMISOS DE ACTUALIZACIÓN Y BORRADO (RLS)
--  + LIMPIEZA DE DATOS DE PRUEBA
--
--  CÓMO EJECUTARLO:
--   1. supabase.com → tu proyecto
--   2. Menú izquierdo → SQL Editor
--   3. New query → pega TODO este archivo
--   4. Run ▶  → debe decir "Success"
--
--  Motivo: la base de datos dejaba INSERTAR y LEER, pero
--  BLOQUEABA UPDATE y DELETE en silencio (devolvía 204 sin
--  cambiar nada). Esto agrega esos permisos.
-- =========================================================

-- ---------------------------------------------------------
-- 1) PERMISOS DE ACTUALIZAR Y BORRAR para las tablas usadas
-- ---------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'usuarios', 'estudiante', 'profesor',
    'prestamo', 'libro', 'categoria', 'copia', 'biblioteca'
  ] LOOP
    -- Permitir UPDATE a cualquiera que pueda leer
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE tablename = t AND policyname = 'rls_update_general'
    ) THEN
      EXECUTE format(
        'CREATE POLICY rls_update_general ON %I FOR UPDATE USING (true) WITH CHECK (true)',
        t
      );
    END IF;

    -- Permitir DELETE a cualquiera que pueda leer
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE tablename = t AND policyname = 'rls_delete_general'
    ) THEN
      EXECUTE format(
        'CREATE POLICY rls_delete_general ON %I FOR DELETE USING (true)',
        t
      );
    END IF;

    -- Asegurar que RLS esté activo (las políticas solo aplican si está activo)
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;


-- ---------------------------------------------------------
-- 2) LIMPIEZA: filas de prueba creadas al diagnosticar
-- ---------------------------------------------------------
DELETE FROM categoria WHERE id_categoria IN (991, 992);
DELETE FROM prestamo  WHERE id_prestamo = 5;
DELETE FROM estudiante WHERE codigo_est IN (6, 7);
DELETE FROM profesor   WHERE id_profesor IN (6, 7);
DELETE FROM usuarios   WHERE id_usuarios IN (6, 7);


-- ---------------------------------------------------------
-- 3) VERIFICACIÓN
-- ---------------------------------------------------------
SELECT 'politicas' AS tipo, tablename, policyname
FROM pg_policies
WHERE policyname LIKE 'rls_%'
ORDER BY tablename, policyname;

SELECT 'categorias_restantes' AS tipo, id_categoria, nombre
FROM categoria
ORDER BY id_categoria;

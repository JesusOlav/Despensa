-- Lista de Faltantes: agrega ubicacion_id para poder precargar y editar
-- a que ubicacion (Refri/Alacena) va cada producto cuando se transfiere
-- al inventario con "Terminar Compra".
--
-- Correr esto una sola vez en el SQL Editor de Supabase.

ALTER TABLE lista_faltantes
  ADD COLUMN IF NOT EXISTS ubicacion_id INT REFERENCES ubicaciones(id);

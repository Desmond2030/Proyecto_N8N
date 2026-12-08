-- Ejecutar conectado a postgres, con un rol CREATEDB y autocommit.
-- CREATE DATABASE no se admite dentro de BEGIN/COMMIT.
-- Instalación nueva: no borra ni reemplaza una base existente.
CREATE DATABASE fe_anime_figures
    WITH ENCODING = 'UTF8' TEMPLATE = template0;

ALTER DATABASE fe_anime_figures SET timezone TO 'UTC';

-- Conectar ahora a fe_anime_figures y ejecutar 01_esquema.sql y 02_operaciones.sql.

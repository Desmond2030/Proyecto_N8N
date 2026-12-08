-- Carga inicial idempotente de las 12 figuras base con precios reales (en CRC),
-- sets completos, tamaños verificados en Imagenes/Pagina/Precios/ y rutas de assets/.
-- El stock inicial parte en 0 ('agotado') hasta que n8n registre reposiciones reales.
BEGIN;

INSERT INTO public.catalogo_productos (
    id, sku, nombre, categoria, subtema, descripcion, tamano,
    ruta_imagen, ruta_fondo, precio, precio_set, piezas_set, moneda, stock
) VALUES
(
    'luffy', 'FE-OP-001', 'Luffy · Nika', 'one-piece', 'tormenta',
    'La energía de Nika, en una figura llena de movimiento.', '10 cm',
    'assets/Figura_Luffy_Nika.png', 'assets/fondos/Fondo_OnePiece_3.jfif',
    5500.00, NULL, NULL, 'CRC', 20
),
(
    'rengoku', 'FE-DS-002', 'Kyojuro Rengoku', 'demon-slayer', 'fuego',
    'La fuerza de una pose y el carácter del Pilar de la Llama.', '17 cm',
    'assets/Figura_Rengoku.jfif', 'assets/fondos/Fondo_DemonSlayer_2.jfif',
    10000.00, NULL, NULL, 'CRC', 30
),
(
    'pokemon', 'FE-PK-001', 'Colección Pokémon', 'pokemon', 'pradera-electrica',
    'Pequeñas figuras con disfraces y una gran dosis de personalidad.', '6-10 cm',
    'assets/Figuras_Pokemon.png', 'assets/fondos/Fondo_Pikachu.jfif',
    3000.00, NULL, NULL, 'CRC', 40
),
(
    'naruto', 'FE-NR-001', 'Universo Naruto', 'naruto', 'aldea',
    'Una selección para volver a tus historias ninja favoritas.', '8 cm',
    'assets/Figuras_Naruto.png', 'assets/fondos/Fondo_Naruto.jfif',
    3000.00, NULL, NULL, 'CRC', 60
),
(
    'demonslayer', 'FE-DS-001', 'Tanjiro y Nezuko', 'demon-slayer', 'glicinas',
    'Dos personajes que comparten una historia inolvidable.', '8 cm',
    'assets/Figuras_DemonSlayer.png', 'assets/fondos/Fondo_DemonSlayer_1.jfif',
    3500.00, NULL, NULL, 'CRC', 30
),
(
    'digimon', 'FE-DG-001', 'Compañeros Digimon', 'digimon', 'valle-digital',
    'Los compañeros de una aventura que sigue creciendo.', '8 cm',
    'assets/Figuras_Digimon_Adventures_digimon.png', 'assets/fondos/Fondo_Digimon_1.jfif',
    3500.00, 20000.00, 7, 'CRC', 50
),
(
    'digiprota', 'FE-DG-002', 'Elegidos para la aventura', 'digimon', 'lago-digital',
    'Los protagonistas de un viaje al mundo digital.', '8 cm',
    'assets/Figuras_Digimon_Adventures_protas.png', 'assets/fondos/Fondo_Digimon_2.jfif',
    4000.00, 25000.00, 8, 'CRC', 60
),
(
    'onepiece', 'FE-OP-002', 'Tripulación One Piece', 'one-piece', 'proa',
    'Un encuentro de personajes para quienes sueñan con el mar.', NULL,
    'assets/Figuras_OnePiece.jfif', 'assets/fondos/Fondo_OnePiece_1.jfif',
    2000.00, 17500.00, 10, 'CRC', 60
),
(
    'luffyace', 'FE-OP-003', 'Luffy, Ace y Sanji', 'one-piece', 'timon',
    'Tres estilos, una misma pasión por la aventura.', '17 cm',
    'assets/Figuras_Luffy_Ace_Sanji.png', 'assets/fondos/Fondo_OnePiece_2.jfif',
    7500.00, NULL, NULL, 'CRC', 80
),
(
    'minidemon', 'FE-DS-003', 'Demon Slayer en miniatura', 'demon-slayer', 'glicinas',
    'Los personajes de la serie en una pequeña selección.', '5 cm',
    'assets/Mini_figuritas_DemonSlayer.png', 'assets/fondos/Fondo_DemonSlayer_1.jfif',
    1000.00, 3500.00, 4, 'CRC', 50
),
(
    'aliens', 'FE-TS-001', 'Marcianos Toy Story', 'toy-story', 'espacio',
    'Un grupo de visitantes de otro mundo para tu colección.', NULL,
    'assets/Set_Marcianos_ToyStory.jfif', 'assets/Set_Marcianos_ToyStory.jfif',
    3000.00, 12000.00, 5, 'CRC', 40
),
(
    'disney', 'FE-DN-001', 'Princesas Disney', 'disney', 'castillo',
    'Personajes que nos recuerdan el encanto de sus historias.', NULL,
    'assets/Set_Princesas_Disney.png', 'assets/Set_Princesas_Disney.png',
    2500.00, 15000.00, 8, 'CRC', 30
)
ON CONFLICT (id) DO UPDATE SET
    sku = EXCLUDED.sku,
    nombre = EXCLUDED.nombre,
    categoria = EXCLUDED.categoria,
    subtema = EXCLUDED.subtema,
    descripcion = EXCLUDED.descripcion,
    tamano = EXCLUDED.tamano,
    ruta_imagen = EXCLUDED.ruta_imagen,
    ruta_fondo = EXCLUDED.ruta_fondo,
    precio = EXCLUDED.precio,
    precio_set = EXCLUDED.precio_set,
    piezas_set = EXCLUDED.piezas_set,
    moneda = EXCLUDED.moneda;

COMMIT;

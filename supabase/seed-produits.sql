-- Catalogue initial exporté depuis src/data/products.ts.
-- À exécuter après supabase/setup-seneora.sql dans un projet Seneora neuf.
-- Les conflits d'identifiant sont ignorés pour permettre de relancer l'import sans doublons.
insert into public.produits (id, name, price, image, description, categorie, stock)
values
  (1, 'YARA', 2500, '/images_Parf/image3.jpeg', 'Yara est un parfum envoûtant qui capture l''essence de la féminité moderne. Avec ses notes florales délicates et ses accents boisés, il incarne l''élégance et la confiance.', 'Femme', 10),
  (2, 'BOX YARA', 7000, '/images_Parf/box3.jpeg', 'La Box Yara est une expérience parfumée complète. Cette boîte élégante contient une sélection de produits exclusifs, le parfum Yara et des accessoires de beauté assortis.', 'Femme', 5),
  (3, 'LATTAFA AMEERAH', 3500, 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=400&q=80', 'Un parfum oriental féminin aux notes de rose, oud et musc blanc. Doux, enveloppant et persistant, idéal pour les soirées.', 'Femme', 8),
  (4, 'ROSES MUSK', 3000, 'https://images.unsplash.com/photo-1541643600914-78b084683702?w=400&q=80', 'Une fragrance florale et musquée aux accords de rose de Damas, jasmin et musc satiné. Légère et envoûtante pour toutes les occasions.', 'Femme', 12),
  (5, 'DIOR MISS DIOR', 15000, 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?w=400&q=80', 'Miss Dior est un parfum floral et poudré qui allie la fraîcheur du muguet à la chaleur du musc rose. Un classique intemporel.', 'Femme', 6),
  (6, 'CHANEL N°5', 18000, 'https://images.unsplash.com/photo-1590156562745-5b47d5439825?w=400&q=80', 'Le légendaire Chanel N°5, une symphonie florale aldéhydée aux notes de rose, jasmin et santal. L''icône absolue de la parfumerie.', 'Femme', 4),
  (7, 'ARIANA GRANDE CLOUD', 9000, 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=400&q=80', 'Cloud d''Ariana Grande est un parfum gourmand et aérien aux notes de lavande, noix de coco et musc vanillé. Doux et addictif.', 'Femme', 7),
  (8, 'LATTAFA BADE''E AL OUD', 5000, 'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=400&q=80', 'Un parfum oriental intense aux notes de oud, safran et rose. Chaud, mystérieux et longuement persistant sur la peau.', 'Femme', 9),
  (9, 'DIOR SAUVAGE', 16000, 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=400&q=80', 'Sauvage est un parfum masculin sauvage et noble à la fois. Ses notes de bergamote, ambroxan et poivre créent un sillage puissant et inoubliable.', 'Homme', 8),
  (10, 'BLEU DE CHANEL', 17000, 'https://images.unsplash.com/photo-1600612253971-ab443b4e29a5?w=400&q=80', 'Bleu de Chanel est un bois aromatique frais et profond. Notes d''agrumes, gingembre et encens pour un homme libre et déterminé.', 'Homme', 5),
  (11, 'LATTAFA ASAD', 4500, 'https://images.unsplash.com/photo-1547887538-047c4e5b0ac3?w=400&q=80', 'Asad est un parfum oriental masculin aux notes de citron, lavande, oud et musc ambré. Viril, élégant et très persistant.', 'Homme', 10),
  (12, 'ARMAF CLUB DE NUIT', 6000, 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?w=400&q=80', 'Une alternative luxueuse au Creed Aventus. Notes d''ananas, bouleau, musc et ambre. Frais, fruité et intense à la fois.', 'Homme', 11),
  (13, 'PACO RABANNE 1 MILLION', 13000, 'https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?w=400&q=80', '1 Million est un parfum masculin audacieux et séduisant. Ses notes de pamplemousse, cannelle et cuir en font un parfum de séduction ultime.', 'Homme', 6),
  (14, 'VERSACE EROS', 12000, 'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?w=400&q=80', 'Eros de Versace est un parfum frais et sensuel aux notes de menthe, pomme verte, tonka et cèdre blanc. Un hymne à l''amour.', 'Homme', 7),
  (15, 'LATTAFA OUD MOOD', 4000, 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=400&q=80', 'Oud Mood est un parfum unisexe aux notes de oud indien, rose et musc ambré. Profond, chaleureux et envoûtant pour homme ou femme.', 'Mixte', 15),
  (16, 'TOM FORD BLACK ORCHID', 20000, 'https://images.unsplash.com/photo-1547887537-42cc31b6b769?w=400&q=80', 'Black Orchid est un parfum luxueux et mystérieux aux notes de truffe noire, ylang-ylang et patchouli. Un chef-d''œuvre olfactif unisexe.', 'Mixte', 3),
  (17, 'MAISON MARGIELA REPLICA', 19000, 'https://images.unsplash.com/photo-1619994403073-2cec844b8e63?w=400&q=80', 'Replica By the Fireplace capture l''essence d''une soirée au coin du feu avec ses notes de châtaigne, bois de gaïac et vanille fumée.', 'Mixte', 4),
  (18, 'KAYALI VANILLA 28', 11000, 'https://images.unsplash.com/photo-1590156206657-aec4e8e67fb7?w=400&q=80', 'Un parfum gourmand et sensuel centré sur la vanille bourbon, l''ambre et le musc. Doux, chaud et addictif pour toute occasion.', 'Mixte', 8),
  (19, 'LATTAFA VELVET OUD', 4500, 'https://images.unsplash.com/photo-1608528577891-eb055944f2e7?w=400&q=80', 'Velvet Oud est un parfum unisexe riche et opulent aux notes de oud, rose et santal crémeux. Une fragrance orientale de prestige.', 'Mixte', 10),
  (20, 'LE LABO SANTAL 33', 22000, 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?w=400&q=80', 'Santal 33 est devenu culte avec ses notes de santal, cèdre, cardamome et cuir. Un parfum boisé et fumé reconnu dans le monde entier.', 'Mixte', 3)
on conflict (id) do nothing;

select setval(
  pg_get_serial_sequence('public.produits', 'id')::regclass,
  coalesce(max(id), 1),
  max(id) is not null
)
from public.produits;

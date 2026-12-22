-- Optional sample catalog. Existing products keep their edits.
insert into public.products (id, name, category, price, color, image, description, stock, published) values
('00000000-0000-4000-8000-000000000001', 'The Boulevard Coat', 'Outerwear', '245', 'Cognac', '/coat.jpg', 'A long, clean line in warm cognac. Wear it open over a fine knit or buttoned to the collar.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000002', 'The Relaxed Blazer', 'Tailoring', '165', 'Graphite', '/blazer.jpg', 'An easy, oversized layer with a softly structured shoulder and room for a crisp shirt.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000003', 'The Fold Bag', 'Accessories', '125', 'Espresso', '/bag.jpg', 'A compact top-handle silhouette with a curved flap and a polished finish.', '{"One size":7}', 'true'),
('00000000-0000-4000-8000-000000000004', 'The City Trench', 'Outerwear', '215', 'Sand', '/walk.jpg', 'A sweeping trench with a loose belt and an easy drape, made for layering.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000005', 'The Studio Jacket', 'Outerwear', '190', 'Black', '/leather.jpg', 'A sharp dark jacket with a smooth finish and a slightly boxy shape.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000006', 'The Check Coat', 'Outerwear', '230', 'Stone check', '/portrait.jpg', 'Soft grey checks and a simple, straight silhouette over your everyday layers.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000007', 'The Longline Jacket', 'Tailoring', '185', 'Oat', '/trench.jpg', 'A light neutral jacket with clean lapels and a relaxed fit through the body.', '{"XS":3,"S":5,"M":5,"L":3,"XL":2}', 'true'),
('00000000-0000-4000-8000-000000000008', 'The Frame Shades', 'Accessories', '85', 'Tortoiseshell', '/campaign.jpg', 'Warm-toned frames with a softly squared lens and a sculptural profile.', '{"One size":7}', 'true')
on conflict (id) do nothing;

-- Seasonal additions. Preserve existing products, stock and swatches on reruns.
with additions as (
  select * from jsonb_to_recordset($catalog$[
{"id":"00000000-0000-4000-8000-000000000009","name":"The Rowan Dress","category":"Dresses","price":148,"color":"Wine","color_hex":"#762438","extra_colors":{"Black":"#242324","Indigo":"#3a526c"},"image":"/rowan.jpg","description":"A button-front midi with a defined waist and a full skirt. Turn up the cuffs for a softer line at the wrist.","stock":{"XS":2,"S":5,"M":4,"L":1,"XL":0},"published":true},
{"id":"00000000-0000-4000-8000-000000000010","name":"The Cloud Knit","category":"Knitwear","price":96,"color":"Blush","color_hex":"#e6b9b8","extra_colors":{"Oat":"#dfd6c4","Graphite":"#545253"},"image":"/cloud.jpg","description":"A textured knit with a wide neckline and generous sleeves. The relaxed shape sits easily over a fine camisole.","stock":{"XS":1,"S":3,"M":6,"L":4,"XL":2},"published":true},
{"id":"00000000-0000-4000-8000-000000000011","name":"The Pearl Drop","category":"Accessories","price":58,"color":"Gold","color_hex":"#c69d54","extra_colors":{"Silver":"#bfc3c7"},"image":"/pearl.jpg","description":"A single pale pendant on a fine chain. Wear it close to the collarbone or layer it with a longer necklace.","stock":{"One size":11},"published":true},
{"id":"00000000-0000-4000-8000-000000000012","name":"The Avenue Coat","category":"Outerwear","price":268,"color":"Mist blue","color_hex":"#adc8de","extra_colors":{"Sand":"#cfb69c","Graphite":"#545253"},"image":"/avenue.jpg","description":"A long, belted coat with broad lapels and a roomy cut. The tie waist draws the fabric in over winter layers.","stock":{"XS":0,"S":2,"M":3,"L":2,"XL":1},"published":true},
{"id":"00000000-0000-4000-8000-000000000013","name":"The Isla Mini","category":"Dresses","price":112,"color":"White","color_hex":"#ffffff","extra_colors":{"Blush":"#e6b9b8","Black":"#242324"},"image":"/isla.jpg","description":"An off-the-shoulder mini with a gathered waist and a flounced neckline. Light, loose sleeves leave the shoulders bare.","stock":{"XS":3,"S":5,"M":2,"L":0,"XL":1},"published":true},
{"id":"00000000-0000-4000-8000-000000000014","name":"The Moto Jacket","category":"Outerwear","price":225,"color":"Black","color_hex":"#242324","extra_colors":{"Espresso":"#513429"},"image":"/moto.jpg","description":"An asymmetric zip, wide lapels and silver-tone hardware give this short jacket its shape. Cut close at the hip.","stock":{"XS":1,"S":4,"M":5,"L":3,"XL":1},"published":true},
{"id":"00000000-0000-4000-8000-000000000015","name":"The Denim Shirt","category":"Shirts","price":84,"color":"Indigo","color_hex":"#3a526c","extra_colors":{"Mist blue":"#adc8de","Black":"#242324"},"image":"/denim.jpg","description":"A button-through denim shirt with chest pockets and a curved hem. Wear it open over a tee or tucked into trousers.","stock":{"XS":4,"S":6,"M":5,"L":4,"XL":2},"published":true},
{"id":"00000000-0000-4000-8000-000000000016","name":"The Dune Trouser","category":"Tailoring","price":119,"color":"Blush","color_hex":"#e6b9b8","extra_colors":{"Black":"#242324","Sand":"#cfb69c"},"image":"/dune.jpg","description":"High-rise trousers with a softly gathered waist, side pockets and a tapered ankle. Pair with a tucked shirt to show the waist detail.","stock":{"XS":2,"S":3,"M":1,"L":2,"XL":0},"published":true},
{"id":"00000000-0000-4000-8000-000000000017","name":"The Arc Bag","category":"Accessories","price":139,"color":"Ruby","color_hex":"#c33636","extra_colors":{"Espresso":"#513429","Black":"#242324"},"image":"/arc.jpg","description":"A structured bag with a curved handle and a compact front clasp. The flat base keeps its shape when set down.","stock":{"One size":4},"published":true},
{"id":"00000000-0000-4000-8000-000000000018","name":"The Tide Maxi","category":"Dresses","price":172,"color":"Mist blue","color_hex":"#adc8de","extra_colors":{"Wine":"#762438","Emerald":"#1d664f"},"image":"/tide.jpg","description":"A floor-skimming dress with a plunging neckline and a high side slit. The skirt opens into soft folds as you walk.","stock":{"XS":1,"S":2,"M":4,"L":0,"XL":1},"published":true},
{"id":"00000000-0000-4000-8000-000000000019","name":"The Iris Earrings","category":"Accessories","price":68,"color":"Indigo","color_hex":"#3a526c","extra_colors":{"Emerald":"#1d664f","Ruby":"#c33636"},"image":"/iris.jpg","description":"Faceted centers framed with clear stones catch the light. A small drop gives each earring a little movement.","stock":{"One size":2},"published":true},
{"id":"00000000-0000-4000-8000-000000000020","name":"The Bloom Pumps","category":"Footwear","price":154,"color":"Indigo","color_hex":"#3a526c","extra_colors":{"Ruby":"#c33636"},"image":"/bloom.jpg","description":"Pointed pumps with a vivid floral print and a slender heel. The low-cut sides leave a clean line across the foot.","stock":{"36":1,"37":3,"38":4,"39":2,"40":0,"41":1},"published":true}
]$catalog$::jsonb)
    as p(id uuid, name text, category text, price numeric, color text, color_hex text,
         extra_colors jsonb, image text, description text, stock jsonb, published boolean)
), inserted as (
  insert into public.products(id,name,category,price,color,color_hex,extra_colors,image,description,stock,published)
  select * from additions
  on conflict (id) do nothing
  returning category,color,color_hex,extra_colors
)
insert into public.catalog_options(kind,name,hex)
select 'category', category, null from inserted
union all select 'color',color,color_hex from inserted
union all select 'color',c.key,c.value from inserted p, jsonb_each_text(p.extra_colors) c
on conflict do nothing;

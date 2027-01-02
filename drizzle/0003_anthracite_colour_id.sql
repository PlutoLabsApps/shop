PRAGMA defer_foreign_keys = ON;

UPDATE variant_translations
SET variant_id = CASE variant_id
  WHEN 'e01174b9-dd0f-5ec0-9471-e072f7b4b97b' THEN '357ee169-b5a1-554b-b5a0-6289606fe187'
  WHEN '016ebe90-ba6f-562b-b55d-4145b09f9641' THEN '463608b6-1321-55da-8d08-a9e237a2d52f'
  WHEN '64ed7d55-1df6-5b83-8b8d-eff2788a2b74' THEN 'a959ad60-0921-59cb-a531-c0dec068efdc'
  WHEN '3b714787-4719-595f-ac94-6558451e528d' THEN 'f049e2a7-8bb0-522c-92de-2ba190e13519'
  ELSE variant_id
END
WHERE variant_id IN ('e01174b9-dd0f-5ec0-9471-e072f7b4b97b', '016ebe90-ba6f-562b-b55d-4145b09f9641', '64ed7d55-1df6-5b83-8b8d-eff2788a2b74', '3b714787-4719-595f-ac94-6558451e528d');

UPDATE order_items
SET variant_id = CASE variant_id
  WHEN 'e01174b9-dd0f-5ec0-9471-e072f7b4b97b' THEN '357ee169-b5a1-554b-b5a0-6289606fe187'
  WHEN '016ebe90-ba6f-562b-b55d-4145b09f9641' THEN '463608b6-1321-55da-8d08-a9e237a2d52f'
  WHEN '64ed7d55-1df6-5b83-8b8d-eff2788a2b74' THEN 'a959ad60-0921-59cb-a531-c0dec068efdc'
  WHEN '3b714787-4719-595f-ac94-6558451e528d' THEN 'f049e2a7-8bb0-522c-92de-2ba190e13519'
  ELSE variant_id
END
WHERE variant_id IN ('e01174b9-dd0f-5ec0-9471-e072f7b4b97b', '016ebe90-ba6f-562b-b55d-4145b09f9641', '64ed7d55-1df6-5b83-8b8d-eff2788a2b74', '3b714787-4719-595f-ac94-6558451e528d');

UPDATE variants
SET id = CASE id
  WHEN 'e01174b9-dd0f-5ec0-9471-e072f7b4b97b' THEN '357ee169-b5a1-554b-b5a0-6289606fe187'
  WHEN '016ebe90-ba6f-562b-b55d-4145b09f9641' THEN '463608b6-1321-55da-8d08-a9e237a2d52f'
  WHEN '64ed7d55-1df6-5b83-8b8d-eff2788a2b74' THEN 'a959ad60-0921-59cb-a531-c0dec068efdc'
  WHEN '3b714787-4719-595f-ac94-6558451e528d' THEN 'f049e2a7-8bb0-522c-92de-2ba190e13519'
  ELSE id
END,
  colour_id = 'anthracite',
  updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE id IN ('0c6a8c58-1b63-45de-bf65-c8a6822b1102', 'e01174b9-dd0f-5ec0-9471-e072f7b4b97b', '016ebe90-ba6f-562b-b55d-4145b09f9641', '64ed7d55-1df6-5b83-8b8d-eff2788a2b74', '3b714787-4719-595f-ac94-6558451e528d');

UPDATE variant_translations
SET colour_label = 'Anthracite'
WHERE locale = 'en' AND colour_label = 'Charcoal';

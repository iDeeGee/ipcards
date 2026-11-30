ALTER TABLE "tags" ADD COLUMN IF NOT EXISTS "color" varchar(20);

-- Назначаем цвета существующим тегам детерминированно по id.
UPDATE tags
SET color = (ARRAY[
  'red', 'volcano', 'orange', 'gold', 'green', 'cyan',
  'blue', 'geekblue', 'purple', 'magenta', 'pink', 'lime'
])[(id % 12) + 1]
WHERE color IS NULL;

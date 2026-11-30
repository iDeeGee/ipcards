-- Идемпотентное обновление схемы IPcards.
-- Применяется вручную или автоматически после восстановления бэкапа.

-- Новый тип карточки: DHCP-диапазон
ALTER TYPE card_type ADD VALUE IF NOT EXISTS 'dhcp_range';

-- Пользовательские поля карточки
ALTER TABLE cards ADD COLUMN IF NOT EXISTS custom_fields jsonb;

-- Параметры DHCP-диапазонов
ALTER TABLE card_dhcp_ranges ADD COLUMN IF NOT EXISTS gateway varchar(45);
ALTER TABLE card_dhcp_ranges ADD COLUMN IF NOT EXISTS dns_server varchar(255);
ALTER TABLE card_dhcp_ranges ADD COLUMN IF NOT EXISTS lease_time integer;

-- Порты коммутатора / кросс-бокса
ALTER TABLE card_ports ADD COLUMN IF NOT EXISTS vlan integer;
ALTER TABLE card_ports ADD COLUMN IF NOT EXISTS status varchar(20);
ALTER TABLE card_ports ADD COLUMN IF NOT EXISTS description text;

-- Параметры SIP
ALTER TABLE card_sip_lines ADD COLUMN IF NOT EXISTS sip_server varchar(255);
ALTER TABLE card_sip_lines ADD COLUMN IF NOT EXISTS sip_port integer DEFAULT 5060;
ALTER TABLE card_sip_lines ADD COLUMN IF NOT EXISTS extension varchar(50);
ALTER TABLE card_sip_lines ADD COLUMN IF NOT EXISTS registration_status varchar(30) DEFAULT 'registered';
ALTER TABLE card_sip_lines ALTER COLUMN lines_count DROP NOT NULL;
ALTER TABLE card_sip_lines ALTER COLUMN lines_count SET DEFAULT 1;

-- Настройки приложения
CREATE TABLE IF NOT EXISTS settings (
  key varchar(100) PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamp NOT NULL DEFAULT now()
);

-- Цвета тегов (палитра antd)
ALTER TABLE tags ADD COLUMN IF NOT EXISTS color varchar(20);

-- Existing tags get a deterministic color so they are visually distinguishable.
UPDATE tags
SET color = (ARRAY[
  'red', 'volcano', 'orange', 'gold', 'green', 'cyan',
  'blue', 'geekblue', 'purple', 'magenta', 'pink', 'lime'
])[(id % 12) + 1]
WHERE color IS NULL;

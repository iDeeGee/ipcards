# IPcards — рабочие заметки агента

> Файл для экономии контекста. Обновлять при значимых изменениях.
> Репозиторий: `/home/adming/projects/ipcards` (git remote: https://github.com/iDeeGee/ipcards.git, ветка `master`).

**Итог (30.11.2026):** все пункты TODO выполнены, коммиты `955d166` (заметки)
и `3fa53fc` (реализация) запушены в `origin/master`. Прод пересобран и работает на `:9988`,
проверены API, PDF и страница инструкции. Временный контейнер `ipcards-backend-test` удалён.

---

## 1. Что это

Веб-система учёта IT-оборудования / IP-адресов («карточки» оборудования):
карточки разных типов, IP-подсети, теги, пользователи, аудит, бэкапы, импорт/экспорт.

Стек:
- **Backend**: Node.js (ESM), Fastify 5, Drizzle ORM 0.45, PostgreSQL 16, JWT (@fastify/jwt), zod, exceljs, csv-parse, node-cron, ipaddr.js.
- **Frontend**: React 19, Vite 8, antd **6.5**, react-router-dom 7, axios. Только JSX (без TS).
- **Infra**: Docker Compose (prod), nginx reverse proxy, PostgreSQL.

## 2. Структура

```
backend/
  src/app.js                 точка входа Fastify, регистрация роутов/плагинов, startAutoBackup()
  src/config/database.js     pg Pool + drizzle, testConnection()
  src/models/schema.js       вся схема Drizzle (единственный источник модели)
  src/controllers/*.js       auth,user,card,tag,subnet,audit,backup,importExport,template
  src/routes/*.js            тонкие обёртки, prefix задаётся в app.js
  src/middleware/auth.js     authenticate / requireAdmin / requireUser
  src/services/backupService.js  pg_dump, cron, ротация (10 файлов)
  src/utils/                 ipUtils(checkIpDuplicate), subnetUtils(parseSubnet, getFreeIpsInSubnet), colorPalette
  src/scripts/seed.js        создаёт admin/admin123
  drizzle/                   ТОЛЬКО meta/*.json (snapshot'ы), SQL-миграций нет
frontend/src/
  App.jsx                    маршруты
  components/layout/MainLayout.jsx  sider+header, меню
  components/cards/          CardForm, CardDetail, CardHistory, ImportModal
  components/cards/fields/   BasicFields + Dhcp/Ap/Switch/Sip/Crossbox/ColorPicker
  pages/                     HomePage (таблица карточек), SubnetsPage, LoginPage
  pages/admin/               Users, Tags, Backups, Audit (SubnetsPage — заглушка TODO)
  services/api.js            axios instance baseURL '/api', JWT из localStorage, обработка 401/403/409/5xx
  services/*Service.js       обёртки над API
  utils/validators.js        validateIPv4/MAC/Port/Vlan/Mask
nginx/nginx.conf             прод-проксирование :9988 -> backend:3001 / frontend:80
docker-compose.yml           dev-вариант (не используется в проде)
docker-compose.prod.yml      ПРОД: postgres, backend (npm start), frontend (nginx), nginx
.env.production              секреты прода (НЕ выводить в ответах, не коммитить)
TODO.md                      список задач от заказчика (в .gitignore, но файл в репо)
```

## 3. Как запущено сейчас (важно)

- Прод поднят через `docker-compose.prod.yml` + `.env.production`.
  Контейнеры: `ipcards-postgres`, `ipcards-backend`, `ipcards-frontend`, `ipcards-nginx`.
  Наружу всё на **http://<host>:9988** (nginx), `/api/` -> backend.
- **Код бэкенда и фронтенда запечён в образы** (bind-mount только `backend/drizzle` и `backups`).
  Изменения видны только после пересборки:
  ```
  docker compose -f docker-compose.prod.yml up -d --build backend
  docker compose -f docker-compose.prod.yml up -d --build frontend
  ```
- Dev-режим (`docker-compose.yml`) монтирует `src`, но в проде не используется.
- Frontend в контейнере — статическая сборка (Vite build), не dev-server.
- CORS в `backend/src/app.js` жёстко ограничен localhost:5173, 172.16.20.71/72:5173.

## 4. База данных

- Подключение (dev/хост): `localhost:5433`, БД `ipcards`, user `ipcards_user`.
  В докере: `postgres:5432`.
- Таблицы: `users`, `cards`, `card_dhcp_ranges`, `card_ap_ssids`, `card_ports`, `card_sip_lines`, `tags`, `card_tags`, `audit_logs`, `card_history`.
- Enum `card_type`: `basic, dhcp, dhcp_range, ap, switch, sip, crossbox` (тип `dhcp_range` добавлен).
- **Миграций нет**: в `backend/drizzle` только snapshot'ы, таблицы создавались вручную/через push.
  `drizzle.__drizzle_migrations` отсутствует. Изменения схемы применять SQL-ом вручную
  (`docker exec -i ipcards-postgres psql -U ipcards_user -d ipcards ...`) и синхронно править `schema.js`.
- Текущие данные (на момент заметки): ~99 карточек, 1 пользователь `adming` (admin), 19 тегов.
  Типы: switch 61, ap 18, sip 14, basic 6. `card_ports/card_ap_ssids/card_sip_lines/card_dhcp_ranges` — пустые.
- Резервная копия: `backend/backups/ipcards_backup_2026-08-05T23-00-00-026Z.sql`.
  В проде бэкапы пишутся в volume `ipcards_backups_data` -> `/app/backups`.

### Таблица `cards` (колонки)
`id, type, ip, mask, mac, secondary_ips(jsonb), excluded_ips(jsonb), dns_name, department, location, comment, color, is_favorite, custom_fields(jsonb), created_by, created_at, updated_at`

### Другие таблицы
- `card_dhcp_ranges`: `card_id, ip_start, ip_end, mask, gateway, dns_server, lease_time`.
- `card_ap_ssids`: `card_id, ssid, encryption, frequency, password, vlan`.
- `card_ports`: `card_id, port_number, ip, mac, comment, linked_card_id, vlan, status, description`.
- `card_sip_lines`: `card_id, lines_count, sip_server, sip_port, extension, registration_status`.
- `audit_logs`: `user_id, action, entity_type, entity_id, old_value, new_value, created_at`.
- `card_history`: `card_id, user_id, changed_fields, old_values, new_values, created_at`.
- `settings`: ключ-значение для расписаний бэкапов и автоочистки аудита.

Схема обновлена через `backend/src/db/upgrade.sql` (идемпотентный SQL) и `backend/drizzle/0003_features.sql`
(+ snapshot); файлы применяются также при restore бэкапа.

## 5. API (все под JWT, prefix `/api`)

- `POST /auth/login`, `GET /auth/me`
- `GET/POST /users`, `PUT/DELETE /users/:id` — admin
- `GET /cards` (`page, limit, department, location, type, favorite, search, tagIds[]`);
  `POST /cards`, `GET /cards/:id`, `PUT /cards/:id`, `DELETE /cards/:id`,
  `POST /cards/:id/copy`, `POST /cards/:id/favorite`, `GET /cards/:id/history`,
  `GET /cards/colors/palette`, `GET /cards/export?format=json|csv|xlsx|pdf`, `POST /cards/import`
- `GET/POST /tags`, `PUT/DELETE /tags/:id`
- `GET /subnets/summary`, `GET /subnets/:network/:prefix/free-ips`,
  `GET /subnets/:network/:prefix/occupied-ips`
- `GET /templates/csv|json`
- `GET /audit-logs`, `DELETE /audit-logs?all=true|olderThanDays=n`,
  `GET/PUT /audit-logs/retention` — admin
- `GET /backups`, `POST /backups`, `GET /backups/:filename/download`,
  `DELETE /backups/:filename`, `POST /backups/:filename/restore`,
  `GET/PUT /backups/schedule` — admin

Ответ списка: `{ data: [...], pagination: { page, limit, total, totalPages } }`.
Карточка в detail: к `cards` добавляются `tags`, и по типу `dhcpRanges` / `apSsids` / `ports` / `sipLines`.

## 6. Frontend: маршруты и паттерны

Маршруты: `/login`, `/` (HomePage), `/cards/new`, `/cards/:id`, `/cards/:id/edit`,
`/subnets`, `/admin/users|tags|backups|audit`.
`MainLayout` — sider-меню; админ-пункты только для role=admin.

Паттерны:
- каждый сервис — объект с async-методами, возвращает `data`;
- antd Form + Form.List для портов;
- уведомления через `message`;
- в antd 6 `Space` использует `orientation` вместо `direction` (в проекте встречается и старое — не ломает, но deprecated);
- `Spin` в antd 6: `description` вместо `tip` (в проекте местами `tip` — не отображается).

## 7. Расхождения фронт↔бэк (ИСПРАВЛЕНЫ в текущей ветке)

Ранее перечисленные ниже проблемы устранены: контракты вложенных данных унифицированы
(`cardPayload.js`), DHCP-диапазоны учитываются в занятых/free IP, состояние списка карточек
сохраняется в `localStorage` (`ipcards.cardsView.v1`), pageSize = 100. Описание оставлено
для истории.

1. **DHCP**: форма шлёт `dhcpRangeStart/dhcpRangeEnd/dhcpSubnetMask/dhcpGateway/dhcpDns/dhcpLeaseTime`,
   а бэкенд ждёт `dhcpRanges: [{ipStart, ipEnd, mask}]`. Итог: диапазоны **не сохраняются**, карточка DHCP-сервера фактически теряет параметры. Таблица `card_dhcp_ranges` пустая.
2. **AP**: форма шлёт `ssid/frequency/channel/encryption/power/maxClients`, бэкенд ждёт `apSsids: [...]`. SSID не сохраняются (таблица пустая).
3. **SIP**: форма шлёт `sipServer/sipPort/extension/codec/registrationStatus`, бэкенд ждёт `sipLines: { linesCount }`. SIP-параметры не сохраняются.
4. **Switch/Crossbox**: форма шлёт `ports[{portNumber,vlan,status,description}]`,
   таблица `card_ports` поддерживает `ip/mac/comment/linked_card_id`, а `vlan/status/description` молча отбрасываются drizzle (unknown-ключи в `.set()`/`insert()` игнорируются). В detail ожидаются `vlan/status/description`.
   Плюс `CrossboxFields` шлёт `crossboxType/cableType` — в схеме таких колонок нет.
5. `updateCard` делает `tx.update(cards).set({ ...data })` — лишние ключи (`tagIds`, `ports`, `dhcpRangeStart` и т.п.) drizzle игнорирует (проверено: `mapUpdateSet`/`buildUpdateSet` идут только по колонкам таблицы). Не падает, но и не сохраняет.
6. Дубликат IP проверяется только по `cards.ip`, DHCP-диапазоны не учитываются (см. TODO «Исправить 1»).
7. `getFreeIpsInSubnet` не знает про занятые диапазоны DHCP — диапазон не помечается занятым.
8. Подсети (`/subnets/summary`) создают подсеть из DHCP-диапазона, но не добавляют его адреса в `occupiedIps`.
9. Состояние фильтров/пагинации HomePage не сохраняется (локальный state, нет URL-параметров) — TODO «Исправить 2».
10. `HomePage` pageSize по умолчанию 20 — TODO требует 100.

## 8. TODO заказчика (TODO.md) — ВСЁ ВЫПОЛНЕНО

Статус по пунктам из раздела ниже: формы/поля/тип/адаптивность/100 строк/фильтры/SIP — готово;
занятые IP, расписание бэкапов, restore + инструкция, очистка и автоочистка аудита, PDF — готово.
Проверено сборкой фронтенда и API-тестами на временном бэкенде `:3002`.

Внести изменения:
0. Переделать разметку формы карточки: 2 колонки (базовые поля в столбик / параметры типа в столбик), палитра цветов матрицей 4×5.
1. Пользовательские поля: имя, значение по умолчанию, max длина, чекбокс, обязательность.
2. Кросс-бокс: **убрать** IP/маску/MAC.
3. Переименовать «DNS-имя» -> «Имя устройства».
4. Таблица карточек: скрываемые колонки; отображение нового типа «DHCP-диапазон»; по умолчанию скрывать «Цвет» и «Тип» (если есть теги).
5. Адаптивность под смартфоны.
6. 100 элементов на страницу.
7. SIP: сервер необязательный, порт по умолчанию 5060, убрать «Кодек», статус по умолчанию «зарегистрирован».

Добавить:
1. Новый тип «Диапазон DHCP» (начало/конец, маска, шлюз, DNS, время аренды). Без IP/маски/MAC/имени/отдела/местоположения; комментарий оставить.
2. На «Подсети» кнопка «Показать занятые IP» со списком устройств по IP.
3. Изменение расписания бэкапов (сейчас фиксировано `0 2 * * *`).
4. Восстановление бэкапа из браузера + серверная инструкция (гиперссылка).
5. Кнопка/логика очистки логов аудита.
6. Автоочистка аудита старше n дней.
7. Экспорт таблицы карточек в PDF.

Исправить:
1. Диапазоны DHCP-сервера учитывать как занятые IP (типы `dhcp` и новый `dhcp-range`).
2. Сохранять состояние фильтров и страниц при навигации.

## 9. Правила работы (соглашения проекта)

- Стиль: 2 пробела, одинарные кавычки, точки с запятой; ESM `import` (backend `"type": "module"`).
- Русские тексты интерфейса и `message` — сохранять.
- Новые эндпоинты: контроллер + тонкий роут + сервис на фронте.
- Схему БД менять только синхронно: `schema.js` + ручной SQL в БД (+ при необходимости snapshot/push).
- Не выводить в чат содержимое `.env.production` и пароли.
- Не ходить за пределы каталога проекта.
- Перед правкой схемы/деплоем — предупреждать пользователя о необходимости rebuild контейнеров.

## 10. Полезные команды

```bash
# статус и логи (ВСЕГДА с --env-file, иначе контейнеры поднимутся с пустыми переменными)
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker logs --tail 100 ipcards-backend

# psql
docker exec -it ipcards-postgres psql -U ipcards_user -d ipcards

# пересборка после правок
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build backend frontend

# локальная проверка синтаксиса (без запуска)
cd backend && npx eslint src/
cd frontend && npx eslint src/ && npx vite build
```

## 11. Состояние git

- `master`, последний коммит `23a60c7` (2026-08-11) — совпадает с задеплоенным образом.
- Незакоммиченное: `M .gitignore` (добавлен `TODO.md`).
- Тестов и CI нет.

import { pgTable, serial, varchar, text, timestamp, boolean, integer, jsonb, pgEnum, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ============================================
// ENUM для ролей пользователей
// ============================================
export const userRoleEnum = pgEnum('user_role', ['admin', 'user']);

// ============================================
// ENUM для типов карточек
// ============================================
export const cardTypeEnum = pgEnum('card_type', ['basic', 'dhcp', 'ap', 'switch', 'sip', 'crossbox']);

// ============================================
// Таблица пользователей
// ============================================
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: userRoleEnum('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => {
  return {
    usernameIdx: uniqueIndex('users_username_idx').on(table.username),
  };
});

// ============================================
// Таблица карточек (основная)
// ============================================
export const cards = pgTable('cards', {
  id: serial('id').primaryKey(),
  type: cardTypeEnum('type').notNull().default('basic'),
  ip: varchar('ip', { length: 45 }),
  mask: varchar('mask', { length: 45 }),
  mac: varchar('mac', { length: 17 }),
  secondaryIps: jsonb('secondary_ips'), // Исправлено: убран TS синтаксис
  dnsName: varchar('dns_name', { length: 255 }),
  department: varchar('department', { length: 100 }),
  location: varchar('location', { length: 255 }),
  comment: text('comment'),
  color: varchar('color', { length: 7 }),
  isFavorite: boolean('is_favorite').default(false).notNull(),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => {
  return {
    ipIdx: index('cards_ip_idx').on(table.ip),
    macIdx: index('cards_mac_idx').on(table.mac),
    typeIdx: index('cards_type_idx').on(table.type),
    departmentIdx: index('cards_department_idx').on(table.department),
    locationIdx: index('cards_location_idx').on(table.location),
  };
});

// ============================================
// Таблица DHCP диапазонов
// ============================================
export const cardDhcpRanges = pgTable('card_dhcp_ranges', {
  id: serial('id').primaryKey(),
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  ipStart: varchar('ip_start', { length: 45 }).notNull(),
  ipEnd: varchar('ip_end', { length: 45 }).notNull(),
  mask: varchar('mask', { length: 45 }).notNull(),
});

// ============================================
// Таблица SSID для точек доступа
// ============================================
export const cardApSsids = pgTable('card_ap_ssids', {
  id: serial('id').primaryKey(),
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  ssid: varchar('ssid', { length: 255 }).notNull(),
  encryption: varchar('encryption', { length: 50 }),
  frequency: varchar('frequency', { length: 20 }),
  password: varchar('password', { length: 255 }),
  vlan: integer('vlan'),
});

// ============================================
// Таблица портов для коммутаторов/кросс-боксов
// ============================================
export const cardPorts = pgTable('card_ports', {
  id: serial('id').primaryKey(),
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  portNumber: integer('port_number').notNull(),
  ip: varchar('ip', { length: 45 }),
  mac: varchar('mac', { length: 17 }),
  comment: text('comment'),
  linkedCardId: integer('linked_card_id').references(() => cards.id, { onDelete: 'set null' }),
});

// ============================================
// Таблица SIP линий
// ============================================
export const cardSipLines = pgTable('card_sip_lines', {
  id: serial('id').primaryKey(),
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  linesCount: integer('lines_count').notNull(),
});

// ============================================
// Таблица тегов
// ============================================
export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================
// Таблица связи карточек и тегов (many-to-many)
// ============================================
export const cardTags = pgTable('card_tags', {
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (table) => {
  return {
    pk: index('card_tags_pk').on(table.cardId, table.tagId),
  };
});

// ============================================
// Таблица аудита действий
// ============================================
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 50 }).notNull(),
  entityType: varchar('entity_type', { length: 50 }),
  entityId: integer('entity_id'),
  oldValue: jsonb('old_value'),
  newValue: jsonb('new_value'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    userIdx: index('audit_logs_user_idx').on(table.userId),
    actionIdx: index('audit_logs_action_idx').on(table.action),
    createdAtIdx: index('audit_logs_created_at_idx').on(table.createdAt),
  };
});

// ============================================
// Таблица истории изменений карточек
// ============================================
export const cardHistory = pgTable('card_history', {
  id: serial('id').primaryKey(),
  cardId: integer('card_id').notNull().references(() => cards.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  changedFields: jsonb('changed_fields'), // Исправлено: убран TS синтаксис
  oldValues: jsonb('old_values'),
  newValues: jsonb('new_values'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    cardIdIdx: index('card_history_card_id_idx').on(table.cardId),
    createdAtIdx: index('card_history_created_at_idx').on(table.createdAt),
  };
});

// ============================================
// Отношения (relations) для Drizzle
// ============================================

export const usersRelations = relations(users, ({ many }) => ({
  cards: many(cards),
}));

export const cardsRelations = relations(cards, ({ one, many }) => ({
  creator: one(users, {
    fields: [cards.createdBy],
    references: [users.id],
  }),
  dhcpRanges: many(cardDhcpRanges),
  apSsids: many(cardApSsids),
  ports: many(cardPorts),
  sipLines: many(cardSipLines),
  tags: many(cardTags),
  history: many(cardHistory),
}));

export const cardDhcpRangesRelations = relations(cardDhcpRanges, ({ one }) => ({
  card: one(cards, {
    fields: [cardDhcpRanges.cardId],
    references: [cards.id],
  }),
}));

export const cardApSsidsRelations = relations(cardApSsids, ({ one }) => ({
  card: one(cards, {
    fields: [cardApSsids.cardId],
    references: [cards.id],
  }),
}));

export const cardPortsRelations = relations(cardPorts, ({ one }) => ({
  card: one(cards, {
    fields: [cardPorts.cardId],
    references: [cards.id],
  }),
  linkedCard: one(cards, {
    fields: [cardPorts.linkedCardId],
    references: [cards.id],
  }),
}));

export const cardSipLinesRelations = relations(cardSipLines, ({ one }) => ({
  card: one(cards, {
    fields: [cardSipLines.cardId],
    references: [cards.id],
  }),
}));

export const cardTagsRelations = relations(cardTags, ({ one }) => ({
  card: one(cards, {
    fields: [cardTags.cardId],
    references: [cards.id],
  }),
  tag: one(tags, {
    fields: [cardTags.tagId],
    references: [tags.id],
  }),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  cards: many(cardTags),
}));
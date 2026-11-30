// Утилиты нормализации данных карточки.
// Держим контракт фронтенда и схемы БД в одном месте.

export const CARD_TYPES = ['basic', 'dhcp', 'dhcp_range', 'ap', 'switch', 'sip', 'crossbox'];

// Типы, у которых нет собственных IP/MAC/маски.
export const TYPES_WITHOUT_NETWORK_FIELDS = ['crossbox', 'dhcp_range'];

// Типы, которым не нужны имя устройства / отдел / местоположение.
export const TYPES_WITHOUT_OWNER_FIELDS = ['dhcp_range'];

function text(value, maxLength = 2000) {
  if (value === undefined || value === null) return null;
  const str = String(value).trim();
  if (str === '') return null;
  return str.slice(0, maxLength);
}

function int(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : null;
}

function ipList(value) {
  if (!Array.isArray(value)) return null;
  const list = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
  return list.length > 0 ? list : null;
}

export function sanitizeCustomFields(fields) {
  if (!Array.isArray(fields)) return [];
  return fields
    .map((field, index) => {
      const type = field?.type === 'checkbox' ? 'checkbox' : 'text';
      const label = text(field?.label, 100);
      if (!label) return null;

      const defaultValue =
        type === 'checkbox' ? Boolean(field?.defaultValue) : text(field?.defaultValue, 2000);

      let value;
      if (type === 'checkbox') {
        value = field?.value === undefined ? Boolean(defaultValue) : Boolean(field.value);
      } else {
        value = text(field?.value, 2000);
        if (value === null) value = defaultValue;
      }

      return {
        key: text(field?.key, 100) || `field_${index + 1}`,
        label,
        type,
        defaultValue,
        maxLength: int(field?.maxLength) || 255,
        required: Boolean(field?.required),
        value,
      };
    })
    .filter(Boolean);
}

export function validateCustomFields(fields) {
  for (const field of fields) {
    if (!field.required) continue;
    const empty = field.type === 'checkbox' ? field.value !== true : !field.value;
    if (empty) {
      return `Поле «${field.label}» обязательно для заполнения`;
    }
  }
  return null;
}

export function sanitizeDhcpRanges(ranges) {
  if (!Array.isArray(ranges)) return [];
  return ranges
    .map((range) => ({
      ipStart: text(range?.ipStart, 45),
      ipEnd: text(range?.ipEnd, 45),
      mask: text(range?.mask, 45),
      gateway: text(range?.gateway, 45),
      dnsServer: text(range?.dnsServer, 255),
      leaseTime: int(range?.leaseTime),
    }))
    .filter((range) => range.ipStart && range.ipEnd && range.mask);
}

export function sanitizeApSsids(ssids) {
  if (!Array.isArray(ssids)) return [];
  return ssids
    .map((ssid) => ({
      ssid: text(ssid?.ssid, 255),
      encryption: text(ssid?.encryption, 50),
      frequency: text(ssid?.frequency, 20),
      password: text(ssid?.password, 255),
      vlan: int(ssid?.vlan),
    }))
    .filter((ssid) => ssid.ssid);
}

export function sanitizePorts(ports) {
  if (!Array.isArray(ports)) return [];
  return ports
    .map((port, index) => ({
      portNumber: int(port?.portNumber) || index + 1,
      ip: text(port?.ip, 45),
      mac: text(port?.mac, 17),
      vlan: int(port?.vlan),
      status: text(port?.status, 20),
      description: text(port?.description, 2000),
      comment: text(port?.comment, 2000),
      linkedCardId: int(port?.linkedCardId),
    }))
    .sort((a, b) => a.portNumber - b.portNumber);
}

export function sanitizeSipLines(sip) {
  const data = sip && typeof sip === 'object' ? sip : {};
  return {
    sipServer: text(data.sipServer, 255),
    sipPort: int(data.sipPort) || 5060,
    extension: text(data.extension, 50),
    registrationStatus: text(data.registrationStatus, 30) || 'registered',
    linesCount: int(data.linesCount) || 1,
  };
}

/**
 * Формирует набор колонок таблицы cards для insert/update.
 * Для типов без сетевых/владельческих полей явно проставляет null,
 * чтобы при смене типа не оставались «мусорные» данные.
 */
export function buildCardValues(data, { includeType = false } = {}) {
  const type = CARD_TYPES.includes(data?.type) ? data.type : 'basic';
  const values = {
    ip: text(data?.ip, 45),
    mask: text(data?.mask, 45),
    mac: text(data?.mac, 17),
    secondaryIps: ipList(data?.secondaryIps),
    excludedIps: ipList(data?.excludedIps),
    dnsName: text(data?.dnsName, 255),
    department: text(data?.department, 100),
    location: text(data?.location, 255),
    comment: text(data?.comment, 5000),
    color: text(data?.color, 7),
    customFields: sanitizeCustomFields(data?.customFields),
  };

  if (TYPES_WITHOUT_NETWORK_FIELDS.includes(type)) {
    values.ip = null;
    values.mask = null;
    values.mac = null;
    values.secondaryIps = null;
    values.excludedIps = null;
  }

  if (TYPES_WITHOUT_OWNER_FIELDS.includes(type)) {
    values.dnsName = null;
    values.department = null;
    values.location = null;
  }

  if (includeType) {
    values.type = type;
    values.isFavorite = Boolean(data?.isFavorite);
  }

  return values;
}

// Цвета тегов из палитры antd Tag. Значения хранятся в БД, HEX нужен только для образцов.
export const TAG_COLORS = [
  'red', 'volcano', 'orange', 'gold', 'green', 'cyan',
  'blue', 'geekblue', 'purple', 'magenta', 'pink', 'lime',
];

export const TAG_COLOR_LABELS = {
  red: 'Красный',
  volcano: 'Вулканический',
  orange: 'Оранжевый',
  gold: 'Золотой',
  green: 'Зелёный',
  cyan: 'Голубой',
  blue: 'Синий',
  geekblue: 'Тёмно-синий',
  purple: 'Фиолетовый',
  magenta: 'Пурпурный',
  pink: 'Розовый',
  lime: 'Лаймовый',
};

export const TAG_COLOR_HEX = {
  red: '#f5222d',
  volcano: '#fa541c',
  orange: '#fa8c16',
  gold: '#faad14',
  green: '#52c41a',
  cyan: '#13c2c2',
  blue: '#1677ff',
  geekblue: '#2f54eb',
  purple: '#722ed1',
  magenta: '#eb2f96',
  pink: '#f759ab',
  lime: '#a0d911',
};

// Цвет по id совпадает с бэкенд-логикой: (id % 12) + 1 в SQL == id % 12 здесь.
export const getTagColor = (tag) => {
  if (tag?.color && TAG_COLORS.includes(tag.color)) return tag.color;
  if (tag?.id) return TAG_COLORS[tag.id % TAG_COLORS.length];
  return 'blue';
};

export const tagColorOptions = TAG_COLORS.map((value) => ({
  value,
  label: TAG_COLOR_LABELS[value],
  hex: TAG_COLOR_HEX[value],
}));

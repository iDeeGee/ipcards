export const COLOR_PALETTE = [
  '#FF6B6B', 
  '#FF8E72', 
  '#FFA94D', 
  '#FFD43B', 
  '#A9E34B', 
  '#51CF66', 
  '#20C997', 
  '#3BC9DB', 
  '#339AF0', 
  '#4C6EF5', 
  '#5C7CFA', 
  '#7950F2', 
  '#BE4BDB', 
  '#F06595', 
  '#E64980', 
  '#868E96', 
  '#495057',
  '#212529',
  '#FFFFFF', 
  '#000000', 
];

export function isValidColor(color) {
  if (!color) return true; // null
  return COLOR_PALETTE.includes(color.toUpperCase());
}

export function getAvailableColors() {
  return COLOR_PALETTE;
}
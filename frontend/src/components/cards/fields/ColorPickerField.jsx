import { useEffect, useState } from 'react';
import { Input, Tooltip } from 'antd';
import { BgColorsOutlined } from '@ant-design/icons';

// Палитра 4 колонки × 5 строк (20 цветов).
const PRESET_COLORS = [
  '#FF6B6B', '#FF8E72', '#FFA94D', '#FFD43B',
  '#A9E34B', '#51CF66', '#20C997', '#3BC9DB',
  '#339AF0', '#4C6EF5', '#5C7CFA', '#7950F2',
  '#BE4BDB', '#F06595', '#E64980', '#868E96',
  '#495057', '#212529', '#FFFFFF', '#000000',
];

export default function ColorPickerField({ value, onChange }) {
  const [customColor, setCustomColor] = useState(value || '');

  useEffect(() => {
    setCustomColor(value || '');
  }, [value]);

  const handleSelect = (color) => {
    const next = value === color ? undefined : color;
    setCustomColor(next || '');
    onChange?.(next);
  };

  const handleCustomChange = (event) => {
    const val = event.target.value;
    setCustomColor(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      onChange?.(val.toUpperCase());
    } else if (val === '') {
      onChange?.(undefined);
    }
  };

  return (
    <div className="color-picker">
      <div className="color-picker__grid">
        {PRESET_COLORS.map((color) => (
          <Tooltip key={color} title={color}>
            <button
              type="button"
              aria-label={`Цвет ${color}`}
              onClick={() => handleSelect(color)}
              className={`color-picker__swatch${value === color ? ' is-selected' : ''}`}
              style={{
                backgroundColor: color,
                boxShadow: color === '#FFFFFF' ? 'inset 0 0 0 1px #d9d9d9' : undefined,
              }}
            />
          </Tooltip>
        ))}
      </div>

      <div className="color-picker__custom">
        <BgColorsOutlined />
        <Input
          size="small"
          style={{ width: 110 }}
          value={customColor}
          onChange={handleCustomChange}
          placeholder="#FF6B6B"
          maxLength={7}
          aria-label="Свой цвет"
        />
        {value && (
          <span
            className="color-picker__preview"
            style={{ backgroundColor: value }}
            title={value}
          />
        )}
        {value && (
          <button type="button" className="color-picker__clear" onClick={() => handleSelect(value)}>
            Сбросить
          </button>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Space, Tooltip, Input } from 'antd';
import { BgColorsOutlined } from '@ant-design/icons';

//backend/src/utils/colorPalette.js
const PRESET_COLORS = [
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

export default function ColorPickerField({ value, onChange }) {
  const [customColor, setCustomColor] = useState(value || '');

  const handleSelect = (color) => {
    onChange(color);
    setCustomColor(color);
  };

  const handleCustomChange = (e) => {
    const val = e.target.value;
    setCustomColor(val);    
    if (/^#[0-9A-Fa-f]{6}$/.test(val) && PRESET_COLORS.includes(val.toUpperCase())) {
      onChange(val.toUpperCase());
    }
  };

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Space wrap size={[6, 6]}>
        {PRESET_COLORS.map((color) => (
          <Tooltip key={color} title={color}>
            <div
              onClick={() => handleSelect(color)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 6,
                backgroundColor: color,
                border: value === color ? '3px solid #1677ff' : '1px solid #d9d9d9',
                cursor: 'pointer',
                transition: 'all 0.2s',
                transform: value === color ? 'scale(1.15)' : 'scale(1)',
                // shadow 
                boxShadow: color === '#FFFFFF' ? 'inset 0 0 0 1px #d9d9d9' : 'none',
              }}
            />
          </Tooltip>
        ))}
      </Space>
      <Space>
        <BgColorsOutlined />
        <Input
          size="small"
          style={{ width: 100 }}
          value={customColor}
          onChange={handleCustomChange}
          placeholder="#FF6B6B"
          maxLength={7}
        />
        {value && (
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: value,
              border: '1px solid #d9d9d9',
            }}
          />
        )}
      </Space>
    </Space>
  );
}
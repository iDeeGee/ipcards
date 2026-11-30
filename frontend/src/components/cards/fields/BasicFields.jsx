import { Form, Input, Select, Tag } from 'antd';
import { validateIPv4, validateMAC, validateMask } from '../../../utils/validators';
import { getTagColor } from '../../../utils/tagColors';
import ColorPickerField from './ColorPickerField';

// Типы без собственных сетевых полей.
const TYPES_WITHOUT_NETWORK = ['crossbox', 'dhcp_range'];
// Типы без имени устройства / отдела / местоположения.
const TYPES_WITHOUT_OWNER = ['dhcp_range'];

export default function BasicFields({ tags = [], cardType = 'basic' }) {
  const showNetwork = !TYPES_WITHOUT_NETWORK.includes(cardType);
  const showOwner = !TYPES_WITHOUT_OWNER.includes(cardType);

  return (
    <div className="card-form-column">
      {showOwner && (
        <Form.Item name="dnsName" label="Имя устройства">
          <Input placeholder="server-01" allowClear />
        </Form.Item>
      )}

      {showNetwork && (
        <>
          <Form.Item
            name="ip"
            label="IP-адрес"
            rules={[
              { required: true, message: 'Введите IP-адрес' },
              { validator: validateIPv4 },
            ]}
          >
            <Input placeholder="192.168.1.10" style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item name="mask" label="Маска подсети" rules={[{ validator: validateMask }]}>
            <Input placeholder="255.255.255.0 или 24" style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item name="mac" label="MAC-адрес" rules={[{ validator: validateMAC }]}>
            <Input placeholder="00:1A:2B:3C:4D:5E" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </>
      )}

      {showOwner && (
        <>
          <Form.Item name="department" label="Отдел">
            <Input placeholder="IT, Сеть, Бухгалтерия..." allowClear />
          </Form.Item>

          <Form.Item name="location" label="Местоположение">
            <Input placeholder="Серверная №1, Каб. 205..." allowClear />
          </Form.Item>
        </>
      )}

      <Form.Item name="tagIds" label="Теги">
        <Select
          mode="multiple"
          placeholder="Выберите теги"
          allowClear
          options={tags.map((tag) => ({
            value: tag.id,
            label: <Tag color={getTagColor(tag)}>{tag.name}</Tag>,
          }))}
        />
      </Form.Item>

      <Form.Item name="comment" label="Комментарий">
        <Input.TextArea
          rows={3}
          placeholder="Дополнительная информация..."
          maxLength={1000}
          showCount
        />
      </Form.Item>

      <Form.Item name="color" label="Цветовая палитра">
        <ColorPickerField />
      </Form.Item>
    </div>
  );
}

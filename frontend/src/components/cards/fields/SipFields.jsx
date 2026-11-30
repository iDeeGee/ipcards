import { Form, Input, InputNumber, Select, Typography } from 'antd';
import { validatePort } from '../../../utils/validators';

const { Text } = Typography;

const REGISTRATION_OPTIONS = [
  { value: 'registered', label: 'Зарегистрирован' },
  { value: 'unregistered', label: 'Не зарегистрирован' },
  { value: 'expired', label: 'Регистрация истекла' },
  { value: 'rejected', label: 'Отклонён' },
];

export default function SipFields() {
  return (
    <div className="card-form-column">
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Параметры SIP-телефона. SIP-сервер можно не указывать.
      </Text>

      <Form.Item name={['sipLines', 'sipServer']} label="SIP-сервер">
        <Input placeholder="sip.company.local" allowClear />
      </Form.Item>

      <Form.Item
        name={['sipLines', 'sipPort']}
        label="SIP-порт"
        rules={[{ validator: validatePort }]}
      >
        <InputNumber min={1} max={65535} placeholder="5060" style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name={['sipLines', 'extension']}
        label="Внутренний номер"
        rules={[{ required: true, message: 'Укажите внутренний номер' }]}
      >
        <Input placeholder="1001" style={{ fontFamily: 'monospace' }} />
      </Form.Item>

      <Form.Item
        name={['sipLines', 'registrationStatus']}
        label="Статус регистрации"
      >
        <Select options={REGISTRATION_OPTIONS} />
      </Form.Item>

      <Form.Item name={['sipLines', 'linesCount']} label="Количество линий">
        <InputNumber min={1} max={100} placeholder="1" style={{ width: '100%' }} />
      </Form.Item>
    </div>
  );
}

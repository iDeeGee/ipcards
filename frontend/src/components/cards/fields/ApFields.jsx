import { Form, Input, InputNumber, Select, Button, Card, Row, Col, Typography, Empty } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { validateVlan } from '../../../utils/validators';

const { Text } = Typography;

const FREQUENCY_OPTIONS = [
  { value: '2.4', label: '2.4 ГГц' },
  { value: '5', label: '5 ГГц' },
  { value: '6', label: '6 ГГц' },
  { value: 'dual', label: 'Dual-band (2.4 + 5)' },
];

const ENCRYPTION_OPTIONS = [
  { value: 'WPA3', label: 'WPA3' },
  { value: 'WPA2', label: 'WPA2' },
  { value: 'WPA2/WPA3', label: 'WPA2/WPA3' },
  { value: 'WPA', label: 'WPA (устаревший)' },
  { value: 'open', label: 'Открытая сеть' },
];

export default function ApFields() {
  return (
    <div className="card-form-column">
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Беспроводные сети (SSID), которые раздаёт точка доступа.
      </Text>

      <Form.List name="apSsids">
        {(fields, { add, remove }) => (
          <>
            {fields.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="SSID не добавлены"
                style={{ margin: '12px 0 16px' }}
              />
            )}

            {fields.map(({ key, name, ...restField }) => (
              <Card
                key={key}
                size="small"
                className="repeat-card"
                title={<Text type="secondary">SSID #{name + 1}</Text>}
                extra={
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => remove(name)}
                    aria-label="Удалить SSID"
                  />
                }
              >
                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'ssid']}
                      label="SSID (имя сети)"
                      rules={[{ required: true, message: 'Укажите SSID' }]}
                    >
                      <Input placeholder="CompanyWiFi" maxLength={32} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item {...restField} name={[name, 'encryption']} label="Шифрование">
                      <Select placeholder="Выберите" options={ENCRYPTION_OPTIONS} allowClear />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item {...restField} name={[name, 'frequency']} label="Частота">
                      <Select placeholder="Выберите" options={FREQUENCY_OPTIONS} allowClear />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      {...restField}
                      name={[name, 'vlan']}
                      label="VLAN"
                      rules={[{ validator: validateVlan }]}
                    >
                      <InputNumber min={1} max={4094} placeholder="100" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item {...restField} name={[name, 'password']} label="Пароль">
                      <Input.Password placeholder="••••••••" />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            ))}

            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={() => add({ ssid: '', encryption: 'WPA2/WPA3', frequency: 'dual', vlan: undefined, password: '' })}
            >
              Добавить SSID
            </Button>
          </>
        )}
      </Form.List>
    </div>
  );
}

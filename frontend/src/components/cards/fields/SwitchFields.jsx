import { Form, Input, InputNumber, Select, Button, Space, Row, Col, Divider, Typography, Card } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { validateVlan } from '../../../utils/validators';

const { Text } = Typography;

const PORT_STATUS_OPTIONS = [
  { value: 'active', label: 'Активен' },
  { value: 'inactive', label: 'Неактивен' },
  { value: 'reserved', label: 'Зарезервирован' },
  { value: 'trunk', label: 'Trunk' },
];

export default function SwitchFields({ title = '🔌 Порты коммутатора' }) {
  return (
    <div className="card-form-column">
      <Divider orientation="left" plain>
        <Text strong>{title}</Text>
      </Divider>

      <Form.List name="ports">
        {(fields, { add, remove }) => (
          <>
            {fields.map(({ key, name, ...restField }) => (
              <Card
                key={key}
                size="small"
                style={{ marginBottom: 8, background: '#fafafa' }}
                title={<Text type="secondary">Порт #{name + 1}</Text>}
                extra={
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => remove(name)}
                  />
                }
              >
                <Row gutter={12}>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      {...restField}
                      name={[name, 'portNumber']}
                      label="Номер"
                      rules={[{ required: true, message: 'Номер порта' }]}
                    >
                      <InputNumber min={1} max={128} placeholder="1" style={{ width: '100%' }} />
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
                    <Form.Item
                      {...restField}
                      name={[name, 'status']}
                      label="Статус"
                    >
                      <Select
                        placeholder="Статус"
                        options={PORT_STATUS_OPTIONS}
                        allowClear
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={6}>
                    <Form.Item
                      {...restField}
                      name={[name, 'description']}
                      label="Описание"
                    >
                      <Input placeholder="Подключено: ПК Иванова" />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            ))}

            <Button
              type="dashed"
              onClick={() => add({ portNumber: fields.length + 1, status: 'active' })}
              block
              icon={<PlusOutlined />}
            >
              Добавить порт
            </Button>
          </>
        )}
      </Form.List>
    </div>
  );
}
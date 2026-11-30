import { Form, Input, InputNumber, Button, Card, Row, Col, Typography, Empty } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { validateIPv4, validateMask } from '../../../utils/validators';

const { Text } = Typography;

export default function DhcpFields({ cardType = 'dhcp' }) {
  const isRangeCard = cardType === 'dhcp_range';

  return (
    <div className="card-form-column">
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        {isRangeCard
          ? 'Добавьте один или несколько диапазонов адресов, которые выдаёт DHCP.'
          : 'Диапазоны адресов, которые выдаёт этот DHCP-сервер.'}
      </Text>

      <Form.List name="dhcpRanges">
        {(fields, { add, remove }) => (
          <>
            {fields.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Диапазоны не добавлены"
                style={{ margin: '12px 0 16px' }}
              />
            )}

            {fields.map(({ key, name, ...restField }) => (
              <Card
                key={key}
                size="small"
                className="repeat-card"
                title={<Text type="secondary">Диапазон #{name + 1}</Text>}
                extra={
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => remove(name)}
                    aria-label="Удалить диапазон"
                  />
                }
              >
                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'ipStart']}
                      label="Начало диапазона"
                      rules={[
                        { required: true, message: 'Укажите начало' },
                        { validator: validateIPv4 },
                      ]}
                    >
                      <Input placeholder="192.168.1.100" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'ipEnd']}
                      label="Конец диапазона"
                      rules={[
                        { required: true, message: 'Укажите конец' },
                        { validator: validateIPv4 },
                      ]}
                    >
                      <Input placeholder="192.168.1.200" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'mask']}
                      label="Маска подсети"
                      rules={[
                        { required: true, message: 'Укажите маску' },
                        { validator: validateMask },
                      ]}
                    >
                      <Input placeholder="255.255.255.0" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'gateway']}
                      label="Шлюз"
                      rules={[{ validator: validateIPv4 }]}
                    >
                      <Input placeholder="192.168.1.1" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'dnsServer']}
                      label="DNS-сервер"
                    >
                      <Input placeholder="8.8.8.8, 1.1.1.1" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'leaseTime']}
                      label="Время аренды (сек)"
                    >
                      <InputNumber
                        min={60}
                        max={604800}
                        placeholder="86400"
                        style={{ width: '100%' }}
                        formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            ))}

            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={() => add({ ipStart: '', ipEnd: '', mask: '255.255.255.0', gateway: '', dnsServer: '', leaseTime: 86400 })}
            >
              Добавить диапазон
            </Button>
          </>
        )}
      </Form.List>

      {!isRangeCard && (
        <Form.Item
          name="excludedIps"
          label="Исключённые IP-адреса"
          extra="Адреса, которые не должны считаться свободными. Введите через запятую."
          style={{ marginTop: 16 }}
        >
          <Input.TextArea
            rows={2}
            placeholder="192.168.1.1, 192.168.1.2"
            style={{ fontFamily: 'monospace' }}
          />
        </Form.Item>
      )}
    </div>
  );
}

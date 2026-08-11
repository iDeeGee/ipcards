import { Form, Input, InputNumber, Row, Col, Divider, Typography } from 'antd';
import { validateIPv4 } from '../../../utils/validators';
const { Text } = Typography;

export default function DhcpFields() {
  return (
    <>
      <Divider orientation="left" plain>
        <Text strong>⚙️ Параметры DHCP</Text>
      </Divider>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="dhcpRangeStart"
            label="Начало диапазона"
            rules={[
              { required: true, message: 'Укажите начало диапазона' },
              { validator: validateIPv4 },
            ]}
          >
            <Input placeholder="192.168.1.100" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="dhcpRangeEnd"
            label="Конец диапазона"
            rules={[
              { required: true, message: 'Укажите конец диапазона' },
              { validator: validateIPv4 },
            ]}
          >
            <Input placeholder="192.168.1.200" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="dhcpSubnetMask"
            label="Маска подсети"
            rules={[{ validator: validateIPv4 }]}
          >
            <Input placeholder="255.255.255.0" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="dhcpGateway"
            label="Шлюз по умолчанию"
            rules={[{ validator: validateIPv4 }]}
          >
            <Input placeholder="192.168.1.1" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="dhcpDns" label="DNS-сервер">
            <Input placeholder="8.8.8.8" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="dhcpLeaseTime" label="Время аренды (сек)">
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

      {/* ДОБАВЛЕНО: Исключённые IP */}
      <Divider orientation="left" plain>
        <Text type="secondary">Исключённые IP-адреса</Text>
      </Divider>

      <Form.Item
        name="excludedIps"
        label="IP-адреса, которые НЕ должны считаться свободными"
        extra="Например: шлюз, DNS-сервер, серверы. Введите через запятую: 192.168.1.1, 192.168.1.2"
      >
        <Input.TextArea
          rows={2}
          placeholder="192.168.1.1, 192.168.1.2, 192.168.1.3"
          style={{ fontFamily: 'monospace' }}
        />
      </Form.Item>
    </>
  );
}
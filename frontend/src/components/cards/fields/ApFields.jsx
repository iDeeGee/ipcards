import { Form, Input, InputNumber, Select, Row, Col, Divider, Typography } from 'antd';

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

const CHANNELS_24 = ['auto', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'];
const CHANNELS_5 = ['auto', '36', '40', '44', '48', '52', '56', '60', '64', '100', '104', '108', '112', '116', '132', '136', '140', '149', '153', '157', '161', '165'];

export default function ApFields() {
  return (
    <>
      <Divider orientation="left" plain>
        <Text strong>📡 Параметры точки доступа</Text>
      </Divider>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="ssid"
            label="SSID (имя сети)"
            rules={[{ required: true, message: 'Укажите SSID' }]}
          >
            <Input placeholder="CompanyWiFi" maxLength={32} />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="frequency" label="Частота">
            <Select placeholder="Выберите" options={FREQUENCY_OPTIONS} allowClear />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="channel" label="Канал">
            <Select
              placeholder="auto"
              allowClear
              options={[...CHANNELS_24, ...CHANNELS_5].map((ch) => ({
                value: ch,
                label: ch === 'auto' ? 'Авто' : `Канал ${ch}`,
              }))}
            />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="encryption" label="Шифрование">
            <Select placeholder="Выберите" options={ENCRYPTION_OPTIONS} allowClear />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="power" label="Мощность (dBm)">
            <InputNumber min={1} max={30} placeholder="20" style={{ width: '100%' }} />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="maxClients" label="Макс. клиентов">
            <InputNumber min={1} max={512} placeholder="50" style={{ width: '100%' }} />
          </Form.Item>
        </Col>
      </Row>
    </>
  );
}
import { Form, Input, InputNumber, Select, Row, Col, Divider, Typography } from 'antd';
import { validatePort } from '../../../utils/validators';

const { Text } = Typography;

const CODEC_OPTIONS = [
  { value: 'G.711a', label: 'G.711a (PCMA)' },
  { value: 'G.711u', label: 'G.711u (PCMU)' },
  { value: 'G.722', label: 'G.722 (HD)' },
  { value: 'G.729', label: 'G.729' },
  { value: 'opus', label: 'Opus' },
];

const REGISTRATION_OPTIONS = [
  { value: 'registered', label: 'Зарегистрирован' },
  { value: 'unregistered', label: 'Не зарегистрирован' },
  { value: 'expired', label: 'Регистрация истекла' },
  { value: 'rejected', label: 'Отклонён' },
];

export default function SipFields() {
  return (
    <>
      <Divider orientation="left" plain>
        <Text strong>📞 Параметры SIP</Text>
      </Divider>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="sipServer"
            label="SIP-сервер"
            rules={[{ required: true, message: 'Укажите SIP-сервер' }]}
          >
            <Input placeholder="sip.company.local" />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="sipPort"
            label="SIP-порт"
            rules={[{ validator: validatePort }]}
          >
            <InputNumber min={1} max={65535} placeholder="5060" style={{ width: '100%' }} />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="extension"
            label="Внутренний номер"
            rules={[{ required: true, message: 'Укажите номер' }]}
          >
            <Input placeholder="1001" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="codec" label="Кодек">
            <Select placeholder="Выберите" options={CODEC_OPTIONS} allowClear />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="registrationStatus" label="Статус регистрации">
            <Select placeholder="Выберите" options={REGISTRATION_OPTIONS} allowClear />
          </Form.Item>
        </Col>
      </Row>
    </>
  );
}
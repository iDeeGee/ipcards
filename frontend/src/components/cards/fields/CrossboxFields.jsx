import { Form, Input, InputNumber, Select, Button, Row, Col, Divider, Typography, Card } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';

const { Text } = Typography;

const CROSSBOX_TYPE_OPTIONS = [
  { value: 'patch_panel', label: 'Патч-панель' },
  { value: 'crossbox', label: 'Кросс-бокс' },
  { value: 'distribution_frame', label: 'Распределительная рама' },
];

const CABLE_TYPE_OPTIONS = [
  { value: 'UTP_cat5e', label: 'UTP Cat.5e' },
  { value: 'UTP_cat6', label: 'UTP Cat.6' },
  { value: 'UTP_cat6a', label: 'UTP Cat.6a' },
  { value: 'STP_cat6', label: 'STP Cat.6' },
  { value: 'fiber_single', label: 'Оптика (одномод)' },
  { value: 'fiber_multi', label: 'Оптика (многомод)' },
  { value: 'coaxial', label: 'Коаксиал' },
];

export default function CrossboxFields() {
  return (
    <>
      <Divider orientation="left" plain>
        <Text strong>🔗 Параметры кросс-бокса</Text>
      </Divider>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="crossboxType" label="Тип">
            <Select placeholder="Выберите" options={CROSSBOX_TYPE_OPTIONS} allowClear />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Form.Item name="cableType" label="Тип кабеля">
            <Select placeholder="Выберите" options={CABLE_TYPE_OPTIONS} allowClear />
          </Form.Item>
        </Col>
      </Row>

      <Divider orientation="left" plain>
        <Text type="secondary">Порты / Розетки</Text>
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
                      rules={[{ required: true, message: 'Номер' }]}
                    >
                      <InputNumber min={1} max={256} placeholder="1" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Form.Item
                      {...restField}
                      name={[name, 'cableType']}
                      label="Кабель"
                    >
                      <Select placeholder="Тип" options={CABLE_TYPE_OPTIONS} allowClear />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      {...restField}
                      name={[name, 'description']}
                      label="Описание / Куда идёт"
                    >
                      <Input placeholder="Каб. 305, розетка №2" />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            ))}

            <Button
              type="dashed"
              onClick={() => add({ portNumber: fields.length + 1 })}
              block
              icon={<PlusOutlined />}
            >
              Добавить порт
            </Button>
          </>
        )}
      </Form.List>
    </>
  );
}
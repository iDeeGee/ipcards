import { Form, Input, InputNumber, Select, Switch, Button, Card, Row, Col, Typography, Empty } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';

const { Text } = Typography;

const TYPE_OPTIONS = [
  { value: 'text', label: 'Текст' },
  { value: 'checkbox', label: 'Чекбокс' },
];

function newField() {
  return {
    key: `field_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    label: '',
    type: 'text',
    defaultValue: '',
    maxLength: 255,
    required: false,
    value: '',
  };
}

export default function CustomFields({ form }) {
  return (
    <div className="custom-fields">
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Дополнительные поля этой карточки. Можно задать имя, значение по умолчанию,
        максимальную длину, сделать поле чекбоксом и отметить обязательным.
      </Text>

      <Form.List name="customFields">
        {(fields, { add, remove }) => (
          <>
            {fields.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Дополнительных полей нет"
                style={{ margin: '8px 0 16px' }}
              />
            )}

            {fields.map(({ key, name, ...restField }) => (
              <Card
                key={key}
                size="small"
                className="repeat-card"
                title={<Text type="secondary">Поле #{name + 1}</Text>}
                extra={
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => remove(name)}
                    aria-label="Удалить поле"
                  />
                }
              >
                <Form.Item
                  noStyle
                  shouldUpdate={(prev, cur) =>
                    prev?.customFields?.[name]?.type !== cur?.customFields?.[name]?.type
                  }
                >
                  {({ getFieldValue }) => {
                    const type = getFieldValue(['customFields', name, 'type']) || 'text';
                    const isCheckbox = type === 'checkbox';

                    return (
                      <>
                        <Row gutter={12}>
                          <Col xs={24} sm={10}>
                            <Form.Item
                              {...restField}
                              name={[name, 'label']}
                              label="Имя поля"
                              rules={[{ required: true, message: 'Введите имя поля' }]}
                            >
                              <Input placeholder="Например, Инвентарный номер" maxLength={100} />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={5}>
                            <Form.Item
                              {...restField}
                              name={[name, 'type']}
                              label="Тип"
                            >
                              <Select
                                options={TYPE_OPTIONS}
                                onChange={(value) => {
                                  form.setFieldValue(['customFields', name, 'defaultValue'], value === 'checkbox' ? false : '');
                                  form.setFieldValue(['customFields', name, 'value'], value === 'checkbox' ? false : '');
                                }}
                              />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={5}>
                            <Form.Item
                              {...restField}
                              name={[name, 'required']}
                              label="Обязательное"
                              valuePropName="checked"
                            >
                              <Switch />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Row gutter={12}>
                          <Col xs={24} sm={8}>
                            <Form.Item
                              {...restField}
                              name={[name, 'defaultValue']}
                              label="Значение по умолчанию"
                              valuePropName={isCheckbox ? 'checked' : 'value'}
                            >
                              {isCheckbox ? <Switch /> : <Input placeholder="Необязательно" maxLength={2000} />}
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={6}>
                            <Form.Item
                              {...restField}
                              name={[name, 'maxLength']}
                              label="Макс. символов"
                            >
                              <InputNumber
                                min={1}
                                max={2000}
                                disabled={isCheckbox}
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={10}>
                            <Form.Item
                              {...restField}
                              name={[name, 'value']}
                              label="Значение"
                              valuePropName={isCheckbox ? 'checked' : 'value'}
                            >
                              {isCheckbox ? <Switch /> : <Input placeholder="Значение поля" maxLength={2000} />}
                            </Form.Item>
                          </Col>
                        </Row>
                      </>
                    );
                  }}
                </Form.Item>
              </Card>
            ))}

            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={() => add(newField())}
            >
              Добавить своё поле
            </Button>
          </>
        )}
      </Form.List>
    </div>
  );
}

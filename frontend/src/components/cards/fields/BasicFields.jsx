import { Form, Input, Select, Row, Col } from 'antd';
import { validateIPv4, validateMAC, validateMask } from '../../../utils/validators';
import ColorPickerField from './ColorPickerField';

export default function BasicFields({ tags }) {
    return (
        <>
            <Row gutter={16}>
                <Col xs={24} sm={12} md={6}>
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
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item
                        name="mask"
                        label="Маска подсети"
                        rules={[{ validator: validateMask }]}
                    >
                        <Input placeholder="255.255.255.0 или 24" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item
                        name="mac"
                        label="MAC-адрес"
                        rules={[{ validator: validateMAC }]}
                    >
                        <Input placeholder="00:1A:2B:3C:4D:5E" style={{ fontFamily: 'monospace' }} />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                    <Form.Item name="dnsName" label="DNS-имя">
                        <Input placeholder="server-01" />
                    </Form.Item>
                </Col>
            </Row>

            <Row gutter={16}>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="department" label="Отдел">
                        <Input placeholder="IT, Сеть, Бухгалтерия..." />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="location" label="Местоположение">
                        <Input placeholder="Серверная №1, Каб. 205..." />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                    <Form.Item name="color" label="Цветовая метка">
                        <ColorPickerField />
                    </Form.Item>
                </Col>
            </Row>

            <Row gutter={16}>
                <Col xs={24} sm={12}>
                    <Form.Item name="tagIds" label="Теги">
                        <Select
                            mode="multiple"
                            placeholder="Выберите теги"
                            allowClear
                            options={tags.map((t) => ({ value: t.id, label: t.name }))}
                        />
                    </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                    <Form.Item name="comment" label="Комментарий">
                        <Input.TextArea
                            rows={2}
                            placeholder="Дополнительная информация..."
                            maxLength={1000}
                            showCount
                        />
                    </Form.Item>
                </Col>
            </Row>
        </>
    );
}
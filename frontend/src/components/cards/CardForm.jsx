import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form, Select, Button, Space, Card, Typography, Spin, message, Alert, Divider, Row, Col, Empty
} from 'antd';
import { SaveOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { cardService } from '../../services/cardService';
import { tagService } from '../../services/tagService';
import BasicFields from './fields/BasicFields';
import DhcpFields from './fields/DhcpFields';
import ApFields from './fields/ApFields';
import SwitchFields from './fields/SwitchFields';
import SipFields from './fields/SipFields';
import CrossboxFields from './fields/CrossboxFields';
import CustomFields from './fields/CustomFields';

const { Title, Text } = Typography;

const CARD_TYPES = [
  { value: 'basic', label: '📋 Базовая карточка' },
  { value: 'dhcp', label: '⚙️ DHCP-сервер' },
  { value: 'dhcp_range', label: '📦 Диапазон DHCP' },
  { value: 'ap', label: '📡 Точка доступа' },
  { value: 'switch', label: '🔌 Коммутатор' },
  { value: 'sip', label: '📞 SIP-телефон' },
  { value: 'crossbox', label: '🔗 Кросс-бокс' },
];

const SIP_DEFAULTS = {
  sipServer: undefined,
  sipPort: 5060,
  extension: undefined,
  registrationStatus: 'registered',
  linesCount: 1,
};

export default function CardForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tags, setTags] = useState([]);
  const [cardType, setCardType] = useState('basic');
  const [initialData, setInitialData] = useState(null);

  useEffect(() => {
    loadTags();
  }, []);

  useEffect(() => {
    if (isEdit) {
      loadCard();
    }
  }, [id]);

  const loadTags = async () => {
    try {
      const data = await tagService.getAll();
      setTags(data);
    } catch (err) {
      console.error('Failed to load tags:', err);
    }
  };

  const loadCard = async () => {
    setLoading(true);
    try {
      const card = await cardService.getById(id);
      setInitialData(card);
      setCardType(card.type);

      const formData = {
        ...card,
        tagIds: card.tags?.map((tag) => tag.id) || [],
        customFields: Array.isArray(card.customFields) ? card.customFields : [],
        dhcpRanges: Array.isArray(card.dhcpRanges) ? card.dhcpRanges : [],
        apSsids: Array.isArray(card.apSsids) ? card.apSsids : [],
        ports: Array.isArray(card.ports)
          ? card.ports
          : (typeof card.ports === 'string' ? JSON.parse(card.ports) : []),
        sipLines: {
          ...SIP_DEFAULTS,
          ...(card.sipLines || {}),
          sipPort: card.sipLines?.sipPort ?? 5060,
          registrationStatus: card.sipLines?.registrationStatus || 'registered',
          linesCount: card.sipLines?.linesCount ?? 1,
        },
      };

      // excludedIps хранится массивом, в форме — строка через запятую.
      if (Array.isArray(card.excludedIps)) {
        formData.excludedIps = card.excludedIps.join(', ');
      } else if (!card.excludedIps) {
        formData.excludedIps = '';
      }

      form.setFieldsValue(formData);
    } catch (err) {
      message.error('Не удалось загрузить карточку');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleTypeChange = (type) => {
    setCardType(type);

    if (type === 'sip') {
      const sip = form.getFieldValue('sipLines') || {};
      form.setFieldsValue({
        sipLines: {
          ...SIP_DEFAULTS,
          ...sip,
          sipPort: sip.sipPort || 5060,
          registrationStatus: sip.registrationStatus || 'registered',
          linesCount: sip.linesCount || 1,
        },
      });
    }
  };

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      const payload = { ...values };

      // Исключённые IP: строка -> массив.
      if (typeof payload.excludedIps === 'string') {
        payload.excludedIps = payload.excludedIps
          .split(',')
          .map((ip) => ip.trim())
          .filter((ip) => ip.length > 0);
      }

      // SIP: значения по умолчанию и числовые типы.
      if (payload.type === 'sip') {
        const sip = payload.sipLines || {};
        payload.sipLines = {
          ...SIP_DEFAULTS,
          ...sip,
          sipPort: Number(sip.sipPort) || 5060,
          linesCount: Number(sip.linesCount) || 1,
          registrationStatus: sip.registrationStatus || 'registered',
        };
      }

      // Пользовательские поля: нормализуем числа.
      if (Array.isArray(payload.customFields)) {
        payload.customFields = payload.customFields.map((field) => ({
          ...field,
          maxLength: Number(field.maxLength) || 255,
          required: Boolean(field.required),
          type: field.type === 'checkbox' ? 'checkbox' : 'text',
        }));
      }

      // Убираем пустые значения верхнего уровня.
      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined) delete payload[key];
      });

      if (isEdit) {
        await cardService.update(id, payload);
        message.success('Карточка обновлена');
        navigate(`/cards/${id}`);
      } else {
        const newCard = await cardService.create(payload);
        message.success('Карточка создана');
        navigate(`/cards/${newCard.id}`);
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Ошибка сохранения';
      message.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const renderTypeFields = () => {
    switch (cardType) {
      case 'dhcp':
        return <DhcpFields cardType="dhcp" />;
      case 'dhcp_range':
        return <DhcpFields cardType="dhcp_range" />;
      case 'ap':
        return <ApFields />;
      case 'switch':
        return <SwitchFields />;
      case 'sip':
        return <SipFields />;
      case 'crossbox':
        return <CrossboxFields />;
      default:
        return (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Для базовой карточки дополнительных параметров нет"
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="centered-block">
        <Spin size="large" description="Загрузка карточки..." />
      </div>
    );
  }

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div className="page-header">
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
            Назад
          </Button>
          <Title level={3} style={{ margin: 0 }}>
            {isEdit ? 'Редактирование карточки' : 'Новая карточка'}
          </Title>
        </Space>
      </div>

      {isEdit && initialData && (
        <Alert
          title={`Карточка #${initialData.id}`}
          description={`Создана: ${new Date(initialData.createdAt).toLocaleString('ru-RU')} | Последнее изменение: ${new Date(initialData.updatedAt).toLocaleString('ru-RU')}`}
          type="info"
          showIcon
        />
      )}

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            type: 'basic',
            ports: [],
            dhcpRanges: [],
            apSsids: [],
            customFields: [],
            sipLines: SIP_DEFAULTS,
          }}
          scrollToFirstError
        >
          <Form.Item
            name="type"
            label="Тип карточки"
            rules={[{ required: true, message: 'Выберите тип' }]}
          >
            <Select
              size="large"
              options={CARD_TYPES}
              onChange={handleTypeChange}
              disabled={isEdit}
              style={{ maxWidth: 420 }}
            />
          </Form.Item>

          {isEdit && (
            <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
              Тип карточки нельзя изменить после создания
            </Text>
          )}

          <Divider />

          <Row gutter={[32, 8]} className="card-form-grid">
            <Col xs={24} lg={12}>
              <div className="card-form-section-title">Основные поля</div>
              <BasicFields tags={tags} cardType={cardType} />
            </Col>

            <Col xs={24} lg={12}>
              <div className="card-form-section-title">Параметры типа карточки</div>
              {renderTypeFields()}
            </Col>
          </Row>

          <Divider />

          <CustomFields form={form} />

          <Divider />
          <Space wrap>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={saving}
              size="large"
            >
              {isEdit ? 'Сохранить изменения' : 'Создать карточку'}
            </Button>
            <Button onClick={() => navigate(-1)} size="large">
              Отмена
            </Button>
          </Space>
        </Form>
      </Card>
    </Space>
  );
}

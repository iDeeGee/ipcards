import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form, Select, Button, Space, Card, Typography, Spin, message, Alert, Divider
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

const { Title, Text } = Typography;

const CARD_TYPES = [
  { value: 'basic', label: '📋 Базовая карточка' },
  { value: 'dhcp', label: '⚙️ DHCP-сервер' },
  { value: 'ap', label: '📡 Точка доступа' },
  { value: 'switch', label: '🔌 Коммутатор' },
  { value: 'sip', label: '📞 SIP-телефон' },
  { value: 'crossbox', label: '🔗 Кросс-бокс' },
];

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

  // load tag 
  useEffect(() => {
    loadTags();
  }, []);

  // load card edit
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
        tagIds: card.tags?.map((t) => t.id) || [],
      };

      // Для switch и crossbox — парсим ports
      if ((card.type === 'switch' || card.type === 'crossbox') && card.ports) {
        formData.ports = typeof card.ports === 'string' ? JSON.parse(card.ports) : card.ports;
      }

      // ДОБАВЛЕНО: Преобразуем excludedIps из массива в строку
      if (card.excludedIps && Array.isArray(card.excludedIps)) {
        formData.excludedIps = card.excludedIps.join(', ');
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
  };

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      const payload = { ...values };

      const tagIds = payload.tagIds;
      delete payload.tagIds;
      if (tagIds && tagIds.length > 0) {
        payload.tags = tagIds;
      }

      // ДОБАВЛЕНО: Преобразуем excludedIps из строки в массив
      if (payload.excludedIps && typeof payload.excludedIps === 'string') {
        payload.excludedIps = payload.excludedIps
          .split(',')
          .map(ip => ip.trim())
          .filter(ip => ip.length > 0);
      }

      // Для switch/crossbox — ports как массив
      if ((payload.type === 'switch' || payload.type === 'crossbox') && payload.ports) {
        // Оставляем как массив
      }

      // Убираем undefined-значения
      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined) delete payload[key];
      });

      if (isEdit) {
        await cardService.update(id, payload);
        message.success('Карточка обновлена');
      } else {
        const newCard = await cardService.create(payload);
        message.success('Карточка создана');
        navigate(`/cards/${newCard.id}`);
        return;
      }
      navigate(`/cards/${id}`);
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Ошибка сохранения';
      message.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  // render spec fields 
  const renderTypeFields = () => {
    switch (cardType) {
      case 'dhcp':
        return <DhcpFields />;
      case 'ap':
        return <ApFields />;
      case 'switch':
        return <SwitchFields />;
      case 'sip':
        return <SipFields />;
      case 'crossbox':
        return <CrossboxFields />;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" tip="Загрузка карточки..." />
      </div>
    );
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {/* Заголовок */}
      <Space>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(-1)}
        >
          Назад
        </Button>
        <Title level={3} style={{ margin: 0 }}>
          {isEdit ? 'Редактирование карточки' : 'Новая карточка'}
        </Title>
      </Space>

      {isEdit && initialData && (
        <Alert
          message={`Карточка #${initialData.id}`}
          description={`Создана: ${new Date(initialData.createdAt).toLocaleString('ru-RU')} | Последнее изменение: ${new Date(initialData.updatedAt).toLocaleString('ru-RU')}`}
          type="info"
          showIcon
        />
      )}

      {/* Форма */}
      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            type: 'basic',
            ports: [],
          }}
          scrollToFirstError
        >
          {/* Выбор типа карточки */}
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
              style={{ maxWidth: 400 }}
            />
          </Form.Item>

          {isEdit && (
            <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
              Тип карточки нельзя изменить после создания
            </Text>
          )}

          <Divider />

          {/* Общие поля */}
          <BasicFields tags={tags} />

          {/* Специфичные поля по типу */}
          {renderTypeFields()}

          {/* Кнопки */}
          <Divider />
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={saving}
              size="large"
            >
              {isEdit ? 'Сохранить изменения' : 'Создать карточку'}
            </Button>
            <Button
              onClick={() => navigate(-1)}
              size="large"
            >
              Отмена
            </Button>
          </Space>
        </Form>
      </Card>
    </Space>
  );
}
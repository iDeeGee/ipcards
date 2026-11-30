import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Card, Descriptions, Typography, Spin, Button, Space, Tag,
  Table, message, Popconfirm, Row, Col, Empty
} from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, CopyOutlined, DeleteOutlined,
  StarFilled, StarOutlined, ClusterOutlined
} from '@ant-design/icons';
import { cardService } from '../../services/cardService';
import CardHistory from './CardHistory';
import { getTagColor } from '../../utils/tagColors';

const { Title, Text } = Typography;

const CARD_TYPE_LABELS = {
  basic: '📋 Базовая карточка',
  dhcp: '⚙️ DHCP-сервер',
  dhcp_range: '📦 Диапазон DHCP',
  ap: '📡 Точка доступа',
  switch: '🔌 Коммутатор',
  sip: '📞 SIP-телефон',
  crossbox: '🔗 Кросс-бокс',
};

const CARD_TYPE_COLORS = {
  basic: 'default',
  dhcp: 'blue',
  dhcp_range: 'geekblue',
  ap: 'green',
  switch: 'purple',
  sip: 'orange',
  crossbox: 'cyan',
};

const REGISTRATION_LABELS = {
  registered: 'Зарегистрирован',
  unregistered: 'Не зарегистрирован',
  expired: 'Регистрация истекла',
  rejected: 'Отклонён',
};

export default function CardDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCard();
  }, [id]);

  const loadCard = async () => {
    setLoading(true);
    try {
      const data = await cardService.getById(id);
      setCard(data);
    } catch (err) {
      message.error('Не удалось загрузить карточку');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFavorite = async () => {
    try {
      await cardService.toggleFavorite(card.id);
      setCard((prev) => ({ ...prev, isFavorite: !prev.isFavorite }));
      message.success('Статус избранного обновлён');
    } catch (err) {
      message.error('Ошибка обновления');
    }
  };

  const handleCopy = async () => {
    try {
      const newCard = await cardService.copy(card.id);
      message.success(`Карточка скопирована (ID: ${newCard.id})`);
      navigate(`/cards/${newCard.id}`);
    } catch (err) {
      message.error('Не удалось скопировать');
    }
  };

  const handleDelete = async () => {
    try {
      await cardService.delete(card.id);
      message.success('Карточка удалена');
      navigate('/');
    } catch (err) {
      message.error('Не удалось удалить');
    }
  };

  if (loading) {
    return (
      <div className="centered-block">
        <Spin size="large" description="Загрузка карточки..." />
      </div>
    );
  }

  if (!card) {
    return <Empty description="Карточка не найдена" />;
  }

  const hasNetwork = !['crossbox', 'dhcp_range'].includes(card.type);
  const hasOwner = card.type !== 'dhcp_range';

  const portsColumns = [
    { title: '№ порта', dataIndex: 'portNumber', width: 80 },
    { title: 'IP', dataIndex: 'ip', render: (v) => v || '—' },
    { title: 'MAC', dataIndex: 'mac', render: (v) => v || '—' },
    { title: 'VLAN', dataIndex: 'vlan', render: (v) => v || '—' },
    { title: 'Статус', dataIndex: 'status', render: (v) => v || '—' },
    { title: 'Описание', dataIndex: 'description', render: (v) => v || '—' },
  ];

  const ssidsColumns = [
    { title: 'SSID', dataIndex: 'ssid' },
    { title: 'Шифрование', dataIndex: 'encryption', render: (v) => v || '—' },
    { title: 'Частота', dataIndex: 'frequency', render: (v) => v || '—' },
    { title: 'VLAN', dataIndex: 'vlan', render: (v) => v || '—' },
  ];

  const dhcpColumns = [
    { title: 'Начало', dataIndex: 'ipStart' },
    { title: 'Конец', dataIndex: 'ipEnd' },
    { title: 'Маска', dataIndex: 'mask' },
    { title: 'Шлюз', dataIndex: 'gateway', render: (v) => v || '—' },
    { title: 'DNS-сервер', dataIndex: 'dnsServer', render: (v) => v || '—' },
    {
      title: 'Аренда, сек',
      dataIndex: 'leaseTime',
      render: (v) => (v ? Number(v).toLocaleString('ru-RU') : '—'),
    },
  ];

  const customFields = Array.isArray(card.customFields) ? card.customFields : [];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <Card>
        <Row justify="space-between" align="middle" gutter={[12, 12]}>
          <Col xs={24} md={12}>
            <Space wrap>
              <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
                Назад
              </Button>
              <Title level={3} style={{ margin: 0 }}>
                Карточка #{card.id}
              </Title>
              <Tag color={CARD_TYPE_COLORS[card.type]}>
                {CARD_TYPE_LABELS[card.type] || card.type}
              </Tag>
            </Space>
          </Col>
          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Space wrap>
              <Button
                icon={card.isFavorite ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined />}
                onClick={handleToggleFavorite}
              >
                {card.isFavorite ? 'В избранном' : 'В избранное'}
              </Button>
              <Button
                icon={<EditOutlined />}
                type="primary"
                onClick={() => navigate(`/cards/${card.id}/edit`)}
              >
                Редактировать
              </Button>
              <Button icon={<CopyOutlined />} onClick={handleCopy}>
                Копировать
              </Button>
              <Popconfirm
                title="Удалить карточку?"
                description="Это действие нельзя отменить"
                onConfirm={handleDelete}
                okText="Удалить"
                cancelText="Отмена"
                okButtonProps={{ danger: true }}
              >
                <Button danger icon={<DeleteOutlined />}>
                  Удалить
                </Button>
              </Popconfirm>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card title="📋 Основная информация">
        <Descriptions bordered column={{ xs: 1, sm: 2, md: 3 }}>
          {hasOwner && (
            <Descriptions.Item label="Имя устройства">{card.dnsName || '—'}</Descriptions.Item>
          )}
          {hasNetwork && (
            <>
              <Descriptions.Item label="IP-адрес">
                <Text strong style={{ fontFamily: 'monospace' }}>{card.ip || '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Маска">
                <Text style={{ fontFamily: 'monospace' }}>{card.mask || '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="MAC-адрес">
                <Text style={{ fontFamily: 'monospace' }}>{card.mac || '—'}</Text>
              </Descriptions.Item>
            </>
          )}
          {hasOwner && (
            <>
              <Descriptions.Item label="Отдел">{card.department || '—'}</Descriptions.Item>
              <Descriptions.Item label="Местоположение">{card.location || '—'}</Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="Цветовая метка" span={hasOwner ? 1 : 2}>
            {card.color ? (
              <Space>
                <span className="color-dot" style={{ backgroundColor: card.color }} />
                <Text code>{card.color}</Text>
              </Space>
            ) : (
              '—'
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Избранное">
            {card.isFavorite ? (
              <Tag color="gold" icon={<StarFilled />}>Да</Tag>
            ) : (
              <Tag>Нет</Tag>
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Теги" span={3}>
            {card.tags && card.tags.length > 0 ? (
              <Space size={[0, 4]} wrap>
                {card.tags.map((tag) => (
                  <Tag key={tag.id} color={getTagColor(tag)}>{tag.name}</Tag>
                ))}
              </Space>
            ) : (
              <Text type="secondary">Нет тегов</Text>
            )}
          </Descriptions.Item>
          {customFields.length > 0 && (
            <Descriptions.Item label="Дополнительные поля" span={3}>
              <Space orientation="vertical" size={2}>
                {customFields.map((field, index) => (
                  <Text key={field.key || index}>
                    <Text type="secondary">{field.label}: </Text>
                    {field.type === 'checkbox'
                      ? (field.value ? 'Да' : 'Нет')
                      : (field.value || '—')}
                  </Text>
                ))}
              </Space>
            </Descriptions.Item>
          )}
          <Descriptions.Item label="Комментарий" span={3}>
            {card.comment || <Text type="secondary">Нет комментария</Text>}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {(card.type === 'dhcp' || card.type === 'dhcp_range') && card.dhcpRanges && card.dhcpRanges.length > 0 && (
        <Card title="⚙️ DHCP-диапазоны">
          <Table
            columns={dhcpColumns}
            dataSource={card.dhcpRanges}
            rowKey="id"
            pagination={false}
            size="small"
            scroll={{ x: 700 }}
          />
        </Card>
      )}

      {card.type === 'ap' && card.apSsids && card.apSsids.length > 0 && (
        <Card title="📡 SSID (точки доступа)">
          <Table
            columns={ssidsColumns}
            dataSource={card.apSsids}
            rowKey="id"
            pagination={false}
            size="small"
            scroll={{ x: 500 }}
          />
        </Card>
      )}

      {(card.type === 'switch' || card.type === 'crossbox') && card.ports && card.ports.length > 0 && (
        <Card
          title={
            <Space>
              <ClusterOutlined />
              <span>Порты ({card.ports.length})</span>
            </Space>
          }
        >
          <Table
            columns={portsColumns}
            dataSource={card.ports}
            rowKey="id"
            pagination={card.ports.length > 10 ? { pageSize: 10 } : false}
            size="small"
            scroll={{ x: 650 }}
          />
        </Card>
      )}

      {card.type === 'sip' && card.sipLines && (
        <Card title="📞 Параметры SIP">
          <Descriptions bordered column={{ xs: 1, sm: 2 }}>
            <Descriptions.Item label="SIP-сервер">
              <Text style={{ fontFamily: 'monospace' }}>{card.sipLines.sipServer || '—'}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="SIP-порт">
              <Text style={{ fontFamily: 'monospace' }}>{card.sipLines.sipPort || 5060}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Внутренний номер">
              <Text style={{ fontFamily: 'monospace' }}>{card.sipLines.extension || '—'}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Статус регистрации">
              <Tag color={card.sipLines.registrationStatus === 'registered' ? 'green' : 'orange'}>
                {REGISTRATION_LABELS[card.sipLines.registrationStatus] || card.sipLines.registrationStatus || '—'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Количество линий">
              <Text strong>{card.sipLines.linesCount || 1}</Text>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title="ℹ️ Мета-информация" size="small">
        <Descriptions size="small" column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="Создано">
            {new Date(card.createdAt).toLocaleString('ru-RU')}
          </Descriptions.Item>
          <Descriptions.Item label="Обновлено">
            {new Date(card.updatedAt).toLocaleString('ru-RU')}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <CardHistory cardId={card.id} />
    </Space>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Card, Descriptions, Typography, Spin, Button, Space, Tag,
  Table, message, Popconfirm, Row, Col, Divider, Empty
} from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, CopyOutlined, DeleteOutlined,
  StarFilled, StarOutlined, ClusterOutlined
} from '@ant-design/icons';
import { cardService } from '../../services/cardService';
import CardHistory from './CardHistory';

const { Title, Text } = Typography;

// mapping type cards
const CARD_TYPE_LABELS = {
  basic: '📋 Базовая карточка',
  dhcp: '⚙️ DHCP-сервер',
  ap: '📡 Точка доступа',
  switch: '🔌 Коммутатор',
  sip: '📞 SIP-телефон',
  crossbox: '🔗 Кросс-бокс',
};

const CARD_TYPE_COLORS = {
  basic: 'default',
  dhcp: 'blue',
  ap: 'green',
  switch: 'purple',
  sip: 'orange',
  crossbox: 'cyan',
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
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" tip="Загрузка карточки..." />
      </div>
    );
  }

  if (!card) {
    return <Empty description="Карточка не найдена" />;
  }

  // table ports switch/crossbox
  const portsColumns = [
    { title: '№ порта', dataIndex: 'portNumber', width: 80 },
    { title: 'IP', dataIndex: 'ip', render: (v) => v || '—' },
    { title: 'MAC', dataIndex: 'mac', render: (v) => v || '—' },
    { title: 'VLAN', dataIndex: 'vlan', render: (v) => v || '—' },
    { title: 'Статус', dataIndex: 'status', render: (v) => v || '—' },
    { title: 'Описание', dataIndex: 'description', render: (v) => v || '—' },
  ];

  // table SSID (AP)
  const ssidsColumns = [
    { title: 'SSID', dataIndex: 'ssid' },
    { title: 'Шифрование', dataIndex: 'encryption', render: (v) => v || '—' },
    { title: 'Частота', dataIndex: 'frequency', render: (v) => v || '—' },
    { title: 'VLAN', dataIndex: 'vlan', render: (v) => v || '—' },
  ];

  // table dhcp
  const dhcpColumns = [
    { title: 'Начало', dataIndex: 'ipStart' },
    { title: 'Конец', dataIndex: 'ipEnd' },
    { title: 'Маска', dataIndex: 'mask' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {/* Заголовок с кнопками действий */}
      <Card>
        <Row justify="space-between" align="middle">
          <Col>
            <Space>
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
          <Col>
            <Space>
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

      {/* Основная информация */}
      <Card title="📋 Основная информация">
        <Descriptions bordered column={{ xs: 1, sm: 2, md: 3 }}>
          <Descriptions.Item label="IP-адрес">
            <Text strong style={{ fontFamily: 'monospace' }}>
              {card.ip || '—'}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="Маска">
            <Text style={{ fontFamily: 'monospace' }}>
              {card.mask || '—'}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="MAC-адрес">
            <Text style={{ fontFamily: 'monospace' }}>
              {card.mac || '—'}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="DNS-имя">{card.dnsName || '—'}</Descriptions.Item>
          <Descriptions.Item label="Отдел">{card.department || '—'}</Descriptions.Item>
          <Descriptions.Item label="Местоположение">{card.location || '—'}</Descriptions.Item>
          <Descriptions.Item label="Цветовая метка" span={2}>
            {card.color ? (
              <Space>
                <span
                  className="color-dot"
                  style={{ backgroundColor: card.color }}
                />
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
                  <Tag key={tag.id} color="processing">
                    {tag.name}
                  </Tag>
                ))}
              </Space>
            ) : (
              <Text type="secondary">Нет тегов</Text>
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Комментарий" span={3}>
            {card.comment || <Text type="secondary">Нет комментария</Text>}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Специфичные поля по типу */}
      {card.type === 'dhcp' && card.dhcpRanges && card.dhcpRanges.length > 0 && (
        <Card title="⚙️ DHCP-диапазоны">
          <Table
            columns={dhcpColumns}
            dataSource={card.dhcpRanges}
            rowKey="id"
            pagination={false}
            size="small"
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
          />
        </Card>
      )}

      {card.type === 'sip' && card.sipLines && (
        <Card title="📞 SIP-линии">
          <Descriptions bordered column={1}>
            <Descriptions.Item label="Количество линий">
              <Text strong style={{ fontSize: 18 }}>{card.sipLines.linesCount}</Text>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {/* Мета-информация */}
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

      {/* История изменений */}
      <CardHistory cardId={card.id} />
    </Space>
  );
}
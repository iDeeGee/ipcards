import { useState, useEffect } from 'react';
import { Card, Timeline, Typography, Tag, Spin, Empty, Pagination, message, Space } from 'antd';
import { HistoryOutlined, UserOutlined, EditOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { cardService } from '../../services/cardService';

const { Text, Title } = Typography;

// mapping actions 
const ACTION_CONFIG = {
  create: { icon: <PlusOutlined />, color: 'green', label: 'Создание' },
  update: { icon: <EditOutlined />, color: 'blue', label: 'Изменение' },
  delete: { icon: <DeleteOutlined />, color: 'red', label: 'Удаление' },
  copy: { icon: <EditOutlined />, color: 'purple', label: 'Копирование' },
  favorite: { icon: <EditOutlined />, color: 'gold', label: 'Избранное' },
};

// mapping name fields
const FIELD_LABELS = {
  ip: 'IP-адрес',
  mask: 'Маска',
  mac: 'MAC-адрес',
  dnsName: 'Имя устройства',
  department: 'Отдел',
  location: 'Местоположение',
  comment: 'Комментарий',
  color: 'Цвет',
  isFavorite: 'Избранное',
  type: 'Тип',
  secondaryIps: 'Вторичные IP',
  excludedIps: 'Исключённые IP',
  customFields: 'Дополнительные поля',
};

export default function CardHistory({ cardId }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    if (cardId) {
      loadHistory();
    }
  }, [cardId, pagination.current, pagination.pageSize]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const response = await cardService.getHistory(cardId, {
        page: pagination.current,
        limit: pagination.pageSize,
      });
      setHistory(response.data);
      setPagination((prev) => ({
        ...prev,
        total: response.pagination.total,
      }));
    } catch (err) {
      console.error('Failed to load history:', err);
      message.error('Не удалось загрузить историю');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderChangedFields = (changedFields) => {
    if (!changedFields || changedFields.length === 0) {
      return <Text type="secondary">Нет изменений</Text>;
    }
    return (
      <div>
        <Text type="secondary">Изменённые поля: </Text>
        {changedFields.map((field) => (
          <Tag key={field} color="processing">
            {FIELD_LABELS[field] || field}
          </Tag>
        ))}
      </div>
    );
  };

  if (loading && history.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      title={
        <Space>
          <HistoryOutlined />
          <span>История изменений</span>
        </Space>
      }
    >
      {history.length === 0 ? (
        <Empty description="История изменений пуста" />
      ) : (
        <>
          <Timeline
            items={history.map((item) => {
              const config = ACTION_CONFIG[item.action] || ACTION_CONFIG.update;
              return {
                color: config.color,
                dot: config.icon,
                children: (
                  <div>
                    <div style={{ marginBottom: 4 }}>
                      <Text strong>{config.label}</Text>
                      <Text type="secondary" style={{ marginLeft: 8 }}>
                        {formatDate(item.createdAt)}
                      </Text>
                    </div>
                    <div style={{ marginBottom: 4 }}>
                      <UserOutlined style={{ marginRight: 4 }} />
                      <Text>{item.username || 'Неизвестный пользователь'}</Text>
                    </div>
                    {item.changedFields && renderChangedFields(item.changedFields)}
                  </div>
                ),
              };
            })}
          />
          {pagination.total > pagination.pageSize && (
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <Pagination
                current={pagination.current}
                pageSize={pagination.pageSize}
                total={pagination.total}
                onChange={(page, pageSize) => {
                  setPagination((prev) => ({
                    ...prev,
                    current: page,
                    pageSize: pageSize,
                  }));
                }}
                showSizeChanger
                pageSizeOptions={['10', '20', '50']}
                showTotal={(total, range) => `${range[0]}–${range[1]} из ${total}`}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
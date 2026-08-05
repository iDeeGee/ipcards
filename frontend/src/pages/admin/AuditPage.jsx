import { useState, useEffect } from 'react';
import {
  Card, Table, Typography, Space, Tag, DatePicker, Select,
  Button, Row, Col, message
} from 'antd';
import {
  ReloadOutlined, FilterOutlined, UserOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined, LoginOutlined,
  ExportOutlined, ImportOutlined, DatabaseOutlined
} from '@ant-design/icons';
import { auditService } from '../../services/auditService';
import { userService } from '../../services/userService';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

// mapping icon adn color
const ACTION_CONFIG = {
  create: { icon: <PlusOutlined />, color: 'green', label: 'Создание' },
  update: { icon: <EditOutlined />, color: 'blue', label: 'Изменение' },
  delete: { icon: <DeleteOutlined />, color: 'red', label: 'Удаление' },
  login: { icon: <LoginOutlined />, color: 'purple', label: 'Вход' },
  import: { icon: <ImportOutlined />, color: 'cyan', label: 'Импорт' },
  export: { icon: <ExportOutlined />, color: 'orange', label: 'Экспорт' },
  backup: { icon: <DatabaseOutlined />, color: 'gold', label: 'Бэкап' },
  delete_backup: { icon: <DeleteOutlined />, color: 'red', label: 'Удаление бэкапа' },
  favorite: { icon: <EditOutlined />, color: 'gold', label: 'Избранное' },
  copy: { icon: <PlusOutlined />, color: 'purple', label: 'Копирование' },
};

const ENTITY_LABELS = {
  card: 'Карточка',
  user: 'Пользователь',
  tag: 'Тег',
  system: 'Система',
};

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [filters, setFilters] = useState({
    userId: undefined,
    action: undefined,
    entityType: undefined,
    dateRange: null,
  });

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    loadLogs();
  }, [pagination.current, pagination.pageSize, filters]);

  const loadUsers = async () => {
    try {
      const data = await userService.getAll();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  };

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
      };
      if (filters.userId) params.userId = filters.userId;
      if (filters.action) params.action = filters.action;
      if (filters.entityType) params.entityType = filters.entityType;
      if (filters.dateRange && filters.dateRange.length === 2) {
        params.dateFrom = filters.dateRange[0].toISOString();
        params.dateTo = filters.dateRange[1].toISOString();
      }

      const response = await auditService.getLogs(params);
      setLogs(response.data);
      setPagination((prev) => ({
        ...prev,
        total: response.pagination.total,
      }));
    } catch (err) {
      console.error('Failed to load logs:', err);
      message.error('Не удалось загрузить журнал');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleResetFilters = () => {
    setFilters({
      userId: undefined,
      action: undefined,
      entityType: undefined,
      dateRange: null,
    });
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const columns = [
    {
      title: 'Дата/Время',
      dataIndex: 'createdAt',
      width: 180,
      render: (date) => new Date(date).toLocaleString('ru-RU'),
    },
    {
      title: 'Пользователь',
      dataIndex: 'username',
      width: 150,
      render: (username) => (
        <Space>
          <UserOutlined />
          <Text>{username || 'Система'}</Text>
        </Space>
      ),
    },
    {
      title: 'Действие',
      dataIndex: 'action',
      width: 150,
      render: (action) => {
        const config = ACTION_CONFIG[action] || { icon: null, color: 'default', label: action };
        return (
          <Tag icon={config.icon} color={config.color}>
            {config.label}
          </Tag>
        );
      },
    },
    {
      title: 'Сущность',
      dataIndex: 'entityType',
      width: 130,
      render: (type) => type ? (
        <Tag>{ENTITY_LABELS[type] || type}</Tag>
      ) : '—',
    },
    {
      title: 'ID сущности',
      dataIndex: 'entityId',
      width: 100,
      render: (id) => id ? <Text code>#{id}</Text> : '—',
    },
    {
      title: 'Детали',
      key: 'details',
      render: (_, record) => {
        const hasOld = record.oldValue && Object.keys(record.oldValue).length > 0;
        const hasNew = record.newValue && Object.keys(record.newValue).length > 0;
        if (!hasOld && !hasNew) return <Text type="secondary">—</Text>;
        return (
          <Space direction="vertical" size={0}>
            {hasOld && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Было: {JSON.stringify(record.oldValue).substring(0, 80)}...
              </Text>
            )}
            {hasNew && (
              <Text style={{ fontSize: 12 }}>
                Стало: {JSON.stringify(record.newValue).substring(0, 80)}...
              </Text>
            )}
          </Space>
        );
      },
    },
  ];

  // actions filter
  const availableActions = Object.keys(ACTION_CONFIG).map((key) => ({
    value: key,
    label: ACTION_CONFIG[key].label,
  }));

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Card>
          <Space justify="space-between" style={{ width: '100%', display: 'flex' }}>
            <Title level={3} style={{ margin: 0 }}>
              Журнал аудита
            </Title>
            <Button icon={<ReloadOutlined />} onClick={loadLogs} loading={loading}>
              Обновить
            </Button>
          </Space>
        </Card>

        {/* Фильтры */}
        <Card size="small">
          <Row gutter={[16, 16]} align="middle">
            <Col>
              <Text type="secondary">
                <FilterOutlined /> Фильтры:
              </Text>
            </Col>
            <Col>
              <Select
                placeholder="Пользователь"
                allowClear
                style={{ width: 180 }}
                value={filters.userId}
                onChange={(value) => handleFilterChange('userId', value)}
                options={users.map((u) => ({ value: u.id, label: u.username }))}
              />
            </Col>
            <Col>
              <Select
                placeholder="Действие"
                allowClear
                style={{ width: 180 }}
                value={filters.action}
                onChange={(value) => handleFilterChange('action', value)}
                options={availableActions}
              />
            </Col>
            <Col>
              <Select
                placeholder="Тип сущности"
                allowClear
                style={{ width: 180 }}
                value={filters.entityType}
                onChange={(value) => handleFilterChange('entityType', value)}
                options={Object.entries(ENTITY_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </Col>
            <Col>
              <RangePicker
                showTime
                value={filters.dateRange}
                onChange={(dates) => handleFilterChange('dateRange', dates)}
              />
            </Col>
            <Col>
              <Button onClick={handleResetFilters}>Сбросить</Button>
            </Col>
          </Row>
        </Card>

        {/* Таблица */}
        <Card>
          <Table
            columns={columns}
            dataSource={logs}
            rowKey="id"
            loading={loading}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}–${range[1]} из ${total} записей`,
              pageSizeOptions: ['10', '20', '50', '100'],
              onChange: (page, pageSize) => {
                setPagination((prev) => ({
                  ...prev,
                  current: page,
                  pageSize: pageSize,
                }));
              },
            }}
            scroll={{ x: 1000 }}
            size="middle"
          />
        </Card>
      </Space>
    </>
  );
}
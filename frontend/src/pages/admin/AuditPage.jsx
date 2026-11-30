import { useState, useEffect } from 'react';
import {
  Card, Table, Typography, Space, Tag, DatePicker, Select,
  Button, Row, Col, message, InputNumber, Switch, Modal, Radio, Alert
} from 'antd';
import {
  ReloadOutlined, FilterOutlined, UserOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined, LoginOutlined,
  ExportOutlined, ImportOutlined, DatabaseOutlined,
  ClearOutlined, ClockCircleOutlined, SaveOutlined
} from '@ant-design/icons';
import { auditService } from '../../services/auditService';
import { userService } from '../../services/userService';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const ACTION_CONFIG = {
  create: { icon: <PlusOutlined />, color: 'green', label: 'Создание' },
  update: { icon: <EditOutlined />, color: 'blue', label: 'Изменение' },
  delete: { icon: <DeleteOutlined />, color: 'red', label: 'Удаление' },
  login: { icon: <LoginOutlined />, color: 'purple', label: 'Вход' },
  import: { icon: <ImportOutlined />, color: 'cyan', label: 'Импорт' },
  export: { icon: <ExportOutlined />, color: 'orange', label: 'Экспорт' },
  backup: { icon: <DatabaseOutlined />, color: 'gold', label: 'Бэкап' },
  delete_backup: { icon: <DeleteOutlined />, color: 'red', label: 'Удаление бэкапа' },
  restore_backup: { icon: <DatabaseOutlined />, color: 'volcano', label: 'Восстановление бэкапа' },
  update_backup_schedule: { icon: <ClockCircleOutlined />, color: 'gold', label: 'Расписание бэкапов' },
  delete_audit: { icon: <ClearOutlined />, color: 'red', label: 'Очистка аудита' },
  update_audit_retention: { icon: <ClockCircleOutlined />, color: 'blue', label: 'Автоочистка аудита' },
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

  const [retention, setRetention] = useState(null);
  const [retentionEnabled, setRetentionEnabled] = useState(true);
  const [retentionDays, setRetentionDays] = useState(90);
  const [retentionSaving, setRetentionSaving] = useState(false);

  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleanupMode, setCleanupMode] = useState('older');
  const [cleanupDays, setCleanupDays] = useState(90);
  const [cleanupLoading, setCleanupLoading] = useState(false);

  useEffect(() => {
    loadUsers();
    loadRetention();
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

  const loadRetention = async () => {
    try {
      const data = await auditService.getRetention();
      setRetention(data);
      setRetentionEnabled(Boolean(data.enabled));
      setRetentionDays(data.days || 90);
    } catch (err) {
      console.error('Failed to load audit retention:', err);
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

  const handleSaveRetention = async () => {
    setRetentionSaving(true);
    try {
      const data = await auditService.updateRetention({
        enabled: retentionEnabled,
        days: retentionDays,
      });
      setRetention(data);
      message.success('Настройки автоочистки сохранены');
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось сохранить настройки';
      message.error(errorMsg);
    } finally {
      setRetentionSaving(false);
    }
  };

  const handleCleanup = async () => {
    setCleanupLoading(true);
    try {
      const result = await auditService.deleteLogs(
        cleanupMode === 'all'
          ? { all: true }
          : { olderThanDays: cleanupDays }
      );
      message.success(`Удалено записей: ${result.deleted}`);
      setCleanupOpen(false);
      setPagination((prev) => ({ ...prev, current: 1 }));
      loadLogs();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось очистить журнал';
      message.error(errorMsg);
    } finally {
      setCleanupLoading(false);
    }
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
      width: 170,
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
      responsive: ['sm'],
      render: (type) => (type ? <Tag>{ENTITY_LABELS[type] || type}</Tag> : '—'),
    },
    {
      title: 'ID',
      dataIndex: 'entityId',
      width: 90,
      responsive: ['md'],
      render: (id) => (id ? <Text code>#{id}</Text> : '—'),
    },
    {
      title: 'Детали',
      key: 'details',
      render: (_, record) => {
        const hasOld = record.oldValue && Object.keys(record.oldValue).length > 0;
        const hasNew = record.newValue && Object.keys(record.newValue).length > 0;
        if (!hasOld && !hasNew) return <Text type="secondary">—</Text>;
        return (
          <Space orientation="vertical" size={0}>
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

  const availableActions = Object.keys(ACTION_CONFIG).map((key) => ({
    value: key,
    label: ACTION_CONFIG[key].label,
  }));

  return (
    <>
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <div className="page-header">
          <Title level={3} style={{ margin: 0 }}>
            Журнал аудита
          </Title>
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={loadLogs} loading={loading}>
              Обновить
            </Button>
            <Button
              danger
              icon={<ClearOutlined />}
              onClick={() => setCleanupOpen(true)}
            >
              Очистить журнал
            </Button>
          </Space>
        </div>

        <Card
          size="small"
          title={<Space><ClockCircleOutlined /><span>Автоматическая очистка</span></Space>}
          extra={retention?.nextRun && (
            <Text type="secondary">
              Следующий запуск: {new Date(retention.nextRun).toLocaleString('ru-RU')}
            </Text>
          )}
        >
          <Space wrap align="center" size="middle">
            <Space>
              <Switch
                checked={retentionEnabled}
                onChange={setRetentionEnabled}
                checkedChildren="Включено"
                unCheckedChildren="Выключено"
              />
              <Text>Удалять логи старше</Text>
            </Space>
            <InputNumber
              min={1}
              max={3650}
              value={retentionDays}
              onChange={(value) => setRetentionDays(value || 1)}
              disabled={!retentionEnabled}
              addonAfter="дней"
              style={{ width: 160 }}
            />
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSaveRetention}
              loading={retentionSaving}
            >
              Сохранить
            </Button>
          </Space>
          <Alert
            style={{ marginTop: 12 }}
            title={retention?.active ? 'Автоочистка активна' : 'Автоочистка выключена'}
            description={
              retention?.active
                ? `Проверка выполняется ежедневно в 03:10. Удаляются записи старше ${retention.days} дн.`
                : 'Старые записи не удаляются автоматически. Их можно удалить вручную кнопкой «Очистить журнал».'
            }
            type={retention?.active ? 'success' : 'warning'}
            showIcon
          />
        </Card>

        <Card size="small">
          <Row gutter={[12, 12]} align="middle">
            <Col>
              <Text type="secondary">
                <FilterOutlined /> Фильтры:
              </Text>
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Select
                placeholder="Пользователь"
                allowClear
                style={{ width: '100%' }}
                value={filters.userId}
                onChange={(value) => handleFilterChange('userId', value)}
                options={users.map((user) => ({ value: user.id, label: user.username }))}
              />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Select
                placeholder="Действие"
                allowClear
                style={{ width: '100%' }}
                value={filters.action}
                onChange={(value) => handleFilterChange('action', value)}
                options={availableActions}
              />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Select
                placeholder="Тип сущности"
                allowClear
                style={{ width: '100%' }}
                value={filters.entityType}
                onChange={(value) => handleFilterChange('entityType', value)}
                options={Object.entries(ENTITY_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </Col>
            <Col xs={24} sm={12} md={6}>
              <RangePicker
                showTime
                style={{ width: '100%' }}
                value={filters.dateRange}
                onChange={(dates) => handleFilterChange('dateRange', dates)}
              />
            </Col>
            <Col>
              <Button onClick={handleResetFilters}>Сбросить</Button>
            </Col>
          </Row>
        </Card>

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
                  pageSize,
                }));
              },
            }}
            scroll={{ x: 'max-content' }}
            size="middle"
          />
        </Card>
      </Space>

      <Modal
        title="Очистка журнала аудита"
        open={cleanupOpen}
        onCancel={() => setCleanupOpen(false)}
        onOk={handleCleanup}
        okText="Удалить"
        okButtonProps={{ danger: true }}
        cancelText="Отмена"
        confirmLoading={cleanupLoading}
      >
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Radio.Group value={cleanupMode} onChange={(event) => setCleanupMode(event.target.value)}>
            <Space orientation="vertical">
              <Radio value="older">Удалить записи старше указанного количества дней</Radio>
              <Radio value="all">Удалить все записи журнала</Radio>
            </Space>
          </Radio.Group>

          {cleanupMode === 'older' && (
            <Space>
              <Text>Старше</Text>
              <InputNumber
                min={1}
                max={3650}
                value={cleanupDays}
                onChange={(value) => setCleanupDays(value || 1)}
                addonAfter="дней"
                style={{ width: 160 }}
              />
            </Space>
          )}

          <Alert
            title="Действие необратимо"
            description={
              cleanupMode === 'all'
                ? 'Все записи журнала аудита будут удалены.'
                : `Будут удалены записи старше ${cleanupDays} дн.`
            }
            type="warning"
            showIcon
          />
        </Space>
      </Modal>
    </>
  );
}

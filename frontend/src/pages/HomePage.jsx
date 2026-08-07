import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Table, Button, Space, Input, Select, Tag, Tooltip,
  message, Popconfirm, Typography, Row, Col, Badge, Switch
} from 'antd';
import {
  PlusOutlined, SearchOutlined, StarOutlined, StarFilled,
  CopyOutlined, DeleteOutlined, EditOutlined, EyeOutlined,
  DownloadOutlined, UploadOutlined, FilterOutlined, ReloadOutlined
} from '@ant-design/icons';
import { cardService } from '../services/cardService';
import { tagService } from '../services/tagService';
import ImportModal from '../components/cards/ImportModal';

const { Title, Text } = Typography;
const { Search } = Input;

// mapping type cards view
const CARD_TYPE_LABELS = {
  basic: 'Базовая',
  dhcp: 'DHCP',
  ap: 'Точка доступа',
  switch: 'Коммутатор',
  sip: 'SIP',
  crossbox: 'Кросс-бокс',
};

const CARD_TYPE_COLORS = {
  basic: 'default',
  dhcp: 'blue',
  ap: 'green',
  switch: 'purple',
  sip: 'orange',
  crossbox: 'cyan',
};

export default function HomePage() {
  const navigate = useNavigate();

  // data status
  const [cards, setCards] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });

  // filter status
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    department: undefined,
    location: undefined,
    type: undefined,
    tagIds: [],
    favorite: false,
  });

  // modal window import
  const [importModalOpen, setImportModalOpen] = useState(false);

  // tag
  useEffect(() => {
    loadTags();
  }, []);

  // load cards
  useEffect(() => {
    loadCards();
  }, [pagination.current, pagination.pageSize, filters, search]);

  const loadTags = async () => {
    try {
      const data = await tagService.getAll();
      setTags(data);
    } catch (err) {
      console.error('Failed to load tags:', err);
    }
  };

  const loadCards = async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
      };

      if (search.trim()) params.search = search.trim();
      if (filters.department) params.department = filters.department;
      if (filters.location) params.location = filters.location;
      if (filters.type) params.type = filters.type;
      if (filters.tagIds.length > 0) params.tagIds = filters.tagIds;
      if (filters.favorite) params.favorite = 'true';

      const response = await cardService.getAll(params);
      setCards(response.data);
      setPagination((prev) => ({
        ...prev,
        total: response.pagination.total,
      }));
    } catch (err) {
      console.error('Failed to load cards:', err);
      message.error('Не удалось загрузить карточки');
    } finally {
      setLoading(false);
    }
  };

  // action handlers
  const handleSearch = useCallback((value) => {
    setSearch(value);
    setPagination((prev) => ({ ...prev, current: 1 }));
  }, []);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleResetFilters = () => {
    setSearch('');
    setFilters({
      department: undefined,
      location: undefined,
      type: undefined,
      tagIds: [],
      favorite: false,
    });
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleToggleFavorite = async (cardId) => {
    try {
      await cardService.toggleFavorite(cardId);
      setCards((prev) =>
        prev.map((c) =>
          c.id === cardId ? { ...c, isFavorite: !c.isFavorite } : c
        )
      );
      message.success('Статус избранного обновлён');
    } catch (err) {
      message.error('Не удалось обновить статус');
    }
  };

  const handleCopy = async (cardId) => {
    try {
      const newCard = await cardService.copy(cardId);
      message.success(`Карточка скопирована (ID: ${newCard.id})`);
      loadCards();
    } catch (err) {
      message.error('Не удалось скопировать карточку');
    }
  };

  const handleDelete = async (cardId) => {
    try {
      await cardService.delete(cardId);
      message.success('Карточка удалена');
      loadCards();
    } catch (err) {
      message.error('Не удалось удалить карточку');
    }
  };

  const handleExport = async (format) => {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      if (filters.department) params.append('department', filters.department);
      if (filters.location) params.append('location', filters.location);
      if (filters.type) params.append('type', filters.type);
      if (filters.favorite) params.append('favorite', 'true');

      const token = localStorage.getItem('token');
      const response = await fetch(`/api/cards/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ipcards_export.${format === 'xlsx' ? 'xlsx' : format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      message.success('Экспорт завершён');
    } catch (err) {
      message.error('Не удалось экспортировать данные');
    }
  };

  // unique filter
  const departments = [...new Set(cards.map((c) => c.department).filter(Boolean))];
  const locations = [...new Set(cards.map((c) => c.location).filter(Boolean))];

  // columns table
  const columns = [
    {
      title: '',
      dataIndex: 'isFavorite',
      width: 40,
      render: (isFavorite, record) => (
        <Tooltip title={isFavorite ? 'Убрать из избранного' : 'В избранное'}>
          <Button
            type="text"
            size="small"
            icon={
              isFavorite ? (
                <StarFilled style={{ color: '#faad14' }} />
              ) : (
                <StarOutlined />
              )
            }
            onClick={() => handleToggleFavorite(record.id)}
          />
        </Tooltip>
      ),
    },
    {
      title: 'Цвет',
      dataIndex: 'color',
      width: 50,
      render: (color) =>
        color ? (
          <span
            className="color-dot"
            style={{ backgroundColor: color }}
            title={color}
          />
        ) : (
          <span style={{ color: '#d9d9d9' }}>—</span>
        ),
    },
    {
      title: 'Тип',
      dataIndex: 'type',
      width: 120,
      render: (type) => (
        <Tag color={CARD_TYPE_COLORS[type] || 'default'}>
          {CARD_TYPE_LABELS[type] || type}
        </Tag>
      ),
    },
    {
      title: 'IP',
      dataIndex: 'ip',
      width: 140,
      render: (ip) => (
        <Text strong style={{ fontFamily: 'monospace' }}>
          {ip || '—'}
        </Text>
      ),
    },
    {
      title: 'MAC',
      dataIndex: 'mac',
      width: 150,
      render: (mac) => (
        <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>
          {mac || '—'}
        </Text>
      ),
    },
    {
      title: 'DNS имя',
      dataIndex: 'dnsName',
      width: 180,
      ellipsis: true,
      render: (dnsName) => dnsName || '—',
    },
    {
      title: 'Отдел',
      dataIndex: 'department',
      width: 120,
      ellipsis: true,
      render: (department) => department || '—',
    },
    {
      title: 'Местоположение',
      dataIndex: 'location',
      width: 150,
      ellipsis: true,
      render: (location) => location || '—',
    },
    {
      title: 'Теги',
      dataIndex: 'tags',
      width: 200,
      render: (tags) =>
        tags && tags.length > 0 ? (
          <Space size={[0, 4]} wrap>
            {tags.map((tag) => (
              <Tag key={tag.id} color="processing">
                {tag.name}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Просмотр">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/cards/${record.id}`)}
            />
          </Tooltip>
          <Tooltip title="Редактировать">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/cards/${record.id}/edit`)}
            />
          </Tooltip>
          <Tooltip title="Копировать">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => handleCopy(record.id)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить карточку?"
            description="Это действие нельзя отменить"
            onConfirm={() => handleDelete(record.id)}
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Удалить">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {/* Заголовок и основные действия */}
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={3} style={{ margin: 0 }}>
              Карточки оборудования
            </Title>
          </Col>
          <Col>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={loadCards}
                loading={loading}
              >
                Обновить
              </Button>
              <Button
                icon={<UploadOutlined />}
                onClick={() => setImportModalOpen(true)}
              >
                Импорт
              </Button>
              <Button
                icon={<DownloadOutlined />}
                onClick={() => handleExport('xlsx')}
              >
                Экспорт XLSX
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate('/cards/new')}
              >
                Создать
              </Button>
            </Space>
          </Col>
        </Row>

        {/* Панель поиска и фильтров */}
        <Card size="small">
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {/* Поиск */}
            <Search
              placeholder="Поиск по IP, MAC, DNS, комментарию..."
              allowClear
              enterButton={<><SearchOutlined /> Найти</>}
              size="large"
              onSearch={handleSearch}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {/* Фильтры */}
            <Row gutter={[16, 16]} align="middle">
              <Col>
                <Text type="secondary">
                  <FilterOutlined /> Фильтры:
                </Text>
              </Col>
              <Col>
                <Select
                  placeholder="Тип"
                  allowClear
                  style={{ width: 160 }}
                  value={filters.type}
                  onChange={(value) => handleFilterChange('type', value)}
                  options={Object.entries(CARD_TYPE_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                />
              </Col>
              <Col>
                <Select
                  placeholder="Отдел"
                  allowClear
                  showSearch
                  style={{ width: 160 }}
                  value={filters.department}
                  onChange={(value) => handleFilterChange('department', value)}
                  options={departments.map((d) => ({ value: d, label: d }))}
                />
              </Col>
              <Col>
                <Select
                  placeholder="Местоположение"
                  allowClear
                  showSearch
                  style={{ width: 180 }}
                  value={filters.location}
                  onChange={(value) => handleFilterChange('location', value)}
                  options={locations.map((l) => ({ value: l, label: l }))}
                />
              </Col>
              <Col>
                <Select
                  mode="multiple"
                  placeholder="Теги"
                  allowClear
                  style={{ minWidth: 200 }}
                  value={filters.tagIds}
                  onChange={(value) => handleFilterChange('tagIds', value)}
                  options={tags.map((t) => ({ value: t.id, label: t.name }))}
                  maxTagCount={2}
                />
              </Col>
              <Col>
                <Space>
                  <Switch
                    checked={filters.favorite}
                    onChange={(checked) => handleFilterChange('favorite', checked)}
                    checkedChildren={<StarFilled style={{ color: '#faad14' }} />}
                    unCheckedChildren={<StarOutlined />}
                  />
                  <Text>Только избранное</Text>
                </Space>
              </Col>
              <Col>
                <Button onClick={handleResetFilters}>Сбросить</Button>
              </Col>
            </Row>
          </Space>
        </Card>

        {/* Таблица карточек */}
        <Table
          columns={columns}
          dataSource={cards}
          rowKey="id"
          loading={loading}
          locale={{
            emptyText: (
              <div style={{ padding: '40px 0', textAlign: 'center' }}>
                <p>Карточки не найдены</p>
                <Button type="primary" onClick={() => navigate('/cards/new')}>
                  Создать первую карточку
                </Button>
              </div>
            ),
          }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} из ${total} карточек`,
            pageSizeOptions: ['10', '20', '50', '100'],
            onChange: (page, pageSize) => {
              setPagination((prev) => ({
                ...prev,
                current: page,
                pageSize: pageSize,
              }));
            },
          }}
          scroll={{ x: 1400 }}
          size="middle"
          rowClassName={(record) => (record.isFavorite ? 'favorite-row' : '')}
        />
      </Space>

      {/* Модальное окно импорта */}
      <ImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={loadCards}
      />
    </>
  );
}
import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Card, Table, Button, Space, Input, Select, Tag, Tooltip,
  message, Modal, Typography, Row, Col, Switch, Popover,
  Checkbox, Dropdown, Divider
} from 'antd';
import {
  PlusOutlined, SearchOutlined, StarOutlined, StarFilled,
  CopyOutlined, DeleteOutlined, EditOutlined, EyeOutlined,
  DownloadOutlined, UploadOutlined, FilterOutlined, ReloadOutlined,
  SettingOutlined, DownOutlined
} from '@ant-design/icons';
import { cardService } from '../services/cardService';
import { tagService } from '../services/tagService';
import ImportModal from '../components/cards/ImportModal';
import { getTagColor } from '../utils/tagColors';

const { Title, Text } = Typography;
const { Search } = Input;

const STORAGE_KEY = 'ipcards.cardsView.v1';

const CARD_TYPE_LABELS = {
  basic: 'Базовая',
  dhcp: 'DHCP',
  dhcp_range: 'Диапазон DHCP',
  ap: 'Точка доступа',
  switch: 'Коммутатор',
  sip: 'SIP',
  crossbox: 'Кросс-бокс',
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

const DEFAULT_FILTERS = {
  department: undefined,
  location: undefined,
  type: undefined,
  tagIds: [],
  favorite: false,
};

// Колонки, которыми можно управлять. Избранное показывается всегда, действия — по клику на строку.
const COLUMN_OPTIONS = [
  { key: 'color', label: 'Цвет' },
  { key: 'type', label: 'Тип' },
  { key: 'dnsName', label: 'Имя устройства' },
  { key: 'ip', label: 'IP-адрес' },
  { key: 'mac', label: 'MAC-адрес' },
  { key: 'range', label: 'Диапазон IP' },
  { key: 'department', label: 'Отдел' },
  { key: 'location', label: 'Местоположение' },
  { key: 'tags', label: 'Теги' },
  { key: 'comment', label: 'Комментарий' },
];

// По умолчанию не показываем цвет, тип и комментарий.
const DEFAULT_VISIBLE_COLUMNS = [
  'dnsName', 'ip', 'mac', 'range', 'department', 'location', 'tags',
];

function readSavedView() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (err) {
    return {};
  }
}

export default function HomePage() {
  const navigate = useNavigate();

  const [savedView] = useState(() => readSavedView());

  const [cards, setCards] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: savedView.current || 1,
    pageSize: savedView.pageSize || 100,
    total: 0,
  });

  const [search, setSearch] = useState(savedView.search || '');
  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS,
    ...(savedView.filters || {}),
  });
  const [visibleColumns, setVisibleColumns] = useState(
    Array.isArray(savedView.visibleColumns) ? savedView.visibleColumns : DEFAULT_VISIBLE_COLUMNS
  );

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState(null);
  const rowMenuRef = useRef(null);

  // Сохраняем состояние списка между переходами и перезагрузками.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      current: pagination.current,
      pageSize: pagination.pageSize,
      filters,
      search,
      visibleColumns,
    }));
  }, [pagination.current, pagination.pageSize, filters, search, visibleColumns]);

  useEffect(() => {
    loadTags();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCards();
    }, 250);
    return () => clearTimeout(timer);
  }, [pagination.current, pagination.pageSize, filters, search]);

  // Закрываем меню строки по клику вне него, Esc, скроллу или изменению размера окна.
  useEffect(() => {
    if (!rowMenu) return undefined;

    const handleOutside = (event) => {
      if (rowMenuRef.current && !rowMenuRef.current.contains(event.target)) {
        setRowMenu(null);
      }
    };
    const handleKeydown = (event) => {
      if (event.key === 'Escape') setRowMenu(null);
    };
    const handleClose = () => setRowMenu(null);

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [rowMenu]);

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
      if (filters.tagIds.length > 0) params.tagIds = filters.tagIds.join(',');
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

  const handleSearch = useCallback((value) => {
    setSearch(value);
    setPagination((prev) => ({ ...prev, current: 1 }));
  }, []);

  const handleSearchInput = (event) => {
    setSearch(event.target.value);
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleResetFilters = () => {
    setSearch('');
    setFilters({ ...DEFAULT_FILTERS });
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleToggleFavorite = async (cardId) => {
    try {
      await cardService.toggleFavorite(cardId);
      setCards((prev) =>
        prev.map((card) =>
          card.id === cardId ? { ...card, isFavorite: !card.isFavorite } : card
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

  const handleRowClick = (record, event) => {
    // Кнопка избранного и другие элементы управления не открывают меню.
    if (event.target instanceof Element && event.target.closest('button, a')) return;

    const menuWidth = 220;
    const menuHeight = 210;
    const x = Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8));
    const y = Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8));
    setRowMenu({ card: record, x, y });
  };

  const handleRowAction = (action, card) => {
    setRowMenu(null);
    if (action === 'view') navigate(`/cards/${card.id}`);
    if (action === 'edit') navigate(`/cards/${card.id}/edit`);
    if (action === 'copy') handleCopy(card.id);
    if (action === 'delete') {
      Modal.confirm({
        title: 'Удалить карточку?',
        description: `Карточка #${card.id} будет удалена безвозвратно.`,
        okText: 'Удалить',
        cancelText: 'Отмена',
        okButtonProps: { danger: true },
        onOk: () => handleDelete(card.id),
      });
    }
  };

  const handleExport = async (format) => {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      if (search.trim()) params.append('search', search.trim());
      if (filters.department) params.append('department', filters.department);
      if (filters.location) params.append('location', filters.location);
      if (filters.type) params.append('type', filters.type);
      if (filters.tagIds.length > 0) params.append('tagIds', filters.tagIds.join(','));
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
      a.download = `ipcards_export.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      message.success('Экспорт завершён');
    } catch (err) {
      message.error('Не удалось экспортировать данные');
    }
  };

  const toggleColumn = (key, checked) => {
    setVisibleColumns((prev) => {
      if (checked) return [...new Set([...prev, key])];
      return prev.filter((item) => item !== key);
    });
  };

  const departments = [...new Set(cards.map((card) => card.department).filter(Boolean))];
  const locations = [...new Set(cards.map((card) => card.location).filter(Boolean))];

  const favoriteColumn = {
    title: '',
    dataIndex: 'isFavorite',
    width: 40,
    render: (isFavorite, record) => (
      <Tooltip title={isFavorite ? 'Убрать из избранного' : 'В избранное'}>
        <Button
          type="text"
          size="small"
          icon={isFavorite ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined />}
          onClick={() => handleToggleFavorite(record.id)}
          aria-label="Избранное"
        />
      </Tooltip>
    ),
  };

  const dataColumns = {
    color: {
      title: 'Цвет',
      dataIndex: 'color',
      width: 60,
      render: (color) => (
        color ? (
          <span className="color-dot" style={{ backgroundColor: color }} title={color} />
        ) : (
          <span style={{ color: '#d9d9d9' }}>—</span>
        )
      ),
    },
    type: {
      title: 'Тип',
      dataIndex: 'type',
      width: 140,
      render: (type) => (
        <Tag color={CARD_TYPE_COLORS[type] || 'default'}>
          {CARD_TYPE_LABELS[type] || type}
        </Tag>
      ),
    },
    dnsName: {
      title: 'Имя устройства',
      dataIndex: 'dnsName',
      width: 190,
      ellipsis: true,
      render: (dnsName) => dnsName || '—',
    },
    ip: {
      title: 'IP-адрес',
      dataIndex: 'ip',
      width: 145,
      render: (ip) => (
        <Text strong style={{ fontFamily: 'monospace' }}>{ip || '—'}</Text>
      ),
    },
    mac: {
      title: 'MAC-адрес',
      dataIndex: 'mac',
      width: 155,
      render: (mac) => (
        <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>{mac || '—'}</Text>
      ),
    },
    range: {
      title: 'Диапазон IP',
      key: 'range',
      width: 230,
      render: (_, record) => {
        const ranges = record.dhcpRanges || [];
        if (ranges.length === 0) return <Text type="secondary">—</Text>;
        return (
          <Space orientation="vertical" size={0}>
            {ranges.map((range) => (
              <Text key={range.id || `${range.ipStart}-${range.ipEnd}`} style={{ fontFamily: 'monospace', fontSize: 12 }}>
                {range.ipStart} – {range.ipEnd}
              </Text>
            ))}
          </Space>
        );
      },
    },
    department: {
      title: 'Отдел',
      dataIndex: 'department',
      width: 130,
      ellipsis: true,
      render: (department) => department || '—',
    },
    location: {
      title: 'Местоположение',
      dataIndex: 'location',
      width: 160,
      ellipsis: true,
      render: (location) => location || '—',
    },
    tags: {
      title: 'Теги',
      dataIndex: 'tags',
      width: 210,
      render: (cardTags) =>
        cardTags && cardTags.length > 0 ? (
          <Space size={[0, 4]} wrap>
            {cardTags.map((tag) => (
              <Tag key={tag.id} color={getTagColor(tag)}>{tag.name}</Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    comment: {
      title: 'Комментарий',
      dataIndex: 'comment',
      width: 220,
      ellipsis: true,
      render: (comment) => comment || '—',
    },
  };

  const columns = [
    favoriteColumn,
    ...visibleColumns.map((key) => dataColumns[key]).filter(Boolean),
  ];

  const columnSettings = (
    <div className="column-settings">
      <Text strong>Отображаемые колонки</Text>
      <Divider style={{ margin: '8px 0' }} />
      {COLUMN_OPTIONS.map((option) => (
        <div key={option.key} className="column-settings__item">
          <Checkbox
            checked={visibleColumns.includes(option.key)}
            onChange={(event) => toggleColumn(option.key, event.target.checked)}
          >
            {option.label}
          </Checkbox>
        </div>
      ))}
      <Divider style={{ margin: '8px 0' }} />
      <Button size="small" onClick={() => setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)}>
        По умолчанию
      </Button>
    </div>
  );

  const exportMenu = {
    items: [
      { key: 'xlsx', label: 'Excel (XLSX)' },
      { key: 'pdf', label: 'PDF (таблица)' },
      { key: 'csv', label: 'CSV' },
      { key: 'json', label: 'JSON' },
    ],
    onClick: ({ key }) => handleExport(key),
  };

  return (
    <>
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <div className="page-header">
          <Title level={3} style={{ margin: 0 }}>
            Карточки оборудования
          </Title>
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={loadCards} loading={loading}>
              Обновить
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => setImportModalOpen(true)}>
              Импорт
            </Button>
            <Dropdown menu={exportMenu}>
              <Button icon={<DownloadOutlined />}>
                Экспорт <DownOutlined />
              </Button>
            </Dropdown>
            <Popover content={columnSettings} trigger="click" placement="bottomRight">
              <Button icon={<SettingOutlined />}>Колонки</Button>
            </Popover>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/cards/new')}
            >
              Создать
            </Button>
          </Space>
        </div>

        <Card size="small">
          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            <Search
              placeholder="Поиск по IP, MAC, имени устройства, комментарию..."
              allowClear
              enterButton={<><SearchOutlined /> Найти</>}
              size="large"
              onSearch={handleSearch}
              value={search}
              onChange={handleSearchInput}
            />

            <Row gutter={[12, 12]} align="middle">
              <Col>
                <Text type="secondary">
                  <FilterOutlined /> Фильтры:
                </Text>
              </Col>
              <Col xs={12} sm={8} md={4} lg={3}>
                <Select
                  placeholder="Тип"
                  allowClear
                  style={{ width: '100%' }}
                  value={filters.type}
                  onChange={(value) => handleFilterChange('type', value)}
                  options={Object.entries(CARD_TYPE_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                />
              </Col>
              <Col xs={12} sm={8} md={4} lg={3}>
                <Select
                  placeholder="Отдел"
                  allowClear
                  showSearch
                  style={{ width: '100%' }}
                  value={filters.department}
                  onChange={(value) => handleFilterChange('department', value)}
                  options={departments.map((department) => ({ value: department, label: department }))}
                />
              </Col>
              <Col xs={12} sm={8} md={4} lg={3}>
                <Select
                  placeholder="Местоположение"
                  allowClear
                  showSearch
                  style={{ width: '100%' }}
                  value={filters.location}
                  onChange={(value) => handleFilterChange('location', value)}
                  options={locations.map((location) => ({ value: location, label: location }))}
                />
              </Col>
              <Col xs={12} sm={8} md={5} lg={4}>
                <Select
                  mode="multiple"
                  placeholder="Теги"
                  allowClear
                  style={{ width: '100%' }}
                  value={filters.tagIds}
                  onChange={(value) => handleFilterChange('tagIds', value)}
                  options={tags.map((tag) => ({
                    value: tag.id,
                    label: <Tag color={getTagColor(tag)}>{tag.name}</Tag>,
                  }))}
                  maxTagCount={2}
                />
              </Col>
              <Col xs={12} sm={8} md={4} lg={4}>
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

        <Table
          className="cards-table"
          columns={columns}
          dataSource={cards}
          rowKey="id"
          loading={loading}
          onRow={(record) => ({ onClick: (event) => handleRowClick(record, event) })}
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
            showTotal: (total, range) => `${range[0]}–${range[1]} из ${total} карточек`,
            pageSizeOptions: ['50', '100', '200', '500'],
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
          rowClassName={(record) => (record.isFavorite ? 'favorite-row' : '')}
        />
      </Space>

      <ImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={loadCards}
      />

      {rowMenu && createPortal(
        <div
          ref={rowMenuRef}
          className="row-action-menu"
          style={{ left: rowMenu.x, top: rowMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="row-action-menu__title">
            Карточка #{rowMenu.card.id}
          </div>
          <Button
            type="text"
            block
            icon={<EyeOutlined />}
            onClick={() => handleRowAction('view', rowMenu.card)}
          >
            Просмотр
          </Button>
          <Button
            type="text"
            block
            icon={<EditOutlined />}
            onClick={() => handleRowAction('edit', rowMenu.card)}
          >
            Редактировать
          </Button>
          <Button
            type="text"
            block
            icon={<CopyOutlined />}
            onClick={() => handleRowAction('copy', rowMenu.card)}
          >
            Копировать
          </Button>
          <Button
            type="text"
            block
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleRowAction('delete', rowMenu.card)}
          >
            Удалить
          </Button>
        </div>,
        document.body
      )}
    </>
  );
}

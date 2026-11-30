import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Table, Typography, Space, Tag, Button, Modal,
  Alert, Spin, Empty, Row, Col, Statistic
} from 'antd';
import {
  ReloadOutlined, ClusterOutlined, CheckCircleOutlined,
  WarningOutlined, InfoCircleOutlined
} from '@ant-design/icons';
import { subnetService } from '../services/subnetService';

const { Title, Text } = Typography;

const KIND_CONFIG = {
  card: { label: 'Карточка', color: 'blue' },
  secondary: { label: 'Доп. IP', color: 'cyan' },
  excluded: { label: 'Исключён', color: 'default' },
  dhcp: { label: 'DHCP-диапазон', color: 'purple' },
};

function emptyModal(mode = 'free') {
  return {
    open: false,
    mode,
    network: null,
    prefix: null,
    data: null,
    loading: false,
  };
}

export default function SubnetsPage() {
  const navigate = useNavigate();
  const [subnets, setSubnets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ipModal, setIpModal] = useState(emptyModal());

  useEffect(() => {
    loadSubnets();
  }, []);

  const loadSubnets = async () => {
    setLoading(true);
    try {
      const data = await subnetService.getSummary();
      setSubnets(data);
    } catch (err) {
      console.error('Failed to load subnets:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleShowIps = async (record, mode) => {
    setIpModal({
      open: true,
      mode,
      network: record.network,
      prefix: record.prefix,
      data: null,
      loading: true,
    });

    try {
      const data = mode === 'free'
        ? await subnetService.getFreeIps(record.network, record.prefix)
        : await subnetService.getOccupiedIps(record.network, record.prefix);

      setIpModal((prev) => ({ ...prev, data, loading: false }));
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось загрузить';
      setIpModal((prev) => ({ ...prev, data: { error: errorMsg }, loading: false }));
    }
  };

  const handleCloseModal = () => setIpModal(emptyModal());

  const columns = [
    {
      title: 'Подсеть',
      dataIndex: 'subnet',
      render: (subnet) => (
        <Space>
          <ClusterOutlined style={{ color: '#1677ff' }} />
          <Text strong code style={{ fontSize: 14 }}>{subnet}</Text>
        </Space>
      ),
    },
    {
      title: 'Всего IP',
      dataIndex: 'totalIps',
      width: 105,
      responsive: ['sm'],
    },
    {
      title: 'Доступно',
      dataIndex: 'usableIps',
      width: 115,
      responsive: ['sm'],
    },
    {
      title: 'Занято',
      dataIndex: 'occupiedCount',
      width: 120,
      render: (count, record) => {
        const percent = record.usableIps > 0
          ? Math.round((count / record.usableIps) * 100)
          : 0;
        return (
          <Tag color={count > 0 ? 'orange' : 'green'}>
            {count} ({percent}%)
          </Tag>
        );
      },
    },
    {
      title: 'Свободно',
      dataIndex: 'freeCount',
      width: 110,
      render: (count) => (
        <Tag color="green" icon={<CheckCircleOutlined />}>{count}</Tag>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space wrap size="small">
          <Button
            type="link"
            size="small"
            onClick={() => handleShowIps(record, 'free')}
            disabled={record.freeCount === 0}
          >
            Свободные IP
          </Button>
          <Button
            type="link"
            size="small"
            danger={record.occupiedCount > 0}
            onClick={() => handleShowIps(record, 'occupied')}
            disabled={record.occupiedCount === 0}
          >
            Занятые IP
          </Button>
        </Space>
      ),
    },
  ];

  const totalSubnets = subnets.length;
  const totalFreeIps = subnets.reduce((sum, subnet) => sum + subnet.freeCount, 0);
  const totalOccupiedIps = subnets.reduce((sum, subnet) => sum + subnet.occupiedCount, 0);

  const occupiedColumns = [
    {
      title: 'IP-адрес',
      dataIndex: 'ip',
      width: 150,
      render: (ip) => <Text strong style={{ fontFamily: 'monospace' }}>{ip}</Text>,
    },
    {
      title: 'Тип',
      dataIndex: 'kind',
      width: 150,
      render: (kind) => {
        const config = KIND_CONFIG[kind] || { label: kind, color: 'default' };
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: 'Устройство',
      dataIndex: 'label',
      render: (label, record) => (
        record.cardId ? (
          <Button
            type="link"
            style={{ padding: 0, height: 'auto', textAlign: 'left', whiteSpace: 'normal' }}
            onClick={() => {
              handleCloseModal();
              navigate(`/cards/${record.cardId}`);
            }}
          >
            {label}
          </Button>
        ) : label
      ),
    },
    {
      title: 'MAC',
      dataIndex: 'mac',
      width: 160,
      render: (mac) => (
        <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>{mac || '—'}</Text>
      ),
    },
  ];

  const modalTitle = ipModal.mode === 'free'
    ? `Свободные IP в подсети ${ipModal.network}/${ipModal.prefix}`
    : `Занятые IP в подсети ${ipModal.network}/${ipModal.prefix}`;

  return (
    <>
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <div className="page-header">
          <Title level={3} style={{ margin: 0 }}>
            Подсети и IP-адреса
          </Title>
          <Button icon={<ReloadOutlined />} onClick={loadSubnets} loading={loading}>
            Обновить
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic title="Всего подсетей" value={totalSubnets} prefix={<ClusterOutlined />} />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic
                title="Свободных IP"
                value={totalFreeIps}
                valueStyle={{ color: '#52c41a' }}
                prefix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card>
              <Statistic
                title="Занятых IP"
                value={totalOccupiedIps}
                valueStyle={{ color: '#fa8c16' }}
                prefix={<WarningOutlined />}
              />
            </Card>
          </Col>
        </Row>

        <Alert
          title="Как работает подсчёт"
          description="Учитываются IP-адреса карточек, дополнительные и исключённые адреса, а также все адреса из DHCP-диапазонов (типы «DHCP-сервер» и «Диапазон DHCP»). Сетевой и широковещательный адреса исключаются."
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
        />

        <Card>
          <Table
            columns={columns}
            dataSource={subnets}
            rowKey="subnet"
            loading={loading}
            pagination={{
              showSizeChanger: true,
              showTotal: (total) => `Всего подсетей: ${total}`,
            }}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Подсетей пока нет. Создайте карточки с IP и маской.' }}
          />
        </Card>
      </Space>

      <Modal
        title={modalTitle}
        open={ipModal.open}
        onCancel={handleCloseModal}
        footer={[
          <Button key="close" onClick={handleCloseModal}>Закрыть</Button>,
        ]}
        width={860}
      >
        {ipModal.loading && (
          <div className="centered-block">
            <Spin size="large" description="Загрузка списка IP..." />
          </div>
        )}

        {!ipModal.loading && ipModal.data?.error && (
          <Alert title="Ошибка" description={ipModal.data.error} type="error" showIcon />
        )}

        {!ipModal.loading && ipModal.data && !ipModal.data.error && (
          <>
            <Space style={{ marginBottom: 16 }} wrap>
              <Tag color="green">Свободно: {ipModal.data.freeCount ?? '—'}</Tag>
              <Tag color="orange">Занято: {ipModal.data.occupiedCount ?? 0}</Tag>
            </Space>

            {ipModal.mode === 'free' ? (
              ipModal.data.freeIps?.length === 0 ? (
                <Empty description="Свободных IP нет" />
              ) : (
                <div className="ip-list">
                  <Space wrap>
                    {ipModal.data.freeIps.map((ip) => (
                      <Tag key={ip} color="green" className="ip-tag">{ip}</Tag>
                    ))}
                  </Space>
                </div>
              )
            ) : (
              <Table
                columns={occupiedColumns}
                dataSource={ipModal.data.items}
                rowKey={(record) => `${record.ip}-${record.kind}-${record.cardId}`}
                size="small"
                pagination={{ pageSize: 20, showSizeChanger: false }}
                scroll={{ x: 620 }}
                locale={{ emptyText: 'Занятых IP нет' }}
              />
            )}

            {ipModal.data.truncated && (
              <Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
                Список сокращён: показаны первые 10 000 адресов.
              </Text>
            )}
          </>
        )}
      </Modal>
    </>
  );
}

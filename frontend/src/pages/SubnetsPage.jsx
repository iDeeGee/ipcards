import { useState, useEffect } from 'react';
import {
  Card, Table, Typography, Space, Tag, Button, Modal,
  List, Alert, Spin, Empty, Tooltip, Row, Col, Statistic
} from 'antd';
import {
  ReloadOutlined, ClusterOutlined, CheckCircleOutlined,
  WarningOutlined, InfoCircleOutlined
} from '@ant-design/icons';
import { subnetService } from '../services/subnetService';

const { Title, Text } = Typography;

export default function SubnetsPage() {
  const [subnets, setSubnets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [freeIpsModal, setFreeIpsModal] = useState({
    open: false,
    network: null,
    prefix: null,
    data: null,
    loading: false,
  });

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

  const handleShowFreeIps = async (network, prefix) => {
    setFreeIpsModal({
      open: true,
      network,
      prefix,
      data: null,
      loading: true,
    });

    try {
      const data = await subnetService.getFreeIps(network, prefix);
      setFreeIpsModal((prev) => ({
        ...prev,
        data,
        loading: false,
      }));
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось загрузить';
      setFreeIpsModal((prev) => ({
        ...prev,
        data: { error: errorMsg },
        loading: false,
      }));
    }
  };

  const handleCloseModal = () => {
    setFreeIpsModal({
      open: false,
      network: null,
      prefix: null,
      data: null,
      loading: false,
    });
  };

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
      width: 120,
      render: (total) => <Text>{total}</Text>,
    },
    {
      title: 'Доступно для использования',
      dataIndex: 'usableIps',
      width: 150,
      render: (usable) => <Text>{usable}</Text>,
    },
    {
      title: 'Занято',
      dataIndex: 'occupiedCount',
      width: 120,
      render: (count, record) => (
        <Tag color={count > 0 ? 'orange' : 'green'}>
          {count} ({Math.round((count / record.usableIps) * 100)}%)
        </Tag>
      ),
    },
    {
      title: 'Свободно',
      dataIndex: 'freeCount',
      width: 120,
      render: (count) => (
        <Tag color="green" icon={<CheckCircleOutlined />}>
          {count}
        </Tag>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Button
          type="link"
          onClick={() => handleShowFreeIps(record.network, record.prefix)}
          disabled={record.freeCount === 0}
        >
          Показать свободные IP
        </Button>
      ),
    },
  ];

  // general stat
  const totalSubnets = subnets.length;
  const totalFreeIps = subnets.reduce((sum, s) => sum + s.freeCount, 0);
  const totalOccupiedIps = subnets.reduce((sum, s) => sum + s.occupiedCount, 0);

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Card>
          <Space justify="space-between" style={{ width: '100%', display: 'flex' }}>
            <Title level={3} style={{ margin: 0 }}>
              Подсети и свободные IP
            </Title>
            <Button icon={<ReloadOutlined />} onClick={loadSubnets} loading={loading}>
              Обновить
            </Button>
          </Space>
        </Card>

        {/* Общая статистика */}
        <Row gutter={16}>
          <Col span={8}>
            <Card>
              <Statistic
                title="Всего подсетей"
                value={totalSubnets}
                prefix={<ClusterOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="Свободных IP"
                value={totalFreeIps}
                valueStyle={{ color: '#52c41a' }}
                prefix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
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
          message="Как работает подсчёт"
          description="Подсчёт свободных IP основан на арифметике: из общей ёмкости подсети вычитаются IP, уже привязанные к карточкам. Сетевой и широковещательный адреса также исключаются."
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
            locale={{ emptyText: 'Подсетей пока нет. Создайте карточки с IP и маской.' }}
          />
        </Card>
      </Space>

      {/* Модальное окно со списком свободных IP */}
      <Modal
        title={`Свободные IP в подсети ${freeIpsModal.network}/${freeIpsModal.prefix}`}
        open={freeIpsModal.open}
        onCancel={handleCloseModal}
        footer={[
          <Button key="close" onClick={handleCloseModal}>
            Закрыть
          </Button>,
        ]}
        width={700}
      >
        {freeIpsModal.loading && (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" tip="Загрузка списка свободных IP..." />
          </div>
        )}

        {!freeIpsModal.loading && freeIpsModal.data?.error && (
          <Alert
            message="Ошибка"
            description={freeIpsModal.data.error}
            type="error"
            showIcon
          />
        )}

        {!freeIpsModal.loading && freeIpsModal.data && !freeIpsModal.data.error && (
          <>
            <Space style={{ marginBottom: 16 }}>
              <Tag color="green">
                Всего свободных: {freeIpsModal.data.freeCount}
              </Tag>
              <Tag color="orange">
                Занято: {freeIpsModal.data.occupiedCount}
              </Tag>
            </Space>

            {freeIpsModal.data.freeIps.length === 0 ? (
              <Empty description="Свободных IP нет" />
            ) : (
              <div style={{
                maxHeight: 400,
                overflowY: 'auto',
                border: '1px solid #f0f0f0',
                borderRadius: 6,
                padding: 12,
              }}>
                <Space wrap>
                  {freeIpsModal.data.freeIps.map((ip) => (
                    <Tag
                      key={ip}
                      color="green"
                      style={{
                        fontFamily: 'monospace',
                        fontSize: 13,
                        padding: '4px 10px',
                        margin: 2,
                      }}
                    >
                      {ip}
                    </Tag>
                  ))}
                </Space>
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
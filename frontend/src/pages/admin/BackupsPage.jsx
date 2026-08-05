import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Space, Typography, message, Popconfirm,
  Alert, Tag, Tooltip, Progress
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, DownloadOutlined, DatabaseOutlined,
  ReloadOutlined, CheckCircleOutlined
} from '@ant-design/icons';
import { backupService } from '../../services/backupService';

const { Title, Text } = Typography;

// size file format
const formatSize = (bytes) => {
  if (bytes === 0) return '0 Б';
  const k = 1024;
  const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export default function BackupsPage() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadBackups();
  }, []);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const data = await backupService.getAll();
      setBackups(data);
    } catch (err) {
      message.error('Не удалось загрузить список бэкапов');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const result = await backupService.create();
      message.success(`Бэкап создан: ${result.filename}`);
      loadBackups();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось создать бэкап';
      message.error(errorMsg);
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async (filename) => {
    try {
      const response = await backupService.download(filename);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      message.success('Бэкап скачан');
    } catch (err) {
      message.error('Не удалось скачать бэкап');
    }
  };

  const handleDelete = async (filename) => {
    try {
      await backupService.delete(filename);
      message.success('Бэкап удалён');
      loadBackups();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось удалить';
      message.error(errorMsg);
    }
  };

  const columns = [
    {
      title: 'Имя файла',
      dataIndex: 'filename',
      render: (filename) => (
        <Space>
          <DatabaseOutlined style={{ color: '#1677ff' }} />
          <Text code style={{ fontSize: 13 }}>{filename}</Text>
        </Space>
      ),
    },
    {
      title: 'Размер',
      dataIndex: 'size',
      width: 120,
      render: (size) => formatSize(size),
    },
    {
      title: 'Создан',
      dataIndex: 'createdAt',
      width: 220,
      render: (date) => new Date(date).toLocaleString('ru-RU'),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Tooltip title="Скачать">
            <Button
              type="text"
              icon={<DownloadOutlined />}
              onClick={() => handleDownload(record.filename)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить бэкап?"
            description="Файл будет удалён безвозвратно"
            onConfirm={() => handleDelete(record.filename)}
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Удалить">
              <Button
                type="text"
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
        <Card>
          <Space justify="space-between" style={{ width: '100%', display: 'flex' }}>
            <Title level={3} style={{ margin: 0 }}>
              Резервные копии
            </Title>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={loadBackups} loading={loading}>
                Обновить
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
                loading={creating}
              >
                Создать бэкап сейчас
              </Button>
            </Space>
          </Space>
        </Card>

        <Alert
          message="Автоматическое резервное копирование"
          description="Бэкапы создаются автоматически каждый день в 02:00. Хранятся последние 10 бэкапов, старые удаляются автоматически."
          type="success"
          showIcon
          icon={<CheckCircleOutlined />}
        />

        <Card>
          <Table
            columns={columns}
            dataSource={backups}
            rowKey="filename"
            loading={loading}
            pagination={{
              showSizeChanger: true,
              showTotal: (total) => `Всего бэкапов: ${total}`,
            }}
            locale={{ emptyText: 'Бэкапов пока нет. Создайте первый бэкап кнопкой выше.' }}
          />
        </Card>
      </Space>
    </>
  );
}
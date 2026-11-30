import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Space, Typography, message, Popconfirm,
  Alert, Tag, Tooltip, Input, Switch, Modal, Divider
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, DownloadOutlined, DatabaseOutlined,
  ReloadOutlined, CheckCircleOutlined, ClockCircleOutlined,
  CloudUploadOutlined, FileTextOutlined, SaveOutlined
} from '@ant-design/icons';
import { backupService } from '../../services/backupService';

const { Title, Text } = Typography;

const formatSize = (bytes) => {
  if (!bytes) return '0 Б';
  const k = 1024;
  const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
  const index = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, index)).toFixed(2))} ${sizes[index]}`;
};

const formatNextRun = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('ru-RU');
  } catch (err) {
    return '—';
  }
};

export default function BackupsPage() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(null);

  const [schedule, setSchedule] = useState(null);
  const [scheduleEnabled, setScheduleEnabled] = useState(true);
  const [scheduleCron, setScheduleCron] = useState('0 2 * * *');
  const [scheduleSaving, setScheduleSaving] = useState(false);

  useEffect(() => {
    loadBackups();
    loadSchedule();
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

  const loadSchedule = async () => {
    try {
      const data = await backupService.getSchedule();
      setSchedule(data);
      setScheduleEnabled(Boolean(data.enabled));
      setScheduleCron(data.cron || '0 2 * * *');
    } catch (err) {
      console.error('Failed to load backup schedule:', err);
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

  const handleSaveSchedule = async () => {
    setScheduleSaving(true);
    try {
      const data = await backupService.updateSchedule({
        enabled: scheduleEnabled,
        cron: scheduleCron.trim(),
      });
      setSchedule(data);
      message.success('Расписание резервного копирования сохранено');
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось сохранить расписание';
      message.error(errorMsg);
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleRestore = (filename) => {
    Modal.confirm({
      title: 'Восстановить базу данных?',
      content: (
        <div>
          <p>
            Текущая база данных будет полностью заменена содержимым бэкапа
            <Text code>{filename}</Text>.
          </p>
          <p>
            Перед восстановлением автоматически создаётся страховочная копия
            текущего состояния. После завершения потребуется обновить страницу.
          </p>
        </div>
      ),
      okText: 'Восстановить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        setRestoring(filename);
        try {
          const result = await backupService.restore(filename);
          message.success(
            `База данных восстановлена. Страховочная копия: ${result.safetyBackup || 'создана'}`
          );
          await loadBackups();
        } catch (err) {
          const errorMsg = err.response?.data?.message || 'Не удалось восстановить базу';
          message.error(errorMsg);
        } finally {
          setRestoring(null);
        }
      },
    });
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
      width: 110,
      responsive: ['sm'],
      render: (size) => formatSize(size),
    },
    {
      title: 'Создан',
      dataIndex: 'createdAt',
      width: 200,
      responsive: ['md'],
      render: (date) => new Date(date).toLocaleString('ru-RU'),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 230,
      render: (_, record) => (
        <Space>
          <Tooltip title="Скачать">
            <Button
              type="text"
              icon={<DownloadOutlined />}
              onClick={() => handleDownload(record.filename)}
            />
          </Tooltip>
          <Tooltip title="Восстановить базу из этого бэкапа">
            <Button
              type="text"
              icon={<CloudUploadOutlined />}
              loading={restoring === record.filename}
              onClick={() => handleRestore(record.filename)}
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
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <div className="page-header">
          <Title level={3} style={{ margin: 0 }}>
            Резервные копии
          </Title>
          <Space wrap>
            <Button
              type="link"
              icon={<FileTextOutlined />}
              href="/backup-restore.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              Инструкция по восстановлению на сервере
            </Button>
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
        </div>

        <Card
          size="small"
          title={<Space><ClockCircleOutlined /><span>Расписание автоматических бэкапов</span></Space>}
          extra={schedule?.nextRun && (
            <Text type="secondary">Следующий запуск: {formatNextRun(schedule.nextRun)}</Text>
          )}
        >
          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            <Space wrap>
              <Switch
                checked={scheduleEnabled}
                onChange={setScheduleEnabled}
                checkedChildren="Включено"
                unCheckedChildren="Выключено"
              />
              <Text>Автоматическое резервное копирование</Text>
            </Space>

            <Space wrap align="start">
              <div>
                <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
                  Cron-выражение
                </Text>
                <Input
                  value={scheduleCron}
                  onChange={(event) => setScheduleCron(event.target.value)}
                  disabled={!scheduleEnabled}
                  style={{ width: 200, fontFamily: 'monospace' }}
                  placeholder="0 2 * * *"
                />
              </div>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={handleSaveSchedule}
                loading={scheduleSaving}
              >
                Сохранить расписание
              </Button>
            </Space>

            <Text type="secondary">
              Примеры: <Text code>0 2 * * *</Text> — ежедневно в 02:00,{' '}
              <Text code>0 */6 * * *</Text> — каждые 6 часов,{' '}
              <Text code>0 3 * * 0</Text> — по воскресеньям в 03:00.
            </Text>

            <Alert
              title={schedule?.active ? 'Планировщик активен' : 'Планировщик выключен'}
              description={
                schedule?.active
                  ? `Следующий автоматический бэкап: ${formatNextRun(schedule.nextRun)}`
                  : 'Автоматические бэкапы не создаются. Можно включить расписание выше.'
              }
              type={schedule?.active ? 'success' : 'warning'}
              showIcon
              icon={<CheckCircleOutlined />}
            />
          </Space>
        </Card>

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
            scroll={{ x: 720 }}
            locale={{ emptyText: 'Бэкапов пока нет. Создайте первый бэкап кнопкой выше.' }}
          />
        </Card>

        <Divider style={{ margin: 0 }} />
        <Text type="secondary">
          Хранятся последние 10 автоматических бэкапов, старые удаляются автоматически.
          Перед восстановлением всегда создаётся страховочная копия текущей базы.
        </Text>
      </Space>
    </>
  );
}

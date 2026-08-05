import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Space, Typography, message, Popconfirm,
  Modal, Form, Input, Tag, Tooltip, Alert
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, TagsOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { tagService } from '../../services/tagService';

const { Title, Text } = Typography;

export default function TagsPage() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadTags();
  }, []);

  const loadTags = async () => {
    setLoading(true);
    try {
      const data = await tagService.getAll();
      setTags(data);
    } catch (err) {
      message.error('Не удалось загрузить список тегов');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingTag(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (tag) => {
    setEditingTag(tag);
    form.setFieldsValue({ name: tag.name });
    setModalOpen(true);
  };

  const handleDelete = async (tagId) => {
    try {
      await tagService.delete(tagId);
      message.success('Тег удалён');
      loadTags();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось удалить';
      message.error(errorMsg);
    }
  };

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      if (editingTag) {
        await tagService.update(editingTag.id, values.name);
        message.success('Тег обновлён');
      } else {
        await tagService.create(values.name);
        message.success('Тег создан');
      }
      setModalOpen(false);
      loadTags();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Ошибка сохранения';
      message.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      width: 60,
    },
    {
      title: 'Название тега',
      dataIndex: 'name',
      render: (name) => (
        <Tag color="processing" style={{ fontSize: 14, padding: '4px 12px' }}>
          {name}
        </Tag>
      ),
    },
    {
      title: 'Создан',
      dataIndex: 'createdAt',
      width: 200,
      render: (date) => date ? new Date(date).toLocaleString('ru-RU') : '—',
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Tooltip title="Редактировать">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить тег?"
            description="Тег будет удалён из всех карточек"
            onConfirm={() => handleDelete(record.id)}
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
              Теги
            </Title>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={loadTags} loading={loading}>
                Обновить
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
              >
                Создать тег
              </Button>
            </Space>
          </Space>
        </Card>

        <Alert
          message="Как работают теги"
          description="Теги - это глобальные метки, которые можно привязывать к карточкам. При удалении тега он автоматически удалится из всех карточек, к которым был привязан."
          type="info"
          showIcon
        />

        <Card>
          <Table
            columns={columns}
            dataSource={tags}
            rowKey="id"
            loading={loading}
            pagination={{
              showSizeChanger: true,
              showTotal: (total) => `Всего тегов: ${total}`,
            }}
          />
        </Card>
      </Space>

      {/* Модальное окно создания/редактирования */}
      <Modal
        title={editingTag ? 'Редактирование тега' : 'Новый тег'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={editingTag ? 'Сохранить' : 'Создать'}
        cancelText="Отмена"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="name"
            label="Название тега"
            rules={[
              { required: true, message: 'Введите название' },
              { min: 2, message: 'Минимум 2 символа' },
              { max: 100, message: 'Максимум 100 символов' },
            ]}
            extra="Например: Критичное, Серверная, Тестовое"
          >
            <Input placeholder="Введите название тега" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
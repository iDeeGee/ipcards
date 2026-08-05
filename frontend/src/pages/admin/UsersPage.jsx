import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Space, Typography, message, Popconfirm,
  Modal, Form, Input, Select, Tag, Tooltip
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, UserOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { userService } from '../../services/userService';

const { Title, Text } = Typography;

const ROLE_COLORS = {
  admin: 'red',
  user: 'blue',
};

const ROLE_LABELS = {
  admin: 'Администратор',
  user: 'Пользователь',
};

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await userService.getAll();
      setUsers(data);
    } catch (err) {
      message.error('Не удалось загрузить список пользователей');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({ role: 'user' });
    setModalOpen(true);
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    form.setFieldsValue({
      username: user.username,
      password: '', // no pswd load
      role: user.role,
    });
    setModalOpen(true);
  };

  const handleDelete = async (userId) => {
    try {
      await userService.delete(userId);
      message.success('Пользователь удалён');
      loadUsers();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Не удалось удалить';
      message.error(errorMsg);
    }
  };

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      if (editingUser) {        
        const payload = {
          username: values.username,
          role: values.role,
        };
        if (values.password && values.password.trim() !== '') {
          payload.password = values.password;
        }
        await userService.update(editingUser.id, payload);
        message.success('Пользователь обновлён');
      } else {
        // create
        if (!values.password || values.password.trim() === '') {
          message.error('Пароль обязателен при создании');
          setSaving(false);
          return;
        }
        await userService.create({
          username: values.username,
          password: values.password,
          role: values.role,
        });
        message.success('Пользователь создан');
      }
      setModalOpen(false);
      loadUsers();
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
      title: 'Имя пользователя',
      dataIndex: 'username',
      render: (username) => (
        <Space>
          <UserOutlined />
          <Text strong>{username}</Text>
        </Space>
      ),
    },
    {
      title: 'Роль',
      dataIndex: 'role',
      width: 180,
      render: (role) => (
        <Tag color={ROLE_COLORS[role] || 'default'}>
          {ROLE_LABELS[role] || role}
        </Tag>
      ),
    },
    {
      title: 'Создан',
      dataIndex: 'createdAt',
      width: 200,
      render: (date) => new Date(date).toLocaleString('ru-RU'),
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
            title="Удалить пользователя?"
            description="Это действие нельзя отменить"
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
              Пользователи
            </Title>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={loadUsers} loading={loading}>
                Обновить
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
              >
                Создать пользователя
              </Button>
            </Space>
          </Space>
        </Card>

        <Card>
          <Table
            columns={columns}
            dataSource={users}
            rowKey="id"
            loading={loading}
            pagination={{
              showSizeChanger: true,
              showTotal: (total) => `Всего пользователей: ${total}`,
            }}
          />
        </Card>
      </Space>

      {/* Модальное окно создания/редактирования */}
      <Modal
        title={editingUser ? 'Редактирование пользователя' : 'Новый пользователь'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={editingUser ? 'Сохранить' : 'Создать'}
        cancelText="Отмена"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="username"
            label="Имя пользователя"
            rules={[
              { required: true, message: 'Введите имя' },
              { min: 3, message: 'Минимум 3 символа' },
              { max: 50, message: 'Максимум 50 символов' },
            ]}
          >
            <Input placeholder="ivanov" />
          </Form.Item>

          <Form.Item
            name="password"
            label={editingUser ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль'}
            rules={editingUser ? [] : [
              { required: true, message: 'Введите пароль' },
              { min: 6, message: 'Минимум 6 символов' },
            ]}
          >
            <Input.Password placeholder={editingUser ? 'Не менять' : 'Введите пароль'} />
          </Form.Item>

          <Form.Item
            name="role"
            label="Роль"
            rules={[{ required: true, message: 'Выберите роль' }]}
          >
            <Select
              options={[
                { value: 'user', label: 'Пользователь (только просмотр и редактирование)' },
                { value: 'admin', label: 'Администратор (полный доступ)' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
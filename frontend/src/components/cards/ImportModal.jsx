import { useState } from 'react';
import { Modal, Upload, Button, Alert, Typography, Space, message } from 'antd';
import { InboxOutlined, FileExcelOutlined, FileTextOutlined } from '@ant-design/icons';
import { cardService } from '../../services/cardService';

const { Dragger } = Upload;
const { Text, Title } = Typography;

export default function ImportModal({ open, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleUpload = async (file) => {
    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const response = await cardService.importCards(file);
      setResult(response);
      message.success(`Импортировано: ${response.importedCount}`);
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Import error:', err);
      setError(err.response?.data?.message || 'Ошибка импорта файла');
      message.error('Ошибка импорта');
    } finally {
      setLoading(false);
    }
    return false; 
  };

  const handleClose = () => {
    setResult(null);
    setError(null);
    onClose();
  };

  const handleDownloadTemplate = async (format) => {
    try {
      const response = await fetch(`/api/templates/${format}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ipcards_template.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      message.error('Не удалось скачать шаблон');
    }
  };

  return (
    <Modal
      title="Импорт карточек"
      open={open}
      onCancel={handleClose}
      footer={null}
      width={600}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          message="Поддерживаемые форматы"
          description="Вы можете загрузить файл в формате CSV или JSON. Дубликаты IP-адресов пропускаются с формированием отчёта."
          type="info"
          showIcon
        />

        <Space>
          <Button
            icon={<FileTextOutlined />}
            onClick={() => handleDownloadTemplate('csv')}
          >
            Шаблон CSV
          </Button>
          <Button
            icon={<FileExcelOutlined />}
            onClick={() => handleDownloadTemplate('json')}
          >
            Шаблон JSON
          </Button>
        </Space>

        <Dragger
          accept=".csv,.json"
          showUploadList={false}
          beforeUpload={handleUpload}
          disabled={loading}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">
            {loading ? 'Импортируем...' : 'Перетащите файл сюда или нажмите для выбора'}
          </p>
          <p className="ant-upload-hint">
            CSV или JSON, максимум 10 MB
          </p>
        </Dragger>

        {error && (
          <Alert
            message="Ошибка"
            description={error}
            type="error"
            showIcon
          />
        )}

        {result && (
          <Alert
            message="Результат импорта"
            description={
              <Space direction="vertical" size="small">
                <Text>✅ Импортировано: <Text strong>{result.importedCount}</Text></Text>
                <Text>⚠️ Пропущено: <Text strong>{result.skippedCount}</Text></Text>
                {result.errors && result.errors.length > 0 && (
                  <>
                    <Text type="danger">Ошибки:</Text>
                    <ul style={{ margin: 0, paddingLeft: 20, maxHeight: 200, overflow: 'auto' }}>
                      {result.errors.slice(0, 10).map((err, idx) => (
                        <li key={idx}>
                          <Text type="secondary">Строка {err.row}:</Text>{' '}
                          <Text>{err.identifier}</Text> — <Text type="danger">{err.reason}</Text>
                        </li>
                      ))}
                      {result.errors.length > 10 && (
                        <li><Text type="secondary">... и ещё {result.errors.length - 10} ошибок</Text></li>
                      )}
                    </ul>
                  </>
                )}
              </Space>
            }
            type={result.skippedCount > 0 ? 'warning' : 'success'}
            showIcon
          />
        )}
      </Space>
    </Modal>
  );
}
import { Typography, Layout, Card, Space } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;
const { Content } = Layout;

function HomePage() {
  return (
    <Layout style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      <Content style={{ padding: '50px', display: 'flex', justifyContent: 'center' }}>
        <Card style={{ maxWidth: 600, width: '100%' }}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Title level={2} style={{ textAlign: 'center', margin: 0 }}>
              <CheckCircleOutlined style={{ color: '#52c41a', marginRight: 10 }} />
              IPcards
            </Title>
            <Text style={{ textAlign: 'center', display: 'block' }}>
              Мониторинг IP адресов
            </Text>
            <Card type="inner" title="Статус системы">
              <Space direction="vertical">
                <Text>✅ Frontend работает</Text>
                <Text>✅ Ant Design подключён</Text>
                <Text>✅ React Router настроен</Text>                
              </Space>
            </Card>
          </Space>
        </Card>
      </Content>
    </Layout>
  );
}

export default HomePage;
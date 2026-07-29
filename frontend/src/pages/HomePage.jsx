import { Typography, Card } from 'antd';
import MainLayout from '../components/layout/MainLayout';

const { Title } = Typography;

export default function HomePage() {
  return (
    <MainLayout>
      <Card>
        <Title level={3}>Главная страница</Title>
        <p>crds list</p>
      </Card>
    </MainLayout>
  );
}
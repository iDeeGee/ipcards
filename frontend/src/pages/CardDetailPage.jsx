import { Typography, Card } from 'antd';
import MainLayout from '../components/layout/MainLayout';

const { Title } = Typography;

export default function CardDetailPage() {
  return (
    <MainLayout>
      <Card>
        <Title level={3}>Просмотр карточки</Title>
        <p>TODO</p>
      </Card>
    </MainLayout>
  );
}
import { Typography, Card } from 'antd';
import MainLayout from '../components/layout/MainLayout';

const { Title } = Typography;

export default function CardFormPage() {
  return (
    <MainLayout>
      <Card>
        <Title level={3}>Создание/редактирование карточки</Title>
        <p>TODO</p>
      </Card>
    </MainLayout>
  );
}
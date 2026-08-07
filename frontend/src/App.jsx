import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import { useEffect } from 'react';

import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import CardFormPage from './pages/CardFormPage';
import CardDetailPage from './pages/CardDetailPage';
import SubnetsPage from './pages/SubnetsPage';

// admins pages
import UsersPage from './pages/admin/UsersPage';
import TagsPage from './pages/admin/TagsPage';
import BackupsPage from './pages/admin/BackupsPage';
import AuditPage from './pages/admin/AuditPage';


function App() {
  useEffect(() => {
    document.title = 'IPcards';
  }, []);
  
  return (
    <ConfigProvider
      locale={ruRU}
      theme={{
        token: {
          colorPrimary: '#1677ff',
          borderRadius: 6,
        },
      }}
    >
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Публичная страница логина */}
            <Route path="/login" element={<LoginPage />} />

            {/* Защищённые страницы */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomePage />} />
              <Route path="cards/new" element={<CardFormPage />} />
              <Route path="cards/:id" element={<CardDetailPage />} />
              <Route path="cards/:id/edit" element={<CardFormPage />} />
              <Route path="subnets" element={<SubnetsPage />} />
            </Route>

            {/* Админские страницы */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route path="users" element={<UsersPage />} />
              <Route path="tags" element={<TagsPage />} />
              <Route path="backups" element={<BackupsPage />} />
              <Route path="audit" element={<AuditPage />} />
            </Route>

            {/* Редирект всех неизвестных маршрутов */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default App;
import { Component } from 'react';
import { Result, Button } from 'antd';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
    }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="500"
          title="Приложение не отвечает"
          subTitle="Проверьте статус сервера и контейнера."
          extra={
            <Button type="primary" onClick={() => window.location.reload()}>
              Обновить страницу
            </Button>
          }
        />
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
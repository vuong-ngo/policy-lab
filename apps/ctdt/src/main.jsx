import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import App from './App';
import { ANTD_THEME } from './theme';
import './styles/app.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ConfigProvider theme={ANTD_THEME}>
      <App />
    </ConfigProvider>
  </React.StrictMode>
);

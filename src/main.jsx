import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initA11yPrefs } from './accessibility';
import './styles.css';
import './login.css';
import './help.css';
import './features.css';
import './mobile.css';
import './openmic.css';
import './onboarding.css';

// 首屏渲染前应用无障碍偏好（字号 / 高对比度 / 减弱动效 / 链接下划线），避免闪烁。
initA11yPrefs();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

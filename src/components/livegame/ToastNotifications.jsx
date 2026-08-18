import { useEffect } from 'react';
import { CheckCircleIcon, AlertCircleIcon, AlertTriangleIcon, InfoIcon, XIcon } from '../common/Icon';
import { useI18n } from '../../i18n/I18nProvider';
import './ToastNotifications.css';

export default function ToastNotifications({ notifications, onDismiss }) {
  if (!notifications || notifications.length === 0) return null;

  return (
    <div className="toast-notifications" role="status" aria-live="polite" aria-atomic="true">
      {notifications.map((notification) => (
        <ToastNotification 
          key={notification.id} 
          notification={notification} 
          onDismiss={onDismiss}
        />
      ))}
    </div>
  );
}

function ToastNotification({ notification, onDismiss }) {
  const { t } = useI18n();
  const { id, type, title, message } = notification;

  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(id);
    }, 5000);
    return () => clearTimeout(timer);
  }, [id, onDismiss]);

  const icons = {
    success: <CheckCircleIcon size={20} />,
    error: <AlertCircleIcon size={20} />,
    warning: <AlertTriangleIcon size={20} />,
    info: <InfoIcon size={20} />,
  };

  return (
    <div className={`toast-notification ${type}`}>
      <div className="toast-icon">{icons[type] || icons.info}</div>
      <div className="toast-content">
        {title && <span className="toast-title">{title}</span>}
        {message && <span className="toast-message">{message}</span>}
      </div>
      <button 
        className="toast-close"
        onClick={() => onDismiss(id)}
        aria-label={t("toast.close")}
      >
        <XIcon size={16} />
      </button>
      <div className="toast-progress" />
    </div>
  );
}


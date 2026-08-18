import { useI18n } from '../../i18n/I18nProvider';
import './SkipLink.css';

export default function SkipLink() {
  const { t } = useI18n();
  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('skip.content')}
      </a>
      <a href="#navigation" className="skip-link">
        {t('skip.navigation')}
      </a>
      <a href="#search" className="skip-link">
        {t('skip.search')}
      </a>
    </>
  );
}

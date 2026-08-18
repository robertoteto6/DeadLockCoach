import { registerDictionaries } from "./index";
import es from "./locales/es";
import en from "./locales/en";
import coachingEs from "./locales/coaching.es";
import coachingEn from "./locales/coaching.en";

registerDictionaries({
  es: { ...es, coaching: coachingEs },
  en: { ...en, coaching: coachingEn },
});

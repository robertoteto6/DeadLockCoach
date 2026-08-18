import { afterEach, describe, expect, it } from "vitest";
import { getDateLocale, getLocale, setLocale, t } from "../index";
import "../register";
import es from "../locales/es";
import en from "../locales/en";
import coachingEs from "../locales/coaching.es";
import coachingEn from "../locales/coaching.en";

function flattenKeys(value, prefix = "") {
  if (value == null || typeof value !== "object") return prefix ? [prefix] : [];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flattenKeys(item, `${prefix}.${index}`));
  }
  return Object.keys(value).flatMap((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return flattenKeys(value[key], path);
  });
}

describe("i18n", () => {
  afterEach(() => {
    setLocale("es");
  });

  it("defaults tests to Spanish and interpolates values", () => {
    expect(getLocale()).toBe("es");
    expect(t("nav.home")).toBe("Inicio");
    expect(t("common.unknownHero", { id: 7 })).toBe("Héroe #7");
    expect(getDateLocale()).toBe("es-ES");
  });

  it("switches to English and back", () => {
    setLocale("en");
    expect(getLocale()).toBe("en");
    expect(t("nav.home")).toBe("Home");
    expect(t("settings.title")).toBe("Settings");
    expect(t("common.unknownHero", { id: 7 })).toBe("Hero #7");
    expect(getDateLocale()).toBe("en-US");

    setLocale("es");
    expect(t("nav.home")).toBe("Inicio");
  });

  it("falls back to Spanish when a key is missing in English", () => {
    setLocale("en");
    expect(t("this.key.does.not.exist")).toBe("this.key.does.not.exist");
    expect(t("nav.heroes")).toBe("Heroes");
  });

  it("keeps Spanish and English UI dictionaries in sync", () => {
    expect(flattenKeys(en).sort()).toEqual(flattenKeys(es).sort());
  });

  it("keeps Spanish and English coaching dictionaries in sync", () => {
    expect(flattenKeys(coachingEn).sort()).toEqual(flattenKeys(coachingEs).sort());
  });
});

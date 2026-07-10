import { z } from "zod";

const apiBaseSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || value.startsWith("/") || /^https?:\/\//i.test(value),
    "Debe ser una URL HTTP(S), una ruta relativa que empiece por / o una cadena vacía"
  )
  .optional();

const envSchema = z.object({
  VITE_API_BASE_URL: apiBaseSchema,
  VITE_ASSETS_BASE_URL: apiBaseSchema,
  MODE: z.enum(["development", "production", "test"]).default("development"),
});

export function validateEnv(env = import.meta.env) {
  const parsed = envSchema.safeParse(env);
  
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .map(([field, msgs]) => `${field}: ${msgs.join(", ")}`)
      .join("\n");
    
    console.warn("⚠️  Invalid environment variables:\n", messages);
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }
  
  return { success: true, data: parsed.data };
}

export function getValidatedEnv() {
  const result = validateEnv();
  if (!result.success) {
    return {
      VITE_API_BASE_URL: "",
      VITE_ASSETS_BASE_URL: "",
      MODE: "development",
    };
  }
  return result.data;
}

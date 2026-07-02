import { z } from "zod";

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().url().optional().or(z.literal("")),
  VITE_ASSETS_BASE_URL: z.string().url().optional().or(z.literal("")),
  VITE_STEAM_API_KEY: z.string().optional().or(z.literal("")),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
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
      VITE_STEAM_API_KEY: "",
      NODE_ENV: "development",
    };
  }
  return result.data;
}
const requiredProductionVariables = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "NEXT_PUBLIC_APP_URL",
  "PAYHERE_MERCHANT_ID",
  "PAYHERE_MERCHANT_SECRET",
] as const;

export function missingProductionEnvironmentVariables() {
  return requiredProductionVariables.filter((key) => !process.env[key]);
}

export function assertProductionEnvironment() {
  if (process.env.NODE_ENV !== "production") return;
  const missing = missingProductionEnvironmentVariables();
  if (missing.length) {
    throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
  }
}

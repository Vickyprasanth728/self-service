import { env } from "../../../config/env.js";

export const getActivationServerConfig = () => {
  const cfg = env.activationServer;
  return {
    baseUrl: cfg.baseUrl,
    checkStatusApi: cfg.checkStatusApi.startsWith("/")
      ? cfg.checkStatusApi
      : `/${cfg.checkStatusApi}`,
    requestApi: cfg.requestApi.startsWith("/") ? cfg.requestApi : `/${cfg.requestApi}`,
    internalKey: cfg.internalKey,
    timeoutMs: cfg.timeoutMs,
    defaultDuration: cfg.defaultDuration,
    defaultDurationType: cfg.defaultDurationType,
    autoProvisionClient: cfg.autoProvisionClient,
    username: cfg.username,
    password: cfg.password,
    loginApi: cfg.loginApi,
    apiKey: cfg.apiKey,
    authHeader: cfg.authHeader,
    provisionApi: cfg.provisionApi,
    clientCode: cfg.clientCode
  };
};

export const getLicenseCryptoConfig = () => ({
  encryptionKey: env.license.encryptionKey,
  mgmtSecretKey: env.license.mgmtSecretKey,
  notificationEmail: env.license.notificationEmail,
  validationCacheTtlMs: env.license.validationCacheTtlMs,
  emailTrigger: env.license.emailTrigger
});

export const isActivationServerConfigured = () => {
  const { baseUrl, checkStatusApi } = getActivationServerConfig();
  return Boolean(baseUrl && checkStatusApi);
};

export const isLicenseCryptoConfigured = () => {
  const { encryptionKey, mgmtSecretKey } = getLicenseCryptoConfig();
  return Boolean(encryptionKey && mgmtSecretKey);
};

/*
 * Configuração pública do login GaexID da Brazuuka.
 * O Client ID é público. Nunca coloque Client Secret, chave privada ou senha aqui.
 */
window.BRAZUUKA_AUTH_CONFIG = Object.freeze({
  apiBase: "https://gaex-oauth-api.gabrielonofc1.workers.dev",
  authorizeUrl: "https://gaexstudio.com.br/gaexid/",
  clientId: "gaex_8y6R1TIsUPrTLkjWu3I0dTWaT9M8Le-8",
  redirectUri: "https://brazuuka.gaexstudio.com.br/",
  scopes: Object.freeze(["openid", "profile", "email"]),
  sessionKey: "brazuuka.gaexid.session.v1",
  pendingKey: "brazuuka.gaexid.pending.v1"
});

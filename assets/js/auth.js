(() => {
  "use strict";

  const config = window.BRAZUUKA_AUTH_CONFIG;
  const sessionKey = config?.sessionKey || "brazuuka.gaexid.session.v1";
  const pendingKey = config?.pendingKey || "brazuuka.gaexid.pending.v1";
  const accountRoots = [...document.querySelectorAll("[data-account-root]")];
  if (!accountRoots.length) return;

  const personIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"></path></svg>';

  function readSession() {
    try {
      const value = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
      if (!value || typeof value.accessToken !== "string" || !Number.isFinite(value.expiresAt)) return null;
      if (value.expiresAt <= Date.now()) {
        sessionStorage.removeItem(sessionKey);
        return null;
      }
      return value;
    } catch {
      sessionStorage.removeItem(sessionKey);
      return null;
    }
  }

  async function validateSession(session) {
    if (!configReady() || !session?.accessToken) return;
    try {
      const response = await fetch(`${config.apiBase.replace(/\/$/, "")}/oauth/introspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ token: session.accessToken, client_id: config.clientId })
      });
      if (!response.ok) return;
      const result = await response.json().catch(() => ({}));
      if (result.active === false) {
        sessionStorage.removeItem(sessionKey);
        accountRoots.forEach(root => {
          renderAccount(root, null);
          setStatus(root, "A autorização foi revogada ou expirou. Entre novamente com GaexID.", "error");
        });
      }
    } catch {
      // Uma falha temporária de rede não encerra uma sessão ainda válida.
    }
  }

  function setStatus(root, message, kind = "") {
    const status = root.querySelector("[data-account-status]");
    if (!status) return;
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function setAvatar(root, user) {
    const target = root.querySelector("[data-account-avatar]");
    if (!target) return;
    target.replaceChildren();
    if (typeof user?.picture === "string" && /^https:\/\//i.test(user.picture)) {
      const image = document.createElement("img");
      image.src = user.picture;
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.onerror = () => { target.innerHTML = personIcon; };
      target.append(image);
    } else {
      const initial = String(user?.name || user?.preferred_username || "").trim().slice(0, 1).toUpperCase();
      if (initial) target.textContent = initial;
      else target.innerHTML = personIcon;
    }
  }

  function renderAccount(root, session) {
    const identity = root.querySelector("[data-account-identity]");
    const signIn = root.querySelector("[data-account-signin]");
    const signOut = root.querySelector("[data-account-signout]");
    const name = root.querySelector("[data-account-name]");
    const handle = root.querySelector("[data-account-handle]");
    const email = root.querySelector("[data-account-email]");
    const trigger = root.querySelector("[data-account-trigger]");
    const user = session?.user || null;
    const signedIn = Boolean(session && user);

    if (identity) identity.hidden = !signedIn;
    if (signIn) signIn.hidden = signedIn;
    if (signOut) signOut.hidden = !signedIn;
    if (name) name.textContent = user?.name || "Conta GaexID";
    if (handle) handle.textContent = user?.preferred_username ? `@${user.preferred_username}` : "Conta conectada pelo GaexID";
    if (email) email.textContent = user?.email || "";
    if (trigger) trigger.setAttribute("aria-label", signedIn ? `Conta ${user?.name || "GaexID"}` : "Abrir conta e entrar com GaexID");
    setAvatar(root, user);
  }

  function showMessage(message, kind = "info") {
    accountRoots.forEach(root => setStatus(root, message, kind));
  }

  function setPopover(root, open) {
    const trigger = root.querySelector("[data-account-trigger]");
    const popover = root.querySelector("[data-account-popover]");
    if (!trigger || !popover) return;
    trigger.setAttribute("aria-expanded", String(open));
    popover.hidden = !open;
  }

  async function randomBase64Url(byteCount = 32) {
    const bytes = new Uint8Array(byteCount);
    crypto.getRandomValues(bytes);
    let binary = "";
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function bytesToBase64Url(bytes) {
    let binary = "";
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function validReturnPath(value) {
    if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/loja/";
    try {
      const url = new URL(value, window.location.origin);
      return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : "/loja/";
    } catch {
      return "/loja/";
    }
  }

  function configReady() {
    return Boolean(
      config &&
      /^https:\/\//i.test(config.apiBase || "") &&
      /^https:\/\//i.test(config.authorizeUrl || "") &&
      typeof config.clientId === "string" &&
      config.clientId.startsWith("gaex_") &&
      /^https:\/\//i.test(config.redirectUri || "")
    );
  }

  async function beginLogin() {
    if (!configReady()) {
      showMessage("O Client ID do aplicativo ainda não foi configurado. Consulte o guia de instalação.", "error");
      return;
    }
    if (!window.crypto?.subtle || !window.isSecureContext) {
      showMessage("O login exige HTTPS e suporte a Web Crypto. Abra a versão oficial da Brazuuka.", "error");
      return;
    }

    try {
      const verifier = await randomBase64Url(32);
      const state = await randomBase64Url(32);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = bytesToBase64Url(new Uint8Array(digest));
      const returnPath = validReturnPath(`${window.location.pathname}${window.location.search}${window.location.hash}`);
      sessionStorage.setItem(pendingKey, JSON.stringify({
        verifier,
        state,
        returnPath,
        redirectUri: config.redirectUri,
        createdAt: Date.now()
      }));

      const authorize = new URL(config.authorizeUrl);
      authorize.searchParams.set("oauth", "authorize");
      authorize.searchParams.set("client_id", config.clientId);
      authorize.searchParams.set("redirect_uri", config.redirectUri);
      authorize.searchParams.set("response_type", "code");
      authorize.searchParams.set("scope", (config.scopes || ["openid", "profile", "email"]).join(" "));
      authorize.searchParams.set("state", state);
      authorize.searchParams.set("code_challenge", challenge);
      authorize.searchParams.set("code_challenge_method", "S256");
      window.location.assign(authorize.toString());
    } catch (error) {
      showMessage(error?.message || "Não foi possível iniciar o login com GaexID.", "error");
    }
  }

  async function finishCallback() {
    const currentUrl = new URL(window.location.href);
    const params = currentUrl.searchParams;
    const code = params.get("code");
    const returnedState = params.get("state");
    const oauthError = params.get("error");
    const errorDescription = params.get("error_description");
    if (!code && !oauthError) return;

    const pendingRaw = sessionStorage.getItem(pendingKey);
    let pending = null;
    try { pending = pendingRaw ? JSON.parse(pendingRaw) : null; } catch { pending = null; }

    // Remove os dados de retorno da barra de endereço antes de processar a sessão.
    ["code", "state", "error", "error_description"].forEach(key => currentUrl.searchParams.delete(key));
    history.replaceState({}, document.title, `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);

    if (oauthError) {
      sessionStorage.removeItem(pendingKey);
      showMessage(oauthError === "access_denied" ? "Você cancelou a autorização do GaexID." : (errorDescription || "A autorização não foi concluída."), "error");
      return;
    }
    if (!pending || typeof pending.state !== "string" || returnedState !== pending.state || Date.now() - Number(pending.createdAt || 0) > 10 * 60 * 1000) {
      sessionStorage.removeItem(pendingKey);
      showMessage("Não foi possível validar esta resposta OAuth. Inicie o login novamente.", "error");
      return;
    }
    if (!configReady() || pending.redirectUri !== config.redirectUri) {
      sessionStorage.removeItem(pendingKey);
      showMessage("A configuração do login foi alterada durante a autorização. Tente novamente.", "error");
      return;
    }

    try {
      showMessage("Finalizando o acesso com GaexID…");
      const tokenResponse = await fetch(`${config.apiBase.replace(/\/$/, "")}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          client_id: config.clientId,
          code,
          redirect_uri: config.redirectUri,
          code_verifier: pending.verifier
        })
      });
      const tokenData = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok || typeof tokenData.access_token !== "string") {
        throw new Error(tokenData.error_description || tokenData.error || "O GaexID não conseguiu validar o código de acesso.");
      }

      const userResponse = await fetch(`${config.apiBase.replace(/\/$/, "")}/oauth/userinfo`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json"
        },
        cache: "no-store",
        body: JSON.stringify({ client_id: config.clientId })
      });
      const userData = await userResponse.json().catch(() => ({}));
      if (!userResponse.ok || typeof userData.sub !== "string") {
        throw new Error(userData.error_description || userData.error || "O GaexID autorizou o acesso, mas não foi possível carregar o perfil.");
      }

      const session = {
        accessToken: tokenData.access_token,
        tokenType: tokenData.token_type || "Bearer",
        expiresAt: Date.now() + Math.max(60, Number(tokenData.expires_in) || 3600) * 1000,
        scope: String(tokenData.scope || ""),
        user: {
          sub: userData.sub,
          name: typeof userData.name === "string" ? userData.name : "",
          preferred_username: typeof userData.preferred_username === "string" ? userData.preferred_username : "",
          email: typeof userData.email === "string" ? userData.email : "",
          picture: typeof userData.picture === "string" && /^https:\/\//i.test(userData.picture) ? userData.picture : ""
        }
      };
      sessionStorage.setItem(sessionKey, JSON.stringify(session));
      sessionStorage.removeItem(pendingKey);
      showMessage("Conta GaexID conectada com sucesso!", "success");
      accountRoots.forEach(root => renderAccount(root, session));

      const target = validReturnPath(pending.returnPath || "/loja/");
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== target) {
        window.location.replace(target);
      }
    } catch (error) {
      sessionStorage.removeItem(pendingKey);
      showMessage(error?.message || "Falha ao concluir o login com GaexID.", "error");
    }
  }

  function signOut() {
    sessionStorage.removeItem(sessionKey);
    accountRoots.forEach(root => {
      renderAccount(root, null);
      setStatus(root, "Você saiu da conta Brazuuka.", "success");
    });
  }

  accountRoots.forEach(root => {
    const trigger = root.querySelector("[data-account-trigger]");
    const signIn = root.querySelector("[data-account-signin]");
    const signOutButton = root.querySelector("[data-account-signout]");
    trigger?.addEventListener("click", () => {
      const isOpen = trigger.getAttribute("aria-expanded") === "true";
      setPopover(root, !isOpen);
    });
    signIn?.addEventListener("click", beginLogin);
    signOutButton?.addEventListener("click", signOut);
  });

  document.addEventListener("click", event => {
    accountRoots.forEach(root => {
      if (!root.contains(event.target)) setPopover(root, false);
    });
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") accountRoots.forEach(root => setPopover(root, false));
  });

  const session = readSession();
  accountRoots.forEach(root => renderAccount(root, session));
  if (session) void validateSession(session);
  void finishCallback();
})();

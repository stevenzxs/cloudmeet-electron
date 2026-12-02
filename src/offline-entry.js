// Bundled startup UI: never depends on the remote server or its error-page load event.
window.createOfflineEntry = ({ frame, reload }) => {
  const panel = document.getElementById('offlineEntry');
  const message = document.getElementById('offlineMessage');
  const spinner = document.getElementById('offlineSpinner');
  const failure = document.getElementById('offlineFailure');
  let origin = '';
  let ready = false;
  let loginVisible = false;
  let timer;
  const showConnecting = () => {
    panel.hidden = false;
    spinner.hidden = false;
    failure.hidden = true;
    message.textContent = '';
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!ready && !loginVisible) {
        spinner.hidden = true;
        failure.hidden = false;
        message.textContent = '会议服务暂不可达，请检查网络后重试。';
      }
    }, 10000);
  };
  document.getElementById('offlineRetry').addEventListener('click', reload);
  return {
    start(url) {
      origin = new URL(url).origin;
      ready = false;
      loginVisible = false;
      showConnecting();
    },
    navigation(url) {
      let destination;
      try { destination = new URL(url); } catch { return; }
      const isLogin = destination.origin === origin && /^\/cm\/login\/?$/.test(destination.pathname);
      if (isLogin) {
        loginVisible = true;
        clearTimeout(timer);
        panel.hidden = true;
        return;
      }
      if (loginVisible) {
        loginVisible = false;
        showConnecting();
      }
    },
    message(event) {
      if (event.source !== frame.contentWindow || event.origin !== origin) return;
      if (!['cloudmeet-user-get', 'cloudmeet-server-get', 'cloudmeet-desktop-settings-get'].includes(event.data?.type)) return;
      ready = true;
      clearTimeout(timer);
      panel.hidden = true;
    },
  };
};

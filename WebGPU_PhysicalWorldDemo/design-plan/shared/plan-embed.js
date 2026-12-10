// Shared iframe integration helper for all design-plan/modules/*.html sub-documents.
// Works seamlessly under both http:// and local file:// protocols.
(function () {
  const inIframe = window.self !== window.top;
  if (inIframe) {
    document.body.classList.add('in-iframe');
  }

  let lastH = 0;
  function postHeight() {
    if (!inIframe) return;
    const h = Math.max(
      document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0
    );
    if (Math.abs(h - lastH) > 2) {
      lastH = h;
      try {
        window.parent.postMessage({ type: 'design-plan-height', height: h }, '*');
      } catch (_) {}
    }
  }

  window.PlanEmbed = {
    notifyHeight: postHeight,
    navigateTab(tabId) {
      if (inIframe) {
        try {
          window.parent.postMessage({ type: 'design-plan-switch-tab', tabId }, '*');
          return true;
        } catch (_) {}
      }
      return false;
    },
  };

  if (inIframe) {
    window.addEventListener('load', () => {
      postHeight();
      setTimeout(postHeight, 120);
      setTimeout(postHeight, 450);
    });
    window.addEventListener('resize', postHeight);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(postHeight);
      ro.observe(document.documentElement);
      if (document.body) ro.observe(document.body);
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      const mo = new MutationObserver(postHeight);
      mo.observe(document.body, { childList: true, subtree: true, attributes: true });
    }
  }
})();

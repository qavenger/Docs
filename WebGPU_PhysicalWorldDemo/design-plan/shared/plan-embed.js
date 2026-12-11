// Shared iframe integration helper for all design-plan/modules/*.html sub-documents.
// Works seamlessly under both http:// and local file:// protocols.
(function () {
  const inIframe = window.self !== window.top;
  if (inIframe) {
    document.body.classList.add('in-iframe');
  }

  let lastH = 0;
  let rafId = 0;
  function measureContentHeight() {
    // Measure ONLY the intrinsic content container (NEVER documentElement.scrollHeight,
    // which stretches to the iframe viewport and causes an infinite +18px growth feedback loop!).
    const wrap = document.querySelector('.mod-wrap');
    if (wrap) {
      const rect = wrap.getBoundingClientRect();
      return Math.ceil(rect.height + Math.max(0, rect.top));
    }
    return document.body ? Math.ceil(document.body.offsetHeight) : 0;
  }

  function postHeightNow() {
    rafId = 0;
    if (!inIframe) return;
    const h = measureContentHeight();
    if (h > 50 && Math.abs(h - lastH) > 2) {
      lastH = h;
      try {
        window.parent.postMessage({ type: 'design-plan-height', height: h }, '*');
      } catch (_) {}
    }
  }

  function postHeight() {
    if (!inIframe || rafId) return;
    rafId = requestAnimationFrame(postHeightNow);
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
      const wrap = document.querySelector('.mod-wrap');
      if (wrap) ro.observe(wrap);
      else if (document.body) ro.observe(document.body);
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      const mo = new MutationObserver(postHeight);
      mo.observe(document.body, { childList: true, subtree: true, attributes: true });
    }
  }
})();

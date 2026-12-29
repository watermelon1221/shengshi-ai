'use strict';
(() => {
  // Keep the server's JSON details available to each lesson. A static preview
  // or a reverse proxy can return an HTML error page instead.
  async function readJSON(response) {
    try {
      return await response.json();
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      if (response.status === 503) {
        throw new Error('课程服务暂不可用。静态预览不含推理和训练服务，请启动本机服务后重试。');
      }
      if (response.status === 429) throw new Error('本机忙碌，请稍后重试。');
      throw new Error('无法读取课程数据，请检查本机服务和课程资源后重试。');
    }
  }
  window.CourseAssets = {readJSON};

  // The outline and the attention deep link are eager. Other lessons expose the
  // same mount/deactivate contract until their own script registers the course.
  function loadAsset(template, asset) {
    const style = asset.tagName === 'LINK';
    const node = document.createElement(style ? 'link' : 'script');
    const url = asset.getAttribute(style ? 'href' : 'src');
    if (style) {
      node.rel = 'stylesheet';
      node.href = url;
    } else {
      node.src = url;
    }
    return new Promise((resolve, reject) => {
      node.onload = () => resolve();
      node.onerror = () => {
        node.remove();
        reject(new Error(url));
      };
      // Keep the original cascade order, regardless of the order of visits.
      template.before(node);
    });
  }

  // Some labs share a computation core. A direct visit must load it first,
  // including when another lesson has started the same download.
  const cores = new Map();
  function loadOnce(template, asset) {
    const src = asset.getAttribute('src');
    if (!src?.split('?')[0].endsWith('-core.js')) return loadAsset(template, asset);
    if (!cores.has(src)) {
      cores.set(src, loadAsset(template, asset).catch(error => {
        cores.delete(src);
        throw error;
      }));
    }
    return cores.get(src);
  }

  for (const template of document.querySelectorAll('template[data-course-module]')) {
    const name = template.dataset.courseModule;
    const assets = [...template.content.children];
    let pending, current;

    async function load() {
      // A later script can depend on all earlier ones. A retry resumes at the
      // failed file, so already loaded scripts never register listeners twice.
      while (assets.length) {
        await loadOnce(template, assets[0]);
        if (assets.length === 1 && window[name] === entry) {
          throw new Error(name);
        }
        assets.shift();
      }
    }

    const entry = {
      get active() { return Boolean(current); },
      deactivate() { current = null; },
      async mount(root) {
        const status = document.createElement('p');
        status.className = 'course-status';
        status.setAttribute('role', 'status');
        status.textContent = '正在加载本课讲义和实验…';
        current = status;
        root.replaceChildren(status);
        pending ??= load().finally(() => { pending = null; });
        try {
          await pending;
        } catch (error) {
          if (current !== status || !root.contains(status)) return;
          status.textContent = '课程资源加载失败，请检查本机服务后重试。';
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.className = 'course-button secondary';
          retry.textContent = '重新加载本课';
          retry.onclick = () => entry.mount(root);
          status.append(retry);
          console.error('课程资源加载失败', error);
          return;
        }
        if (current !== status || !root.contains(status) || root.hidden) return;
        current = null;
        window[name].mount(root);
      }
    };
    window[name] = entry;
  }
})();

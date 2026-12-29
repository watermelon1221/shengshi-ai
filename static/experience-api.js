'use strict';
// Leave API-specific error details and retry controls to the caller.
window.readExperienceJSON = async function readExperienceJSON(response) {
  try {
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    if (response.status === 503) {
      throw new Error('当前服务暂不可用，静态预览不提供模型服务。请启动本机服务后重试。');
    }
    if (response.status === 429) throw new Error('本机忙碌，请稍后重试。');
    throw new Error('无法读取服务返回的结果，请检查本机服务后重试。');
  }
};

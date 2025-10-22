// background.js - 后台脚本
chrome.runtime.onInstalled.addListener(() => {
  console.log("Vidu批量图生视频工具 v1.0.0 已安装");
});

// 点击插件图标时打开悬浮窗口
chrome.action.onClicked.addListener(async (tab) => {
  const url = tab.url || "";
  const isImagePage = url.includes("vidu.cn/create/img2video");
  const isTextPage = url.includes("vidu.cn/create/text2video");

  if (isImagePage || isTextPage) {
    const mode = isTextPage ? "text2video" : "img2video";
    // 在当前标签页执行脚本打开悬浮窗口
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (targetMode) => {
        const showWindow = () => {
          if (typeof window.initFloatingWindow === "function") {
            window.initFloatingWindow(targetMode).show();
          }
        };

        if (
          window.floatingWindow &&
          window.floatingWindow.mode === targetMode
        ) {
          window.floatingWindow.show();
        } else if (typeof window.initFloatingWindow === "function") {
          showWindow();
        } else {
          const event = new CustomEvent("reinitFloatingWindow", {
            detail: { mode: targetMode },
          });
          document.dispatchEvent(event);
        }
      },
      args: [mode],
    });
  } else {
    // 如果不是 Vidu 生视频页面，默认打开图生视频页面
    chrome.tabs.create({ url: "https://www.vidu.cn/create/img2video" });
  }
});

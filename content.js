// 等待DOM加载完成
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}

function initialize() {
  console.log("Vidu批量图生视频工具已加载");

  ensureOffPeakModeEnabled().catch((error) => {
    console.warn("初始化错峰模式失败:", error);
  });

  // 添加错误处理，防止扩展上下文失效
  window.addEventListener("error", function (e) {
    if (e.message.includes("Extension context invalidated")) {
      console.warn("检测到扩展上下文失效，尝试重新初始化...");
      // 可以在这里添加重新初始化逻辑
    }
  });

  // 添加页面卸载时的清理
  window.addEventListener("beforeunload", function () {
    console.log("页面即将卸载，清理资源...");
    window.shouldStopProcessing = true;
  });

  // 监听来自popup的消息
  chrome.runtime.onMessage.addListener(async function (
    request,
    sender,
    sendResponse
  ) {
    if (request.action === "processImage") {
      try {
        await processImageWithPrompt(
          request.imageFile,
          request.prompt,
          request.index,
          request.total,
          request.waitTime
        );
        sendResponse({ success: true });
      } catch (error) {
        console.error("处理图片失败:", error);
        sendResponse({ success: false, error: error.message });
      }
    }
  });

  // 监听来自悬浮窗口的自定义事件
  document.addEventListener("processKlingImage", async function (e) {
    const { imageFile, prompt, index, total, waitTime } = e.detail;
    try {
      await processImageWithPrompt(imageFile, prompt, index, total, waitTime);

      // 只有在真正处理完成时才发送成功事件
      console.log(`第${index}个图片处理完成，发送成功事件`);
      document.dispatchEvent(
        new CustomEvent("klingImageProcessed", {
          detail: { index, success: true },
        })
      );
    } catch (error) {
      console.error(`第${index}个图片处理失败:`, error);
      document.dispatchEvent(
        new CustomEvent("klingImageProcessed", {
          detail: { index, success: false, error: error.message },
        })
      );
    }
  });

  document.addEventListener("processViduTextPrompt", async function (e) {
    const { prompt, index, total, waitTime } = e.detail;
    try {
      await processTextPrompt(prompt, index, total, waitTime);
      document.dispatchEvent(
        new CustomEvent("viduTextPromptProcessed", {
          detail: { index, success: true },
        })
      );
    } catch (error) {
      console.error(`第${index}个提示词处理失败:`, error);
      document.dispatchEvent(
        new CustomEvent("viduTextPromptProcessed", {
          detail: { index, success: false, error: error.message },
        })
      );
    }
  });

  document.addEventListener("ensureOffPeakMode", async function () {
    try {
      await ensureOffPeakModeEnabled();
      document.dispatchEvent(
        new CustomEvent("ensureOffPeakModeResult", {
          detail: { success: true },
        })
      );
    } catch (error) {
      document.dispatchEvent(
        new CustomEvent("ensureOffPeakModeResult", {
          detail: { success: false, message: error.message },
        })
      );
    }
  });

  // 添加全局Promise错误处理
  window.addEventListener("unhandledrejection", function (event) {
    console.warn("未处理的Promise错误:", event.reason);
    if (
      event.reason &&
      event.reason.message &&
      event.reason.message.includes("Extension context invalidated")
    ) {
      console.warn("检测到扩展上下文失效，忽略此错误");
      event.preventDefault(); // 阻止默认的错误处理
    }
  });
}

async function ensureOffPeakModeEnabled(timeout = 10000) {
  const label = await findElementByText(
    ["span", "div", "p", "label"],
    "错峰模式",
    timeout
  );

  if (!label) {
    throw new Error("未找到“错峰模式”文字，可能是页面布局发生变化");
  }

  const possibleContainers = [
    label.closest("label"),
    label.closest("div"),
    label.parentElement,
    label.nextElementSibling,
  ].filter(Boolean);

  const toggle =
    possibleContainers
      .map((container) => container.querySelector?.('button[role="switch"]'))
      .find(Boolean) ||
    document.querySelector(
      'button[role="switch"][aria-checked].w-12:not(#switch-专业模式)'
    );

  if (!toggle) {
    throw new Error("未在页面上找到错峰模式开关");
  }

  const readState = () => {
    const dataState = toggle.getAttribute("data-state");
    if (dataState) return dataState;
    return toggle.getAttribute("aria-checked") === "true" ? "checked" : "unchecked";
  };

  if (readState() === "checked") {
    console.log("错峰模式已开启");
    return;
  }

  console.log("检测到错峰模式关闭，尝试开启...");
  toggle.click();
  toggle.dispatchEvent(new Event("click", { bubbles: true }));

  const start = Date.now();
  while (Date.now() - start < 4000) {
    await delay(200);
    if (readState() === "checked") {
      console.log("错峰模式已成功开启");
      return;
    }
  }

  throw new Error("自动开启错峰模式失败，请手动开启后重试");
}

async function processImageWithPrompt(
  imageFile,
  prompt,
  index,
  total,
  waitTime = 5000
) {
  console.log(
    `开始处理第${index}个图片: ${imageFile.name}, 等待时间: ${waitTime}ms`
  );

  try {
    if (typeof chrome !== "undefined" && chrome.runtime) {
      chrome.runtime.getURL("");
    }
  } catch (error) {
    if (error.message.includes("Extension context invalidated")) {
      console.error("扩展上下文已失效，无法继续处理");
      throw new Error("扩展上下文已失效，请刷新页面后重试");
    }
  }

  if (window.shouldStopProcessing) {
    console.log("检测到停止信号，跳过处理");
    return;
  }

  if (document.readyState !== "complete") {
    console.log("页面未完全加载，等待...");
    await new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
    });
  }

  if (!window.location.href.includes("vidu.cn/create/img2video")) {
    throw new Error("当前页面不是 Vidu 图生视频页面，请打开 https://www.vidu.cn/create/img2video");
  }

  await delay(500);

  if (window.shouldStopProcessing) {
    return;
  }

  if (index > 1) {
    await delay(500);
  }

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 1, status: "completed" },
    })
  );

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 2, status: "completed" },
    })
  );

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 3, status: "current" },
    })
  );

  await clearReferenceImage();

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 3, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  console.log("开始上传图片...");
  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 4, status: "current" },
    })
  );

  const uploadContext = await uploadImage(imageFile);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 4, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  console.log("等待上传完成...");
  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 5, status: "current" },
    })
  );

  await waitForUploadComplete(uploadContext);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 5, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  console.log("开始输入提示词...");
  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 6, status: "current" },
    })
  );

  await enterPrompt(prompt);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 6, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  await delay(300);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 7, status: "current" },
    })
  );

  await clickGenerateButton();

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 7, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  await delay(waitTime || 1000);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 8, status: "completed" },
    })
  );

  console.log(`第${index}个图片处理完成，已提交创作任务`);
}

async function processTextPrompt(prompt, index, total, waitTime = 5000) {
  console.log(`开始处理第${index}个提示词: ${prompt}`);

  try {
    if (typeof chrome !== "undefined" && chrome.runtime) {
      chrome.runtime.getURL("");
    }
  } catch (error) {
    if (error.message.includes("Extension context invalidated")) {
      console.error("扩展上下文已失效，无法继续处理");
      throw new Error("扩展上下文已失效，请刷新页面后重试");
    }
  }

  if (window.shouldStopProcessing) {
    console.log("检测到停止信号，跳过处理");
    return;
  }

  if (document.readyState !== "complete") {
    console.log("页面未完全加载，等待...");
    await new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
    });
  }

  if (!window.location.href.includes("vidu.cn/create/text2video")) {
    throw new Error(
      "当前页面不是 Vidu 文生视频页面，请打开 https://www.vidu.cn/create/text2video"
    );
  }

  await delay(300);

  if (window.shouldStopProcessing) {
    return;
  }

  if (index > 1) {
    await delay(300);
  }

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 1, status: "completed" },
    })
  );

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 2, status: "current" },
    })
  );

  await enterPrompt(prompt);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 2, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  await delay(200);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 3, status: "current" },
    })
  );

  await clickGenerateButton();

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 3, status: "completed" },
    })
  );

  if (window.shouldStopProcessing) {
    return;
  }

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 4, status: "current" },
    })
  );

  const effectiveWait = Math.max(waitTime || 0, 1000);
  await delay(effectiveWait);

  document.dispatchEvent(
    new CustomEvent("updateStep", {
      detail: { stepIndex: 4, status: "completed" },
    })
  );

  console.log(`第${index}个提示词处理完成，已提交创作任务`);
}

async function clearReferenceImage() {
  if (window.shouldStopProcessing) {
    return;
  }

  const visibleButtons = Array.from(
    document.querySelectorAll('[class*="backdrop-blur-[2px]"]')
  ).filter(isVisibleElement);

  if (!visibleButtons.length) {
    console.log("未检测到上一张图片，无需清理");
    return;
  }

  console.log("检测到上一张图片，准备清除...");
  const clearButton = visibleButtons[0];

  try {
    clearButton.click();
    clearButton.dispatchEvent(new Event("click", { bubbles: true }));
  } catch (error) {
    console.warn("清理按钮点击失败，尝试使用备用方式:", error);
    try {
      clearButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    } catch (innerError) {
      console.error("备用点击方式也失败:", innerError);
    }
  }

  const start = Date.now();
  while (Date.now() - start < 5000) {
    if (window.shouldStopProcessing) {
      return;
    }
    const stillVisible = Array.from(
      document.querySelectorAll('[class*="backdrop-blur-[2px]"]')
    ).some(isVisibleElement);

    if (!stillVisible) {
      console.log("上一张图片已清除");
      return;
    }
    await delay(200);
  }

  console.log("清理按钮仍然存在，继续后续步骤");
}

async function uploadImage(imageFile) {
  console.log(`上传首帧图片: ${imageFile.name}`);

  const trigger = await findElementByText(
    ["button", '[role="button"]', "label", "span", "div"],
    "首帧",
    5000
  );

  if (!trigger) {
    throw new Error("未找到“首帧”上传入口");
  }

  const container =
    trigger.closest('[class*="card"]') ||
    trigger.closest('[class*="frame"]') ||
    trigger.closest('[class*="upload"]') ||
    trigger.closest("div") ||
    document.body;

  try {
    trigger.click();
    trigger.dispatchEvent(new Event("click", { bubbles: true }));
  } catch (error) {
    console.warn("上传入口点击失败，尝试备用触发:", error);
    try {
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    } catch (innerError) {
      console.error("备用触发也失败:", innerError);
    }
  }

  const targetInput = await findNearestFileInput(container, 3000);
  if (!targetInput) {
    throw new Error("未找到文件选择控件");
  }

  const file = dataURLtoFile(imageFile.dataUrl, imageFile.name);
  const dt = new DataTransfer();
  dt.items.add(file);

  targetInput.files = dt.files;
  targetInput.dispatchEvent(new Event("input", { bubbles: true }));
  targetInput.dispatchEvent(new Event("change", { bubbles: true }));

  return { container, trigger };
}
async function waitForUploadComplete(context = {}, timeout = 180000) {
  const { container } = context;
  const start = Date.now();
  let uploadingVisibleOnce = false;

  while (Date.now() - start < timeout) {
    if (window.shouldStopProcessing) {
      console.log("检测到停止信号，停止等待上传完成");
      return;
    }

    const uploadingIndicators = findElementsByText(
      ["div", "span", "p"],
      "上传中"
    ).filter(isVisibleElement);

    if (uploadingIndicators.length > 0) {
      uploadingVisibleOnce = true;
      console.log("检测到“上传中”状态，继续等待...");
    }

    const hasPreview = hasUploadedPreview(container);

    if (hasPreview && uploadingIndicators.length === 0) {
      console.log("检测到首帧预览，上传完成");
      return;
    }

    if (uploadingVisibleOnce && uploadingIndicators.length === 0) {
      console.log("“上传中”提示已消失，判定上传完成");
      return;
    }

    await delay(300);
  }

  throw new Error("等待图片上传完成超时，可能是网络异常");
}

async function enterPrompt(promptText) {
  const textarea = await findPromptTextarea(5000);

  if (!textarea) {
    throw new Error("未找到提示词输入框");
  }

  textarea.focus();
  textarea.value = "";
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.dispatchEvent(new Event("change", { bubbles: true }));

  await delay(100);

  textarea.value = promptText || "";
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.dispatchEvent(new Event("change", { bubbles: true }));
}

async function findPromptTextarea(timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const textarea = locatePromptTextarea();
    if (textarea) {
      return textarea;
    }
    await delay(100);
  }
  return locatePromptTextarea();
}

function locatePromptTextarea() {
  const selectors = [
    "#form-container textarea",
    'textarea[data-testid*="prompt"]',
    'textarea[placeholder*="提示"]',
    'textarea[placeholder*="Prompt"]',
    'textarea[placeholder*="prompt"]',
    'textarea[placeholder*="描述"]',
    'textarea[aria-label*="提示"]',
    'textarea[aria-label*="prompt"]',
  ];

  for (const selector of selectors) {
    const candidate = document.querySelector(selector);
    if (
      candidate &&
      !candidate.closest("#kling-floating-window") &&
      isVisibleElement(candidate)
    ) {
      return candidate;
    }
  }

  const keywords = ["提示", "prompt", "描述", "description", "文案", "story", "灵感"];
  const candidates = Array.from(document.querySelectorAll("textarea")).filter(
    (el) => {
      if (el.closest("#kling-floating-window")) {
        return false;
      }
      if (!isVisibleElement(el)) {
        return false;
      }
      const mergedText = [
        el.getAttribute("placeholder") || "",
        el.getAttribute("aria-label") || "",
        el.getAttribute("name") || "",
        el.parentElement?.textContent || "",
      ]
        .join(" ")
        .toLowerCase();

      return keywords.some((keyword) =>
        mergedText.includes(keyword.toLowerCase())
      );
    }
  );

  return candidates[0] || null;
}

async function clickGenerateButton() {
  const rawButton = await findElementByText(
    ["button", '[role="button"]', "span", "div"],
    "创作",
    5000
  );

  if (!rawButton) {
    throw new Error("未找到“创作”按钮");
  }

  const button =
    rawButton.closest?.("button, [role='button']") || rawButton;

  if (typeof button.click === "function") {
    button.click();
  } else {
    button.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true })
    );
  }

  await delay(200);
  return true;
}

async function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkElement = () => {
      // 检查是否应该停止
      if (window.shouldStopProcessing) {
        console.log("检测到停止信号，停止等待元素");
        resolve(null);
        return;
      }

      // 尝试多种方式查找元素
      let element = document.querySelector(selector);

      // 如果没找到，尝试更宽松的查找
      if (
        !element &&
        selector.includes(
          'textarea, input[type="text"], div[contenteditable="true"]'
        )
      ) {
        // 对于提示词输入框，使用更智能的查找
        const allInputs = document.querySelectorAll(
          'textarea, input[type="text"], div[contenteditable="true"]'
        );
        element = Array.from(allInputs).find((input) => {
          return (
            !input.closest("#kling-floating-window") &&
            input.offsetParent !== null &&
            input.offsetHeight > 0
          );
        });
      }

      if (element) {
        console.log("✅ waitForElement 找到元素:", element);
        resolve(element);
        return;
      }

      if (Date.now() - startTime > timeout) {
        reject(new Error(`元素 ${selector} 未找到`));
        return;
      }

      setTimeout(checkElement, 50);
    };

    checkElement();
  });
}

function delay(ms = 0) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findElementByText(selectors, text, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const matches = findElementsByText(selectors, text).filter(
      isVisibleElement
    );
    if (matches.length > 0) {
      return matches[0];
    }
    await delay(100);
  }
  return null;
}

function findElementsByText(selectors, text) {
  if (!Array.isArray(selectors)) {
    selectors = [selectors];
  }
  const normalizedTarget = normalizeText(text);
  const result = [];

  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    elements.forEach((element) => {
      if (element.closest("#kling-floating-window")) {
        return;
      }
      const elementText = normalizeText(element.textContent || "");
      if (elementText.includes(normalizedTarget)) {
        result.push(element);
      }
    });
  }

  return result;
}

function normalizeText(text) {
  return (text || "").replace(/\s+/g, "");
}

function isVisibleElement(element) {
  if (!element) {
    return false;
  }
  if (element.closest && element.closest("#kling-floating-window")) {
    return false;
  }

  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") {
    return false;
  }
  if (parseFloat(style.opacity) === 0) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 1 && rect.height > 1;
}

async function findNearestFileInput(container, timeout = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const input = locateFileInput(container);
    if (input) {
      return input;
    }
    await delay(100);
  }
  return null;
}

function locateFileInput(container) {
  const scopes = [];
  if (container instanceof Element) {
    let current = container;
    while (current) {
      scopes.push(current);
      current = current.parentElement;
    }
  }
  scopes.push(document.body);

  for (const scope of scopes) {
    if (!scope) continue;
    const inputs = Array.from(scope.querySelectorAll('input[type="file"]')).filter(
      (input) =>
        !input.disabled && !input.closest("#kling-floating-window")
    );
    if (!inputs.length) {
      continue;
    }

    const preferred =
      inputs.find((input) => {
        const accept = (input.getAttribute("accept") || "").toLowerCase();
        return accept.includes("image");
      }) || inputs[0];

    if (preferred) {
      return preferred;
    }
  }
  return null;
}

function hasUploadedPreview(container) {
  const scope = container instanceof Element ? container : document;
  const images = Array.from(scope.querySelectorAll("img")).filter(
    (img) => !img.closest("#kling-floating-window")
  );

  const hasVisibleImage = images.some((img) => {
    if (!isVisibleElement(img)) {
      return false;
    }
    if (img.naturalWidth > 50 && img.naturalHeight > 50) {
      return true;
    }
    const src = img.getAttribute("src") || "";
    return src.startsWith("blob:") || src.startsWith("data:");
  });

  if (hasVisibleImage) {
    return true;
  }

  const backgroundElements = Array.from(
    scope.querySelectorAll('[style*="background-image"]')
  ).filter(isVisibleElement);
  if (backgroundElements.length > 0) {
    return true;
  }

  const canvasElements = Array.from(scope.querySelectorAll("canvas")).filter(
    isVisibleElement
  );
  return canvasElements.length > 0;
}

function dataURLtoFile(dataurl, filename) {
  const arr = dataurl.split(",");
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);

  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }

  return new File([u8arr], filename, { type: mime });
}

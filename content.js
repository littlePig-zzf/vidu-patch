// 等待DOM加载完成
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}

function initialize() {
    console.log('可灵自动提交工具已加载');
    
    // 监听来自popup的消息
    chrome.runtime.onMessage.addListener(async function(request, sender, sendResponse) {
        if (request.action === 'processImage') {
            try {
                await processImageWithPrompt(request.imageFile, request.prompt, request.index, request.total, request.waitTime);
                sendResponse({ success: true });
            } catch (error) {
                console.error('处理图片失败:', error);
                sendResponse({ success: false, error: error.message });
            }
        }
    });

    // 监听来自悬浮窗口的自定义事件
    document.addEventListener('processKlingImage', async function(e) {
        const { imageFile, prompt, index, total, waitTime } = e.detail;
        try {
            await processImageWithPrompt(imageFile, prompt, index, total, waitTime);
            
            // 发送完成事件回悬浮窗口
            document.dispatchEvent(new CustomEvent('klingImageProcessed', {
                detail: { index, success: true }
            }));
        } catch (error) {
            console.error('处理失败:', error);
            document.dispatchEvent(new CustomEvent('klingImageProcessed', {
                detail: { index, success: false, error: error.message }
            }));
        }
    });
}

async function processImageWithPrompt(imageFile, prompt, index, total, waitTime = 5000) {
    console.log(`开始处理第${index}个图片: ${imageFile.name}, 等待时间: ${waitTime}ms`);

    // 等待页面加载完成 - 增加初始等待
    await new Promise(resolve => setTimeout(resolve, 2000));
    await waitForElement('div[class*="upload"], div[class*="Upload"]', 15000);

    // 1. 上传首帧图片 - 增加间隔
    console.log('开始上传图片...');
    await uploadImage(imageFile, '首帧');
    
    // 等待上传完成和处理动画
    console.log('等待上传完成...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await waitForUploadComplete();
    
    // 2. 等待提示词输入框出现 - 大幅增加等待时间
    console.log('等待提示词输入框...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await waitForElement('textarea, input[type="text"], div[contenteditable="true"]', 10000);
    
    // 3. 输入提示词 - 增加间隔
    console.log('开始输入提示词...');
    await enterPrompt(prompt);
    
    // 4. 等待提示词输入完成并确保网站响应 - 大幅增加间隔
    console.log('等待提示词输入生效...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // 5. 点击立即生成按钮 - 增加前置等待
    console.log('准备点击生成按钮...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await clickGenerateButton();
    
    // 6. 等待生成完成 - 使用更长的默认等待时间
    console.log('等待生成完成...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await waitForGenerationComplete(Math.max(waitTime, 8000));
    
    // 7. 处理完成后额外等待，确保网站有时间处理
    console.log('等待页面响应...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    console.log(`第${index}个图片处理完成`);
}

async function uploadImage(imageFile, type) {
    console.log(`上传${type}图片: ${imageFile.name}`);
    
    // 查找上传区域
    const uploadAreas = await findUploadArea();
    if (!uploadAreas.length) {
        throw new Error('未找到上传区域');
    }

    // 选择对应的上传区域（首帧或尾帧）
    let uploadArea;
    if (type === '首帧') {
        uploadArea = uploadAreas[0];
    } else {
        uploadArea = uploadAreas[uploadAreas.length - 1];
    }

    // 创建文件输入并触发上传
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    
    return new Promise((resolve, reject) => {
        input.addEventListener('change', async function(e) {
            try {
                // 将dataURL转换为File对象
                const file = dataURLtoFile(imageFile.dataUrl, imageFile.name);
                
                // 创建数据传输对象
                const dt = new DataTransfer();
                dt.items.add(file);
                
                // 找到真正的文件输入元素
                const fileInput = uploadArea.querySelector('input[type="file"]') || 
                                uploadArea.closest('div').querySelector('input[type="file"]');
                
                if (fileInput) {
                    fileInput.files = dt.files;
                    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
                    
                    // 等待上传完成
                    await waitForUploadComplete();
                    resolve();
                } else {
                    reject(new Error('未找到文件输入元素'));
                }
            } catch (error) {
                reject(error);
            }
        });
        
        document.body.appendChild(input);
        
        // 将文件转换为File对象并设置
        const file = dataURLtoFile(imageFile.dataUrl, imageFile.name);
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        
        // 触发change事件
        input.dispatchEvent(new Event('change', { bubbles: true }));
        
        // 清理
        setTimeout(() => {
            if (input.parentNode) {
                input.parentNode.removeChild(input);
            }
        }, 1000);
        
        resolve();
    });
}

async function findUploadArea() {
    const selectors = [
        'div[class*="upload-area"]',
        'div[class*="UploadArea"]',
        'div[class*="image-upload"]',
        'div[role="button"][aria-label*="上传"]',
        'div[class*="dropzone"]'
    ];
    
    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
            return Array.from(elements);
        }
    }
    
    // 如果没有找到特定类名，尝试查找包含上传文字的区域
    const allDivs = document.querySelectorAll('div');
    const uploadAreas = Array.from(allDivs).filter(div => 
        div.textContent.includes('上传') || 
        div.textContent.includes('拖拽') || 
        div.textContent.includes('点击')
    );
    
    return uploadAreas;
}

async function enterPrompt(promptText) {
    console.log('开始输入提示词到网页:', promptText);
    
    // 等待提示词输入框完全加载
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // 根据Playwright定位信息，查找网页上的提示词输入框
    // 排除悬浮窗口的元素
    // 更精确的可灵网页提示词输入框定位
    const isKlingPage = window.location.href.includes('klingai.com');
    
    // 可灵网页特定的提示词输入框选择器
    const klingSelectors = [
        // 根据实际网页结构，这些应该是可灵网页的提示词输入框
        'div[role="textbox"]',
        'textarea[data-testid*="prompt"]',
        'input[data-testid*="prompt"]',
        'div[class*="prompt"] textarea',
        'div[class*="prompt"] input',
        'textarea[placeholder*="描述"]',
        'textarea[placeholder*="提示"]',
        // 更具体的选择器
        '[class*="TextArea"] textarea',
        '[class*="Input"] input[type="text"]',
        // 排除悬浮窗口的选择器
        'textarea:not([id*="floating"])',
        'input[type="text"]:not([id*="floating"])',
        'div[contenteditable="true"]:not([id*="floating"])'
    ];
    
    let promptInput = null;
    
    // 尝试使用可灵特定的选择器
    for (const selector of klingSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
            // 排除悬浮窗口内的元素
            if (element.closest('#kling-floating-window')) {
                continue;
            }
            
            // 检查是否是可见的输入框
            if (element.offsetParent !== null && element.offsetHeight > 0) {
                promptInput = element;
                break;
            }
        }
        if (promptInput) break;
    }
    
    // 如果没有找到，使用更智能的查找方式
    if (!promptInput) {
        // 查找所有文本输入框，排除悬浮窗口
        const allInputs = document.querySelectorAll('input[type="text"], textarea, div[contenteditable="true"]');
        const validInputs = Array.from(allInputs).filter(input => {
            return !input.closest('#kling-floating-window') && 
                   input.offsetParent !== null && 
                   input.offsetHeight > 0;
        });
        
        // 按优先级排序：有placeholder的优先，然后是可见的输入框
        validInputs.sort((a, b) => {
            const aHasPlaceholder = a.placeholder ? 1 : 0;
            const bHasPlaceholder = b.placeholder ? 1 : 0;
            return bHasPlaceholder - aHasPlaceholder;
        });
        
        if (validInputs.length > 0) {
            promptInput = validInputs[0];
        }
    }
    
    if (!promptInput) {
        const allInputs = document.querySelectorAll('input[type="text"], textarea, div[contenteditable="true"]');
        const validInputs = Array.from(allInputs).filter(input => {
            return !input.closest('#kling-floating-window') && 
                   input.offsetParent !== null && 
                   input.offsetHeight > 0;
        });
        
        console.error('=== 调试信息 ===');
        console.error('所有输入框:', validInputs);
        console.error('当前页面URL:', window.location.href);
        console.error('可灵页面判断:', window.location.href.includes('klingai.com'));
        
        // 输出所有可能的输入框信息
        validInputs.forEach((input, index) => {
            console.error(`输入框${index}:`, {
                tagName: input.tagName,
                id: input.id,
                className: input.className,
                placeholder: input.placeholder,
                ariaLabel: input.getAttribute('aria-label'),
                role: input.getAttribute('role'),
                type: input.type,
                contentEditable: input.contentEditable,
                offsetParent: input.offsetParent !== null,
                offsetHeight: input.offsetHeight,
                parentSelector: input.parentElement ? input.parentElement.className : '无父级'
            });
        });
        
        throw new Error('未找到可灵网页上的提示词输入框');
    }
    
    console.log('找到正确的提示词输入框:', promptInput);
    console.log('输入框属性:', {
        tagName: promptInput.tagName,
        id: promptInput.id,
        className: promptInput.className,
        placeholder: promptInput.placeholder,
        ariaLabel: promptInput.getAttribute('aria-label')
    });
    
    // 确保元素可见并可交互
    promptInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 清空原有内容
    promptInput.value = '';
    if (promptInput.contentEditable === 'true') {
        promptInput.innerHTML = '';
    }
    
    // 输入新的提示词
    promptInput.focus();
    
    // 使用多种事件确保输入生效
    promptInput.value = promptText;
    promptInput.dispatchEvent(new Event('input', { bubbles: true }));
    promptInput.dispatchEvent(new Event('change', { bubbles: true }));
    
    // 触发键盘事件，确保Vue/React等框架能捕获
    const keyboardEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    promptInput.dispatchEvent(keyboardEvent);
    
    // 对于contenteditable元素
    if (promptInput.contentEditable === 'true') {
        promptInput.innerHTML = promptText;
        promptInput.dispatchEvent(new Event('input', { bubbles: true }));
        promptInput.dispatchEvent(new Event('blur', { bubbles: true }));
    }
    
    // 验证输入是否成功
    setTimeout(() => {
        const currentValue = promptInput.value || promptInput.textContent || promptInput.innerHTML;
        console.log('验证输入结果:', {
            expected: promptText,
            actual: currentValue,
            success: currentValue.includes(promptText)
        });
        
        if (!currentValue.includes(promptText)) {
            console.warn('提示词输入验证失败，重试中...');
            // 再次尝试，使用更直接的方式
            promptInput.value = promptText;
            promptInput.dispatchEvent(new Event('input', { bubbles: true }));
            promptInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }, 500);
    
    console.log('提示词已成功输入到网页输入框');
}

async function clickGenerateButton() {
    console.log('点击立即生成按钮');
    
    const selectors = [
        'button:has-text("立即生成")',
        'button[class*="generate"]',
        'button[class*="submit"]',
        'button:contains("生成")',
        'button[type="submit"]'
    ];
    
    let generateButton = null;
    
    // 尝试多种选择器
    for (const selector of selectors) {
        if (selector.includes(':has-text')) {
            // 对于包含文本的选择器
            const buttons = document.querySelectorAll('button');
            generateButton = Array.from(buttons).find(btn => 
                btn.textContent.includes('立即生成') || 
                btn.textContent.includes('生成')
            );
        } else if (selector.includes(':contains')) {
            const buttons = document.querySelectorAll('button');
            generateButton = Array.from(buttons).find(btn => btn.textContent.includes('生成'));
        } else {
            generateButton = document.querySelector(selector);
        }
        
        if (generateButton) break;
    }
    
    if (!generateButton) {
        throw new Error('未找到立即生成按钮');
    }
    
    // 确保按钮可见并可点击
    generateButton.scrollIntoView({ behavior: 'smooth' });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    generateButton.click();
    console.log('已点击立即生成按钮');
}

async function waitForUploadComplete() {
    console.log('等待上传完成...');
    
    const uploadCompleteSelectors = [
        'img[src*="blob:"]',
        'img[src*="data:"]', 
        'div[class*="preview"]',
        'div[class*="success"]',
        'div[class*="complete"]'
    ];
    
    for (const selector of uploadCompleteSelectors) {
        const element = document.querySelector(selector);
        if (element) {
            console.log('上传完成');
            return;
        }
    }
    
    // 等待最多10秒
    await waitForElement(uploadCompleteSelectors.join(','), 10000);
}

async function waitForGenerationComplete(waitTime = 3000) {
    console.log(`等待生成完成，最大等待时间: ${waitTime}ms...`);
    
    // 使用用户自定义的等待时间
    await new Promise(resolve => setTimeout(resolve, waitTime));
    
    // 检查是否有成功提示或页面跳转
    const successIndicators = [
        'div[class*="success"]',
        'div[class*="completed"]',
        'div:contains("成功")',
        'div:contains("完成")'
    ];
    
    try {
        await waitForElement(successIndicators.join(','), Math.min(waitTime, 10000));
    } catch (error) {
        console.log('生成状态检测超时，继续下一步');
    }
}

async function waitForElement(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const startTime = Date.now();
        
        const checkElement = () => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }
            
            if (Date.now() - startTime > timeout) {
                reject(new Error(`元素 ${selector} 未找到`));
                return;
            }
            
            setTimeout(checkElement, 100);
        };
        
        checkElement();
    });
}

function dataURLtoFile(dataurl, filename) {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    
    return new File([u8arr], filename, { type: mime });
}
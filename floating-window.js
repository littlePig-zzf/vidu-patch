// 可移动悬浮窗口实现
class FloatingWindow {
    constructor() {
        this.isDragging = false;
        this.currentX = 0;
        this.currentY = 0;
        this.initialX = 0;
        this.initialY = 0;
        this.xOffset = 0;
        this.yOffset = 0;
        
        this.createFloatingWindow();
        this.loadSettings();
    }

    createFloatingWindow() {
        // 创建悬浮窗口容器
        this.window = document.createElement('div');
        this.window.id = 'kling-floating-window';
        this.window.innerHTML = `
            <div class="floating-header">
                <span class="floating-title">可灵自动提交工具</span>
                <div class="floating-controls">
                    <button class="floating-minimize" title="最小化" id="minimize-btn">−</button>
                    <button class="floating-close" title="关闭" id="close-btn">×</button>
                </div>
            </div>
            <div class="floating-content">
                <div class="form-group">
                    <label>选择图片文件夹:</label>
                    <input type="file" id="floating-folder-input" webkitdirectory directory multiple accept="image/*" style="display: none;">
                    <button id="floating-folder-btn" class="folder-btn">选择文件夹</button>
                    <div id="selected-folder" class="folder-info">未选择文件夹</div>
                </div>
                
                <div class="form-group">
                    <label>等待时间 (秒):</label>
                    <input type="number" id="floating-wait-time" value="8" min="5" max="30" class="wait-input">
                    <div class="speed-hint">建议设置8-15秒，避免操作过快导致网站提示</div>
                </div>
                
                <div class="form-group">
                    <label>提示词 (每行一个):</label>
                    <textarea id="floating-prompts" placeholder="请输入每个图片的提示词，每行对应一个图片" class="prompt-textarea"></textarea>
                </div>
                
                <div class="floating-actions">
                    <button id="floating-start-btn" class="action-btn primary">开始自动提交</button>
                    <button id="floating-clear-btn" class="action-btn secondary">清空</button>
                </div>
                
                <div id="floating-status" class="status-message"></div>
            </div>
        `;

        // 添加样式
        this.addStyles();
        document.body.appendChild(this.window);

        // 绑定事件
        this.bindEvents();
        
        // 初始化最小化状态
        this.isMinimized = false;
    }

    addStyles() {
        const style = document.createElement('style');
        style.textContent = `
            #kling-floating-window {
                position: fixed;
                top: 100px;
                right: 20px;
                width: 350px;
                background: white;
                border: 1px solid #ddd;
                border-radius: 8px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.15);
                z-index: 10000;
                font-family: Arial, sans-serif;
                font-size: 14px;
                cursor: move;
            }

            .floating-header {
                background: #007bff;
                color: white;
                padding: 8px 12px;
                border-radius: 8px 8px 0 0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                cursor: move;
                min-height: 35px;
            }

            .floating-title {
                font-weight: bold;
                cursor: move;
                font-size: 13px;
            }

            .floating-controls {
                display: flex;
                gap: 8px;
                align-items: center;
            }

            .floating-minimize, .floating-close {
                background: none;
                border: none;
                color: white;
                font-size: 16px;
                cursor: pointer;
                padding: 2px;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 3px;
                transition: background-color 0.2s;
            }

            .floating-minimize:hover, .floating-close:hover {
                background: rgba(255,255,255,0.2);
            }

            
            #kling-floating-window.minimized {
                height: auto !important;
                width: 200px !important;
            }

            #kling-floating-window.minimized .floating-content {
                display: none !important;
            }

            #kling-floating-window.minimized .floating-header {
                border-radius: 8px !important;
            }

            #kling-floating-window.minimized .floating-controls {
                margin-left: auto;
            }

            .floating-close:hover {
                background: rgba(255,255,255,0.2);
                border-radius: 50%;
            }

            .floating-content {
                padding: 15px;
                cursor: default;
            }

            .form-group {
                margin-bottom: 12px;
            }

            .form-group label {
                display: block;
                margin-bottom: 4px;
                font-weight: bold;
                color: #333;
            }

            .folder-btn, .action-btn {
                width: 100%;
                padding: 8px 12px;
                border: 1px solid #ddd;
                border-radius: 4px;
                cursor: pointer;
                font-size: 14px;
            }

            .folder-btn {
                background: #f8f9fa;
                color: #333;
            }

            .folder-btn:hover {
                background: #e9ecef;
            }

            .action-btn.primary {
                background: #007bff;
                color: white;
                border: none;
            }

            .action-btn.primary:hover {
                background: #0056b3;
            }

            .action-btn.secondary {
                background: #6c757d;
                color: white;
                border: none;
                margin-top: 5px;
            }

            .action-btn.secondary:hover {
                background: #545b62;
            }

            .wait-input, .prompt-textarea {
                width: 100%;
                padding: 6px 10px;
                border: 1px solid #ddd;
                border-radius: 4px;
                font-size: 14px;
                box-sizing: border-box;
            }

            .speed-hint {
                font-size: 11px;
                color: #666;
                margin-top: 5px;
                font-style: italic;
            }

            .wait-input {
                height: 32px;
            }

            .prompt-textarea {
                height: 80px;
                resize: vertical;
                font-family: Arial, sans-serif;
            }

            .folder-info {
                margin-top: 5px;
                font-size: 12px;
                color: #666;
                word-break: break-all;
            }

            .floating-actions {
                display: flex;
                flex-direction: column;
                gap: 5px;
            }

            .status-message {
                margin-top: 10px;
                padding: 8px;
                border-radius: 4px;
                font-size: 12px;
                display: none;
            }

            .status-message.success {
                background: #d4edda;
                color: #155724;
                border: 1px solid #c3e6cb;
            }

            .status-message.error {
                background: #f8d7da;
                color: #721c24;
                border: 1px solid #f5c6cb;
            }

            .status-message.info {
                background: #d1ecf1;
                color: #0c5460;
                border: 1px solid #bee5eb;
            }
        `;
        
        if (!document.querySelector('#kling-floating-styles')) {
            style.id = 'kling-floating-styles';
            document.head.appendChild(style);
        }
    }

    bindEvents() {
        const header = this.window.querySelector('.floating-header');
        const closeBtn = this.window.querySelector('#close-btn');
        const minimizeBtn = this.window.querySelector('#minimize-btn');
        const folderBtn = this.window.querySelector('#floating-folder-btn');
        const folderInput = this.window.querySelector('#floating-folder-input');
        const startBtn = this.window.querySelector('#floating-start-btn');
        const clearBtn = this.window.querySelector('#floating-clear-btn');

        // 拖拽功能
        header.addEventListener('mousedown', this.dragStart.bind(this));
        document.addEventListener('mousemove', this.drag.bind(this));
        document.addEventListener('mouseup', this.dragEnd.bind(this));

        // 最小化按钮
        minimizeBtn.addEventListener('click', () => {
            this.toggleMinimize();
        });

        // 关闭按钮
        closeBtn.addEventListener('click', () => {
            this.hide();
        });

        // 文件夹选择
        folderBtn.addEventListener('click', () => {
            folderInput.click();
        });

        folderInput.addEventListener('change', (e) => {
            this.handleFolderSelection(e.target.files);
        });

        // 开始按钮
        startBtn.addEventListener('click', () => {
            this.startProcessing();
        });

        // 清空按钮
        clearBtn.addEventListener('click', () => {
            this.clearAll();
        });

        // 保存设置
        this.window.querySelector('#floating-wait-time').addEventListener('change', () => {
            this.saveSettings();
        });

        this.window.querySelector('#floating-prompts').addEventListener('input', () => {
            this.saveSettings();
        });
    }

    dragStart(e) {
        if (e.target.classList.contains('floating-close')) return;
        
        this.initialX = e.clientX - this.xOffset;
        this.initialY = e.clientY - this.yOffset;

        if (e.target.closest('.floating-header')) {
            this.isDragging = true;
        }
    }

    drag(e) {
        if (this.isDragging) {
            e.preventDefault();
            this.currentX = e.clientX - this.initialX;
            this.currentY = e.clientY - this.initialY;

            this.xOffset = this.currentX;
            this.yOffset = this.currentY;

            this.window.style.transform = `translate3d(${this.currentX}px, ${this.currentY}px, 0)`;
        }
    }

    dragEnd(e) {
        this.initialX = this.currentX;
        this.initialY = this.currentY;
        this.isDragging = false;
    }

    handleFolderSelection(files) {
        // 筛选图片文件
        const imageFiles = Array.from(files).filter(file => 
            file.type.startsWith('image/') && 
            /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(file.name)
        );
        
        if (imageFiles.length > 0) {
            const folderName = files[0].webkitRelativePath.split('/')[0];
            this.window.querySelector('#selected-folder').textContent = 
                `已选择: ${folderName} (${imageFiles.length}张图片, 共${files.length}个文件)`;
            
            // 保存筛选后的图片文件
            this.imageFiles = imageFiles;
            this.saveSettings();
        } else {
            this.window.querySelector('#selected-folder').textContent = '未找到图片文件';
            this.imageFiles = [];
        }
    }

    async startProcessing() {
        const files = this.imageFiles || [];
        const waitTime = parseInt(this.window.querySelector('#floating-wait-time').value) || 3;
        const prompts = this.window.querySelector('#floating-prompts').value.trim().split('\n').filter(p => p.trim());

        if (files.length === 0) {
            this.showStatus('请选择包含图片的文件夹', 'error');
            return;
        }

        if (prompts.length === 0) {
            this.showStatus('请输入提示词', 'error');
            return;
        }

        if (files.length !== prompts.length) {
            const confirmed = confirm(
                `图片数量(${files.length})与提示词数量(${prompts.length})不匹配！\n` +
                `图片：${files.length}张\n` +
                `提示词：${prompts.length}个\n\n` +
                `是否继续？系统将按较少数量处理。`
            );
            
            if (!confirmed) {
                return;
            }
            
            // 按较少数量处理
            const minCount = Math.min(files.length, prompts.length);
            files.splice(minCount);
            prompts.splice(minCount);
        }

        // 按文件名排序
        const sortedFiles = Array.from(files).sort((a, b) => {
            const aNum = parseInt(a.name.match(/\d+/)?.[0] || '0');
            const bNum = parseInt(b.name.match(/\d+/)?.[0] || '0');
            return aNum - bNum;
        });

        try {
            this.window.querySelector('#floating-start-btn').disabled = true;
            this.window.querySelector('#floating-start-btn').textContent = '处理中...';

            for (let i = 0; i < sortedFiles.length; i++) {
                const file = sortedFiles[i];
                const prompt = prompts[i];

                this.showStatus(`正在处理第${i + 1}个图片: ${file.name}`, 'info');

                // 发送到content script处理
                const imageData = await this.fileToDataURL(file);
                await this.processImage(file, prompt, i + 1, sortedFiles.length, waitTime * 1000, imageData);

                // 使用自定义等待时间
                await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
            }

            this.showStatus('所有图片处理完成！', 'success');
            
            // 任务完成提示
            this.showCompleteNotification(sortedFiles.length);
            
        } catch (error) {
            console.error('处理错误:', error);
            this.showStatus(`处理失败: ${error.message}`, 'error');
        } finally {
            this.window.querySelector('#floating-start-btn').disabled = false;
            this.window.querySelector('#floating-start-btn').textContent = '开始自动提交';
        }
    }

    async processImage(file, prompt, index, total, waitTime, imageData) {
        return new Promise((resolve, reject) => {
            // 创建自定义事件来处理图片
            const event = new CustomEvent('processKlingImage', {
                detail: {
                    imageFile: { name: file.name, dataUrl: imageData },
                    prompt: prompt,
                    index: index,
                    total: total,
                    waitTime: waitTime
                }
            });
            
            document.dispatchEvent(event);
            
            // 监听处理完成
            const handler = (e) => {
                if (e.detail.index === index) {
                    document.removeEventListener('klingImageProcessed', handler);
                    resolve();
                }
            };
            
            document.addEventListener('klingImageProcessed', handler);
            
            // 超时处理
            setTimeout(() => {
                document.removeEventListener('klingImageProcessed', handler);
                resolve(); // 超时也继续
            }, waitTime + 10000);
        });
    }

    fileToDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    showCompleteNotification(totalImages) {
        // 创建完成通知弹窗
        const notification = document.createElement('div');
        notification.id = 'kling-complete-notification';
        notification.innerHTML = `
            <div class="notification-overlay">
                <div class="notification-content">
                    <div class="notification-icon">🎉</div>
                    <div class="notification-title">任务完成！</div>
                    <div class="notification-message">
                        已成功提交 ${totalImages} 个图片生成任务
                        <br>
                        请前往可灵网页查看生成结果
                    </div>
                    <button class="notification-close" onclick="this.parentElement.parentElement.remove()">知道了</button>
                </div>
            </div>
        `;

        // 添加通知样式
        const style = document.createElement('style');
        style.textContent = `
            #kling-complete-notification {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 100000;
                font-family: Arial, sans-serif;
            }

            .notification-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .notification-content {
                background: white;
                padding: 30px;
                border-radius: 10px;
                text-align: center;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
                max-width: 400px;
                margin: 20px;
                animation: notificationPop 0.3s ease-out;
            }

            @keyframes notificationPop {
                0% { transform: scale(0.7); opacity: 0; }
                100% { transform: scale(1); opacity: 1; }
            }

            .notification-icon {
                font-size: 48px;
                margin-bottom: 15px;
            }

            .notification-title {
                font-size: 24px;
                font-weight: bold;
                color: #007bff;
                margin-bottom: 10px;
            }

            .notification-message {
                font-size: 16px;
                color: #666;
                margin-bottom: 20px;
                line-height: 1.5;
            }

            .notification-close {
                background: #007bff;
                color: white;
                border: none;
                padding: 10px 30px;
                border-radius: 5px;
                font-size: 16px;
                cursor: pointer;
                transition: background-color 0.3s;
            }

            .notification-close:hover {
                background: #0056b3;
            }
        `;

        if (!document.querySelector('#kling-notification-styles')) {
            style.id = 'kling-notification-styles';
            document.head.appendChild(style);
        }

        document.body.appendChild(notification);

        // 播放完成音效
        this.playCompleteSound();

        // 3秒后自动关闭
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    }

    playCompleteSound() {
        // 创建音频上下文和音效
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // 创建成功提示音效
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5音符
            oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5音符
            oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5音符
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);
        } catch (error) {
            console.log('无法播放音效:', error);
            // 备用：使用系统提示音
            const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmFgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
            audio.play().catch(() => {});
        }
    }

    clearAll() {
        this.window.querySelector('#floating-folder-input').value = '';
        this.window.querySelector('#selected-folder').textContent = '未选择文件夹';
        this.window.querySelector('#floating-prompts').value = '';
        this.window.querySelector('#floating-wait-time').value = '3';
        this.hideStatus();
        this.saveSettings();
    }

    showStatus(message, type) {
        const status = this.window.querySelector('#floating-status');
        status.textContent = message;
        status.className = `status-message ${type}`;
        status.style.display = 'block';

        if (type === 'success') {
            setTimeout(() => this.hideStatus(), 3000);
        }
    }

    hideStatus() {
        const status = this.window.querySelector('#floating-status');
        status.style.display = 'none';
    }

    saveSettings() {
        const settings = {
            waitTime: this.window.querySelector('#floating-wait-time').value,
            prompts: this.window.querySelector('#floating-prompts').value
        };
        localStorage.setItem('klingAutoSettings', JSON.stringify(settings));
    }

    loadSettings() {
        const saved = localStorage.getItem('klingAutoSettings');
        if (saved) {
            const settings = JSON.parse(saved);
            this.window.querySelector('#floating-wait-time').value = settings.waitTime || '3';
            this.window.querySelector('#floating-prompts').value = settings.prompts || '';
        }
    }

    show() {
        this.window.style.display = 'block';
    }

    hide() {
        this.window.style.display = 'none';
    }

    toggle() {
        if (this.window.style.display === 'none' || !this.window.style.display) {
            this.show();
        } else {
            this.hide();
        }
    }

    toggleMinimize() {
        console.log('切换最小化状态，当前:', this.isMinimized);
        this.isMinimized = !this.isMinimized;
        
        const minimizeBtn = this.window.querySelector('#minimize-btn');
        if (!minimizeBtn) {
            console.error('找不到最小化按钮');
            return;
        }
        
        if (this.isMinimized) {
            this.window.classList.add('minimized');
            minimizeBtn.textContent = '□';
            minimizeBtn.title = '还原';
            console.log('已最小化');
        } else {
            this.window.classList.remove('minimized');
            minimizeBtn.textContent = '−';
            minimizeBtn.title = '最小化';
            console.log('已还原');
        }
    }
}

// 初始化悬浮窗口
let floatingWindow;

function initFloatingWindow() {
    if (!floatingWindow) {
        floatingWindow = new FloatingWindow();
    }
    return floatingWindow;
}

// 创建浮动按钮来显示/隐藏窗口
function createFloatingButton() {
    const button = document.createElement('div');
    button.id = 'kling-toggle-button';
    button.innerHTML = '🎬';
    button.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 60px;
        height: 60px;
        background: linear-gradient(135deg, #007bff, #0056b3);
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 28px;
        cursor: pointer;
        box-shadow: 0 4px 15px rgba(0,123,255,0.4);
        z-index: 10001;
        user-select: none;
        transition: all 0.3s ease;
        border: 3px solid white;
        animation: pulse 2s infinite;
    `;
    
    // 添加悬停效果
    button.addEventListener('mouseenter', () => {
        button.style.transform = 'scale(1.1)';
        button.style.boxShadow = '0 6px 20px rgba(0,123,255,0.6)';
    });
    
    button.addEventListener('mouseleave', () => {
        button.style.transform = 'scale(1)';
        button.style.boxShadow = '0 4px 15px rgba(0,123,255,0.4)';
    });
    
    button.addEventListener('click', () => {
        initFloatingWindow().toggle();
    });
    
    // 添加脉冲动画
    const pulseStyle = document.createElement('style');
    pulseStyle.textContent = `
        @keyframes pulse {
            0% { box-shadow: 0 4px 15px rgba(0,123,255,0.4); }
            50% { box-shadow: 0 4px 25px rgba(0,123,255,0.8); }
            100% { box-shadow: 0 4px 15px rgba(0,123,255,0.4); }
        }
    `;
    
    if (!document.querySelector('#kling-pulse-style')) {
        pulseStyle.id = 'kling-pulse-style';
        document.head.appendChild(pulseStyle);
    }
    
    document.body.appendChild(button);
    
    // 添加提示文字
    const tooltip = document.createElement('div');
    tooltip.id = 'kling-button-tooltip';
    tooltip.textContent = '点击打开可灵自动提交工具';
    tooltip.style.cssText = `
        position: fixed;
        bottom: 85px;
        right: 20px;
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 8px 12px;
        border-radius: 5px;
        font-size: 12px;
        white-space: nowrap;
        opacity: 0;
        transition: opacity 0.3s;
        z-index: 10000;
        pointer-events: none;
    `;
    
    button.addEventListener('mouseenter', () => {
        tooltip.style.opacity = '1';
    });
    
    button.addEventListener('mouseleave', () => {
        tooltip.style.opacity = '0';
    });
    
    document.body.appendChild(tooltip);
}

// 注入到页面
function initPlugin() {
    createFloatingButton();
    // 初始化悬浮窗口但不显示
    initFloatingWindow();
    
    // 隐藏悬浮窗口
    if (floatingWindow) {
        floatingWindow.hide();
    }
    
    // 监听重新初始化事件
    document.addEventListener('reinitFloatingWindow', () => {
        if (floatingWindow) {
            floatingWindow.show();
        } else {
            initFloatingWindow().show();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlugin);
} else {
    initPlugin();
}

// 暴露到全局
window.initFloatingWindow = initFloatingWindow;
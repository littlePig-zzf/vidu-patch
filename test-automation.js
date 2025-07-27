// 独立的Playwright测试脚本，用于验证插件功能
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function testKlingAutomation() {
    const browser = await chromium.launch({ 
        headless: false,
        args: [
            `--disable-extensions-except=${__dirname}`,
            `--load-extension=${__dirname}`
        ]
    });
    
    const context = await browser.newContext();
    const page = await context.newPage();
    
    try {
        // 1. 导航到可灵网页
        await page.goto('https://app.klingai.com/cn/image-to-video/frame-mode/');
        
        // 2. 等待页面加载
        await page.waitForLoadState('networkidle');
        
        // 3. 模拟插件操作
        console.log('页面已加载，等待插件操作...');
        
        // 4. 测试图片上传功能
        const testImagePath = path.join(__dirname, 'test-images', '001.jpg');
        
        if (fs.existsSync(testImagePath)) {
            console.log('找到测试图片，开始上传测试...');
            
            // 查找上传区域
            const uploadArea = await page.locator('div[class*="upload"], div[class*="Upload"]');
            await uploadArea.first().waitFor({ state: 'visible' });
            
            // 上传图片
            const fileInput = await uploadArea.first().locator('input[type="file"]').first();
            await fileInput.setInputFiles(testImagePath);
            
            // 等待上传完成
            await page.waitForTimeout(3000);
            
            // 输入提示词
            const promptInput = await page.locator('textarea, input[type="text"]').first();
            await promptInput.fill('测试提示词：一个美丽的风景');
            
            // 点击生成按钮
            const generateBtn = await page.getByRole('button', { name: '立即生成' });
            await generateBtn.click();
            
            console.log('测试完成！');
        } else {
            console.log('未找到测试图片，请创建 test-images/001.jpg 进行测试');
        }
        
    } catch (error) {
        console.error('测试失败:', error);
    } finally {
        // 保持浏览器打开以便观察
        // await browser.close();
    }
}

// 创建测试图片目录和示例图片
function setupTestImages() {
    const testDir = path.join(__dirname, 'test-images');
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir);
        console.log('已创建测试图片目录：', testDir);
        console.log('请将测试图片命名为 001.jpg, 002.jpg 等放入此目录');
    }
}

// 运行设置和测试
setupTestImages();
// testKlingAutomation(); // 取消注释运行测试

module.exports = { testKlingAutomation };
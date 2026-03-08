// Background script for handling screenshot operations
let activeTabId = null;
let countdownInterval = null;
let screenshotDataUrl = null;

// Helper function to capture a screenshot of the current tab
async function captureVisibleTab() {
  try {
    return await chrome.tabs.captureVisibleTab(null, { format: 'png' });
  } catch (error) {
    console.error('Error capturing visible tab:', error);
    return null;
  }
}

// Capture the visible area of the current tab
async function captureVisibleArea(tabId) {
  const dataUrl = await captureVisibleTab();
  return { success: !!dataUrl, dataUrl };
}

// Capture full page screenshot by scrolling and stitching
async function captureFullPage(tabId) {
  try {
    // Inject the script to get page dimensions first
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        return {
          scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          scrollHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio || 1
        };
      }
    });
    
    // Get dimensions from the injected script result
    const dimensions = results[0].result;
    const { scrollWidth, scrollHeight, viewportWidth, viewportHeight, devicePixelRatio } = dimensions;
    
    // Save the original scroll position
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        window._originalScrollX = window.scrollX;
        window._originalScrollY = window.scrollY;
      }
    });
    
    // Create a canvas element in the background script
    const canvas = document.createElement('canvas');
    canvas.width = scrollWidth;
    canvas.height = scrollHeight;
    const ctx = canvas.getContext('2d');
    
    // Calculate the number of screenshots needed
    const columns = Math.ceil(scrollWidth / viewportWidth);
    const rows = Math.ceil(scrollHeight / viewportHeight);
    
    // Capture screenshots by scrolling through the page
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        // Scroll to the position
        const scrollX = col * viewportWidth;
        const scrollY = row * viewportHeight;
        
        await chrome.scripting.executeScript({
          target: { tabId },
          func: (x, y) => { window.scrollTo(x, y); },
          args: [scrollX, scrollY]
        });
        
        // Give time for the page to render after scrolling
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Capture the viewport
        const dataUrl = await captureVisibleTab();
        
        // Create an image from the dataUrl
        if (dataUrl) {
          const img = new Image();
          await new Promise(resolve => {
            img.onload = resolve;
            img.src = dataUrl;
          });
          
          // Draw the captured area on the canvas
          ctx.drawImage(img, scrollX, scrollY);
        }
      }
    }
    
    // Restore original scroll position
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        if (window._originalScrollX !== undefined && window._originalScrollY !== undefined) {
          window.scrollTo(window._originalScrollX, window._originalScrollY);
        }
      }
    });
    
    // Convert canvas to dataURL
    const dataUrl = canvas.toDataURL('image/png');
    
    return { success: true, dataUrl };
  } catch (error) {
    console.error('Error capturing full page:', error);
    return { success: false, error: error.message };
  }
}

// Start element selection mode
async function startElementSelection(tabId) {
  try {
    // First inject html2canvas library
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        if (!document.querySelector('#html2canvas-script')) {
          const script = document.createElement('script');
          script.id = 'html2canvas-script';
          script.src = 'https://html2canvas.hertzen.com/dist/html2canvas.min.js';
          document.head.appendChild(script);
        }
      }
    });
    
    // Give time for the script to load
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Send message to content script to start selection mode
    chrome.tabs.sendMessage(tabId, { action: 'startElementSelection' });
    
    return { success: true };
  } catch (error) {
    console.error('Error starting element selection:', error);
    return { success: false, error: error.message };
  }
}

// Set up delayed capture with countdown
async function captureWithDelay(tabId, delay) {
  try {
    // Inject countdown UI scripts
    await chrome.scripting.executeScript({
      target: { tabId },
      func: injectCountdownStyles
    });
    
    let countdown = delay;
    
    // Clear any existing interval
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }
    
    // Show initial countdown
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (count) => {
        // Create countdown element if it doesn't exist
        let overlay = document.getElementById('screenshot-countdown-overlay');
        if (!overlay) {
          overlay = document.createElement('div');
          overlay.id = 'screenshot-countdown-overlay';
          overlay.style.position = 'fixed';
          overlay.style.top = '0';
          overlay.style.left = '0';
          overlay.style.width = '100%';
          overlay.style.height = '100%';
          overlay.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
          overlay.style.zIndex = '999999';
          overlay.style.display = 'flex';
          overlay.style.alignItems = 'center';
          overlay.style.justifyContent = 'center';
          
          const countdownEl = document.createElement('div');
          countdownEl.id = 'screenshot-countdown';
          countdownEl.style.fontSize = '120px';
          countdownEl.style.color = 'white';
          countdownEl.style.textShadow = '0 0 10px rgba(0, 0, 0, 0.7)';
          countdownEl.style.fontFamily = 'sans-serif';
          countdownEl.style.animation = 'pulse 1s infinite alternate';
          
          overlay.appendChild(countdownEl);
          document.body.appendChild(overlay);
          
          // Add animation keyframes
          const style = document.createElement('style');
          style.textContent = `
            @keyframes pulse {
              from { transform: scale(1); opacity: 0.8; }
              to { transform: scale(1.1); opacity: 1; }
            }
          `;
          document.head.appendChild(style);
        }
        
        // Update countdown value
        const countdownEl = document.getElementById('screenshot-countdown');
        countdownEl.textContent = count;
      },
      args: [countdown]
    });
    
    // Start countdown
    countdownInterval = setInterval(async () => {
      countdown--;
      
      // Update countdown
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (count) => {
          const countdownEl = document.getElementById('screenshot-countdown');
          if (countdownEl) {
            countdownEl.textContent = count;
          }
        },
        args: [countdown]
      });
      
      // When countdown reaches 0, take screenshot
      if (countdown <= 0) {
        clearInterval(countdownInterval);
        countdownInterval = null;
        
        // Hide countdown
        await chrome.scripting.executeScript({
          target: { tabId },
          func: () => {
            const overlay = document.getElementById('screenshot-countdown-overlay');
            if (overlay) {
              overlay.style.display = 'none';
            }
          }
        });
        
        // Take screenshot after a short delay to ensure UI is hidden
        setTimeout(async () => {
          const dataUrl = await captureVisibleTab();
          if (dataUrl) {
            screenshotDataUrl = dataUrl;
            // Notify popup if it's open
            chrome.runtime.sendMessage({
              action: 'screenshotCaptured',
              dataUrl
            });
          }
        }, 100);
      }
    }, 1000);
    
    return { success: true };
  } catch (error) {
    console.error('Error in delayed capture:', error);
    return { success: false, error: error.message };
  }
}

function injectCountdownStyles() {
  // This function will be injected into the page
  // It doesn't need to do anything, as styles are added when showing the countdown
}

// Download a screenshot
async function downloadScreenshot(dataUrl, filename) {
  try {
    await chrome.downloads.download({
      url: dataUrl,
      filename: filename,
      saveAs: false
    });
    return { success: true };
  } catch (error) {
    console.error('Error downloading screenshot:', error);
    return { success: false, error: error.message };
  }
}

// Message listeners
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Keep track of the active tab
  if (sender.tab) {
    activeTabId = sender.tab.id;
  }
  
  // Handle different actions
  switch (message.action) {
    case 'captureVisibleArea':
      captureVisibleArea(sender.tab ? sender.tab.id : activeTabId).then(sendResponse);
      return true; // Indicate async response
      
    case 'captureFullPage':
      captureFullPage(sender.tab ? sender.tab.id : activeTabId).then(sendResponse);
      return true;
      
    case 'startElementSelection':
      startElementSelection(sender.tab ? sender.tab.id : activeTabId).then(sendResponse);
      return true;
      
    case 'captureWithDelay':
      captureWithDelay(sender.tab ? sender.tab.id : activeTabId, message.delay).then(sendResponse);
      return true;
      
    case 'elementCaptured':
      // Handle element screenshot captured by content script
      screenshotDataUrl = message.dataUrl;
      chrome.runtime.sendMessage({
        action: 'screenshotCaptured',
        dataUrl: message.dataUrl
      });
      return false;
      
    case 'downloadScreenshot':
      downloadScreenshot(message.dataUrl, message.filename).then(sendResponse);
      return true;
      
    case 'getLatestScreenshot':
      // Return the latest screenshot if available
      if (screenshotDataUrl) {
        sendResponse({ success: true, dataUrl: screenshotDataUrl });
      } else {
        sendResponse({ success: false });
      }
      return false;
  }
});

// When extension icon is clicked, ensure we have the latest tab ID
chrome.action.onClicked.addListener((tab) => {
  activeTabId = tab.id;
});

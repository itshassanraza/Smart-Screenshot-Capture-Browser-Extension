// Content script for Advanced Screenshot extension
let selectionMode = false;
let selectedElement = null;
let overlayElements = [];

// Create and append styles for the selection UI
function injectStyles() {
  // Remove any existing styles first
  const existingStyle = document.getElementById('screenshot-extension-styles');
  if (existingStyle) {
    existingStyle.remove();
  }
  
  const style = document.createElement('style');
  style.id = 'screenshot-extension-styles';
  style.textContent = `
    .screenshot-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      z-index: 2147483647; /* Maximum z-index value */
      display: flex;
      align-items: center;
      justify-content: center;
    }
    
    .screenshot-countdown {
      font-size: 120px;
      color: white;
      text-shadow: 0 0 10px rgba(0, 0, 0, 0.7);
      font-family: sans-serif;
      animation: screenshot-pulse 1s infinite alternate;
    }
    
    .screenshot-selector {
      position: absolute;
      border: 2px solid #7c3aed;
      background-color: rgba(124, 58, 237, 0.1);
      pointer-events: none;
      z-index: 2147483646;
      box-shadow: 0 0 0 2000px rgba(0, 0, 0, 0.5);
    }
    
    .screenshot-tooltip {
      position: fixed;
      background-color: #1e1e2e;
      color: white;
      padding: 8px 12px;
      border-radius: 4px;
      font-family: sans-serif;
      font-size: 14px;
      pointer-events: none;
      z-index: 2147483647;
      border: 1px solid #383854;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    }
    
    @keyframes screenshot-pulse {
      from { transform: scale(1); opacity: 0.8; }
      to { transform: scale(1.1); opacity: 1; }
    }
  `;
  document.head.appendChild(style);
}

// Show countdown UI
function showCountdown(seconds) {
  removeOverlays();
  
  const overlay = document.createElement('div');
  overlay.className = 'screenshot-overlay';
  
  const countdown = document.createElement('div');
  countdown.className = 'screenshot-countdown';
  countdown.textContent = seconds;
  
  overlay.appendChild(countdown);
  document.body.appendChild(overlay);
  overlayElements.push(overlay);
}

// Remove all overlay elements
function removeOverlays() {
  overlayElements.forEach(element => {
    if (element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
  });
  overlayElements = [];
}

// Start element selection mode
function startElementSelection() {
  if (selectionMode) {
    endSelectionMode();
  }
  
  // Make sure styles are injected
  injectStyles();
  
  selectionMode = true;
  selectedElement = null;
  
  // Create selection indicator
  const selector = document.createElement('div');
  selector.className = 'screenshot-selector';
  document.body.appendChild(selector);
  overlayElements.push(selector);
  
  // Create tooltip
  const tooltip = document.createElement('div');
  tooltip.className = 'screenshot-tooltip';
  tooltip.textContent = 'Click to capture element';
  document.body.appendChild(tooltip);
  overlayElements.push(tooltip);
  
  // Show instructions tooltip
  const instructions = document.createElement('div');
  instructions.className = 'screenshot-tooltip';
  instructions.textContent = 'Hover over an element and click to capture it. Press ESC to cancel.';
  instructions.style.top = '20px';
  instructions.style.left = '50%';
  instructions.style.transform = 'translateX(-50%)';
  document.body.appendChild(instructions);
  overlayElements.push(instructions);
  
  // Handle mouse movement
  document.addEventListener('mousemove', handleMouseMove);
  
  // Handle element selection
  document.addEventListener('click', handleElementClick);
  
  // Handle ESC key to cancel
  document.addEventListener('keydown', handleKeyDown);
  
  console.log('Element selection mode started');
}

// Handle mouse movement during element selection
function handleMouseMove(event) {
  if (!selectionMode) return;
  
  // Prevent any other events
  event.preventDefault();
  event.stopPropagation();
  
  // Get element under cursor (but not our overlay elements)
  const elements = document.elementsFromPoint(event.clientX, event.clientY);
  const targetElement = elements.find(el => !overlayElements.includes(el));
  
  if (targetElement) {
    selectedElement = targetElement;
    
    // Update selector position and size
    const selector = document.querySelector('.screenshot-selector');
    if (selector) {
      const rect = targetElement.getBoundingClientRect();
      
      selector.style.left = `${rect.left}px`;
      selector.style.top = `${rect.top}px`;
      selector.style.width = `${rect.width}px`;
      selector.style.height = `${rect.height}px`;
    }
    
    // Update tooltip position
    const tooltip = document.querySelector('.screenshot-tooltip:not([style*="top"])');
    if (tooltip) {
      tooltip.style.left = `${event.clientX + 10}px`;
      tooltip.style.top = `${event.clientY + 10}px`;
      tooltip.textContent = `${targetElement.tagName.toLowerCase()}${targetElement.id ? `#${targetElement.id}` : ''}`;
    }
  }
}

// Handle element selection click
function handleElementClick(event) {
  if (!selectionMode || !selectedElement) return;
  
  // Prevent default behavior
  event.preventDefault();
  event.stopPropagation();
  
  // Capture the selected element
  captureElement(selectedElement);
  
  // Clean up
  endSelectionMode();
}

// Handle key press during selection
function handleKeyDown(event) {
  if (event.key === 'Escape' && selectionMode) {
    endSelectionMode();
  }
}

// End element selection mode
function endSelectionMode() {
  if (!selectionMode) return;
  
  selectionMode = false;
  
  // Remove event listeners
  document.removeEventListener('mousemove', handleMouseMove);
  document.removeEventListener('click', handleElementClick);
  document.removeEventListener('keydown', handleKeyDown);
  
  // Remove overlay elements
  removeOverlays();
  
  console.log('Element selection mode ended');
}

// Capture a specific element
function captureElement(element) {
  // Check if html2canvas is available
  if (typeof html2canvas === 'undefined') {
    console.log('html2canvas not found, waiting for it to load...');
    // Wait for html2canvas to be available (should be injected by background script)
    const checkInterval = setInterval(() => {
      if (typeof html2canvas !== 'undefined') {
        clearInterval(checkInterval);
        captureWithHtml2Canvas(element);
      }
    }, 200);
    
    // Set a timeout to stop checking after 5 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      if (typeof html2canvas === 'undefined') {
        console.error('html2canvas could not be loaded');
        chrome.runtime.sendMessage({
          action: 'elementCaptureError',
          error: 'html2canvas library could not be loaded'
        });
      }
    }, 5000);
  } else {
    captureWithHtml2Canvas(element);
  }
}

// Use html2canvas to capture an element
function captureWithHtml2Canvas(element) {
  console.log('Capturing element with html2canvas...');
  
  // Hide overlays temporarily for the screenshot
  overlayElements.forEach(el => {
    if (el && el.style) el.style.display = 'none';
  });
  
  // Capture the element
  html2canvas(element, {
    backgroundColor: null,
    logging: false,
    useCORS: true,
    scale: window.devicePixelRatio || 1,
    allowTaint: true,
    foreignObjectRendering: false
  }).then(canvas => {
    // Restore overlays
    overlayElements.forEach(el => {
      if (el && el.style) el.style.display = '';
    });
    
    // Get the data URL
    const dataUrl = canvas.toDataURL('image/png');
    console.log('Element captured successfully');
    
    // Send the captured element back to the background script
    chrome.runtime.sendMessage({
      action: 'elementCaptured',
      dataUrl: dataUrl
    });
  }).catch(error => {
    console.error('Error capturing element:', error);
    chrome.runtime.sendMessage({
      action: 'elementCaptureError',
      error: error.message
    });
  });
}

// Handle messages from the background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message.action);
  
  switch (message.action) {
    case 'startElementSelection':
      injectStyles();
      startElementSelection();
      sendResponse({ success: true });
      break;
      
    case 'showCountdown':
      injectStyles();
      showCountdown(message.countdown);
      sendResponse({ success: true });
      break;
      
    case 'hideCountdown':
      removeOverlays();
      sendResponse({ success: true });
      break;
  }
  
  return true; // Indicate async response
});

// Initialize
console.log('Advanced Screenshot content script loaded');

// Fallback for older browsers
if (!document.elementsFromPoint) {
  document.elementsFromPoint = function(x, y) {
    const elements = [];
    let element = document.elementFromPoint(x, y);
    
    while (element && element !== document.documentElement) {
      elements.push(element);
      // Temporarily hide this element
      const originalDisplay = element.style.display;
      element.style.display = 'none';
      // Get the element behind it
      element = document.elementFromPoint(x, y);
      // Restore the original element
      elements[elements.length - 1].style.display = originalDisplay;
    }
    
    return elements;
  };
}

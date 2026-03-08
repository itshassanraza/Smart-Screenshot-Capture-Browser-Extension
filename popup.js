document.addEventListener('DOMContentLoaded', () => {
  // DOM elements
  const fullPageBtn = document.getElementById('fullPage');
  const visibleAreaBtn = document.getElementById('visibleArea');
  const selectElementBtn = document.getElementById('selectElement');
  const delayedCaptureBtn = document.getElementById('delayedCapture');
  const delayOptions = document.getElementById('delay-options');
  const delayRange = document.getElementById('delay-range');
  const delayValue = document.getElementById('delay-value');
  const startDelayBtn = document.getElementById('start-delay');
  const editOptions = document.getElementById('edit-options');
  const formatSelect = document.getElementById('format-select');
  const copyBtn = document.getElementById('copy-btn');
  const downloadBtn = document.getElementById('download-btn');
  const notification = document.getElementById('notification');
  const notificationMessage = document.getElementById('notification-message');
  const editCanvas = document.getElementById('edit-canvas');
  const ctx = editCanvas.getContext('2d');

  // State management
  let screenshotData = null;
  let activeMode = null;
  let isEditing = false;
  let screenshotImage = null;
  let currentTool = null;
  
  // Drawing state
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let drawColor = '#ff0000';
  let lineWidth = 3;

  // Helper Functions
  function showNotification(message, duration = 3000) {
    notificationMessage.textContent = message;
    notification.classList.remove('hidden');
    notification.classList.add('fade-in');
    
    setTimeout(() => {
      notification.classList.remove('fade-in');
      notification.classList.add('fade-out');
      
      setTimeout(() => {
        notification.classList.add('hidden');
        notification.classList.remove('fade-out');
      }, 300);
    }, duration);
  }

  function resetUI() {
    delayOptions.classList.add('hidden');
    editOptions.classList.add('hidden');
    
    // Reset active button styles
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.style.backgroundColor = '';
      btn.style.borderColor = '';
    });
  }

  function setActiveMode(mode, button) {
    resetUI();
    activeMode = mode;
    
    // Highlight active button
    button.style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
    button.style.borderColor = 'var(--accent-color)';
    
    if (mode === 'delayed') {
      delayOptions.classList.remove('hidden');
    }
  }
  function displayScreenshot(dataUrl) {
    screenshotData = dataUrl;
    screenshotImage = new Image();
    screenshotImage.onload = () => {
      // Set canvas dimensions to match the image
      const maxWidth = 310; // Canvas container width - padding
      const maxHeight = 200; // Canvas container height
      
      let width = screenshotImage.width;
      let height = screenshotImage.height;
      
      // Scale down if needed
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width *= ratio;
        height *= ratio;
      }
      
      editCanvas.width = width;
      editCanvas.height = height;
      
      // Draw image on canvas
      ctx.drawImage(screenshotImage, 0, 0, width, height);
      
      // Show edit options
      editOptions.classList.remove('hidden');
      isEditing = true;
    };
    screenshotImage.src = dataUrl;
  }
  
  // Set up canvas drawing events
  function setupCanvasEvents() {
    editCanvas.addEventListener('mousedown', startDrawing);
    editCanvas.addEventListener('mousemove', draw);
    editCanvas.addEventListener('mouseup', stopDrawing);
    editCanvas.addEventListener('mouseout', stopDrawing);
  }
  
  function startDrawing(e) {
    if (!currentTool) return;
    
    isDrawing = true;
    
    // Get canvas-relative coordinates
    const rect = editCanvas.getBoundingClientRect();
    lastX = e.clientX - rect.left;
    lastY = e.clientY - rect.top;
  }
  
  function draw(e) {
    if (!isDrawing || !currentTool) return;
    
    // Get canvas-relative coordinates
    const rect = editCanvas.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    
    if (currentTool === 'annotate') {
      // Drawing mode
      ctx.beginPath();
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = lineWidth;
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(currentX, currentY);
      ctx.stroke();
    } else if (currentTool === 'blur') {
      // Simple blur effect (draw semi-transparent circles)
      const radius = 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(currentX, currentY, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    
    lastX = currentX;
    lastY = currentY;
  }
  
  function stopDrawing() {
    isDrawing = false;
  }
  // Event Listeners for screenshots
  fullPageBtn.addEventListener('click', () => {
    setActiveMode('fullPage', fullPageBtn);
    showNotification('Capturing full page...');
    chrome.runtime.sendMessage({ action: 'captureFullPage' }, response => {
      if (response && response.success) {
        displayScreenshot(response.dataUrl);
        showNotification('Full page screenshot captured');
      } else {
        showNotification('Failed to capture full page screenshot');
      }
    });
  });

  visibleAreaBtn.addEventListener('click', () => {
    setActiveMode('visibleArea', visibleAreaBtn);
    chrome.runtime.sendMessage({ action: 'captureVisibleArea' }, response => {
      if (response && response.success) {
        displayScreenshot(response.dataUrl);
        showNotification('Visible area captured');
      } else {
        showNotification('Failed to capture visible area screenshot');
      }
    });
  });

  selectElementBtn.addEventListener('click', () => {
    setActiveMode('selectElement', selectElementBtn);
    showNotification('Switching to element selection mode...');
    chrome.runtime.sendMessage({ action: 'startElementSelection' }, () => {
      window.close(); // Close popup while selection is active
    });
  });

  delayedCaptureBtn.addEventListener('click', () => {
    setActiveMode('delayed', delayedCaptureBtn);
  });

  delayRange.addEventListener('input', () => {
    delayValue.textContent = `${delayRange.value}s`;
  });

  startDelayBtn.addEventListener('click', () => {
    const delay = parseInt(delayRange.value);
    showNotification(`Starting ${delay}s countdown...`);
    chrome.runtime.sendMessage({ 
      action: 'captureWithDelay', 
      delay: delay 
    }, () => {
      window.close(); // Close popup during countdown
    });
  });

  // Editing tools
  document.getElementById('crop-tool').addEventListener('click', () => {
    currentTool = 'crop';
    showNotification('Crop tool selected - This feature will be implemented soon');
    // Reset other tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.style.backgroundColor = '';
      btn.style.borderColor = '';
    });
    // Highlight this button
    document.getElementById('crop-tool').style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
    document.getElementById('crop-tool').style.borderColor = 'var(--accent-color)';
  });

  document.getElementById('annotate-tool').addEventListener('click', () => {
    currentTool = 'annotate';
    showNotification('Annotation tool selected - Draw on the screenshot');
    // Reset other tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.style.backgroundColor = '';
      btn.style.borderColor = '';
    });
    // Highlight this button
    document.getElementById('annotate-tool').style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
    document.getElementById('annotate-tool').style.borderColor = 'var(--accent-color)';
    
    // Set up canvas drawing events
    setupCanvasEvents();
  });

  document.getElementById('text-tool').addEventListener('click', () => {
    currentTool = 'text';
    showNotification('Text tool selected - This feature will be implemented soon');
    // Reset other tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.style.backgroundColor = '';
      btn.style.borderColor = '';
    });
    // Highlight this button
    document.getElementById('text-tool').style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
    document.getElementById('text-tool').style.borderColor = 'var(--accent-color)';
  });

  document.getElementById('blur-tool').addEventListener('click', () => {
    currentTool = 'blur';
    showNotification('Blur tool selected - Draw on areas to blur them');
    // Reset other tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.style.backgroundColor = '';
      btn.style.borderColor = '';
    });
    // Highlight this button
    document.getElementById('blur-tool').style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
    document.getElementById('blur-tool').style.borderColor = 'var(--accent-color)';
    
    // Set up canvas drawing events
    setupCanvasEvents();
  });
  // Export actions
  copyBtn.addEventListener('click', () => {
    if (!screenshotData) {
      showNotification('No screenshot to copy');
      return;
    }
    
    // Get the data from the canvas (which may have edits)
    const editedData = editCanvas.toDataURL(formatSelect.value === 'jpeg' ? 'image/jpeg' : 'image/png');
    
    // Copy to clipboard using the Clipboard API
    fetch(editedData)
      .then(res => res.blob())
      .then(blob => {
        const item = new ClipboardItem({ [blob.type]: blob });
        navigator.clipboard.write([item])
          .then(() => showNotification('Screenshot copied to clipboard'))
          .catch(err => {
            console.error('Failed to copy to clipboard:', err);
            showNotification('Failed to copy to clipboard');
          });
      })
      .catch(err => {
        console.error('Failed to fetch data URL:', err);
        showNotification('Failed to copy to clipboard');
      });
  });

  downloadBtn.addEventListener('click', () => {
    if (!screenshotData) {
      showNotification('No screenshot to download');
      return;
    }
    
    // Get the data from the canvas (which may have edits)
    const format = formatSelect.value;
    const mimeType = format === 'jpeg' ? 'image/jpeg' : format === 'pdf' ? 'application/pdf' : 'image/png';
    const extension = format === 'jpeg' ? 'jpg' : format;
    
    let dataToDownload;
    if (format === 'pdf') {
      showNotification('Converting to PDF...');
      // Basic PDF conversion using canvas data
      import('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
        .then(() => {
          const { jsPDF } = window.jspdf;
          const pdf = new jsPDF();
          
          // Add the image to the PDF
          const imgData = editCanvas.toDataURL('image/png');
          const imgProps = pdf.getImageProperties(imgData);
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
          
          pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
          
          // Save the PDF
          pdf.save(`screenshot_${new Date().toISOString().replace(/:/g, '-').split('.')[0]}.pdf`);
          showNotification('PDF downloaded');
        })
        .catch(err => {
          console.error('Failed to load PDF library:', err);
          showNotification('Failed to create PDF');
        });
      return;
    } else {
      dataToDownload = editCanvas.toDataURL(mimeType);
    }
    
    const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
    const filename = `screenshot_${timestamp}.${extension}`;
    
    chrome.runtime.sendMessage({
      action: 'downloadScreenshot',
      dataUrl: dataToDownload,
      filename: filename
    }, () => {
      showNotification('Screenshot downloaded');
    });
  });

  // Listen for messages from background script
  chrome.runtime.onMessage.addListener((message) => {
    console.log('Popup received message:', message.action);
    
    if (message.action === 'screenshotCaptured' && message.dataUrl) {
      displayScreenshot(message.dataUrl);
    } else if (message.action === 'elementCaptureError') {
      showNotification(`Error: ${message.error}`);
    }
  });

  // Check if we have a stored screenshot on popup open
  chrome.runtime.sendMessage({ action: 'getLatestScreenshot' }, response => {
    if (response && response.success && response.dataUrl) {
      displayScreenshot(response.dataUrl);
    }
  });
});

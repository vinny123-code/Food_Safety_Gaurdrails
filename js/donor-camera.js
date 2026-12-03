'use strict';

(() => {
  const fileInput = document.getElementById('foodPhoto');
  const preview = document.getElementById('foodPhotoPreview');
  const boxesCanvas = document.getElementById('foodPhotoBoxes');
  const analyzeButton = document.getElementById('analyzeFoodPhoto');
  const clearPhotoButton = document.getElementById('clearFoodPhoto');
  const status = document.getElementById('cameraStatus');
  const results = document.getElementById('cameraResults');
  const servingsHint = document.getElementById('servingsHint');
  if (!fileInput || !preview || !boxesCanvas || !analyzeButton || !status || !results) return;

  let selectedFile = null;
  let objectUrl = '';
  const startLiveButton = document.getElementById('startLiveYolo');
  const stopLiveButton = document.getElementById('stopLiveYolo');
  const liveVideo = document.getElementById('liveYoloVideo');
  const liveCanvas = document.getElementById('liveYoloBoxes');
  const liveStatus = document.getElementById('liveYoloStatus');
  const liveResults = document.getElementById('liveYoloResults');
  let liveStream = null;
  let liveTimer = null;
  let liveBusy = false;
  let liveStreaks = new Map();
  let liveFrameNumber = 0;
  let localModelReady = false;
  let bridgePollTimer = null;
  window.foodBridgeDonationBlocked = false;
  window.foodBridgePhotoNeedsAnalysis = false;
  const saveDonationButton = document.querySelector('#donorForm button[type="submit"]');
  const saveDonationLabel = saveDonationButton?.textContent || 'Save donation';
  function updateDonationButton() {
    if (!saveDonationButton) return;
    if (window.foodBridgePhotoNeedsAnalysis) {
      saveDonationButton.disabled = true;
      saveDonationButton.textContent = 'Analyze or clear photo first';
    } else if (window.foodBridgeDonationBlocked) {
      saveDonationButton.disabled = true;
      saveDonationButton.textContent = 'Donation blocked for this photo';
    } else {
      saveDonationButton.disabled = false;
      saveDonationButton.textContent = saveDonationLabel;
    }
  }
  updateDonationButton();

  const yoloStatus = document.getElementById('yoloStatus');
  async function refreshYoloStatus() {
    if (!yoloStatus) return;
    try {
      const response = await fetch('/api/yolo/status', { cache: 'no-store' });
      if (!response.ok) throw new Error('YOLO status request failed.');
      const statusInfo = await response.json();
      const bridge = statusInfo?.bridge;
      localModelReady = !!(statusInfo?.available && bridge?.model_loaded);
      if (startLiveButton) startLiveButton.disabled = !localModelReady || !!liveStream;
      if (liveStatus && !liveStream) liveStatus.textContent = localModelReady ? 'Local YOLO is ready. Start when the food is in view.' : 'Waiting for a loaded local YOLO model…';
      if (localModelReady && bridge.taxonomy === 'coco-baseline') {
        yoloStatus.textContent = 'Local YOLO ready · limited food classes';
        yoloStatus.title = 'Local COCO-pretrained YOLO detects a short list of common foods. It cannot identify spoilage or packaging.';
      } else if (localModelReady) {
        yoloStatus.textContent = `Custom local YOLO ready · ${bridge.taxonomy || 'FoodBridge model'}`;
        yoloStatus.title = 'Photo analysis uses the locally hosted FoodBridge YOLO model.';
      } else if (statusInfo?.available) {
        yoloStatus.textContent = 'Local YOLO model is not loaded';
        yoloStatus.title = 'Check the local YOLO service and checkpoint, then this page will enable live scan automatically.';
      } else {
        yoloStatus.textContent = 'Local YOLO service unavailable';
        yoloStatus.title = 'Start the FoodBridge Python AI bridge on port 5001.';
      }
    } catch (_) {
      localModelReady = false;
      if (startLiveButton && !liveStream) startLiveButton.disabled = true;
      if (liveStatus && !liveStream) liveStatus.textContent = 'Waiting for the local YOLO service…';
      yoloStatus.textContent = 'Local YOLO service unavailable';
      yoloStatus.title = 'Start the FoodBridge Python AI bridge on port 5001.';
    }
  }
  refreshYoloStatus();
  bridgePollTimer = setInterval(refreshYoloStatus, 5000);

  function stopLiveScan(message = 'Live scan stopped.') {
    if (liveTimer) clearInterval(liveTimer);
    liveTimer = null;
    liveStream?.getTracks().forEach(track => track.stop());
    liveStream = null;
    if (liveVideo) {
      liveVideo.srcObject = null;
      liveVideo.hidden = true;
    }
    if (liveCanvas) liveCanvas.hidden = true;
    if (startLiveButton) startLiveButton.disabled = !localModelReady;
    if (stopLiveButton) stopLiveButton.disabled = true;
    if (liveStatus) liveStatus.textContent = message;
  }

  function drawLiveBoxes(detections) {
    if (!liveVideo || !liveCanvas || !liveVideo.videoWidth) return;
    const width = liveVideo.videoWidth, height = liveVideo.videoHeight;
    liveCanvas.width = width;
    liveCanvas.height = height;
    liveCanvas.style.width = `${liveVideo.clientWidth}px`;
    liveCanvas.style.height = `${liveVideo.clientHeight}px`;
    const context = liveCanvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.lineWidth = Math.max(3, width / 240);
    context.font = `bold ${Math.max(14, width / 30)}px sans-serif`;
    detections.forEach(item => {
      if (!Array.isArray(item.bbox_normalized)) return;
      const [x1, y1, x2, y2] = item.bbox_normalized;
      const x = x1 * width, y = y1 * height, w = (x2 - x1) * width, h = (y2 - y1) * height;
      const color = item.group === 'safety_review' ? '#bf4b19' : item.group === 'packaging' ? '#2668b2' : '#14965d';
      context.strokeStyle = color;
      context.fillStyle = `${color}24`;
      context.fillRect(x, y, w, h);
      context.strokeRect(x, y, w, h);
      const label = `${item.class_name} ${Math.round((item.confidence || 0) * 100)}%`;
      const labelY = Math.max(0, y - 25);
      context.fillStyle = color;
      context.fillRect(x, labelY, context.measureText(label).width + 12, 24);
      context.fillStyle = '#fff';
      context.fillText(label, x + 6, labelY + 17);
    });
    liveCanvas.hidden = false;
  }

  function renderLiveInfo(data) {
    const detections = Array.isArray(data?.detections) ? data.detections : [];
    const foods = detections.filter(item => item.group === 'edible_food');
    const current = new Map();
    foods.forEach(item => current.set(item.class_name, (liveStreaks.get(item.class_name) || 0) + 1));
    liveStreaks = current;
    liveFrameNumber += 1;
    drawLiveBoxes(detections);
    liveResults.replaceChildren();

    const list = document.createElement('article');
    list.className = 'camera-food';
    const heading = document.createElement('h3');
    heading.textContent = 'Live food information';
    const summary = document.createElement('p');
    const counts = new Map();
    foods.forEach(item => counts.set(item.class_name, (counts.get(item.class_name) || 0) + 1));
    summary.textContent = counts.size
      ? [...counts].map(([name, count]) => `${name}: ${count} visible object${count === 1 ? '' : 's'}`).join(' · ')
      : 'No supported food confidently detected in this frame. Try better light and keep the food centered.';
    list.append(heading, summary);
    foods.forEach(item => {
      const detail = document.createElement('p');
      const streak = liveStreaks.get(item.class_name) || 1;
      detail.textContent = `${item.class_name} · ${Math.round((item.confidence || 0) * 100)}% model confidence · ${streak >= 3 ? `steady across ${streak} scans` : `confirming (${streak}/3 steady scans)`}`;
      list.append(detail);
    });
    const caution = document.createElement('p');
    caution.className = 'muted';
    caution.textContent = 'Visible detections are estimates. A repeated label does not verify freshness, spoilage, expiry, allergens, weight, or food safety. Inspect the actual food and enter its real quantity.';
    list.append(caution);
    const flags = (data?.safety_flags || []).filter(flag => flag.code !== 'no_food_detection' && flag.code !== 'limited_food_coverage');
    flags.forEach(flag => {
      const warning = document.createElement('p');
      warning.className = 'camera-alert';
      warning.textContent = `Human review: ${flag.message || flag.code}`;
      list.append(warning);
    });
    liveResults.append(list);
    liveStatus.textContent = `${liveFrameNumber} local scan${liveFrameNumber === 1 ? '' : 's'} complete · frames are not sent to Groq`;
  }

  async function scanLiveFrame() {
    if (liveBusy || !liveVideo?.videoWidth || !liveStream) return;
    liveBusy = true;
    try {
      const maxSide = 960;
      const scale = Math.min(1, maxSide / Math.max(liveVideo.videoWidth, liveVideo.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(liveVideo.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(liveVideo.videoHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot capture the live frame.');
      context.drawImage(liveVideo, 0, 0, canvas.width, canvas.height);
      const image_b64 = canvas.toDataURL('image/jpeg', 0.72).split(',')[1];
      const response = await fetch('/api/yolo/detect', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image_b64 }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Local YOLO scan failed.');
      renderLiveInfo(data);
    } catch (error) {
      liveStatus.textContent = `${error.message || 'Local scan failed.'} Live scan paused.`;
      stopLiveScan(liveStatus.textContent);
    } finally {
      liveBusy = false;
    }
  }

  function cameraErrorMessage(error) {
    if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') {
      return 'No usable camera was found. Connect or enable a camera, then try again. You can still choose a food photo above.';
    }
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
      return 'Camera access is blocked. Allow camera access for this site, and open FoodBridge on localhost or HTTPS.';
    }
    if (error?.name === 'NotReadableError') {
      return 'The camera is busy or unavailable. Close other apps using it, then try again.';
    }
    return error?.message || 'Could not start the camera.';
  }

  startLiveButton?.addEventListener('click', async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      liveStatus.textContent = 'Live camera is unavailable. Open this page over HTTPS or localhost.';
      return;
    }
    startLiveButton.disabled = true;
    liveStatus.textContent = 'Requesting camera access…';
    try {
      try {
        liveStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 } }, audio: false });
      } catch (firstError) {
        if (!['NotFoundError', 'OverconstrainedError'].includes(firstError?.name)) throw firstError;
        // Retry with browser defaults in case a device rejects optional constraints.
        liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      liveVideo.srcObject = liveStream;
      liveVideo.hidden = false;
      await liveVideo.play();
      liveStreaks = new Map();
      liveFrameNumber = 0;
      if (stopLiveButton) stopLiveButton.disabled = false;
      liveStatus.textContent = 'Live camera is on. Finding supported food with local YOLO…';
      await scanLiveFrame();
      if (liveStream) liveTimer = setInterval(scanLiveFrame, 1800);
    } catch (error) {
      stopLiveScan(cameraErrorMessage(error));
    }
  });
  stopLiveButton?.addEventListener('click', () => stopLiveScan());
  window.addEventListener('pagehide', () => {
    if (bridgePollTimer) clearInterval(bridgePollTimer);
    stopLiveScan('Live scan stopped.');
  });

  fileInput.addEventListener('change', () => {
    selectedFile = fileInput.files?.[0] || null;
    window.foodBridgeDonationBlocked = false;
    window.foodBridgePhotoNeedsAnalysis = !!selectedFile;
    updateDonationButton();
    results.replaceChildren();
    boxesCanvas.hidden = true;
    analyzeButton.disabled = !selectedFile;
    if (clearPhotoButton) clearPhotoButton.hidden = !selectedFile;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    if (!selectedFile) {
      preview.hidden = true;
      status.textContent = 'Choose a food image to begin.';
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type)) {
      selectedFile = null;
      window.foodBridgePhotoNeedsAnalysis = false;
      updateDonationButton();
      fileInput.value = '';
      preview.hidden = true;
      analyzeButton.disabled = true;
      if (clearPhotoButton) clearPhotoButton.hidden = true;
      status.textContent = 'Choose a JPEG, PNG, or WebP image.';
      return;
    }
    objectUrl = URL.createObjectURL(selectedFile);
    preview.src = objectUrl;
    preview.hidden = false;
    status.textContent = 'Photo ready. It will be sent to Groq only after you analyze it.';
  });

  clearPhotoButton?.addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    window.foodBridgeDonationBlocked = false;
    window.foodBridgePhotoNeedsAnalysis = false;
    updateDonationButton();
    results.replaceChildren();
    boxesCanvas.hidden = true;
    preview.hidden = true;
    preview.removeAttribute('src');
    analyzeButton.disabled = true;
    clearPhotoButton.hidden = true;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    status.textContent = 'Photo removed. You may enter donation details manually.';
  });

  function makeUploadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('This browser cannot prepare the photo.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      image.onerror = () => reject(new Error('The selected image could not be opened.'));
      image.src = source;
    });
  }

  function fillDonationFields(item) {
    const title = document.getElementById('foodTitle');
    const category = document.getElementById('foodCategory');
    if (title && !title.value.trim()) title.value = item.name;
    if (category && [...category.options].some(option => option.value === item.category)) category.value = item.category;
    if (servingsHint) servingsHint.textContent = 'AI does not estimate donation amount. Enter the confirmed amount and unit.';
    document.getElementById('donorFormContainer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    title?.focus({ preventScroll: true });
  }

  function drawDetectionBoxes(foods, analysis) {
    const detections = (analysis?.detections?.length ? analysis.detections : foods).filter(item => Array.isArray(item.bbox_normalized) && item.bbox_normalized.length === 4);
    if (!detections.length || preview.hidden || !preview.naturalWidth) {
      boxesCanvas.hidden = true;
      return;
    }
    boxesCanvas.width = preview.naturalWidth;
    boxesCanvas.height = preview.naturalHeight;
    boxesCanvas.style.width = `${preview.clientWidth}px`;
    boxesCanvas.style.height = `${preview.clientHeight}px`;
    const context = boxesCanvas.getContext('2d');
    context.clearRect(0, 0, boxesCanvas.width, boxesCanvas.height);
    context.lineWidth = Math.max(3, boxesCanvas.width / 240);
    context.font = `bold ${Math.max(14, boxesCanvas.width / 28)}px sans-serif`;
    detections.forEach(item => {
      const [x1, y1, x2, y2] = item.bbox_normalized;
      const x = x1 * boxesCanvas.width, y = y1 * boxesCanvas.height;
      const w = (x2 - x1) * boxesCanvas.width, h = (y2 - y1) * boxesCanvas.height;
      const group = item.group || 'edible_food';
      context.strokeStyle = group === 'safety_review' ? '#bf4b19' : group === 'packaging' ? '#2668b2' : group === 'non_food' ? '#667085' : '#14965d';
      context.fillStyle = group === 'safety_review' ? 'rgba(191,75,25,.14)' : group === 'packaging' ? 'rgba(38,104,178,.12)' : 'rgba(20,150,93,.12)';
      context.fillRect(x, y, w, h);
      context.strokeRect(x, y, w, h);
      context.fillStyle = '#075b39';
      const label = item.class_name || item.name;
      context.fillRect(x, Math.max(0, y - 26), Math.min(w + 12, context.measureText(label).width + 12), 25);
      context.fillStyle = '#fff';
      context.fillText(label, x + 6, Math.max(18, y - 8));
    });
    boxesCanvas.hidden = false;
  }

  function renderItems(foods, mode, analysis) {
    results.replaceChildren();
    window.foodBridgePhotoNeedsAnalysis = false;
    const concernBlocked = foods.some(item => item.donationBlock === true || item.visualReview === 'review');
    window.foodBridgeDonationBlocked = foods.length === 0 || concernBlocked;
    updateDonationButton();
    drawDetectionBoxes(foods, analysis);
    if (!foods.length) status.textContent = 'No food was identified in this photo. Donation is blocked while this photo is selected.';
    else if (mode === 'yolo-local') status.textContent = `${foods.length} food label${foods.length === 1 ? '' : 's'} detected locally${analysis?.model === 'yolov8n-coco-limited-foods' ? ' · limited class model' : ''}.`;
    else status.textContent = `${foods.length} food suggestion${foods.length === 1 ? '' : 's'} from photo.`;
    if (!foods.length) {
      const warning = document.createElement('p');
      warning.className = 'food-scan-warning';
      warning.textContent = 'This image does not show identified food, so you cannot use it to post a donation. Select a food photo, or choose “Clear photo” to enter details manually.';
      results.appendChild(warning);
    }
    if (foods.length) {
      const guidance = document.createElement('p');
      guidance.className = 'food-scan-guidance';
      guidance.textContent = foods.some(item => item.donationBlock === true)
        ? 'Do not donate food that was served, tasted, or returned from a customer plate. Photo cues are not a safety test.'
        : foods.some(item => item.visualReview === 'review')
          ? 'A visible concern was flagged. This photo cannot establish safety; inspect the actual food before deciding. Do not donate if it is spoiled, contaminated, or unsafe.'
          : 'No obvious visual concern was detected. This is not proof of freshness or safety; inspect the actual food before donating.';
      results.appendChild(guidance);
      const grid = document.createElement('div');
      grid.className = 'food-scan-grid';
      results.appendChild(grid);
    }
    const grid = results.querySelector('.food-scan-grid');
    foods.forEach(item => {
      const card = document.createElement('article');
      const itemBlocked = item.donationBlock === true || item.visualReview === 'review';
      card.className = `food-scan-card${itemBlocked ? ' is-blocked' : ''}`;
      const heading = document.createElement('h3');
      heading.textContent = item.name || 'Food item';
      const category = document.createElement('p');
      category.className = 'food-scan-category';
      const displayCategory = item.category === 'fresh' ? 'Produce' : (item.category || 'Category unknown');
      category.textContent = displayCategory;
      const appearance = document.createElement('p');
      appearance.className = `food-scan-appearance ${item.visualReview === 'review' ? 'has-concern' : item.visualReview === 'clear' ? 'looks-good' : 'is-unclear'}`;
      const visualNote = String(item.visualNote || '').trim();
      appearance.textContent = item.donationBlock
        ? 'Blocked · may appear served or partly eaten'
        : item.visualReview === 'review'
        ? `Blocked for inspection · ${visualNote || 'possible visible concern'}`
        : item.visualReview === 'clear'
          ? 'No obvious visual concern · still inspect in person'
          : 'Unclear · inspect in person';
      const useButton = document.createElement('button');
      useButton.type = 'button';
      useButton.className = 'btn btn-outline food-scan-use';
      useButton.textContent = itemBlocked ? 'Blocked · inspect food' : 'Use this food';
      useButton.disabled = itemBlocked;
      useButton.addEventListener('click', () => fillDonationFields(item));
      card.append(heading, category, appearance, useButton);
      grid.append(card);
    });
    const flags = analysis?.safety_flags || [];
    if (foods.length && (flags.length || analysis?.human_review_required)) {
      const warning = document.createElement('p');
      warning.className = 'food-scan-warning';
      const firstFlag = flags.find(flag => flag?.message)?.message;
      warning.textContent = firstFlag ? `Human inspection required · ${firstFlag}` : 'A person must inspect the actual food before donation.';
      results.appendChild(warning);
    }
  }

  analyzeButton.addEventListener('click', async () => {
    if (!selectedFile) return;
    analyzeButton.disabled = true;
    results.replaceChildren();
    status.textContent = 'Preparing photo…';
    try {
      const image_b64 = await makeUploadImage(preview.src);
      status.textContent = 'Checking food type and visible details…';
      const response = await fetch('/api/ai/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_b64 }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Photo analysis is unavailable.');
      renderItems(Array.isArray(data.foods) ? data.foods : [], data.mode, data.analysis);
    } catch (error) {
      status.textContent = error.message || 'Photo analysis failed. You can still enter the donation manually.';
    } finally {
      analyzeButton.disabled = !selectedFile;
    }
  });

  document.getElementById('foodQty')?.addEventListener('input', () => {
    if (servingsHint) servingsHint.textContent = 'Quantity is your confirmed donation amount.';
  });
})();

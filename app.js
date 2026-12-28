'use strict';

const image = document.createElement('img');
image.id = 'image';
image.draggable = false;
const stage = document.getElementById('image-stage');
const imageMessage = document.getElementById('image-message');
const fileLabel = document.getElementById('filename');
const point = document.getElementById('point');
const endPoint = document.getElementById('end-point');
const box = document.getElementById('box');
const preview = document.getElementById('xml');
const instruction = document.getElementById('instruction');
const errorMessage = document.getElementById('error');
const retry = document.getElementById('retry');
const reset = document.getElementById('reset');
const download = document.getElementById('download');
const downloadLast = document.getElementById('download-last');
const confirm = document.getElementById('confirm');
const dialog = document.getElementById('name-dialog');
const nameForm = document.getElementById('name-form');
const objectName = document.getElementById('object-name');
const dialogError = document.getElementById('dialog-error');
const cancelName = document.getElementById('cancel-name');
const saveName = document.getElementById('save-name');

let current = null;
const lastCompletedKey = 'hw4.lastCompleted';
let lastCompleted = null;
let loaded = false;
let imageReady = false;
let imageFailed = false;
let loadFailed = false;
let busy = false;

try {
    lastCompleted = sessionStorage.getItem(lastCompletedKey);
} catch {
    // Downloads still work in this page when session storage is unavailable.
}

function apiUrl(action, filename) {
    const url = new URL('api.php', document.baseURI);
    url.searchParams.set('action', action);
    if (filename !== undefined) url.searchParams.set('filename', filename);

    return url;
}

async function requestJson(action, options) {
    const response = await fetch(apiUrl(action), options);
    const data = await readJson(response);
    if (!response.ok && !(response.status === 409 && data.annotation))
        throw new Error(data.error || '無法完成這次操作。');

    return data;
}

async function readJson(response) {
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('伺服器回傳的資料有誤，請稍後再試。');
    }
    return data;
}

function showError(message) {
    const target = dialog.open ? dialogError : errorMessage;
    target.textContent = message;
    target.hidden = !message;
}

function hasFirstPoint() {
    return current !== null && current.xmin !== null && current.ymin !== null;
}

function hasBox() {
    return (
        hasFirstPoint() &&
        current.xmax !== null &&
        current.ymax !== null &&
        current.xmax > current.xmin &&
        current.ymax > current.ymin
    );
}

function isComplete() {
    return hasBox() && Boolean(current.name?.trim());
}

function render() {
    const first = hasFirstPoint();
    const boxed = hasBox();
    const complete = isComplete();
    stage.hidden = !imageReady;
    imageMessage.hidden = imageReady;
    fileLabel.textContent = current?.filename ?? '';
    preview.textContent = current?.xml ?? '';
    point.hidden = !(imageReady && first);
    endPoint.hidden = box.hidden = !(imageReady && boxed);
    if (imageReady && first) {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        point.style.left = `${(current.xmin / width) * 100}%`;
        point.style.top = `${(current.ymin / height) * 100}%`;
        if (boxed) {
            endPoint.style.left = `${(current.xmax / width) * 100}%`;
            endPoint.style.top = `${(current.ymax / height) * 100}%`;
            box.style.left = point.style.left;
            box.style.top = point.style.top;
            box.style.width = `${((current.xmax - current.xmin) / width) * 100}%`;
            box.style.height = `${((current.ymax - current.ymin) / height) * 100}%`;
        }
    }

    if (loadFailed || imageFailed) imageMessage.textContent = '無法載入圖片。';
    else if (loaded && !current) imageMessage.textContent = '所有圖片都已完成標註。';
    else imageMessage.textContent = '正在載入圖片…';

    if (!imageReady) instruction.textContent = '';
    else if (complete) instruction.textContent = '標註已儲存，可下載 XML 或確認後換圖。';
    else if (boxed) instruction.textContent = '請輸入物件名稱。';
    else instruction.textContent = first ? '點選物件的右下角。' : '點選物件的左上角。';

    stage.classList.toggle('selectable', imageReady && !busy && !boxed);
    confirm.disabled = busy || !complete;
    download.disabled = busy || !complete;
    downloadLast.hidden = !lastCompleted;
    downloadLast.disabled = busy;
    if (lastCompleted) downloadLast.textContent = `下載上一張 XML（${lastCompleted}）`;
    reset.disabled = busy || !first;
    retry.hidden = !(loadFailed || imageFailed);
    retry.disabled = busy;
    cancelName.disabled = busy;
    saveName.disabled = busy;

    const naming = imageReady && boxed && !complete;
    if (naming && !dialog.open) {
        nameForm.reset();
        dialogError.textContent = '';
        dialogError.hidden = true;
        dialog.showModal();
    } else if (!naming && dialog.open) {
        dialog.close();
    }
}

function setAnnotation(annotation, reloadImage = false) {
    if (current?.filename !== annotation?.filename || reloadImage) {
        imageReady = false;
        imageFailed = false;
        if (annotation) {
            image.alt = annotation.filename;
            image.src = apiUrl('image', annotation.filename);
            stage.prepend(image);
        } else {
            image.remove();
            image.removeAttribute('src');
            image.alt = '';
        }
    }
    current = annotation;
    render();
}

async function fetchNext(reloadImage = false) {
    loadFailed = false;
    try {
        const data = await requestJson('next');
        loaded = true;
        setAnnotation(data.annotation, reloadImage);
    } catch (error) {
        loadFailed = true;
        throw error;
    }
}

async function loadNext(reloadImage = false) {
    busy = true;
    showError('');
    render();
    try {
        await fetchNext(reloadImage);
    } catch (error) {
        showError(error.message);
    } finally {
        busy = false;
        render();
    }
}

async function syncAnnotation(annotation) {
    if (!annotation.valid) {
        setAnnotation(annotation);
        return;
    }
    loaded = false;
    setAnnotation(null);
    await fetchNext();
}

async function update(action, fields = {}) {
    if (busy || !current) return false;

    busy = true;
    showError('');
    render();
    try {
        const data = await requestJson(action, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({action, filename: current.filename, version: current.version, ...fields})
        });
        if (action === 'confirm' && !data.error && data.annotation.valid) {
            lastCompleted = data.annotation.filename;
            try {
                sessionStorage.setItem(lastCompletedKey, lastCompleted);
            } catch {
                // Keep the download available in this page.
            }
        }
        await syncAnnotation(data.annotation);
        if (data.error) {
            showError(data.error);
            return false;
        }
        return true;
    } catch (error) {
        showError(error.message);
        return false;
    } finally {
        busy = false;
        render();
    }
}

image.addEventListener('load', () => {
    imageReady = Boolean(current && image.naturalWidth);
    imageFailed = false;
    render();
});

image.addEventListener('error', () => {
    if (current) {
        imageReady = false;
        imageFailed = true;
        render();
    }
});

stage.addEventListener('click', (event) => {
    if (busy || !imageReady || !current || hasBox()) {
        return;
    }
    const bounds = image.getBoundingClientRect();
    const x = Math.floor(((event.clientX - bounds.left) / bounds.width) * image.naturalWidth);
    const y = Math.floor(((event.clientY - bounds.top) / bounds.height) * image.naturalHeight);
    if (x < 0 || y < 0 || x >= image.naturalWidth || y >= image.naturalHeight) {
        return;
    }
    if (!hasFirstPoint()) {
        void update('first', {x, y});
        return;
    }
    if (x <= current.xmin || y <= current.ymin) {
        showError('第二點必須位於第一點的右下方。');
        return;
    }
    void update('second', {x, y});
});

nameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!hasBox() || busy) return;

    const name = objectName.value.trim();
    if (!name || [...name].length > 24) {
        showError('物件名稱須為 1 至 24 個字元。');
        return;
    }
    void update('name', {name});
});

dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void update('cancel-second');
});
cancelName.addEventListener('click', () => void update('cancel-second'));
retry.addEventListener('click', () => void loadNext(true));
reset.addEventListener('click', () => void update('reset'));
confirm.addEventListener('click', () => void update('confirm'));

async function downloadXml(filename, version) {
    if (busy || !filename) return;

    busy = true;
    showError('');
    render();
    try {
        const url = apiUrl('download', filename);
        if (version !== undefined) url.searchParams.set('version', version);
        const response = await fetch(url);
        if (!response.ok) {
            const data = await readJson(response);
            if (response.status === 409 && data.annotation) await syncAnnotation(data.annotation);
            throw new Error(data.error || '無法下載 XML。');
        }
        if (response.headers.get('Content-Type')?.split(';')[0] !== 'application/xml') {
            throw new Error('伺服器未回傳 XML 檔案。');
        }
        const objectUrl = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename.replace(/\.[^.]+$/, '') + '.xml';
        link.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
        showError(error.message);
    } finally {
        busy = false;
        render();
    }
}

download.addEventListener('click', () => {
    if (isComplete()) void downloadXml(current.filename, current.version);
});
downloadLast.addEventListener('click', () => void downloadXml(lastCompleted));

void loadNext();

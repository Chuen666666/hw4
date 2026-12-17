'use strict';

const image = document.createElement('img');
image.id = 'image';
image.draggable = false;
const stage = document.getElementById('image-stage');
const imageMessage = document.getElementById('image-message');
const fileLabel = document.getElementById('filename');
const point = document.getElementById('point');
const box = document.getElementById('box');
const preview = document.getElementById('xml');
const instruction = document.getElementById('instruction');
const errorMessage = document.getElementById('error');
const retry = document.getElementById('retry');
const reset = document.getElementById('reset');
const download = document.getElementById('download');
const confirm = document.getElementById('confirm');
const dialog = document.getElementById('name-dialog');
const nameForm = document.getElementById('name-form');
const objectName = document.getElementById('object-name');
const dialogError = document.getElementById('dialog-error');
const cancelName = document.getElementById('cancel-name');
const saveName = document.getElementById('save-name');

let current = null;
let secondPoint = null;
let loaded = false;
let imageReady = false;
let imageFailed = false;
let loadFailed = false;
let busy = false;

function apiUrl(action, filename) {
    const url = new URL('api.php', document.baseURI);
    url.searchParams.set('action', action);
    if (filename !== undefined) {
        url.searchParams.set('filename', filename);
    }
    return url;
}

async function requestJson(action, options) {
    const response = await fetch(apiUrl(action), options);
    const data = await response.json();
    if (!response.ok && !(response.status === 409 && data.annotation)) {
        throw new Error(data.error || '無法完成這次操作。');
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

function isComplete() {
    return hasFirstPoint() && current.xmax !== null && current.ymax !== null && Boolean(current.name);
}

function render() {
    const first = hasFirstPoint();
    const complete = isComplete();
    stage.hidden = !imageReady;
    imageMessage.hidden = imageReady;
    fileLabel.textContent = current?.filename ?? '';
    preview.textContent = current?.xml ?? '';
    point.hidden = !(imageReady && first);
    box.hidden = !(imageReady && complete);
    if (imageReady && first) {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        point.style.left = `${(current.xmin / width) * 100}%`;
        point.style.top = `${(current.ymin / height) * 100}%`;
        if (complete) {
            box.style.left = point.style.left;
            box.style.top = point.style.top;
            box.style.width = `${((current.xmax - current.xmin) / width) * 100}%`;
            box.style.height = `${((current.ymax - current.ymin) / height) * 100}%`;
        }
    }

    if (loadFailed || imageFailed) {
        imageMessage.textContent = '無法載入圖片。';
    } else if (loaded && !current) {
        imageMessage.textContent = '所有圖片都已完成標註。';
    } else {
        imageMessage.textContent = '正在載入圖片…';
    }

    if (!imageReady) {
        instruction.textContent = '';
    } else if (complete) {
        instruction.textContent = '標註已儲存，可下載 XML 或確認後換圖。';
    } else {
        instruction.textContent = first ? '點選物件的右下角。' : '點選物件的左上角。';
    }

    stage.classList.toggle('selectable', imageReady && !busy && !complete);
    confirm.disabled = busy || !complete;
    download.disabled = busy || !complete;
    reset.disabled = busy || !first;
    retry.hidden = !(loadFailed || imageFailed);
    retry.disabled = busy;
    cancelName.disabled = busy;
    saveName.disabled = busy;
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

async function update(action, fields = {}) {
    if (busy || !current) {
        return false;
    }
    busy = true;
    showError('');
    render();
    try {
        const data = await requestJson(action, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({action, filename: current.filename, version: current.version, ...fields})
        });
        if (data.error && dialog.open) {
            dialog.close();
        }
        if (data.annotation.valid) {
            loaded = false;
            setAnnotation(null);
            await fetchNext();
        } else {
            setAnnotation(data.annotation);
        }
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
    if (busy || !imageReady || !current || isComplete()) {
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
    showError('');
    secondPoint = {x, y};
    nameForm.reset();
    dialog.showModal();
    showError('');
});

nameForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!secondPoint || busy) {
        return;
    }
    const name = objectName.value.trim();
    if (!name || [...name].length > 24) {
        showError('物件名稱須為 1 至 24 個字元。');
        return;
    }
    if (await update('second', {...secondPoint, name})) {
        dialog.close();
    }
});

dialog.addEventListener('cancel', (event) => {
    if (busy) {
        event.preventDefault();
    }
});
dialog.addEventListener('close', () => {
    secondPoint = null;
});
cancelName.addEventListener('click', () => dialog.close());
retry.addEventListener('click', () => void loadNext(true));
reset.addEventListener('click', () => void update('reset'));
confirm.addEventListener('click', () => void update('confirm'));

download.addEventListener('click', async () => {
    if (busy || !isComplete()) {
        return;
    }
    busy = true;
    showError('');
    render();
    try {
        const response = await fetch(apiUrl('download', current.filename));
        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || '無法下載 XML。');
        }
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = url;
        link.download = current.filename.replace(/\.[^.]+$/, '') + '.xml';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
        showError(error.message);
    } finally {
        busy = false;
        render();
    }
});

void loadNext();

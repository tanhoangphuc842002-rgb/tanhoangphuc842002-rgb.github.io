/* Drawing, text, to-do and timetable tools shared by both image editors.
   Works on a canvas overlay only: no Bluetooth, storage or device-mode operations. */
(function(root){
    'use strict';
    const HISTORY_LIMIT = 10;
    const $ = id => document.getElementById(id);
    const clampNumber = (id, min, max, fallback) => Math.max(min, Math.min(max, parseInt($(id).value) || fallback));

    function drawDot(ctx, point, color, size) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(point.x, point.y, size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawSegment(ctx, from, to, color, size) {
        ctx.save();
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.restore();
    }

    function drawPlacement(ctx, placement, point) {
        ctx.save();
        ctx.textBaseline = 'top';
        if (placement.type === 'text') {
            ctx.font = `${placement.italic ? 'italic ' : ''}${placement.bold ? 'bold ' : ''}${placement.size}px "${placement.font}"`;
            ctx.fillStyle = placement.color;
            ctx.fillText(placement.text, point.x, point.y);
        } else {
            const boxSize = Math.max(8, placement.size * 0.72);
            ctx.lineWidth = Math.max(1, placement.size / 10);
            ctx.strokeStyle = placement.color;
            ctx.strokeRect(point.x, point.y, boxSize, boxSize);
            ctx.font = `${placement.size}px Arial`;
            ctx.fillStyle = placement.color;
            ctx.fillText(placement.text, point.x + boxSize + placement.size * 0.3, point.y - placement.size * 0.08);
        }
        ctx.restore();
    }

    function drawScheduleText(ctx, text, centerX, centerY, maxWidth, requestedSize, bold) {
        if (!text) return;
        const weight = bold ? '700' : '600';
        let fontSize = requestedSize;
        ctx.font = `${weight} ${fontSize}px Arial, sans-serif`;

        // Never use Canvas fillText(..., maxWidth): the browser scales the
        // glyph horizontally and the thin resampled strokes become faint
        // after conversion to the EPD black/red bit planes. Reduce the
        // integer font size instead so the glyph keeps its natural shape.
        const measuredWidth = ctx.measureText(text).width;
        if (measuredWidth > maxWidth && measuredWidth > 0) {
            fontSize = Math.max(7, Math.floor(fontSize * maxWidth / measuredWidth));
            ctx.font = `${weight} ${fontSize}px Arial, sans-serif`;
        }
        ctx.fillText(text, Math.round(centerX), Math.round(centerY));
    }

    function quantizeSchedule(ctx, width, height, color) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const pixels = imageData.data;
        const useRed = String(color).toLowerCase() === '#ff0000';
        const edgeCoverageThreshold = 40;

        // Canvas text is anti-aliased. The EPD packer intentionally keeps
        // only exact black or exact red pixels, so gray/pink edge pixels
        // would otherwise disappear. Convert this schedule layer to the
        // panel's exact palette while it is still isolated from the image.
        for (let index = 0; index < pixels.length; index += 4) {
            const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
            const inkCoverage = useRed ? 255 - ((g + b) / 2) : 255 - ((r + g + b) / 3);
            const ink = inkCoverage >= edgeCoverageThreshold;
            pixels[index] = ink && !useRed ? 0 : 255;
            pixels[index + 1] = pixels[index + 2] = ink ? 0 : 255;
            pixels[index + 3] = 255;
        }
        ctx.putImageData(imageData, 0, 0);
    }

    function drawSchedule(overlay, { days, rows, requestedSize, color, values, periodLabel }) {
        const ctx = overlay.getContext('2d');
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, overlay.width, overlay.height);
        const margin = Math.max(3, Math.round(Math.min(overlay.width, overlay.height) * 0.015));
        const totalRows = rows + 1;
        const totalCols = days + 1;
        const tableWidth = overlay.width - margin * 2;
        const tableHeight = overlay.height - margin * 2;
        const cellWidth = tableWidth / totalCols;
        const cellHeight = tableHeight / totalRows;
        const fontSize = Math.max(7, Math.min(requestedSize, Math.floor(cellHeight * 0.46), Math.floor(cellWidth * 0.3)));
        const lineWidth = Math.max(1, Math.round(Math.min(overlay.width, overlay.height) / 240));
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth;
        const alignLine = value => lineWidth % 2 === 1 ? Math.round(value) + 0.5 : Math.round(value);
        const columnEdges = Array.from({ length: totalCols + 1 }, (_, index) => Math.round(margin + tableWidth * index / totalCols));
        const rowEdges = Array.from({ length: totalRows + 1 }, (_, index) => Math.round(margin + tableHeight * index / totalRows));
        const line = (x1, y1, x2, y2) => {
            ctx.beginPath();
            ctx.moveTo(alignLine(x1), alignLine(y1));
            ctx.lineTo(alignLine(x2), alignLine(y2));
            ctx.stroke();
        };
        for (const y of rowEdges) line(columnEdges[0], y, columnEdges[totalCols], y);
        for (const x of columnEdges) line(x, rowEdges[0], x, rowEdges[totalRows]);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cellText = (text, col, row, bold) => drawScheduleText(ctx, text,
            (columnEdges[col] + columnEdges[col + 1]) / 2, (rowEdges[row] + rowEdges[row + 1]) / 2,
            columnEdges[col + 1] - columnEdges[col] - 6, fontSize, bold);
        const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
        cellText(periodLabel, 0, 0, true);
        for (let day = 0; day < days; day++) cellText(dayNames[day], day + 1, 0, true);
        for (let row = 0; row < rows; row++) {
            cellText(String(row + 1), 0, row + 1, false);
            for (let day = 0; day < days; day++) cellText(values[row * days + day], day + 1, row + 1, false);
        }
        quantizeSchedule(ctx, overlay.width, overlay.height, color);
    }

    /* prefix: id prefix of this editor's tool controls.
       redraw: repaints the photo and then calls composite().
       redrawAfterEdit: repaint after each stroke or placement. */
    root.createImageTools = function({ canvasId, prefix, redraw, redrawAfterEdit = false, text, translate = message => message }) {
        const MODES = ['brush', 'eraser', 'text', 'todo', 'schedule'];
        const el = name => $(prefix + name);
        let layer = null, history = [], redoStack = [], tool = null;
        let drawing = false, lastPoint = null, pending = null, initialized = false;

        const say = key => {
            const status = el('editor-status');
            if (status) status.textContent = translate(text[key]);
        };

        function syncHistoryButtons() {
            const undoButton = el('undo'), redoButton = el('redo');
            if (undoButton) undoButton.disabled = history.length === 0;
            if (redoButton) redoButton.disabled = redoStack.length === 0;
        }

        function clearHistory() {
            history = [];
            redoStack = [];
            syncHistoryButtons();
        }

        function overlay() {
            const canvas = $(canvasId);
            if (!canvas) return null;
            if (!layer) layer = document.createElement('canvas');
            if (layer.width !== canvas.width || layer.height !== canvas.height) {
                layer.width = canvas.width;
                layer.height = canvas.height;
                clearHistory();
            }
            return layer;
        }

        function reset(withHistory = true) {
            const target = overlay();
            if (!target) return;
            target.getContext('2d').clearRect(0, 0, target.width, target.height);
            pending = null;
            if (withHistory) clearHistory(); else syncHistoryButtons();
        }

        function hasContent() {
            const target = overlay();
            if (!target) return false;
            const pixels = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 0) return true;
            return false;
        }

        function composite() {
            const target = overlay();
            if (target) $(canvasId).getContext('2d').drawImage(target, 0, 0);
        }

        function snapshot() {
            const target = overlay();
            return target.getContext('2d').getImageData(0, 0, target.width, target.height);
        }

        function remember() {
            history.push(snapshot());
            if (history.length > HISTORY_LIMIT) history.shift();
            redoStack = [];
            syncHistoryButtons();
        }

        function step(from, to) {
            if (!from.length) return;
            to.push(snapshot());
            overlay().getContext('2d').putImageData(from.pop(), 0, 0);
            syncHistoryButtons();
            redraw();
        }

        function setTool(name) {
            tool = tool === name ? null : name;
            pending = null;
            for (const mode of MODES) el(mode + '-mode')?.classList.toggle('active', tool === mode);
            for (const panel of ['brush', 'text', 'todo', 'schedule']) {
                const options = el(panel + '-options');
                if (options) options.hidden = tool !== panel && !(panel === 'brush' && tool === 'eraser');
            }
            const brushColor = el('brush-color');
            if (brushColor) brushColor.disabled = tool === 'eraser';
            $(canvasId)?.classList.toggle('quick-editor-active', !!tool);
            say(tool || 'idle');
        }

        function pointAt(event) {
            const canvas = $(canvasId), rect = canvas.getBoundingClientRect();
            return {
                x: Math.max(0, Math.min(canvas.width, (event.clientX - rect.left) * canvas.width / rect.width)),
                y: Math.max(0, Math.min(canvas.height, (event.clientY - rect.top) * canvas.height / rect.height))
            };
        }

        // The overlay keeps the edit; the canvas shows it straight away.
        function paint(draw) {
            for (const target of [overlay(), $(canvasId)]) draw(target.getContext('2d'));
        }

        function place(event) {
            if (!pending) return false;
            const point = pointAt(event), placement = pending;
            remember();
            paint(ctx => drawPlacement(ctx, placement, point));
            pending = null;
            if (redrawAfterEdit) redraw();
            say('added');
            return true;
        }

        function queuePlacement(type, read) {
            const value = el(type + '-input').value.trim();
            if (!value) {
                say(type + 'Empty');
                return;
            }
            pending = { type, text: value, ...read() };
            say(type + 'Place');
        }

        function createSchedule() {
            const target = overlay();
            remember();
            drawSchedule(target, {
                days: clampNumber(prefix + 'schedule-days', 1, 7, 7),
                rows: clampNumber(prefix + 'schedule-rows', 1, 12, 6),
                requestedSize: clampNumber(prefix + 'schedule-size', 8, 48, 16),
                color: el('schedule-color').value,
                values: el('schedule-input').value.split(/\r?\n/).map(value => value.trim()),
                periodLabel: translate(text.period)
            });
            redraw();
            say('scheduleDone');
        }

        const brush = () => ({
            color: tool === 'eraser' ? '#ffffff' : el('brush-color').value,
            size: clampNumber(prefix + 'brush-size', 1, 100, 4)
        });

        function init() {
            if (initialized) return;
            initialized = true;
            overlay();
            const canvas = $(canvasId);
            for (const mode of MODES) el(mode + '-mode').addEventListener('click', () => setTool(mode));
            el('undo').addEventListener('click', () => step(history, redoStack));
            el('redo').addEventListener('click', () => step(redoStack, history));
            el('clear').addEventListener('click', () => {
                remember();
                reset(false);
                redraw();
                say('cleared');
            });
            el('add-text').addEventListener('click', () => queuePlacement('text', () => ({
                font: el('font-family').value,
                size: clampNumber(prefix + 'font-size', 6, 160, 24),
                color: el('text-color').value,
                bold: el('text-bold').checked,
                italic: el('text-italic').checked
            })));
            el('add-todo').addEventListener('click', () => queuePlacement('todo', () => ({
                size: clampNumber(prefix + 'todo-size', 8, 120, 22),
                color: el('todo-color').value
            })));
            el('create-schedule').addEventListener('click', createSchedule);
            canvas.addEventListener('pointerdown', event => {
                if (place(event)) {
                    event.preventDefault();
                    return;
                }
                if (tool !== 'brush' && tool !== 'eraser') return;
                event.preventDefault();
                remember();
                drawing = true;
                lastPoint = pointAt(event);
                if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
                const { color, size } = brush();
                paint(ctx => drawDot(ctx, lastPoint, color, size));
            });
            canvas.addEventListener('pointermove', event => {
                if (!drawing || !lastPoint) return;
                event.preventDefault();
                const point = pointAt(event), { color, size } = brush();
                paint(ctx => drawSegment(ctx, lastPoint, point, color, size));
                lastPoint = point;
            });
            const finishDrawing = () => {
                if (!drawing) return;
                drawing = false;
                lastPoint = null;
                if (redrawAfterEdit) redraw();
                syncHistoryButtons();
            };
            canvas.addEventListener('pointerup', finishDrawing);
            canvas.addEventListener('pointercancel', finishDrawing);
            syncHistoryButtons();
        }

        // Move the photo itself while no drawing tool is in use.
        function enableDrag({ ready, move }) {
            const canvas = $(canvasId);
            let start = null, applied = null, next = null, frame = 0;
            const flush = () => {
                frame = 0;
                if (!next || !ready()) return;
                const dx = next.x - applied.x, dy = next.y - applied.y;
                applied = next;
                if (dx || dy) move(dx, dy);
            };
            canvas.addEventListener('pointerdown', event => {
                if (event.defaultPrevented || event.button || tool || pending || !ready()) return;
                event.preventDefault();
                start = { x: event.clientX, y: event.clientY };
                applied = next = { x: 0, y: 0 };
                canvas.setPointerCapture?.(event.pointerId);
                canvas.classList.add('dragging');
            });
            canvas.addEventListener('pointermove', event => {
                if (!start) return;
                const rect = canvas.getBoundingClientRect();
                next = {
                    x: Math.round((event.clientX - start.x) * canvas.width / rect.width),
                    y: Math.round((event.clientY - start.y) * canvas.height / rect.height)
                };
                if (!frame) frame = requestAnimationFrame(flush);
            });
            const end = () => {
                if (!start) return;
                cancelAnimationFrame(frame);
                flush();
                start = next = null;
                canvas.classList.remove('dragging');
            };
            canvas.addEventListener('pointerup', end);
            canvas.addEventListener('pointercancel', end);
        }

        return { init, overlay, reset, composite, hasContent, clearHistory, enableDrag };
    };
})(globalThis);

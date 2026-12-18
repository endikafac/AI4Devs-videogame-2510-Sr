/**
 * Games Hub kit - isometric (2:1 dimetric) drawing of cube figures and flat figures, as SVG text. No DOM, no assets.
 *
 *   Iso.project(x, y, z)          -> [sx, sy] screen position (X = x - y, Y = (x + y) / 2 - z; one cube is 2 wide and 2 tall)
 *   Iso.faces(cells)              -> faces in painter order (far first): { t: 'L'|'R'|'T', pts: [[x, y] x4], cell: index }
 *   Iso.signature(cells)          -> string that is equal for two figures if and only if they are drawn as the same picture
 *   Iso.isoSvg(cells, opts)       -> '<svg ...>' text of the figure seen from the corner
 *   Iso.flatSvg(cells, opts)      -> '<svg ...>' text of a flat figure (cells [x, y, 0], y grows downwards)
 *   Iso.MARKS                     -> ['none', 'slash', 'dot', 'plus']: marks that tell shapes apart without colour
 *
 * cells are [x, y, z] integer triples. opts: { color: '#hex', mark: 'none'|'slash'|'dot'|'plus', hi: [cell indexes to outline],
 * unit: pixels per unit (default 18), label: aria-label text (omit to hide the picture from screen readers), cls: css class }.
 * Viewer looks from the +x, +y, +z corner: the faces drawn are the top, the +x face (right) and the +y face (left).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Iso = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const MARKS = ['none', 'slash', 'dot', 'plus'];
    const STEP = 0.25;
    const INK = '#1f2937';

    function project(x, y, z) { return [x - y, (x + y) / 2 - z]; }

    /** The three visible faces of every cube, far cubes first (sum x + y + z grows towards the viewer). */
    function faces(cells) {
        const order = cells.map((c, i) => i).sort((a, b) => {
            const A = cells[a], B = cells[b];
            return (A[0] + A[1] + A[2]) - (B[0] + B[1] + B[2]) || A[2] - B[2] || A[0] - B[0] || A[1] - B[1];
        });
        const out = [];
        order.forEach(i => {
            const [x, y, z] = cells[i];
            const P = (a, b, c) => project(a, b, c);
            out.push({ t: 'L', cell: i, pts: [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)] });
            out.push({ t: 'R', cell: i, pts: [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)] });
            out.push({ t: 'T', cell: i, pts: [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)] });
        });
        return out;
    }

    function bounds(fs) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        fs.forEach(f => f.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
        return { x0, y0, x1, y1 };
    }

    function inside(p, pts) {
        let pos = false, neg = false;
        for (let i = 0; i < 4; i++) {
            const a = pts[i], b = pts[(i + 1) % 4];
            const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
            if (cr > 0) pos = true; else if (cr < 0) neg = true;
        }
        return !(pos && neg);
    }

    /** Which face is on top at every sample point of the picture: equal strings mean equal pictures (any position). */
    function signature(cells) {
        if (!cells.length) return '';
        const fs = faces(cells), b = bounds(fs);
        const top = new Map();
        fs.forEach(f => {
            const sh = f.pts.map(([x, y]) => [x - b.x0, y - b.y0]), id = f.t + sh[0][0] + ',' + sh[0][1];
            const xs = sh.map(p => p[0]), ys = sh.map(p => p[1]);
            const i0 = Math.floor(Math.min(...xs) / STEP), i1 = Math.ceil(Math.max(...xs) / STEP);
            const j0 = Math.floor(Math.min(...ys) / STEP), j1 = Math.ceil(Math.max(...ys) / STEP);
            for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
                const p = [(i + 0.5) * STEP, (j + 0.5) * STEP];
                if (inside(p, sh)) top.set(j * 4096 + i, id);
            }
        });
        return [...top.entries()].sort((a, c) => a[0] - c[0]).map(([k, v]) => k + v).join(';');
    }

    // ---- drawing ----

    const r2 = v => Math.round(v * 100) / 100;
    function shade(hex, f) {
        const n = parseInt(hex.slice(1), 16);
        const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
        return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
    }
    const FACTOR = { T: 1.18, L: 0.95, R: 0.7 };

    function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

    /** The mark of a shape: a short stroke, a dot or a plus in the middle of a face (size s in drawing units). */
    function markSvg(mark, cx, cy, s) {
        if (mark === 'dot') return `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(s * 0.16)}" fill="${INK}"/>`;
        if (mark === 'slash') return `<line x1="${r2(cx - s * 0.22)}" y1="${r2(cy + s * 0.12)}" x2="${r2(cx + s * 0.22)}" y2="${r2(cy - s * 0.12)}" stroke="${INK}" stroke-width="${r2(s * 0.09)}" stroke-linecap="round"/>`;
        if (mark === 'plus') return `<path d="M${r2(cx - s * 0.2)} ${r2(cy)}H${r2(cx + s * 0.2)}M${r2(cx)} ${r2(cy - s * 0.2)}V${r2(cy + s * 0.2)}" stroke="${INK}" stroke-width="${r2(s * 0.09)}" stroke-linecap="round" fill="none"/>`;
        return '';
    }

    function wrap(w, h, body, o) {
        const a = o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true" focusable="false"';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(w)} ${r2(h)}" width="${r2(w)}" height="${r2(h)}" class="${esc(o.cls || 'iso-fig')}" ${a}>${body}</svg>`;
    }

    function isoSvg(cells, opts) {
        const o = opts || {}, U = o.unit || 18, color = o.color || '#3b82f6', mark = o.mark || 'none', hi = new Set(o.hi || []);
        const fs = faces(cells), b = bounds(fs), pad = 3;
        const tx = ([x, y]) => `${r2((x - b.x0) * U + pad)},${r2((y - b.y0) * U + pad)}`;
        let body = '';
        fs.forEach(f => {
            const pts = f.pts.map(tx).join(' ');
            body += `<polygon points="${pts}" fill="${shade(color, FACTOR[f.t])}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
            const cx = f.pts.reduce((s, p) => s + p[0], 0) / 4, cy = f.pts.reduce((s, p) => s + p[1], 0) / 4;
            body += markSvg(mark, (cx - b.x0) * U + pad, (cy - b.y0) * U + pad, U);
            if (hi.has(f.cell)) body += `<polygon points="${pts}" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-linejoin="round"/>`;
        });
        return wrap((b.x1 - b.x0) * U + 2 * pad, (b.y1 - b.y0) * U + 2 * pad, body, o);
    }

    function flatSvg(cells, opts) {
        const o = opts || {}, U = (o.unit || 18) * 1.5, color = o.color || '#3b82f6', mark = o.mark || 'none', hi = new Set(o.hi || []), pad = 3;
        const x0 = Math.min(...cells.map(c => c[0])), y0 = Math.min(...cells.map(c => c[1]));
        const x1 = Math.max(...cells.map(c => c[0])) + 1, y1 = Math.max(...cells.map(c => c[1])) + 1;
        let body = '';
        cells.forEach((c, i) => {
            const x = (c[0] - x0) * U + pad, y = (c[1] - y0) * U + pad;
            body += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(U)}" height="${r2(U)}" fill="${color}" stroke="${INK}" stroke-width="1.4"/>`;
            body += markSvg(mark, x + U / 2, y + U / 2, U);
            if (hi.has(i)) body += `<rect x="${r2(x + 1.6)}" y="${r2(y + 1.6)}" width="${r2(U - 3.2)}" height="${r2(U - 3.2)}" fill="none" stroke="#dc2626" stroke-width="3.2"/>`;
        });
        return wrap((x1 - x0) * U + 2 * pad, (y1 - y0) * U + 2 * pad, body, o);
    }

    return { MARKS, project, faces, signature, isoSvg, flatSvg, shade };
}));

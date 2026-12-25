/**
 * GiraEncajaDraw - SVG text of every kind of picture the skills use (no DOM, no assets). One entry point: Draw.svg(picture, opts).
 *   picture { t: 'flat' | 'iso' | 'num' | 'board' | 'holes' | 'fold' | 'net', ... } as built by engine.js and skills.js
 *   opts    { color, mark, label (omit to hide from screen readers), cls, hi (cell indexes to outline) }
 * flat and iso are drawn by platform/kit/iso.js. Shapes carry a mark as well as a colour, creases are dashed and have an arrow, so nothing
 * depends on colour alone.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../platform/kit/iso.js'));
    else root.GiraEncajaDraw = factory(root.Iso);
}(typeof self !== 'undefined' ? self : this, function (Iso) {
    'use strict';

    const INK = '#1f2937', PAPER = '#f8fafc', r2 = v => Math.round(v * 100) / 100;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function wrap(w, h, body, o) {
        const a = o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true" focusable="false"';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(w)} ${r2(h)}" width="${r2(w)}" height="${r2(h)}" class="${esc(o.cls || 'ge-fig')}" ${a}>${body}</svg>`;
    }
    const rect = (x, y, w, h, fill, stroke, extra) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"${extra || ''}/>`;
    const hole = (cx, cy, r) => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${INK}" stroke="#fff" stroke-width="1.6"/>`;

    /** A board of w x h squares: cells filled, `hole` cells dashed (to be filled), `piece` cells in the accent colour (a piece placed in the hole). */
    function board(p, o) {
        const U = 26, pad = 3, color = o.color || '#3b82f6';
        let body = rect(pad, pad, p.w * U, p.h * U, PAPER, '#94a3b8', ' stroke-dasharray="2 3"');
        p.cells.forEach(c => {
            const isPiece = p.piece && p.piece.some(q => q[0] === c[0] && q[1] === c[1]);
            body += rect(pad + c[0] * U, pad + c[1] * U, U, U, isPiece ? '#8b5cf6' : color, INK);
        });
        (p.hole || []).forEach(c => { body += rect(pad + c[0] * U + 2, pad + c[1] * U + 2, U - 4, U - 4, '#fff', '#dc2626', ' stroke-width="2.2" stroke-dasharray="4 3"'); });
        return wrap(p.w * U + 2 * pad, p.h * U + 2 * pad, body, o);
    }

    /** A square sheet of n x n with a hole (a dark circle) in each cell of `holes`. */
    function holes(p, o) {
        const n = p.n, U = n <= 4 ? 28 : 17, pad = 3;
        let body = rect(pad, pad, n * U, n * U, PAPER, INK);
        for (let i = 1; i < n; i++) body += `<path d="M${r2(pad + i * U)} ${pad}V${r2(pad + n * U)}M${pad} ${r2(pad + i * U)}H${r2(pad + n * U)}" stroke="#cbd5e1" stroke-width="1" fill="none"/>`;
        p.holes.forEach(c => { body += hole(pad + (c[0] + 0.5) * U, pad + (c[1] + 0.5) * U, U * 0.3); });
        return wrap(n * U + 2 * pad, n * U + 2 * pad, body, o);
    }

    /** The sheet during folding: `rect` is the paper that is left, the crease is dashed with an arrow towards the half that stays. */
    function fold(p, o) {
        const n = p.n, U = n <= 4 ? 22 : 13, pad = 3, r = p.rect;
        let body = rect(pad, pad, n * U, n * U, 'none', '#cbd5e1', ' stroke-dasharray="2 3"');
        body += rect(pad + r.x0 * U, pad + r.y0 * U, (r.x1 - r.x0) * U, (r.y1 - r.y0) * U, PAPER, INK);
        for (let i = r.x0 + 1; i < r.x1; i++) body += `<path d="M${r2(pad + i * U)} ${r2(pad + r.y0 * U)}V${r2(pad + r.y1 * U)}" stroke="#e2e8f0" stroke-width="1"/>`;
        for (let j = r.y0 + 1; j < r.y1; j++) body += `<path d="M${r2(pad + r.x0 * U)} ${r2(pad + j * U)}H${r2(pad + r.x1 * U)}" stroke="#e2e8f0" stroke-width="1"/>`;
        if (p.crease) {
            const c = p.crease, x0 = pad + r.x0 * U, x1 = pad + r.x1 * U, y0 = pad + r.y0 * U, y1 = pad + r.y1 * U;
            if (c.axis === 'V') {
                const mx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dir = c.side === 'R' ? -1 : 1, s = Math.max(5, U * 0.45);
                body += `<path d="M${r2(mx)} ${r2(y0 - 2)}V${r2(y1 + 2)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 3"/>`;
                body += `<path d="M${r2(mx - dir * s * 1.6)} ${r2(cy)}H${r2(mx + dir * s * 0.4)}M${r2(mx + dir * s * 0.4 - dir * s * 0.7)} ${r2(cy - s * 0.6)}L${r2(mx + dir * s * 0.4)} ${r2(cy)}L${r2(mx + dir * s * 0.4 - dir * s * 0.7)} ${r2(cy + s * 0.6)}" stroke="#dc2626" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
            } else {
                const my = (y0 + y1) / 2, cx = (x0 + x1) / 2, dir = c.side === 'B' ? -1 : 1, s = Math.max(5, U * 0.45);
                body += `<path d="M${r2(x0 - 2)} ${r2(my)}H${r2(x1 + 2)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 3"/>`;
                body += `<path d="M${r2(cx)} ${r2(my - dir * s * 1.6)}V${r2(my + dir * s * 0.4)}M${r2(cx - s * 0.6)} ${r2(my + dir * s * 0.4 - dir * s * 0.7)}L${r2(cx)} ${r2(my + dir * s * 0.4)}L${r2(cx + s * 0.6)} ${r2(my + dir * s * 0.4 - dir * s * 0.7)}" stroke="#dc2626" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
            }
        }
        (p.holes || []).forEach(c => { body += hole(pad + (c[0] + 0.5) * U, pad + (c[1] + 0.5) * U, U * 0.3); });
        return wrap(n * U + 2 * pad, n * U + 2 * pad, body, o);
    }

    /** A net with the number (1 to 6) of the cube face under each square; squares that share a face are outlined (dashed red). */
    function net(p, o) {
        const U = 26, pad = 3, x0 = Math.min(...p.cells.map(c => c[0])), y0 = Math.min(...p.cells.map(c => c[1]));
        const x1 = Math.max(...p.cells.map(c => c[0])) + 1, y1 = Math.max(...p.cells.map(c => c[1])) + 1;
        let body = '';
        p.cells.forEach((c, i) => {
            const x = pad + (c[0] - x0) * U, y = pad + (c[1] - y0) * U, bad = (p.dup || []).includes(i);
            body += rect(x, y, U, U, bad ? '#fecaca' : o.color || '#93c5fd', INK);
            if (bad) body += rect(x + 2, y + 2, U - 4, U - 4, 'none', '#dc2626', ' stroke-width="2.2" stroke-dasharray="4 3"');
            if (p.labels && p.labels[i]) body += `<text x="${r2(x + U / 2)}" y="${r2(y + U / 2 + 5)}" text-anchor="middle" font-size="15" font-weight="700" fill="${INK}" font-family="sans-serif">${p.labels[i]}</text>`;
        });
        return wrap((x1 - x0) * U + 2 * pad, (y1 - y0) * U + 2 * pad, body, o);
    }

    /** A number, for answers that are counts. */
    function num(p, o) {
        return wrap(64, 44, `<text x="32" y="33" text-anchor="middle" font-size="30" font-weight="800" fill="currentColor" font-family="sans-serif">${esc(p.n)}</text>`, o);
    }

    function svg(pic, opts) {
        const o = Object.assign({}, opts || {});
        switch (pic.t) {
            case 'flat': return Iso.flatSvg(pic.cells, { color: o.color, mark: o.mark, cls: o.cls || 'ge-fig', label: o.label, hi: o.hi || pic.hi });
            case 'iso': return Iso.isoSvg(pic.cells, { color: o.color, mark: o.mark, cls: o.cls || 'ge-fig', label: o.label, hi: o.hi || pic.hi });
            case 'board': return board(pic, o);
            case 'holes': return holes(pic, o);
            case 'fold': return fold(pic, o);
            case 'net': return net(pic, o);
            case 'num': return num(pic, o);
            default: return '';
        }
    }

    return { svg, board, holes, fold, net, num };
}));

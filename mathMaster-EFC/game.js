/**
 * MathMaster - Juego Educativo de Matemáticas
 * Desarrollado por: EFC / Games Hub
 * Versión: 3.0
 *
 * Modo: Desafío por Puntuación Fija
 * El jugador debe responder correctamente un número fijo de preguntas (20/30/40)
 * Si responde incorrectamente, puede reintentar hasta acertar
 * El cronómetro es ascendente (sin presión de tiempo)
 *
 * v3.0: Firebase Auth + Firestore, sistema de puntos, platform header integrado
 */

// ==================== CONFIGURACIÓN DE NIVELES ====================

const LEVEL_CONFIG = {
    1: {
        name: "Básica y Tablas",
        description: "Sumas/Restas de 1 a 10. Resultado siempre positivo. Multiplicación y división de factores de 1 a 10.",
        mezclaName: "Sumas y Restas simples",
        mezclaDescription: "Suma y resta de 1 a 10",
        suma: { min: 1, max: 10, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 10, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 10 }, factor2: { min: 1, max: 10 } },
        division: { divisor: { min: 1, max: 10 }, resultDecimals: 0 }
    },
    2: {
        name: "Números Medianos",
        description: "Sumas/Restas de 1 a 100. Resultado siempre positivo. Multiplicación hasta 15. División con cociente entero.",
        mezclaName: "Sumas y Restas medianas",
        mezclaDescription: "Suma y resta de 1 a 100",
        suma: { min: 1, max: 100, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 100, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 10 }, factor2: { min: 1, max: 15 } },
        division: { divisor: { min: 1, max: 15 }, resultDecimals: 0 }
    },
    3: {
        name: "Grandes Enteros",
        description: "Sumas/Restas de 1 a 1,000. Factores de multiplicación hasta 30. División con cociente entero.",
        mezclaName: "Sumas y Restas grandes",
        mezclaDescription: "Suma y resta de 1 a 1.000",
        suma: { min: 1, max: 1000, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 1000, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 30 }, factor2: { min: 1, max: 30 } },
        division: { divisor: { min: 1, max: 30 }, resultDecimals: 0 }
    },
    4: {
        name: "Decimales Simples",
        description: "Números hasta 10,000 con decimales simples (X.X). División con 1 decimal en resultado.",
        mezclaName: "Cadenas fáciles",
        mezclaDescription: "Cadenas de 3 números: a + b − c",
        suma: { min: 1, max: 100, decimals: 1, allowNegative: false },
        resta: { min: 1, max: 100, decimals: 1, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 100 }, factor2: { min: 1, max: 100 } },
        division: { divisor: { min: 1, max: 50 }, resultDecimals: 1 }
    },
    5: {
        name: "Decimales Complejos",
        description: "Números hasta 100,000 con decimales (X.XXX). Multiplicación de números grandes. División con 2 decimales.",
        mezclaName: "Cadenas largas",
        mezclaDescription: "Cadenas de 4+ números con resultado negativo posible",
        suma: { min: 1, max: 1000, decimals: 3, allowNegative: false },
        resta: { min: 1, max: 1000, decimals: 3, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 1000 }, factor2: { min: 1, max: 100 } },
        division: { divisor: { min: 1, max: 100 }, resultDecimals: 2 }
    },
    6: {
        name: "Números Negativos",
        description: "Suma y Resta con números negativos frecuentes (Ej: -10 + 25). Multiplicación de 3 dígitos. División con 3 decimales.",
        mezclaName: "Con × y ÷",
        mezclaDescription: "Suma, resta, mult y div sin paréntesis: a × b + c",
        suma: { min: -50, max: 100, decimals: 0, allowNegative: true },
        resta: { min: -50, max: 100, decimals: 0, allowNegative: true },
        multiplicacion: { factor1: { min: 100, max: 999 }, factor2: { min: 100, max: 999 } },
        division: { divisor: { min: 1, max: 100 }, resultDecimals: 3 }
    },
    7: {
        name: "Cadenas de Operaciones",
        description: "Cadenas de suma/resta (Ej: 15 - 8 + 3). Multiplicación de 4x2 dígitos. División con decimales en divisor.",
        mezclaName: "Más operaciones",
        mezclaDescription: "Cadenas con las 4 operaciones",
        suma: { min: 1, max: 50, decimals: 0, allowNegative: true, chain: true },
        resta: { min: 1, max: 50, decimals: 0, allowNegative: true, chain: true },
        multiplicacion: { factor1: { min: 1000, max: 9999 }, factor2: { min: 10, max: 99 } },
        division: { divisor: { min: 1, max: 100 }, resultDecimals: 2, decimalDivisor: true }
    },
    8: {
        name: "4 Dígitos y Mezcla básica",
        description: "Operaciones combinadas sin paréntesis. Ej: 5 × 6 + 10 = ? o 100 ÷ 4 - 5 = ? En operación individual: números de 4 dígitos.",
        mezclaName: "Paréntesis básicos",
        mezclaDescription: "Con paréntesis: a × (b + c)",
        suma: { min: 1, max: 50, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 50, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 20 }, factor2: { min: 1, max: 20 } },
        division: { divisor: { min: 2, max: 10 }, resultDecimals: 0 },
        mixed: true,
        specificOps: {
            suma:           { min: 1000, max: 9999, decimals: 0, allowNegative: false },
            resta:          { min: 1000, max: 9999, decimals: 0, allowNegative: false },
            multiplicacion: { factor1: { min: 100, max: 9999 }, factor2: { min: 100, max: 999 } },
            division:       { divisor: { min: 10, max: 99 }, resultDecimals: 0, bigQuotient: true }
        }
    },
    9: {
        name: "5 Dígitos y Pre-Álgebra",
        description: "Resolver la incógnita X. Ej: X + 15 = 27, 50 - X = 12, 4X = 48, X ÷ 5 = 15. En operación individual: números de 5 dígitos.",
        mezclaName: "Pre-álgebra mix",
        mezclaDescription: "Incógnita X con las 4 operaciones",
        suma: { min: 1, max: 100, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 100, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 12 }, factor2: { min: 1, max: 20 } },
        division: { divisor: { min: 2, max: 15 }, resultDecimals: 0 },
        algebra: true,
        specificOps: {
            suma:           { min: 10000, max: 99999, decimals: 0, allowNegative: false },
            resta:          { min: 10000, max: 99999, decimals: 0, allowNegative: false },
            multiplicacion: { factor1: { min: 1000, max: 9999 }, factor2: { min: 100, max: 999 } },
            division:       { divisor: { min: 10, max: 999 }, resultDecimals: 0, bigQuotient: true }
        }
    },
    10: {
        name: "Maestro: Grandes Números y PEMDAS",
        description: "Jerarquía de operaciones con paréntesis. Ej: 5 × (4 + 3) - 10 ÷ 2 = ? En operación individual: números muy grandes con cadenas.",
        mezclaName: "PEMDAS completo",
        mezclaDescription: "Jerarquía completa con paréntesis y las 4 operaciones",
        suma: { min: 1, max: 20, decimals: 0, allowNegative: false },
        resta: { min: 1, max: 20, decimals: 0, allowNegative: false },
        multiplicacion: { factor1: { min: 1, max: 10 }, factor2: { min: 1, max: 10 } },
        division: { divisor: { min: 2, max: 10 }, resultDecimals: 0 },
        pemdas: true,
        specificOps: {
            suma:           { min: 10000, max: 99999, decimals: 0, allowNegative: false, chain: true },
            resta:          { min: 10000, max: 99999, decimals: 0, allowNegative: false, chain: true },
            multiplicacion: { factor1: { min: 1000, max: 9999 }, factor2: { min: 1000, max: 9999 } },
            division:       { divisor: { min: 10, max: 999 }, resultDecimals: 0, bigQuotient: true }
        }
    }
};

// Iconos de operaciones
const OPERATION_ICONS = {
    suma: '+',
    resta: '−',
    multiplicacion: '×',
    division: '÷',
    tablas: 'T',
    mezcla: '±',
    problemas: '📖',
    fracciones: '½',
    porcentajes: '%',
    secuencias: '⋯',
    huecos: '?',
    potencias: 'x²'
};

// Función helper para obtener nombres de operaciones traducidos
function getOperationName(operation) {
    if (typeof MathMasterI18n !== 'undefined') {
        return MathMasterI18n.getOperationName(operation);
    }
    // Fallback en caso de que i18n no esté disponible
    const names = {
        suma: 'Suma',
        resta: 'Resta',
        multiplicacion: 'Multiplicación',
        division: 'División',
        tablas: 'Tablas de Multiplicar',
        mezcla: 'Mezcla',
        problemas: 'Problemas',
        fracciones: 'Fracciones',
        porcentajes: 'Porcentajes',
        secuencias: 'Series',
        huecos: 'Qué falta',
        potencias: 'Potencias'
    };
    return names[operation] || operation;
}

// ==================== NUEVOS TEMAS ====================
// Problemas, fracciones, porcentajes, series, número que falta y potencias.
// The difficulty tier (1-4) comes from the selected level: 1-3, 4-6, 7-8, 9-10.
// Questions use language-neutral notation (3/4 × 20, 25% × 80) except the
// word problems, which are translated templates (problem1..problem9).

const NEW_TOPICS = ['problemas', 'fracciones', 'porcentajes', 'secuencias', 'huecos', 'potencias'];

function isTopic(operation) {
    return NEW_TOPICS.includes(operation);
}

function getTier(level) {
    return level <= 3 ? 1 : level <= 6 ? 2 : level <= 8 ? 3 : 4;
}

function pickFrom(list) {
    return list[randomInt(0, list.length - 1)];
}

const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

function toSuperscript(n) {
    return String(n).split('').map(d => SUPERSCRIPTS[parseInt(d, 10)]).join('');
}

function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
}

function generateTopicQuestion(operation, level) {
    const tier = getTier(level);
    switch (operation) {
        case 'problemas':   return generateWordProblem(tier);
        case 'fracciones':  return generateFractionQuestion(tier);
        case 'porcentajes': return generatePercentQuestion(tier);
        case 'secuencias':  return generateSequenceQuestion(tier);
        case 'huecos':      return generateMissingQuestion(tier);
        default:            return generatePowerQuestion(tier);
    }
}

// ---- Número que falta ----
function generateMissingQuestion(tier) {
    let kind, a, b, c, x;
    if (tier === 1) {
        kind = randomInt(1, 3);
        if (kind === 1) { a = randomInt(1, 9); x = randomInt(1, 10); return { question: `${a} + ? = ${a + x}`, answer: x }; }
        if (kind === 2) { x = randomInt(1, 10); b = randomInt(1, 9); return { question: `? + ${b} = ${x + b}`, answer: x }; }
        a = randomInt(10, 20); x = randomInt(1, 9);
        return { question: `${a} − ? = ${a - x}`, answer: x };
    }
    if (tier === 2) {
        kind = randomInt(1, 5);
        if (kind === 1) { a = randomInt(10, 60); x = randomInt(5, 40); return { question: `${a} + ? = ${a + x}`, answer: x }; }
        if (kind === 2) { a = randomInt(30, 100); x = randomInt(5, a - 5); return { question: `${a} − ? = ${a - x}`, answer: x }; }
        if (kind === 3) { x = randomInt(5, 60); b = randomInt(5, 40); return { question: `? − ${b} = ${x}`, answer: x + b }; }
        if (kind === 4) { a = randomInt(2, 10); x = randomInt(2, 10); return { question: `${a} × ? = ${a * x}`, answer: x }; }
        a = randomInt(2, 9); x = randomInt(2, 10); return { question: `? ÷ ${a} = ${x}`, answer: a * x };
    }
    if (tier === 3) {
        kind = randomInt(1, 4);
        if (kind === 1) { a = randomInt(2, 9); x = randomInt(2, 12); b = randomInt(1, 20); return { question: `? × ${a} + ${b} = ${x * a + b}`, answer: x }; }
        if (kind === 2) { a = randomInt(2, 9); x = randomInt(3, 12); b = randomInt(1, a * x - 1); return { question: `${a} × ? − ${b} = ${a * x - b}`, answer: x }; }
        if (kind === 3) { a = randomInt(2, 9); b = randomInt(2, 12); c = randomInt(1, 20); return { question: `? ÷ ${a} + ${c} = ${b + c}`, answer: a * b }; }
        a = randomInt(10, 99); b = randomInt(10, 99); return { question: `${a} + ? + ${b} = ${a + b + 50}`, answer: 50 };
    }
    kind = randomInt(1, 4);
    if (kind === 1) { a = randomInt(11, 25); x = randomInt(5, 20); return { question: `? × ${a} = ${a * x}`, answer: x }; }
    if (kind === 2) { a = randomInt(100, 900); return { question: `${a} + ? = 1000`, answer: 1000 - a }; }
    if (kind === 3) { a = randomInt(2, 9); b = randomInt(1, 9); x = randomInt(2, 15); return { question: `(? + ${b}) × ${a} = ${(x + b) * a}`, answer: x }; }
    a = randomInt(2, 9); x = randomInt(5, 25); b = randomInt(2, 9);
    return { question: `${a} × ? + ${b} × ${a} = ${a * (x + b)}`, answer: x };
}

// ---- Series numéricas ----
function generateSequenceQuestion(tier) {
    let terms, hole;
    if (tier === 1) {
        const step = pickFrom([1, 2, 3, 5, 10]);
        const down = Math.random() < 0.3;
        const start = down ? randomInt(5, 8) * step + 10 : randomInt(0, 10);
        terms = Array.from({ length: 5 }, (_, i) => down ? start - i * step : start + i * step);
        hole = 4;
    } else if (tier === 2) {
        const step = pickFrom([4, 6, 7, 8, 9, 11, 12, 15, 25]);
        const down = Math.random() < 0.3;
        const start = down ? step * 6 + randomInt(0, 20) : randomInt(1, 40);
        terms = Array.from({ length: 5 }, (_, i) => down ? start - i * step : start + i * step);
        hole = Math.random() < 0.5 ? 4 : randomInt(1, 3);
    } else if (tier === 3) {
        const kind = randomInt(1, 3);
        if (kind === 1) {
            const m = pickFrom([2, 3, 4, 5]);
            const start = randomInt(1, 5);
            terms = Array.from({ length: 5 }, (_, i) => start * Math.pow(m, i));
        } else if (kind === 2) {
            const start = randomInt(1, 10);
            terms = [start];
            for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + i);
        } else {
            const off = randomInt(1, 4);
            terms = Array.from({ length: 5 }, (_, i) => (i + off) * (i + off));
        }
        hole = terms.length - 1;
    } else {
        const kind = randomInt(1, 3);
        if (kind === 1) {
            const a = randomInt(1, 5), b = randomInt(1, 5);
            terms = [a, b];
            for (let i = 2; i < 6; i++) terms.push(terms[i - 1] + terms[i - 2]);
        } else if (kind === 2) {
            const q = pickFrom([2, 3]);
            const last = randomInt(1, 6);
            terms = [last];
            for (let i = 1; i < 5; i++) terms.unshift(terms[0] * q);
        } else {
            const up = randomInt(3, 9), down = randomInt(1, 2);
            const start = randomInt(1, 20);
            terms = [start];
            for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + (i % 2 === 1 ? up : -down));
        }
        hole = terms.length - 1;
    }
    const answer = terms[hole];
    const shown = terms.map((n, i) => i === hole ? '?' : String(n));
    return { question: shown.join(', '), answer };
}

// ---- Fracciones ----
function generateFractionQuestion(tier) {
    let kind;
    if (tier === 1) {
        const d = pickFrom([2, 3, 4, 5, 10]);
        const whole = d * randomInt(1, 6);
        return { question: `1/${d} × ${whole} = ?`, answer: whole / d };
    }
    if (tier === 2) {
        kind = randomInt(1, 2);
        if (kind === 1) {
            const d = pickFrom([3, 4, 5, 6, 8, 10]);
            const n = randomInt(2, d - 1);
            const whole = d * randomInt(2, 8);
            return { question: `${n}/${d} × ${whole} = ?`, answer: n * whole / d };
        }
        const d = pickFrom([2, 3, 4, 5]);
        const n = randomInt(1, d - 1);
        const m = randomInt(2, 5);
        return { question: `${n}/${d} = ?/${d * m}`, answer: n * m };
    }
    if (tier === 3) {
        kind = randomInt(1, 4);
        if (kind === 1) {
            const d = pickFrom([5, 6, 7, 8, 9, 10, 12]);
            const a = randomInt(1, d - 3), b = randomInt(1, d - a - 1);
            return { question: `${a}/${d} + ${b}/${d} = ?/${d}`, answer: a + b };
        }
        if (kind === 2) {
            const g = randomInt(2, 5);
            const d = pickFrom([2, 3, 4, 5]);
            const n = randomInt(1, d - 1);
            if (gcd(n, d) !== 1) return generateFractionQuestion(tier);
            return { question: `${n * g}/${d * g} = ${n}/?`, answer: d };
        }
        if (kind === 3) {
            const pairs = [[1, 2, 0.5], [1, 4, 0.25], [3, 4, 0.75], [1, 5, 0.2], [2, 5, 0.4], [3, 5, 0.6], [1, 10, 0.1], [7, 10, 0.7]];
            const [n, d, v] = pickFrom(pairs);
            return { question: `${v} = ?/${d}`, answer: n };
        }
        const d = pickFrom([4, 5, 6, 8, 10]);
        const n = randomInt(1, d - 1);
        const whole = d * randomInt(3, 9);
        return { question: `${n}/${d} × ${whole} = ?`, answer: n * whole / d };
    }
    kind = randomInt(1, 4);
    if (kind === 1) {
        const d = pickFrom([6, 8, 9, 12]);
        const n = randomInt(3, d - 1);
        const whole = d * randomInt(5, 15);
        return { question: `${n}/${d} × ${whole} = ?`, answer: n * whole / d };
    }
    if (kind === 2) {
        const e = randomInt(2, 4), w = randomInt(1, 3);
        const n = randomInt(1, e - 1);
        return { question: `${w} ${n}/${e} = ?/${e}`, answer: w * e + n };
    }
    if (kind === 3) {
        const d = pickFrom([3, 4, 5, 6, 7]);
        const a = randomInt(1, d - 1), b = randomInt(1, d - 1);
        return { question: `${a}/${d} + ${b}/${d} = ${(a + b)}/?`, answer: d };
    }
    const g = randomInt(2, 6);
    const pairs = [[1, 2], [2, 3], [3, 4], [2, 5], [3, 5], [3, 8], [5, 6]];
    const [n, d] = pickFrom(pairs);
    return { question: `${n * g}/${d * g} = ?/${d}`, answer: n };
}

// ---- Porcentajes ----
function generatePercentQuestion(tier) {
    if (tier === 1) {
        const pct = pickFrom([50, 10, 25, 100]);
        const whole = pct === 25 ? 4 * randomInt(2, 10) : 10 * randomInt(1, 12);
        return { question: `${pct}% × ${whole} = ?`, answer: whole * pct / 100 };
    }
    if (tier === 2) {
        const pct = pickFrom([20, 5, 75, 30, 40, 60]);
        const whole = 20 * randomInt(1, 10);
        return { question: `${pct}% × ${whole} = ?`, answer: whole * pct / 100 };
    }
    if (tier === 3) {
        const kind = randomInt(1, 4);
        if (kind === 1) {
            const pct = pickFrom([10, 20, 25, 50]);
            const whole = 20 * randomInt(1, 10);
            return { question: `?% × ${whole} = ${whole * pct / 100}`, answer: pct };
        }
        if (kind === 2) {
            const pct = pickFrom([10, 20, 25, 50]);
            const whole = 20 * randomInt(2, 12);
            return { question: `${pct}% × ? = ${whole * pct / 100}`, answer: whole };
        }
        if (kind === 3) {
            const pct = pickFrom([10, 20, 25, 50]);
            const price = 20 * randomInt(2, 10);
            return { question: `${price} − ${pct}% = ?`, answer: price - price * pct / 100 };
        }
        const pct = pickFrom([10, 20, 50]);
        const price = 20 * randomInt(2, 10);
        return { question: `${price} + ${pct}% = ?`, answer: price + price * pct / 100 };
    }
    const kind = randomInt(1, 4);
    const pct = pickFrom([15, 35, 45, 12, 8, 90, 15]);
    const whole = 20 * randomInt(2, 15);
    if (kind === 1) return { question: `${pct}% × ${whole} = ?`, answer: roundToDecimals(whole * pct / 100, 2) };
    if (kind === 2) return { question: `${whole} − ${pct}% = ?`, answer: roundToDecimals(whole - whole * pct / 100, 2) };
    if (kind === 3) return { question: `${whole} + ${pct}% = ?`, answer: roundToDecimals(whole + whole * pct / 100, 2) };
    const base = pickFrom([20, 40, 60, 80, 100, 120, 200]);
    const part = pickFrom([5, 10, 25, 50, 75]);
    return { question: `?% × ${base} = ${roundToDecimals(base * part / 100, 2)}`, answer: part };
}

// ---- Potencias y raíces ----
function generatePowerQuestion(tier) {
    if (tier === 1) {
        if (Math.random() < 0.6) { const n = randomInt(1, 10); return { question: `${n}² = ?`, answer: n * n }; }
        const n = randomInt(1, 10); return { question: `√${n * n} = ?`, answer: n };
    }
    if (tier === 2) {
        const kind = randomInt(1, 4);
        if (kind === 1) { const n = randomInt(11, 15); return { question: `${n}² = ?`, answer: n * n }; }
        if (kind === 2) { const n = randomInt(11, 15); return { question: `√${n * n} = ?`, answer: n }; }
        if (kind === 3) { const e = randomInt(2, 8); return { question: `2${toSuperscript(e)} = ?`, answer: Math.pow(2, e) }; }
        const e = randomInt(2, 4); return { question: `10${toSuperscript(e)} = ?`, answer: Math.pow(10, e) };
    }
    if (tier === 3) {
        const kind = randomInt(1, 4);
        if (kind === 1) { const n = randomInt(2, 6); return { question: `${n}³ = ?`, answer: n * n * n }; }
        if (kind === 2) { const a = randomInt(2, 9), b = randomInt(2, 9); return { question: `${a}² + ${b}² = ?`, answer: a * a + b * b }; }
        if (kind === 3) { const n = randomInt(2, 4); const e = randomInt(3, 4); return { question: `${n}${toSuperscript(e)} = ?`, answer: Math.pow(n, e) }; }
        const e = randomInt(8, 10); return { question: `2${toSuperscript(e)} = ?`, answer: Math.pow(2, e) };
    }
    const kind = randomInt(1, 4);
    if (kind === 1) { const a = randomInt(2, 7), b = randomInt(1, 4); return { question: `(${a} + ${b})² = ?`, answer: (a + b) * (a + b) }; }
    if (kind === 2) { const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]]; const [a, b, c] = pickFrom(triples); return { question: `√(${a * a} + ${b * b}) = ?`, answer: c }; }
    if (kind === 3) { const n = randomInt(16, 25); return { question: `${n}² = ?`, answer: n * n }; }
    const r = randomInt(2, 12), p = randomInt(2, 5);
    return { question: `√${r * r} + ${p}² = ?`, answer: r + p * p };
}

// ---- Problemas con texto ----
function generateWordProblem(tier) {
    const templatesByTier = {
        1: [1, 2, 3],
        2: [1, 2, 3, 4, 9],
        3: [3, 4, 5, 6, 7, 9],
        4: [5, 6, 7, 8, 9, 3]
    };
    const id = pickFrom(templatesByTier[tier]);
    const big = tier >= 3;
    let params, answer;

    switch (id) {
        case 1: {
            const a = tier === 1 ? randomInt(3, 12) : randomInt(20, 90);
            const b = tier === 1 ? randomInt(2, 8) : randomInt(10, 60);
            params = { a, b }; answer = a + b; break;
        }
        case 2: {
            const a = tier === 1 ? randomInt(8, 20) : randomInt(40, 150);
            const b = randomInt(2, tier === 1 ? a - 2 : 35);
            params = { a, b }; answer = a - b; break;
        }
        case 3: {
            const a = tier === 1 ? randomInt(2, 6) : tier === 2 ? randomInt(4, 12) : randomInt(12, 40);
            const b = tier === 1 ? randomInt(2, 5) : tier === 2 ? randomInt(3, 9) : randomInt(6, 25);
            params = { a, b }; answer = a * b; break;
        }
        case 4: {
            const b = tier === 2 ? randomInt(2, 9) : randomInt(3, 12);
            const q = tier === 2 ? randomInt(3, 12) : randomInt(6, 40);
            params = { a: b * q, b }; answer = q; break;
        }
        case 5: {
            const a = randomInt(2, big ? 12 : 6);
            const b = tier === 4 ? randomInt(3, 15) : randomInt(2, 9);
            const spent = a * b;
            const c = (Math.floor(spent / 10) + 1 + randomInt(0, 1)) * 10;
            params = { a, b, c }; answer = c - spent; break;
        }
        case 6: {
            const a = randomInt(10, big ? 90 : 40);
            const b = randomInt(3, big ? 40 : 15);
            params = { a, b }; answer = a + (a + b); break;
        }
        case 7: {
            const h = randomInt(1, 4);
            const m = tier === 4 ? randomInt(5, 55) : pickFrom([10, 15, 20, 30, 45]);
            params = { h, m }; answer = h * 60 + m; break;
        }
        case 8: {
            const a = 20 * randomInt(2, 12);
            const p = pickFrom([10, 20, 25, 50]);
            params = { a, p }; answer = a - a * p / 100; break;
        }
        default: {
            const b = randomInt(3, tier >= 3 ? 12 : 8);
            const full = randomInt(4, tier >= 3 ? 30 : 12);
            const r = randomInt(1, b - 1);
            params = { a: b * full + r, b }; answer = full; break;
        }
    }
    return { question: MathMasterI18n.t('problem' + id, params), answer, isStory: true };
}


// ==================== AYUDAS: DESCRIPCIÓN, REPASO, ESTRELLAS ====================

function getLevelDescriptionText(level, operation) {
    if (!level) return MathMasterI18n.t('selectLevelDesc');
    if (isTopic(operation)) return MathMasterI18n.t('topicTier.' + getTier(level));
    if (operation === 'mezcla') {
        const levelCfg = LEVEL_CONFIG[level];
        return levelCfg?.mezclaDescription || levelCfg?.description || '';
    }
    return MathMasterI18n.getLevelInfo(level).description;
}

/** Remember a question the player got wrong (shown on the results screen). */
function addMissed(revealed) {
    const question = gameState.currentQuestion;
    if (!question || gameState.missed.some(m => m.question === question)) return;
    if (gameState.missed.length >= 8) return;
    gameState.missed.push({ question, answer: gameState.currentAnswer, revealed: !!revealed, story: !!gameState.currentIsStory });
}

function formatAnswerText(answer) {
    return String(roundToDecimals(answer, 3));
}

/** After 3 wrong tries: show the answer, then move on (no point for it). */
function revealAnswer() {
    gameState.revealing = true;
    addMissed(true);
    const t = (key, params) => MathMasterI18n.t(key, params);
    showFeedback(t('answerWas', { answer: formatAnswerText(gameState.currentAnswer) }), 'incorrect');
    DOM.hintText.textContent = '';
    if (typeof MathDyn !== 'undefined') MathDyn.onReveal();
    setTimeout(() => {
        gameState.revealing = false;
        if (gameState.isPlaying && !gameState.isPaused) {
            generateQuestion();
            DOM.answerInput.focus();
        }
    }, 2200);
}

function renderResultsExtras(accuracy) {
    const t = (key, params) => MathMasterI18n.t(key, params);

    const stars = accuracy >= 95 ? 3 : accuracy >= 80 ? 2 : accuracy >= 60 ? 1 : 0;
    const starsEl = document.getElementById('results-stars');
    if (starsEl) {
        starsEl.innerHTML = [1, 2, 3].map(i =>
            `<span class="result-star${i <= stars ? ' on' : ''}" style="animation-delay:${i * 0.2}s" aria-hidden="true">★</span>`).join('');
        starsEl.setAttribute('aria-label', t('starsLabel', { n: stars }));
    }

    const tipEl = document.getElementById('results-tip');
    if (tipEl) {
        const canLevelUp = gameState.operation !== 'tablas' && gameState.level < 10;
        if (accuracy >= 90 && canLevelUp) tipEl.textContent = t('tipNextLevel', { level: gameState.level + 1 });
        else if (accuracy >= 70) tipEl.textContent = t('tipSameLevel');
        else tipEl.textContent = t('tipEasierLevel');
    }

    const box = document.getElementById('results-review');
    const list = document.getElementById('results-review-list');
    if (box && list) {
        list.innerHTML = '';
        gameState.missed.slice(0, 6).forEach(m => {
            const li = document.createElement('li');
            li.className = 'review-item';
            const q = document.createElement('span');
            q.className = 'review-q';
            q.textContent = m.story ? m.question : m.question.replace('?', formatAnswerText(m.answer));
            li.appendChild(q);
            if (m.story) {
                const a = document.createElement('strong');
                a.className = 'review-a';
                a.textContent = '= ' + formatAnswerText(m.answer);
                li.appendChild(a);
            }
            list.appendChild(li);
        });
        box.classList.toggle('hidden', gameState.missed.length === 0);
    }
}

// ==================== ESTADO DE LA APLICACIÓN ====================

let appState = {
    currentUser: null,
    isGuest: false,
    dbReady: false
};

// ==================== ESTADO DEL JUEGO ====================

let gameState = {
    // Configuración seleccionada
    operation: null,
    level: null,
    selectedTable: null,
    totalQuestions: 30,

    // Estado del juego activo
    isPlaying: false,
    isPaused: false,
    correctAnswers: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalAttempts: 0,
    hintsUsed: 0,
    questionAttempts: 0,
    missed: [],
    revealing: false,
    currentIsStory: false,
    currentQuestion: null,
    currentAnswer: null,

    // Temporizador
    startTime: null,
    elapsedSeconds: 0,
    timerInterval: null,
    pausedTime: 0
};

// ==================== ELEMENTOS DEL DOM ====================

const DOM = {};

function initDOM() {
    // Pantallas
    DOM.loginScreen = document.getElementById('login-screen');
    DOM.selectionScreen = document.getElementById('selection-screen');
    DOM.gameScreen = document.getElementById('game-screen');
    DOM.resultsScreen = document.getElementById('results-screen');
    DOM.statsScreen = document.getElementById('stats-screen');
    DOM.achievementsScreen = document.getElementById('achievements-screen');
    DOM.pauseOverlay = document.getElementById('pause-overlay');

    // Modales
    DOM.settingsModal = document.getElementById('settings-modal');
    DOM.confirmModal = document.getElementById('confirm-modal');

    // Barra superior
    DOM.topBar = document.querySelector('.top-bar');
    DOM.userBadge = document.getElementById('user-badge');
    DOM.currentUserName = document.getElementById('current-user-name');
    DOM.userMenuBtn = document.getElementById('user-menu-btn');
    DOM.userMenu = document.getElementById('user-menu');
    DOM.settingsBtn = document.getElementById('settings-btn');
    DOM.themeToggle = document.getElementById('theme-toggle');

    // Login
    DOM.usersList = document.getElementById('users-list');
    DOM.newUsernameInput = document.getElementById('new-username');
    DOM.createUserBtn = document.getElementById('create-user-btn');
    DOM.playGuestBtn = document.getElementById('play-guest-btn');

    // Controles de selección
    DOM.operationButtons = document.querySelectorAll('.operation-btn');
    DOM.levelButtons = document.querySelectorAll('.level-btn');
    DOM.levelSection = document.getElementById('level-section');
    DOM.tableSection = document.getElementById('table-section');
    DOM.tableButtons = document.querySelectorAll('.table-btn');
    DOM.questionsButtons = document.querySelectorAll('.questions-btn');
    DOM.levelDescription = document.getElementById('level-description');
    DOM.startBtn = document.getElementById('start-btn');
    DOM.statsBtn = document.getElementById('stats-btn');
    DOM.achievementsBtn = document.getElementById('achievements-btn');

    // Elementos del juego
    DOM.operationIndicator = document.getElementById('operation-indicator');
    DOM.timer = document.getElementById('timer');
    DOM.score = document.getElementById('score');
    DOM.streak = document.getElementById('streak');
    DOM.progressBar = document.getElementById('progress-bar');
    DOM.questionText = document.getElementById('question-text');
    DOM.speakQuestionBtn = document.getElementById('speak-question-btn');
    DOM.answerInput = document.getElementById('answer-input');
    DOM.submitBtn = document.getElementById('submit-btn');
    DOM.feedbackText = document.getElementById('feedback-text');
    DOM.hintText = document.getElementById('hint-text');
    DOM.numpadButtons = document.querySelectorAll('.numpad-btn');
    DOM.pauseBtn = document.getElementById('pause-btn');
    DOM.quitBtn = document.getElementById('quit-btn');

    // Elementos de pausa
    DOM.pauseScore = document.getElementById('pause-score');
    DOM.pauseTime = document.getElementById('pause-time');
    DOM.resumeBtn = document.getElementById('resume-btn');
    DOM.restartBtn = document.getElementById('restart-btn');
    DOM.pauseQuitBtn = document.getElementById('pause-quit-btn');

    // Elementos de resultados
    DOM.resultsTitle = document.getElementById('results-title');
    DOM.resultsEmoji = document.getElementById('results-emoji');
    DOM.finalScore = document.getElementById('final-score');
    DOM.totalTime = document.getElementById('total-time');
    DOM.bestStreakDisplay = document.getElementById('best-streak');
    DOM.accuracy = document.getElementById('accuracy');
    DOM.totalAttempts = document.getElementById('total-attempts');
    DOM.avgTime = document.getElementById('avg-time');
    DOM.recordSection = document.getElementById('record-section');
    DOM.unlockedAchievements = document.getElementById('unlocked-achievements');
    DOM.resultsAchievementsList = document.getElementById('results-achievements-list');
    DOM.retryBtn = document.getElementById('retry-btn');
    DOM.menuBtn = document.getElementById('menu-btn');

    // Estadísticas
    DOM.statsBackBtn = document.getElementById('stats-back-btn');
    DOM.statsContent = document.getElementById('stats-content');

    // Logros
    DOM.achievementsBackBtn = document.getElementById('achievements-back-btn');
    DOM.achievementsContent = document.getElementById('achievements-content');

    // Configuración
    DOM.closeSettingsBtn = document.getElementById('close-settings-btn');
    DOM.settingSound = document.getElementById('setting-sound');
    DOM.settingVolume = document.getElementById('setting-volume');
    DOM.settingTTS = document.getElementById('setting-tts');
    DOM.settingHighContrast = document.getElementById('setting-high-contrast');
    DOM.settingsCurrentUser = document.getElementById('settings-current-user');
    DOM.changeUserBtn = document.getElementById('change-user-btn');
    DOM.deleteAccountSection = document.getElementById('delete-account-section');
    DOM.deleteAccountBtn = document.getElementById('delete-account-btn');

    // Menú de usuario
    DOM.menuProfile = document.getElementById('menu-profile');
    DOM.menuStats = document.getElementById('menu-stats');
    DOM.menuAchievements = document.getElementById('menu-achievements');
    DOM.menuLogout = document.getElementById('menu-logout');

    // Pantalla de perfil
    DOM.profileScreen = document.getElementById('profile-screen');
    DOM.profileBackBtn = document.getElementById('profile-back-btn');
    DOM.profileUsername = document.getElementById('profile-username');
    DOM.profileCreated = document.getElementById('profile-created');
    DOM.profileLastLogin = document.getElementById('profile-last-login');
    DOM.profileTotalGames = document.getElementById('profile-total-games');
    DOM.profileAccuracy = document.getElementById('profile-accuracy');
    DOM.profileBestStreak = document.getElementById('profile-best-streak');
    DOM.profileAchievements = document.getElementById('profile-achievements');
    DOM.profileViewStats = document.getElementById('profile-view-stats');
    DOM.profileViewAchievements = document.getElementById('profile-view-achievements');

    // Confirmación
    DOM.confirmTitle = document.getElementById('confirm-title');
    DOM.confirmMessage = document.getElementById('confirm-message');
    DOM.confirmCancelBtn = document.getElementById('confirm-cancel-btn');
    DOM.confirmOkBtn = document.getElementById('confirm-ok-btn');

    // Notificaciones
    DOM.notificationsContainer = document.getElementById('notifications-container');
}

// ==================== INICIALIZACIÓN ====================

async function init() {
    initDOM();

    // Init storage (Firestore + localStorage fallback)
    try {
        await MathMasterStorage.init();
        appState.dbReady = true;
    } catch (e) {
        console.warn('Storage not available, guest mode forced:', e);
    }

    setupEventListeners();
    loadSettings();
    loadRecords();

    // Inicializar selector de idioma
    initLanguageSelector();

    // Escuchar cambios de idioma (plataforma y juego)
    document.addEventListener('languageChanged', onLanguageChanged);
    document.addEventListener('platformLanguageChanged', e => {
        if (typeof MathMasterI18n !== 'undefined') {
            MathMasterI18n.setLanguage(e.detail.language);
        }
    });

    // --- Firebase auth state ---
    // Auth is handled by the platform header. Games always start (as guest if not signed in).
    if (typeof PlatformAuth !== 'undefined') {
        PlatformAuth.onAuthStateChanged(async user => {
            if (user) {
                // User signed in → load profile and go to selection
                await loginUser(user.uid);
            } else {
                // Not signed in → play as guest directly, no login screen required
                playAsGuest();
            }
        });
    } else {
        // Firebase not configured → guest mode
        playAsGuest();
    }
}

/**
 * Inicializa el selector de idioma
 */
function initLanguageSelector() {
    const langSelector = document.getElementById('language-selector');
    if (!langSelector) return;

    // Marcar el idioma actual como seleccionado
    updateLanguageSelectorUI();

    // Agregar listeners a los botones de idioma
    langSelector.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const lang = btn.dataset.lang;
            if (MathMasterI18n.setLanguage(lang)) {
                MathMasterAudio.playClick();
            }
        });
    });
}

/**
 * Actualiza la UI del selector de idioma
 */
function updateLanguageSelectorUI() {
    const langSelector = document.getElementById('language-selector');
    if (!langSelector) return;

    const currentLang = MathMasterI18n.getCurrentLanguage();
    langSelector.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });
}

/**
 * Handler para cambios de idioma
 */
function onLanguageChanged(e) {
    updateLanguageSelectorUI();

    // Actualizar textos dinámicos que no tienen data-i18n
    updateDynamicTexts();

    // Refrescar lista de usuarios si estamos en login
    if (DOM.loginScreen?.classList.contains('active')) {
        refreshUsersList();
    }
}

/**
 * Actualiza textos dinámicos que no usan data-i18n
 */
function updateDynamicTexts() {
    // Actualizar descripción de nivel si hay uno seleccionado
    if (gameState.level && DOM.levelDescription) {
        DOM.levelDescription.textContent = getLevelDescriptionText(gameState.level, gameState.operation);
    }

    // Actualizar indicador de operación si estamos en juego
    if (gameState.isPlaying) {
        updateOperationIndicator();
    }

    // Actualizar badge de usuario
    updateUserBadge();
}

function setupEventListeners() {
    // === Login ===
    document.getElementById('google-signin-btn')?.addEventListener('click', () => {
        MathMasterAudio.playClick();
        signInWithGoogle();
    });
    DOM.playGuestBtn.addEventListener('click', playAsGuest);

    // === Barra superior ===
    DOM.settingsBtn.addEventListener('click', openSettings);
    DOM.themeToggle.addEventListener('click', toggleTheme);
    DOM.userBadge?.addEventListener('click', toggleUserMenu);
    DOM.userMenuBtn?.addEventListener('click', toggleUserMenu);

    // === Menú de usuario ===
    DOM.menuProfile?.addEventListener('click', () => {
        hideUserMenu();
        showProfileScreen();
    });
    DOM.menuStats?.addEventListener('click', () => {
        hideUserMenu();
        showStatsScreen();
    });
    DOM.menuAchievements?.addEventListener('click', () => {
        hideUserMenu();
        showAchievementsScreen();
    });
    DOM.menuLogout?.addEventListener('click', () => {
        hideUserMenu();
        logout();
    });

    // === Pantalla de perfil ===
    DOM.profileBackBtn?.addEventListener('click', () => {
        showScreen('selection');
    });
    DOM.profileViewStats?.addEventListener('click', () => {
        showStatsScreen();
    });
    DOM.profileViewAchievements?.addEventListener('click', () => {
        showAchievementsScreen();
    });

    // === Cerrar menú al hacer clic fuera ===
    document.addEventListener('click', (e) => {
        if (!DOM.userBadge?.contains(e.target) && !DOM.userMenu?.contains(e.target)) {
            hideUserMenu();
        }
    });

    // === Selección de juego ===
    DOM.operationButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            MathMasterAudio.playClick();
            selectOperation(btn.dataset.operation);
        });
    });

    DOM.levelButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            MathMasterAudio.playClick();
            selectLevel(parseInt(btn.dataset.level));
        });
    });

    DOM.tableButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            MathMasterAudio.playClick();
            selectTable(btn.dataset.table);
        });
    });

    DOM.questionsButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            MathMasterAudio.playClick();
            selectQuestions(parseInt(btn.dataset.questions));
        });
    });

    DOM.startBtn.addEventListener('click', () => {
        MathMasterAudio.playGameStart();
        startGame();
    });

    DOM.statsBtn?.addEventListener('click', showStatsScreen);
    DOM.achievementsBtn?.addEventListener('click', showAchievementsScreen);

    // === Juego ===
    DOM.submitBtn.addEventListener('click', checkAnswer);
    DOM.answerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') checkAnswer();
    });

    DOM.numpadButtons.forEach(btn => {
        btn.addEventListener('click', () => handleNumpad(btn.dataset.value));
    });

    DOM.pauseBtn.addEventListener('click', pauseGame);
    DOM.quitBtn.addEventListener('click', confirmQuit);

    DOM.speakQuestionBtn?.addEventListener('click', () => {
        MathMasterAudio.speakQuestion(gameState.currentQuestion);
    });

    // === Pausa ===
    DOM.resumeBtn.addEventListener('click', resumeGame);
    DOM.restartBtn.addEventListener('click', restartGame);
    DOM.pauseQuitBtn.addEventListener('click', quitToMenu);

    // === Resultados ===
    DOM.retryBtn.addEventListener('click', restartGame);
    DOM.menuBtn.addEventListener('click', quitToMenu);

    // === Estadísticas y Logros ===
    DOM.statsBackBtn?.addEventListener('click', () => showScreen('selection'));
    DOM.achievementsBackBtn?.addEventListener('click', () => showScreen('selection'));

    // === Configuración ===
    DOM.closeSettingsBtn?.addEventListener('click', closeSettings);
    DOM.settingSound?.addEventListener('change', () => {
        MathMasterAudio.enabled = DOM.settingSound.checked;
        MathMasterAudio.saveSettings();
        if (DOM.settingSound.checked) MathMasterAudio.playClick();
    });
    DOM.settingVolume?.addEventListener('input', () => {
        MathMasterAudio.setVolume(DOM.settingVolume.value / 100);
    });
    DOM.settingTTS?.addEventListener('change', () => {
        MathMasterAudio.ttsEnabled = DOM.settingTTS.checked;
        MathMasterAudio.saveSettings();
        updateTTSButton();
        if (DOM.settingTTS.checked) {
            MathMasterAudio.speak('Lectura de texto activada');
        }
    });
    DOM.settingHighContrast?.addEventListener('change', () => {
        setHighContrast(DOM.settingHighContrast.checked);
    });
    DOM.changeUserBtn?.addEventListener('click', () => {
        closeSettings();
        logout();
    });
    DOM.deleteAccountBtn?.addEventListener('click', confirmDeleteAccount);

    // === Escape para pausar ===
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (gameState.isPlaying) {
                if (gameState.isPaused) {
                    resumeGame();
                } else {
                    pauseGame();
                }
            } else if (!DOM.settingsModal.classList.contains('hidden')) {
                closeSettings();
            }
        }
    });
}

// ==================== GESTIÓN DE USUARIOS ====================

async function refreshUsersList() {
    if (!DOM.usersList) return;

    try {
        const users = await MathMasterStorage.getAllUsers();
        const t = (key, params) => MathMasterI18n.t(key, params);
        const currentLang = MathMasterI18n.getCurrentLanguage();
        const locale = currentLang === 'eu-ES' ? 'eu' : currentLang;

        // Remove loading spinner (innerHTML replacement below also removes it,
        // but this guard handles any edge case before branching)
        document.getElementById('users-loading')?.remove();

        if (users.length === 0) {
            DOM.usersList.innerHTML = `
                <div class="no-users-message">
                    <p>${t('noSavedProfiles')}</p>
                </div>
            `;
        } else {
            DOM.usersList.innerHTML = users.map(user => `
                <div class="user-card" data-user-id="${user.odId}">
                    <div class="user-card-info">
                        <span class="user-card-avatar">👤</span>
                        <div>
                            <div class="user-card-name">${escapeHtml(user.username)}</div>
                            <div class="user-card-stats">${t('created')}: ${new Date(user.createdAt).toLocaleDateString(locale)}</div>
                        </div>
                    </div>
                    <button class="user-card-delete" data-user-id="${user.odId}" title="${t('deleteProfile')}">🗑️</button>
                </div>
            `).join('');

            // Event listeners para seleccionar usuario
            DOM.usersList.querySelectorAll('.user-card').forEach(card => {
                card.addEventListener('click', (e) => {
                    if (!e.target.classList.contains('user-card-delete')) {
                        const userId = parseInt(card.dataset.userId);
                        loginUser(userId);
                    }
                });
            });

            // Event listeners para eliminar usuario
            DOM.usersList.querySelectorAll('.user-card-delete').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const userId = parseInt(btn.dataset.userId);
                    confirmDeleteUser(userId);
                });
            });
        }
    } catch (e) {
        console.error('Error cargando usuarios:', e);
        document.getElementById('users-loading')?.remove();
    }
}

async function signInWithGoogle() {
    const btn = document.getElementById('google-signin-btn');
    if (btn) { btn.disabled = true; btn.textContent = PlatformI18n.t('loading'); }
    try {
        if (typeof PlatformAuth === 'undefined' || !window.FIREBASE_READY) {
            throw new Error('Firebase not configured');
        }
        const user = await PlatformAuth.signInWithGoogle();
        MathMasterAudio.playCorrect();
        await loginUser(user.uid);
    } catch (e) {
        console.error('Google sign-in error:', e);
        if (btn) { btn.disabled = false; btn.innerHTML = `<span data-i18n="signInWithGoogle">Entrar con Google</span>`; }
        if (typeof PlatformHeader !== 'undefined') {
            PlatformHeader.showToast(PlatformI18n.t('errorSignIn'), 'error');
        }
    }
}

async function loginUser(userId) {
    try {
        const user = await MathMasterStorage.getUser(userId);
        if (!user) throw new Error('User not found');

        appState.currentUser = user;
        appState.isGuest = false;

        await MathMasterStorage.updateUser(user);

        const achievements = await MathMasterStorage.getAchievements(userId);
        MathMasterAchievements.init(achievements?.unlockedAchievements || []);

        updateUserBadge();
        showScreen('selection');
    } catch (e) {
        console.error('Login error:', e);
        playAsGuest();
    }
}

function playAsGuest() {
    appState.currentUser = null;
    appState.isGuest = true;
    MathMasterAchievements.init([]);
    updateUserBadge();
    showScreen('selection');
}

function logout() {
    appState.currentUser = null;
    appState.isGuest = false;
    MathMasterAchievements.init([]);
    updateUserBadge();
    // Firebase sign-out
    if (typeof PlatformAuth !== 'undefined') {
        PlatformAuth.signOut().catch(() => {});
    }
    refreshUsersList();
    showScreen('login');
}

function updateUserBadge() {
    if (!DOM.userBadge) return;
    const t = (key) => MathMasterI18n.t(key);

    if (appState.currentUser) {
        DOM.userBadge.classList.remove('hidden');
        DOM.currentUserName.textContent = appState.currentUser.username;

        // Show Google photo if available
        const avatarEl = document.getElementById('user-avatar-badge');
        if (avatarEl && appState.currentUser.photoURL) {
            avatarEl.innerHTML = `<img src="${appState.currentUser.photoURL}" alt=""
                style="width:24px;height:24px;border-radius:50%;object-fit:cover;vertical-align:middle"
                aria-hidden="true">`;
        }

        if (DOM.settingsCurrentUser) {
            DOM.settingsCurrentUser.textContent = appState.currentUser.username;
        }
        if (DOM.deleteAccountSection) {
            DOM.deleteAccountSection.classList.remove('hidden');
        }
    } else if (appState.isGuest) {
        DOM.userBadge.classList.remove('hidden');
        DOM.currentUserName.textContent = t('guest');
        if (DOM.settingsCurrentUser) {
            DOM.settingsCurrentUser.textContent = t('guestNoProgress');
        }
        if (DOM.deleteAccountSection) {
            DOM.deleteAccountSection.classList.add('hidden');
        }
    } else {
        DOM.userBadge.classList.add('hidden');
    }
}

function toggleUserMenu() {
    DOM.userMenu?.classList.toggle('hidden');

    if (!DOM.userMenu?.classList.contains('hidden')) {
        // Posicionar menú debajo del badge
        const rect = DOM.userBadge.getBoundingClientRect();
        DOM.userMenu.style.top = `${rect.bottom + 8}px`;
        DOM.userMenu.style.left = `${rect.left}px`;
    }
}

function hideUserMenu() {
    DOM.userMenu?.classList.add('hidden');
}

async function confirmDeleteUser(userId) {
    const user = await MathMasterStorage.getUser(userId);
    if (!user) return;
    const t = (key, params) => MathMasterI18n.t(key, params);

    showConfirmModal(
        t('deleteProfileConfirmTitle'),
        t('deleteProfileConfirmMessage', { username: user.username }),
        async () => {
            try {
                await MathMasterStorage.deleteUser(userId);
            } catch (err) {
                if (reportErasureError(err)) return;
                throw err;
            }
            await refreshUsersList();
        }
    );
}

/** Shows the failed items of a partial erasure (UC-GH-96); returns false for any other error. */
function reportErasureError(err) {
    const msg = MathMasterStorage.erasureErrorMessage(err, (k, p) => MathMasterI18n.t(k, p));
    if (!msg) return false;
    if (window.PlatformHeader && PlatformHeader.showToast) PlatformHeader.showToast(msg, 'error', 10000);
    else alert(msg);
    return true;
}

function confirmDeleteAccount() {
    if (!appState.currentUser) return;
    const t = (key) => MathMasterI18n.t(key);

    showConfirmModal(
        t('deleteAccountConfirmTitle'),
        t('deleteAccountConfirmMessage'),
        async () => {
            try {
                await MathMasterStorage.deleteUser(appState.currentUser.odId);
            } catch (err) {
                if (reportErasureError(err)) return;
                throw err;
            }
            closeSettings();
            logout();
        }
    );
}

// ==================== SELECCIÓN DE OPCIONES ====================

function selectOperation(operation) {
    gameState.operation = operation;

    DOM.operationButtons.forEach(btn => {
        btn.classList.toggle('selected', btn.dataset.operation === operation);
    });

    if (operation === 'tablas') {
        DOM.levelSection.classList.add('hidden');
        DOM.tableSection.classList.remove('hidden');
        gameState.level = 1;
    } else {
        DOM.levelSection.classList.remove('hidden');
        DOM.tableSection.classList.add('hidden');
        gameState.selectedTable = null;

        // Refresh description if a level is already selected
        if (gameState.level) {
            DOM.levelDescription.textContent = getLevelDescriptionText(gameState.level, operation);
        }
    }

    validateStartButton();
}

function selectLevel(level) {
    gameState.level = level;

    DOM.levelButtons.forEach(btn => {
        btn.classList.toggle('selected', parseInt(btn.dataset.level) === level);
    });

    // Obtener descripción traducida (mezcla usa su propia descripción)
    DOM.levelDescription.textContent = getLevelDescriptionText(level, gameState.operation);

    validateStartButton();
}

function selectTable(table) {
    gameState.selectedTable = table === 'todas' ? 'todas' : parseInt(table);

    DOM.tableButtons.forEach(btn => {
        btn.classList.toggle('selected', btn.dataset.table === table);
    });

    validateStartButton();
}

function selectQuestions(count) {
    gameState.totalQuestions = count;

    DOM.questionsButtons.forEach(btn => {
        btn.classList.toggle('selected', parseInt(btn.dataset.questions) === count);
    });
}

function validateStartButton() {
    let isValid = false;

    if (gameState.operation === 'tablas') {
        isValid = gameState.selectedTable !== null;
    } else {
        isValid = gameState.operation !== null && gameState.level !== null;
    }

    DOM.startBtn.disabled = !isValid;
    DOM.startBtn.setAttribute('aria-disabled', String(!isValid));
}

// ==================== CONTROL DEL JUEGO ====================

function startGame() {
    gameState.isPlaying = true;
    gameState.isPaused = false;
    gameState.correctAnswers = 0;
    gameState.currentStreak = 0;
    gameState.bestStreak = 0;
    gameState.totalAttempts = 0;
    gameState.hintsUsed = 0;
    gameState.questionAttempts = 0;
    gameState.missed = [];
    gameState.revealing = false;
    gameState.elapsedSeconds = 0;
    gameState.pausedTime = 0;
    gameState.startTime = Date.now();

    if (typeof MathDyn !== 'undefined') MathDyn.onStart();
    showScreen('game');
    updateOperationIndicator();
    updateScore();
    updateStreak();
    updateProgress();
    updateTimerDisplay();
    updateTTSButton();
    startTimer();
    generateQuestion();

    DOM.answerInput.focus();
}

function pauseGame() {
    if (!gameState.isPlaying || gameState.isPaused) return;

    gameState.isPaused = true;
    gameState.pausedTime = Date.now();
    clearInterval(gameState.timerInterval);

    DOM.pauseScore.textContent = `${gameState.correctAnswers} / ${gameState.totalQuestions}`;
    DOM.pauseTime.textContent = formatTime(gameState.elapsedSeconds);

    DOM.pauseOverlay.classList.remove('hidden');

    // Focus trap on pause overlay
    const pauseOv = DOM.pauseOverlay;
    if (pauseOv) {
        const firstBtn = pauseOv.querySelector('button');
        if (firstBtn) firstBtn.focus();
        pauseOv._trapFn = e => {
            if (e.key !== 'Tab') return;
            const btns = Array.from(pauseOv.querySelectorAll('button:not([disabled])'));
            if (!btns.length) return;
            const first = btns[0], last = btns[btns.length - 1];
            if (e.shiftKey) { if (document.activeElement === first) { e.preventDefault(); last.focus(); } }
            else            { if (document.activeElement === last)  { e.preventDefault(); first.focus(); } }
        };
        pauseOv.addEventListener('keydown', pauseOv._trapFn);
    }
}

function resumeGame() {
    if (!gameState.isPaused) return;

    gameState.isPaused = false;
    const pauseDuration = Date.now() - gameState.pausedTime;
    gameState.startTime += pauseDuration;

    // Clean up focus trap
    const pauseOv = DOM.pauseOverlay;
    if (pauseOv && pauseOv._trapFn) {
        pauseOv.removeEventListener('keydown', pauseOv._trapFn);
        delete pauseOv._trapFn;
    }

    DOM.pauseOverlay.classList.add('hidden');
    startTimer();
    DOM.answerInput.focus();
}

function restartGame() {
    DOM.pauseOverlay.classList.add('hidden');
    startGame();
}

function confirmQuit() {
    pauseGame();
}

function quitToMenu() {
    gameState.isPlaying = false;
    clearInterval(gameState.timerInterval);
    DOM.pauseOverlay.classList.add('hidden');
    showScreen('selection');
    resetSelections();
}

async function endGame() {
    gameState.isPlaying = false;
    clearInterval(gameState.timerInterval);

    MathMasterAudio.playGameComplete();

    const isNewRecord = checkAndSaveRecord();

    // Crear objeto de resultado
    const gameResult = {
        operation: gameState.operation,
        level: gameState.level,
        totalQuestions: gameState.totalQuestions,
        correctAnswers: gameState.correctAnswers,
        totalAttempts: gameState.totalAttempts,
        bestStreak: gameState.bestStreak,
        elapsedSeconds: gameState.elapsedSeconds,
        hintsUsed: gameState.hintsUsed,
        accuracy: gameState.totalAttempts > 0
            ? Math.round((gameState.correctAnswers / gameState.totalAttempts) * 100)
            : 0
    };

    // Calculate points (even for guests, shown in results)
    const pointsResult = typeof PlatformFirestore !== 'undefined'
        ? PlatformFirestore.calculatePoints(gameResult)
        : { points: 0, xp: 0 };
    gameResult.points = pointsResult.points;
    gameResult.xp     = pointsResult.xp;

    // Guardar estadísticas y verificar logros si hay usuario
    let newAchievements = [];
    if (appState.currentUser && appState.dbReady) {
        try {
            const stats = await MathMasterStorage.updateStatistics(appState.currentUser.odId, gameResult);

            // Verificar logros
            newAchievements = MathMasterAchievements.checkAchievements(stats, gameResult);
            gameResult.unlockedAchievements = newAchievements.map(a => a.id);

            // Guardar logros desbloqueados
            for (const achievement of newAchievements) {
                await MathMasterStorage.unlockAchievement(appState.currentUser.odId, achievement.id);
            }
        } catch (e) {
            console.error('Error saving stats:', e);
        }
    }

    // Leer resultados en voz alta
    MathMasterAudio.speakResults(gameResult);

    displayResults(isNewRecord, newAchievements, pointsResult);
    showScreen('results');

    // Mostrar notificaciones de logros
    setTimeout(() => {
        MathMasterAchievements.showNotifications(DOM.notificationsContainer);
    }, 500);
}

function resetSelections() {
    gameState.operation = null;
    gameState.level = null;
    gameState.selectedTable = null;

    DOM.operationButtons.forEach(btn => btn.classList.remove('selected'));
    DOM.levelButtons.forEach(btn => btn.classList.remove('selected'));
    DOM.tableButtons.forEach(btn => btn.classList.remove('selected'));

    DOM.levelDescription.textContent = MathMasterI18n.t('selectLevelDesc');
    DOM.startBtn.disabled = true;
    DOM.startBtn.setAttribute('aria-disabled', 'true');
}

// ==================== TEMPORIZADOR ====================

function startTimer() {
    gameState.timerInterval = setInterval(() => {
        gameState.elapsedSeconds = Math.floor((Date.now() - gameState.startTime) / 1000);
        updateTimerDisplay();
    }, 1000);
}

function updateTimerDisplay() {
    DOM.timer.textContent = formatTime(gameState.elapsedSeconds);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// ==================== GENERACIÓN DE PREGUNTAS ====================

function generateQuestion() {
    let question, answer;
    let isStory = false;

    if (isTopic(gameState.operation)) {
        const result = generateTopicQuestion(gameState.operation, gameState.level);
        question = result.question;
        answer = result.answer;
        isStory = !!result.isStory;
    } else if (gameState.operation === 'tablas') {
        const result = generateTableQuestion();
        question = result.question;
        answer = result.answer;
    } else if (gameState.operation === 'mezcla') {
        const level = LEVEL_CONFIG[gameState.level];
        const result = generateMezclaQuestion(level, gameState.level);
        question = result.question;
        answer = result.answer;
    } else {
        const level = LEVEL_CONFIG[gameState.level];

        // Levels 8-10 have special modes (mixed/algebra/pemdas) but also have
        // per-operation configs. If a specific operation is selected, always use it.
        const specificOp = ['suma','resta','multiplicacion','division'].includes(gameState.operation);

        if (specificOp) {
            // Use specificOps config when available (levels 8-10 give bigger numbers)
            const effectiveLevel = (level.specificOps && level.specificOps[gameState.operation])
                ? { ...level, [gameState.operation]: level.specificOps[gameState.operation] }
                : level;

            // Always honour the chosen operation regardless of level flags
            if (effectiveLevel[gameState.operation]?.chain) {
                const result = generateChainQuestion(effectiveLevel);
                question = result.question;
                answer = result.answer;
            } else {
                const result = generateBasicQuestion(gameState.operation, effectiveLevel);
                question = result.question;
                answer = result.answer;
            }
        } else if (level.pemdas) {
            const result = generatePEMDASQuestion(level);
            question = result.question;
            answer = result.answer;
        } else if (level.algebra) {
            const result = generateAlgebraQuestion(level);
            question = result.question;
            answer = result.answer;
        } else if (level.mixed) {
            const result = generateMixedQuestion(level);
            question = result.question;
            answer = result.answer;
        } else if (level[gameState.operation]?.chain) {
            const result = generateChainQuestion(level);
            question = result.question;
            answer = result.answer;
        } else {
            const result = generateBasicQuestion(gameState.operation, level);
            question = result.question;
            answer = result.answer;
        }
    }

    gameState.currentQuestion = question;
    gameState.currentAnswer = answer;
    gameState.currentIsStory = isStory;
    gameState.questionAttempts = 0;

    DOM.questionText.textContent = question;
    DOM.questionText.classList.toggle('story', isStory);
    DOM.answerInput.value = '';
    DOM.answerInput.classList.remove('correct', 'incorrect');
    DOM.feedbackText.textContent = '';
    DOM.feedbackText.className = 'feedback-text';
    DOM.hintText.textContent = '';

    if (typeof MathDyn !== 'undefined') MathDyn.onQuestion();

    // Leer pregunta si TTS está activo
    if (MathMasterAudio.ttsEnabled) {
        if (isStory) MathMasterAudio.speak(question);
        else MathMasterAudio.speakQuestion(question);
    }
}

function generateTableQuestion() {
    let factor1, factor2;

    if (gameState.selectedTable === 'todas') {
        factor1 = randomInt(1, 10);
        factor2 = randomInt(1, 10);
    } else {
        factor1 = gameState.selectedTable;
        factor2 = randomInt(1, 10);
        if (Math.random() > 0.5) {
            [factor1, factor2] = [factor2, factor1];
        }
    }

    return {
        question: `${factor1} × ${factor2} = ?`,
        answer: factor1 * factor2
    };
}

function generateBasicQuestion(operation, level) {
    let question, answer;
    const config = level[operation];

    switch (operation) {
        case 'suma': {
            const num1 = generateNumber(config.min, config.max, config.decimals);
            const num2 = generateNumber(config.min, config.max, config.decimals);
            answer = roundToDecimals(num1 + num2, config.decimals);
            question = `${formatNumber(num1)} + ${formatNumber(num2)} = ?`;
            break;
        }

        case 'resta': {
            let minuend = generateNumber(config.min, config.max, config.decimals);
            let subtrahend = generateNumber(config.min, config.max, config.decimals);

            if (!config.allowNegative && subtrahend > minuend) {
                [minuend, subtrahend] = [subtrahend, minuend];
            }

            answer = roundToDecimals(minuend - subtrahend, config.decimals);
            question = `${formatNumber(minuend)} − ${formatNumber(subtrahend)} = ?`;
            break;
        }

        case 'multiplicacion': {
            const factor1 = randomInt(config.factor1.min, config.factor1.max);
            const factor2 = randomInt(config.factor2.min, config.factor2.max);
            answer = factor1 * factor2;
            question = `${formatNumber(factor1)} × ${formatNumber(factor2)} = ?`;
            break;
        }

        case 'division': {
            const divisor = randomInt(config.divisor.min, config.divisor.max);

            if (config.resultDecimals === 0) {
                const quotient = config.bigQuotient ? randomInt(100, 999) : randomInt(1, 20);
                const dividend = divisor * quotient;
                answer = quotient;
                question = `${formatNumber(dividend)} ÷ ${formatNumber(divisor)} = ?`;
            } else {
                let dividend, result;
                if (config.decimalDivisor) {
                    const decDivisor = roundToDecimals(divisor / 10, 1);
                    dividend = randomInt(divisor * 2, divisor * 20);
                    result = roundToDecimals(dividend / decDivisor, config.resultDecimals);
                    answer = result;
                    question = `${formatNumber(dividend)} ÷ ${formatNumber(decDivisor)} = ?`;
                } else {
                    dividend = randomInt(divisor * 2, divisor * 50);
                    result = roundToDecimals(dividend / divisor, config.resultDecimals);
                    answer = result;
                    question = `${formatNumber(dividend)} ÷ ${formatNumber(divisor)} = ?`;
                }
            }
            break;
        }
    }

    return { question, answer };
}

function generateChainQuestion(level) {
    const count = randomInt(3, 4);
    const numbers = [];
    const operations = [];

    for (let i = 0; i < count; i++) {
        numbers.push(randomInt(1, 30));
        if (i < count - 1) {
            operations.push(Math.random() > 0.5 ? '+' : '−');
        }
    }

    let questionStr = formatNumber(numbers[0]);
    let answer = numbers[0];

    for (let i = 0; i < operations.length; i++) {
        questionStr += ` ${operations[i]} ${formatNumber(numbers[i + 1])}`;
        if (operations[i] === '+') {
            answer += numbers[i + 1];
        } else {
            answer -= numbers[i + 1];
        }
    }

    questionStr += ' = ?';

    return { question: questionStr, answer };
}

function generateMixedQuestion(level) {
    const type = randomInt(1, 3);
    let question, answer;

    switch (type) {
        case 1: {
            const a = randomInt(2, 10);
            const b = randomInt(2, 10);
            const c = randomInt(1, 20);
            answer = a * b + c;
            question = `${a} × ${b} + ${c} = ?`;
            break;
        }

        case 2: {
            const a = randomInt(1, 20);
            const b = randomInt(2, 10);
            const c = randomInt(2, 10);
            answer = a + b * c;
            question = `${a} + ${b} × ${c} = ?`;
            break;
        }

        case 3: {
            const b = randomInt(2, 10);
            const quotient = randomInt(2, 10);
            const a = b * quotient;
            const c = randomInt(1, 15);
            const isAddition = Math.random() > 0.5;

            if (isAddition) {
                answer = a / b + c;
                question = `${a} ÷ ${b} + ${c} = ?`;
            } else {
                answer = a / b - c;
                question = `${a} ÷ ${b} − ${c} = ?`;
            }
            break;
        }
    }

    return { question, answer };
}

function generateAlgebraQuestion(level) {
    const type = randomInt(1, 4);
    let question, answer;

    switch (type) {
        case 1: {
            const a = randomInt(1, 50);
            const b = randomInt(a + 1, 100);
            answer = b - a;
            question = `X + ${a} = ${b}`;
            break;
        }

        case 2: {
            const a = randomInt(20, 100);
            const b = randomInt(1, a - 1);
            answer = a - b;
            question = `${a} − X = ${b}`;
            break;
        }

        case 3: {
            const a = randomInt(2, 12);
            const x = randomInt(1, 15);
            const b = a * x;
            answer = x;
            question = `${a} × X = ${b}`;
            break;
        }

        case 4: {
            const a = randomInt(2, 10);
            const b = randomInt(2, 15);
            answer = a * b;
            question = `X ÷ ${a} = ${b}`;
            break;
        }
    }

    return { question, answer };
}

function generatePEMDASQuestion(level) {
    const type = randomInt(1, 4);
    let question, answer;

    switch (type) {
        case 1: {
            const a = randomInt(2, 8);
            const b = randomInt(2, 10);
            const c = randomInt(2, 10);
            answer = a * (b + c);
            question = `${a} × (${b} + ${c}) = ?`;
            break;
        }

        case 2: {
            const a = randomInt(2, 8);
            const b = randomInt(2, 8);
            const c = randomInt(2, 6);
            const d = randomInt(1, 10);
            answer = (a + b) * c - d;
            question = `(${a} + ${b}) × ${c} − ${d} = ?`;
            break;
        }

        case 3: {
            const a = randomInt(2, 5);
            const b = randomInt(2, 8);
            const c = randomInt(2, 8);
            const e = randomInt(2, 5);
            const d = e * randomInt(1, 5);
            answer = a * (b + c) - d / e;
            question = `${a} × (${b} + ${c}) − ${d} ÷ ${e} = ?`;
            break;
        }

        case 4: {
            const a = randomInt(5, 15);
            const b = randomInt(1, a - 1);
            const c = randomInt(2, 8);
            const d = randomInt(2, 8);
            answer = (a - b) * (c + d);
            question = `(${a} − ${b}) × (${c} + ${d}) = ?`;
            break;
        }
    }

    return { question, answer };
}

function generateMezclaQuestion(level, levelNum) {
    if (levelNum <= 3) {
        // Solo suma y resta, números según nivel
        const op = Math.random() > 0.5 ? '+' : '−';
        const max = levelNum === 1 ? 10 : levelNum === 2 ? 100 : 1000;
        let a = randomInt(1, max), b = randomInt(1, max);
        if (op === '−' && b > a) [a, b] = [b, a];
        const answer = op === '+' ? a + b : a - b;
        return { question: `${a} ${op} ${b} = ?`, answer };
    }
    if (levelNum <= 5) {
        // Cadenas de 3-4 números con suma y resta
        const count = levelNum === 4 ? 3 : randomInt(3, 5);
        const max = 50;
        let nums = Array.from({length: count}, () => randomInt(1, max));
        let ops = Array.from({length: count - 1}, () => Math.random() > 0.5 ? '+' : '−');
        let q = `${nums[0]}`;
        let ans = nums[0];
        for (let i = 0; i < ops.length; i++) {
            q += ` ${ops[i]} ${nums[i + 1]}`;
            ans = ops[i] === '+' ? ans + nums[i + 1] : ans - nums[i + 1];
        }
        return { question: q + ' = ?', answer: ans };
    }
    if (levelNum === 6) {
        // Todas las ops sin paréntesis (jerarquía PEMDAS aplicada correctamente)
        return generateMixedQuestion(level);
    }
    if (levelNum === 7) {
        // Cadenas con las 4 operaciones
        const type = randomInt(1, 3);
        if (type === 1) {
            const a = randomInt(2, 10), b = randomInt(2, 10), c = randomInt(2, 8), d = randomInt(1, 10);
            const ans = a * b + c - d;
            return { question: `${a} × ${b} + ${c} − ${d} = ?`, answer: ans };
        } else if (type === 2) {
            const b = randomInt(2, 8), q = randomInt(2, 8), a = b * q, c = randomInt(2, 10), d = randomInt(1, 10);
            const ans = a / b + c * d;
            return { question: `${a} ÷ ${b} + ${c} × ${d} = ?`, answer: ans };
        } else {
            const a = randomInt(1, 20), b = randomInt(2, 8), c = randomInt(2, 8);
            const ans = a + b * c;
            return { question: `${a} + ${b} × ${c} = ?`, answer: ans };
        }
    }
    if (levelNum === 9) {
        return generateAlgebraQuestion(level);
    }
    // Niveles 8 y 10: PEMDAS con paréntesis
    return generatePEMDASQuestion(level);
}

// ==================== VERIFICACIÓN DE RESPUESTAS ====================

function checkAnswer() {
    if (!gameState.isPlaying || gameState.isPaused || gameState.revealing) return;
    const t = (key) => MathMasterI18n.t(key);

    const userInput = DOM.answerInput.value.trim().replace(',', '.');
    const userAnswer = parseFloat(userInput);

    if (isNaN(userAnswer) || userInput === '') {
        showFeedback(t('enterValidNumber'), 'incorrect');
        DOM.answerInput.classList.add('incorrect');
        setTimeout(() => {
            DOM.answerInput.classList.remove('incorrect');
        }, 500);
        return;
    }

    gameState.totalAttempts++;
    gameState.questionAttempts++;

    const tolerance = gameState.level >= 4 ? 0.01 : 0.001;
    const isCorrect = Math.abs(userAnswer - gameState.currentAnswer) < tolerance;

    if (isCorrect) {
        handleCorrectAnswer();
    } else {
        handleIncorrectAnswer();
    }
}

function handleCorrectAnswer() {
    if (gameState.questionAttempts > 1) addMissed(false);
    gameState.correctAnswers++;
    gameState.currentStreak++;
    gameState.bestStreak = Math.max(gameState.bestStreak, gameState.currentStreak);
    const t = (key, params) => MathMasterI18n.t(key, params);

    if (!window.Juice) { MathMasterAudio.playCorrect(); MathMasterAudio.playStreak(gameState.currentStreak); }

    updateScore();
    updateStreak();
    updateProgress();

    DOM.answerInput.classList.add('correct');
    const qBox = DOM.questionText.closest('.question-box');
    if (qBox) {
        qBox.classList.remove('pop');
        void qBox.offsetWidth;
        qBox.classList.add('pop');
    }

    if (typeof MathDyn !== 'undefined') MathDyn.onCorrect();

    if (gameState.currentStreak >= 5) {
        showFeedback(t('excellentStreak', { streak: gameState.currentStreak }), 'correct');
    } else if (gameState.currentStreak >= 3) {
        showFeedback(t('goodStreak', { streak: gameState.currentStreak }), 'correct');
    } else {
        showFeedback(t('correct'), 'correct');
    }

    if (gameState.correctAnswers >= gameState.totalQuestions) {
        setTimeout(endGame, 800);
    } else {
        setTimeout(generateQuestion, 600);
    }
}

function handleIncorrectAnswer() {
    gameState.currentStreak = 0;
    gameState.hintsUsed++;
    const t = (key) => MathMasterI18n.t(key);

    if (!window.Juice) MathMasterAudio.playIncorrect();

    updateStreak();
    DOM.answerInput.classList.add('incorrect');
    if (typeof MathDyn !== 'undefined') MathDyn.onWrong();

    if (gameState.questionAttempts >= 3) {
        revealAnswer();
        return;
    }

    showFeedback(t('incorrectTryAgain'), 'incorrect');
    showHint();

    setTimeout(() => {
        DOM.answerInput.classList.remove('incorrect');
        DOM.answerInput.value = '';
        DOM.answerInput.focus();
    }, 500);
}

function showFeedback(message, type) {
    DOM.feedbackText.textContent = message;
    DOM.feedbackText.className = `feedback-text ${type}`;
}

function showHint() {
    const answer = gameState.currentAnswer;
    const t = (key, params) => MathMasterI18n.t(key, params);
    let hint = '';

    if (Number.isInteger(answer)) {
        if (answer > 0) {
            hint = t('hintRange', { min: Math.max(0, answer - 10), max: answer + 10 });
        } else {
            hint = t('hintNegative');
        }
    } else {
        const rounded = Math.round(answer);
        hint = t('hintApprox', { value: rounded });
    }

    DOM.hintText.textContent = hint;
}

// ==================== ACTUALIZACIÓN DE UI ====================

function showScreen(screenName) {
    // Ocultar todas las pantallas
    DOM.loginScreen?.classList.remove('active');
    DOM.selectionScreen?.classList.remove('active');
    DOM.gameScreen?.classList.remove('active');
    DOM.resultsScreen?.classList.remove('active');
    DOM.statsScreen?.classList.remove('active');
    DOM.achievementsScreen?.classList.remove('active');
    DOM.profileScreen?.classList.remove('active');

    // Mostrar/ocultar barra superior
    if (DOM.topBar) {
        DOM.topBar.style.display = screenName === 'game' ? 'none' : 'flex';
    }

    // Mostrar pantalla correspondiente y mover el foco para lectores de pantalla
    let activeScreen = null;
    switch (screenName) {
        case 'login':
            DOM.loginScreen?.classList.add('active');
            activeScreen = DOM.loginScreen;
            break;
        case 'selection':
            DOM.selectionScreen?.classList.add('active');
            activeScreen = DOM.selectionScreen;
            break;
        case 'game':
            DOM.gameScreen?.classList.add('active');
            activeScreen = DOM.gameScreen;
            break;
        case 'results':
            DOM.resultsScreen?.classList.add('active');
            activeScreen = DOM.resultsScreen;
            break;
        case 'stats':
            DOM.statsScreen?.classList.add('active');
            activeScreen = DOM.statsScreen;
            break;
        case 'achievements':
            DOM.achievementsScreen?.classList.add('active');
            activeScreen = DOM.achievementsScreen;
            break;
        case 'profile':
            DOM.profileScreen?.classList.add('active');
            activeScreen = DOM.profileScreen;
            break;
    }
    // Always start a screen at the top: the sticky header must not hide the HUD
    window.scrollTo(0, 0);
    // Move focus to the new screen for screen reader announcement
    if (activeScreen) {
        if (!activeScreen.hasAttribute('tabindex')) activeScreen.setAttribute('tabindex', '-1');
        activeScreen.focus({ preventScroll: true });
    }
}

function updateOperationIndicator() {
    const t = (key, params) => MathMasterI18n.t(key, params);
    let text;
    if (gameState.operation === 'tablas') {
        if (gameState.selectedTable === 'todas') {
            text = t('tablesAll');
        } else {
            text = t('tableOf', { number: gameState.selectedTable });
        }
    } else {
        text = t('operationLevel', {
            operation: getOperationName(gameState.operation),
            level: gameState.level
        });
    }
    DOM.operationIndicator.textContent = text;
}

function updateScore() {
    DOM.score.textContent = `${gameState.correctAnswers} / ${gameState.totalQuestions}`;
}

function updateStreak() {
    DOM.streak.textContent = `🔥 ${gameState.currentStreak}`;
    if (typeof MathDyn !== 'undefined') MathDyn.refresh();
}

function updateProgress() {
    const progress = (gameState.correctAnswers / gameState.totalQuestions) * 100;
    DOM.progressBar.style.width = `${progress}%`;
}

function updateTTSButton() {
    if (DOM.speakQuestionBtn) {
        if (MathMasterAudio.ttsEnabled) {
            DOM.speakQuestionBtn.classList.remove('hidden');
        } else {
            DOM.speakQuestionBtn.classList.add('hidden');
        }
    }
}

function displayResults(isNewRecord, newAchievements = [], pointsResult = { points: 0, xp: 0 }) {
    const t = (key) => MathMasterI18n.t(key);

    // Show points earned
    const pointsRow = document.getElementById('results-points-row');
    const pointsBadge = document.getElementById('results-points-badge');
    const xpBadge    = document.getElementById('results-xp-badge');
    if (pointsResult.points > 0 && pointsRow) {
        pointsRow.classList.remove('hidden');
        if (pointsBadge) pointsBadge.textContent = `+${pointsResult.points.toLocaleString()} pts`;
        if (xpBadge)    xpBadge.textContent    = `+${pointsResult.xp} XP`;
    }
    const accuracy = gameState.totalAttempts > 0
        ? Math.round((gameState.correctAnswers / gameState.totalAttempts) * 100)
        : 0;

    const avgTimePerQuestion = gameState.correctAnswers > 0
        ? Math.round(gameState.elapsedSeconds / gameState.correctAnswers)
        : 0;

    let title, emoji;
    if (accuracy >= 95) {
        title = t('resultPerfect');
        emoji = '🏆';
    } else if (accuracy >= 80) {
        title = t('resultExcellent');
        emoji = '🌟';
    } else if (accuracy >= 60) {
        title = t('resultVeryGood');
        emoji = '👏';
    } else {
        title = t('resultGoodTry');
        emoji = '💪';
    }

    renderResultsExtras(accuracy);
    if (typeof MathDyn !== 'undefined') MathDyn.onResults(accuracy);
    DOM.resultsTitle.textContent = title;
    DOM.resultsEmoji.textContent = emoji;
    DOM.finalScore.textContent = `${gameState.correctAnswers} / ${gameState.totalQuestions}`;
    DOM.totalTime.textContent = formatTime(gameState.elapsedSeconds);
    DOM.bestStreakDisplay.textContent = gameState.bestStreak;
    DOM.accuracy.textContent = `${accuracy}%`;
    DOM.totalAttempts.textContent = gameState.totalAttempts;
    DOM.avgTime.textContent = `${avgTimePerQuestion}s`;

    if (isNewRecord) {
        DOM.recordSection.classList.remove('hidden');
    } else {
        DOM.recordSection.classList.add('hidden');
    }

    // Mostrar logros desbloqueados
    if (newAchievements.length > 0 && DOM.unlockedAchievements && DOM.resultsAchievementsList) {
        DOM.unlockedAchievements.classList.remove('hidden');
        DOM.resultsAchievementsList.innerHTML = newAchievements.map(a => {
            // Use translated achievement info
            const achievementInfo = MathMasterI18n.getAchievementInfo(a.id);
            return `
            <div class="achievement-card">
                <div class="achievement-icon">${a.icon}</div>
                <div class="achievement-info">
                    <div class="achievement-name">${achievementInfo?.name || a.name}</div>
                    <div class="achievement-description">${achievementInfo?.description || a.description}</div>
                </div>
            </div>
        `}).join('');
    } else if (DOM.unlockedAchievements) {
        DOM.unlockedAchievements.classList.add('hidden');
    }
}

// ==================== PANTALLAS ADICIONALES ====================

async function showProfileScreen() {
    const t = (key, params) => MathMasterI18n.t(key, params);

    if (!appState.currentUser || !appState.dbReady) {
        alert(t('loginForStats'));
        return;
    }

    try {
        const user = appState.currentUser;
        const stats = await MathMasterStorage.getStatistics(user.odId);

        // Información del usuario
        DOM.profileUsername.textContent = user.username;

        // XP / Level bar
        if (typeof PlatformFirestore !== 'undefined') {
            const xp    = user.xp || 0;
            const level = user.level ?? PlatformFirestore.levelFromXP(xp);
            const xpForCurrent = PlatformFirestore.XP_THRESHOLDS[level] || 0;
            const xpForNext    = PlatformFirestore.XP_THRESHOLDS[level + 1];
            const pct = xpForNext
                ? Math.round(((xp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100)
                : 100;
            const levelBadge = document.getElementById('profile-level-badge');
            const xpBar      = document.getElementById('profile-xp-bar');
            const xpText     = document.getElementById('profile-xp-text');
            if (levelBadge) levelBadge.textContent = `Lv. ${level}`;
            if (xpBar)      xpBar.style.width      = `${pct}%`;
            if (xpText)     xpText.textContent      = xpForNext
                ? `${xp} / ${xpForNext} XP`
                : `${xp} XP`;
        }

        // Formatear fechas
        const createdDate = new Date(user.createdAt);
        const lastLoginDate = new Date(user.lastLogin);
        const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
        const currentLang = MathMasterI18n.getCurrentLanguage();

        DOM.profileCreated.textContent = createdDate.toLocaleDateString(currentLang, dateOptions);
        DOM.profileLastLogin.textContent = lastLoginDate.toLocaleDateString(currentLang, dateOptions);

        // Estadísticas rápidas
        if (stats) {
            DOM.profileTotalGames.textContent = stats.totalGames;
            DOM.profileAccuracy.textContent = stats.totalAttempts > 0
                ? `${Math.round((stats.totalCorrect / stats.totalAttempts) * 100)}%`
                : '0%';
            DOM.profileBestStreak.textContent = stats.bestStreak;
        }

        // Logros
        const achievementProgress = MathMasterAchievements.getProgress();
        DOM.profileAchievements.textContent = `${achievementProgress.unlocked}/${achievementProgress.total}`;

        showScreen('profile');
    } catch (e) {
        console.error('Error cargando perfil:', e);
    }
}

async function showStatsScreen() {
    const t = (key, params) => MathMasterI18n.t(key, params);

    if (!appState.currentUser || !appState.dbReady) {
        alert(t('loginForStats'));
        return;
    }

    try {
        const stats = await MathMasterStorage.getStatistics(appState.currentUser.odId);
        if (!stats) return;

        // Actualizar valores
        document.getElementById('stat-total-games').textContent = stats.totalGames;
        document.getElementById('stat-total-correct').textContent = stats.totalCorrect;
        document.getElementById('stat-accuracy').textContent =
            stats.totalAttempts > 0
                ? `${Math.round((stats.totalCorrect / stats.totalAttempts) * 100)}%`
                : '0%';
        document.getElementById('stat-best-streak').textContent = stats.bestStreak;

        const hours = Math.floor(stats.totalTime / 3600);
        const minutes = Math.floor((stats.totalTime % 3600) / 60);
        document.getElementById('stat-total-time').textContent = `${hours}h ${minutes}m`;

        // Estadísticas por operación
        const operationStatsContainer = document.getElementById('operation-stats');
        operationStatsContainer.innerHTML = Object.entries(stats.byOperation)
            .filter(([, data]) => data.games > 0)
            .map(([op, data]) => `
                <div class="operation-stat-row">
                    <div class="operation-stat-name">
                        <span class="operation-stat-icon">${OPERATION_ICONS[op] || '?'}</span>
                        <span>${getOperationName(op)}</span>
                    </div>
                    <div class="operation-stat-value">${t('statsGamesCorrect', { games: data.games, correct: data.correct })}</div>
                </div>
            `).join('') || `<p class="no-data">${t('noGamesYet')}</p>`;

        showScreen('stats');
    } catch (e) {
        console.error('Error cargando estadísticas:', e);
    }
}

function showAchievementsScreen() {
    if (DOM.achievementsContent) {
        DOM.achievementsContent.innerHTML = MathMasterAchievements.renderAchievementsList();
    }
    showScreen('achievements');
}

// ==================== TECLADO NUMÉRICO ====================

function handleNumpad(value) {
    if (!gameState.isPlaying || gameState.isPaused) return;

    MathMasterAudio.playClick();

    switch (value) {
        case 'delete':
            DOM.answerInput.value = DOM.answerInput.value.slice(0, -1);
            break;
        case 'clear':
            DOM.answerInput.value = '';
            break;
        case 'enter':
            checkAnswer();
            break;
        default:
            DOM.answerInput.value += value;
    }

    DOM.answerInput.focus();
}

// ==================== RÉCORDS ====================

function loadRecords() {
    const records = localStorage.getItem('mathmaster_records');
    return records ? JSON.parse(records) : {};
}

function saveRecords(records) {
    localStorage.setItem('mathmaster_records', JSON.stringify(records));
}

function getRecordKey() {
    if (gameState.operation === 'tablas') {
        return `tablas_${gameState.selectedTable}_${gameState.totalQuestions}`;
    }
    return `${gameState.operation}_${gameState.level}_${gameState.totalQuestions}`;
}

function checkAndSaveRecord() {
    const recordKey = getRecordKey();
    const records = loadRecords();

    const currentTime = gameState.elapsedSeconds;

    if (!records[recordKey] || currentTime < records[recordKey]) {
        records[recordKey] = currentTime;
        saveRecords(records);
        return true;
    }

    return false;
}

// ==================== CONFIGURACIÓN ====================

function loadSettings() {
    // Tema: prefer platform-wide key, fallback to game key, then system preference
    const savedTheme = localStorage.getItem('games_hub_theme') || localStorage.getItem('mathmaster_theme');
    if (savedTheme) {
        setTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        setTheme('light');
    } else {
        setTheme('dark');
    }

    // Alto contraste
    const highContrast = localStorage.getItem('mathmaster_high_contrast') === 'true';
    setHighContrast(highContrast);
    if (DOM.settingHighContrast) {
        DOM.settingHighContrast.checked = highContrast;
    }

    // Sincronizar controles de audio
    if (DOM.settingSound) {
        DOM.settingSound.checked = MathMasterAudio.enabled;
    }
    if (DOM.settingVolume) {
        DOM.settingVolume.value = MathMasterAudio.sfxVolume * 100;
    }
    if (DOM.settingTTS) {
        DOM.settingTTS.checked = MathMasterAudio.ttsEnabled;
    }

    // Escuchar cambios del sistema
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
        if (!localStorage.getItem('mathmaster_theme')) {
            setTheme(e.matches ? 'light' : 'dark');
        }
    });
}

function openSettings() {
    // Sincronizar controles con estado actual
    if (DOM.settingSound) DOM.settingSound.checked = MathMasterAudio.enabled;
    if (DOM.settingVolume) DOM.settingVolume.value = MathMasterAudio.sfxVolume * 100;
    if (DOM.settingTTS) DOM.settingTTS.checked = MathMasterAudio.ttsEnabled;
    if (DOM.settingHighContrast) {
        DOM.settingHighContrast.checked =
            document.documentElement.getAttribute('data-high-contrast') === 'true';
    }

    DOM.settingsModal?.classList.remove('hidden');
}

function closeSettings() {
    DOM.settingsModal?.classList.add('hidden');
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
    // Sync with platform-wide key (used by platform header)
    localStorage.setItem('games_hub_theme', theme === 'light' ? 'light' : 'dark');
    localStorage.setItem('mathmaster_theme', theme === 'light' ? 'light' : 'dark');
}

function setHighContrast(enabled) {
    if (enabled) {
        document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
        document.documentElement.removeAttribute('data-high-contrast');
    }
    localStorage.setItem('mathmaster_high_contrast', enabled.toString());
}

// ==================== MODALES ====================

function showConfirmModal(title, message, onConfirm) {
    if (!DOM.confirmModal) return;

    DOM.confirmTitle.textContent = title;
    DOM.confirmMessage.textContent = message;

    DOM.confirmModal.classList.remove('hidden');

    // Remover listeners anteriores
    const newCancelBtn = DOM.confirmCancelBtn.cloneNode(true);
    const newOkBtn = DOM.confirmOkBtn.cloneNode(true);
    DOM.confirmCancelBtn.parentNode.replaceChild(newCancelBtn, DOM.confirmCancelBtn);
    DOM.confirmOkBtn.parentNode.replaceChild(newOkBtn, DOM.confirmOkBtn);
    DOM.confirmCancelBtn = newCancelBtn;
    DOM.confirmOkBtn = newOkBtn;

    DOM.confirmCancelBtn.addEventListener('click', () => {
        DOM.confirmModal.classList.add('hidden');
    });

    DOM.confirmOkBtn.addEventListener('click', () => {
        DOM.confirmModal.classList.add('hidden');
        if (onConfirm) onConfirm();
    });
}

// ==================== UTILIDADES ====================

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateNumber(min, max, decimals) {
    if (decimals === 0) {
        return randomInt(min, max);
    }

    const factor = Math.pow(10, decimals);
    const rawNumber = Math.random() * (max - min) + min;
    return Math.round(rawNumber * factor) / factor;
}

function roundToDecimals(num, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round(num * factor) / factor;
}

function formatNumber(num) {
    if (Number.isInteger(num)) {
        return num.toLocaleString('es-ES');
    }
    return num.toLocaleString('es-ES', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 3
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== INICIAR ====================

document.addEventListener('DOMContentLoaded', () => {
    init();
});

// ============================================================
// fontLoader.js
// LCD表示を始める前に、使う文字のフォントを読み込む（7.88節）
//   - ブラウザは Web フォントを「使われた時点」で初めて取りに行くため、何もせずに描画を始めると
//     最初の描画は代わりのフォントで幅を測ることになり、文字の位置・大きさがずれる
//   - ここでは、設定・テンプレートに含まれる文字を集め、その文字を含むフォントのファイルだけを
//     先に読み込む（日本語フォントは文字の範囲ごとに多数のファイルに分かれているため、全部は読まない）
// ============================================================

// 読み込みを待つ上限の時間（ミリ秒）。超えたら待つのをやめて表示を始める
const FONT_LOAD_TIMEOUT_MS = 15000;

/**
 * 表示に使う文字を集める
 * @param {object} settings - 設定データ（中の文字列をすべて対象にする）
 * @param {Array<Element|null|undefined>} svgEls - テンプレート・プリセットの SVG 要素
 * @returns {string} 集めた文字を重複なしでつないだ文字列
 */
function collectFontText(settings, svgEls = []) {
    const chars = new Set();
    const addText = (text) => { for (const ch of text) chars.add(ch); };

    // 半角の英数字・記号は常に含める
    for (let code = 0x20; code <= 0x7E; code++) chars.add(String.fromCodePoint(code));

    // 設定データの中の文字列をすべてたどる（埋め込み形式の画像は文字として描かないので除く）
    const walk = (value) => {
        if (typeof value === 'string') {
            if (!value.startsWith('data:')) addText(value);
        } else if (Array.isArray(value)) {
            value.forEach(walk);
        } else if (value && typeof value === 'object') {
            Object.values(value).forEach(walk);
        }
    };
    walk(settings);

    // テンプレート・プリセットは、書かれている内容（属性の値を含む）をそのまま対象にする。
    // コメントは表示しないので除く（コメントの文字のためだけにフォントを読まないようにする）
    svgEls.forEach(el => { if (el) addText((el.outerHTML || '').replace(/<!--[\s\S]*?-->/g, '')); });

    return [...chars].join('');
}

/**
 * フォントの文字の範囲（unicode-range の文字列）を [開始, 終了] の配列にする
 * 例: "U+3000-30FF, U+4E00, U+FF??" → [[0x3000,0x30FF],[0x4E00,0x4E00],[0xFF00,0xFFFF]]
 */
function parseUnicodeRange(rangeText) {
    return (rangeText || '').split(',').map(part => {
        const m = part.trim().replace(/^U\+/i, '').split('-');
        if (!m[0]) return null;
        const from = parseInt(m[0].replace(/\?/g, '0'), 16);
        const to   = m[1] ? parseInt(m[1], 16) : parseInt(m[0].replace(/\?/g, 'F'), 16);
        return (Number.isNaN(from) || Number.isNaN(to)) ? null : [from, to];
    }).filter(r => r);
}

/**
 * 渡した文字を含むフォントのファイルを読み込む
 * ページに登録されている Web フォントのうち、文字の範囲に text の文字を1つでも含むものだけを読み込む。
 * 取得できないファイルがあっても例外は出さない（その文字は端末のフォントで描かれる）
 * @param {string} text - 表示に使う文字
 * @param {object} [options]
 * @param {number} [options.timeoutMs] - 待つ上限の時間
 * @param {(done: number, total: number) => void} [options.onProgress] - 進み具合の通知
 */
async function loadFontsForText(text, options = {}) {
    if (typeof document === 'undefined' || !document.fonts) return;
    const timeoutMs  = options.timeoutMs ?? FONT_LOAD_TIMEOUT_MS;
    const onProgress = options.onProgress || (() => {});

    const codes = [...new Set([...text].map(ch => ch.codePointAt(0)))];

    // 読み込む対象のフォントを選ぶ
    const targets = [...document.fonts].filter(face => {
        if (face.status === 'loaded') return false; // すでに読み込み済み
        const ranges = parseUnicodeRange(face.unicodeRange);
        // 範囲が読み取れないフォントは、念のため読み込む
        if (ranges.length === 0) return true;
        return codes.some(code => ranges.some(([from, to]) => code >= from && code <= to));
    });

    let done = 0;
    onProgress(done, targets.length);
    const loading = Promise.all(targets.map(face =>
        face.load()
            .catch(() => { /* 取得できなかったファイルは使わない */ })
            .then(() => { done++; onProgress(done, targets.length); })
    ));
    // 時間がかかりすぎる場合は待つのをやめる（後から届いたフォントは次の再描画から使われる）
    const timeout = new Promise(resolve => setTimeout(resolve, timeoutMs));
    await Promise.race([loading, timeout]);
}

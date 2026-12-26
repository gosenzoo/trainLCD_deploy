import "../type"

// ページの言語切替回数（langCount。7.85節）を扱う関数

// 言語の表の行数（言語をちょうど1周する回数）。表が空でも 1 以上にする
export const langRoundCount = (dispConfig: dispConfigType | undefined): number =>
    Math.max(1, dispConfig?.langIdList?.length ?? 0)

// 入力値を 1 以上の整数に直す
export const toLangCount = (value: unknown, fallback: number): number => {
    const count = Math.floor(Number(value))
    return count >= 1 ? count : fallback
}

// 読み込んだ設定のページ一覧を今の形にそろえる（その場で書き換える）:
// langCount が無い・正しくないページは言語の行数（1周）にし、以前の表示時間 dispTime は消す
export const normalizePageLangCount = (dispConfig: dispConfigType | undefined): void => {
    if (!dispConfig?.pageDispList) return
    const fallback = langRoundCount(dispConfig)
    Object.values(dispConfig.pageDispList).forEach(list => {
        (list ?? []).forEach(page => {
            page.langCount = toLangCount(page.langCount, fallback)
            delete (page as { dispTime?: number }).dispTime
        })
    })
}

// すべての状態のすべてのページの langCount を同じ値にする（表示タイプを変えたとき。その場で書き換える）
export const setAllPageLangCount = (dispConfig: dispConfigType | undefined, count: number): void => {
    if (!dispConfig?.pageDispList) return
    Object.values(dispConfig.pageDispList).forEach(list => {
        (list ?? []).forEach(page => { page.langCount = count })
    })
}

// 日本語版・英語版に分ける前の路線図のページ名と、分けたあとの 2 ページ（7.86節）
const SPLIT_LINE_PAGES: { [oldName: string]: [string, string] } = {
    "defaultLineSVG.svg": ["defaultLine1SVG.svg", "defaultLine2SVG.svg"],
    "overLineSVG.svg":    ["overLine1SVG.svg", "overLine2SVG.svg"],
}

// 読み込んだ設定のページ一覧にある古い路線図のページを、同じ位置で 日本語版(1) → 英語版(2) の 2 ページに置き換える
// （表示条件・言語切替回数はもとのページと同じ。その場で書き換える）。
// LCD表示（public/display.html）にも同じ置き換えがある
export const splitLinePages = (dispConfig: dispConfigType | undefined): void => {
    if (!dispConfig?.pageDispList) return
    Object.keys(dispConfig.pageDispList).forEach(key => {
        dispConfig.pageDispList[key] = (dispConfig.pageDispList[key] ?? []).flatMap(page => {
            const names = SPLIT_LINE_PAGES[page.pageName]
            return names ? names.map(pageName => ({ ...page, pageName })) : [page]
        })
    })
}

// 読み込んだ設定のページ一覧を今の形にそろえる（古いページ名の置き換えと、言語切替回数の補完）
export const normalizePageDispList = (dispConfig: dispConfigType | undefined): void => {
    splitLinePages(dispConfig)
    normalizePageLangCount(dispConfig)
}

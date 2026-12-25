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

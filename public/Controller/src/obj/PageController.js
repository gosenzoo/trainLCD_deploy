// ============================================================
// PageController
// 走行状態（pageState）ごとのページリストを管理し、
// 言語が決めた回数だけ切り替わったら自動ページ送りを行う（7.85節）。
// ============================================================
class PageController {
    /**
     * @param {object} pageParams
     * @param {object} pageParams.pageDispList - { [pageState: string]: pageObj[] }
     *   pageObj: { pageName: string, langCount: number, type: number }
     *   langCount: このページの間に言語を切り替える回数（無い・正しくないときは言語の数＝1周）
     *   type: 0=無条件 / 1=乗換あり / 2=次運用あり / 3=メッセージあり
     * @param {boolean} [pageParams.isPageAuto=true] - true: 自動切換え / false: 手動切換えのみ
     * @param {object[]} [langIdList] - 言語の一覧（{ langId, displayTime, transTime, gapTime }）。回数の既定値と「1周」の長さの計算に使う
     */
    constructor(pageParams, langIdList) {
        this.pageDispList    = pageParams.pageDispList ?? {};
        this._isPageAuto     = pageParams.isPageAuto ?? true;
        this._currentPageState = -1;
        this._currentList    = [];
        this._currentIndex   = 0;
        this._langIdList     = Array.isArray(langIdList) ? langIdList : [];
        // 今のページを表示し始めてから、言語が切り替わった回数
        this._langSwitchCount = 0;
        this._onPageTimer    = null;
        // infoMessage サブページ管理（0-indexed）
        this._infoMsgNowPage = 0;
    }

    /**
     * 言語が決めた回数だけ切り替わったときのコールバックを設定する。
     * コールバック内でpageRotate(conditionData)を呼ぶことで次ページに進む。
     * @param {Function} callback
     */
    set onPageTimer(callback) {
        this._onPageTimer = callback;
    }

    /**
     * ページ自動切換えのオン・オフを切り替え、現在のページの回数を数え直す（7.56節。表示中に画面送りを変えたとき）
     * @param {boolean} isPageAuto
     */
    setPageAuto(isPageAuto) {
        this._isPageAuto = isPageAuto;
        this._startTimer();
    }

    /**
     * 言語切替のアニメーションが終わるたびに呼ぶ（7.85節）。
     * 今のページの回数に達したら onPageTimer コールバックを発火する。
     * isPageAuto が false の場合は数えない（手動切換えモード）。
     */
    onLangAnimEnd() {
        if (!this._isPageAuto) return;
        const page = this.currentPage;
        if (!page) return;
        this._langSwitchCount++;
        if (this._langSwitchCount >= this._pageLangCount(page)) {
            // コールバック内の pageRotate で回数は 0 に戻る
            if (this._onPageTimer) this._onPageTimer();
        }
    }

    /** 現在のページエントリを返す（リストが空の場合はnull） */
    get currentPage() {
        return this._currentList[this._currentIndex] ?? null;
    }

    /** 現在のページ名を返す */
    get currentPageName() {
        return this.currentPage?.pageName ?? '';
    }

    /**
     * pageStateを切り替え、先頭の有効ページにリセットしてタイマーを起動する。
     * 状態遷移（moveState/moveStation）時に呼ぶ。
     * @param {number} pageState
     * @param {object} conditionData
     */
    setPageState(pageState, conditionData) {
        this._currentPageState = pageState;
        this._currentList      = this.pageDispList[String(pageState)] ?? [];
        this._currentIndex     = 0;
        // 駅・状態が変わったら infoMessage サブページをリセットする
        this._infoMsgNowPage   = 0;
        this._skipInvalidPages(conditionData);
        this._startTimer();
    }

    /**
     * 次の有効ページに進んでタイマーを再起動する。
     * 手動ページ送り・タイマーコールバックから共通で呼ぶ。
     * @param {object} conditionData
     */
    pageRotate(conditionData) {
        if (this._currentList.length === 0) return;

        // infoMessage.svg 表示中: まだサブページがあれば次サブページへ進む（pageDispList は進めない）
        if (this.currentPageName === 'infoMessage.svg') {
            const totalPage = conditionData?.infoMsgTotalPage ?? 1;
            if (this._infoMsgNowPage < totalPage - 1) {
                this._infoMsgNowPage++;
                this._startTimer();
                return;
            }
            // 全サブページ完了: サブページカウンタをリセットして通常の次ページへ進む
            this._infoMsgNowPage = 0;
        }

        this._currentIndex = (this._currentIndex + 1) % this._currentList.length;
        this._skipInvalidPages(conditionData);
        this._startTimer();
    }

    /**
     * 先頭の有効ページにリセットしてタイマーを再起動する。
     * 長時間停車リセット時に呼ぶ。
     * @param {object} conditionData
     */
    pageReset(conditionData) {
        this._currentIndex   = 0;
        this._infoMsgNowPage = 0;
        this._skipInvalidPages(conditionData);
        this._startTimer();
    }

    // ============================================================
    // プライベートメソッド
    // ============================================================

    /**
     * 現在ページの言語切替の回数を 0 から数え直す（7.85節。以前は dispTime のタイマーを起動していた）。
     */
    _startTimer() {
        this._langSwitchCount = 0;
    }

    /**
     * ページの言語切替回数を返す。無い・1未満・数値でないときは言語の数（ちょうど1周）にする
     */
    _pageLangCount(page) {
        const count = Math.floor(Number(page?.langCount));
        if (count >= 1) return count;
        return Math.max(1, this._langIdList.length);
    }

    /**
     * 現在インデックスから始めて条件不成立のページをスキップする。
     * 全ページが無効の場合は最大1周でループを抜ける。
     */
    _skipInvalidPages(conditionData) {
        if (this._currentList.length === 0) return;
        let checked = 0;
        while (!this._isPageValid(this._currentList[this._currentIndex], conditionData)) {
            this._currentIndex = (this._currentIndex + 1) % this._currentList.length;
            checked++;
            if (checked >= this._currentList.length) break;
        }
    }

    /**
     * ページの表示条件を判定する。
     */
    _isPageValid(page, conditionData) {
        if (!page) return false;
        const type = page.type ?? 0;
        if (type === 0) return true;                                    // 無条件
        if (type === 1) return !!(conditionData?.hasTransfers);         // 乗換あり
        if (type === 2) return !!(conditionData?.hasNextOperation);     // 次運用あり
        if (type === 3) return !!(conditionData?.hasMessage);           // メッセージあり
        return true;
    }

    /**
     * 指定した pageState のページ一覧を「1周」する長さ（ミリ秒）を返す（7.53節。自動の画面送りで使う）。
     * 表示条件を満たすページについて、最初の言語から順に、各ページの言語切替回数ぶんの
     * 言語の時間（displayTime + transTime + gapTime）を足した合計（7.85節）。
     * 言語はページをまたいで続けて数える。infoMessage はサブページ数分を数える
     * @param {number} pageState
     * @param {object} conditionData
     * @returns {number}
     */
    getCycleTime(pageState, conditionData) {
        const list = this.pageDispList[String(pageState)] ?? [];
        const langs = this._langIdList;
        if (langs.length === 0) return 0;
        let langInd = 0;  // 状態が変わると言語は最初に戻るため、最初の言語から数える
        let sum = 0;
        for (const page of list) {
            if (!this._isPageValid(page, conditionData)) continue;
            const subPages = page.pageName === 'infoMessage.svg' ? Math.max(1, conditionData?.infoMsgTotalPage ?? 1) : 1;
            const switches = this._pageLangCount(page) * subPages;
            for (let i = 0; i < switches; i++) {
                const lang = langs[langInd];
                sum += (Number(lang.displayTime) || 0) + (Number(lang.transTime) || 0) + (Number(lang.gapTime) || 0);
                langInd = (langInd + 1) % langs.length;
            }
        }
        return sum;
    }

    /** pageOutput を返す */
    getParams() {
        return {
            page:            this.currentPageName,
            // infoMessage サブページ番号（0-indexed）。ProgressController.getParams() に渡す
            infoMsgNowPage:  this._infoMsgNowPage,
        };
    }
}

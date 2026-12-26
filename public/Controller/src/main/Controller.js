// ============================================================
// Controller（メインクラス）
// Controllerアプリ唯一のpublicクラス。
// settingsを受け取り各サブコントローラを初期化して、
// drawParamsを生成・管理する。
// ============================================================

// 依存ファイルの読み込み（ブラウザのscriptタグまたはimportで解決すること）
// - ../utility/utils.js       (parseStationNumber, getCircularItem, 等)
// - ../obj/ProgressController.js
// - ../obj/PageController.js
// - ../obj/LangController.js

class Controller {
    /**
     * @param {object}   settings           - データ作成画面からの設定オブジェクト
     * @param {object}   settings.info      - 全体設定
     * @param {object}   settings.operationDict  - 運用辞書（ID→operationType）
     * @param {object[]} settings.stationList    - 駅リスト
     * @param {object}   settings.lineDict       - 路線辞書
     * @param {object}   settings.iconDict       - アイコン辞書
     * @param {object}   pageParams         - ページ制御パラメータ
     * @param {object}   pageParams.pageDispList - 走行状態別ページリスト { [pageState]: pageObj[] }
     * @param {object}   langParams         - 言語制御パラメータ
     * @param {object[]} langParams.langIdList  - 言語IDと時間パラメータのリスト
     * @param {object}   [displayParams]    - 表示タイプごとの値（省略可）
     * @param {object}   [displayParams.headerNumOutline] - ヘッダーのナンバリングのアウトラインの太さ（路線記号タイプ→太さ。7.87節）
     */
    constructor(settings, pageParams, langParams, displayParams = {}) {
        console.log(settings)
        // ProgressController用パラメータをsettingsから抽出して初期化
        const progressParams = {
            stationList:   settings.stationList,
            operationDict: settings.operationDict,
            operationList: settings.operationList,  // 旧形式との後方互換のため渡す（ProgressController側で変換）
            info:          settings.info,
            lineDict:      settings.lineDict,
            iconDict:      settings.iconDict,
            message:       settings.message,        // メッセージ設定（type=3条件判定に使用）
            headerNumOutline: displayParams?.headerNumOutline  // ヘッダーのナンバリングのアウトラインの太さの対応表（7.87節）
        };
        this._progressController = new ProgressController(progressParams);

        // PageController初期化（pageDispListを渡す）。ページの切り替えを言語の切替回数で決めるため、言語の一覧も渡す（7.85節）
        this._pageController = new PageController(pageParams, langParams.langIdList);

        // LangController初期化
        this._langController = new LangController(langParams);

        // PageControllerのコールバック（言語が決めた回数だけ切り替わったとき。7.85節）：最新conditionDataでページを進めて外部通知する。
        // 言語は最初に戻さず、そのまま続ける
        this._pageController.onPageTimer = () => {
            const conditionData = this._getConditionData();
            this._pageController.pageRotate(conditionData);
            if (this._onPageTimer) this._onPageTimer(this.getDrawParams());
        };
        // 言語切替のアニメーションが終わるたびに、ページの管理に伝えて回数を数える（7.85節）
        this._langController.onLangAnimEnd = () => {
            this._pageController.onLangAnimEnd();
        };

        // ProgressControllerの長時間停車コールバック
        this._progressController.onLongStop = () => {
            this._updatePageState();
            this._langController.langReset();
            if (this._onLongStop) this._onLongStop(this.getDrawParams());
        };

        // 初期pageStateを設定してタイマーを起動する
        this._updatePageState();
    }

    // ============================================================
    // コールバック登録セッター
    // ============================================================

    /**
     * 長時間停車タイマー発火時のコールバックを設定する
     * @param {Function} callback - コールバックの引数: (drawParams)
     */
    set onLongStop(callback) { this._onLongStop = callback; }

    /**
     * 言語タイマー発火時のコールバックをLangControllerに設定する
     * @param {Function} callback - コールバックの引数: (langId, transTime, gapTime)
     */
    set onLangTimer(callback) { this._langController.onLangTimer = callback; }

    /**
     * ページタイマー発火時のコールバックを設定する
     * @param {Function} callback - コールバックの引数: (drawParams)
     */
    set onPageTimer(callback) { this._onPageTimer = callback; }

    // ============================================================
    // 公開API
    // ============================================================

    /**
     * 状態単位でstep分移動し、drawParamsを返す
     * @param {number} step
     * @returns {object} drawParams
     */
    moveState(step) {
        this._progressController.moveState(step);
        this._updatePageState();
        this._langController.langReset();
        return this.getDrawParams();
    }

    /**
     * 駅単位でstep分移動し、drawParamsを返す
     * @param {number} step
     * @returns {object} drawParams
     */
    moveStation(step) {
        this._progressController.moveStation(step);
        this._updatePageState();
        this._langController.langReset();
        return this.getDrawParams();
    }

    /**
     * 状態（stateInd）を直接指定して移動し、drawParamsを返す（7.53節。自動(座標)で駅を飛ばすときに使う）
     * @param {number} stateInd - 駅インデックス×3 + posState（0:つぎは / 1:まもなく / 2:ただいま・通過）
     * @returns {object} drawParams
     */
    jumpToState(stateInd) {
        this._progressController.stateInd = stateInd;
        this._updatePageState();
        this._langController.langReset();
        return this.getDrawParams();
    }

    /**
     * 自動の画面送りが参照する現在の進行状態を返す（7.53節）
     * @returns {{ stateInd: number, stationInd: number, posState: number, runState: number, isTerminal: boolean, pageState: number }}
     */
    getProgressState() {
        const pc = this._progressController;
        return {
            stateInd:   pc.stateInd,
            stationInd: pc.currentStationInd,
            posState:   pc.posState,
            runState:   pc.runState,
            isTerminal: pc.isTerminal,
            pageState:  pc._computePageState(),
        };
    }

    /**
     * 指定した pageState のページ一覧を1周する長さ（ミリ秒）を、現在の表示条件で求める（7.53節）
     * @param {number} pageState
     * @returns {number}
     */
    getCycleTime(pageState) {
        return this._pageController.getCycleTime(pageState, this._getConditionData());
    }

    /**
     * ページ自動切換えのオン・オフを切り替える（7.56節）
     * @param {boolean} isPageAuto
     */
    setPageAuto(isPageAuto) {
        this._pageController.setPageAuto(isPageAuto);
    }

    /**
     * ページを一つ進め、言語をリセットしてdrawParamsを返す
     * @returns {object} drawParams
     */
    pageRotate() {
        const conditionData = this._getConditionData();
        this._pageController.pageRotate(conditionData);
        this._langController.langReset();
        return this.getDrawParams();
    }

    /**
     * 言語を一つ進めてdrawParamsを返す
     * @returns {object} drawParams
     */
    langRotate() {
        this._langController.langRotate();
        return this.getDrawParams();
    }

    /**
     * 各サブコントローラのgetParams()を統合してdrawParamsを返す
     * @returns {object} drawParams
     */
    getDrawParams() {
        const pageOutput     = this._pageController.getParams();
        const langOutput     = this._langController.getParams();
        // infoMsgNowPage（0-indexed）を渡すことで現在サブページのテキストと pages フィールドを生成させる
        const progressOutput = this._progressController.getParams(pageOutput.infoMsgNowPage);

        return {
            page:   pageOutput.page,
            langId: langOutput.langId,
            ...progressOutput
        };
    }

    // ============================================================
    // プライベートヘルパー
    // ============================================================

    /**
     * ProgressControllerからpageStateとconditionDataを取得し、
     * PageControllerのページリストを切り替える。
     */
    _updatePageState() {
        const progressOutput = this._progressController.getParams();
        this._pageController.setPageState(progressOutput.pageState, progressOutput.conditionData);
    }

    /** ProgressControllerから最新のconditionDataを取得する */
    _getConditionData() {
        return this._progressController.getParams().conditionData;
    }
}

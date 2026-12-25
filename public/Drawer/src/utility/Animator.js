class Animator{
    constructor(){
        this.num = 0;

        console.log("Animator初期化完了");
    }

    resetNum(){
        this.num = 0;
    }

    createKurukuruSVG(svgList, kuruTop, kuruBottom, _times){
        let times = [];
        for(let i = 0; i < svgList.length; i++){
            times.push(_times[i % _times.length]);
        }
        
        const kuruGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

        //1周期の時間[s]
        let periodTime = times.flat().reduce((acc, val) => acc + val, 0);
        let periodTimeS = periodTime / 1000;

        let styleText = "";
        for(let i = 0; i < svgList.length; i++){
            styleText +=  `
                .animation${this.num} { 
                    animation-name: animation${this.num};
                    animation-duration:${periodTimeS}s;
                    animation-iteration-count: infinite;
                    animation-timing-function: linear;
                }
                @keyframes animation${this.num} {
                    ${this.getKuruKuruKeyframeText(times, periodTime, i, svgList.length, kuruTop, kuruBottom)}
                }
            `;
            
            let elem = svgList[i].cloneNode(true);
            elem.classList.add(`animation${this.num}`);
            kuruGroup.appendChild(elem);

            this.num += 1;
        }
        let styleDom = document.createElement("style");
        styleDom.innerHTML = styleText;
        kuruGroup.appendChild(styleDom);
        return kuruGroup;
    }
    //dispTime, transTime, gapTime
    getKuruKuruKeyframeText(times, periodTime, textInd, textNum, kuruTop, kuruBottom){
        let keyframesText = "0%, ";
        let inInd = textInd - 1;
        if(inInd < 0){ inInd = textNum - 1; }
        let outInd = textInd;

        let now = 0;
        for(let i = 0; i < textNum; i++){
            //let now = i * (dispTime + transTime + gapTime);
            if(i === inInd){
                //フェードイン開始
                now += times[i][0] + times[i][2];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 0;
                    transform-origin: 0px ${kuruTop}px;
                    transform: scaleY(0);
                }\n`;
                //フェードイン終了
                now += times[i][1];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 1;
                    transform-origin: 0px ${kuruTop}px;
                    transform: scaleY(1);
                }\n`;
            }
            else if(i === outInd){
                //フェードアウト開始
                now += times[i][0];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 1;
                    transform-origin: 0px ${kuruBottom}px;
                    transform: scaleY(1);
                }\n`;
                //フェードアウト終了
                now += times[i][1];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 0;
                    transform-origin: 0px ${kuruBottom}px;
                    transform: scaleY(0);
                }\n`;
                now += times[i][2];
            }
            else{
                now += times[i][0] + times[i][1] + times[i][2];
            }
        }
        if(0 < textInd){ keyframesText += 
            `100% {
                opacity: 0;
                transform-origin: 0px ${kuruBottom}px;
                transform: scaleY(0);
            }\n`;
        } //最後の要素は1で終わる
        return keyframesText;
    }

    createFadeSVG(svgList, _times){
        let times = [];
        for(let i = 0; i < svgList.length; i++){
            times.push(_times[i % _times.length]);
        }
        
        const fadeGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

        //1周期の時間[s]
        let periodTime = times.flat().reduce((acc, val) => acc + val, 0);
        let periodTimeS = periodTime / 1000;

        let styleText = "";
        for(let i = 0; i < svgList.length; i++){
            styleText +=  `
                .animation${this.num} { 
                    animation-name: animation${this.num};
                    animation-duration:${periodTimeS}s;
                    animation-iteration-count: infinite;
                    animation-timing-function: linear;
                }
                @keyframes animation${this.num} {
                    ${this.getFadeKeyframeText(times, periodTime, i, svgList.length)}
                }
            `;
            
            let elem = svgList[i].cloneNode(true);
            elem.classList.add(`animation${this.num}`);
            fadeGroup.appendChild(elem);

            this.num += 1;
        }
        let styleDom = document.createElement("style");
        styleDom.innerHTML = styleText;
        fadeGroup.appendChild(styleDom);
        return fadeGroup;
    }
    getFadeKeyframeText(times, periodTime, textInd, textNum){
        let keyframesText = "0%, ";
        let inInd = textInd - 1;
        if(inInd < 0){ inInd = textNum - 1; }
        let outInd = textInd;

        let now = 0;
        for(let i = 0; i < textNum; i++){
            if(i === inInd){
                //フェードイン開始
                now += times[i][0] + times[i][2];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 0;
                }\n`;
                //フェードイン終了
                now += times[i][1];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 1;
                }\n`;
            }
            else if(i === outInd){
                //フェードアウト開始
                now += times[i][0];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 1;
                }\n`;
                //フェードアウト終了
                now += times[i][1];
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 0;
                }\n`;
                now += times[i][2];
            }
            else{
                now += times[i][0] + times[i][1] + times[i][2];
            }
        }
        if(0 < textInd){ keyframesText += 
            `100% {
                opacity: 0;
            }\n`;
        } //最後の要素は1で終わる
        return keyframesText;
    }

    createStepSVG(svgList, _times){
        let times = [];
        for(let i = 0; i < svgList.length; i++){
            times.push(_times[i % _times.length]);
        }
        
        const stepGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

        //1周期の時間[s]
        let periodTime = times.reduce((acc, val) => acc + val, 0);
        let periodTimeS = periodTime / 1000;

        let styleText = "";
        for(let i = 0; i < svgList.length; i++){
            styleText +=  `
                .animation${this.num} { 
                    animation-name: animation${this.num};
                    animation-duration:${periodTimeS}s;
                    animation-iteration-count: infinite;
                    animation-timing-function: steps(1);
                }
                @keyframes animation${this.num} {
                    ${this.getStepKeyframeText(times, periodTime, i, svgList.length)}
                }
            `;
            
            let elem = svgList[i].cloneNode(true);
            elem.classList.add(`animation${this.num}`);
            stepGroup.appendChild(elem);

            this.num += 1;
        }
        let styleDom = document.createElement("style");
        styleDom.innerHTML = styleText;
        stepGroup.appendChild(styleDom);
        return stepGroup;
    }
    getStepKeyframeText(times, periodTime, textInd, textNum){
        let inInd = textInd - 1;
        if(inInd < 0){ inInd = textNum - 1; }
        let outInd = textInd;

        let keyframesText = `0% {
            opacity: ${(outInd === 0) ? 1 : 0};
        }\n`;

        let now = 0;
        for(let i = 0; i < textNum; i++){
            now += times[i];
            if(i === inInd){
                //出現
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 1;
                }\n`;
            }
            else if(i === outInd){
                //消失
                keyframesText += `${(now / periodTime) * 100}% {
                    opacity: 0;
                }\n`;
            }
        }

        return keyframesText;
    }
}

// テキスト遷移アニメーション用クラス（ワンショット・非ループ）
// window.lcdAnimator としてグローバルに利用する
class LcdAnimator {
    constructor() {
        // CSS @keyframes を document.head に1回だけ注入する
        this._injectKeyframes();
    }

    _injectKeyframes() {
        if (document.getElementById('lcd-animator-styles')) return;
        const style = document.createElement('style');
        style.id = 'lcd-animator-styles';
        style.textContent = `
            @keyframes lcd-kuru-in {
                from { transform: scaleY(0); opacity: 0; }
                to   { transform: scaleY(1); opacity: 1; }
            }
            @keyframes lcd-kuru-out {
                from { transform: scaleY(1); opacity: 1; }
                to   { transform: scaleY(0); opacity: 0; }
            }
            @keyframes lcd-fade-in {
                from { opacity: 0; }
                to   { opacity: 1; }
            }
            @keyframes lcd-fade-out {
                from { opacity: 1; }
                to   { opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    // 表示タイプごとのアニメーション種別の定義（langAnim.json の animTypes。7.84節）を設定する
    // animTypes: { [lcd-animTypeの名前]: { kind: "kuru"|"fade", in: {delay, duration, easing}, out: {...} } }
    setAnimTypes(animTypes) {
        this._animTypes = (animTypes && typeof animTypes === 'object') ? animTypes : {};
    }

    // 進行中のアニメーション・タイマーをキャンセルする
    _cancel(element) {
        if (element._lcdAnimTimer != null) {
            clearTimeout(element._lcdAnimTimer);
            element._lcdAnimTimer = null;
        }
        // 途中でやめたアニメーションの完了処理が、後のアニメーションの完了時に動かないよう外す
        if (element._lcdAnimEnd) {
            element.removeEventListener('animationend', element._lcdAnimEnd);
            element._lcdAnimEnd = null;
        }
        element.style.animation = '';
    }

    // animType の名前から、実際の動き（種類・開始の遅れ・時間・緩急）を決める
    // animTypes に定義があればその値、無ければ従来どおり transTime・gapTime から決める
    // isAppear: true=発生 / false=消失
    _resolveMotion(animType, isAppear, transTime, gapTime) {
        const def = this._animTypes ? this._animTypes[animType] : null;
        const phase = def ? (isAppear ? def.in : def.out) : null;
        if (def && phase && (def.kind === 'kuru' || def.kind === 'fade')) {
            const num = (v, fallback) => (typeof v === 'number' && isFinite(v) && v >= 0) ? v : fallback;
            // easing が CSS として正しくないとアニメーション全体が無効になるため、その場合は一定速度にする
            let easing = typeof phase.easing === 'string' ? phase.easing : 'linear';
            if (window.CSS && CSS.supports && !CSS.supports('animation-timing-function', easing)) easing = 'linear';
            return {
                kind:     def.kind,
                delay:    num(phase.delay, isAppear ? gapTime : 0),
                duration: num(phase.duration, transTime),
                easing:   easing
            };
        }
        // 従来の動き: 消失はすぐ開始、発生は gapTime 後に開始、どちらも transTime・一定速度
        return {
            kind:     animType === 'kuru' ? 'kuru' : 'fade',
            delay:    isAppear ? gapTime : 0,
            duration: transTime,
            easing:   'linear'
        };
    }

    // delay[ms]後に func を実行する（0以下ならその場で実行する）
    _runAfter(element, delay, func) {
        if (!(delay > 0)) { func(); return; }
        element._lcdAnimTimer = setTimeout(() => {
            element._lcdAnimTimer = null;
            func();
        }, delay);
    }

    // 発生アニメーションを element に適用する
    // animType: "kuru" | "fade" | "nothing" | animTypes に定義した名前
    applyAppear(element, animType, transTime, gapTime, kuruTop, kuruBottom) {
        this._cancel(element);

        if (animType === 'nothing') {
            // gapTime+transTime後に瞬間表示（他アニメーションの完了と同タイミングで切り替える）
            element.style.visibility = 'hidden';
            element._lcdAnimTimer = setTimeout(() => {
                element.style.visibility = 'visible';
                element._lcdAnimTimer = null;
            }, gapTime + transTime);
            return;
        }

        const motion = this._resolveMotion(animType, true, transTime, gapTime);

        // 発生前の初期状態（非表示・変形開始点）を設定
        element.style.visibility = 'visible';
        if (motion.kind === 'kuru') {
            element.style.transformOrigin = `0px ${kuruTop}px`;
            element.style.transform       = 'scaleY(0)';
            element.style.opacity         = '0';
        } else { // fade
            element.style.opacity = '0';
        }

        const animName = motion.kind === 'kuru' ? 'lcd-kuru-in' : 'lcd-fade-in';

        // delay[ms]後にCSSアニメーション開始
        this._runAfter(element, motion.delay, () => {
            element.style.animation = `${animName} ${motion.duration / 1000}s ${motion.easing} forwards`;
            element._lcdAnimEnd = () => {
                element._lcdAnimEnd = null;
                // 完了後にスタイルをクリアして完全表示状態に戻す
                element.style.animation       = '';
                element.style.opacity         = '';
                element.style.transform       = '';
                element.style.transformOrigin = '';
            };
            element.addEventListener('animationend', element._lcdAnimEnd, { once: true });
        });
    }

    // 消失アニメーションを element に適用する
    applyDisappear(element, animType, transTime, gapTime, kuruTop, kuruBottom) {
        this._cancel(element);

        if (animType === 'nothing') {
            // gapTime+transTime後に瞬間非表示（他アニメーションの完了と同タイミングで切り替える）
            element._lcdAnimTimer = setTimeout(() => {
                element.style.visibility  = 'hidden';
                element._lcdAnimTimer = null;
            }, gapTime + transTime);
            return;
        }

        const motion = this._resolveMotion(animType, false, transTime, gapTime);
        const animName = motion.kind === 'kuru' ? 'lcd-kuru-out' : 'lcd-fade-out';

        // delay[ms]後（従来の動きでは即時）にCSSアニメーション開始。それまでは表示したままにする
        this._runAfter(element, motion.delay, () => {
            if (motion.kind === 'kuru') element.style.transformOrigin = `0px ${kuruBottom}px`;
            element.style.animation = `${animName} ${motion.duration / 1000}s ${motion.easing} forwards`;
            element._lcdAnimEnd = () => {
                element._lcdAnimEnd = null;
                // 完了後にスタイルをクリアして非表示状態にする
                element.style.animation       = '';
                element.style.opacity         = '';
                element.style.transform       = '';
                element.style.transformOrigin = '';
                element.style.visibility      = 'hidden';
            };
            element.addEventListener('animationend', element._lcdAnimEnd, { once: true });
        });
    }
}

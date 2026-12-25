"use client"

import React, { useState } from "react"
import "../type"
import initObjects from "../initSettingObject"
import { numberIndexes } from "../modules/presetIndex"
import { getOperationLabel } from "../modules/resolveDestination"
import OperationFields from './OperationFields'
import { TrainCarPatch } from './TrainCarEditor'
import { setAllPageLangCount, toLangCount } from '../modules/pageLangCount'

type operationFormType = {
    setting: settingType,
    setSetting: React.Dispatch<React.SetStateAction<settingType>>
}

const OperationForm: React.FC<operationFormType> = ({setting, setSetting}) => {
    // 選択中の運用IDキー（辞書のキー文字列）
    const [selectedKey, setSelectedKey] = useState<string>('0')
    // 全運用一括適用フラグ
    const [isAll, setIsAll] = useState<boolean>(false)

    const dict = setting.operationDict ?? {}
    const keys = Object.keys(dict).sort((a, b) => Number(a) - Number(b))

    // 選択中キーが辞書にない場合は最初のキーへフォールバック
    const effectiveKey = dict[selectedKey] !== undefined ? selectedKey : (keys[0] ?? '')
    const operation = dict[effectiveKey]

    // 項目の値の変更（入力欄・セレクトは文字列、トグルスイッチは boolean）。「すべての運用に適用」なら全運用に反映する
    const valueUpdated = (field: operationMembers, value: string | boolean) => {
        const _setting: settingType = structuredClone(setting)
        if (isAll) {
            Object.values(_setting.operationDict).forEach(op => { op[field] = value as never })
        } else if (effectiveKey && _setting.operationDict[effectiveKey]) {
            _setting.operationDict[effectiveKey][field] = value as never
        }
        setSetting(_setting)
        // 表示タイプを変えたら、その表示タイプの文字送りの順番・時間に置き換える（7.84節）
        if (field === 'displayType' && typeof value === 'string') applyLangAnim(value)
    }

    // 表示タイプの langAnim.json を読み、「ページ・言語」の言語の表（dispConfig.langIdList）と、
    // 各ページの言語切替回数（langCount。7.85節）を置き換える。
    // 読めなかったとき・中身が正しくないときは何もしない
    const applyLangAnim = async (displayType: string) => {
        try {
            const res = await fetch(`/Drawer/pageInput/${encodeURIComponent(displayType)}/langAnim.json`)
            if (!res.ok) return
            const langAnim = await res.json()
            const list: unknown = langAnim?.langIdList
            if (!Array.isArray(list) || list.length === 0) return
            // 数値の4項目がそろっている行だけを使う
            const langIdList: langIdEntryType[] = list
                .filter(e => e && ['langId', 'displayTime', 'transTime', 'gapTime'].every(k => typeof e[k] === 'number'))
                .map(e => ({ langId: e.langId, displayTime: e.displayTime, transTime: e.transTime, gapTime: e.gapTime }))
            if (langIdList.length === 0) return
            // ページの言語切替回数。ファイルに無い・正しくないときは言語の行数（1周）にする
            const pageLangCount = toLangCount(langAnim?.pageLangCount, langIdList.length)
            // 読み込みの間に行われたほかの変更を消さないよう、最新の設定に対して置き換える
            setSetting(prev => {
                if (!prev.dispConfig) return prev
                const next: settingType = structuredClone(prev)
                next.dispConfig.langIdList = langIdList
                setAllPageLangCount(next.dispConfig, pageLangCount)
                return next
            })
        } catch {
            // 読めなかったときは置き換えない
        }
    }

    // 列車の編集画面（7.75節）で号車リスト・オフセットをまとめて変える。「すべての運用に適用」なら全運用に反映する
    const valuesUpdated = (patch: TrainCarPatch) => {
        const _setting: settingType = structuredClone(setting)
        const targets = isAll
            ? Object.values(_setting.operationDict)
            : (effectiveKey && _setting.operationDict[effectiveKey] ? [_setting.operationDict[effectiveKey]] : [])
        targets.forEach(op => Object.assign(op, patch))
        setSetting(_setting)
    }

    // 列車の編集画面のプレビュー用の路線色: この運用を使う最初の区間の路線の色（7.75節）
    const firstStation = (setting.stationList ?? []).find(s => s.operationId === effectiveKey)
    const previewLineColor = firstStation ? setting.lineDict?.[firstStation.lineId]?.color : undefined

    // 運用を追加する: キー最大値+1 を新キーとして空の運用エントリを追加する
    const addOperation = () => {
        const _setting: settingType = structuredClone(setting)
        const existingKeys = Object.keys(_setting.operationDict)
        const newKey = existingKeys.length > 0
            ? String(Math.max(...existingKeys.map(Number)) + 1)
            : '0'
        _setting.operationDict[newKey] = structuredClone(initObjects.operation)
        setSetting(_setting)
        setSelectedKey(newKey)
    }

    // 表示中の運用を削除する: 前のキーを選択状態に戻す（なければ最初のキー）
    const deleteOperation = () => {
        if (!effectiveKey) return
        const _setting: settingType = structuredClone(setting)
        delete _setting.operationDict[effectiveKey]
        const remainingKeys = Object.keys(_setting.operationDict).sort((a, b) => Number(a) - Number(b))
        if (remainingKeys.length === 0) {
            // 空になった場合は初期運用を再追加する
            _setting.operationDict['0'] = structuredClone(initObjects.operation)
            setSelectedKey('0')
        } else {
            const prevIdx = keys.indexOf(effectiveKey) - 1
            setSelectedKey(prevIdx >= 0 ? keys[prevIdx] : remainingKeys[0])
        }
        setSetting(_setting)
    }

    return (
        <div>
            <div className="form-row">
                {/* 全運用一括適用トグルボタン */}
                <button
                    onClick={() => setIsAll(v => !v)}
                    className={`btn-toggle${isAll ? ' btn-toggle--active' : ''}`}
                >すべての運用に適用</button>
            </div>
            <div className="btn-group">
                <button onClick={addOperation}>運用を追加</button>
                <button onClick={deleteOperation} className="btn-danger">表示中を削除</button>
            </div>
            {/* 運用選択タブ行: operation-tabs クラスで下揃え・フォームと接続するスタイルを適用 */}
            <div className="operation-tabs">
                {keys.map(key => (
                    <button
                        key={key}
                        onClick={() => setSelectedKey(key)}
                        className={`tab-btn${key === effectiveKey ? ' active' : ''}`}
                    >
                        {/* タブラベル「運用[id]: [行先自動][種別] [行先]行」（7.49節） */}
                        {getOperationLabel(key, dict[key], setting.stationList ?? [])}
                    </button>
                ))}
            </div>
            {/* タブに接続するフォーム本体: tab-form-body クラスで上端ボーダーとz-indexを設定 */}
            <div className="tab-form-body">
            {operation && (<>
            <OperationFields
                operation={operation}
                onValue={valueUpdated}
                onValues={valuesUpdated}
                previewLineColor={previewLineColor}
            />
            </>)}
            </div>{/* /tab-form-body */}
        </div>
    )
}

export default OperationForm

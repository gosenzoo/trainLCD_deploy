# LCDシミュレーター 仕様書

## 1. 概要

日本の鉄道車両に搭載されているLCD行先表示器をブラウザ上でシミュレートするWebアプリケーション。設定エディタで路線・駅・運用情報を編集し、実際の表示画面をリアルタイムに確認できる。

| 項目 | 内容 |
|------|------|
| フレームワーク | Next.js 15.3 (App Router) |
| 言語 | TypeScript / React 18 |
| 動作環境 | モダンブラウザ（SSR なし、クライアントサイド動作） |

### 1.1 用語

| 用語 | 指すもの | 例 |
|---|---|---|
| 路線記号 | 駅ごとのアルファベット | `JA`・`A`・`TY` |
| 駅番号 | 駅ごとの数字 | `JK01` の `01` |
| 路線アイコン | 路線ごとのアイコン。一般的に路線記号を含む | 路線一覧の各路線のアイコン（`lineIconKey`） |
| 駅アイコン | 駅ごとのアイコン。一般的に路線記号と駅番号を含む | 駅の `numIcon`・`numIconNext` から作るアイコン |

- アイコンの形の選択（`N_*` のプリセット）は「駅アイコンの種類」と呼ぶ（7.77節）

---

## 2. システム全体構成

```
┌─────────────────────────────────────────────────────┐
│  ブラウザ                                             │
│                                                       │
│  ┌─────────────────────────────┐  localStorage       │
│  │  設定エディタ (Next.js App) │ ──────────────────┐ │
│  │  http://localhost:3000      │                   │ │
│  └─────────────────────────────┘                   ▼ │
│                                          ┌──────────────────┐ │
│                                          │ display.html     │ │
│                                          │ (東急スタイル)   │ │
│                                          ├──────────────────┤ │
│                                          │Display_JW-225.html│ │
│                                          │(JR西225系スタイル)│ │
│                                          └──────────────────┘ │
└─────────────────────────────────────────────────────┘
```

エディタで編集した設定データは `localStorage['lcdStrage']` に保存され、表示用HTMLページが読み込んでLCDアニメーションを描画する。

---

## 3. データモデル

### 3.1 UML クラス図

```mermaid
classDiagram

    class settingType {
        +infoType info
        +operationDict : Dict~string, operationType~
        +stationType[] stationList
        +lineDict : Dict~string, lineType~
        +iconDict : Dict~string, string|iconParamsType~
        +dispConfigType dispConfig
        +messageType message
    }

    class messageType {
        +string text
    }

    class infoType {
        +string settingName
        +boolean isLoop
        +boolean isMoveByCoord
    }

    class operationType {
        +string destination
        +string destinationKana
        +string destinationEng
        +string destinationNum
        +string destinationColor
        +string destinationNumIconKey
        +string direction
        +string trainType
        +string trainTypeEng
        +string trainTypeSub
        +string trainTypeSubEng
        +string trainTypeColor
        +string trainTypeBackColor
        +string lineLogo
        +string lineColor
        +string carNumber
        +string carNumberList
        +string carLineColor
        +left|right leftOrRight
        +boolean isDispTime
        +boolean isDispLineName
        +boolean isDrawStopText
        +boolean isDrawLine
        +string headOffset
        +string backOffset
    }

    class stationType {
        +string name
        +string kana
        +string eng
        +stationNumIconType numIcon
        +string lineNumberType
        +transferItemType[] transfers
        +boolean isPass
        +string sectionTime
        +string lineId
        +string operationId
        +number|null[] coordinate
        +string transferText
        +string transferTextEng
        +left|right doorSide
        +string transferCountLineP
        +string otherLineInd
        +string slotNum
        +string leftSlotInd
        +string otherCarNum
        +string otherLeftSlotInd
    }

    class stationNumIconType {
        +string symbol
        +string number
        +string presetKey
        +string color
    }

    class transferItemType {
        +transferLineType line
        +transferStationType station
    }

    class transferLineType {
        +string[] lineIconKey
        +string name
        +string kana
        +string eng
    }

    class transferStationType {
        +boolean isDraw
        +string type
        +string symbol
        +string color
        +string number
        +string name
        +string eng
    }

    class lineType {
        +string lineIconKey
        +string name
        +string kana
        +string eng
        +string color
        +string symbol
        +string numIconPresetKey
    }

    class iconParamsType {
        +string presetType
        +string color
        +string symbol
    }

    class dispConfigType {
        +pageDispListType pageDispList
        +langIdEntryType[] langIdList
        +boolean isPageAuto
    }

    class pageObjType {
        +string pageName
        +number langCount
        +number type
    }

    class langIdEntryType {
        +number langId
        +number displayTime
        +number transTime
        +number gapTime
    }

    settingType "1" *-- "1" infoType : info
    settingType "1" *-- "0..*" operationType : operationDict (ID→operationType)
    settingType "1" *-- "0..*" stationType : stationList
    settingType "1" *-- "0..*" lineType : lineDict (ID→lineType)
    settingType "1" *-- "0..*" iconParamsType : iconDict (ID→iconParamsType\nor base64 string)
    settingType "1" *-- "1" dispConfigType : dispConfig
    settingType "1" *-- "1" messageType : message

    stationType "1" *-- "0..*" transferItemType : transfers
    transferItemType "1" *-- "1" transferLineType : line
    transferItemType "1" *-- "1" transferStationType : station
    stationType --> lineType : lineId で参照（区間路線）
    stationType --> operationType : operationId で参照（区間運用）
    stationType --> iconParamsType : numIconPresetKey で参照
    operationType --> iconParamsType : destinationNumIconKey で参照
    dispConfigType "1" *-- "1..*" pageObjType : pageDispList (pageState→pageObj[])
    dispConfigType "1" *-- "1..*" langIdEntryType : langIdList
```

### 3.2 フィールド詳細

#### `infoType` — 全体設定
| フィールド | 型 | 説明 |
|---|---|---|
| `settingName` | string | 設定ファイル名 |
| `isLoop` | boolean | 環状運転モード（終点→始点へ自動折返し） |
| `isMoveByCoord` | boolean | 廃止（7.53節。`pageAdvanceMode` に置き換え） |
| `pageAdvanceMode` | `'manual'\|'time'\|'coord'` | 画面送り（7.53節）。手動・自動(時間)・自動(座標)。初期値 `'manual'` |
| `allowManualControl` | boolean | 手動操作を許可（7.53節）。自動の画面送りのときにキーボード・タッチの操作を受け付けるか。初期値 `true` |

#### `operationType` — 運用設定（表示内容1セット）
| フィールド | 型 | 説明 |
|---|---|---|
| `destination` / `destinationKana` / `destinationEng` | string | 行先（日本語・かな・英語） |
| `destinationNum` | string | 行先の駅番号（路線記号と駅番号。例: `JT-01`） |
| `destinationColor` | string | 行先表示の文字色（HEX） |
| `destinationNumIconKey` | string | 行先の駅アイコンの種類（プリセットキー）。初期値 `N_JR_east`（7.49節） |
| `isAutoDestination` | boolean | 行先を自動で設定する（7.49節）。`true` なら行先関連の6項目を使わず、末尾停車駅の値で表示する（`direction` は対象外）。初期値 `true` |
| `direction` | string | 経由・方面表示 |
| `trainType` / `trainTypeEng` | string | 列車種別（例: 急行 / Express） |
| `trainTypeSub` / `trainTypeSubEng` | string | 種別補足テキスト |
| `trainTypeColor` | string | 種別文字色 |
| `trainTypeBackColor` | string | 種別背景色 |
| `lineLogo` | string | 列車路線記号 |
| `lineColor` | string | 列車路線色 |
| `carNumber` | string | 現在の号車番号 |
| `carNumberList` | string | 全号車リスト（カンマ区切り。`*`付きが現在号車） |
| `leftOrRight` | `'left'\|'right'` | 表示の進行方向 |
| `isDispTime` | boolean | 所要時間表示 ON/OFF。初期値 `false`（7.51節） |
| `isDispLineName` | boolean | 路線名表示 ON/OFF |
| `isDrawStopText` | boolean | 次停車駅テキスト表示 ON/OFF |
| `isDrawLine` | boolean | 号車ライン描画 ON/OFF |
| `headOffset` / `backOffset` | string | 列車前後のオフセット（px） |
| `carLineColor` | string | 号車ラインの色 |

#### `stationType` — 駅設定
| フィールド | 型 | 説明 |
|---|---|---|
| `name` / `kana` / `eng` | string | 駅名（日本語・かな・英語） |
| `numIcon` | `stationNumIconType` | 駅アイコン情報（下表）。路線をまたぐ駅では**ひとつ前の区間（今までの路線）**の駅アイコンを保持する |
| `numIconNext` | `stationNumIconType` | 2つ目の駅アイコン情報（`numIcon` と同じ型）。路線をまたぐ駅で**次の区間（次の路線）**の駅アイコンを保持する。使わない駅では `number` を空にしておく |
| `lineNumberType` | string | 下部の駅番号の表示形式（`"0"`: テキスト, `"1"`: 駅アイコン） |

**`stationNumIconType`**（`stationType.numIcon` / `stationType.numIconNext` の型）

| フィールド | 型 | 説明 |
|---|---|---|
| `symbol` | string | 有効路線記号（例: `TY`）。`colorMode` が `'auto'` のとき `lineDict[lineId].symbol` が自動書き込みされる |
| `number` | string | 駅番号部分（例: `01`）。旧形式 `TY 01` はマイグレーションで分割 |
| `presetKey` | string | 有効な駅アイコンの種類（プリセットキー）。`colorMode` が `'auto'` のとき `lineDict[lineId].numIconPresetKey` が自動書き込みされる |
| `color` | string | 有効色（HEX）。`colorMode` が `'auto'` のとき `lineDict[lineId].color` が自動書き込みされる。drawParams・ProgressController はこのフィールドのみ参照する |
| `manualSymbol` | string | 手動設定路線記号。`colorMode` に関わらず保持され、路線記号入力欄には常にこの値を表示する |
| `manualPresetKey` | string | 手動設定プリセットキー。`colorMode` に関わらず保持され、「駅アイコンの種類」セレクトには常にこの値を表示する |
| `manualColor` | string | 手動設定色（HEX）。`colorMode` に関わらず保持され、カラーピッカーには常にこの値を表示する |
| `colorMode` | `'auto'\|'manual'` | `symbol`・`presetKey`・`color` の一括取得モード。`'auto'`: colorMode 切替・lineId 変更時に3フィールドを路線設定値で自動更新 / `'manual'`: 各有効フィールド = 対応する manual* フィールド。デフォルト `'auto'`。未設定時は `'auto'` として扱う |
| `transfers` | `transferItemType[]` | 乗換路線のリスト。各エントリに路線IDと乗換駅情報を持つ |
| `transferListTransfers` | string | 乗換一覧表示の行分割指定。スペース区切りの路線IDと改行の組み合わせ。空の場合は `transfers` をもとに自動生成 |
| `isPass` | boolean | 通過駅フラグ |
| `sectionTime` | string | 次駅までの走行時間（秒。7.53節）。駅追加時のデフォルト値は `"60"` |
| `stopTime` | string | 停車時間（秒。7.53節）。駅追加時のデフォルト値は `"20"` |
| `lineId` | string | この駅以降の区間路線ID |
| `operationId` | string | この駅以降の区間運用ID（`operationDict` のキー）。空文字のときはフォールバック運用を使用。駅追加時のデフォルト値は、1つ前の駅があればその駅の `operationId` を引き継ぎ、なければ `"0"` |
| `coordinate` | `[number\|null, number\|null]` | 緯度・経度（GPS連動用） |
| `transferText` / `transferTextEng` | string | 乗換案内テキスト（`:アイコンキー:` 記法対応） |
| `doorSide` | `'left'\|'right'` | 開くドアの方向 |
| `transferCountLineP` | string | ホーム乗換案内の行ごと表示数 |
| `otherLineInd` | string | 向かいホーム列車の路線（空文字＝なし、`t`＋番号＝乗換案内の路線、それ以外＝路線一覧のキー。7.76節） |
| `otherCarNum` | string | 向かいホーム列車の両数（0 は自列車と同じ両数） |
| `otherLeftSlotInd` | string | 向かいホーム列車の左端スロット（自列車の1両ぶんが1スロット、自列車の左端が 0。7.76節） |

#### `0_metadata` — 設定データのバージョン情報
| フィールド | 型 | 説明 |
|---|---|---|
| `version` | string | 設定データを保存したアプリのバージョンの数字（例: `0.1.0`。7.39節） |

#### `transferItemType` — 乗換路線エントリ
| フィールド | 型 | 説明 |
|---|---|---|
| `line` | `transferLineType` | 乗換路線情報（路線アイコン・名称を直接保持） |
| `station` | `transferStationType` | 乗換駅情報 |

#### `transferLineType` — 乗換路線情報
| フィールド | 型 | 説明 |
|---|---|---|
| `lineIconKey` | string[] | 路線アイコンの `iconDict` キーの配列。複数アイコンを順番に保持する。旧形式（文字列）は読み込み時に1要素配列に自動変換する |
| `name` | string | 路線名（日本語） |
| `kana` | string | 路線名（かな） |
| `eng` | string | 路線名（英語） |

#### `transferStationType` — 乗換駅情報
| フィールド | 型 | 説明 |
|---|---|---|
| `isDraw` | boolean | 駅描画フラグ（true のとき乗換一覧に駅名等を描画） |
| `type` | string | 駅アイコンの種類（プリセットキー） |
| `symbol` | string | 路線記号文字（例: `TY`） |
| `color` | string | 路線カラー（HEX） |
| `number` | string | 乗換駅の駅番号（例: `01`） |
| `name` | string | 乗換駅名（日本語） |
| `eng` | string | 乗換駅名（英語） |

#### `lineType` — 路線定義
| フィールド | 型 | 説明 |
|---|---|---|
| `lineIconKey` | string | 路線アイコンの `iconDict` キー |
| `name` / `kana` / `eng` | string | 路線名（日本語・かな・英語） |
| `color` | string | 路線カラー（HEX） |
| `symbol` | string | 路線記号テキスト（例: `TY`） |
| `numIconPresetKey` | string | 駅アイコンの種類（プリセットキー。例: `N_tokyu`） |

#### `iconParamsType` — アイコンパラメータ（プリセット型）
| フィールド | 型 | 説明 |
|---|---|---|
| `presetType` | string | プリセット種別キー（例: `I_tokyu`） |
| `color` | string | 路線カラー（HEX） |
| `symbol` | string | 路線記号文字（例: `TY`） |

`iconDict` の値は `string`（base64 data URI）または `iconParamsType` の2種類。

#### `dispConfigType` — 表示設定
| フィールド | 型 | 説明 |
|---|---|---|
| `pageDispList` | `pageDispListType` | 走行状態ごとのページリスト（`{ [pageState]: pageObjType[] }`） |
| `langIdList` | `langIdEntryType[]` | 言語ローテーション設定リスト（順番に切り替え） |
| `isPageAuto` | boolean | `true`: タイマーによる自動ページ切換え / `false`: ユーザー操作による手動切換え。デフォルト `true` |

#### `pageDispListType` — ページ表示リスト
キー: `pageState`（0〜5）、値: `pageObjType[]`。各走行状態のページ表示順リストを保持する。

#### `pageObjType` — ページ表示エントリ
| フィールド | 型 | 説明 |
|---|---|---|
| `pageName` | string | ページファイル名。選択肢: `defaultLine1SVG.svg` / `defaultLine2SVG.svg` / `overLine1SVG.svg` / `overLine2SVG.svg`（7.86節。それより前は `defaultLineSVG.svg` / `overLineSVG.svg`） / `transfers.svg` / `platform.svg` / `trainTypeChange.svg` / `infoMessage.svg` |
| `langCount` | number | このページを表示している間に言語を切り替える回数。この回数ぶん切り替わり、最後の切替アニメーションが終わったときに次のページへ進む（7.85節）。初期値 5。7.85節より前は `dispTime`（表示時間 ms）だった |
| `type` | number | 表示条件（0: 無条件 / 1: 乗換あり / 2: 次運用あり / 3: メッセージあり）|

#### `pageType=2`「次運用あり」の判定ロジック

`_buildConditionData()` が返す `hasNextOperation: boolean` で判定する。

**判定手順:**

1. 現在の運用の「参照駅インデックス」を決定する
   - `posState=0,1`（走行中・直前）: `prevInd = max(0, currentStationInd - 1)` の駅
   - `posState=2`（停車中）: `currentStationInd` の駅
2. 参照駅の `operationId`（= `currentOpId`）を取得する
3. 参照駅より後の駅を順番に走査し、`operationId !== currentOpId` となる最初の駅（= 種別変更駅）を探す
4. 種別変更駅が見つかった場合、その `operationId` で `operationDict` を参照して次の運用を取得する
5. 次の運用が存在し、かつ現在の運用と `trainType` または `trainTypeEng` のいずれかが異なれば `hasNextOperation = true`
   - 両方が空文字の場合は「同じ」として扱う（`"" !== ""` は false のため自然に処理される）

#### `pageType=3`「メッセージあり」の判定ロジック

`_buildConditionData()` が返す `hasMessage: boolean` で判定する。

**判定条件:** `settings.message?.text` が空文字でない場合に `true`

#### `infoMessage.svg` 複数ページ対応

メッセージが長い場合、コントローラ側で複数ページに分割して順番に表示する。

**定数（ProgressController.js にハードコード）:**

| 定数 | 説明 |
|---|---|
| `INFO_MSG_MAX_LINE_NUM` | 1 ページに表示できる最大行数 |
| `INFO_MSG_MAX_CHAR_NUM` | 1 行の最大文字数（これを超えると次の行に折り返す） |

**ページ分割アルゴリズム（`_buildInfoMsgPages()`）:**

```
message.text を \n で分割 → paragraphs[]
各 paragraph を MAX_CHAR_NUM 文字ごとに折り返す → allLines[]
allLines を MAX_LINE_NUM 行ごとに区切る → pages[]（各要素は \n 結合済みのテキスト）
```

**`conditionData` への追加フィールド:**

| フィールド | 型 | 説明 |
|---|---|---|
| `infoMsgTotalPage` | number | メッセージの総ページ数（1以上。メッセージなしのときも 1） |

**`drawParams` への追加フィールド:**

| フィールド | 型 | 説明 |
|---|---|---|
| `pages.nowPage` | number | 現在表示中のページ番号（1-indexed） |
| `pages.totalPage` | number | 総ページ数 |
| `message.text` | string | 現在ページのテキスト（\n 結合済み） |

**PageController の infoMessage 特別処理（案B）:**

`infoMessage.svg` 表示中に `pageRotate(conditionData)` が呼ばれたとき:

```
if currentPage === 'infoMessage.svg':
    if _infoMsgNowPage < conditionData.infoMsgTotalPage - 1:
        _infoMsgNowPage++          // 次サブページへ（pageDispList は進めない）
        _startTimer()
        return
    _infoMsgNowPage = 0            // 全サブページ完了: リセット

// 通常の次ページへ進む
_currentIndex = (_currentIndex + 1) % _currentList.length
...
```

`setPageState()` 呼び出し時（駅・状態移動）は `_infoMsgNowPage = 0` にリセットする。

**Controller.getDrawParams() の変更:**

`_pageController.getParams()` から `infoMsgNowPage`（0-indexed）を取得し、`progressController.getParams(infoMsgNowPage)` に渡す。ProgressController はこれを使って当該ページのテキストを `message.text` に格納し `pages` フィールドを生成する。

#### ページ設定デフォルト値（`initDispConfigObject`）

| pageState | ページ名 | langCount | type | 追加位置 |
|---|---|---|---|---|
| 1（走行） | `trainTypeChange.svg` | 5 | 2 | `defaultLineSVG.svg` の次 |
| 1（走行） | `infoMessage.svg` | 5 | 3 | `transfers.svg` の次 |
| 3（停車） | `trainTypeChange.svg` | 5 | 2 | `platform.svg` の次 |
| 3（停車） | `infoMessage.svg` | 5 | 3 | `trainTypeChange.svg` の次 |

#### `pageState` — 走行状態
| 値 | 意味 | 条件 |
|---|---|---|
| 0 | 始発停車 | posState=2, runState=1, isTerminal=false, isStart=true |
| 1 | 走行 | posState=0, runState=0, isTerminal=false, isStart=false |
| 2 | 直前 | posState=1, runState=0, isTerminal=false, isStart=false |
| 3 | 停車 | posState=2, runState=1, isTerminal=false, isStart=false |
| 4 | 通過 | posState=2, runState=0, isTerminal=false, isStart=false |
| 5 | 終点停車 | posState=2, runState=1, isTerminal=true, isStart=false |
| -1 | 無効 | 上記のいずれにも該当しない（本来取りえない） |

#### `langIdEntryType` — 言語表示エントリ
| フィールド | 型 | 説明 |
|---|---|---|
| `langId` | number | 言語ID（0: 日本語, 1: ひらがな, 2: 英語） |
| `displayTime` | number | この言語を表示し続ける時間（ms） |
| `transTime` | number | 次言語への切り替えアニメーション時間（ms） |
| `gapTime` | number | アニメーション後の待機時間（ms） |

---

## 4. コンポーネント構成

### 4.1 コンポーネント図

```mermaid
graph TD
    Page["page.tsx\n(ルートページ)"]
    Header["Header\nタイトル表示"]
    Editor["Editor\n◀ settingType state 保持・アコーディオン管理 ▶"]
    DisplayToolbar["DisplayToolbar\n表示ボタン（sticky）"]
    EditorHead["EditorHead\nファイル操作・全体設定"]
    OperationForm["OperationForm\n運用設定フォーム"]
    MessageForm["MessageForm\nメッセージ設定フォーム"]
    StationList["StationList\n駅一覧テーブル"]
    LineList["LineList\n路線一覧テーブル"]
    IconList["IconList\nアイコン一覧テーブル"]
    DispConfig["DispConfig\n表示設定（言語ローテーション）"]
    GenericItemList["GenericItemList\n汎用テーブル（行選択）"]
    StationParamSetter["StationParamSetter\n選択駅の詳細設定（セクション切り替え式）"]
    MapComponent["MapComponent\nGoogle Mapsで座標設定"]

    Page --> Header
    Page --> Editor
    Editor --> DisplayToolbar
    Editor --> EditorHead
    Editor --> OperationForm
    Editor --> MessageForm
    Editor --> StationList
    Editor --> LineList
    Editor --> IconList
    Editor --> DispConfig
    TransferLinePopup["TransferLinePopup\n接続路線追加ポップアップ"]

    StationList --> GenericItemList
    LineList --> GenericItemList
    IconList --> GenericItemList
    StationList --> StationParamSetter
    StationList --> MapComponent
    StationParamSetter --> TransferLinePopup
    TransferLinePopup --> GenericItemList
    LineAddPopup["LineAddPopup\n路線追加ポップアップ"]
    StationParamSetter --> LineAddPopup
```

### 4.2 サイドバーナビゲーション

`Editor` 内の各セクション（ファイル操作・駅設定・運用設定・メッセージ設定・路線登録・アイコン登録・表示設定）は、画面左端の**サイドバー**に大項目として一覧表示し、選択した1項目のみをメインエリアに表示する形式とする（アコーディオン形式は廃止）。

#### 動作仕様

- `activeSectionId: string` state で選択中のセクションを管理する（排他選択、常に1つだけ選択される）
- 初期値は `"station"`（駅設定）
- サイドバー項目（`.editor-sidebar-item`）をクリックすると `activeSectionId` を更新する
- メインエリア（`.editor-content`）には `activeSectionId` に対応するセクションのコンポーネントのみを描画する（他のセクションはマウントしない）
- 選択中の項目は `.editor-sidebar-item--active` クラスでハイライトする
- 幅の狭い画面（モバイル等）でも、横タブ等への切り替えは行わず、幅を詰めた縦サイドバーのまま表示する
- サイドバーの横幅は狭くし、各項目は**アイコンを上、キャプション（小さい文字）を下**に縦に並べる形式で表示する（テキストのみの横並びラベルは廃止）
- `.editor-sidebar` の上端は `.editor-content`（編集画面）の上端と揃える（`.editor-layout` の `align-items: flex-start` による通常のフロー配置のみとし、`position: sticky` のような固定高さの推測値に依存するオフセットは使わない）

#### セクション一覧

| `activeSectionId` | 表示名 | アイコン | 内容コンポーネント |
|---|---|---|---|
| `file` | ファイル | `IconFileOps`（フォルダ） | `EditorHead` |
| `station` | 駅 | `IconStation`（電車正面） | `StationList` |
| `operation` | 運用 | `IconOperation`（旗） | `OperationForm` |
| `message` | メッセージ | `IconMessage`（吹き出し） | `MessageForm` |
| `dispConfig` | ページ・言語 | `IconDisplay`（モニター） | `DispConfig` |
| `icon` | アイコン | `IconShapes`（円と三角形） | `IconList` |
| `line` | 路線 | `IconLineReg`（駅2つを結ぶ線） | `LineList` |

アイコンは `app/components/SvgIcons.tsx` に既存の矢印・プラス・ゴミ箱アイコンと同じ方式（`viewBox="0 0 16 16"`、`fill="currentColor"`、塗りのみでくり抜きなし）で追加する。

#### 実装方針

- `Editor.tsx` 内に `sections: { id: string, title: string, icon: React.FC, element: React.ReactNode }[]` を定義し、サイドバーの一覧描画とメインエリアの描画の両方をこの配列から行う
- サイドバー項目は `<button>` 内にアイコンコンポーネントとキャプション `<span>` を縦に並べて配置する
- 旧 `AccordionSection` コンポーネント（`app/components/AccordionSection.tsx`）は本構成では使用しないため削除する
- 各子コンポーネント（`EditorHead` など）の内部 `<h2>` 見出しは引き続き不要（メインエリア側で選択中セクションのタイトルを見出しとして表示する）

#### CSS クラス

| クラス | 役割 |
|--------|------|
| `.editor-layout` | サイドバーとメインエリアを横並びにするコンテナ（旧 `.editor-container` を置き換え） |
| `.editor-sidebar` | 左端の縦サイドバー（狭い固定幅） |
| `.editor-sidebar-item` | サイドバーの各項目ボタン（`flex-direction: column` でアイコン・キャプションを縦並び） |
| `.editor-sidebar-item-icon` | アイコン表示領域 |
| `.editor-sidebar-item-caption` | アイコン下の小さいキャプション文字 |
| `.editor-sidebar-item--active` | 選択中の項目のハイライト |
| `.editor-content` | 選択中セクションを表示するメインエリア |
| `.editor-content-title` | メインエリア上部に表示する選択中セクションの見出し |

### 4.4 表示ツールバー（sticky ツールバー）

> 7.28節で表示ツールバーは廃止し、「表示」ボタンはヘッダー（タイトルの右）へ移した。以下は廃止前の仕様。

`Editor` コンポーネント内に sticky ツールバーを設け、ヘッダー直下に固定表示する。

- `position: sticky; top: [ヘッダー高さ]; z-index: 99` で画面スクロールに追従する
- **「表示」ボタン**（`btn-primary`）のみを配置する
- 表示タイプセレクタは `EditorHead` の元の位置に残す
- `displayType` state は `EditorHead` で引き続き管理する
- `openDisplay` 関数を `EditorHead` から `Editor` へ移動し、`displayType` を props で受け取る
  - または `EditorHead` が `openDisplay` コールバックを受け取り、ボタンだけ外に切り出す方式でも可
- `EditorHead` の `form-row` から「表示を開く」ボタンのみを撤去する

| 要素 | 詳細 |
|------|------|
| 表示ボタン | `btn-primary`、テキスト「表示」、クリックで `openDisplay()` を呼ぶ |

CSS クラス: `.display-toolbar`

### 4.5 `GenericItemList` — 汎用テーブルコンポーネント

`StationList`・`LineList`・`IconList` で共通している「テーブル描画＋行選択のハイライト」ロジックを一箇所に集約した汎用コンポーネント。

#### 型定義

```typescript
// カラム定義
type ColumnDef<T> = {
    header: React.ReactNode                     // <th> ヘッダー内容（文字列または <br/> を含むJSXなど）
    cell: (row: T, key: string) => React.ReactNode  // セル内容の描画関数
    isSelector?: boolean  // true のとき <th> として描画しクリックで行選択
    cellStyle?: (row: T, key: string) => React.CSSProperties  // <td> 自体に適用するスタイル
    headerWidth?: string  // ヘッダーが確保する幅を固定する（後述「ヘッダー幅の固定」参照）
    collapsible?: boolean
    defaultCollapsed?: boolean
    // セルクリック時のコールバック（isSelector以外の列で使用可能）。
    // 行データ・キー・クリックイベントを受け取る。指定した列はマウスホバー時にカーソルがポインタになる
    onClick?: (row: T, key: string, event: React.MouseEvent<HTMLElement>) => void
}

// カラムグループ定義（後述「カラムグループ」参照）
type ColumnGroup<T> = {
    groupHeader: React.ReactNode   // グループ見出し（ヘッダー1行目にcolspanで表示）
    collapsible?: boolean          // true のときグループ見出しクリックで子列をまとめて折りたたみ可能にする
    defaultCollapsed?: boolean     // true のとき初期状態で折りたたまれた状態にする
    columns: ColumnDef<T>[]        // グループに含める子カラム定義（子カラム自体は個別に折りたたみできない）
}

// Props
type GenericItemListProps<T> = {
    columns: (ColumnDef<T> | ColumnGroup<T>)[]
    rows: { key: string; data: T }[]    // 表示データ（key で行を識別）
    selectedKeys: string[]
    onRowClick: (key: string) => void   // 行クリック時のコールバック
    tableId?: string
    containerId?: string
    rangeStartKey?: string
}
```

#### カラムグループ（`ColumnGroup`）

複数の `ColumnDef` を1つの折りたたみ可能な見出しの下にまとめて表示するための機能。例えば `StationList` の「駅名かな」「駅名英語」を「駅名多言語」という1つの見出しの下にまとめ、見出しクリックで両方をまとめて折りたためるようにする場合に使う。

- `columns` 配列には `ColumnDef<T>` と `ColumnGroup<T>` を混在させてよい
- **`columns` に `ColumnGroup` が1つ以上含まれる場合のみ**、ヘッダーを2行構成（`<thead>` 内に2つの `<tr>`）にする。`ColumnGroup` を含まないテーブル（`LineList`・`IconList` など）は従来通り1行のみのヘッダーのままとし、見た目は変えない
- グループは `groupHeader` を `colSpan={columns.length}` で子カラムの数だけ横に広げて1行目に表示し、2行目に子カラムのヘッダーを並べる（`collapsible` の場合はクリックで折りたたみ可能。`.section-header` と同様、折りたたみ中は × の代わりに `▶` を付けた縦書き表示にし、`rowSpan={2}` で2行分の高さをまるごと占める。グループは入れ子構造のため、展開時は1行目・2行目に分かれて表示され、通常列とは異なり分割線が入ることがある）
- グループが折りたたまれている場合、本文側（`<tbody>`）もグループの子カラム全体を幅ゼロの1つの `<td>` に置き換える（既存の単一列折りたたみと同じ見た目）。展開中は子カラムをそれぞれ通常のセルとして描画する（`isSelector`・`onClick` など、通常の `ColumnDef` の描画規則がそのまま適用される）

##### 折りたたみ中のセルの斜線

折りたたまれている列・グループの本文側（`<tbody>`）のセルには、**全ての行に斜線を1本引く**（内容が隠れていることを示すため）。

- `background-image` に `linear-gradient` を指定し、左下から右上へ向かう1pxの斜線（`var(--border)` 色）を描画する。線以外の部分は透明にし、CSS側で指定されているセルの背景色（`#stationsTable td { background: var(--bg-base); }` など）や行ホバー・選択時の背景色をそのまま活かす
- `background-image` は longhand のインラインスタイルとして指定するため、CSS側の `background` ショートハンド（行ホバー時の `tr:hover td` など）に上書きされず、斜線は常に表示される
- ヘッダー側（折りたたみ中の縦書きラベルのセル）には斜線を引かない
- 子カラム自体には `collapsible`・`defaultCollapsed` を設定しない（個別の折りたたみは行わない。グループ単位でのみ折りたたむ）

#### 折りたたみ中の縦書きヘッダーの高さ

列（または列グループ）を折りたたんだときの縦書き見出し（`writing-mode: vertical-rl`）は、**▶ を含めて3文字ごとに `<br/>` で改行**を入れる（`renderCollapsedLabel` 関数）。これにより、見出しの文字数に関わらず縦書きテキストの高さは常に「3文字分」に収まり（4文字目以降は折り返して横方向に新しい列として広がる）、自動折り返し（`white-space`/`max-height` によるブラウザ依存の折り返し）には依存しない。

#### ヘッダー2行分の固定高さ・入れ子でない列の表示

`columns` に `ColumnGroup` が1つ以上含まれる場合、ヘッダー2行分（`<thead>` 内の2つの `<tr>`）の合計高さを、常に一定の固定値（`GROUPED_HEADER_HEIGHT` ＝ `4.4em`）にする。この値は元々「おおよそ4文字分」の縦書きテキストに合わせて決めた概算値だが、折りたたみ時の改行文字数（3文字／回）とは独立した定数であり、折り返し文字数を変更しても連動して変わるものではない。

**判明した問題**: 当初は `rowSpan={2}` のセルに `height: GROUPED_HEADER_HEIGHT` を指定する方式を試みたが、Chrome実機で計測したところ、2行とも `rowSpan` のみに頼っている状態（= どの列・グループも1行目・2行目を直接占めるセルを持たない状態。全列が折りたたまれている場合に発生）では、`rowSpan` セルの高さが1行目・2行目にどう配分されるかはブラウザ任せで信頼できず（実測で合計高さが指定値の `4.4em` 相当に届かず、1行目が0pxになる例を確認）、展開時との高さが一致しなかった。このため、**入れ子でない通常列・折りたたみ中の列も、2行目に直接のセル（＝`rowSpan` に頼らないセル）を必ず持たせる**ことで、1行目・2行目それぞれの高さをブラウザの配分任せにせず固定する方式に変更した。

- `GROUPED_HEADER_ROW_HEIGHT`（`GROUPED_HEADER_HEIGHT` の半分、`2.2em`）を1行あたりの固定高さとする
- **折りたたみ中の列・グループ**: 従来通り `rowSpan={2}`、`height: GROUPED_HEADER_HEIGHT` の縦書きセル1つで描画する（他の列が2行ともそれぞれ直接のセルで `GROUPED_HEADER_ROW_HEIGHT` を確保しているため、`rowSpan` セルも安定して2行分＝`GROUPED_HEADER_HEIGHT` の高さになる）
- **入れ子でない通常列（折りたたまれていない状態）**: `rowSpan` は使わず、1行目・2行目それぞれに実セルを描画する
  - 1行目の `<th>`: `height: GROUPED_HEADER_ROW_HEIGHT`、`position: relative`、`padding: 0`、`border-bottom: none`（2行目との間の分割線を非表示にする）。内部に `position: absolute; top: 0; height: GROUPED_HEADER_HEIGHT;` の `div` を配置し、`display: flex; align-items: center; justify-content: center;` で見出しテキストを描画する。この `div` は1行目の高さ（`GROUPED_HEADER_ROW_HEIGHT`）を超えて2行目の領域までオーバーフローして描画されるため、見出しテキストはヘッダー2行分（`GROUPED_HEADER_HEIGHT`）の縦方向中央に配置される
    - **判明した問題**: `<th>` 自身に `padding` を指定しない場合、各テーブルのCSS（`td, th { padding: 7px 12px; }`）由来のデフォルトの `padding`（左右12pxずつ）が適用される。一方、列の幅を確保している `widthSpacerStyle` 自身にも左右12pxずつの `padding` があるため、`<th>` 自身の `padding` と合わせて**左右の余白が二重**になり（合計で左右12px×2＝48px）、入れ子グループの子カラム（`<th>` 自身は `padding: 0` で、余白は `widthSpacerStyle` の左右12px×1＝24pxのみ）よりヘッダーが不必要に広くなっていた（Chrome実機で、同じ2文字の見出しでも `<th>` の幅が約71px対約48pxと大きく異なることを計測して確認）
    - 対策として、`<th>` 自身にも `padding: 0` を指定し、余白を `widthSpacerStyle` 側の左右12pxずつのみに統一する（入れ子グループの子カラムと同じ余白幅になる）
  - 2行目の `<th>`: `height: GROUPED_HEADER_ROW_HEIGHT`、`background: transparent`。内容は空（見えないプレースホルダー）。背景を透明にすることで、1行目からオーバーフローしてきた見出しテキストが隠れないようにする。`border-bottom` は上書きせず、他の列・グループと同様に各テーブルのCSS（`#stationsTable th { border-bottom: 1px solid var(--border); }` 等）由来のデフォルトの境界線をそのまま表示する（この2行目がヘッダーの実際の最下段にあたるため、ここで境界線を消すとヘッダー全体の下側境界線が入れ子でない列だけ欠けてしまう）
  - これにより、入れ子でない列は**常に2行それぞれに直接のセルを持つ**ため、`columns` 内の他の列・グループの状態（折りたたみ・展開）に関わらず、2行目の高さが不安定になることはない
  - **判明した問題**: `<th>` 自身の背景色（`#stationsTable th { background: var(--bg-overlay); }` 等、各テーブルのCSSで指定）は1行目の `<th>` 自身の実際のボックス（`GROUPED_HEADER_ROW_HEIGHT` 分のみ）にしか適用されない。2行目のプレースホルダーは `background: transparent` のため、入れ子でない列は見出し全体の**上半分にしか背景色が描画されない**不具合が生じていた（Chrome実機の `getComputedStyle` で、1行目 `background-color: rgb(28, 33, 40)`（＝ `--bg-overlay`）、2行目 `rgba(0, 0, 0, 0)` と計測して確認）
    - 対策として、1行目の見出しテキスト用の `div`（`position: absolute; height: GROUPED_HEADER_HEIGHT;`）に `backgroundColor: 'var(--bg-overlay)'` を指定し、背景の描画もテキストと同じ「2行分の高さを持つ絶対配置要素」に委ねる。`position: absolute` の要素は1行目の `<th>` 自身の高さ（サイジング）には寄与しないため、2行目の領域まで背景色を拡張してもレイアウト（各行の固定高さ）には影響しない。2行目のプレースホルダーは `background: transparent` のままとする（1行目からオーバーフローして描画される背景色付き `div` が、2行目の静的コンテンツより手前（上）にペイントされるため、透明な2行目セルを通して正しく見える）
- **グループ自身（展開時）**: 1行目の `colSpan` 見出し・2行目の子カラム見出しのどちらにも `height: GROUPED_HEADER_ROW_HEIGHT` を明示する
  - **判明した問題**: 高さ指定なしだと、見出しテキストが通常のフロー（`padding` 込み）で描画されるため自然な高さが `GROUPED_HEADER_ROW_HEIGHT` を超えてしまい、入れ子でない列（`position: absolute` で高さに影響しない）より行全体が高くなっていた（Chrome実機で、折りたたみ時48px・展開時64pxと不一致を計測）
  - 入れ子でない列と同様、`position: relative` の `<th>`（`padding: 0`）の内部に `position: absolute; height: GROUPED_HEADER_ROW_HEIGHT;` の `div` を配置し、見出しテキストはそちらに描画する（幅の確保については次項）

##### `position: absolute` にしたことによる幅崩れとその対策

見出しテキストを `position: absolute` の `div` に移したことで、そのテキストは `<th>` 自身の**幅**のサイジングに寄与しなくなる（本文側にデータがない状態のテーブルでは、列が幅ゼロに潰れる不具合が発生した）。

- **判明した問題1（検討のみ、不採用）**: 当初は、見た目に影響しない非表示テキスト（`visibility: hidden` の `<span>`、幅確保用スペーサー）を `<th>` 内の通常のフローに別途描画し、そのテキストで幅だけを確保する方式を検討したが、以下の問題が判明したため不採用とした
  - `visibility: hidden` の要素も通常のフローとして高さに影響する。特に「次駅までの所要時間」列のように見出しに `<br/>` を含む場合、スペーサーも2行分になり高さへの影響が大きくなる。`maxHeight: 0` と `overflow: hidden` で抑えようとしたが、`max-height` は `display: inline`（`<span>` のデフォルト）の要素には効かない（CSS仕様上、非置換インライン要素に `height`/`max-height`/`min-height` は適用されない）ため、`display: inline-block` を追加してようやく `max-height: 0` が効くようにできた
  - それでもなお、Chrome実機で計測したところ1行目の高さが2行目よりわずかに高くなり、入れ子ヘッダーが下にはみ出す不具合が解消しなかった。スペーサー自身の `getBoundingClientRect()` の高さがすでに0になっている状態でも、`display: none` でスペーサーを完全に取り除くと高さが正しい値（1行目・2行目とも同じ値）に揃うことを確認した。これは、インラインレベルの要素がフォントメトリクスに基づく行ボックスの高さ（いわゆる "strut"）に影響を与えるためで、要素自身の計測高さが0であっても親の行の高さを押し上げてしまう
- **判明した問題2**: 上記のstrut問題を避けるため、一旦は本文側のテキストでサイジングする方式自体を諦め、`<th>` に直接固定の `minWidth`（`nestedHeaderCellStyle` ＝ `{ minWidth: '4em' }`）だけを指定する方式に変更した。これで高さの不具合は解消したが、見出しテキストが4文字分より長い列（例: 「ナンバリング乗換路線」等）で、列の実際の幅が見出しテキストの幅に対して不足し、テキストが列の外へはみ出て表示される不具合が新たに発生した
- **最終的な対策**: 幅確保用スペーサーを**`display: block`** で描画する方式に変更した（`widthSpacerStyle`）。`visibility: hidden`、`whiteSpace: nowrap`、`height: 0`、`overflow: hidden` を指定し、実際の見出しテキストをそのままスペーサーの内容として描画する。ブロックレベルボックスはインライン行ボックスに一切参加しないため、`display: inline-block` 版で問題になったフォントメトリクス由来のstrutが原理的に発生せず、`height: 0` の指定がそのまま親の高さに反映される（Chrome実機で、スペーサー追加後も1行目・2行目の高さが変化しないことを確認済み）。一方で `white-space: nowrap` により、スペーサーの内容的な幅（≒ 見出しテキストの自然な幅）はそのまま `<th>` 自身の幅サイジングに反映されるため、見出しテキストがどんな長さでも列の幅がそれに追従し、はみ出さなくなる。`nestedHeaderCellStyle` の固定 `minWidth: '4em'` は、本文側・スペーサー側のどちらも幅を決定できない空のテーブルに対する保険として、`widthSpacerStyle` と併用で残す

##### ヘッダー幅の固定（`headerWidth`）

通常、列の幅は上記の `widthSpacerStyle`（見出しテキストの自然な幅＋左右12pxずつの余白）と `nestedHeaderCellStyle` の `minWidth: 4em` の大きい方を下限として決まる。しかし、本文のセルがテキストではなく細い図形のみで構成される列（運用列・路線列の縦線表示など）では、この既定の下限では必要以上に列が広くなる。

`ColumnDef.headerWidth` に CSS の長さ（例: `'32px'`）を指定した列は、その値をヘッダーが確保する幅として固定する。

- `<th>` に `width` と `minWidth` の両方として適用する（`minWidth` も上書きすることで、既定の `minWidth: 4em` の下限を外す）
- その列の `widthSpacerStyle` の左右 `padding` を `0` にする（指定した幅がそのまま列幅になるようにするため。見出しテキスト自体の幅より小さい値を指定した場合は、テキストの幅が下限になる）
- 省略した列は従来どおりの幅決定ルールのまま（見た目は変わらない）

#### 列境界の縦線

`GenericItemList` を使う各テーブル（`#stationsTable` / `#linesTable` / `#iconTable`）の CSS に、列と列の境目を示す縦の境界線を追加する。ヘッダー（`thead`）・本文（`tbody`）の両方が対象。

- 各テーブルの `td`、`th` セレクタに `border-right: 1px solid var(--border)` を追加する
- `table { border-collapse: collapse; }` が既に指定されているため、隣接するセルの境界線は1本に結合されて描画される
- `:first-child { border-left: none; }` は既存のCSSに用意済み（テーブル左端の二重線を防ぐため）
- **`:last-child { border-right: none; }` は使わない**: ヘッダーが2行構成の場合、2行目には折りたたみ中の列のセルが存在しない（`rowSpan` で1行目が2行分を占めるため）ので、`:last-child` が実際の右端列とは別の列（例: 「座標」グループが折りたたまれているときの「次駅までの所要時間」のプレースホルダー）に一致してしまい、本来必要な縦線が消える。また `#stationsTableContainer` は縦スクロールバーの分だけテーブルの右端がコンテナの枠線から離れるため、右端の縦線が二重になる問題は実際には起きない
- 入れ子ヘッダーの1行目（`colSpan` の `<th>`、例: 「駅名多言語」グループ見出し）は、2列分の幅をまとめた1つのセルであるため、`border-right` だけではその右端（グループ全体の境界）にしか縦線が引けず、内部の子カラム（「駅名かな」「駅名英語」）同士の境目には表示されない。これは意図的な仕様とする（1行目は1つの見出しとしてまとまって見せるため、内部の境目を示す線は1行目には引かない）
  - 2行目は子カラムごとに実セル（`<th>`）が分かれているため、そちらには通常の `border-right`（本節冒頭のルール）がそのまま適用され、子カラム間の縦線が表示される
  - **判明した問題（検討のみ、不採用）**: 一時期、2行目の子カラムの実セル自身の右端を基準に、`position: absolute` の縦線用 `div` を1行目の領域まで伸ばして描画する方式を試みたが、「2行目にも1行目にも線が表示される」仕様自体が過剰であることが判明し、不採用とした（この方式ではさらに、`position: absolute` の `right` オフセットが `<th>` の**パディング境界**を基準に計算されるため、新たに追加した `border-right: 1px solid` の分だけ本来の境界線より内側にずれて描画される不具合もあった）

#### データの正規化

配列・辞書どちらのデータも `rows: { key: string; data: T }[]` 形式に変換して渡す。

| 元データ | 変換例 |
|----------|--------|
| `stationList[]` | `stationList.map((s, i) => ({ key: String(i), data: s }))` |
| `lineDict{}` | `Object.entries(lineDict).map(([k, v]) => ({ key: k, data: v }))` |
| `iconDict{}` | `Object.entries(iconDict).map(([k, v]) => ({ key: k, data: v }))` |

#### 描画規則

- `isSelector: true` のカラムは `<th>` として描画し、クリックで `onRowClick(key)` を呼ぶ
- `selectedKeys` に含まれる行の `isSelector` セルに `className="selected"` を付与
- `isSelector: false` または未指定のカラムは `<td>` として描画

#### 各コンポーネントの責務（変更なし）

`GenericItemList` はテーブルの描画と行選択通知のみを担い、以下は各コンポーネントが引き続き担当する：

- `selectedKeys` の管理（単一選択 / 複数選択は各コンポーネントで実装）
- 追加・削除・編集・並び替え操作
- `ColumnDef.cell` 関数によるカスタムセル描画（アイコン表示、カラーセルなど）
- 追加フォーム・詳細設定パネルの表示

### 4.6 `LineIconPickerPopup` — 路線アイコン選択ポップアップ群

`LineList` の路線編集フォームおよび `StationParamSetter` の接続路線追加ポップアップ内フォームの「路線アイコン」欄から呼び出す、2 つの独立したポップアップコンポーネント。

#### 路線アイコン欄の表示仕様

`LineList` の路線編集フォームおよび接続路線追加ポップアップ「新規追加」タブの「路線アイコン」欄は、テキスト入力ではなくアイコンプレビューで表示する。

- **レイアウト（横並び）**: `路線アイコン` ラベル → アイコン画像エリア → `新規追加` ボタン → `リストから選択` ボタン
- アイコン画像エリア: 現在 `lineIconKey` に設定されているアイコンを `iconDict` から引いて描画する
  - `string`（base64）の場合: `<img>` で表示（30×30px）
  - `iconParamsType` の場合: `createNumIconFromPreset` で SVG を描画（30×30px）
  - 未設定・該当なしの場合: 空のプレースホルダー（最低幅 30px 程度）
- テキストボックスは廃止する

#### トリガー

路線アイコン欄の横に置いた 2 つのボタンから開く:
- **「新規追加」ボタン** → `IconNewPopup` を開く
- **「リストから選択」ボタン** → `IconListPopup` を開く

---

#### 4.6.1 `IconNewPopup` — アイコン新規追加ポップアップ

**ファイル**: `app/components/IconNewPopup.tsx`

- タイトル: `アイコン新規追加`
- サブタブ: `設定で追加` / `画像で追加`（初期値: `設定で追加`）
- **「設定で追加」サブタブ**:
  | ラベル | 内容 |
  |--------|------|
  | プリセットから登録 | `iconIndexes` をもとにした `<select>` |
  | アイコンの路線記号 | テキスト入力（例: `TY`） |
  | 路線カラー | カラーピッカー |
  - 「アイコン追加」ボタン（`btn-primary`）:
    1. `iconParamsType` オブジェクトを生成し、`iconDict` の末尾に追加（キーは既存数値キーの最大値+1）
    2. 追加したアイコンのキーを `onSelect` で親に通知してポップアップを閉じる
- **「画像で追加」サブタブ**:
  | ラベル | 内容 |
  |--------|------|
  | 画像アップロード | ファイル入力（base64 に変換して保持） |
  - 「アイコン追加」ボタン（`btn-primary`）:
    1. base64 文字列を `iconDict` の末尾に追加（キーは既存数値キーの最大値+1）
    2. 追加したアイコンのキーを `onSelect` で親に通知してポップアップを閉じる
- **フッターボタン**: `閉じる` のみ

**Props**:
| prop | 型 | 説明 |
|------|----|------|
| `setting` | `settingType` | 設定オブジェクト（`iconDict` の参照に使用） |
| `setSetting` | `Dispatch` | `iconDict` への追加時に使用 |
| `onSelect` | `(key: string) => void` | アイコン追加・決定時のコールバック（キーを返す） |
| `onClose` | `() => void` | ポップアップを閉じるコールバック |
| `isNested` | `boolean?` | `true` のとき `.modal-backdrop-top` を使用（入れ子モーダル対応） |

**内部状態**:
| state | 型 | 説明 |
|-------|----|------|
| `newTab` | `'preset' \| 'image'` | サブタブ（初期値 `'preset'`） |
| `presetType` | `string` | 設定で追加: プリセット種別 |
| `presetSymbol` | `string` | 設定で追加: 路線記号 |
| `presetColor` | `string` | 設定で追加: 路線カラー |
| `imageData` | `string` | 画像で追加: base64 画像 |

---

#### 4.6.2 `IconListPopup` — アイコンをリストから選択ポップアップ

**ファイル**: `app/components/IconListPopup.tsx`

- タイトル: `アイコンをリストから選択`
- `GenericItemList` で `iconDict` の一覧を表示（カラム: ID・アイコンプレビュー）、単一選択
- 「アイコン選択」ボタン（`btn-primary`、未選択時は `disabled`）:
  - 選択中のアイコンキーを `onSelect` で親に通知してポップアップを閉じる
- **フッターボタン**: `閉じる` のみ

**Props**:
| prop | 型 | 説明 |
|------|----|------|
| `setting` | `settingType` | 設定オブジェクト（`iconDict` の一覧表示に使用） |
| `onSelect` | `(key: string) => void` | アイコン決定時のコールバック（キーを返す） |
| `onClose` | `() => void` | ポップアップを閉じるコールバック |
| `isNested` | `boolean?` | `true` のとき `.modal-backdrop-top` を使用（入れ子モーダル対応） |

**内部状態**:
| state | 型 | 説明 |
|-------|----|------|
| `listSelectedKey` | `string` | 選択中のアイコンキー |

---

#### 呼び出し元の状態管理変更

`LineList`・`StationParamSetter` の `isIconPickerOpen: boolean` を `iconPickerMode: 'new' | 'list' | null` に置き換える。
- `null`: 非表示
- `'new'`: `IconNewPopup` を表示
- `'list'`: `IconListPopup` を表示

#### CSS

`StationParamSetter` の接続路線追加ポップアップ内から開く場合はポップアップが入れ子になるため、`isNested={true}` のとき `.modal-backdrop-top`（`z-index: 1100`）を使用する。

| クラス | 役割 |
|--------|------|
| `.modal-backdrop-top` | 最前面に表示するオーバーレイ（`z-index: 1100`） |

#### 移行方針

既存の `LineIconPickerPopup.tsx` は `IconNewPopup.tsx` と `IconListPopup.tsx` に分割し、元ファイルは削除する。

---

### 4.X `LineAddPopup` — 路線追加ポップアップ

`StationParamSetter` の「次区間路線」セレクトボックス右横に配置した **「新規追加」ボタン**（`btn-primary`）を押下すると表示されるモーダル。`LineList` の路線編集フォームと同一の入力項目（テーブルを除く）を持ち、確定すると `lineDict` に路線を追加し、選択中駅の `lineId` を新しいキーに設定する。

#### 表示トリガー

`StationParamSetter` の「次区間路線」行に「新規追加」ボタン（`btn-primary`）を追加する。クリックで `LineAddPopup` を表示する。

#### ポップアップ内容

`LineList` の路線編集フォームと同一構成（テーブルを除く）：

| フィールド | 内容 |
|-----------|------|
| 路線アイコン | アイコンプレビュー＋「新規追加」ボタン＋「リストから選択」ボタン。`IconNewPopup` / `IconListPopup` を入れ子で使用 |
| 路線名 | テキスト入力 |
| 路線名かな | テキスト入力（変更時に英語を自動生成） |
| 路線名英語 | テキスト入力 |
| 路線記号（symbol） | テキスト入力 |
| 路線カラー | カラーピッカー |
| 駅アイコンの種類 | セレクトボックス（`numberIndexes` 準拠） |

フッターに **「追加」ボタン**（`btn-primary`）と **「閉じる」ボタン** を配置する。

#### 追加ボタン押下時の動作

1. `lineDict` の既存キーの最大値 + 1 を新しいキーとして路線エントリを追加する
2. 選択中の全駅の `lineId` を新しいキーに設定する
3. `colorMode === 'auto'` の駅は `numIcon.color` / `numIcon.symbol` / `numIcon.presetKey` を新路線の値で上書きする
4. ポップアップを閉じる

#### 実装上の注意

- アイコン管理（`IconNewPopup`/`IconListPopup`）は `setting`/`setSetting` を受け取って処理する
- `lineDict` への追加と駅の `lineId` 更新は **単一の `setSetting` 呼び出し** で行い、state の二重更新を避ける
- ポップアップ内のフォームは全てローカル state で管理し、「追加」押下時に `onAdd(lineData: lineType)` コールバックで親に渡す

---

### 4.X+1 `StationParamSetter` — 次区間運用セレクト

「次区間路線」セレクトボックスの下に **「次区間運用」** セレクトボックスを追加する。

| 項目 | 内容 |
|---|---|
| ラベル | 次区間運用 |
| UI | `<select>` |
| 先頭選択肢 | `""` / `"(なし)"` — `station.operationId` に空文字を設定する |
| その後の選択肢 | `operationDict` の各エントリを運用タブのラベル（4.9節「タブラベルの生成ロジック」）と同じ形式で表示（7.49節） |
| 値 | 選択された `operationDict` のキー文字列（`station.operationId` に格納） |

---

### 4.7 `TransferLinePopup` — 接続路線追加ポップアップ

`StationParamSetter` 内の「乗換路線」欄に配置するモーダルポップアップ。

#### 乗換路線の表示・操作

「乗換路線」欄のテキストボックスを廃止し、`transfers`（`transferItemType[]`）に登録済みの路線を **`GenericItemList`** で表示・操作する。

- `transfers` の各エントリを行として表示
- **路線アイコン列** に `isSelector: true` を付与しクリックで行選択可能にする
- 路線カラーはカラムのセル背景で表示
- 選択状態は `transferSelectedIndex: number | null`（選択中のインデックス）で管理

**テーブルカラム定義**:

| カラムヘッダー | 内容 | 備考 |
|---|---|---|
| 路線アイコン | `item.line.lineIconKey` の **先頭キー** のみアイコン描画 | `isSelector: true` |
| 路線名 | `item.line.name` | |
| 駅アイコン | `station.type/symbol/number/color` で `createNumIconFromPreset` 描画、フォールバックでテキスト | 24px |
| 駅名 | `station.name` | |
| 駅名英語 | `station.eng` | |
| 駅描画 | `station.isDraw` チェックボックス | |

テーブル下部ボタン:

| ボタン | 動作 |
|--------|------|
| 上に移動 | 選択行を `transfers` 配列内で1つ上へ移動 |
| 下に移動 | 選択行を1つ下へ移動 |
| 削除 | 選択行を `transfers` から除去（`btn-danger`） |

並び替えは `listOperations.ts` の `moveArrayItemsUp` / `moveArrayItemsDown` を利用。操作結果は `stationList[].transfers` に即時反映する。

テーブル下に入力フォームを2グループ配置する。いずれも選択中エントリの編集用であり、未選択時はグレーアウト（disabled）する。

**路線情報フォーム**（テーブルと「駅アイコンの種類」の間）:

| ラベル | フィールド | 入力型 | 備考 |
|--------|-----------|--------|------|
| 路線アイコン | `item.line.lineIconKey` | アイコンリスト + 操作ボタン | 下記「複数アイコン形式」参照 |
| 路線名 | `item.line.name` | テキスト | |
| 路線名かな | `item.line.kana` | テキスト | |
| 路線名英語 | `item.line.eng` | テキスト | |

##### 路線アイコンフォームの複数アイコン形式

`lineIconKey: string[]` をそのまま配列として扱い、登録済みアイコンを **1 行横並びリスト** で表示する。

- **リスト**: ヘッダーなし・1 行・複数列。各セルはクリックで選択可能（選択中セルをハイライト）。アイコン描画は `iconDict` から引いて表示（base64 → `<img>`、プリセット型 → SVG 30×30px）
- **ボタン（リスト下）**: `新規追加` `リストから選択` `削除` `左` `右`
  - `新規追加`: `IconNewPopup` を開き、確定したキーを配列末尾に追加する
  - `リストから選択`: `IconListPopup` を開き、確定したキーを配列末尾に追加する
  - `削除`: 選択中インデックスを配列から除去する
  - `左` / `右`: 選択中インデックスの要素を配列内で入れ替えて移動する

内部状態として `selectedLineIconIndex: number | null`（選択中アイコンのインデックス）を保持する。

**テーブル・他箇所での表示**: データ作成画面の各テーブルでは `lineIconKey[0]`（先頭要素）のみ描画する。

**drawParams 抽出時の変換（ProgressController.js）**: `lineIconKey` 配列の各要素を `:key:` で囲んで結合した文字列として `lineIcon` フィールドに格納する（例: `["M","Y"]` → `":M::Y:"`）。旧形式（文字列）は後方互換として `:key:` に変換する。

**乗換駅情報フォーム**（「駅アイコンの種類」以降）:

| ラベル | フィールド | 入力型 |
|--------|-----------|--------|
| 駅アイコンの種類 | `station.type` | `<select>`（駅基本設定上部と同じ） |
| 路線カラー | `station.color` | カラーピッカー |
| 路線記号 | `station.symbol` | テキスト |
| 駅番号 | `station.number` | テキスト |
| 駅名 | `station.name` | テキスト |
| 駅名英語 | `station.eng` | テキスト |

フォームの下に **「基本設定情報を反映」ボタン** を配置する。クリックすると以下を実行する。

1. 選択中駅の `station.name` / `station.eng` を自駅の基本設定（名前・英語名）で上書きする。
2. 選択中の乗換エントリの `line.lineIconKey` の **先頭キー** が指すアイコン（`iconDict` の値）が **オブジェクト型**（`{presetType, symbol, color}`）の場合：
   - `station.color` ← アイコンオブジェクトの `color`
   - `station.symbol` ← アイコンオブジェクトの `symbol`
   - `station.type` ← アイコンオブジェクトの `presetType` が `I_*` 形式のとき `N_` + 残部（例: `I_tokyu` → `N_tokyu`）を `numberIndexes` に照合し、存在すればセット（存在しない場合は変更しない）

追加操作は下記の「接続路線を追加」ボタンで行う。テキストボックスによる直接編集は廃止。

#### トリガー

「乗換路線」表示の下にある **「接続路線を追加」ボタン** をクリックするとポップアップが開く。

#### ポップアップ内容

- **タイトル**: 接続路線を追加
- **タブ切り替え**: `新規追加` / `リストから選択`（初期値: `新規追加`）
- **「新規追加」タブ**:
  - 入力フォーム（新規路線用）:
    | ラベル | フィールド |
    |--------|-----------|
    | 路線アイコン | `lineIconKey` |
    | 路線名 | `name` |
    | 路線名かな | `kana` |
    | 路線名英語 | `eng` |
    | 路線カラー | `color` |
  - **「路線追加」ボタン（`btn-primary`）**:
    1. フォームの値で `line: { lineIconKey, name, kana, eng }` を生成し、`{ line, station: { isDraw: false, type: "", symbol: "", color: "", number: "", name: "", eng: "" } }` として、選択中の全駅の `transfers` 配列末尾に追加する
    2. ポップアップを閉じ、フォームをリセットする
- **「リストから選択」タブ**:
  - `GenericItemList` で路線一覧を表示（LineList と同じカラム定義：路線アイコン・路線名・路線カラー）
  - ボタン行: `複数選択`（`btn-toggle`）のみ
  - **「路線追加」ボタン（`btn-primary`）**:
    1. 選択中の路線キーを `lineDict` の並び順（上から）でソートして取得する
    2. 各路線キーについて `lineDict[key]` の `{ lineIconKey, name, kana, eng }` を `line` にコピーし、`{ line, station: { isDraw: false, type: "", symbol: "", color: "", number: "", name: "", eng: "" } }` として、選択中の全駅の `transfers` 配列末尾に追加する
    3. ポップアップを閉じる
- **フッターボタン**: `閉じる` のみ（追加実行はタブ内ボタンで行う）

#### 状態管理

`StationParamSetter` 内で以下の state を追加する（既存含む）：

| state | 型 | 説明 |
|-------|----|------|
| `isTransferPopupOpen` | `boolean` | ポップアップ表示フラグ |
| `popupTab` | `'new' \| 'list'` | アクティブタブ（初期値 `'new'`） |
| `transferPopupSelectedKey` | `string[]` | 「リストから選択」タブで選択中の路線キー |
| `isPopupMultiSelect` | `boolean` | リストタブの複数選択モードフラグ |
| `newLineIconKey` | `string` | 「新規追加」タブの路線アイコン入力値 |
| `newLineName` | `string` | 「新規追加」タブの路線名入力値 |
| `newLineKana` | `string` | 「新規追加」タブの路線名かな入力値 |
| `newLineEng` | `string` | 「新規追加」タブの路線名英語入力値 |
| `newLineColor` | `string` | 「新規追加」タブの路線カラー入力値（初期値 `#000000`） |

#### 入れ子アコーディオン（詳細設定）

`StationParamSetter` 内の「次区間所要時間(分)」以降の項目（次区間路線・乗換案内・乗換案内英語・ホーム乗換案内行ごと表示数・スロット関連・向側列車設定）を `AccordionSection` で包み、**デフォルト閉じ** で表示する。

- タイトル: `詳細設定`
- `defaultOpen={false}` を指定する
- 見出し行のスタイルは外側アコーディオンと統一するが、入れ子であることを示すため若干インデントを抑える（CSS は `.section-header` / `.section-body` をそのまま流用）

#### CSS

| クラス | 役割 |
|--------|------|
| `.modal-backdrop` | 画面全体を覆う半透明オーバーレイ（`position: fixed`, `z-index: 1000`） |
| `.modal-dialog` | ポップアップ本体（中央配置、最大高さ `70vh`、スクロール可能） |
| `.modal-title` | タイトル行 |
| `.modal-footer` | ボタン行（右寄せ） |

### 4.8 駅設定エリアのタブ構成

`StationList` エリア下部に表示するコンテンツを、5 つのタブで切り替える。

#### タブ一覧

| タブID | タブラベル | コンテンツ |
|--------|-----------|-----------|
| `basic` | 駅基本設定 | 駅名・かな・英語・路線記号・駅番号・路線カラー・駅アイコンの種類・下部の駅番号の表示形式・乗換路線・開くドア・次区間所要時間（次区間路線・次区間運用は 7.58節で削除し、駅一覧の路線列・運用列から設定する） |
| `defaultLine` | 詳細路線図表示 | 乗換案内（日英テキスト）・登録路線情報を反映ボタン |
| `transfersDisp` | 乗換一覧表示 | 乗換一覧の行分割指定テキストボックス・基本設定情報を反映ボタン |
| `platform` | ホーム案内表示 | ホームの編集画面（静止画・対面列車・対面列車両数・向かい側の列車のドラッグ。7.76節）・乗換一覧行分割指定 |
| `map` | 座標設定 | Google マップで駅の座標を設定する（7.51節） |

#### 駅番号連番入力

駅一覧ボタン行（「駅番号補完降順」の右隣）に「駅番号連番入力」ボタンを配置する（トグルではなく通常ボタン）。

押下するとモーダルポップアップ（`.modal-backdrop` / `.modal-dialog`）を表示する。

**ポップアップ内容**

| 要素 | 内容 |
|------|------|
| 「開始」テキストボックス | 連番の開始数値を入力する（数値として解釈；非数値の場合は何もしない） |
| 「順序」セレクトボックス | 「昇順」（デフォルト）/ 「降順」 |
| 「決定」ボタン（`btn-primary`） | 選択駅に連番を適用して閉じる |
| 「閉じる」ボタン | 何もせず閉じる |

**決定時の動作**

- 選択中の駅を `stationList` 上の位置順（上から下、インデックス昇順）に並べ替える
- 先頭駅に `開始` の値を、以降は昇順（+1）または降順（−1）でインクリメントして `numIcon.number` に書き込む
- 数値が 0〜9 の場合は `"0"` を前置して 2 桁にそろえる
- `numIcon` のその他フィールド（symbol・presetKey・color・colorMode 等）は変更しない

#### 「詳細路線図表示」タブの「登録路線情報を反映」ボタン仕様

クリックすると、`transfers` の各エントリから `transferText` / `transferTextEng` を自動生成する。

- 各エントリの `line.lineIconKey` は `:key1::key2:` 形式で格納されているため、**そのまま文字列として連結**する（`:` を付け直さない）
- 旧形式（プレーン文字列 ＝ `:` を含まない）の場合は `:${lineIconKey}:` として埋め込む
- 生成ロジック（1エントリあたり）:
  - `transferText` += `line.lineIconKey`（空でなければ） + `line.name` + `"\n"`
  - `transferTextEng` += `line.lineIconKey`（空でなければ） + `line.eng` + `"\n"`

#### 「乗換一覧表示」タブの仕様

- `stationType.transferListTransfers` を編集する `<textarea>` を配置する（初期値: 空文字列）
- 値はそのまま `station.transferListTransfers` に書き込む
- **「基本設定情報を反映」ボタン**: クリックすると、現在の `station.transfers`（`transferItemType[]`）の各インデックス（0始まり）を1行スペース区切りで `<textarea>` に書き込み `station.transferListTransfers` を更新する
  - 例: `transfers` が3要素 → textarea 値 `"0 1 2"`（改行なし、ユーザが後で改行を挿入可能）

#### `transferListTransfers` の書式と drawParams への反映ロジック

```
transferListTransfers の例（ユーザが改行を挿入した状態）:
"0 1\n2"
→ 1行目: インデックス 0, 1 の乗換エントリ
→ 2行目: インデックス 2 の乗換エントリ
```

- **空の場合**: `transfers`（`transferItemType[]`）の各エントリを1行1路線として `transferList` を生成する（`line` / `station` 情報も含める）
- **空でない場合**: 改行で分割した各部分を1行とし、各行内をスペースで分割して配列インデックス（数値）として `transferList` を生成する
  - 範囲外のインデックスは除外する

#### 実装方針

- `StationList` の `TabType` を `'basic' | 'defaultLine' | 'transfersDisp' | 'platform' | 'map'` に変更する
- タブボタン行を 5 ボタンに更新する
- `StationParamSetter` に `activeSection: 'basic' | 'defaultLine' | 'transfersDisp' | 'platform'` prop を追加する
  - `StationList` から現在のアクティブタブを渡し、`StationParamSetter` 内で表示するフォーム群を切り替える
  - `map` タブは `StationParamSetter` ではなく `StationList` が直接 `MapComponent` をレンダリングする
- 既存の `AccordionSection`（詳細設定）は廃止し、タブで代替する
- グレーアウト（駅未選択時）は `basic` / `defaultLine` / `transfersDisp` / `platform` セクションすべてに適用する

---

### 4.9 リスト並び替え・複数選択

`StationList`・`LineList`・`IconList` の全リストに共通する「上に移動/下に移動/複数選択」操作を `app/modules/listOperations.ts` に集約する。各リストはこのモジュールの関数を呼び出して使用する。

#### 提供関数

```typescript
// 配列要素を上に移動（StationList 向け）
// selectedIndexes: 0-based インデックス
export function moveArrayItemsUp<T>(
    arr: T[],
    selectedIndexes: number[]
): { newArr: T[], newSelected: number[] }

// 配列要素を下に移動（StationList 向け）
export function moveArrayItemsDown<T>(
    arr: T[],
    selectedIndexes: number[]
): { newArr: T[], newSelected: number[] }

// 辞書エントリを上に移動（LineList・IconList 向け）
// orderedKeys: 現在の表示順キー配列
// swapped: 値が入れ替わったキーのペア（参照更新に利用）
// newSelected: 移動後の新しい選択キー
export function moveDictItemsUp<T>(
    dict: Record<string, T>,
    orderedKeys: string[],
    selectedKeys: string[]
): { newDict: Record<string, T>, swapped: [string, string][], newSelected: string[] }

// 辞書エントリを下に移動（LineList・IconList 向け）
export function moveDictItemsDown<T>(
    dict: Record<string, T>,
    orderedKeys: string[],
    selectedKeys: string[]
): { newDict: Record<string, T>, swapped: [string, string][], newSelected: string[] }
```

#### 動作仕様

**配列系（moveArrayItems\*）**
- 選択アイテムが境界（先頭/末尾）にある場合は操作を行わず現状を返す
- 複数選択時は選択グループ全体を1ステップ移動する
  - 上移動: 選択インデックスを昇順で処理（上から順に swap）
  - 下移動: 選択インデックスを降順で処理（下から順に swap）

**辞書系（moveDictItems\*）**
- `orderedKeys` の順序で移動対象の位置を決定する
- 隣接するキー同士の **値** を交換し、`swapped: [keyA, keyB][]` で交換ペアを返す
- 呼び出し側が `swapped` を使って cross-reference を更新する責任を持つ
  - `LineList`: `stationList[].lineId` を keyA ↔ keyB で入れ替える
  - `IconList`: `lineDict[].lineIconKey` を keyA ↔ keyB で入れ替える
- `newSelected` は移動後の新しい選択キーを示す

#### 複数選択の実装方針

各リストに `isMultiSelect: boolean` state を追加する。

| 状態 | `handleRowClick` の動作 |
|------|------------------------|
| `isMultiSelect = false` | クリックした1行のみ選択 |
| `isMultiSelect = true`  | クリックで選択トグル（追加/解除） |

#### 連続選択モード（`StationList` のみ）

`isMultiSelect = false` の時のみ有効。`isRangeSelectMode: boolean` と `rangeStartIndex: number | null`（1-based）で管理する。

| 操作 | 動作 |
|------|------|
| 選択中の駅をクリック | 「連続選択」モードへ移行。`selectedIndexes` を空にし、`rangeStartIndex` に当該インデックスを記録 |
| 連続選択モード中に別の駅をクリック | `rangeStartIndex` からクリック駅までの全インデックスを `selectedIndexes` にセットし、モード解除 |
| 連続選択モード中に `rangeStartIndex` の駅をクリック | モード解除、当該駅のみを通常選択状態に戻す |
| `isMultiSelect` を ON に切り替え | 連続選択モードを強制解除 |

連続選択モード中は、起点駅（`rangeStartIndex`）の行背景を **オレンジ**（`range-start` クラス）で表示し、青ハイライト（`selected`）は当てない。

`GenericItemList` に `rangeStartKey?: string` prop を追加し、該当行に `range-start` クラスを付与する（`selected` より優先）。CSS は `.range-start td, .range-start th { background-color: orange; }` 相当。

#### `StationList` テーブルカラム定義

| カラムヘッダー | 内容 | 備考 |
|---|---|---|
| 運用 | 縦線＋横棒（下記参照） | 区間ごとの運用を縦線で表現。クリックで運用情報の吹き出しを表示 |
| 路線 | 路線色の縦線＋〇マーカー（下記参照） | 区間ごとの路線を縦線で表現。クリックで路線情報の吹き出しを表示 |
| 駅名 | `station.name` | `isSelector: true`、クリックで行選択 |
| 通過 | `station.isPass` に応じた表示切替（下記参照） | クリックで `isPass` をトグル |
| 駅名多言語（グループ） | `ColumnGroup`。`collapsible: true`、`defaultCollapsed: true`（下記参照） | 子カラム: 駅名かな・駅名英語 |
| ├ 駅名かな | `station.kana` | 個別の折りたたみはしない |
| ├ 駅名英語 | `station.eng` | 個別の折りたたみはしない |
| 駅アイコン | `numIcon` のアイコン描画。`numIconNext` があれば右に並べて2つ表示（下記参照） | |
| 次駅までの<br/>所要時間 | `station.sectionTime` | ヘッダーは `<br/>` で2行に改行表示 |
| 乗換 | `station.transfers` のアイコン描画 | |
| ドア | `station.doorSide` | |
| 座標（グループ） | `ColumnGroup`。`collapsible: true`、`defaultCollapsed: true`（駅名多言語と同じ構造） | 子カラム: 緯度・経度 |
| ├ 緯度 | `station.coordinate[0]` | 個別の折りたたみはしない |
| ├ 経度 | `station.coordinate[1]` | 個別の折りたたみはしない |

##### 2つ目の駅アイコン（`numIconNext`）

路線をまたぐ駅は、ひとつ前の区間（今までの路線）と次の区間（次の路線）の2つの駅番号を持つ。これを表現するため、`stationType` に `numIcon` と同じ型の `numIconNext` を追加する。

- **意味**: `numIcon` ＝ 今までの路線の駅アイコン、`numIconNext` ＝ 次の路線の駅アイコン
- **既定値**: 全フィールド空文字（`presetKey` / `manualPresetKey` のみ `"N_tokyu"`）、`colorMode` は `'manual'`。2つ目は使わない駅のほうが多い任意項目のため、既定では自動補完を行わない
- **`colorMode: 'auto'` の挙動**: `numIcon` と同じく `lineDict[station.lineId]`（次区間路線）の `symbol`・`numIconPresetKey`・`color` を参照する。`numIcon` の自動補完が働く場面（次区間路線の変更、路線カラー設定の切替、`LineList` での路線情報変更）では `numIconNext` も同じ条件で追従する
- **駅情報表（`StationList`）の「駅アイコン」列**: `numIcon` のアイコンを描画し、その**右に並べて** `numIconNext` のアイコンを描画する。`numIconNext.number` が空の駅は2つ目を描画しない（`presetKey` だけが入っている駅で空のアイコンが並ぶのを防ぐため）（7.57節で表示規則を変更）
- **LCD表示側は路線図（defaultLine）ページのみ対応する**。ヘッダー（現在駅の大きい表示）と追加路線図（overLine）は `numIcon` のみを参照する従来の動作のままとする（下記参照）

##### LCD表示側（路線図ページ）への反映

路線図ページの描画は、drawParams の `defaultLine.dispStationList[i].numIconNext` を通して行う。この枠組みは既に用意されているため、エディタ側の値を流し込む変更だけで表示できる。

- **既存の仕組み**: `drawParamsSpec.md` に `numIconNext`（乗換先路線の駅アイコン）が定義済みで、`defaultLineSVG.svg` にもテキスト形式・駅アイコン形式それぞれの描画指定がある。これらは `<g lcdParts="arrange" arrange-axis="y">` の中にあるため、`numIcon` と `numIconNext` の両方が `isDraw: true` のときは自動で縦に並ぶ（座標指定は同じだが arrange が再配置する）
- **変更点1**: `ProgressController._buildNumIconFromStation()` に参照するフィールド名の引数を追加し、`_buildDispStationList()` の `numIconNext` を `isDraw: false` のハードコードから `station.numIconNext` 由来の値に変更する。`isDraw` は `number` が空でないかで決まるため、2つ目を使わない駅では従来どおり描画されない
- **変更点2**: 駅アイコンのSVGプリセットを事前読み込みしている箇所（`public/display.html`・`public/LcdSimulator/index.html`・`public/js/display.js`）の収集対象に `numIconNext.presetKey` を追加する。これがないと駅アイコン形式のとき2つ目のプリセットが読み込まれず描画できない
- **未対応**: 追加路線図（overLine）の `numIconSub` は `ProgressController` 側が `isDraw: false` のまま、`overLineSVG.svg` 側も描画指定がコメントアウトされたままとする。ヘッダーのSVGには2つ目の駅アイコン用の枠自体が無いため、対応する場合はSVGテンプレートの追加が必要

##### 「駅アイコン２」設定エリア（`StationParamSetter`）

既存の「駅アイコン」`fieldset` の下に、`numIconNext` を編集する「駅アイコン２」エリアを追加する。

- 入力項目は「駅アイコン」エリアと同一（路線記号・駅番号・路線カラー・駅アイコンの種類・路線カラー設定）で、編集対象が `numIconNext` になる
- **エリアごと折りたたみ可能**とし、**初期状態は折りたたみ**。`legend` をクリックで開閉し、折りたたみ中は `▶`、展開中は `×` を見出しに付ける（テーブルの列折りたたみと同じ記号の使い分け）

##### 通過列の表示仕様

チェックボックスは表示せず、セル内のテキストをクリックすることで `station.isPass` をトグルする。

- `isPass === true` の場合: `レ` を表示する
- `isPass === false` の場合: 始点駅（先頭駅、積算時間 `0`）からその駅までの積算所要時間を数値のみで表示する
  - 積算時間 = 先頭駅から当該駅の **直前の駅** までの各駅の `sectionTime` の合計（先頭駅自身は `0`）
  - 区間内のいずれかの駅で `sectionTime` が空文字（数値変換できない）場合、その駅以降の積算時間は計算不能として `-` を表示する

##### 運用列・路線列の表示仕様（鉄道路線図風）

両列とも **駅名列の左**（テーブル最左）に配置し、`station.operationId` / `station.lineId` が「この駅以降の区間」を表すことを利用して、区間を**縦線**で表現する。

描画は `StationList` 側の通常の `cell` として実装する。ひとつ前の駅のデータは `cell(station, key)` の `key`（0-based インデックス）から `setting.stationList[index - 1]` で取得する（描画は1つの `<td>` の内部だけで完結し、行をまたぐ描画は不要なため、`GenericItemList` 側に専用の仕組みは設けない）。

**共通の描画規則**

- `<td>` には `cellStyle` で `position: relative`、`padding: 0`、`border-bottom: none` を指定する（行ごとの横罫線は引かない。縦線が罫線で分断されるのを防ぐため）
- 本文が細い縦線のみで文字を含まないため、列幅は `headerWidth: '32px'`（前述「ヘッダー幅の固定」参照）で固定し、既定の幅決定ルールより狭くする
- セル内に `position: absolute; inset: 0` のコンテナを置き、セルの高さいっぱいを描画領域にする
- **上半分の線**（セル上端〜セル中央）: ひとつ前の駅の区間を表す。**先頭駅（index 0）には描画しない**
- **下半分の線**（セル中央〜セル下端）: 当該駅自身の区間を表す。**最終駅には描画しない**
- 線は太さ 3px で、セルの水平中央に配置する

**運用列**

- 線の色: `var(--text-primary)` 固定。`operationId` が未設定の区間は線を描画しない
- **横棒**: ひとつ前の駅と `operationId` が異なる駅（＝運用が切り替わる駅）のセル中央にのみ描画する。**先頭駅には描画しない**（先頭駅は「ひとつ前の駅」が無いため切替駅とはみなさない）
  - サイズは幅 14px・高さ 3px、色は線と同じ `var(--text-primary)`
- 運用番号のテキストは表示しない（運用の内容はクリック時の吹き出しで確認する）
- クリック時: `OperationInfoBalloon` を表示する（下記参照）

**路線列**

- 線の色: 上半分はひとつ前の駅の `lineDict[lineId].color`、下半分は当該駅の `lineDict[lineId].color`。色が取得できない場合はその半分の線を描画しない
- **〇マーカー**: **全駅**のセル中央に描画する。中心が白、輪が路線色の「白抜き」の円（鉄道路線図の駅マーカー風）
  - 輪の色は通常は当該駅の路線色とするが、ひとつ前の駅と `lineId` が異なる駅（＝路線が切り替わる駅）は**黒**にする。先頭駅は切替駅とはみなさない
  - 路線色が取得できない駅は輪の色を `var(--text-muted)` とする
- クリック時: 既存の `LineInfoBalloon` を表示する（従来どおり）

**路線セルクリック時の吹き出し表示**: `onClick`（4.5節参照）で、クリックされたセルの `station.lineId` に対応する `lineDict` の情報を吹き出し（`LineInfoBalloon` コンポーネント）で表示する。

- 表示内容: 路線名（`line.name`）・路線名かな（`line.kana`）・路線名英語（`line.eng`）・路線アイコン・駅アイコンの種類（7.50節）
- `lineId` が未設定、または `lineDict` に該当エントリが存在しない場合は吹き出しを表示しない
- 吹き出しはクリックされた位置（`event.clientX` / `event.clientY`）を基準に `position: fixed` で表示する
- 閉じる操作: 吹き出し右上の「×」ボタンをクリック、または吹き出し外側をクリック（`mousedown` を `document` で監視し、吹き出し自身の要素に含まれないクリックで閉じる）
- 別の路線セルをクリックした場合は、表示中の吹き出しの内容を新しいセルの路線情報に切り替える

##### テーブルヘッダーの重なり対策（CSS）

`#stationsTable` は `thead th` に `position: sticky; top: 0;` を適用してスクロール時にヘッダー行を固定表示している。この sticky 指定は **`thead th` にのみ** 適用し、`tbody` 側の `<th>`（`駅名` 列の選択セル）には適用しない。また `thead th` には明示的に `z-index` を設定し、`tbody` 側の `position: relative` を使うセルより常に手前に描画されるようにする。これにより、上方向スクロール時に本文側のセルがヘッダーに重なって表示される問題を防ぐ。

**判明した問題**: ヘッダーが2行構成のとき（`ColumnGroup` を含むテーブル）、入れ子でない列・グループの `<th>` には、内部の絶対配置要素の基準にするためインラインスタイルで `position: relative` を指定していた。インラインスタイルはCSSの `position: sticky` を上書きするため、これらのセルだけ固定表示されず、スクロールすると本文と一緒に流れてしまう不具合が生じていた（折りたたみ中の縦書きセルはインラインの `position` 指定が無いため固定されており、不具合は入れ子でない列にのみ現れていた）。

- 対策として、これらの `<th>` のインラインスタイルを `position: relative` から **`position: sticky`** に変更する。`sticky` も「位置指定された要素」であり絶対配置の子要素の containing block になるため、見出しテキスト用の絶対配置 `div` の基準としてはそのまま機能する
- 2行構成のヘッダーでは、1行目と2行目が同じ `top: 0` で固定されると重なってしまうため、**2行目のセルには `top` に1行分の高さ（`GROUPED_HEADER_ROW_HEIGHT`）を指定**し、1行目のすぐ下に固定されるようにする。1行目のセルと、2行分を `rowSpan` で占める折りたたみ中のセルは `top: 0` のままとする

**判明した問題（ヘッダー下側の境界線が消える）**: `border-collapse: collapse` のテーブルでは、隣接するセルで結合された境界線は個々のセルではなく**テーブル自身が描画する**ため、`position: sticky` で固定されたセルには追従しない。その結果、スクロールするとヘッダー下側の境界線だけが本文と一緒に流れて見えなくなっていた（Chrome実機で、`scrollTop: 0` では見えていた線がスクロール後に消えることを確認）。なお列同士の縦の境界線はセルと一緒に描画されるため影響を受けない。

- 対策として、ヘッダーの最下段にあたるセルに `box-shadow: inset 0 -1px 0 var(--border)` を指定する。`box-shadow` は境界線と違い要素自身が描画するため、sticky で固定されたセルにも追従する
- このとき、同じセルの `border-bottom` は `none` にする。両方を残すと、スクロール位置が先頭（固定されていない状態）のときに境界線と `box-shadow` の線が隣り合って描画され、**二重線**に見えてしまうため
- 対象は「ヘッダーの一番下に接しているセル」のみとする。具体的には、2行構成の場合は**2行目のセル**と**2行分を `rowSpan` で占める折りたたみ中のセル**、1行構成（`ColumnGroup` を含まないテーブル）の場合は**全てのヘッダーセル**。2行構成の1行目のセルには指定しない（1行目と2行目の間に分割線が入ってしまうため）

##### 運用情報の吹き出し表示（`OperationInfoBalloon`）

運用列のセルをクリックすると、その駅の `operationId` に対応する `operationDict` の運用情報を吹き出しで表示する。

- `operationId` が未設定、または `operationDict` に該当エントリが存在しない場合は吹き出しを表示しない
- クリック判定はセル全体とする（縦線は細く、線そのものだけを判定対象にすると押しにくいため）
- 表示位置・閉じる操作・デザインは `LineInfoBalloon` と共通とする（クリック位置を基準に `position: fixed` で表示、右上の「×」ボタンまたは吹き出し外側のクリックで閉じる、同じ CSS クラスを使用）
- 別の運用セルをクリックした場合は、表示中の吹き出しの内容を新しいセルの運用情報に切り替える

**表示項目**

| 項目 | 参照するフィールド |
|---|---|
| 運用ID | 1行目に `運用[station.operationId]` と表示する。`operation.isAutoDestination` が `true` なら、同じ行に `行先自動` の札をハイライトして並べる（7.49節） |
| 行先 | 実際に表示される行先（7.49節。オンなら末尾停車駅の `name`、オフなら `operation.destination`）。行先かな・行先英語・行先の駅アイコンも同様 |
| 行先かな | 同上（`kana` / `operation.destinationKana`） |
| 行先英語 | 同上（`eng` / `operation.destinationEng`） |
| 種別 | `operation.trainType` |
| 種別英語 | `operation.trainTypeEng` |
| 経由等 | `operation.direction` |
| 号車 | `operation.carNumber` |
| 行先の駅アイコン | `operation.destinationNum` を路線記号と駅番号に分割し、`operation.destinationNumIconKey`・`operation.destinationColor` とあわせて `createNumIconFromPreset` で生成したSVG |

`destinationNum` の分割規則は `public/Controller/src/utility/utils.js` の `parseStationNumber` と同じとする。半角スペースがあればそこで分割し（例: `"H 08"` → 路線記号 `H` / 駅番号 `08`）、なければ非数字と数字の境界で分割する（例: `"TY01"` → 路線記号 `TY` / 駅番号 `01`）。

#### UI（全リスト共通）

テーブル直下の `.btn-group` に以下ボタンを追加する：

| ボタン | 動作 |
|--------|------|
| 上に移動 | 選択行を1ステップ上へ |
| 下に移動 | 選択行を1ステップ下へ |
| 複数選択 | トグルボタン（`btn-toggle` クラス） |

#### 要素追加時の自動選択

全リストにおいて、要素を追加した直後に追加された行を自動選択状態にする。

| リスト | 追加操作 | 自動選択キー |
|--------|----------|-------------|
| `StationList` | 駅追加ボタン（`addStation`） | 追加された駅の 1-based インデックス |
| `LineList` | 路線追加ボタン（`addLine`） | 追加された路線の数値キー（文字列） |
| `IconList` | アイコン追加ボタン（`iconAddButtonClicked`） | 登録名として入力した文字列（`newIconName`） |

### 4.10 `DispConfig` — 表示設定コンポーネント

**ファイル**: `app/components/DispConfig.tsx`

`Editor` の「アイコン登録」アコーディオンセクションの直後に配置する「表示設定」セクション。`dispConfig.pageNameList` と `dispConfig.langIdList` を編集する UI を提供する。

---

#### 4.10.1 ページ設定（セクション上部）

`pageDispList` を走行状態ごとに編集するUI。セクション内の最上部に配置する。

**pageStateタブ**: 6タブ（始発停車 / 走行 / 直前 / 停車 / 通過 / 終点停車）を表の上に配置し、表示・編集対象の `pageState` を切り替える。

**利用可能なページ名（固定の選択肢）**:

| ページ名 | 説明 |
|---|---|
| `defaultLine1SVG.svg` | 路線図（デフォルト）・日本語（7.86節） |
| `defaultLine2SVG.svg` | 路線図（デフォルト）・英語（7.86節） |
| `overLine1SVG.svg` | 全線路線図・日本語（7.86節） |
| `overLine2SVG.svg` | 全線路線図・英語（7.86節） |
| `transfers.svg` | 乗換案内 |
| `platform.svg` | ホーム案内 |

**テーブルカラム定義**:

| カラムヘッダー | フィールド | 備考 |
|---|---|---|
| ページ名 | `pageName` | `isSelector: true`、クリックで行選択 |
| 言語切替回数 | `langCount` | 数値（7.85節） |
| 表示条件 | `type` | 0: 無条件 / 1: 乗換あり / 2: 次運用あり / 3: Message |

**ボタン（テーブル直下・他リストと同じアイコン/色）**:

| ボタン | 動作 |
|--------|------|
| ↑（`btn-icon`） | 選択中エントリを1つ上へ移動 |
| ↓（`btn-icon`） | 選択中エントリを1つ下へ移動 |
| +（`btn-icon btn-primary`） | 選択行の直下（未選択時は末尾）に新規エントリを追加 |
| ゴミ箱（`btn-icon btn-danger`） | 選択中エントリを削除 |

**編集フォーム（ボタンの下）**: 非選択時はグレーアウト。

| ラベル | フィールド | 入力型 |
|--------|-----------|--------|
| ページ名 | `pageName` | `<select>`（AVAILABLE_PAGESから選択） |
| 言語切替回数 | `langCount` | number（1 以上の整数。7.85節） |
| 表示条件 | `type` | `<select>`（0〜3） |

**ページ自動切換えトグル（編集フォームの下・常時有効）**:

`dispConfig.isPageAuto` に対応するチェックボックス。ページ設定セクションの最下部に配置する。オン（`true`）でタイマー自動切換え、オフ（`false`）でユーザー操作による手動切換えになる。選択行の有無によるグレーアウトなし。

**内部状態**:

| state | 型 | 説明 |
|-------|----|------|
| `selectedPageStateTab` | `number` | 現在表示中のpageState（0〜5） |
| `selectedPageIndex` | `number \| null` | 選択中のページエントリインデックス |

---

#### 4.10.2 言語設定（セクション下部）

`langIdList` を編集するテーブル。ページ設定テーブルの下に配置する。

**テーブルカラム定義**:

| カラムヘッダー | フィールド | 備考 |
|---|---|---|
| 言語ID | `langId` | `isSelector: true`。0: 日本語, 1: ひらがな, 2: 英語 |
| 表示時間(ms) | `displayTime` | 数値 |
| 遷移時間(ms) | `transTime` | 数値 |
| ギャップ時間(ms) | `gapTime` | 数値 |

**ボタン**:

| ボタン | 動作 |
|--------|------|
| 追加 | `langIdList` の末尾に新エントリを追加（デフォルト: `{ langId: 0, displayTime: 4000, transTime: 400, gapTime: 100 }`） |
| 削除 | 選択中のエントリを削除（`btn-danger`、未選択時は `disabled`） |

**編集フォーム**: 非選択時もグレーアウト状態で常時表示。`.form-row` で各フィールドを `type="number"` で編集する。

| ラベル | フィールド |
|--------|-----------|
| 言語ID | `langId` |
| 表示時間(ms) | `displayTime` |
| 遷移時間(ms) | `transTime` |
| ギャップ時間(ms) | `gapTime` |

---

#### Props

| prop | 型 | 説明 |
|------|----|------|
| `setting` | `settingType` | 設定オブジェクト |
| `setSetting` | `Dispatch` | 設定更新コールバック |

#### 内部状態（全体）

| state | 型 | 説明 |
|-------|----|------|
| `selectedPageIndex` | `number \| null` | ページリストの選択中インデックス |
| `newPageName` | `string` | 追加ページ選択 `<select>` の値 |
| `selectedLangIndex` | `number \| null` | 言語リストの選択中インデックス |

---

### 4.9 `OperationForm` — 運用タブ UI

複数の運用を辞書形式で管理し、切り替えるUIをタブ形式で実装する。`lineDict` と同じ構造（数値文字列キー）。

#### データ構造

`settingType.operationDict: { [id: string]: operationType }` — キーは数値文字列（例: `"0"`, `"1"`, `"2"`）。

#### レイアウト

```
[ 運用を追加 ] [ 表示中を削除 ]
┌────────────────────┬────────────────────┬──────────┐
│ 運用0: 急行 元町行  │ 運用1: (行先自動)各停 渋谷行 │  ...  │  ← タブ行
└────────────────────┴────────────────────┴──────────┘
  選択中の運用IDに対応するフォーム内容
```

- タブは既存の `.tab-btn` / `.tab-btn.active` クラスを使用
- 選択中の運用IDは `operationId` state（文字列キー）で管理
- `operationDict` のエントリ追加・削除はキー操作で行う（`lineDict` と同じ方式）

#### タブラベルの生成ロジック

タブに表示するテキスト: **「運用[id]: [行先自動][trainType] [destination]行」**（7.49節で変更。経由等は入れない）

| フィールド | 内容 |
|---|---|
| `id` | `operationDict` のキー |
| 行先自動 | 「行先を自動で設定する」がオンなら `(行先自動)`、オフなら省略。後ろに空白を入れない |
| `trainType` | `operation.trainType`（空の場合は省略。後ろの空白も入れない） |
| `destination` | 実際に表示される行先（7.49節。オンなら末尾停車駅名、オフなら `operation.destination`）。空の場合は `"行先未設定"` |

例: `"運用0: 急行 元町・中華街行"` / `"運用1: (行先自動)各停 渋谷行"` / `"運用2: (行先自動)渋谷行"`（種別が空）

次区間運用の選択肢（`StationParamSetter`）も同じ形式で表示する。

#### 運用追加・削除

| 操作 | 挙動 |
|---|---|
| 追加 | `operationDict` のキー最大値+1 を新キーとして空の運用を追加 |
| 削除 | 現在選択中のキーを `operationDict` から削除。前のキーを選択状態に戻す（なければ最初のキー） |

#### `startStationInd` の廃止

旧 `startStationInd` フィールドは廃止する。各駅が `operationId` を持つ方式に変更。フォームからも削除する。

### `MessageForm` — メッセージ設定フォーム

Editor上でOperationFormセクションの次に配置する独立したアコーディオンセクション。`setting.message` を編集するUIを提供する。

#### Props

| prop | 型 | 説明 |
|---|---|---|
| `setting` | `settingType` | 設定オブジェクト |
| `setSetting` | `Dispatch<SetStateAction<settingType>>` | 設定更新関数 |

#### UI構成

- **メッセージ** テキストエリア（複数行入力可能、`setting.message.text` に対応）

#### 対応するデータ

`settingType.message: { text: string }` — `infoMessage.svg` 表示時に参照するテキスト。空文字の場合、pageType=3 のページは表示されない。

### 4.10 駅プリセットから追加

#### 概要

CSVファイルで管理された路線・駅のプリセットデータから、任意の区間を選んで `stationList` に一括追加する機能。

#### CSVファイル

`public/csv/presetLines/` ディレクトリに配置し、クライアントから fetch で取得する。ユーザーが用意する。

| ファイル | 列構成 |
|----------|--------|
| `public/csv/presetLines/stationDB.csv` | 駅ID, 駅名, 駅名かな, 駅名英語, 緯度, 経度 |
| `public/csv/presetLines/lineDB.csv` | 路線ID, 事業者, 路線名, 路線名かな, 路線名英語, 路線カラー, 路線記号, 路線アイコン, ナンバリングアイコン |
| `public/csv/presetLines/lineConnectDB.csv` | 路線ID, 駅ID, 駅ナンバリング |
| `public/csv/presetLines/transferDB.csv` | 駅ID1, 駅ID2 |

- **駅ID**: 全駅にわたって一意な識別子
- **路線ID**: 全路線にわたって一意な識別子
- **lineConnectDB.csv**: 同一路線IDの行を上から順に抽出したとき、その順番がその路線上の駅のつながりを表す。駅の所属路線を求める際もこのファイルから導出する
- **transferDB.csv**: 別々の駅IDを持つ駅同士が乗り換え可能であることを表す（「乗換」エッジ）。下記「駅のグラフ構造」参照

**lineDB.csv の各列**:

| 列 | 内容 | 例 |
|---|---|---|
| 事業者 | 路線を運営する事業者名。路線選択UIの分類に使う | `JR東日本`、`東急電鉄` |
| 路線記号 | 路線の路線記号（駅番号の前に付くアルファベット） | `JK` |
| 路線アイコン | 路線アイコンのプリセットキー（`I_*`）。`iconDict` の `presetType` に使う | `I_JR_east` |
| ナンバリングアイコン | 駅アイコンの種類（`N_*` のプリセットキー）。`lineDict.numIconPresetKey` と各駅の `numIcon.presetKey`・`numIconNext.presetKey` に使う | `N_JR_east` |

> 従来の `アイコン` 列は `I_*` が入っているのに `lineDict.numIconPresetKey`（本来 `N_*`）へ書き込まれ、駅アイコンの種類は `N_tokyu` 固定になっていた。これを `路線アイコン`・`ナンバリングアイコン` の2列に分けて解消する。

#### 駅のグラフ構造

プリセットデータは、駅をノード、駅同士の関係をエッジとするグラフとして扱う。エッジは2種類ある。

| エッジ | 定義元 | 意味 | 区間選択での扱い |
|---|---|---|---|
| 路線 | `lineConnectDB.csv` | 同一路線上で隣り合う駅を結ぶ。列車で移動できる | 区間として選択できる |
| 乗換 | `transferDB.csv` | 別々の駅IDを持つ駅同士を結ぶ。徒歩などで乗り換えできる | **使わない**（データ保持と路線図表示のみ） |

#### 駅IDの定義

**駅ID** は stationDB.csv で全駅にわたって一意に定められた識別子。路線をまたいで同一駅を参照できる。

- **同じ駅（1つの駅ID）**: 駅名が同じで、駅施設を共有する駅。同一事業者の複数路線が乗り入れる駅、複数事業者の共同使用駅、直通運転の境界駅を含む
  - 例: JR東日本の新宿駅（山手線・中央線快速・埼京線などが同じ駅ID）
- **別の駅（別々の駅IDを「乗換」でつなぐ）**: 駅施設が別の駅、または事業者によって駅名・かな・英語名が異なる駅
  - 例: JR新宿 ⇔ 京王新宿、JR浜松町 ⇔ 都営大門
- 1つの駅IDは駅名・かな・英語名を1組しか持てない。事業者によって表記が異なる駅は、別々の駅IDにして「乗換」でつなぐ
- 最終的な判断はデータ作成者に委ねる

#### データ作成ルール

全国の路線データを登録する前提で、以下のルールに従ってCSVを作成する。

| 項目 | ルール |
|---|---|
| ID の形式 | 駅ID・路線IDともに0以上の整数とする（路線図の区間決定で数値として比較するため）。一度割り当てたIDは変更しない |
| CSV の値 | 値にカンマ（`,`）・ダブルクォート（`"`）・改行を含めない（パーサーは単純な `,` 区切りで引用符に対応しない）。前後の空白は読み込み時に除去される |
| 分岐線 | `lineConnectDB` は路線を1本の線（駅の並び）として表すため、分岐する路線は**支線ごとに別の路線ID**とする。分岐駅は本線・支線の両方に同じ駅IDで含める（例: 丸ノ内線の方南町支線は「丸ノ内線（分岐線）」として中野坂上〜方南町を登録する） |
| 環状線 | 起点駅を末尾にもう一度並べて輪を閉じる（例: 山手線は 大崎 → … → 大崎） |
| 6の字の路線 | 合流する駅を2回並べる（例: 大江戸線は 光が丘 → … → 都庁前 → 新宿西口 → … → 新宿 → 都庁前） |
| 駅ナンバリング | `路線記号 駅番号` の形式（スペース区切り）。駅番号のない路線は空欄 |
| transferDB | 1組の乗換を1行で表す（向きを持たない。`A,B` と `B,A` の両方は書かない）。同じ駅IDどうしは書かない |
| 路線の単位 | 正式な線名ではなく**案内上の路線**（事業者の路線図・車内案内で使われる系統名）を1路線とする（例: 湘南新宿ライン、総武線快速、中央・総武線各駅停車） |
| 他路線へ乗り入れる運行系統 | 系統として固有の路線記号を持つ区間だけを1路線とし、乗り入れ先は各路線で表す（例: 湘南新宿ラインは JS の付く逗子〜大宮）。固有の区間を持たない系統（中央線・地下鉄東西線直通など）は独立した路線にせず、乗り入れ先の路線どうしを区間選択でつないで表す。上野東京ラインは固有の区間（東京〜上野）だけを1路線とする |

#### ボタン配置

`StationList` の最上段（`GenericItemList` より上）に「路線図から追加」ボタンを配置する。クリックで `StationPresetPopup` が開く（7.25節で「駅プリセットから追加」から名称変更）。

#### `StationPresetPopup` コンポーネント

**ファイル**: `app/components/StationPresetPopup.tsx`

**Props**:

```typescript
type Props = {
    setting: settingType  // lineDict・iconDict の既存エントリを参照するために使用（読み取り専用）
    // 追加確定時のコールバック。stations に加え、新規作成が必要な lineDict・iconDict の
    // エントリ（既存と重複しないもの）を渡す
    onAdd: (result: { stations: stationType[], newLines: Record<string, lineType>, newIcons: Record<string, iconParamsType> }) => void
    onClose: () => void
}
```

**区間オブジェクト**:

```typescript
type StationSection = {
    lineId: string    // 路線ID
    prevIndex: number // 前駅の lineConnects 内位置インデックス（一意）
    nextIndex: number // 次駅の lineConnects 内位置インデックス（一意）
}
```

**前駅参照オブジェクト**:

```typescript
type PrevStationRef = {
    station: PresetStation // 駅データ
    lineId: string         // 選択された路線ID
    index: number          // その路線の lineConnects 内位置インデックス
}
```

> 7.34節でリストからの選択（路線選択リスト・駅選択リスト）を廃止し、路線図からの選択のみにした。以下のリスト選択に関する記述（UI レイアウト・状態遷移・路線選択リストの表示範囲・ガイダンステキスト）は廃止前の仕様。

**UI レイアウト**:

```
┌──────────────────────────────────────────────────────────┐
│  路線図から追加                                           │
├──────────────────┬──────────────────┬───────────────────┤
│  路線選択リスト  │  駅選択リスト    │  追加一覧リスト   │
├──────────────────┴──────────────────┴───────────────────┤
│                             [戻る]  [追加]                │
└──────────────────────────────────────────────────────────┘
```

**状態遷移**:

状態は `prevStation` の値から派生し、独立した状態変数としては管理しない。

| 状態 | 条件 | 説明 |
|------|------|------|
| `firstStation` | `prevStation === null` | 開始駅を選ぶ前。全路線を表示する |
| `continuing` | `prevStation !== null` | 2駅目以降を選択中。前駅の接続路線のみ表示する |

**遷移トリガー**:

| 操作 | 状態の遷移 | その他 |
|------|-----------|--------|
| 路線をクリック（任意の状態） | 変化なし | `selectedLineId` を更新（駅リストが切り替わる）。選択中路線をハイライト |
| 駅をクリック（`firstStation`） | → `continuing` | クリックした駅を `prevStation` に設定。`selectedLineId` をリセット |
| 駅をクリック（`continuing`） | 変化なし（`continuing` 維持） | 前駅→選択駅の区間を追加一覧に追加、選択駅を `prevStation` に更新。`selectedLineId` をリセット |
| 駅をクリック（`prevStation` と同一駅） | — | クリック不可・グレーアウト表示 |
| 「戻る」ボタン（`stagingList` が空のとき無効） | — | 末尾の区間を削除。残った区間がある場合は末尾区間の `nextIndex` の位置にある駅を `prevStation` に設定、ない場合は `prevStation` を `null` に戻す。`selectedLineId` もリセット |
| 「追加」ボタン | — | 追加一覧の全区間に含まれる駅を順番に `stationType` に変換して `onAdd` へ渡し、ポップアップを閉じる |

**「追加」ボタン押下時の駅抽出ロジック**:

追加一覧の各 `StationSection` から駅を以下の手順で展開し、`stationType[]` として `onAdd` に渡す。

1. 各区間 `{ lineId, prevIndex, nextIndex }` について、lineConnectDB から同一 `lineId` の行を上から順に抽出し、駅IDの順序リストを得る
2. 順序リスト中の `prevIndex` から `nextIndex` まで（両端含む）の駅IDを列挙する（`prevIndex > nextIndex` の場合は逆順）。駅IDではなく位置で指定するため、環状線のように同じ駅が2回現れる路線でも区間が一意に決まる
3. 区間をまたいで同じ駅IDが重複する場合は除去する（連続区間の接続駅が重複しないよう処理）
4. 列挙した駅IDで stationDB を引いて `toStationType` に変換する

**路線をまたぐ駅（乗り換えで路線が変わる接続駅）の扱い**

区間と区間で路線が変わる場合、その接続駅は「前の区間の最終駅」と「次の区間の開始駅」の両方に現れる。この駅は**1つの駅にまとめ**、2つの駅アイコンを持たせる。

- `numIcon` ＝ **前の路線**の駅アイコン（接続駅として最初に登録されたときの値をそのまま残す）
- `numIconNext` ＝ **次の路線**の駅アイコン（`lineConnectDB` の次路線側の路線記号と駅番号を、次路線の `color`・プリセットキーとあわせて設定する）
- `lineId` ＝ **次の路線**の解決済みキーで上書きする（`lineId` は「この駅以降の区間路線ID」のため）
- どちらの `colorMode` も `'manual'` とする（プリセット取り込みは値を確定させて書き込むため）

これにより、従来は同一駅が異なる `lineId` を持つ行として二重に登録されていた挙動を、2つの駅アイコンを持つ1行に統合する。

**路線選択リストの表示範囲**:

| 状態 | 表示する路線 |
|------|-------------|
| `firstStation` | lineDB に存在する全路線 |
| `continuing` | lineConnectDB で `prevStation.station.id` が含まれる全路線 |

どちらの状態でも、選択中の路線（`selectedLineId`）はハイライト表示し、その他の路線は非表示にしない。

**ガイダンステキスト**（ポップアップ最上部に表示）:

| 条件 | 表示テキスト |
|------|------------|
| `prevStation === null && selectedLineId === null` | 開始駅の路線を選択してください |
| `prevStation === null && selectedLineId !== null` | 開始駅を選択してください |
| `prevStation !== null && selectedLineId === null` | 「{prevStation.name}」から続く路線を選択してください |
| `prevStation !== null && selectedLineId !== null` | 「{prevStation.name}」の次の駅を選択してください |

**追加一覧の表示**:

駅選択リストと同形式のリストとして、路線選択・駅選択の右に並べて表示する。各区間を `前駅名 → 次駅名（路線名）` の形式で1行ずつ表示する。クリックによる削除機能はない。

**`stationType` への変換**（CSVから取得できるフィールドのみ設定、その他は暫定デフォルト値）:

| stationType フィールド | 設定値 |
|------------------------|--------|
| `name` | 駅名（stationDB） |
| `kana` | 駅名かな（stationDB） |
| `eng` | 駅名英語（stationDB） |
| `numIcon.symbol` / `numIcon.number` | 駅ナンバリング（lineConnectDB）をスペースで分割 |
| `numIcon.color` / `numIcon.manualColor` | 路線カラー（lineDB から所属路線で引く） |
| `numIcon.presetKey` / `numIcon.manualPresetKey` | ナンバリングアイコン（lineDB から所属路線で引く。`numIconNext` も同様に次の路線から引く） |
| `lineId` | 下記「lineDict・iconDict への解決」で解決した `lineDict` のキー |
| `operationId` | `"0"` 固定（全駅に0番目の運用を設定する） |
| その他フィールド | 暫定デフォルト値 |

**挿入位置**: 未定（暫定: `stationList` 末尾）

**`lineDict`・`iconDict` への解決**:

各区間の路線（`PresetLine`）は、以下の手順で `lineDict`・`iconDict` のキーに解決する。同じプリセット路線が複数区間・複数駅にまたがって使われる場合（同一路線上を複数回クリックして区間を追加した場合や、別の「駅プリセットから追加」操作で同じ路線を再度使った場合）は、1つの `lineDict` エントリにまとめる（重複登録しない）。

1. **路線アイコン（`iconDict`）の解決**: `PresetLine` の `symbol`・`iconPresetKey`（路線アイコン列）が両方とも空でない場合、`{ presetType: iconPresetKey, symbol, color }` と**完全一致**するエントリを `setting.iconDict`（既存）→ 今回の呼び出し内で新規作成した分、の順に探す
   - 見つかった場合: そのキーを再利用する
   - 見つからない場合: `line_{路線ID}` をベースにした一意なキー（衝突時は `line_{路線ID}_2` のように連番を付与）で新規作成する
   - `iconPresetKey` が空の場合は作成しない（`lineIconKey` は空文字のまま）。`symbol` が空でも `iconPresetKey` があれば作成する（路線記号のない路線は `I_mono_color` で路線カラーの四角になる。7.32節）
2. **路線本体（`lineDict`）の解決**: `name`・`kana`・`eng`・`color`・`symbol`・`numIconPresetKey`・`lineIconKey`（手順1で解決した路線アイコンのキー）の**全ての項目**が完全一致するエントリを `setting.lineDict`（既存）→ 今回の呼び出し内で新規作成した分、の順に探す
   - 見つかった場合: そのキーを再利用する
   - 見つからない場合: 既存キーの最大数値+1（数値キーが存在しない場合は `0`）を新しいキーとし、`lineIconKey` に手順1で解決したキーを設定して新規作成する
3. 区間内の各駅の `lineId` に、解決した `lineDict` のキーを設定する（区間内の全ての駅に同じキーを設定する。路線が変わる接続駅は前項「路線をまたぐ駅の扱い」に従って1行に統合し、`lineId` は次の路線のキーで上書きする）

新規作成された `lineDict`・`iconDict` のエントリは `onAdd` の戻り値（`newLines`・`newIcons`）として呼び出し元に渡され、呼び出し元（`StationList.handlePresetAdd`）が `setting.lineDict`・`setting.iconDict` にマージする。

#### 状態管理

| state | 型 | 説明 |
|-------|----|------|
| `lines` | `PresetLine[]` | 全路線リスト（lineDB.csv） |
| `allStations` | `PresetStation[]` | 全駅リスト（stationDB.csv） |
| `lineConnects` | `PresetLineConnect[]` | 全路線接続データ（lineConnectDB.csv） |
| `transfers` | `PresetTransfer[]` | 全乗換データ（transferDB.csv）。路線図の乗換エッジ描画にのみ使う |
| `selectedLineId` | `string \| null` | 路線選択リストで選択中の路線ID |
| `prevStation` | `PrevStationRef \| null` | 区間の開始駅（前駅）。`null` なら `firstStation` 状態、値があれば `continuing` 状態 |
| `stagingList` | `StationSection[]` | 追加一覧（区間オブジェクトの配列） |
| `loadError` | `string \| null` | CSV読み込みエラーメッセージ |

### 4.11 状態管理

`Editor.tsx` が `settingType` の React state（`useState`）を保有し、`setting` と `setSetting` を全子コンポーネントへ props で渡す。各コンポーネントは変更時に `structuredClone(setting)` でディープコピーを作成してから値を書き換え `setSetting` を呼ぶ。

```mermaid
sequenceDiagram
    participant User
    participant Component as 各コンポーネント
    participant Editor as Editor (state)
    participant Display as display.html

    User->>Component: フォーム入力
    Component->>Component: structuredClone(setting)
    Component->>Editor: setSetting(_setting)
    Editor-->>Component: 再レンダリング (setting)

    User->>Editor: 「表示」ボタン（sticky ツールバー）
    Editor->>localStorage: lcdStrage = JSON.stringify(setting)
    Editor->>Display: window.open('./display.html')
    Display->>localStorage: JSON.parse(lcdStrage)
    Display-->>User: LCD画面アニメーション
```

### 4.12 UI コンポーネント規約

#### トグルスイッチ (`ToggleSwitch`)

真偽値設定の入力UIは以下の3種類を使い分ける。

| 種別 | 実装 | 使用箇所 |
|------|------|----------|
| 駅通過判定（`isPass`） | クリックでトグルするテキスト表示（チェックボックスなし） | `StationList` 通過列（4.9節参照） |
| トグルスイッチ | `<ToggleSwitch>` コンポーネント | 設定値の ON/OFF |
| トグルボタン | `<button className="btn-toggle">` | モード切替・操作フラグ |

**トグルスイッチ** — `ToggleSwitch` コンポーネント (`app/components/ToggleSwitch.tsx`):

```typescript
type ToggleSwitchProps = {
    checked: boolean
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
    id?: string
}
```

スタイル (`app/globals.css` の `.toggle-switch` / `.toggle-slider`):
- OFF 状態: `var(--border)` 色の pill 形状
- ON 状態: `var(--accent)` 色 + 白い円が右にスライド

適用箇所:

| コンポーネント | フィールド |
|---|---|
| `EditorHead` | `isLoop`、`isMoveByCoord` |
| `OperationForm` | `isAutoDestination`、`isDispTime`、`isDispLineName`、`isDrawStopText`、`isDrawLine` |

**トグルボタン** — `btn-toggle` / `btn-toggle--active` クラス (`app/globals.css`):
- 通常状態: 通常ボタンと同じ見た目
- アクティブ状態 (`.btn-toggle--active`): `var(--accent)` 背景色でハイライト

適用箇所:

| コンポーネント | 対象 |
|---|---|
| `OperationForm` | すべての運用に適用 |
| `StationList` | 複数選択、駅番号補完降順 |

---

## 5. モジュール構成

```mermaid
classDiagram

    class createIconFromPreset {
        <<client module>>
        +createIconFromPreset(presets, key, symbolText, numberText, lineColor, outlineWidth) SVGElement|null
    }

    class loadIconPresetTexts {
        <<module>>
        +loadIconPresetTexts() Record~string, string~
    }

    class presetIndex {
        <<module>>
        +iconIndexes presetIndexType[]
        +numberIndexes presetIndexType[]
    }

    class KanaConverter {
        <<module>>
        +kanaToAlphabet(kana, mode) string
    }

    class presetIconMaker {
        <<module>>
        +presetIconMaker(svgDoc, color, symbol) Document
    }

    class generateIconPresetTexts {
        <<build script>>
        +assets/iconPresets/*.svg を読み込み（I_* および N_* 両対応）
        +src/generated/iconPresetTexts.ts を生成
    }

    class listOperations {
        <<module>>
        +moveArrayItemsUp(arr, selectedIndexes) newArr, newSelected
        +moveArrayItemsDown(arr, selectedIndexes) newArr, newSelected
        +moveDictItemsUp(dict, orderedKeys, selectedKeys) newDict, swapped, newSelected
        +moveDictItemsDown(dict, orderedKeys, selectedKeys) newDict, swapped, newSelected
    }

    StationList ..> listOperations : 配列上下移動
    LineList ..> listOperations : 辞書上下移動
    IconList ..> listOperations : 辞書上下移動
    StationList ..> createIconFromPreset : 乗換アイコン生成
    LineList ..> createIconFromPreset : 路線アイコン生成
    IconList ..> createIconFromPreset : アイコンプレビュー
    StationParamSetter ..> KanaConverter : かな→ローマ字自動変換
    LineList ..> KanaConverter : かな→ローマ字自動変換
    createIconFromPreset ..> loadIconPresetTexts : SVGプリセット取得
    loadIconPresetTexts ..> generateIconPresetTexts : 生成済みtsを参照
    IconList ..> presetIndex : プリセット一覧取得
    OperationForm ..> presetIndex : 駅アイコンの種類の一覧取得
    StationParamSetter ..> presetIndex : 駅アイコンの種類の一覧取得
```

| モジュール | 説明 |
|---|---|
| `createIconFromPreset.client.ts` | SVGプリセットにシンボル文字・路線色を合成してSVG要素を返す（ブラウザ専用） |
| `loadIconPresetTexts.ts` | `src/generated/iconPresetTexts.ts` から全SVGプリセット（I_* / N_*）を辞書形式で返す |
| `presetIndex.ts` | 路線アイコン・駅アイコンのプリセットの key/name リスト定義 |
| `KanaConverter.tsx` | ひらがな/カタカナ → ローマ字変換（駅名・路線名の英語自動補完） |
| `presetIconMaker.tsx` | SVG DOM にカラー・シンボルを適用するユーティリティ |
| `listOperations.ts` | リスト並び替え共通ユーティリティ（配列系・辞書系それぞれの上下移動関数） |
| `generateIconPresetTexts.js` | ビルド用スクリプト。`assets/iconPresets/*.svg`（I_* / N_* 両対応）を読み込み TypeScript ファイルを生成 |

---

## 6. アイコンプリセット

### プリセット種別一覧

| キー | 名称 | 用途 |
|---|---|---|
| `I_JR_east` | JR東日本 | 路線アイコン |
| `I_JR_west` | JR西日本 | 路線アイコン |
| `I_JR_central` | JR東海 | 路線アイコン |
| `I_tokyo_subway` | 東京地下鉄 | 路線アイコン |
| `I_tokyu` | 東急 | 路線アイコン |
| `I_mono_color` | 単色 | 路線アイコン |
| `I_train_normal1` | 地上路線汎用１ | 路線アイコン |
| `I_train_normal2` | 地上路線汎用２ | 路線アイコン |
| `I_train_subway1` | 地下路線汎用 | 路線アイコン |
| `N_JR_east` | JR東日本 | 駅アイコン |
| `N_JR_west` | JR西日本 | 駅アイコン |
| `N_JR_central` | JR東海 | 駅アイコン |
| `N_JR_hokkaido` | JR北海道 | 駅アイコン |
| `N_JR_shikoku` | JR四国 | 駅アイコン |
| `N_JR_kyusyu` | JR九州 | 駅アイコン |
| `N_sapporo` | 札幌駅 | 駅アイコン（記号欄なし・枠の色は黒で固定。路線カラーは反映しない） |
| `N_tokyo_subway` | 東京地下鉄 | 駅アイコン |
| `N_tokyu` | 東急 | 駅アイコン |

### SVG プリセットの構造

SVGファイル内の予約済みID要素に対して `createIconFromPreset` が値を注入する。

| ID | 役割 |
|---|---|
| `lineColor` | `fill` 属性を引数 `lineColor` で上書き |
| `symbolArea` | 路線記号テキスト描画領域。`<rect>` の `data-style`（JSON）・`x`/`y`/`width`/`height`・`lang` 属性をもとに SVG `<text>` を生成して配置する |
| `numberArea` | 駅番号テキスト描画領域。`symbolArea` と同じロジックで描画 |
| `outline` | アウトライン要素（`outlineWidth > 0` の時のみ追加） |

---

## 7. 表示出力仕様

lcdDisplay システムの詳細仕様は `public/lcdDisplay/doc/` を参照。

### 7.2 オブジェクトツリーシステム

全 lcdParts 要素をオブジェクト化してツリー構造で保持する描画パイプライン。可視/不可視アニメーションおよびパイプライン整理を目的とする。

#### 新規 lcdParts 値

| 値 | 対象 | 説明 |
|---|---|---|
| `group` | `<g>` 要素 | 子要素をツリーに保持するコンテナ。位置調整なし。 |

#### クラス設計

| クラス | 対象 | 親クラス | 主フィールド |
|---|---|---|---|
| `LcdPartsObj` | 基底 | なし | `visible`, `noFilter`, `colorOverride`, 各種レイアウト属性 |
| `GObj` | `<g>` 系コンテナ共通 | `LcdPartsObj` | `_filter`、filter 分割ヘルパー |
| `GroupObj` | トップ `<svg>` / `lcdParts="group"` | `GObj` | `children[]`, `transform` |
| `ArrangeObj` | `lcdParts="arrange"` | `GObj` | 配置ロジック |
| `SlotObj` | `lcdParts="slot"` | `GObj` | スロット配置ロジック |
| `StaticObj` | `lcdParts="static"` | `LcdPartsObj` | `_node`（クローンSVG要素） |
| `TextBoxObj` | `lcdParts="textBox"` | `LcdPartsObj` | テキスト描画 |
| `TextBlockObj` | `lcdParts="text"` | `LcdPartsObj` | 改行対応テキスト描画 |

**`GObj`（新規）**

`<g>` に対応するコンテナクラスの共通基底。`GroupObj` / `ArrangeObj` / `SlotObj` が継承する。

- `_filter` — SVG の `filter` 属性値を保持
- `_createFilteredG()` — `_filter` がある場合にフィルター用サブ `<g>` を生成して返す（ない場合は `null`）
- `_finalizeFilterSplit(container, filteredG)` — 子要素の描画後、`filteredG` に要素があれば `container` の先頭に挿入する（フィルター対象が非フィルター対象の下に描画されるよう順序を保証）

各クラスの `getElement()` は以下のパターンで `GObj` のヘルパーを使用する:
```javascript
const filteredG = this._createFilteredG();
// ... 子要素ループ内:
if (filteredG && !child.noFilter) filteredG.appendChild(el);
else                               container.appendChild(el);
// ループ後:
this._finalizeFilterSplit(container, filteredG);
```

**`GroupObj`**
- `GObj` を継承（従来は独立クラス）
- `LcdPartsObj` が重複して持っていたフィールド（`visible`, `fitX/Y`, `margin` 等）を削除し、`super()` で初期化
- `getElement()` でフィルター分割を使用

**`StaticObj`**
- `LcdPartsObj` を継承（従来は独立クラス）
- `LcdPartsObj` が重複して持っていたフィールド（`visible`, `_animType`, `fitX/Y`, `_domEl` 等）とメソッド（`_evalVisible()`, `setCoordinate()`, `getRealSize()`, `setSize()`）を削除し、`super()` で初期化
- `langChange()` は `_applyVisibleAnim()` を呼び出すよう簡略化
- コンストラクタシグネチャ `(svgDom, drawParams, colorOverride, args)` は変更しない（呼び出し側との互換性維持）

#### `colorOverride` フィールドとツリー伝播

全ノードクラス（`LcdPartsObj` を継承するすべてのクラス）が `colorOverride` フィールドを持つ。

**コンストラクタシグネチャへの追加:**

| クラス | 追加引数 |
|---|---|
| `LcdPartsObj` | 第4引数 `colorOverride = null` |
| `GObj` | 第4引数 `colorOverride = null`（`super()` に渡す） |
| `GroupObj` | 第2引数 `colorOverride = null`（`super(svgDom, null, null, colorOverride)` に渡す） |
| `ArrangeObj` | 第3引数 `colorOverride = null`（`super(svgDom, drawParams, args, colorOverride)` に渡す） |
| `SlotObj` | 第3引数 `colorOverride = null`（同上） |
| `StaticObj` | コンストラクタの第3引数 `colorOverride` を `super(svgDom, drawParams, args, colorOverride)` に渡す |

**ツリー伝播ルール（`_createChildObj` 内）:**

1. 呼び出し側から渡された `colorOverride`（配列展開の個別色）が最優先
2. null の場合は `this.colorOverride`（このコンテナ自身が継承した色）をフォールバックとする
3. これを `effectiveColor` として全子タイプ（arrange / slot / group / static）のコンストラクタに渡す

```javascript
const effectiveColor = colorOverride ?? this.colorOverride;
// static: new StaticObj(svgDom, drawParams, effectiveColor, args)
// group:  new GroupObj(svgDom, effectiveColor)（group自身のlcd-colorが優先）
// arrange: new ArrangeObj(svgDom, childCtx, effectiveColor)
// slot:   new SlotObj(svgDom, childCtx, effectiveColor)
```

**`_buildContainerChildren` への追加引数:**

`parentColorOverride = null` を末尾に追加し、ループ内の `_createChildObj` 呼び出しに渡す。  
グループ子要素のビルド時は、DOM カラーリング（`_applyColorToDOM`）後にそのグループの実効色（`domColor`）を `parentColorOverride` として渡すことで、グループの色が孫要素にも正しく伝播する。

#### `lcd-noFilter` 属性

| 属性 | 対象 | 値 | 説明 |
|---|---|---|---|
| `lcd-noFilter` | 任意の lcdParts 子要素 | `"true"` | 最も近い祖先の `filter` 付きコンテナの影響外に配置する |
| `noFilterZ` | `lcd-noFilter="true"` の要素 | `"up"`（デフォルト）/ `"down"` | フィルター外配置時の z-order。`"up"` = filteredG より上（手前）、`"down"` = filteredG より下（背後） |

`lcd-noFilter="true"` が付いた子要素は、祖先コンテナのどこかに `filter` が存在する場合でも、そのフィルターの影響外に配置される。位置は **`noFilterSink` パターン**（後述）によって座標が保証される。  
`noFilterZ="down"` を指定すると、フィルター付きグループ（filteredG）より **前（DOM上で先）** に挿入されるため、filteredG の内容が手前に重なる。

##### `noFilterSink` パターン（任意の深さの noFilter 対応）

直接の親だけでなく、任意の深さの祖先コンテナの `filter` を回避するための仕組み。

**動作原理:**

1. **`filter` を持つ `GObj` 系コンテナ（ArrangeObj / SlotObj）の `getElement()` が `noFilterSink = []` を生成**し、`ctx` に追加して子へ渡す。
2. **中間コンテナ（GroupObj）は `ctx.noFilterSink` を受け取り、自身の SVG transform でラップしたプロキシ sink を生成して子へ渡す。**  
   プロキシの `push(el)` は `<g transform="...">el</g>` にラップしてから親 sink に転送するため、座標が各段の transform を引き継いだ状態で保持される。
3. **`noFilter=true` の要素は `getElement()` の戻り値を親コンテナに渡す代わりに `ctx.noFilterSink.push(el)` を呼ぶ。**
4. **フィルター付きコンテナが描画後に `sink` の中身を `outer <g>` に追加する** → フィルター外・正しい座標に配置される。

**SVG 出力イメージ:**

```
ArrangeObj(filter="outline")  →  outer <g>
  ├─ <g transform="A">              ← 中間 GroupObj の transform ラッパー（noFilter要素用）
  │    └─ <TextBoxObj/>             ← noFilter=true（フィルター外・正しい座標）
  └─ filteredG <g filter="outline">
       └─ <g transform="A">        ← GroupObj の通常描画
            └─ 他の shapes...       ← フィルター適用
```

**`ctx` の追加フィールド:**

```javascript
ctx = {
    resolveValue,   // 既存
    exprParser,     // 既存
    noFilterSink,   // undefined | Array<{el, noFilterZ}> — undefined=フィルター祖先なし、Array=浮き上がり先
}
```

noFilterSink の各エントリは `{ el, noFilterZ }` オブジェクトで、`el` が配置する SVG 要素、`noFilterZ` が `"up"` または `"down"` を示す。

**`GObj` に集約する4つのヘルパー:**

```javascript
// filter持ちコンテナ用: this._filterがある場合のみnoFilterSink付きのchildCtxを生成する
// 戻り値: { childCtx, sink } — sinkはnullならfilterなし(変更不要)
_openSink(ctx) {
    if (!this._filter) return { childCtx: ctx, sink: null };
    const sink = [];
    return { childCtx: { ...(ctx || {}), noFilterSink: sink }, sink };
}

// _openSinkで生成したsinkの要素をgに追加する（フィルター外配置）
// noFilterZ="down" のエントリは filteredG の前に挿入し、"up" は g の末尾に追加する
_closeSink(sink, g, filteredG) {
    if (!sink) return;
    for (const { el, noFilterZ } of sink) {
        if (noFilterZ === 'down' && filteredG && filteredG.parentNode === g) {
            g.insertBefore(el, filteredG);
        } else {
            g.appendChild(el);
        }
    }
}

// 中間コンテナ（GroupObj）用: ctx.noFilterSinkを受け取り、transformWrappedなプロキシsinkを生成する
// transformStrがない、またはctx.noFilterSinkがない場合はそのまま返す
// 戻り値: { childCtx, flushProxy } — flushProxy()でproxySinkの内容を親sinkへ転送する
// noFilterZごとにグループ化してラップし、親sinkに {el: wrapperG, noFilterZ} として転送する
_proxyChildSink(ctx, transformStr) {
    if (!ctx || !ctx.noFilterSink) return { childCtx: ctx, flushProxy: null };
    if (!transformStr) return { childCtx: ctx, flushProxy: null };
    const parentSink = ctx.noFilterSink;
    const proxySink = [];
    const flushProxy = () => {
        if (!proxySink.length) return;
        // noFilterZ値ごとにグループ化し、それぞれtransformラッパーを生成して親sinkへ転送する
        const groups = {};
        for (const { el, noFilterZ } of proxySink) {
            if (!groups[noFilterZ]) groups[noFilterZ] = [];
            groups[noFilterZ].push(el);
        }
        for (const [noFilterZ, els] of Object.entries(groups)) {
            const w = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            w.setAttribute('transform', transformStr);
            for (const el of els) w.appendChild(el);
            parentSink.push({ el: w, noFilterZ });
        }
    };
    return { childCtx: { ...ctx, noFilterSink: proxySink }, flushProxy };
}

// 子要素の配置先を振り分ける（全GObj系getElement()の子ループ内で使用）
// noFilter=true かつ noFilterSink あり → sink に {el, noFilterZ} をpush（フィルター外へ浮き上がり）
// noFilter=false かつ filteredG あり    → filteredG に追加（フィルター適用）
// それ以外                             → container に追加
_placeChild(el, child, filteredG, container, childCtx) {
    if (child.noFilter && childCtx && childCtx.noFilterSink) {
        childCtx.noFilterSink.push({ el, noFilterZ: child.noFilterZ || 'up' });
    } else if (filteredG && !child.noFilter) {
        filteredG.appendChild(el);
    } else {
        container.appendChild(el);
    }
}
```

**各クラスの `getElement()` での呼び出しパターン:**

`ArrangeObj` / `SlotObj`（filter 保持コンテナ）:
```javascript
const { childCtx, sink } = this._openSink(ctx);
const filteredG = this._createFilteredG();
for (const child of ...) {
    const el = child.getElement(childCtx);
    if (!el) continue;
    this._placeChild(el, child, filteredG, outer, childCtx);
}
this._finalizeFilterSplit(outer, filteredG);
this._closeSink(sink, outer, filteredG);
```

`GroupObj`（中間コンテナ / transform 持ち）:
```javascript
const transformStr = this._hasGroupArea ? `translate(...)scale(...)` : null;
const { childCtx, flushProxy } = this._proxyChildSink(ctx, transformStr);
const filteredG = this._createFilteredG();
for (const child of this.children) {
    const el = child.getElement(childCtx);
    if (!el) continue;
    this._placeChild(el, child, filteredG, g, childCtx);
}
this._finalizeFilterSplit(g, filteredG);
if (flushProxy) flushProxy();
```

#### ファイル変更一覧（GObj 追加・colorOverride 伝播・StaticObj 継承・noFilterSink）

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/GObj.js` | 新規作成 | `GObj` クラス（`LcdPartsObj` 継承）、`_createFilteredG`・`_finalizeFilterSplit`・`_openSink`・`_closeSink`・`_proxyChildSink`・`_placeChild` |
| `public/lcdDisplay/LcdPartsObj.js` | 変更 | `noFilter` / `colorOverride` / `noFilterZ` プロパティ追加、`svgDom=null` ガード追加 |
| `public/lcdDisplay/GroupObj.js` | 変更 | `GObj` 継承、重複フィールド削除、`_proxyChildSink` / `_placeChild` を使用 |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `GObj` 継承、`_openSink` / `_closeSink` / `_placeChild` を使用、`colorOverride` 伝播 |
| `public/lcdDisplay/SlotObj.js` | 変更 | 同上 |
| `public/lcdDisplay/StaticObj.js` | 変更 | `LcdPartsObj` 継承へ変更、重複フィールド・メソッド削除、自身の `lcd-color` を `colorOverride` より優先する判定順に変更 |
| `public/lcdDisplay/index.html` | 変更 | `GObj.js` の `<script>` タグ追加（`LcdPartsObj.js` の直後）|

#### `visible` フィールド仕様

全クラスに `visible: string|null` フィールドを追加する（SVG 属性の生の値を保持）。

| 値 | 挙動 |
|---|---|
| `null` | 常に表示 |
| 文字列 | `ExprParser.eval(visible, resolveValue)` で評価 |

- `ctx = { resolveValue, exprParser }` を `getElement(ctx)` の引数として渡す
- arrange 子要素の `visible` は従来通り `ArrangeObj._createChildObj()` で構築時に評価する（arrange 子のアニメーション対応は将来課題）

#### `isDraw` 属性仕様

`isDraw` は **構築時に静的評価** され、false の場合はオブジェクトをツリーに追加しない（`null` を返す）。`visible` との違い:

| 属性 | false 時の挙動 | langChange 対応 | レイアウト参加 |
|---|---|---|---|
| `visible` | visibility:hidden で非表示（DOM に残る） | あり | する |
| `isDraw` | ツリーに追加しない（オブジェクト自体を生成しない） | なし（静的） | しない |

- SVG 属性名・オブジェクトフィールド名ともに `isDraw`
- 値の構文・評価方法は `visible` と同一（`ExprParser.eval(isDraw, resolveValue)`）
- 評価は `ArrangeObj._createChildObj()` および `Drawer._buildNode()` の **オブジェクト生成直前** に行い、false なら `null` を返してスキップする
- `resolveValue` の構築には `LcdPartsObj.makeResolveValue(drawParams, args)` を使用（args も参照可能）
- `isDraw` は各クラスのフィールドとしては保持しない（評価結果のみ使用）

> **効率化オプション（将来対応）**: 現状は生文字列を保持して描画ごとに `ExprParser.eval` でパース・評価する。高頻度な再評価が必要な場合は `ExprParser.compile(expr)` で AST を生成・保持し、文字列パースを構築時 1 回に限定できる。

#### トラバーサル規則（`Drawer.buildTree()`）

| 要素条件 | 生成オブジェクト |
|---|---|
| トップ `<svg>` | `GroupObj`（ルート） |
| `lcdParts="group"` | `GroupObj`（子要素を再帰的に処理） |
| `lcdParts="static"` | `StaticObj` |
| `lcdParts="textBox"` | `TextBoxObj`（drawParams・args={} で構築） |
| `lcdParts="text"` | `TextBlockObj`（drawParams・args={} で構築） |
| `lcdParts="arrange"` | `ArrangeObj`（`setSize()` まで完了） |
| `lcdParts` なし | **スキップ（子孫ごと無視）** |

#### `Drawer` 更新

```
buildTree()   →  templateSVG を走査しルート GroupObj を構築（this.root に格納）
_buildNode()  →  要素 1 つをオブジェクト化する再帰関数（_traverse / _createText を置換）
draw()        →  defs注入 → buildTree() → root.getElement(ctx) でSVG出力
```

---

### 7.3 テキスト遷移アニメーション

#### 概要

`Drawer.langChange(transTime, gapTime)` の呼び出しで、ツリー上の全オブジェクトが自身の `visible` を再評価し、前回との差分に応じて CSS アニメーションを適用する。`draw()` 実行後に呼ぶことを前提とし、`draw()` 内での再ビルドは行わない。

drawParams の更新 → `langChange()` の呼び出し、という順序を使用側が守ること。

#### アニメーション種別

| 種別 | `lcd-animType` 値 | 消失動作 | 発生動作 |
|---|---|---|---|
| くるくる | `"kuru"` | kuruBottom基準でscaleY 1→0、opacity 1→0、transTime[ms] | kuruTop基準でscaleY 0→1、opacity 0→1、gapTime後にtransTime[ms] |
| フェード | `"fade"` | opacity 1→0、transTime[ms] | opacity 0→1、gapTime後にtransTime[ms] |
| なし | `"nothing"`（省略時デフォルト） | gapTime後に瞬間消滅 | gapTime後に瞬間出現 |

タイムテーブル（消失・発生とも同じ基準時刻から開始）:

```
t=0               t=gapTime           t=gapTime+transTime
|                 |                   |
|--- 消失: transTime かけてアニメーション ----→|
|--- gapTime無表示 ---|--- 発生: transTime ---→|
```

「アニメーションなし」では transTime は使わず、t=gapTime で両者が瞬間切替する。

#### SVGテンプレート属性

| 属性 | 説明 | デフォルト |
|---|---|---|
| `lcd-animType` | `"kuru"` / `"fade"` / `"nothing"` | `"nothing"` |
| `lcd-kuruTop` | くるくる発生のtransform-origin Y座標（SVG座標） | オブジェクトの `y` 値 |
| `lcd-kuruBottom` | くるくる消失のtransform-origin Y座標（SVG座標） | オブジェクトの `y + height` 値 |

#### LcdAnimator クラス（新規）

**ファイル**: `public/jsMojules/utilClass/Animator.js`（既存クラスとは別の新規クラスとして同ファイルに追記）

```
LcdAnimator
├── constructor()
│     — CSS @keyframes（lcd-kuru-in/out, lcd-fade-in/out）を document.head に1回注入
├── applyAppear(element, animType, transTime, gapTime, kuruTop, kuruBottom)
│     1. 進行中のアニメーション・タイマーをキャンセル
│     2. visibility: visible に設定
│     3. 種別に応じた初期状態を設定（kuru: scaleY=0+opacity=0、fade: opacity=0）
│     4. gapTime[ms] 後に CSS animation を適用（nothing はsetTimeoutで visibility 設定のみ）
│     5. animationend でスタイルをクリア（完全表示状態に戻す）
└── applyDisappear(element, animType, transTime, gapTime, kuruTop, kuruBottom)
      1. 進行中のアニメーション・タイマーをキャンセル
      2. CSS animation を即座に適用（nothing は setTimeout で gapTime 後に visibility: hidden）
      3. animationend で visibility: hidden を設定しスタイルをクリア
```

@keyframes は以下4つを定義する:
- `lcd-kuru-in`: `scaleY(0)+opacity:0` → `scaleY(1)+opacity:1`
- `lcd-kuru-out`: `scaleY(1)+opacity:1` → `scaleY(0)+opacity:0`
- `lcd-fade-in`: `opacity:0` → `opacity:1`
- `lcd-fade-out`: `opacity:1` → `opacity:0`

`transform-origin` は CSS animation の前に element.style で直接設定する。

**グローバルインスタンス**: `window.lcdAnimator = new LcdAnimator()` を `index.html` で初期化し、各オブジェクトから参照する。

#### 各オブジェクトへの共通変更（フィールド追加）

全クラス（GroupObj・StaticObj・TextBoxObj・ArrangeObj）に以下を追加する:

| フィールド | 型 | 設定タイミング |
|---|---|---|
| `_domEl` | Element\|null | `getElement()` で生成した要素の参照 |
| `_prevVisible` | boolean | `getElement()` または `_createChildObj()` での初回visible評価結果 |
| `_resolveValue` | Function | visible再評価用（live参照） |
| `_exprParser` | ExprParser | visible再評価用 |
| `_animType` | string | コンストラクタで `lcd-animType` 属性から読み取り |
| `_kuruTop` | number\|null | コンストラクタで `lcd-kuruTop` 属性から読み取り（null=デフォルト） |
| `_kuruBottom` | number\|null | コンストラクタで `lcd-kuruBottom` 属性から読み取り（null=デフォルト） |

`_animType` / `_kuruTop` / `_kuruBottom` は `LcdPartsObj` コンストラクタで読み取り、TextBoxObj・ArrangeObj が継承する。GroupObj・StaticObj はそれぞれのコンストラクタで読み取る。

#### `getElement(ctx)` の変更

全クラス共通:

1. ctx が渡された場合: `this._resolveValue = ctx.resolveValue`、`this._exprParser = ctx.exprParser` を保存
2. `this.visible` を評価（`_resolveValue` が既に設定されていれば ctx=null でも評価可能）
3. 評価結果を `this._prevVisible` に保存
4. DOM要素を生成し `this._domEl` に保存
5. `_prevVisible === false` なら `this._domEl.style.visibility = 'hidden'` を設定
6. **null を返さず** 常にDOM要素を返す

ArrangeObj の `getElement()`:
- 全 children（visible=false 含む）の `getElement()` を呼び出してDOM追加
- 自身の visible 評価は ctx が渡された場合のみ（内部子要素は `_resolveValue` 保持済みのため ctx 不要）

#### ArrangeObj の `_createChildObj()` 変更

- **visible フィルタを削除** — visible=false でも子オブジェクトを常に生成する
- 生成した子に `_resolveValue = LcdPartsObj.makeResolveValue(drawParams, args)` を設定（`drawParams` はDrawerの参照のため変更が自動反映）
- 生成した子に `_exprParser = exprParser` を設定
- 初回visible評価結果を `child._prevVisible` に設定

#### ArrangeObj — `_buildContainerChildren` による arrange/group 共通の子ビルド

arrange と group はどちらも「直接子を走査して子オブジェクトを生成する」ループを持つ。このロジックを共通メソッド `_buildContainerChildren` に抽出し、両者から呼び出す。

```
_buildContainerChildren(svgDom, drawParams, args, skipLcdParts, parentArgMap = {})
  → 子オブジェクトの配列を返す
```

| 引数 | 説明 |
|---|---|
| `svgDom` | 走査対象のコンテナDOM要素 |
| `drawParams` | 描画パラメータ |
| `args` | 親から引き継いだ引数マップ |
| `skipLcdParts` | スキップするlcdParts値（`'arrangeArea'` or `'groupArea'`）|
| `parentArgMap` | このコンテナが `lcd-arg` 属性で宣言した配列マップ（arrange 用、group は `{}`）|

処理内容:
1. `lcdParts === skipLcdParts` の子はスキップ
2. `lcdParts="group"` の子に lcd-color 配列 + groupArea がある場合: 配列要素ごとに `colorOverride` 付きで `_createChildObj` を呼んで展開
3. `lcd-arg="argName:drawParamsVarName"` の子: `argName` が参照時の名前、`drawParamsVarName` が drawParams / parentArgMap 上の変数名。`parentArgMap[drawParamsVarName]` → `LcdPartsObj.resolveDrawParam(drawParamsVarName, drawParams)` の順で解決し、配列なら要素数分コピー。コロンを含まない値は無効として無視する。
4. それ以外: `_createChildObj` を1回呼んで単一オブジェクトを生成

#### `arrangeDirection` 属性

| 属性 | 対象 | 値 | デフォルト | 説明 |
|---|---|---|---|---|
| `arrangeDirection` | `lcdParts="arrange"` | `0` / `1` | `0` | `getElement()` での子要素の配置順。`0` = SVG 記述順（先頭から）、`1` = 逆順（末尾から） |

`arrangeDirection=1` のとき、`getElement()` 内の子要素ループで `[...this.children].reverse()` した順序で配置する。サイズ計算（`setSize()`）は従来どおり SVG 記述順で行うため、各子要素の `getRealSize()` は正しく返る。軸方向の積算（`axisCursor`）は変わらず先頭から開始し、逆順に並んだ子要素を順に配置していく。

変更ファイル: `public/lcdDisplay/GObj.js`（`arrangeDirection` フィールド追加）、`public/lcdDisplay/ArrangeObj.js`（`getElement()` に逆順処理追加）

**lcd-arg の設定側と参照側の書き分け:**

| 用途 | 属性 / 書き方 | 例 |
|---|---|---|
| コピー展開の設定（drawParams参照） | `lcd-arg="argName:varName"` | `lcd-arg="station:dispStationList"` |
| コピー展開の設定（args参照） | `lcd-arg="argName:$parentArg.field"` | `lcd-arg="transferText:$dispStation.transfersText"` |
| lcdText での drawParams 参照 | `#{varName}` | `#{destination}` |
| lcdText での args 参照 | `#{$argName.field}` | `#{$station.name}` |
| visible での args 参照 | `$argName.field` | `$station.isPass == false` |

`argName` と右辺はコロンで必ず区切る。省略形はない。右辺が `$` で始まる場合は `args` を `resolveArgToken` で解決し、それ以外は `drawParams` を `resolveDrawParam` で解決する。

**`argOrder` — 配列展開順の制御:**

`lcd-arg` と同じ要素に `argOrder` 属性を付与することで、配列展開の順序を制御できる。

| 値 | 動作 |
|---|---|
| `"0"`（デフォルト） | 配列の先頭から順に展開（従来通り） |
| `"1"` | 配列を逆順に展開（末尾から先頭へ） |

arrange・slot の `_buildContainerChildren` および slot の `_buildSlotChildren` における lcd-arg 展開ループに適用される。配列の取得自体は変わらず、`forEach` の前に `argOrder="1"` の場合のみ `[...argArray].reverse()` した配列を使う。

`lcdText` のテンプレート展開（`resolveTemplate`）は `#{...}` 構文のみを使用する。`$` で始まる場合は args 参照、それ以外は drawParams 参照として解決する。`visible` 式は `exprParser` 経由のため引き続き `$argName.field` のまま。

**ArrangeObj コンストラクタ**: inline だった子ビルドループを `this._buildContainerChildren(svgDom, drawParams, args, 'arrangeArea', this.arg)` に置き換え。

**`_createChildObj` の group ケース**: group の子ビルドループを `this._buildContainerChildren(domForChildren, drawParams, args, 'groupArea', {})` に置き換え。

#### GroupObj.getElement — `!== undefined` ガード追加

ArrangeObj は子の `getElement` へ `{ debug }` のみの ctx を渡す。GroupObj.getElement で `ctx.resolveValue` / `ctx.exprParser` を無条件に上書きすると、`_createChildObj` で設定した args 込みの `_resolveValue` が `undefined` に書き換わり、GroupObj 自身の `visible` 評価が壊れる。

StaticObj と同様に `!== undefined` ガードを追加する:
```javascript
if (ctx.resolveValue !== undefined) this._resolveValue = ctx.resolveValue;
if (ctx.exprParser   !== undefined) this._exprParser   = ctx.exprParser;
```

#### ArrangeObj のレイアウト変更

- **visible の値はレイアウトに影響しない** — visible=false の子も全サイズでレイアウト計算に参加する
- `_childNaturalSizes` は全子要素（visible=false 含む）の getRealSize() から計算する

#### `langChange()` の実装

**Drawer**:
```javascript
langChange(transTime, gapTime) {
    this.root.langChange(transTime, gapTime);
}
```

**各オブジェクト** に `langChange(transTime, gapTime)` メソッドを追加:
```
1. this.visible が null → visible変化なし → 子要素への伝播のみ実施
2. newVisible = this._exprParser.eval(this.visible, this._resolveValue)
3. newVisible !== this._prevVisible の場合:
   - false→true: lcdAnimator.applyAppear(this._domEl, type, transTime, gapTime, top, bottom)
   - true→false: lcdAnimator.applyDisappear(this._domEl, type, transTime, gapTime, top, bottom)
4. this._prevVisible = newVisible
5. 子要素の langChange(transTime, gapTime) を呼び出し（GroupObj: this.children, ArrangeObj: this.children）
```

kuruTop/kuruBottom のデフォルト値:
- `_kuruTop === null` → `this.y`
- `_kuruBottom === null` → `this.y + this.height`
- GroupObj・StaticObj で y/height が未定義の場合は `0` をフォールバック

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/jsMojules/utilClass/Animator.js` | 追記 | `LcdAnimator` クラスを追加 |
| `public/lcdDisplay/LcdPartsObj.js` | 変更 | `_animType`/`_kuruTop`/`_kuruBottom` フィールド追加 |
| `public/lcdDisplay/StaticObj.js` | 変更 | 上記フィールド＋`_domEl`/`_prevVisible`/`_resolveValue`/`_exprParser`、`getElement()` 変更、`langChange()` 追加 |
| `public/lcdDisplay/GroupObj.js` | 変更 | 同上 |
| `public/lcdDisplay/TextBoxObj.js` | 変更 | `_domEl`/`_prevVisible` 追加、`getElement()` 変更、`langChange()` 追加 |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `_createChildObj()` visible フィルタ削除、レイアウト全参加、`getElement()` 変更、`langChange()` 追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | `langChange()` メソッド追加 |
| `public/lcdDisplay/index.html` | 変更 | `LcdAnimator` インスタンス初期化（`window.lcdAnimator`）、スクリプトタグ追加 |

---

### 7.1 TextDrawer — fontWeight の正規化

`textBox` の `data-style` に Canvas API で無効な値（`"regular"` 等）が `fontWeight` として指定された場合、`getTextWidth()` 内で Canvas に渡す前に `"normal"` に正規化する。これにより `textAnchor: "middle"` / `"end"` 時のテキスト幅計算が正しく行われ、位置ズレを防ぐ。

| ドキュメント | 内容 |
|---|---|
| `doc/overview.md` | システム概要・入出力・内部アーキテクチャ |
| `doc/lcdParts.md` | lcdParts / visible / lcdText 属性仕様 |
| `doc/debug.md` | デバッグDrawerのファイル構成・クラスAPI |

---

### 7.2 TextDrawer — iOS Safari `measureCapHeightRatio` 修正と viewport meta 追加

**問題**: iOS Safari では、`sans-serif` などのシステムフォント generic 名で `ctx.font` を設定すると `ctx.textBaseline` が `'alphabetic'`（デフォルト）にリセットされる場合がある。現在のコードは `ctx.textBaseline = 'top'` を先に設定しているため、font 設定後にリセットされると cap 高さの測定が誤った値になる。

**影響**: `measureCapHeightRatio` が実際の cap height より小さい値を返す → `getFontSize` が過大なフォントサイズを算出 → `sans-serif` 指定のテキストが枠より大きく表示される（`BIZ UDGothic` 等の named font は非影響）

**修正1: `TextDrawer.js` `measureCapHeightRatio`**  
`ctx.textBaseline = 'top'` を `ctx.font` 設定の**後**に移動する（iOS がフォント設定時に baseline をリセットしても上書きできるようにする）。これにより開始位置のずれが解消される。

**修正2: `lcdDisplay/index.html` — `lang="ja"` 削除（サイズずれの根本原因）**  
iOS では CSS の generic フォントファミリー（`sans-serif`）の解決がドキュメントの `lang` 属性に依存する。  
- デバッグ環境: `<html lang="ja">` → `sans-serif` = 日本語系フォント（Hiragino Sans 等）  
- 本番環境: `<html>` (lang なし) → `sans-serif` = Latin 系フォント（SF Pro 等）  
- Canvas の `measureCapHeightRatio`: lang コンテキストなし → Latin 系フォントで測定  

デバッグ環境では SVG が Hiragino Sans で描画するが測定は SF Pro のキャップハイト比で行うため、フォントサイズがずれる。  
`<html lang="ja">` を `<html>` に変更し、本番と同じフォント解決にする。

**修正3: `lcdDisplay/index.html`**  
本番環境（`display.html`）に合わせ viewport meta を追加する。これにより iOS の仮想ビューポート（980px）によるスケール差異を排除する。

**修正4: `TextDrawer.js` `getTextWidth` — generic フォントファミリーのクォート除去**  
`getTextWidth` は Canvas のフォント文字列を `'${styleJson.fontFamily}'` と single quote で囲んで組み立てている。CSS 仕様では `sans-serif` 等の generic フォントファミリーはクォートなしで使う必要があり、クォートすると「sans-serif という名前の具体的なフォント」として解釈されてフォールバックする。iOS では、このフォールバック先フォントが SVG の `font-family: sans-serif`（クォートなし）と異なるため、Canvas 幅測定値 < SVG 実描画幅 となり右側にはみ出す。本番環境では文字列長が常に `maxWidth` を超えて `textLength` 圧縮が適用されるため露出しない。

Generic フォントファミリー名（`sans-serif`, `serif`, `monospace`, `cursive`, `fantasy`, `system-ui`）は quote なし、スペースを含む named font（`BIZ UDGothic` 等）は quote ありとする。

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/jsMojules/utilClass/TextDrawer.js` | バグ修正 | `measureCapHeightRatio` で `ctx.textBaseline = 'top'` を `ctx.font` 設定後に移動 |
| `public/jsMojules/utilClass/TextDrawer.js` | バグ修正 | `getTextWidth` で generic フォントファミリーをクォートしない |
| `public/lcdDisplay/index.html` | 変更 | `<html lang="ja">` → `<html>`（`lang` 属性を削除して本番と同じ `sans-serif` フォント解決にする） |
| `public/lcdDisplay/index.html` | 変更 | `<meta name="viewport" content="width=device-width, initial-scale=1.0">` 追加（既適用） |

---

### 7.2b lcdDisplay デバッグ画面 ツールバー仕様

`public/lcdDisplay/index.html` のツールバー（`#svg-toolbar`）に配置するボタンとキーボードショートカットの一覧。

| ボタン | キー | 対象パラメータ | 動作 |
|---|---|---|---|
| 言語切替 | `L` | `langId` | 0→1→2→0 サイクル（`langChange()` アニメーション遷移） |
| runState | `R` | `runState` | 0→1→2→0 サイクル（再描画） |
| isTerminal | `T` | `isTerminal` | boolean トグル（再描画） |
| direction | `M` | `direction` | 0→1→0 トグル（再描画） |
| isDrawTime | `E` | `isDrawTime` | boolean トグル（再描画） |
| isDrawLineName | `N` | `isDrawLineName` | boolean トグル（再描画） |
| isDrawNextStation | `S` | `isDrawNextStation` | boolean トグル（再描画） |

入力欄（`INPUT`・`TEXTAREA`）にフォーカスがある場合はキーボードショートカットを無視する。

変更ファイル: `public/lcdDisplay/index.html`（ボタン追加、`doDirectionToggle` 関数追加、`M` キーハンドラ追加）

---

### 7.3 lcdParts="numbering" — NumIconObj の実装

`rect` 要素の範囲内に駅アイコン（路線記号＋駅番号）を表示する lcdParts。

#### 属性仕様

| 属性 | 説明 |
|---|---|
| `lcd-numKey` | NumIconDrawer のプリセットキー。`#{...}` / `$...` テンプレート展開対応 |
| `symbolText` | 路線記号テキスト。テンプレート展開対応 |
| `numberText` | 駅番号テキスト。テンプレート展開対応 |
| `lineColor` | 路線カラー。テンプレート展開対応 |
| `lcd-minComRatio` | 最小圧縮率（0〜1）。`setSize` でアイコンサイズが `naturalSize × minComRatio` を下回らないよう保護する |

#### サイズ規則

- `min(width, height)` を `naturalSize` とし、左/上詰めの正方形が描画範囲
- `flexible = false` と同等: `setSize(w, h)` では縮小のみ（拡大しない）
- `lcd-minComRatio` が設定されている場合、`setSize(w, h)` で決定するアイコンサイズが `naturalSize × minComRatio` を下回らない（axis・cross 両方向に適用）
- `realWidth = realHeight`（常に正方形）

#### デバッグ環境での読み込み

`drawParams.json` に `numIconPresetKeys` 配列を追加し、`Drawer.load()` で drawParams ロード後に各キーの SVG プリセットを `/iconPresets/${key}.svg` から fetch して `NumIconDrawer` を初期化する。

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/NumIconObj.js` | 変更 | `setSize` に `lcd-minComRatio` 下限保護を追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | `load()` に numIconDrawer 初期化を追加、`_buildNode` に `numbering` 追加、`arrangeCtx` に `numIconDrawer` を追加 |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `_createChildObj` に `numbering` 追加 |
| `public/lcdDisplay/drawParams.json` | 変更 | `numIconPresetKeys` 配列を追加 |
| `public/lcdDisplay/index.html` | 変更 | `NumIconObj.js` スクリプトタグ追加 |
| `public/lcdDisplay/headerSVG.svg` | 変更 | テスト用 numbering 要素を追加 |

---

### 7.4 Drawer — defaultLineSVG の読み込みとツリー統合

デバッグ環境の `Drawer` に `defaultLineSVG.svg` のフェッチ・ツリー構築・出力統合を追加する。

#### 仕様

- `_fetchSVG()` に HTTP 非 2xx 時の `throw` を追加し、ファイルが存在しない場合を検出できるようにする。
- `load()` で `./defaultLineSVG.svg` を `headerSVG.svg` と同様の手順（フェッチ→パース→`_normalizeSVGDefsRefs`）でフェッチする。ファイルが存在しない場合（`_fetchSVG` が throw した場合）は警告を出して `this.defaultLineSVG = null` とし、処理を続行する。
- `buildTree()` で `this.defaultLineSVG` から `this.defaultLineRoot`（`GroupObj`）を構築する（`templateSVG` → `root` と同様の手順）。`defaultLineSVG` が `null` の場合は空の `GroupObj` のままにする。
- `draw()` が返す `<g>` は **defaultLine のツリー → header のツリー** の順に子要素を結合して返す。
- `langChange()` は `defaultLineRoot` → `root` の順に両 root へ伝播する。

#### 変更ファイル

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/Drawer.js` | 変更 | `_fetchSVG` に `res.ok` チェック追加、`load()` に defaultLineSVG フェッチ追加、`buildTree()` に defaultLineRoot 構築追加、`draw()` を defaultLine+header 結合に変更、`langChange()` を両 root 伝播に変更 |

---

### 7.5 lcdParts="group" — groupArea による範囲定義と拡大縮小

`lcdParts="group"` の `<g>` 要素に範囲定義と拡大縮小機能を追加する。配下の static・textBox・arrange 等あらゆる子要素を SVG transform でまとめて変形できる。

#### groupArea の指定

`<g lcdParts="group">` の直接子として `lcdParts="groupArea"` を持つ `<rect>` を置く。このrectがグループの「自然サイズ」を定義し、レンダリングはされない（arrangeArea と同様）。

```svg
<g lcdParts="group">
  <rect lcdParts="groupArea" x="100" y="50" width="200" height="100" />
  <rect lcdParts="static" x="105" y="55" width="190" height="90" fill="..." />
  <g lcdParts="textBox" x="105" y="55" width="190" height="40" .../>
</g>
```

`groupArea` rect は `_buildNode` で `null` を返す（未知の lcdParts）ため、GroupObj の children には追加されない。

#### 拡大縮小仕様

- `setSize(width, height)` を呼ぶと、自然サイズ（groupArea の width/height）から指定サイズへの拡大率 `sx = width/naturalWidth`、`sy = height/naturalHeight` を算出する。
- 拡大・縮小どちらも適用する（NumIconObj の縮小のみとは異なる）。
- スケールは子要素の属性を書き換えるのではなく、出力 `<g>` に SVG transform を設定することで適用する。これにより static・textBox・arrange 等あらゆる子タイプに対してスケールが効く。
- transform 式: `translate(this.x - areaX*sx, this.y - areaY*sy) scale(sx, sy)`

#### `getRealSize()` / `setSize()` の返値

- groupArea が存在する場合: `setSize()` 後は指定サイズを返す。初期値は自然サイズ（groupArea の width/height）。
- groupArea が存在しない場合: `getRealSize()` は `{ width: 0, height: 0 }` を返し、`setSize()` は何もしない。

#### `setCoordinate(x, y)` の仕様

- `this.x = x`、`this.y = y` を更新する。
- `getElement()` 内で transform に反映される（translate の tx/ty が再計算される）。
- groupArea が存在しない場合: `this.x / this.y` は更新されるが、レンダリングへの影響はない。

#### arrange 配下への対応

groupArea を持つ group 要素は ArrangeObj の子要素としても機能する。

- `ArrangeObj._createChildObj()` に `lcdParts="group"` のケースを追加し、`new GroupObj(svgDom)` を生成する（再帰的に子要素をビルド）。
- GroupObj のコンストラクタに ArrangeObj が参照するレイアウト属性フィールドを追加する（`fitX`・`fitY`・`flexible`・`minComRatio`・`margin`・`verticalAlign`・`horizontalAlign`）。これらは SVG 属性から読み取り、未指定時はデフォルト値を使用する。

| フィールド | SVG 属性 | デフォルト値 | 説明 |
|---|---|---|---|
| `minComRatio` | `lcd-minComRatio` | `0` | axis 方向の最小圧縮率（0〜1）。`0` = 完全に自由に圧縮可能。`1` = 圧縮不可（自然サイズを保持）。`LcdPartsObj` コンストラクタで `parseFloat` し、`NaN` の場合は `0` とする。 |
- groupArea なしの group は `getRealSize()` が `{0, 0}` を返すため、arrange のレイアウトには参加しない。

#### lcd-arg による複数コピー生成（arrange 配下）

arrange 配下の group に `lcd-arg="argName:drawParamsVarName"`（または省略形 `lcd-arg="argName"`）を設定すると、配列の要素数分コピーして並べられる。args は group の子要素（textBox・static 等）にも伝播する。

- `_buildContainerChildren` が `lcd-arg` を `argName:drawParamsVarName` の形でパースし（コロンなしは無視）、`parentArgMap[drawParamsVarName]` → drawParams フォールバックの順で配列を取得。
- 配列要素ごとに `childArgs = { ...args, [argName]: element }` を作って `_createChildObj` を呼ぶ。
- `_createChildObj` 内で group の子オブジェクトを構築する際、`args` が再帰呼び出しに渡されるため、nested textBox の `#{$argName.field}` テンプレートや visible 式も正しく解決される。
- GroupObj.getElement では `ctx.resolveValue` / `ctx.exprParser` が `undefined` の場合は上書きしない（`!== undefined` ガード）。

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/GroupObj.js` | 変更 | groupArea 検出、`_sx`・`_sy`・`_areaX`・`_areaY` フィールド追加、`getRealSize()`・`setSize()`・`setCoordinate()` 追加、`getElement()` に transform 出力を追加、レイアウト属性フィールドを追加 |
| `public/lcdDisplay/StaticObj.js` | 変更 | `<g>` + staticArea 対応コード（`_takeSnapshot()`・`_applyScale()`・`_scalePath()`・range 関連フィールド・setSize range 実装・getElement transform ブロック）を削除し、`StaticObj` を `<rect>` 等の単一要素のみに戻す |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `_createChildObj()` に `lcdParts="group"` のケースを追加、コンストラクタの lcd-color 配列展開チェックを staticArea → groupArea に更新 |

---

### 7.6 lcd-color 属性によるfill設定

`lcdParts="static"` / `lcdParts="group"` / `lcdParts="textBox"` 要素に `lcd-color` 属性を追加し、`fill` を動的に設定できるようにする。

#### 値の記法

| 記法 | 例 | 動作 |
|---|---|---|
| CSS 色リテラル | `#FF0000`・`rgb(0,255,0)`・`rgba(...)`・`hsl(...)` など | そのまま `fill` に設定 |
| SVG グラデーション参照 | `url(#gradientId)` | そのまま `fill` に設定（defs に定義されたグラデーションを参照） |
| drawParams 変数名 | `nowStation.lineColor`・`sectionColors` | ドット記法でdrawParamsを解決した値を使用 |
| args 参照 | `$sectionColor`・`$sectionColor[0]` | args を解決した値を使用 |

判定: `#`・`rgb(`・`rgba(`・`hsl(`・`hsla(`・`url(` で始まる場合は色リテラル（または参照値）としてそのまま使用、`$` で始まる場合は args 参照、それ以外は drawParams 変数名として扱う。

- `url(#...)` 指定時は mulShadow の乗算処理は適用されない（グラデーションfillはRGBパースができないためスキップ）

#### 適用対象

- `lcdParts="static"` の図形要素（`rect` 等）に `lcd-color` がある場合: その要素自身の `fill` に設定する。
- `lcdParts="static"` の `<g>` 要素、または `lcdParts="group"` に `lcd-color` がある場合: 配下の全図形要素の `fill` に一括設定する。
- `lcdParts="textBox"` に `lcd-color` がある場合: `data-style` の `fill` に設定し、テキスト色として反映する。スカラー値のみ対応（配列の場合は先頭要素を使用）。

#### スカラー値の適用

drawParams 変数がスカラー（単一色）の場合、またはCSS色リテラルの場合:

- `lcdParts="static"`: StaticObj コンストラクタで `this._node` に直接適用する。
- `lcdParts="group"` の場合: 子要素ビルド前にsvgDomをクローンし、クローン内の全shape要素にfillを適用してから各子オブジェクトを構築する。これにより static・textBox 等あらゆる子タイプに対して色が反映される。
  - ArrangeObj._createChildObj（group ケース）と Drawer._buildNode（group ケース）の両方で処理する。
- `lcdParts="textBox"`: TextBoxObj コンストラクタで `lcd-color` 属性を `StaticObj._resolveLcdColor` で解決し、`this._style.fill` に設定する（TextDrawer に渡す styleJson に反映される）。

#### lcd-color の階層優先ルール

入れ子になった `<g>` 要素にそれぞれ `lcd-color` がある場合、**階層が深い方（内側）の `lcd-color` を優先する**。

- 再帰traversal時に `currentColor` を引き継ぎ、各要素が自身の `lcd-color` を持つ場合はそれで `currentColor` を上書きしてからサブツリーへ伝播する。
- 図形要素（`rect` 等）が自身に `lcd-color` を持つ場合も同様に自身の色を優先する。

```
例:
<g lcdParts="group" lcd-color="outerColor">
  <rect />                        ← outerColor が適用される
  <g lcd-color="innerColor">
    <rect />                      ← innerColor が適用される（優先）
  </g>
</g>
```

**`lcdParts="static"` 要素の自身の `lcd-color` とコンテキスト伝播色（`colorOverride`）の優先順位:**

`lcdParts="static"` 要素が自身に `lcd-color` 属性を持つ場合、親グループから伝播された `colorOverride` より **自身の `lcd-color` を優先する**。  
`colorOverride` は自身の `lcd-color` を持たない `static` 要素にのみ適用される（フォールバック）。

```
例:
<g lcdParts="group" lcd-color="rootSection.color">
  <rect lcdParts="static" />               ← rootSection.color が適用される（colorOverride）
  <rect lcdParts="static" lcd-color="#555555" />  ← #555555 が優先（自身のlcd-colorが勝つ）
</g>
```

**StaticObj コンストラクタの判定順序:**
1. 自身の `lcd-color` 属性が存在する → `_resolveLcdColor` で解決して適用
2. 自身の `lcd-color` がなく `colorOverride` がある → `colorOverride` を適用
3. どちらもない → 色変更なし

#### 配列値の扱い

drawParams 変数が配列の場合:

- **arrange 配下かつ groupArea あり**: 配列要素ごとに group オブジェクトをコピーし、各コピーに対応する色を配下の全 shape 要素へ適用する。コピーは arrange の通常レイアウト（敷き詰め）で配置される。
- **上記以外**（standalone、または groupArea なし）: 配列の最初の要素の色のみを使用し、コピーしない。

#### 実装詳細

- `StaticObj._resolveLcdColor(attr, drawParams, args)` 静的メソッド: 色リテラル・グラデーション参照判定（`#`・`rgb(`・`rgba(`・`hsl(`・`hsla(`・`url(` で始まる場合はそのまま返す） → `$` プレフィックスなら `LcdPartsObj.resolveArgToken` で args を解決 → それ以外は `LcdPartsObj.resolveDrawParam` で drawParams を解決して返す。
- `StaticObj._applyColorToDOM(containerEl, baseColor, drawParams, args)`: `args` パラメータを追加し、内側 `lcd-color` 解決時に `_resolveLcdColor(attr, drawParams, args)` を呼ぶ。
- `StaticObj` コンストラクタ: `args` パラメータを追加し、`_resolveLcdColor(attr, drawParams, args)` に渡す。
- `ArrangeObj._createChildObj()` の static ケース: `new StaticObj(svgDom, drawParams, colorOverride, args)` と `args` を渡す。
- `ArrangeObj._createChildObj()` の group ケース: `_resolveLcdColor` / `_applyColorToDOM` の呼び出しに `args` を追加。
- `Drawer._buildNode()` の group ケース: `_resolveLcdColor` / `_applyColorToDOM` の呼び出しに `args={}` を追加。

#### ブラケット記法によるインデックスアクセス

`resolveArgToken` / `resolveDrawParam` において、`[n]` 記法による配列インデックスアクセスをサポートする。

- パース時に `[n]` を独立したキーとして分解する（例: `sectionColor[0]` → `['sectionColor', '0']`）
- 配列に対して数値インデックスでアクセスする（`val[0]` など）
- ドット記法との混在も可能（例: `$station.colors[1]`）
- 実装: トークンを `.` で分割した後、各キーの末尾に `[n]` がある場合は `[n]` 部分を取り出して別キーとして扱う

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/StaticObj.js` | 変更 | コンストラクタに `drawParams`・`colorOverride` 追加、`_resolveLcdColor()`・`_applyColor()`・`_applyColorToShapes()` 追加 |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | コンストラクタループに lcd-color 配列展開を追加、`_createChildObj()` に `colorOverride` 引数とgroup向けスカラー色適用を追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | `_buildNode()` の group ケースに lcd-color スカラー適用を追加 |

---

### 7.7 lcdParts="mulShadow" — グラデーション乗算影

#### 概要

`lcdParts="mulShadow"` は影指定専用の新しい lcdParts 値（`<rect>` 要素）。自身は描画されず、`shadowId` 属性で対応付けた対象要素の fill に対してグラデーション乗算結果を構築時に直接適用する（CSS `mix-blend-mode` を使わない）。

#### 属性

| 属性 | 対象要素 | 値 | 説明 |
|---|---|---|---|
| `lcdParts="mulShadow"` | 影指定 rect | — | 影指定要素。自身は描画しない |
| `fill="url(#gradientId)"` | 影指定 rect | SVG グラデーション参照 | 乗算に使うグラデーションを defs から参照 |
| `x, y, width, height` | 影指定 rect | 数値 | グラデーションの絶対座標変換に使用する rect の範囲 |
| `shadowId="N"` | 影指定 rect | 文字列 | この影の識別子 |
| `shadowId="id1, id2, ..."` | 対象要素 | カンマ区切り文字列 | 適用する影をカンマ区切りで複数指定可能 |
| `shadowId=""` | 対象要素 | 空文字列 | 祖先から伝播された影を明示的に無効化する |

- `shadowId` は影指定 rect と対象要素の両方に付ける
- 対象要素の `shadowId` はカンマ区切りで複数指定でき、指定した順に逐次乗算して1つのグラデーションに統合する
- 対象が `<g>` の場合、配下の全 shape 要素（rect・path 等）に適用する

**`shadowId` による上書きルール:**

子要素が `shadowId` 属性を**明示的に持つ**場合（空文字含む）、祖先から伝播されてきた `activeShadows` を上書きする。

| 子の `shadowId` | 動作 |
|---|---|
| 属性なし | 祖先の影をそのまま継承（従来通り） |
| `shadowId="someId"` | 指定したIDの影を使用（祖先の影を上書き） |
| `shadowId=""` | 影を無効化（祖先の影を上書きして影なしにする） |

この上書きは当該要素とその子孫全体に適用される（上書き後の `activeShadows` が子ツリーへ伝播する）。

#### グラデーション座標の変換

影指定 rect のグラデーション（`fill="url(#...)"` で参照）は `gradientUnits="objectBoundingBox"` の % 形式で定義する。適用時に rect の絶対座標へ変換する。

```
mulShadow rect: x=rx, y=ry, width=rw, height=rh
元グラデーション (objectBoundingBox): x1%, y1%, x2%, y2%

変換後 (userSpaceOnUse):
  abs_x1 = rx + x1% * rw
  abs_y1 = ry + y1% * rh
  abs_x2 = rx + x2% * rw
  abs_y2 = ry + y2% * rh
```

変換後の絶対座標は全対象シェイプで共通に使用する。

#### 乗算計算と新グラデーション生成（複数影の統合）

対象シェイプごとに以下を実行する:

1. シェイプの現在の fill（ソリッドカラー）をパース → base color Cb (R, G, B)
2. 先頭 shadow のグラデーション軸（絶対座標変換後の x1,y1→x2,y2）を出力グラデーションの座標系とする
3. 全 shadow のストップ絶対位置を先頭軸に射影してオフセットリストをマージ（ソート済み）
4. 各オフセット t で全 shadow を**逐次乗算**（CSS multiply + source-over, αb=1 前提）:
   ```
   result(t) = Cb × f1(t) × f2(t) × ...   where fi(t) = αi(t) × Ci(t)/255 + (1 - αi(t))
   異なる軸の shadow は先頭軸上の点を各軸に射影して ti を求めて補間する
   ```
5. 統合後のストップ列で新 `linearGradient` を defs に1つだけ動的生成（ID は自動採番）
6. シェイプの `fill` を `url(#新ID)` に設定

#### 処理パイプライン（プリパス）

`_buildContainerChildren`（ArrangeObj）および `Drawer._buildNode`（group ケース）の子要素ループ前にプリパスを実行する:

1. 子要素から `lcdParts="mulShadow"` を収集 → `{ shadowId, gradientId, rect }` のリスト
2. `shadowId` が一致する対象要素をクローンし、グラデーション乗算を適用
3. 以降の処理ではクローンを元 svgDom の代わりに使用
4. `lcdParts="mulShadow"` 自体はオブジェクト生成せずスキップ

#### ctx への defsEl 追加

動的生成 `linearGradient` の挿入先として、`_ctx` に `defsEl`（SVG defs DOM 要素）を追加する。`Drawer` は `this._defsEl` を ctx に含めて渡す。

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `_buildContainerChildren` にプリパス追加、新静的メソッド群追加、`_ctx` に `defsEl` を追加、`shadowId` 上書きロジック追加 |
| `public/lcdDisplay/SlotObj.js` | 変更 | `shadowId` 上書きロジック追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | `_buildNode` の group ケースにプリパス追加、ctx に `defsEl` を追加 |

---

### 7.8 lcdParts="slot" — スロット配置

#### 概要

`lcdParts="slot"` は `<g>` 要素に付与するコンテナ。slotArea で定義した領域を等間隔の `slotNum` 点に区切り、子要素を `slotPoint` 属性で指定した位置に配置する。

#### 属性

| 属性 | 対象要素 | 値 | 説明 |
|---|---|---|---|
| `lcdParts="slot"` | `<g>` | — | スロット配置コンテナ |
| `slotNum` | slot `<g>` | 数値または式（デフォルト: 1） | スロット数。drawParams / args の値を参照する式を記述可能 |
| `axis` | slot `<g>` | `"x"`（デフォルト）/ `"y"` | 主軸方向（x: 横、y: 縦） |
| `setPoint` | slot `<g>` | `"edge"`（デフォルト）/ `"center"` | スロット座標の計算モード（後述） |
| `slotStart` | slot `<g>` | `"start"`（デフォルト）/ `"end"` | `slotPoint="auto"` 要素の割り当て開始方向 |
| `interval` | slot `<g>` | 数値（デフォルト: 0） | スロット間の間隔（px）。`setPoint="center"` の場合のみ座標計算に影響する |
| `lcdParts="slotArea"` | slot 直接子 `<rect>` | — | スロット領域の範囲を定義する |
| `slotPoint` | slot 直接子要素 | 数値または式（0 始まり）/ `"auto"` | 配置先スロット番号。`"auto"` を指定すると自動割り当て（後述） |

#### 動的評価

`slotNum` および `slotPoint`（数値の場合）は `ExprParser.evalNumber()` で評価される。

- **`slotNum`**: slot `<g>` 要素が属するスコープの `drawParams` と `args` を使用して評価する。
- **`slotPoint`**: 各子要素のオブジェクト構築時点のスコープで評価する。`lcd-arg` 展開がある場合は、展開後の `args`（例: `$dispStation`）を使用して要素ごとに個別に評価する。`"auto"` の場合は数値評価を行わず自動割り当て対象とする。

評価結果は整数に丸めて使用する。評価結果が数値でない場合や範囲外の場合はその子要素をスキップする。`slotPoint` 属性がない要素は引き続きスキップする。

#### ExprParser.evalNumber() — 数値式評価メソッド

`ExprParser` に `evalNumber(expr, resolveValue)` メソッドを追加する。`eval()` が boolean 固定であるのに対し、`evalNumber()` は数値を返す。

対応する構文:

| 種別 | 例 |
|---|---|
| 数値リテラル | `3`, `0`, `-1` |
| 変数参照 | `numStations`, `$dispStation.slotIndex` |
| 加減算 | `numStations + 1`, `count - 2` |
| 乗除算 | `total * 2`, `width / 3` |
| 括弧 | `(a + b) * 2` |
| 単項マイナス | `-n` |

演算子の優先順位は通常の算術規則（`*`/`/` > `+`/`-`）に従う。変数は `resolveValue` で解決する。ゼロ除算の場合は `NaN` を返す。

変更ファイル: `public/lcdDisplay/ExprParser.js`（`evalNumber` メソッド追加、`tokenize` に `+`・`-`・`*`・`/` トークン追加）

#### ExprParser.eval() — 不等号演算子の追加

`eval()` の `parseComparison` に以下の比較演算子を追加する。

| 記法 | トークン | 意味 |
|---|---|---|
| `!=` | `NEQ` | 不等 |
| `<`  | `LT`  | より小さい |
| `>`  | `GT`  | より大きい |
| `<=` | `LTE` | 以下 |
| `>=` | `GTE` | 以上 |

**数値比較の規則**: 両辺が数値に変換できる場合は数値比較、それ以外は文字列比較（`==` と同一の規則）。

**`tokenize()` の変更点**:
- `!=` を `!` より先にチェックして `NEQ` トークンを生成する（`!` 単体は引き続き `NOT`）
- `<=`・`>=` を `<`・`>` より先にチェックする
- 識別子スキャンの終端文字に `<`・`>` を追加する

変更ファイル: `public/lcdDisplay/ExprParser.js`（`tokenize` にトークン追加、`parseComparison` に演算子追加）

#### スロット位置の計算（setPoint）

slotArea の主軸方向の先頭座標を S、長さを L とする。

**`setPoint="edge"`（デフォルト）**

| slotNum | 位置 |
|---|---|
| 1 | S + L/2（中心のみ） |
| N > 1 | 位置_i = S + i / (N-1) × L　（i = 0 … N-1） |

例: slotNum=3 → S, S+L/2, S+L（両端＋中心）

**`setPoint="center"`**

スロット領域を interval で区切り、各スロットセル幅 `w = (L - (N-1) × interval) / N` の中心に座標を置く。

| 位置 |
|---|
| 位置_i = S + i × (w + interval) + w / 2　（i = 0 … N-1） |

interval = 0 のとき `w = L/N` となり、位置_i = S + (i + 0.5) × L / N（各セル中心）

例: slotNum=3, interval=0 → S+L/6, S+L/2, S+5L/6（各セル中心）

#### slotPoint="auto" — 自動スロット割り当て

`slotPoint="auto"` を指定した子要素は、明示的 `slotPoint` 数値を持つ要素が使用済みのスロットを除いた残りのスロットに、DOM 順で順番に割り当てられる。

**割り当てアルゴリズム:**

1. 数値 `slotPoint` を持つ全子要素を構築し、使用済みスロット番号のセットを収集する
2. `slotStart="start"`: スロット 0 → N-1 の順に未使用スロットをリストアップ
   `slotStart="end"`: スロット N-1 → 0 の順に未使用スロットをリストアップ
3. `slotPoint="auto"` の子要素を DOM 順に走査し、リストから先頭のスロットを順に割り当てる
4. 利用可能スロット数を超えた `auto` 要素は配置しない

**例（slotNum=5、スロット2を数値指定済み、slotStart="start"）:**

利用可能スロット = [0, 1, 3, 4] → auto要素1番目→0, 2番目→1, 3番目→3, …

#### 子要素の配置ルール

- **主軸**: 子要素の中心が slotPoint に対応するスロット座標と一致するように移動する
- **交差軸**: slotArea の交差軸方向中心に揃える
- `slotPoint` 属性のない要素はスキップする
- `slotPoint="auto"` は自動割り当て後、スロット範囲外になった場合はスキップする
- `getRealSize()` で非ゼロサイズを返すオブジェクトのみ対象とする（path / polygon 単体は不可）

#### 対応子要素

arrange と同じ lcdParts 種別が使用可能: `arrange`, `slot`, `group`, `static`, `textBox`, `numbering`

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/SlotObj.js` | 新規作成 | SlotObj クラス |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `_createChildObj` に `slot` ケース追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | `_buildNode` に `slot` ケース追加 |
| `public/lcdDisplay/index.html` | 変更 | `SlotObj.js` の `<script>` タグ追加 |

#### 追加機能のファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/SlotObj.js` | 変更 | `setPoint`・`slotStart` 読み取り、`slotPoint="auto"` 自動割り当てロジック、`setPoint="center"` 座標計算 |
| `public/lcdDisplay/SlotObj.js` | 変更 | `interval` 読み取り、`setPoint="center"` 座標計算への interval 反映 |

---

### 7.9 lcd-funcDef / lcd-funcCall — SVG内関数定義と呼び出し

#### 概要

入力SVG内に「関数定義」と「関数呼び出し」を記述できる仕組み。定義側で描画内容を再利用可能なまとまりとして宣言し、呼び出し側でその内容を任意の矩形領域に非均等伸縮して配置する。ツリーシステム構築前の事前プロセスとして DOM を書き換えるため、既存のオブジェクトツリー処理はそのまま使用する。

---

#### 定義側: `lcd-funcDef`

```svg
<g lcd-funcDef="[関数名]">
  <rect lcdParts="funcArea" x="…" y="…" width="…" height="…" />
  <!-- コンテンツ要素（あらゆるlcdParts要素を記述可能） -->
</g>
```

| 項目 | 仕様 |
|---|---|
| 対象要素 | SVG直下の **トップレベル `<g>`** のみ有効。ネストされた配下にある `lcd-funcDef` は無視する |
| `lcdParts="funcArea"` | 定義領域の基準矩形。直接子 `<rect>` に付与する。この rect の x/y/width/height を「元サイズ」として使用する |
| コンテンツ要素 | funcArea 以外のすべての直接・間接子要素 |
| 表示 | 非表示・非レンダリング。ツリーシステムは funcDef `<g>` を処理しない |

---

#### 呼び出し側: `lcd-funcCall`

```svg
<rect lcd-funcCall="[関数名]" x="…" y="…" width="…" height="…" />
```

| 項目 | 仕様 |
|---|---|
| 対象要素 | SVG内の任意の場所に配置可能な `<rect>` |
| rect の役割 | 配置先領域（target area）を x/y/width/height で指定する。この rect 自体はレンダリングされない |
| 同名関数の複数呼び出し | 可能。毎回独立したクローンを展開する |
| 属性の引き渡し | `lcd-funcCall`・`x`・`y`・`width`・`height`・`fill` を除く呼び出し元 rect の全属性を、展開後の各トップレベル要素ノードにコピーする（既存属性は上書き） |

---

#### 事前プロセスの動作

`Drawer.buildTree()` 呼び出し前に `Drawer._resolveFuncCalls(svgDoc)` を実行し、SVG DOM を書き換える。

1. **funcDef の収集**: SVGルートの直接子 `<g>` で `lcd-funcDef` 属性を持つものをすべて走査し、`funcName → { funcAreaRect, contentNodes[] }` のマップを構築する。`contentNodes` は funcArea rect を除いた残りの子ノード（テキストノードを含む）のリスト。収集後、funcDef `<g>` 自体は SVG DOM から取り除く。

2. **funcDef 内 funcCall の展開（ネスト対応）**: 全 funcDef の収集が完了した後、各 funcDef の `contentNodes` 内に含まれる `lcd-funcCall` を展開する。一時的な `<g>` コンテナに contentNodes を移し、そのコンテナに対して funcCall 展開（スケール・オフセット・クローン・属性コピー・DOM置換）を実行する。展開後のコンテナ子ノード列を新しい `contentNodes` とする。これにより funcDef が別の funcDef を参照できる。

3. **funcCall の解決**: SVG DOM 全体（書き換え後）を走査し、`lcd-funcCall` 属性を持つ `<rect>` をすべて列挙する。各 funcCall rect に対して以下を実行する:
   - **スケール計算**: funcArea の width/height を元サイズ、funcCall rect の width/height を目標サイズとして非均等スケールを計算する。
     ```
     sx = callWidth  / funcAreaWidth
     sy = callHeight / funcAreaHeight
     ```
   - **オフセット計算**: funcArea の左上 (ax, ay) が funcCall rect の左上 (cx, cy) に対応するよう移動量を計算する。
     ```
     tx = cx - ax*sx
     ty = cy - ay*sy
     ```
   - **クローン生成・インライン展開**: `contentNodes` の各ノードを `cloneNode(true)` で深コピーし、**座標属性を直接書き換え**てスケール・移動を適用する（`_scaleNode`）。transform 属性は使用しない。
   - **属性コピー**: `lcd-funcCall`・`x`・`y`・`width`・`height`・`fill` を除く呼び出し元 rect の全属性を収集し、各トップレベルクローン要素ノードに設定する（既存属性は上書き）。
   - **DOM置換**: スケール済みクローンを funcCall `<rect>` の直前に `insertBefore` で挿入し、rect を `removeChild` で除去する。**ラッパー `<g>` は使用しない**（`lcdParts` なしの `<g>` に包むと ArrangeObj が子要素としてスキップするため）。

4. **結果**: 置換後の SVG DOM をそのまま `buildTree()` に渡す。ツリーシステムは展開済みの通常要素として処理する。

---

#### ファイル変更一覧

#### `_scaleNode(el, sx, sy, tx, ty)` の動作

SVG要素の座標属性を再帰的に直接書き換える。transform ではなく属性値を変換するため、`filter` 等の効果がスケール後座標に正しく適用される。

- `transform="translate(a,b)"` 属性がある場合: tx/ty にbake-in（`tx' = a*sx+tx`）して transform を除去し、子を再帰処理する
- 上記以外の transform（rotate 等）がある場合: `translate(tx,ty) scale(sx,sy)` を前合成して終了（子再帰不要）
- `transform` なし: 要素種別に応じて座標属性を書き換え、子要素を再帰処理する

| 要素 | 書き換える属性 |
|---|---|
| `rect`, `image`, `foreignObject` | `x`, `y`, `width`, `height` |
| `circle` | `cx`, `cy`, `r`（min(sx,sy) でスケール） |
| `ellipse` | `cx`, `cy`, `rx`, `ry` |
| `line` | `x1`, `y1`, `x2`, `y2` |
| `text`, `tspan` | `x`, `y`, `dx`, `dy` |
| `use` | `x`, `y`, `width`, `height` |
| `polygon`, `polyline` | `points` 各座標値 |
| `path` | `d` 属性（`_scalePath` で変換） |

#### `_scalePath(d, sx, sy, tx, ty)` の動作

SVGパスの `d` 属性を非均等スケール変換する。絶対コマンド（大文字）は sx/sy+tx/ty、相対コマンド（小文字）は sx/sy のみ適用する。`A`/`a` コマンドの x-rotation・largeArcFlag・sweepFlag はスケールしない。

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/Drawer.js` | 変更 | `_resolveFuncCalls(svgElement)`・`_scaleNode(el, sx, sy, tx, ty)`・`_scalePath(d, sx, sy, tx, ty)` を追加。`load()` の正規化処理直後に `_resolveFuncCalls` を呼び出す |

---

### 7.10 transform — 要素変換

ツリーシステム上の要素に SVG 標準の `transform` 属性による変換を付与する機能。入力 SVG 要素に記述された `transform` 属性を、`getElement()` の出力に対してそのまま反映する。

#### 対象要素

| クラス | ファイル |
|---|---|
| `TextBoxObj` | `TextBoxObj.js` |
| `ArrangeObj` | `ArrangeObj.js` |
| `GroupObj` | `GroupObj.js` |
| `NumIconObj` | `NumIconObj.js` |
| `SlotObj` | `SlotObj.js` |
| `StaticObj` | `StaticObj.js` |

#### 実装方法

`LcdPartsObj`（基底クラス）のコンストラクタで `transform` 属性を読み取り、`_transform` フィールドに保持する。各対象クラスはそれぞれの `getElement()` の末尾で `_wrapTransform(el)` を呼ぶ。

##### `_wrapTransform(el)` — 変換ラッパー生成

`_transform` が未指定または空の場合は `el` をそのまま返す。指定されている場合は以下の処理を行う：

1. `<g transform="（_transform の値）">` 要素を生成し、`el` を子として追加する
2. ラッパー `<g>` を返す

既存の `el` に設定されている `transform` 属性は変更しない。

##### コンストラクタでの読み取り

`LcdPartsObj` のコンストラクタで以下を読み取る：

```js
this._transform = attr('transform') || null;  // null なら変換なし
```

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/LcdPartsObj.js` | 変更 | コンストラクタで `_transform` を読み取る。`_wrapTransform(el)` メソッドを追加 |
| `public/lcdDisplay/TextBoxObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |
| `public/lcdDisplay/ArrangeObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |
| `public/lcdDisplay/GroupObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |
| `public/lcdDisplay/NumIconObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |
| `public/lcdDisplay/SlotObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |
| `public/lcdDisplay/StaticObj.js` | 変更 | `getElement()` 末尾で `_wrapTransform` を呼び出す |

---

### 7.11 ページシステム — lcdDisplay デバッグ環境

ボディ部分を複数の SVG ページに切り替えられる仕組み。ヘッダーは固定、ボディのみ切り替える。

#### フォルダ構成

```
public/lcdDisplay/
  pageInput/
    tokyu/
      header/
        headerSVG.svg        （ヘッダー定義、<defs> を含む）
      body/
        defaultLineSVG.svg   （ボディ定義、<defs> を含む）
        （追加ページ）.svg   （同様に <defs> を含む）
  drawParams.json            （移動なし）
  iconList.json              （移動なし）
  defs.svg                   （廃止）
```

`defs.svg` は廃止する。グラデーション・フィルター等の defs 要素は各 SVG ファイルが独自の `<defs>` セクションとして保持する。

#### drawParams.Pages

```json
"Pages": ["defaultLineSVG.svg", ...]
```

- 要素はファイル名のみ（パスなし）。`pageInput/tokyu/body/` 以下を基準とする
- 空配列または未定義の場合はボディ部分を何も表示しない

#### defs の出力処理

描画時に header SVG と body SVG それぞれの `<defs>` 直下の子要素を収集し、重複を除外して出力 SVG の `<defs>` に注入する。

- 重複判定は `id` 属性値による。同名 id が複数存在する場合は最初に現れた方を採用し、後続を捨てる
- `id` を持たない defs 子要素はすべて出力に含める

#### 初期化時のプリフェッチ

`load()` 時に `drawParams.Pages` の全要素を並列フェッチし、正規化・funcCall 展開まで済ませてキャッシュする。`pageReload()` はキャッシュ済みの SVG を使用するため追加フェッチは発生しない。

#### pageReload() の動作

1. `drawParams.Pages` の現在インデックスを 1 進める（末尾の次は先頭に戻る）
2. キャッシュ済みの body SVG を取り出す
3. ツリーを再構築して再描画する
4. `drawParams.Pages` が空または未定義の場合は body を空にして再描画する

#### デバッグ環境のトリガー

| 操作 | 動作 |
|---|---|
| 「ページ切替」ボタン | `pageReload()` を呼び出して再描画 |
| `P` キー | 同上（入力欄フォーカス中は無効） |

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/lcdDisplay/pageInput/tokyu/header/headerSVG.svg` | 新規（移動） | `headerSVG.svg` を移動し `<defs>` を追加 |
| `public/lcdDisplay/pageInput/tokyu/body/defaultLineSVG.svg` | 新規（移動） | `defaultLineSVG.svg` を移動し `<defs>` を追加 |
| `public/lcdDisplay/defs.svg` | 廃止 | 各 SVG ファイルへ内容を移管 |
| `public/lcdDisplay/drawParams.json` | 変更 | `Pages` フィールドを追加 |
| `public/lcdDisplay/Drawer.js` | 変更 | 読み込みパスを新構成に変更。defs 収集・重複除外・注入処理を追加。`pageReload()` メソッドを追加 |
| `public/lcdDisplay/index.html` | 変更 | 「ページ切替 [P]」ボタンを追加。`P` キーハンドラを追加 |

---

### 7.12 TextDrawer — createIconTextByArea の letterSpacing 対応

#### 概要

`createIconTextByArea`（コロン区切りのアイコン付きテキスト描画）において、アイコンを 1 文字として扱い、`letterSpacing` で指定した間隔をアイコン間・テキスト間・アイコンとテキスト間のすべてに適用する。

#### 文字単位数のカウント

テキストセグメントは文字数（`.length`）、アイコンは 1 としてカウントする。空文字セグメントはカウントしない。

例: `:M::D:` → アイコン2個 → 総単位数 = 2  
例: `:M:東急` → アイコン1 + テキスト2文字 → 総単位数 = 3

#### letterSpacing の解決

| styleJson.letterSpacing の型 | 解決方法 |
|---|---|
| オブジェクト `{"2": "30px"}` | 総文字単位数をキーとして値を取り出す。キーが存在しない場合は 0px |
| 文字列 `"30px"` | そのまま使用 |
| 未指定 | 0px |

解決した letterSpacing をテキストセグメントへの `createByArea` 呼び出し時にも渡す（テキスト内部の文字間隔にも適用される）。

#### 幅の算出と圧縮

1. 各ユニットの自然幅を算出する
   - アイコン: `height` px
   - テキスト: `getTextWidth(text, fontSize, resolvedStyleJson)` の返り値
2. N ユニット間に letterSpacing を N-1 箇所挿入した総自然幅を計算する
3. 総自然幅 > maxWidth の場合: `scale = maxWidth / 総自然幅` を全ユニット幅・間隔に均等適用

#### 配置

ユニットを左から順番に配置する。最後のユニットの後には gap を加えない。

| ユニット種別 | 処理 |
|---|---|
| テキスト | `createByArea(text, nowX, y+offset, unitWidth, height*textHeightRatio, resolvedStyleJson, lang)` |
| アイコン（base64） | `<image>` 要素を生成。`width` に圧縮後の unitWidth を設定 |
| アイコン（preset） | `numIconDrawer.createNumIconFromPreset` を呼び出し。geometry.width に unitWidth を設定 |

#### ファイル変更一覧

| ファイル | 変更種別 | 内容 |
|---|---|---|
| `public/jsMojules/utilClass/TextDrawer.js` | 変更 | `createIconTextByArea` を書き換え。固定テキスト幅割り当てを廃止し、letterSpacing を考慮した自然幅ベースの配置に変更 |

---

### データ受け渡し

```
設定エディタ  ──(JSON.stringify)──▶  localStorage['lcdStrage']  ──▶  display.html
```

### 対応表示タイプ

| 値 | ファイル | 対象車両 |
|---|---|---|
| `tokyu` | `public/display.html` | 東急スタイル |

表示タイプは運用ごとの設定（`operation.displayType`。7.52節）。225系（`Display_JW-225.html`）・E131系（未実装）は選択肢から外した（ファイルは残す）。

### 表示SVGファイル構成と読み込み処理

表示ロジックの明確化のため、入力SVGファイルをヘッダー・ボディ種別ごとに分割して管理する。

#### ファイル分割方針

`public/displaySvg/tokyu/` 以下の `header-body.svg`（1ファイル）を以下4ファイルに分割する。

| ファイル名 | 含む要素 | 対応Drawer |
|---|---|---|
| `defs.svg` | `<defs id="defs">` （全グラデーション・フィルター） | — （全Drawer共通参照元） |
| `header.svg` | `<rect id="background">` / `<g id="header">` | HeaderDrawer |
| `defaultLine.svg` | `<g id="body-defaultLine">` / `<g id="footer">` | DefaultLineDrawer、OverLineDrawer、FooterDrawer |
| `platform.svg` | `<g id="body-platform">` / `<image id="platform-jitubutu">` | PlatformDrawer、TransferDrawer |

- グラデーション・フィルターはすべて `defs.svg` に集約し、他ファイルはJSで参照する
- `defs` の取得元は `defs.svg`、`background` の取得元は `header.svg`
- `viewBox` の基準は `header.svg` の値を使用する
- `header.svg` / `defaultLine.svg` / `platform.svg` 内のグラデーション・フィルター参照は `url(./defs.svg#id)` 形式の外部参照で記述し、SVG単体プレビュー（ブラウザ・VSCode拡張等）で正しく描画されるようにする
- ランタイムでは `display.js` の `normalizeSVGDefsRefs()` が外部参照 `url(./defs.svg#id)` をローカル参照 `url(#id)` に変換してから `LCDController` へ渡す

#### 読み込み処理（`display.js`）

4ファイルを並列フェッチして `LCDController` に渡す。

```javascript
const [defsSVG, headerSVG, defaultLineSVG, platformSVG] = await Promise.all([
    getSVGElementFromUrl(`/displaySvg/tokyu/defs.svg`),
    getSVGElementFromUrl(`/displaySvg/tokyu/header.svg`),
    getSVGElementFromUrl(`/displaySvg/tokyu/defaultLine.svg`),
    getSVGElementFromUrl(`/displaySvg/tokyu/platform.svg`),
]);
lcdController = new LCDController(settings, defsSVG, headerSVG, defaultLineSVG, platformSVG, numIconPresets, displaySVG);
```

グローバル変数 `mapSVG` は廃止し、各SVGは `LCDController` コンストラクタへの引数としてのみ渡す。

#### `LCDController` コンストラクタ変更

```
変更前: constructor(setting, mapSVG, numIconPresets, displaySVG)
変更後: constructor(setting, defsSVG, headerSVG, defaultLineSVG, platformSVG, numIconPresets, displaySVG)
```

各Drawerへ渡すSVG:

| Drawer | 渡すSVG |
|---|---|
| `HeaderDrawer` | `headerSVG` |
| `FooterDrawer` | `defaultLineSVG` |
| `DefaultLineDrawer` | `defaultLineSVG` |
| `OverLineDrawer` | `defaultLineSVG` |
| `PlatformDrawer` | `platformSVG` |
| `TransferDrawer` | `platformSVG` |

`createLCD()` 内での取得元:
- `defs` → `this.defsSVG`
- `background` → `this.headerSVG`

---

### 行先データのフォールバック（`LCDController.getOperation`）

以下の 2 段階で末尾停車駅の情報を行先データに補完する。

**「末尾停車駅」の定義：** `stationList` のうち `isPass` が `false` の最後の駅。該当駅がなければ `stationList` の最後の要素を使用する。

#### ① operation 自体が存在しない場合

`operationDict` が空、または現在の区間の `station.operationId` に対応するエントリが存在しない場合（`nowOperation === null`）、全フィールドをデフォルト値で構成した **フォールバック operation オブジェクト** を生成する（行先フィールドは後述の ② で補完）。

**運用の決定ロジック（`LCDController.getOperation`）:**

- 停車中（posState=2）: `nowStation.operationId` で `operationDict` を参照する
- 走行中・直前（posState=0,1）: `prevStation.operationId`（前駅の `operationId`）で `operationDict` を参照する（「まもなく」段階はまだ前区間の運用を使用）
- `operationId` が空文字または `operationDict` にキーが存在しない場合: `nowOperation = null` とし、フォールバック処理へ進む

#### ② 行先パラメータが空の場合（① の後に必ず実施）

`nowOperation` の行先関連フィールドを、末尾停車駅の対応する値で上書きする。上書きする条件は 7.49節のとおり（`isAutoDestination` が `true` なら値の有無にかかわらず上書き、`false` なら上書きしない）。下表の固定値の項目は従来どおり、空文字・`null`・`undefined` の場合に補完する。

| operation フィールド | 参照元（末尾停車駅） |
|---|---|
| `destination` | `.name` |
| `destinationKana` | `.kana` |
| `destinationEng` | `.eng` |
| `destinationNum` | `.numIcon.number` が空でなければ `.numIcon.symbol` と半角スペースで連結した文字列（例: `"JY 01"`。記号が空なら駅番号のみ）。`parseStationNumber` で路線記号と駅番号に戻せる形にする |
| `destinationColor` | `.numIcon.color` |
| `destinationNumIconKey` | `.numIcon.presetKey` |

※ 行先の駅アイコンの3項目は、駅データが `numIcon` サブオブジェクトに移ったあとも旧フィールド（`.number`・`.lineColor`・`.numIconPresetKey`）を参照していて補完されていなかったため、参照先を `numIcon` に改めた。路線をまたぐ駅でも、終点に着く側の路線である `numIcon`（`numIconNext` ではない）を使う。
| `carNumber` | `"1"`（固定） |
| `trainType` | `"普通"`（固定） |
| `trainTypeEng` | `"Local"`（固定） |
| `trainTypeColor` | `"#0185ff"`（固定） |
| `trainTypeBackColor` | `""`（固定） |
| `isStart` | `false`（固定） |

---

### drawParams — `trainTypeChange` フィールド

`ProgressController.getDrawParams()` が返す drawParams に `trainTypeChange` フィールドを追加する。

```
drawParams.trainTypeChange = {
    rootType:        { name, eng, backColor }  // 現在の運用の種別
    arrowType:       { name, eng, backColor }  // 次の運用の種別
    changeStation:   { name, eng }             // 次運用最初の駅（種別変更駅）
    rootLine:        { name, eng }             // 現在の参照駅の lineId が指す路線名
    arrowLine:       { name, eng }             // 種別変更駅の lineId が指す路線名
    rootSection:     { color }                 // 現在の区間の路線色（停車中なら次区間）
    arrowSection:    { color }                 // 次運用最初の区間の路線色
    leftSection:     { color }                 // 現在の運用の最後の区間の路線色
    rightSection:    { color }                 // 次運用最初の区間の路線色
    isDrawLinename:  boolean                   // rootLine と arrowLine が全フィールド一致するとき true
}
```

| フィールド | 取得元 |
|---|---|
| `rootType.name` | 現在の運用（フォールバック適用済み）の `trainType` |
| `rootType.eng` | 現在の運用の `trainTypeEng` |
| `rootType.backColor` | 現在の運用の `trainTypeBackColor` |
| `arrowType.name` | 次の運用（operationDict から直接取得、フォールバックなし）の `trainType` |
| `arrowType.eng` | 次の運用の `trainTypeEng` |
| `arrowType.backColor` | 次の運用の `trainTypeBackColor` |
| `changeStation.name` | 種別変更駅（最初に operationId が変わる駅）の `name` |
| `changeStation.eng` | 種別変更駅の `eng` |
| `rootLine.name` | `lineDict[参照駅.lineId].name`（参照駅 = 現在運用を決定した駅） |
| `rootLine.eng` | `lineDict[参照駅.lineId].eng` |
| `arrowLine.name` | `lineDict[種別変更駅.lineId].name` |
| `arrowLine.eng` | `lineDict[種別変更駅.lineId].eng` |
| `rootSection.color` | 現在の区間の路線色。posState=2（停車中）なら `lineDict[currentStation.lineId].color`（次区間）、それ以外は `lineDict[prevStation.lineId].color` |
| `arrowSection.color` | 次運用最初の区間の路線色 = `lineDict[種別変更駅.lineId].color` |
| `leftSection.color` | 現在の運用の最後の区間の路線色 = `lineDict[種別変更駅直前の駅.lineId].color` |
| `rightSection.color` | 次運用最初の区間の路線色 = `lineDict[種別変更駅.lineId].color`（`arrowSection.color` と同値） |
| `isDrawLinename` | `rootLine` と `arrowLine` のいずれかのフィールドが異なるとき `true`、全フィールド一致のとき `false` |

次の運用が存在しない場合（`hasNextOperation=false`）でも `trainTypeChange` フィールドは常に生成し、各フィールドを空文字で埋めた構造体を返す。`trainTypeChange.svg` 側で表示条件（type=2）によって非表示にされるため、`null` にはしない。

---

## 8. ファイル入出力

### 設定ファイル（JSON）

`settingType` オブジェクトをそのまま JSON シリアライズしたファイル。拡張子は `.json`。

**インポート時の補完処理：**
ファイル読み込み時に `mergeProperties` 関数で、JSONに存在しないフィールドを初期値で補完する。これにより旧バージョンの設定ファイルも互換動作する。

### ローカルストレージ

| キー | 内容 |
|---|---|
| `lcdStrage` | `settingType` の JSON 文字列 |

---

## 9. 乗換案内テキスト記法

`stationType.transferText` / `transferTextEng` フィールドでは、アイコンの埋め込みに以下の記法を使用する。

```
:アイコンキー:路線名
```

例：
```
:TY:東急東横線
:MG:東急目黒線
```

`iconDict` に登録されたキーを `:key:` 形式で記述すると、表示側で対応するアイコン画像に置換される。

---

### 7.13 ArrangeObj — cross 方向圧縮対応 (`setSize` 修正)

#### 問題

y 軸 arrange が子要素の高さを圧縮した場合（例: 88px → 61.5px）、子要素の x 軸 arrange は `setSize(width, 61.5)` を受け取る。  
しかし `setSize` 内の pass1・pass3 では `_childNaturalSizes[i].height`（構築時の 88px）をそのまま cross 方向サイズとして使い続けていたため、子要素のアイコン・テキストが構築時の高さで自然幅を計算してしまい、圧縮後の高さ基準より広い自然幅が算出される。その結果、実際には十分なスペースがあるにもかかわらず横方向も過剰に圧縮された。

#### 修正方針

`setSize` の pass1・pass3 で `crossNatural` を使う箇所を `Math.min(crossNatural, actualCross)` に変更する。

- `actualCross = isX ? this.height : this.width`（`setSize` 冒頭で更新済みの圧縮後サイズ）
- cross が圧縮されていない場合は `min` の結果が変わらないため後方互換

#### 変更箇所

| ファイル | 対象 |
|---|---|
| `public/lcdDisplay/ArrangeObj.js` | `setSize` pass1・pass3 の `crossSize` 算出ロジック |

#### 修正内容

**pass1（fit 子要素の自然サイズ取得）**

```javascript
// 修正前
const crossSize = crossFit ? INFINITE : crossNatural;
// 修正後
const actualCross = isX ? this.height : this.width;
const crossSize = crossFit ? INFINITE : Math.min(crossNatural, actualCross);
```

**pass3（最終 setSize）**

```javascript
// 修正前
const crossSize = (isX ? child.fitY : child.fitX) ? (isX ? this.height : this.width) : crossNatural;
// 修正後
const actualCross = isX ? this.height : this.width;
const crossSize = (isX ? child.fitY : child.fitX) ? actualCross : Math.min(crossNatural, actualCross);
```

---

### 7.14 ArrangeObj — 入れ子 arrange の内部固定幅を考慮した均等圧縮

#### 問題

arrange が 2 段以上入れ子になっている場合、外側 arrange が子要素の幅を均等圧縮する際、子 arrange の内部構造（固定要素の存在）が考慮されない。

**具体例**：外側 x 軸 arrange に 2 つの転送項目（子 arrange）が並ぶ。
- 項目 A：アイコン（固定 88px）＋テキスト（自然幅 200px）→ 自然幅計 288px
- 項目 B：アイコン（固定 88px）＋テキスト（自然幅 150px）→ 自然幅計 238px
- 利用可能幅：400px（interval 40px を除いた 360px）

**現在の動作**（一律圧縮）:
- 圧縮率 = 360 / (288+238) = 0.684
- 項目 A → 197px（テキスト 197-88-10=99px、テキスト圧縮率 99/200 = 49.5%）
- 項目 B → 163px（テキスト 163-88-10=65px、テキスト圧縮率 65/150 = 43.3%）
→ テキストの圧縮率が項目によって異なる

**期待する動作**（内部固定幅を考慮した圧縮）:
- 固定幅合計 = 88+10 + 88+10 = 196px
- 自由幅合計 = 200+150 = 350px
- 自由要素への圧縮率 = (360-196) / 350 = 164/350 ≈ 46.9%
- 項目 A → (88+10) + 200×0.469 = 98+93.7 = 191.7px
- 項目 B → (88+10) + 150×0.469 = 98+70.3 = 168.3px
→ テキストの圧縮率が両項目で同一（46.9%）

#### 設計

各子要素に **`getMinAxisSize(isX)`** メソッドを追加し、「自由要素をすべて 0 に圧縮したときの最小 axis サイズ」を再帰的に計算する。

| 要素種別 | `getMinAxisSize(isX)` の返し値 |
|---|---|
| **ArrangeObj（axis 方向がクエリと一致）** | `子要素の getMinAxisSize の合計 + interval合計` |
| **ArrangeObj（cross 方向、fitX/Y あり）** | `0`（外から与えられるサイズに適応できる） |
| **ArrangeObj（cross 方向、fitX/Y なし）** | `realWidth / realHeight`（固定サイズ） |
| **リーフ要素** | `naturalAxisSize × minComRatio` |

`setSize` の pass2 で `minAxisSizes` を算出し、`_calcAxisSizes` へ渡す。

#### `_calcAxisSizes` の変更

引数を `minComRatios[]`（相対比率）から `minSizes[]`（絶対最小幅）に変更し、以下の一段計算に置き換える。

```
fixedTotal      = Σ minSizes[i]
freeNaturals[i] = naturalSizes[i] − minSizes[i]
freeTotal       = Σ freeNaturals[i]
availableForFree = availableForContent − fixedTotal
ratio           = availableForFree / freeTotal
target[i]       = minSizes[i] + freeNaturals[i] × ratio
```

**フォールバック**（`freeTotal ≤ 0` または `availableForFree ≤ 0`）：全要素を均等圧縮。

#### `minAxisSizes` の算出タイミング

外側 arrange の pass1（`child.setSize(INFINITE, crossSize)` 呼び出し後）に計算する。このとき fit 子 arrange の `_axisSizes` は最新状態になっているため、`getMinAxisSize` が正確な値を返せる。

fit でない子（`hasFitAxis = false`）は `_axisSizes` が未更新の可能性があるため、`naturalSize × child.minComRatio` を保守的な最小値として使用する。

最終的な `minAxisSizes[i]` は内部最小値と外部 `minComRatio` 制約の大きい方をとる:
```
minAxisSizes[i] = max(computedInternalMin, naturalSizes[i] × child.minComRatio)
```

#### 変更箇所

| ファイル | 対象 |
|---|---|
| `public/lcdDisplay/ArrangeObj.js` | `getMinAxisSize(isX)` メソッド追加、`setSize` pass2、`_calcAxisSizes` 全面変更 |

---

### 7.15 TextDrawer — `createIconTextByArea` のアイコン固定オプション（`isComIcon`）

#### 概要

アイコン交じりテキスト描画時に、テキスト圧縮の際にアイコンを縮小しないオプションを追加する。

`textBox` 要素の `data-style` に `"isComIcon"` フィールドを追加する。

| 値 | 動作 |
|---|---|
| `false`（デフォルト） | アイコンを固定幅として扱う。テキスト部分のみ圧縮して残りのスペースに収める。 |
| `true` | 全ユニット（アイコン・テキスト）を均等な比率で圧縮する（従来動作）。 |

#### `isComIcon: false` 時のアルゴリズム

アイコンを arrange における `minComRatio=1` 要素と同様に扱う。

```
iconFixedWidth    = Σ アイコンユニットの自然幅（= height）
allGapsWidth      = letterSpacingPx × (units.length − 1)
textTotalNatural  = Σ テキストユニットの自然幅

fixedTotal        = iconFixedWidth + allGapsWidth
availableForText  = width − fixedTotal
```

- `availableForText > 0` かつ `textTotalNatural > 0`：
  `textRatio = availableForText / textTotalNatural` をテキストユニットのみに適用。アイコンは `height` のまま。
- それ以外（テキストなし or 固定要素だけで超過）：
  全ユニットを均等比率で圧縮するフォールバック（`isComIcon: true` と同じ計算）。

#### letterSpacing の扱い

`isComIcon: false` の場合、ユニット間の letterSpacing 間隔はすべて固定値（`letterSpacingPx` のまま）として扱い、スケーリングしない。

#### 変更箇所

| ファイル | 対象 |
|---|---|
| `public/jsMojules/utilClass/TextDrawer.js` | `createIconTextByArea` |

---

### 7.16 ArrangeObj — y軸 arrange の列左端揃え（`arrange-alignDepth`）

#### 概要

y軸 arrange 内に複数の x軸 arrange（行）が縦に並ぶ構造において、対応する列位置の左端 x 座標を全行間で揃えるオプションを追加する。

#### 新属性

| 属性 | 対象 | 型 | デフォルト | 説明 |
|---|---|---|---|---|
| `arrange-alignDepth` | `lcdParts="arrange"`（y軸のみ有効） | 整数 ≥ 1 | なし（無効） | 指定した深さまで、対応する列の左端を全行間で揃える |
| `arrange-lineAlign` | `lcdParts="arrange"`（y軸のみ有効） | `"center"` / `"left"` | `"center"` | 列数が異なる行グループ間の左端揃えモード。`"center"` = グループごとに独立してコンテナ内中央揃え。`"left"` = 全グループの開始 x を `min(startX)` に統一して左端を揃える |

#### 対象構造

```
[外側 y軸 arrange: arrange-alignDepth="N"]
  ├─ [行A: x軸 arrange]          ← 深さ1の「行」
  │    ├─ [列A-0: 任意要素]
  │    ├─ [列A-1: x軸 arrange]   ← 深さ2の「行」（axis="x" の場合のみ対象）
  │    │    ├─ [列A-1-0]
  │    │    └─ [列A-1-1]
  │    └─ [列A-2: 任意要素]
  └─ [行B: x軸 arrange]
       ├─ [列B-0: 任意要素]
       ├─ [列B-1: x軸 arrange]
       │    ├─ [列B-1-0]
       │    └─ [列B-1-1]
       └─ [列B-2: 任意要素]
```

#### 動作仕様

**深さ1の動作（列左端を揃える）:**

1. 外側 y軸 arrange の直接子要素のうち x軸 ArrangeObj を「行」として収集する（`lcd-arg` 展開による生成物も同様に扱う）
2. 行を「直接子要素の数」でグループ化し、同数グループ内の行同士でのみ揃えを行う
3. 各列位置 `i` について、グループ内全行の自然幅の最大値 `maxWidth[i]` を計算する
4. 各行の列 `i` は `maxWidth[i]` を有効自然幅として使用し、圧縮のベースとする

**深さ2以上の動作:**

深さ1の処理に加えて、各列位置 `i` に対応する子要素が x軸 ArrangeObj である場合、それらを「行」として再帰的に同じ揃え処理を深さ `N-1` で適用する。

**圧縮との兼ね合い:**

強制された自然幅（maxWidth）は最小自然幅として機能する。全行が同一の強制幅から始まり、同一の利用可能幅（外側 arrange の幅）を受け取るため、通常の圧縮アルゴリズムにより全行で同一の圧縮率が適用され、圧縮後も列左端の揃えが維持される。

#### アルゴリズム（絶対 x 座標配置方式）

`setSize` のセンタリングフローに依存せず、`_prepareAlignment` が列ごとの **絶対 x 座標** を事前計算し、`getElement` 時に直接配置する。

**`_prepareAlignment(rows, depth, containerX, containerWidth, containerAlign)` メソッド（新規）:**

```
rows:           揃え対象の x軸 ArrangeObj の配列
depth:          残り深さ
containerX:     このグループの配置基準となるコンテナ左端 x（初回: 外側 arrange の this.x）
containerWidth: コンテナ幅（初回: 外側 arrange の this.width）
containerAlign: コンテナの水平揃え（初回: 外側 arrange の horizontalAlign）

Step 1: 列数ごとにグループ化
  groups = groupBy(rows, r => r.children.length)

Step 2: 各グループで列最大幅・全体幅を計算、必要に応じて圧縮
  for each (colCount, groupRows) in groups:
    for each row in groupRows:
      row._forcedAxisSizes = null; row._alignedColPositions = null
      row.setSize(INFINITE, row.height)   // 自然幅計測
      natWidths[row] = [...row._axisSizes]
    maxWidths[i]  = max(natWidths[row][i])  for all row in groupRows
    wholeWidth    = sum(maxWidths) + interval × max(0, colCount − 1)

    // wholeWidth > containerWidth の場合、_calcAxisSizes で圧縮する
    finalWidths = maxWidths
    if wholeWidth > containerWidth:
      minSizes[i] = maxWidths[i] × max(row.children[i].minComRatio for each row)
      finalWidths = _calcAxisSizes(maxWidths, minSizes, containerWidth, interval)
    finalWholeWidth = sum(finalWidths) + interval × max(0, colCount − 1)

Step 3: containerAlign からグループの開始 x を求める
  if containerAlign == 'center':
    startX = containerX + (containerWidth − finalWholeWidth) / 2
  else:  // 'left'
    startX = containerX
  // ← Step 2&3 を全グループ分収集してから Step 3.5 へ

Step 3.5: arrange-lineAlign="left" の場合、全グループのstartXを統一する
  if _lineAlign == 'left' and グループ数 > 1:
    minX = min(startX for each group)
    for each group: startX = minX

Step 4: 各列の絶対 x 座標を設定し、行に記録する
  cumX = 0
  colPositions[i] = { x: startX + cumX, width: finalWidths[i] };  cumX += finalWidths[i] + interval
  for each row in groupRows:
    row._forcedAxisSizes     = finalWidths   // 圧縮後の列幅（setSize 用）
    row._alignedColPositions = colPositions  // getElement 用絶対 x 座標

Step 5: depth > 1 なら対応列を再帰的に揃える
  for each column i:
    subRows = [row.children[i] for row in groupRows]
              .filter(c => c instanceof ArrangeObj && c.axis === 'x')
    if subRows.length == groupRows.length:
      _prepareAlignment(subRows, depth − 1,
          colPositions[i].x, colPositions[i].width, 'left')
      // コンテナ = 列 i の絶対 x 範囲。align は 'left' 固定
```

**`setSize` の変更（外側 y軸 arrange）:**

通常フロー（pass1〜3）の前に `_prepareAlignment` を呼び出す：

```
if (_alignDepth > 0 && axis === 'y'):
  rowChildren = children.filter(c => c instanceof ArrangeObj && c.axis === 'x')
  _prepareAlignment(rowChildren, _alignDepth, this.x, this.width, this.horizontalAlign)
// 以降は通常の pass1〜3
```

**`setSize` の変更（各行 x軸 arrange）:**

pass1 完了後、`_forcedAxisSizes` が設定されていれば有効自然サイズを上書きして pass2 へ進む：

```
// pass1 完了後
if (_forcedAxisSizes !== null):
  effectiveNaturalAxes[i] = max(effectiveNaturalAxes[i], _forcedAxisSizes[i])  for each i
// 以降は通常の pass2〜3
```

**`setSize` の変更（外側 y軸 arrange） — pass3 crossSize:**

`_forcedAxisSizes` が設定された行は `crossSize = min(forcedTotal, actualCross)` として、行の setSize に正確な幅を渡す（子要素のテキスト圧縮幅を正しく保つため）：

```
// pass3 ループ内（y軸 arrange かつ child._forcedAxisSizes が設定されている行）
forcedTotal = sum(child._forcedAxisSizes) + child.interval × (列数 − 1)
crossSize   = min(forcedTotal, actualCross)
```

**`getElement` の変更（各行 x軸 arrange）:**

`_alignedColPositions` が設定されている場合、axisCursor ベースの配置をバイパスして絶対 x 座標で各列を配置する：

```
if isX and _alignedColPositions is not null:
  for each (child, origIdx) in children (元のインデックスを保持):
    crossPos = _calcCrossPos(crossAvail, child.realHeight, child)
    childX   = _alignedColPositions[origIdx].x   // 絶対 x 座標
    childY   = this.y + crossPos
    child.setCoordinate(childX, childY)
    el = child.getElement(childCtx)
    // el を outer に追加
else:
  // 既存の axisCursor ベース配置（変更なし）
```

#### 実装詳細

**新規プロパティ（ArrangeObj）:**

| プロパティ | 設定元 | 説明 |
|---|---|---|
| `_alignDepth` | `arrange-alignDepth` 属性（整数） | 0 = 無効（デフォルト）、1 以上 = 有効 |
| `_lineAlign` | `arrange-lineAlign` 属性 | `'center'`（デフォルト）/ `'left'`。列数が異なるグループ間の左端揃えモード |
| `_forcedAxisSizes` | `_prepareAlignment` が設定 | 強制列幅の配列。`null` の場合は通常動作 |
| `_alignedColPositions` | `_prepareAlignment` が設定 | `[{x, width}]` 列ごとの絶対 x 座標と幅。`null` の場合は通常動作 |

**再帰時のコンテナ境界について:**

深さ 1 では外側 y軸 arrange の `this.x` / `this.width` / `horizontalAlign` をコンテナとして使用する。深さ 2 以降では、親レベルで確定した `colPositions[i].x` / `colPositions[i].width` を再帰先のコンテナとして渡すことで、各深さで正確な絶対座標が計算される。

#### 変更ファイル

| ファイル | 対象 |
|---|---|
| `public/lcdDisplay/ArrangeObj.js` | コンストラクタに `_alignedColPositions` 追加、`_prepareAlignment` 書き換え、`setSize` の `_prepareAlignment` 呼び出し引数更新・pass3 crossSize 維持、`getElement` に絶対 x 配置ブランチ追加 |

---

### 7.17 lcdParts="text" — TextBlockObj の実装

#### 概要

`lcdParts="text"` は `<g>` 要素に指定し、改行を含むテキストを複数行で描画するブロック要素。  
各行の描画処理は `TextBoxObj` と同じ `textDrawer.create()` を使用する。

#### SVG 記述例

```xml
<g lcdParts="text"
   lcd-holAlign="center"
   lcd-verAlign="top"
   interval="4"
   lcdText="#{message}\n2行目テキスト">
  <rect lcdParts="textArea" x="10" y="20" width="300" height="80"/>
  <rect lcdParts="textLine" height="24"
        data-style='{"fill":"#ffffff","fontSize":20,"fontFamily":"BIZ UDGothic"}'/>
</g>
```

#### 属性仕様

| 属性 | デフォルト | 説明 |
|---|---|---|
| `lcdText` | `""` | 描画テキスト。`#{...}` 変数参照と `\n` による改行をサポート |
| `lcd-holAlign` | `"left"` | 水平揃え: `left` / `center` / `right` |
| `lcd-verAlign` | `"top"` | 垂直揃え: `top` / `center` / `bottom` |
| `interval` | `0` | 行間ピクセル数 |
| `breakType` | `"0"` | `"0"`: 従来通り（幅超過時に圧縮）/ `"1"`: 圧縮なしで収まる文字数で自動折り返し |

#### 子要素

| `lcdParts` 値 | 要素 | 役割 |
|---|---|---|
| `textArea` | `<rect>` | テキストブロック全体の範囲（x, y, width, height）を定義 |
| `textLine` | `<rect>` | 1 行分のスタイル定義。`height` で行高さを指定。`data-style` 属性に TextBoxObj と同形式の JSON スタイルを記述 |

- `textLine` は 1 つだけ配置し、全行で共通使用する。
- `textLine` の横幅は `textArea` の width に従う（`textLine` の width 属性は無視する）。

#### レイアウトアルゴリズム

```
lcdText を \n で分割 → segments[]

breakType="1" の場合: 各 segment を自動折り返しして lines[] に展開する
  fontSize = textDrawer.getFontSize(lineH, fontFamily, lang)
  segment ごとに再帰的に折り返す:
    if getTextWidth(segment) <= areaW: lines に追加（折り返し不要）
    else: 二分探索で収まる最大文字数 k を求め、
          lines に segment[0..k] を追加し、残り segment[k..] を再帰的に処理する

breakType="0" の場合: segments をそのまま lines[] として使用する

lineH   = textLine.height
N       = lines.length
totalH  = lineH * N + interval * (N - 1)

lcd-verAlign に応じてブロック先頭 y（blockStartY）を計算:
  top    → blockStartY = textArea.y
  center → blockStartY = textArea.y + (textArea.height - totalH) / 2
  bottom → blockStartY = textArea.y + textArea.height - totalH

各行 i (0-indexed):
  lineY = blockStartY + i * (lineH + interval)
  // textArea の下端を超える行はスキップ
  if lineY + lineH > textArea.y + textArea.height: continue

  x      = textArea.x
  width  = textArea.width
  axis   = lcd-holAlign → textAnchor ("left"→"start", "center"→"middle", "right"→"end")
  textDrawer.create(lines[i], { x, y: lineY, width, height: lineH, styleJson, lang, axis, ... })
```

#### 変数参照

`lcdText` の `#{...}` は `LcdPartsObj.resolveTemplate()` で解決する。  
`\n` による改行は `resolveTemplate` 呼び出し後に `split('\n')` で分割する。

#### TextBlockObj クラス設計

```javascript
class TextBlockObj extends LcdPartsObj {
    constructor(svgDom, drawParams, args, textDrawer) {
        super(svgDom, drawParams, args);
        // textArea, textLine を svgDom の子要素から取得
        // lcdText を resolveTemplate で解決し \n で分割
        // 各行に対し textDrawer.create() を呼んで SVG 要素を生成
        // 結果を this._groupEl (<g>) に蓄積
    }
    getElement(ctx) {
        // this._groupEl を返す（_wrapTransform を適用）
    }
    langChange(transTime, gapTime) {
        this._applyVisibleAnim(transTime, gapTime);
    }
}
```

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/src/objects/TextBlockObj.js` | 新規作成 |
| `public/Drawer/src/main/Drawer.js` | `_buildNode()` に `lcdParts="text"` ケースを追加 |
| `public/display.html` | `<script src="./Drawer/src/objects/TextBlockObj.js">` を追加 |

### 7.18 GroupObj — 回転要素の圧縮方向指定（`lcd-fitDir`）

#### 背景・不具合

`lcdParts="group"` は `groupArea` に収めるため、`getElement()` で配下全体をラッパー `<g>` の `transform="translate(tx,ty) scale(sx,sy)"` でまとめてスケールする。このスケールは**子要素自身の `transform`（`rotate` など）の外側**に適用されるため、回転した子に非一様スケール（`sx ≠ sy`）がかかると、回転後の座標系で縦横が別々に縮むことになり、**直交性が崩れて平行四辺形状（ひし形）に歪む**。

`defaultLineSVG.svg` の英語駅名は `transform="rotate(-60, 1634, 680)"` を持ち、親グループが `lcd-fitY="true"` のため、駅名が長い場合にこの歪みが発生していた。Chrome実機で描画行列を分解し、2軸のなす角が **79.66°**（直交なら90°）であることを確認した。

#### 仕様

回転を持つ要素に対し、圧縮方向を選べる属性 `lcd-fitDir` を追加する。

| 値 | 意味 |
|---|---|
| `screenY`（デフォルト） | 従来どおり、画面の縦方向に圧縮する（回転要素では歪みが発生する） |
| `localY` | オブジェクト基準の縦方向（回転前の座標系のY方向）に圧縮する |
| `localX` | オブジェクト基準の横方向（回転前の座標系のX方向）に圧縮する。横書きテキストではベースライン方向＝文字の進行方向にあたる |

デフォルトを `screenY` とすることで、属性を指定していない既存の要素の見た目は一切変わらない。

#### 圧縮率の算出

回転角 θ、要素のローカル寸法 w×h のとき、画面上の外接矩形（AABB）の高さは次式で表される。

```
H = kx·w·|sinθ| + ky·h·|cosθ|
```

従来（`screenY`）と同じ高さに収めるため、目標の高さを `H = sy × (w·|sinθ| + h·|cosθ|)` とし、各モードで未知数を解く。

- `localY`: `ky = (H − w·|sinθ|) / (h·|cosθ|)`（`kx = 1`）
- `localX`: `kx = (H − h·|cosθ|) / (w·|sinθ|)`（`ky = 1`）

求めた比率が **0以下になる場合は幾何的に解が存在しない**ため、`screenY` の従来動作にフォールバックし、コンソールに警告を出す。例えば英語駅名（w=333, h=70, θ=60°, sy=0.811）では `localY` の解が `ky = −0.74` となり成立しないが、`localX` は `kx = 0.788` で成立する。

#### 実装方針

歪みの原因が「回転の外側での非一様スケール」であるため、`localX` / `localY` の要素は**ラッパーのスケールをかけず、子自身のサイズを縮める**方式とする。

1. `GroupObj.getElement()` で、各子の `lcd-fitDir` を確認する
2. `localX` / `localY` の子は、上式で求めた比率を使って `child.setSize(w·kx, h·ky)` を呼ぶ。`TextBoxObj` はこれを受けて自分の座標系で再描画するため、`TextDrawer` の既存のベースライン方向圧縮（`textLength`）がそのまま働く
3. その子は**スケールを持たない別のラッパー `<g>`** に入れて出力する。位置は、回転中心 P が従来のスケール後と同じ位置に来るよう `translate(Px·sx + tx − Px, Py·sy + ty − Py)` を与える

これにより、変換の線形部分が `Diag(sx,sy)·Rot(θ)`（シアーあり）から `Rot(θ)·Diag(kx,ky)`（シアーなし）に変わる。

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/src/objects/LcdPartsObj.js` | `lcd-fitDir` 属性の読み取りを追加 |
| `public/Drawer/src/objects/GroupObj.js` | `getElement()` に回転子要素の個別スケール処理を追加 |
| `public/Drawer/pageInput/tokyu/body/defaultLineSVG.svg` | 英語駅名に `lcd-fitDir="localX"` を付与 |
| `public/Drawer/pageInput/tokyu/body/overLineSVG.svg` | 同上 |
| `public/Drawer/doc/lcdParts.md` | 属性表に `lcd-fitDir` を追記 |

### 7.19 駅プリセット — 路線図からの区間選択（仮実装）

既存のリスト選択（路線→駅）に加え、路線図上で駅をクリックして区間を選べるUIを追加する。**仮実装**のため既存のリストUIは残し、ポップアップ内のタブで切り替える。

#### 駅座標（`stationDB.csv` の拡張）

路線図の配置に座標が必要なため、`stationDB.csv` に `緯度`・`経度` 列を追加する。

| 列 | 内容 |
|---|---|
| 駅ID / 駅名 / 駅名かな / 駅名英語 | 既存 |
| 緯度 / 経度 | 追加。路線図上の配置に使用する |

現在の値は**仮値**である。主要駅（大宮・浦和・赤羽・田端・上野・東京・品川・川崎・横浜・大船・駒込・池袋・新宿・渋谷・大崎）におおよその実座標を与え、その間の駅は路線の駅順に沿って線形補間したもの。正式な座標は後から差し替える前提とする。

#### 描画

> 座標変換・表示範囲・スクロール操作は 7.21節で作り直した。以下のうち座標変換の記述は 7.21節が優先する。

- 緯度経度を画面座標へ変換する（経度→x、緯度→y。緯度は北が上になるよう符号を反転し、全駅の範囲が収まるよう等方スケールで正規化する）
- 駅は**駅IDごとに1つのノード**として描画する。複数路線が通る駅（乗換駅）も1ノードとし、そこから各路線が伸びる形になる
- 路線は `lineConnectDB` の駅順に従って駅ノード間を結ぶ折れ線とし、`lineDB` の路線カラーで描画する
- 乗換エッジ（`transferDB`）は駅ノード間を結ぶグレーの点線で描画する（路線より下、駅ノードより下のレイヤー）。表示のみでクリックできず、ハイライト・区間選択には影響しない（7.20節参照）

#### 選択操作

1. 駅をクリックして始点駅を選ぶ
2. 始点駅をオレンジでハイライトし、**始点駅を通る全路線とその路線上の全駅**を白くハイライトする（それ以外はグレーアウトしてクリック不可）
3. ハイライトされた駅をクリックする
4. 始点駅からその駅までの区間を追加一覧に追加し、その駅を新しい始点駅として 2. に戻る

始点未選択の状態では全駅がクリック可能とする。

#### 区間の路線が一意に定まらない場合の規則

乗換駅同士を選んだ場合、始点駅と対象駅の両方を含む路線が複数存在しうる。また環状線では同一駅が駅順リストに2回現れるため、同じ路線内でも候補が複数になりうる。そこで候補 `(路線ID, 始点index, 終点index)` を全て列挙し、次の順で1つに決定する。

1. 区間に含まれる駅数が**最も少ない**もの
2. 同数の場合は路線IDが小さいもの
3. さらに同数の場合は始点indexが小さいもの

これは仮実装の規則であり、将来的にユーザーへ路線を選ばせるUIに変更する余地を残す。

> この規則は 7.23節で廃止し、候補が複数ある場合はルート選択ポップアップでユーザーが選ぶ方式に変更した。

#### 既存ロジックの再利用

区間の状態管理（`stagingList`・`prevStation`）、「戻る」「追加」、および `extractStationsFromSections`（路線をまたぐ接続駅を1駅に統合し2つの駅アイコンを設定する処理）は既存のものをそのまま使う。路線図UIは `handleStationClick` 相当の入口を共有し、区間生成の結果は従来と同一形式（`StationSection`）とする。

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/stationDB.csv` | `緯度`・`経度` 列を追加（仮値） |
| `app/modules/loadStationPresets.ts` | `PresetStation` に `lat`・`lon` を追加しパース |
| `app/components/StationPresetMap.tsx` | 新規。路線図の描画・ハイライト・クリック処理 |
| `app/components/StationPresetPopup.tsx` | リスト／路線図のタブ切り替えを追加 |

### 7.20 駅プリセット — 全国データ対応のためのデータ構造整理

日本全国の路線（駅 約9,000・路線 約600規模）を登録する前提で、CSVのデータ構造とデータ作成ルールを整理する。詳細は 4.10節「CSVファイル」「駅のグラフ構造」「駅IDの定義」「データ作成ルール」を参照。本節では変更点をまとめる。

#### 変更点

1. **乗換エッジの追加**: `transferDB.csv`（駅ID1, 駅ID2）を新設する。別々の駅IDを持つ駅同士が乗り換え可能であることを表す。今回は**データ保持と路線図表示のみ**に使い、区間選択（リスト・路線図とも）や `stationType` への変換には使わない
2. **同一駅の定義**: 駅施設を共有する駅は1つの駅ID、駅施設が別の駅や表記が異なる駅は別々の駅IDにして乗換エッジでつなぐ
3. **lineDB.csv の列変更**: `事業者` 列を追加し、`アイコン` 列を `路線アイコン`（`I_*`）と `ナンバリングアイコン`（`N_*`）の2列に分ける
   - 変更後の列順: 路線ID, 事業者, 路線名, 路線名かな, 路線名英語, 路線カラー, 路線記号, 路線アイコン, ナンバリングアイコン
   - `事業者` は今回は読み込んで保持するのみ（路線選択UIでの分類は別途対応）
4. **駅アイコンの種類の固定値を廃止**: 駅の `numIcon`・`numIconNext` の `presetKey`/`manualPresetKey` を `N_tokyu` 固定から、所属路線の `ナンバリングアイコン` 列の値に変更する。`lineDict.numIconPresetKey` にも同列の値を設定する
5. **データ作成ルールの明文化**: ID の形式、CSV に使えない文字、分岐線・環状線・6の字の路線の表し方、transferDB の書き方を定める

#### 型定義の変更（`app/modules/loadStationPresets.ts`）

```typescript
export type PresetLine = {
    id: string
    operator: string          // 事業者（追加）
    name: string
    kana: string
    eng: string
    color: string
    symbol: string
    iconPresetKey: string     // 路線アイコンのプリセットキー I_*（追加）
    numIconPresetKey: string  // 駅アイコンの種類のプリセットキー N_*（参照する列を変更）
}

// 乗換エッジ（追加）: 別々の駅IDを持つ駅同士の乗換。向きは持たない
export type PresetTransfer = {
    stationId1: string
    stationId2: string
}
```

- `loadTransferDB()` を追加する。`transferDB.csv` が存在しない（fetch が失敗する）場合は空配列として扱い、ポップアップ全体の読み込みエラーにはしない

#### 既存データの移行

- `lineDB.csv`: 新しい列構成に書き換える（京浜東北線・山手線: 事業者 `JR東日本`、路線アイコン `I_JR_east`、ナンバリングアイコン `N_JR_east`）
- `transferDB.csv`: ヘッダー行のみで新規作成する（既存データの京浜東北線・山手線は同じ駅IDを共有しているため、乗換エッジは不要）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/lineDB.csv` | 列構成を変更し既存データを移行 |
| `public/csv/presetLines/transferDB.csv` | 新規（ヘッダーのみ） |
| `app/modules/loadStationPresets.ts` | `PresetLine` の列変更、`PresetTransfer` と `loadTransferDB()` を追加 |
| `app/components/StationPresetPopup.tsx` | `transfers` の読み込み、`numIcon` のプリセットキーを路線から設定、`iconDict` の `presetType` を `iconPresetKey` に変更 |
| `app/components/StationPresetMap.tsx` | 乗換エッジを点線で描画 |

#### 今回の対象外（今後の検討事項）

全国データ規模での速度・操作性の改善は別途仕様化する。

- 駅・路線の検索を `Map` による索引にする、CSV の読み込み結果をキャッシュする
- 駅名のインクリメンタル検索、事業者 → 路線の2階層の路線選択
- 路線図のズーム・パン、画面内のみの描画、ズームに応じた駅名表示（または Canvas・地図ライブラリへの移行） → 7.21節で対応
- 乗換エッジを使った乗換案内（`transfers`）の自動設定

### 7.21 駅プリセット — 路線図の作り直し（ドラッグ移動・ズーム）

7.19節の路線図は、全駅を固定サイズ（緯度方向 1500px）の SVG に描き、スクロールバーで動かしていた。全国データ（約9,000駅）では、駅が重なって選べない・描画が重いため、表示と操作を作り直す。区間選択のルール（ハイライト、区間の決定、`onSelect` の形式）は 7.19節から変更しない。

#### 方針

- 描画は SVG のまま、**画面座標で直接描く**（SVG 全体を拡大縮小するのではなく、表示中の倍率で各駅の画面位置を計算して描く）。これにより、ズームしても駅ノードの大きさ・駅名の文字サイズ・線の太さは一定になる
- スクロールバーは使わない。コンテナは `overflow: hidden` とし、移動はドラッグ、拡大縮小はホイールとボタンで行う
- 画面外の駅は描画しない。ズームアウト時は駅ノード・駅名を省略して描画量を抑える

#### 座標系

- 駅の緯度経度を、**km 単位の平面座標（ワールド座標）**に変換する
  - x = (経度 − 基準経度) × 111.32 × cos(基準緯度)、y = (基準緯度 − 緯度) × 110.57（北が上）
  - 基準緯度・基準経度は全駅の範囲の中心とする。cos(基準緯度) を掛けることで、経度方向の伸び（東京付近で約1.2倍）を補正する
- 表示状態（ビュー）は次の3つで表す

| 値 | 意味 |
|---|---|
| `scale` | 倍率（1km あたりの画面 px） |
| `offsetX` / `offsetY` | 画面左上に来るワールド座標（km） |

- 画面座標 = (ワールド座標 − offset) × `scale`

#### 操作

| 操作 | 動作 |
|---|---|
| ドラッグ（マウス・ペン・1本指） | 路線図を移動する。空白部分だけでなく駅ノードや路線の上から始めてもよい |
| クリック（タップ） | 押してから離すまでの移動が **4px 未満**のときだけクリックとみなし、駅ノード上なら駅を選択する。4px 以上動いた場合はドラッグとみなし、駅は選択しない |
| マウスホイール | カーソル位置を中心に拡大縮小する（1目盛りで約1.2倍）。ポップアップ自体はスクロールさせない |
| ＋ / − ボタン | 表示の中心を基準に拡大縮小する（1.5倍） |
| 「全体表示」ボタン | 全駅が収まる倍率・位置に戻す |
| 「始点へ移動」ボタン | 始点駅が画面中央に来るよう移動する（倍率は変えない）。始点未選択のときは無効 |

- カーソルは通常 `grab`、ドラッグ中は `grabbing`、選択可能な駅ノード上は `pointer` とする
- ボタンは路線図の右上に重ねて表示する
- 2本指のピンチ操作による拡大縮小は 7.26節で対応した

#### 倍率の範囲と初期表示

| 項目 | 値 |
|---|---|
| 初期表示 | 全駅が余白 40px で収まる倍率・位置（「全体表示」と同じ） |
| 最小倍率 | 全体表示の倍率の 0.5 倍 |
| 最大倍率 | 400 px/km |

- コンテナの大きさは `ResizeObserver` で取得する。大きさが変わっても表示中の中心位置は保つ
- 始点駅の選択・区間の追加では表示位置を自動で動かさない

#### 描画の省略（ズームに応じた表示）

| 要素 | 表示条件 |
|---|---|
| 路線（折れ線） | 常に表示 |
| 乗換エッジ（点線） | 駅ノードを表示する倍率のとき |
| 駅ノード | 倍率が **15 px/km 以上**のとき。ただし始点駅は常に表示する |
| 駅名 | 倍率が **40 px/km 以上**のとき。ただし始点駅は常に表示する |

- 駅ノード・駅名・乗換エッジは、画面の外側（上下左右に 50px の余白を含めた範囲の外）にあるものを描画しない
- 路線は、駅の範囲（バウンディングボックス）が画面と重ならないものを描画しない
- 駅ノードを表示しない倍率では駅をクリックできない。この場合のガイダンス表示は変えない
- 閾値（15・40 px/km）は定数とし、実データを入れながら調整する

#### パフォーマンス上の工夫

- 駅のワールド座標、路線ごとの駅順・範囲は、データの読み込み時に1回だけ計算する（`useMemo`）
- ドラッグ・ホイール中の再描画は `requestAnimationFrame` で1フレームに1回までにまとめる
- ホイールは React の `onWheel` ではなく `addEventListener('wheel', …, { passive: false })` で登録する（ページのスクロールを止めるため）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetMap.tsx` | 座標系・ドラッグ移動・ズーム・描画の省略を実装。`MAP_HEIGHT`・`LABEL_SPACE` とスクロールバーによる表示を廃止 |
| `app/components/StationPresetPopup.tsx` | 変更なし（`StationPresetMap` の Props は変えない） |

### 7.22 駅プリセット — 路線図の並走区間の平行描画

田端〜品川の京浜東北線・山手線のように、同じ2駅間を複数の路線が通る区間（並走区間）では、これまで折れ線が重なって1本に見えていた。これを路線ごとに横にずらした平行線で描き、駅ノードは並んだ線をまとめて覆うカプセル型にする。描画だけの変更で、データ・区間選択のルール・ハイライトの条件は変えない。

#### 並走区間の検出

- 各路線の駅順で隣り合う2駅（座標のある駅どうし）を**辺**とする
- 同じ2駅を結ぶ辺を、向きを問わず1つの**辺グループ**にまとめる。グループ内の路線は路線IDの数値順に並べる（同じ路線が同じ辺を2回通る場合は1本として数える）
- グループの**基準方向**は、グループ内で路線IDが最も小さい路線がその辺を進む向きとする。並走が続く区間ではこの路線が連続して通るため、区間の途中で左右が入れ替わらない

#### 線のずらし方

- グループ内の路線数を n、並び順を k（0 始まり）とすると、路線 k のずらし量は **(k − (n − 1) / 2) × 6px**（画面上の px で一定。ズームしても変わらない）
  - 例: 2本なら −3px と +3px、3本なら −6px・0・+6px。線の太さ（6px）と同じ間隔なので、線どうしは隙間なく接する
- ずらす向きは基準方向に垂直な向き（基準方向を時計回りに90°回した向きを正）とする。路線自身の進行方向には依存しない
- 路線の折れ線の各頂点は次のように決める
  - 始点・終点: 駅の位置を、接する辺のずらし量だけずらした点
  - 途中の駅: 前後の辺のずらし量が同じ（ずらし量 0 を除く）で、かつ前後の辺の垂直方向のなす角が 90° 未満の場合は、ずらした2本の線の交点（マイター）とする（90° 以上の場合は折り返しに近いか、前後で基準方向が逆向きのため、下記の中間点とする）。ただし折れ角が鋭く交点が遠くなりすぎる場合は、ずらし量の2倍の距離までに抑える。前後でずらし量が異なる場合（並走の本数が変わる駅など）は、前後の辺でずらした点の中間とする
- 駅ノードを表示しない倍率（縮小時）でも、ずらしたまま描画する

#### 駅ノードの形

| 条件 | 形 |
|---|---|
| その駅に接する辺グループの路線数の最大値が1以下 | 従来どおり半径 7px の丸 |
| 最大値 m が2以上 | **カプセル型**（両端が半円の長方形）。太さ 14px、長さ (m − 1) × 6px + 14px。長手方向は、路線数が最大の辺グループの基準方向に垂直な向き（＝線を並べた向き） |

- カプセルの中心は駅の位置とする（線のずらしは中心に対して対称なので、並んだ線がカプセルに収まる）
- 色・枠線・不透明度のルールは丸の場合と同じ（始点＝オレンジ、選択可能＝白、それ以外＝グレーアウト）
- クリック判定を広げる透明な領域も、同じ向きのカプセル（各辺 6px 拡大）とする
- 駅名はノードの右端のさらに 3px 右に表示する
- 乗換エッジ（点線）は従来どおり駅の位置どうしを結ぶ

#### 既知の制約

- 路線の並び順は路線IDの順で固定のため、分岐・合流の前後で線どうしが交差して見えることがある。交差が最小になる並び順の自動決定は今回の対象外とする
- ずらし量は画面上で一定のため、大きく縮小すると近くの駅・路線と重なって見えることがある

#### パフォーマンス

- 辺グループ・各辺の向き（単位ベクトル）・ずらし量・駅ノードの形は、データの読み込み時に1回だけワールド座標で計算する（`useMemo`）。描画のたびに行うのは画面座標への変換とずらし量の加算のみ

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetMap.tsx` | 並走区間の検出、平行線の描画、カプセル型の駅ノードを実装 |

### 7.23 駅プリセット — 路線図のルート選択ポップアップ

路線図で次の駅をクリックしたとき、始点駅からその駅までのルートが複数ある場合は、自動で1つに決める（7.19節の「区間の駅数が最少」の規則）のをやめ、ポップアップでユーザーに選ばせる。

例:
- 田端 → 品川: 京浜東北線、山手線（駒込経由）、山手線（西日暮里経由）の3通り
- 新宿 → 渋谷: 山手線（代々木経由）、山手線（新大久保経由）の2通り

#### ルート候補の列挙

始点駅を通る選択可能な路線（`activeLineIds`）それぞれについて、始点駅から対象駅までのルートを列挙する。

- **環状線以外の路線**: 駅順リストで始点駅の位置 i と対象駅の位置 j の組（i ≠ j）ごとに、i から j までの1区間を候補とする（6の字の路線のように同じ駅が2回現れる場合は、組の数だけ候補になる）
- **環状線**（駅順リストの先頭と末尾が同じ駅で、駅数が3以上の路線）: 輪を時計回り・反時計回りの両方向にたどる2つのルートを候補とする
  - 継ぎ目（末尾の位置 L と先頭の位置 0。同じ駅を指す）をまたがないルートは1区間で表す
  - 継ぎ目をまたぐルートは、継ぎ目で分けた**同じ路線の2区間**で表す（例: 山手線の新宿 → 新大久保 → … → 東京 → … → 渋谷 は「新宿 → 東京（位置 L）」「東京（位置 0）→ 渋谷」）
  - 始点駅・対象駅のどちらかが継ぎ目の駅の場合は、継ぎ目をまたがずに済む側の位置（0 または L）を使い、1区間で表す
- 同じ路線で通る駅の並びが完全に同じ候補は1つにまとめる

候補が1つだけの場合は、従来どおりポップアップを出さずにそのまま追加する。候補が0の場合は何もしない。

#### ルート候補の並び順

1. ルートに含まれる駅数が少ない順
2. 同数の場合は路線IDの数値順
3. さらに同数の場合は始点駅の位置が小さい順

#### ルート選択ポップアップ

- 路線図の領域の中央に重ねて表示する。表示中は背後の路線図を操作できない（半透明の背景で覆う）
- タイトル: 「「{始点駅名}」→「{対象駅名}」のルートを選択」
- 候補を1行ずつボタンとして列挙する。表示形式は **`[路線記号][路線名] 次駅：[始点駅の次の駅] 中間駅数：[中間駅の数]`**
  - 路線記号は `lineDB` の「路線記号」列の値。路線カラーの枠で囲んだ小さなバッジとして表示する。路線記号が空の場合はバッジを出さない
  - 次駅は、そのルートで始点駅の次に停まる駅（駅順で隣の駅）の駅名
  - 中間駅数は、そのルートで始点駅と対象駅の間にある駅の数（両端を含まない。環状線の継ぎ目の駅は1駅として数える）
  - 例（田端 → 品川）: `[JK]京浜東北線 次駅：西日暮里 中間駅数：13`、`[JY]山手線 次駅：西日暮里 中間駅数：13`、`[JY]山手線 次駅：駒込 中間駅数：15`
- 候補をクリックすると、そのルートの区間を追加一覧に追加し、対象駅を新しい始点駅にしてポップアップを閉じる
- 「キャンセル」ボタン、または半透明の背景のクリックで、何も追加せずに閉じる（始点駅は変わらない）

#### 追加一覧の単位（ルート）

継ぎ目をまたぐルートは2区間になるため、追加一覧の要素を「区間」から「**ルート**（1つ以上の区間のまとまり）」に変更する。

```typescript
// 追加一覧の1要素。通常は区間1つ、環状線の継ぎ目をまたぐ場合は同じ路線の区間2つ
type StagedRoute = {
    sections: StationSection[]
    // ルート選択ポップアップで選んだ場合の次駅名（追加一覧の表示に使う）
    nextStationName?: string
}
```

| 項目 | 変更内容 |
|---|---|
| `stagingList` | `StationSection[]` → `StagedRoute[]` |
| リストUIでの駅クリック | 区間1つのルートとして追加する（動作は従来と同じ） |
| 「戻る」ボタン | 末尾の**ルート**を丸ごと削除する。前駅は、残った末尾ルートの最後の区間の `nextIndex` の駅に戻す |
| 追加一覧の表示 | 1ルート1行。`前駅名 → 次駅名（路線名） 中間駅数：{中間駅の数}`。前駅名はルートの最初の区間の始点、次駅名は最後の区間の終点。`nextStationName` がある場合は `前駅名 → 次駅名（路線名・次駅：{nextStationName}） 中間駅数：{中間駅の数}` とする。中間駅数の数え方はルート選択ポップアップと同じで、リストUIで追加したルートにも表示する |
| 「追加」ボタン | 全ルートの区間を順に並べたものを従来の駅抽出処理に渡す |

#### 駅抽出処理の変更（環状線の継ぎ目）

継ぎ目をまたぐルートでは、「新宿 → 東京（位置 L）」の終点と「東京（位置 0）→ 渋谷」の始点が同じ駅になる。従来の処理ではこれを「路線が変わる接続駅」とみなして `numIconNext` を設定してしまうため、次のように変更する。

- 連続する2区間の接続駅が同じ駅IDで、かつ**2区間の路線IDが同じ**場合は、1行に統合するだけとし、`numIconNext` と `lineId` は変更しない
- 路線IDが異なる場合は従来どおり（`numIconNext` に次の路線の駅アイコンを設定し、`lineId` を次の路線で上書きする）

#### コンポーネント間のインターフェース変更

`StationPresetMap` の `onSelect` を、区間の配列を渡す形に変更する。

```typescript
// 変更前
onSelect: (lineId: string, prevIndex: number, nextIndex: number, station: PresetStation) => void
// 変更後: 始点駅の選択時は sections が空配列
onSelect: (sections: StationSection[], station: PresetStation, nextStationName?: string) => void
```

- `StationSection` 型・`StagedRoute` 型は、両コンポーネントから使えるよう `app/modules/loadStationPresets.ts` に移して export する（コンポーネント同士の相互 import を避けるため）
- ルート候補の列挙・ルート選択ポップアップの表示は `StationPresetMap` が担当する

#### 対象外

- リストUI（路線 → 駅の選択）は変更しない。リストUIでは環状線の継ぎ目をまたぐルートは選べない（従来どおり）
- 追加済みのルートを路線図上で強調表示する機能は今回の対象外とする

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetMap.tsx` | ルート候補の列挙（環状線の両方向を含む）、ルート選択ポップアップ、`onSelect` の形式変更 |
| `app/components/StationPresetPopup.tsx` | `stagingList` をルート単位に変更、「戻る」・追加一覧の表示・駅抽出処理（継ぎ目の統合）を変更 |
| `app/modules/loadStationPresets.ts` | `StationSection`・`StagedRoute` 型を定義して export |

### 7.24 駅プリセットデータ — 関東のJR線

駅プリセット（`public/csv/presetLines/`）に、関東地方の JR 東日本の在来線を全線登録する。コードの変更はなく、CSV データのみの変更である。

#### 収録方針

| 項目 | 方針 |
|---|---|
| 路線の分け方・路線名 | JR東日本「東京近郊路線図（車内掲出版）」の凡例の系統名に合わせる（4.10節「データ作成ルール」の「路線の単位」）。凡例で複数の系統をまとめた名前（例: 横須賀線・総武線快速）は、固有の区間ごとに分ける |
| 収録範囲 | 関東1都6県内の駅を通る JR 東日本の在来線を全線。県境を越える路線は関東内の最後の駅まで。ただし路線図に描かれている県外部分（熱海・伊東、中央線の甲府方面）は含める |
| 対象外 | 新幹線、JR東海の路線（御殿場線など）、JR以外の路線（りんかい線・相鉄線・東京モノレールなど） |
| 駅の同一性 | JR の駅は駅名が同じなら同じ駅（1つの駅ID）とする。JR同士で駅名が異なる駅の乗換（transferDB）は今回は登録しない |
| 駅ナンバリング | JR東日本の駅番号がある路線・駅のみ設定し、ない場合は空欄。同じ駅でも路線ごとに路線記号・駅番号が異なる（例: 鎌倉は横須賀線 JO 07・湘南新宿ライン JS 07） |
| 路線アイコン・ナンバリングアイコン | 全路線 `I_JR_east`・`N_JR_east` |
| 路線カラー | 路線図の色に近い値を設定する |
| 緯度経度・かな・英語名 | 外部データは使わず、作成者の知識で作成する。緯度経度はおおよその値（駅の位置関係が分かる程度）で、誤りを含む可能性がある。英語名は JR東日本の表記に合わせる |
| 既存データ | 京浜東北線・山手線の既存データ（仮の座標）は破棄し、駅ID・路線IDも振り直す。駅IDは路線の登録順に初出の駅から 0 始まりで、路線IDも表の順に 0 始まりで振る |
| 駅順・路線記号と駅番号・区間の確認 | 路線図と Wikipedia の各路線の記事で確認する |

#### 収録路線

| # | 路線名 | 区間 | 記号 | 備考 |
|---|---|---|---|---|
| 0 | 東海道線 | 東京〜熱海 | JT | |
| 1 | 伊東線 | 熱海〜伊東 | JT | 静岡県。路線図に掲載。東海道線から続く JT 22〜26（Wikipedia による） |
| 2 | 横須賀線 | 東京〜久里浜 | JO | 凡例「横須賀線・総武線快速」を分割 |
| 3 | 総武線快速 | 東京〜成田空港 | JO | 同上。千葉以東は総武本線・成田線（空港支線）を経由し、JO 29〜37 |
| 4 | 湘南新宿ライン | 逗子〜大宮 | JS | JS の付く区間（JS 06〜24） |
| 5 | 京浜東北線 | 大宮〜横浜 | JK | 7.38節で根岸線（#148）と分割 |
| 6 | 横浜線 | 東神奈川〜八王子 | JH | 凡例「横浜線・根岸線」の根岸線部分は京浜東北線・根岸線で表す |
| 7 | 相模線 | 茅ケ崎〜橋本 | | |
| 8 | 南武線 | 川崎〜立川 | JN | |
| 9 | 南武線（浜川崎支線） | 尻手〜浜川崎 | | 分岐線のため別路線 |
| 10 | 鶴見線 | 鶴見〜扇町 | JI | |
| 11 | 鶴見線（海芝浦支線） | 浅野〜海芝浦 | JI | 分岐線のため別路線 |
| 12 | 鶴見線（大川支線） | 安善〜大川 | JI | 分岐線のため別路線 |
| 13 | 山手線 | 東京〜（環状）〜東京 | JY | |
| 14 | 中央線快速 | 東京〜高尾 | JC | |
| 15 | 中央線 | 高尾〜韮崎 | CO | 山梨県部分は路線図の範囲（韮崎）まで。各駅の駅番号は高尾〜大月が JC 24〜32、初狩以西が CO 33〜（Wikipedia による） |
| 16 | 中央・総武線各駅停車 | 三鷹〜千葉 | JB | |
| 17 | 青梅線 | 立川〜奥多摩 | JC | |
| 18 | 五日市線 | 拝島〜武蔵五日市 | JC | |
| 19 | 八高線 | 八王子〜高崎 | | 凡例は高麗川で2系統に分かれるが、同じ線名で一続きのため1路線とする |
| 20 | 上野東京ライン | 東京〜上野 | JU | 固有の区間のみ。色・路線記号は高崎線と同じ |
| 21 | 宇都宮線 | 上野〜黒磯 | JU | 上野〜大宮は高崎線と並走 |
| 22 | 東北本線 | 黒磯〜豊原 | | 栃木県内の残り |
| 23 | 高崎線 | 上野〜高崎 | JU | |
| 24 | 埼京線 | 羽沢横浜国大〜大宮 | JA | 相鉄直通区間（羽沢横浜国大〜武蔵小杉〜西大井〜大崎）を含む |
| 25 | 川越線 | 大宮〜高麗川 | JA | 駅番号は大宮（JA 26）のみ。日進以西には駅番号がない |
| 26 | 常磐線快速 | 上野〜取手 | JJ | 凡例「常磐線快速・成田線」の成田線部分は #29 |
| 27 | 常磐線各駅停車 | 綾瀬〜取手 | JL | |
| 28 | 常磐線 | 取手〜大津港 | | 取手以北。茨城県内の最後の駅まで |
| 29 | 成田線（我孫子支線） | 我孫子〜成田 | | |
| 30 | 成田線 | 佐倉〜銚子 | | |
| 31 | 成田線（空港支線） | 成田〜成田空港 | | |
| 32 | 総武線 | 千葉〜銚子 | | 総武本線の千葉以東 |
| 33 | 東金線 | 大網〜成東 | | |
| 34 | 内房線 | 蘇我〜安房鴨川 | | |
| 35 | 外房線 | 千葉〜安房鴨川 | | |
| 36 | 久留里線 | 木更津〜上総亀山 | | 路線図には未掲載。久留里〜上総亀山は運休中・2027年4月廃止予定だが、現時点では路線として存在するため含める |
| 37 | 京葉線 | 東京〜蘇我 | JE | |
| 38 | 京葉線（高谷支線） | 市川塩浜〜西船橋 | JE | 武蔵野線直通。西船橋には JE の駅番号がないため空欄 |
| 39 | 京葉線（二俣支線） | 西船橋〜南船橋 | JE | 武蔵野線直通。西船橋は空欄（同上） |
| 40 | 武蔵野線 | 府中本町〜西船橋 | JM | |
| 41 | 上越線 | 高崎〜土合 | | 群馬県内の最後の駅まで |
| 42 | 吾妻線 | 渋川〜大前 | | 路線図には未掲載 |
| 43 | 信越線 | 高崎〜横川 | | 路線図には未掲載 |
| 44 | 両毛線 | 小山〜新前橋 | | |
| 45 | 水戸線 | 小山〜友部 | | |
| 46 | 日光線 | 宇都宮〜日光 | | |
| 47 | 烏山線 | 宝積寺〜烏山 | | 路線図には未掲載 |
| 48 | 水郡線 | 水戸〜下野宮 | | 路線図には未掲載。茨城県内の最後の駅まで |
| 49 | 水郡線（常陸太田支線） | 上菅谷〜常陸太田 | | 路線図には未掲載 |
| 50 | 鹿島線 | 香取〜鹿島神宮 | | 路線図には未掲載。鹿島サッカースタジアムは臨時駅のため含めない |

- 「要確認」の路線記号は、データ作成時に Wikipedia で確認して決める（路線記号がなければ空欄）
- 凡例の「中央線・地下鉄東西線直通」は固有の区間がないため路線を作らない（4.10節「他路線へ乗り入れる運行系統」）
- 凡例の「東京モノレール」は JR の路線ではないため対象外

#### 作成手順

- 路線ごとの駅データ（駅名・かな・英語名・緯度経度・路線記号と駅番号）を `scripts/presetData/sources/*.json` に作成し、`scripts/presetData/build_presets.py` で駅IDを振って `stationDB.csv`・`lineDB.csv`・`lineConnectDB.csv` を生成する（7.33節）
- 生成後、駅順のつながり（隣の駅との距離が極端に離れていないか）と、同じ駅名の駅に同じ駅IDが振られているかを機械的に確認する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/stationDB.csv` | 全面的に作り直し |
| `public/csv/presetLines/lineDB.csv` | 全面的に作り直し |
| `public/csv/presetLines/lineConnectDB.csv` | 全面的に作り直し |

### 7.25 駅プリセット — 路線図表示をデフォルトにする

駅プリセットのポップアップは路線図からの選択を主とし、リストからの選択を補助とする。

| 項目 | 変更前 | 変更後 |
|---|---|---|
| `StationList` のボタン名 | 駅プリセットから追加 | **路線図から追加** |
| ポップアップを開いたときの表示 | リストから選択 | **路線図から選択** |
| 切り替えボタンの並び | 「リストから選択」「路線図から選択」 | **「路線図から選択」「リストから選択」** |

- ポップアップのタイトルは 7.26節で「路線図から追加」に変更した
- 表示の切り替えはポップアップを開くたびに路線図に戻る（前回の選択は記憶しない）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationList.tsx` | ボタン名を変更 |
| `app/components/StationPresetPopup.tsx` | `viewMode` の初期値を `'map'` に変更、切り替えボタンの順序を入れ替え |

### 7.26 スマホ（縦画面）対応 — エディタのセクション選択・路線図から追加

スマホの縦画面で操作しやすいよう、エディタのセクション選択と「路線図から追加」ポップアップのレイアウトを変える。「縦画面」は CSS の `@media (orientation: portrait)`（表示領域の高さ ≧ 幅）で判定する。横画面のレイアウトは変えない。

#### エディタのセクション選択（大項目の選択ボタン）

| 項目 | 横画面（従来） | 縦画面 |
|---|---|---|
| 配置 | メインエリアの左に縦1列（`.editor-sidebar`） | ヘッダーの下、メインエリアの上に**横1列** |
| 各ボタン | アイコンの下にキャプション | 同じ（アイコンの下にキャプション）。7つのボタンで横幅を等分する |
| はみ出す場合 | — | 横幅が足りないときはボタン列を横スクロールできる（折り返さない） |

- `.editor-layout` を縦並び（`flex-direction: column`）にし、`.editor-sidebar` を横並び（`flex-direction: row`）・幅いっぱいにする
- 縦画面ではボタン列はスクロールに追従しない（ページと一緒にスクロールする）

#### 「路線図から追加」ポップアップ

| 項目 | 横画面（従来） | 縦画面 |
|---|---|---|
| 路線図表示時の配置 | 「路線図」と「追加一覧」を左右に並べる | 「路線図」を**上**、「追加一覧」を**下**に並べる |
| 高さの割合 | — | 路線図：追加一覧 = **2：1** |
| リスト表示時の配置 | 「路線選択」「駅選択」「追加一覧」を左右に並べる | 変更しない |

- ポップアップのタイトルを「駅プリセットから追加」から「**路線図から追加**」に変更する（縦横とも）

#### 路線図の2本指操作（ピンチ）

7.21節の操作に、タッチ端末の2本指操作を追加する。

| 操作 | 動作 |
|---|---|
| 2本指で広げる・狭める | 2本の指の中点を中心に拡大縮小する。倍率の変化は指の間隔の変化に比例し、倍率の範囲（7.21節）を超えない |
| 2本指のまま動かす | 拡大縮小と同時に、中点の移動に合わせて路線図を移動する |
| 2本指から1本を離す | 残った指でそのままドラッグ移動を続けられる |

- 2本目の指が触れた時点で、その操作はクリックとみなさない（指を離しても駅は選択されない）
- 3本目以降の指は無視する
- 再描画は従来どおり `requestAnimationFrame` で1フレーム1回にまとめる

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/globals.css` | 縦画面用のメディアクエリ（セクション選択の横並び、ポップアップの上下配置） |
| `app/components/StationPresetPopup.tsx` | タイトル変更、上下配置用のクラス名を付与（従来のインラインの `flex` 指定をクラスへ移す） |
| `app/components/StationPresetMap.tsx` | 2本指のピンチ操作に対応（複数ポインタの追跡） |

### 7.27 エディタの設定データの自動読み込み・自動保存

スマホではブラウザが裏に回ったタブを破棄し、戻ったときに再読み込みすることが多い。そのため、表示画面（別タブ）からエディタのタブへ戻ると設定が初期値に戻ってしまっていた。これを防ぐため、`localStorage['lcdStrage']` を起動時に自動で読み込み、編集のたびに自動で保存する。

#### 起動時の自動読み込み

- `Editor` の初回表示時（マウント時）に `lcdStrage` を確認し、データがあれば読み込んで state に反映する
- 読み込み時の旧形式の正規化（マイグレーション）は、「LocalStorageから読み込み」ボタンと同じ処理を使う（処理を共通化する）
- データがない場合は初期値（`initSettingObject`）のまま。警告は出さない
- データが壊れていて読み込めない（JSON として解釈できない等）場合は、初期値のままにしてコンソールに警告を出す。保存済みデータは自動保存で上書きされないよう、読み込みに失敗した場合はそのセッションでは自動保存を行わない

#### 編集のたびの自動保存

- `setting` が変わるたびに `lcdStrage` へ保存する
- 連続した入力で書き込みが多発しないよう、最後の変更から **300ms** 後にまとめて保存する
- タブが裏に回るとき（`visibilitychange` で hidden、`pagehide`）は、保存待ちの内容を直ちに保存する
- 起動時の自動読み込みが終わるまでは保存しない（初期値で保存済みデータを上書きしないため）
- 保存に失敗した場合（容量超過など）はコンソールに警告を出す
- 「表示」ボタンを押したときの保存（従来どおり）はそのまま残す

#### 「LocalStorageから読み込み」ボタン

> 7.28節でこのボタンは削除した。以下は削除前の仕様。

- 残す（動作は従来どおり。データがない場合は警告を出す）
- 自動保存により通常は画面の内容と保存内容が一致するため、主に別タブで保存された内容を取り込むときに使う

#### 対象外

- エディタを複数のタブで同時に開いた場合、後から編集したタブの内容で上書きされる（タブ間の同期は行わない）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/Editor.tsx` | 読み込み処理の共通化、起動時の自動読み込み、自動保存（300ms 遅延・タブが裏に回るときの即時保存） |

### 7.28 ヘッダーの整理（「表示」ボタンの移動・表示ツールバーの廃止）

画面上部の2段（タイトルのヘッダー＋表示ツールバー）を1段にまとめる。

| 要素 | 変更前 | 変更後 |
|---|---|---|
| ヘッダー（`.app-header`） | タイトル「LCDシミュレーター」のみ | タイトルの**右**に「表示」ボタン（`btn-primary`）を置く。ヘッダーは従来どおりスクロールに追従する（sticky） |
| 表示ツールバー（`.display-toolbar`） | 「LCDシミュレータ」「Controllerデバッグ」「デバッグ」「LocalStorageから読み込み」「表示」 | **削除**（「表示」以外の4つのボタンも削除する） |

- 「表示」ボタンの動作（`openDisplay`：設定を `lcdStrage` に保存して表示画面を別タブで開く）は変えない
- 削除したデバッグ画面（`/LcdSimulator/index.html`・`/Controller/index.html`・`/lcdDisplay/index.html`）は、URL を直接開けば従来どおり使える
- 「LocalStorageから読み込み」は、起動時の自動読み込み（7.27節）があるため削除する。読み込み処理（`normalizeLoadedSetting`）は起動時の自動読み込みで引き続き使う

#### 実装方針

- `Header` コンポーネントに「表示」ボタンのクリック時に呼ぶ `onDisplay` を props で渡す
- `openDisplay` と設定の state は `Editor` が持っているため、`Header` は `page.tsx` ではなく `Editor` の中で描画する
- `.display-toolbar` の CSS と `--header-height` 変数（表示ツールバーの位置決めにのみ使用）を削除する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/Header.tsx` | タイトルの右に「表示」ボタンを追加（`onDisplay` を受け取る） |
| `app/components/Editor.tsx` | `Header` を描画し、表示ツールバーと「LocalStorageから読み込み」の処理を削除 |
| `app/page.tsx` | `Header` の描画を削除（`Editor` 内で描画するため） |
| `app/globals.css` | `.display-toolbar` と `--header-height` を削除 |

### 7.29 駅プリセットデータ — JR東海の在来線

駅プリセットに、JR東海（東海旅客鉄道）の在来線を全線登録する。作り方・ルールは 7.24節（関東のJR線）と同じで、以下の点だけが異なる。コードの変更はなく、CSV データのみの変更である。

#### 収録方針（7.24節との違い）

| 項目 | 方針 |
|---|---|
| 収録範囲 | JR東海の在来線の全線・全駅（県境で打ち切らない）。新幹線（東海道新幹線）は含めない。旅客駅のない区間（新垂井線）と、JR東海が列車を運行しない城北線は含めない |
| 事業者 | `JR東海` |
| 路線アイコン | `I_JR_central`（7.40節で `I_mono_color` から差し替え。路線記号のない路線は `I_mono_color`） |
| ナンバリングアイコン | `N_JR_central` |
| 路線記号・駅ナンバリング | JR東海の路線記号と駅番号（CA〜CJ。CH は欠番）。駅番号はTOICAエリアを中心とした一部の駅のみのため、駅番号のない駅は空欄。駅番号が導入されていない路線（紀勢本線・参宮線・名松線・美濃赤坂線）は路線記号も空欄 |
| 路線名 | JR東海の正式な線名を使い、「本線」は省略しない（例: 東海道本線、関西本線）。JR東日本の「東海道線」「中央線」と区別できる |
| 路線カラー | JR東海のラインカラー（Wikipedia「日本の鉄道ラインカラー一覧」に載っている、JR東海のプレスリリース準拠の値）。ラインカラーのない路線（紀勢本線・参宮線・名松線）は作成者が決める |
| 駅の同一性 | 7.24節と同じく、JR の駅は駅名が同じなら同じ駅ID とする。JR東日本と共用の駅（熱海・国府津・甲府）は既存の駅IDを使う。ただし、離れた場所にある別の駅が同じ駅名の場合は別の駅ID にする（両毛線の富田〔栃木県〕と関西本線の富田〔三重県〕。駅名はどちらも「富田」のまま） |
| 既存データ | 関東のJR線（路線ID 0〜50、駅ID 0〜666）は変更しない。JR東海の路線は路線ID 51 から、新しい駅は駅ID 667 から振る |

#### 収録路線

| # | 路線名 | 区間 | 記号 | 備考 |
|---|---|---|---|---|
| 51 | 東海道本線 | 熱海〜米原 | CA | CA 00〜83 |
| 52 | 東海道本線（美濃赤坂支線） | 大垣〜美濃赤坂 | | 分岐線のため別路線 |
| 53 | 御殿場線 | 国府津〜沼津 | CB | |
| 54 | 身延線 | 富士〜甲府 | CC | 駅番号は富士〜西富士宮のみ |
| 55 | 飯田線 | 豊橋〜辰野 | CD | 駅番号は豊橋〜豊川のみ |
| 56 | 武豊線 | 大府〜武豊 | CE | |
| 57 | 中央本線 | 名古屋〜塩尻 | CF | 駅番号は名古屋〜中津川と一部の駅のみ |
| 58 | 関西本線 | 名古屋〜亀山 | CJ | |
| 59 | 高山本線 | 岐阜〜猪谷 | CG | 駅番号は岐阜〜美濃太田と一部の駅のみ |
| 60 | 太多線 | 多治見〜美濃太田 | CI | |
| 61 | 紀勢本線 | 亀山〜新宮 | | 駅番号なし |
| 62 | 参宮線 | 多気〜鳥羽 | | 駅番号なし |
| 63 | 名松線 | 松阪〜伊勢奥津 | | 駅番号なし |

- 各路線の駅順・路線記号と駅番号・ラインカラーは、データ作成時に Wikipedia で確認する

#### 作成手順

- 7.24節と同じ作業用スクリプトで、関東のJR線のデータに JR東海の路線を加えて CSV 3種を生成し直す（既存の路線ID・駅IDが変わらないことを確認する）
- 同じ駅名なのに座標が大きく離れている駅（別の駅が同名になっている可能性）がないかを機械的に確認する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/stationDB.csv` | JR東海の駅を追加 |
| `public/csv/presetLines/lineDB.csv` | JR東海の路線（ID 51〜63）を追加 |
| `public/csv/presetLines/lineConnectDB.csv` | JR東海の路線の駅順を追加 |

### 7.30 駅プリセットデータ — JR西日本の在来線

駅プリセットに、JR西日本（西日本旅客鉄道）の在来線を全線登録する。作り方は 7.24節・7.29節と同じで、以下の点が異なる。コードの変更はなく、CSV データのみの変更である。

#### 収録方針（7.24節・7.29節との違い）

| 項目 | 方針 |
|---|---|
| 収録範囲 | JR西日本の在来線の全線・全駅。新幹線は含めない。博多南線（新幹線の設備を使うが在来線扱い）は含める。廃止された三江線は含めない。運休中の路線（美祢線など）は、路線として存在する限り含める |
| 事業者 | `JR西日本` |
| 路線アイコン・ナンバリングアイコン | `I_JR_west`・`N_JR_west` |
| 路線の分け方・路線名 | JR西日本の**案内上の愛称**と**路線記号**の区間ごとに1路線とする（例: 東海道本線は「琵琶湖線」「JR京都線」「JR神戸線」に分ける）。愛称のない区間は JR西日本の案内どおり「本線」を省いた線名を使う（例: 山陽本線 → 山陽線、山陰本線 → 山陰線）。分岐線も案内上の名前を使う（例: 和田岬線、羽衣線）。記号・色が区間で変わる路線（山陽線・山陰線・赤穂線など）は、その区間ごとに別の路線にする（同じ路線名の路線が複数できる） |
| 路線記号 | JR西日本の路線記号（アルファベット1文字）。地域ごとに振られているため、同じ記号が別の地域の別の路線を指すことがある（例: A は琵琶湖線などと山陰本線〔城崎温泉〜米子〕） |
| 駅ナンバリング | 駅番号のある駅のみ。JR西日本の表記「JR-A31」は、路線記号「A」・駅番号「31」として `A 31` の形式で登録する。駅番号のない駅は空欄 |
| 路線カラー | Wikipedia「日本の鉄道ラインカラー一覧」の JR西日本の値（色1）。ラインカラーのない路線は作成者が決める |
| 駅の同一性 | 7.24節と同じく、JR の駅は駅名が同じなら同じ駅ID とする（JR東海との境界駅の米原・亀山・新宮・猪谷、JR東日本との境界駅の南小谷・糸魚川なども同じ駅ID）。離れた場所にある別の駅が同じ駅名の場合は別の駅ID にする |
| 既存データ | 既存の路線ID（0〜63）・駅ID（0〜1066）は変更しない。JR西日本の路線は路線ID 64 から振る |

#### 収録路線

| # | 路線名 | 区間 | 記号 | 備考 |
|---|---|---|---|---|
| 64 | 北陸線 | 米原〜敦賀 | A | 愛称なし。記号は琵琶湖線と同じ A |
| 65 | 琵琶湖線 | 米原〜京都 | A | 東海道本線 |
| 66 | JR京都線 | 京都〜大阪 | A | 東海道本線 |
| 67 | JR神戸線 | 大阪〜姫路 | A | 東海道本線・山陽本線 |
| 68 | 山陽線 | 姫路〜上郡 | A |  |
| 69 | 和田岬線 | 兵庫〜和田岬 |  | 分岐線 |
| 70 | 赤穂線 | 相生〜播州赤穂 | A |  |
| 71 | 湖西線 | 山科〜近江塩津 | B |  |
| 72 | 草津線 | 柘植〜草津 | C |  |
| 73 | 奈良線 | 京都〜木津 | D |  |
| 74 | 嵯峨野線 | 京都〜園部 | E | 山陰本線 |
| 75 | 山陰線 | 園部〜城崎温泉 | E |  |
| 76 | おおさか東線 | 新大阪〜久宝寺 | F |  |
| 77 | JR宝塚線 | 尼崎〜篠山口 | G | 福知山線 |
| 78 | 福知山線 | 篠山口〜福知山 | G |  |
| 79 | JR東西線 | 尼崎〜京橋 | H |  |
| 80 | 学研都市線 | 京橋〜木津 | H | 片町線 |
| 81 | 加古川線 | 加古川〜谷川 | I |  |
| 82 | 播但線 | 姫路〜和田山 | J |  |
| 83 | 姫新線 | 姫路〜新見 | K |  |
| 84 | 舞鶴線 | 綾部〜東舞鶴 | L |  |
| 85 | 大阪環状線 | 大阪〜（環状）〜大阪 | O |  |
| 86 | JRゆめ咲線 | 西九条〜桜島 | P | 桜島線 |
| 87 | 大和路線 | JR難波〜加茂 | Q | 関西本線 |
| 88 | 関西線 | 加茂〜亀山 | V |  |
| 89 | 阪和線 | 天王寺〜和歌山 | R |  |
| 90 | 羽衣線 | 鳳〜東羽衣 |  | 分岐線 |
| 91 | 関西空港線 | 日根野〜関西空港 | S |  |
| 92 | 和歌山線 | 王寺〜和歌山 | T |  |
| 93 | 万葉まほろば線 | 奈良〜高田 | U | 桜井線 |
| 94 | きのくに線 | 和歌山〜新宮 | W | 紀勢本線 |
| 95 | 紀勢線 | 和歌山〜和歌山市 |  | 愛称・記号なし |
| 96 | 小浜線 | 敦賀〜東舞鶴 |  |  |
| 97 | 九頭竜線 | 越前花堂〜九頭竜湖 |  | 越美北線 |
| 98 | 七尾線 | 津幡〜和倉温泉 |  |  |
| 99 | 城端線 | 高岡〜城端 |  |  |
| 100 | 氷見線 | 高岡〜氷見 |  |  |
| 101 | 高山線 | 猪谷〜富山 |  | JR西日本区間 |
| 102 | 大糸線 | 南小谷〜糸魚川 |  | JR西日本区間 |
| 103 | 山陽線 | 上郡〜岡山 | S |  |
| 104 | 山陽線 | 岡山〜福山 | W |  |
| 105 | 山陽線 | 福山〜糸崎 | X |  |
| 106 | 赤穂線 | 播州赤穂〜東岡山 | N |  |
| 107 | 津山線 | 岡山〜津山 | T |  |
| 108 | 桃太郎線 | 岡山〜総社 | U | 吉備線 |
| 109 | 伯備線 | 倉敷〜伯耆大山 | V |  |
| 110 | 瀬戸大橋線 | 岡山〜児島 | M | 宇野線・本四備讃線 |
| 111 | 宇野みなと線 | 茶屋町〜宇野 | L | 宇野線 |
| 112 | 福塩線 | 福山〜塩町 | Z |  |
| 113 | 山陰線 | 城崎温泉〜米子 | A |  |
| 114 | 山陰線 | 米子〜益田 | D |  |
| 115 | 因美線 | 鳥取〜東津山 | B |  |
| 116 | 境線 | 米子〜境港 | C |  |
| 117 | 木次線 | 宍道〜備後落合 | E |  |
| 118 | 山陽線 | 糸崎〜広島 | G |  |
| 119 | 山陽線 | 広島〜岩国 | R |  |
| 120 | 呉線 | 三原〜海田市 | Y |  |
| 121 | 可部線 | 横川〜あき亀山 | B |  |
| 122 | 芸備線 | 備中神代〜広島 | P | 広島エリア以外の区間も含めて1路線 |
| 123 | 山陽線 | 岩国〜下関 |  | 記号なし |
| 124 | 山陰線 | 益田〜幡生 |  | 記号なし |
| 125 | 山陰線（仙崎支線） | 長門市〜仙崎 |  | 分岐線 |
| 126 | 岩徳線 | 岩国〜櫛ケ浜 |  |  |
| 127 | 山口線 | 新山口〜益田 |  |  |
| 128 | 宇部線 | 新山口〜宇部 |  |  |
| 129 | 小野田線 | 居能〜小野田 |  |  |
| 130 | 小野田線（本山支線） | 雀田〜長門本山 |  | 分岐線 |
| 131 | 美祢線 | 厚狭〜長門市 |  | 災害により運休中だが路線として存在するため含める |
| 132 | 博多南線 | 博多〜博多南 |  |  |

- 正式な線名との対応は備考に書いた。区間の端の駅・路線記号・駅番号は、データ作成時に Wikipedia で確認して必要なら修正する
- 離れた場所にある同じ駅名の別の駅は、別の駅ID にした（駅名は同じまま）: 大久保（JR神戸線）、柏原（JR宝塚線・福知山線／大和路線。東海道本線の柏原とも別）、野崎（学研都市線）、滝（加古川線）、三郷（大和路線）、橋本（和歌山線）、上道（境線）、横川（山陽線・可部線）、下松（山陽線）、戸田（山陽線）
- 駅番号は、Wikipedia で駅ごとの番号が確認できた区間のみ設定した。記号だけで駅番号のない区間（山陰エリア、加古川線・播但線・舞鶴線・姫新線・草津線・和歌山線・きのくに線など）は空欄
- 作成グループ間で座標が食い違った境界駅（猪谷・久宝寺・伯耆大山など）は、作成者の知識で位置を決め直した。このため、JR東海のデータの猪谷（駅ID 997）の座標も修正した

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/stationDB.csv` | JR西日本の駅を追加 |
| `public/csv/presetLines/lineDB.csv` | JR西日本の路線を追加 |
| `public/csv/presetLines/lineConnectDB.csv` | JR西日本の路線の駅順を追加 |

### 7.31 駅プリセット — 乗換路線の自動追加

「路線図から追加」で駅を追加するとき、ルート上の各駅に、その駅から出ている路線のうちルートで使っていない路線を、乗換路線（`stationType.transfers`）として自動で登録する。

#### 乗換路線にする路線

ルート上の各駅（`extractStationsFromSections` で生成する各行）について、次の路線を乗換路線にする。

1. **その駅を通る路線**: `lineConnectDB` でその駅の駅IDを含む全路線
2. **乗換エッジでつながった駅を通る路線**: `transferDB` でその駅とつながっている駅（別の駅ID）を含む全路線（現在のデータには乗換エッジがないため、実際にはまだ追加されない）

ただし、**その駅でルートが使っている路線**（その駅に到着する区間の路線と、その駅から出発する区間の路線）は除く。

- 路線は**路線ID**で区別する。路線名が同じでも路線IDが違えば別の路線として扱う（例: 山陽線〔岡山〜福山〕で福山に到着してルートが終わる場合、山陽線〔福山〜糸崎〕は乗換路線になる）
- 除くのは「その駅で」使っている路線のみ。ルートの別の駅で使っている路線でも、この駅で使っていなければ乗換路線になる（例: 東京 →〔中央線快速〕→ 新宿 →〔山手線〕→ 渋谷 の場合、東京では山手線が乗換路線になる）
- 同じ路線が同じ駅を2回通る場合（環状線の継ぎ目、6の字の路線）は1つにまとめる

#### ルートで使っている路線の、使っていない方向（「○○方面」）

その駅でルートが使っている路線でも、その駅から**ルートが進まない方向**が残っている場合は、その方向を乗換路線として追加する。

- 対象: ルートが使っている各路線について、その路線上でその駅の隣にある駅（前後の駅。環状線の継ぎ目や6の字の路線では、すべての出現位置の前後）のうち、ルートがその路線で行き来しない駅ごとに1件
- 名前: `[路線名]（[その方向の隣の駅名]方面）`（かな・英語も同様に、例: `とうかいどうほんせん（ふじかわほうめん）`、`Tokaido Line (for Fujikawa)`）
- 例
  - 熱海 →〔東海道本線〕→ 富士 →〔身延線〕→ 甲府: 富士で「東海道本線（富士川方面）」を追加する（身延線は富士が端の駅のため追加しない）。熱海では「東海道本線」の熱海より先の方向はないため追加しない
  - 新宿 →〔中央線快速〕→ 高尾: 始点の新宿で「中央線快速（四ツ谷方面）」を追加する
  - 中央線快速で新宿止まりのルート: 終点の新宿で「中央線快速（中野方面）」を追加する
- ルートの途中の駅で、同じ路線のまま通過する場合は前後とも使っているため追加しない
- その他の値（路線アイコン・駅アイコン・色・駅名など）は通常の乗換路線と同じ。並び順は、その路線の路線IDで並べる

#### 並び順

1. **自社の路線**を先頭にする。自社とは、その駅でルートが使っている路線の事業者（到着する区間の路線の事業者、次に出発する区間の路線の事業者の順）
2. 続いて、その他の事業者の路線を**事業者順**に並べる。事業者順は `lineDB` に事業者が初めて現れる順（現在のデータでは JR東日本 → JR東海 → JR西日本）
3. 同じ事業者の中では**路線IDの順**（登録順）

#### 登録する値（`transferItemType`）

| フィールド | 値 |
|---|---|
| `line.lineIconKey` | 乗換先の路線の路線アイコンの `iconDict` キー（1要素の配列）。ルートの路線と同じ規則（4.10節「`lineDict`・`iconDict` への解決」の手順1）で既存の `iconDict` から探し、なければ新規作成する。路線アイコンが空の路線は空配列 |
| `line.name` / `line.kana` / `line.eng` | 乗換先の路線名（日本語・かな・英語） |
| `station.isDraw` | 常に `false`（手動で追加する場合と同じ） |
| `station.type` | 乗換先の路線の駅アイコンの種類（`lineDB` の「ナンバリングアイコン」列） |
| `station.symbol` / `station.number` | 乗換先の路線での、その駅の「駅ナンバリング」（`lineConnectDB`）をスペースで分けたもの（例: `JY 01` → `JY` と `01`）。駅番号がなければ空欄 |
| `station.color` | 乗換先の路線の色 |
| `station.name` / `station.eng` | その駅の駅名（日本語・英語）。乗換エッジでつながった駅の路線の場合は、つながった先の駅の駅名 |

- 乗換路線のためだけに `lineDict` へ路線を登録することはしない（`iconDict` のみ必要に応じて追加し、`onAdd` の `newIcons` で返す）
- 路線をまたぐ接続駅（1行に統合する駅）では、到着・出発の両方の路線を除いた残りを乗換路線にする

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | 駅抽出時に各駅でルートが使う路線を記録し、乗換路線を生成して `transfers` に設定。路線アイコンの解決処理を、乗換路線でも使えるよう分ける |

### 7.32 駅プリセット — 路線記号のない路線の路線アイコンを路線カラーの四角にする

路線記号（`lineDB` の「路線記号」列）が空の路線は、路線アイコンが作られず、路線の表示にアイコンが出なかった。これを、路線カラーで塗った四角のアイコンにする。

#### データの変更（`lineDB.csv`）

- 路線記号が空の路線（現在46路線: 相模線・八高線・東北本線・常磐線・成田線〔3路線〕・総武線・東金線・内房線・外房線・久留里線・上越線・吾妻線・信越線・両毛線・水戸線・日光線・烏山線・水郡線〔2路線〕・鹿島線・東海道本線〔美濃赤坂支線〕・紀勢本線・参宮線・名松線・和田岬線・羽衣線・紀勢線・小浜線・九頭竜線・七尾線・城端線・氷見線・高山線・大糸線・山陽線〔岩国〜下関〕・山陰線〔益田〜幡生・仙崎支線〕・岩徳線・山口線・宇部線・小野田線〔2路線〕・美祢線・博多南線）の「路線アイコン」列を **`I_mono_color`**（路線カラーで塗った四角。文字は描かない）にする
- 路線記号のある路線の「路線アイコン」列は変えない

#### コードの変更（`StationPresetPopup.tsx`）

- 路線アイコンの解決（`resolveIconKey`）で、路線記号が空でも路線アイコンがあれば `iconDict` にアイコンを作る（`{ presetType: "I_mono_color", symbol: "", color: 路線カラー }`）。同じ色の四角は1つの `iconDict` エントリにまとめる（既存の完全一致による再利用と同じ）
- 路線（`lineDict`）の `lineIconKey` と、乗換路線（`transfers`）の `line.lineIconKey` の両方に適用される

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `public/csv/presetLines/lineDB.csv` | 路線記号が空の路線の「路線アイコン」列を `I_mono_color` に変更 |
| `app/components/StationPresetPopup.tsx` | 路線記号が空でも路線アイコンを作成する |

### 7.33 駅プリセットの生成スクリプトと元データ

駅プリセットのCSVは手で編集せず、元データから生成スクリプトで作る。これまで一時フォルダにあった元データとスクリプトをリポジトリに置く。

| パス | 内容 |
|---|---|
| `scripts/presetData/sources/*.json` | 路線ごとの元データ（事業者ごとに分割: `jr_east_*.json`・`jr_central_*.json`・`jr_west_*.json`）。各路線は路線ID（`no`）・路線名・かな・英語名・色・路線記号と、駅の並び（駅名・かな・英語名・緯度経度・路線記号と駅番号）を持つ |
| `scripts/presetData/build_presets.py` | 元データを統合して `public/csv/presetLines/` の `stationDB.csv`・`lineDB.csv`・`lineConnectDB.csv` を生成する |

#### 使い方

```bash
python scripts/presetData/build_presets.py            # public/csv/presetLines/ に上書き
python scripts/presetData/build_presets.py <出力先>   # 別の場所に出力（確認用）
```

#### 生成スクリプトの処理

- 路線ID 順に路線を並べ、初めて現れた駅から駅IDを振る（既存の路線ID・駅IDを変えないよう、路線は末尾にのみ追加する）
- 事業者・路線アイコン・ナンバリングアイコンは路線IDの範囲で決める。路線記号のない路線の路線アイコンは `I_mono_color`
- 事業者ごとのプリセットがない場合の代用: 路線アイコンは `I_mono_color`（路線カラーの四角）、ナンバリングアイコンは `N_JR_east`。例: JR東海は路線アイコン `I_JR_central`・ナンバリングアイコン `N_JR_central`（7.40節）。事業者ごとのプリセットができたら差し替える
- 手動の補正（ユーザー指定の駅番号・色、同名の別駅の区別、作成時に食い違った駅の座標の統一など）はスクリプト内に記述する
- 次の点を機械的に確認して警告を出す: 同名駅の座標・かな・英語名の食い違い、駅番号の書式、隣駅との距離（0.2km 未満・12km 超）、大きな遠回り
- 生成前の CSV と比べ、既存の行が変わっていないか（追加のみか）を報告する
- 改行コードは OS 標準（Windows では git の改行変換に合わせて CRLF）

### 7.34 駅プリセット — リストからの選択を廃止し路線図のみにする

「路線図から追加」ポップアップの選択方法を路線図のみにする。

| 項目 | 変更前 | 変更後 |
|---|---|---|
| 選択方法 | 「路線図から選択」「リストから選択」を切り替え | **路線図からの選択のみ** |
| 切り替えボタン | 「路線図から選択」「リストから選択」 | **削除** |
| 画面構成 | 路線図表示時は「路線図」「追加一覧」、リスト表示時は「路線選択」「駅選択」「追加一覧」 | 「路線図」と「追加一覧」のみ（横画面は左右、縦画面は上下 2:1 の配置は 7.26節のまま） |
| ポップアップの幅 | 表示方法によって切り替え | 常に路線図表示時の幅（`min(1100px, 95vw)`） |
| ガイダンステキスト | 表示方法ごとに切り替え | 路線図用のみ（「路線図から開始駅を選択してください」「「{始点駅名}」からハイライトされた駅を選択してください」） |

#### 削除するもの（`StationPresetPopup.tsx`）

- 表示切り替えの state（`viewMode`）と切り替えボタン
- リスト選択用の state・処理: `selectedLineId`、路線選択リストの絞り込み（`filteredLines`）、選択中路線の駅リスト（`lineConnectsForLine`・`stationsForLine`）、`handleLineClick`、`handleStationClick`、`isPrevStation`、リスト選択用のガイダンステキスト
- 路線選択リスト・駅選択リストの描画

#### 残すもの

- 追加一覧（`stagingList`）・始点駅（`prevStation`）・「戻る」「追加」・駅抽出処理（`extractStationsFromSections`）・乗換路線の自動登録は変更しない
- 縦画面用のクラス（`preset-popup-body--map` など）は、常に路線図表示として適用する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | リスト選択と表示切り替えを削除 |

### 7.35 駅プリセット — 事業者単位の駅の区別と乗換エッジの生成

私鉄を含めた全国の路線を登録できるよう、駅を同じとみなすルールを事業者単位に変え、乗換エッジ（`transferDB.csv`）を生成スクリプトで作る。

#### 駅の区別（生成スクリプト）

- 駅は **「事業者＋駅名」** で区別する。事業者が違えば、駅名が同じでも別の駅ID にする（例: JR東日本の新宿と京王電鉄の新宿は別の駅）
- **共同使用駅**（複数の事業者が駅施設を共有する駅）は、設定ファイルで明示したものを同じ駅ID にする（例: JR東日本と JR東海の熱海）
- **近接する同名駅**（事業者が違い、駅名が同じで、互いに **1km 以内**にある駅）も、共同使用駅として自動的に同じ駅ID にまとめる（7.37節で追加。例: JR・東京メトロ・都営地下鉄の新宿）。駅名の照合では表記の揺れ（ヶ/ケ）をそろえる。まとめた駅の駅名・座標は、先に登録された駅（路線ID の小さい路線の駅）の値を使う。同名で 1km より離れていてまとめなかった組は、生成時に一覧で報告する
- 同じ事業者で同じ駅名の別の駅（例: 両毛線と関西本線の富田は別事業者のため自動的に別の駅だが、同じ事業者内で同名の別駅がある場合）は、従来どおり区別の指定（`DISTINCT`）で別の駅ID にする
- 既存の JR 3社のデータは、事業者をまたいで同じ駅ID になっている駅（熱海・国府津・甲府・米原・亀山・新宮・猪谷など、事業者の境界の駅）を共同使用駅として設定し、**既存の駅ID が変わらない**ことを生成時に確認する

#### 乗換エッジ（`transferDB.csv`）

- 乗換できる別の駅の組を **乗換グループ** として設定ファイルに書く（例: JR東日本の新宿・京王電鉄の新宿・小田急電鉄の新宿…）
- 生成スクリプトは、乗換グループごとに、グループ内の全駅を **1本の道（パス）** でつなぐ乗換エッジを作る。つなぐ順番は、駅間の距離の合計が最短になる順とする（駅数が8以下なら全通りを調べ、それより多い場合は近い駅から順につないでから入れ替えで改善する近似で決める）
  - 全ての駅どうしをつなぐことはしない。乗換エッジにループ（輪）はできない
- 乗換エッジは `transferDB.csv` に `駅ID1,駅ID2` の形で書き出す（駅ID の小さい方を駅ID1 にする）
- 現在の JR 3社のデータには、名前の違う別の駅どうしの乗換がないため、乗換グループは空から始める

#### 乗換グループの候補の作り方

- 主に **Wikidata の「乗換駅」（P833）** を使い、補助として **近くにある別の事業者の駅**（例: 300m 以内）を候補に挙げる
- 候補を一覧にして確認してから、乗換グループの設定ファイルに登録する（候補を自動で確定させることはしない）
- 候補を作るスクリプトは、私鉄の追加に合わせて用意する

#### 設定ファイル

| パス | 内容 |
|---|---|
| `scripts/presetData/sources/shared_stations.json` | 共同使用駅の一覧。1件は「同じ駅として扱う `事業者:駅名` の配列」 |
| `scripts/presetData/sources/transfer_groups.json` | 乗換グループの一覧。1件は「乗換できる駅の `事業者:駅名` の配列」 |

#### アプリ側の変更（乗換路線の自動登録）

- 7.31節の「乗換エッジでつながった駅を通る路線」は、乗換エッジが1本道でつながるため、**乗換エッジを端までたどって**グループ内の全ての駅を対象にする（1本先の駅だけを見ると、2本以上先の駅の路線が漏れるため）
- 路線図の乗換エッジの描画（7.19節）は変更しない

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/build_presets.py` | 駅の区別を事業者単位に変更、共同使用駅・乗換グループの読み込み、乗換エッジ（パス）の生成と `transferDB.csv` の書き出し |
| `scripts/presetData/sources/shared_stations.json` | 新規。既存の JR 3社の境界の駅を登録 |
| `scripts/presetData/sources/transfer_groups.json` | 新規（空） |
| `app/components/StationPresetPopup.tsx` | 乗換路線の自動登録で、乗換エッジを端までたどる |

### 7.36 駅プリセット — Wikidata による座標の差し替え

駅の座標は、これまで作成者の知識によるおおよその値だった（JR東日本の関東の駅では、Wikidata と比べて中央値 0.49km、2km 以上ずれた駅が約1割）。これを Wikidata の座標に差し替える。Wikidata のデータは CC0（パブリックドメイン相当）のため、クレジット表記は不要。

#### 取得（`scripts/presetData/fetch_wikidata.py`）

- Wikidata の問い合わせ窓口（SPARQL）から、日本にある鉄道駅（「鉄道駅」とその下位分類）で座標を持つものを、1回の問い合わせでまとめて取得する
- 取得する値: 項目ID・日本語名・座標・事業者の日本語名・廃止日の有無
- 日本語名から駅名部分を取り出す（例: 「新宿駅」→ 新宿、「大久保駅 (東京都)」→ 大久保）
- 結果を `scripts/presetData/wikidata/stations.json` に保存し、リポジトリに含める（生成時に毎回取得しない）
- 問い合わせ窓口の回数制限（HTTP 429）にかかった場合は、指示された時間待って再試行する
- 使い方: `python scripts/presetData/fetch_wikidata.py`（駅データを更新したいときだけ実行する）

#### 照合と差し替え（`scripts/presetData/build_presets.py`）

各駅（駅の識別キーごと）について、`stations.json` から次の手順で1件を選び、その座標で差し替える。

1. 駅名が一致する候補を集める（廃止された駅は除く）
2. 候補のうち、事業者が一致するもの（Wikidata の事業者にその駅の路線の事業者が含まれるもの）があれば、それに絞る
3. 残った候補のうち、今の座標（作成者の知識による値）に最も近いものを選ぶ
4. 選んだ候補が今の座標から **10km 以上離れている場合は差し替えない**（同名の別の駅と取り違えるのを防ぐため）

- 見つからなかった駅・差し替えなかった駅は今の座標のまま残し、一覧を報告する
- 駅名・かな・英語名・駅ID は変更しない（座標のみ）
- 共同使用駅は代表の駅の値で1回だけ照合する
- 生成前の CSV との比較では、座標の変更とそれ以外（駅ID・駅名など）の変更を分けて報告する

#### 照合時の安全策

- 照合は表記の揺れ（ヶ/ケ、驒/騨）をそろえて行う
- Wikidata 上で別の名前の駅とまったく同じ座標になっている項目は、座標の誤り（コピーなど）の可能性が高いため使わない（例: 北陸線の坂田・田村が長浜と同じ座標になっていた）
- 事業者が一致した候補は 30km まで、一致しない候補は 10km までのずれを許して差し替える
- 差し替えた結果、その駅の前後で大きな遠回り（前後の駅を直接結ぶ距離の1.8倍超）になる場合は、差し替えを取り消して元の座標に戻す

#### 現在の状態（2026-10-17）

- 取得は「鉄道駅」に直接分類された日本の駅（9,404件）のみ。取得スクリプトの補完の問い合わせ（見つからなかった駅名を駅名で探す）は、Wikidata の問い合わせ窓口の回数制限・応答遅延により完了しておらず、保留中
- 2,203駅のうち 2,178駅の座標を差し替えた。見つからなかった19駅（新宿・池袋・新大阪など、複数事業者の駅として別の分類で登録されている大きな駅が中心）と、取り違え防止で差し替えなかった6駅は、作成者の知識による座標のまま

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/fetch_wikidata.py` | 新規。Wikidata から駅の座標を取得して保存 |
| `scripts/presetData/wikidata/stations.json` | 新規。取得結果（CC0） |
| `scripts/presetData/build_presets.py` | Wikidata の座標で差し替え、照合結果を報告 |
| `public/csv/presetLines/stationDB.csv` | 座標を更新 |

### 7.37 駅プリセットデータ — 東京メトロ・都営地下鉄

駅プリセットに東京メトロ（東京地下鉄）と都営地下鉄（東京都交通局）の全線を登録する。私鉄・地下鉄の最初の事業者として、7.35節（事業者単位の駅の区別・乗換エッジ）と 7.36節（Wikidata による座標）の仕組みを使う。

#### 収録路線

| # | 路線名 | 区間 | 記号 | 路線カラー |
|---|---|---|---|---|
| 133 | 銀座線 | 浅草〜渋谷 | G | #F39700 |
| 134 | 丸ノ内線 | 池袋〜荻窪 | M | #E60012 |
| 135 | 丸ノ内線（方南町支線） | 中野坂上〜方南町 | Mb | #E60012 |
| 136 | 日比谷線 | 北千住〜中目黒 | H | #9CAEB7 |
| 137 | 東西線 | 中野〜西船橋 | T | #00A7DB |
| 138 | 千代田線 | 代々木上原〜綾瀬 | C | #009944 |
| 139 | 千代田線（北綾瀬支線） | 綾瀬〜北綾瀬 | C | #009944 |
| 140 | 有楽町線 | 和光市〜新木場 | Y | #D7C447 |
| 141 | 半蔵門線 | 渋谷〜押上 | Z | #9B7CB6 |
| 142 | 南北線 | 目黒〜赤羽岩淵 | N | #00ADA9 |
| 143 | 副都心線 | 和光市〜渋谷 | F | #BB641D |
| 144 | 都営浅草線 | 西馬込〜押上 | A | #E85298 |
| 145 | 都営三田線 | 目黒〜西高島平 | I | #0079C2 |
| 146 | 都営新宿線 | 新宿〜本八幡 | S | #6CBB5A |
| 147 | 都営大江戸線 | 光が丘〜都庁前〜（環状部）〜都庁前 | E | #B6007A |

- 路線名は、東京メトロは案内上の名前（「東京メトロ」は付けない）、都営地下鉄は「都営○○線」。区間の向きは駅番号順を基本とする
- 都営大江戸線は「6の字」の路線として、光が丘から都庁前を経て環状部を一周し、都庁前に戻る駅順で表す（都庁前が2回現れる）
- 日暮里・舎人ライナーと都電荒川線は地下鉄ではないため含めない
- 分岐線（方南町支線・北綾瀬支線）は別の路線とする
- 有楽町線と副都心線が線路を共用する区間（和光市〜小竹向原）の駅は、同じ事業者・同じ駅名なので自動的に同じ駅ID になる

#### 収録方針

| 項目 | 方針 |
|---|---|
| 事業者 | 東京メトロ・都営地下鉄とも **`東京地下鉄`**（同一事業者として扱う）。そのため、東京メトロと都営地下鉄の同じ駅名の駅（九段下・大手町など）は同じ駅ID になり、乗換路線の自動登録でも「自社」として扱う |
| 路線アイコン・ナンバリングアイコン | `I_tokyo_subway`・`N_tokyo_subway`（東京メトロ・都営地下鉄とも） |
| 駅ナンバリング | 東京メトロの駅番号（例: `G 01`、方南町支線は `Mb 03`）。生成スクリプトの駅番号の書式チェックを、小文字を含む記号（`Mb`）も通すよう直す |
| 座標 | 元データは作成者の知識によるおおよその値とし、生成時に Wikidata の座標で差し替える（7.36節。事業者名 `東京地下鉄` → Wikidata の `東京地下鉄`・`東京都交通局` のどちらでも一致とみなす） |
| 駅順・駅番号・色の確認 | Wikipedia で確認する |
| 元データ | `scripts/presetData/sources/tokyo_metro_*.json`・`toei_subway.json` |

#### JR・東京メトロ・都営地下鉄の共同使用駅・乗換

- **共同使用駅・近接する同名駅**は同じ駅ID にする。近接する同名駅（1km 以内）は自動的にまとまるため、`shared_stations.json` への登録は駅名の違う共同使用駅にのみ使う
  - 例: 新宿（JR・東京メトロ・都営地下鉄）、渋谷・東京・上野・池袋・中野・西船橋・綾瀬（JR・東京メトロ）、目黒（JR・南北線・都営三田線）、白金台・白金高輪（南北線・都営三田線）、市ケ谷（JR・東京メトロ・都営地下鉄の「市ヶ谷」）
- **それ以外の乗換**（JR の駅と東京メトロの駅が別の駅施設で、乗り換えができる駅）は、乗換グループ（`transfer_groups.json`）に登録して乗換エッジでつなぐ
  - 候補の出し方: 駅名が同じ、または互いに近い（400m 以内）別の事業者の駅の組（JR・東京メトロ・都営地下鉄の間）を自動で一覧にする
  - 一覧を確認していただいてから登録する（自動では確定させない）
- 東京メトロ同士の乗換（例: 銀座線と丸ノ内線の赤坂見附）は、同じ事業者・同じ駅名なので自動的に同じ駅ID になる。駅名の違う東京メトロ同士の乗換（例: 溜池山王と国会議事堂前）は乗換グループで表す

#### 登録した乗換グループ（駅名の違う駅を含むもの）

| 乗換グループ |
|---|
| 田町（JR）・三田（都営） |
| 浜松町（JR）・大門（都営） |
| 原宿（JR）・明治神宮前（メトロ） |
| 千駄ケ谷（JR）・国立競技場（都営） |
| 新日本橋（JR）・三越前（メトロ） |
| 新橋（JR・メトロ・都営）・汐留（都営） |
| 有楽町（JR・メトロ）・日比谷（メトロ・都営） |
| 銀座（メトロ）・銀座一丁目（メトロ）（有楽町とは乗換としない） |
| 新宿（JR・メトロ・都営）・新宿西口（都営） |
| 馬喰町（JR）・馬喰横山（都営）・東日本橋（都営） |
| 秋葉原（JR・メトロ）・岩本町（都営） |
| 御茶ノ水（JR・メトロ）・新御茶ノ水（メトロ）・淡路町（メトロ）・小川町（都営） |
| 御徒町（JR）・上野御徒町（都営）・上野広小路（メトロ）・仲御徒町（メトロ） |
| 板橋（JR）・新板橋（都営） |
| 高輪ゲートウェイ（JR）・泉岳寺（都営） |
| 後楽園（メトロ）・春日（都営） |
| 赤坂見附（メトロ）・永田町（メトロ） |
| 溜池山王（メトロ）・国会議事堂前（メトロ） |
| 虎ノ門（メトロ）・虎ノ門ヒルズ（メトロ） |

- 同じ事業者・同じ駅名の駅（例: 都営新宿線と都営大江戸線の新宿、都営浅草線と都営大江戸線の蔵前）は、1つの駅として扱う

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/tokyo_metro_*.json`・`toei_subway.json` | 新規。東京メトロ・都営地下鉄の路線データ |
| `scripts/presetData/sources/shared_stations.json` | JR との共同使用駅を追加 |
| `scripts/presetData/sources/transfer_groups.json` | JR・東京メトロの乗換グループを追加 |
| `scripts/presetData/build_presets.py` | 東京メトロ（133〜143）・都営地下鉄（144〜147）の路線ID範囲とアイコン・Wikidata の事業者名を追加、駅番号の書式チェックの修正 |
| `public/csv/presetLines/*.csv` | 東京メトロ・都営地下鉄のデータを追加 |

### 7.38 駅プリセット — 京浜東北線と根岸線の分割・駅ID の固定

#### 京浜東北線と根岸線の分割

これまで1路線だった「京浜東北線・根岸線」（大宮〜大船）を、案内上の路線名に合わせて2路線に分ける。

| # | 路線名 | 区間 | 記号 | 色 |
|---|---|---|---|---|
| 5 | 京浜東北線 | 大宮〜横浜（JK 47〜JK 12） | JK | #00B2E5 |
| 148 | 根岸線 | 横浜〜大船（JK 12〜JK 01） | JK | #00B2E5 |

- 京浜東北線は既存の路線ID 5 を使い、根岸線は末尾に路線ID 148 で追加する（既存の路線ID は変えない）
- 横浜は両路線の駅（同じ駅ID）。区間選択で京浜東北線から根岸線へ続けて選べる

#### 境界駅の2つ目の駅アイコン（`numIconNext`）

「路線図から追加」で路線をまたぐ接続駅を1行にまとめるとき（4.10節「路線をまたぐ駅の扱い」）、次の路線の駅アイコンが1つ目の駅アイコン（`numIcon`）と**すべての値が同じ**場合は、2つ目の駅アイコンを設定しない（空のまま）。

- 比べる値: `symbol`・`number`・`presetKey`・`color`・`manualSymbol`・`manualPresetKey`・`manualColor`・`colorMode`
- 例: 京浜東北線 → 根岸線 の横浜は、どちらも JK 12・同じ色・同じアイコンのため、2つ目の駅アイコンは設定しない
- 次の区間の路線（`lineId`）の切り替えは従来どおり行う

#### 駅ID の固定（`scripts/presetData/station_ids.json`）

生成スクリプトはこれまで、路線ID の順に初めて現れた駅から駅ID を振っていた。この方式では、路線を分けたり駅の並びを変えたりすると、既存の駅ID が変わってしまう。そこで、駅の識別キーと駅ID の対応表をリポジトリに保存して駅ID を固定する。

- `station_ids.json`: 駅の識別キー（共同使用駅の読み替え後の「事業者:駅名」）→ 駅ID の対応表
- 生成時は、対応表にある駅はその駅ID を使い、対応表にない駅（新しく追加した駅）には、既存の最大の駅ID の次から順に振って対応表に追加する
- どの路線からも使われなくなった駅は CSV に出力しない（対応表には残し、その駅ID は再利用しない）
- 初回は、現在の CSV と同じ駅ID になるよう、今の振り方で対応表を作る
- `stationDB.csv` は駅ID の順に出力する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/jr_east_1.json` | 京浜東北線を大宮〜横浜に短縮し、根岸線（路線ID 148）を追加 |
| `scripts/presetData/station_ids.json` | 新規。駅の識別キーと駅ID の対応表 |
| `scripts/presetData/build_presets.py` | 駅ID を対応表から振る。路線ID 148 を JR東日本として扱う |
| `public/csv/presetLines/lineDB.csv`・`lineConnectDB.csv` | 京浜東北線の短縮と根岸線の追加 |
| `app/components/StationPresetPopup.tsx` | 境界駅で、1つ目と同じ駅アイコンは2つ目に設定しない |

### 7.39 アプリ名・バージョン表示と設定データのバージョン情報

| 要素 | 変更前 | 変更後 |
|---|---|---|
| タイトル | LCDシミュレーター | **ポケットLCD** |
| バージョン表示 | なし | タイトルの右に **`0.1.0(beta)`** を小さめの文字で表示する |
| 「表示」ボタン | タイトルのすぐ右 | ヘッダーの**右端** |

- アプリ名「ポケットLCD」は、ブラウザのタブのページタイトル（`layout.tsx`）とフッター（`page.tsx`）にも反映する
- ヘッダーは引き続き画面上部に固定（sticky）。縦画面でもタイトル・バージョンが左、「表示」ボタンが右端の1行に並ぶ

#### バージョンの定義（1か所を変えれば全てに反映）

| 部分 | 定義する場所 | 現在の値 |
|---|---|---|
| 数字 | `package.json` の `version`（唯一の定義元） | `0.1.0` |
| 付記（beta など） | `app/version.ts` の `APP_VERSION_SUFFIX`（空文字なら付けない） | `beta` |

- `app/version.ts` が、数字（`APP_VERSION`。`package.json` から読み込む）と、表示用の文字列（`APP_VERSION_LABEL`。例: `0.1.0(beta)`）を提供する。ヘッダー・設定データはここから値を使い、ほかの場所にバージョンを書かない

#### 設定データのバージョン情報（`0_metadata`）

`settingType` に `0_metadata` 要素を追加する。

| フィールド | 型 | 内容 |
|---|---|---|
| `0_metadata.version` | string | 設定データを保存したアプリのバージョンの数字（付記は含めない。例: `0.1.0`） |

- 初期値（`initSettingObject`）には現在のバージョンを入れる
- 設定データを読み込んだとき（起動時の自動読み込み・ファイルの読み込み）は、旧形式の正規化のあと、`0_metadata.version` を現在のバージョンに更新する（読み込んだデータは現在の形式に変換済みのため）。`0_metadata` がない古いデータには追加する
- 保存されるデータ（`localStorage` の自動保存・「表示」ボタン・ファイルへの保存）には、常に現在のバージョンが入る

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/Header.tsx` | タイトル変更、バージョン表示の追加、「表示」ボタンを右端へ |
| `app/globals.css` | バージョン表示のスタイル、「表示」ボタンを右端に寄せる |
| `app/version.ts` | 新規。バージョンの数字・付記・表示用文字列 |
| `app/type.ts` | `settingType` に `0_metadata` を追加 |
| `app/initSettingObject.tsx` | `0_metadata` の初期値 |
| `app/components/Editor.tsx` | 設定データの `0_metadata.version` を常に現在のバージョンにそろえる |
| `app/layout.tsx`・`app/page.tsx` | ページタイトル・フッターのアプリ名 |

### 7.40 JR東海の路線アイコンのプリセット（`I_JR_central`）

JR東海用の路線アイコンのプリセット `I_JR_central` を追加し、JR東海の路線の路線アイコンを `I_mono_color` から差し替える。

- プリセットの SVG を `assets/iconPresets/`（エディタ用。`node scripts/generateIconPresetTexts.js` で `src/generated/iconPresetTexts.ts` に変換）と `public/iconPresets/`（表示画面用）の両方に置く。参考画像 `JRC_I_original.png` も同様
- アイコン選択の一覧（`app/modules/presetIndex.ts` の `iconIndexes`）に「JR東海」（`I_JR_central`）を追加する
- 駅プリセットの生成スクリプトで、JR東海（路線ID 51〜63）の路線アイコンを `I_JR_central` にする。路線記号のない路線（美濃赤坂支線・紀勢本線・参宮線・名松線）は従来どおり `I_mono_color`

#### 既存の路線の流用条件の変更

「路線図から追加」で路線（`lineDict`）を登録するとき、既存の路線を流用するのは、**全ての項目**（`name`・`kana`・`eng`・`color`・`symbol`・`numIconPresetKey`・`lineIconKey`）が一致する場合だけにする（4.10節「`lineDict`・`iconDict` への解決」の手順2）。

- 従来は `lineIconKey` を比べていなかったため、プリセットのアイコンを差し替える前に登録した路線（例: アイコンが色の四角の「東海道本線」）が流用され、新しいアイコンが使われなかった
- 変更後は、アイコンが違えば別の路線として新しく登録する（同じ名前の路線が路線登録に2つ並ぶことがある）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `assets/iconPresets/I_JR_central.svg`・`JRC_I_original.png` | 新規（`public/iconPresets/` から複製） |
| `public/iconPresets/I_JR_central.svg`・`JRC_I_original.png` | 新規（作成いただいたもの） |
| `src/generated/iconPresetTexts.ts` | 再生成 |
| `app/modules/presetIndex.ts` | `iconIndexes` に JR東海を追加 |
| `scripts/presetData/build_presets.py` | JR東海の路線アイコンを `I_JR_central` に |
| `public/csv/presetLines/lineDB.csv` | JR東海の路線アイコン列を更新 |
| `app/components/StationPresetPopup.tsx` | 既存の路線の流用を、全ての項目（`lineIconKey` を含む）が一致する場合に限る |

### 7.41 JR北海道・JR四国・JR九州・札幌駅の駅アイコンのプリセット

駅アイコンのプリセット `N_JR_hokkaido`（JR北海道）・`N_JR_shikoku`（JR四国）・`N_JR_kyusyu`（JR九州）・`N_sapporo`（札幌駅）を追加する。

- プリセットの SVG を `public/iconPresets/`（表示画面用。作成いただいたもの）から `assets/iconPresets/`（エディタ用）に複製し、`node scripts/generateIconPresetTexts.js` で `src/generated/iconPresetTexts.ts` を再生成する
- 駅アイコンの種類の選択の一覧（`app/modules/presetIndex.ts` の `numberIndexes`）に「JR北海道」「JR四国」「JR九州」「札幌駅」を追加する
- 選択の一覧の並び順を事業者順にそろえる（プリセット種別一覧の表の順）
  - 駅アイコンの種類（`numberIndexes`）: JR東日本、JR西日本、JR東海、JR北海道、JR四国、JR九州、札幌駅、東京地下鉄、東急
  - 路線アイコン（`iconIndexes`）: 上の順のうちプリセットがあるもの（JR東日本、JR西日本、JR東海、東京地下鉄、東急）、続けて単色、地上路線汎用１、地上路線汎用２、地下路線汎用
- `N_sapporo` は記号欄（`symbolArea`）がなく駅番号だけを描く。枠の色は黒で固定（`lineColor` の要素がない）なので、路線カラーは反映されない
- 参考画像は `public/iconPresets/` で `O_〜.png` の名前に変わったため、`assets/iconPresets/` も同じにそろえる（旧名の `〜-original.png`・`JRC_I_original.png` を `O_〜.png` に置き換える）
- 駅プリセット（路線図）のデータは変えない。これらの事業者の路線を追加するときに使う

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `assets/iconPresets/N_JR_hokkaido.svg`・`N_JR_shikoku.svg`・`N_JR_kyusyu.svg`・`N_sapporo.svg` | 新規（`public/iconPresets/` から複製） |
| `assets/iconPresets/O_〜.png` | 参考画像を `public/iconPresets/` と同じ名前にそろえる |
| `src/generated/iconPresetTexts.ts` | 再生成 |
| `app/modules/presetIndex.ts` | `numberIndexes` に4つを追加、`iconIndexes`・`numberIndexes` を事業者順に並べ替え |

### 7.42 「路線図から追加」を全画面表示にする

「路線図から追加」をポップアップ（モーダル）から、エディタの上に重ねる**全画面の画面**に変える。URL の変更・画面遷移はしない（`StationList` が `isPresetPopupOpen` の間だけ全画面の要素を重ねて表示する）。区間の選択・追加一覧・駅抽出・乗換路線の自動登録などの処理は変えない（7.34節・4.10節のまま）。

#### 画面構成（横画面・縦画面共通）

```
┌──────────────────────────────────────────────────────┐
│ ポケットLCD 路線図から追加                [追加せず閉じる] │ ← 画面ヘッダー
├──────────────────────────────────────────────────────┤
│ [＋][−][全体表示][始点へ移動] 始点駅を選択してください     │ ← 路線図の上に重ねる
│                                                      │
│                 路線図（画面いっぱい）                  │
│                                                      │
└──────────────────────────────────────────────────────┘
```

- **画面ヘッダー**: 左寄せでテキスト「ポケットLCD 路線図から追加」、右寄せで「追加せず閉じる」ボタン
  - 「追加せず閉じる」: 確認なしで、追加一覧を破棄して画面を閉じる（従来の × ボタンと同じ）
- **路線図**: 画面ヘッダーより下の全体に表示する
- **操作ボタン**: 路線図の左上（画面ヘッダーのすぐ下）に「＋」「−」「全体表示」「始点へ移動」を並べる（従来は右上）
- **操作ガイダンス**（「始点駅を選択してください」など）・**読み込みエラー**: 操作ボタンの右に表示する。幅が足りないとき（縦画面など）は操作ボタンの下の行に折り返す
- **追加一覧ウィンドウ**: 路線図の上に重ねて表示する（開閉しても路線図の大きさ・位置は変わらない）
  - ウィンドウのヘッダー: 左に「追加一覧」、右端に「1つ戻る」ボタン・「追加」ボタン
    - 「1つ戻る」: 従来のフッターの「戻る」と同じ（末尾のルートを削除。追加一覧が空のとき無効）
    - 「追加」: 従来と同じ（追加一覧の駅をエディタに追加して画面を閉じる。追加一覧が空のとき無効）
  - ウィンドウのヘッダーのボタン以外の部分をクリックすると、ウィンドウを閉じる（ヘッダーだけが残る）。残ったヘッダーをクリックすると開く
  - 表示内容（ルートの一覧、空のときの「区間を追加すると表示されます」）は従来どおり
  - 画面を開くたびに「開いた状態」から始める
  - ヘッダーの「追加一覧」の前に開閉の状態を示す記号を付ける（開いているとき ▼、閉じているとき ▲）
  - 角の丸め（半径 8px。横画面・縦画面とも）: 開いた状態は上側の角2つだけを丸める。閉じてヘッダーだけになった状態は4つの角すべてを丸める
- ルート選択ポップアップ（7.23節）は、追加一覧ウィンドウよりも上に重ねる
- 全画面表示の間は、後ろのエディタのページをスクロールさせない（`body` の `overflow` を `hidden` にし、閉じたら戻す）

#### 横画面

```
┌──────────────────────────────────────────────────────┐
│ ポケットLCD 路線図から追加                [追加せず閉じる] │
├───────────────────────────────┬──────────────────────┤
│ [＋][−][全体表示][始点へ移動] … │ 追加一覧 [1つ戻る][追加] │
│                               │ 東京 → 品川（…）       │
│          路線図               │ …                    │
│                               │                      │
└───────────────────────────────┴──────────────────────┘
```

- 追加一覧ウィンドウは画面右寄せ。高さは画面ヘッダーを除いた画面いっぱい（縦長）
- ウィンドウと画面ヘッダー・画面の右端・下端の間を 8px あける
- 幅は 360px。ただし画面幅の 40% を超えないようにする
- 閉じた状態: ヘッダーだけが右上に残る（ヘッダーの位置は動かない）

#### 縦画面

```
┌──────────────────────────┐
│ ポケットLCD 路線図から追加 [追加せず閉じる] │
├──────────────────────────┤
│ [＋][−][全体表示][始点へ移動] │
│ 始点駅を選択してください     │
│          路線図             │
├──────────────────────────┤
│ 追加一覧    [1つ戻る][追加] │ ← 開いた状態の高さは画面の 1/3
│ 東京 → 品川（…）            │
└──────────────────────────┘
```

- 追加一覧ウィンドウは画面下寄せ。幅は画面いっぱい、開いた状態の高さは画面の 1/3
- 閉じた状態: ヘッダーだけが画面の最下部に残る
- 画面ヘッダーは余白と文字を小さくして、1行に収める
- 横画面・縦画面の切り替えは CSS のメディアクエリ（`orientation: portrait`）で行う。7.26節の「路線図」「追加一覧」を上下 2:1 に並べる配置は廃止する

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | モーダルをやめ全画面の構成に変更。画面ヘッダー・追加一覧ウィンドウ（開閉）・「1つ戻る」「追加せず閉じる」 |
| `app/components/StationPresetMap.tsx` | 操作ボタンを左上へ移し、その右にガイダンスなどを表示できるようにする。ルート選択ポップアップを追加一覧ウィンドウより上に重ねる |
| `app/globals.css` | 全画面・追加一覧ウィンドウのスタイル（横画面・縦画面）。従来の `preset-popup-body` 等の縦画面用指定を削除 |

### 7.43 「路線図から追加」— 種別（新幹線・JR在来線・私鉄）ごとの表示切り替え

「路線図から追加」画面（7.42節）の路線図で、路線を種別「新幹線」「JR在来線」「私鉄」ごとに表示・非表示を切り替えられるようにする。

#### 路線の事業者種別（lineDB.csv の「事業者種別」列）

- `lineDB.csv` の末尾に列「事業者種別」を追加する（値は `新幹線`・`JR在来線`・`私鉄` のいずれか）。列順は `路線ID, 事業者, 路線名, 路線名かな, 路線名英語, 路線カラー, 路線記号, 路線アイコン, ナンバリングアイコン, 事業者種別`
- 生成スクリプト（`build_presets.py`）で埋める。元データ（`sources/*.json`）の路線に `"operatorType"` があればその値、なければ事業者名が `JR` で始まる路線は `JR在来線`、それ以外は `私鉄`（東京地下鉄も `私鉄`）。新幹線を追加するときは元データに `"operatorType": "新幹線"` を書く
  - `"operatorType"` は生成スクリプトの入力（元データ）だけで使う項目で、CSV には出力しない。CSV には決まった値が「事業者種別」列として入る
- 現在の 149 路線は `JR在来線`（JR東日本・JR東海・JR西日本）と `私鉄`（東京地下鉄）のみ
- 読み込み（`loadLineDB`）では `PresetLine.operatorType` に入れる。列が空・未知の値のときは上と同じ規則（事業者名が `JR` で始まれば `JR在来線`、それ以外は `私鉄`）で補う

#### 切替ボタン

- 画面ヘッダーの「路線図から追加」の右に、「新幹線」「JR在来線」「私鉄」の3つの正方形のボタンを並べる。各ボタンは上にアイコン、下にボタン名
  - アイコンは新幹線・在来線の電車・私鉄の電車の正面を簡略化した SVG（コード内に直接書く）
- 表示中の種別のボタンはハイライト（強調色 `--accent` の背景・枠）、非表示の種別はハイライトしない
- クリックでその種別の表示・非表示を切り替える。画面を開くたびに全種別を表示した状態から始める
- 大きさ: 横画面は 1 辺 56px。縦画面は 1 辺 44px にし、「追加せず閉じる」ボタンの表記を「閉じる」に縮めてヘッダーを1行に収める

#### 非表示にした種別の扱い

- 路線図の配置・形は変えない。並走区間の平行線のずらし量・駅ノードの形（カプセルの長さ・向き）・全体表示の範囲は、非表示の路線も含めた全路線で計算したまま、非表示の種別の路線の線を描かないだけにする
- 駅: その駅を通る路線がすべて非表示になった駅は、ノード・駅名を描かない（クリックもできない）。ただし選択中の始点駅は常に表示する
- 乗換エッジ（点線）: 両端の駅がどちらも表示されているときだけ描く
- ハイライト・クリック可能な駅・ルート候補（7.23節）は、表示中の路線だけで求める（始点駅を通る路線のうち表示中のもの）。始点駅の選択中に表示・非表示を切り替えた場合も、その時点の表示状態がすぐ反映される

#### ルート選択ポップアップの表示中の操作（7.23節の変更）

- ルート選択ポップアップの表示中は、ポップアップの外（画面ヘッダーのボタン・切替ボタン・操作ボタン・追加一覧ウィンドウ・路線図）をクリックできないようにする。半透明の背景を画面全体（画面ヘッダーを含む）に重ねる
- 背景のクリックでは閉じない（従来は何も追加せずに閉じていた）。閉じるのは候補の選択か「キャンセル」ボタンのみ
- そのため、ポップアップの表示中に表示・非表示が切り替わることはない

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/build_presets.py` | `lineDB.csv` に「事業者種別」列を出力 |
| `public/csv/presetLines/lineDB.csv` | 「事業者種別」列を追加（再生成） |
| `app/modules/loadStationPresets.ts` | `PresetLine.operatorType` の追加と読み込み |
| `app/components/StationPresetPopup.tsx` | 切替ボタンと表示中の種別の状態。路線図へ渡す |
| `app/components/StationPresetMap.tsx` | 表示中の種別に応じて線・駅・乗換エッジを描かない。ハイライト・クリック・ルート候補を表示中の路線に限る。ルート選択ポップアップの背景を画面全体に広げ、背景クリックで閉じないようにする |
| `app/globals.css` | 切替ボタンのスタイル（横画面・縦画面）、縦画面の「閉じる」表記 |

### 7.44 「路線図から追加」— 読み込み中の表示と「1つ戻る」「この区間を追加」ボタン

#### 読み込み中の表示

- 画面を開いてから駅プリセットの CSV（stationDB・lineDB・lineConnectDB・transferDB）の読み込みが終わるまでの間、路線図の領域の中央に「路線図をロード中」と表示する（進捗バーは出さない）
- 読み込みが終わったら消して路線図を表示する。読み込みに失敗した場合も消す（従来どおり操作ボタンの右に読み込みエラーを表示する）

#### 「1つ戻る」ボタン（7.42節の変更）

- 有効になる条件を「追加一覧が空でない」から「**始点駅が選ばれている**」に変える。画面を開いた直後（始点駅が未選択）はグレーアウト
- 押したときの動作:

| 状態 | 動作 |
|---|---|
| 始点駅だけ選択済み（追加一覧が空） | 始点駅の選択を解除する（始点駅が未選択の状態に戻る） |
| 追加一覧にルートがある | 末尾のルートを削除し、始点駅をそのルートの始点の駅に戻す。追加一覧のルートが1つのときは、ルートを消して最初に選んだ始点駅が選ばれた状態になる |

- 従来は追加一覧が空になると始点駅も未選択に戻していたが、変更後は始点駅を残す（もう1回押すと始点駅の選択が解除される）

#### 「この区間を追加」ボタン（7.42節の変更）

- 追加一覧ウィンドウのヘッダーの「追加」ボタンの表記を「この区間を追加」に変える
- 追加一覧が空のときはグレーアウト（従来は無効でも見た目が変わらなかった）。動作は変えない
- 「1つ戻る」「この区間を追加」とも、無効なときは不透明度 0.4 で表示し（`.form-disabled` と同じ濃さ）、カーソルを `not-allowed` にする

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | 読み込み中の状態と表示、「1つ戻る」の有効条件と動作、「この区間を追加」の表記 |
| `app/globals.css` | 読み込み中の表示のスタイル、追加一覧のヘッダーの無効なボタンのグレーアウト |

### 7.45 駅プリセットデータ — JR九州・JR四国の在来線

駅プリセットに、JR九州（九州旅客鉄道）と JR四国（四国旅客鉄道）の在来線を全線登録する。作り方は 7.30節（JR西日本）・7.35節（事業者単位の駅）と同じで、以下の点が異なる。アプリのコードの変更はなく、元データ（`scripts/presetData/sources/`）・生成スクリプトの設定・CSV の変更である。

#### 収録方針

| 項目 | 方針 |
|---|---|
| 収録範囲 | JR九州・JR四国の在来線の全線・全駅。新幹線（九州新幹線・西九州新幹線）は含めない（新幹線をまとめて追加するときに入れる）。日田彦山線の添田〜夜明は BRT（鉄道ではない）のため含めない。運休中の肥薩線（八代〜吉松）は路線として存在するため含める |
| 事業者 | `JR九州`・`JR四国` |
| 事業者種別（7.43節） | `JR在来線` |
| 路線アイコン | すべて `I_mono_color`（路線カラーの無地の四角） |
| ナンバリングアイコン | JR九州は `N_JR_kyusyu`、JR四国は `N_JR_shikoku` |
| 路線名 | JR九州は「〇〇本線」の本線を省かない（JR九州の案内どおり）。案内で愛称が使われる区間は愛称（福北ゆたか線・若松線・原田線）。JR四国は正式名（予讃線・土讃線など。「よしの川ブルーライン」などの愛称は使わない） |
| 路線の分け方 | 7.30節と同じく、路線記号の区間ごとに1路線とする（記号のない区間も別の路線にする） |
| 駅ナンバリング | 駅番号のある駅のみ。JR九州の「JA01」は路線記号 `JA`・駅番号 `01` として `JA 01`、JR四国の「Y12」は `Y 12` の形式で登録する。博多など「00」の駅は `JA 00` とする。駅番号のない駅は空欄 |
| 路線カラー | Wikipedia「日本の鉄道ラインカラー一覧」の値。ラインカラーのない路線は会社のコーポレートカラー（JR九州 `#E60012`〔赤〕、JR四国 `#00A7E3`〔水色〕。結果的に使った路線はない） |
| 駅の同一性 | 7.35節のとおり「事業者:駅名」で同じ駅とする。JR西日本との境界駅の下関（山陽本線）・児島（瀬戸大橋線）・博多（博多南線）は共同使用駅として同じ駅ID にする（`shared_stations.json` に登録）。同じ事業者内で離れた場所にある同名の別の駅は別の駅ID にする |
| 座標 | 作成者の知識で作り、Wikidata で補正する（7.36節） |
| 既存データ | 既存の路線ID（0〜148）・駅ID は変更しない。新しい路線は路線ID 149 から振る（JR九州 → JR四国の順） |

#### 収録路線（JR九州）

| 路線名 | 区間 | 記号 | 備考 |
|---|---|---|---|
| 鹿児島本線 | 門司港〜博多 | JA | 博多は JA 00 |
| 鹿児島本線 | 博多〜荒尾 | JB |  |
| 鹿児島本線 | 荒尾〜八代 |  | 記号なし |
| 鹿児島本線 | 川内〜鹿児島 |  | 記号なし（八代〜川内は肥薩おれんじ鉄道のため含めない） |
| 山陽本線 | 下関〜門司 | JA | JR九州の区間。下関は JR西日本と共同使用 |
| 福北ゆたか線 | 博多〜折尾 | JC | 鹿児島本線（博多〜吉塚）・篠栗線・筑豊本線（桂川〜折尾） |
| 若松線 | 折尾〜若松 | JE | 筑豊本線 |
| 原田線 | 桂川〜原田 | JG | 筑豊本線 |
| 香椎線 | 西戸崎〜宇美 | JD |  |
| 日豊本線 | 小倉〜行橋 | JF |  |
| 日豊本線 | 行橋〜鹿児島 |  | 記号なし |
| 宮崎空港線 | 田吉〜宮崎空港 |  |  |
| 日南線 | 南宮崎〜志布志 |  |  |
| 吉都線 | 吉松〜都城 |  |  |
| 肥薩線 | 八代〜隼人 |  | 八代〜吉松は運休中 |
| 指宿枕崎線 | 鹿児島中央〜枕崎 |  |  |
| 三角線 | 宇土〜三角 |  |  |
| 豊肥本線 | 熊本〜大分 |  | 愛称「阿蘇高原線」は使わない |
| 久大本線 | 久留米〜大分 |  | 愛称「ゆふ高原線」は使わない |
| 長崎本線 | 鳥栖〜佐賀 | JH |  |
| 長崎本線 | 佐賀〜長崎 |  | 記号なし（市布経由） |
| 長崎本線（長与支線） | 喜々津〜浦上 |  | 長与経由の旧線 |
| 佐世保線 | 江北〜佐世保 |  |  |
| 大村線 | 早岐〜諫早 |  |  |
| 唐津線 | 久保田〜西唐津 |  |  |
| 筑肥線 | 姪浜〜唐津 | JK |  |
| 筑肥線 | 山本〜伊万里 |  | 記号なし |
| 日田彦山線 | 城野〜田川後藤寺 | JI |  |
| 日田彦山線 | 田川後藤寺〜添田 |  | 記号なし。添田〜夜明は BRT のため含めない |
| 後藤寺線 | 新飯塚〜田川後藤寺 | JJ |  |

#### 収録路線（JR四国）

| 路線名 | 区間 | 記号 | 備考 |
|---|---|---|---|
| 予讃線 | 高松〜松山 | Y |  |
| 予讃線 | 松山〜宇和島 | U | 内子線経由（向井原〜内子〜新谷） |
| 予讃線 | 向井原〜伊予大洲 | S | 下灘経由の海回りの区間 |
| 土讃線 | 多度津〜高知 | D |  |
| 土讃線 | 高知〜窪川 | K |  |
| 予土線 | 若井〜宇和島 | G | 若井〜北宇和島が予土線。北宇和島〜宇和島は予讃線だが予土線の列車が走る区間として含める |
| 高徳線 | 高松〜徳島 | T |  |
| 鳴門線 | 池谷〜鳴門 | N |  |
| 徳島線 | 佐古〜阿波池田 | B | 正式な区間は佐古〜佃。佃〜阿波池田は土讃線だが、徳島線の路線記号（B）が振られているため含める。徳島〜佐古は高徳線と重なるため含めない |
| 牟岐線 | 徳島〜阿波海南 | M |  |
| 瀬戸大橋線 | 児島〜宇多津 |  | 本四備讃線の JR四国の区間。児島は JR西日本と共同使用 |

- 区間の端の駅・路線記号・駅番号・ラインカラーは、データ作成時に Wikipedia で確認して必要なら修正する（修正した場合はこの表も直す）
- 同じ事業者内で離れた場所にある同名の別の駅は、データ作成時に確認して別の駅ID にし、ここに書き足す

#### データ作成時に決めたこと

- 路線カラー: Wikipedia「日本の鉄道ラインカラー一覧」の JR九州・JR四国の表の値を使った（JR九州は記号のない路線・区間にも色があるため、コーポレートカラーは使わなかった）。日田彦山線（田川後藤寺〜添田）は JI と同じ色
- 駅数: JR九州 30 路線・JR四国 11 路線、新しい駅 815 駅
- 山陽本線（下関〜門司）の駅番号は、下関 JA 53・門司 JA 52（門司は鹿児島本線では JA 29）
- 駅番号が2桁の形式でない駅は Wikipedia の表記のまま登録した: 予讃線 南伊予 `U 02-1`、土讃線 小村神社前 `K 08-1`
- 含めなかった駅: 開業前の JR貝塚（鹿児島本線、2027年開業予定）、臨時駅のバルーンさが（長崎本線）・田井ノ浜（牟岐線）、信号場
- 同じ事業者内で離れた場所にある同名の別の駅はなかった（国分は JR九州〔日豊本線〕と JR四国〔予讃線〕にあるが、事業者が違うため別の駅ID になる）
- Wikidata の大野城駅（JR九州）は隣の春日駅とほぼ同じ座標になっている誤りがあるため、生成スクリプトの `WIKIDATA_EXCLUDE` に登録して使わない（元データの座標を使う）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/jr_kyushu_*.json`・`jr_shikoku_*.json` | 新規。路線と駅の元データ |
| `scripts/presetData/sources/shared_stations.json` | 下関・児島・博多の共同使用駅を追加 |
| `scripts/presetData/build_presets.py` | 事業者（`COMPANIES`）に JR九州・JR四国の路線ID の範囲、Wikidata の事業者名（`OPERATOR_WD_NAME`）を追加。座標が誤っている Wikidata の項目を除く `WIKIDATA_EXCLUDE` を追加 |
| `scripts/presetData/station_ids.json` | 新しい駅の駅ID を追記（生成スクリプトが自動で行う） |
| `public/csv/presetLines/*.csv` | 再生成 |

### 7.46 駅プリセットデータ — 「〇〇本線」の英語名に Main を付けない

駅プリセットの路線の英語名（`lineDB.csv` の「路線名英語」）で、「〇〇本線」を `〇〇 Main Line` ではなく `〇〇 Line` とする。実装済みの全路線に適用し、今後追加する路線も同じ規則にする。

- 例: 東海道本線 `Tokaido Main Line` → `Tokaido Line`、長崎本線（長与支線） `Nagasaki Main Line (Nagayo Branch)` → `Nagasaki Line (Nagayo Branch)`
- 路線名（日本語）・かなは変えない
- 対象（19 路線）: JR東日本 東北本線、JR東海 東海道本線・東海道本線（美濃赤坂支線）・中央本線・関西本線・高山本線・紀勢本線、JR九州 鹿児島本線（4 路線）・山陽本線・日豊本線（2 路線）・豊肥本線・久大本線・長崎本線（2 路線）・長崎本線（長与支線）
- 元データ（`sources/*.json`）の英語名を直して CSV を再生成する。路線ID・駅のデータは変わらない
- すでに「路線図から追加」で登録した路線（`lineDict`）の英語名は変わらない（登録済みの路線と英語名が違うため、同じ路線を追加すると別の路線として登録される〔7.40節〕）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/jr_east_3.json`・`jr_central_*.json`・`jr_kyushu_*.json` | 路線の英語名の Main を削除 |
| `public/csv/presetLines/lineDB.csv` | 再生成 |

### 7.47 駅プリセットデータ — JR東日本の残りの在来線・JR北海道の在来線、駅ごとの駅アイコンの種類

駅プリセットに、JR東日本の在来線のうち未収録の路線（関東以外）と、JR北海道（北海道旅客鉄道）の在来線を全線登録する。あわせて、駅ごとに駅アイコンの種類を指定できるようにする（札幌駅の `N_sapporo` に使う）。作り方は 7.45節と同じで、以下の点が異なる。

#### 収録方針

| 項目 | 方針 |
|---|---|
| 収録範囲 | JR東日本・JR北海道の在来線の全線・全駅。新幹線は含めない。気仙沼線・大船渡線の BRT 区間は含めない。運休中の区間（米坂線など）は路線として存在する限り含める。廃止された路線・区間（留萌本線、根室本線 富良野〜新得など）は含めない |
| 事業者 | `JR東日本`・`JR北海道` |
| 事業者種別 | `JR在来線` |
| 路線アイコン | JR東日本は従来どおり（路線記号のある路線は `I_JR_east`、ない路線は `I_mono_color`）。JR北海道はすべて `I_mono_color` |
| ナンバリングアイコン | JR東日本は `N_JR_east`、JR北海道は `N_JR_hokkaido`。札幌駅だけは駅ごとの指定で `N_sapporo`（下記） |
| 既存の路線の延長 | 関東の範囲で切れている JR東日本の路線は、新しい路線を作らずに既存の路線の駅の並びを延ばす（路線ID・駅ID は変えない）: 中央線（韮崎→塩尻）、東北本線（豊原→盛岡）、常磐線（大津港→岩沼）、上越線（土合→宮内）、水郡線（下野宮→安積永盛） |
| 路線名（JR東日本） | 案内上の名前。「本線」は付けたまま（奥羽本線・羽越本線など）。案内で愛称が使われる区間は別の路線にして愛称を使う（奥羽本線 福島〜新庄 → 山形線）。関東以外は駅番号のない区間が多いため、それ以外は正式な路線（区間）ごとに1路線 |
| 路線名（JR北海道） | 案内上の名前。「本線」は付けたまま（函館本線など）。愛称が案内で使われる路線は愛称（札沼線 → 学園都市線、根室本線 釧路〜根室 → 花咲線） |
| 路線の分け方（JR北海道） | 区間記号の区間ごと・正式な路線ごとに1路線 |
| 駅ナンバリング | JR東日本は Wikipedia で駅番号が確認できる区間のみ（中央線 CO・篠ノ井線 SN・信越本線 SE・大糸線など）。JR北海道は全駅に付番された駅番号（例 `H 02`、`AP 15`）。JR北海道は1つの駅に駅番号が1つだけで、分岐駅では優先されるルートの駅番号になる（例: 函館本線〔A〕の苗穂は `H 02`）。枝番は Wikipedia の表記のまま（例 `G 11-1`）。札幌駅は記号なしの `01` |
| 路線カラー | 路線ごとの色を使う（Wikipedia「日本の鉄道ラインカラー一覧」、JR北海道は「北海道旅客鉄道の駅ナンバリング・区間カラー」の区間カラー）。色の決まっていない路線のみ、JR東日本 `#008000`（緑）、JR北海道 `#00A73C`（萌黄） |
| 駅の同一性 | JR東日本と JR東海の境界駅の塩尻・辰野は共同使用駅として同じ駅ID にする（`shared_stations.json`）。同じ事業者内で離れた場所にある同名の別の駅は別の駅ID にする（`DISTINCT`） |
| 既存データ | 既存の路線ID・駅ID は変更しない。延長する5路線は駅の並び（lineConnectDB）が後ろに伸びる。新しい路線は路線ID 190 から振る（JR東日本 → JR北海道の順） |

#### 延長する既存の路線（JR東日本）

| 路線ID | 路線名 | 現在 | 延長後 | 路線カラー | 備考 |
|---|---|---|---|---|---|
| 15 | 中央線 | 高尾〜韮崎 | 高尾〜塩尻（みどり湖経由） | #1D6FB8 → #0074BE | CO の駅番号を付ける |
| 22 | 東北本線 | 黒磯〜豊原 | 黒磯〜盛岡 | #F68B1E → #3CB371 |  |
| 28 | 常磐線 | 取手〜大津港 | 取手〜岩沼 | #0072BC → #3333FF |  |
| 41 | 上越線 | 高崎〜土合 | 高崎〜宮内 | #EE7B1A → #00B3E6 |  |
| 48 | 水郡線 | 水戸〜下野宮 | 水戸〜安積永盛 | #1B9E77（変更なし） | Wikipedia に色の記載がないため |

- 延長する路線の路線カラーは、Wikipedia「日本の鉄道ラインカラー一覧」の JR東日本の表の値に直す（既存の行の色も変わる）

#### 収録路線（JR東日本、路線ID 190〜）

| 路線名 | 区間 | 記号 | 色 |
|---|---|---|---|
| 中央線（辰野支線） | 岡谷〜辰野〜塩尻 |  | #0074BE |
| 篠ノ井線 | 塩尻〜篠ノ井 | SN | #D56A29 |
| 信越本線 | 篠ノ井〜長野 | SE | #00B1DD |
| 信越本線 | 直江津〜新潟 |  | #00B3E6 |
| 大糸線 | 松本〜南小谷 | （なし。駅番号のみ） | #A583A1 |
| 小海線 | 小淵沢〜小諸 |  | #41934C |
| 飯山線 | 豊野〜越後川口 |  | #7BC24B |
| 越後線 | 柏崎〜新潟 |  | #40934D |
| 弥彦線 | 弥彦〜東三条 |  | #922790 |
| 白新線 | 新潟〜新発田 |  | #F387B7 |
| 羽越本線 | 新津〜秋田 |  | #16C0E9 |
| 米坂線 | 米沢〜坂町 |  | #9E7EB9 |
| 磐越西線 | 郡山〜新津 |  | #CB7B35 |
| 磐越東線 | いわき〜郡山 |  | #C71585 |
| 只見線 | 会津若松〜小出 |  | #008DD1 |
| 山形線 | 福島〜新庄 |  | #EE7B28 |
| 奥羽本線 | 新庄〜青森 |  | #EE7B28 |
| 左沢線 | 北山形〜左沢 |  | #0073BF |
| 仙山線 | 仙台〜羽前千歳 |  | #72BC4A |
| 仙石線 | あおば通〜石巻 |  | #00AAEE |
| 東北本線（利府支線） | 岩切〜利府 |  | #3CB371 |
| 石巻線 | 小牛田〜女川 |  | #ED77A4 |
| 気仙沼線 | 前谷地〜柳津 |  | #3B459B |
| 陸羽東線 | 小牛田〜新庄 |  | #888888 |
| 陸羽西線 | 新庄〜余目 |  | #6FBF7F |
| 大船渡線 | 一ノ関〜気仙沼 |  | #F18E44 |
| 北上線 | 北上〜横手 |  | #851A72 |
| 釜石線 | 花巻〜釜石 |  | #0073BF |
| 田沢湖線 | 盛岡〜大曲 |  | #9D72B0 |
| 山田線 | 盛岡〜宮古 |  | #CD7A1E |
| 花輪線 | 好摩〜大館 |  | #AA1E30 |
| 男鹿線 | 追分〜男鹿 |  | #36823E |
| 五能線 | 東能代〜川部 |  | #0C7AAD |
| 八戸線 | 八戸〜久慈 |  | #E93920 |
| 大湊線 | 野辺地〜大湊 |  | #F1AA28 |
| 津軽線 | 青森〜三厩 |  | #15A2C4 |

- 色は Wikipedia「日本の鉄道ラインカラー一覧」の JR東日本の表の値。仙石東北ラインは運行系統のため路線にしない
- 陸羽東線・陸羽西線・左沢線・男鹿線などの愛称（奥の細道湯けむりライン など）は使わない

#### 収録路線（JR北海道、JR東日本の後に続けて振る）

| 路線名 | 区間 | 記号 | 色 |
|---|---|---|---|
| 函館本線 | 函館〜長万部 | H | #0072BC |
| 函館本線（砂原支線） | 森〜大沼 | N | #0072BC |
| 函館本線 | 長万部〜札幌（小樽経由） | S | #ED1C23 |
| 函館本線 | 札幌〜旭川 | A | #F7931D |
| 千歳線 | 白石〜沼ノ端 | H | #0072BC |
| 千歳線（新千歳空港支線） | 南千歳〜新千歳空港 | AP | #00B2EB |
| 室蘭本線 | 長万部〜沼ノ端 | H | #0072BC |
| 室蘭本線（室蘭支線） | 東室蘭〜室蘭 | M | #0072BC |
| 室蘭本線 | 沼ノ端〜岩見沢 |  | #00A73C |
| 石勝線 | 南千歳〜新得 | K | #8CC63E |
| 根室本線 | 新得〜釧路 | K | #8CC63E |
| 根室本線 | 滝川〜富良野 | T | #F6989D |
| 花咲線 | 釧路〜根室 |  | #00A73C |
| 宗谷本線 | 旭川〜稚内 | W | #954A35 |
| 石北本線 | 新旭川〜網走 | A | #F7931D |
| 富良野線 | 旭川〜富良野 | F | #AA5EA6 |
| 釧網本線 | 東釧路〜網走 | B | #EF59A1 |
| 学園都市線 | 桑園〜北海道医療大学 | G | #00A54F |
| 日高本線 | 苫小牧〜鵡川 |  | #00A73C |

- 区間記号・色は Wikipedia「北海道旅客鉄道の駅ナンバリング・区間カラー」による
- 区間の端の駅・路線記号・駅番号・色は、データ作成時に Wikipedia で確認して必要なら修正する（修正した場合はこの表も直す）

#### データ作成時に決めたこと

- 駅数: 新しい駅 1,246 駅（JR東日本の延長・新しい路線、JR北海道）。路線は JR東日本 36 路線・JR北海道 19 路線を追加
- 大糸線の駅番号は記号のない数字のみ（例: 松本 `42`、南小谷 `09`）のため、記号なしで登録した。生成スクリプトの駅番号の形式のチェックも路線記号のない駅番号を正しい形式として扱う
- 津軽線は蟹田〜三厩が運休中だが、廃止は 2027年4月1日のため、三厩まで含めた
- 陸羽西線はトンネル工事による運休中（バス代行）だが含めた
- 含めなかった駅: 信号場、貨物駅、季節営業の臨時駅（ラベンダー畑・細岡・原生花園・猪苗代湖畔など）、開業前の駅（Fビレッジ）、2025〜2026年に廃止された駅（仁山・二股・東滝川・東根室など）
- JR東日本で離れた場所にある同名の別の駅を別の駅ID にした（`DISTINCT`）: 根岸（只見線）、大沢（山形線。上越線の大沢とは別）、大久保（奥羽本線）

#### 駅ごとの駅アイコンの種類（stationDB.csv の「ナンバリングアイコン」列）

- `stationDB.csv` の末尾に列「ナンバリングアイコン」を追加する（列順: `駅ID, 駅名, 駅名かな, 駅名英語, 緯度, 経度, ナンバリングアイコン`）。値は駅アイコンの種類のプリセットキー（`N_*`）または空欄
- 生成スクリプトでは、駅の識別キーごとの指定（`STATION_NUM_ICON`。現在は `JR北海道:札幌` → `N_sapporo` のみ）から出力する
- 読み込み（`loadStationDB`）では `PresetStation.numIconPresetKey` に入れる（列がない・空欄なら空文字）
- 「路線図から追加」で駅を登録するとき（4.10節・`extractStationsFromSections`）、駅の駅アイコン（`numIcon`・境界駅の `numIconNext`）のプリセットキーは、駅の指定があればそれを、なければ従来どおり路線の駅アイコンの種類を使う
  - 2つ目の駅アイコン（`numIconNext`）の空の初期値のプリセットキーは従来どおり路線のもの
  - 境界駅で、前後の路線の駅アイコンがどちらも駅の指定のプリセットで路線記号・駅番号が同じ場合（例: 札幌で函館本線〔S〕から函館本線〔A〕へ）は、路線カラーが違っても2つ目の駅アイコンを設定しない（駅の指定のプリセットは路線カラーを使わないため）
- 生成スクリプトの駅番号の形式・路線記号の一致のチェックは、駅の指定がある駅では行わない
- あわせて、生成スクリプトのチェックを次のように変える: 枝番（`U 02-1`・`G 11-1` など）は正しい形式として扱う。JR北海道の路線は、分岐駅で優先されるルートの記号が付くため、路線の記号との一致を調べない

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/jr_east_*.json` | 5路線の延長、新しい路線の元データ（新規ファイル） |
| `scripts/presetData/sources/jr_hokkaido_*.json` | 新規。JR北海道の元データ |
| `scripts/presetData/sources/shared_stations.json` | 塩尻・辰野の共同使用駅を追加 |
| `scripts/presetData/build_presets.py` | 事業者の路線ID の範囲・Wikidata の事業者名の追加。`STATION_NUM_ICON` と stationDB.csv の「ナンバリングアイコン」列。チェックの除外 |
| `public/csv/presetLines/*.csv` | 再生成 |
| `app/modules/loadStationPresets.ts` | `PresetStation.numIconPresetKey` の追加と読み込み |
| `app/components/StationPresetPopup.tsx` | 駅の駅アイコンに駅ごとのプリセットを使う。境界駅の2つ目の駅アイコンの判定 |

### 7.48 駅プリセットデータ — 新幹線

駅プリセットに新幹線を全線登録する。作り方は 7.45節・7.47節と同じで、以下の点が異なる。アプリのコードの変更はない。

#### 収録方針

| 項目 | 方針 |
|---|---|
| 収録範囲 | 新幹線の全線。ミニ新幹線（山形新幹線・秋田新幹線）も運行系統が別のため、在来線とは別の路線として含める。博多南線は在来線として登録済み（7.30節）のため含めない |
| 事業者 | 運営会社（下表）。北陸新幹線は上越妙高で事業者が変わるため2路線に分ける |
| 事業者種別（7.43節） | `新幹線`（元データの路線に `"operatorType": "新幹線"` を書く） |
| 区間 | 実際の運行どおりとする。上越新幹線・北陸新幹線・山形新幹線・秋田新幹線は東京から（東京〜大宮〜高崎などは東北新幹線と重なり、路線図では平行線として並ぶ） |
| 駅 | フル規格の新幹線は全駅。ミニ新幹線は列車の停車駅のみ（在来線の区間で通過する駅は含めない。東北新幹線の区間もその列車の停車駅のみ） |
| 路線アイコン | すべて `I_mono_color`（路線カラーの無地の四角） |
| 路線記号・駅ナンバリング | なし（空欄）。駅アイコンの種類は使われないが、事業者のもの（`N_JR_central` など）を入れておく |
| 路線カラー | 下表。Wikipedia「日本の鉄道ラインカラー一覧」の新幹線の路線の色を基本とし、同じ色になる JR東日本の新幹線は、JR東日本の案内に使われる新幹線ごとの色（同ページの表）を使う。色の記載のない JR九州・JR北海道は事業者の色 |
| 駅の同一性 | 同じ事業者の在来線に同名の駅があれば同じ駅（例: 仙台、静岡）。別の事業者の同名の駅が 1km 以内にあれば自動的に同じ駅にまとめる（7.37節。例: 新大阪、京都、品川、小倉）。名前が違うが乗り換えられる駅は乗換エッジでつなぐ（`transfer_groups.json`。例: 奥津軽いまべつ〜津軽二股）。対象はデータ作成時に確認してここに書き足す |
| 既存データ | 既存の路線ID・駅ID は変更しない。新しい路線は路線ID 245 から振る |

#### 収録路線

| 路線ID | 路線名 | 区間 | 事業者 | 色 |
|---|---|---|---|---|
| 245 | 東海道新幹線 | 東京〜新大阪 | JR東海 | #0072BA |
| 246 | 山陽新幹線 | 新大阪〜博多 | JR西日本 | #0072BA |
| 247 | 九州新幹線 | 博多〜鹿児島中央 | JR九州 | #E60012 |
| 248 | 西九州新幹線 | 武雄温泉〜長崎 | JR九州 | #E60012 |
| 249 | 東北新幹線 | 東京〜新青森 | JR東日本 | #41934C |
| 250 | 上越新幹線 | 東京〜新潟 | JR東日本 | #F58D79 |
| 251 | 上越新幹線（ガーラ湯沢支線） | 越後湯沢〜ガーラ湯沢 | JR東日本 | #F58D79 |
| 252 | 北陸新幹線 | 東京〜上越妙高 | JR東日本 | #6A3D98 |
| 253 | 北陸新幹線 | 上越妙高〜敦賀 | JR西日本 | #0072BA |
| 254 | 山形新幹線 | 東京〜新庄（停車駅のみ） | JR東日本 | #F36221 |
| 255 | 秋田新幹線 | 東京〜秋田（停車駅のみ） | JR東日本 | #ED4399 |
| 256 | 北海道新幹線 | 新青森〜新函館北斗 | JR北海道 | #9ACD32 |

- 上越妙高は JR東日本・JR西日本の共同使用駅として同じ駅ID にする（`shared_stations.json`）
- ガーラ湯沢支線は正式には上越線の支線だが、新幹線の列車のみが走るため新幹線として扱う

#### データ作成時に決めたこと

- 新しい駅は 33 駅（在来線の駅がない新幹線の駅。新富士〔静岡〕・岐阜羽島・新神戸・白石蔵王・軽井沢・上田・金沢・福井・奥津軽いまべつ など）。ほかの駅は在来線の駅と同じ駅ID になる
- 新富士は JR東海（東海道新幹線、静岡県）と JR北海道（根室本線、北海道）の別の駅で、事業者が違うため別の駅ID になる
- 山形新幹線の駅: 東京・上野・大宮・宇都宮・郡山・福島・米沢・高畠・赤湯・かみのやま温泉・山形・天童・さくらんぼ東根・村山・大石田・新庄（Wikipedia「つばさ (列車)」の停車駅。一部の列車だけが停まる駅も含める）
- 秋田新幹線の駅: 東京・上野・大宮・仙台・古川・くりこま高原・一ノ関・水沢江刺・北上・新花巻・盛岡・雫石・田沢湖・角館・大曲・秋田（Wikipedia「こまち (列車)」の停車駅。仙台〜盛岡の各駅に停まる列車があるため含める）
- 名前の違う乗換駅は、奥津軽いまべつ（JR北海道）〜津軽二股（JR東日本）のみ（`transfer_groups.json` に追加）
- 生成スクリプトの隣駅距離のチェックで、新幹線の路線は「離れすぎ」を調べない（駅間が長いのが普通のため）

#### 変更ファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/shinkansen_1.json`・`shinkansen_2.json` | 新規。新幹線の元データ |
| `scripts/presetData/sources/shared_stations.json` | 上越妙高の共同使用駅を追加 |
| `scripts/presetData/sources/transfer_groups.json` | 名前の違う乗換駅の乗換エッジを追加 |
| `scripts/presetData/build_presets.py` | 事業者（`COMPANIES`）に新幹線の路線ID を追加。新幹線の路線は隣駅距離の「離れすぎ」を調べない |
| `public/csv/presetLines/*.csv` | 再生成 |

### 7.49 運用設定 — 「行先を自動で設定する」

運用設定の「行先」欄に、行先を駅一覧から自動で決めるかどうかのトグルスイッチを追加する。

#### 画面

「行先」欄の最上段に「行先を自動で設定する」（`ToggleSwitch`）を置く。

| 状態 | 行先欄の他の項目 | 表示に使う値 |
|---|---|---|
| オン（初期値） | グレーアウトして編集不可（`.form-disabled`）。入力済みの値は消さずに残す | 末尾停車駅（下記）の値 |
| オフ | グレーアウトを解除 | 行先欄に入力した値 |

グレーアウトするのは、行き先・行き先かな・行き先(英語)・行先の駅番号・行き先色・行先の駅アイコンの種類の6項目。経由等はオン・オフにかかわらず入力でき、表示にも使う。「すべての運用に適用」がオンのときは、他のトグルと同じく全運用に反映する。

#### 表示（`applyOperationFallbacks`）

末尾停車駅は従来どおり、駅一覧を末尾から見て最初の停車駅（`isPass` が `false`）。なければ最後の駅。

| 項目 | オン | オフ |
|---|---|---|
| `destination`・`destinationKana`・`destinationEng` | 末尾停車駅の `name`・`kana`・`eng` | 運用の値（空なら空のまま） |
| `destinationNum`・`destinationColor`・`destinationNumIconKey` | 末尾停車駅の `numIcon` から作る（変換規則は 7章「行先パラメータが空の場合」の表） | 運用の値（空なら空のまま） |
| `direction`（経由等） | 運用の値 | 運用の値 |

- 運用が未設定（駅の `operationId` が空、または存在しない運用）の場合は、オンと同じ扱いにする。
- `isAutoDestination` が `undefined` のとき（下記マイグレーション前のデータ）は `true` とみなす。

#### タブラベル

運用タブのラベルと次区間運用の選択肢は「運用[id]: [行先自動][trainType] [destination]行」の形式にする（詳細は 4.9節「タブラベルの生成ロジック」）。オンなら `(行先自動)` を付け、行先に末尾停車駅名を使う。

#### エディタ上の行先の表示

エディタで行先を表示する箇所は、すべて「実際に表示される行先」（表示側の `applyOperationFallbacks` と同じ結果）を出す。求め方は `app/modules/resolveDestination.ts` にまとめ、表示側と同じ規則（オンなら末尾停車駅の値、オフなら運用の値）にする。

| 箇所 | オン | オフ |
|---|---|---|
| 運用タブのラベル（`OperationForm`） | `運用0: (行先自動)急行 渋谷行` | `運用0: 急行 元町・中華街行` |
| 次区間運用の選択肢（`StationParamSetter`） | 同上 | 同上 |
| 運用情報の吹き出し（`OperationInfoBalloon`） | 1行目に `運用0` と並べて `行先自動` の札をハイライト（`--accent` の背景・白文字の小さな札）して出す。行先・行先かな・行先英語・行先の駅アイコンは末尾停車駅の値 | 1行目は `運用0` のみ。値は運用のもの |

末尾停車駅がない（駅一覧が空）場合の行先は空文字とし、ラベルは従来どおり「行先未設定」を使う。

#### 初期値とマイグレーション

- 新しい運用（`initOperationObject`）は `isAutoDestination: true`、`destinationNumIconKey: "N_JR_east"`。
- 既存データ（ファイル読み込み・localStorage からの自動読み込み）で `isAutoDestination` がない運用は、`destination` が空なら `true`、入力済みなら `false` にする。入力済みの行先がそのまま表示されるようにするため。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/type.ts` | `operationType` に `isAutoDestination` を追加 |
| `app/initSettingObject.tsx` | `isAutoDestination: true`、`destinationNumIconKey: "N_JR_east"` |
| `app/modules/resolveDestination.ts` | 新規。実際に表示される行先を求める |
| `app/components/OperationForm.tsx` | トグルの追加、グレーアウト、タブラベル |
| `app/components/StationParamSetter.tsx` | 次区間運用の選択肢のラベル |
| `app/components/OperationInfoBalloon.tsx`・`StationList.tsx` | 吹き出しに「行先自動」の札と実際の行先を出す（駅一覧を渡す） |
| `app/globals.css` | 「行先自動」の札のハイライト |
| `app/components/Editor.tsx`・`EditorHead.tsx` | 読み込み時のマイグレーション |
| `public/Controller/src/utility/utils.js` | `applyOperationFallbacks` をオン/オフで切り替える |

### 7.50 路線情報の吹き出し — 路線アイコンと駅アイコンの種類

駅一覧の「路線」列をクリックしたときの吹き出し（`LineInfoBalloon`）で、「路線アイコン」欄に駅アイコンの画像が出ていたのを改め、路線アイコンを出す。駅アイコンの画像は新しい「駅アイコンの種類」欄に移す。

| 欄 | 表示内容 |
|---|---|
| 路線アイコン | その路線の路線アイコンと、その右隣に `[プリセット名]`（例: `[JR東日本]`）。`line.lineIconKey` で `iconDict` を引き、路線設定の一覧（`LineList` の「路線アイコン」列）と同じ方法で描く（画像ならその画像、プリセットなら `createNumIconFromPreset` に `presetType`・`symbol`・`color` を渡して生成したSVG）。プリセット名は `iconIndexes` の `name`、画像なら `[画像]` |
| 駅アイコンの種類 | これまで「路線アイコン」欄に出していた画像（`line.numIconPresetKey` の `createNumIconFromPreset` に `line.symbol`・`line.color` を渡して生成したSVG）と、その右隣に `[プリセット名]`（例: `[JR東日本]`）。プリセット名は `numberIndexes` の `name` |

- プリセットのキーが一覧（`iconIndexes`・`numberIndexes`）にない場合はアイコンを描けないため、アイコンの代わりに `キー:[キー](未登録)` の文字（例: `キー:N_foo(未登録)`）を出す。
- 路線アイコンが未設定（`lineIconKey` が空、または `iconDict` にない）、駅アイコンの種類のキーが空の場合は空欄にする。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/LineInfoBalloon.tsx` | 路線アイコン・駅アイコンの種類の欄 |
| `app/components/StationList.tsx` | 吹き出しに `iconDict` を渡す |

### 7.51 所要時間表示の初期値、路線図から追加する駅の座標、駅設定の「座標設定」タブ

#### 1. 所要時間表示の初期値

運用の「所要時間表示」（`isDispTime`）の初期値を `false` にする。新しく作る運用（`initOperationObject`）と、表示側で運用が未設定の区間に使う既定値（`applyOperationFallbacks`）の両方を変える。保存済みの運用の値は変えない。

#### 2. 路線図から追加する駅の座標

「路線図から追加」で追加する駅の `coordinate` に、駅プリセット（`stationDB.csv`）の緯度・経度を入れる（`[lat, lon]`）。プリセットの座標がない駅は従来どおり `[null, null]`。

#### 3. 駅設定の「座標設定」タブ

駅設定のタブ「マップ」を「座標設定」に改め、Google マップで駅の座標を設定できるようにする（`MapComponent` を作り直す）。

| 項目 | 内容 |
|---|---|
| 対象の駅 | 駅一覧で最後に選んだ駅（`selectedIndexes` の末尾） |
| ピン | 対象の駅の `coordinate` の位置に常に1本置く。座標が不正（緯度・経度の片方でも `null`・数値でない、範囲外）ならピンは出さない |
| クリック | 地図をクリックすると、その位置を対象の駅の `coordinate` に設定する。ピンはクリックした位置に移る |
| 地図の中心 | 対象の駅を切り替えたとき、座標が正しければその位置に移る（ズームは駅が分かる程度、15）。座標がなければ地図の位置は変えない。最初は東京駅付近。クリックで座標を設定したときは地図を動かさない |
| 地図の下 | 対象の駅名と現在の緯度・経度（未設定なら「未設定」） |
| 駅を選んでいないとき | 地図をグレーアウトしてクリックを受け付けない |
| 読み込み | 読み込み中は「地図を読み込み中」、失敗したら「地図を読み込めませんでした」 |

APIキーはソースに書かず、環境変数 `GOOGLE_MAPS_API_KEY`（`.env.local`、本番はホスティングの環境変数）から読む。Next.js はそのままでは `NEXT_PUBLIC_` で始まる変数しかブラウザ側に渡さないため、`next.config.mjs` の `env` で `GOOGLE_MAPS_API_KEY` を渡す（ビルド時に埋め込まれるので、値を変えたら再ビルドが必要）。キーが設定されていなければ地図を読み込まず「Google Maps の APIキーが設定されていません」と出す。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/initSettingObject.tsx`・`public/Controller/src/utility/utils.js` | `isDispTime` の初期値 |
| `app/components/StationPresetPopup.tsx` | 追加する駅に座標を入れる |
| `app/components/MapComponent.tsx` | 座標設定の地図に作り直す |
| `app/components/StationList.tsx` | タブ名を「座標設定」にし、`MapComponent` を表示する |
| `next.config.mjs` | `env` で `GOOGLE_MAPS_API_KEY` をブラウザ側に渡す |

### 7.52 エディタの大項目の整理と、表示タイプを運用ごとの設定にする

#### 大項目の名前

| 旧 | 新 |
|---|---|
| ファイル操作（`file`） | ファイル |
| 駅設定（`station`） | 駅 |
| 運用設定（`operation`） | 運用 |
| メッセージ設定（`message`） | メッセージ |
| 表示設定（`dispConfig`） | ページ・言語 |
| アイコン登録（`icon`） | アイコン |
| 路線登録（`line`） | 路線 |

並び順は上の表のとおり（「ページ・言語」を「メッセージ」の次に移し、「アイコン」を「路線」の前にする）。

#### 「表示設定」ポップアップ

ヘッダーの「表示」ボタンの左に「表示設定」ボタンを置き、押すと「表示設定」ポップアップ（`DisplaySettingPopup`）を開く。

- 内容: 「環状運転」（`info.isLoop`）・「座標による駅移動」（`info.isMoveByCoord`）のトグルスイッチ。「ファイル」から移す（7.53節で「画面送り」「環状運転(準備中)」に変更）
- 見た目・閉じ方は既存のポップアップ（`.modal-backdrop`・`.modal-dialog`）と同じ。右上の「×」、下の「閉じる」、背景のクリックで閉じる
- 変更はその場で設定に反映する（決定ボタンはない）

#### 「ファイル」

- 「設定名」を「設定をダウンロード」「設定を初期化」の行のすぐ下に移す
- 「全体設定」の見出しと「表示タイプ」は削除する（環状運転・座標による駅移動はポップアップへ、表示タイプは運用設定へ）

#### 運用設定

- 「列車路線記号」～「列車にラインを描画するか」を「列車」欄（`fieldset`）でくくる
- 最下部（「列車」欄の下）に「表示タイプ」（`operation.displayType`）のセレクトを置く。選択肢は「東急」（`tokyu`）のみ

#### データ

- `operationType` に `displayType: string` を追加する。初期値 `"tokyu"`
- これまで表示タイプはエディタ上の状態で、設定データに保存していなかった。既存データ（ファイル読み込み・localStorage からの自動読み込み）で `displayType` がない運用は `"tokyu"` にする
- エディタの `displayType` 状態は廃止する。「表示」ボタンは常に `display.html` を開く

#### LCD表示（`display.html`）

これから画面レイアウトを運用ごとに変えられるようにするため、まず読み込みを運用ごとにする。描画は従来どおり1つのレイアウトで行い、運用ごとの切り替え描画は次の作業とする。

- 表示前に、全運用の `displayType` を重複なしで集め、表示タイプごとにレイアウトのファイル（ヘッダー `pageInput/[表示タイプ]/header/headerSVG.svg`、ボディ `pageInput/[表示タイプ]/body/[ページ名]`。ページ名はページ設定（`dispConfig.pageDispList`）に入っているものすべてで、`overLineSVG.svg`・`doorAnim.svg`・`transfers.svg` なども含む）を読み込んで、表示タイプをキーにした辞書（`layoutResources`）に持つ
- `displayType` がない・空、または対応していない表示タイプ（`pageInput` にフォルダがない）は `tokyu` として扱う
- 描画に使うレイアウトは、駅一覧の最初の駅の運用（`stationList[0].operationId`）の表示タイプ。運用がなければ `tokyu`

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/type.ts`・`app/initSettingObject.tsx` | `operationType.displayType` |
| `app/components/Editor.tsx` | 大項目の名前、`displayType` 状態の廃止、「表示設定」ポップアップ、読み込み時の補完 |
| `app/components/Header.tsx` | 「表示設定」ボタン |
| `app/components/DisplaySettingPopup.tsx` | 新規。「表示設定」ポップアップ |
| `app/components/EditorHead.tsx` | 設定名の移動、全体設定・表示タイプの削除、読み込み時の補完 |
| `app/components/OperationForm.tsx` | 「列車」欄、表示タイプ |
| `public/display.html` | 表示タイプごとのレイアウトの読み込み |

### 7.53 画面送り（LCD表示の自動送り）と、駅の走行時間・停車時間

#### 1. 「表示設定」ポップアップ

上から次の順に並べる。

| 項目 | 内容 |
|---|---|
| 画面送り | 「手動」「自動(時間)」「自動(座標)」の3つから1つを選ぶ切り替えスイッチ（ボタンを横に並べ、選んだものをハイライト）。`info.pageAdvanceMode`（`'manual'`・`'time'`・`'coord'`）。初期値は「手動」 |
| 手動操作を許可 | トグルスイッチ。`info.allowManualControl`（初期値 `true`）。画面送りが「手動」のときはグレーアウトする。オンなら自動のときもキーボード・タッチで操作でき、オフなら自動のときは操作を受け付けない。画面送りが「手動」のときは、この値によらず操作できる |
| 環状運転(準備中) | グレーアウトして変更できない。LCD表示では `isLoop` を常にオフとして扱う |

「座標による駅移動」（`isMoveByCoord`）は廃止し、「画面送り」に置き換える。保存済みデータの移行はしない。

#### 2. 駅の走行時間・停車時間

| 項目 | 変更 |
|---|---|
| データ | `sectionTime` を「次駅までの走行時間」（**秒**）とし、`stopTime`（停車時間、秒、文字列）を追加する。初期値は走行時間 `"60"`・停車時間 `"20"`（新しく追加する駅・路線図から追加する駅とも）。保存済みデータの移行はしない |
| 駅一覧の表 | 「次駅までの所要時間」の列を「次区間走行時間(秒)」に改め、右隣に「停車時間(秒)」の列を置く。2列を「時間」の見出しでくくり、折りたためるようにする（初期状態は閉じる）。見出しは改行せず1行で表示し、列の幅は見出しが収まるまで広げる |
| 駅設定（`StationParamSetter`） | 「次区間所要時間(分)」を「次駅までの走行時間(秒)」に改め、すぐ下に「停車時間(秒)」の入力欄を置く |

**所要時間（分）の表示**

LCDの路線図の各駅までの所要時間と、駅一覧の「通過」列に出す始点駅からの積算時間は、次の合計を分に直して表示する（60で割って四捨五入）。

- 間の区間の走行時間（`sectionTime`）
- 間にある停車駅の停車時間（`stopTime`）。通過駅の停車時間は含めない。出発する駅と行き先の駅の停車時間も含めない

途中に数値でない走行時間・停車時間があれば、従来どおり計算できないものとして扱う（LCDでは表示しない、駅一覧では `-`）。

#### 3. LCD表示の画面送り

「表示設定」で選んだ画面送りに従って、LCD表示の状態（つぎは・まもなく・ただいま・通過）を進める。

| 画面送り | 動作 |
|---|---|
| 手動 | 従来どおり（キーボード・タッチで状態を進める） |
| 自動(時間) | 下記「自動(時間)」 |
| 自動(座標) | 下記「自動(座標)」 |

共通:

- 自動のときも、「手動操作を許可」がオンならキーボード・タッチの手動操作は使える。操作した先の状態から自動送りをやり直す。オフなら操作を受け付けない
- 自動のときは、「ページ・言語」の「ページ自動切換え」（`isPageAuto`）がオフでも、各状態の中のページを自動で回す（「1周」の終わりを決めるため）
- 「1周」の長さは、その状態のページ一覧のうち表示条件を満たすページの表示時間の合計（7.85節からは、各ページの言語切替回数ぶんの言語の時間の合計）。メッセージのサブページはページ数分を数える
- 長時間停車（停車が30秒続くと表示を切り替える仕組み）は従来どおり使う。ただし遷移する時間になったら、長時間停車中でも遷移する
- 終点に着いたら、それ以上自動で進めない

##### 自動(時間)

| 状態 | 表示する長さ | その後 |
|---|---|---|
| ただいま（停車駅。始発駅も含む） | その駅の停車時間 | つぎは（次の駅へ） |
| つぎは（次が停車駅） | 走行時間 − 「まもなく」の1周の長さ（−通過で使った時間）。0以下なら表示しない | まもなく |
| つぎは（次が通過駅） | 走行時間（−通過で使った時間）。0以下なら表示しない | 通過 |
| まもなく | 「まもなく」の1周の長さ | ただいま |
| 通過 | 「通過」の1周の長さ。停車時間は使わない | つぎは（次の駅へ） |

- 「走行時間」は、その区間の出発側の駅の `sectionTime`
- 通過の表示時間は、通過した後の区間の走行時間から差し引く（通過している間にも次の区間の時間は減る）
- 「まもなく」の1周の長さは、「つぎは」に入った時点のページ表示条件で求める
- 遷移の時間が来たら、ページの途中でも遷移する

##### 自動(座標)

端末の位置情報（`navigator.geolocation.watchPosition`、高精度）から現在地と速度を得る。速度は端末が返す値を使い、返さない場合は前回の位置との距離と時間から求める。

**駅の範囲**

| 駅 | 範囲（駅の座標からの距離） |
|---|---|
| 停車駅 | 500m |
| 通過駅 | 50m |

- 現在地がどこかの駅の範囲に入ったら、その駅に応じた動作をする（座標の設定ミスなどで駅を飛ばしてもよい）。対象は現在の状態より先の駅（停車中・通過中の駅は除く）。複数の駅の範囲に入っている場合は一番近い駅
- 座標がない駅（7.51節の「不正な座標」も含む）は範囲を持たず、飛ばされる

**遷移**

| 条件 | 遷移 |
|---|---|
| 停車駅の範囲に入った | その駅の「まもなく」 |
| 「まもなく」で停止した（時速3km未満が3秒続いた） | 「ただいま」 |
| 「ただいま」で速度が時速10km以上になった | 「つぎは」（次の駅へ） |
| 通過駅の範囲に入った | その駅の「通過」 |
| 「通過」の1周が終わった | 「つぎは」（次の駅へ） |

- 駅の範囲の外で止まった場合（信号待ちなど）は「ただいま」にしない
- 位置情報が使えない場合（未許可・非対応・HTTPSでない）は、画面左上に小さく「位置情報を取得できません」と表示し、手動と同じ動作にする

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/type.ts`・`app/initSettingObject.tsx` | `info.pageAdvanceMode`、`station.stopTime`、初期値 |
| `app/components/DisplaySettingPopup.tsx` | 画面送り、環状運転(準備中) |
| `app/components/StationList.tsx` | 「時間」列、積算時間、駅追加時の初期値 |
| `app/components/StationParamSetter.tsx` | 走行時間・停車時間の入力欄 |
| `app/components/StationPresetPopup.tsx` | 路線図から追加する駅の初期値 |
| `app/modules/calcRunTime.ts` | 新規。所要時間（秒の合計）の計算（エディタ用。LCD側と同じ規則） |
| `public/Controller/src/obj/ProgressController.js` | 所要時間の計算、状態の直接指定 |
| `public/Controller/src/obj/PageController.js` | 1周の長さ、自動のときのページ自動切換え |
| `public/Controller/src/obj/AutoAdvanceController.js` | 新規。自動(時間)・自動(座標)の画面送り |
| `public/Controller/src/main/Controller.js`・`public/LcdSimulator/src/LcdSimulator.js` | 画面送りの組み込み |
| `public/display.html` | スクリプトの読み込み、環状運転をオフ扱い、位置情報のエラー表示 |

### 7.54 駅名の中国語・韓国語・副駅名、LCDの中国語・韓国語表示

#### 1. 駅のデータと入力欄

`stationType` に次の3項目（いずれも文字列）を追加する。初期値は空文字。保存済みデータの移行はしない（読み込み時に無ければ空文字として扱う）。

| 項目 | 内容 |
|---|---|
| `zh` | 駅名の中国語（簡体字のみ） |
| `ko` | 駅名の韓国語 |
| `subName` | 副駅名。駅名に添える名前（例: 押上の「スカイツリー前」、神戸市営地下鉄の「須磨パティオ前」、三陸鉄道の「日本最東端の駅」）。括弧は付けずに中身だけを持つ。今回はLCDに表示しない |

**駅設定（`StationParamSetter`）の「駅名」欄**

上から 駅名・かな・英語・中国語・韓国語・副駅名 の順に並べる。既存の「駅名かな」「駅名英語」の表示名は「かな」「英語」に改める。

- かなを入力したとき、英語と同じく韓国語も自動で上書きする（下記「かな→韓国語の変換」）

**駅一覧の表**

| 列 | 内容 |
|---|---|
| 駅名多言語（既存のグループ） | かな・英語・中国語・韓国語。見出しの「駅名かな」「駅名英語」は「かな」「英語」に改める |
| 副駅名（新規） | 「ドア」の左に置く。1列だけのグループにして折りたためるようにする（初期状態は閉じる） |

**かな→韓国語の変換（`app/modules/KanaToHangul.ts`）**

韓国の外来語表記法（日本語の表記）に沿ってかな（ひらがな・カタカナ）をハングルにする。

- か・た行（濁らないもの）は、語頭では平音（ㄱ・ㄷ）、語中・語末では激音（ㅋ・ㅌ）。ちゃ行も同様（ㅈ・ㅊ）
- ん → パッチム ㄴ、っ → パッチム ㅅ
- 長音（ー、おう・えい などの母音の重なりのうち長音にあたるもの）は表記しない
- 単語の区切り（空白・中黒）ごとに語頭として扱う

#### 2. 運用の種別の中国語・韓国語

`operationType` に `trainTypeZh`・`trainTypeKo`（文字列、初期値は空文字）を追加し、運用設定の「種別」欄の「種別(英語)」の下に「種別(中国語)」「種別(韓国語)」の入力欄を置く。

#### 3. LCD表示

**言語**

| 言語ID | 言語 |
|---|---|
| 0 | 日本語（漢字） |
| 1 | ひらがな |
| 2 | 英語 |
| 3 | 中国語（新規） |
| 4 | 韓国語（新規） |

- 「ページ・言語」の言語設定の初期値に、言語ID 3・4 をこの順（英語の後）で追加する。表示時間などはひらがな（言語ID 1）と同じ（表示 1500ms・遷移 400ms・間隔 100ms）。保存済みの設定には追加しない
- 「ページ・言語」の言語ID の表示名に「中国語」「韓国語」を加える

**中国語・韓国語の番に表示するもの（ヘッダー）**

| 表示 | 中国語（3） | 韓国語（4） |
|---|---|---|
| 駅名 | 駅の `zh`。他の言語と同じアニメーション（kuru） | 駅の `ko` |
| 種別 | 運用の `trainTypeZh` | 運用の `trainTypeKo` |
| 「Next」にあたる文字（つぎは・まもなく） | 下一站 | 다음 역 |
| 「Next Terminal」にあたる文字 | 下一站 终点站 | 다음 역 종점 |
| 号車 | 号车（日本語と同じ位置） | 호차（日本語と同じ位置） |

- 駅名・種別が空なら、空のまま表示する（その言語の番を飛ばさない）。ただし運用の種別（日本語）も空で「普通」で補っている場合は、中国語・韓国語も「普通」「보통」で補う
- 上の表に無いもの（行先・経由・「for」・種別補足など）は、中国語・韓国語の番では英語の番と同じ表示にする
- ボディ（路線図・乗換・ホームなど）は、中国語・韓国語の番では英語の番と同じ表示にする

テンプレートの言語条件は次のように書き換える。

| 今の条件 | 書き換え後 |
|---|---|
| 英語のときだけ表示（`langId == 2`） | 英語・中国語・韓国語のとき（`langId >= 2`）。ただし上の表で中国語・韓国語の表示を別に持つもの（駅名・種別・Next・Next Terminal・号車）は `langId == 2` のまま |
| 英語以外で表示（`langId != 2`） | 日本語・ひらがなのとき（`langId <= 1`） |

#### 4. 路線図から追加

「路線図から追加」で追加する駅に、駅プリセットの中国語・韓国語・副駅名を入れる。

- `stationDB.csv` の末尾に「中国語」「韓国語」「副駅名」の列を追加する
- **中国語・韓国語**: Wikidata（CC0）の駅の項目の表記を使う。生成スクリプトが座標の差し替え（7.36節）と同じ規則で駅に対応づけた項目から取る
  - 中国語は簡体字の表記（`zh-hans`・`zh-cn`・`zh-sg`・`zh-my` の順に探す）。無ければ、その項目の中国語版 Wikipedia の記事名を、中国語版 Wikipedia の字体変換で簡体字（`zh-cn`）にしたものを使う。末尾の「站」と括弧の注記は除く。どちらも見つからなければ空
  - 韓国語は `ko` の表記。末尾の「역」と括弧の注記は除く。見つからなければ、かなから「かな→韓国語の変換」で作る
- **副駅名**: 日本語版 Wikipedia の駅の情報欄などを調べ、副駅名のある駅だけを元データ（`scripts/presetData/sources/sub_names.json`。「事業者:駅名」→ 副駅名）に書く

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/type.ts`・`app/initSettingObject.tsx` | `zh`・`ko`・`subName`・`trainTypeZh`・`trainTypeKo`、言語設定の初期値 |
| `app/modules/KanaToHangul.ts` | 新規。かな→韓国語の変換 |
| `app/components/StationParamSetter.tsx` | 駅名欄（中国語・韓国語・副駅名、表示名の変更、韓国語の自動補完） |
| `app/components/StationList.tsx` | 駅名多言語の列、副駅名の列 |
| `app/components/OperationForm.tsx` | 種別(中国語)・種別(韓国語) |
| `app/components/DispConfig.tsx` | 言語ID の表示名 |
| `app/modules/loadStationPresets.ts`・`app/components/StationPresetPopup.tsx` | 中国語・韓国語・副駅名の読み込みと追加 |
| `public/Controller/src/obj/ProgressController.js` | drawParams に駅名・種別の中国語・韓国語を追加 |
| `public/Drawer/pageInput/tokyu/header/headerSVG.svg`・`body/*.svg` | 言語条件の書き換え、中国語・韓国語の表示 |
| `scripts/presetData/fetch_wikidata_labels.py` | 新規。Wikidata から中国語・韓国語の表記を取得 |
| `scripts/presetData/build_presets.py`・`sources/sub_names.json` | 中国語・韓国語・副駅名の列 |
| `public/csv/presetLines/stationDB.csv` | 再生成 |

### 7.55 ページの表示時間の初期値

各ページの表示時間（`dispTime`）の初期値を 15000ms にする。対象は、ページ一覧の初期値（`initDispConfigObject.pageDispList`）、「ページ・言語」でページを追加したときの値、LCD表示で `dispConfig` が無い旧データに使う既定値（`display.html` の `DEFAULT_PAGE_DISP_LIST`）。保存済みの設定の値は変えない。

### 7.56 LCD表示中の「表示設定」ポップアップ

LCD表示（`display.html`）の表示中に、エディタの「表示設定」ポップアップ（7.52節・7.53節）と同じ内容を切り替えられるポップアップを出す。

#### 内容

| 項目 | 内容 |
|---|---|
| 画面送り | 「手動」「自動(時間)」「自動(座標)」の切り替え（選んだものをハイライト） |
| 手動操作を許可 | トグルスイッチ。画面送りが「手動」のときはグレーアウト |
| 環状運転(準備中) | 常にグレーアウト |

見た目はエディタの表示設定に合わせる（暗い背景の小さなダイアログ、右上の「×」、下の「閉じる」）。

#### 開く・閉じる

| 操作 | PC | タッチ |
|---|---|---|
| 開く | `c` キー | 画面中央上部（横の真ん中 1/2 かつ上 1/3）をタッチ |
| 閉じる | 「×」「閉じる」、ポップアップの外のクリック、`c` キー、`Esc` キー | 「×」「閉じる」、ポップアップの外のタップ |

- 「手動操作を許可」がオフでも開ける（設定を変える手段がなくなるため）
- 表示中は LCD 全体を半透明の黒で覆ってグレーアウトし、LCD へのキー・タッチ操作は受け付けない
- 表示中も自動の画面送り・ページ送り・言語の切り替えは止めない

#### 設定の反映

- 変更はその場で LCD に反映する（決定ボタンはない）。設定データ（localStorage）には保存しない（エディタのタブが開いていると、エディタの自動保存で上書きされるため）
- 画面送りを切り替えたときは、自動送りをいったん止め（自動(座標)なら位置情報の監視も止める）、新しい方式で今の状態からやり直す。「ページ自動切換え」の扱い（7.53節）も新しい方式に合わせる
- 「手動操作を許可」はキー・タッチ操作の受け付けにすぐ反映する

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/js/displaySettingPopup.js` | 新規。ポップアップの表示と操作 |
| `public/display.html` | ポップアップの読み込み、開く操作、表示中の操作の無効化 |
| `public/LcdSimulator/src/LcdSimulator.js` | 表示中に画面送りの方式を切り替える |
| `public/Controller/src/obj/AutoAdvanceController.js` | 自動送りを止める |
| `public/Controller/src/main/Controller.js`・`public/Controller/src/obj/PageController.js` | ページ自動切換えの切り替え |

### 7.57 駅一覧の「駅アイコン」欄を LCD 上部の表示に合わせる

駅一覧の表の「駅アイコン」欄は、「その駅を LCD の上部（ヘッダー）に表示するとしたら、どう描画されるか」を表示する。通過駅も同じ規則で表示する。

#### 1つ目（`numIcon`）

| 駅番号 | 上部の駅アイコンの形式 | プリセット | 表示 |
|---|---|---|---|
| 空 | （問わない） | （問わない） | `-` |
| あり | 通常 | 空・未登録 | `-` |
| あり | 通常 | 登録済み | プリセットのアイコン（従来どおり） |
| あり | 地下鉄 | （問わない） | 地下鉄形式の記号（下記） |

#### 2つ目（`numIconNext`）

1つ目と同じ規則（表示形式は駅の「上部の駅アイコンの形式」）で描画できる場合だけ、1つ目の右に並べる。描画できない場合は何も出さない（`-` も出さない）。1つ目が `-` で2つ目が描画できる場合は、`-` の右に2つ目を並べる。

#### 地下鉄形式の記号

LCD 上部の地下鉄形式と同じ形を小さく描く。路線色（`numIcon.color`）の円の下側を水平に切り落とした形の中に白い円を置き、上に路線記号、下に駅番号を書く。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationList.tsx` | 「駅アイコン」欄の描画 |

### 7.58 駅一覧の路線列・運用列から区間の路線・運用を設定する

駅名列で連続した複数の駅を選んでいるとき、その区間を路線列・運用列でハイライトし、クリックで区間の路線・運用をまとめて設定できるようにする。駅設定の「次区間路線」「次区間運用」は削除する。

#### 区間とハイライト

- 対象は、駅名列で選んだ駅が2駅以上で連続しているとき（1駅だけ・飛び飛びのときは従来どおり）
- 区間は、選んだ範囲の最初の駅 A から最後の駅 D までのあいだ（A〜B、B〜C、C〜D）。書き換えるのは出発側の駅（A・B・C）の `lineId`・`operationId`。最後の駅 D から先の区間、A の前の区間は対象外

| 列 | ハイライト |
|---|---|
| 路線 | 範囲の駅（A〜D）の〇と、そのあいだの線をまとめて囲む外周を青で縁取る（〇が収まる幅で、A の〇の上から D の〇の下まで） |
| 運用 | 範囲のあいだの線（A の中央〜D の中央）を囲む外周を青で縁取る（運用が未設定で線が無い区間も、線の位置に縁取りを描く） |

縁取りは外周だけで、内側（行の境目や〇の周り）には線を引かない。

#### ポップアップ

- ハイライトされた範囲（A〜D の行）のセルをクリックすると開く。範囲外のセルのクリックは従来どおり情報の吹き出しを出す
- タイトルは「「A」～「D」の路線を設定」「「A」～「D」の運用を設定」（A・D は駅名）
- 見た目はこれまでのポップアップ（`.modal-backdrop`・`.modal-dialog`）と同じ。「×」・外側のクリック・`Esc` で何も変えずに閉じる

| | 路線 | 運用 |
|---|---|---|
| 一覧 | 旧「次区間路線」と同じ（`lineDict` の路線名、先頭に「（未設定）」） | 旧「次区間運用」と同じ（運用のラベル、先頭に「（なし）」） |
| 一覧の初期値 | 始発側の最初の区間の値（A の `lineId`） | 始発側の最初の区間の値（A の `operationId`） |
| その他 | 「新規追加」ボタン（`LineAddPopup`）。追加した路線は一覧で選んだ状態にするだけで、範囲への反映は「設定」で行う | なし |

「設定」ボタンを押すと、範囲の区間（A・B・C）をまとめて選んだ値に書き換えて閉じる。路線の場合、`numIcon`・`numIconNext` のうち `colorMode` が自動（auto）のものは、旧「次区間路線」と同じく記号・色・プリセットを新しい路線の値にする。

#### 駅設定から削除するもの

駅設定（`StationParamSetter`）の「次区間路線」（セレクトボックスと「新規追加」ボタン、`LineAddPopup` の呼び出し）と「次区間運用」を削除する。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/SectionSettingPopup.tsx` | 新規。区間の路線・運用を設定するポップアップ |
| `app/components/StationList.tsx` | 路線列・運用列のハイライト、範囲内のクリックでポップアップ |
| `app/components/StationParamSetter.tsx` | 「次区間路線」「次区間運用」の削除 |

### 7.59 路線図から追加する駅の駅アイコンを「所属路線の設定を使う」にする、駅設定の並べ替え

#### 1. 路線図から追加する駅の駅アイコン

「路線図から追加」で追加する駅の駅アイコン（`numIcon`・`numIconNext`）は、`colorMode` を自動（`'auto'`、所属路線の設定を使う）で入れる。路線記号・色・プリセットは一緒に追加する路線（`lineDict[lineId]`）の値になり、駅番号は駅ごとの値（`lineConnectDB` の駅ナンバリング）を使う。

ただし、自動にすると表示が変わってしまう次の場合は、従来どおり手動（`'manual'`）で入れる。判定は、駅アイコンの路線記号・プリセット・色が `lineDict[lineId]` の値とすべて一致するかどうかで行い、一致すれば自動、しなければ手動にする。

| 手動のままにする例 | 理由 |
|---|---|
| 路線をまたぐ駅の1つ目（`numIcon`） | `lineId` は次の路線を指すため、自動にすると前の路線の駅アイコンが次の路線の記号・色に変わる |
| 駅ごとのプリセットを使う駅（札幌の `N_sapporo` など。7.47節） | 自動にすると路線のプリセットに変わる |
| 路線の路線記号と駅アイコンの路線記号が違う駅（JR北海道の一部など） | 自動にすると記号が路線記号に変わる |
| 駅番号の無い2つ目（`numIconNext`） | 記号が空で一致しない（駅番号が無いので表示もされない） |

#### 2. 駅設定（`StationParamSetter`）の並べ替え

- 駅アイコンの欄（駅アイコン・駅アイコン２）の「路線カラー設定」（自動／手動のセレクト）を、トグルスイッチ「所属路線の設定を使う」（オン＝自動、オフ＝手動）に改め、欄の最上段に移す
- 「開くドア」「次駅までの走行時間(秒)」「停車時間(秒)」を「その他設定」の欄（`fieldset`）でくくり、駅基本設定タブの最下部に移す

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | 追加する駅の駅アイコンの `colorMode` |
| `app/components/StationParamSetter.tsx` | 「所属路線の設定を使う」トグル、「その他設定」欄 |

### 7.60 路線・運用が未設定の区間の吹き出し

駅一覧の路線列・運用列をクリックしたとき（選択中の区間のポップアップを開く場合を除く）、その区間の路線・運用が未設定（`lineId`・`operationId` が空、または `lineDict`・`operationDict` に無い）でも吹き出しを出し、「路線未設定」「運用未設定」とだけ表示する。これまでは何も表示しなかった。見た目・閉じ方は通常の吹き出しと同じ。

| ファイル | 変更内容 |
|---|---|
| `app/components/LineInfoBalloon.tsx`・`OperationInfoBalloon.tsx` | 未設定の表示 |
| `app/components/StationList.tsx` | 未設定でも吹き出しを開く |

### 7.61 区間の運用設定から運用を新規追加する

区間の運用を設定するポップアップ（7.58節）の一覧の右に「新規追加」ボタンを置く。押すと「運用追加」ポップアップを開く。

- 内容は運用設定の各運用の設定項目（表示・行先・種別・列車・表示タイプ）と同じで、新しい運用の初期値から始める。項目が多いため、項目の部分は縦にスクロールできる
- 「追加」を押すと、入力した運用を運用ID の末尾（キー最大値+1）に追加し、元のポップアップの一覧でその運用を選んだ状態にして閉じる。区間への反映は元のポップアップの「設定」で行う（路線の「新規追加」と同じ）
- 「×」・「閉じる」・外側のクリック・`Esc` で何も追加せずに閉じる

設定項目は運用設定（`OperationForm`）と共通の部品（`OperationFields`）にまとめる。全体号車の「反転」「入力」は、画面の要素を ID で探す方式をやめ、入力値から号車リストを作る（同時に複数のフォームがあっても干渉しないように）。

| ファイル | 変更内容 |
|---|---|
| `app/components/OperationFields.tsx` | 新規。運用の設定項目（`OperationForm` から切り出し） |
| `app/components/OperationForm.tsx` | `OperationFields` を使う |
| `app/components/OperationAddPopup.tsx` | 新規。運用追加ポップアップ |
| `app/components/SectionSettingPopup.tsx` | 「新規追加」ボタン |

### 7.62 駅プリセットデータ — 九州・中国・四国の私鉄、事業者略称、駅アイコンのプリセット「丸形汎用」

#### 1. 収録する私鉄

九州・中国・四国の旅客鉄道・軌道（大手私鉄・地下鉄・モノレール・新交通・第三セクター・路面電車）を「路線図から追加」の駅プリセットに登録する。ケーブルカー・ロープウェイ、廃止された路線は含めない。

| 地域 | 事業者 | 路線ID |
|---|---|---|
| 福岡県 | 西日本鉄道、福岡市交通局（福岡市地下鉄）、北九州高速鉄道（北九州モノレール）、筑豊電気鉄道、平成筑豊鉄道、甘木鉄道 | 257〜279 |
| 九州（福岡県以外） | 松浦鉄道、島原鉄道、長崎電気軌道、熊本電気鉄道、熊本市交通局（熊本市電）、南阿蘇鉄道、くま川鉄道、肥薩おれんじ鉄道、鹿児島市交通局（鹿児島市電） | 280〜299、349（長崎電気軌道 赤迫支線） |
| 中国 | 広島電鉄、広島高速交通（アストラムライン）、一畑電車、岡山電気軌道、水島臨海鉄道、井原鉄道、智頭急行、若桜鉄道、錦川鉄道 | 300〜329 |
| 四国 | 伊予鉄道、高松琴平電気鉄道、とさでん交通、土佐くろしお鉄道、阿佐海岸鉄道 | 330〜349 |

| 項目 | 方針 |
|---|---|
| 区間 | 路線は法的な路線の単位（路面電車も運転系統ではなく路線）。駅の並びは路線の起点から |
| 事業者 | 正式な事業者名（元データの路線に `"operator"` で書く） |
| 事業者種別 | 私鉄 |
| 路線アイコン | 地上路線汎用１（`I_train_normal1`）。福岡市地下鉄は地下路線汎用（`I_train_subway1`）。路線記号のない路線は従来どおり路線カラーの四角（`I_mono_color`） |
| ナンバリングアイコン | 丸形汎用（`N_round_normal`。下記） |
| 路線カラー・路線記号・駅ナンバリング | 各路線・各駅のもの（駅番号のない路線は空） |
| 英語名 | 従来どおり（「〇〇本線」は Main を付けない） |

元データは事業者のまとまりごとに `scripts/presetData/sources/` に置き、生成スクリプトは元データの路線の `"operator"`・`"lineIcon"` を使う（JR・東京の地下鉄は従来どおり `COMPANIES` の路線IDの範囲で決める）。

#### 2. 事業者略称

`lineDB.csv` の末尾に「事業者略称」「事業者略称かな」「事業者略称英語」の列を追加する。既存の路線にも入れる。駅データ（`lineDB.csv`）だけの項目で、エディタの路線設定には追加しない。

| 事業者 | 事業者略称 | かな | 英語 |
|---|---|---|---|
| JR各社 | JR | じぇいあーる | JR |
| 東京メトロ | 地下鉄 | ちかてつ | Tokyo Metro |
| 都営地下鉄 | 都営 | とえい | Toei |
| 西日本鉄道 | 西鉄 | にしてつ | Nishitetsu |
| 福岡市地下鉄 | 地下鉄 | ちかてつ | Fukuoka City Subway |
| その他 | 事業者ごとに一般的な略称（元データの路線に `"operatorShort"`・`"operatorShortKana"`・`"operatorShortEng"` で書く） | | |

**「路線図から追加」での使い方**: 駅の乗換路線（7.31節）を作るとき、その駅でルートが使っている事業者以外の路線（他社線）は、路線名の前に事業者略称を付ける（例: 「西鉄天神大牟田線」「にしてつてんじんおおむたせん」「Nishitetsu Tenjin Omuta Line」）。自社の路線には付けない。

#### 3. 駅アイコンのプリセット「丸形汎用」

JR四国の駅アイコンのプリセット（`N_JR_shikoku.svg`）を複製し、`N_round_normal`（表示名「丸形汎用」）を作る。`assets/iconPresets/`（エディタ用）と `public/iconPresets/`（LCD表示用）の両方に置き、駅アイコンの種類の選択リストでは東急の後ろに置く。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `assets/iconPresets/N_round_normal.svg`・`public/iconPresets/N_round_normal.svg` | 新規。丸形汎用 |
| `src/generated/iconPresetTexts.ts` | 再生成 |
| `app/modules/presetIndex.ts` | 丸形汎用を追加 |
| `app/modules/loadStationPresets.ts` | 事業者略称の読み込み |
| `app/components/StationPresetPopup.tsx` | 他社線の乗換路線名に事業者略称を付ける |
| `scripts/presetData/build_presets.py` | 元データの事業者・路線アイコン・事業者略称、lineDB.csv の列 |
| `scripts/presetData/sources/private_*.json` | 新規。私鉄の元データ |
| `scripts/presetData/sources/shared_stations.json`・`transfer_groups.json` | 共同使用駅・乗換駅の追加 |
| `public/csv/presetLines/*.csv` | 再生成 |

### 7.63 駅プリセットデータ — 近畿・三重の私鉄、路面電車の運行系統化、私鉄の路線アイコン、「他社線を汎用記号にする」

#### 1. 近畿・三重の私鉄

大阪・京都・兵庫・奈良・和歌山・滋賀・三重の旅客鉄道・軌道（大手私鉄・地下鉄・モノレール・新交通・第三セクター・路面電車）を駅プリセットに登録する。近鉄は愛知県内の路線も含めて全線を入れる。養老鉄道は岐阜県内の区間も含めて全線を入れる。ケーブルカー・ロープウェイ、廃止された路線は含めない。作り方は 7.62節と同じ。

| まとまり | 事業者 | 路線ID |
|---|---|---|
| 近鉄 | 近畿日本鉄道 | 350〜399 |
| 阪急・阪神など | 阪急電鉄、阪神電気鉄道、能勢電鉄、北大阪急行電鉄 | 400〜429 |
| 京都 | 京阪電気鉄道、叡山電鉄、京福電気鉄道、京都市交通局、嵯峨野観光鉄道 | 430〜459 |
| 南海・和歌山 | 南海電気鉄道（旧泉北高速鉄道を含む）、阪堺電気軌道、和歌山電鐵、水間鉄道、紀州鉄道 | 460〜489 |
| 大阪 | 大阪市高速電気軌道（Osaka Metro、ニュートラムを含む）、大阪モノレール | 490〜509 |
| 神戸・兵庫 | 神戸市交通局、北神急行の区間を含む北神線、山陽電気鉄道、神戸電鉄、神戸新交通、北条鉄道 | 510〜539 |
| 滋賀・京都北部 | 近江鉄道、信楽高原鐵道、WILLER TRAINS（京都丹後鉄道） | 540〜559 |
| 三重 | 伊勢鉄道、三岐鉄道、四日市あすなろう鉄道、伊賀鉄道、養老鉄道 | 560〜579 |

#### 2. 路面電車を運行系統ごとにする

路面電車（軌道）の路線は、正式な路線名ではなく運行系統ごとの路線にする（例: 「1系統」「循環線」「環状線」）。対象は、これまで登録した長崎電気軌道・熊本市交通局・鹿児島市交通局・広島電鉄（市内線）・岡山電気軌道・伊予鉄道（市内線）・とさでん交通と、今回登録する阪堺電気軌道。

- 系統の路線名は事業者が使う呼び方（「1系統」「1号線」「環状線」など）。駅の並びは系統の起点から終点まで。駅（停留場）の値は既存のものを使う
- 鉄道線の広電宮島線は路線として残し、宮島線に直通する系統（2号線）も系統として入れる
- 京福電気鉄道（嵐電）は系統の区別が無いため、正式な路線（嵐山本線・北野線）のまま
- とさでん交通は「後免線」（後免町〜はりまや橋）・「伊野線」（はりまや橋〜伊野）・「桟橋線」（高知駅前〜桟橋通五丁目）の3路線とする（ユーザー指定）
- 系統の路線ID は、各まとまりの範囲の空き番号と 580〜639 を使う

#### 3. 私鉄の路線アイコン

私鉄の路線のうち、路線アイコンが汎用記号（地上路線汎用１ `I_train_normal1`・地下路線汎用 `I_train_subway1`）の路線は、すべて単色（`I_mono_color`）にする。東京メトロ・都営（`I_tokyo_subway`）は変えない。

#### 4. 汎用記号の列

`lineDB.csv` の末尾に「汎用記号」の列を追加し、路線ごとに汎用記号のプリセット名を入れる。地下鉄の路線（東京メトロ・都営・福岡市地下鉄・Osaka Metro・京都市営地下鉄・神戸市営地下鉄など）は `I_train_subway1`、それ以外は `I_train_normal1`。元データの路線に `"genericIcon"` があればその値、無ければ東京地下鉄（133〜147）は `I_train_subway1`、それ以外は `I_train_normal1`。

#### 5. 「他社線を汎用記号にする」（路線図から追加）

- 「路線図から追加」の「追加一覧」の「1つ戻る」の左に「追加設定」ボタンを置く。押すと「追加設定」ポップアップを開く
- ポップアップには「他社線を汎用記号にする」トグルスイッチを置く。初期値はオフ。見た目・閉じ方はこれまでのポップアップと同じ（「×」・「閉じる」・外側のクリック・`Esc`）
- オンのとき、追加する駅の乗換路線（7.31節）の路線アイコンを、自社線（その駅でルートが使っている事業者の路線）ならその路線の路線アイコン、他社線ならその路線の汎用記号（「汎用記号」列のプリセットに、その路線の路線記号・路線カラーを入れたもの）にする。オフなら従来どおり
- トグルの値はブラウザの `localStorage`（キー `presetAddOptions`）に保存し、次回も使う。設定データ（設定ファイル）には含めない。保存・読み込みできない場合はオフとして扱う

#### 6. 他社線の事業者略称を付けない場合

他社線の乗換路線名の前に事業者略称を付けるとき（7.62節）、路線名が既に略称で始まっていれば付けない（例: 「都営浅草線」に「都営」、「近鉄名古屋線」に「近鉄」、「阪神なんば線」に「阪神」）。途中に含まれるだけの場合は付ける。かな・英語も同じ（それぞれ略称のかな・英語で始まっていれば付けない）。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/private_*.json` | 近畿・三重の私鉄の追加、路面電車の系統化 |
| `scripts/presetData/build_presets.py` | 私鉄の路線アイコンを単色に、「汎用記号」列 |
| `scripts/presetData/sources/shared_stations.json`・`transfer_groups.json` | 共同使用駅・乗換駅の追加 |
| `public/csv/presetLines/*.csv` | 再生成 |
| `app/modules/loadStationPresets.ts` | 「汎用記号」列の読み込み |
| `app/components/StationPresetPopup.tsx` | 「追加設定」ボタン・ポップアップ、他社線の汎用記号 |

### 7.64 駅プリセットデータ — 中部・東北・北海道の私鉄

中部（新潟・富山・石川・福井・山梨・長野・岐阜・静岡・愛知）・東北（青森・岩手・宮城・秋田・山形・福島）・北海道の旅客鉄道・軌道（大手私鉄・地下鉄・モノレール・新交通・第三セクター・路面電車）を駅プリセットに登録する。作り方は 7.62節・7.63節と同じ（事業者・事業者略称・汎用記号を元データに書く。路線アイコンは単色。駅アイコンの種類は丸形汎用。路面電車は運行系統ごと）。

含めないもの: ケーブルカー・ロープウェイ、ガイドウェイバス（名古屋ガイドウェイバス）、廃止された路線、関東の県にある路線（野岩鉄道・伊豆箱根鉄道大雄山線など）。

| まとまり | 事業者 | 路線ID |
|---|---|---|
| 名鉄 | 名古屋鉄道 | 640〜689 |
| 名古屋 | 名古屋市交通局、名古屋臨海高速鉄道（あおなみ線）、愛知高速交通（リニモ）、東海交通事業（城北線）、愛知環状鉄道、豊橋鉄道 | 690〜719 |
| 岐阜・静岡 | 樽見鉄道、長良川鉄道、明知鉄道、天竜浜名湖鉄道、遠州鉄道、静岡鉄道、岳南電車、伊豆箱根鉄道（駿豆線）、伊豆急行、大井川鐵道 | 720〜749 |
| 甲信 | 富士山麓電気鉄道（富士急）、アルピコ交通、長野電鉄、しなの鉄道、上田電鉄 | 750〜769 |
| 北陸・新潟 | えちごトキめき鉄道、北越急行、あいの風とやま鉄道、富山地方鉄道、万葉線、黒部峡谷鉄道、IRいしかわ鉄道、北陸鉄道、のと鉄道、ハピラインふくい、えちぜん鉄道、福井鉄道 | 770〜809 |
| 東北 | 青い森鉄道、IGRいわて銀河鉄道、三陸鉄道、仙台市交通局、仙台空港鉄道、阿武隈急行、福島交通、会津鉄道、山形鉄道、秋田内陸縦貫鉄道、由利高原鉄道、弘南鉄道、津軽鉄道 | 810〜849 |
| 北海道 | 札幌市交通局（地下鉄・市電）、函館市企業局（市電）、道南いさりび鉄道 | 850〜869 |

- 地下鉄（名古屋市営・仙台市営・札幌市営）の汎用記号は地下路線汎用、それ以外は地上路線汎用１
- 福井鉄道は正式な路線どおり「福武線」（越前武生〜田原町）と支線の「福井駅前線」（市役所前〜福井駅）にする
- 黒部峡谷鉄道は観光鉄道だが正式な鉄道のため含める。札幌市電はループ運転のため「循環線」の1路線にする
- 共同使用駅は `shared_stations.json`、名前の違う公式の乗換駅は `transfer_groups.json` に追加する。近くにある読みや場所の違う同名駅は、自動でまとめない（`SAME_NAME_NO_MERGE`）
- 既存の行（駅ID・駅名・座標・路線接続・乗換）が変わらないことを確認する

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/private_*.json` | 新規。中部・東北・北海道の私鉄の元データ |
| `scripts/presetData/sources/shared_stations.json`・`transfer_groups.json`・`build_presets.py` | 共同使用駅・乗換駅・まとめない同名駅 |
| `public/csv/presetLines/*.csv`・`scripts/presetData/station_ids.json` | 再生成 |

### 7.65 LCD表示の画像保存

LCD表示（`display.html`）で、表示中の画面を PNG 画像として保存できるようにする。

#### 操作

| 操作 | 内容 |
|---|---|
| 「表示設定」ポップアップ（7.56節）の一番下の「UI表示」 | トグルスイッチ。初期値はオフで、表示中だけ有効（保存しない）。オンのとき、画面下部の中央にカメラマークのボタンを表示する |
| カメラボタン | 押した時点の LCD を画像にする。ボタンを押してもページ送り（画面中央下のタッチ）にはならない |
| `s` キー（PC） | カメラボタンと同じ。「UI表示」のオン・オフによらず使える。ポップアップ表示中は使えない |

画像にした後、プレビューのポップアップを表示する。「保存」で `lcd_年月日_時分秒.png`（例: `lcd_20261020_153000.png`）としてダウンロードし、「キャンセル」で何もせずに閉じる。見た目・表示中に LCD の操作を受け付けない点は「表示設定」ポップアップと同じ。画像の作成中は「画像を作成中」と表示する。

#### 画像の作り方

- 押した時点の LCD の SVG を複製して文字列にし、画面外のキャンバスに描いて PNG にする
- 解像度は実際の画面の大きさによらず、レイアウト（表示タイプ）ごとの定数 `LAYOUT_IMAGE_SIZE` で決める。東急（`tokyu`）は 1920×1080
- SVG を画像として描くときはページで読み込んだ Web フォント・ファイル参照の画像が使えないため、次のものを埋め込み形式（data URL）にして SVG の中に入れる
  - フォント: LCD表示を開いたときに、テンプレートが使うフォント（Google Fonts の BIZ UDGothic の 400・700 と、`public/fonts` の Overused Grotesk）を表示の邪魔にならないよう裏で取得し、埋め込み形式にしてメモリに置いておく。画像にするときはこれを使う（画面に出ている文字を含む部分だけを入れる）。表示を開いた後であれば、オフラインでも画像にできる。取得が終わる前・取得できなかった場合は、端末のフォントで描く
  - 画像: SVG の中のファイル参照の画像（`href` が data URL でないもの）は、画像にするときに取得して埋め込み形式にする
- 端末にもともとあるフォント（`sans-serif` など）はそのまま使える
- アニメーションの途中に押した場合は、その時点の状態（一部は動きが反映されない最初の状態）で写る

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/js/lcdCapture.js` | 新規。フォントの事前取得、画像化、プレビューのポップアップ、カメラボタン |
| `public/js/displaySettingPopup.js` | 「UI表示」トグル |
| `public/display.html` | 読み込み、`LAYOUT_IMAGE_SIZE`、`s` キー、カメラボタンのタッチの扱い |

### 7.66 LCD表示のポップアップのスマホでの大きさ

LCD表示（`display.html`）は画面幅に合わせる指定（`width=device-width`）が無いため、スマホでは画面を約980px幅として縮小して表示し、「表示設定」などのポップアップが小さくなる。LCD の大きさの計算に影響しないよう画面の設定は変えず、スマホのときだけ次のものを2倍の大きさにする。

- 対象: 「表示設定」ポップアップ（7.56節）、画像保存のプレビュー・作成中の表示（7.65節）、カメラボタン
- スマホの判定: 指で操作する端末（`pointer: coarse`）で、画面の長辺が 1000px 未満。`html` 要素に `is-phone` クラスを付け、CSS の `zoom: 2` で拡大する。タブレット・パソコンは変えない
- 拡大しても画面からはみ出さないよう、ポップアップの最大幅は画面幅の半分（余白を除く）、プレビュー画像の最大の高さは画面の高さの 30% にする

| ファイル | 変更内容 |
|---|---|
| `public/js/displaySettingPopup.js` | スマホの判定と、拡大の CSS |
| `public/js/lcdCapture.js` | プレビュー画像・カメラボタンに拡大用のクラス |

### 7.67 路線図の両端の色

LCD の路線図（詳細路線図 `defaultLine`・全体路線図 `overLine`）の両端（後方端 `rootSection`・前方端 `arrowSection`）の色を次の規則にする（`ProgressController`）。

| 端 | 色 |
|---|---|
| 後方端（始発側） | 始発駅に停車中（`isStart`）だけ、最初の区間（先頭の表示駅の次区間 `lineId`）の路線色。それ以外はグレー（通過済み） |
| 前方端（終点側） | 末尾の表示駅の次区間（`lineId`）の路線色。末尾の表示駅が終点（駅一覧の最後の駅）なら、最後の区間（ひとつ前の駅の `lineId`）の路線色 |

路線名の表示も同じ考え方にする。末尾の表示駅が終点のときは、その駅の `lineId`（存在しない終点側端の区間）を見ない。詳細路線図では表示中の路線の数え上げ（路線名を出すかどうか・どの区間に出すか）から外し、全体路線図の前方端の路線名は最後の区間の路線にする。

これまでは後方端が常にグレーで、前方端は終点でも末尾の表示駅の `lineId` を使っていた。駅一覧の路線列から区間を設定すると最後の駅の `lineId` は空になる（7.58節）ため、前方端がグレーになっていた。

### 7.68 駅一覧の最下部の駅の路線・運用の表示

駅一覧の表の最下部（最後の駅）の行は、次の区間が無いため、路線・運用の切り替えとして表示しない。

| 列 | 最下部の行 |
|---|---|
| 路線 | 〇は常に通常の駅の表示（切り替えの黒い輪にしない）。輪の色はひとつ前の区間の路線色（無ければ従来どおり） |
| 運用 | 切り替えの横棒を描かない |

これまでは最後の駅の `lineId`・`operationId` が空のとき（駅一覧の路線列から区間を設定した場合など。7.58節）、切り替えの表示になっていた。

### 7.69 ポップアップの縦スクロール

ポップアップの中身が画面の高さに入らないとき、ポップアップの枠の中を縦スクロールできるようにする。これまでは枠の高さだけが画面に収まり、中身が枠からはみ出していた（iPhoneの「路線追加」など）。

- エディタのポップアップ（`.modal-dialog`）: 中身が入らないときは枠の中を縦スクロールする。最大の高さは画面の高さの70%。iPhoneでアドレスバーなどを除いた、実際に見えている高さ（`dvh`）で計算する。`dvh` が使えないブラウザでは今までどおり `vh` で計算する
- 縦いっぱいのポップアップ（`.modal-dialog--tall`、駅の「追加設定」）: 高さを「見えている高さ − 80px」にする（`dvh`）。中のタブ本体は今までどおり、そこだけがスクロールする
- LCD表示中のポップアップ（`.dsp-dialog`。表示設定・画像保存のプレビュー）: 最大の高さを「見えている高さ − 32px」にして、入らないときは枠の中を縦スクロールする。スマホ（is-phone）で2倍にしているときは、横幅と同じように半分の値にする
- 対象: 路線追加、運用追加、運用を設定（区間）、アイコン、アイコン追加、表示設定、駅番号連番入力、駅の追加設定、LCDの表示設定、LCDの画像保存。「路線図から追加」のルート選択はすでにスクロールするので変えない

| ファイル | 変更内容 |
|---|---|
| `app/globals.css` | `.modal-dialog` に縦スクロールと `dvh` の最大の高さを追加。`.modal-dialog--tall` を `dvh` に |
| `public/js/displaySettingPopup.js` | `.dsp-dialog` に最大の高さと縦スクロールを追加（is-phone は半分） |

### 7.70 三角形の表示をSVGアイコンにする

iOSでは「▶」などの三角形の文字が絵文字（色付きの四角いボタン）で表示される。エディタの三角形の文字を、文字ではなくSVGの三角形アイコンにする（形は塗りつぶしの三角形。色は周りの文字と同じ。大きさは文字1文字分）。

`SvgIcons.tsx` に右・左・上・下向きの三角形アイコン（`IconTriangleRight` / `IconTriangleLeft` / `IconTriangleUp` / `IconTriangleDown`）を追加し、次の場所の文字を置き換える。

| 場所 | 今の文字 | 変更後 |
|---|---|---|
| 駅一覧などの表で、折りたたんだ列の縦書き見出し（`GenericItemList`） | ▶ | 右向きの三角形アイコン。3文字ごとの改行では、今までどおりアイコンを1文字として数える |
| 駅の「駅アイコン２」の見出し（閉じているとき） | ▶ | 右向きの三角形アイコン |
| 路線の「路線アイコン」の並べ替えボタン | ◀ ▶ | 左向き・右向きの三角形アイコン |
| 「路線図から追加」の「追加一覧」の見出し | ▼ ▲ | 下向き・上向きの三角形アイコン |

| ファイル | 変更内容 |
|---|---|
| `app/components/SvgIcons.tsx` | 三角形アイコン4種を追加 |
| `app/components/GenericItemList.tsx` | 折りたたみ見出しの ▶ をアイコンに |
| `app/components/StationParamSetter.tsx` | 駅アイコン２の ▶、路線アイコンの ◀ ▶ をアイコンに |
| `app/components/StationPresetPopup.tsx` | 追加一覧の ▼ ▲ をアイコンに |

### 7.71 iOSで入れ子ヘッダーを開いたときの上段の幅

**不具合**: iOS（Safari・WebKit）で、駅一覧の折りたたんだグループ（駅名多言語・副駅名・時間・座標）を開くと、上段のグループ見出しのセルが閉じていたときの幅（約48px）のままになり、下段の列の幅の合計まで広がらない。

**原因**: WebKitは、すでにあるセルの `colSpan` / `rowSpan` を後から変えても、表の列の幅を計算し直さない。`GenericItemList` は開閉のときに同じ `<th>` を使い回し、`rowSpan={2}`（閉じている）と `colSpan={子の列の数}`（開いている）を書き換えていた。WebKit（Playwright の WebKit 26.0、iPhone 13 相当）で、開いた後のセルを新しい要素に置き換えると正しい幅になることを確認した。

**修正**: ヘッダー上段の各セルの React の `key` に開閉の状態を含める（例: 閉じているとき `${i}-collapsed`、開いているとき `${i}-expanded`）。開閉のたびにセルが新しい要素として作られるため、WebKitでも列の幅が計算し直される。グループではない折りたためる列も、同じく `rowSpan` が変わるため同じ扱いにする。

| ファイル | 変更内容 |
|---|---|
| `app/components/GenericItemList.tsx` | ヘッダー上段のセルの `key` に開閉の状態を含める |

### 7.72 駅プリセットデータ — 関東の私鉄、東急の専用の路線アイコン・駅アイコン

関東（東京・神奈川・埼玉・千葉・茨城・栃木・群馬）の旅客鉄道・軌道（大手私鉄・地下鉄・モノレール・新交通・第三セクター・路面電車）を駅プリセットに登録する。作り方は 7.62節〜7.64節と同じ（事業者・事業者略称・汎用記号を元データに書く。路線アイコンは単色。駅アイコンの種類は丸形汎用。路面電車は運行系統ごと。英語名に Main を付けない。路線記号と駅番号は実際の表記どおり）。ただし東急電鉄の路線だけは、路線アイコンを東急（`I_tokyu`）、駅アイコンの種類を東急（`N_tokyu`）にする。

含めないもの: ケーブルカー・ロープウェイ、廃止された路線、すでに登録済みの路線（東京メトロ全線、都営地下鉄4路線、富士急・会津鉄道など関東の外の事業者）。

| まとまり | 事業者 | 路線ID |
|---|---|---|
| 東急 | 東急電鉄（東横線・目黒線・田園都市線・大井町線・池上線・東急多摩川線・世田谷線・こどもの国線・東急新横浜線）、横浜高速鉄道（みなとみらい線） | 870〜889 |
| 小田急・京王・神奈川西部 | 小田急電鉄、京王電鉄、箱根登山鉄道（鉄道線）、江ノ島電鉄、湘南モノレール、伊豆箱根鉄道（大雄山線） | 890〜909 |
| 京急・相鉄・横浜 | 京浜急行電鉄、相模鉄道、横浜市交通局（ブルーライン・グリーンライン）、横浜シーサイドライン | 910〜929 |
| 西武・埼玉 | 西武鉄道、秩父鉄道、埼玉高速鉄道、埼玉新都市交通（ニューシャトル） | 930〜959 |
| 東武・北関東 | 東武鉄道、野岩鉄道、上信電鉄、上毛電気鉄道、わたらせ渓谷鐵道、真岡鐵道 | 960〜999 |
| 京成・千葉 | 京成電鉄（松戸線を含む）、北総鉄道、芝山鉄道、東葉高速鉄道、千葉都市モノレール、小湊鐵道、いすみ鉄道、銚子電気鉄道、流鉄、山万（ユーカリが丘線）、舞浜リゾートライン | 1000〜1029 |
| 東京・茨城 | 首都圏新都市鉄道（つくばエクスプレス）、東京臨海高速鉄道（りんかい線）、ゆりかもめ、東京モノレール、多摩都市モノレール、東京都交通局（都電荒川線・日暮里・舎人ライナー）、関東鉄道、ひたちなか海浜鉄道、鹿島臨海鉄道 | 1030〜1049 |

- 東急の路線は、元データの路線に `"lineIcon": "I_tokyu"`・`"numIcon": "N_tokyu"` を書く。生成スクリプトは、元データの路線に汎用記号以外の `lineIcon` があればその路線アイコンを、`numIcon` があればその駅アイコンの種類を使う（無ければ従来どおり単色・丸形汎用）。路線記号のない路線は従来どおり路線カラーの四角
- こどもの国線は東急電鉄が運行しているため東急として扱う。みなとみらい線（横浜高速鉄道）は東急ではない（単色・丸形汎用）
- 都電荒川線・日暮里・舎人ライナーは事業者「東京都交通局」、事業者略称「都営」。都営地下鉄4路線（事業者「東京地下鉄」としてまとめている。7.37節）は変えない
- 地下鉄（横浜市営地下鉄）の汎用記号は地下路線汎用、それ以外は地上路線汎用１
- 共同使用駅は `shared_stations.json`、名前の違う公式の乗換駅は `transfer_groups.json` に追加する。近くにある読みや場所の違う同名駅は、自動でまとめない（`SAME_NAME_NO_MERGE`）
- 既存の行（駅ID・駅名・座標・路線接続・乗換）が変わらないことを確認する

| ファイル | 変更内容 |
|---|---|
| `scripts/presetData/sources/private_*.json` | 新規。関東の私鉄の元データ |
| `scripts/presetData/build_presets.py` | 元データの `lineIcon`（汎用記号以外）・`numIcon` を使う。共同使用駅・まとめない同名駅 |
| `scripts/presetData/sources/shared_stations.json`・`transfer_groups.json` | 共同使用駅・乗換駅 |
| `public/csv/presetLines/*.csv`・`scripts/presetData/station_ids.json` | 再生成 |

### 7.73 駅プリセット — 乗換路線の並走区間・種別ごとの並び順・事業者略称の表・他社線のまとめ

「路線図から追加」で作る駅の乗換路線（7.31節）に、次の4つの規則を加える。処理の順は 1（並走路線を外す）→ 2（並べ替え）→ 4（まとめる）→ 3（事業者略称を付ける）。

#### 用語

- **自路線**: その駅でルートが使っている路線。路線が変わる接続駅では到着する区間の路線（ルートの始点の駅では出発する区間の路線）
- **自社・他社**: これまでどおり（7.31節）。自社はその駅でルートが使っている路線の事業者（到着・出発の両方）、他社はそれ以外
- **路線の種別**: `lineDB.csv` の「事業者種別」（新幹線・JR在来線・私鉄・地下鉄。下記「事業者種別と表示種別」）
- **自路線が JR**: 自路線の種別が新幹線または JR在来線

#### 事業者種別と表示種別

`lineDB.csv` の種別を、乗換路線の並び順などに使う**事業者種別**と、路線図の表示切り替え（7.43節）に使う**表示種別**の2つに分ける。汎用記号（「汎用記号」列）は今後変える予定のため、種別は汎用記号から決めず、データに持つ。

| 列 | 値 | 使い道 |
|---|---|---|
| 事業者種別（既存の列） | `新幹線`・`JR在来線`・`私鉄`・`地下鉄` | 乗換路線の並び順・事業者略称の表・他社線のまとめ（この節） |
| 表示種別（末尾に新しく追加する列） | `新幹線`・`JR在来線`・`私鉄` | 路線図の種別ごとの表示切り替え（7.43節） |

- 地下鉄にする路線: 東京メトロ・都営地下鉄（路線ID 133〜147）、札幌市営地下鉄（3路線）、仙台市地下鉄、横浜市営地下鉄、名古屋市営地下鉄、京都市営地下鉄、大阪メトロ（ニュートラム〔南港ポートタウン線〕を含む全9路線）、神戸市営地下鉄、福岡市地下鉄。北大阪急行電鉄・神戸高速鉄道・埼玉高速鉄道・札幌市電などは私鉄
- 表示種別は、事業者種別が `地下鉄` なら `私鉄`、それ以外は事業者種別と同じ（生成スクリプトで決める）。路線図の切り替えボタンは「新幹線」「JR在来線」「私鉄」の3つのままで、地下鉄はこれまでどおり「私鉄」ボタンで切り替える
- 元データ（`sources/private_*.json`）の地下鉄の路線の `"operatorType"` を `"地下鉄"` にする。路線ID 133〜147（元データに `"operatorType"` がない）は、生成スクリプトで `地下鉄` にする
- 生成スクリプトの事業者種別の許す値に `地下鉄` を加え、`lineDB.csv` の末尾（「汎用記号」の後）に「表示種別」列を出力する。再生成で変わるのは、地下鉄の路線の「事業者種別」列と、新しい「表示種別」列だけ
- アプリの読み込み（`loadLineDB`）: `PresetLine.operatorType` に事業者種別（4つ）、`PresetLine.displayType` に表示種別（3つ）を入れる。列が空・未知の値のときは、事業者種別はこれまでの規則（事業者名が `JR` で始まれば `JR在来線`、それ以外は `私鉄`）で補い、表示種別は事業者種別から上の規則で決める
- 路線図の表示切り替え（`StationPresetMap.tsx`・`StationPresetPopup.tsx`）は `operatorType` の代わりに `displayType` を使う（見た目・動作は変えない）

#### 1. 並走区間の途中では並走路線を出さない

1回の「この区間を追加」で追加する駅の並び（ルート上の連続する駅）で、次をすべて満たす区間を、その他路線 M との**並走区間**とする。

- 連続する2駅以上のすべてで、同じ他路線 M に乗り換えられる（乗換路線の候補に M がある。同じ駅を通る場合と、乗換エッジでつながった駅を通る場合の両方。「○○方面」は対象外）
- 隣り合う2駅について、それぞれで乗り換えられる M の駅どうしが、M の上でも隣り合っている（`lineConnectDB` の M の並びで隣。M 側に途中駅がない）

並走区間の両端の駅だけ M を乗換路線に入れ、途中の駅では入れない。ルートの始点・終点の駅は区間の端として扱う（並走区間の途中でルートが始まる・終わる場合も、その駅には M を入れる）。

- 例: 山手線で品川〜東京〜田端を通るルートでは、京浜東北線は品川と田端にだけ入れる。東京止まりのルートでは東京にも入れる
- 例: 東海道線の東京〜新橋では、京浜東北線に有楽町があるため並走区間にならない（各駅に京浜東北線を入れる）

#### 2. 自路線の種別ごとの並び順

乗換路線の並び順を、自路線の種別で次のようにする。

| 自路線 | 並び順 |
|---|---|
| JR（新幹線・JR在来線） | 新幹線 → JR在来線 → 私鉄 → 地下鉄 |
| 私鉄 | 自社の路線 → 新幹線 → JR在来線 → 私鉄 → 地下鉄 |
| 地下鉄 | 地下鉄 → 新幹線 → JR在来線 → 私鉄 |

- 同じ種別の中（自路線が私鉄の場合の「自社の路線」の中も）は、これまでどおり 自社 → 他社（`lineDB` に事業者が初めて現れる順）→ 路線IDの順
- 「○○方面」は、その路線の種別・事業者の位置に並べる（同じ路線の中では隣の駅を見つけた順）

#### 3. 事業者略称を付ける・付けないの表

他社線の路線名の前に事業者略称を付ける（7.62節・7.63節）かどうかを、表で決める。表に**ある**組み合わせは付けない。表に**ない**組み合わせは、これまでどおり付ける（路線名が既に略称で始まる場合に付けない規則〔7.63節〕も残す）。

- ファイル: `public/csv/presetLines/operatorShortRuleDB.csv`（手で編集する。生成スクリプトでは作らない）
- 列: `自路線の事業者略称,乗換路線の事業者略称`
- 値は `lineDB.csv` の「事業者略称」（例: JR・東急・京成・東武）。次の特別な値も使える
  - `全ての事業者`: すべての路線に当てはまる
  - `全ての地下鉄`: 種別が地下鉄の路線に当てはまる
- 「自路線の事業者略称」は、その駅でルートが使っている路線（到着・出発）のどれか1つでも当てはまれば当てはまるとする
- 最初の内容は次の1行だけ（地下鉄の乗換路線には事業者略称を付けない。例: 「地下鉄銀座線」→「銀座線」）

```
自路線の事業者略称,乗換路線の事業者略称
全ての事業者,全ての地下鉄
```

- ファイルが読み込めない場合は表が空として扱う（すべて付ける）

#### 4. 他社線を社名でまとめる

「追加設定」ポップアップ（7.63節）に、次の2つを追加する。

| 項目 | 形式 | 初期値 |
|---|---|---|
| 他社線を社名でまとめる | トグルスイッチ | オフ |
| 他社線をまとめる最小路線数 | 数値（1以上の整数） | 1 |

- 「他社線をまとめる最小路線数」は「他社線を社名でまとめる」がオンのときだけ操作でき、オフのときは無効（グレー表示）にする
- 値は「他社線を汎用記号にする」と同じく `localStorage`（キー `presetAddOptions`）に保存する。読み込めない値・1未満の値は初期値として扱う

オンのとき、駅ごとに、他社線（「○○方面」以外）を**まとめる単位**ごとに数え、その数が「他社線をまとめる最小路線数」**以上**の単位の路線を1つの乗換路線にまとめる（初期値1なら、1路線でもまとめる）。

- まとめる単位: 事業者略称と、新幹線かどうかの組。新幹線は在来線とまとめない
  - 新幹線以外: 事業者略称ごと（JR東日本と JR東海の在来線は1つの「JR線」になる）
  - 新幹線: 新幹線どうしをまとめる（事業者略称「JR」・事業者種別「新幹線」の単位。JR東日本と JR東海の新幹線は1つの「新幹線」になる）
- まとめないもの: 自社の路線、種別が地下鉄の路線（常にまとめない）、事業者略称が空の路線
- まとめた乗換路線の値

| フィールド | 値 |
|---|---|
| `line.name` / `line.kana` / `line.eng` | 新幹線以外: 事業者略称 + 「線」・「せん」・「 Line」（例: 「JR線」「じぇいあーるせん」「JR Line」、「東急線」）。略称が既に「線」で終わる（英語は「Line」で終わる）場合は付けない（例: 「りんかい線」）。新幹線: 「新幹線」「しんかんせん」「Shinkansen」 |
| `line.lineIconKey` | 地上路線汎用１（`I_train_normal1`、路線記号・色は空）のアイコン。既存の `iconDict` に同じものがあれば使い、なければ新規作成する |
| `station.type` / `symbol` / `number` / `color` | 空（駅アイコン・色なし） |
| `station.name` / `station.eng` | まとめた路線のうち、並び順で先頭の路線の駅名 |

- まとめた乗換路線の並び位置は、まとめた路線のうち並び順で先頭の路線の位置
- 「他社線を汎用記号にする」は、まとめなかった他社線にだけ働く
- オフのときは従来どおり（まとめない）

#### 5. 他社線に「○○方面」を付けない

「○○方面」（7.31節）は自社の路線にだけ付け、他社線には付けない（「他社線を社名でまとめる」のオン・オフに関わらない）。現在の規則では「○○方面」はルートが使っている路線（＝自社の路線）にしか作らないため、結果は変わらない。この規則を明記し、コードでも他社線の「○○方面」を作らないようにする。

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/StationPresetPopup.tsx` | 並走区間の判定、種別ごとの並び順、事業者略称の表の適用、他社線のまとめ、「追加設定」の2項目 |
| `app/components/StationPresetPopup.tsx`・`StationPresetMap.tsx` | 種別の表示切り替えに表示種別（`displayType`）を使う |
| `app/modules/loadStationPresets.ts` | 事業者種別に `地下鉄`、表示種別（`displayType`）、事業者略称の表（`operatorShortRuleDB.csv`）の読み込み |
| `scripts/presetData/build_presets.py` | 事業者種別に `地下鉄`（路線ID 133〜147 は `地下鉄`）、「表示種別」列の出力 |
| `scripts/presetData/sources/private_*.json` | 地下鉄の路線の `"operatorType"` を `"地下鉄"` に |
| `public/csv/presetLines/lineDB.csv` | 再生成（地下鉄の路線の「事業者種別」列、「表示種別」列の追加） |
| `public/csv/presetLines/operatorShortRuleDB.csv` | 新規 |

### 7.74 ホーム上案内 — 生成部品（線路・ホーム・車両）

LCD表示の「ホーム案内」ページ（`Drawer/pageInput/tokyu/body/platform.svg`）に、昔の表示（`jsMojules/body/PlatformDrawer.js`）にあった線路・ホーム・車両（自列車・向かいの列車）を描く。「LCDテンプレートに要素を置いて表示を作る」方針は変えず、遠近法で形が変わる線路・ホーム・車両だけを、JS の関数で形を作る**生成部品**としてテンプレートに置く。置く位置・表示条件・形の値（色・高さ・消失点など）はテンプレートに書く。

#### 1. 生成部品（`lcdParts="generate"`）

テンプレートの `<g>` に次の属性を書く。子要素は持たない（あっても無視する）。

| 属性 | 内容 |
|---|---|
| `lcdParts` | `generate` |
| `genfunc` | 生成関数の名前。`rail`（線路）・`platform`（ホーム）・`train`（車両） |
| `genfunc-params` | 生成関数の引数（JSON）。キーが引数名、値が引数の値 |
| `isDraw` / `visible` | これまでの部品と同じ（`isDraw` が false なら作らない） |

`genfunc-params` の値の扱い:

- 値全体が `"#{変数名}"` 1つの文字列なら、描画パラメータのその値を**型を変えずに**渡す（数値・真偽値・配列・オブジェクト。例: `"#{platform.train.carLabels}"` は配列のまま）。参照先が無ければ引数を渡さない（関数の初期値を使う）
- それ以外の文字列に `#{変数名}` が含まれる場合は、文字列として埋め込む（`lcdText` と同じ）
- 数値・真偽値・オブジェクト（入れ子の `#{}` も同じ規則で展開する）・配列はそのまま渡す
- JSON として読めない場合は、その部品を描かずにコンソールに警告を出す

生成関数は、昔の関数と同じく画面の座標（1920×1080）で描いた `<g>` を返す。生成部品はそれをそのまま出力に入れる（拡大縮小・移動はしない）。テンプレートでの書いた順が重なり順になる。

#### 2. 生成関数（昔の関数を写す）

昔の関数を `Drawer/src/generators/` に写して使う（`jsMojules` の元のファイルは変えない）。生成関数の名前と関数の対応表（`GENERATORS`）もここに置く。

| `genfunc` | 元の関数 | 内容 |
|---|---|---|
| `rail` | `createRail`（`utilClass/createRail.js`）。昔の `createOneRail` の初期値を引数の初期値にする | 遠近法の線路1本（枕木・レール） |
| `platform` | `createPlatform`（`utilClass/createPlatform.js`）。昔の `createPlatformObj` の初期値を引数の初期値にする | 遠近法のホーム（上面・側面・黄色い線・影） |
| `train` | `createTrain`（`utilClass/createTrain.js`）と、昔の `createTrainObj`・`createTrainApproach`・`createOtherTrainObj` | 車両の編成。下記 |

`train` の追加の引数（昔の `PlatformDrawer` が `createTrain` の外でしていた処理をまとめる）:

| 引数 | 内容 |
|---|---|
| `approach` | true なら入線のアニメーション（画面外から入線 → 停車表示、を繰り返す。昔の `createTrainApproach`）。引数 `stopDuration`・`slideOffset`・`slideSpeed`・`easing` も昔と同じ |
| `highlightMixColor` | 強調号車の色（`highlight.colorSideFace` など4色）に混ぜる色（昔の `combineByOKLCH(carLineColor, 色)`）。空なら混ぜない |
| `lineLabel` | 向かいの列車の上に出す路線名（`{ lineIcon, name, eng }`）。指定があれば昔の `createOtherTrainObj` と同じ位置・大きさ・縁取りで描く。路線名の描画は昔の `TransferWidget` を写したものを使う |

- 号車番号の文字は Drawer の `TextDrawer` で描く（生成部品が `textDrawer` を渡す）
- 色を混ぜる関数（`combineByOKLCH`。`utilClass/colorChanger.js`）も写す
- 入線のアニメーションのタイマー: 生成関数が返す要素の後始末（`__cleanup`）を、次の `draw()` の始めにまとめて呼ぶ（ページが変わったあともタイマーが動き続けないようにする）。言語の切り替え（`langChange`）では作り直さず、アニメーションは続ける

#### 3. 描画パラメータ（`drawParams.platform`）

`Controller` の `ProgressController._buildPlatform` で、昔の `PlatformController.extractDrawParams` と同じ計算をして `drawParams.platform` に入れる。表示する駅はこれまでどおり次に停車する駅。使う値はエディタの今の項目（駅: `slotNum`・`leftSlotInd`・`otherCarNum`・`otherLeftSlotInd`・`otherLineInd`・`doorSide`、行先表示: `carNumberList`・`headOffset`・`backOffset`・`leftOrRight`・`isDrawLine`・`carLineColor`）。

| キー | 内容 |
|---|---|
| `transfers` | 乗換欄（変更なし） |
| `isFar` | 自列車が奥にいる（`leftOrRight` と `doorSide` が同じ）なら true |
| `isDrawOther` | 向かいの列車を描くか（`otherLineInd` が路線一覧にある） |
| `train` | 自列車: `cars`（両数）・`carLength`（1両の長さ）・`gap`（5）・`highlightCarId`（`carNumberList` の `*` の号車。無ければ -1）・`carLabels`（`*` を除いた号車番号の配列）・`labelWidth`・`baseX`（先頭の座標）・`baseMode`（`leftOrRight`）・`drawLine`（`isDrawLine`）・`lineColor`（`carLineColor`） |
| `otherTrain` | 向かいの列車: `cars`・`carLength`・`gap`・`baseX`・`wholeLength`・`baseMode`（自列車の位置からの縮小率をかけた値。昔と同じ計算） |
| `otherLine` | 向かいの列車の路線: `lineIcon`（`:アイコンキー:`）・`name`・`eng`（無ければ空） |
| `otherLineInd`・`slotNum`・`leftSlotInd`・`otherCarNum`・`otherLeftSlotInd` | 駅の値をそのまま入れる（これまでは仮の値） |

- `slotNum`・`otherCarNum` が 0 以下のときは自列車の両数とする（昔と同じ）
- 計算に使う画面の幅（1920）・消失点（-2000）・自列車と向かいの列車の高さ（奥 480／手前 818、向かいの列車は奥 463／手前 804）は昔と同じ値

#### 4. テンプレート（`platform.svg`）

昔の `createStationSet` の4通り（手前右向き・手前左向き・奥右向き・奥左向き）は、向き（`baseMode`）以外が同じため、`isFar` で2通りに分けて書く。座標と形の値は昔と同じにする。

| 配置 | 書く順（重なり順） |
|---|---|
| 自列車が手前（`!platform.isFar`） | 手前の線路（y=837）→ 向かいの線路（y=483）と向かいの列車（baseY=463。`isDrawOther` のとき）→ ホーム（`referencePos: front`、anchor (46, 737)。向かいの列車が無いときは上側を消す）→ 自列車（baseY=818、入線アニメーションあり） |
| 自列車が奥（`platform.isFar`） | 奥の線路（y=496）→ 自列車（baseY=480）→ ホーム（`referencePos: back`、anchor (66, 480)、幅 1788、`baseBodyHeight` 23、`baseShadowHeight` 9。向かいの列車が無いときは下側を消す）→ 手前の線路（y=824）と向かいの列車（baseY=804。`isDrawOther` のとき） |

- 自列車の強調号車の色は、昔と同じ4色（`#313131ff`・`#3c3c3cff`・`#8b8b8bff`・`#cbcbcbff`）に `carLineColor` を混ぜる（`highlightMixColor`）
- 「ホームの上側・下側を消す」は真偽値の否定が書けないため、ホームの生成部品を `isDrawOther` の有無で2つ書き分ける
- 乗換欄・次の停車駅の表示はこれまでどおり（線路・ホーム・車両より後に書いて上に重ねる）

#### 5. 文字の書式を書き換えない（`TextDrawer.createByArea`）

`TextDrawer.createByArea` は、渡された書式（`styleJson`）を直接書き換えていた（文字揃えを `start` にする・縁取りの設定を消す・文字数ごとの文字間隔を1つの値にする）。同じ書式のオブジェクトを何度も渡すと、2回目以降は中央揃え・縁取りなどが効かなくなる（例: 号車番号が2両目以降左寄せになる、向かいの列車の路線名の縁取りが消える）。

- `createByArea` の始めで書式を浅くコピーし、コピーの方を書き換える。呼び出し元のオブジェクトは変えない
- 描画結果は、1回目の呼び出しの結果と同じ（書式の値の使い方は変えない）

#### 6. 点滅アニメーションの色を Safari で読める形にする

強調号車の点滅（`createTrain` の SMIL `<animate>`）の `values` に8桁の16進数の色（例: `#d7d7d7ff`）が入ると、Safari（WebKit）はアニメーションを無効とし、点滅しない（Chrome は読める）。

- `createTrain` の点滅用の関数（塗り・線・文字）で、`values` に入れる色を変換する
  - 8桁の16進数で末尾が `ff`（不透明）なら6桁にする（例: `#d7d7d7ff` → `#d7d7d7`）
  - それ以外の8桁の16進数は `rgba(r,g,b,a)` にする
  - それ以外の形の色はそのまま
- 図形の `fill`・`stroke` 属性や、テンプレート・初期値の色は変えない
- 入線のたびに点滅を開始し直す処理（`createTrainApproach` の `restartBlinkNow`）は、`endElement()` を呼ばずに `beginElement()` だけを呼ぶ。再生中の `<animate>` に `endElement()` と `beginElement()` を続けて呼ぶと、Safari では止まったままになるため（`beginElement()` は再生中でも先頭から開始し直す）

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/src/main/Drawer.js` | `lcdParts="generate"` の組み立て、前回の生成部品の後始末 |
| `public/Drawer/src/utility/TextDrawer.js` | `createByArea` で書式をコピーして使う |
| `public/Drawer/src/generators/createTrain.js` | 点滅アニメーションの色を6桁・`rgba()` に変換 |
| `public/Drawer/src/generators/generators.js` | 点滅の開始し直しで `endElement()` を呼ばない |
| `public/Drawer/src/objects/GenerateObj.js` | 新規。生成部品（`genfunc-params` の展開、生成関数の呼び出し） |
| `public/Drawer/src/generators/` | 新規。`createRail.js`・`createPlatform.js`・`createTrain.js`・`colorChanger.js`・`TransferWidget.js`（昔のものを写す）、生成関数の対応表 |
| `public/Drawer/pageInput/tokyu/body/platform.svg` | 線路・ホーム・車両の生成部品を追加 |
| `public/Controller/src/obj/ProgressController.js` | `_buildPlatform` で `drawParams.platform` の値を計算 |
| `public/display.html`・`public/Drawer/index.html` | 新しいファイルの読み込み |
| `public/Drawer/doc/lcdParts.md` | 生成部品の説明 |

### 7.75 運用設定 — 列車の編集画面（ホーム案内の静止画で号車・オフセットを設定する）

運用設定の「列車」欄の「号車」〜「後方オフセット」を、ホーム案内（7.74節）と同じ絵の静止画の上で操作する**列車の編集画面**に置き換える。

#### 1. 列車の編集画面（`TrainCarEditor`）

**静止画**

- ホーム案内と同じ生成関数（`public/Drawer/src/generators/` の `createRail`・`createPlatform`・`createTrain`）で、自列車が手前にいる配置（7.74節の「自列車が手前」・向かいの列車なし）を描く。線路 y=837、ホーム anchor (46, 737)・上側を消す、列車 baseY=818。入線のアニメーションと強調号車の点滅はしない（`approach` なし）。「*」の付いた号車は、LCD表示と同じ強調の形（背の高い車両・強調色〔7.74節の4色にプレビュー用の路線色を混ぜたもの〕）で、点滅せずに描く
- 列車の両数・1両の長さ・先頭の位置・進行方向は、表示ページ（`ProgressController._buildPlatformTrains`）と同じ計算で、編集中の運用の値（号車リスト・前方オフセット・後方オフセット・進行方向）から求める（画面の幅 1920、車両の間隔 5、スロット数＝両数、左端スロット 0）
- 列車のライン: 「列車にラインを描画するか」がオンのときだけ描く。色はプレビュー用の路線色（下記）
- 号車番号の文字・号車のクリック範囲・操作バーは、静止画の上に重ねて描く（号車番号は生成関数の文字描画を使わない）
- 静止画は横 1920 の座標系を、画面の横幅に合わせて縮小して表示する（縦は線路・ホーム・列車の範囲だけを切り出す）
- 生成関数のスクリプトは、列車の編集画面を初めて表示するときに読み込む（`loadGenerators`）。読み込めない間・読み込めなかった場合は、静止画なしで号車番号と操作バーだけを描く

**プレビュー用の路線色**

- 運用設定: その運用を使う最初の区間（`stationList` で `operationId` がその運用の駅のうち最初の駅）の路線（`lineId`）の色。無ければ灰色（`#888888`）
- 運用追加ポップアップ: 灰色

**操作**

| 操作 | 動作 |
|---|---|
| 両数（横方向のバー〔スライダー〕と左右のボタン。1〜30） | バーを左右に動かすか、「◀」（1両減らす）・「▶」（1両増やす）ボタンを押して両数を変え、今の両数を数字で表示する。両数を変えると、号車リスト（`carNumberList`）を `1,2,…,両数` に作り直す。今の号車（「*」の付いた号車）の番号と同じ番号の号車があれば、その号車に「*」を付ける |
| 反転ボタン | 号車リストの順番を逆にする |
| 号車をクリック | その号車を選択する（枠で強調）。選択中の号車の下に「号車番号」欄と「この号車を今の号車にする」トグルを出す |
| 号車番号（文字入力） | 選択中の号車の番号を変える（「,」「*」は入力できない） |
| 「この号車を今の号車にする」トグル | オンにすると選択中の号車に「*」を付け、ほかの号車の「*」を外す。オフにするとその号車の「*」を外す |
| 左端・右端の操作バー | 左右にドラッグして列車の左端・右端を動かす（列車の長さが変わる）。左端は前方オフセット（`headOffset`。画面の左端からの余白）、右端は後方オフセット（`backOffset`。画面の右端からの余白）。片方の端を動かすと、もう片方の端も同じ量だけ逆向きに動く（前方オフセットを増やした分だけ後方オフセットも増やす。列車の中心は動かさずに長さだけが変わる。列車の位置は中央の操作バーで動かす）。オフセットは負の値も取る（負の値は列車の端が画面の外にはみ出す）。左端が右端を越えない（列車の長さは 0 以上） |
| 中央の操作バー | 左右にドラッグして列車全体を平行移動する（前方オフセットを増やした分だけ後方オフセットを減らす。オフセットは負の値も取る）。移動後の列車の中心が画面の中心から 30 以内（静止画の座標）のときは、ちょうど中心に置く（前方・後方オフセットを等しくする。合計が奇数のときは後方を 1 大きくする）。ドラッグ中から補正した位置で表示する |
| 「位置・大きさをデフォルトに戻す」ボタン | 前方オフセット・後方オフセットを新しい運用の初期値（`initOperationObject` の `headOffset`・`backOffset`。今は 170・170）に戻す。号車リストは変えない。「すべての運用に適用」がオンならすべての運用に反映する |

- 操作バーはポインタイベントで動かす（マウス・タッチの両方）。値は整数に丸める
- 操作バーが静止画の外（オフセットが負）に出るときは、操作バーを静止画の端に止めて描き、外側を向いた矢印を付ける。端に止まった操作バーもつかんでドラッグでき、静止画の外までドラッグを続けると値が変わり続ける（ドラッグはポインタをつかんだまま追う）
- 操作バーの周りに透明な幅広の範囲（左右端は幅 160、中央は 320×70。静止画の座標）を重ね、画面幅が狭くても指でつかめるようにする
- 1両の長さが 0 以下になる（列車の長さが足りない）ときは、線路・ホームだけを描き、列車・号車番号は描かない
- 前方・後方オフセットの値は、数字では表示しない（操作バーの位置で示す）
- 「*」の付いた号車の号車番号は、LCD表示と同じく強調の車両の高さに合わせた大きさ・白い文字で表示する

#### 2. 「列車」欄・「行先」欄の項目

| 項目 | 変更 |
|---|---|
| 号車（`carNumber`） | 入力欄を無くす。LCD のヘッダーの号車は、号車リストの「*」の付いた号車の番号を使う（「*」が無い古いデータは今の `carNumber` を使う） |
| 全体号車・全体号車連番入力・前方オフセット・後方オフセット | 列車の編集画面に置き換える |
| 列車ライン色（`carLineColor`） | 入力欄を無くし、使わない（データには古いデータのため残す）。ホーム案内の列車のライン色は、その駅での路線の色（表示する駅に到着する区間の路線の色。始発駅では出発する区間の路線の色。`lineDict` の `color`）を使う |
| 列車にラインを描画するか | 「列車」欄に残す |
| 列車路線記号・列車路線記号（色） | 「行先」欄の最下部（経由等の下）に移す |

#### 3. 「すべての運用に適用」

「すべての運用に適用」がオンのときは、列車の編集画面の操作（号車リスト・前方オフセット・後方オフセット）をすべての運用に反映する（これまで号車リストは表示中の運用だけに反映していた）。

#### 4. 表示ページ（Controller）

| 値 | 決め方 |
|---|---|
| `whole.carNumber`（ヘッダーの号車） | 号車リストの「*」の付いた号車の番号（「*」を除く）。無ければ `carNumber`。数値にできなければ 1 |
| `platform.train.lineColor` | 表示する駅に到着する区間の路線の色（始発駅では出発する区間の路線の色）。路線が無ければ空 |

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/TrainCarEditor.tsx` | 新規。列車の編集画面 |
| `app/modules/loadGenerators.client.ts` | 新規。生成関数のスクリプトの読み込み |
| `app/components/OperationFields.tsx` | 列車欄を列車の編集画面に置き換え、項目の削除・移動。プレビュー用の路線色を受け取る |
| `app/components/OperationForm.tsx` | 号車リストも「すべての運用に適用」に従う。プレビュー用の路線色を渡す |
| `app/globals.css` | 列車の編集画面のスタイル |
| `public/Controller/src/obj/ProgressController.js` | ヘッダーの号車・列車のライン色の決め方 |

### 7.76 駅設定「ホーム上案内」 — ホーム上の静止画で向かい側の列車を設定する

駅設定の「ホーム上案内」タブ（`activeSection === 'platform'`）の向かい側の列車の項目を、列車の編集画面（7.75節）と同じように、ホーム案内の静止画の上で操作する**ホームの編集画面**に置き換える。自列車の値（号車リスト・オフセット・進行方向）はここでは変えない（運用設定の列車の編集画面で変える）。

#### 1. ホームの編集画面（`PlatformEditor`）

**静止画**

- 7.75節と同じく、ホーム案内の生成関数（`loadGenerators`）で、表示ページの `platform.svg`（東急）と同じ配置を描く。
  - 自列車が手前か奥か: 表示ページと同じく、運用の進行方向（`leftOrRight`）と駅の開くドア（`doorSide`）が同じなら奥、違えば手前
  - 線路・ホーム・自列車・向かい側の列車の位置と描く順番は `platform.svg` と同じ。向かい側の列車が無いときは、ホームの向かい側の縁と線路を描かない（`platform.svg` と同じ）
  - 向かい側の列車は、`platform.svg` と同じ色（灰色）・ラインなしで、消失点を基準に縮小して描く
- 自列車: その駅の運用（駅の `operationId` の運用。無ければ新しい運用の初期値）の号車リスト・前方/後方オフセット・進行方向・「列車にラインを描画するか」で描く。ラインの色は表示ページと同じく、その駅に到着する区間の路線の色。「*」の号車は 7.75節と同じく強調の形で点滅させずに描き、号車番号は静止画の上に重ねて描く。自列車は操作できない
- 向かい側の列車の路線名: 表示ページの路線名ラベル（路線アイコン付き）は文字描画の部品が要るため、エディタでは向かい側の列車の上に路線名を文字だけで重ねて描く
- 静止画は横 1920 の座標系を画面の横幅に合わせて縮小し、縦は線路・ホーム・列車（向かい側を含む）の範囲を切り出す
- 駅を複数選択しているときは、ほかの項目と同じく最後に選んだ駅の静止画を描き、操作は選択中のすべての駅に反映する

**項目と操作**

| 項目・操作 | 動作 |
|---|---|
| 対面列車（選択リスト） | 向かい側の列車の路線を選ぶ。並びは「なし」→ その駅の乗換案内（`transfers`）の路線（並び順どおり。表示名は乗換路線の `line.name`）→ その他路線（路線一覧 `lineDict` の全路線。表示名は路線名）。乗換案内とその他路線は見出し（`optgroup`）で分ける。「なし」以外のときに向かい側の列車を描く |
| 対面列車両数（横方向のバーと「◀」「▶」ボタン。1〜30） | 向かい側の列車の両数（`otherCarNum`）。7.75節の両数と同じ形。「なし」のときは出さない。値が 0（これまでの初期値。自列車と同じ両数の意味）の駅は、自列車の両数として表示し、操作したときに値を書き込む |
| 向かい側の列車をドラッグ | 左右に動かす。自由な位置ではなく、**自列車の位置を基準にしたスロット**に収まる位置に止まる。スロットは自列車の1両ぶん（1両の長さ＋車両の間隔）で、自列車の左端がスロット 0。ドラッグ中もスロットの位置に吸い付いて動き、離したときに左端のスロット番号（`otherLeftSlotInd`）を書き込む。向かい側の列車が自列車と1両以上重なる範囲（`-(対面列車両数 - 1)` 〜 `自列車の両数 - 1`）に収める |

- ドラッグはポインタイベントで行う（マウス・タッチの両方）。向かい側の列車の上に、つかめることを示す操作バー（7.75節の中央の操作バーと同じ形）を描く
- 「乗換一覧行分割指定」の入力欄と「基本設定情報を反映」ボタンは、今のまま静止画の下に残す

#### 2. 対面列車の値（`otherLineInd`）

| 選んだもの | 保存する値 |
|---|---|
| なし | 空文字 |
| 乗換案内の路線 | `t` ＋ 乗換案内の番号（0始まり。例: `t2`） |
| その他路線 | 路線一覧のキー（これまでと同じ。例: `26`） |

- 乗換案内の番号の路線が無くなった（乗換案内を削除した）ときは「なし」と同じ扱い（向かい側の列車を描かない）。選択リストでは「なし」を選んだ状態で表示する

#### 3. 削除する項目・値

| 項目 | 変更 |
|---|---|
| スロット分割数（`slotNum`）・列車左端スロット（`leftSlotInd`） | 入力欄と値を削除する（型・初期値・駅の追加・駅プリセットからの追加・表示ページ）。スロットは常に自列車の1両ぶん、自列車の左端はスロット 0（前方オフセットの位置）とする。保存済みのデータに残っている値は読み込んでも使わない |
| ホーム向側列車の路線ID（文字入力）・接続路線を追加（選択リスト） | 「対面列車」選択リストに置き換える |
| 向側列車両数・向側列車左端スロット（文字入力） | 「対面列車両数」とドラッグに置き換える（値 `otherCarNum`・`otherLeftSlotInd` は残す） |

#### 4. 表示ページ（Controller）

`ProgressController._buildPlatformTrains` を次のように変える。

- スロットの長さ＝自列車の1両の長さ（スロット分割数＝自列車の両数）。自列車の左端＝前方オフセット
- スロットの左端の位置は `前方オフセット + スロット番号 × (1両の長さ + 車両の間隔)` とする（これまでは番号が 0 以外のとき車両の間隔 1 つ分ずれていた）
- 列車の全長は `1両の長さ × 両数 + 車両の間隔 × (両数 - 1)` とする（これまでは向かい側の列車の全長の間隔の数にスロット分割数を使っていた）
- 向かい側の列車の路線: `otherLineInd` が `t` ＋ 番号なら、その駅の乗換案内の路線（路線アイコンは乗換案内の `line.lineIconKey`、名前は `line.name`・`line.eng`。乗換一覧と同じ `_transferItemToDrawItem` で求める）。それ以外は路線一覧のキーとして扱う（これまでと同じ）。路線が見つからないときは向かい側の列車を描かない
- `drawParams.platform` の `slotNum`・`leftSlotInd` を削除する

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/PlatformEditor.tsx` | 新規。ホームの編集画面 |
| `app/modules/platformLayout.ts` | 新規。表示ページと同じ自列車・向かい側の列車の位置の計算（エディタの2つの編集画面で使う） |
| `app/components/StationParamSetter.tsx` | 「ホーム上案内」タブの向かい側の列車の項目・スロットの項目をホームの編集画面に置き換える |
| `app/type.ts`・`app/initSettingObject.tsx`・`app/components/StationList.tsx`・`app/components/StationPresetPopup.tsx` | `slotNum`・`leftSlotInd` を削除 |
| `app/globals.css` | ホームの編集画面のスタイル |
| `public/Controller/src/obj/ProgressController.js` | 上記 4 |
| `public/Controller/doc/settings.md` | 駅の項目の説明 |

### 7.77 用語の統一（路線記号・駅番号・路線アイコン・駅アイコン）

あいまいだった用語を、次の4つに統一する（定義は「1.1 用語」）。仕様書と画面の表示（ラベル・表の見出し・選択肢）をこれに合わせる。データの項目名（`symbol`・`number`・`numIcon`・`lineIconKey`・`numIconPresetKey` など）とソースコードのコメントは変えない。

| 用語 | 指すもの | 例 |
|---|---|---|
| 路線記号 | 駅ごとのアルファベット | `JA`・`A`・`TY` |
| 駅番号 | 駅ごとの数字 | `JK01` の `01` |
| 路線アイコン | 路線ごとのアイコン。一般的に路線記号を含む | 路線一覧の各路線のアイコン（`lineIconKey`） |
| 駅アイコン | 駅ごとのアイコン。一般的に路線記号と駅番号を含む | 駅の `numIcon`・`numIconNext` から作るアイコン |

これまでの「ナンバリング」は、指すものに合わせて「駅番号」か「駅アイコン」に言い換える。アイコンの形の選択（`N_*` のプリセット。これまでの「ナンバリング記号」）は「駅アイコンの種類」と呼ぶ。

#### 画面の表示の変更

| 画面 | これまで | これから | 指すもの |
|---|---|---|---|
| 駅基本設定 | 「路線記号」欄（枠の見出し） | 駅アイコン | `numIcon` の欄全体 |
| 駅基本設定 | 「路線記号２」欄（枠の見出し） | 駅アイコン２ | `numIconNext` の欄全体 |
| 駅基本設定（駅アイコン・駅アイコン２の中） | ナンバリング | 駅番号 | `number` |
| 駅基本設定（駅アイコン・駅アイコン２の中） | ナンバリング記号 | 駅アイコンの種類 | `manualPresetKey` |
| 駅基本設定（駅アイコン・駅アイコン２の中） | 路線記号・路線カラー | 変えない | `symbol`・`color` |
| 駅基本設定 | 上部ナンバリング表示形式 | 上部の駅アイコンの形式 | `headerNumberingType` |
| 駅基本設定 | 下部ナンバリング表示形式（選択肢「テキスト」「アイコン」） | 下部の駅番号の表示形式（選択肢「テキスト」「駅アイコン」） | `lineNumberType` |
| 駅基本設定の乗換路線の表 | 見出し「路線記号」 | 路線アイコン | `line.lineIconKey` |
| 駅基本設定の乗換路線の表 | 見出し「ナンバリング」 | 駅アイコン | `station` から作るアイコン |
| 乗換路線設定 | 路線記号（アイコンの並び） | 路線アイコン | `line.lineIconKey` |
| 乗換路線設定の「リストから追加」 | 見出し「路線記号」 | 路線アイコン | 路線の `lineIconKey` |
| 乗換駅設定 | ナンバリング記号 | 駅アイコンの種類 | `station.type` |
| 乗換駅設定 | ナンバリング | 駅番号 | `station.number` |
| 乗換駅設定 | 路線記号・路線カラー | 変えない | `station.symbol`・`station.color` |
| 詳細路線図表示 | 選択リスト「路線記号を追加」 | 路線アイコンを追加 | 乗換案内の文に `:アイコンキー:` を入れる |
| 駅一覧 | 見出し「ナンバリング」 | 駅アイコン | 駅アイコン・駅アイコン２ |
| 駅一覧 | 「ナンバリング連番入力」ボタン・ポップアップの見出し | 駅番号連番入力 | 駅番号を連番で入れる |
| 路線一覧 | 見出し「路線記号」 | 路線アイコン | `lineIconKey` |
| 路線設定・路線追加 | 路線記号（アイコンのプレビューと「新規追加」「リストから選択」） | 路線アイコン | `lineIconKey` |
| 路線設定・路線追加 | 路線記号（文字入力） | 変えない | `symbol` |
| 路線設定・路線追加 | ナンバリング記号 | 駅アイコンの種類 | `numIconPresetKey` |
| 路線の吹き出し | 路線記号 | 路線アイコン | `lineIconKey` |
| 路線の吹き出し | ナンバリングフォーマット | 駅アイコンの種類 | `numIconPresetKey` |
| 運用設定（行先） | 行き先ナンバリング | 行先の駅番号（路線記号と駅番号。例: `TY21`） | `destinationNum` |
| 運用設定（行先） | 行先ナンバリング記号 | 行先の駅アイコンの種類 | `destinationNumIconKey` |
| 運用設定（行先） | 列車路線記号・列車路線記号（色） | 変えない | `lineLogo`・`lineColor`（文字の路線記号とその色） |
| 運用の吹き出し | 行先番号 | 行先の駅アイコン | `destinationNum` から作るアイコン |
| アイコン | アイコンの路線記号 | 変えない | プリセットのアイコンに入れる路線記号 |

#### 仕様書の変更

- 「1. 概要」の後に「1.1 用語」を設け、上の4つの用語を定義する
- 仕様書の全体で、「路線記号」「ナンバリング」「番号」「アイコン」などを、指すものに合わせて上の用語に言い換える（これまでの節の画面のラベル名も、今の画面の表示に合わせて書き換える）。データの項目名・ファイル名・関数名は変えない

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `spec.md` | 用語の定義と全体の言い換え |
| `app/components/StationParamSetter.tsx`・`StationList.tsx`・`LineList.tsx`・`LineAddPopup.tsx`・`LineInfoBalloon.tsx`・`OperationFields.tsx`・`OperationInfoBalloon.tsx` | 画面の表示（上の表） |

### 7.78 路線アイコン・駅アイコンの種類を画像付きの一覧のポップアップで選ぶ

路線アイコンの種類（`I_*` のプリセット）と駅アイコンの種類（`N_*` のプリセット）の選択を、選択リスト（`<select>`）からポップアップに変える。ポップアップでは大項目をタブで選び、その中の一覧をスクロールしてクリックで選ぶ。

#### 対象の選択欄

| 画面 | 欄 | 選ぶもの | 補足 |
|---|---|---|---|
| アイコン一覧 | プリセットから登録 | 路線アイコンの種類 | 空のときは「アイコン追加」を押せない |
| アイコン新規追加（路線設定・路線追加・乗換路線設定から開く） | プリセットから登録 | 路線アイコンの種類 | 空のときは「アイコン追加」を押せない |
| 路線設定 | 駅アイコンの種類 | 駅アイコンの種類 | 今の「（なし）」は「空」になる |
| 路線追加 | 駅アイコンの種類 | 駅アイコンの種類 | 今の「（なし）」は「空」になる |
| 駅基本設定（駅アイコン・駅アイコン２） | 駅アイコンの種類 | 駅アイコンの種類 | 「所属路線の設定を使う」がオンのときは押せない（今と同じ） |
| 乗換駅設定 | 駅アイコンの種類 | 駅アイコンの種類 | |
| 運用設定（行先） | 行先の駅アイコンの種類 | 駅アイコンの種類 | 「行先を自動で設定する」で灰色になるのは今と同じ |

#### 選択欄の見た目

- 選択リストの代わりに、今選んでいる種類の画像（初期値で描いたもの、高さ 30px 程度）と種類名を並べたボタンを置く。押すとポップアップが開く
- 何も選んでいないとき（空。値は `""`）は「（空）」と表示する

#### ポップアップ

- 見出しは「路線アイコンの種類」または「駅アイコンの種類」。右上に「×」（閉じる）
- 上部に大項目のタブを並べる。開いたときは今選んでいる種類の大項目のタブを表示する（何も選んでいないときは先頭のタブ）
- タブの下に一覧を置き、一覧だけを縦にスクロールする（ポップアップの高さは画面に収める）
- 一覧の1行は次の3つを横に並べる。スマホの幅でも1行に収める
  1. 種類の画像：プリセットの初期値（下記）で描いたもの。高さ 48px 程度
  2. 種類名（「JR東日本」など。今の選択リストの表示名と同じ）
  3. 表現できる要素：「路線記号」「駅番号」「路線カラー」の3つの札を並べ、プリセットが表現できるものは色付き、できないものは薄い灰色で表示する（路線アイコンには駅番号がないので「路線記号」「路線カラー」の2つ）
- 今選んでいる行は背景色を変える。行をクリックするとその種類を選び、ポップアップを閉じる
- すべての欄で、一覧の下に「空にする」ボタンを置く。押すと種類を空（`""`）にしてポップアップを閉じる
- 駅アイコンの種類が空の駅・乗換駅・行先では、駅アイコンを描かない（エディタ・LCD表示とも、エラーを出さずに何も描かない）
- ポップアップの外側をクリックしても閉じる。ほかのポップアップ（路線追加・アイコン新規追加など）の上に開いたときも最前面に表示する

#### 大項目と並び順

大項目の中の並び順は、今の選択リストの順（7.41節）と同じにする。

| 選ぶもの | 大項目（タブ） | 種類 |
|---|---|---|
| 路線アイコン | JR・新幹線 | JR東日本・JR西日本・JR東海 |
| 路線アイコン | 私鉄 | 東急 |
| 路線アイコン | 地下鉄 | 東京地下鉄 |
| 路線アイコン | 汎用 | 単色・地上路線汎用１・地上路線汎用２・地下路線汎用 |
| 駅アイコン | JR | JR東日本・JR西日本・JR東海・JR北海道・JR四国・JR九州・札幌駅 |
| 駅アイコン | 私鉄 | 東急 |
| 駅アイコン | 地下鉄 | 東京地下鉄 |
| 駅アイコン | 汎用 | 丸形汎用 |

- 札幌駅（`N_sapporo`）はJR北海道の札幌駅用のため「JR」に入れる
- 大項目は `app/modules/presetIndex.ts` の `iconIndexes`・`numberIndexes` の各項目に `category` として持たせる。種類を増やすときはここに大項目も書く

#### 表現できる要素

プリセットの SVG の要素の id から自動で判定する（`symbolArea` があれば路線記号、`numberArea` があれば駅番号、`lineColor` があれば路線カラー）。コメントアウトされた要素は数えない。

| 種類 | 路線記号 | 駅番号 | 路線カラー |
|---|---|---|---|
| 路線アイコン JR東日本・JR西日本・JR東海・東京地下鉄・東急 | ○ | — | ○ |
| 路線アイコン 単色 | — | — | ○ |
| 路線アイコン 地上路線汎用１・２、地下路線汎用 | — | — | — |
| 駅アイコン 札幌駅 | — | ○ | — |
| 駅アイコン それ以外 | ○ | ○ | ○ |

#### プリセットの初期値（`<data>` 要素）

各プリセットの SVG に、一覧の画像を描くための初期値を `<data>` 要素の属性として持たせる。

```xml
<data id="defaultValue" symbol="JY" number="01" color="#80c241" />
```

- 属性は `symbol`（路線記号）・`number`（駅番号）・`color`（路線カラー）。表現できない要素の属性は書かない。初期値のないプリセット（地上路線汎用など）には `<data>` を置かない
- `assets/iconPresets/`（エディタ用）と `public/iconPresets/`（LCD表示用）の両方に書き、`node scripts/generateIconPresetTexts.js` で `src/generated/iconPresetTexts.ts` を作り直す
- エディタでアイコンを描くとき（`createIconFromPreset.client.ts`）は `<data>` 要素を描画に含めない。LCD表示の描画（`NumIconDrawer`・`IconDrawer`）でも同じく含めない
- 初期値は次のとおりにする（実在の路線記号・駅番号・路線カラー）

| プリセット | 路線記号 | 駅番号 | 路線カラー | 例にした駅・路線 |
|---|---|---|---|---|
| `I_JR_east` | JY | | `#80c241` | 山手線 |
| `I_JR_west` | A | | `#0072bc` | JR京都線 |
| `I_JR_central` | CA | | `#f0862b` | 東海道線 |
| `I_tokyo_subway` | G | | `#f39700` | 銀座線 |
| `I_tokyu` | TY | | `#da0442` | 東横線 |
| `I_mono_color` | | | `#0079c2` | — |
| `N_JR_east` | JY | 01 | `#80c241` | 東京（山手線） |
| `N_JR_west` | A | 47 | `#0072bc` | 大阪（JR京都線） |
| `N_JR_central` | CA | 68 | `#f0862b` | 名古屋（東海道線） |
| `N_JR_hokkaido` | S | 15 | `#f6a71a` | 小樽（函館線） |
| `N_JR_shikoku` | Y | 00 | `#e60012` | 高松（予讃線） |
| `N_JR_kyusyu` | JA | 00 | `#e60012` | 博多（鹿児島線） |
| `N_sapporo` | | 01 | | 札幌 |
| `N_tokyo_subway` | G | 09 | `#f39700` | 銀座（銀座線） |
| `N_tokyu` | TY | 01 | `#da0442` | 渋谷（東横線） |
| `N_round_normal` | A | 01 | `#0079c2` | — |

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `app/components/PresetPickerPopup.tsx` | 新規。種類を選ぶポップアップ（タブ・一覧・「空にする」） |
| `app/components/PresetPickerButton.tsx` | 新規。選択欄のボタン（今の種類の画像と名前）。押すとポップアップを開く |
| `app/modules/presetIndex.ts` | 各項目に `category` を追加。大項目の一覧（タブの順）を定義 |
| `app/modules/presetInfo.client.ts` | 新規。プリセットの SVG から初期値（`<data>`）と表現できる要素を読み取る |
| `app/modules/createIconFromPreset.client.ts` | `<data>` 要素を描画に含めない。種類が空のときはエラーを出さずに何も描かない |
| `public/Drawer/src/utility/NumIconDrawer.js`・`IconDrawer.js` | `<data>` 要素を描画に含めない。種類が空のときはエラーを出さずに何も描かない |
| `assets/iconPresets/*.svg`・`public/iconPresets/*.svg` | `<data>` 要素を追加 |
| `src/generated/iconPresetTexts.ts` | 作り直す |
| `app/components/IconList.tsx`・`IconNewPopup.tsx`・`LineList.tsx`・`LineAddPopup.tsx`・`StationParamSetter.tsx`・`OperationFields.tsx` | 選択リストをボタンとポップアップに置き換える |
| `app/globals.css` | ボタン・ポップアップ・一覧・札の見た目、最前面の重なり順 |

### 7.79 新幹線の路線アイコンのプリセット

新幹線の路線アイコンのプリセットを3つ追加する。路線記号・路線カラーを入れる欄はなく、絵柄と色は固定（7.78節の「表現できる要素」はどれもなし。初期値の `<data>` も置かない）。

| キー | 表示名 | 絵柄 |
|---|---|---|
| `I_shinkansen-front1` | 新幹線1 | 正面から見た新幹線（青地） |
| `I_shinkansen-front2` | 新幹線2 | 正面から見た新幹線（緑地） |
| `I_shinkansen-side` | 新幹線3 | 横から見た新幹線（紺地） |

- SVG は `public/iconPresets/`（LCD表示用。作成いただいたもの）に置いてあるものを `assets/iconPresets/`（エディタ用）に複製し、`node scripts/generateIconPresetTexts.js` で `src/generated/iconPresetTexts.ts` を作り直す
- 路線アイコンの種類のポップアップ（7.78節）では大項目「汎用」の末尾（地下路線汎用の後ろ）に置く
- 路線アイコンの大項目「JR・新幹線」を「JR」に改名する。大項目は「JR」「私鉄」「地下鉄」「汎用」の順になる

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `assets/iconPresets/I_shinkansen-front1.svg`・`I_shinkansen-front2.svg`・`I_shinkansen-side.svg` | 新規（`public/iconPresets/` から複製） |
| `public/iconPresets/I_shinkansen-front1.svg`・`I_shinkansen-front2.svg`・`I_shinkansen-side.svg` | 新規（作成いただいたもの） |
| `src/generated/iconPresetTexts.ts` | 作り直す |
| `app/modules/presetIndex.ts` | `iconIndexes` の汎用の末尾に3つを追加、`iconCategories` の「JR・新幹線」を「JR」に改名 |

### 7.80 開発サーバーに LAN 内の端末から接続できるようにする

**問題**: `npm run dev` で立てたサーバーに LAN 内の別の端末から `http://[このPCのIP]:3000` で接続すると、最初の画面は出るがボタンなどの操作が一切効かない。

**原因**: Next.js 16 の開発サーバーは、`localhost` 以外から開いた画面による開発用の内部通信（`/_next/` 以下。画面の更新を受け取る WebSocket `/_next/webpack-hmr` など）を初期設定で拒否する。この通信が拒否されると React が動き出さず、サーバーが作った最初の HTML が表示されるだけになる。許可する接続元は `next.config.mjs` の `allowedDevOrigins` で指定する。

**対応**: `next.config.mjs` の `allowedDevOrigins` に次の2種類を指定する。どちらも、ブラウザのアドレス欄に入れる「このPCのアドレス」であり、接続してくる端末のアドレスではない。

| 指定するもの | 内容 | ねらい |
|---|---|---|
| プライベートIPの範囲 | `192.168.*.*`・`10.*.*.*`・`172.16.*.*`〜`172.31.*.*` | このPCのIPが変わっても、設定を書き換えずに接続できる |
| このPCが今持っているアドレス | 起動時に `os.networkInterfaces()` で調べた IPv4 アドレス（自分自身を指す `127.0.0.1` などは除く）と、PC名（`os.hostname()`） | プライベートIPの範囲に入らないアドレス（VPN など）や PC名でも接続できる |

- 「このPCが今持っているアドレス」は開発サーバーの起動時に調べる。起動後に変わった場合は、開発サーバーを再起動すると反映される（プライベートIPの範囲内での変更なら再起動も不要）
- すべてのアドレスを許可する指定（`*.*.*.*`）にはしない。この書き方は IP だけでなく `a.b.c.d` の形のドメイン名（例: `www.example.co.jp`）にも一致するため、開発サーバーの起動中にそのようなサイトを開くと、そのサイトから開発用の通信（ソースコードを含む）を読まれるおそれがある
- プライベートIPの範囲を許可しても、危険は増えない。この制限は「ブラウザで開いた別のサイトから開発サーバーを読まれる」ことを防ぐもので、同じ LAN 内の端末はもともと開発サーバーに直接接続できるため
- 本番（`npm run build` → `npm run start`）にはこの制限がなく、`allowedDevOrigins` も使われない。LAN の IP で開いてもボタンが動くことを確認済みで、本番側の変更はない

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `next.config.mjs` | `allowedDevOrigins` を追加（プライベートIPの範囲と、起動時に調べたこのPCのアドレス・PC名） |

### 7.81 LCD表示の文字幅計測の使い回し

**問題**: LCD表示（`display.html`）で、ページの切り替えや駅・位置の切り替えのたびに再描画がカクつく。

**原因**: 文字の幅を測る `TextDrawer.getTextWidth` が、呼ばれるたびに計測用の `canvas` を新しく作っている。1回の再描画でこれが 200〜500 回呼ばれ、再描画にかかる JS の時間の半分以上を占めている（23駅のサンプル設定での実測: 再描画1回あたり 約45ms → 計測を使い回すと 約14ms）。

**対応**: `TextDrawer` の中だけを変える。`getTextWidth` の引数・返り値、文字の配置・圧縮の計算、描画の組み立て（`Drawer`・各 `*Obj`）は変えない。

1. **計測用の `canvas` を使い回す**: `TextDrawer` が計測用の `canvas`（と 2D コンテキスト）を1つだけ持ち、`getTextWidth` はそれを使う
2. **計測結果を覚えておく**: 「フォントの指定（太さ・大きさ・フォント名）＋文字列」ごとに、`measureText` の結果（文字間隔を足す前の幅）を覚えておき、同じものは測り直さない。文字間隔（`letterSpacing`）の加算は今までどおり毎回行う
3. **フォントの読み込みが終わったら、覚えた結果を捨てる**: Web フォントは文字の範囲ごとに分けて読み込まれるため、初めて出る文字では、フォントが届く前に代わりのフォントで幅を測ることがある。今は次の再描画で測り直されて直るので、同じ動きを保つために、フォントの読み込み完了（`document.fonts` の `loadingdone`）のたびに覚えた結果をすべて捨てる

- 覚えておく件数が増えすぎないよう、上限（5000件）を超えたらすべて捨てて覚え直す
- 対象は LCD表示・デバッグ画面が使う `public/Drawer/src/utility/TextDrawer.js` のみ。旧表示用の `public/jsMojules/utilClass/TextDrawer.js` は変えない
- `measureCapHeightRatio`（文字の高さの比率の計測）は、すでにフォントごとに結果を覚えているため変えない

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/src/utility/TextDrawer.js` | `getTextWidth` で計測用の `canvas` を使い回し、計測結果を覚えておく。フォントの読み込み完了時に覚えた結果を捨てる |

### 7.82 LCD表示の textBox で、サイズの試算中は文字・アイコンの要素を作らない

**問題**: 乗換路線が多い駅（1駅に 6〜8 路線）があると、LCD表示（`display.html`）の再描画が特に重くなる。

**原因**: `TextBoxObj`（`lcdParts="textBox"`）は、サイズを決めるたびに文字・アイコンの SVG 要素を作り直している。

- 生成時（自然サイズの確定）、`setSize`（親の `ArrangeObj` などによる配置の試算。入れ子と列そろえで何度も呼ばれる）、`getElement`（出力）のそれぞれで `_render` を呼び、毎回 `TextDrawer.create` で要素を作る。出力に使われるのは最後の1回だけで、それ以外は幅を知るためだけに作って捨てている
- 乗換路線が約 8 個ある駅の `transfers.svg` での実測（再描画1回）: 画面に出る文字の要素 42 個に対して 936 回、路線アイコン 8 個に対して 288 回作っている。`defaultLineSVG.svg` でも文字 854 回・アイコン 330 回
- 再描画1回あたりの JS の時間は、乗換路線が多いと `transfers.svg` で 約4ms → 約14ms、`defaultLineSVG.svg` で 約14ms → 約25ms に増える（PC での実測）

**対応**: 「幅を求める」と「要素を作る」を分ける。試算中は幅の計算だけを行い、要素を作るのは出力時（`getElement`）の1回だけにする。

幅はもともと要素からではなく、`getTextWidth`（計測用 `canvas` の `measureText`。7.81節で結果を使い回す）と数値の計算だけで求めている。要素を作らなくても同じ値が得られる。

1. **`TextDrawer` に、幅だけを返す関数 `measure(text, params)` を足す**
   - 引数は `create` にパラメータオブジェクトを渡すときと同じ（`x`・`y`・`width`・`height`・`styleJson`・`lang`・`axis`・`spacing`・`base`・`textHeightRatio`）
   - 返り値は `create` と同じ規則で、`element` を含まないもの
     - 通常の文字: `{ width }`（領域より長ければ領域の幅）
     - アイコン付きの文字（`:` を含む）: `{ width }`（各ユニットの幅と間隔の合計）。`:` の数が合わない、または中身が空のときは `create` と同じく `null`
     - 縦書き（`axis="vertical"`）: `{}`（`create` も幅を返さない）
   - `create` と `measure` で計算がずれないよう、幅の計算（通常の文字の幅、アイコン付きの文字の各ユニットの幅と間隔）は共通の内部関数にまとめ、両方から使う。計算式そのものは変えない
2. **`TextBoxObj` は、試算中は `measure` だけを使う**（`lcd-flex` が有効な textBox。既定で有効）
   - 生成時: `measure` で自然サイズを確定する（要素は作らない）
   - `setSize`: `measure` で実際の幅を求めて返す（要素は作らない）
   - `getElement`: 確定したサイズで `create` を1回だけ呼び、要素を作る（今までどおり）
3. **`lcd-flex="false"` の textBox は今までどおり**: 生成時に1回だけ要素を作り、`setSize` では比率を保った縮小率だけを計算する。もともと作り直しをしておらず、生成直後の要素に影（`shadowId`）を適用する処理もあるため変えない

- 変えないもの: `ArrangeObj`・`SlotObj`・`GroupObj` などの配置の計算、試算の回数と順序、幅の計算式、`create` の引数・返り値、最終的に出力される文字・アイコンの要素
- 出力される SVG の違い: `lcd-flex` が有効な textBox のプリセット型アイコンが影（`shadowId`）の対象になっているとき、今は捨てられる側の要素にだけ影の色が計算され、どこからも参照されないグラデーションの定義（`_mulShadow_〜`）が `defs` に残っている。変更後はこの使われない定義が作られなくなり、あわせて `_mulShadow_〜` の連番がずれることがある。画面の見た目は変わらない
- 対象は `public/Drawer/src/` 配下のみ。`TextBlockObj`（`lcdParts="text"`）・乗換ウィジェット・番号アイコンなど、ほかの `TextDrawer.create` の呼び出しは変えない

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/src/utility/TextDrawer.js` | 幅だけを返す `measure` を追加。`createByArea`・`createIconTextByArea` の幅の計算を内部関数にまとめ、`create` 側と `measure` 側の両方から使う |
| `public/Drawer/src/objects/TextBoxObj.js` | `lcd-flex` が有効なとき、生成時と `setSize` では `measure` で幅だけを求め、要素は `getElement` で1回だけ作る |

### 7.83 路線図の線の外枠を区間の路線色を暗くした色にし、繋ぎ目のでっぱりをなくす

LCD の路線図（詳細路線図 `defaultLineSVG.svg`・全体路線図 `overLineSVG.svg`）の線（路線ベース）の外枠について、次の2点を変える。テンプレート SVG だけの変更で、`Drawer`・`Controller` のコードと描画データ（`drawParams`）は変えない。

#### 1. 外枠の色

**これまで**: 線全体に掛けた `outline` フィルターが、線の形を 2 だけ太らせて黒で塗っていた。外枠はどの区間でも黒だった。

**これから**: 外枠は、その場所の線の色を暗くした色にする。区間ごとに路線色が違えば、外枠も区間ごとに変わる（通過済みのグレーの区間は暗いグレー）。

- 路線図の線専用のフィルター `lineOutline` を、`defaultLineSVG.svg`・`overLineSVG.svg` の `<defs>` に追加する

  ```xml
  <filter id="lineOutline" color-interpolation-filters="sRGB">
      <feMorphology in="SourceGraphic" operator="dilate" radius="2" result="DILATED" />
      <feColorMatrix in="DILATED" type="matrix" values="0.5 0 0 0 0  0 0.5 0 0 0  0 0 0.5 0 0  0 0 0 1 0" result="OUTLINE" />
      <feMerge>
          <feMergeNode in="OUTLINE" />
          <feMergeNode in="SourceGraphic" />
      </feMerge>
  </filter>
  ```

  - 線を色ごと 2 だけ太らせ（`feMorphology`）、明るさを 0.5 倍にして（`feColorMatrix`）、その上に元の線を重ねる。外枠の太さはこれまでと同じ 2
  - 暗さは `feColorMatrix` の `0.5`（3か所）で決める。小さくするほど暗くなる
  - 線には立体感のグラデーション（`mulShadow`）が掛かっているため、外枠も上側がやや明るく、下側がやや暗くなる
- 路線ベースの `arrange`（右向き・左向きの2つ）の `filter` を `url(#outline)` から `url(#lineOutline)` に変える
- 既存の `outline` フィルター（黒の外枠）は変えない。ヘッダーと各ページに同じ ID の定義があり、`Drawer` は先に出たヘッダー側の定義だけを使う（`_collectDefs`）。種別変更ページ（`trainTypeChange.svg`）がこの黒の外枠を使っているため、別の ID にして影響が出ないようにする
- **「(分)」「(min)」の文字にはフィルターを掛けない**: 詳細路線図の前方端にある「(分)」「(min)」の textBox（右向き・左向きで計4つ）に `lcd-noFilter="true"` を付ける。これまではこの文字にも黒の外枠が付いていたが、意図した表示ではなかった。全体路線図の「(分)」「(min)」にはすでに付いている

#### 2. 区間の繋ぎ目のでっぱり

**問題**: 区間の繋ぎ目（駅の位置と駅間の中央。詳細路線図では 105 ごと）で、線の上下の外枠が濃く出っ張って見える。

**原因**: 区間の長方形は、隙間が出ないよう隣と 2 ずつ重ねてある（例: `x="-1" width="107"` と `x="104" width="107"`）。線の上下の端は画面の画素の途中に来るため半透明にぼかされ、重なった部分だけぼかしが二重になって濃くなる。外枠フィルターはその濃さをそのまま太らせるので、繋ぎ目だけ外枠が濃くなる（実測: 線の下側の外枠の一番外の行で、不透明度が通常 90 に対し繋ぎ目は 141。最大 255）。

**対応**: 路線ベースの中の長方形（`<rect lcdParts="static">`）に `shape-rendering="crispEdges"` を付け、端をぼかさずに描く。重なっていても濃さが変わらなくなる。

| 対象 | 付ける | 理由 |
|---|---|---|
| 区間の長方形（`$section.type == 0` の2つ） | ○ | 繋ぎ目の原因 |
| 両端の長方形（「続く(端に届く)」の `rect`） | ○ | 隣の区間と重なる長方形のため |
| 両端の丸い部品・矢印（`path`・`polygon`） | × | 曲線・斜めの線がギザギザになるため |
| 省略記号（はしょり。`$section.type == 1` の `path`） | × | 同上 |
| 両端の影（`lcd-noFilter="true"` のグラデーションの `rect`） | × | フィルターの外にあり、外枠に関係しないため |

- 長方形の上下の端が画素に揃えられるため、線の位置が最大で半画素ほど動く
- 丸い部品・矢印・省略記号と隣の長方形との繋ぎ目には、ごく小さな段差が残ることがある

#### 変更するファイル

| ファイル | 変更内容 |
|---|---|
| `public/Drawer/pageInput/tokyu/body/defaultLineSVG.svg` | `lineOutline` フィルターを追加し、路線ベースの `arrange` の `filter` を差し替える。長方形に `shape-rendering="crispEdges"` を付ける。「(分)」「(min)」に `lcd-noFilter="true"` を付ける |
| `public/Drawer/pageInput/tokyu/body/overLineSVG.svg` | `lineOutline` フィルターを追加し、路線ベースの `arrange` の `filter` を差し替える。長方形に `shape-rendering="crispEdges"` を付ける |
| `public/Drawer/pageInput/JR_central/body/defaultLineSVG.svg`・`overLineSVG.svg` | 東急のテンプレートと同じ変更をする（作業中のレイアウト。現時点で路線ベースの記述は東急と同じ） |

---

### 7.84 JR東海の表示タイプを追加し、文字送り（言語切替アニメーション）を表示タイプごとのファイルで決める

実物の動画（`refdata/jrc.mp4`）をもとに、JR東海の LCD を表示できるようにする。今回 JR東海の形にするのはヘッダーだけで、ボディ（路線図・乗換案内など）は東急と同じ内容のテンプレートを使う。

#### 1. 表示タイプ `JR_central`

| 場所 | 変更 |
|---|---|
| 運用設定の「表示タイプ」セレクト（7.52節） | 選択肢に「JR東海」（`JR_central`）を追加する |
| `display.html` の `SUPPORTED_DISPLAY_TYPES` | `'JR_central'` を追加する |
| `display.html` の `LAYOUT_IMAGE_SIZE` | `JR_central: { width: 1920, height: 1080 }` を追加する |
| `public/Drawer/pageInput/JR_central/header/headerSVG.svg` | JR東海のヘッダー（下の 2.） |
| `public/Drawer/pageInput/JR_central/body/*.svg` | 東急のボディと同じ内容のまま使う |

描画に使うレイアウトの決め方（駅一覧の最初の駅の運用の表示タイプ）は 7.52節のまま変えない。

#### 2. JR東海のヘッダーテンプレート

東急の `headerSVG.svg` と同じ構造（グループの入れ子・パーツの種類・`isDraw` / `visible` の条件・参照する描画データ）のまま、要素の位置・大きさ・色と固定要素だけを変える。座標は 1920×1080、ヘッダーは東急と同じ y=0〜350 に収める。

> 上端の帯・種別の箱・号車の箱・文字の色と、「長時間停車中でない」状態の配置は、7.89節で実物の「ただいま」表示に合わせて変更した。

**固定要素**

| 要素 | 内容 |
|---|---|
| 背景 | 白に近い淡い青のグラデーション（東急の黒い背景・金属風の枠のグラデーションは使わない） |
| 上端の線 | 赤の細い帯（y=0〜約20） |
| 下端の線 | **路線色**の帯（y=約326〜340）。色は `whole.lineColor`（下の「描画データ」） |
| 種別の箱 | 角丸の長方形 1 枚（`whole.trainTypeBackColor`）。東急の縁取り・乗算グラデーションの長方形は削除する |
| 号車の箱 | 灰色の角丸の長方形 1 枚。縁取りの長方形は削除する |

**配置**（動画に写っている「長時間停車中」の状態。x, y は左上のおよその位置）

| パーツ | 位置 | 見た目 |
|---|---|---|
| 種別 | 左上（x=22, y=22, 幅368, 高さ106） | 白文字・太字 |
| 種別補足 | 種別の箱の下（x=24, y=134, 幅364, 高さ40。上段の行先と重ならないよう、東急と同じく箱の下に置く） | 濃い灰色の文字 |
| 号車の数字 | 右上（x=1793, y=22, 幅110, 高さ103） | 白文字 |
| 「号車」 | 号車の箱の下 | 灰色の小さい文字 |
| 「Car No.」 | 号車の箱の左 | 灰色の小さい文字 |
| 行先名（漢字・かな） | 中央（x=380〜1490, y=130〜315） | 濃い灰色・太字・中央揃え |
| 行先名（英語） | 「Bound for」の右から（x=375〜1490） | 濃い灰色・太字・左揃え |
| 「Bound for」 | 左（x=22〜365, y=215〜300） | 濃い灰色・太字 |
| 「行」「ゆき」 | 右下（x=1733〜1898, y=222〜310） | 灰色・太字 |
| ナンバリング | 行先名の右（x=1527, y=138, 幅173, 高さ173） | 東急と同じ部品 |
| 経由・方面（`viaText`） | 上段の中央（x=420〜1560, y=30〜110） | 濃い灰色の小さい文字 |

- 東急では「ゆき」が漢字・かな共通の 1 要素だが、JR東海は漢字のとき「行」、かなのとき「ゆき」と表示するため、textBox を 2 つに分ける（固定文字の要素の追加）
- 「長時間停車中でない」状態の上段の行先（並べて配置するグループ）は、行先名が漢字・かな共通で漢字のため「行」だけにする（並べる要素は非表示でも場所を取るので、2 つに分けない）
- 東急の「for」は「Bound for」にする
- 走行中など「長時間停車中でない」状態は動画に写っていないため、同じ見た目の規則で配置する: 上段の中央に行先（「〇〇 行 / ゆき」「Bound for 〇〇」）、左に「つぎは」「まもなく」「ただいま」「Next」など、中央に駅名、右にナンバリング
- 中国語・韓国語の要素は東急と同じく残す（位置は日本語・英語の同じ役割の要素に合わせる）
- 文字のフォントは東急と同じ指定（日本語 `BIZ UDGothic`、英語 `sans-serif`）
- くるくる（`kuru`）の基準位置: 発生は文字の箱の上端、消失はヘッダー下端の路線色の線の上端（`lcd-kuruTop` / `lcd-kuruBottom` で指定）

**描画データ**

`whole.lineColor`（文字列）を追加する。ヘッダーに表示する駅へ向かう区間の路線の色（`ProgressController._arrivingLineColor(displayStation)`。ホーム案内の `train.lineColor` と同じ値）。路線が決まらないときは空文字で、テンプレートに書いた色のまま表示する。東急のヘッダーでは使わない。

#### 3. 文字送りの設定ファイル

表示タイプごとに、文字送りの順番・時間・種類をまとめたファイルを置く。

- 場所: `public/Drawer/pageInput/[表示タイプ]/langAnim.json`（`tokyu` と `JR_central` の 2 つ）

```json
{
  "langIdList": [
    { "langId": 0, "displayTime": 3470, "transTime": 530, "gapTime": 0 }
  ],
  "animTypes": {
    "kuru": {
      "kind": "kuru",
      "in":  { "delay": 0, "duration": 530, "easing": "ease-in-out" },
      "out": { "delay": 0, "duration": 400, "easing": "linear" }
    }
  }
}
```

| 項目 | 内容 |
|---|---|
| `langIdList` | 言語の順番と時間。`dispConfig.langIdList`（`langIdEntryType[]`）と同じ形 |
| `animTypes` | 省略可。アニメーション種別（テンプレートの `lcd-animType` の値）ごとの動き。キーが種別の名前 |
| `animTypes[名前].kind` | 動きの種類。`"kuru"`（縦に伸び縮み＋不透明度）か `"fade"`（不透明度） |
| `animTypes[名前].in` / `.out` | 発生 / 消失。`delay`: 言語切替の開始から動き始めるまでの時間(ms)、`duration`: 動く時間(ms)、`easing`: CSS の `animation-timing-function` の値 |

**使われ方**

1. **エディタ**: 運用設定の編集フォームで「表示タイプ」を変えたとき、変えた先の表示タイプの `langAnim.json` を読み、`dispConfig.langIdList` をその `langIdList` で置き換える（「ページ・言語」の言語の表がその内容になる。その後に手で変えてもよい）。読めなかったときは置き換えない。「運用追加」ポップアップでは置き換えない
2. **LCD表示**（`display.html`）: 描画に使うレイアウトの表示タイプの `langAnim.json` を読み、`animTypes` を `Drawer` に渡す。言語の順番・表示時間はこれまでどおり `dispConfig.langIdList` を使う

**アニメーションの決め方**（`LcdPartsObj._applyVisibleAnim` → `LcdAnimator`）

- 要素の `lcd-animType` の名前が `animTypes` にあれば、その `kind` の動きを `in` / `out` の `delay`・`duration`・`easing` で行う
- 無ければこれまでどおり（7.3節「テキスト遷移アニメーション」）: `kuru` / `fade` / `nothing` を、言語ごとの `transTime`・`gapTime` で行う（消失はすぐ開始、発生は `gapTime` 後に開始、どちらも `transTime`・一定速度）
- 言語の 1 周期（`displayTime` + `transTime` + `gapTime`）の数え方は変えない

**東急**（`tokyu/langAnim.json`）: 現状どおり。`langIdList` は設定の初期値（`initSettingObject`）と同じ 5 言語、`animTypes` は書かない。

| langId | displayTime | transTime | gapTime |
|---|---|---|---|
| 0（漢字） | 4000 | 400 | 100 |
| 1（かな） | 1500 | 400 | 100 |
| 2（英語） | 4000 | 400 | 100 |
| 3（中国語） | 1500 | 400 | 100 |
| 4（韓国語） | 1500 | 400 | 100 |

**JR東海**（`JR_central/langAnim.json`）: 動画の実測値（誤差 ±約30ms）。順番は 漢字 → かな → 英語、切替の間隔はどれも 4.0 秒（`displayTime` 3470 + `transTime` 530 + `gapTime` 0）。

| 種別の名前 | kind | 使う要素 | 発生（delay / duration / easing） | 消失（delay / duration / easing） |
|---|---|---|---|---|
| `kuru` | kuru | 行先名・駅名 | 0 / 530 / ease-in-out | 0 / 400 / linear |
| `fade` | fade | 種別・種別補足・そのほか下の 3 つ以外 | 100 / 280 / linear | 100 / 280 / linear |
| `fadeLabel` | fade | 「Bound for」「つぎは」「Next」など左の文字、上段の行先 | 100 / 130 / linear | 400 / 130 / linear |
| `fadeSuffix` | fade | 「行」「ゆき」 | 170 / 230 / linear | 300 / 170 / linear |
| `fadeCar` | fade | 「号車」「Car No.」 | 200 / 130 / linear | 200 / 130 / linear |

- 「行」→「ゆき」は実測では同時に約 270ms かけて入れ替わるが、発生・消失を言語の組み合わせで分けないため、上の 1 組の値で近似する。「号車」⇔「Car No.」も 2 回の実測の中間の値にしている
- 動画で測れたのは「長時間停車中」の状態だけ。「つぎは」「Next」などは「Bound for」と同じ値、駅名は行先名と同じ値にする

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `public/Drawer/pageInput/JR_central/header/headerSVG.svg` | JR東海のヘッダーにする |
| `public/Drawer/pageInput/tokyu/langAnim.json`・`JR_central/langAnim.json` | 新規 |
| `public/display.html` | 表示タイプ `JR_central` の追加、`langAnim.json` の読み込み |
| `public/LcdSimulator/src/LcdSimulator.js`・`public/Drawer/src/main/Drawer.js` | `animTypes` を受け取って保持する |
| `public/Drawer/src/utility/Animator.js` | `LcdAnimator.setAnimTypes` を追加し、`animTypes` にある種別は `delay`・`duration`・`easing` で動かす（`LcdPartsObj.js` は変更なし。種別の名前をそのまま `LcdAnimator` に渡している）。途中でやめたアニメーションの完了処理が後で動かないよう外す |
| `public/Controller/src/obj/ProgressController.js` | `whole.lineColor` を追加する |
| `app/components/OperationFields.tsx` | 「表示タイプ」に「JR東海」を追加する |
| `app/components/OperationForm.tsx` | 「表示タイプ」を変えたときに `dispConfig.langIdList` を置き換える |
| `app/components/DispConfig.tsx` | 言語の表が置き換えで短くなり、選択中の行が無くなったときは未選択として扱う |

---

### 7.85 ページの切り替えを言語の切り替え回数で決める

ページを自動で切り替えるタイミングを、ページごとの表示時間（`dispTime`）ではなく、**言語が切り替わった回数**で決める。ページを切り替えるのは、決めた回数目の言語切替のアニメーションが完全に終わったとき。

#### データ

`pageObjType` の `dispTime` をやめ、`langCount` にする。

| フィールド | 型 | 内容 |
|---|---|---|
| `langCount` | number | このページを表示している間に言語を切り替える回数（1 以上の整数） |

- 初期値は 5。設定の初期値（`initDispConfigObject`）は言語が 5 つで 1 周 15000ms のため、これまでの表示時間 15000ms と同じ長さになる
- 「ページ・言語」でページを追加したときの値は、そのときの言語の表の行数（言語をちょうど 1 周する回数）
- **古いデータ**（`langCount` が無い・1 未満・数値でない）: 言語の表の行数として扱う（言語をちょうど 1 周したら次のページ）。`dispTime` は読まない。エディタで読み込んだときにこの値を `langCount` に入れ、`dispTime` は消す
- LCD表示で `dispConfig` が無い旧データに使う既定値（`display.html` の `DEFAULT_PAGE_DISP_LIST`）は、どのページも `langCount: 3`（既定の言語が 3 つのため 1 周）

#### 表示タイプごとの回数（`langAnim.json`）

表示タイプごとの文字送りの設定ファイル（7.84節。`public/Drawer/pageInput/[表示タイプ]/langAnim.json`）に、ページの言語切替回数 `pageLangCount`（1 以上の整数）を追加する。

| 表示タイプ | `pageLangCount` | 内容 |
|---|---|---|
| `tokyu` | 5 | 5 言語を 1 周 |
| `JR_central` | 3 | 3 言語を 1 周 |

運用設定の編集フォームで「表示タイプ」を変えたとき、言語の表の置き換え（7.84節）と合わせて、**すべての状態のすべてのページの `langCount` をその表示タイプの `pageLangCount` に置き換える**（その後に手で変えてもよい）。`pageLangCount` が無い・正しくないときは、置き換えた言語の表の行数にする。ファイルが読めなかったときは何も置き換えない。

#### エディタ（「ページ・言語」）

- ページの表の列「表示時間(ms)」を「言語切替回数」にする
- 編集フォームの「表示時間(ms)」を「言語切替回数」（数値。1 未満・小数は 1 以上の整数に直す）にする

#### LCD表示の動き

1. ページを表示し始めたとき、そのページの切替回数を 0 に戻す
2. 言語が切り替わり、そのアニメーションが終わるたび（切替の開始から `transTime` + `gapTime` 後。次の言語の `displayTime` を数え始めるのと同じ時点）に回数を 1 増やす
3. 回数が `langCount` に達したら、その時点で次のページへ進む（これまでの「表示時間が過ぎたとき」と同じ処理。メッセージのページは、サブページごとに `langCount` 回を数える）
4. 自動で次のページへ進んだとき、**言語は最初に戻さず、そのまま続ける**（言語の順番・時間の数え方は途切れない）。`langCount` が言語の数の倍数なら、ページはいつも最初の言語で始まる

- 回数を 0 に戻すのは、ページが変わったとき（自動・手動）、駅・状態を移動したとき、長時間停車の表示に切り替わったとき
- 手動のページ送り（P キーなど）、駅・状態の移動、長時間停車の切り替えでは、これまでどおり言語を最初に戻す
- 「ページ自動切換え」がオフ（かつ画面送りが手動）のときは、これまでどおり自動ではページを進めない。言語だけが回り続ける
- 言語の表が 1 行だけのときも、その言語の時間ごとに 1 回と数える
- アニメーション種別の定義（`langAnim.json` の `animTypes`。7.84節）の「開始の遅れ + 時間」は、`transTime` + `gapTime` 以内に収めること（超えるとアニメーションの途中でページが切り替わる）

#### 「1周」の長さ（7.53節。自動の画面送り）

その状態のページ一覧のうち表示条件を満たすページについて、最初の言語から順に、各ページの `langCount` 回ぶんの言語の時間（`displayTime` + `transTime` + `gapTime`）を足した合計。言語はページをまたいで続けて数える。メッセージのサブページはページ数分を数える。

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `app/type.ts`・`app/initSettingObject.tsx` | `dispTime` を `langCount` にする（初期値 5） |
| `app/components/DispConfig.tsx` | 列・入力欄を「言語切替回数」にする。ページ追加時の値を言語の行数にする |
| `app/components/Editor.tsx`・`EditorHead.tsx` | 読み込んだ設定の `langCount` を補い、`dispTime` を消す |
| `public/Controller/src/obj/LangController.js` | 切替アニメーションが終わったときのコールバックを追加する。言語の時間を返す |
| `public/Controller/src/obj/PageController.js` | 時間のタイマーをやめ、言語切替の回数で次のページへ進む。「1周」の長さの計算を変える |
| `public/Controller/src/main/Controller.js` | 言語切替の終わりをページの管理に伝える。自動のページ送りでは言語を最初に戻さない |
| `public/display.html` | `DEFAULT_PAGE_DISP_LIST` を `langCount` にする |
| `public/Drawer/pageInput/tokyu/langAnim.json`・`JR_central/langAnim.json` | `pageLangCount` を追加する |
| `app/components/OperationForm.tsx` | 「表示タイプ」を変えたときに、各ページの `langCount` も置き換える |

---

### 7.86 路線図のテンプレート（defaultLine・overLine）を日本語版と英語版に分ける

路線図のボディのテンプレート `defaultLineSVG.svg`・`overLineSVG.svg` を、日本語版（1）と英語版（2）の別々のテンプレートにする。この 4 つのテンプレートでは、言語（`langId`）による表示の切り替えを行わない。ヘッダーはこれまでどおり言語を切り替えるため、ヘッダーの言語とボディの言語は一致しなくなる。

#### テンプレート

対象は表示タイプ `tokyu`・`JR_central` の両方（`public/Drawer/pageInput/[表示タイプ]/body/`）。

| これまで | 日本語版（1） | 英語版（2） |
|---|---|---|
| `defaultLineSVG.svg` | `defaultLine1SVG.svg` | `defaultLine2SVG.svg` |
| `overLineSVG.svg` | `overLine1SVG.svg` | `overLine2SVG.svg` |

もとのテンプレートの要素を、`visible` 属性で次のように分ける。分けたあとの 4 つのテンプレートに `langId` を使う `visible` は残さない。

| もとの要素 | 1（日本語版） | 2（英語版） |
|---|---|---|
| `visible="langId <= 1"`（日本語・かなで表示） | 入れる（`visible` 属性は外し、常に表示） | 入れない（子要素ごと削除） |
| `visible="langId >= 2"`（英語などで表示） | 入れない（子要素ごと削除） | 入れる（`visible` 属性は外し、常に表示） |
| それ以外（言語によらず表示） | 入れる | 同じものをコピーして入れる |

- `<defs>`・フィルター・関数定義（`funcDef`）なども両方にコピーする
- コメントにしてある（使っていない）要素は、そのまま両方に残す
- もとの `defaultLineSVG.svg`・`overLineSVG.svg` は削除する
- 言語の切替アニメーション（7.3節）は、この 4 つのテンプレートでは起きない（切り替える要素が無いため）。ほかのボディ（乗換案内など）とヘッダーはこれまでどおり

#### ページ送り

ページ一覧で、これまで `defaultLineSVG.svg`・`overLineSVG.svg` があった位置に、日本語版（1）→ 英語版（2）の順で 2 ページを入れる。表示条件（`type`）と言語切替回数（`langCount`）は、どちらももとのページと同じ値にする（路線図を表示している時間は、これまでの 2 倍になる）。

| これまでの 1 ページ | 入れなおした 2 ページ |
|---|---|
| `defaultLineSVG.svg` | `defaultLine1SVG.svg` → `defaultLine2SVG.svg` |
| `overLineSVG.svg` | `overLine1SVG.svg` → `overLine2SVG.svg` |

入れなおす場所:

- 設定の初期値（`initDispConfigObject.pageDispList`）
- LCD表示で `dispConfig` が無い旧データに使う既定値（`display.html` の `DEFAULT_PAGE_DISP_LIST`）
- **古いデータ**（ページ一覧に `defaultLineSVG.svg`・`overLineSVG.svg` がある設定）: エディタで読み込んだとき（保存データ・ファイル）と、LCD表示で設定を読んだときに、上の表のとおり 2 ページに置き換える

「ページ・言語」のページ名の選択肢は、`defaultLineSVG.svg`・`overLineSVG.svg` をやめ、`defaultLine1SVG.svg`・`defaultLine2SVG.svg`・`overLine1SVG.svg`・`overLine2SVG.svg` にする。ページを追加したときの最初のページ名は `defaultLine1SVG.svg`。

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `public/Drawer/pageInput/tokyu/body/`・`JR_central/body/` | `defaultLine1SVG.svg`・`defaultLine2SVG.svg`・`overLine1SVG.svg`・`overLine2SVG.svg` を追加し、`defaultLineSVG.svg`・`overLineSVG.svg` を削除する |
| `app/initSettingObject.tsx`・`public/display.html` | ページ一覧の初期値・既定値を入れなおす |
| `app/modules/pageLangCount.ts`・`app/components/Editor.tsx`・`EditorHead.tsx` | 読み込んだ設定の古いページ名を 2 ページに置き換える |
| `public/display.html` | 読んだ設定の古いページ名を 2 ページに置き換える |
| `app/components/DispConfig.tsx` | ページ名の選択肢を変える |

---

### 7.87 ヘッダーの路線記号（ナンバリング）のアウトラインを、表示タイプと路線記号タイプの組で決める

ヘッダーのナンバリング（`lcdParts="numbering"`）のアウトライン（白い縁取り）の太さを、**表示タイプ（事業者）**と**路線記号タイプ（ナンバリングのプリセット。`N_tokyu` など）**の組で決める。組ごとの値は対応表のファイルに書き、LCD表示のときに読み込んで、描画データとしてテンプレートに渡す。

これまでは、ヘッダーのテンプレートに書いた `outlineWidth="5"` により、どの組でもアウトラインを付けていた。

#### 対応表

- 場所: `public/Drawer/pageInput/headerNumOutline.json`
- 形: `{ [表示タイプ]: { [路線記号タイプ]: アウトラインの太さ } }`。太さは数値で、`0` がアウトラインなし
- 表に無い表示タイプ・路線記号タイプ、数値でない値・負の値は `0`（アウトラインなし）として扱う
- ファイルが読めなかったときは、すべてアウトラインなしとして扱う

値（アウトラインありは 東急 × 東急 だけ。太さはこれまでのテンプレートの値と同じ 5）:

| 表示タイプ ＼ 路線記号タイプ | `N_tokyu`（東急） | `N_JR_east` | `N_JR_west` | `N_JR_central` | `N_JR_hokkaido` | `N_JR_shikoku` | `N_JR_kyusyu` | `N_sapporo` | `N_tokyo_subway` | `N_round_normal` |
|---|---|---|---|---|---|---|---|---|---|---|
| `tokyu`（東急） | **5** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `JR_central`（JR東海） | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

表示タイプや路線記号タイプのプリセットを追加したときは、この表に行・列を足す（足さなければアウトラインなし）。アウトラインの色・形は、これまでどおり路線記号タイプのプリセットの SVG（`id="outline"` の図形）が持つ。

#### 使われ方

1. `display.html` が `headerNumOutline.json` を読み、描画に使うレイアウトの表示タイプ（7.52節）の行（`{ [路線記号タイプ]: 太さ }`）を、`LcdSimulator` 経由で `Controller` に渡す
2. `ProgressController` がヘッダーの描画データ（`whole`）を作るとき、路線記号タイプでこの行を引き、太さを次の 2 つに入れる

| 描画データ | 内容 |
|---|---|
| `whole.nowStation.numIcon.outlineWidth` | 表示する駅のナンバリングのアウトラインの太さ（数値。0 はなし） |
| `whole.destination.numIcon.outlineWidth` | 行先のナンバリングのアウトラインの太さ（数値。0 はなし） |

3. ヘッダーのテンプレート（東急・JR東海）のナンバリングの要素の `outlineWidth="5"` を、上の描画データの参照（`outlineWidth="#{whole.nowStation.numIcon.outlineWidth}"`・`outlineWidth="#{whole.destination.numIcon.outlineWidth}"`）に変える

- 描画の部品（`NumIconObj`・`NumIconDrawer`）は変えない。`outlineWidth` 属性はもともと描画データを差し込める属性で、太さが 0 以下ならアウトラインの図形を描かない
- ボディの路線図などのナンバリングは、これまでどおりテンプレートに書いた `outlineWidth` の値のまま（路線図の駅の `numIcon` には `outlineWidth` を入れない）
- ヘッダーのナンバリングの種類が「描画」（`headerNumberingType == 1`。丸の中に記号と番号を書く形）のときは、もともとアウトラインが無いため対象外

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `public/Drawer/pageInput/headerNumOutline.json` | 新規。対応表 |
| `public/display.html` | 対応表を読み、表示タイプの行を `LcdSimulator` に渡す |
| `public/LcdSimulator/src/LcdSimulator.js`・`public/Controller/src/main/Controller.js` | 対応表の行を受け取って `ProgressController` に渡す |
| `public/Controller/src/obj/ProgressController.js` | `whole.nowStation.numIcon.outlineWidth`・`whole.destination.numIcon.outlineWidth` を追加する |
| `public/Drawer/pageInput/tokyu/header/headerSVG.svg`・`JR_central/header/headerSVG.svg` | ナンバリングの要素の `outlineWidth` を描画データの参照にする |

---

### 7.88 使う文字のフォントを読み込んでから表示を始める

LCD表示を開いたとき、**設定に含まれる文字**の表示に必要な Web フォントのデータを読み込み終えてから、最初の描画を始める。

#### 背景

- 文字の位置（中央揃え・右揃え）と大きさは、`TextDrawer` が `canvas` で測った幅・高さの比率から計算している
- これまでは `document.fonts.ready` を待ってから描画を始めていたが、ブラウザはフォントを「使われた時点」で初めて取りに行くため、この時点では待つ対象がなく、最初の描画はフォントが届く前に行われていた
- その結果、最初の描画では代わりのフォントの幅で位置が決まり、フォントが届いた後に文字だけが差し替わって位置がずれていた（例: 東京メトロの路線アイコンの文字が左に寄る）。また、文字の高さの比率は最初に測った値を覚えたままにするため、描き直した後も文字が小さいままになっていた

#### 仕様

- **読み込む文字**: 次のものに含まれる文字をすべて集める
  - 設定データの中の文字列すべて（駅名・行先・種別・乗換案内・お知らせなど。埋め込み形式の画像 `data:` は除く）
  - 読み込んだテンプレート（ヘッダー・ボディ）と、アイコン・ナンバリングのプリセットに書かれている文字
  - 半角の英数字・記号（U+0020〜U+007E）
- **読み込むフォント**: LCD表示のページに登録されている Web フォント（Google Fonts の `BIZ UDGothic` の太さ 400・700、`public/fonts` の `Overused Grotesk`）のうち、文字の範囲（`unicode-range`）に上の文字を1つでも含むファイルだけ。範囲の指定が無いフォント（`Overused Grotesk`）は必ず読み込む
- LCD表示で使っていない `M PLUS 1` は、LCD表示のページのフォント指定から外す（登録されているフォントを対象にするため。旧表示 `Display_JW-225.html` の指定は変えない）
- 端末にもともとあるフォント（`sans-serif`、`ShinGoPr6N` など）は読み込みの対象外
- 読み込みが終わるまで、LCD は描画しない（黒い画面のまま）。その間、画面の中央に「フォントを読み込んでいます」と進み具合（読み込んだ数 / 全体の数）を表示し、終わったら消す
- 取得できないファイルがあっても表示は始める（オフラインなど）。その文字は今までどおり端末のフォントで描く
- 読み込みが 15 秒を超えた場合は、待つのをやめて表示を始める（定数 `FONT_LOAD_TIMEOUT_MS`）
- 上で集めた文字に無い文字が後から出た場合（プログラムの中に直接書かれた文字など）は、今までどおり、その時点でフォントを取りに行き、次の再描画から正しい位置になる
- 文字の幅・高さの計測（`TextDrawer`）、画像保存用のフォントの取得（`lcdCapture.preloadFonts`。7.65節）は変えない

#### 変更するファイル

| ファイル | 内容 |
|---|---|
| `public/js/fontLoader.js` | 新規。文字を集める `collectFontText` と、その文字を含むフォントを読み込む `loadFontsForText` |
| `public/display.html` | フォント指定から `M PLUS 1` を外す。`document.fonts.ready` を待つ処理を、上の読み込みに置き換える。読み込み中の表示を追加する |
| `public/LcdSimulator/index.html` | デバッグ画面も同じく、フォント指定から `M PLUS 1` を外し、使う文字のフォントを読み込んでから描画を始める（読み込み中の表示は既存の「読み込み中」の表示を使う） |

---

### 7.89 JR東海のヘッダーを実物の「ただいま」表示に合わせる

実物の画像（`refdata/JRC_tadaima.jpg`: 漢字、`refdata/JRC_tadaima_eng.jpg`: 英語）をもとに、JR東海のヘッダー（`public/Drawer/pageInput/JR_central/header/headerSVG.svg`）の「長時間停車中でない」状態を実物に合わせる。変えるのはテンプレートの位置・大きさ・色・固定要素だけで、プログラムと描画データは変えない。

- 7.84節「2. JR東海のヘッダーテンプレート」のうち、下の表にある要素はこの節の内容に置き換える
- 「長時間停車中」のグループ（行先名・「行」「ゆき」・「Bound for」・行先のナンバリング）は今回変えない。種別・号車・背景・上下の帯は両方の状態で共通のため、長時間停車中にも反映される
- 「つぎは」「まもなく」などは「ただいま」と同じ位置・色にする（実物の画像は無いため、同じ見た目の規則で配置する）
- 画像の撮影時の小さなずれ（漢字版と英語版で数 px）は無視し、共通の要素は漢字版の位置に合わせる

#### 固定要素

| 要素 | 内容 |
|---|---|
| 背景 | 純白のまま（変更なし） |
| 上端の帯 | オレンジ `rgb(253, 99, 25)` の帯（y=0〜20）。左右方向のグラデーションで、左端 0% が白、29%〜77% がオレンジ一色、右端 100% が白。路線色には連動しない |
| 下端の路線色の帯 | 変更なし |
| 種別の箱 | **東急と同じ作り**にする: 縁取り（`outlineGradient`）＋種別色（`whole.trainTypeBackColor`）＋乗算のグラデーション（`outerGradient`）の 3 枚重ね。文字には東急と同じ影を付ける。位置は x=21, y=15, 幅368, 高さ110（上端の帯に少し重なる） |
| 号車の箱 | 東急と同じ作り（縁取り＋グラデーション）にする。位置は x=1790, y=22, 幅111, 高さ104。色・数字の色も東急と同じ指定のままにする |

#### 配置（長時間停車中でない状態。x, y は文字が見える範囲のおよその位置）

| パーツ | 位置 | 見た目 |
|---|---|---|
| 種別の文字 | 種別の箱の中央 | 白・太字・影つき（東急と同じ） |
| 号車の数字 | 号車の箱の中央（x=1820〜1872, y=39〜112） | 東急と同じ（太字。色の指定なし） |
| 「号車」 | 号車の箱の下（x=1813〜1878, y=141〜173） | 黒・太字 |
| 「Car No.」 | 号車の箱の左（右端 x=1778, y=37〜63）。右揃え | 黒・太字 |
| 上段の行先（漢字・かな）「〇〇 行」 | x=424〜, y=33〜112。左揃え | 黒・太字。「行」も行先名と同じ色・同じ大きさ |
| 上段の行先（英語）「Bound for 〇〇」 | x=418〜, y=30〜93（大文字の高さ）。左揃え | 黒・**標準の太さ**（太字にしない） |
| 「ただいま」「つぎは」「まもなく」（終点のときの「終点」なども同じ） | 右端 x=約380, y=240〜305。**右揃え** | 黒・太字 |
| 「Arriving at」 | 右端 x=約386, y=237〜295（大文字の高さ）。右揃え | 黒・太字 |
| 「Next」など走行中の英語・中国語・韓国語 | 「Arriving at」と同じ位置 | 黒・太字 |
| 駅名（漢字・かな） | 画面の中央（中心 x=約964, y=148〜310）。中央揃え | 黒・太字 |
| 駅名（英語） | 画面の中央（漢字と同じ中心 x=約964。大文字の高さ y=149〜280）。中央揃え。大文字の高さを実物に合わせるため、文字の箱は漢字・かなより上に広くとる（x=409, y=123, 幅1110, 高さ172。漢字・かなは x=409, y=149, 幅1110, 高さ158） | 黒・太字 |
| ナンバリング | x=1569, y=139, 幅173, 高さ173（これまでより 42px 右） | 部品は変更なし |

- 文字の色は、濃い灰色 `rgb(51, 51, 51)`・灰色から、黒に近い色 `rgb(36, 36, 36)`（実物の画像の実測値）に変える
- **「Arriving at」を追加する**: 英語（langId == 2）で停車中（runState == 0）のときに表示する。これまで停車中の英語は左の文字が無かった。終点の駅でも同じ「Arriving at」を表示する。アニメーション種別は「Next」と同じ `fadeLabel`
- 中国語・韓国語の停車中の文字は追加しない（JR東海の文字送りは 漢字 → かな → 英語 のため表示されない）
- 作業用に重ねている実物の画像（`<image>`。LCD には描画されない）は、漢字版と英語版を切り替えられるよう両方をコメントで残す

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `public/Drawer/pageInput/JR_central/header/headerSVG.svg` | 上の内容に合わせる |

---

### 7.90 JR東海のヘッダーの文字送りのフェード・号車の箱の色・固定文字の太さを直す

7.89節のあとに実際の表示を見て分かった 3 点を直す。変えるのは `JR_central/langAnim.json` と `JR_central/header/headerSVG.svg` だけで、プログラムは変えない。

#### 1. 言語切替のフェードを東急と同じにする

7.84節の実測値では、消える文字がまだ見えているうちに次の文字が出て、2 つの文字が重なって見える（例: `fadeLabel` は発生が 100〜230ms、消失が 400〜530ms）。フェード（`kind` が `fade`）の 4 つの種別を、**東急と同じ動き**にそろえる。

| 種別の名前 | 発生（delay / duration / easing） | 消失（delay / duration / easing） |
|---|---|---|
| `fade`・`fadeLabel`・`fadeSuffix`・`fadeCar` | 100 / 400 / linear | 0 / 400 / linear |

- 東急は `animTypes` を書かず、言語の表の `transTime` 400・`gapTime` 100 から「消失はすぐ開始、発生は 100ms 後に開始、どちらも 400ms・一定速度」になる。JR東海は言語の表が `transTime` 530・`gapTime` 0 のため、同じ値を `animTypes` に直接書く
- 種別の名前（テンプレートの `lcd-animType`）はそのまま残す。4 つとも同じ値になる
- くるくる（`kuru`。駅名・行先名）は変えない
- 言語の順番・切替の間隔（4.0 秒）は変えない。発生の「開始の遅れ + 時間」は 500ms で、`transTime` + `gapTime`（530ms）以内に収まる

#### 2. 号車の箱を実物と同じ濃い灰色にする

7.89節では東急と同じ色（明るい灰色＋黒い数字）にしたが、実物（`refdata/JRC_tadaima.jpg`）に合わせる。

| 要素 | 内容 |
|---|---|
| 号車の箱 | 種別の箱と同じ 3 枚重ね: 縁取り（`outlineGradient`）＋灰色 `rgb(125, 125, 125)` ＋乗算のグラデーション（`outerGradient`）。位置・大きさは変えない |
| 号車の数字 | 白。種別の文字と同じ影を付ける |

#### 3. 固定文字の太さを東急にそろえる

| 文字 | これまで | 変更後（東急と同じ指定） |
|---|---|---|
| 「ただいま」「つぎは」「まもなく」「終点」など左の文字（漢字・かな） | `bold` | `600` |
| 「Arriving at」「Next」など左の文字（英語・中国語・韓国語） | `bold` | `600` |
| 上段の行先の「Bound for」と英語の行先名 | `normal` | `bold` |
| 「Car No.」 | `bold` | `regular` |
| 上段の行先の「行」・行先名（漢字）、「号車」 | `bold` | 変更なし（東急も `bold`） |

- 英語の行先名は固定文字ではないが、「Bound for」と並べて 1 行にするため同じ太さにする
- 駅名・種別の文字は今回変えない
- 「長時間停車中」のグループは今回も変えない

#### 変更するファイル

| ファイル | 変更 |
|---|---|
| `public/Drawer/pageInput/JR_central/langAnim.json` | フェードの 4 つの種別の値を変える |
| `public/Drawer/pageInput/JR_central/header/headerSVG.svg` | 号車の箱・数字の色、固定文字の太さを変える |

---

### 7.91 JR東海のヘッダーの種別の箱・号車の箱を同じ高さに置き、「号車」を箱に近づける

`public/Drawer/pageInput/JR_central/header/headerSVG.svg` の種別表示・号車表示の位置だけを変える（大きさ・色・太さは変えない）。

- 号車の箱の上端を種別の箱の上端に合わせる
- そのうえで、種別の箱・号車の箱をどちらも 3px 下へ動かす（箱の中の文字、箱の下・左の文字も一緒に動かす）
- 「号車」と箱の距離を 3px 縮める（15px → 12px）

| 要素 | これまで | 変更後 |
|---|---|---|
| 種別の箱（縁取り） | y=15（高さ110） | y=18 |
| 種別の箱（種別色・グラデーション） | y=18 | y=21 |
| 種別の文字 | y=31 | y=34 |
| 種別補足 | y=134 | y=137 |
| 号車の箱（縁取り） | y=22（高さ104） | y=18（種別の箱の上端と同じ。高さは104のまま） |
| 号車の箱（灰色・グラデーション） | y=25 | y=21 |
| 号車の数字 | y=39 | y=35 |
| 「Car No.」 | y=34 | y=30 |
| 「号車」（中国語・韓国語も同じ） | y=141（箱の下端から 15px） | y=134（箱の下端 y=122 から 12px） |

- 箱の大きさは変えないため、号車の箱の下端（y=122）は種別の箱の下端（y=128）より 6px 上になる
- 種別の箱は上端の帯（y=0〜20）に 2px だけ重なる

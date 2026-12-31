# princess-catch

6歳の娘向けスマホゲーム集。上々グループ(居酒屋関連)とは完全に無関係の個人プロジェクト。

- GitHub: `atsup0917-arch/princess-catch` (public, mainブランチ → GitHub Pages自動反映)
- 公開URL: https://atsup0917-arch.github.io/princess-catch/
- デプロイ: `git push`するだけ(ビルド工程なし、リポジトリ直下がそのままPages)
- Firebase: `princess-catch-game` (Firestore)。かぞく共有ランキング専用。
  ルール変更時は `firebase deploy --only firestore:rules --project princess-catch-game`
- 進捗・経緯の正本はauto memory `unibunny_kids_game.md`(このリポジトリの外、Claude側の記憶)。
  別セッション/別マシンから来た場合はこのCLAUDE.mdが最低限の引き継ぎ資料になる。

## ファイル構成(単一HTML完結、共有コードなし)

各ゲームは1ファイルで完結し、`awardStars()`・Firebase初期化・HUDチップCSS等を
ファイルごとにコピペしている(意図的な規約— 共有モジュール化はしない)。

- `index.html` — 本体(キャッチ&爆弾避けスコアゲーム)。ホーム画面・ゲーム選択グリッド・
  きがえショップ・⭐ギフト機能もここにある
- `breaker.html` — フルーツ・ブロックくずし
- `unicorn-flap.html` — ユニコーンフラップ(フラッピーバード型)
- `jewel-match.html` — プリンセスのジュエルマッチ(マッチ3)
- `nyanko-run.html` — プリンセスのにゃんこRUN(チャリ走系エンドレスランナー)
- `horse-race.html` — プリンセスのポニーダービー(6本目、下記に詳細)
- `firestore.rules` — 全ゲーム共通。ゲームごとに `{name/score/createdAt}` の
  create-onlyバリデーション(score 0〜100000)。コレクション名は
  `scores`/`breaker_scores`/`unicorn_scores`/`jewel_scores`(candy_scoresからリネーム)/
  `nyanko_scores`/`horse_scores`

- `marble-race.html` — プリンセスのころころレース(7本目、玉ころがしレース)。操作はスマホの傾き
  (指の操作にも切り替え可)。3Dは `lib/three.min.js`(Three.js r160・MIT)を読み込む(このゲームだけの例外)。
  ランキングのFirestore共有はまだ無い。自動確認は `window.__marbleDebug`

共通設計: ⭐ポイント・所持ドレス等の個人進捗は各端末の`localStorage`のみ。
スコア・ランキングと、ポニーダービーのゴーストだけがFirestoreで家族間共有される。

## プリンセスのポニーダービー (`horse-race.html`)

3レーン縦スクロールの馬レース。開始画面で選んだライバル1頭(ゆっくり/ふつう/はやい=`RIVALS`)とゴーストを相手に2周(1500m)を競う(2026-12-31、お子さんの要望でライバル3頭から1頭に)。
「プロゲーマーがハマるゲーム性」をリサーチして再構築した経緯があり、
Trackmania的な「自分のゴーストとの戦い」「ニアミス報酬」「リスク&リワード」を
軸に設計している。

### 操作(2026-12-31: 傾き操作を完全撤廃、タップ操作に統一)

- 画面下に3ボタン: ◀(左レーン) / ⬆(ジャンプ、中央・金色) / ▶(右レーン)
- **画面タップでのジャンプ(`canvas`の`pointerdown`)は廃止済み(2026-12-31)**。
  ◀▶ボタンを押そうとして狙いが逸れた指がそのままcanvas上のタップとして拾われ、
  「ジャンプボタン以外を押してもジャンプする」という誤爆が起きていたため。
  ジャンプは**⬆ボタンのみ**で発生する(キーボードのSpace/↑はPC確認用に残置)。
- 旧・端末の傾き(`deviceorientation`)によるレーン切り替えは**削除済み**。
  許可ダイアログ(iOS Motion & Orientation Access)も出なくなった。
  `G.controlMode`は常に`"buttons"`で固定(将来tiltを復活させる予定はない)。
- ジャンプボタンは`click`ではなく`pointerdown`を使っている。ジャンプのタイミングが
  ニアミス判定のマージン(`NEAR_MISS_HURDLE_MS`)に直結するため、通常の`click`の
  遅延だと反応が遅く感じてしまうため。

### 障害物(2026-12-31: 水たまり/hazardを完全廃止)

- 現在は**ハードル(ジャンプで回避)とダッシュ星のみ**。水たまり(レーン変更でしか
  避けられない減速ギミック)は本人の「水たまり無くして」という指示で撤去した。
- `applyPuddleHit()`関数と`checkObstacleCollisions()`内の
  `if (o.type === "hazard") applyPuddleHit(); else ...` 分岐は**到達不能な死にコード**
  として意図的に残してある(`spawnWave()`がもう`"hazard"`タイプを生成しないため)。
  実害はないが、将来誰かが見て混乱しないようここに明記しておく。

- **前から飛んでくる鳥・ボール**(`G.flyers`/`updateFlyers()`)は8〜12秒ごとにプレイヤーの
  レーンへ飛ぶ。先に「!」で知らせ、**レーン移動でだけ**避けられる(ジャンプ不可)。当たっても少し減速するだけ。
  間隔や速さは`FLY_*`定数。

### ダッシュ星(⭐)の加速システム

- 取得するたびに永続的に速度段階(`dashStacks`)が+1される。上限`DASH_STACK_CAP=50`
  (実質無制限)。プレイヤーの加速率は`DASH_STACK_BONUS`、AIは
  `AI_DASH_STACK_BONUS = DASH_STACK_BONUS * 0.35`と大幅に弱くしてある
  — AIも同じ星を拾って同じ速度で伸びると、プレイヤーが星を集めても
  **着順が全く変わらない**という致命的な「やり込み泣かせ」のバグがボット実走
  テストで発覚したため(詳細は`unibunny_kids_game.md`参照)。この非対称バランスは
  意図的な仕様であり、「AIが遅すぎる/速すぎる」調整をする時は両方の係数を
  見ること。
- **リスキーダッシュ(ピンク色の星)**: 障害物の直前(同レーン)に配置される星。
  通常の黄色い星は`dashStacks +1`だが、ピンクの星は**+2**
  (2026-12-31、本人の「ピンクの⭐︎はスピード二段階アップに変更して」指示で実装)。
  `applyPlayerDash(o)`内で`o.risky`を見て加算量を分岐。AI側の拾得処理
  (`checkObstacleCollisions()`内`a.dashStacks = ... + (o.risky ? 2 : 1)`)も同様に
  揃えてある。見た目は`drawDashStar()`で`risky`フラグによりピンク(`#ff6fae`)/
  黄色(`#ffd166`)を描き分け。
  直後の障害物を無傷で通過すると`RISKY_DASH_BONUS`が追加加算される
  (`maybeAwardRiskyDashBonus()`)。

### ゴースト・ニアミス・コンボ(プロゲーマー向け再構築で導入、変更なし)

- `localStorage`に自己ベスト1本分のゴーストを保存(`GHOST_KEY`)、タイム更新時のみ
  上書き。半透明(`globalAlpha≈0.38`)で自分のすぐ後ろ/前に表示。
- ハードルをギリギリのタイミングで飛んだ・水たまり時代の名残で「レーンを
  ギリギリで変えた」系のニアミス判定で`NEAR_MISS_BONUS`加点+ポップ演出。
- コンボ(連続無傷クリア)でスコアボーナス倍率が伸びる。他馬との接触か通常ヒットで
  コンボはリセットされる。

### 家族ゴースト(2026-12-31)

- Firestore `horse_ghosts/{名前}` に各人の最速の走り1本(`data`はsamples/jumpsのJSON文字列。
  Firestoreは配列の入れ子を保存できないため)。ルール上、**より速い記録でしか上書きできない**。
- 端末の自己ベストは**名前ごと**(`princessHorseRace_ghost:名前`)。名前は`index.html`で設定する。
- 開始画面で相手を選ぶ。自動選択は「自分より速い家族のうち一番近い人」、いなければ自分。
- `syncFamilyGhosts()`が共有側が無い/遅い場合に自分の記録を送り直すので、送信失敗は自然に回復する。

### 当たり判定・ドラフト(スリップストリーム)

- 他馬との体当たり判定は`BUMP_RANGE_M=8`(スプライトの見た目のサイズに
  画面ピクセル換算で合わせた値、小さすぎると「当たってるのに判定が出ない」と
  なるため実測で調整済み)。弾き飛ばし先は必ず物理的に隣接するレーンのみ
  (`otherLane()`)。
- 画面揺れ(ヒット演出)はプレイヤー自身のスプライト描画にだけ適用される
  (グローバルなカメラ揺れは「他の馬同士がぶつかっただけなのに自分がやられた
  ように見える」との指摘で廃止済み)。
- ドラフト(前の馬に接近すると速度ボーナス)はヒステリシス付き
  (入る条件`DRAFT_MAX_M=13`より出る条件`DRAFT_EXIT_MAX_M=22`の方が緩い)。
  これにより「せっかく追いついたのに僅かな揺らぎですぐ外れる」不満を解消した。

### デバッグフック

`window.__horseDebug`に`getState`/`setProgress`/`spawnObstacleAt`/`step(dt,frames)`/
`seedGhost`/`skipToRacing`等。ブラウザプレビューでの自動検証用(実機なしで
挙動確認できる)。新しい当たり判定・ダッシュ星の挙動等を変更したら、まずこれで
`step()`を回して数値を確認してからコミットするのが定石。

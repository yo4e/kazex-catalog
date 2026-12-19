# AGENTS.md

このリポジトリは、KAZEX Records の公開カタログを人間とAIで共同運用するためのものです。

ChatGPT、Codex その他のAIエージェントは、作業前にこのファイルと `README.md` を読み、対象タスクに応じて `docs/` の仕様を参照してください。

## 最重要ルール

### 1. PUBLIC DATA ONLY

このリポジトリは公開リポジトリです。

以下をコミットしないでください。

- パスワード
- APIキー、アクセストークン、秘密鍵
- 個人の非公開連絡先
- 契約上の秘密
- 公開前に秘匿する必要がある情報
- 外部サービスの認証情報
- Google Drive 等の非公開共有リンクで、公開すると問題があるもの

判断に迷う情報は、公開しない側に倒してください。非公開情報が運用上必要になった場合は、別の private リポジトリまたは適切な秘密管理先へ分離する案を提示してください。

### 2. 事実を捏造しない

Spotify URL、UPC、ISRC、リリース日、受賞歴、チャート実績、再生数、プレス掲載、ツアー、広告施策など、不明な情報を推測で埋めないでください。

不明値は `null`、空配列、または仕様上許される未確定状態として残してください。

### 3. 正本を二重化しない

同じ事実を複数ファイルへ手入力で重複させることは、できるだけ避けてください。

例：リリース日は `releases/<release-id>.yaml` を正本とし、サイト用データやPitch用文章が必要なら、そこから派生させる設計を優先します。

## YAML運用

- インデントはスペース2個を基本とする
- キー名は既存のものを優先し、似た意味のキーを勝手に増殖させない
- 長文は `>` または `|` を使う
- 日付は原則 `YYYY-MM-DD`
- IDはURLやパスにも使える小文字 kebab-case を基本とする
- 不明な値を空文字で埋めず、可能なら `null` を使う
- 数字に見える識別子（UPC等）は文字列として扱う

## ファイル構成

- `artists/*.yaml` — アーティスト単位の公開情報
- `releases/*.yaml` — リリース単位の公開情報とプロモーション情報
- `assets/` — 軽量な公開素材
- `inbox/` — 未整理の公開素材の唯一の一時投入場所
- `docs/` — 仕様・将来設計
- `scripts/` — validation / readiness確認 / task packet生成等の補助ツール
- `templates/` — 新規登録時の雛形

## Conversational Catalog Intake

ユーザーが制作会話の途中で「それカタログに入れといて」「この曲も登録しといて」「このプロンプト残しといて」等と指示した場合は、`docs/INTAKE_WORKFLOW.md` を参照してください。

基本動作:

1. 現在の会話とcatalogから対象artist / release / trackを特定する。
2. 既知の公開可能情報をまずcatalogへ保存する。
3. 不足値があっても、既知情報の保存自体は止めない。
4. 制作中は、保存に必要な曖昧さだけ質問する。
5. release date、UPC、ISRC、Spotify Artist URL等が単に未決定・未発行なら `null` のままにし、毎回質問しない。
6. ユーザーが「ピッチ準備」「Spotify登録できる状態にして」「ブラウザへ投げられる状態にして」等と指示した段階で、対象外部サービスに必要な不足だけをまとめて要求する。
7. 既存catalogや会話から生成できる文章・実績整理は、事実を増やさずAIが作成してよい。
8. 更新後はvalidationを行い、何を保存したかを短く報告する。
9. リリース前でも、公開可能な作品情報は通常の検証を経て公開カタログへ反映する。`status: planned` / `upcoming` を保持し「リリース前」と表示する。採用済みの公開用歌詞は `tracks[].public_lyrics` に登録し、ISRCなしでもmain更新でサイトへ反映する。リリース前という理由だけで下書きPRに留めない。詳しくは `docs/INTAKE_WORKFLOW.md` を参照する。

環境でスクリプト実行が可能なら、外部登録準備時に以下も利用できます。

```bash
python scripts/check_readiness.py release <release-id>
python scripts/check_readiness.py artist <artist-id>
```

ユーザーに再質問する前に、現在の会話とcatalogで解決できないか確認してください。

## Priority Pitch

Too Lost Priority Pitch を作成・更新するときは、必ず `docs/PRIORITY_PITCH.md` を参照してください。

Pitch本文やMilestoneは事実に基づき、英語として自然に整えて構いませんが、実績・施策・受賞歴を盛らないでください。

## Browser Task Packets

Too Lost、Spotify for Artists等の外部サービスをブラウザ操作担当AIへ渡す場合は、`docs/BROWSER_TASKS.md` を参照してください。

可能なら `scripts/render_browser_task.py` を使い、catalog正本から自己完結型の作業パケットを生成してください。

ブラウザ作業パケットでは以下を守ってください。

- YAMLの `null` や空配列を推測で埋めない。
- 必須値が欠けている場合は、最終Submit / claim / saveを禁止または停止条件として明示する。
- Browser AIが画面上で新たな必須項目や仕様を発見した場合、完了報告で回収しcatalogへ還元する。
- `candidate` 素材を正式採用素材として扱わない。
- 外部サービスの認証情報をこのpublic repoへ保存しない。
- ブラウザUIが変更されている可能性があるため、実行時の画面を優先し、既存docsと差異があれば報告する。

## 公開素材 / Asset Inbox

素材を扱う作業では `docs/ASSETS.md` を参照してください。

日常的にAIが整理・参照する公開アー写、公開ジャケット、ロゴ、コンセプト画像、Web掲載前提の軽量素材は、原則としてGitHubの `assets/` を正本とします。

高解像度原本、PSD / AI、動画、音源、制作途中ファイル、バックアップ等はGoogle Drive側の原本倉庫に置きます。Drive URLをYAMLへ保存する場合も、公開されて問題ないURLだけを記録してください。

### Inbox処理

人間は公開して問題ない未整理素材を、雑なファイル名のままリポジトリルートの `inbox/` へ投入して構いません。`inbox/` が唯一のAsset Inbox正本であり、`assets/inbox/` は使用しません。

AIが素材整理を担当する場合は、次の順で処理してください。

1. 画像・ファイル内容を実際に確認する。
2. 既存の artist / release YAML、ファイル内容、文脈から artist / release / asset type を判定する。
3. 十分に判断できるものだけ、一貫したファイル名へリネームする。
4. `assets/artists/<artist-id>/...` または `assets/releases/<release-id>/...` の適切な場所へ移す。
5. 正式採用素材として参照すべき場合は、対応するYAMLの `github_path` 等を更新する。
6. どの作品・アーティスト・用途か判断できない場合だけ山田へ確認する。
7. 判別不能な素材は確認前に無理に移動しない。

### 推測で確定してはいけないこと

- 正式アー写
- 正式ジャケット
- 正式ロゴ
- EPK採用版
- 素材の作品所属や用途が不明な場合の分類

明示がない限り、候補素材は `candidate` として扱ってください。AIは「これが一番よさそう」という理由だけで正式採用へ昇格させません。

### 分類の基本

- アー写 → `assets/artists/<artist-id>/artist-photos/`
- ロゴ → `assets/artists/<artist-id>/logos/`
- 設定画・コンセプト画像 → `assets/artists/<artist-id>/concept-art/`
- ジャケット → `assets/releases/<release-id>/cover/`
- Canvas / Visualizer / MV等 → `assets/releases/<release-id>/visuals/`
- その他の作品固有公開素材 → `assets/releases/<release-id>/other-assets/`

内容を確認せず削除・上書きしないでください。

## 将来のWebサイト連携

このリポジトリは将来、KAZEX Records公式サイトのデータソースになる予定です。

新しい構造を追加するときは、以下を意識してください。

- 人間が直接読める
- AIが安定して更新できる
- スクリプトから機械的に検証できる
- Webサイトから必要な公開情報だけ抽出できる
- 将来SQL等へ移行しても意味構造を保てる

現在の将来設計は `docs/ROADMAP.md` を参照してください。

## 変更時の原則

小さな変更では既存構造を尊重してください。大規模なデータモデル変更、自動化基盤の導入、SQL移行などは、既存データとの互換性と移行手順を先に文書化してから実装してください。

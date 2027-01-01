# 地図画像の出典と利用条件

このフォルダーの SVG は [the-hideout/tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) の commit `5a8b6115d1c0cf56f2ebaac1a96fa5ae3074d178`(2026-02-16)から、内容を変えずに複製したもの。

- 作者: Shebuka ほか、同リポジトリの協力者
- ライセンス: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja)。全文は同じフォルダーの `LICENSE`
- 追加の禁止事項: チート、レーダー、ESP、改造クライアント、自動操作のソフトでの利用。該当すると許諾は自動で失効する

守ること:

1. 営利目的で使わない。広告や有料機能を付ける場合は、先にこの画像を外す。
2. 地図の画面から作者、出典、ライセンスを消さない。
3. 画像を描き変えて配る場合は、変更点を書き、同じライセンスで配る。

アプリは表示時に階のグループを隠し、色を調整する。ファイル自体は変えない。座標の対応値は [tarkov-dev の maps.json](https://github.com/the-hideout/tarkov-dev/blob/main/src/data/maps.json)(MIT、Copyright (c) 2019 Oskar Risberg)を参照した。

`Labs.svg` は [tarkov-dev の maps.json](https://github.com/the-hideout/tarkov-dev/blob/main/src/data/maps.json) に対応値がないため、扉の座標から求めた ([計算](../../../../docs/DATA_SOURCES.md#the-lab-の画像の位置))。表示時に縦横の比を合わせる。

`Lighthouse.svg` にない地下通路は、[tunnel.ts](../tunnel.ts) にこのサイトのために描いた図を、表示時に重ねる。この図も CC BY-NC-SA 4.0 とする。`Reserve.svg` と `Terminal.svg` は、表示時に傾ける。

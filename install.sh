#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright (C) 2026 京羽
# 安装“感知音量”GNOME Shell 扩展。
set -euo pipefail

UUID="perceptual-volume@jingyu.local"
SRC_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
DEST="$DATA_HOME/gnome-shell/extensions/$UUID"

if [[ ! -f "$SRC_DIR/metadata.json" || ! -f "$SRC_DIR/schemas/org.gnome.shell.extensions.perceptual-volume.gschema.xml" ]]; then
    echo "错误：请在扩展源码目录中运行本脚本。" >&2
    exit 1
fi

if ! command -v glib-compile-schemas >/dev/null 2>&1; then
    echo "错误：需要 glib-compile-schemas（glib2 软件包）。" >&2
    exit 1
fi

mkdir -p "$(dirname -- "$DEST")"
rm -rf -- "$DEST"
mkdir -p -- "$DEST/schemas" "$DEST/docs" "$DEST/tools"

cp -- "$SRC_DIR/metadata.json" "$SRC_DIR/extension.js" "$SRC_DIR/curve.js" \
    "$SRC_DIR/prefs.js" "$SRC_DIR/README.md" "$SRC_DIR/LICENSE" "$DEST/"
cp -- "$SRC_DIR"/schemas/*.xml "$DEST/schemas/"
cp -a -- "$SRC_DIR"/docs/. "$DEST/docs/"
cp -a -- "$SRC_DIR"/tools/. "$DEST/tools/"

glib-compile-schemas --strict "$DEST/schemas"

enable_extension() {
    python3 - "$UUID" <<'PY'
import ast
import subprocess
import sys

uuid = sys.argv[1]


def get_list(key):
    raw = subprocess.check_output(
        ["gsettings", "get", "org.gnome.shell", key], text=True
    ).strip()
    if raw in ("[]", "@as []"):
        return []
    if raw.startswith("@as "):
        raw = raw[4:]
    return ast.literal_eval(raw)


def set_list(key, values):
    def quote(value):
        return "'" + value.replace("'", "\\'") + "'"

    subprocess.check_call(
        [
            "gsettings",
            "set",
            "org.gnome.shell",
            key,
            "[" + ", ".join(map(quote, values)) + "]",
        ]
    )


enabled = get_list("enabled-extensions")
disabled = get_list("disabled-extensions")
if uuid not in enabled:
    enabled.append(uuid)
if uuid in disabled:
    disabled.remove(uuid)
set_list("enabled-extensions", enabled)
set_list("disabled-extensions", disabled)
PY
}

if command -v python3 >/dev/null 2>&1 && enable_extension; then
    echo "已把扩展加入 GNOME 的启用列表。"
else
    echo "警告：未能自动写入启用列表；登录后请运行：" >&2
    echo "  gnome-extensions enable $UUID" >&2
fi

echo "已安装到：$DEST"
echo "现在请注销并重新登录 GNOME 会话（Wayland 下不要重启 gnome-shell 进程）。"
echo "登录后可在“扩展”应用中打开“感知音量”的设置；若未启用，请运行："
echo "  gnome-extensions enable $UUID"

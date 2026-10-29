#!/usr/bin/env python3
"""文本读写与终端输出的编码兜底。

Windows 上聊天记录导出常见 UTF-8（含 BOM）与 GB18030 两种编码，
控制台代码页又可能不支持 emoji。这里提供统一入口，避免各脚本各写一套。
"""
import sys
from pathlib import Path

TEXT_ENCODINGS = ("utf-8-sig", "gb18030")


def read_text_auto(file_path):
    """按 UTF-8（含 BOM）、GB18030 的顺序尝试解码，全部失败时给出可操作提示。"""
    path = Path(file_path)
    last_error = None

    for encoding in TEXT_ENCODINGS:
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError as error:
            last_error = error

    raise ValueError(
        f"无法解码文件 {path}：请另存为 UTF-8 或 GB18030 后重试（{last_error}）"
    )


def write_text_utf8(file_path, text):
    Path(file_path).write_text(text, encoding="utf-8")


def safe_print(text=""):
    """在代码页不支持部分字符时降级输出，而不是直接抛 UnicodeEncodeError。"""
    try:
        print(text)
        return
    except UnicodeEncodeError:
        pass

    stream = sys.stdout
    encoding = getattr(stream, "encoding", None) or "utf-8"
    replacement = str(text).encode(encoding, errors="replace").decode(encoding, errors="replace")
    try:
        stream.write(replacement + "\n")
        stream.flush()
    except Exception:  # 兜底：最坏情况下退化为 ASCII
        stream.write(str(text).encode("ascii", errors="replace").decode("ascii") + "\n")

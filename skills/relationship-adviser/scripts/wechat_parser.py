#!/usr/bin/env python3
"""
微信聊天记录解析器
------------------
支持的导出格式：
1. WechatExporter 导出的 txt 文件（格式：时间 发送人: 内容）
2. 微信自带"导出聊天记录"txt 文件
3. CSV 格式的聊天记录
4. HTML 格式的 WechatExporter 导出

用法：
    python wechat_parser.py --file chat.txt --target "小美" --output analysis_output.txt
    python wechat_parser.py --file chat.html --target "小美" --output analysis_output.txt

目标名支持逗号分隔的别名，例如 --target "小美,小美同学"。
"""
import re
import sys
import csv
import argparse
from pathlib import Path
from html.parser import HTMLParser

from _textio import read_text_auto, safe_print, write_text_utf8

TARGET_SEPARATOR = re.compile(r"[,，]")

SYSTEM_MESSAGE_PATTERNS = [
    "[图片]", "[文件]", "[撤回了一条消息]", "[语音]", "[视频]",
    "[表情]", "[位置]", "[名片]", "[链接]", "[红包]", "[转账]",
    "<img", "<video", "<audio",
]

VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input",
             "link", "meta", "param", "source", "track", "wbr"}


def parse_targets(target_name):
    """把 --target 拆成别名列表，兼容中英文逗号。"""
    return [item.strip() for item in TARGET_SEPARATOR.split(target_name or "") if item.strip()]


def filter_by_sender(messages, targets):
    """先精确匹配发言人；没有精确命中时退化为包含匹配，并在 stderr 提示。"""
    if not targets:
        return messages

    exact = [msg for msg in messages if msg.get("sender", "").strip() in targets]
    if exact:
        return exact

    partial = [
        msg for msg in messages
        if any(target in msg.get("sender", "") for target in targets)
    ]
    if partial:
        print(
            f"提示：未找到与“{targets[0]}”完全同名的发言人，已按包含关系匹配 {len(partial)} 条",
            file=sys.stderr,
        )
    return partial


def strip_system_messages(messages):
    return [
        msg for msg in messages
        if msg["content"].strip()
        and not any(pattern in msg["content"] for pattern in SYSTEM_MESSAGE_PATTERNS)
    ]


class WechatHTMLParser(HTMLParser):
    """按标签栈跟踪 sender / content / time，嵌套标签不会提前闭合。"""

    _SKIP_TAGS = {"script", "style"}

    def __init__(self, target_name=""):
        super().__init__(convert_charrefs=True)
        self.target_name = target_name
        self.messages = []
        self._sender = ""
        self._time = ""
        self._parts = []
        self._depth = {"sender": 0, "content": 0, "time": 0}
        self._stack = []
        self._skip_depth = 0

    def _state_for(self, tag, attrs):
        classes = ""
        for name, value in attrs:
            if name == "class" and value:
                classes = value
                break
        if "sender" in classes:
            return "sender"
        if "message-text" in classes or "content" in classes:
            return "content"
        if "timestamp" in classes or "time" in classes:
            return "time"
        return None

    def handle_starttag(self, tag, attrs):
        if tag in self._SKIP_TAGS:
            self._skip_depth += 1
            self._stack.append((tag, "skip"))
            return
        if self._skip_depth:
            self._stack.append((tag, None))
            return

        state = self._state_for(tag, attrs)
        self._stack.append((tag, state))
        if state:
            self._depth[state] += 1

    def handle_startendtag(self, tag, attrs):
        # 自闭合标签不改变内容状态，也不入栈。
        return

    def handle_endtag(self, tag):
        index = None
        for position in range(len(self._stack) - 1, -1, -1):
            if self._stack[position][0] == tag:
                index = position
                break
        if index is None:
            return

        removed = self._stack[index:]
        self._stack = self._stack[:index]
        flush_content = False

        for closed_tag, state in removed:
            if closed_tag in self._SKIP_TAGS and self._skip_depth > 0:
                self._skip_depth -= 1
            if state in ("sender", "content", "time"):
                self._depth[state] = max(0, self._depth[state] - 1)
                if state == "content" and self._depth[state] == 0:
                    flush_content = True

        if flush_content and self._skip_depth == 0:
            self._flush()

    def handle_data(self, data):
        if self._skip_depth:
            return
        if self._depth["sender"] > 0:
            self._sender = data.strip()
        elif self._depth["content"] > 0:
            self._parts.append(data)
        elif self._depth["time"] > 0:
            self._time = data.strip()

    def _flush(self):
        content = "".join(self._parts).strip()
        if content:
            self.messages.append({
                "sender": self._sender,
                "content": content,
                "timestamp": self._time,
            })
        self._parts = []


def parse_wechat_txt(file_path, target_name):
    text = read_text_auto(file_path)
    pattern = re.compile(
        r"^(?P<time>\d{4}[-/]\d{1,2}[-/]\d{1,2}[\s\d:]*)\s+(?P<sender>.+?)[:：]\s*(?P<content>.+)$"
    )

    messages = []
    current_msg = None
    for line in text.splitlines():
        line = line.rstrip("\r")
        if not line.strip():
            continue

        match = pattern.match(line)
        if match:
            if current_msg:
                messages.append(current_msg)
            current_msg = {
                "sender": match.group("sender").strip(),
                "content": match.group("content").strip(),
                "timestamp": match.group("time").strip(),
            }
        elif current_msg:
            current_msg["content"] += "\n" + line

    if current_msg:
        messages.append(current_msg)

    targets = parse_targets(target_name)
    return strip_system_messages(filter_by_sender(messages, targets))


def parse_wechat_csv(file_path, target_name):
    text = read_text_auto(file_path)
    messages = []
    reader = csv.DictReader(text.splitlines())
    for row in reader:
        sender = (
            row.get("sender") or row.get("发送人") or
            row.get("from") or row.get("NickName") or ""
        )
        content = (
            row.get("content") or row.get("内容") or
            row.get("message") or row.get("Message") or ""
        )
        timestamp = (
            row.get("timestamp") or row.get("时间") or
            row.get("time") or row.get("StrTime") or ""
        )
        if not str(content).strip():
            continue
        messages.append({
            "sender": str(sender),
            "content": str(content).strip(),
            "timestamp": str(timestamp),
        })

    targets = parse_targets(target_name)
    return strip_system_messages(filter_by_sender(messages, targets))


def parse_wechat_html(file_path, target_name):
    parser = WechatHTMLParser(target_name)
    parser.feed(read_text_auto(file_path))
    parser.close()

    targets = parse_targets(target_name)
    return strip_system_messages(filter_by_sender(parser.messages, targets))


def parse_file(file_path, target_name):
    suffix = Path(file_path).suffix.lower()
    if suffix in {".html", ".htm"}:
        return parse_wechat_html(str(file_path), target_name)
    if suffix == ".csv":
        return parse_wechat_csv(str(file_path), target_name)
    return parse_wechat_txt(str(file_path), target_name)


def main():
    parser = argparse.ArgumentParser(description="解析微信聊天记录导出文件")
    parser.add_argument("--file", required=True, help="输入文件路径（.txt / .html / .csv）")
    parser.add_argument("--target", required=True, help="目标人物姓名，支持逗号分隔别名")
    parser.add_argument("--output", default=None, help="输出文件路径（默认打印到 stdout）")
    parser.add_argument("--format", default="text", choices=["text", "json"],
                        help="输出格式（默认 text，适合粘贴给 AI）")
    args = parser.parse_args()

    file_path = Path(args.file)
    if not file_path.exists():
        print(f"错误：文件不存在 {file_path}", file=sys.stderr)
        sys.exit(1)

    try:
        messages = parse_file(file_path, args.target)
    except (ValueError, OSError) as error:
        print(f"错误：{error}", file=sys.stderr)
        sys.exit(1)

    if args.format == "json":
        import json
        output = json.dumps(messages, ensure_ascii=False, indent=2)
    else:
        lines = []
        for msg in messages:
            timestamp = f"[{msg['timestamp']}] " if msg.get("timestamp") else ""
            lines.append(f"{timestamp}{msg['content']}")
        output = "\n\n".join(lines)

    if args.output:
        try:
            write_text_utf8(args.output, output)
        except OSError as error:
            print(f"错误：无法写入 {args.output}（{error}）", file=sys.stderr)
            sys.exit(1)
        safe_print(f"已输出到 {args.output}，共 {len(messages)} 条消息（目标：{args.target}）")
    else:
        safe_print(output)


if __name__ == "__main__":
    main()

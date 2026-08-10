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
"""
import re
import sys
import csv
import argparse
from pathlib import Path
from html.parser import HTMLParser


class WechatHTMLParser(HTMLParser):
    def __init__(self, target_name):
        super().__init__()
        self.target_name = target_name
        self.messages = []
        self._current_sender = ""
        self._current_time = ""
        self._current_content = []
        self._in_sender = False
        self._in_content = False
        self._in_time = False
        self._skip_tags = {"script", "style", "head", "meta", "link"}

    def handle_starttag(self, tag, attrs):
        if tag in self._skip_tags:
            return
        attrs_dict = dict(attrs)
        cls = attrs_dict.get("class", "")
        if "sender" in cls:
            self._in_sender = True
        elif "content" in cls or "message-text" in cls or "message-text" in cls:
            self._in_content = True
        elif "time" in cls or "timestamp" in cls:
            self._in_time = True

    def handle_endtag(self, tag):
        if self._in_sender:
            self._in_sender = False
        elif self._in_content:
            self._in_content = False
            content = "".join(self._current_content).strip()
            if content:
                self.messages.append({
                    "sender": self._current_sender,
                    "content": content,
                    "timestamp": self._current_time,
                })
            self._current_content = []
        elif self._in_time:
            self._in_time = False

    def handle_data(self, data):
        if self._in_sender:
            self._current_sender = data.strip()
        elif self._in_content:
            self._current_content.append(data)
        elif self._in_time:
            self._current_time = data.strip()


def parse_wechat_txt(file_path, target_name):
    messages = []
    with open(file_path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    pattern = re.compile(
        r"^(?P<time>\d{4}[-/]\d{1,2}[-/]\d{1,2}[\s\d:]*)\s+(?P<sender>.+?)[:：]\s*(?P<content>.+)$"
    )

    current_msg = None
    for line in lines:
        line = line.rstrip("\n")
        if not line.strip():
            continue

        m = pattern.match(line)
        if m:
            if current_msg and target_name in current_msg["sender"]:
                messages.append(current_msg)

            current_msg = {
                "sender": m.group("sender").strip(),
                "content": m.group("content").strip(),
                "timestamp": m.group("time").strip(),
            }
        elif current_msg:
            current_msg["content"] += "\n" + line

    if current_msg and target_name in current_msg["sender"]:
        messages.append(current_msg)

    skip_patterns = [
        "[图片]", "[文件]", "[撤回了一条消息]", "[语音]", "[视频]",
        "[表情]", "[位置]", "[名片]", "[链接]", "[红包]", "[转账]",
        "<img", "<video", "<audio",
    ]
    filtered = [
        msg for msg in messages
        if msg["content"].strip() and not any(p in msg["content"] for p in skip_patterns)
    ]

    return filtered


def parse_wechat_csv(file_path, target_name):
    messages = []
    with open(file_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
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
            if target_name and target_name not in str(sender):
                continue
            if not str(content).strip():
                continue
            messages.append({
                "sender": str(sender),
                "content": str(content).strip(),
                "timestamp": str(timestamp),
            })
    return messages


def main():
    parser = argparse.ArgumentParser(description="解析微信聊天记录导出文件")
    parser.add_argument("--file", required=True, help="输入文件路径（.txt / .html / .csv）")
    parser.add_argument("--target", required=True, help="目标人物姓名（只提取此人发出的消息）")
    parser.add_argument("--output", default=None, help="输出文件路径（默认打印到 stdout）")
    parser.add_argument("--format", default="text", choices=["text", "json"],
                        help="输出格式（默认 text，适合粘贴给 AI）")
    args = parser.parse_args()

    file_path = Path(args.file)
    if not file_path.exists():
        print(f"错误：文件不存在 {file_path}", file=sys.stderr)
        sys.exit(1)

    suffix = file_path.suffix.lower()
    if suffix == ".html" or suffix == ".htm":
        messages = parse_wechat_html(str(file_path), args.target)
    elif suffix == ".csv":
        messages = parse_wechat_csv(str(file_path), args.target)
    else:
        messages = parse_wechat_txt(str(file_path), args.target)

    if args.format == "json":
        import json
        output = json.dumps(messages, ensure_ascii=False, indent=2)
    else:
        lines = []
        for msg in messages:
            ts = f"[{msg['timestamp']}] " if msg.get("timestamp") else ""
            lines.append(f"{ts}{msg['content']}")
        output = "\n\n".join(lines)

    if args.output:
        Path(args.output).write_text(output, encoding="utf-8")
        print(f"已输出到 {args.output}，共 {len(messages)} 条消息（目标：{args.target}）")
    else:
        print(output)


def parse_wechat_html(file_path, target_name):
    with open(file_path, "r", encoding="utf-8") as f:
        html_content = f.read()
    parser = WechatHTMLParser(target_name)
    parser.feed(html_content)
    return parser.messages


if __name__ == "__main__":
    main()
